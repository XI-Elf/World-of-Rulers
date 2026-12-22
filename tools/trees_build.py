# Картинки деревьев (пробные дуб, берёза, сосна — 22.12.2026) -> файлы игры.
#
#   python3 tools/trees_build.py <папка с картинками автора>
#
# Входные файлы на породу: <порода>_map_trial.png (атлас: 4 столбца густоты × 7 строк стадий, прозрачный фон),
# <порода>_stages_trial.png (7 стадий одного дерева слева направо, прозрачный фон),
# <порода>_hex_mature_trial.png (фото зрелого леса). Имена без _trial тоже подходят.
# Выход: textures/trees/<порода>.webp (атлас, RGBA), field-photos/trees/<порода>_<1..7>.webp (стадии, RGBA,
# обрезаны по дереву), field-photos/trees/<порода>_forest.webp (фото леса).
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPECIES = ['oak', 'birch', 'pine']


def find(src, key, kind):
    for name in (f'{key}_{kind}_trial.png', f'{key}_{kind}.png'):
        p = os.path.join(src, name)
        if os.path.exists(p):
            return p
    return None


def clean(im):
    """Почти прозрачное — в полностью прозрачное; цвет у прозрачных пикселей обнуляем (меньше файл, без ореолов)."""
    a = np.array(im.convert('RGBA'))
    a[a[..., 3] < 12] = 0
    return Image.fromarray(a)


def split_stages(im, n=7):
    """Делит полосу стадий на n деревьев. Деревья стоят на общей линии земли: стволы находим по нижней
    полосе картинки, а режем между соседними стволами по столбцу с наименьшей заливкой (кроны могут касаться)."""
    a = np.array(im)[..., 3] > 24
    rows = np.nonzero(a.any(1))[0]
    bottom, top = rows.max(), rows.min()
    band = a[max(top, bottom - int((bottom - top) * 0.06)):bottom + 1]
    base = band.any(0)
    runs, start = [], None
    for x, f in enumerate(list(base) + [False]):
        if f and start is None:
            start = x
        elif not f and start is not None:
            runs.append([start, x]); start = None
    # соседние куски одного ствола (корни, трава) склеиваем, пока не останется n стволов
    while len(runs) > n:
        gaps = [runs[i + 1][0] - runs[i][1] for i in range(len(runs) - 1)]
        i = int(np.argmin(gaps))
        runs[i] = [runs[i][0], runs[i + 1][1]]
        del runs[i + 1]
    if len(runs) != n:
        raise SystemExit(f'нашлось {len(runs)} стволов вместо {n}')
    col = a.sum(0)
    xs = np.nonzero(col)[0]
    edges = [xs.min()]
    for (l0, l1), (r0, r1) in zip(runs, runs[1:]):
        seg = col[l1:r0]
        edges.append(l1 + int(np.argmin(seg)) if len(seg) else l1)
    edges.append(xs.max() + 1)
    out = []
    for x0, x1 in zip(edges, edges[1:]):
        part = im.crop((x0, 0, x1, im.height))
        out.append(part.crop(part.getbbox()))
    return out


def main(src):
    tex = os.path.join(ROOT, 'textures', 'trees'); os.makedirs(tex, exist_ok=True)
    ph = os.path.join(ROOT, 'field-photos', 'trees'); os.makedirs(ph, exist_ok=True)
    for key in SPECIES:
        p = find(src, key, 'map')
        if p:
            im = clean(Image.open(p))
            W, H = im.size
            print(key, 'atlas', W, H, 'cell', W / 4, H / 7)
            im.save(os.path.join(tex, f'{key}.webp'), 'WEBP', quality=86, method=6)
        p = find(src, key, 'stages')
        if p:
            for i, part in enumerate(split_stages(clean(Image.open(p)))):
                part.thumbnail((420, 640))
                part.save(os.path.join(ph, f'{key}_{i + 1}.webp'), 'WEBP', quality=86, method=6)
                print(key, 'stage', i + 1, part.size)
        p = find(src, key, 'hex_mature')
        if p:
            im = Image.open(p).convert('RGB')
            im.thumbnail((1536, 1024))
            im.save(os.path.join(ph, f'{key}_forest.webp'), 'WEBP', quality=82, method=6)
            print(key, 'forest', im.size)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
