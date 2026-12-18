"""Генерация поверхности материка: рельеф, типы поверхности, водоёмы (GeoJSON) и слой объектов.

Вход:  data/continent.geojson — контур суши в инях (не меняется: координаты полей и ссылки сохраняются).
Выход: data/surface.geojson   — море, озёра, реки, типы поверхности, пояса высот (всё в инях);
       data/relief.png        — теневая отмывка рельефа для отрисовки (производная от высот);
       data/objects/          — деревья и другие игровые объекты, отдельно от поверхности (куски 256×256 иней).

Генерация детерминирована (SEED). Запуск: python3 tools/build_surface.py
"""
import heapq
import json
import pathlib

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from shapely.geometry import Polygon, MultiPolygon, LineString, box, mapping, shape
from shapely.ops import unary_union
from shapely.strtree import STRtree
from skimage import measure

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
SEED = 20261218
C = 4.0          # размер ячейки расчётной сетки, инь
M = 240.0        # поле моря вокруг материка, инь
rng = np.random.default_rng(SEED)

land_fc = json.loads((DATA / "continent.geojson").read_text(encoding="utf-8"))
land = shape(land_fc["features"][0]["geometry"])
P = land_fc["features"][0]["properties"]
W, H = P["width_yin"], P["height_yin"]
x0, y0 = -M, -M
nx, ny = int(np.ceil((W + 2 * M) / C)), int(np.ceil((H + 2 * M) / C))


def to_px(x, y):
    return ((x - x0) / C, (y - y0) / C)


def to_world(r, c):
    return (x0 + c * C, y0 + r * C)


# ---------- маска суши ----------
img = Image.new("L", (nx, ny), 0)
dr = ImageDraw.Draw(img)
for poly in land.geoms:
    dr.polygon([to_px(*p) for p in poly.exterior.coords], fill=1)
    for hole in poly.interiors:
        dr.polygon([to_px(*p) for p in hole.coords], fill=0)
landm = np.array(img, dtype=bool)  # [row=y, col=x], row 0 = y0 (юг)
dist = ndimage.distance_transform_edt(landm) * C  # до берега, инь


def fbm(scales, weights):
    out = np.zeros((ny, nx))
    for s, w in zip(scales, weights):
        f = ndimage.gaussian_filter(rng.standard_normal((ny, nx)), s / C, mode="wrap")
        out += w * f / f.std()
    out -= out[landm].mean() if "landm" in globals() else out.mean()
    return out / out.std()


# ---------- рельеф (высота в инях над морем) ----------
hills = fbm([320, 140, 60, 24], [1, 0.6, 0.35, 0.2])
ridged = 1 - np.abs(fbm([520, 220, 90], [1, 0.45, 0.2]))  # 1 на гребнях
massif = fbm([1400, 700], [1, 0.4])
soft_dist = ndimage.gaussian_filter(dist, 40 / C)
coast_rise = np.clip(soft_dist / 220.0, 0, 1) ** 0.8
mount = np.clip((massif - 0.1) * 1.1, 0, 1) * np.clip(ridged, 0, 1) ** 3
elev = coast_rise * (1.6 + 1.6 * (hills + 1.5) + 46 * mount) + np.clip(dist, 0, 8) * 0.06
elev = np.where(landm, np.maximum(elev, 0.05), 0.0)

# ---------- водосток: заполнение впадин и накопление стока ----------
sink = ~landm  # море и озёра
filled = elev.copy()
done = sink.copy()
pq = []
for r, c in zip(*np.nonzero(landm & ndimage.binary_dilation(sink))):
    heapq.heappush(pq, (filled[r, c], r, c))
    done[r, c] = True
order = []
downstream = {}
NB = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)]
while pq:
    h, r, c = heapq.heappop(pq)
    order.append((r, c))
    for dr_, dc in NB:
        rr, cc = r + dr_, c + dc
        if 0 <= rr < ny and 0 <= cc < nx and not done[rr, cc]:
            done[rr, cc] = True
            filled[rr, cc] = max(filled[rr, cc], h + 1e-4)
            downstream[(rr, cc)] = (r, c)
            heapq.heappush(pq, (filled[rr, cc], rr, cc))
acc = np.ones((ny, nx))
for r, c in reversed(order):
    d = downstream.get((r, c))
    if d:
        acc[d] += acc[r, c]
RIVER_CELLS = 2600  # площадь бассейна (в ячейках 4×4 инь), с которой начинается река
rivers = []
seen = set()
src = [(acc[r, c], r, c) for (r, c) in order if acc[r, c] >= RIVER_CELLS]
src.sort()  # от малых к большим: начинаем с верховий
up_has_river = set(downstream[(r, c)] for (_, r, c) in src if (r, c) in downstream)
for a, r, c in src:
    if (r, c) in up_has_river:
        continue  # не исток
    pts = []
    cur = (r, c)
    while cur is not None:
        pts.append(cur)
        if cur in seen:
            break
        seen.add(cur)
        cur = downstream.get(cur)
    if cur is None and pts:  # дошли до берега — продлим на шаг в воду
        pass
    if len(pts) >= 12:
        rivers.append(pts)


def chaikin(coords, n=2):
    pts = np.asarray(coords, dtype=float)
    for _ in range(n):
        q = 0.75 * pts[:-1] + 0.25 * pts[1:]
        r = 0.25 * pts[:-1] + 0.75 * pts[1:]
        mid = np.empty((len(q) * 2, 2))
        mid[0::2], mid[1::2] = q, r
        pts = np.vstack([pts[:1], mid, pts[-1:]])
    return pts


river_feats = []
river_geoms = []
for i, pts in enumerate(rivers):
    xy = [to_world(r + 0.5, c + 0.5) for r, c in pts]
    a_end = acc[pts[-1]]
    width = round(float(np.clip(1.2 + 3.2 * np.log10(a_end / RIVER_CELLS + 1), 1.5, 6)), 1)
    line = LineString(chaikin(xy, 3)).simplify(0.6)
    poly = line.buffer(width / 2, cap_style=1).intersection(land.buffer(width))
    river_geoms.append(poly)
    river_feats.append({"type": "Feature", "properties": {"layer": "water", "kind": "river", "name": f"река {i + 1}",
                        "width_yin": width}, "geometry": mapping(line)})
rivers_union = unary_union(river_geoms) if river_geoms else Polygon()

# ---------- типы поверхности ----------
wet = fbm([500, 180, 60], [1, 0.5, 0.3])
dry = fbm([700, 260, 90], [1, 0.5, 0.3])
woods = fbm([380, 150, 50], [1, 0.6, 0.35])
gy, gx = np.gradient(elev, C)
slope = np.hypot(gx, gy)
CLASSES = ["meadow", "steppe", "forest", "marsh", "sand", "rock"]
score = np.full((len(CLASSES), ny, nx), -9.0)
score[0] = 0.0
score[1] = dry * 1.3 - 0.95 - np.clip(elev - 14, 0, None) * 0.05
score[2] = woods * 1.4 - 0.55 - np.clip(elev - 20, 0, None) * 0.12
score[3] = wet * 1.6 - 1.45 - np.clip(elev - 4, 0, None) * 0.6 - (dist < 12) * 2
beach = (dist < 10) & (elev < 1.6) & (fbm([200, 60], [1, 0.5]) > -0.3)
score[4] = np.where(beach, 3.0, -9.0)
score[5] = (elev - 24) * 0.25 + slope * 2.5 - 0.8
for k in range(len(CLASSES)):
    score[k] = ndimage.gaussian_filter(score[k], 1.2)
cls = np.argmax(score, axis=0)
cls[~landm] = -1
# сгладить мелкие пятна
for _ in range(2):
    votes = np.stack([ndimage.uniform_filter((cls == k).astype(float), 5) for k in range(len(CLASSES))])
    cls = np.where(landm, np.argmax(votes, axis=0), -1)


def mask_to_geom(mask, tol=C * 0.25):
    cs = measure.find_contours(np.pad(mask.astype(float), 1), 0.5)
    shells, holes = [], []
    for c in cs:
        if len(c) < 4:
            continue
        rr, cc = c[:, 0] - 1, c[:, 1] - 1
        y, x = rr, cc
        a = 0.5 * np.sum(x[:-1] * y[1:] - x[1:] * y[:-1])
        ring = [to_world(r + 0.5, q + 0.5) for r, q in zip(rr, cc)]
        if abs(a) < 1.0:
            continue
        p = Polygon(chaikin(ring, 1)).simplify(tol)
        if not p.is_valid:
            p = p.buffer(0)
        if p.is_empty:
            continue
        (shells if a > 0 else holes).append(p)
    if not shells:
        return Polygon()
    g = unary_union(shells)
    if holes:
        g = g.difference(unary_union(holes))
    return g


def clean(g, min_area=6.0):
    if g.is_empty:
        return g
    parts = [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and p.area >= min_area]
    return MultiPolygon(parts) if parts else Polygon()


def rnd(geom, nd=2):
    def r(c):
        if len(c) == 0:
            return []
        if isinstance(c[0], (int, float)):
            return [round(c[0], nd), round(c[1], nd)]
        return [r(x) for x in c]
    m = mapping(geom)
    return {"type": m["type"], "coordinates": r(m["coordinates"])}


land_v = land.buffer(0)
surface_feats = []
NAMES = {"meadow": "луг", "steppe": "степь", "forest": "лесная почва", "marsh": "болото", "sand": "песок", "rock": "скалы"}
surf_geoms = {}
for k, name in enumerate(CLASSES):
    if name == "meadow":
        continue  # луг — подложка всей суши
    g = clean(mask_to_geom(cls == k).intersection(land_v))
    surf_geoms[name] = g
    surface_feats.append({"type": "Feature", "properties": {"layer": "surface", "kind": name, "name": NAMES[name]},
                          "geometry": rnd(g)})

BANDS = [2, 5, 10, 16, 24, 34]  # пороги высоты, инь
relief_feats = []
for t in BANDS:
    g = clean(mask_to_geom(ndimage.gaussian_filter(elev, 1.0) >= t).intersection(land_v), 10)
    relief_feats.append({"type": "Feature", "properties": {"layer": "relief", "kind": "elevation", "min_yin": t,
                         "name": f"высота от {t} иней"}, "geometry": rnd(g)})

# ---------- вода ----------
sea = box(x0, y0, x0 + nx * C, y0 + ny * C).difference(land_v)
lakes = [Polygon(h) for p in land.geoms for h in p.interiors]
water_feats = [{"type": "Feature", "properties": {"layer": "water", "kind": "sea", "name": "море"}, "geometry": rnd(sea)}]
for i, l in enumerate(lakes):
    water_feats.append({"type": "Feature", "properties": {"layer": "water", "kind": "lake", "name": f"озеро {i + 1}"},
                        "geometry": rnd(l)})
for f in river_feats:
    f["geometry"] = rnd(shape(f["geometry"]))
water_feats += river_feats

land_feat = {"type": "Feature", "properties": {"layer": "land", "kind": "land", "name": "суша (луг по умолчанию)"},
             "geometry": land_fc["features"][0]["geometry"]}
out = {
    "type": "FeatureCollection",
    "name": "World of Rulers — поверхность",
    "units": "инь",
    "bbox": [x0, y0, round(x0 + nx * C, 2), round(y0 + ny * C, 2)],
    "relief_bands_yin": BANDS,
    "seed": SEED,
    "features": water_feats[:1] + [land_feat] + surface_feats + relief_feats + water_feats[1:],
}
(DATA / "surface.geojson").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

# ---------- отмывка рельефа ----------
e = ndimage.gaussian_filter(elev, 0.8)
gy, gx = np.gradient(e * 2.2, C)
az, alt = np.radians(315), np.radians(40)
nxv, nyv, nz = -gx, -gy, 1.0
norm = np.sqrt(nxv ** 2 + nyv ** 2 + nz ** 2)
lx, ly, lz = np.cos(alt) * np.sin(az), np.cos(alt) * np.cos(az), np.sin(alt)
shade = (nxv * lx + nyv * ly + nz * lz) / norm
flat = np.sin(alt)
delta = shade - flat
a = np.clip(np.abs(delta) * 2.2, 0, 0.75)
rgba = np.zeros((ny, nx, 4), dtype=np.uint8)
rgba[..., :3] = np.where(delta[..., None] > 0, 255, 30)
rgba[..., 3] = (a * 255 * landm).astype(np.uint8)
Image.fromarray(rgba[::-1]).save(DATA / "relief.png", optimize=True)  # строка 0 = север

# ---------- объекты: деревья (отдельно от поверхности, по кускам 256×256 иней) ----------
SPECIES = ["сосна", "ель", "дуб", "берёза", "липа"]
CHUNK = 256
TREE_DENSITY = {"forest": 0.25, "meadow": 0.004, "steppe": 0.0015, "marsh": 0.02}  # деревьев на поле (1 кв. инь)
xs, ys = [], []
for name, dens in TREE_DENSITY.items():
    m = (cls == CLASSES.index(name)) & landm
    rr, cc = np.nonzero(m)
    n = rng.poisson(dens * C * C, size=rr.size)
    rr, cc = np.repeat(rr, n), np.repeat(cc, n)
    xs.append(x0 + (cc + rng.random(cc.size)) * C)
    ys.append(y0 + (rr + rng.random(rr.size)) * C)
tx, ty = np.concatenate(xs), np.concatenate(ys)
if not rivers_union.is_empty:
    from shapely import contains_xy
    keep = ~contains_xy(rivers_union.buffer(0.3), tx, ty)
    tx, ty = tx[keep], ty[keep]
variant = rng.integers(len(SPECIES), size=tx.size)
size = rng.uniform(0.25, 0.6, size=tx.size)
objdir = DATA / "objects"
objdir.mkdir(exist_ok=True)
for f in objdir.glob("*.json"):
    f.unlink()
ci, cj = np.floor(tx / CHUNK).astype(int), np.floor(ty / CHUNK).astype(int)
chunks = {}
for k in np.lexsort((tx, cj, ci)):
    chunks.setdefault((int(ci[k]), int(cj[k])), []).append(["tree", int(variant[k]), round(float(tx[k]), 1), round(float(ty[k]), 1), round(float(size[k]), 1)])
index = {"version": 1, "units": "инь", "chunk_size_yin": CHUNK, "schema": ["type", "variant", "x", "y", "size_yin"],
         "variants": {"tree": SPECIES, "building": []}, "chunks": {}}
for (i, j), objs in sorted(chunks.items()):
    name = f"c_{i}_{j}.json"
    (objdir / name).write_text(json.dumps({"chunk": [i, j], "objects": objs}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    index["chunks"][f"{i},{j}"] = {"file": name, "count": len(objs)}
(objdir / "index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
objs = tx
areas = {n: round(g.area / 60) for n, g in surf_geoms.items()}
print("elev pct", np.percentile(elev[landm], [10, 50, 90, 99]).round(1))
print("grid", nx, ny, "max elev", round(float(elev.max()), 1), "rivers", len(rivers), "lakes", len(lakes), "trees", len(objs))
print("surface цин:", areas, "land цин:", round(land.area / 60))
