# Где в группах атласа стоят стволы -> js/treebase.js (для js/trees.js, treeSprites).
#
#   python3 tools/trees_base.py [порода ...]     (запускается и в конце tools/trees_sprites.py)
#
# Зачем: группу деревьев ставят в случайное место гекса (автор: «розміщувати текстуру дерева не треба
# тільки в середині гекса. Але в довільній частині гекса», 27.12.2026), но так, чтобы стволы оставались
# внутри гекса. Для этого нужно знать, насколько стволы группы расходятся в стороны от её середины.
# Для каждой стадии (строка) и числа деревьев (столбец) записываются два числа, доли высоты ячейки:
#  * w — на сколько стволы расходятся в стороны от середины группы. Передние стволы — нижняя полоса
#    силуэта; у групп из 2–4 деревьев задние стволы стоят выше и бывают шире передних, их отдельно не
#    различить (кроны закрывают), поэтому берётся не меньше 0,6 полуширины всей группы;
#  * d — насколько задние стволы выше (дальше к северу) переднего: у групп 0,18 высоты группы
#    (на глаз по атласам: задние деревья стоят на 15–20 % выше), у одного дерева 0.
# Плюс наибольшая
# высота дерева во всём атласе (доля ячейки): по ней js/trees.js задаёт размер, чтобы самое высокое
# дерево было нужной высоты (автор, 27.12.2026: 1–1,25 высоты гекса, потом ещё в полтора раза меньше).
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CELL, GW, BASE = 280, 340, 0.97  # как в tools/trees_sprites.py
ROWS = 12  # строки групп: 6 живых стадий, 6 мёртвых (tools/trees_sprites.py)
FOOT = 0.06  # высота полосы у земли, доля высоты группы


def measure(k):
    a = np.array(Image.open(os.path.join(ROOT, 'textures', 'trees', f'{k}_groups.webp')).convert('RGBA'))[..., 3] > 40
    spread, top = [], 0.0
    half = lambda xs: max(GW / 2 - xs.min(), xs.max() + 1 - GW / 2) / CELL
    for r in range(ROWS):
        for c in range(4):
            m = a[r * CELL:(r + 1) * CELL, c * GW:(c + 1) * GW]
            ys = np.nonzero(m.any(1))[0]
            y0, y1 = ys.min(), ys.max()
            if r < ROWS // 2:  # по живым деревьям: мёртвое того же размера, размер на карте не меняется
                top = max(top, (CELL * BASE - y0) / CELL)
            band = m[max(0, y1 - max(3, int(FOOT * (y1 - y0 + 1)))):y1 + 1]
            w = half(np.nonzero(band.any(0))[0])
            if c:
                w = max(w, 0.6 * half(np.nonzero(m.any(0))[0]))
            spread += [round(w, 3), round(0.18 * (y1 - y0 + 1) / CELL if c else 0, 3)]
    return spread, top


def main(keys):
    out, top = {}, 0.0
    for k in keys:
        out[k], t = measure(k)
        top = max(top, t)
    rows = '\n'.join(f'  {k}: [{", ".join(str(v) for v in s)}],' for k, s in out.items())
    js = f"""// Создано tools/trees_base.py по textures/trees/<порода>_groups.webp — не править руками.
// SPREAD: для каждой породы {ROWS * 8} чисел, пара на группу (номер группы — (строка атласа − 1) × 4 + число деревьев − 1;
// строки 1–6 живые стадии, 7–12 мёртвые):
// на сколько стволы расходятся в стороны от середины группы и насколько задние стволы выше переднего,
// доли высоты ячейки. TOP — наибольшая высота дерева, доля ячейки.
export const TOP = {round(top, 3)};
export const SPREAD = {{
{rows}
}};
"""
    with open(os.path.join(ROOT, 'js', 'treebase.js'), 'w', encoding='utf-8') as f:
        f.write(js)
    print('TOP', round(top, 3), {k: max(v[::2]) for k, v in out.items()})


if __name__ == '__main__':
    main(sys.argv[1:] or ['oak', 'birch', 'pine'])
