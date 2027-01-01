"""Текстуры материалов для гексов на вкладке «Строительство»: textures/goods/<код>.webp, 320×320.
Рисуются здесь же, расчётом (numpy), без чужих картинок; камень — вырезка из нашей field-photos/granite.webp.
Запуск из корня репозитория: python3 tools/build_goods.py"""
import numpy as np
from PIL import Image, ImageFilter

S = 640  # рисуется вдвое крупнее
Y, X = np.mgrid[0:S, 0:S].astype(float)
LIGHT = np.array([-.5, -.62, .6]); LIGHT /= np.linalg.norm(LIGHT)


def noise(rng, sx, sy):
    """Гладкий шум 0–1 с пятнами sx × sy точек."""
    small = rng.random((max(2, int(S / sy) + 2), max(2, int(S / sx) + 2))) * 255
    return np.asarray(Image.fromarray(small.astype('uint8')).resize((S, S), Image.BICUBIC), float) / 255


def blur(a, r): return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)), float) / 255


def mix(a, b, k): return a + (np.asarray(b, float) - a) * k[..., None]


def wood(seed, light=(226, 184, 124), dark=(160, 106, 54), angle=0.0, planks=3):
    rng = np.random.default_rng(seed)
    c, s = np.cos(angle), np.sin(angle)
    u, v = (X - S / 2) * c + (Y - S / 2) * s, -(X - S / 2) * s + (Y - S / 2) * c
    img = np.zeros((S, S, 3)); w = S * 1.1 / planks
    idx = np.floor((v + S) / w).astype(int)
    for i in np.unique(idx):
        m = idx == i; g = np.random.default_rng(seed * 31 + i)
        bend = noise(g, 420, 150) * 70 + noise(g, 200, 90) * 14
        mid, flat = g.uniform(.2, .8) * w, g.uniform(.0012, .0022)
        t = ((v + S) % w - mid) + bend - 40 + np.sign(g.uniform(-1, 1)) * flat * (u - g.uniform(-300, 300)) ** 2 * .25
        ring = (.5 + .5 * np.sin(np.abs(t) ** .86 * .62)) ** 3
        fine = noise(g, 90, 2.2) * .5 + noise(g, 40, 3) * .5
        tone = g.uniform(-.10, .14)
        col = mix(np.ones((S, S, 3)) * light, dark, np.clip(ring * .62 + (fine - .5) * .55 + .12 + tone, 0, 1))
        img[m] = col[m]
    edge = np.minimum((v + S) % w, w - (v + S) % w)
    shade = 1 - .72 * np.exp(-(edge / 3.2) ** 2) - .16 * np.exp(-(edge / 13) ** 2)
    return img * shade[..., None]


def lit(img, mask, n, base, spec, gloss=26, rough=None):
    """Закрасить mask цветом base при нормалях n: рассеянный свет, блик и отражение неба."""
    d = np.clip(n @ LIGHT, 0, 1); h = LIGHT + [0, 0, 1]; h = h / np.linalg.norm(h)
    sp = np.clip(n @ h, 0, 1) ** gloss; sky = np.clip(.5 - n[..., 1] * .5, 0, 1)
    col = np.asarray(base, float) * (.22 + .62 * d + .26 * sky)[..., None] + 255 * spec * sp[..., None]
    if rough is not None: col *= (.82 + .36 * rough)[..., None]
    k = blur(mask.astype(float), .8)
    return mix(img, np.zeros(3), np.zeros((S, S))) * (1 - k[..., None]) + np.clip(col, 0, 255) * k[..., None]


def shadow(img, mask, dx=9, dy=11, r=8, k=.62):
    m = np.roll(np.roll(mask.astype(float), dy, 0), dx, 1)
    return img * (1 - k * blur(m, r))[..., None]


def rod(x0, y0, x1, y1):
    """Координаты вдоль и поперёк стержня: (along 0–1 · длина, across, длина, единичный вектор)."""
    L = np.hypot(x1 - x0, y1 - y0); d = np.array([x1 - x0, y1 - y0]) / L
    return (X - x0) * d[0] + (Y - y0) * d[1], -(X - x0) * d[1] + (Y - y0) * d[0], L, d


def normals(across, r, d, slope=0.0):
    a = np.clip(across / np.maximum(r, 1e-6), -1, 1); z = np.sqrt(1 - a * a) * .96 + .04
    n = np.stack([-d[1] * a + d[0] * slope, d[0] * a + d[1] * slope, z], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def ellipse(cx, cy, d, rx, ry):
    u, v = (X - cx) * d[0] + (Y - cy) * d[1], -(X - cx) * d[1] + (Y - cy) * d[0]
    return u / rx, v / ry


def pile(seed, count, one, ground):
    rng = np.random.default_rng(seed); img = ground
    for _ in range(count):
        a = rng.uniform(0, 2 * np.pi); L = rng.uniform(.9, 1.1)
        img = one(img, rng, rng.uniform(-40, S + 40), rng.uniform(-40, S + 40), a, L)
    return img


def nail(img, rng, cx, cy, a, k):
    L, r = 330 * k, 9.5
    x0, y0, x1, y1 = cx - np.cos(a) * L / 2, cy - np.sin(a) * L / 2, cx + np.cos(a) * L / 2, cy + np.sin(a) * L / 2
    u, v, L, d = rod(x0, y0, x1, y1); tip = 40
    w = np.where(u > L - tip, r * np.clip((L - u) / tip, 0, 1), r)
    m = (u > 0) & (u < L) & (np.abs(v) < w)
    hu, hv = ellipse(x0, y0, d, 8, 25); head = hu ** 2 + hv ** 2 < 1
    img = shadow(img, m | head); rust = noise(rng, 24, 24); tone = rng.uniform(.82, 1.1)
    img = lit(img, m, normals(v, w, d), np.array([150, 152, 158]) * tone, .55, 30, rust)
    n = np.stack([-.55 * d[0] + .5 * hv * -d[1], -.55 * d[1] + .5 * hv * d[0], np.full((S, S), .75)], -1)
    return lit(img, head, n / np.linalg.norm(n, axis=-1, keepdims=True), np.array([176, 178, 184]) * tone, .5, 16, rust)


def screw(img, rng, cx, cy, a, k):
    L, r = 300 * k, 21
    x0, y0, x1, y1 = cx - np.cos(a) * L / 2, cy - np.sin(a) * L / 2, cx + np.cos(a) * L / 2, cy + np.sin(a) * L / 2
    u, v, L, d = rod(x0, y0, x1, y1); pitch = 17; body = 46
    phase = (u + v * .32) / pitch * 2 * np.pi; thread = u > 95
    core = np.where(u > L - 70, r * np.clip((L - u) / 70, 0, 1) ** .8, r) * np.where(thread, .9 + .17 * np.cos(phase), .86)
    m = (u > 0) & (u < L) & (np.abs(v) < core)
    hu = np.clip(u / body, 0, 1); cone = (u > -8) & (u < body) & (np.abs(v) < 46 - 28 * hu)
    img = shadow(img, m | cone, 11, 13, 10); rough = noise(rng, 20, 20); tone = rng.uniform(.9, 1.12); brass = np.array([176, 148, 96]) * tone
    img = lit(img, m, normals(v, core, d, np.where(thread, .95 * np.sin(phase), 0)), brass, .5, 24, rough)
    img = lit(img, cone, normals(v, 46 - 28 * hu, d, -.45), brass * 1.02, .5, 20, rough)
    fu, fv = ellipse(x0 - 8 * d[0], y0 - 8 * d[1], d, 15, 46); face = fu ** 2 + fv ** 2 < 1
    n = np.stack([-.5 * d[0] - .25 * fv * d[1], -.5 * d[1] + .25 * fv * d[0], np.full((S, S), .8)], -1)
    img = lit(img, face, n / np.linalg.norm(n, axis=-1, keepdims=True), brass * 1.16, .35, 14, rough)
    return lit(img, face & (np.abs(fv) < .13), np.dstack([np.zeros((S, S, 2)), np.ones((S, S))]), (40, 30, 18), 0)


def tools():
    img = wood(11, (150, 112, 72), (92, 60, 34), .1, 3) * .82; rng = np.random.default_rng(5)
    def stick(img, x0, y0, x1, y1, r0, r1, base, seed):
        u, v, L, d = rod(x0, y0, x1, y1); w = r0 + (r1 - r0) * np.clip(u / L, 0, 1); m = (u > 0) & (u < L) & (np.abs(v) < w)
        ang = np.arctan2(y1 - y0, x1 - x0); g = wood(seed, base, tuple(c * .6 for c in base), ang, 1)
        sh = shadow(img, m, 14, 17, 13, .7); n = normals(v, w, d); k = blur(m.astype(float), .8)[..., None]
        return sh * (1 - k) + np.clip(g * (.35 + .8 * np.clip(n @ LIGHT, 0, 1))[..., None] + 50 * np.clip(n @ LIGHT, 0, 1)[..., None] ** 12, 0, 255) * k
    # стамеска
    u, v, L, d = rod(150, 560, 330, 250); blade = (u > 0) & (u < L) & (np.abs(v) < 23); img = shadow(img, blade, 12, 14, 10)
    img = lit(img, blade, normals(v * .35, np.full((S, S), 23.), d, np.where(u < 46, -.7, 0)), (168, 172, 180), .55, 18, noise(rng, 60, 6))
    img = stick(img, 322, 264, 432, 74, 25, 33, (196, 138, 78), 21)
    # молоток
    img = stick(img, 120, 90, 505, 500, 22, 27, (206, 158, 98), 23)
    u, v, L, d = rod(40, 210, 262, 2); r = np.where(u > L - 110, 44 * np.clip((L - u) / 110, .12, 1), 44); head = (u > 0) & (u < L) & (np.abs(v) < r)
    img = shadow(img, head, 16, 19, 14, .7); flat = np.clip(v / r, -1, 1); a = np.sign(flat) * np.clip((np.abs(flat) - .62) / .38, 0, 1)
    n = np.stack([-d[1] * a, d[0] * a, np.full((S, S), 1.)], -1) + np.stack([d[0] * np.where(u < 12, -1, 0), d[1] * np.where(u < 12, -1, 0), np.zeros((S, S))], -1)
    return lit(img, head, n / np.linalg.norm(n, axis=-1, keepdims=True), (118, 121, 130), .5, 12, noise(rng, 34, 34))


def save(name, img):
    Image.fromarray(np.clip(img, 0, 255).astype('uint8')).resize((320, 320), Image.LANCZOS).save(f'textures/goods/{name}.webp', quality=82, method=6)


if __name__ == '__main__':
    dark = lambda seed: wood(seed, (104, 78, 52), (62, 42, 26), .5, 3) * .6
    save('timber', wood(3, angle=-.06, planks=3))
    save('nails', pile(8, 46, nail, dark(7)))
    save('screws', pile(4, 24, screw, dark(9)))
    save('tools', tools())
    p = Image.open('field-photos/granite.webp').convert('RGB'); w = min(p.size) // 2; x, y = (p.width - w) // 2, (p.height - w) // 2
    save('stone', np.asarray(p.crop((x, y, x + w, y + w)).resize((S, S), Image.LANCZOS), float))
