# Atlas — World of Rulers

Open index.html locally in a browser. No dependencies or server. Zoom using +/− or mouse wheel, drag to pan, select a tile for information, and export an unlabeled relief PNG. The grid appears at close zoom.

Fictional outlines loosely inspired by Australia, Switzerland and Ukraine, hand-authored, curved and merged with procedural noise. Not a GIS conversion. Elevation, moisture and terrain are synthetic. No real-world names, settlements or rivers.

world.js provides deterministic generation, tile lookup and neighbors. data/part-0.js through part-9.js each store 100,000 tiles (100 rows). Values are 12-bit integers: low 4 bits terrain ID, bits 4–9 elevation band, bits 10–11 moisture band. Elevation bands 0–15 = (band−16) × 350 m, bands 16–63 = (band−16) × 95 m. RLE records contain three characters from ABC in world.js (count−1, high 6 bits, low 6 bits). Coordinates implicit: row × 1000 + column.

Run node map/verify.cjs from the repository root. All stored tiles were checked against the generated array at creation. Browser UI is not yet browser-tested.

## Interactive atlas

Open `map/index.html` (or `/map.html` on the static Vercel layout). The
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
