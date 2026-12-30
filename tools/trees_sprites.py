# Одиночные деревья из атласов пород -> textures/trees/<порода>_single.webp (1 столбец × 12 строк) и группы
# -> textures/trees/<порода>_groups.webp (4 столбца × 12 строк): строки 1–6 — живые стадии, 7–12 — мёртвые деревья
# тех же стадий и размеров (автор, 29.12.2026: «Оно должно быть мёртвым. На всех этапах»).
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
# ростки, молодые, средние, зрелые, высокие, древние; мёртвые — те же размеры
GROWTH = [0.07, 0.2, 0.45, 0.72, 0.87, 1.0]
HEIGHT = GROWTH + GROWTH
ROWS = len(HEIGHT)
TOP = 0.94  # высота древнего дерева, доля ячейки
GW = 340  # ширина ячейки группы деревьев (4 дерева шире одного)
# у ростков дуба в атласе нарисованы жёлуди — убираем (автор, 23.12.2026): бурые пиксели в нижней части
NO_ACORN = {'oak': [0]}
# цвет под поверхность карты (автор: «текстуры не согласуются с террейном», 23.12.2026): поверхность тёплая
# жёлто-оливковая и мягкая (контраст яркости 11–18), деревья — холодные серо-зелёные и контрастные (26–29);
# снижаем контраст, сдвигаем тон в тёплый и чуть подмешиваем цвет равнины
CONTRAST, WARM, TINT, TINT_RGB = 0.75, (1.07, 1.02, 0.80), 0.14, (165, 148, 70)


def src_rows(a):
    """Строк в атласе: ячейки квадратные (4 столбца). Прежний атлас — 7 строк (6 живых стадий и одно мёртвое дерево),
    новый — 12 (tools/trees_build.py складывает живые и мёртвые)."""
    return int(round(a.shape[0] / (a.shape[1] / 4)))


def pick(n):
    """Какая строка атласа из n строк даёт строку r вывода: в прежнем атласе (7) все мёртвые — из одного мёртвого
    дерева (7-я строка), уменьшенного до размера своей стадии, пока нет картинок мёртвых деревьев по стадиям."""
    return list(range(ROWS)) if n == ROWS else [min(r, n - 1) for r in range(ROWS)]


def singles(path):
    a = np.array(Image.open(path).convert('RGBA'))
    rows = src_rows(a)
    H, W = a.shape[0] / rows, a.shape[1] / 4
    lab, n = nd.label(nd.binary_dilation(a[..., 3] > 20, iterations=2))
    objs = nd.find_objects(lab)
    out = []
    for r in range(rows):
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
        out.append(crop)
    return [out[i] for i in pick(rows)]


def groups(path):
    """Группы атласа целиком: для каждой строки (стадии) и столбца (1–4 дерева) — все куски, чей низ
    в этой строке, а середина — в этом столбце. Кроны, вылезшие в строку выше, остаются с группой."""
    a = np.array(Image.open(path).convert('RGBA'))
    rows = src_rows(a)
    H, W = a.shape[0] / rows, a.shape[1] / 4
    lab, n = nd.label(nd.binary_dilation(a[..., 3] > 20, iterations=2))
    objs = nd.find_objects(lab)
    cells = [[None] * 4 for _ in range(rows)]
    for i, sl in enumerate(objs):
        ys, xs = sl
        if (lab[sl] == i + 1).sum() < 12:
            continue
        r = min(rows - 1, int((ys.stop - 1) // H)); c = min(3, int(((xs.start + xs.stop) / 2) // W))
        m = lab == i + 1
        cells[r][c] = m if cells[r][c] is None else (cells[r][c] | m)
    out = []
    for r in range(rows):
        row = []
        for c in range(4):
            m = cells[r][c]
            if m is None:
                raise SystemExit(f'{path}: нет группы в строке {r + 1}, столбце {c + 1}')
            ys, xs = np.nonzero(m)
            y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            crop = a[y0:y1, x0:x1].copy(); crop[~m[y0:y1, x0:x1]] = 0
            row.append(crop)
        out.append(row)
    return [out[i] for i in pick(rows)]


def no_acorn_all(c):
    """Убирает бурые пиксели (жёлуди) по всей группе ростков; листья и стебли зелёные — остаются."""
    rgb = c[..., :3].astype(float)
    brown = (rgb[..., 0] > rgb[..., 1] * 1.02) & (rgb[..., 1] > rgb[..., 2] * 1.05)
    c = c.copy(); c[brown] = 0
    ys, xs = np.nonzero(c[..., 3] > 20)
    return c[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def no_acorn(c):
    """Убирает бурые пиксели (жёлуди) в нижних 45 % ростка; зелёный стебель остаётся."""
    rgb = c[..., :3].astype(float)
    h = c.shape[0]
    low = np.zeros(c.shape[:2], bool); low[int(h * 0.55):] = True
    brown = (rgb[..., 0] > rgb[..., 1] * 1.02) & (rgb[..., 1] > rgb[..., 2] * 1.05)
    c = c.copy(); c[low & brown] = 0
    ys, xs = np.nonzero(c[..., 3] > 20)
    return c[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def grade(c):
    rgb = c[..., :3].astype(float)
    m = c[..., 3] > 20
    mean = rgb[m].mean(0) if m.any() else rgb.reshape(-1, 3).mean(0)
    rgb = mean + (rgb - mean) * CONTRAST
    rgb = rgb * np.array(WARM)
    rgb = rgb * (1 - TINT) + np.array(TINT_RGB) * TINT
    out = c.copy(); out[..., :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    return out


def main(keys):
    for k in keys:
        trees = singles(os.path.join(ROOT, 'textures', 'trees', f'{k}.webp'))
        trees = [no_acorn(t) if r in NO_ACORN.get(k, []) else t for r, t in enumerate(trees)]
        trees = [Image.fromarray(grade(t)) for t in trees]
        sheet = Image.new('RGBA', (CELL, CELL * ROWS), (0, 0, 0, 0))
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
        # группы 1–4 дерева одного возраста (автор: в гексе — одна стадия, 1–4 дерева, 23.12.2026);
        # масштаб строки — тот же, что у одиночного дерева этой стадии, чтобы размеры совпадали
        src = groups(os.path.join(ROOT, 'textures', 'trees', f'{k}.webp'))
        gs = Image.new('RGBA', (GW * 4, CELL * ROWS), (0, 0, 0, 0))
        for r in range(ROWS):
            single = src[r][0] if r not in NO_ACORN.get(k, []) else no_acorn(src[r][0])
            sc = min(CELL * TOP * HEIGHT[r] / single.shape[0], (CELL - 4) / single.shape[1])
            for c in range(4):
                g = src[r][c]
                if r in NO_ACORN.get(k, []):
                    g = no_acorn_all(g)
                im = Image.fromarray(grade(g))
                f = min(sc, (GW - 4) / im.width, (CELL - 4) / im.height)
                im = im.resize((max(1, round(im.width * f)), max(1, round(im.height * f))), Image.LANCZOS)
                x = c * GW + (GW - im.width) // 2
                y = round(r * CELL + CELL * BASE) - im.height
                gs.alpha_composite(im, (x, max(r * CELL, y)))
        gs.save(os.path.join(ROOT, 'textures', 'trees', f'{k}_groups.webp'), 'WEBP', quality=88, method=6)


if __name__ == '__main__':
    keys = sys.argv[1:] or ['oak', 'birch', 'pine']
    main(keys)
    # где в группах стволы и высота самого высокого дерева -> js/treebase.js (по всем породам с картинками)
    import trees_base
    trees_base.main(sorted({f[:-len('_groups.webp')] for f in os.listdir(os.path.join(ROOT, 'textures', 'trees')) if f.endswith('_groups.webp')}))
