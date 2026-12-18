import { parseCode, formatCode, fieldPath, neighbors, neighbor, hexCenter, stepDistance, straightDistance, CoordError, YIN_IN_METERS } from './coords.js';
import { FieldGrid } from './land.js';
import { Surface, SURFACE_NAMES, GEOLOGY_NAMES, RESOURCE_NAMES } from './surface.js';
import { MapView, GEOLOGY_COLORS, RESOURCE_COLORS } from './mapview.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 0) => n.toLocaleString('ru-RU', { maximumFractionDigits: d, minimumFractionDigits: d });
const KIND = { land: 'суша', water: 'вода', outside: 'за краем карты' };
const FIELD_SCALE = 28; // пикселей на инь при открытии поля

let grid, props, surface, view;
let current = null; // {x, y} открытого поля

// ---------- маршрутизация ----------
function route(push = false, path = location.pathname) {
  if (push && path !== location.pathname) history.pushState(null, '', path);
  const m = /^\/map\/?(.*)$/.exec(location.pathname);
  const code = m ? m[1] : '';
  if (!code) { current = null; renderOverview(); return; }
  if (code.includes('/')) return renderError(code, new CoordError('Лишние части в адресе поля.', 'format'));
  let f;
  try { f = parseCode(code); } catch (e) { return renderError(code, e); }
  if (f.canonical !== code) history.replaceState(null, '', `/map/${f.canonical}`);
  openField(f.x, f.y);
}

function go(path) { route(true, path); }

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-nav]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  go(a.getAttribute('href'));
});
window.addEventListener('popstate', () => route());

// ---------- панель ----------
function renderOverview() {
  document.title = 'World of Rulers — карта материка';
  $('content').innerHTML = `
    <h2>Материк</h2>
    <dl>
      <dt>Ширина</dt><dd>${fmt(props.width_yin, 2)} иней</dd>
      <dt>Высота</dt><dd>${fmt(props.height_yin, 2)} иней</dd>
      <dt>Площадь</dt><dd>${fmt(props.area_qing, 1)} цин</dd>
      <dt>Гексов суши</dt><dd>${fmt(grid.landCount)}</dd>
      <dt>Гексы</dt><dd>x 0…${grid.maxX}, ряды 0…${grid.maxY}</dd>
    </dl>
    <p class="muted small">Каждое поле открывается по своему адресу, например
      <a href="/map/02900E01000N" data-nav>/map/02900E01000N</a>. Приблизьте карту, чтобы увидеть деревья, сетку полей и их связи.</p>
    <div class="legend">${LEGEND}</div>
    <div><label>Геология (кнопка «Г» на карте)</label><div class="legend">${GEO_LEGEND}</div></div>
    <div><label>Месторождения (ромбы на карте)</label><div class="legend">${RES_LEGEND}</div></div>`;
  view.setSelected(null);
  view.fit(true);
}

function renderError(code, err) {
  current = null;
  document.title = 'World of Rulers — неверный адрес поля';
  $('content').innerHTML = `
    <div class="error"><b>Поле не найдено.</b><br>${esc(err.message)}</div>
    <p class="muted small">Адрес поля: <code>/map/XXXXX[E|W]YYYYY[N|S]</code> — пять цифр и направление по каждой оси, в инях от юго-западного угла материка.</p>
    <p><a href="/map" data-nav>← К общей карте</a></p>`;
  view.setSelected(null);
}

function openField(x, y) {
  current = { x, y };
  const code = formatCode(x, y), kind = grid.kind(x, y);
  document.title = `World of Rulers — поле ${code}`;
  const nb = neighbors(x, y).map((d) => {
    let c; try { c = formatCode(d.x, d.y); } catch { return `<span class="${d.key.toLowerCase()}"></span>`; }
    const k = grid.kind(d.x, d.y);
    return `<a class="${d.key.toLowerCase()} ${k}" href="/map/${c}" data-nav title="${d.name}: ${KIND[k]}"><b>${d.key.replace('N', 'С').replace('S', 'Ю').replace('E', 'В').replace('W', 'З')}</b>${c}</a>`;
  }).join('');
  const outside = kind === 'outside'
    ? `<div class="error"><b>Поле за краем карты.</b><br>Материк занимает гексы x от 0 до ${grid.maxX} и ряды y от 0 до ${grid.maxY} (00000E00000N … ${formatCode(grid.maxX, grid.maxY)}).</div>` : '';
  const ctr = hexCenter(x, y);
  $('content').innerHTML = `
    <div><span class="muted small">Поле</span><h2>${code}</h2></div>
    ${outside}
    <dl>
      <dt>Гекс</dt><dd>x ${fmt(x)}, ряд ${fmt(y)}</dd>
      <dt>Центр</dt><dd>${fmt(ctr.X, 1)} к востоку, ${fmt(ctr.Y, 1)} к северу, иней</dd>
      <dt>Тип</dt><dd class="kind-${kind}">${KIND[kind]}</dd>
      ${surfaceRows(x, y, kind)}
      <dt>Размер</dt><dd>гекс, 1 инь между центрами</dd>
    </dl>
    <div><label>Соседние гексы (шаг 1 инь)</label><div class="nbrs">${nb}<span class="here">${code.slice(0, 6)}<br>${code.slice(6)}</span></div></div>
    <div class="row"><button class="ghost" id="copy" type="button">Скопировать ссылку</button><a href="/map" data-nav style="align-self:center">Общая карта</a></div>
    <form id="dist" autocomplete="off">
      <label for="dist-code">Расстояние до поля</label>
      <div class="row"><input id="dist-code" placeholder="код поля"><button>Считать</button></div>
      <div class="out" id="dist-out"></div>
    </form>`;
  $('copy').onclick = async () => {
    const url = location.origin + fieldPath(x, y);
    try { await navigator.clipboard.writeText(url); $('copy').textContent = 'Скопировано'; } catch { prompt('Ссылка на поле', url); }
  };
  $('dist').onsubmit = (e) => {
    e.preventDefault();
    const out = $('dist-out');
    try {
      const t = parseCode($('dist-code').value);
      const steps = stepDistance(current, t), line = straightDistance(current, t);
      out.innerHTML = `До <a href="/map/${t.canonical}" data-nav>${t.canonical}</a>:<br>
        путь по соседним гексам — <b>${fmt(steps)} иней</b> (${fmt(steps)} шагов)<br>
        по прямой — <b>${fmt(line, 2)} иней</b><br>
        <span class="muted small">справочно: ${fmt(steps * YIN_IN_METERS / 1000, 2)} км и ${fmt(line * YIN_IN_METERS / 1000, 2)} км</span>`;
    } catch (err) { out.innerHTML = `<span class="kind-outside">${esc(err.message)}</span>`; }
  };
  view.setSelected(current);
  view.flyTo(hexCenter(x, y).X, hexCenter(x, y).Y, Math.max(view.cam.s, FIELD_SCALE));
}

function surfaceRows(x, y, kind) {
  if (kind === 'outside') return '';
  const a = surface.at(hexCenter(x, y).X, hexCenter(x, y).Y);
  const W = { sea: 'море', lake: 'озеро', river: 'река' };
  let rows = '';
  if (a.water) rows += `<dt>Вода</dt><dd class="kind-water">${W[a.water]}</dd>`;
  if (a.surface) rows += `<dt>Поверхность</dt><dd>${SURFACE_NAMES[a.surface]}</dd>`;
  if (a.geology) rows += `<dt>Геология</dt><dd>${GEOLOGY_NAMES[a.geology]}</dd>`;
  for (const d of a.deposits) {
    rows += `<dt>Добыча</dt><dd>${d.resources.map((r) => RESOURCE_NAMES[r]).join(', ')}<br><span class="muted small">${esc(d.origin)}, богатство ${'●'.repeat(d.richness)}${'○'.repeat(3 - d.richness)}</span></dd>`;
  }
  if (a.elevation) rows += `<dt>Высота</dt><dd>${a.elevation[1] == null ? `от ${a.elevation[0]}` : `${a.elevation[0]}–${a.elevation[1]}`} иней</dd>`;
  rows += `<dt>Объекты</dt><dd id="objs">…</dd>`;
  view.objectsInCell(x, y).then((n) => {
    const el = $('objs');
    if (el && current && current.x === x && current.y === y) el.textContent = n ? `деревьев: ${n}` : 'нет';
  });
  return rows;
}

$('goto').onsubmit = (e) => {
  e.preventDefault();
  const v = $('goto-code').value.trim();
  if (v) go(`/map/${encodeURIComponent(v.toUpperCase())}`);
};

// ---------- старт ----------
const LEGEND = [['#cfc48a', 'луг'], ['#d9c58f', 'степь'], ['#93a86a', 'лесная почва'], ['#8f9c84', 'болото'], ['#e8dcae', 'песок'], ['#a49d92', 'скалы'], ['#2f6585', 'вода']]
  .map(([c, n]) => `<span><i style="background:${c}"></i>${n}</span>`).join('');
const GEO_LEGEND = Object.entries(GEOLOGY_NAMES).map(([k, n]) => `<span><i style="background:${GEOLOGY_COLORS[k]}"></i>${n}</span>`).join('');
const RES_LEGEND = Object.entries(RESOURCE_NAMES).map(([k, n]) => `<span><i class="dia" style="background:${RESOURCE_COLORS[k]}"></i>${n}</span>`).join('');
const load = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`${u}: ${r.status}`); return r; });
const [fc, sfc, objs] = await Promise.all([
  load('/data/continent.geojson').then((r) => r.json()),
  load('/data/surface.geojson').then((r) => r.json()),
  load('/data/objects/index.json').then((r) => r.json()),
]);
props = fc.features[0].properties;
grid = new FieldGrid(fc.features[0]);
surface = new Surface(sfc);
view = new MapView($('map'), { grid, surface: sfc, objects: { ...objs, base: '/data/objects' }, relief: '/data/relief.png' });
window.__view = view; // для замеров производительности
view.onHover = (f) => {
  if (!f) { $('hover').textContent = ''; return; }
  let code = ''; try { code = formatCode(f.x, f.y); } catch { /* вне формата */ }
  $('hover').textContent = code ? `${code} · гекс x ${fmt(f.x)}, ряд ${fmt(f.y)} · ${KIND[grid.kind(f.x, f.y)]}` : '';
};
view.onPick = (f) => { try { go(fieldPath(f.x, f.y)); } catch { /* вне формата */ } };
document.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => view.zoomBy(Number(b.dataset.zoom))));
document.querySelector('[data-fit]').addEventListener('click', () => view.fit());
const geoBtn = document.querySelector('[data-geology]');
geoBtn.addEventListener('click', () => { const on = !view.showGeology; view.setGeology(on); geoBtn.classList.toggle('on', on); });
window.addEventListener('keydown', (e) => {
  if (!current || e.target.closest('input')) return;
  const keys = { ArrowLeft: 'W', ArrowRight: 'E', ArrowUp: e.shiftKey ? 'NW' : 'NE', ArrowDown: e.shiftKey ? 'SE' : 'SW',
    q: 'NW', w: 'NE', a: 'W', d: 'E', z: 'SW', x: 'SE' };
  const k = keys[e.key] || keys[e.key.toLowerCase?.()];
  if (!k) return;
  e.preventDefault();
  const n = neighbor(current.x, current.y, k);
  try { go(fieldPath(n.x, n.y)); } catch { /* вне формата */ }
});
if (location.pathname === '/' || location.pathname === '/index.html') history.replaceState(null, '', '/map');
view.fit(true);
route();
