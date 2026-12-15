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
| `kind` | Marker type, one of the ids in the marker table below. Missing or unknown means `other`. |
| `colour` | Shield colour as `#rgb` or `#rrggbb`. Without it the shield takes the colour of its kind. |
| `liege` | `id` of the overlord title. Builds the hierarchy; cycles and unknown ids are reported and ignored. |
| `rows` | Domain tiles as `[row, firstColumn, lastColumn]` runs; `[row, column]` is one tile. A tile can belong to one title only. Titles without land (orders, churches) leave it out. |
| `seat` | `[column, row]`. For a title with land it must be inside the domain; a landless order or church may sit anywhere. The map marker stands here, or in the middle of the domain when there is no seat. |
| `holder` | `"Name"` or `{ "name": "...", "role": "..." }`. |
| `founded` | Date as text. |
| `population`, `treasury` | Numbers. |
| `allies`, `trade` | Arrays of title ids. |
| `members` | Array of names or `{ name, role }`. |
| `workers`, `buildings`, `stocks` | `{ "label": amount }` or `[[label, amount], ...]`; amounts may be numbers or text such as `"17 t"`. |
| `chronicle` | Array of `{ "date": "...", "text": "..." }`, in the order to show. |

Computed from the atlas, not stored: domain area (hexes, land and water), coast length, elevation range and mean, terrain make-up, bounding box, bordering titles, realm area with all vassals. Problems in the data are listed in the browser console; `node map/verify.cjs` checks that the shipped file loads without problems.


### Map markers (title-markers.js)

Every title with a seat or with land gets a marker on the map: a shield in its colour, a headgear that shows its kind, and its name. Far out the map shows only titles without a liege; vassals appear as you zoom in (first vassals from 2×, their vassals from 5×, everyone from 12×). Where markers would cover each other, higher titles and larger domains stay. Clicking a marker opens the title page. The kinds follow the organisation groups used by Lands of Lords; the drawings are our own.

| `kind` | Name on the title page | Marks | Headgear |
|---|---|---|---|
| `rural` | Сільська громада | село чи хутір без пана | сніп |
| `lord` | Нижча знать | сеньйорія, лицарський лен | простий обруч |
| `noble` | Середня знать | баронство, віконтство, графство | корона з перлинами |
| `magnate` | Вища знать | маркграфство, герцогство, князівство | корона з листям |
| `state` | Держава | королівство, імперія, інша незалежна держава | закрита корона |
| `province` | Провінція | провінція, округ, намісництво | прапор |
| `town` | Місто | містечко, місто, місто-держава | мурована корона |
| `church` | Світське духовенство | парафія, деканат, єпископство | митра |
| `order` | Чернецтво | пріорат, абатство, чернечий орден | дзвін |
| `society` | Товариство | гільдія, братство, академія | зірка-компас |
| `union` | Союз | конфедерація, федерація | три зірки |
| `other` | Інше | титул без вказаного типу | без убору |
