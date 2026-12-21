"""Миниатюры для энциклопедии: квадраты 192×192 из фотографий поля (field-photos/*.webp).
Только уменьшение и обрезка по центру, рисунок не меняется. Запуск: python3 tools/enc_thumbs.py"""
from pathlib import Path
from PIL import Image

src = Path(__file__).resolve().parent.parent / 'field-photos'
out = src / 'thumb'
out.mkdir(exist_ok=True)
for p in sorted(src.glob('*.webp')):
    im = Image.open(p).convert('RGB')
    s = min(im.size)
    l, t = (im.width - s) // 2, (im.height - s) // 2
    im.crop((l, t, l + s, t + s)).resize((192, 192), Image.LANCZOS).save(out / p.name, 'WEBP', quality=82)
    print(p.name, (out / p.name).stat().st_size)
