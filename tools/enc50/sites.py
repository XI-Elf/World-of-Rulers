#!/usr/bin/env python3
"""Условия строительства из справочника автора: где можно поставить каждое здание.

python3 -I tools/enc50/sites.py пишет tools/enc50/sites.json (условия, для проверки базы) и enc/sites/<язык>.json (для вкладки
«Строительство», js/almanac.js). Берутся только статьи, где справочник называет допустимую местность. После правки исходника — запустить снова."""
import gzip
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hexgrid as H

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
# Местность справочника -> ключ. Какие из них есть на карте игры, решает js/almanacland.js.
LAND = {
    'Равнина': 'plain', 'Луг': 'meadow', 'Кустарниковая местность': 'bushland', 'Кустарники': 'shrubland', 'Тундра': 'tundra', 'Меловая почва': 'chalk',
    'Глинистая почва': 'clay', 'Ил': 'silt', 'Болото': 'marsh', 'Солёное болото': 'saltmarsh', 'Солончак': 'salt', 'Лёд': 'ice', 'Дюны': 'dunes', 'Берег': 'bank', 'Побережье': 'coast',
    'Базальтовые скалы': 'basalt', 'Гранитные скалы': 'granite', 'Известняк': 'limestone', 'Песчаник': 'sandstone', 'Месторождение мрамора': 'marble', 'Известняковое плато': 'plateau',
    'Сланец': 'schist', 'Кровельный сланец': 'slate', 'Залежи угля': 'coal', 'Залежи гуано': 'guano', 'Месторождение железа': 'iron', 'Месторождение меди': 'copper',
    'Месторождение олова': 'tin', 'Месторождение свинца': 'lead', 'Месторождение серебра': 'silver', 'Месторождение золота': 'gold', 'Месторождение серы': 'sulphur',
    'Месторождение алмазов': 'diamonds', 'Месторождение изумрудов': 'emeralds', 'Месторождение рубинов': 'rubies', 'Месторождение сапфиров': 'sapphires',
    'Река': 'river', 'Пруд': 'pond', 'Канал': 'canal', 'Плотина': 'dam', 'Море': 'sea', 'Вулкан': 'volcano',
}
BASE = {'свободный гекс': None, 'свободный участок': None, 'Площадь': 'square', 'Хижины': 'hut', 'Сваи': 'stilts'}  # на чём стоит; прочее — названием
# Условия игры, отличные от альманаха: Дома на сваях стоят на сваях (автор, 02.01.2027: «Ну не логично»; миграция stilt_homes) — там, где сваи
OWN = {'r347': {'base': 'stilts', 'land': ['marsh', 'saltmarsh', 'silt', 'bank', 'coast', 'dunes', 'river', 'pond', 'sea']}}
# Что в игре уже есть как товар: любая древесина, любой строительный камень, гвозди, инструменты, железная руда; с миграции streets — песок, известь, глина.
HAVE = re.compile(r'древесина|^(Гвозди|Известняк|Гранит|Песчаник|Базальт|Мрамор|Инструменты|Железная руда|Пшеница|Мука|Песок|Известь|Глина)$', re.I)
MORE = {'Великий Маяк': ('Great lighthouse', 'Великий маяк'), 'Любая древесина': ('Any wood', 'Будь-яка деревина'), 'Места поклонения': ('Places of worship', 'Місця поклоніння'),
        'Резиденция сеньора': ('The lord\'s residence', 'Резиденція сеньйора'), 'Хвойная древесина': ('Softwood', 'Хвойна деревина'), 'Вспаханное поле': ('Ploughed field', 'Зоране поле'),
        'Мощёная Площадь': ('Paved square', 'Мощена площа'), 'Северо-южная улица': ('North-South street', 'Північно-південна вулиця'), 'Малый Мастерская': ('Small workshop', 'Мала майстерня'),
        'Часовня фундамент': ('Chapel foundations', 'Фундамент каплиці')}  # чего нет в tm/names.json
RU = {'Малый Мастерская': 'Малая мастерская', 'Часовня фундамент': 'Фундамент часовни', 'Мощёная Площадь': 'Мощёная площадь'}


def tr(names, ru, lang):
    if ru in MORE and lang != 'ru':
        return MORE[ru][0 if lang == 'en' else 1]
    return RU.get(ru, ru) if lang == 'ru' else names.get(ru, {}).get(lang, ru)


def needed(stage):
    """Обязательные материалы первой стадии: [[варианты замены], ...]."""
    out = []
    for m in re.finditer(r'\] x\d+: (.*?)(?=\. (?:\[|Перевозка|Основание|Распиловка|Обработка)|\.?$)', stage):
        for part in re.split(r', (?=[А-ЯЁ])', m[1]):
            if 'необязательно' in part:
                continue
            names = re.sub(r'\s*(?:\(.*|[>≥]?\s*\d.*)$', '', part).strip(' .')
            if names:
                out.append([n.strip() for n in names.split(' / ')])
    return out


def main():
    text = gzip.open(os.path.join(HERE, 'source.md.gz'), 'rt', encoding='utf-8').read().replace('Гвозди / Винты', 'Гвозди').replace('Винты', 'Гвозди')
    text = H.apply_source(text)  # под гексы, как в build.py; винтов в игре нет, как в enc50.no_screws
    from buildings import with_fields  # поля без рецепта в альманахе — их условия и стадия (buildings.FIELDS)
    text = with_fields(text)
    heads = {re.sub(r'\s*\[.*', '', m[2]).strip(): m[1] for m in re.finditer(r'<a id="(r\d+)"></a>\s*\n+### (.*?)\n', text)}
    names = H.names(json.load(open(os.path.join(HERE, 'tm', 'names.json'), encoding='utf-8')))
    codes = json.load(open(os.path.join(HERE, 'codes.json'), encoding='utf-8'))
    text = re.sub(r'\]\(#\w+\)', ']', text)
    rules, unknown = {}, set()
    for m in re.finditer(r'<a id="(r\d+)"></a>\s*\n+### (.*?)\n(.*?)(?=\n<a id=|\Z)', text, re.S):
        code, title, body = m[1], re.sub(r'\s*\[.*', '', m[2]).replace(' - постройка', '').strip(), m[3]
        cond = ' '.join(re.findall(r'Предварительные условия:\*? ?\*?(.*)', body))
        land = re.search(r'Допустимая местность - ([^.]*)\.', cond)
        if not land or code not in codes or '/buildings/' not in codes[code]:
            continue
        kinds = land[1].split(' / ')
        unknown |= {k for k in kinds if k not in LAND}
        one = lambda r: (re.search(r, cond) or [None, None])[1]
        stage = re.search(r'\*\*Вариант 1\b.*?\*\* - (.*)', body)
        base = (one(r'Основание - ([^.]*)\.') or 'свободный гекс').split(' / ')[0]
        need = []
        for v in needed(stage[1]) if stage else []:
            if not any(HAVE.search(n) for n in v) and v[0] not in need:
                need.append(v[0])
        rules[code] = {'title': title, 'land': [LAND[k] for k in kinds if k in LAND], 'base': BASE.get(base, base), 'apart': int(one(r'минимум (\d+)') or 0),
                       'road': 'Нужна дорога' in cond, 'far': int(one(r'центра домена до (\d+)') or 0), 'asks': (one(r'Требуется ([^.]*)\.') or '').split(' / ') if 'Требуется' in cond else [], 'lacks': need, 'recipe': bool(stage and '] x' in stage[1])}
    if unknown:
        raise SystemExit(f'неизвестная местность: {sorted(unknown)}')
    for code, own in OWN.items(): rules[code].update(own)
    dump = lambda p, v: open(p, 'w', encoding='utf-8').write(json.dumps(v, ensure_ascii=False, separators=(',', ':')) + '\n')
    dump(os.path.join(HERE, 'sites.json'), rules)
    os.makedirs(os.path.join(ROOT, 'enc', 'sites'), exist_ok=True)  # build.py собирает enc/ заново
    # статья каждой местности: «… - местность» раньше одноимённого ресурса (известняк — скалы, а не камень)
    from build import EXISTING
    lu = {}
    for n, k in LAND.items():
        for cand in (f'{n} - местность', n):
            if cand in EXISTING: lu[k] = '/encyclopedia/' + EXISTING[cand]; break
            if cand in heads and heads[cand] in codes: lu[k] = codes[heads[cand]]; break
    for lang in ('ru', 'en', 'uk'):
        dump(os.path.join(ROOT, 'enc', 'sites', f'{lang}.json'), {'land': {k: tr(names, n, lang) for n, k in LAND.items()}, 'lu': lu, 'list': [
            {'u': codes[c], 't': tr(names, r['title'], lang), 'land': r['land'], **({'base': r['base'] if r['base'] in BASE.values() else tr(names, r['base'], lang)} if r['base'] else {}),
             **({'road': 1} if r['road'] else {}), **({'apart': r['apart']} if r['apart'] else {}), **({'asks': [tr(names, n, lang) for n in r['asks']]} if r['asks'] else {}), **({'lacks': [tr(names, n, lang) for n in r['lacks']]} if r['lacks'] else {}), **({} if r['recipe'] else {'bare': 1})}
            for c, r in rules.items()]})
    print(len(rules), 'зданий')
    for lang in ('en', 'uk'):
        miss = sorted({n for r in rules.values() for n in [r['title'], *r['asks'], *r['lacks'], *([r['base']] if r['base'] and r['base'] not in BASE.values() else [])] if n not in names and n not in MORE})
        if miss: print(lang, 'без перевода:', miss)


if __name__ == '__main__':
    main()
