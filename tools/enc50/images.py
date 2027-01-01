#!/usr/bin/env python3
"""Картинки автора к статьям энциклопедии: python3 -I tools/enc50/images.py <папка с картинками>

Папка — как у автора: World-of-Rulers-Image-Mapping.csv (UTF-8 BOM, ';'), icons/<код>.webp (96×96),
photos/<код>.png|webp|jpg (полные: 346×346, ранние 408×408 и 199×199; лежат в zip-архивах автора, путь — в таблице). Связь — только по коду статьи (rN, statXX),
не по названию; новых статей по картинкам не создаётся. Берутся только «Основная карточка» и только для
статей, что есть в игре (tools/enc50/codes.json пишет build.py). Значки
копируются как есть, фото PNG пишутся в WebP без потерь: те же точки, вдвое меньше места (автор, 31.12.2026: «Оставь качество в оригинале»). После — снова python3 -I tools/enc50/build.py, чтобы статьи узнали о картинках."""
import csv, json, os, shutil, sys
from multiprocessing import Pool

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'enc-img')
# значки 96×96 копируются как есть: пережатие (q80) заметно портило их (автор, 31.12.2026)


def lossless(job):
    """PNG → WebP без потерь с проверкой, что точки те же."""
    from PIL import Image
    src, out = job
    im = Image.open(src)
    mode = 'RGBA' if 'A' in im.mode else 'RGB'
    im = im.convert(mode)
    im.save(out, 'WEBP', lossless=True, quality=60, method=4)
    assert Image.open(out).convert(mode).tobytes() == im.tobytes(), src


def main(src):
    codes = json.load(open(os.path.join(HERE, 'codes.json'), encoding='utf-8'))
    rows = [r for r in csv.DictReader(open(os.path.join(src, 'World-of-Rulers-Image-Mapping.csv'), encoding='utf-8-sig'), delimiter=';')
            if r['Назначение'] == 'Основная карточка']
    os.makedirs(f'{OUT}/icon', exist_ok=True); os.makedirs(f'{OUT}/photo', exist_ok=True)
    matched, unmatched, no_icon, pngs, photos = [], [], [], [], 0
    for r in rows:
        code = r['Код']
        if code not in codes: unmatched.append(r); continue
        matched.append(code)
        ic = os.path.join(src, r['Миниатюра']) if r['Миниатюра'] else ''
        if ic and os.path.exists(ic): shutil.copyfile(ic, f'{OUT}/icon/{code}.webp')
        else: no_icon.append(code)
        for ext in ('webp', 'png', 'jpg'):
            ph = os.path.join(src, 'photos', f'{code}.{ext}')
            if os.path.exists(ph):
                if ext == 'png': pngs.append((ph, f'{OUT}/photo/{code}.webp'))
                else: shutil.copyfile(ph, f'{OUT}/photo/{code}.{ext}')
                photos += 1
                break
    with Pool() as pool: pool.map(lossless, pngs)
    print(f'основных карточек: {len(rows)}; совпали со статьями игры: {len(matched)}; без статьи в игре: {len(unmatched)}; '
          f'без значка: {len(no_icon)}; полных фото: {photos}')
    for r in unmatched: print('  без статьи:', r['Код'], r['Название'], '|', r['Раздел'], '|', r['Примечание'])
    no_pic = sorted(set(codes) - set(matched))
    print(f'статей игры без картинки: {len(no_pic)}', ' '.join(no_pic[:40]))


if __name__ == '__main__':
    main(sys.argv[1])
