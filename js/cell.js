// Страница клетки: /map/XXXXX[E|W]YYYYY[N|S]. Это отдельная страница, а не панель общей карты:
// переходы к соседям, по ссылкам и с клавиатуры загружают новую страницу в той же вкладке.
import { parseCode, formatCode, fieldPath, neighbors, neighbor, hexCenter, stepDistance, straightDistance, CoordError, YIN_IN_METERS } from './coords.js';
import { MapView } from './mapview.js';
import { $, esc, fmt, KIND, loadWorld, surfaceRows } from './common.js';

const CELL_SCALE = 18; // пикселей на инь на карте окрестностей клетки
const open = (path) => location.assign(path); // новая страница, та же вкладка

function showError(code, err) {
  document.title = 'World of Rulers — неверный адрес клетки';
  $('code').textContent = code || '—';
  document.querySelector('.cell-map').hidden = true;
  $('content').innerHTML = `
    <div class="error"><b>Клетка не найдена.</b><br>${esc(err.message)}</div>
    <p class="muted small">Адрес клетки: <code>/map/XXXXX[E|W]YYYYY[N|S]</code> — пять цифр и направление по каждой оси, в инях от юго-западного угла материка.</p>
    <p><a href="/map">← К общей карте</a></p>`;
}

const m = /^\/map\/(.*)$/.exec(location.pathname);
const raw = m ? decodeURIComponent(m[1]) : '';
let cell = null;
try {
  if (raw.includes('/')) throw new CoordError('Лишние части в адресе клетки.', 'format');
  cell = parseCode(raw);
  if (cell.canonical !== raw) history.replaceState(null, '', `/map/${cell.canonical}`);
} catch (e) { showError(raw, e); }

if (cell) {
  const { x, y } = cell, code = cell.canonical;
  document.title = `World of Rulers — клетка ${code}`;
  $('code').textContent = code;
  $('back').href = `/map?at=${code}`;
  const world = await loadWorld();
  const { grid, surface } = world;
  const kind = grid.kind(x, y), ctr = hexCenter(x, y);

  const nb = neighbors(x, y).map((d) => {
    let c; try { c = formatCode(d.x, d.y); } catch { return `<span class="${d.key.toLowerCase()}"></span>`; }
    const k = grid.kind(d.x, d.y);
    return `<a class="${d.key.toLowerCase()} ${k}" href="/map/${c}" title="${d.name}: ${KIND[k]}"><b>${d.key.replace('N', 'С').replace('S', 'Ю').replace('E', 'В').replace('W', 'З')}</b>${c}</a>`;
  }).join('');
  const outside = kind === 'outside'
    ? `<div class="error"><b>Клетка за краем карты.</b><br>Материк занимает гексы x от 0 до ${grid.maxX} и ряды y от 0 до ${grid.maxY} (00000E00000N … ${formatCode(grid.maxX, grid.maxY)}).</div>` : '';
  $('content').innerHTML = `
    ${outside}
    <dl>
      <dt>Гекс</dt><dd>x ${fmt(x)}, ряд ${fmt(y)}</dd>
      <dt>Центр</dt><dd>${fmt(ctr.X, 1)} к востоку, ${fmt(ctr.Y, 1)} к северу, иней</dd>
      <dt>Тип</dt><dd class="kind-${kind}">${KIND[kind]}</dd>
      ${kind === 'outside' ? '' : surfaceRows(surface, x, y)}
      <dt>Объекты</dt><dd id="objs">…</dd>
      <dt>Размер</dt><dd>гекс, 1 инь между центрами</dd>
    </dl>
    <div><label>Соседние клетки (шаг 1 инь)</label><div class="nbrs">${nb}<span class="here">${code.slice(0, 6)}<br>${code.slice(6)}</span></div></div>
    <div class="row"><button class="ghost" id="copy" type="button">Скопировать ссылку</button></div>
    <form id="dist" autocomplete="off">
      <label for="dist-code">Расстояние до клетки</label>
      <div class="row"><input id="dist-code" placeholder="код клетки"><button>Считать</button></div>
      <div class="out" id="dist-out"></div>
    </form>
    <form id="goto" autocomplete="off">
      <label for="goto-code">Открыть другую клетку</label>
      <div class="row"><input id="goto-code" placeholder="02900E01000N" spellcheck="false"><button>Открыть</button></div>
    </form>
    <p class="muted small">Шаг к соседу: ← → — запад/восток, ↑ ↓ — северо-восток/юго-запад (с Shift — северо-запад/юго-восток), или Q W A D Z X. Клик по гексу на карте — открыть его страницу.</p>`;

  $('copy').onclick = async () => {
    const url = location.origin + fieldPath(x, y);
    try { await navigator.clipboard.writeText(url); $('copy').textContent = 'Скопировано'; } catch { prompt('Ссылка на клетку', url); }
  };
  $('dist').onsubmit = (e) => {
    e.preventDefault();
    const out = $('dist-out');
    try {
      const t = parseCode($('dist-code').value);
      const steps = stepDistance(cell, t), line = straightDistance(cell, t);
      out.innerHTML = `До <a href="/map/${t.canonical}">${t.canonical}</a>:<br>
        путь по соседним гексам — <b>${fmt(steps)} иней</b> (${fmt(steps)} шагов)<br>
        по прямой — <b>${fmt(line, 2)} иней</b><br>
        <span class="muted small">справочно: ${fmt(steps * YIN_IN_METERS / 1000, 2)} км и ${fmt(line * YIN_IN_METERS / 1000, 2)} км</span>`;
    } catch (err) { out.innerHTML = `<span class="kind-outside">${esc(err.message)}</span>`; }
  };
  $('goto').onsubmit = (e) => {
    e.preventDefault();
    const v = $('goto-code').value.trim();
    if (v) open(`/map/${encodeURIComponent(v.toUpperCase())}`);
  };

  // окрестности клетки: та же карта, крупно, клетка выделена
  const view = new MapView($('map'), { grid, surface: world.sfc, objects: world.objects, relief: '/data/relief.png' });
  window.__view = view;
  view.flyTo(ctr.X, ctr.Y, CELL_SCALE, true);
  view.setSelected({ x, y });
  view.objectsInCell(x, y).then((n) => { $('objs').textContent = n ? String(n) : 'нет'; });
  view.onHover = (f) => {
    let c = ''; try { c = f ? formatCode(f.x, f.y) : ''; } catch { /* вне формата */ }
    $('hover').textContent = c ? `${c} · ${KIND[grid.kind(f.x, f.y)]}` : '';
  };
  view.onPick = (f) => { if (f.x === x && f.y === y) return; try { open(fieldPath(f.x, f.y)); } catch { /* вне формата */ } };

  window.addEventListener('keydown', (e) => {
    if (e.target.closest('input') || e.ctrlKey || e.metaKey || e.altKey) return;
    const keys = { ArrowLeft: 'W', ArrowRight: 'E', ArrowUp: e.shiftKey ? 'NW' : 'NE', ArrowDown: e.shiftKey ? 'SE' : 'SW',
      q: 'NW', w: 'NE', a: 'W', d: 'E', z: 'SW', x: 'SE' };
    const k = keys[e.key] || keys[e.key.toLowerCase?.()];
    if (!k) return;
    e.preventDefault();
    const n = neighbor(x, y, k);
    try { open(fieldPath(n.x, n.y)); } catch { /* вне формата */ }
  });
}
