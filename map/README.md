# Atlas — World of Rulers

Open index.html locally in a browser. No dependencies or server. Zoom using +/− or mouse wheel, drag to pan, and select a tile for information.

Fictional outlines loosely inspired by Australia, Switzerland and Ukraine, hand-authored, curved and merged with procedural noise. Not a GIS conversion. Elevation, moisture and terrain are synthetic. No real-world names, settlements or rivers.

world.js provides deterministic generation, tile lookup and neighbors. data/part-0.js through part-9.js each store 100,000 tiles (100 rows). Values are 12-bit integers: low 4 bits terrain ID, bits 4–9 elevation band, bits 10–11 moisture band. Elevation bands 0–15 = (band−16) × 350 m, bands 16–63 = (band−16) × 95 m. RLE records contain three characters from ABC in world.js (count−1, high 6 bits, low 6 bits). Coordinates implicit: row × 1000 + column.

The hex card has an **Володіння** row: «нічия земля» for land no title holds, otherwise the title's name, which opens the title page. A title page shows the area of its domain and of its whole realm, holder, liege chain, allies, trade partners, bordering titles, a small map of the domain, the domain's elevation range and terrain make-up, the hierarchy from the top liege down, and, when the data has them, population, treasury, people, crafts, buildings, stocks and a chronicle. «Показати на карті» zooms to the domain, which is outlined on the map together with its vassals' land. ‹ › step through titles, Esc or × closes the page. A link such as `?title=<id>` opens the same title page.

Titles also stand on the map as markers: a shield whose headgear shows the kind of title (village, nobility by rank, state, province, town, church, monastic order, society, union) and a name label. Top titles show from far out, vassals as you zoom in, and a click on a marker opens its title page. The kinds and fields are in [FORMAT.md](FORMAT.md#map-markers-markersjs). The shipped data has no titles yet, so the map shows no markers until players create them.

Titles come from data/titles.js (WORLD_TITLES), which ships empty: players create titles, so every hex reads «нічия земля» until that data exists. The fields are described in FORMAT.md. titles.js loads and checks that data and computes the domain figures from the atlas; problems in the data are listed in the browser console.

Run node map/verify.cjs from the repository root. All stored tiles were checked against the generated array at creation.

## Interactive atlas

Open `map/index.html` for local work. The Vercel build serves this atlas at `/` and preserves the separate GDD map at `/gdd/map.html`. The
atlas opens on a regional view; **Увесь світ** fits all 1000 × 1000 cells.
Drag to move, use the wheel or a two-finger pinch to zoom, and select a cell
to see its exact coordinate, elevation/depth, moisture and adjacent cells.
The mini-map moves the viewport, and a link such as `?hex=406:475` opens the
same cell. The geographic cells and picking are exclusively pointy-top
hexagons; the far-zoom canvas is just a cached render of those same cells.

The terrain artwork uses the existing terrain/elevation data and original
cartographic marks. It does not invent geopolitical borders, buildings,
roads or named places. Those systems and the terrain seed are out of scope
for this update. The Lands of Lords public map inspired the transition
between planning scales and direct coordinate navigation; no foreign assets
or code are included.

```sh
node map/verify.cjs       # dataset parity with the generator (one million cells)
node map/verify-hex.cjs   # hit-testing, coordinate links and topology
python -m http.server 8089
```

## Terrain revision: Regional relief (v2)

The shoreline, ocean depth, grid and coordinate contract are unchanged. Inland elevation now comes from six separate mountain axes with variable slopes and valleys. Woodlands follow moisture and elevation but break into multiple stands and clearings. Rain shadows and local drainage shape the distribution of dry land and wetlands; these are procedural geography, not a simulated river network. Terrain marks continue to be derived from the actual hex data.

Run `node map/verify-terrain.cjs` to guard the original coast and check geographic spread. `node map/regenerate.cjs` rebuilds the checked-in terrain chunks from the seed.

## Islands and rivers (v3)

The existing mainland and its hex IDs are unchanged. Islands and their shallow shelves occupy former sea hexes. The drainage graph routes downstream across adjacent mainland hexes until reaching the sea; tributaries terminate at their confluence. Riverbeds are a separate persistent layer, so the underlying biome and elevation remain queryable. Use `node map/verify-hydrology.cjs` for the downhill/adjacency/outlet checks. The root `docs/world-map-overview.png` is a rendered overview of the same data.

## Island placement revision (v4)

Nearshore skerries are intentionally concentrated in a few uneven clusters and separated by open stretches of water. The far eastern island is isolated in the open sea. Only the island and shelf generator changed; mainland hex data and the river network are unchanged. Run `node map/verify-islands.cjs` to check the new component sizes and separation.

## Outer islands (v5)

Three medium islands form an uneven group southwest of the mainland. One large, irregular island sits on its own in the northeastern sea. All previously existing land cells and river paths are unchanged.

## Painted satellite style

The default terrain layer draws shaded relief, canopy and rock textures from the unchanged hex samples. The world overview is pre-rendered in `painted.png`; regional paint is generated on demand from the same surface. Land, islands, river courses and sea colors are unchanged. The layers panel (relief overlay, hex borders, legend and PNG export) was removed from the page.

## Ground textures and canopy

The nine land materials have seven deterministic 384 × 384 WebP textures each, arranged as seven horizontal swatches per file in `textures/`. The source generator is `tools/paint-ground-textures.py`. See the [texture sheet](../docs/surface-textures.jpg). A land hex has a **surface** and a separate tree **density**. Surface selection uses elevation, moisture, relief and geology; it does not assign “forest” as a ground material. The canonical packed biome is retained for compatibility and regional rendering. At large zoom, translucent hex-edge transitions merge the material textures with the underlying shaded relief. Canopies render above the surface and can be hidden using «Приховати крони» in the hex inspector. No ocean, river, coordinate or elevation data changes. Try a forest test hex by opening `?hex=416:337&zoom=96`.

```sh
python tools/paint-ground-textures.py  # Python + NumPy + Pillow
node map/verify-surfaces.cjs
```

All seven variants form a stable hex cycle. Each material has a shared periodic edge stencil; the lossless WebP test verifies exact horizontal and vertical joins for every pair, including 7 → 1. Interiors retain their distinct grains, contrasts and brush marks. A cell keeps its variant when zooming or reloading.
