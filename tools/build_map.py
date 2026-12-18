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
OUT = ROOT / "data" / "continent.geojson"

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
    out_geom = rnd(game)
    check = shape(out_geom)
    _, _, w, h = check.bounds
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
    }
    OUT.write_text(json.dumps({"type": "FeatureCollection", "name": "World of Rulers — материк",
                               "features": [{"type": "Feature", "properties": props, "geometry": out_geom}]},
                              ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(json.dumps(props, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
