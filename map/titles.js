// Titles: feudal titles (fiefs, orders, cities…) that players create on the atlas.
// The atlas ships with no titles. data/titles.js holds WORLD_TITLES; see FORMAT.md.
const Titles = (function titles() {
 'use strict';
 const W = 1000, H = 1000, N = W * H;
 const nbrs = (t, out) => {
  const r = (t / W) | 0, c = t - r * W, o = r & 1; let k = 0;
  const add = (x, y) => { if (x >= 0 && x < W && y >= 0 && y < H) out[k++] = y * W + x; };
  add(c - 1, r); add(c + 1, r); add(c + o - 1, r - 1); add(c + o, r - 1); add(c + o - 1, r + 1); add(c + o, r + 1);
  return k;
 };

 // Accepts { version: 1, titles: [...] }. Returns the database and the problems found.
 function load(data, tiles) {
  const list = [], byId = new Map(), errors = [], owner = new Int32Array(N).fill(-1);
  const src = data && Array.isArray(data.titles) ? data.titles : [];
  if (data && data.version !== undefined && data.version !== 1) errors.push('Unknown titles version ' + data.version);
  src.forEach((raw, i) => {
   if (!raw || raw.id === undefined || raw.id === null || raw.id === '') { errors.push('Title #' + i + ' has no id'); return; }
   const id = String(raw.id);
   if (byId.has(id)) { errors.push('Duplicate title id ' + id); return; }
   const t = { ...raw, id, index: list.length, name: raw.name ? String(raw.name) : id, tiles: [] };
   byId.set(id, t.index); list.push(t);
  });
  for (const t of list) {
   for (const row of Array.isArray(t.rows) ? t.rows : []) {
    const [r, c0, c1 = c0] = row || [];
    if (![r, c0, c1].every(Number.isInteger) || r < 0 || r >= H || c0 < 0 || c1 >= W || c1 < c0) { errors.push(t.id + ': bad row ' + JSON.stringify(row)); continue; }
    for (let c = c0; c <= c1; c++) {
     const k = r * W + c;
     if (owner[k] >= 0 && owner[k] !== t.index) { errors.push(t.id + ': tile ' + c + ',' + r + ' already belongs to ' + list[owner[k]].id); continue; }
     if (owner[k] < 0) { owner[k] = t.index; t.tiles.push(k); }
    }
   }
   if (t.seat !== undefined && t.seat !== null) { // with land the seat must be in it; a landless order or church may sit anywhere
    const ok = Array.isArray(t.seat) && Number.isInteger(t.seat[0]) && Number.isInteger(t.seat[1]) && t.seat[0] >= 0 && t.seat[1] >= 0 && t.seat[0] < W && t.seat[1] < H;
    if (!ok) { errors.push(t.id + ': bad seat ' + JSON.stringify(t.seat)); t.seat = null; }
    else if (t.tiles.length && owner[t.seat[1] * W + t.seat[0]] !== t.index) errors.push(t.id + ': seat is outside its domain');
   }
   t.liegeIndex = t.liege === undefined || t.liege === null || t.liege === '' ? -1 : byId.has(String(t.liege)) ? byId.get(String(t.liege)) : -1;
   if (t.liegeIndex < 0 && t.liege !== undefined && t.liege !== null && t.liege !== '') errors.push(t.id + ': unknown liege ' + t.liege);
  }
  for (const t of list) { // break cycles so every chain ends
   const seen = new Set([t.index]); let p = t.liegeIndex;
   while (p >= 0) { if (seen.has(p)) { errors.push(t.id + ': liege cycle'); t.liegeIndex = -1; break; } seen.add(p); p = list[p].liegeIndex; }
  }
  for (const t of list) t.vassals = [];
  for (const t of list) if (t.liegeIndex >= 0) list[t.liegeIndex].vassals.push(t.index);
  const db = { list, byId, owner, errors, tiles };
  for (const t of list) t.stats = stats(db, t.tiles);
  return db;
 }

 // Terrain and extent of a set of tiles, computed from the atlas itself.
 function stats(db, set) {
  const tiles = db.tiles, biomes = new Array(16).fill(0), nn = new Int32Array(6);
  let land = 0, coast = 0, emin = Infinity, emax = -Infinity, esum = 0, c0 = W, c1 = -1, r0 = H, r1 = -1, sx = 0, sy = 0;
  const neighbours = new Set(), inSet = new Set(set);
  for (const k of set) {
   const v = tiles[k], b = v & 15, h = (v >> 4) & 63, e = h < 16 ? (h - 16) * 350 : (h - 16) * 95;
   const r = (k / W) | 0, c = k - r * W;
   biomes[b]++; if (b >= 3) land++;
   emin = Math.min(emin, e); emax = Math.max(emax, e); esum += e;
   c0 = Math.min(c0, c); c1 = Math.max(c1, c); r0 = Math.min(r0, r); r1 = Math.max(r1, r);
   sx += c + .5 * (r & 1); sy += r;
   const n = nbrs(k, nn); let wet = false;
   for (let j = 0; j < n; j++) {
    const q = nn[j];
    if ((tiles[q] & 15) < 3) wet = true;
    if (!inSet.has(q) && db.owner[q] >= 0) neighbours.add(db.owner[q]);
   }
   if (wet && b >= 3) coast++;
  }
  const count = set.length;
  return {
   count, land, water: count - land, coast, biomes,
   elevation: count ? { min: emin, max: emax, mean: Math.round(esum / count) } : null,
   box: count ? { c0, c1, r0, r1 } : null,
   centre: count ? [Math.round(sx / count - .25), Math.round(sy / count)] : null,
   neighbours: [...neighbours]
  };
 }

 const at = (db, c, r) => c >= 0 && r >= 0 && c < W && r < H ? db.owner[r * W + c] : -1;
 function chain(db, i) { const out = []; for (let p = db.list[i].liegeIndex; p >= 0; p = db.list[p].liegeIndex) out.push(p); return out; }
 function top(db, i) { const c = chain(db, i); return c.length ? c[c.length - 1] : i; }
 function descendants(db, i) { const out = [], stack = [...db.list[i].vassals]; while (stack.length) { const j = stack.pop(); out.push(j); stack.push(...db.list[j].vassals); } return out; }
 function realm(db, i) { return [i, ...descendants(db, i)].flatMap(j => db.list[j].tiles); }
 // Nested tree from the top liege, the way a title page lists its realm.
 function tree(db, i) { const walk = j => ({ index: j, children: db.list[j].vassals.map(walk) }); return walk(top(db, i)); }
 // Hex edges that bound a set of tiles: [c, r, side] with side 0..5 matching the neighbour order above.
 function edges(db, set, same) {
  const out = [], mine = same || (q => set.has(q));
  for (const k of set) {
   const r = (k / W) | 0, c = k - r * W, o = r & 1;
   const sides = [[c - 1, r], [c + 1, r], [c + o - 1, r - 1], [c + o, r - 1], [c + o - 1, r + 1], [c + o, r + 1]];
   sides.forEach(([x, y], s) => { if (x < 0 || y < 0 || x >= W || y >= H || !mine(y * W + x)) out.push(c, r, s); });
  }
  return out;
 }

 return { load, stats, at, chain, top, descendants, realm, tree, edges, W, H };
})();
if (typeof module !== 'undefined') module.exports = Titles;
