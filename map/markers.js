'use strict';
// Map markers for titles: a shield in the title's field colour, a headgear that tells what kind of
// organisation it is, and a name label. The set of kinds follows the organisation groups of
// Lands of Lords (rural, nobility by rank, states, provinces, towns, clergy, orders, societies,
// unions). The drawings are our own simple canvas shapes.
const Markers = (() => {
 // id is what a title puts in its `kind` field.
 const KINDS = [
  { id: 'rural', label: 'Сільська громада', marks: 'село чи хутір без пана', field: '#7d8a63', crest: 'sheaf' },
  { id: 'lord', label: 'Нижча знать', marks: 'сеньйорія, лицарський лен', field: '#5f7b98', crest: 'circlet' },
  { id: 'noble', label: 'Середня знать', marks: 'баронство, віконтство, графство', field: '#4d6a90', crest: 'coronet' },
  { id: 'magnate', label: 'Вища знать', marks: 'маркграфство, герцогство, князівство', field: '#3f5784', crest: 'ducal' },
  { id: 'state', label: 'Держава', marks: 'королівство, імперія, інша незалежна держава', field: '#7a3948', crest: 'royal' },
  { id: 'province', label: 'Провінція', marks: 'провінція, округ, намісництво', field: '#8c7a4f', crest: 'banner' },
  { id: 'town', label: 'Місто', marks: 'містечко, місто, місто-держава', field: '#587d5a', crest: 'mural' },
  { id: 'church', label: 'Світське духовенство', marks: 'парафія, деканат, єпископство', field: '#a8873f', crest: 'mitre' },
  { id: 'order', label: 'Чернецтво', marks: 'пріорат, абатство, чернечий орден', field: '#6c604c', crest: 'bell' },
  { id: 'society', label: 'Товариство', marks: 'гільдія, братство, академія', field: '#4b7a7c', crest: 'star' },
  { id: 'union', label: 'Союз', marks: 'конфедерація, федерація', field: '#5b5277', crest: 'stars' },
  { id: 'other', label: 'Інше', marks: 'титул без вказаного типу', field: '#857f72', crest: null }
 ];
 const byId = new Map(KINDS.map(k => [k.id, k]));
 const kindOf = t => byId.get(t && t.kind != null ? String(t.kind) : '') || byId.get('other');
 const colourOf = t => typeof (t && t.colour) === 'string' && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(t.colour) ? t.colour : kindOf(t).field;

 // How deep in the hierarchy markers are shown at a given zoom: top titles first, vassals closer in.
 const depthAt = scale => scale < 2 ? 0 : scale < 5 ? 1 : scale < 12 ? 2 : Infinity;
 const size = scale => Math.round(Math.max(22, Math.min(40, 20 + scale * 1.2)));

 // Where a title's marker stands in atlas units: its seat, else the middle of its domain.
 function anchor(t, center) {
  const at = Array.isArray(t.seat) ? t.seat : t.stats && t.stats.centre;
  return at ? center(at[0], at[1]) : null;
 }
 function depth(db, i) { let n = 0; for (let p = db.list[i].liegeIndex; p >= 0 && n < 64; p = db.list[p].liegeIndex) n++; return n; }

 // Which markers fit on screen: higher titles and larger domains win where boxes would overlap.
 // view = { ox, oy, scale, vw, vh, center }. Returns [{ index, x, y, s, box:[l,t,r,b], kind }].
 function layout(db, view) {
  if (!db || !db.list.length) return [];
  const { ox, oy, scale, vw, vh, center } = view, s = size(scale), max = depthAt(scale), out = [];
  const order = db.list.map((t, i) => ({ i, d: depth(db, i), n: t.stats ? t.stats.count : 0 }))
   .filter(o => o.d <= max).sort((a, b) => a.d - b.d || b.n - a.n || a.i - b.i);
  for (const { i } of order) {
   const t = db.list[i], p = anchor(t, center); if (!p) continue;
   const x = ox + p[0] * scale, y = oy + p[1] * scale, w = Math.max(s, 12 + 6.8 * Math.min(18, t.name.length));
   const box = [x - w / 2, y - s * 1.8, x + w / 2, y + s * .3 + 16];
   if (box[2] < 0 || box[0] > vw || box[3] < 0 || box[1] > vh) continue;
   if (out.some(m => box[0] < m.box[2] && box[2] > m.box[0] && box[1] < m.box[3] && box[3] > m.box[1])) continue;
   out.push({ index: i, x, y, s, box, kind: kindOf(t).id });
  }
  return out;
 }
 const hit = (items, x, y) => { for (let k = items.length - 1; k >= 0; k--) { const b = items[k].box; if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]) return items[k].index; } return -1; };

 const INK = '#2b241c', GOLD = '#d9b86a', SILVER = '#dcd6c6';
 function shieldPath(g, x, y, s) {
  const w = s * .48, top = y - s * .62, mid = y + s * .12, bot = y + s * .62;
  g.beginPath(); g.moveTo(x - w, top); g.lineTo(x + w, top); g.lineTo(x + w, mid);
  g.quadraticCurveTo(x + w, bot - s * .14, x, bot); g.quadraticCurveTo(x - w, bot - s * .14, x - w, mid); g.closePath();
 }
 function shield(g, x, y, s, field) {
  shieldPath(g, x, y, s); g.fillStyle = field; g.fill();
  const shade = g.createLinearGradient(x - s * .4, y - s * .6, x + s * .4, y + s * .6);
  shade.addColorStop(0, 'rgba(255,250,230,.32)'); shade.addColorStop(.55, 'rgba(255,250,230,0)'); shade.addColorStop(1, 'rgba(20,15,10,.28)');
  g.fillStyle = shade; g.fill();
  g.lineWidth = Math.max(1, s * .07); g.strokeStyle = INK; g.stroke();
  g.save(); shieldPath(g, x, y, s * .8); g.lineWidth = Math.max(.6, s * .035); g.strokeStyle = 'rgba(240,226,180,.75)'; g.stroke(); g.restore();
 }
 const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke(); };
 function starPath(g, x, y, r, n, inner) {
  g.beginPath();
  for (let k = 0; k < n * 2; k++) { const a = -Math.PI / 2 + k * Math.PI / n, q = k & 1 ? r * inner : r; g[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath();
 }
 // Headgear sits on top of the shield; (x, y) is the shield's top middle, s the marker size.
 function crest(g, type, x, y, s) {
  if (!type) return;
  g.save(); g.lineJoin = 'round'; g.lineWidth = Math.max(.8, s * .045); g.strokeStyle = INK; g.fillStyle = GOLD;
  const w = s * .42, band = s * .11, b = y - s * .04;
  const rim = () => { g.beginPath(); g.rect(x - w * .9, b - band, w * 1.8, band); g.fill(); g.stroke(); };
  switch (type) {
   case 'circlet': rim(); g.fillStyle = SILVER; for (const k of [-.55, 0, .55]) dot(g, x + w * k, b - band - s * .05, s * .05); break;
   case 'coronet': rim(); g.fillStyle = SILVER;
    for (const k of [-.8, -.4, 0, .4, .8]) { g.beginPath(); g.moveTo(x + w * k, b - band); g.lineTo(x + w * k, b - band - s * .12); g.stroke(); dot(g, x + w * k, b - band - s * .15, s * .045); } break;
   case 'ducal': rim();
    for (const k of [-.62, 0, .62]) { const cx = x + w * k, cy = b - band - s * .1; g.beginPath(); g.moveTo(cx, cy + s * .1); g.quadraticCurveTo(cx - s * .13, cy, cx, cy - s * .1); g.quadraticCurveTo(cx + s * .13, cy, cx, cy + s * .1); g.fill(); g.stroke(); } break;
   case 'royal': rim(); g.beginPath();
    g.moveTo(x - w * .85, b - band); g.quadraticCurveTo(x - w * .7, b - s * .42, x, b - s * .38); g.quadraticCurveTo(x + w * .7, b - s * .42, x + w * .85, b - band);
    g.moveTo(x, b - band); g.lineTo(x, b - s * .38); g.stroke();
    dot(g, x, b - s * .44, s * .06); g.fillStyle = '#9c2f3a'; for (const k of [-.45, .45]) dot(g, x + w * k, b - band * .5, s * .035); break;
   case 'mural': g.fillStyle = SILVER; g.beginPath(); g.rect(x - w * .9, b - band, w * 1.8, band); g.fill(); g.stroke();
    for (const k of [-.6, 0, .6]) { const tw = s * .16, th = s * .17, tx = x + w * k - tw / 2, ty = b - band - th;
     g.beginPath(); g.moveTo(tx, b - band); g.lineTo(tx, ty); g.lineTo(tx + tw * .3, ty); g.lineTo(tx + tw * .3, ty + th * .25); g.lineTo(tx + tw * .7, ty + th * .25); g.lineTo(tx + tw * .7, ty); g.lineTo(tx + tw, ty); g.lineTo(tx + tw, b - band); g.fill(); g.stroke(); } break;
   case 'mitre': g.fillStyle = '#f1ead6'; g.beginPath();
    g.moveTo(x - w * .55, b); g.quadraticCurveTo(x - w * .62, b - s * .28, x - s * .04, b - s * .42); g.lineTo(x, b - s * .3); g.lineTo(x + s * .04, b - s * .42);
    g.quadraticCurveTo(x + w * .62, b - s * .28, x + w * .55, b); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = GOLD; g.lineWidth = Math.max(.8, s * .05); g.beginPath(); g.moveTo(x, b - s * .02); g.lineTo(x, b - s * .26); g.moveTo(x - w * .5, b - s * .06); g.lineTo(x + w * .5, b - s * .06); g.stroke(); break;
   case 'bell': g.beginPath(); g.moveTo(x - w * .55, b); g.quadraticCurveTo(x - w * .45, b - s * .08, x - w * .38, b - s * .2);
    g.quadraticCurveTo(x - w * .32, b - s * .38, x, b - s * .38); g.quadraticCurveTo(x + w * .32, b - s * .38, x + w * .38, b - s * .2);
    g.quadraticCurveTo(x + w * .45, b - s * .08, x + w * .55, b); g.closePath(); g.fill(); g.stroke(); dot(g, x, b - s * .43, s * .045); break;
   case 'star': starPath(g, x, b - s * .2, s * .21, 8, .42); g.fill(); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(x, b - s * .2, s * .03, 0, Math.PI * 2); g.fill(); break;
   case 'stars': for (const [k, h] of [[-.7, .1], [0, .24], [.7, .1]]) { starPath(g, x + w * k, b - s * h, s * .1, 5, .45); g.fill(); g.stroke(); } break;
   case 'banner': g.beginPath(); g.moveTo(x - w * .35, b); g.lineTo(x - w * .35, b - s * .46); g.stroke();
    g.fillStyle = '#b5433c'; g.beginPath(); g.moveTo(x - w * .35, b - s * .44); g.lineTo(x + w * .75, b - s * .37); g.lineTo(x + w * .45, b - s * .3); g.lineTo(x + w * .75, b - s * .23); g.lineTo(x - w * .35, b - s * .2); g.closePath(); g.fill(); g.stroke(); break;
   case 'sheaf': g.strokeStyle = '#7b5a26'; g.lineWidth = Math.max(.8, s * .04);
    for (const k of [-.5, -.17, .17, .5]) { g.beginPath(); g.moveTo(x, b); g.quadraticCurveTo(x + w * k * .3, b - s * .2, x + w * k, b - s * .34); g.stroke(); g.fillStyle = GOLD; g.beginPath(); g.ellipse(x + w * k, b - s * .36, s * .035, s * .07, k, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = INK; g.beginPath(); g.moveTo(x - s * .06, b - s * .1); g.lineTo(x + s * .06, b - s * .1); g.stroke(); break;
  }
  g.restore();
 }
 function label(g, text, x, y, s) {
  const t = text.length > 18 ? text.slice(0, 17) + '…' : text, f = Math.round(Math.max(9, Math.min(12, s * .42)));
  g.font = '600 ' + f + 'px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText(t).width + 10, h = f + 5;
  g.beginPath(); g.rect(x - w / 2, y - h / 2, w, h); g.fillStyle = 'rgba(244,237,218,.93)'; g.fill(); g.lineWidth = 1; g.strokeStyle = '#6b5d40'; g.stroke();
  g.fillStyle = '#2f281d'; g.fillText(t, x, y + .5);
 }
 // One marker at screen position (x, y) = the title's place; `on` marks the open or selected title.
 function drawOne(g, t, x, y, s, on) {
  const k = kindOf(t), cy = y - s * .55;
  g.save();
  g.shadowColor = 'rgba(16,24,28,.45)'; g.shadowBlur = s * .25; g.shadowOffsetY = s * .06;
  shield(g, x, cy, s, colourOf(t)); g.shadowColor = 'transparent';
  if (on) { shieldPath(g, x, cy, s * 1.22); g.lineWidth = 2; g.strokeStyle = '#fff2b0'; g.stroke(); }
  crest(g, k.crest, x, cy - s * .6, s * 1.2);
  label(g, t.name, x, y + s * .3 + 7, s);
  g.restore();
 }
 function draw(g, db, items, current) { for (const m of items) drawOne(g, db.list[m.index], m.x, m.y, m.s, m.index === current); }
 // A small stand-alone picture of one kind, for the title page.
 function emblem(doc, t, s = 36) {
  const c = doc.createElement('canvas'), px = 2; c.width = c.height = s * px * 1.1; c.style.width = c.style.height = s * 1.1 + 'px';
  const g = c.getContext('2d'); g.scale(px, px); shield(g, s * .55, s * .7, s * .62, colourOf(t)); crest(g, kindOf(t).crest, s * .55, s * .7 - s * .62 * .62, s * .62);
  return c;
 }

 return { KINDS, kindOf, colourOf, depthAt, layout, hit, draw, emblem };
})();
if (typeof module !== 'undefined') module.exports = Markers;
