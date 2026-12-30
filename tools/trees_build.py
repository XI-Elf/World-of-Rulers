# Картинки деревьев (пробные дуб, берёза, сосна — 22.12.2026) -> файлы игры.
#
#   python3 tools/trees_build.py <папка с картинками автора>
#
# Входные файлы на породу: <порода>_map.png (живые: 4 столбца густоты × 6 строк стадий, прозрачный фон) и
# <порода>_dead_map.png (мёртвые деревья тех же 6 стадий, 29.12.2026) — складываются в атлас 4×12; прежний атлас
# <порода>_map_trial.png (4 × 7, мёртвое дерево одно — 7-я строка) тоже подходит (тогда _dead_map не нужен),
# <порода>_stages_trial.png (7 стадий одного дерева слева направо, прозрачный фон),
# <порода>_hex_stage_01.png … _07.png (лес каждого возраста для большого гекса клетки, 1536×1024: шестиугольник
# с плоским верхом на всю высоту, вокруг прозрачно — см. tools/hexart.py).
# Имена атласа и полосы стадий без _trial тоже подходят; чего в папке нет, то не пересобирается.
# Выход: textures/trees/<порода>.webp (атлас, RGBA), field-photos/trees/<порода>_<1..7>.webp (стадии, RGBA,
# обрезаны по дереву), field-photos/trees/<порода>_hex_<1..7>.webp (фото по возрастам).
import os
import sys

import numpy as np
from PIL import Image

from hexart import hex_image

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
            dead = find(src, key, 'dead_map')
            if dead:  # живые и мёртвые (по 4×6) — в один атлас 4×12: мёртвые под живыми
                d = clean(Image.open(dead)).resize(im.size, Image.LANCZOS)
                both = Image.new('RGBA', (im.width, im.height * 2), (0, 0, 0, 0))
                both.paste(im, (0, 0)); both.paste(d, (0, im.height))
                im = both
            W, H = im.size
            print(key, 'atlas', W, H, 'rows', round(H / (W / 4)))
            im.save(os.path.join(tex, f'{key}.webp'), 'WEBP', quality=86, method=6)
        p = find(src, key, 'stages')
        if p:
            for i, part in enumerate(split_stages(clean(Image.open(p)))):
                part.thumbnail((420, 640))
                part.save(os.path.join(ph, f'{key}_{i + 1}.webp'), 'WEBP', quality=86, method=6)
                print(key, 'stage', i + 1, part.size)
        for i in range(1, 8):
            p = find(src, key, f'hex_stage_{i:02d}')
            if p:
                im = hex_image(p)  # гекс с прозрачными углами (tools/hexart.py); прежнее фото тоже проходит
                im.save(os.path.join(ph, f'{key}_hex_{i}.webp'), 'WEBP', quality=80, alpha_quality=90, method=6)
                print(key, 'hex', i, im.size)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
