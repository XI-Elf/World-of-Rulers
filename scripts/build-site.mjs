// Собирает сайт в public/: атлас из map/ в корне, GDD, карта и страницы гексов в public/gdd/
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
const OUT = new URL('../public/gdd/', import.meta.url);
const out = f => new URL(f, OUT);
import { marked } from 'marked';

const md = readFileSync(new URL('../docs/GDD.md', import.meta.url), 'utf8')
  .replace('[concept-original.md](concept-original.md)', '[исходный концепт](concept.html)');
const body = marked.parse(md);

// Демо: стартовое поселение — гекс радиуса 3 (37 клеток), биом + надстройка
const biomes = { plain: '#c9d58a', valley: '#8fc7a6', hills: '#c2a878', mount: '#9b9289', water: '#6fa5d8' };
const overlays = { forest: '🌲', bamboo: '🌳', rice: '🌾', house: '🏠', smith: '⚒️', shrine: '🕯️', store: '📦', wall: '🧱', orch: '🍊' };
function rnd(s) { let x = Math.sin(s) * 10000; return x - Math.floor(x); }
const R = 3, size = 30, cells = [];
for (let q = -R; q <= R; q++) for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) {
  const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(-q - r));
  const n = rnd(q * 31 + r * 17 + 7);
  let biome = 'plain', ov = '';
  if (q === 0 && r === 0) ov = 'shrine';
  else if (d === 3 && n < 0.35) ov = 'wall';
  else if (q + r <= -2 && d >= 2) { biome = n < 0.5 ? 'hills' : 'mount'; ov = n < 0.25 ? 'forest' : ''; }
  else if (q >= 2 && r <= 0) { biome = d === 3 && n > 0.6 ? 'water' : 'valley'; ov = biome === 'valley' ? 'rice' : ''; }
  else if (n < 0.25) ov = 'forest';
  else if (n < 0.35) ov = 'bamboo';
  else if (d === 1) ov = ['house', 'store', 'smith', 'house', 'orch', 'house'][Math.floor(n * 6)];
  else if (n < 0.45) ov = 'orch';
  cells.push({ q, r, biome, ov });
}
const pts = (cx, cy) => Array.from({ length: 6 }, (_, i) => {
  const a = Math.PI / 180 * (60 * i - 30);
  return `${(cx + size * Math.cos(a)).toFixed(1)},${(cy + size * Math.sin(a)).toFixed(1)}`;
}).join(' ');
const svgCells = cells.map(({ q, r, biome, ov }) => {
  const cx = size * Math.sqrt(3) * (q + r / 2), cy = size * 1.5 * r;
  return `<g><polygon points="${pts(cx, cy)}" fill="${biomes[biome]}" stroke="#5a4a3a" stroke-width="1.5"/>` +
    (ov ? `<text x="${cx.toFixed(1)}" y="${(cy + 7).toFixed(1)}" text-anchor="middle" font-size="20">${overlays[ov]}</text>` : '') + '</g>';
}).join('');
const W = size * Math.sqrt(3) * 7 + 10, H = size * 1.5 * 6 + size * 2 + 10;
const svg = `<svg viewBox="${-W / 2} ${-H / 2} ${W} ${H}" role="img" aria-label="Пример стартового поселения: 37 гексов">${svgCells}</svg>`;

const html = `<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>World of Rulers — дизайн-документ</title>
<style>
:root{--ink:#2b2118;--paper:#f6f0e3;--red:#a8322d;--line:#d8cbb0}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.6 Georgia,"PT Serif",serif}
header{background:var(--ink);color:var(--paper);padding:48px 20px 40px;text-align:center;border-bottom:6px solid var(--red)}
header h1{margin:0;font-size:clamp(32px,6vw,56px);letter-spacing:.04em}header p{margin:8px 0 0;opacity:.8}
.hero{max-width:900px;margin:-10px auto 0;display:flex;flex-wrap:wrap;gap:24px;align-items:center;justify-content:center;padding:24px 20px}
.hero svg{width:min(380px,90vw);height:auto}.hero .cap{max-width:380px;font-size:15px}
main{max-width:900px;margin:0 auto;padding:0 20px 80px}
main>h1:first-child{display:none}h2{border-bottom:2px solid var(--red);padding-bottom:4px;margin-top:2.2em}
table{border-collapse:collapse;width:100%;margin:1em 0;font-size:15px;display:block;overflow-x:auto}
th,td{border:1px solid var(--line);padding:6px 10px;text-align:left;vertical-align:top}th{background:#ece2cc}
blockquote{margin:1em 0;padding:10px 16px;background:#fff8e8;border-left:4px solid var(--red)}
hr{border:0;border-top:1px solid var(--line);margin:2em 0}a{color:var(--red)}code{background:#ece2cc;padding:1px 4px;border-radius:3px}
footer{text-align:center;font-size:13px;opacity:.6;padding:20px}
</style></head><body>
<header><h1>World of Rulers</h1><p>MMO-стратегия в феодальном мире · дизайн-документ v0.3 · <a href="map.html" style="color:#f3c27a">карта мира →</a></p></header>
<section class="hero">${svg}<div class="cap"><b>Стартовое поселение — 37 гексов</b> (гекс радиуса 3). Каждая клетка — биом (цвет) плюс надстройка: лес 🌲, роща 🌳, поле 🌾, сад 🍊, жильё 🏠, склад 📦, кузница ⚒️, укрепление 🧱, святилище 🕯️. Карта сгенерирована для иллюстрации.</div></section>
<main>${body}</main>
<footer>Черновик для обсуждения · <a href="concept.html">исходный концепт</a></footer>
</body></html>`;
rmSync(new URL('../public/', import.meta.url), { recursive: true, force: true });
cpSync(new URL('../map/', import.meta.url), new URL('../public/', import.meta.url), { recursive: true, filter: f => !/\.(cjs|md)$/.test(f) });
mkdirSync(OUT, { recursive: true });
writeFileSync(out('index.html'), html);
const concept = marked.parse(readFileSync(new URL('../docs/concept-original.md', import.meta.url), 'utf8').replace('[GDD.md](GDD.md)', '[дизайн-документа](./)'));
writeFileSync(out('concept.html'), html.replace(/<section class="hero">[\s\S]*?<\/section>/, '').replace(/<main>[\s\S]*<\/main>/, () => `<main>${concept}</main>`));
const rle = readFileSync(new URL('../data/world-map.rle', import.meta.url), 'utf8').split('\n').filter(l => l && !l.startsWith('#')).join('\n');
const site = f => readFileSync(new URL('../site/' + f, import.meta.url), 'utf8');
writeFileSync(out('world.js'), site('world.js').replace('__GRID__', rle));
for (const f of ['map.html', 'hex.html']) writeFileSync(out(f), site(f));
console.log('public/gdd/index.html', html.length, 'bytes,', cells.length, 'cells');
