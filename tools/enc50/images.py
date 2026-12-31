#!/usr/bin/env python3
"""Картинки автора к статьям энциклопедии: python3 -I tools/enc50/images.py <папка с картинками>

Папка — как у автора: World-of-Rulers-Image-Mapping.csv (UTF-8 BOM, ';'), icons/<код>.webp (96×96),
photos/<код>.png|webp (полные, 346×346; могут появиться позже). Связь — только по коду статьи (rN, statXX),
не по названию; новых статей по картинкам не создаётся. Берутся только «Основная карточка» и только для
статей, что есть в игре (tools/enc50/codes.json пишет build.py). Значки и фото
пережимаются в WebP (значки q80, ~3 КБ). После — снова python3 -I tools/enc50/build.py, чтобы статьи узнали о картинках."""
import csv, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'enc-img')
PHOTO_Q = 80
ICON_Q = 80  # значки 96×96: с 10 КБ до ~3 КБ без видимой разницы (автор разрешил сжимать)


def main(src):
    codes = json.load(open(os.path.join(HERE, 'codes.json'), encoding='utf-8'))
    rows = [r for r in csv.DictReader(open(os.path.join(src, 'World-of-Rulers-Image-Mapping.csv'), encoding='utf-8-sig'), delimiter=';')
            if r['Назначение'] == 'Основная карточка']
    os.makedirs(f'{OUT}/icon', exist_ok=True); os.makedirs(f'{OUT}/photo', exist_ok=True)
    matched, unmatched, no_icon, photos = [], [], [], 0
    for r in rows:
        code = r['Код']
        if code not in codes: unmatched.append(r); continue
        matched.append(code)
        ic = os.path.join(src, r['Миниатюра']) if r['Миниатюра'] else ''
        if ic and os.path.exists(ic):
            from PIL import Image
            Image.open(ic).convert('RGB').save(f'{OUT}/icon/{code}.webp', 'WEBP', quality=ICON_Q, method=6)
        else: no_icon.append(code)
        for ext in ('webp', 'png', 'jpg'):
            ph = os.path.join(src, 'photos', f'{code}.{ext}')
            if os.path.exists(ph):
                from PIL import Image
                Image.open(ph).convert('RGB').save(f'{OUT}/photo/{code}.webp', 'WEBP', quality=PHOTO_Q, method=6)
                photos += 1
                break
    print(f'основных карточек: {len(rows)}; совпали со статьями игры: {len(matched)}; без статьи в игре: {len(unmatched)}; '
          f'без значка: {len(no_icon)}; полных фото: {photos}')
    for r in unmatched: print('  без статьи:', r['Код'], r['Название'], '|', r['Раздел'], '|', r['Примечание'])
    no_pic = sorted(set(codes) - set(matched))
    print(f'статей игры без картинки: {len(no_pic)}', ' '.join(no_pic[:40]))


if __name__ == '__main__':
    main(sys.argv[1])
