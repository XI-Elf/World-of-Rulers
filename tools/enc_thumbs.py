"""Миниатюры для энциклопедии: квадраты 192×192 из фотографий поля (field-photos/*.webp).
Только уменьшение и обрезка по центру, рисунок не меняется; у гекса с прозрачными углами — квадрат из середины
шестиугольника (tools/hexart.py). Запуск: python3 tools/enc_thumbs.py"""
from pathlib import Path
from PIL import Image

from hexart import thumb

src = Path(__file__).resolve().parent.parent / 'field-photos'
out = src / 'thumb'
out.mkdir(exist_ok=True)
for p in sorted(src.glob('*.webp')):
    thumb(Image.open(p)).save(out / p.name, 'WEBP', quality=82)
    print(p.name, (out / p.name).stat().st_size)
