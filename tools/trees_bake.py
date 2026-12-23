"""Дальние слои леса картинкой: запекает ровно те деревья, что карта рисует вблизи (группы атласа,
тени, подстилка), в пирамиду плиток. Автор (23.12.2026): «текстуры деревьев не должны меняться или
увеличиваться от зума … они должны быть визуально статичными» — поэтому издали это та же картинка,
только уменьшенная вместе с картой.

Запуск: node --max-old-space-size=4096 tools/trees_bake_list.mjs /tmp/trees_list.bin
        python3 tools/trees_bake.py /tmp/trees_list.bin
Выход: textures/trees/far/<уровень>/<x>_<y>.webp и textures/trees/far/index.json.
Уровень 0 — BASE пикселей на гекс, каждый следующий вдвое мельче. Плитка TILE×TILE. Сохраняются только
уровни от SAVE_FROM: крупные уровни карта рисует сама из тех же спрайтов (их файлы весили бы десятки МБ).
"""
import json, math, sys, os
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE, TILE, LEVELS, SAVE_FROM = 4, 512, 5, 2
ROW_H = math.sqrt(3) / 2
STAGE_H = [v * 0.94 for v in (0.07, 0.2, 0.45, 0.72, 0.87, 1, 0.8)]
CW, CH, SPRITE_BASE = 340, 280, 0.97

meta = json.load(open(os.path.join(ROOT, 'data', 'trees.json')))
W_HEX, H_HEX = meta['w'], meta['h']
X0, YT = -2.0, (H_HEX - 1) * ROW_H + 3.0  # левый край и верх картинки в мировых координатах
WPX = math.ceil((W_HEX + 4.5 - X0 - 2) * BASE)
HPX = math.ceil((YT + 3.0) * BASE)
KEYS = ['oak', 'birch', 'pine']

rec = np.dtype([('X', '<f4'), ('Y', '<f4'), ('size', '<f4'), ('sp', 'u1'), ('stage', 'u1'), ('col', 'u1'),
                ('flip', 'u1'), ('count', 'u1'), ('pad', 'u1', 3), ('cX', '<f4'), ('cY', '<f4')])
T = np.fromfile(sys.argv[1], dtype=rec)
print('деревьев', len(T), 'картинка', WPX, 'x', HPX)

atlas = {k: Image.open(os.path.join(ROOT, 'textures', 'trees', f'{k}_groups.webp')).convert('RGBA') for k in KEYS}

def gradient(size, rgb, stops):
    """Радиальный градиент как в mapview.js (treeFloor / treeShadow), size×size, с супердискретизацией."""
    n = size * 4
    yy, xx = np.mgrid[0:n, 0:n]
    r = np.hypot(xx + 0.5 - n / 2, yy + 0.5 - n / 2) / (n / 2)
    a = np.interp(r, [s[0] for s in stops], [s[1] for s in stops], right=0)
    img = np.zeros((n, n, 4), np.float32)
    img[..., :3] = rgb; img[..., 3] = a * 255
    return Image.fromarray(img.astype(np.uint8), 'RGBA')

FLOOR_HI = gradient(32, (38, 52, 22), [(0, 1), (0.55, 0.6), (1, 0)])
SHADOW_HI = gradient(32, (30, 32, 12), [(0, 0.36), (0.6, 0.18), (1, 0)])
cache = {}

def scaled(key, make, w, h):
    k = (key, w, h)
    if k not in cache:
        cache[k] = make().resize((max(1, w), max(1, h)), Image.LANCZOS)
    return cache[k]

def with_alpha(img, a):
    if a >= 0.999: return img
    r, g, b, al = img.split()
    return Image.merge('RGBA', (r, g, b, al.point(lambda v: int(v * a + 0.5))))

def px(X, Y):
    return (X - X0) * BASE, (YT - Y) * BASE

# элементы: (слой, левый, верхний, ширина, высота, ключ спрайта, порядок)
items = []
fx, fy = px(T['cX'], T['cY'])
for i in range(len(T)):  # подстилка под каждым гексом с лесом
    w = round(1.7 * BASE)
    items.append((0, int(round(fx[i] - w / 2)), int(round(fy[i] - w / 2)), w, w, ('floor', int(T['count'][i])), 0))
sx, sy = px(T['X'], T['Y'])
for i in range(len(T)):
    st, size, col = int(T['stage'][i]), float(T['size'][i]), int(T['col'][i])
    if st > 2:  # тень
        sw = size * STAGE_H[st - 1] * (0.6 + 0.22 * col) * BASE
        sh = size * STAGE_H[st - 1] * 0.32 * BASE
        cx, cy = sx[i] + 0.18 * sw, sy[i] + 0.2 * sh
        w, h = max(1, round(sw)), max(1, round(sh))
        items.append((1, int(round(cx - w / 2)), int(round(cy - h / 2)), w, h, ('shadow',), 0))
    S = size * BASE; SW = S * CW / CH
    q = round(S * 2) / 2  # высота спрайта с шагом полпикселя
    w, h = max(1, round(q * CW / CH)), max(1, round(q))
    items.append((2, int(round(sx[i] - w / 2)), int(round(sy[i] - q * SPRITE_BASE)), w, h,
                  ('tree', int(T['sp'][i]), st, col, int(T['flip'][i])), -float(T['Y'][i])))
# порядок: подстилка, тени, деревья с севера на юг
items.sort(key=lambda t: (t[0], t[6]))
print('элементов', len(items))

def sprite(key, w, h):
    if key[0] == 'floor':
        return scaled(('floor', key[1]), lambda: with_alpha(FLOOR_HI, 0.12 + 0.07 * key[1]), w, h)
    if key[0] == 'shadow':
        return scaled(('shadow',), lambda: SHADOW_HI, w, h)
    _, sp, st, col, flip = key
    def make():
        c = atlas[KEYS[sp]].crop((col * CW, (st - 1) * CH, (col + 1) * CW, st * CH))
        return c.transpose(Image.FLIP_LEFT_RIGHT) if flip else c
    return scaled(key, make, w, h)

NX, NY = math.ceil(WPX / TILE), math.ceil(HPX / TILE)
buckets = {}
for it in items:
    _, l, t, w, h = it[:5]
    for ty in range(max(0, t // TILE), min(NY - 1, (t + h) // TILE) + 1):
        for tx in range(max(0, l // TILE), min(NX - 1, (l + w) // TILE) + 1):
            buckets.setdefault((tx, ty), []).append(it)
print('плиток с лесом', len(buckets))

OUT = os.path.join(ROOT, 'textures', 'trees', 'far')
os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT):
    p = os.path.join(OUT, f)
    if os.path.isdir(p):
        for g in os.listdir(p): os.remove(os.path.join(p, g))

level = {}
for (tx, ty), lst in buckets.items():
    tile = Image.new('RGBA', (TILE, TILE), (0, 0, 0, 0))
    ox, oy = tx * TILE, ty * TILE
    for it in lst:
        _, l, t, w, h, key, _o = it
        tile.alpha_composite(sprite(key, w, h), (l - ox, t - oy)) if (l - ox >= 0 and t - oy >= 0) else \
            tile.alpha_composite(sprite(key, w, h).crop((max(0, ox - l), max(0, oy - t), w, h)), (max(0, l - ox), max(0, t - oy)))
    level[(tx, ty)] = tile

def save(lv, tiles):
    if lv < SAVE_FROM: return
    d = os.path.join(OUT, str(lv)); os.makedirs(d, exist_ok=True)
    for (tx, ty), im in tiles.items():
        im.save(os.path.join(d, f'{tx}_{ty}.webp'), 'WEBP', quality=78, method=4)

save(0, level)
index = {'base': BASE, 'tile': TILE, 'levels': LEVELS, 'saved_from': SAVE_FROM, 'x0': X0, 'yTop': YT, 'tiles': [sorted([list(k) for k in level])]}
for lv in range(1, LEVELS):
    nxt = {}
    keys = {(tx // 2, ty // 2) for (tx, ty) in level}
    for (px_, py_) in keys:
        big = Image.new('RGBa', (TILE * 2, TILE * 2), (0, 0, 0, 0))
        for dx in (0, 1):
            for dy in (0, 1):
                k = (px_ * 2 + dx, py_ * 2 + dy)
                if k in level: big.paste(level[k].convert('RGBa'), (dx * TILE, dy * TILE))
        nxt[(px_, py_)] = big.resize((TILE, TILE), Image.LANCZOS).convert('RGBA')
    level = nxt
    save(lv, level)
    index['tiles'].append(sorted([list(k) for k in level]))
json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
tot = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(OUT) for f in fs)
print('готово, размер', tot // 1024, 'КБ')
