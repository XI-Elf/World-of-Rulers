import { parseCode, formatCode, fieldPath, neighbors, stepDistance, straightDistance, CoordError, YIN_IN_METERS } from './coords.js';
import { FieldGrid } from './land.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 0) => n.toLocaleString('ru-RU', { maximumFractionDigits: d, minimumFractionDigits: d });
const KIND = { land: 'суша', water: 'вода', outside: 'за краем карты' };
const FIELD_SCALE = 28; // пикселей на инь при открытии поля

let grid, props, landPath;
const canvas = $('map'), ctx = canvas.getContext('2d');
const cam = { x: 0, y: 0, s: 1 };
let current = null; // {x, y} открытого поля
let hover = null;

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
      <dt>Полей суши</dt><dd>${fmt(grid.landCount)}</dd>
      <dt>Координаты</dt><dd>x 0…${grid.maxX}, y 0…${grid.maxY}</dd>
    </dl>
    <p class="muted small">Каждое поле открывается по своему адресу, например
      <a href="/map/02900E01000N" data-nav>/map/02900E01000N</a>. Приблизьте карту, чтобы увидеть сетку полей и их связи.</p>`;
  fit();
}

function renderError(code, err) {
  current = null;
  document.title = 'World of Rulers — неверный адрес поля';
  $('content').innerHTML = `
    <div class="error"><b>Поле не найдено.</b><br>${esc(err.message)}</div>
    <p class="muted small">Адрес поля: <code>/map/XXXXX[E|W]YYYYY[N|S]</code> — пять цифр и направление по каждой оси, в инях от юго-западного угла материка.</p>
    <p><a href="/map" data-nav>← К общей карте</a></p>`;
  if (!cam.s || cam.s === 1) fit(); else draw();
}

function openField(x, y) {
  current = { x, y };
  const code = formatCode(x, y), kind = grid.kind(x, y);
  document.title = `World of Rulers — поле ${code}`;
  const nb = neighbors(x, y).map((d) => {
    let c; try { c = formatCode(d.x, d.y); } catch { return `<span class="${d.key.toLowerCase()}"></span>`; }
    const k = grid.kind(d.x, d.y);
    return `<a class="${d.key.toLowerCase()} ${k}" href="/map/${c}" data-nav title="${d.name}: ${KIND[k]}"><b>${d.name}</b>${c}</a>`;
  }).join('');
  const outside = kind === 'outside'
    ? `<div class="error"><b>Поле за краем карты.</b><br>Материк занимает x от 0 до ${grid.maxX} и y от 0 до ${grid.maxY} иней (00000E00000N … ${formatCode(grid.maxX, grid.maxY)}).</div>` : '';
  $('content').innerHTML = `
    <div><span class="muted small">Поле</span><h2>${code}</h2></div>
    ${outside}
    <dl>
      <dt>x (восток)</dt><dd>${fmt(x)} иней</dd>
      <dt>y (север)</dt><dd>${fmt(y)} иней</dd>
      <dt>Тип</dt><dd class="kind-${kind}">${KIND[kind]}</dd>
      <dt>Размер</dt><dd>1 × 1 инь</dd>
    </dl>
    <div><label>Соседние поля (шаг 1 инь)</label><div class="nbrs">${nb}<span class="here">${code.slice(0, 6)}<br>${code.slice(6)}</span></div></div>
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
        путь по соседним полям — <b>${fmt(steps)} иней</b> (${fmt(steps)} шагов)<br>
        по прямой — <b>${fmt(line, 2)} иней</b><br>
        <span class="muted small">справочно: ${fmt(steps * YIN_IN_METERS / 1000, 2)} км и ${fmt(line * YIN_IN_METERS / 1000, 2)} км</span>`;
    } catch (err) { out.innerHTML = `<span class="kind-outside">${esc(err.message)}</span>`; }
  };
  if (cam.s < FIELD_SCALE / 2) cam.s = FIELD_SCALE;
  cam.x = x; cam.y = y;
  draw();
}

$('goto').onsubmit = (e) => {
  e.preventDefault();
  const v = $('goto-code').value.trim();
  if (v) go(`/map/${encodeURIComponent(v.toUpperCase())}`);
};

// ---------- карта ----------
function resize() {
  const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
  draw();
}
const W = () => canvas.width / (window.devicePixelRatio || 1);
const H = () => canvas.height / (window.devicePixelRatio || 1);
const toScreen = (x, y) => [(x - cam.x) * cam.s + W() / 2, H() / 2 - (y - cam.y) * cam.s];
const toWorld = (sx, sy) => [cam.x + (sx - W() / 2) / cam.s, cam.y - (sy - H() / 2) / cam.s];

function fit() {
  const pad = 40;
  cam.s = Math.min((W() - pad) / (grid.maxX + 1), (H() - pad) / (grid.maxY + 1));
  cam.x = grid.maxX / 2; cam.y = grid.maxY / 2;
  draw();
}

let raf = 0;
function draw() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); }

function paint() {
  if (!grid) return;
  const dpr = window.devicePixelRatio || 1, s = cam.s;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#24506b'; ctx.fillRect(0, 0, W(), H());
  // мировые координаты → экран
  const worldTf = () => ctx.setTransform(dpr * s, 0, 0, -dpr * s, dpr * (W() / 2 - cam.x * s), dpr * (H() / 2 + cam.y * s));
  if (s < 6) {
    worldTf();
    ctx.fillStyle = '#cdb97f'; ctx.fill(landPath, 'evenodd');
    ctx.lineWidth = 1.2 / s; ctx.strokeStyle = '#8a7748'; ctx.stroke(landPath);
  } else {
    const [x0, y1] = toWorld(0, 0), [x1, y0] = toWorld(W(), H());
    const ax = Math.max(0, Math.floor(x0)), bx = Math.min(grid.maxX, Math.ceil(x1));
    const ay = Math.max(0, Math.floor(y0)), by = Math.min(grid.maxY, Math.ceil(y1));
    worldTf();
    ctx.fillStyle = '#cdb97f';
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) if (grid.land[y * grid.w + x]) ctx.fillRect(x - 0.5, y - 0.5, 1, 1);
    // сетка полей
    ctx.lineWidth = 1 / s; ctx.strokeStyle = 'rgba(0,0,0,.18)';
    ctx.beginPath();
    for (let x = ax; x <= bx + 1; x++) { ctx.moveTo(x - 0.5, ay - 0.5); ctx.lineTo(x - 0.5, by + 0.5); }
    for (let y = ay; y <= by + 1; y++) { ctx.moveTo(ax - 0.5, y - 0.5); ctx.lineTo(bx + 0.5, y - 0.5); }
    ctx.stroke();
    // связи между соседними полями суши (1 инь между центрами)
    if (s >= 14) {
      ctx.strokeStyle = 'rgba(80,60,20,.45)'; ctx.lineWidth = 1.5 / s;
      ctx.beginPath();
      for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
        if (!grid.isLand(x, y)) continue;
        if (grid.isLand(x + 1, y)) { ctx.moveTo(x, y); ctx.lineTo(x + 1, y); }
        if (grid.isLand(x, y + 1)) { ctx.moveTo(x, y); ctx.lineTo(x, y + 1); }
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(80,60,20,.7)';
      const r = Math.min(0.12, 3 / s);
      for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) if (grid.isLand(x, y)) ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    ctx.lineWidth = 1.5 / s; ctx.strokeStyle = 'rgba(138,119,72,.9)'; ctx.stroke(landPath);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const box = (f, color, width) => {
    const [sx, sy] = toScreen(f.x - 0.5, f.y + 0.5), size = Math.max(s, 8);
    const off = (size - s) / 2;
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.strokeRect(sx - off, sy - off, size, size);
  };
  if (hover && s >= 6) box(hover, 'rgba(255,255,255,.9)', 1.5);
  if (current) {
    box(current, '#b0412e', 3);
    if (s < 6) { const [sx, sy] = toScreen(current.x, current.y); ctx.fillStyle = '#b0412e'; ctx.beginPath(); ctx.arc(sx, sy, 5, 0, 7); ctx.fill(); }
  }
}

// ---------- управление ----------
let drag = null;
canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) { drag.moved = true; canvas.classList.add('dragging'); }
    if (drag.moved) { cam.x = drag.cx - dx / cam.s; cam.y = drag.cy + dy / cam.s; }
  }
  const [wx, wy] = toWorld(e.clientX - r.left, e.clientY - r.top);
  const x = Math.round(wx), y = Math.round(wy);
  hover = { x, y };
  let code = ''; try { code = formatCode(x, y); } catch { /* вне формата */ }
  $('hover').textContent = code ? `${code} · x ${fmt(x)}, y ${fmt(y)} иней · ${KIND[grid.kind(x, y)]}` : '';
  draw();
});
canvas.addEventListener('pointerup', (e) => {
  canvas.classList.remove('dragging');
  if (drag && !drag.moved && hover) { try { go(fieldPath(hover.x, hover.y)); } catch { /* вне формата */ } }
  drag = null;
});
canvas.addEventListener('pointerleave', () => { hover = null; $('hover').textContent = ''; draw(); });
function zoomAt(k, sx = W() / 2, sy = H() / 2) {
  const [wx, wy] = toWorld(sx, sy);
  cam.s = Math.min(80, Math.max(0.05, cam.s * k));
  cam.x = wx - (sx - W() / 2) / cam.s; cam.y = wy + (sy - H() / 2) / cam.s;
  draw();
}
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const r = canvas.getBoundingClientRect();
  zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
}, { passive: false });
document.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => zoomAt(Number(b.dataset.zoom))));
document.querySelector('[data-fit]').addEventListener('click', fit);
window.addEventListener('keydown', (e) => {
  if (!current || e.target.closest('input')) return;
  const map = { ArrowUp: [0, 1], ArrowRight: [1, 0], ArrowDown: [0, -1], ArrowLeft: [-1, 0] }[e.key];
  if (!map) return;
  e.preventDefault();
  try { go(fieldPath(current.x + map[0], current.y + map[1])); } catch { /* вне формата */ }
});
window.addEventListener('resize', resize);

// ---------- старт ----------
const fc = await (await fetch('/data/continent.geojson')).json();
const feature = fc.features[0];
props = feature.properties;
grid = new FieldGrid(feature);
landPath = new Path2D();
for (const ring of grid.rings) { landPath.moveTo(ring[0][0], ring[0][1]); for (let i = 1; i < ring.length; i++) landPath.lineTo(ring[i][0], ring[i][1]); landPath.closePath(); }
resize();
if (location.pathname === '/' || location.pathname === '/index.html') history.replaceState(null, '', '/map');
fit();
route();
