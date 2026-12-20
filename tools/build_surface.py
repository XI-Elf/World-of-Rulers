"""Генерация поверхности материка: рельеф, типы поверхности, водоёмы (GeoJSON) и слой объектов.

Вход:  data/continent.geojson — контур суши в инях (не меняется: координаты полей и ссылки сохраняются).
Выход: data/surface.geojson   — море, озёра, реки, типы поверхности, пояса высот (всё в инях);
       data/elevation.bin.gz  — поле высот числами (uint16, шаг 0,001 иня) + data/elevation.json — его сетка;
       data/relief.png        — теневая отмывка рельефа для отрисовки (производная от высот);
       data/objects/          — игровые объекты (здания и т. п.), отдельно от поверхности (куски 256×256 иней); сейчас пусто.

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


def fbm(scales, weights, gen=None):
    gen = gen or rng
    out = np.zeros((ny, nx))
    for s, w in zip(scales, weights):
        f = ndimage.gaussian_filter(gen.standard_normal((ny, nx)), s / C, mode="wrap")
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

# ---------- небольшие горы и скалы по всей карте (места добычи) ----------
YY, XX = np.mgrid[0:ny, 0:nx]
WX, WY = x0 + (XX + 0.5) * C, y0 + (YY + 0.5) * C
mount_id = np.full((ny, nx), -1, dtype=np.int32)
rocky = np.zeros((ny, nx), dtype=bool)
rocky_old = np.zeros((ny, nx), dtype=bool)  # скалы при круглых горах: по ним считается геология
outcrop_id = np.full((ny, nx), -1, dtype=np.int32)
cand = np.argwhere(landm & (dist > 20))


def scatter(n, min_d, tries=60):
    pts = []
    for _ in range(n * tries):
        if len(pts) >= n:
            break
        r, c = cand[rng.integers(len(cand))]
        x, y = to_world(r + 0.5, c + 0.5)
        if all((x - a) ** 2 + (y - b) ** 2 >= min_d ** 2 for a, b, *_ in pts):
            pts.append((x, y, r, c))
    return pts


# Горы — хребты: главный гребень (изогнутая линия с несколькими вершинами) и отроги от него,
# между отрогами — долины. Форма и направление берутся из отдельного генератора mrng, поэтому
# последовательность rng (места гор, геология, месторождения) не меняется. Сток и реки по-прежнему
# считаются по прежним «круглым» горам (elev), а хребты идут только в видимый рельеф elev_vis
# (пояса высот, поле высот, отмывка, типы поверхности) — реки, берега и месторождения остаются на местах.
mrng = np.random.default_rng(SEED + 3)
ridged_hf = (1 - np.abs(fbm([48, 20], [1, 0.5], mrng))).clip(0, 1)
mb_old = np.zeros((ny, nx))  # вклад прежних круглых гор в elev
mb_new = np.zeros((ny, nx))  # те же горы хребтами


def seg_dist(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    t = np.clip(((px - ax) * vx + (py - ay) * vy) / max(vx * vx + vy * vy, 1e-9), 0, 1)
    return np.hypot(px - ax - t * vx, py - ay - t * vy), t


# Направление хребтов следует общей «складчатости» (крупный шум), чтобы соседние горы
# выстраивались в цепи, а не смотрели кто куда.
grain = fbm([900, 400], [1, 0.5], mrng)
hills_m = (fbm([90, 36], [1, 0.5], mrng) * 0.5 + 0.5).clip(0, 1)


def ridged_hf_at(px, py):
    c_ = np.clip(((px - x0) / C - 0.5).round().astype(int), 0, nx - 1)
    r_ = np.clip(((py - y0) / C - 0.5).round().astype(int), 0, ny - 1)
    return hills_m[r_, c_]


grain_gy, grain_gx = np.gradient(grain)


def ridge(mx, my, rad, h, px, py, half_k, w_k, n_spur, spur_k, jitter=0.35):
    """Высота хребта с центром (mx, my) в точках (px, py): гребень с вершинами и отроги."""
    cc_, rr_ = to_px(mx, my)
    rr_, cc_ = min(ny - 1, max(0, int(rr_))), min(nx - 1, max(0, int(cc_)))
    th = np.arctan2(grain_gy[rr_, cc_], grain_gx[rr_, cc_]) + np.pi / 2 + mrng.normal(0, jitter)
    ax, ay = np.cos(th), np.sin(th)          # ось хребта
    nxv, nyv = -ay, ax                       # нормаль
    half = rad * mrng.uniform(*half_k)
    bend, wig, ph = mrng.uniform(-0.3, 0.3), mrng.uniform(0.05, 0.12), mrng.uniform(0, 2 * np.pi)
    peaks, ph2 = mrng.integers(2, 5), mrng.uniform(0, 2 * np.pi)
    wf = mrng.uniform(*w_k)
    tk = np.linspace(-1, 1, 11)
    off = rad * (bend * (tk * tk - 1 / 3) + wig * np.sin(2.3 * np.pi * tk + ph))
    vx_, vy_ = mx + ax * tk * half + nxv * off, my + ay * tk * half + nyv * off
    env = (1 - tk * tk).clip(0, 1) ** 0.5
    hv = env * (0.7 + 0.3 * np.cos(peaks * np.pi * tk + ph2))
    hv = hv / max(hv.max(), 1e-6)
    wv = rad * wf * (0.5 + 0.5 * env)
    f = np.zeros_like(px)
    for k in range(len(tk) - 1):
        d, t = seg_dist(px, py, vx_[k], vy_[k], vx_[k + 1], vy_[k + 1])
        hh, ww = hv[k] + (hv[k + 1] - hv[k]) * t, wv[k] + (wv[k + 1] - wv[k]) * t
        f = np.maximum(f, hh * np.clip(1 - d / np.maximum(ww, 1e-6), 0, 1) ** 1.3)
    for _ in range(int(mrng.integers(*n_spur))):
        k = int(mrng.integers(1, len(tk) - 1))
        side = 1 if mrng.random() < 0.5 else -1
        a = mrng.uniform(-0.7, 0.7)
        dx = side * (nxv * np.cos(a) + ax * np.sin(a))
        dy = side * (nyv * np.cos(a) + ay * np.sin(a))
        ln = rad * mrng.uniform(*spur_k) * (0.5 + 0.5 * env[k])
        kink = mrng.uniform(-0.4, 0.4)
        mx2, my2 = vx_[k] + dx * ln * 0.5, vy_[k] + dy * ln * 0.5
        ex = mx2 + (dx * np.cos(kink) - dy * np.sin(kink)) * ln * 0.5
        ey = my2 + (dx * np.sin(kink) + dy * np.cos(kink)) * ln * 0.5
        h0, ws = hv[k] * mrng.uniform(0.5, 0.8), wv[k] * mrng.uniform(0.55, 0.75)
        for (sx, sy, ex_, ey_, ha, hb) in ((vx_[k], vy_[k], mx2, my2, h0, h0 * 0.6), (mx2, my2, ex, ey, h0 * 0.6, h0 * 0.1)):
            d, t = seg_dist(px, py, sx, sy, ex_, ey_)
            hh, ww = ha + (hb - ha) * t, ws * (1 - 0.45 * t)
            f = np.maximum(f, hh * np.clip(1 - d / ww, 0, 1) ** 1.3)
    # мягкая граница: эллипс вдоль оси хребта
    qx, qy = px - mx, py - my
    de = np.hypot((qx * ax + qy * ay) / (half + 0.4 * rad), (qx * nxv + qy * nyv) / (1.05 * rad))
    # пологие предгорья вокруг гребня, чтобы хребет вырастал из холмов, а не лежал на равнине
    skirt = np.clip(1 - de / 1.1, 0, 1) ** 2 * (0.75 + 0.5 * ridged_hf_at(px, py))
    win = 1 - np.clip((de - 0.85) / 0.3, 0, 1)
    win = win * win * (3 - 2 * win)
    return h * (f + 0.2 * skirt * (1 - f)) * win


mountains = []
for i, (mx, my, r, c) in enumerate(scatter(240, 120)):
    rad = float(rng.uniform(16, 50))
    h = float(rng.uniform(6, 20)) * (0.6 + 0.4 * min(1.0, dist[r, c] / 120))
    k = int(np.ceil(rad / C)) + 1
    r0, r1, c0, c1 = max(0, r - k), min(ny, r + k + 1), max(0, c - k), min(nx, c + k + 1)
    d = np.hypot(WX[r0:r1, c0:c1] - mx, WY[r0:r1, c0:c1] - my) / rad
    rough = 0.75 + 0.5 * ridged[r0:r1, c0:c1].clip(0, 1)
    bump = h * np.clip(1 - d ** 2, 0, 1) ** 1.6 * rough * landm[r0:r1, c0:c1]
    elev[r0:r1, c0:c1] += bump
    mb_old[r0:r1, c0:c1] += bump
    core = (bump > 0.55 * h) & landm[r0:r1, c0:c1]
    rocky_old[r0:r1, c0:c1] |= core
    # та же гора хребтом (окно шире: отроги могут выйти чуть за прежний круг)
    kn = int(np.ceil(rad * 1.9 / C)) + 1
    s0, s1, t0, t1 = max(0, r - kn), min(ny, r + kn + 1), max(0, c - kn), min(nx, c + kn + 1)
    lm = landm[s0:s1, t0:t1]
    rb = 1.15 * ridge(mx, my, rad, h, WX[s0:s1, t0:t1], WY[s0:s1, t0:t1], (1.1, 1.4), (0.28, 0.36), (6, 11), (0.4, 0.8))
    rb = rb * (0.8 + 0.35 * ridged_hf[s0:s1, t0:t1]) * lm
    mb_new[s0:s1, t0:t1] = np.maximum(mb_new[s0:s1, t0:t1], rb)
    core = (rb > 0.5 * rb.max()) & lm if rb.max() > 0 else np.zeros_like(lm)
    if not core.any():
        core = (d == d.min()) & landm[r0:r1, c0:c1]
        s0, s1, t0, t1 = r0, r1, c0, c1
    mount_id[s0:s1, t0:t1][core] = i
    rocky[s0:s1, t0:t1] |= core
    mountains.append({"x": mx, "y": my, "r": rad, "h": h})

outcrops = []
for i, (ox, oy, r, c) in enumerate(scatter(700, 45)):
    rad = float(rng.uniform(4, 11))
    k = int(np.ceil(rad / C)) + 2
    r0, r1, c0, c1 = max(0, r - k), min(ny, r + k + 1), max(0, c - k), min(nx, c + k + 1)
    d = np.hypot(WX[r0:r1, c0:c1] - ox, WY[r0:r1, c0:c1] - oy) / rad
    m = (d < 1 + 0.25 * hills[r0:r1, c0:c1]) & landm[r0:r1, c0:c1]
    if not m.any():
        m = (d == d.min()) & landm[r0:r1, c0:c1]
    oh = float(rng.uniform(1.5, 4))
    ob = np.clip(1 - d, 0, 1) * oh
    elev[r0:r1, c0:c1] += ob
    mb_old[r0:r1, c0:c1] += ob
    outcrop_id[r0:r1, c0:c1][m] = i
    rocky_old[r0:r1, c0:c1] |= m
    # скалы — короткая гряда вместо бугорка
    kn = int(np.ceil(rad * 2.2 / C)) + 2
    s0, s1, t0, t1 = max(0, r - kn), min(ny, r + kn + 1), max(0, c - kn), min(nx, c + kn + 1)
    lm = landm[s0:s1, t0:t1]
    rb = ridge(ox, oy, rad, oh * 1.1, WX[s0:s1, t0:t1], WY[s0:s1, t0:t1], (1.0, 1.5), (0.45, 0.6), (1, 4), (0.5, 0.9), 0.6) * lm
    mb_new[s0:s1, t0:t1] = np.maximum(mb_new[s0:s1, t0:t1], rb)
    mn = (rb > 0.35 * rb.max()) & lm if rb.max() > 0 else np.zeros_like(lm)
    if mn.any():
        rocky[s0:s1, t0:t1] |= mn
    else:
        rocky[r0:r1, c0:c1] |= m
    outcrops.append({"x": ox, "y": oy, "r": rad})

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

# ---------- видимый рельеф: горы хребтами ----------
# elev_vis = elev без круглых гор + те же горы хребтами; у рек хребты сходят на нет, чтобы
# реки (посчитанные по elev) шли по долинам, а не через гребни.
river_cells = np.zeros((ny, nx), dtype=bool)
for pts in rivers:
    for r_, c_ in pts:
        river_cells[r_, c_] = True
river_d = ndimage.distance_transform_edt(~river_cells) * C
fade = np.clip((river_d - 4) / 16, 0, 1)
fade = fade * fade * (3 - 2 * fade)
elev_vis = np.where(landm, np.maximum(elev - mb_old + mb_new * fade, 0.05), 0.0)

# ---------- типы поверхности ----------
wet = fbm([500, 180, 60], [1, 0.5, 0.3])
dry = fbm([700, 260, 90], [1, 0.5, 0.3])
woods = fbm([380, 150, 50], [1, 0.6, 0.35])
beach_n = fbm([200, 60], [1, 0.5])
# "plain" — равнина: суша без другого типа; "meadow" (луг) не выбирается здесь,
# а раскладывается пятнами по равнине ниже
CLASSES = ["plain", "steppe", "forest", "marsh", "sand", "rock", "meadow"]
MEADOW_SHARE = 0.3  # доля равнины, которая становится лугом


def classify(ev, rk, thr=None):
    """Типы поверхности по полю высот ev и маске скал rk; thr — порог лугов (если задан)."""
    gy, gx = np.gradient(ev, C)
    slope = np.hypot(gx, gy)
    score = np.full((len(CLASSES), ny, nx), -9.0)
    score[0] = 0.0
    score[1] = dry * 1.3 - 0.95 - np.clip(ev - 14, 0, None) * 0.05
    score[2] = woods * 1.4 - 0.55 - np.clip(ev - 20, 0, None) * 0.12
    score[3] = wet * 1.6 - 1.45 - np.clip(ev - 4, 0, None) * 0.6 - (dist < 12) * 2
    beach = (dist < 10) & (ev < 1.6) & (beach_n > -0.3)
    score[4] = np.where(beach, 3.0, -9.0)
    score[5] = (ev - 24) * 0.25 + slope * 2.5 - 0.8
    for k in range(len(CLASSES)):
        score[k] = ndimage.gaussian_filter(score[k], 1.2)
    cls = np.argmax(score, axis=0)
    cls[~landm] = -1
    cls[rk & landm] = CLASSES.index("rock")
    # сгладить мелкие пятна
    for _ in range(2):
        votes = np.stack([ndimage.uniform_filter((cls == k).astype(float), 5) for k in range(len(CLASSES))])
        cls = np.where(landm, np.argmax(votes, axis=0), -1)
        cls[rk & landm] = CLASSES.index("rock")  # скалы и вершины не размываются
    # Луга — пятна внутри равнины, остальные типы не трогаются. Шум берётся из отдельного
    # генератора, чтобы последовательность rng (геология, месторождения, объекты) не сдвинулась.
    meadow_rng = np.random.default_rng(SEED + 1)
    mscore = fbm([260, 110, 40], [1, 0.55, 0.3], meadow_rng) + 0.35 * wet - 0.03 * np.clip(ev - 6, 0, None)
    mscore = ndimage.gaussian_filter(mscore, 1.0)
    plain_m = landm & (cls == CLASSES.index("plain"))
    if plain_m.any():
        if thr is None:
            thr = np.quantile(mscore[plain_m], 1 - MEADOW_SHARE)
        cls[plain_m & (mscore >= thr)] = CLASSES.index("meadow")
    return cls, slope, thr


# cls_geo — раскладка при прежних круглых горах: по ней считаются геология и месторождения,
# чтобы они не сдвинулись; cls — то, что видно на карте (горы хребтами).
cls_geo, _, meadow_thr = classify(elev, rocky_old)
cls, slope, _ = classify(elev_vis, rocky, meadow_thr)
cls_pre = cls.copy()  # видимая раскладка до смеси на месте леса: по ней зоны месторождений гор

# ---------- лесной почвы нет: на её месте пёстрая смесь остальных типов ----------
# Лес по-прежнему считается выше (так прочие зоны остаются на своих местах), но в данные
# не идёт: его площадь делится между равниной, лугом, степью, болотом, песком и скалами
# по местности (болото — в сырых низинах, песок — у воды, скалы — на высоте и склонах,
# степь — на сухом) с пятнистым шумом из отдельного генератора.
from shapely import contains_xy
forest_m = landm & (cls == CLASSES.index("forest"))
if forest_m.any():
    mix_rng = np.random.default_rng(SEED + 2)
    patch = lambda: fbm([220, 90, 35], [1, 0.6, 0.35], mix_rng) * 0.9
    near_water = (dist < 14) | (contains_xy(rivers_union.buffer(8), WX, WY) if not rivers_union.is_empty else False)
    MIX = ["plain", "meadow", "steppe", "marsh", "sand", "rock"]
    mix = np.stack([
        patch(),                                                                   # равнина
        patch() + 0.35 * wet + 0.1,                                                # луг
        patch() + 0.6 * dry - 0.1 + 0.03 * np.clip(elev_vis - 8, 0, None),             # степь
        patch() + 0.9 * wet - 0.6 - 0.25 * np.clip(elev_vis - 4, 0, None),             # болото
        patch() - 1.0 + 1.3 * near_water - 0.1 * np.clip(elev_vis - 3, 0, None),       # песок
        patch() - 1.0 + 0.05 * np.clip(elev_vis - 12, 0, None) + slope * 1.2,          # скалы
    ])
    pick = np.argmax(mix, axis=0)
    # чуть сгладить, чтобы не было одиночных клеток растра
    votes = np.stack([ndimage.uniform_filter((pick == k).astype(float), 3) for k in range(len(MIX))])
    pick = np.argmax(votes, axis=0)
    idx = np.array([CLASSES.index(n) for n in MIX])
    cls[forest_m] = idx[pick[forest_m]]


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
NAMES = {"plain": "равнина", "meadow": "луг", "steppe": "степь", "marsh": "болото", "sand": "песок", "rock": "скалы"}
surf_geoms = {}
for k, name in enumerate(CLASSES):
    if name in ("plain", "forest"):
        continue  # равнина — подложка всей суши; лесной почвы больше нет
    g = clean(mask_to_geom(cls == k).intersection(land_v))
    surf_geoms[name] = g
    surface_feats.append({"type": "Feature", "properties": {"layer": "surface", "kind": name, "name": NAMES[name]},
                          "geometry": rnd(g)})

# ---------- геология: коренные породы и месторождения ----------
GEO = ["granite", "basalt", "limestone", "sandstone", "slate", "marble", "clay", "alluvium", "peat"]
GEO_NAMES = {"granite": "гранит", "basalt": "базальт", "limestone": "известняк", "sandstone": "песчаник",
             "slate": "сланец", "marble": "мрамор", "clay": "глина", "alluvium": "аллювий (песок и галька)", "peat": "торф"}
ga, gb, gc = fbm([1500, 600, 220], [1, 0.5, 0.25]), fbm([1300, 500, 200], [1, 0.5, 0.25]), fbm([900, 350], [1, 0.5])
gscore = np.stack([
    ga * 1.3 - 0.6,                      # гранит — древние массивы
    gb * 1.4 - 0.9,                      # базальт — вулканические поля
    -ga * 0.9 + gc * 0.4 - 0.05,         # известняк — морские осадки
    -gb * 0.8 - gc * 0.5 - 0.15,         # песчаник
    ga * 0.6 + gc * 1.1 - 0.95,          # сланец — метаморфический пояс у гранитов
    ga * 0.5 - gc * 1.2 - 1.15,          # мрамор — метаморфизованный известняк
    -elev * 0.2 + ndimage.gaussian_filter(wet, 2) * 0.7 + 0.25,  # глина — низины
])
for k in range(gscore.shape[0]):
    gscore[k] = ndimage.gaussian_filter(gscore[k], 2.0)
geo = np.argmax(gscore, axis=0)
if not rivers_union.is_empty:
    from shapely import contains_xy
    alluv = contains_xy(rivers_union.buffer(10), WX, WY) & landm & (elev < 12)
    geo[alluv] = GEO.index("alluvium")
geo[(cls_geo == CLASSES.index("marsh")) & landm] = GEO.index("peat")
geo[(cls_geo == CLASSES.index("sand")) & landm] = GEO.index("alluvium")
HARD = ["granite", "basalt", "limestone", "sandstone", "slate", "marble"]
HARD_W = np.array([0.24, 0.16, 0.22, 0.16, 0.13, 0.09])
# Зона месторождения горы или скал повторяет серое пятно «скалы» на карте, а не круг:
# берём части полигона скал, которые касаются исходной области.
rock_geo = clean(mask_to_geom(cls_pre == CLASSES.index("rock")).intersection(land_v))  # скалы на карте (без смеси на месте леса)
rock_parts = list(getattr(rock_geo, "geoms", [rock_geo]))


# Если одно пятно скал накрывает несколько гор/скал, делим его между ними по ячейкам
# Вороного: каждой — ближайшая к её центру часть пятна, границы идут по цвету и между ними.
from shapely.ops import voronoi_diagram
from shapely.geometry import MultiPoint, Point
_centers = [(m["x"], m["y"]) for m in mountains] + [(o["x"], o["y"]) for o in outcrops]
_cells = {}
for cell in voronoi_diagram(MultiPoint(_centers), envelope=land_v.envelope.buffer(500)).geoms:
    for c in _centers:
        if c not in _cells and cell.contains(Point(c)):
            _cells[c] = cell
            break


def rock_patch(area, cx, cy):
    hit = [p for p in rock_parts if p.intersects(area)]
    if not hit:
        return area
    g = unary_union(hit)
    cell = _cells.get((cx, cy))
    if cell is not None:
        part = g.intersection(cell)
        if part.area >= 3:
            g = part
    return g


for i, m in enumerate(mountains):
    cc, rr = to_px(m["x"], m["y"])
    base = GEO[geo[int(rr), int(cc)]]
    m["rock"] = base if base in HARD and rng.random() < 0.6 else HARD[rng.choice(len(HARD), p=HARD_W)]
    k = int(np.ceil(m["r"] * 1.1 / C)) + 1
    r0, r1, c0, c1 = max(0, int(rr) - k), min(ny, int(rr) + k + 1), max(0, int(cc) - k), min(nx, int(cc) + k + 1)
    d = np.hypot(WX[r0:r1, c0:c1] - m["x"], WY[r0:r1, c0:c1] - m["y"]) / (m["r"] * 1.1)
    geo[r0:r1, c0:c1][(d < 1) & landm[r0:r1, c0:c1]] = GEO.index(m["rock"])
for o in outcrops:
    cc, rr = to_px(o["x"], o["y"])
    b = GEO[geo[int(rr), int(cc)]]
    o["rock"] = b if b in HARD else HARD[rng.choice(len(HARD), p=HARD_W)]
    geo[(outcrop_id >= 0) & (outcrop_id == outcrops.index(o))] = GEO.index(o["rock"])
geo = np.where(landm, geo, -1)

geology_feats = []
for k, name in enumerate(GEO):
    g = clean(mask_to_geom(geo == k, tol=C * 0.5).intersection(land_v), 10)
    if g.is_empty:
        continue
    geology_feats.append({"type": "Feature", "properties": {"layer": "geology", "kind": name, "name": GEO_NAMES[name]},
                          "geometry": rnd(g)})

# месторождения: что можно добывать и где
RES = {
    "stone": "камень", "iron": "железная руда", "copper": "медная руда", "tin": "оловянная руда",
    "lead_silver": "свинцово-серебряная руда", "gold": "золото", "coal": "уголь", "salt": "соль",
    "clay": "глина", "sand": "песок", "gravel": "гравий", "peat": "торф", "guano": "гуано",
}
ORES = {  # вероятность руды в горе данной породы
    "granite": [("tin", 0.25), ("copper", 0.18), ("gold", 0.10), ("lead_silver", 0.08)],
    "basalt": [("iron", 0.35), ("copper", 0.22)],
    "limestone": [("lead_silver", 0.15), ("iron", 0.18)],
    "sandstone": [("coal", 0.30), ("iron", 0.15), ("salt", 0.08)],
    "slate": [("copper", 0.15), ("gold", 0.10), ("lead_silver", 0.10)],
    "marble": [("lead_silver", 0.08)],
}
deposit_feats = []


def add_deposit(geom, resources, rock, origin, cx, cy):
    geom = geom.intersection(land_v)
    if geom.geom_type == "GeometryCollection":  # пересечение может дать линии и точки — берём только площадь
        polys = [g for g in geom.geoms if g.geom_type in ("Polygon", "MultiPolygon")]
        geom = unary_union(polys) if polys else Polygon()
    if geom.is_empty or geom.area < 3:
        return
    deposit_feats.append({"type": "Feature", "properties": {
        "layer": "deposit", "kind": resources[0], "resources": resources,
        "name": ", ".join(RES[r] for r in resources), "rock": rock, "origin": origin,
        "richness": int(rng.integers(1, 4)), "center": [round(cx, 1), round(cy, 1)]}, "geometry": rnd(geom)})


for i, m in enumerate(mountains):
    res = ["stone"] + [r for r, p in ORES[m["rock"]] if rng.random() < p]
    area = clean(mask_to_geom(mount_id == i), 3)
    if area.is_empty:
        area = shape({"type": "Point", "coordinates": [m["x"], m["y"]]}).buffer(m["r"] * 0.4)
    add_deposit(rock_patch(area, m["x"], m["y"]), res, m["rock"], "гора", m["x"], m["y"])
for i, o in enumerate(outcrops):
    res = ["stone"] + [r for r, p in ORES[o["rock"]] if rng.random() < p * 0.35]
    area = shape({"type": "Point", "coordinates": [o["x"], o["y"]]}).buffer(o["r"], 12)
    add_deposit(rock_patch(area, o["x"], o["y"]), res, o["rock"], "скалы", o["x"], o["y"])


def spots(mask, n, rmin, rmax, res, rock, origin, min_d=60):
    idx = np.argwhere(mask)
    placed = []
    for _ in range(n * 30):
        if len(placed) >= n or not len(idx):
            break
        r, c = idx[rng.integers(len(idx))]
        x, y = to_world(r + 0.5, c + 0.5)
        if any((x - a) ** 2 + (y - b) ** 2 < min_d ** 2 for a, b in placed):
            continue
        placed.append((x, y))
        g = shape({"type": "Point", "coordinates": [x, y]}).buffer(float(rng.uniform(rmin, rmax)), 12)
        add_deposit(g, res, rock, origin, x, y)


spots((geo == GEO.index("clay")) & landm, 140, 6, 16, ["clay"], "clay", "глиняный карьер")
spots((geo == GEO.index("alluvium")) & landm & (dist < 14), 70, 5, 12, ["sand"], "alluvium", "песчаный берег")
spots((geo == GEO.index("alluvium")) & landm & (dist >= 14), 60, 5, 12, ["gravel"], "alluvium", "речная галька")
spots((geo == GEO.index("alluvium")) & landm & (dist >= 14) & (elev > 3), 8, 4, 8, ["gold"], "alluvium", "россыпное золото", 300)
spots((geo == GEO.index("peat")) & landm, 70, 6, 15, ["peat"], "peat", "торфяник")
spots(landm & (dist < 8) & (elev < 1.2) & (dry > 0.3), 22, 5, 10, ["salt"], "clay", "соляные выпарки", 150)
big = max(land.geoms, key=lambda p: p.area)
for isl in land.geoms:
    if isl is big or isl.area > 40000:
        continue
    if rng.random() < 0.5:
        c = isl.representative_point()
        add_deposit(isl.buffer(-1.5) if isl.buffer(-1.5).area > 3 else isl, ["guano"], "basalt", "птичий базар", c.x, c.y)

BANDS = [2, 5, 10, 16, 24, 34]  # пороги высоты, инь
relief_feats = []
for t in BANDS:
    g = clean(mask_to_geom(ndimage.gaussian_filter(elev_vis, 1.0) >= t).intersection(land_v), 10)
    relief_feats.append({"type": "Feature", "properties": {"layer": "relief", "kind": "elevation", "min_yin": t,
                         "name": f"высота от {t} иней"}, "geometry": rnd(g)})

# ---------- поле высот (числа, не картинка) ----------
# То же сглаженное поле, по которому нарисованы пояса высот выше: значения в центрах ячеек
# сетки C×C инь, строка 0 — юг. Из него браузер берёт высоту каждого гекса (js/terrain/),
# поэтому пояса высот и высоты гексов согласованы. uint16, шаг 0,001 иня, gzip.
elev_s = ndimage.gaussian_filter(elev_vis, 1.0)
q = np.round(np.clip(elev_s, 0, None) * 1000).clip(0, 65535).astype("<u2")
import gzip
(DATA / "elevation.bin.gz").write_bytes(gzip.compress(q.tobytes(), 9, mtime=0))
(DATA / "elevation.json").write_text(json.dumps({
    "units": "инь", "file": "elevation.bin.gz", "encoding": "uint16le, gzip; строка 0 — юг",
    "scale": 0.001, "nx": int(nx), "ny": int(ny), "cell": C,
    "origin": [x0 + C / 2, y0 + C / 2], "seed": SEED,
    "source": "сглаженное поле высот генератора (gaussian 1.0 ячейки), по нему построены пояса relief_bands_yin",
}, ensure_ascii=False, indent=1), encoding="utf-8")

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

land_feat = {"type": "Feature", "properties": {"layer": "land", "kind": "land", "name": "суша (равнина по умолчанию)"},
             "geometry": land_fc["features"][0]["geometry"]}
out = {
    "type": "FeatureCollection",
    "name": "World of Rulers — поверхность",
    "units": "инь",
    "bbox": [x0, y0, round(x0 + nx * C, 2), round(y0 + ny * C, 2)],
    "relief_bands_yin": BANDS,
    "seed": SEED,
    "features": water_feats[:1] + [land_feat] + surface_feats + relief_feats + water_feats[1:] + geology_feats + deposit_feats,
}
(DATA / "surface.geojson").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

# ---------- отмывка рельефа ----------
e = ndimage.gaussian_filter(elev_vis, 0.8)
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

# ---------- объекты (отдельно от поверхности, по кускам 256×256 иней) ----------
# Деревьев на карте нет (решение 2026-12-18). Слой и его схема остаются для зданий
# и других объектов: index.json + файлы кусков c_i_j.json.
CHUNK = 256
objdir = DATA / "objects"
objdir.mkdir(exist_ok=True)
for f in objdir.glob("*.json"):
    f.unlink()
index = {"version": 1, "units": "инь", "chunk_size_yin": CHUNK, "schema": ["type", "variant", "x", "y", "size_yin"],
         "variants": {"building": []}, "chunks": {}}
(objdir / "index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
areas = {n: round(g.area / 60) for n, g in surf_geoms.items()}
print("elev pct", np.percentile(elev_vis[landm], [10, 50, 90, 99]).round(1))
print("grid", nx, ny, "max elev", round(float(elev_vis.max()), 1), "rivers", len(rivers), "lakes", len(lakes))
print("surface цин:", areas, "land цин:", round(land.area / 60))
print("mountains", len(mountains), "outcrops", len(outcrops), "deposits", len(deposit_feats))
import collections
print("geology цин:", {f["properties"]["kind"]: round(shape(f["geometry"]).area / 60) for f in geology_feats})
print("resources:", collections.Counter(r for f in deposit_feats for r in f["properties"]["resources"]))
