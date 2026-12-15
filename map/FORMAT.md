# World atlas format

The map uses a 1000 × 1000 pointy-top odd-r hex grid. Coordinates are zero-based (column, row), stored row-major. Each tile has a terrain ID, signed elevation in metres and moisture. The six neighbors are (c−1,r), (c+1,r), (c+(r&1)−1,r−1), (c+(r&1),r−1), (c+(r&1)−1,r+1), (c+(r&1),r+1), clipped to the grid. The map is fictional and carries no real-world place names.

Freshwater is stored separately in `data/rivers.js`. Each branch has `kind`, ordered `cells` (row-major indices), and `bed` (integer metres, non-increasing to the sea). `main` lines end in a coastal land cell adjacent to a sea hex; `tributary` lines end at a mainland confluence. Land cells under a river keep their original biome and elevation.

## Titles (data/titles.js)

`const WORLD_TITLES = { version: 1, titles: [ ... ] };` ships with an empty list. Each title is an object; only `id` is required, every other field is shown only when present.

| Field | Meaning |
|---|---|
| `id` | Unique string or number. Other titles refer to it. |
| `name` | Shown name (defaults to the id). |
| `rank` | Free text shown under the name. |
| `liege` | `id` of the overlord title. Builds the hierarchy; cycles and unknown ids are reported and ignored. |
| `rows` | Domain tiles as `[row, firstColumn, lastColumn]` runs; `[row, column]` is one tile. A tile can belong to one title only. Titles without land (orders, churches) leave it out. |
| `seat` | `[column, row]` inside the domain. |
| `holder` | `"Name"` or `{ "name": "...", "role": "..." }`. |
| `founded` | Date as text. |
| `population`, `treasury` | Numbers. |
| `allies`, `trade` | Arrays of title ids. |
| `members` | Array of names or `{ name, role }`. |
| `workers`, `buildings`, `stocks` | `{ "label": amount }` or `[[label, amount], ...]`; amounts may be numbers or text such as `"17 t"`. |
| `chronicle` | Array of `{ "date": "...", "text": "..." }`, in the order to show. |

Computed from the atlas, not stored: domain area (hexes, land and water), coast length, elevation range and mean, terrain make-up, bounding box, bordering titles, realm area with all vassals. Problems in the data are listed in the browser console; `node map/verify.cjs` checks that the shipped file loads without problems.

