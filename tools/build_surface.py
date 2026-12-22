"""Генерация поверхности материка: рельеф, типы поверхности, водоёмы (GeoJSON) и слой объектов.

Вход:  data/continent.geojson — контур суши в инях (изрезанный берег; рамка карты и координаты клеток не меняются);
       data/continent_base.geojson — обведённый контур без изрезанности: по нему выбираются места гор и скал.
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
from shapely.geometry import Polygon, MultiPolygon, LineString, Point, box, mapping, shape
from shapely.ops import unary_union
from shapely.strtree import STRtree
from skimage import measure

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
SEED = 20261218
C = 4.0          # размер ячейки расчётной сетки, инь
M = 240.0        # поле моря вокруг материка, инь
rng = np.random.default_rng(SEED)

# изрезанный берег от tools/build_map.py; озёра на реках вырезаются ниже, итог — data/continent.geojson
land_fc = json.loads((DATA / "land_coast.geojson").read_text(encoding="utf-8"))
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
# Места гор и скал выбираются по обведённому контуру без изрезанности (continent_base.geojson):
# изрезанный берег не сдвигает их по всей карте.
_base = shape(json.loads((DATA / "continent_base.geojson").read_text(encoding="utf-8"))["features"][0]["geometry"])
_img = Image.new("L", (nx, ny), 0)
_dr = ImageDraw.Draw(_img)
for poly in _base.geoms:
    _dr.polygon([to_px(*p) for p in poly.exterior.coords], fill=1)
    for hole in poly.interiors:
        _dr.polygon([to_px(*p) for p in hole.coords], fill=0)
landm_base = np.array(_img, dtype=bool)
dist_base = ndimage.distance_transform_edt(landm_base) * C
cand = np.argwhere(landm_base & (dist_base > 20))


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


def ridge(mx, my, rad, h, px, py, half_k, w_k, n_spur, spur_k, jitter=0.35, th=None, gen=None):
    """Высота хребта с центром (mx, my) в точках (px, py): гребень с вершинами и отроги.
    th — направление оси (по умолчанию — по «складчатости» grain); gen — генератор случайностей."""
    global mrng
    keep, mrng = mrng, (gen or mrng)
    try:
        return _ridge(mx, my, rad, h, px, py, half_k, w_k, n_spur, spur_k, jitter, th)
    finally:
        mrng = keep


def _ridge(mx, my, rad, h, px, py, half_k, w_k, n_spur, spur_k, jitter, th):
    cc_, rr_ = to_px(mx, my)
    rr_, cc_ = min(ny - 1, max(0, int(rr_))), min(nx - 1, max(0, int(cc_)))
    if th is None:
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
    h = float(rng.uniform(6, 20)) * (0.6 + 0.4 * min(1.0, dist_base[r, c] / 120))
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
RIVER_CELLS = 1100  # площадь бассейна (в ячейках 4×4 инь), с которой начинается река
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


# ---------- реки: извилистые русла, притоки, рукава в устьях, озёра на реках, сухие русла ----------
# Путь каждой реки — по стоку (вниз к морю, озеру или другой реке), затем он сглаживается и
# получает излучины (меандры) переменной длины волны; у истока и в месте впадения излучины сходят
# на нет, приток заканчивается точно на русле реки, в которую впадает. Ширина растёт вниз по
# течению (от одной клетки); река делится на отрезки своей ширины. Отдельный генератор rrng —
# основной rng (места гор, геология, месторождения) от рек не зависит.
from scipy.ndimage import gaussian_filter1d, map_coordinates
from scipy.spatial import cKDTree
rrng = np.random.default_rng(SEED + 4)
sd_land = (ndimage.distance_transform_edt(landm) - ndimage.distance_transform_edt(~landm)) * C  # + на суше


def at_grid(arr, xs, ys, order=1):
    cc = (np.asarray(xs) - x0) / C - 0.5
    rr = (np.asarray(ys) - y0) / C - 0.5
    return map_coordinates(arr, [rr, cc], order=order, mode="nearest")


def resample(P, step=1.0):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    n = max(2, int(d[-1] / step) + 1)
    s = np.linspace(0, d[-1], n)
    return np.c_[np.interp(s, d, P[:, 0]), np.interp(s, d, P[:, 1])], s


def meander(P, width, joins):
    """Извилистое русло по сглаженному пути P (истоком вперёд)."""
    P, s = resample(P, 1.0)
    if len(P) < 8:
        return P
    Q = P.copy()
    Q[1:-1] = gaussian_filter1d(P, 12, axis=0, mode="nearest")[1:-1]  # убрать ступеньки сетки
    T = np.gradient(Q, axis=0)
    T /= np.maximum(np.hypot(T[:, 0], T[:, 1]), 1e-9)[:, None]
    N = np.c_[-T[:, 1], T[:, 0]]
    L = s[-1]
    # длина волны и размах излучин «плывут» вдоль реки: где-то петли, где-то почти прямой плёс
    walk = lambda sig, sm: gaussian_filter1d(rrng.normal(0, sig, len(s)), sm) * np.sqrt(sm)
    lam = np.clip(14 * width + 22, 28, 110) * np.exp(np.clip(walk(0.35, 30), -0.8, 0.8))
    phase = np.cumsum(2 * np.pi / lam) + rrng.uniform(0, 2 * np.pi)
    k = np.clip(0.18 + walk(0.12, 40), 0.02, 0.38)  # размах в долях длины волны
    amp = np.minimum(lam * k, 6 * width + 10)
    env = np.clip(s / 18, 0, 1) * np.clip((L - s) / (10 if joins else 18), 0, 1)
    wave = np.sin(phase) + 0.28 * np.sin(2 * phase + 1.1)  # несимметричные петли
    off = amp * env * wave + walk(0.9, 6) * env
    R = Q + N * off[:, None]
    # излучина не выходит в море: там, где точка оказалась бы у самой воды, излучина гасится
    inland = np.clip((at_grid(sd_land, R[:, 0], R[:, 1]) - 2) / 4, 0, 1)
    inland[-3:] = 1
    R = Q + N * (off * gaussian_filter1d(inland, 4))[:, None]
    R[0], R[-1] = P[0], P[-1]
    return R


acc_w = lambda X, Y: at_grid(acc, X, Y, order=0)
lines = []  # {"P": Nx2 (исток → устье), "acc": N, "dry": bool, "name": str}
done_pts = None
for i, pts in enumerate(rivers):
    xy = np.array([to_world(r + 0.5, c + 0.5) for r, c in pts])
    joins = len(lines) > 0 and pts[-1] in set(q for prev in rivers[:i] for q in prev)
    a_end = float(acc[pts[-1]])
    width0 = float(np.clip(1.3 + 2.6 * np.log10(a_end / RIVER_CELLS + 1), 1.3, 7))
    R = meander(xy, width0, joins)
    if joins and done_pts is not None:  # приток — точно в русло главной реки
        d, k = done_pts[1].query(R[-1])
        R = np.vstack([R, done_pts[0][k]])
    lines.append({"P": R, "acc": acc_w(R[:, 0], R[:, 1]), "dry": False, "name": f"река {i + 1}"})
    allp = np.vstack([l["P"] for l in lines])
    done_pts = (allp, cKDTree(allp))

# устье — в воду: путь по стоку кончается на последней клетке суши сетки 4×4 иня, а настоящая
# береговая линия бывает на несколько иней дальше; продлеваем русло, пока оно не войдёт в воду
def into_water(R):
    if at_grid(sd_land, [R[-1, 0]], [R[-1, 1]])[0] > 12:
        return R  # конец не у воды (приток кончается на русле другой реки)
    d = R[-1] - R[max(0, len(R) - 8)]
    d /= np.hypot(*d) + 1e-9
    cur, ext = R[-1].copy(), []
    for _ in range(40):
        g = np.array([at_grid(sd_land, [cur[0] + 1.5], [cur[1]])[0] - at_grid(sd_land, [cur[0] - 1.5], [cur[1]])[0],
                      at_grid(sd_land, [cur[0]], [cur[1] + 1.5])[0] - at_grid(sd_land, [cur[0]], [cur[1] - 1.5])[0]])
        d = 0.6 * d - 0.4 * g / (np.hypot(*g) + 1e-9)  # к ближайшей воде
        d /= np.hypot(*d) + 1e-9
        cur = cur + d
        ext.append(cur.copy())
        if at_grid(sd_land, [cur[0]], [cur[1]])[0] < -4 and not land.contains(Point(*cur)):
            break
    return np.vstack([R, ext]) if ext else R


for l in lines:
    l["P"] = into_water(l["P"])
    l["acc"] = acc_w(l["P"][:, 0], l["P"][:, 1])

# рукава в устьях больших рек: от точки перед устьем ещё одно русло к морю
for l in sorted(lines, key=lambda l: -l["acc"].max())[:8]:
    P = l["P"]
    if len(P) < 60 or l["acc"].max() < RIVER_CELLS * 6:
        continue
    k = len(P) - int(rrng.uniform(25, 55))
    start = P[k]
    T = P[min(k + 5, len(P) - 1)] - P[max(k - 5, 0)]
    T /= np.hypot(*T) + 1e-9
    for side in (1, -1):
        if rrng.random() < 0.35:
            continue
        a = side * rrng.uniform(0.5, 0.9)
        dvec = np.array([T[0] * np.cos(a) - T[1] * np.sin(a), T[0] * np.sin(a) + T[1] * np.cos(a)])
        path, cur = [start], start.copy()
        for _ in range(140):  # идёт до моря, слегка отклоняясь к ближайшей воде
            g = np.array([at_grid(sd_land, [cur[0] + 2], [cur[1]])[0] - at_grid(sd_land, [cur[0] - 2], [cur[1]])[0],
                          at_grid(sd_land, [cur[0]], [cur[1] + 2])[0] - at_grid(sd_land, [cur[0]], [cur[1] - 2])[0]])
            dvec = dvec - 0.15 * g / (np.hypot(*g) + 1e-9)
            dvec /= np.hypot(*dvec) + 1e-9
            cur = cur + dvec * 1.0
            path.append(cur.copy())
            if at_grid(sd_land, [cur[0]], [cur[1]])[0] < -1.5:
                break
        if at_grid(sd_land, [cur[0]], [cur[1]])[0] >= -1.5 or len(path) < 12:
            continue
        R = meander(np.array(path), 2.0, False)
        lines.append({"P": R, "acc": np.full(len(R), l["acc"][:k + 1].max() * 0.35), "dry": False, "name": l["name"] + ", рукав"})

# сухие русла: часть малых рек в сухих местах (вода сюда приходит только в паводок)
dry_field = fbm([700, 260, 90], [1, 0.5, 0.3], np.random.default_rng(SEED + 5))
for l in lines:
    if "рукав" in l["name"] or l["acc"].max() > RIVER_CELLS * 4:
        continue
    mid = l["P"][len(l["P"]) // 2]
    if at_grid(dry_field, [mid[0]], [mid[1]])[0] > 0.15 or rrng.random() < 0.12:
        l["dry"] = True
        l["name"] = l["name"].replace("река", "сухое русло")

# озёра на реках: расширения русла на ровных участках средних и больших рек
lake_polys = []
land_in = land.buffer(-6)
gy_e, gx_e = np.gradient(elev, C)
slope_e = np.hypot(gx_e, gy_e)
for l in sorted([l for l in lines if not l["dry"] and "рукав" not in l["name"]], key=lambda l: -len(l["P"])):
    P = l["P"]
    if len(P) < 80 or len(lake_polys) >= 16:
        continue
    for _ in range(int(rrng.integers(1, 3))):
        k = int(rrng.uniform(0.25, 0.75) * len(P))
        cx, cy = P[k]
        if at_grid(sd_land, [cx], [cy])[0] < 40 or at_grid(slope_e, [cx], [cy])[0] > 0.12:
            continue
        if any(lp.distance(Point(cx, cy)) < 60 for lp in lake_polys):
            continue
        T = P[min(k + 6, len(P) - 1)] - P[max(k - 6, 0)]
        th = np.arctan2(T[1], T[0])
        ra, rb = rrng.uniform(10, 34), rrng.uniform(6, 16)
        ang = np.linspace(0, 2 * np.pi, 48, endpoint=False)
        wob = 1 + gaussian_filter1d(rrng.normal(0, 0.22, 48), 2, mode="wrap")
        ex, ey = ra * np.cos(ang) * wob, rb * np.sin(ang) * wob
        poly = Polygon(np.c_[cx + ex * np.cos(th) - ey * np.sin(th), cy + ex * np.sin(th) + ey * np.cos(th)]).buffer(0)
        poly = poly.intersection(land_in)
        if poly.is_empty or poly.area < 60 or rocky[int(to_px(cx, cy)[1]), int(to_px(cx, cy)[0])]:
            continue
        lake_polys.append(poly if poly.geom_type == "Polygon" else max(poly.geoms, key=lambda g: g.area))

# в данные: каждая река — отрезки по ~40 иней со своей шириной (растёт вниз по течению)
river_feats = []
river_geoms = []
for l in lines:
    P, A = l["P"], l["acc"]
    wid = np.clip(1.3 + 2.6 * np.log10(np.maximum(A, 1) / RIVER_CELLS + 1), 1.3, 7)
    wid = np.maximum.accumulate(gaussian_filter1d(wid, 10))  # вниз по течению не сужается
    if l["dry"]:
        wid = np.minimum(wid, 2.2)
    n = len(P)
    cuts = list(range(0, n - 1, 40)) + [n - 1]
    for a_, b_ in zip(cuts[:-1], cuts[1:]):
        seg = LineString(P[a_:b_ + 1]).simplify(0.25)
        width = round(float(wid[(a_ + b_) // 2]), 1)
        props = {"layer": "water", "kind": "river", "name": l["name"], "width_yin": width}
        if l["dry"]:
            props["dry"] = True
        river_feats.append({"type": "Feature", "properties": props, "geometry": mapping(seg)})
        if not l["dry"]:
            river_geoms.append(seg.buffer(width / 2, cap_style=1).intersection(land.buffer(width)))
rivers_union = unary_union(river_geoms) if river_geoms else Polygon()
lakes_union = unary_union(lake_polys) if lake_polys else Polygon()
# озёра на реках — тоже вода: из суши их вырезаем (как прежние озёра — дыры в контуре материка)
if lake_polys:
    land = land.difference(lakes_union)
    land = MultiPolygon([g for g in getattr(land, "geoms", [land]) if g.geom_type == "Polygon" and g.area >= 2])
    lm_img = Image.new("L", (nx, ny), 0)
    lm_dr = ImageDraw.Draw(lm_img)
    for lp in lake_polys:
        lm_dr.polygon([to_px(*q) for q in lp.exterior.coords], fill=1)
    landm &= ~np.array(lm_img, dtype=bool)

# ---------- базальтовая цепь: самая длинная гора материка ----------
# По решению автора игры (2026-12-21) базальт — самая длинная гора. Цепь идёт по «складчатости»
# (тому же полю grain, что задаёт направление остальных хребтов) через глубину материка и
# собирается из перекрывающихся хребтов. Только видимый рельеф (mb_new): реки остаются на местах
# и прорезают цепь ущельями. Отдельный генератор brng — прочие случайности не сдвигаются.
brng = np.random.default_rng(SEED + 6)
dist_now = ndimage.distance_transform_edt(landm) * C  # до моря и озёр, инь
axis_f = np.arctan2(grain_gy, grain_gx) + np.pi / 2
dgy, dgx = np.gradient(ndimage.gaussian_filter(dist_now, 6))
wrap = lambda a: (a + np.pi) % (2 * np.pi) - np.pi


def cell_of(x, y):
    c_, r_ = to_px(x, y)
    return min(ny - 1, max(0, int(r_))), min(nx - 1, max(0, int(c_)))


def trace(x, y, th, max_len, step=10.0):
    th0 = th
    pts = [(x, y)]
    L = 0.0
    while L < max_len:
        r_, c_ = cell_of(x, y)
        a = axis_f[r_, c_]
        if np.cos(a - th) < 0:
            a += np.pi
        th = th + 0.12 * wrap(a - th) + brng.normal(0, 0.03)
        if dist_now[r_, c_] < 90:  # у берега — поворот вглубь суши
            th = th + 0.3 * wrap(np.arctan2(dgy[r_, c_], dgx[r_, c_]) - th)
        # цепь не разворачивается назад: не больше 60° от начального направления
        dv = wrap(th - th0)
        th = th0 + np.clip(dv, -np.pi / 3, np.pi / 3)
        x2, y2 = x + np.cos(th) * step, y + np.sin(th) * step
        r2, c2 = cell_of(x2, y2)
        if not landm[r2, c2] or dist_now[r2, c2] < 45:
            break
        x, y = x2, y2
        pts.append((x, y))
        L += step
    return pts, L


best = None
deep = np.argwhere(landm & (dist_now > 220))
for _ in range(60):
    r_, c_ = deep[brng.integers(len(deep))]
    x, y = to_world(r_ + 0.5, c_ + 0.5)
    th0 = axis_f[r_, c_]
    a_, la = trace(x, y, th0, 900)
    b_, lb = trace(x, y, th0 + np.pi, 900)
    if best is None or la + lb > best[1]:
        best = (b_[::-1] + a_[1:], la + lb)
range_path = gaussian_filter1d(np.array(best[0]), 3, axis=0, mode="nearest")
range_path, range_s = resample(range_path, 1.0)
RANGE_LEN = float(range_s[-1])
range_id = np.full((ny, nx), -1, dtype=np.int32)
range_segs = []
STEP_R = 46.0
ks = np.linspace(0, RANGE_LEN, max(2, int(RANGE_LEN / STEP_R) + 1))
# ширина цепи «плывёт» вдоль неё: где-то узкий гребень, где-то широкий массив
width_walk = np.exp(np.clip(gaussian_filter1d(brng.normal(0, 1, len(ks)), 2.5) * 1.4, -0.45, 0.45))
for i, sk in enumerate(ks):
    k = int(min(len(range_path) - 1, sk))
    u = sk / RANGE_LEN
    taper = 0.45 + 0.55 * np.sin(np.pi * np.clip(u, 0.02, 0.98)) ** 0.6
    mx, my = range_path[k]
    T = range_path[min(k + 8, len(range_path) - 1)] - range_path[max(k - 8, 0)]
    th = float(np.arctan2(T[1], T[0]))
    rad = float(brng.uniform(42, 54)) * (0.7 + 0.3 * taper) * float(width_walk[i])
    h = float(brng.uniform(16, 24)) * taper
    r_, c_ = cell_of(mx, my)
    kn = int(np.ceil(rad * 1.9 / C)) + 1
    s0, s1, t0, t1 = max(0, r_ - kn), min(ny, r_ + kn + 1), max(0, c_ - kn), min(nx, c_ + kn + 1)
    lm = landm[s0:s1, t0:t1]
    rb = 1.15 * ridge(mx, my, rad, h, WX[s0:s1, t0:t1], WY[s0:s1, t0:t1], (1.05, 1.3), (0.3, 0.38), (5, 9), (0.4, 0.8),
                      th=th + brng.normal(0, 0.08), gen=brng)
    rb = rb * (0.8 + 0.35 * ridged_hf[s0:s1, t0:t1]) * lm
    mb_new[s0:s1, t0:t1] = np.maximum(mb_new[s0:s1, t0:t1], rb)
    # неровный край: порог скал меняется шумом, отроги местами тоже выходят скалами
    thr_r = 0.16 + 0.3 * hills_m[s0:s1, t0:t1]
    core = (rb > thr_r * rb.max()) & lm if rb.max() > 0 else np.zeros_like(lm)
    range_id[s0:s1, t0:t1][core & (range_id[s0:s1, t0:t1] < 0)] = i
    rocky[s0:s1, t0:t1] |= core
    range_segs.append({"x": float(mx), "y": float(my), "r": rad, "h": h, "rock": "basalt"})

# ---------- видимый рельеф: горы хребтами ----------
# elev_vis = elev без круглых гор + те же горы хребтами; у рек хребты сходят на нет, чтобы
# реки (посчитанные по elev) шли по долинам, а не через гребни.
allP = np.vstack([l["P"] for l in lines])
river_cells = np.zeros((ny, nx), dtype=bool)
pc, pr = to_px(allP[:, 0], allP[:, 1])
river_cells[np.clip(pr.astype(int), 0, ny - 1), np.clip(pc.astype(int), 0, nx - 1)] = True
river_d = ndimage.distance_transform_edt(~river_cells) * C
fade = np.clip((river_d - 4) / 16, 0, 1)
fade = fade * fade * (3 - 2 * fade)
elev_vis = np.where(landm, np.maximum(elev - mb_old + mb_new * fade, 0.05), 0.0)
# русла текут под уклон: высота вдоль реки не растёт к устью, рядом с руслом — пологая долина
prof_pts, prof_h = [], []
for l in lines:
    hh = at_grid(elev_vis, l["P"][:, 0], l["P"][:, 1])
    prof_pts.append(l["P"]); prof_h.append(np.minimum.accumulate(hh) - (0.25 if not l["dry"] else 0.1))
prof_pts, prof_h = np.vstack(prof_pts), np.concatenate(prof_h)
tree = cKDTree(prof_pts)
near = landm & (river_d < 40)
rr_, cc_ = np.nonzero(near)
d_, k_ = tree.query(np.c_[WX[rr_, cc_], WY[rr_, cc_]])
valley = np.maximum(prof_h[k_], 0.05) + 0.12 * np.maximum(d_ - 1.5, 0)
elev_vis[rr_, cc_] = np.minimum(elev_vis[rr_, cc_], valley)

# ---------- типы поверхности ----------
wet = fbm([500, 180, 60], [1, 0.5, 0.3])
dry = fbm([700, 260, 90], [1, 0.5, 0.3])
woods = fbm([380, 150, 50], [1, 0.6, 0.35])
beach_n = fbm([200, 60], [1, 0.5])

# ---------- мраморные карьеры: большие впадины на равнинах ----------
# По решению автора игры (2026-12-21) мрамор — не гора, а карьер: большая впадина с уступами,
# похожая на кратер. Места — ровные низины вдали от воды, гор и рек. Только видимый рельеф
# (elev_vis), отдельный генератор qrng.
qrng = np.random.default_rng(SEED + 7)
gy_v, gx_v = np.gradient(ndimage.gaussian_filter(elev_vis, 2), C)
flat = np.hypot(gx_v, gy_v)
rock_d = ndimage.distance_transform_edt(~rocky) * C
# равнина, луг или степь: не сырая низина (болото) и не бывший лес (там пёстрая смесь типов)
q_ok = (landm & (dist_now > 75) & (river_d > 50) & (rock_d > 55) & (elev_vis > 4) & (elev_vis < 18)  # есть куда углубиться
        & (ndimage.gaussian_filter(wet, 3) < 0.45) & (ndimage.gaussian_filter(woods, 3) < 0.35))
q_ok &= ndimage.maximum_filter(flat, size=int(30 / C)) < 0.09  # ровно на всю ширину карьера
q_cand = np.argwhere(q_ok)
quarry = np.zeros((ny, nx), dtype=bool)
quarry_id = np.full((ny, nx), -1, dtype=np.int32)
quarries = []
pit_n = fbm([30, 12], [1, 0.5], qrng)
lrng = np.random.default_rng(SEED + 9)  # очертания карьеров
for _ in range(2000):
    if len(quarries) >= 9 or not len(q_cand):
        break
    r_, c_ = q_cand[qrng.integers(len(q_cand))]
    qx, qy = to_world(r_ + 0.5, c_ + 0.5)
    if any(np.hypot(qx - q["x"], qy - q["y"]) < 420 for q in quarries):
        continue
    rad = float(qrng.uniform(26, 42))
    depth = float(qrng.uniform(5.0, 8.0))
    th, asp = float(qrng.uniform(0, np.pi)), float(qrng.uniform(0.72, 1.0))
    k = int(np.ceil(rad * 2.0 / C)) + 2
    r0, r1, c0, c1 = max(0, r_ - k), min(ny, r_ + k + 1), max(0, c_ - k), min(nx, c_ + k + 1)
    qx_, qy_ = WX[r0:r1, c0:c1] - qx, WY[r0:r1, c0:c1] - qy
    u = (qx_ * np.cos(th) + qy_ * np.sin(th)) / rad
    v = (-qx_ * np.sin(th) + qy_ * np.cos(th)) / (rad * asp)
    # неровный край (просьба автора игры, 2026-12-21): выступы и заливы по контуру — гармоники
    # по углу из своего генератора lrng — плюс мелкая неровность шумом
    ang = np.arctan2(v, u)
    lobe = np.ones_like(ang)
    for kk in range(2, 7):
        lobe += lrng.uniform(0.05, 0.16) / (kk - 1) ** 0.5 * np.cos(kk * ang + lrng.uniform(0, 2 * np.pi))
    d = np.hypot(u, v) / np.clip(lobe, 0.6, 1.5) * (1 + 0.16 * pit_n[r0:r1, c0:c1])
    lm = landm[r0:r1, c0:c1]
    if (d < 1.2).sum() and not lm[d < 1.2].all():
        continue
    # уступы: глубина ступенями (как в карьере), стенки между ступенями крутые, дно ровное
    f = 1 - np.clip((d - 0.45) / 0.55, 0, 1)
    steps = 4
    fs = (np.floor(f * steps) + np.clip((f * steps - np.floor(f * steps) - 0.7) / 0.3, 0, 1)) / steps
    rim = float(np.median(elev_vis[r0:r1, c0:c1][(d > 0.95) & (d < 1.15)]))
    pit = np.maximum(rim - depth * fs, 0.3)
    spoil = 0.6 * np.clip(1 - np.abs(d - 1.12) / 0.14, 0, 1)  # отвалы по краю
    e = elev_vis[r0:r1, c0:c1]
    elev_vis[r0:r1, c0:c1] = np.where(d < 1.0, np.minimum(e, pit), e + spoil * lm)
    m = (d < 0.98) & lm
    quarry[r0:r1, c0:c1] |= m
    quarry_id[r0:r1, c0:c1][m] = len(quarries)
    quarries.append({"x": qx, "y": qy, "r": rad, "depth": round(rim - float(pit.min()), 1), "rock": "marble"})

# ---------- кратеры на равнинах ----------
# По просьбе автора игры (2026-12-21): кроме мраморных карьеров — несколько больших кратеров.
# Круглая чаша с ровным дном, крутой внутренней стенкой и валом по краю, снаружи вал полого
# сходит на нет. Тип поверхности внутри не меняется (равнина, луг, степь), меняется только рельеф
# (elev_vis). Отдельный генератор crng.
crng = np.random.default_rng(SEED + 8)
# Места и размеры кратеров закреплены (выложены на /map 21.12.2026): первоначально подобраны
# случайно на ровных равнинах вдали от рек, гор и карьеров; от других правок карты не сдвигаются.
CRATERS = [  # x, y (центр, инь), радиус, глубина, высота вала
    (4074.0, 1782.0, 45.7, 3.3, 2.2),
    (1914.0, 878.0, 51.6, 4.0, 1.7),
    (3538.0, 1482.0, 50.8, 4.0, 2.1),
    (2826.0, 1206.0, 45.3, 4.1, 2.2),
]
craters = []
crater_n = fbm([40, 16], [1, 0.5], crng)
for cx, cy, rad, depth, rim_h in CRATERS:
    r_, c_ = cell_of(cx, cy)
    k = int(np.ceil(rad * 2.0 / C)) + 2
    r0, r1, c0, c1 = max(0, r_ - k), min(ny, r_ + k + 1), max(0, c_ - k), min(nx, c_ + k + 1)
    d = np.hypot(WX[r0:r1, c0:c1] - cx, WY[r0:r1, c0:c1] - cy) / rad
    d = d * (1 + 0.05 * crater_n[r0:r1, c0:c1])
    lm = landm[r0:r1, c0:c1]
    base = float(np.median(elev_vis[r0:r1, c0:c1][(d > 1.8) & (d < 2.0)]))
    bowl = base - depth * (1 - np.clip((d - 0.45) / 0.55, 0, 1) ** 2)       # ровное дно и стенка
    rim = rim_h * np.exp(-((d - 1.0) / 0.12) ** 2)                          # вал по краю
    ejecta = rim_h * 0.55 * np.clip(1 - (d - 1.0) / 0.9, 0, 1) ** 2 * (d > 1.0)  # пологий внешний склон
    shape_ = np.where(d < 1.0, bowl + rim, base + np.maximum(rim, ejecta))
    w = np.clip((1.95 - d) / 0.15, 0, 1)  # мягко сшить с местностью на краю
    e = elev_vis[r0:r1, c0:c1]
    e_new = np.where(d < 1.0, shape_, e + (shape_ - base))
    elev_vis[r0:r1, c0:c1] = np.where(lm, e * (1 - w) + e_new * w, e)
    craters.append({"x": cx, "y": cy, "r": rad, "depth": depth, "rim": rim_h})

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


def mask_to_geom(mask, tol=C * 0.25, r0=0, c0=0):
    """r0, c0 — смещение, если mask — вырезка сетки, начинающаяся в строке r0, столбце c0."""
    cs = measure.find_contours(np.pad(mask.astype(float), 1), 0.5)
    shells, holes = [], []
    for c in cs:
        if len(c) < 4:
            continue
        rr, cc = c[:, 0] - 1, c[:, 1] - 1
        y, x = rr, cc
        a = 0.5 * np.sum(x[:-1] * y[1:] - x[1:] * y[:-1])
        ring = [to_world(r0 + r + 0.5, c0 + q + 0.5) for r, q in zip(rr, cc)]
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

# ---------- геология: коренные породы и месторождения ----------
# Камень в игре — пять пород (решение автора игры, 2026-12-21): гранит, базальт, известняк,
# песчаник — горы и скалы; мрамор — только карьеры. Сланца больше нет: его пояс отошёл граниту.
GEO = ["granite", "basalt", "limestone", "sandstone", "marble", "clay", "alluvium", "peat"]
GEO_NAMES = {"granite": "гранит", "basalt": "базальт", "limestone": "известняк", "sandstone": "песчаник",
             "marble": "мрамор", "clay": "глина", "alluvium": "аллювий (песок и галька)", "peat": "торф"}
ga, gb, gc = fbm([1500, 600, 220], [1, 0.5, 0.25]), fbm([1300, 500, 200], [1, 0.5, 0.25]), fbm([900, 350], [1, 0.5])
gscore = np.stack([
    np.maximum(ga * 1.3 - 0.6, ga * 0.6 + gc * 1.1 - 0.95),  # гранит — древние массивы и пояс вокруг них
    gb * 1.4 - 0.9,                      # базальт — вулканические поля
    -ga * 0.9 + gc * 0.4 - 0.05,         # известняк — морские осадки
    -gb * 0.8 - gc * 0.5 - 0.15,         # песчаник
    -elev * 0.2 + ndimage.gaussian_filter(wet, 2) * 0.7 + 0.25,  # глина — низины
])
for k in range(gscore.shape[0]):
    gscore[k] = ndimage.gaussian_filter(gscore[k], 2.0)
geo = np.array([0, 1, 2, 3, 5])[np.argmax(gscore, axis=0)]
bedrock = geo.copy()  # коренная порода без наносов — для слоя геологии
if not rivers_union.is_empty:
    from shapely import contains_xy
    alluv = contains_xy(rivers_union.buffer(10), WX, WY) & landm & (elev < 12)
    geo[alluv] = GEO.index("alluvium")
geo[(cls_geo == CLASSES.index("marsh")) & landm] = GEO.index("peat")
geo[(cls_geo == CLASSES.index("sand")) & landm] = GEO.index("alluvium")
HARD = ["granite", "basalt", "limestone", "sandstone"]  # породы гор и скал (мрамор — карьеры)
HARD_W = np.array([0.30, 0.18, 0.28, 0.24])
# Зона месторождения горы или скал повторяет серое пятно «скалы» на карте, а не круг:
# берём части полигона скал, которые касаются исходной области.
rock_geo = clean(mask_to_geom(cls_pre == CLASSES.index("rock")).intersection(land_v))  # скалы на карте (без смеси на месте леса)
rock_parts = list(getattr(rock_geo, "geoms", [rock_geo]))


# Если одно пятно скал накрывает несколько гор/скал, делим его между ними по ячейкам
# Вороного: каждой — ближайшая к её центру часть пятна, границы идут по цвету и между ними.
from shapely.ops import voronoi_diagram
from shapely.geometry import MultiPoint, Point
_centers = [(m["x"], m["y"]) for m in mountains] + [(o["x"], o["y"]) for o in outcrops] + [(g["x"], g["y"]) for g in range_segs]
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
# Порода каждой клетки скал на карте: та гора, скала или звено базальтовой цепи, к которой клетка
# ближе всего (с учётом их размера); вдали от них (пятна скал на месте бывшего леса) — коренная
# порода местности. Та же порода — в слое геологии, так что тип клетки и геология согласованы.
feat = mountains + outcrops + range_segs
f_xy = np.array([(f["x"], f["y"]) for f in feat])
f_r = np.array([f["r"] for f in feat])
f_rock = np.array([HARD.index(f["rock"]) for f in feat])
rock_m = landm & (cls == CLASSES.index("rock")) & ~quarry
rr_, cc_ = np.nonzero(rock_m)
dd_, kk_ = cKDTree(f_xy).query(np.c_[WX[rr_, cc_], WY[rr_, cc_]], k=8)
rel = dd_ / f_r[kk_]
pick = np.argmin(rel, axis=1)
own = kk_[np.arange(len(kk_)), pick]
near_ok = rel[np.arange(len(kk_)), pick] < 3.0
regional = np.argmax(gscore[:4], axis=0)[rr_, cc_]
rtype = np.full((ny, nx), -1, dtype=np.int8)
rtype[rr_, cc_] = np.where(near_ok, f_rock[own], regional)
rtype[range_id >= 0] = HARD.index("basalt")
rtype[~rock_m] = -1
# Чей участок каждая клетка скал (для месторождений камня, ниже): клетка, чья порода взята у горы,
# скалы или звена цепи, — участок этой горы (номер в feat); клетка вдали от них, с породой местности, —
# отдельный участок (номер + len(feat)), без руд горы.
piece_lab = np.full((ny, nx), -1, dtype=np.int32)
piece_lab[rr_, cc_] = np.where(near_ok, own, own + len(feat))
_rg = (range_id >= 0) & rock_m
piece_lab[_rg] = len(mountains) + len(outcrops) + range_id[_rg]
piece_lab[rtype < 0] = -1
geo[rtype >= 0] = np.array([GEO.index(h) for h in HARD])[rtype[rtype >= 0]]
geo[quarry] = GEO.index("marble")
geo = np.where(landm, geo, -1)

# ---------- типы поверхности в данные ----------
surface_feats = []
NAMES = {"plain": "равнина", "meadow": "луг", "steppe": "степь", "marsh": "болото", "sand": "песок",
         "granite": "гранитные горы", "basalt": "базальтовые горы", "limestone": "известняковые горы",
         "sandstone": "песчаниковые горы", "marble": "мраморный карьер"}
surf_geoms = {}


def add_surface(name, mask):
    g = clean(mask_to_geom(mask).intersection(land_v))
    surf_geoms[name] = g
    surface_feats.append({"type": "Feature", "properties": {"layer": "surface", "kind": name, "name": NAMES[name]},
                          "geometry": rnd(g)})


for k, name in enumerate(CLASSES):
    if name in ("plain", "forest", "rock"):
        continue  # равнина — подложка всей суши; лесной почвы больше нет; скалы — по породам ниже
    add_surface(name, (cls == k) & ~quarry)
for k, name in enumerate(HARD):
    add_surface(name, rtype == k)
add_surface("marble", quarry)


def _polys(g):
    """Только площадные части геометрии (пересечения дают и линии с точками)."""
    if g.is_empty:
        return Polygon()
    if g.geom_type in ("Polygon", "MultiPolygon"):
        return g
    ps = [x for x in getattr(g, "geoms", []) if x.geom_type in ("Polygon", "MultiPolygon")]
    return unary_union(ps) if ps else Polygon()


def stone_pieces(name, k):
    """Месторождения камня строятся из того же распределения пород, что поверхность (аудит карты,
    2026-12-22): поверхность породы делится на участки владельцев (piece_lab), и участки вместе
    в точности покрывают эту поверхность — без дыр и наложений. Поэтому на каждой клетке
    «гранитные горы» есть месторождение гранита, а месторождение гранита лежит только на них."""
    S = shape(rnd(surf_geoms[name])).buffer(0)
    # где контуры пород чуть заходят друг на друга, клетка берёт позже идущую поверхность — у неё и месторождение
    later = [shape(rnd(surf_geoms[n])).buffer(0) for n in HARD[HARD.index(name) + 1:] + ["marble"]]
    S = _polys(S.difference(unary_union(later)))
    lab = np.where(rtype == k, piece_lab, -1)
    pieces = {}
    for li, sl in enumerate(ndimage.find_objects(lab + 1)):
        if sl is None:
            continue
        r0, r1 = max(sl[0].start - 2, 0), min(sl[0].stop + 2, ny)
        c0, c1 = max(sl[1].start - 2, 0), min(sl[1].stop + 2, nx)
        g = _polys(mask_to_geom(lab[r0:r1, c0:c1] == li, r0=r0, c0=c0).intersection(S))
        if not g.is_empty:
            pieces[li] = g
    keys = sorted(pieces)
    bb = np.array([pieces[i].bounds for i in keys]) if keys else np.zeros((0, 4))
    for n, i in enumerate(keys):  # наложения: участок отдаёт общую часть участку с меньшим номером
        hit = np.nonzero((bb[:n, 0] <= bb[n, 2]) & (bb[:n, 2] >= bb[n, 0]) & (bb[:n, 1] <= bb[n, 3]) & (bb[:n, 3] >= bb[n, 1]))[0]
        prev = [pieces[keys[j]] for j in hit if not pieces[keys[j]].is_empty]
        if prev:
            pieces[i] = _polys(pieces[i].difference(unary_union(prev)))
    rest = _polys(S.difference(unary_union([pieces[i] for i in keys]))) if keys else S
    for gap in getattr(rest, "geoms", [rest]):  # дыры между участками — соседнему участку
        if gap.is_empty or not keys:
            continue
        j = min(keys, key=lambda i: pieces[i].distance(gap) if not pieces[i].is_empty else 1e18)
        pieces[j] = unary_union([pieces[j], gap])
    return {i: g for i, g in pieces.items() if not g.is_empty}


PIECES = {name: stone_pieces(name, k) for k, name in enumerate(HARD)}

# Аллювия и торфа в слое геологии нет (решение автора игры, 2026-12-21): там видна коренная порода.
# Сами наносы остаются в расчёте выше, чтобы порода гор и месторождения не сдвинулись.
GEO_OUT = ["granite", "basalt", "limestone", "sandstone", "marble", "clay"]
geo_out = np.where(np.isin(geo, [GEO.index("alluvium"), GEO.index("peat")]), bedrock, geo)
geo_out = np.where(landm, geo_out, -1)
geology_feats = []
for name in GEO_OUT:
    k = GEO.index(name)
    g = clean(mask_to_geom(geo_out == k, tol=C * 0.5).intersection(land_v), 10)
    if g.is_empty:
        continue
    geology_feats.append({"type": "Feature", "properties": {"layer": "geology", "kind": name, "name": GEO_NAMES[name]},
                          "geometry": rnd(g)})

# месторождения: что можно добывать и где
RES = {
    "stone": "камень",  # прежний общий камень; теперь камень — по породам (ниже)
    "granite": "гранит", "basalt": "базальт", "limestone": "известняк", "sandstone": "песчаник", "marble": "мрамор", "iron": "железная руда", "copper": "медная руда", "tin": "оловянная руда",
    "lead_silver": "свинцово-серебряная руда",  # только в броске rng, ниже делится
    "lead": "свинцовая руда", "silver": "серебряная руда", "gold": "золото", "coal": "каменный уголь", "salt": "соль",
    "clay": "глина", "sand": "песок", "gravel": "гравий", "peat": "торф", "guano": "гуано",
}
ORES = {  # вероятность руды в горе данной породы (lead_silver ниже делится на свинец и серебро)
    "granite": [("tin", 0.25), ("copper", 0.18), ("gold", 0.10), ("lead_silver", 0.08)],
    "basalt": [("iron", 0.35), ("copper", 0.22)],
    "limestone": [("lead_silver", 0.15), ("iron", 0.18)],
    "sandstone": [("coal", 0.30), ("iron", 0.15), ("salt", 0.08)],
    "marble": [("lead_silver", 0.08)],
}
deposit_feats = []


def add_deposit(geom, resources, rock, origin, cx, cy, keep=True, out=None):
    """keep=False — место считается (случайности расходуются как прежде), но в данные не идёт.
    out — геометрия, которая идёт в данные вместо geom (участок поверхности породы); по geom
    по-прежнему решается, тратится ли случайность, чтобы прочие месторождения не сдвинулись."""
    geom = geom.intersection(land_v)
    if geom.geom_type == "GeometryCollection":  # пересечение может дать линии и точки — берём только площадь
        polys = [g for g in geom.geoms if g.geom_type in ("Polygon", "MultiPolygon")]
        geom = unary_union(polys) if polys else Polygon()
    if geom.is_empty or geom.area < 3:
        return
    if out is not None:
        if not out.is_empty:
            geom = out
        else:
            # своей породы горы на карте не видно (её место заняла другая порода): камня горы нет,
            # но руды остаются на прежнем месте, на любой породе (решение автора игры, 2026-12-22)
            resources = [r for r in resources if r not in HARD + ["marble"]] or [rock]
            keep = keep and resources != [rock]
    f = {"type": "Feature", "properties": {
        "layer": "deposit", "kind": resources[0], "resources": resources,
        "name": ", ".join(RES[r] for r in resources), "rock": rock, "origin": origin,
        "richness": int(rng.integers(1, 4)), "center": [round(cx, 1), round(cy, 1)]},
        # участок поверхности камня — с точностью 0,0001 иня: его края идут по краям поверхности, и при
        # округлении до 0,01 точки разреза сходили бы с края, задевая центры гексов соседней поверхности
        "geometry": rnd(geom, 4 if out is not None else 2)}
    if keep:
        deposit_feats.append(f)
        return True
    return False


_used = set()  # участки поверхности камня, ставшие месторождением горы, скалы или звена цепи


for i, m in enumerate(mountains):
    res = [m["rock"]] + [r for r, p in ORES[m["rock"]] if rng.random() < p]  # камень горы — её порода
    area = clean(mask_to_geom(mount_id == i), 3)
    if area.is_empty:
        area = shape({"type": "Point", "coordinates": [m["x"], m["y"]]}).buffer(m["r"] * 0.4)
    if add_deposit(rock_patch(area, m["x"], m["y"]), res, m["rock"], "гора", m["x"], m["y"],
                   out=PIECES[m["rock"]].get(i, Polygon())):
        _used.add(i)
for i, o in enumerate(outcrops):
    res = [o["rock"]] + [r for r, p in ORES[o["rock"]] if rng.random() < p * 0.35]
    area = shape({"type": "Point", "coordinates": [o["x"], o["y"]]}).buffer(o["r"], 12)
    if add_deposit(rock_patch(area, o["x"], o["y"]), res, o["rock"], "скалы", o["x"], o["y"],
                   out=PIECES[o["rock"]].get(len(mountains) + i, Polygon())):
        _used.add(len(mountains) + i)


def spots(mask, n, rmin, rmax, res, rock, origin, min_d=60, keep=True):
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
        add_deposit(g, res, rock, origin, x, y, keep)


# глиняные карьеры ставятся ниже по выходам глины (2026-12-22): здесь места только считаются, чтобы прочие не сдвинулись
spots((geo == GEO.index("clay")) & landm, 140, 6, 16, ["clay"], "clay", "глиняный карьер", keep=False)
# песок — свойство поверхности, а не месторождение (решение автора игры, 2026-12-21): места считаются, но в данные не идут
spots((geo == GEO.index("alluvium")) & landm & (dist < 14), 70, 5, 12, ["sand"], "alluvium", "песчаный берег", keep=False)
# гравия в игре нет (решение автора игры, 2026-12-21): места считаются, чтобы прочие не сдвинулись, но в данные не идут
spots((geo == GEO.index("alluvium")) & landm & (dist >= 14), 60, 5, 12, ["gravel"], "alluvium", "речная галька", keep=False)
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

# базальтовая цепь и мраморные карьеры — в конце, чтобы прежние месторождения не сдвинулись
for i, g in enumerate(range_segs):
    area = clean(mask_to_geom(range_id == i), 3)
    if area.is_empty:
        continue
    res = ["basalt"] + [r for r, p in ORES["basalt"] if rng.random() < p * 0.6]
    if add_deposit(rock_patch(area, g["x"], g["y"]), res, "basalt", "гора", g["x"], g["y"],
                   out=PIECES["basalt"].get(len(mountains) + len(outcrops) + i, Polygon())):
        _used.add(len(mountains) + len(outcrops) + i)
for i, q in enumerate(quarries):
    area = clean(mask_to_geom(quarry_id == i), 3)
    if not area.is_empty:
        add_deposit(area, ["marble"], "marble", "мраморный карьер", q["x"], q["y"])
# Скалы вдали от гор (породы местности) и участки гор, у которых своя порода не видна на карте:
# их камень — отдельные месторождения той породы, что на поверхности, без руд. Свой генератор prng.
prng = np.random.default_rng(SEED + 11)
for name in HARD:
    for li, g in sorted(PIECES[name].items()):
        if li in _used and feat[li]["rock"] == name:
            continue  # участок горы своей породы — выше, вместе с её рудами
        c = g.representative_point()
        deposit_feats.append({"type": "Feature", "properties": {
            "layer": "deposit", "kind": name, "resources": [name], "name": RES[name], "rock": name, "origin": "скалы",
            "richness": int(prng.integers(1, 4)), "center": [round(c.x, 1), round(c.y, 1)]}, "geometry": rnd(g, 4)})

# глина — отдельный тип поверхности (решение автора игры, 2026-12-21). По просьбе автора
# (2026-12-22) это не круги, а неоднородные пятна выходов глины, как в природе: глина выходит
# наружу там, где пласт глины (геология «глина» — низины) вскрыт размывом — по бортам речных
# долин чуть выше поймы, у озёр и морского берега, на склонах. Пятна рваные, с проплешинами
# и обрывками, гуще там, где размыв сильнее. Места добычи глины — на крупных выходах.
# Свой генератор xrng, чтобы прочее на карте не сдвинулось.
xrng = np.random.default_rng(SEED + 10)
clay_zone = ndimage.gaussian_filter(((geo == GEO.index("clay")) & landm).astype(float), 1.2)
lake_d = (ndimage.distance_transform_edt(~contains_xy(lakes_union, WX, WY)) * C) if not lakes_union.is_empty else np.full((ny, nx), 1e9)
# борт долины: дальше поймы (аллювий ~10 иней от русла), но ближе 45 иней
bank = np.clip(1 - np.abs(river_d - 20) / 22, 0, 1)
shore_cut = np.maximum(np.exp(-np.maximum(lake_d - 2, 0) / 14), np.exp(-np.maximum(dist - 2, 0) / 18))
gy_, gx_ = np.gradient(ndimage.gaussian_filter(elev_vis, 1.0), C)
sl = np.clip(np.hypot(gx_, gy_) / 0.12, 0, 1)
cut = np.clip(0.75 * bank + 0.6 * shore_cut + 0.5 * sl, 0, 1.3)
expo = clay_zone * (0.25 + cut) + 0.35 * fbm([90, 36], [1, 0.6], xrng)
stoneish = np.zeros((ny, nx), dtype=bool)
for k in HARD + ["marble"]:
    stoneish |= contains_xy(surf_geoms[k].buffer(4), WX, WY)
ok_cl = landm & (clay_zone > 0.35) & ~stoneish & (river_d > 3)
expo = np.where(ok_cl, expo, -9)
THR = float(np.quantile(expo[ok_cl], 0.86)) if ok_cl.any() else 9
FINE = 1.0  # шаг мелкой сетки, инь: неровности порядка гекса
cand, ncand = ndimage.label(ndimage.binary_dilation(expo > THR - 0.25, iterations=2))
clay_parts = []
for sl_ in ndimage.find_objects(cand):
    r0, r1, c0, c1 = sl_[0].start, sl_[0].stop, sl_[1].start, sl_[1].stop
    k = int(C / FINE)
    fy = np.arange((r1 - r0) * k) / k + r0 - 0.5 + 0.5 / k
    fx = np.arange((c1 - c0) * k) / k + c0 - 0.5 + 0.5 / k
    FY, FX = np.meshgrid(fy, fx, indexing="ij")
    base = ndimage.map_coordinates(expo, [FY, FX], order=1, mode="nearest")
    okf = ndimage.map_coordinates(ok_cl.astype(float), [FY, FX], order=1, mode="nearest") > 0.5
    fine = ndimage.gaussian_filter(xrng.standard_normal(FY.shape), 1.6) * 7.0 \
        + ndimage.gaussian_filter(xrng.standard_normal(FY.shape), 4.0) * 9.0
    field = np.where(okf, base + 0.45 * fine, -9)
    for cc in measure.find_contours(np.pad(field, 1, constant_values=-9), THR):
        if len(cc) < 5:
            continue
        rr, qq = cc[:, 0] - 1, cc[:, 1] - 1
        ring = [to_world(r0 - 0.5 + (r + 0.5) / k, c0 - 0.5 + (q + 0.5) / k) for r, q in zip(rr, qq)]
        p = Polygon(ring)
        if not p.is_valid:
            p = p.buffer(0)
        a = 0.5 * np.sum(qq[:-1] * rr[1:] - qq[1:] * rr[:-1])
        if not p.is_empty:
            clay_parts.append((a, p))
shells = [p for a, p in clay_parts if a > 0]
holes = [p for a, p in clay_parts if a <= 0]
clay_g = unary_union(shells) if shells else Polygon()
if holes:
    clay_g = clay_g.difference(unary_union(holes))
clay_g = clean(clay_g.intersection(land_v), 1.5).simplify(0.25)
surf_geoms["clay"] = clay_g
NAMES["clay"] = "глина"
surface_feats.append({"type": "Feature", "properties": {"layer": "surface", "kind": "clay", "name": "глина"},
                      "geometry": rnd(clay_g)})
# места добычи глины: каждая клетка «глина» — место добычи; пятна делятся на участки по 60 иней.
# Участки берутся все, даже крошечные (аудит карты, 2026-12-22: иначе на мелких обрывках глины не было
# добычи). Сетка
# участков сдвинута на 0,3 иня, чтобы её линии не проходили через центры гексов. Делится
# та же (округлённая) геометрия, что записана как поверхность «глина».
TILE, T0 = 60.0, 0.3
clay_gr = shape(rnd(clay_g)).buffer(0)
bx0, by0, bx1, by1 = clay_gr.bounds if not clay_gr.is_empty else (0, 0, 0, 0)
for ty in np.arange(np.floor((by0 - T0) / TILE) * TILE + T0, by1, TILE):
    for tx in np.arange(np.floor((bx0 - T0) / TILE) * TILE + T0, bx1, TILE):
        part = clay_gr.intersection(box(tx, ty, tx + TILE, ty + TILE))
        if part.is_empty:
            continue
        polys = [g for g in getattr(part, "geoms", [part]) if g.geom_type == "Polygon"]
        if not polys:
            continue
        c = max(polys, key=lambda g: g.area).representative_point()
        deposit_feats.append({"type": "Feature", "properties": {
            "layer": "deposit", "kind": "clay", "resources": ["clay"], "name": RES["clay"], "rock": "clay",
            "origin": "глиняный карьер", "richness": int(np.clip(part.area // 400 + 1, 1, 3)),
            "center": [round(c.x, 1), round(c.y, 1)]}, "geometry": rnd(MultiPolygon(polys) if len(polys) > 1 else polys[0])})

# Свинец и серебро — отдельные руды (решение автора игры, 2026-12-22). В броске rng выше это одна
# руда «lead_silver» (чтобы остальные месторождения не сдвинулись); здесь она без rng делится по
# вмещающей породе: в известняке и мраморе — свинцовый блеск, бедный серебром (свинцовая руда);
# в граните — жилы с серебром (серебряная руда). Богатое месторождение (●●●) несёт и вторую руду:
# серебро часто лежит рядом со свинцом.
for f in deposit_feats:
    p = f["properties"]
    if "lead_silver" not in p["resources"]:
        continue
    main_ore, other = ("silver", "lead") if p["rock"] == "granite" else ("lead", "silver")
    split = [main_ore] + ([other] if p["richness"] == 3 else [])
    res = []
    for r in p["resources"]:
        res += split if r == "lead_silver" else [r]
    p["resources"], p["kind"] = res, res[0]
    p["name"] = ", ".join(RES[r] for r in res)

# Руды не только в горах (просьба автора игры, 2026-12-22): часть месторождений лежит среди
# равнин и в кратерах. Свой генератор orng и своё «богатство», без общего rng — остальные
# месторождения и вся карта не сдвигаются.
#  - болотная железная руда в болотах (так железо и добывали в средние века);
#  - железистые выходы на равнине и в степи;
#  - медь в степи (медистые красноцветы);
#  - оловянные россыпи на речных наносах;
#  - руда в трёх из четырёх ударных кратеров: железо, медь, золото.
orng = np.random.default_rng(SEED + 9)


def add_ore(geom, resources, rock, origin, cx, cy):
    geom = geom.intersection(land_v)
    if geom.geom_type == "GeometryCollection":
        polys = [g for g in geom.geoms if g.geom_type in ("Polygon", "MultiPolygon")]
        geom = unary_union(polys) if polys else Polygon()
    if geom.is_empty or geom.area < 3:
        return False
    deposit_feats.append({"type": "Feature", "properties": {
        "layer": "deposit", "kind": resources[0], "resources": resources,
        "name": ", ".join(RES[r] for r in resources), "rock": rock, "origin": origin,
        "richness": int(orng.integers(1, 4)), "center": [round(cx, 1), round(cy, 1)]}, "geometry": rnd(geom)})
    return True


def ore_spots(mask, n, rmin, rmax, res, rock, origin, min_d=120):
    idx = np.argwhere(mask)
    others = [tuple(f["properties"]["center"]) for f in deposit_feats]  # не вплотную к другим месторождениям
    own = []  # и не кучей: свои места — не ближе min_d
    for _ in range(n * 60):
        if len(own) >= n or not len(idx):
            break
        r, c = idx[orng.integers(len(idx))]
        x, y = to_world(r + 0.5, c + 0.5)
        if any((x - a) ** 2 + (y - b) ** 2 < min_d ** 2 for a, b in own) \
                or any((x - a) ** 2 + (y - b) ** 2 < 30 ** 2 for a, b in others):
            continue
        g = shape({"type": "Point", "coordinates": [x, y]}).buffer(float(orng.uniform(rmin, rmax)), 12)
        if add_ore(g, res, rock, origin, x, y):
            own.append((x, y))
            others.append((x, y))


flat = landm & (elev_vis < 16) & ~quarry & (dist > 4)
ore_spots(flat & (cls == CLASSES.index("marsh")), 18, 5, 10, ["iron"], "marsh", "болотная руда")
ore_spots(flat & np.isin(cls, [CLASSES.index("plain"), CLASSES.index("steppe")]), 12, 5, 9, ["iron"], "plain", "железистые выходы")
ore_spots(flat & (cls == CLASSES.index("steppe")), 8, 5, 9, ["copper"], "plain", "медистые выходы")
ore_spots(flat & (geo == GEO.index("alluvium")) & (dist >= 14), 6, 4, 8, ["tin"], "alluvium", "оловянная россыпь")
for (cx, cy, rad, *_), ore in zip(CRATERS[1:], ["iron", "copper", "gold"]):
    add_ore(shape({"type": "Point", "coordinates": [cx, cy]}).buffer(rad * 0.6, 24), [ore], "crater", "ударный кратер", cx, cy)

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
# окончательный контур материка: изрезанный берег без озёр на реках (см. tools/build_map.py)
cont_props = dict(land_fc["features"][0]["properties"])
YIN2_PER_QING, M_PER_YIN, M_PER_MILE = 60, 100 / 3, 1609.344
cont_props.update({"area_yin2": round(land.area, 0), "area_qing": round(land.area / YIN2_PER_QING, 1),
                   "area_km2": round(land.area * M_PER_YIN ** 2 / 1e6, 2),
                   "area_mi2": round(land.area * (M_PER_YIN / M_PER_MILE) ** 2, 2),
                   "lakes": "озёра на реках вырезаны генератором поверхности (tools/build_surface.py)"})
cont_geom = rnd(land)
(DATA / "continent.geojson").write_text(json.dumps({"type": "FeatureCollection", "name": "World of Rulers — материк",
    "features": [{"type": "Feature", "properties": cont_props, "geometry": cont_geom}]},
    ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
water_feats = [{"type": "Feature", "properties": {"layer": "water", "kind": "sea", "name": "море"}, "geometry": rnd(sea)}]
for i, l in enumerate(lakes):
    water_feats.append({"type": "Feature", "properties": {"layer": "water", "kind": "lake", "name": f"озеро {i + 1}"},
                        "geometry": rnd(l)})
for f in river_feats:
    f["geometry"] = rnd(shape(f["geometry"]))
water_feats += river_feats

# формы рельефа (только для справки: на тип клеток не влияют) — кратеры на равнинах
landform_feats = [{"type": "Feature", "properties": {"layer": "landform", "kind": "crater", "name": f"кратер {i + 1}",
                   "radius_yin": c["r"], "depth_yin": c["depth"], "rim_yin": c["rim"]},
                   "geometry": rnd(Point(c["x"], c["y"]).buffer(c["r"], 32))} for i, c in enumerate(craters)]
land_feat = {"type": "Feature", "properties": {"layer": "land", "kind": "land", "name": "суша (равнина по умолчанию)"},
             "geometry": cont_geom}

# ---------- согласование слоёв (аудит карты, 2026-12-22) ----------
# Геология под горами, скалами, карьерами и глиной — та же порода, что на поверхности: слой геологии
# считается грубее (своё упрощение контуров), поэтому под поверхностью камня и глины он заменяется
# самой поверхностью. Вне её геология прежняя.
from shapely import contains_xy, prepare
_SK = HARD + ["marble", "clay"]
_S = {k: shape(rnd(surf_geoms[k])).buffer(0) for k in _SK if k in surf_geoms}
_SU = unary_union(list(_S.values()))
_geo_new = []
for f in geology_feats:
    k = f["properties"]["kind"]
    if k in _SK:
        continue
    g = clean(_polys(shape(f["geometry"]).buffer(0).difference(_SU)), 1)
    if not g.is_empty:
        _geo_new.append({**f, "geometry": rnd(g)})
_gold = {f["properties"]["kind"]: shape(f["geometry"]).buffer(0) for f in geology_feats}
for k in _SK:  # в том же порядке, что поверхность
    g = _gold.get(k, Polygon()).difference(_SU)
    g = clean(_polys(unary_union([g, _S.get(k, Polygon())])), 1)
    if not g.is_empty:
        _geo_new.append({"type": "Feature", "properties": {"layer": "geology", "kind": k, "name": GEO_NAMES[k]}, "geometry": rnd(g)})
geology_feats = _geo_new

# Месторождение, в которое не попал ни один центр гекса, ни на одной клетке не видно — оно не записывается.
ROW = np.sqrt(3) / 2
_land_r = shape(cont_geom).buffer(0)
prepare(_land_r)
_kept = []
for f in deposit_feats:
    g = shape(f["geometry"]).buffer(0)
    a0, b0, a1, b1 = g.bounds
    ys = np.arange(int(np.floor(b0 / ROW)), int(np.ceil(b1 / ROW)) + 1)
    xs = np.arange(int(np.floor(a0)) - 1, int(np.ceil(a1)) + 2)
    YY_, XX_ = np.meshgrid(ys, xs, indexing="ij")
    prepare(g)
    if (contains_xy(g, XX_ + 0.5 * (YY_ % 2), YY_ * ROW) & contains_xy(_land_r, XX_ + 0.5 * (YY_ % 2), YY_ * ROW)).any():
        _kept.append(f)
deposit_feats = _kept
out = {
    "type": "FeatureCollection",
    "name": "World of Rulers — поверхность",
    "units": "инь",
    "bbox": [x0, y0, round(x0 + nx * C, 2), round(y0 + ny * C, 2)],
    "relief_bands_yin": BANDS,
    "seed": SEED,
    "features": water_feats[:1] + [land_feat] + surface_feats + relief_feats + water_feats[1:] + geology_feats + deposit_feats + landform_feats,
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
print("grid", nx, ny, "max elev", round(float(elev_vis.max()), 1), "rivers", len(lines), "dry", sum(l["dry"] for l in lines), "lakes", len(lakes))
print("surface цин:", areas, "land цин:", round(land.area / 60))
print("mountains", len(mountains), "outcrops", len(outcrops), "deposits", len(deposit_feats))
print("basalt range", round(RANGE_LEN), "yin,", len(range_segs), "segments; quarries", len(quarries), [(round(q["r"]), q["depth"]) for q in quarries])
print("craters", [(round(c["r"]), c["depth"], c["rim"]) for c in craters])
print("longest other mountain (yin, approx)", round(max(2 * 1.4 * m["r"] for m in mountains)))
import collections
print("geology цин:", {f["properties"]["kind"]: round(shape(f["geometry"]).area / 60) for f in geology_feats})
print("resources:", collections.Counter(r for f in deposit_feats for r in f["properties"]["resources"]))
