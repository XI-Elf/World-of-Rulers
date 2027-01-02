// Страница клетки: /map/XXXXX[E|W]YYYYY[N|S]. Отдельная страница в той же вкладке.
// Слева — мини-карта (клетка и два кольца соседей), посередине — игровое поле клетки,
// справа — поверхность, описание, качество, погода, материк и домен.
import { cleanName, latinNameOk, nameBanned } from './namerule.js';
import { parseCode, formatCode, fieldPath, neighbor, neighbors, hexCenter, stepDistance, straightDistance, CoordError, YIN_IN_METERS } from './coords.js';
import { $, esc, fmt, loadWorld } from './common.js';
import { TERRAIN, terrainOf, quality, bonuses, weather, hexArea, hash01 } from './cellinfo.js';
import { shoreKind, NO_SHORE } from './shore.js';
import { visibleDeposits, oreOf } from './hidden.js';
import { fieldPhotoUrl, paintField, orePhotoUrl } from './fieldart.js';
import { textureOf, miniTextureUrl, ORE_ALPHA, hasOwnArt } from './textures.js';
import { fieldSlots, slotCorners, outlineOf, FIELD_W, FIELD_H } from './fieldslots.js';
import { t, plural, locale, initPage, onLangChange } from './i18n.js';
import { account } from './account.js';
import { accountError } from './accountstrings.js';
import { groundCode } from './ground.js';
import { RESOURCE_NAMES } from './surface.js';
import { drawTopo } from './topomap.js';
import { ownerOf, whyNot } from './settlements.js';
import { forecast, FORECAST_KINDS } from './forecast.js';
import { settleText, hasSettleError } from './settlestrings.js';
import { encUrl, firstSentence } from './enctree.js';
import { navigate } from './router.js';
import { treeAt, treeSprites, STAGE_H, loadTrees, TREES, stageLabel, tr as trl, groupUrl, GROUP_ASPECT, ATLAS_ROWS, fieldTreeUrl } from './trees.js';
import { SLOT_R } from './fieldslots.js';
import { lordMiniature } from './lordart.js';
import { watchPawns, pawnsState, pawnsAt, minePawn, whereIs, pawnDots, selectedPawn, selectPawn, setPendingMove, onSelect, movePawn, marchPawn, appearPawn, stopPawn, myLord, slotNear, sideOf, layoutOnField, PAWN_SLOTS, reload as reloadPawns } from './pawns.js';
import { pawnMark, busyBadge } from './pawnwork.js';
import { routeTo, landCode, duration, arrival } from './march.js';
import { pawnError } from './pawnstrings.js';
import { ACT_TABS, tabsHtml, logHtml } from './cellactions.js';
import { command as economyDo, economyError, loadHex, placeAt, hasMarket } from './economy.js';
import { miniatureOf } from './lordface.js';
import { goodClick } from './goodswin.js';
import { qualityTip } from './quality.js';
import { swapOf } from './goods.js';
import { buildPanel, placeSection, tickSites } from './cellbuild.js';
import { almanac, keepOpen } from './almanac.js';
import { reload as pawnsAgain } from './pawns.js';
import { buildingArt } from './buildingart.js';
import { builtAt, treesGone, mergeBuilt, mergeCleared, isCleared, miniBuilt, fieldBuilt } from './builtarea.js';
import { nm } from './translit.js';
import { inParts } from './breath.js';
import { rushBlock, rushClick, wallet } from './tokens.js'; // ускорение за жетоны: docs/tokens.md

// Страница — функция mount: её вызывает js/router.js при каждом заходе в раздел (переходы без перезагрузки).
// signal отменяется, когда игрок уходит из раздела: им снимаются подписки на window/document и язык.
// Тело функции нарочно без лишнего отступа — так правки других задач в этом файле не конфликтуют.
export default async function mount({ signal } = {}) {

initPage(); // язык: статичные строки и переключатель на слове «World»
// «[…]» у описаний ведёт прямо в статью энциклопедии (автор, 24.12.2026)

const open = (path) => navigate(path); // другая клетка: без перезагрузки (js/router.js)
const MINI_COLOR = { coast: '#d8c690', bank: '#a3ad78', drybed: '#b99a6a', plain: '#9aa25a', meadow: '#7f9a4c', steppe: '#c2ae68', marsh: '#5e6d4b', sand: '#dcc68f', rock: '#8c877e', granite: '#977f76', basalt: '#3d3c3d', limestone: '#dbc2a2', sandstone: '#c27647', marble: '#e7e7ea', clay: '#b6552f', river: '#4f8fb0', lake: '#4a87a6', sea: '#2f6585', outside: '#1d3546' };
// побережье и берег своих рисунков не имеют: выглядят как их поверхность (равнина, луг, степь…)
// побережье и берег — своим рисунком; пока его нет (AWAITED в js/textures.js) — рисунком своей поверхности
const looksAs = (terrain, a) => ((terrain === 'coast' || terrain === 'bank') && a?.surface && !hasOwnArt(terrain) ? a.surface : terrain);
const MINI_NOISE = 0.07; // наибольшая разница яркости клетки на мини-карте (доля белого или чёрного)
const HEX_AREA_QING = (Math.sqrt(3) / 2) / 60; // площадь клетки в цинах (1 цин = 60 кв. иней)

function showError(code, err) {
  document.title = t('title.bad');
  $('code').textContent = code || '—';
  const msg = err.key ? t(`err.${err.key}`, err.params) : err.message;
  $('field').innerHTML = `<div class="field-msg"><b>${t('err.notFound')}</b><br>${esc(msg)}<br><br>
    <span class="hint">${t('err.hint')}</span></div>`;
}

const m = /^\/map\/(.*)$/.exec(location.pathname);
const raw = m ? decodeURIComponent(m[1]) : '';
let cell = null;
try {
  if (raw.includes('/')) throw new CoordError('Лишние части в адресе клетки.', 'format', 'extra');
  cell = parseCode(raw);
  if (cell.canonical !== raw) history.replaceState(null, '', `/map/${cell.canonical}`);
} catch (e) { showError(raw, e); onLangChange(() => showError(raw, e), signal); }

/** Качество поверхности 1–5: шкала, проценты — в подсказке (js/quality.js). */
const stars = (q) => `<div class="stars" style="--q:${q}" tabindex="0" role="img" aria-label="${esc(qualityTip(q * 2000))}" data-q="${esc(qualityTip(q * 2000))}">${'<span aria-hidden="true">★</span>'.repeat(5)}</div>`;
const signed = (v) => `<span class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${v > 0 ? '+' : ''}${v}</span>`;

function terrainAt(world, x, y) {
  if (world.grid.kind(x, y) === 'outside') return { terrain: 'outside', a: null };
  const a = world.surface.cell(x, y);
  // руды и уголь скрыты, пока клетка не вошла в домен (js/hidden.js): до тех пор видна только поверхность
  // рисунок руды (без названия) виден всегда — по нему руду и ищут; фото руды — только в домене
  a.ore = a.deposits.map(oreOf).find(Boolean) || null;
  a.revealed = !!ownerOf(world.settlements, x, y);
  a.deposits = visibleDeposits(a.deposits, a.revealed);
  // побережье и берег — по воде шести соседей (то же правило, что на карте: js/shore.js)
  let shore = null;
  if (a.surface && !a.water && !NO_SHORE.has(a.surface)) {
    const around = neighbors(x, y).map((n) => {
      if (world.grid.kind(n.x, n.y) === 'outside') return 'sea';
      return world.surface.cell(n.x, n.y).water;
    });
    shore = shoreKind(a, around);
  }
  a.tree = treeAt(x, y, a.surface, a.water, shore); // деревья — объекты поверх поверхности (js/trees.js)
  return { terrain: shore || terrainOf(a), a };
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
  const trees = []; // деревья поверх гексов: ячейка атласа породы, как на общей карте
  const hexes = cells.map((h) => {
    const c = hexCenter(h.x, h.y), cx = c.X - c0.X, cy = -(c.Y - c0.Y); // север вверх
    const { terrain, a } = terrainAt(world, h.x, h.y);
    let code = ''; try { code = formatCode(h.x, h.y); } catch { /* вне формата */ }
    const name = terrain === 'outside' ? t('kind.outside') : TERRAIN[terrain].name.toLowerCase();
    const tex = textureOf(looksAs(terrain, a));
    if (tex) used.add(tex);
    // гексы чуть внахлёст и без контуров: текстуры читаются одной сплошной поверхностью
    const poly = `<polygon points="${pts(cx, cy, 1.02)}" fill="${tex ? `url(#mt-${tex})` : MINI_COLOR[looksAs(terrain, a)]}" class="${h.ring ? 'ring' : 'center'}"><title>${code} · ${name}</title></polygon>`;
    // лёгкий шум по клеткам (просьба автора игры, 2026-12-21): каждая клетка чуть светлее или темнее
    // соседних, чтобы соседние клетки одного типа различались; постоянный для клетки
    if (a && a.tree && !treesGone(h.x, h.y)) trees.push({ cx, cy, x: h.x, y: h.y, ...a.tree }); // застроено — деревьев нет (js/builtarea.js)
    const v = hash01(h.x, h.y, 31) * 2 - 1;
    let ore = '';
    if (a && a.ore) { // рисунок руды поверх поверхности (прозрачный, кроме самой руды)
      used.add(`ore_${a.ore}`);
      ore = `<polygon points="${pts(cx, cy, 1.02)}" fill="url(#mt-ore_${a.ore})" fill-opacity="${ORE_ALPHA}" pointer-events="none"/>`;
    }
    const tint = `<polygon points="${pts(cx, cy)}" fill="${v > 0 ? '#fff' : '#000'}" fill-opacity="${(Math.abs(v) * MINI_NOISE).toFixed(3)}" pointer-events="none"/>`;
    // постройка — шестиугольник ровно по гексу (автор, 30.12.2026)
    const b = builtAt(h.x, h.y), area = b ? miniBuilt(b, cx, cy, esc(builtTitle(b, code))) : '';
    return h.ring && code ? `<a href="/map/${code}">${poly}${ore}${tint}${area}</a>` : poly + ore + tint + area;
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
  const defs = [...used].map((k) => `<pattern id="mt-${k}" patternUnits="userSpaceOnUse" width="${TW}" height="${TH.toFixed(3)}" patternTransform="translate(${(-mx).toFixed(3)} ${my.toFixed(3)})"><image href="${miniTextureUrl(k)}" width="${TW}" height="${TH.toFixed(3)}" preserveAspectRatio="none"/></pattern>`).join('');
  // деревья — группой атласа из 1–4 деревьев на клетку, как на общей карте (js/trees.js treeSprites), с севера на юг
  // (южные заслоняют северные); под лесом — мягкая тень подстилки
  const sprites = [];
  for (const tr of trees) for (const p of treeSprites(tr.x, tr.y, tr)) sprites.push({ X: tr.cx + p.dx, Y: tr.cy - p.dy, p, sp: tr.species });
  sprites.sort((a, b) => a.Y - b.Y);
  const floorSvg = trees.map((tr) => `<circle cx="${tr.cx.toFixed(3)}" cy="${tr.cy.toFixed(3)}" r="0.85" fill="url(#tree-floor)" fill-opacity="${(0.12 + 0.07 * tr.count).toFixed(2)}" pointer-events="none"/>`).join('');
  const shadowSvg = sprites.filter(({ p }) => p.stage > 2).map(({ X, Y, p }) => { const h = p.size * STAGE_H[p.row - 1], w = h * (0.6 + 0.22 * p.col); return `<ellipse cx="${(X + w * 0.18).toFixed(3)}" cy="${(Y + h * 0.064).toFixed(3)}" rx="${(w / 2).toFixed(3)}" ry="${(h * 0.16).toFixed(3)}" fill="url(#tree-shadow)" pointer-events="none"/>`; }).join('');
  const treeSvg = floorSvg + shadowSvg + sprites.map(({ X, Y, p, sp }) => {
    const S = p.size, SW = S * GROUP_ASPECT, svg = `<svg x="${(X - SW / 2).toFixed(3)}" y="${(Y - S * p.base).toFixed(3)}" width="${SW.toFixed(3)}" height="${S.toFixed(3)}" viewBox="${p.col} ${p.row - 1} 1 1" preserveAspectRatio="none" pointer-events="none" overflow="hidden"><image href="${groupUrl(sp)}" width="4" height="${ATLAS_ROWS}" preserveAspectRatio="none"/></svg>`;
    return p.flip ? `<g transform="matrix(-1 0 0 1 ${(2 * X).toFixed(3)} 0)">${svg}</g>` : svg;
  }).join('');
  const floorDef = trees.length ? '<radialGradient id="tree-floor"><stop offset="0" stop-color="#26341a"/><stop offset="0.55" stop-color="#26341a" stop-opacity="0.6"/><stop offset="1" stop-color="#26341a" stop-opacity="0"/></radialGradient><radialGradient id="tree-shadow"><stop offset="0" stop-color="#1e200c" stop-opacity="0.36"/><stop offset="0.6" stop-color="#1e200c" stop-opacity="0.18"/><stop offset="1" stop-color="#1e200c" stop-opacity="0"/></radialGradient>' : '';
  $('mini').innerHTML = `<defs>${defs}${floorDef}<clipPath id="mini-clip">${clip}</clipPath></defs><g clip-path="url(#mini-clip)">${hexes}${treeSvg}</g>
    <g class="cross"><circle r="0.42"/><line x1="-0.62" x2="-0.22"/><line x1="0.22" x2="0.62"/><line y1="-0.62" y2="-0.22"/><line y1="0.22" y2="0.62"/></g><g id="mini-pawns" clip-path="url(#mini-clip)"></g>`;
  $('mini-weather').innerHTML = `<span class="wi">${w.icon}</span><span>${w.temp > 0 ? '+' : ''}${w.temp} °C</span>`;
  $('mini-weather').title = w.name;
}

// Пешки точками на миникарте клетки (автор, 25.12.2026; карта домена — без значков, 26.12.2026): вид — как на общей карте, выбранная с синим кольцом.
// Обновляется отдельно от самих карт: по таймеру, пока кто-то из своих идёт, и после каждого хода.
function drawPawnDots(world, x, y) {
  const dots = pawnDots(), c0 = hexCenter(x, y), g = document.getElementById('mini-pawns');
  if (g) {
    const html = dots.filter((p) => Math.hypot(p.X - c0.X, p.Y - c0.Y) < 2.6).map((p) => `<g class="mini-pawn${p.sel ? ' sel' : ''}" transform="translate(${(p.X - c0.X).toFixed(3)} ${(c0.Y - p.Y).toFixed(3)})">${p.sel ? '<circle class="halo" r=".17"/>' : ''}<circle class="dot" r=".085"/></g>`).join('');
    if (g.drawn !== html) { g.innerHTML = html; g.drawn = html; } // без лишних перерисовок
  }
}

/** Подпись застроенного гекса: код, постройка и «не достроено»: идёт стройка или отложена, сервер всем не говорит. */
const builtTitle = (b, code = '') => `${code ? `${code} · ` : ''}${t(`eco.b.${b.type}`)}${b.site ? ` (${t('works.unfinished')})` : ''}`;

// Картинка поля для типа поверхности: фото, а где его нет — процедурный рисунок клетки.
const fieldArt = (terrain, x, y, bank) => fieldPhotoUrl(terrain) ?? paintField(terrain, x, y, 720, bank || 'plain').toDataURL('image/jpeg', 0.86);
function drawField(terrain, x, y, bank, photo = null, area = null, ore = null) {
  // поле — 19 одинаковых гексов: внутренний гекс из 7 (центр и кольцо) и внешнее кольцо из 12.
  // Поверхность одна картинкой на всё поле, внешнее кольцо чуть темнее. Видны только два
  // контура — внутреннего гекса и всего поля; границ между отдельными гексами нет.
  // Каждый гекс — место для персонажа (невидимый data-slot), пока пустое.
  const art = photo || fieldArt(terrain, x, y, bank);
  const slots = fieldSlots();
  const f = (v) => v.toFixed(4);
  const pts = (sl) => slotCorners(sl.x, sl.y).map(([px, py]) => `${f(px)},${f(py)}`).join(' ');
  const ring = (sl) => 'M' + slotCorners(sl.x, sl.y).map(([px, py]) => `${f(px)} ${f(py)}`).join('L') + 'Z';
  const line = (segs) => segs.map(([[ax, ay], [bx, by]]) => `M${f(ax)} ${f(ay)}L${f(bx)} ${f(by)}`).join('');
  const W2 = FIELD_W / 2, H2 = FIELD_H / 2;
  const cells = slots.map((sl) => `<polygon class="slot" data-slot="${sl.id}" data-ring="${sl.ring}" points="${pts(sl)}"/>`).join('');
  // за пределами гексов — размытое фото этой же клетки (автор, 25.12.2026)
  $('field').innerHTML = `<div class="field-bg" aria-hidden="true"><i></i></div><svg class="field-svg" viewBox="${-W2} ${-H2} ${FIELD_W} ${FIELD_H}" aria-label="${t('field.aria')}">
    <defs><filter id="tree-blur"><feGaussianBlur stdDeviation="0.06"/></filter><clipPath id="field-clip">${slots.map((sl) => `<polygon points="${pts(sl)}"/>`).join('')}</clipPath></defs>
    <g clip-path="url(#field-clip)">
      <image href="${art}" x="${-W2}" y="${-H2}" width="${FIELD_W}" height="${FIELD_H}" preserveAspectRatio="xMidYMid slice"/>
      ${ore ? `<image class="field-ore" href="${miniTextureUrl(`ore_${ore}`)}" x="${-W2}" y="${-H2}" width="${FIELD_W}" height="${FIELD_H}" preserveAspectRatio="xMidYMid slice" opacity="${ORE_ALPHA}"/>` : ''}
      ${area ? fieldBuilt(area, FIELD_W, FIELD_H, esc(area.type === 'market' && !area.site ? t('bld.square') : builtTitle(area))) : ''}${area ? buildingArt(area.type, { building: area.site, title: esc(t(`eco.b.${area.type}`)), yard: false }) : ''}
      <path class="outer-ring" d="${slots.filter((sl) => sl.ring === 2).map(ring).join('')}"/>
      ${cells}
    </g>
    <path class="edge outer" d="${line(outlineOf(slots))}"/>
    <path class="edge inner" d="${line(outlineOf(slots.filter((sl) => sl.ring <= 1)))}"/>
    <g id="side-hint"></g><g id="pawn-layer"></g></svg>`;
  $('field').querySelector('.field-bg i').style.backgroundImage = `url("${art}")`;
}

// Топографическая миникарта домена (js/topomap.js): рисуется один раз, в блок ставится после его сборки.
function showDomainMap(world, s) {
  world.topo ??= drawTopo(world.sfc, s);
  world.topo.then(({ canvas, every }) => {
    const box = $('domain-map');
    if (!box) return;
    box.replaceChildren(canvas);
    $('domain-every').textContent = t('settle.contours', { n: fmt(every, every % 1 ? 1 : 0) });
  }).catch(() => $('domain-map')?.parentElement.remove()); // без высот — без миникарты
}

const when = (d, withTime) => new Date(d).toLocaleString(locale(), withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' });

function settlementSection(world, s, x, y) {
  const here = x === s.x && y === s.y;
  return `<section class="settlement"><h2><a href="/settlement/${s.id}">${esc(nm(s.name))}</a> <small>(${t(`settle.level.${s.level}`).toLowerCase()}${s.mine ? `, ${t('settle.mine')}` : ''})</small></h2>
    <p>${t('settle.lord', { name: esc(nm(s.lord)), house: esc(nm(s.house)) })}</p>
    ${(s.twins ?? []).map((tw) => `<p class="twin twin-${tw.kind === 'frenemy' ? 'frenemy' : 'brother'}">${t(`settle.twin.${tw.kind === 'frenemy' ? 'frenemy' : 'brother'}`, { name: `<a href="${fieldPath(tw.x, tw.y)}">${esc(nm(tw.name))}</a>`, house: esc(nm(tw.house)) })}</p>`).join('')}
    <figure class="domain-map"><div id="domain-map" role="img" aria-label="${esc(t('settle.map', { name: nm(s.name) }))}"></div>
    <figcaption>${esc(t('settle.map', { name: nm(s.name) }))}<br><span class="dim" id="domain-every"></span></figcaption></figure>
    <div class="box">${t('domain.size', { n: fmt(s.land), cells: plural(s.land, 'pl.cell'), area: fmt(s.land * HEX_AREA_QING, 2) })}.<br>${t('settle.founded', { date: when(s.founded_at) })}</div>
    ${here ? '' : `<a href="${fieldPath(s.x, s.y)}">${t('settle.centre')}</a>`}</section>`;
}

// Прогноз домена (js/forecast.js): считается один раз, когда известны соседи; показывается и до прихода лорда — место выбирают заранее.
function forecastBlock(world, x, y) {
  if (world.forecast === undefined) {
    world.forecast = 'wait';
    setTimeout(() => { // страница сначала показывается, потом считает
      if (signal?.aborted) return;
      try { world.forecast = forecast(world.sfc, { w: world.grid.maxX + 1, h: world.grid.maxY + 1 }, world.settlements, { x, y }); } catch (e) { console.error(e); world.forecast = 'failed'; }
      world.redraw?.();
    }, 30);
  }
  const f = world.forecast;
  if (f === 'failed' || !f) return '';
  if (f === 'wait') return `<p class="dim">${t('forecast.wait')}</p>`;
  const range = ([a, b]) => (a === b ? fmt(a) : `${fmt(a)}–${fmt(b)}`);
  return `<div class="box forecast"><b>${t('forecast.h')}</b>
    <p>${t('forecast.land', { n: fmt(f.land), cells: plural(f.land, 'pl.hex'), area: fmt(f.land * HEX_AREA_QING, 2) })}</p>
    <dl>${FORECAST_KINDS.filter((k) => f.kinds[k][1]).map((k) => `<dt>${t(`forecast.${k}`)}</dt><dd>${range(f.kinds[k])}</dd>`).join('')}</dl>
    <p>${t('forecast.near')}: ${f.near.length ? f.near.map((n) => `<a href="/settlement/${n.id}">${esc(nm(n.name))}</a> (${t('forecast.near.d', { d: fmt(Math.floor(n.d)) })})`).join(', ') : t('forecast.near.none')}.</p>
    <p class="dim">${t('forecast.note')}</p></div>`;
}

// Основание: форма, если клетка подходит, иначе причина. Окончательно решает сервер.
function foundSection(world, x, y, a) {
  if (world.offline) return `<section><p class="dim">${t('settle.offline')}</p></section>`;
  if (!world.me) return ''; // ответа сервера ещё нет
  const { me } = world, no = whyNot({ x, y }, groundCode(a.surface, a.water), world.settlements, me);
  if (no?.code === 'water') return ''; // на воде об основании речи нет
  const head = `<section class="found"><h2>${t('settle.h')}</h2>`;
  const have = me.lord && me.count ? `<p class="dim">${t('settle.have', { n: me.count, limit: me.limit })}</p>` : '';
  const seen = !no || no.code === 'wait' ? forecastBlock(world, x, y) : '';
  // земли мало даже для наименьшего домена: сервер откажет, форма не нужна
  if (world.forecast === null) return `${head}<p class="desc">${settleText('no_room')}</p>${have}</section>`;
  // действия на клетке — только там, где стоит пешка (автор, 24.12.2026): лорд должен стоять здесь
  const lord = world.pawnsLoaded ? myLord() : null;
  if (!no && lord && (lord.walk || lord.x !== x || lord.y !== y)) return `${head}<p class="desc">${t('settle.away', { name: esc(nm(lord.name)) })}</p>${have}${seen}</section>`;
  if (no) {
    const text = no.code === 'near' ? t('settle.near', { name: esc(nm(no.name)), d: fmt(Math.floor(no.d * 10) / 10, 1) })
      : settleText(no.code) + (no.code === 'wait' ? ` ${t('settle.next', { time: when(no.at, true) })}` : '');
    return `${head}<p class="desc">${text}</p>${have}${seen}</section>`;
  }
  return `${head}<p class="desc">${t('settle.p')}${me.count || me.next_at ? '' : ` ${t('settle.first')}`}</p>${have}${seen}
    <form id="found" autocomplete="off">${me.first_name
    ? `<p class="first-name">${t('settle.firstName', { name: `<b>${esc(nm(me.first_name))}</b>` })}</p>` // первый домен: «дом + stead», не вводится
    : `<label for="found-name">${t('settle.name')}</label>
    <input id="found-name" name="name" minlength="2" maxlength="40" required value="${esc(world.draft || '')}">`}
    <button class="btn">${t('settle.btn')}</button><p class="neg" id="found-err" role="alert"></p></form></section>`;
}

function info(world, x, y, terrain, a, w) {
  const { grid, props } = world;
  const parts = [];
  // всё, что построено на клетке (постройки, поселение), идёт в списке выше поверхности (автор, 24.12.2026)
  const dom = ownerOf(world.settlements, x, y);
  // постройка на гексе: площадь в центре поселения или то, что построил лорд (миграция 0016)
  if (dom && x === dom.x && y === dom.y && !(world.hex.eco?.open && hasMarket(world.hex.eco))) parts.push(`<section><h2>${t('bld.square')}</h2>
    <p class="desc">${firstSentence(t('bld.square.text'))} <a class="more" href="${encUrl('square')}">[…]</a></p></section>`);
  if (dom && world.hex.eco?.open) parts.push(placeSection(world.hex.cat, world.hex.eco, x, y));
  if (dom) parts.push(settlementSection(world, dom, x, y));
  if (terrain === 'outside') {
    parts.push(`<section><h2>${t('outside.h')}</h2><p>${t('outside.p', { x: fmt(grid.maxX), y: fmt(grid.maxY) })}</p></section>`);
  } else {
    const ter = TERRAIN[terrain];
    const sub = [];
    if (a.water === 'river' && a.surface) sub.push(t('bank', { name: esc(TERRAIN[a.surface]?.name.toLowerCase() || '') }));
    if ((terrain === 'coast' || terrain === 'bank') && a.surface) sub.push(esc(TERRAIN[a.surface]?.name.toLowerCase() || ''));
    if (a.elevation) sub.push(a.elevation[1] == null ? t('elev.from', { a: a.elevation[0] }) : t('elev.range', { a: a.elevation[0], b: a.elevation[1] }));
    const nearRiver = hexArea(x, y, 1).some((h) => h.ring && terrainAt(world, h.x, h.y).terrain === 'river');
    const q = quality(terrain, a, x, y, nearRiver);
    const box = [];
    for (const b of bonuses(terrain, q, a.surface)) box.push(b.value ? `${esc(b.name)} ${signed(b.value)}` : esc(b.name));
    const det = [];
    for (const d of a.deposits) det.push(`${t('mining')}${d.resources.map((r) => esc(RESOURCE_NAMES[r])).join(', ')} <span class="dim">(${'●'.repeat(d.richness)}${'○'.repeat(3 - d.richness)})</span>`);
    // дерево растёт над почвой: его блок — первым (автор, 23.12.2026)
    if (a.tree && !isCleared(x, y)) { // вырубленные деревья — уже не объект гекса (docs/felling.md)
      // как в правом меню Lands of Lords (образец автора, 23.12.2026): без фото, коротко и «[…]» — статья в энциклопедии
      const sp = TREES[a.tree.species], url = encUrl(a.tree.species, 'trees'); // без числа деревьев (автор, 01.01.2027)
      parts.push(`<section class="trees">
        <h2>${trl(sp.name)} <small>(${stageLabel(a.tree).toLowerCase()})</small></h2>
        <p class="desc">${firstSentence(trl(sp.text))}${url ? ` <a class="more" href="${url}">[…]</a>` : ''}</p>
        <div class="box"><span class="ico">🌡</span>${t('trees.climate', { a: sp.tmin, b: '+' + sp.tmax })}</div>
      </section>`);
    }
    parts.push(`<section>
      <h2>${ter.name}${sub.length ? ` <small>(${sub.join(', ')})</small>` : ''}</h2>
      <p class="desc">${encUrl(terrain) ? `${firstSentence(ter.text, ter.name)} <a class="more" href="${encUrl(terrain)}">[…]</a>` : ter.text}</p>
      ${q ? stars(q) : `<p class="dim">${t('noQuality')}</p>`}
      ${box.length ? `<div class="box">${box.join(',<br>')}.</div>` : ''}
      ${det.length ? `<div class="box">${det.join('<br>')}</div>` : ''}
    </section>`);
  }
  parts.push(`<section><h2>${w.name}</h2><div class="box"><span class="ico">🌡</span>${w.temp > 0 ? '+' : ''}${w.temp} °C. <span class="ico">🙂</span>${signed(w.comfort)}.</div></section>`);

  if (!dom && terrain !== 'outside') parts.push(foundSection(world, x, y, a));
  // «Материк» в данных — общее слово, а не имя собственное: переводится
  const cname = !props.name || props.name === 'Материк' ? t('continent') : esc(props.name);
  parts.push(`<section class="continent"><h2>${cname}</h2>
    <p>${t('continent.area', { qing: fmt(props.area_qing, 0) })}<br>
    ${world.total == null ? '' : `${fmt(world.total)} ${plural(world.total, 'pl.domain')}`}</p>
    ${dom || !world.me ? '' : `<p class="dim">${t('noDomain')}</p>`}</section>`);
  $('info').innerHTML = parts.join('');
  if (dom) showDomainMap(world, dom);
}

if (cell) {
  const { x, y } = cell, code = cell.canonical;
  document.title = t('title.cellCode', { code });
  $('code').textContent = code;
  $('back').href = `/map?at=${code}`;
  $('tb-back').href = `/map?at=${code}`;
  // поселения и то, что может лорд игрока, — с сервера; страница показывается, не дожидаясь их
  const people = Promise.all([account.settlements.map({ x, y, r: 100 }), account.settlements.me()]);
  let firstHex = account.economy.hex(x, y); // постройки спрашиваются сразу: чей гекс, сервер знает и сам (ничей — пустой ответ)
  for (const p of [people, firstHex, account.economy.catalog()]) p.catch(() => { /* разбирается ниже */ });
  const [world] = await Promise.all([
    loadWorld(),
    loadTrees(), // слой лесов (js/trees.js); без него клетка показывается без деревьев
  ]);
  world.hex = { state: 'load', cat: null, eco: null }; // постройки домена, если гекс в нём
  world.settlements = []; world.me = null; world.total = null; world.offline = false;
  await inParts(world.surface.prepare(hexArea(x, y, 3))); // местность клетки, мини-карты и их соседей — частями
  if (signal?.aborted) return; // игрок уже ушёл на другую страницу
  let { terrain, a } = terrainAt(world, x, y);
  const w = weather(x, y, new Date(), a, terrain === 'outside' ? 'sea' : terrain);
  const render = () => {
    document.title = terrain !== 'outside' ? `${TERRAIN[terrain].name} ${code} — World of Rulers` : t('title.cellCode', { code });
    drawMini(world, x, y, w);
    $('tab-hint').innerHTML = `<span class="wi">${w.icon}</span> ${w.temp > 0 ? '+' : ''}${w.temp} °C · <b>${code}</b>`;
    info(world, x, y, terrain, a, w);
    drawPawnDots(world, x, y);
  };
  world.redraw = () => { // прогноз готов: блок сведений собирается заново, набранное название не теряется
    const had = document.activeElement?.id === 'found-name';
    info(world, x, y, terrain, a, w); renderActs();
    if (had) $('found-name')?.focus();
  };
  render();
  // ---------- пешки: персонажи на поле клетки (js/pawns.js) ----------
  // Пешка — миниатюра лорда размером в одно место поля (1/7 внутреннего гекса). Свою можно выбрать касанием
  // (подсветка синим) и перетащить на другое место внутри клетки или за грань — на соседнюю; чужие видны, но не выбираются.
  // Действия на клетке доступны, только если выбранная пешка стоит здесь.
  const f3 = (v) => v.toFixed(3);
  const hexPts = (k = 1) => Array.from({ length: 6 }, (_, i) => { const an = -Math.PI / 2 + (i * Math.PI) / 3; return `${f3(Math.cos(an) * SLOT_R * k)},${f3(Math.sin(an) * SLOT_R * k)}`; }).join(' ');
  const pawnArt = (p) => lordMiniature(p.look, p.sex, { label: t('pawn.aria', { name: nm(p.name), house: nm(p.house) }) })
    .replace('<svg ', `<svg x="-0.5" y="${f3(-SLOT_R)}" width="1" height="${f3(2 * SLOT_R)}" `)
    || `<polygon points="${hexPts(0.96)}" fill="#4d4a40" stroke="#c9a55c" stroke-width=".04"/><text class="pawn-letter" y=".12">${esc((nm(p.name) || '?')[0])}</text>`;
  const isWater = () => terrain === 'outside' || !!a?.water;
  let busy = false, actMsg = '';
  let drag = null; // своя пешка в руке: пока её тащат, слой не перерисовывается, иначе она выпадет
  const selectedMine = () => { const id = selectedPawn(); return id ? minePawn(id) : null; };
  function drawPawns() {
    const layer = document.getElementById('pawn-layer');
    if (!layer || drag) return;
    const sel = selectedPawn();
    // выбранная — последней, поверх соседних
    layer.innerHTML = layoutOnField(pawnsAt(x, y)).sort((u, v) => (u.pawn.id === sel) - (v.pawn.id === sel)).map(({ pawn: p, x: px, y: py }) => {
      const on = p.mine && p.id === sel, mark = pawnMark(p, pawnsState().at);
      const who = t('pawn.aria', { name: esc(nm(p.name)), house: esc(nm(p.house)) }) + (p.mine ? ` (${t('pawn.yours')})` : '') + (mark ? `, ${t(mark.label)}` : '');
      return `<g class="pawn${p.mine ? ' mine' : ''}${on ? ' sel' : ''}" data-pawn="${p.id}" transform="translate(${f3(px)} ${f3(py)})"><title>${who}</title>`
        + (on ? `<polygon class="pawn-halo" points="${hexPts(1.08)}"/>` : '')
        + pawnArt(p) + (on ? `<polygon class="pawn-ring" points="${hexPts(1.0)}"/>` : '')
        // подпись имени внизу пешки, внутри её гекса (не на рамке), как на карточках персонажей в образце автора (Lands of Lords)
        + `<text class="pawn-name" y="${f3(SLOT_R * 0.5)}">${esc(nm(p.name).length > 12 ? nm(p.name).slice(0, 11) + '…' : nm(p.name))}</text>`
        + (mark ? `<g class="pawn-works" transform="translate(.31 -.3) scale(.16)">${mark.icon}</g>` : '')
        + `<polygon class="pawn-hit" points="${hexPts(1)}"/></g>`;
    }).join('');
  }
  // список своих персонажей слева: где стоит каждый; касание выбирает
  function renderUnits() {
    const box = document.querySelector('.units');
    if (!box) return;
    const st = pawnsState(), sel = selectedPawn();
    const rows = st.mine.map((p) => {
      const at = whereIs(p);
      const where = !at ? t('pawn.off') : at.walking ? t('pawn.walks', { code: formatCode(p.x, p.y), time: duration(at.left) }) : p.x === x && p.y === y ? t('pawn.here') : t('pawn.at', { code: formatCode(p.x, p.y) });
      const mini = lordMiniature(p.look, p.sex) || '';
      return `<button type="button" class="unit${p.id === sel ? ' sel' : ''}" data-unit="${p.id}" aria-pressed="${p.id === sel}" title="${esc(t(p.id === sel ? 'pawn.unpick' : 'pawn.pick', { name: nm(p.name) }))}">
        <span class="unit-mini">${mini}${busyBadge(p, st.at)}</span><span class="unit-txt"><b>${esc(nm(p.name))}</b><span class="dim unit-where">${esc(where)}</span></span></button>`;
    }).join('');
    box.innerHTML = `<h2>${t('pawn.chars.h')}</h2>${rows || `<p class="dim">${t(st.error && !st.loaded ? 'pawn.chars.offline' : st.loaded ? 'pawn.chars.none' : 'pawn.chars.load')}</p>`}`;
  }
  // Панель «Движение» (образец автора, 24.12.2026): портрет, внизу время в пути и время прибытия, справа — кнопка:
  // ▶ начинает переход, «Отменить» прерывает идущий.
  const link = (c) => `<a href="${fieldPath(c.x, c.y)}">${formatCode(c.x, c.y)}</a>`;
  const moveCard = (p, sec, button, to = '') => `<div class="move-card" data-move="${p.id}">
    <div class="move-top"><b><a href="${encUrl('move')}">${t('pawn.move.h')}</a> <a class="move-help" href="${encUrl('move')}" title="${t('pawn.move.help')}" aria-label="${t('pawn.move.help')}">?</a>${to ? ` <span class="dim">${to}</span>` : ''}</b>
      <span class="move-face" title="${esc(nm(p.name))}">${lordMiniature(p.look, p.sex) || ''}${busyBadge(p, pawnsState().at)}</span></div>
    <svg class="move-arrow" viewBox="0 0 100 80" aria-hidden="true"><path d="M4 78C14 44 34 26 62 22L58 6 96 26 72 56 67 40C42 42 22 54 4 78Z"/></svg>
    ${button}
    <div class="move-foot"><i class="move-fill" style="width:${f3(100 * walked(p))}%"></i><span title="${t('pawn.move.time')}" data-left>${duration(sec)}</span><span title="${t('pawn.move.arrival')}" data-at>${arrival(sec)}</span></div></div>`;
  // доля пройденного пути идущей пешкой, 0–1: заполняет полосу внизу панели «Движение»
  const walked = (p) => { const at = whereIs(p); return at?.walking && at.road.sec > 0 ? Math.min(1, Math.max(0, 1 - at.left / at.road.sec)) : 0; };
  let road = null, roadKey = ''; // дорога выбранной пешки сюда: null — ещё ищется
  function findRoad(p) {
    const key = p && p.x != null && !p.walk && !(p.x === x && p.y === y) && !isWater() ? `${p.id}:${p.x},${p.y}` : '';
    if (key === roadKey) return;
    roadKey = key; road = null;
    if (key) routeTo(p, { x, y }).then((r) => { if (roadKey !== key || signal?.aborted) return; road = r; if (r.code === 'offline') roadKey = ''; renderActs(); });
  }
  // вкладки действий: выбранная помнится в пределах вкладки браузера, как и выбранная пешка
  const ACT_KEY = 'wor-act-tab';
  let actTab = 'misc';
  try { const k = sessionStorage.getItem(ACT_KEY); if (ACT_TABS.includes(k)) actTab = k; } catch { /* без хранилища */ }
  const drawTabs = () => { document.querySelector('.act-tabs').innerHTML = tabsHtml(actTab); $('act-panel').setAttribute('aria-labelledby', `act-tab-${actTab}`); };
  function setActTab(k, focus = false) {
    actTab = k;
    try { sessionStorage.setItem(ACT_KEY, k); } catch { /* без хранилища */ }
    drawTabs(); renderActs();
    if (focus) $(`act-tab-${k}`).focus();
  }
  drawTabs();
  document.querySelector('.act-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) setActTab(b.dataset.act, true); });
  document.querySelector('.act-tabs').addEventListener('keydown', (e) => { // стрелки листают вкладки, а не соседние клетки
    const n = ACT_TABS.length, i = ACT_TABS.indexOf(actTab), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key];
    if (to == null) return;
    e.preventDefault(); e.stopPropagation();
    setActTab(ACT_TABS[(to + n) % n], true);
  });
  // всё, кроме «Различных действий»: на гексе, где стоит выбранный, — что здесь можно: основать поселение, а в своём домене — строить
  let hexRead = 0; // когда в последний раз спросили о закончившейся стройке
  let razeAsk = false; // «Снести» нажато один раз
  function tabPanel(p, at, standsHere) {
    const name = esc(nm(p.name)), dom = ownerOf(world.settlements, x, y);
    const text = !at ? t('acts.off', { name }) : at.walking ? t('acts.walks', { name }) : !standsHere ? t('acts.away', { name })
      : actTab === 'build' && dom ? buildPanel({ hex: world.hex, dom, x, y, lord: p.id, raze: razeAsk, busy, face: miniatureOf(p), book: world.hex.state === 'ready' ? almanac(() => { if (!signal?.aborted) renderActs(); }) : null })
      : actTab === 'build' && $('found') ? `${t('acts.found')}<br><button type="button" class="btn pawn-go" id="to-found">${t('acts.found.btn')}</button>` : t(`acts.${actTab}.none`);
    return `<h2 class="act-h">${t(`acts.${actTab}`)}</h2>${text}`;
  }
  // журнал клетки: сервер отдаёт его, только пока здесь стоит свой персонаж; читается заново, когда меняется, кто стоит
  let logKey = null, logState = 'load';
  const drawLog = () => { $('cell-log').innerHTML = logHtml(logState); };
  function readLog() {
    const st = pawnsState();
    if (!st.loaded) { logState = st.error ? 'offline' : 'load'; drawLog(); return; }
    const here = pawnsAt(x, y), key = here.some((p) => p.mine) ? here.map((p) => p.id).join() : '';
    if (key === logKey) return;
    if (!key || !logKey) { logState = key ? 'load' : 'away'; drawLog(); }
    logKey = key;
    if (key) account.pawns.log(x, y).then((l) => l ?? 'away', () => 'offline').then((l) => {
      if (logKey !== key || signal?.aborted) return;
      if (l === 'offline') logKey = null; // следующее обновление пешек попробует снова
      logState = l; drawLog();
    });
  }
  // нижняя панель действий: что можно делать выбранной пешкой здесь
  function renderActs() {
    const panel = document.querySelector('.act-panel'), going = document.getElementById('marches');
    if (!panel) return;
    wallet.load(account.tokens, renderActs);
    panel.removeAttribute('data-i18n');
    const p = selectedMine(), at = whereIs(p), standsHere = !!at && !at.walking && p.x === x && p.y === y;
    findRoad(p);
    // идущие сюда — и выбранный, куда бы ни шёл, — над вкладками действий
    going.innerHTML = pawnsState().mine.filter((q) => q.walk && (q === p || (q.x === x && q.y === y))).map((q) => moveCard(q, whereIs(q).left,
      `<button type="button" class="btn move-stop" data-stop="${q.id}" title="${esc(t('pawn.move.stop.t', { name: nm(q.name) }))}"${busy ? ' disabled' : ''}>${t('pawn.move.stop')}</button>${rushBlock('march', q.id, whereIs(q).left, { off: busy ? ' disabled' : '' })}`,
      q.x === x && q.y === y ? '' : t('pawn.move.to', { code: link(q) }))).join('');
    panel.classList.remove('has-move');
    const err = actMsg ? `<p class="neg" role="alert">${esc(actMsg)}</p>` : '';
    if (!p) { // на телефоне список персонажей скрыт за вкладкой, поэтому выбрать можно и здесь
      const pick = pawnsState().mine.filter((q) => !q.walk).map((q) => `<button type="button" class="act-pick" data-pick="${q.id}" title="${esc(t('pawn.pick', { name: nm(q.name) }))}"><span class="act-face">${lordMiniature(q.look, q.sex) || ''}${busyBadge(q, pawnsState().at)}</span><b>${esc(nm(q.name))}</b></button>`).join('');
      panel.innerHTML = t('act.none') + (pick && `<div class="act-picks">${pick}</div>`) + err;
      return;
    }
    if (actTab !== 'misc') { panel.innerHTML = tabPanel(p, at, standsHere) + err; return; }
    const name = esc(nm(p.name));
    let html;
    if (standsHere) html = `${t('pawn.act.here', { name })} ${t('pawn.act.drag')}`;
    else if (at?.walking) html = t('pawn.act.walks', { name, code: link(p) });
    else if (isWater()) html = `${at ? t('pawn.act.away', { name, code: link(p) }) : ''}<br><span class="dim">${t('pawn.water')}</span>`;
    else if (!at) { account.pawns.warm(); html = `${t('pawn.act.off', { name })}<br><button type="button" class="btn pawn-go" id="pawn-here"${busy ? ' disabled' : ''}>${t(busy ? 'pawn.busy' : 'pawn.act.appear')}</button>`; }
    else if (!road) html = t('pawn.move.search');
    else if (road.code) html = `${t('pawn.act.away', { name, code: link(p) })}<p class="neg">${esc(pawnError(road.code))}</p>`;
    else {
      panel.classList.add('has-move');
      account.pawns.warm(); // пока игрок смотрит на время в пути, серверная функция просыпается
      html = moveCard(p, road.sec, `<button type="button" class="move-go" id="move-go" title="${t('pawn.move.go')}" aria-label="${t('pawn.move.go')}"${busy ? ' disabled' : ''}>▶</button><kbd aria-hidden="true">G</kbd>`);
    }
    panel.innerHTML = html + err;
  }
  // каждую секунду: сколько осталось идущим, во сколько придёт, если выйти сейчас
  const ticking = setInterval(() => {
    if (document.visibilityState === 'hidden') return;
    for (const card of document.querySelectorAll('.move-card')) {
      const p = minePawn(Number(card.dataset.move)), at = whereIs(p);
      if (at?.walking) {
        card.querySelector('[data-left]').textContent = duration(at.left);
        card.querySelector('.move-fill').style.width = `${f3(100 * walked(p))}%`;
      } else if (road?.sec) card.querySelector('[data-at]').textContent = arrival(road.sec);
    }
    for (const b of document.querySelectorAll('.units .unit')) {
      const p = minePawn(Number(b.dataset.unit)), at = whereIs(p);
      if (at?.walking) b.querySelector('.unit-where').textContent = t('pawn.walks', { code: formatCode(p.x, p.y), time: duration(at.left) });
    }
    if (pawnsState().mine.some((p) => p.walk)) drawPawnDots(world, x, y);
    if (!busy && Date.now() - hexRead > 5000 && tickSites(document.querySelector('.act-panel'))) { hexRead = Date.now(); readHex().then(readBuilt).then(renderActs); } // стройка закончилась
  }, 250);
  signal?.addEventListener('abort', () => clearInterval(ticking), { once: true });
  const lordHere = () => { const l = myLord(); return !!l && !l.walk && l.x === x && l.y === y; };
  let wasHere = null;
  const refreshPawns = () => {
    drawPawns(); renderUnits(); drawPawnDots(world, x, y);
    world.pawnsLoaded = pawnsState().loaded;
    const h = world.pawnsLoaded ? lordHere() : null;
    if (h !== wasHere) { wasHere = h; render(); } // основание поселения зависит от того, стоит ли здесь лорд
    renderActs(); readLog(); // после render: вкладка «Строительство» смотрит, есть ли форма основания
  };
  /** Приказ пешке: order — обещание сервера; ошибка показывается в панели. true — принят. */
  const command = async (order) => {
    busy = true; actMsg = ''; renderActs();
    let ok = true;
    try { await order(); } catch (err) { ok = false; roadKey = ''; actMsg = pawnError(err.code); }
    busy = false;
    if (!signal?.aborted) refreshPawns();
    return ok;
  };
  // ---------- постройки на гексе (js/cellbuild.js) ----------
  let hexAsk = 0; // ответ, который старше последнего действия, не показывается
  async function readHex() {
    if (!ownerOf(world.settlements, x, y)) return;
    const mine = ++hexAsk, asked = firstHex ?? undefined;
    firstHex = null;
    let hex;
    try {
      const [cat, eco] = await Promise.all([world.hex.cat ?? account.economy.catalog(), loadHex(account.economy, x, y, asked)]);
      hex = { state: 'ready', cat, eco };
    } catch { hex = { ...world.hex, state: 'offline' }; }
    if (signal?.aborted || mine !== hexAsk) return;
    world.hex = hex;
    world.redraw(); field();
  }
  async function construct(kind, { type, n, to, version }) {
    const dom = ownerOf(world.settlements, x, y);
    if (kind === 'retry') { world.hex = { ...world.hex, state: 'load' }; renderActs(); readHex(); return; }
    if (kind === 'raze' && !razeAsk) { razeAsk = true; renderActs(); document.querySelector('[data-bld="raze"]')?.focus(); return; }
    busy = true; actMsg = ''; razeAsk = false; renderActs();
    let now = null; // хозяйство после действия — ответ сервера
    try { now = await economyDo(account.economy, dom.id, kind, kind === 'cancel_build' || kind === 'pause' ? { n: Number(n) } : { type, x, y, ...(to ? { to: Number(to) } : {}), ...(version ? { version: Number(version) } : {}), ...(type && swapOf(dom.id, type) ? { swap: swapOf(dom.id, type) } : {}) }); } catch (err) { actMsg = economyError(err.code) || accountError(err.code); }
    if (signal?.aborted) return;
    if (kind === 'build' || kind === 'fell' || kind === 'cancel_build') reloadPawns(); // песочные часы на пешке
    if (now?.open && (kind === 'build' || kind === 'supply')) { // всё нужное уже в ответе, второй раз не спрашиваем
      hexAsk++;
      world.hex = { ...world.hex, state: 'ready', eco: { ...world.hex.eco, ...now, ...(kind === 'build' ? { fits: [], why: {} } : {}) } }; // на занятом гексе больше ничего не начать
      if (kind === 'build') readBuilt();
      busy = false; world.redraw(); field();
    } else await Promise.all([readHex(), readBuilt()]); // снос, отмена, отказ: показать, как на самом деле
    busy = false;
    if (signal?.aborted) return;
    if (['pause', 'resume', 'repair', 'tool', 'equip'].includes(kind)) pawnsAgain(); // лорд начал или бросил работу: значок на пешке (pawn_works)
    logKey = null; readLog(); renderActs();
  }
  async function go() {
    const p = selectedMine(), way = road;
    if (!p || busy || !way?.dirs || !document.getElementById('move-go')) return;
    if (await command(() => marchPawn(p.id, { x, y }, way))) selectPawn(null); // в пути действовать нельзя — выбор снимается
  }
  document.querySelector('.actions').addEventListener('toggle', (e) => { if (e.target.matches?.('.alm-more')) keepOpen(e.target.open); }, true);
  document.querySelector('.actions').addEventListener('click', (e) => {
    const p = selectedMine(), stop = e.target.closest('[data-stop]');
    if (busy) return;
    const pick = e.target.closest('[data-pick]');
    if (pick) { actMsg = ''; selectPawn(Number(pick.dataset.pick)); return; }
    const dom = ownerOf(world.settlements, x, y);
    if (dom && world.hex.state === 'ready' && goodClick(e, { api: account.economy, home: dom, cat: world.hex.cat, eco: () => world.hex.eco, signal, changed: renderActs,
      got: (now) => { hexAsk++; if (now) world.hex = { ...world.hex, eco: { ...world.hex.eco, ...now } }; renderActs(); } })) return;
    if (rushClick(e, { api: account.tokens, busy: (on) => { busy = on; if (on) actMsg = ''; renderActs(); }, failed: (text, code) => { actMsg = text || accountError(code); renderActs(); },
      done: ({ kind }) => { reloadPawns(); if (kind !== 'march') readHex().then(readBuilt).then(renderActs); } })) return; // часы на пешке, гекс после стройки
    const bld = e.target.closest('[data-bld]');
    if (bld) { construct(bld.dataset.bld, bld.dataset); return; }
    if (e.target.closest('#to-found')) { setTab('info'); $('found').scrollIntoView({ behavior: 'smooth', block: 'center' }); ($('found-name') ?? $('found').querySelector('button')).focus({ preventScroll: true }); return; }
    if (stop) { const id = Number(stop.dataset.stop); command(() => stopPawn(id)); } else if (e.target.closest('#move-go')) go();
    else if (e.target.closest('#pawn-here') && p) command(() => appearPawn(p.id, { x, y })).then((ok) => { if (ok) setPendingMove(null); });
  });
  window.addEventListener('keydown', (e) => { // G — начать движение, на любой раскладке
    if (e.code !== 'KeyG' || e.repeat || e.target.closest?.('input, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    go();
  }, { signal });
  document.querySelector('.units').addEventListener('click', (e) => {
    const b = e.target.closest('[data-unit]');
    if (!b) return;
    const id = Number(b.dataset.unit);
    actMsg = '';
    selectPawn(selectedPawn() === id ? null : id);
  });
  // поле: касание своей пешки — выбрать/снять выбор, перетаскивание — на другое место этой клетки,
  // а за внешнюю грань гекса — на соседний гекс в ту сторону (автор, 25.12.2026), по обычным правилам движения
  {
    const svgPoint = (e) => {
      const svg = document.querySelector('.field-svg'), m = svg?.getScreenCTM();
      if (!m) return null;
      const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
      return { x: pt.x, y: pt.y };
    };
    $('field').addEventListener('pointerdown', (e) => {
      const g = e.target.closest('.pawn.mine');
      if (!g || e.button > 0 || busy) return;
      const pt = svgPoint(e);
      if (!pt) return;
      e.preventDefault();
      try { $('field').setPointerCapture(e.pointerId); } catch { /* указатель уже ушёл */ }
      const id = Number(g.dataset.pawn), tr = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(g.getAttribute('transform'));
      account.pawns.warm(); // за грань — это уже переход
      drag = { id, g, pointer: e.pointerId, start: pt, from: { x: +tr[1], y: +tr[2] }, moved: false };
    });
    // Подсказка у грани: стрелка и адрес соседнего гекса, куда уйдёт пешка; красная — туда не встать (вода).
    let side = null;
    function showSide(key) {
      if (key === side) return;
      side = key;
      const box = document.getElementById('side-hint');
      if (!box) return;
      if (!key) { box.innerHTML = ''; return; }
      const to = neighbor(x, y, key), c = hexCenter(x, y), n = hexCenter(to.x, to.y), ux = n.X - c.X, uy = c.Y - n.Y; // к соседу, y вниз
      box.innerHTML = `<g class="side-arrow" transform="translate(${f3(ux * 1.75)} ${f3(uy * 1.75)}) rotate(${f3((Math.atan2(uy, ux) * 180) / Math.PI)})"><path d="M-.3 -.13H.05V-.32L.5 0 .05 .32V.13H-.3Z"/></g>
        <text class="side-code" x="${f3(ux * 0.68)}" y="${f3(uy * 1.05)}">${formatCode(to.x, to.y)}</text>`;
      landCode(to).then((bad) => { if (side === key && bad === 'water') box.classList.add('bad'); });
      box.classList.remove('bad');
    }
    /** Пешку вытащили за грань: она идёт на соседний гекс, а игрок остаётся на этой странице (автор, 31.12.2026); дорога и «Отменить» — на панели. */
    async function leave(id, key) {
      const to = neighbor(x, y, key);
      await command(async () => {
        const way = await routeTo({ x, y }, to);
        if (way.code) throw Object.assign(new Error(way.code), { code: `pawn_${way.code}` });
        await marchPawn(id, to, way, false);
      });
    }
    $('field').addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.pointer) return;
      const pt = svgPoint(e);
      if (!pt) return;
      const dx = pt.x - drag.start.x, dy = pt.y - drag.start.y;
      if (!drag.moved && Math.hypot(dx, dy) < 0.12) return;
      if (!drag.moved) { drag.moved = true; drag.g.classList.add('dragging'); drag.g.parentNode.appendChild(drag.g); }
      drag.g.setAttribute('transform', `translate(${f3(drag.from.x + dx)} ${f3(drag.from.y + dy)})`);
      const slot = slotNear(drag.from.x + dx, drag.from.y + dy);
      showSide(slot == null ? sideOf(drag.from.x + dx, drag.from.y + dy) : null);
      document.querySelectorAll('.field-svg .slot').forEach((el) => el.classList.toggle('drop', slot != null && Number(el.dataset.slot) === PAWN_SLOTS[slot].field));
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.pointer) return;
      const d = drag; drag = null;
      showSide(null);
      document.querySelectorAll('.field-svg .slot.drop').forEach((el) => el.classList.remove('drop'));
      if (!d.moved) { // касание
        if (e.type === 'pointerup') { actMsg = ''; selectPawn(selectedPawn() === d.id ? null : d.id); }
        return;
      }
      const pt = e.type === 'pointerup' ? svgPoint(e) : null;
      const p = pawnsState().mine.find((q) => q.id === d.id);
      if (!pt || !p) { drawPawns(); return; }
      const px = d.from.x + pt.x - d.start.x, py = d.from.y + pt.y - d.start.y, slot = slotNear(px, py);
      if (slot === p.slot) { drawPawns(); return; } // то же место — обратно
      selectPawn(d.id);
      if (slot == null) { // пока сервер отвечает, пешка ждёт у грани; отказ вернёт её на место (refreshPawns)
        leave(d.id, sideOf(px, py));
        drawPawns();
        const g = document.querySelector(`#pawn-layer [data-pawn="${d.id}"]`);
        g?.setAttribute('transform', `translate(${f3(px)} ${f3(py)})`); g?.classList.add('dragging');
        return;
      }
      command(() => movePawn(d.id, slot));
    };
    $('field').addEventListener('pointerup', end);
    $('field').addEventListener('pointercancel', end);
    // Телефон: без этого палец на своей пешке прокручивает страницу, браузер отменяет перетаскивание (pointercancel),
    // и пешка возвращается на место — touch-action у элементов внутри SVG браузеры соблюдают не везде.
    $('field').addEventListener('touchstart', (e) => { if (e.target.closest('.pawn.mine')) e.preventDefault(); }, { passive: false, signal });
    $('field').addEventListener('dragstart', (e) => e.preventDefault(), { signal }); // картинку портрета мышью не утащить
    // Касание свободного места гекса — выбранная своя пешка, стоящая здесь, переходит туда
    // (второй способ рядом с перетаскиванием: выбрать пешку, затем место).
    $('field').addEventListener('click', (e) => {
      if (busy || e.target.closest('.pawn')) return;
      const el = e.target.closest('.slot'), p = selectedMine();
      if (!el || !p || p.walk || p.x !== x || p.y !== y) return;
      const to = PAWN_SLOTS.find((s) => s.field === Number(el.dataset.slot));
      if (!to || to.i === p.slot) return;
      command(() => movePawn(p.id, to.i));
    }, { signal });
  }
  onSelect(() => { drawPawns(); renderUnits(); drawPawnDots(world, x, y); renderActs(); }, signal);
  watchPawns(refreshPawns, signal);
  // руда — прозрачным рисунком поверх фото поверхности, как на картах; название скрыто до домена (автор, 22.12.2026).
  // Кроме железа: в домене у него фото руды вместо поверхности, вне домена его не видно
  // клетка с деревьями — фото её породы и возраста (автор, 23.12.2026); руда важнее,
  // а в центре поселения стоит площадь, под ней остаётся фото почвы
  // застроенная клетка — площадь шестиугольником во всё поле (автор, 30.12.2026; js/builtarea.js): под ней фото почвы,
  // без деревьев. Площадь в центре поселения стоит всегда, даже пока список построек не пришёл.
  const field = () => {
    const square = world.settlements.some((s) => s.x === x && s.y === y), place = placeAt(world.hex.cat, world.hex.eco, x, y);
    const area = builtAt(x, y) ?? (place ? { type: place.type, site: place.site != null && place.op !== 'repair' } : square ? { type: 'market', site: false } : null);
    const iron = a?.revealed && a.ore === 'iron', ore = a?.ore && a.ore !== 'iron' && !area ? a.ore : null;
    const photo = iron ? orePhotoUrl(a.ore) : a?.tree && !area && !ore && !isCleared(x, y) ? fieldTreeUrl(a.tree.species, a.tree.stage, a.tree.dead) : null;
    drawField(looksAs(terrain, a), x, y, a && a.surface, photo, area, ore);
    drawPawns();
  };
  // постройки вокруг клетки (её и двух колец мини-карты): после стройки и сноса — заново
  const redraw = () => { drawMini(world, x, y, w); drawPawnDots(world, x, y); field(); };
  const readBuilt = () => {
    account.settlements.places({ x, y, r: 3 }).then((list) => { if (!signal?.aborted && mergeBuilt(list, { x, y }, 3)) redraw(); }).catch(() => { /* сервер недоступен — без построек */ });
    // вырубленные деревья: мини-карта, поле и блок деревьев в сведениях (docs/felling.md)
    account.settlements.felled({ x, y, r: 3 }).then((list) => { if (!signal?.aborted && mergeCleared(list, { x, y }, 3)) { redraw(); world.redraw(); } }).catch(() => { /* старый сервер — без вырубки */ });
  };
  field(); readBuilt();
  people.then(([map, me]) => {
    Object.assign(world, { settlements: map.settlements, total: map.total, me });
    ({ terrain, a } = terrainAt(world, x, y));
    render(); renderActs();
    if (a?.revealed) field(); // в домене руда открыта, в центре — площадь
    if ($('found')) account.settlements.warm();
    readHex();
  }).catch(() => { world.offline = true; render(); });
  // основание поселения: сервер бросает форму домена, после успеха страница открывается заново
  $('info').addEventListener('input', (e) => { if (e.target.id === 'found-name') world.draft = e.target.value; });
  $('info').addEventListener('submit', async (e) => {
    if (e.target.id !== 'found') return;
    e.preventDefault();
    const btn = e.target.querySelector('button');
    btn.disabled = true; btn.textContent = t('settle.busy'); $('found-err').textContent = '';
    const name = $('found-name') ? cleanName($('found-name').value) : ''; // первому домену название даёт сервер
    const bad = $('found-name') && (!latinNameOk(name) ? 'bad_name' : nameBanned(name) ? 'banned_name' : null);
    if (bad) { btn.disabled = false; btn.textContent = t('settle.btn'); $('found-err').textContent = settleText(bad); return; }
    try { await account.settlements.found(x, y, name); location.reload(); } catch (err) {
      if (!$('found')) return;
      const b = $('found').querySelector('button');
      b.disabled = false; b.textContent = t('settle.btn');
      $('found-err').textContent = hasSettleError(err.code) ? settleText(err.code) : accountError(err.code);
    }
  });
  // смена языка: всё, что собрано из строк, перерисовывается; картинка поля остаётся
  onLangChange(() => {
    render();
    document.querySelector('.field-svg')?.setAttribute('aria-label', t('field.aria'));
    $('copy').textContent = t('copy');
    $('dist-out').innerHTML = '';
    drawPawns(); renderUnits(); drawTabs(); renderActs(); drawLog();
  }, signal);

  // телефон: вкладки под полем переключают, какой блок показан (на широком экране видны все)
  // выбранная вкладка помнится в пределах вкладки браузера: переход на соседнюю клетку
  // (мини-карта, клавиши) не сбрасывает «Окрестности» обратно на «Сведения»
  const TAB_KEY = 'wor-cell-tab', MINI_KEY = 'wor-cell-mini';
  const store = (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { /* без хранилища */ } };
  const stored = (k) => { try { return sessionStorage.getItem(k); } catch { return null; } };
  const setTab = (tab) => {
    document.body.dataset.tab = tab;
    document.querySelectorAll('.tabs [data-tab]').forEach((o) => o.setAttribute('aria-selected', String(o.dataset.tab === tab)));
  };
  document.querySelectorAll('.tabs [data-tab]').forEach((b) => b.addEventListener('click', () => { setTab(b.dataset.tab); store(TAB_KEY, b.dataset.tab); }));
  if (stored(TAB_KEY) === 'near') setTab('near');
  // пришли с мини-карты — на телефоне сразу показываем мини-карту, а не верх страницы
  $('mini').addEventListener('click', (e) => { if (e.target.closest('a')) store(MINI_KEY, '1'); });
  if (stored(MINI_KEY)) {
    store(MINI_KEY, null);
    if (document.body.dataset.tab === 'near' && matchMedia('(max-width:760px)').matches) $('minimap').scrollIntoView({ block: 'center' });
  }

  $('copy').onclick = async () => {
    const url = location.origin + fieldPath(x, y);
    try { await navigator.clipboard.writeText(url); $('copy').textContent = t('copied'); } catch { prompt(t('copy.prompt'), url); }
  };
  $('dist').onsubmit = (e) => {
    e.preventDefault();
    const out = $('dist-out');
    try {
      const to = parseCode($('dist-code').value);
      const steps = stepDistance(cell, to), line = straightDistance(cell, to);
      out.innerHTML = t('dist.out', { link: `<a href="/map/${to.canonical}">${to.canonical}</a>`, steps: fmt(steps), line: fmt(line, 2),
        km1: fmt(steps * YIN_IN_METERS / 1000, 2), km2: fmt(line * YIN_IN_METERS / 1000, 2) });
    } catch (err) { out.innerHTML = `<span class="neg">${esc(err.key ? t(`err.${err.key}`, err.params) : err.message)}</span>`; }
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
  }, { signal });
}
}
