# Гексы для страницы клетки (промпты 29.12.2026, стиль рисованной карты): картинка 1536×1024, посередине
# правильный шестиугольник с плоским верхом на всю высоту, вокруг прозрачно (или белым, если генератор
# не умеет прозрачность); годится и гекс вершиной вверх на всю ширину (1024×1184). Игра кладёт картинку на поле клетки «slice», и такой шестиугольник ровно накрывает
# поле из 19 мест (js/fieldslots.js), поэтому прозрачные углы на поле не видны.
#
#   python3 tools/hexart.py <папка с картинками>
#
# Берёт <тип>_hex.png для поверхностей и гор (plain, meadow, …, granite, …, clay) и кладёт
# field-photos/<тип>.webp (RGBA) и миниатюру field-photos/thumb/<тип>.webp. Руды делает tools/ore_overlay.py,
# леса по возрастам — tools/trees_build.py; оба берут функции отсюда.
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TYPES = ['plain', 'meadow', 'steppe', 'marsh', 'sand', 'rock', 'sea', 'lake', 'coast', 'bank', 'forest',
         'granite', 'basalt', 'limestone', 'sandstone', 'marble', 'clay']
SQ3 = 3 ** 0.5
THUMB = 0.73  # сторона квадрата миниатюры от короткой стороны картинки: наибольший квадрат внутри шестиугольника


def hex_mask(w, h):
    """Альфа шестиугольника по центру картинки w×h (сглаженный край в 1 px). Широкая картинка — плоский верх
    на всю высоту; высокая (генератор нарисовал гекс вершиной вверх, например 1024×1184) — вершиной вверх на
    всю ширину. Оба при показе «slice» накрывают поле клетки целиком: поле вписано в гекс любой из двух
    ориентаций, если тот касается его по короткой стороне (у вершиной вверх ширина поля 5 = ширине гекса)."""
    pointy = h > w
    if pointy:
        w, h = h, w  # считаем как плоский верх в повёрнутой картинке
    R = h / SQ3  # радиус описанной окружности: высота = √3·R
    x = np.abs(np.arange(w) + 0.5 - w / 2)[None, :]
    y = np.abs(np.arange(h) + 0.5 - h / 2)[:, None]
    d = np.minimum(h / 2 - y, (SQ3 * R - SQ3 * x - y) / 2)  # расстояние до ближайшей грани (внутри > 0)
    m = np.clip(d + 0.5, 0, 1)
    return m.T if pointy else m


def hex_image(path, size=(1536, 1024)):
    """Картинка гекса: RGBA, всё вне шестиугольника прозрачно, цвет прозрачных пикселей обнулён."""
    im = Image.open(path).convert('RGBA')
    im.thumbnail(size if im.width >= im.height else size[::-1], Image.LANCZOS)
    a = np.array(im).astype(np.float32)
    a[..., 3] *= hex_mask(im.width, im.height)
    a[a[..., 3] < 12] = 0
    return Image.fromarray(a.round().astype(np.uint8), 'RGBA')


def is_hex(im):
    """Гекс (прозрачные углы) или прежнее прямоугольное фото."""
    return im.mode == 'RGBA' and im.getpixel((0, 0))[3] == 0 and im.getpixel((im.width - 1, im.height - 1))[3] == 0


def thumb(im, px=192):
    """Квадратная миниатюра: у гекса — из середины шестиугольника, у фото — центральный квадрат на всю высоту."""
    s = int(min(im.size) * (THUMB if is_hex(im) else 1))
    l, t = (im.width - s) // 2, (im.height - s) // 2
    return im.crop((l, t, l + s, t + s)).convert('RGB').resize((px, px), Image.LANCZOS)


def main(src):
    out, th = os.path.join(ROOT, 'field-photos'), os.path.join(ROOT, 'field-photos', 'thumb')
    os.makedirs(th, exist_ok=True)
    for k in TYPES:
        p = os.path.join(src, f'{k}_hex.png')
        if not os.path.exists(p):
            continue
        im = hex_image(p)
        im.save(os.path.join(out, f'{k}.webp'), 'WEBP', quality=82, alpha_quality=90, method=6)
        thumb(im).save(os.path.join(th, f'{k}.webp'), 'WEBP', quality=82)
        print(k, im.size)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
