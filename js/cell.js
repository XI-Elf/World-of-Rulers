// Страница клетки: /map/XXXXX[E|W]YYYYY[N|S]. Отдельная страница в той же вкладке.
// Слева — мини-карта (клетка и два кольца соседей), посередине — игровое поле клетки,
// справа — поверхность, описание, качество, погода, материк и домен.
import { parseCode, formatCode, fieldPath, neighbor, hexCenter, stepDistance, straightDistance, CoordError, YIN_IN_METERS } from './coords.js';
import { $, esc, fmt, loadWorld } from './common.js';
import { RESOURCE_NAMES } from './surface.js';
import { TERRAIN, terrainOf, quality, bonuses, weather, hexArea, domainOf } from './cellinfo.js';
import { fieldPhotoUrl, paintField } from './fieldart.js';
import { textureOf, textureUrl } from './textures.js';
import { fieldSlots, slotCorners, outlineOf, FIELD_W, FIELD_H } from './fieldslots.js';

const open = (path) => location.assign(path); // новая страница, та же вкладка
const MINI_COLOR = { plain: '#9aa25a', meadow: '#7f9a4c', steppe: '#c2ae68', marsh: '#5e6d4b', sand: '#dcc68f', rock: '#8c877e', river: '#4f8fb0', lake: '#4a87a6', sea: '#2f6585', outside: '#1d3546' };
const HEX_AREA_QING = (Math.sqrt(3) / 2) / 60; // площадь клетки в цинах (1 цин = 60 кв. иней)

function showError(code, err) {
  document.title = 'World of Rulers — неверный адрес клетки';
  $('code').textContent = code || '—';
  $('field').innerHTML = `<div class="field-msg"><b>Клетка не найдена.</b><br>${esc(err.message)}<br><br>
    <span class="hint">Адрес клетки: <code>/map/XXXXX[E|W]YYYYY[N|S]</code> — пять цифр и направление по каждой оси, в инях от юго-западного угла материка.</span></div>`;
}

const m = /^\/map\/(.*)$/.exec(location.pathname);
const raw = m ? decodeURIComponent(m[1]) : '';
let cell = null;
try {
  if (raw.includes('/')) throw new CoordError('Лишние части в адресе клетки.', 'format');
  cell = parseCode(raw);
  if (cell.canonical !== raw) history.replaceState(null, '', `/map/${cell.canonical}`);
} catch (e) { showError(raw, e); }

const stars = (q) => `<div class="stars" style="--q:${q}" title="Качество ${q} из 5">${'<span>★</span>'.repeat(5)}</div>`;
const signed = (v) => `<span class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${v > 0 ? '+' : ''}${v}</span>`;

function terrainAt(world, x, y) {
  if (world.grid.kind(x, y) === 'outside') return { terrain: 'outside', a: null };
  const c = hexCenter(x, y), a = world.surface.at(c.X, c.Y);
  return { terrain: terrainOf(a), a };
}

function drawMini(world, x, y, w) {
  const r = 1 / Math.sqrt(3); // радиус гекса (вершиной на север), центры соседей — 1 инь
  const c0 = hexCenter(x, y);
  const pts = (cx, cy, s = 1) => Array.from({ length: 6 }, (_, i) => {
    const a = Math.PI / 6 + (i * Math.PI) / 3;
    return `${(cx + Math.cos(a) * r * s).toFixed(3)},${(cy + Math.sin(a) * r * s).toFixed(3)}`;
  }).join(' ');
  const used = new Set();
  const cells = hexArea(x, y, 2);
  const hexes = cells.map((h) => {
    const c = hexCenter(h.x, h.y), cx = c.X - c0.X, cy = -(c.Y - c0.Y); // север вверх
    const { terrain } = terrainAt(world, h.x, h.y);
    let code = ''; try { code = formatCode(h.x, h.y); } catch { /* вне формата */ }
    const name = terrain === 'outside' ? 'за краем карты' : TERRAIN[terrain].name.toLowerCase();
    const tex = textureOf(terrain);
    if (tex) used.add(tex);
    // гексы чуть внахлёст и без контуров: текстуры читаются одной сплошной поверхностью
    const poly = `<polygon points="${pts(cx, cy, 1.02)}" fill="${tex ? `url(#mt-${tex})` : MINI_COLOR[terrain]}" class="${h.ring ? 'ring' : 'center'}"><title>${code} · ${name}</title></polygon>`;
    return h.ring && code ? `<a href="/map/${code}">${poly}</a>` : poly;
  }).join('');
  // мини-карта — шестиугольник с прямыми гранями по силуэту группы из 19 клеток (ряды 3-4-5-4-3):
  // плоский верх и низ, вершины слева и справа в крайних клетках среднего ряда. Радиус 7/3 —
  // наибольший, при котором шестиугольник целиком внутри клеток, так что пустых углов нет;
  // крайние клетки срезаны гранями. Гексы внутри чуть внахлёст, чтобы не было щелей.
  const R = 7 / 3, RH = (R * Math.sqrt(3)) / 2;
  const clip = `<polygon points="${[0, 60, 120, 180, 240, 300].map((a) => `${(R * Math.cos((a * Math.PI) / 180)).toFixed(4)},${(R * Math.sin((a * Math.PI) / 180)).toFixed(4)}`).join(' ')}"/>`;
  $('mini').setAttribute('viewBox', `${-R} ${-RH} ${2 * R} ${2 * RH}`);
  // текстуры: узор привязан к координатам мира (соседняя клетка продолжает тот же рисунок);
  // текстуры бесшовные, плитка — одна картинка
  const TW = 3, TH = (TW * 1533) / 1026;
  const mx = ((c0.X % TW) + TW) % TW, my = ((c0.Y % TH) + TH) % TH;
  const defs = [...used].map((k) => `<pattern id="mt-${k}" patternUnits="userSpaceOnUse" width="${TW}" height="${TH.toFixed(3)}" patternTransform="translate(${(-mx).toFixed(3)} ${my.toFixed(3)})"><image href="${textureUrl(k)}" width="${TW}" height="${TH.toFixed(3)}" preserveAspectRatio="none"/></pattern>`).join('');
  $('mini').innerHTML = `<defs>${defs}<clipPath id="mini-clip">${clip}</clipPath></defs><g clip-path="url(#mini-clip)">${hexes}</g>
    <g class="cross"><circle r="0.42"/><line x1="-0.62" x2="-0.22"/><line x1="0.22" x2="0.62"/><line y1="-0.62" y2="-0.22"/><line y1="0.22" y2="0.62"/></g>`;
  $('mini-weather').innerHTML = `<span class="wi">${w.icon}</span><span>${w.temp > 0 ? '+' : ''}${w.temp} °C</span>`;
}

// Картинка поля для типа поверхности: фото, а где его нет — процедурный рисунок клетки.
const fieldArt = (terrain, x, y, bank) => fieldPhotoUrl(terrain) ?? paintField(terrain, x, y, 720, bank || 'plain').toDataURL('image/jpeg', 0.86);
function drawField(terrain, x, y, bank) {
  // поле — 19 одинаковых гексов: внутренний гекс из 7 (центр и кольцо) и внешнее кольцо из 12.
  // Поверхность одна картинкой на всё поле, внешнее кольцо чуть темнее. Видны только два
  // контура — внутреннего гекса и всего поля; границ между отдельными гексами нет.
  // Каждый гекс — место для персонажа (невидимый data-slot), пока пустое.
  const art = fieldArt(terrain, x, y, bank);
  const slots = fieldSlots();
  const f = (v) => v.toFixed(4);
  const pts = (sl) => slotCorners(sl.x, sl.y).map(([px, py]) => `${f(px)},${f(py)}`).join(' ');
  const ring = (sl) => 'M' + slotCorners(sl.x, sl.y).map(([px, py]) => `${f(px)} ${f(py)}`).join('L') + 'Z';
  const line = (segs) => segs.map(([[ax, ay], [bx, by]]) => `M${f(ax)} ${f(ay)}L${f(bx)} ${f(by)}`).join('');
  const W2 = FIELD_W / 2, H2 = FIELD_H / 2;
  const cells = slots.map((sl) => `<polygon class="slot" data-slot="${sl.id}" data-ring="${sl.ring}" points="${pts(sl)}"/>`).join('');
  $('field').innerHTML = `<svg class="field-svg" viewBox="${-W2} ${-H2} ${FIELD_W} ${FIELD_H}" aria-label="Поле клетки: 19 мест">
    <defs><clipPath id="field-clip">${slots.map((sl) => `<polygon points="${pts(sl)}"/>`).join('')}</clipPath></defs>
    <g clip-path="url(#field-clip)">
      <image href="${art}" x="${-W2}" y="${-H2}" width="${FIELD_W}" height="${FIELD_H}" preserveAspectRatio="xMidYMid slice"/>
      <path class="outer-ring" d="${slots.filter((sl) => sl.ring === 2).map(ring).join('')}"/>
      ${cells}
    </g>
    <path class="edge outer" d="${line(outlineOf(slots))}"/>
    <path class="edge inner" d="${line(outlineOf(slots.filter((sl) => sl.ring <= 1)))}"/></svg>`;
}

function info(world, x, y, terrain, a, w) {
  const { grid, props, domains } = world;
  const parts = [];
  if (terrain === 'outside') {
    parts.push(`<section><h2>За краем карты</h2><p>Материк занимает гексы x от 0 до ${fmt(grid.maxX)} и ряды y от 0 до ${fmt(grid.maxY)}. Здесь только открытое море.</p></section>`);
  } else {
    const t = TERRAIN[terrain];
    const sub = [];
    if (a.water === 'river' && a.surface) sub.push(`берег: ${esc(TERRAIN[a.surface]?.name.toLowerCase() || '')}`);
    if (a.elevation) sub.push(a.elevation[1] == null ? `высота от ${a.elevation[0]} иней` : `высота ${a.elevation[0]}–${a.elevation[1]} иней`);
    const nearRiver = hexArea(x, y, 1).some((h) => h.ring && terrainAt(world, h.x, h.y).terrain === 'river');
    const q = quality(terrain, a, x, y, nearRiver);
    const box = [];
    for (const b of bonuses(terrain, q)) box.push(b.value ? `${esc(b.name)} ${signed(b.value)}` : esc(b.name));
    const det = [];
    for (const d of a.deposits) det.push(`Добыча: ${d.resources.map((r) => esc(RESOURCE_NAMES[r])).join(', ')} <span class="dim">(${'●'.repeat(d.richness)}${'○'.repeat(3 - d.richness)})</span>`);
    parts.push(`<section>
      <h2>${t.name}${sub.length ? ` <small>(${sub.join(', ')})</small>` : ''}</h2>
      <p class="desc">${t.text}</p>
      ${q ? stars(q) : '<p class="dim">Качество не оценивается.</p>'}
      ${box.length ? `<div class="box">${box.join(',<br>')}.</div>` : ''}
      ${det.length ? `<div class="box">${det.join('<br>')}</div>` : ''}
    </section>`);
  }
  parts.push(`<section><h2>${w.name}</h2><div class="box"><span class="ico">🌡</span>${w.temp > 0 ? '+' : ''}${w.temp} °C. <span class="ico">🙂</span>${signed(w.comfort)}.</div></section>`);

  const dom = domainOf(domains, x, y);
  if (dom) {
    const n = (dom.cells || []).length;
    parts.push(`<section><h2>${esc(dom.name)}</h2>
      ${dom.kind ? `<p class="dim">${esc(dom.kind)}</p>` : ''}
      <p>${fmt(n)} ${plural(n, 'клетка', 'клетки', 'клеток')}, ${fmt(n * HEX_AREA_QING, 2)} цин</p></section>`);
  }
  const nd = (domains.domains || []).length;
  parts.push(`<section class="continent"><h2>${esc(props.name || 'Материк')}</h2>
    <p>${fmt(props.area_qing, 0)} цин (${fmt(props.area_km2, 0)} км²)<br>
    ${fmt(nd)} ${plural(nd, 'домен', 'домена', 'доменов')}</p>
    ${dom ? '' : '<p class="dim">Клетка не входит ни в один домен.</p>'}</section>`);
  $('info').innerHTML = parts.join('');
}

function plural(n, one, few, many) {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
}

if (cell) {
  const { x, y } = cell, code = cell.canonical;
  document.title = `World of Rulers — клетка ${code}`;
  $('code').textContent = code;
  $('back').href = `/map?at=${code}`;
  $('tb-back').href = `/map?at=${code}`;
  const [world, domains] = await Promise.all([
    loadWorld(),
    fetch('/data/domains.json').then((r) => (r.ok ? r.json() : { domains: [] })).catch(() => ({ domains: [] })),
  ]);
  world.domains = domains;
  const { terrain, a } = terrainAt(world, x, y);
  const w = weather(x, y, new Date(), a, terrain === 'outside' ? 'sea' : terrain);
  if (terrain !== 'outside') document.title = `${TERRAIN[terrain].name} ${code} — World of Rulers`;
  drawMini(world, x, y, w);
  $('tab-hint').innerHTML = `<span class="wi">${w.icon}</span> ${w.temp > 0 ? '+' : ''}${w.temp} °C · <b>${code}</b>`;
  drawField(terrain, x, y, a && a.surface);
  info(world, x, y, terrain, a, w);

  // телефон: вкладки под полем переключают, какой блок показан (на широком экране видны все)
  document.querySelectorAll('.tabs [data-tab]').forEach((b) => b.addEventListener('click', () => {
    document.body.dataset.tab = b.dataset.tab;
    document.querySelectorAll('.tabs [data-tab]').forEach((o) => o.setAttribute('aria-selected', String(o === b)));
  }));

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
        по гексам — <b>${fmt(steps)} иней</b>, по прямой — <b>${fmt(line, 2)} иней</b><br>
        <span class="hint">≈ ${fmt(steps * YIN_IN_METERS / 1000, 2)} км и ${fmt(line * YIN_IN_METERS / 1000, 2)} км</span>`;
    } catch (err) { out.innerHTML = `<span class="neg">${esc(err.message)}</span>`; }
  };
  $('goto').onsubmit = (e) => {
    e.preventDefault();
    const v = $('goto-code').value.trim();
    if (v) open(`/map/${encodeURIComponent(v.toUpperCase())}`);
  };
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
