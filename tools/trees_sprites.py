# Одиночные деревья из атласов пород -> textures/trees/<порода>_single.webp (1 столбец × 7 строк).
#
#   python3 tools/trees_sprites.py [порода ...]
#
# Зачем: в атласе (textures/trees/<порода>.webp, 4×7) деревья не помещаются в свои ячейки — кроны
# заходят в ячейку выше, поэтому при нарезке сеткой верх дерева срезан, а снизу торчат верхушки
# следующей строки (автор: «берёзы обрезаны непонятно», 23.12.2026). Здесь каждое одиночное дерево
# (первый столбец атласа) вырезается целиком по своему силуэту (связная область непрозрачных пикселей)
# и ставится в свою ячейку CELL×CELL: основание ствола — в BASE от верха ячейки, по центру.
# Высота дерева задаётся по стадии (HEIGHT — доля высоты древнего дерева), а не по картинке атласа:
# в атласе росток нарисован почти с половину взрослого дерева (автор: «ростки должны быть гораздо
# меньше», 23.12.2026). Ширина ограничена ячейкой.
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CELL, BASE = 280, 0.97  # пикселей; доля высоты ячейки, где основание ствола
# ростки, молодые, средние, зрелые, высокие, древние, мёртвые
HEIGHT = [0.07, 0.2, 0.45, 0.72, 0.87, 1.0, 0.8]
TOP = 0.94  # высота древнего дерева, доля ячейки


def singles(path):
    a = np.array(Image.open(path).convert('RGBA'))
    H, W = a.shape[0] / 7, a.shape[1] / 4
    lab, n = nd.label(nd.binary_dilation(a[..., 3] > 20, iterations=2))
    objs = nd.find_objects(lab)
    out = []
    for r in range(7):
        best = None
        for i, sl in enumerate(objs):
            ys, xs = sl
            if (xs.start + xs.stop) / 2 >= W or not (r * H <= ys.stop - 1 < (r + 1) * H):
                continue
            area = int((lab[sl] == i + 1).sum())
            if best is None or area > best[1]:
                best = (i + 1, area)
        if best is None:
            raise SystemExit(f'{path}: в строке {r + 1} нет дерева')
        # дерево — самая большая область, плюс мелкие куски рядом (листья ростков, тонкие ветки)
        main = lab == best[0]
        ys, xs = np.nonzero(main)
        y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
        keep = main.copy()
        for i, sl in enumerate(objs):
            sy, sx = sl
            if i + 1 != best[0] and sy.start >= y0 - 10 and sy.stop <= y1 + 3 and sx.start >= x0 - 25 and sx.stop <= x1 + 25 \
                    and (sx.start + sx.stop) / 2 < W:
                keep |= lab == i + 1
        ys, xs = np.nonzero(keep)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        crop = a[y0:y1, x0:x1].copy()
        crop[~keep[y0:y1, x0:x1]] = 0
        out.append(Image.fromarray(crop))
    return out


def main(keys):
    for k in keys:
        trees = singles(os.path.join(ROOT, 'textures', 'trees', f'{k}.webp'))
        sheet = Image.new('RGBA', (CELL, CELL * 7), (0, 0, 0, 0))
        sizes = []
        for r, t in enumerate(trees):
            s = min(CELL * TOP * HEIGHT[r] / t.height, (CELL - 4) / t.width)
            t = t.resize((max(1, round(t.width * s)), max(1, round(t.height * s))), Image.LANCZOS)
            sizes.append(t.size)
            x = (CELL - t.width) // 2
            y = round(r * CELL + CELL * BASE) - t.height
            sheet.alpha_composite(t, (x, max(r * CELL, y)))
        sheet.save(os.path.join(ROOT, 'textures', 'trees', f'{k}_single.webp'), 'WEBP', quality=88, method=6)
        print(k, 'размеры', sizes)


if __name__ == '__main__':
    main(sys.argv[1:] or ['oak', 'birch', 'pine'])
