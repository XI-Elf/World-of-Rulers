# Atlas — World of Rulers

Open index.html locally in a browser. No dependencies or server. Zoom using +/− or mouse wheel, drag to pan, select a tile for information, and export an unlabeled relief PNG. The grid appears at close zoom.

Fictional outlines loosely inspired by Australia, Switzerland and Ukraine, hand-authored, curved and merged with procedural noise. Not a GIS conversion. Elevation, moisture and terrain are synthetic. No real-world names, settlements or rivers.

world.js provides deterministic generation, tile lookup and neighbors. data/part-0.js through part-9.js each store 100,000 tiles (100 rows). Values are 12-bit integers: low 4 bits terrain ID, bits 4–9 elevation band, bits 10–11 moisture band. Elevation bands 0–15 = (band−16) × 350 m, bands 16–63 = (band−16) × 95 m. RLE records contain three characters from ABC in world.js (count−1, high 6 bits, low 6 bits). Coordinates implicit: row × 1000 + column.

Run node map/verify.cjs from the repository root. All stored tiles were checked against the generated array at creation. Browser UI is not yet browser-tested.
