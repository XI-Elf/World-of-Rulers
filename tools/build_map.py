"""Перевод исходного контура материка (GeoJSON, lon/lat) в игровые координаты.

Единицы игры:
  длина  — инь (引) = 100/3 м
  площадь — цин (頃) = 100 му = 200 000/3 м² = 60 кв. иней

Метод: координаты исходного контура трактуются как плоская сетка
(lon → x, lat → y, как они записаны), затем контур равномерно
масштабируется так, чтобы площадь суши равнялась 2241,7 кв. миль.
После этого карта повёрнута на 90° по часовой стрелке (бывший север
исходника смотрит на восток). Начало координат — юго-западный угол
охватывающего прямоугольника, x — на восток, y — на север.
Координаты в инях, округление до 0,01.

Запуск: python3 tools/build_map.py
"""
import json
import pathlib

from shapely.geometry import mapping, shape
from shapely.affinity import affine_transform
from shapely.validation import make_valid

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "source_outline.geojson"
# изрезанный берег; окончательный data/continent.geojson (с озёрами на реках) пишет build_surface.py
OUT = ROOT / "data" / "land_coast.geojson"

M_PER_YIN = 100 / 3
M2_PER_QING = 200_000 / 3
YIN2_PER_QING = M2_PER_QING / M_PER_YIN ** 2  # = 60
M_PER_MILE = 1609.344
AREA_MI2 = 2241.7
TARGET_YIN2 = AREA_MI2 * (M_PER_MILE / M_PER_YIN) ** 2


def chaikin_ring(coords, n=3):
    pts = list(coords)[:-1]
    for _ in range(n):
        out = []
        for i in range(len(pts)):
            (ax, ay), (bx, by) = pts[i], pts[(i + 1) % len(pts)]
            out += [(0.75 * ax + 0.25 * bx, 0.75 * ay + 0.25 * by), (0.25 * ax + 0.75 * bx, 0.25 * ay + 0.75 * by)]
        pts = out
    return pts + [pts[0]]


def smooth_coast(geom, tol=0.35):
    from shapely.geometry import Polygon, MultiPolygon
    parts = []
    for p in getattr(geom, "geoms", [geom]):
        p = p.simplify(2.2)  # убрать пиксельные ступеньки, затем скруглить
        if p.is_empty or p.area < 4:
            continue
        q = Polygon(chaikin_ring(p.exterior.coords), [chaikin_ring(h.coords) for h in p.interiors]).simplify(tol)
        parts.append(q if q.is_valid else q.buffer(0))
    flat = []
    for q in parts:
        flat += list(getattr(q, "geoms", [q]))
    return MultiPolygon(flat)


def rnd(geom, nd=2):
    def r(c):
        if isinstance(c[0], (int, float)):
            return [round(c[0], nd), round(c[1], nd)]
        return [r(x) for x in c]
    m = mapping(geom)
    return {"type": m["type"], "coordinates": r(m["coordinates"])}


# ---------- неоднородный берег ----------
# Поверх обведённого контура: местами берег изрезан сильнее (шум разной силы по регионам),
# местами вглубь суши уходят заливы, отделяя полуострова, кое-где в море — россыпи мелких
# островков. Общие очертания материков остаются; рамка карты (ширина и высота) не меняется,
# площадь суши подгоняется к прежней (порог поля). Детерминировано (COAST_SEED).
COAST_SEED = 20261220
CELL = 1.0  # шаг сетки, инь


def rough_coast(base, W, H):
    import numpy as np
    from PIL import Image, ImageDraw
    from scipy import ndimage
    from skimage import measure
    from shapely.geometry import Polygon, MultiPolygon
    from shapely.ops import unary_union
    rng = np.random.default_rng(COAST_SEED)
    nx, ny = int(np.ceil(W / CELL)) + 1, int(np.ceil(H / CELL)) + 1
    img = Image.new("L", (nx, ny), 0)
    dr = ImageDraw.Draw(img)
    for poly in base.geoms:
        dr.polygon([(x / CELL, y / CELL) for x, y in poly.exterior.coords], fill=1)
        for hole in poly.interiors:
            dr.polygon([(x / CELL, y / CELL) for x, y in hole.coords], fill=0)
    m = np.array(img, dtype=bool)
    sd = (ndimage.distance_transform_edt(m) - ndimage.distance_transform_edt(~m)) * CELL  # + на суше

    def fbm(scales, weights):
        out = np.zeros((ny, nx), np.float32)
        for sc, w in zip(scales, weights):
            f = ndimage.gaussian_filter(rng.standard_normal((ny, nx)), sc / CELL, mode="wrap")
            f -= f.mean()
            out += w * (f / f.std()).astype(np.float32)
        out -= out.mean()
        return out / out.std()

    YY, XX = np.mgrid[0:ny, 0:nx].astype(np.float32) * CELL
    # где берег изрезан сильно (заливы, полуострова), где почти гладкий
    rag = np.clip((fbm([800, 350], [1, 0.4]) + 0.15) * 1.0, 0, 1) ** 1.2
    # искажение пространства: берег «перетекает» на десятки иней — так получаются извилистые
    # заливы и вытянутые полуострова; сила зависит от района
    # озёра внутри суши не трогаем: у их берегов искажение слабое, чтобы они не слились с морем
    lab_w, _ = ndimage.label(~m)
    sea_ids = np.unique(np.concatenate([lab_w[0], lab_w[-1], lab_w[:, 0], lab_w[:, -1]]))
    lakes = ~m & ~np.isin(lab_w, sea_ids[sea_ids > 0])
    dl = ndimage.distance_transform_edt(~lakes) * CELL if lakes.any() else np.full((ny, nx), 1e9, np.float32)
    near_lake = np.clip((dl - 15) / 60, 0, 1)
    amp = 3 + (4 + 34 * rag) * near_lake
    wx = fbm([90, 36, 14], [1, 0.55, 0.3]) * amp
    wy = fbm([90, 36, 14], [1, 0.55, 0.3]) * amp
    from scipy.ndimage import map_coordinates
    sdw = map_coordinates(sd, [(YY + wy) / CELL, (XX + wx) / CELL], order=1, mode="nearest").astype(np.float32)
    n = fbm([70, 26, 10, 4], [1, 0.55, 0.3, 0.15])
    F = sdw + (2 + 16 * rag * near_lake) * n
    # россыпи мелких островков у берега
    sea_band = np.argwhere((F < -8) & (F > -140) & (XX > 20) & (XX < W - 20) & (YY > 20) & (YY < H - 20))
    for _ in range(30):
        r, c = sea_band[rng.integers(len(sea_band))]
        cx, cy = c * CELL, r * CELL
        sig = rng.uniform(15, 70)
        for _ in range(int(rng.integers(5, 40))):
            ix, iy = cx + rng.normal(0, sig), cy + rng.normal(0, sig)
            if not (4 < ix < W - 4 and 4 < iy < H - 4):
                continue
            rad = rng.uniform(1.5, 4) if rng.random() < 0.7 else rng.uniform(4, 12)
            k = int(rad * 2 / CELL) + 2
            ic, ir = int(ix / CELL), int(iy / CELL)
            r0, r1, c0, c1 = max(0, ir - k), min(ny, ir + k + 1), max(0, ic - k), min(nx, ic + k + 1)
            d = np.hypot(XX[r0:r1, c0:c1] - ix, YY[r0:r1, c0:c1] - iy) / rad
            isl = (1 - d + 0.55 * n[r0:r1, c0:c1]) * rad * 2.5
            F[r0:r1, c0:c1] = np.maximum(F[r0:r1, c0:c1], isl)
    # край рамки — море; порог — так, чтобы площадь суши осталась прежней
    edge = np.minimum.reduce([XX, W - XX, YY, H - YY])
    F = np.minimum(F, (edge - 2) * 4)
    target = base.area / CELL ** 2

    def cleaned(t):
        land = F > t
        # убрать «лужи» внутри суши мельче 150 кв. иней и пылинки мельче 4 кв. иней
        lab, nl = ndimage.label(~land)
        sizes = np.bincount(lab.ravel())
        small = sizes < 150 / CELL ** 2
        # и замкнутую воду, которой не было в обведённом контуре (озёрами остаются только прежние)
        border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
        old_lake = np.zeros(nl + 1, bool)
        old_lake[np.unique(lab[lakes])] = True
        closed = np.ones(nl + 1, bool)
        closed[border] = False
        small |= closed & ~old_lake
        small[0] = False
        land |= small[lab]
        lab, nl = ndimage.label(land)
        sizes = np.bincount(lab.ravel())
        keep = sizes >= 4 / CELL ** 2
        keep[0] = False
        return keep[lab]

    lo, hi = -10.0, 10.0  # порог — так, чтобы площадь суши осталась прежней
    for _ in range(18):
        t = (lo + hi) / 2
        if cleaned(t).sum() > target:
            lo = t
        else:
            hi = t
    land = cleaned((lo + hi) / 2)
    # в полигоны
    cs = measure.find_contours(np.pad(land.astype(np.float32), 1), 0.5)
    shells, holes = [], []
    for ctr in cs:
        if len(ctr) < 4:
            continue
        ys, xs = (ctr[:, 0] - 1) * CELL, (ctr[:, 1] - 1) * CELL
        a = 0.5 * np.sum(xs[:-1] * ys[1:] - xs[1:] * ys[:-1])
        pts = chaikin_ring(list(zip(xs, ys)), 2)
        q = Polygon(pts).simplify(0.3)
        if not q.is_valid:
            q = q.buffer(0)
        if q.is_empty or q.area < 2:
            continue
        (shells if a > 0 else holes).append(q)
    g = unary_union(shells)
    if holes:
        g = g.difference(unary_union(holes))
    parts = [q for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon" and q.area >= 2]
    return MultiPolygon(parts)


def main():
    src = json.loads(SRC.read_text(encoding="utf-8"))
    geom = make_valid(shape(src["features"][0]["geometry"]))
    minx, miny, _, _ = geom.bounds
    k = (TARGET_YIN2 / geom.area) ** 0.5
    game = affine_transform(geom, [k, 0, 0, k, -minx * k, -miny * k])
    # поворот на 90° по часовой стрелке: (x, y) -> (y, W - x)
    gw = game.bounds[2]
    game = affine_transform(game, [0, 1, -1, 0, 0, gw])
    # исходник обведён по пикселям картинки (ступеньки ~4 иня) — сглаживаем береговую линию
    game = smooth_coast(game)
    k2 = (TARGET_YIN2 / game.area) ** 0.5  # вернуть точную площадь после сглаживания
    gx0, gy0 = game.bounds[0], game.bounds[1]
    game = affine_transform(game, [k2, 0, 0, k2, -gx0 * k2, -gy0 * k2])
    _, _, w, h = game.bounds  # рамка карты — по обведённому контуру (координаты клеток от неё)
    # обведённый контур без изрезанности — для генератора: места гор и скал не зависят от берега
    (OUT.parent / "continent_base.geojson").write_text(json.dumps(
        {"type": "FeatureCollection", "name": "World of Rulers — материк, обведённый контур без изрезанности",
         "features": [{"type": "Feature", "properties": {"name": "Материк (основа)"}, "geometry": rnd(game)}]},
        ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    game = rough_coast(game, w, h)
    out_geom = rnd(game)
    check = shape(out_geom)
    props = {
        "name": "Материк",
        "surface": "land",
        "units": {"length": "инь (引) = 100/3 м", "area": "цин (頃) = 60 кв. иней = 66 666,67 м²"},
        "crs": "игровая плоскость: начало в юго-западном углу, x — восток, y — север, единица — инь",
        "width_yin": round(w, 2),
        "height_yin": round(h, 2),
        "area_yin2": round(check.area, 0),
        "area_qing": round(check.area / YIN2_PER_QING, 1),
        "area_km2": round(check.area * M_PER_YIN ** 2 / 1e6, 2),
        "area_mi2": round(check.area * (M_PER_YIN / M_PER_MILE) ** 2, 2),
        "scale_yin_per_source_degree": round(k, 4),
        "rotation": "90° по часовой стрелке относительно исходного контура",
        "coast": "берег изрезан поверх обведённого контура (заливы, полуострова, островки), seed " + str(COAST_SEED),
    }
    OUT.write_text(json.dumps({"type": "FeatureCollection", "name": "World of Rulers — материк",
                               "features": [{"type": "Feature", "properties": props, "geometry": out_geom}]},
                              ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(json.dumps(props, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
