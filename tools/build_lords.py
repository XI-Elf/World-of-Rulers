#!/usr/bin/env python3
"""Слои портретов лордов: атласы художника → assets/lords/*.webp.

  python3 tools/build_lords.py <папка с атласами>

Исходники — Google Диск, «Персонажі — портрети й одяг» → «Портрети v3» и «Одяг V3», папки «Вихідні атласи»:
male_atlas_1/2, female_atlas_1/2, male_clothes_atlas_2/3, female_clothes_atlas_2/3 (.png, 1536×1024, клетки 384×512).

Одежду берём из атласов, а не из отдельных файлов: отдельные обрезаны под грудной портрет, а лорд нужен по пояс.
Масштаб и сдвиг каждого костюма сняты совмещением атласа с отдельным выровненным файлом (корреляция 0,994–0,998).
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'assets' / 'lords'
W, H = 384, {'m': 501, 'f': 566}  # низ слоя — пояс
CELL = (384, 512)
FADE = 18
SHOULDERS = {'m': 300, 'f': 332}  # ниже этой строки на краях только плечи: волосы кончаются выше
# Порядок = номер в коде внешности (js/lordlook.js): только дописывать в конец.
FACES = {'m': [('male_atlas_1', 7), ('male_atlas_2', 6)], 'f': [('female_atlas_1', 7), ('female_atlas_2', 6)]}
# атлас, столбец, ряд, масштаб, начало кадра в точках атласа
OUTFITS = {
    'm': [('male_clothes_atlas_2', 3, 0, .98, 1149.2, -.8),    # рыцарь
          ('male_clothes_atlas_2', 1, 1, .96, 375.4, 476.5),   # полководец
          ('male_clothes_atlas_2', 2, 1, .98, 763.5, 480.8),   # парадный доспех
          ('male_clothes_atlas_3', 0, 1, .98, -3.9, 489.0),    # знать
          ('male_clothes_atlas_3', 1, 1, .97, 379.2, 479.2)],  # герцог
    'f': [('female_clothes_atlas_2', 3, 0, .99, 1150.1, -51.9),
          ('female_clothes_atlas_2', 1, 1, .99, 379.4, 404.6),
          ('female_clothes_atlas_2', 2, 1, .99, 765.3, 405.7),
          ('female_clothes_atlas_3', 0, 1, 1.01, 2.4, 354.9),
          ('female_clothes_atlas_3', 1, 1, 1.0, 384.0, 357.0)],
}


def clean(img):
    """Убирает дымку почти прозрачных точек и делает тело непрозрачным (в атласах альфа не доходит до 255)."""
    a = np.array(img)
    alpha = a[..., 3].astype(float)
    a[..., 3] = np.clip((alpha - 40) * 255 / (235 - 40), 0, 255).astype(np.uint8)
    return Image.fromarray(a)


def trim_shoulders(face, outfits, top):
    """Стирает плечи, которые выглядывают из-под какого-нибудь костюма. Выше top — шея и волосы, их не трогаем."""
    a = np.array(face)
    h = min(a.shape[0], outfits[0].size[1])
    for outfit in outfits:
        cloth = np.array(outfit)[..., 3] > 128
        for y in range(top, h):
            x = np.where(cloth[y])[0]
            if len(x):
                a[y, :x[0] + 2, 3] = 0
                a[y, x[-1] - 1:, 3] = 0
    # над срезом край сходит на нет: иначе длинные волосы кончаются ровной чертой
    edge = np.where(a[top, :, 3] > 0)[0]
    for k in range(FADE):
        for part in (slice(0, edge[0]), slice(edge[-1] + 1, None)):
            a[top - 1 - k, part, 3] = a[top - 1 - k, part, 3] * (k + .5) / FADE
    return Image.fromarray(a)


def save(img, name):
    img.save(OUT / f'{name}.webp', quality=88, alpha_quality=90, method=6)


def main(src):
    atlas = lambda name: Image.open(Path(src) / f'{name}.png').convert('RGBA')
    OUT.mkdir(parents=True, exist_ok=True)
    for sex in 'mf':
        outfits = []
        for i, (name, col, row, scale, ox, oy) in enumerate(OUTFITS[sex]):
            # только своя клетка: в кадр не должны попасть соседние костюмы
            cell = Image.new('RGBA', (1536, 1024))
            box = (col * CELL[0], row * CELL[1], (col + 1) * CELL[0], (row + 1) * CELL[1])
            cell.paste(atlas(name).crop(box), box[:2])
            layer = clean(cell).transform((W, H[sex]), Image.AFFINE, (1 / scale, 0, ox, 0, 1 / scale, oy), Image.BICUBIC)
            layer.paste((0, 0, 0, 0), (0, 0, W, 200))  # выше ворота одежды нет: там край костюма из верхнего ряда
            save(layer, f'{sex}-outfit-{i}')
            outfits.append(layer)
        n = 0
        for name, count in FACES[sex]:
            sheet = atlas(name)
            for i in range(count):
                x, y = i % 4 * CELL[0], i // 4 * CELL[1]
                face = clean(sheet.crop((x, y, x + CELL[0], y + CELL[1])))
                save(trim_shoulders(face, outfits, SHOULDERS[sex]), f'{sex}-face-{n}')
                n += 1


if __name__ == '__main__':
    main(sys.argv[1])
