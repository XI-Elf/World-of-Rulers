# Рисунки руд из картинок автора (22.12.2026, по промптам из world-of-rulers-map/ores.md).
#
# Генератор нарисовал руду вместе с камнем (розовая порода), а не на сером фоне, поэтому целиком
# такую картинку класть на карту нельзя: розовая скала посреди базальта или равнины сразу выдаст
# руду. Скрипт оставляет от картинки только саму руду — ржавчину, зелень, жилы — и делает
# остальное прозрачным. На карте этот слой ложится поверх той поверхности, где лежит руда.
#
#   python3 tools/ore_overlay.py <папка с картинками автора>
#
# Входные файлы: <руда>_ore_map.png, <руда>_ore_minimap.png, <руда>_ore_hex.png (гекс, прозрачные углы;
# прежнее имя <руда>_ore_photo.png тоже подходит).
# Выход: textures/ore/<руда>.webp и textures/ore/mini/<руда>.webp (RGBA, бесшовные),
#        field-photos/ore/<руда>.webp (фото как есть, сжато) и field-photos/thumb/ore-<руда>.webp.
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

from hexart import hex_image, thumb

ORES = ['iron', 'copper', 'tin', 'lead', 'silver', 'gold']
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def seamless(a):
    """Та же сводка краёв, что в tools/seamless.py: плитки стыкуются без швов."""
    H, W = a.shape[:2]
    r = np.roll(a, (H // 2, W // 2), axis=(0, 1))

    def ramp(n, band):
        d = np.minimum(np.arange(n), n - 1 - np.arange(n)).astype(np.float32)
        t = np.clip(d / band, 0, 1)
        return t * t * (3 - 2 * t)
    m = (ramp(W, W * 0.22)[None, :] * ramp(H, H * 0.22)[:, None])[..., None]
    return a * m + r * (1 - m)


def ore_mask(ore, a):
    """Доля «руды» в каждой точке, 0..1: цвет, которым руда отличается от вмещающей породы."""
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    L = 0.2126 * r + 0.7152 * g + 0.0722 * b
    mx, mn = a.max(2), a.min(2)
    sat = (mx - mn) / np.maximum(mx, 1e-3)
    medL = np.median(L)
    if ore == 'iron':      # ржавые рыжие пятна
        m = ss(0.03, 0.16, (r - b) - np.median(r - b)) * ss(-0.02, 0.08, (r - g) - np.median(r - g))
    elif ore == 'copper':  # зелёные и сине-зелёные потёки
        m = ss(-0.02, 0.10, np.maximum(g, b) - r)
    elif ore == 'tin':     # белые кварцевые жилы и тёмные крапины
        m = ss(0.17, 0.30, L - medL) * (1 - ss(0.12, 0.3, sat))
        m = np.maximum(m, ss(0.3, 0.45, medL - L) * (1 - ss(0.25, 0.45, sat)) * 0.8)
    elif ore == 'lead':    # серые жилы (без зелени травы)
        m = ss(0.12, 0.30, medL - L) * (1 - ss(0.12, 0.3, sat)) * (g <= r + 0.01)
    elif ore == 'silver':  # тёмные ветвистые разводы и светлые точки
        m = ss(0.13, 0.30, medL - L) * (1 - ss(0.12, 0.3, sat))
        m = np.maximum(m, ss(0.22, 0.36, L - medL) * (1 - ss(0.08, 0.2, sat)))
    elif ore == 'gold':    # жёлтые блёстки и светлые кварцевые нити
        yel = (r + g) / 2 - b
        m = ss(0.10, 0.22, yel - np.median(yel)) * ss(-0.05, 0.1, L - medL)
        m = np.maximum(m, ss(0.16, 0.30, L - medL) * (1 - ss(0.15, 0.35, sat)))
    else:
        raise ValueError(ore)
    return np.clip(ndimage.gaussian_filter(m, 0.8), 0, 1)


# Усиление (22.12.2026): на телефоне тонкие прожилки терялись. Маску расширяем и усиливаем,
# чтобы характерные прожилки читались и на общей карте, и в маленькой мини-карте. Цвет руды
# растекается на расширенную зону из самих рудных точек (нормированная свёртка), а не из породы.
GAIN = {'map': (2.2, 5), 'mini': (2.2, 13)}  # усиление прозрачности, ширина расширения (px)


def overlay(src, ore, dst, kind='map'):
    a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255
    a = seamless(a)
    m = ore_mask(ore, a)
    gain, grow = GAIN[kind]
    sig = grow / 3
    w = ndimage.gaussian_filter(m, sig, mode='wrap')
    ore_col = np.stack([ndimage.gaussian_filter(a[..., c] * m, sig, mode='wrap') for c in range(3)], -1) / np.maximum(w, 1e-4)[..., None]
    wide = ndimage.gaussian_filter(ndimage.maximum_filter(m, size=grow, mode='wrap'), sig / 2, mode='wrap')
    mix = np.clip(m * 2, 0, 1)[..., None]  # в самих рудных точках — исходный цвет
    a = a * mix + ore_col * (1 - mix)
    m = np.clip(wide * gain, 0, 1)
    rgba = np.dstack([a, m]) * 255
    Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), 'RGBA').save(dst, 'WEBP', quality=85, alpha_quality=90, method=6)
    return float(m.mean())


def main(src_dir):
    for d in ('textures/ore', 'textures/ore/mini', 'field-photos/ore', 'field-photos/thumb'):
        os.makedirs(os.path.join(ROOT, d), exist_ok=True)
    for ore in ORES:
        c1 = overlay(f'{src_dir}/{ore}_ore_map.png', ore, f'{ROOT}/textures/ore/{ore}.webp')
        c2 = overlay(f'{src_dir}/{ore}_ore_minimap.png', ore, f'{ROOT}/textures/ore/mini/{ore}.webp', 'mini')
        # гекс руды (промпты 29.12.2026: <руда>_ore_hex.png, прозрачные углы); прежнее имя _ore_photo тоже подходит
        hx = next((f'{src_dir}/{ore}_ore_{k}.png' for k in ('hex', 'photo') if os.path.exists(f'{src_dir}/{ore}_ore_{k}.png')), None)
        if hx:
            photo = hex_image(hx)
            photo.save(f'{ROOT}/field-photos/ore/{ore}.webp', 'WEBP', quality=82, alpha_quality=90, method=6)
            thumb(photo).save(f'{ROOT}/field-photos/thumb/ore-{ore}.webp', 'WEBP', quality=80, method=6)
        print(f'{ore}: руда занимает {c1:.1%} рисунка карты, {c2:.1%} мини-карты')


if __name__ == '__main__':
    main(sys.argv[1])
