#!/usr/bin/env python3
"""Все постройки альманаха в игре (автор, 02.01.2027: «Перенести все постройки. В алфавитном порядке»), из того же текста,
что энциклопедия (hexgrid.apply_source). Рецепты стадий — catalog.stages; здесь — какие статьи, их коды в игре, основания стадий,
местность, расстояние между однотипными, дорога рядом, новые товары и работы. docs/almanac-buildings.md.

python3 -I tools/enc50/buildings.py А В <первый id товара>   печатает в stdout SQL миграции для статей на буквы от А до В (включительно)
                                          и пишет js/almanacbuildings.js, js/almanacbuildingsstrings.js для всех уже
                                          перенесённых частей (список частей — PARTS).
python3 -I tools/enc50/buildings.py --list  — все статьи по алфавиту: код, стадии, что не переносится и почему.
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import catalog as C  # noqa: E402
import enc50 as E  # noqa: E402
import hexgrid as H  # noqa: E402
from sites import LAND  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
# Уже в игре своими кодами: площадь, рыночная площадь, открытый склад, амбар (хижины — в альманахе без стадий), девять улиц.
IN_GAME = {'r580': ['square'], 'r628': ['market'], 'r545': ['yard'], 'r243': ['barn1', 'barn2', 'barn3', 'barn4'], **{c: [] for c in ['r735', 'r736', 'r737', 'r738', 'r739', 'r740', 'r742', 'r743', 'r745']}}
# Части по алфавиту, которые уже перенесены (буквы включительно); новая часть — добавить строку и запустить снова.
PARTS = [('А', 'В', '20270102074507_almanac_a_v.sql'), ('Г', 'К', '20270102074829_almanac_g_k.sql'), ('Л', 'П', '20270102075030_almanac_l_p.sql'),
         ('Р', 'С', '20270102075240_almanac_r_s.sql'), ('Т', 'Я', '20270102075528_almanac_t_ya.sql')]
FIRST_ID = 23  # первый id новых товаров (после улиц)
STREETS = {f'street_{d}{i}' for d in ['ew', 'enw', 'esw', 'wne', 'wse', 'nese', 'nesw', 'nwse', 'nwsw'] for i in range(1, 6)}
# Стадии статей, которые уже в игре, а этих стадий в игре нет: код стадии n у площади и рыночной площади
MORE = {'r580': lambda n: 'square' if n == 1 else f'square{n}', 'r628': lambda n: 'market' if n == 1 else f'market{n}'}
# Коды построек, которые в игре уже есть (до этих миграций)
OLD = {'market', 'square', 'yard', *[f'hut{i}' for i in range(1, 7)], *[f'barn{i}' for i in range(1, 5)]}
# Основания из других статей: название в альманахе -> код стадии в игре
BASES = {'Площадь': 'square', 'Мощёная Площадь': 'square2', 'Хижины': 'hut1', 'Улица': 'street_ew1', 'Улица с северо-востока на юго-запад': 'street_nesw1',
         'Вспаханное поле': 'field_s1', 'Пар Поле': 'fallow_s1', 'Посадка': 'plantation_s1', 'Малый Мастерская': 'workshop_s1'}
# Новые работы (catalog.JOBS — прежние)
JOBS = {'Архитектура': 'architecture', 'Скульптура': 'sculpture', 'Инженерное дело': 'engineering', 'Изготовление мебели': 'cabinetry', 'Маркетри': 'marquetry',
        'Посадка': 'planting', 'Живопись': 'painting', 'Вспашка': 'ploughing', 'Водопроводные работы': 'plumbing', 'Посев': 'sowing', 'Мореплавание': 'seafaring',
        'Токарное дело': 'turning', 'Огонь': 'fire', 'Церемония': 'ceremony', 'Садоводство': 'gardening', 'Кузнечное дело': 'smithing', 'Пошив одежды': 'tailoring'}
# Новые товары: название -> (код, вид, цена в монетах за единицу, объём единицы в м³, провоз). Вид: pc — штука, t — тонна (тысячная — кг),
# sq — кв. инь, len — инь ткани. Цены и объёмы — допущения (docs/almanac-buildings.md); у купца на рыночной площади, пока их не делают.
NEW_GOODS = {
    'Вёдра': ('buckets', 'pc', 0.3, 0.02, 1), 'Верёвки': ('ropes', 'pc', 0.2, 0.01, 1), 'Павезы': ('pavises', 'pc', 2, 0.05, 1), 'Стрелы': ('arrows', 'pc', 0.02, 0.001, 1),
    'Бочки': ('barrels', 'pc', 1, 0.2, 1), 'Кувшины': ('jugs', 'pc', 0.2, 0.005, 1), 'Лопаты': ('shovels', 'pc', 0.5, 0.01, 1), 'Колокола': ('bells', 'pc', 30, 0.05, 3),
    'Кубки': ('goblets', 'pc', 0.5, 0.001, 1), 'Свечи': ('candles', 'pc', 0.02, 0.0002, 1), 'Гобелены': ('tapestries', 'pc', 20, 0.02, 1), 'Картины': ('paintings', 'pc', 10, 0.02, 1),
    'Ножи': ('knives', 'pc', 0.3, 0.0005, 1), 'Фонари': ('lanterns', 'pc', 0.5, 0.005, 1), 'Вилы': ('pitchforks', 'pc', 0.4, 0.01, 1), 'Ковры': ('carpets', 'pc', 10, 0.05, 1),
    'Гаечные ключи': ('wrenches', 'pc', 1, 0.001, 1), 'Корзины': ('baskets', 'pc', 0.2, 0.03, 1), 'Матрасы': ('mattresses', 'pc', 1, 0.2, 1), 'Тарелки': ('plates', 'pc', 0.1, 0.001, 1),
    'Одеяла': ('blankets', 'pc', 0.5, 0.02, 1), 'Повозки': ('carts', 'pc', 20, 3, 10), 'Чаши': ('bowls', 'pc', 0.2, 0.002, 1), 'Клещи': ('tongs', 'pc', 0.5, 0.001, 1),
    'Бумага': ('paper', 'pc', 0.05, 0.00001, 1), 'Бокалы': ('glasses', 'pc', 0.3, 0.001, 1), 'Посуда': ('dishes', 'pc', 0.5, 0.01, 1), 'Сёдла': ('saddles', 'pc', 3, 0.05, 1),
    'Молотки': ('hammers', 'pc', 0.5, 0.001, 1), 'Палатки': ('tents', 'pc', 5, 0.1, 1), 'Горшки': ('pots', 'pc', 0.1, 0.003, 1),
    'Свинец': ('lead', 't', 20, 0.0882, 1), 'Медь': ('copper', 't', 30, 0.1116, 1), 'Бронза': ('bronze', 't', 30, 0.1136, 1), 'Солома': ('straw', 't', 0.2, 10, 2),
    'Смола': ('tar', 't', 10, 1, 1), 'Жир': ('fat', 't', 10, 1.1, 1), 'Ткань': ('cloth', 'len', 0.3, 0.001, 1),
    'Паруса': ('sails', 'pc', 15, 0.1, 1), 'Часы': ('clocks', 'pc', 40, 0.2, 2), 'Механизмы': ('mechanisms', 'pc', 5, 0.05, 1), 'Цепи': ('chains', 'pc', 2, 0.005, 1),
    'Колеса': ('wheels', 'pc', 1.5, 0.05, 1), 'Трубы': ('pipes', 'pc', 1, 0.01, 1), 'Цистерны': ('tanks', 'pc', 8, 1, 3), 'Цветы': ('flowers', 'pc', 0.01, 0.001, 1),
    'Нитки': ('thread', 'pc', 0.02, 0.0001, 1), 'Питьевая вода': ('water', 'l', 0.001, 0.001, 1),
    'Клей': ('glue', 'kg', 0.2, 0.0008, 1), 'Золото': ('gold', 'kg', 60, 0.0000518, 1), 'Серебро': ('silver', 'kg', 5, 0.0000952, 1), 'Олово': ('tin', 'kg', 0.05, 0.000137, 1),
    'Азурит': ('azurite', 'kg', 2, 0.0003, 1), 'Аурипигмент': ('orpiment', 'kg', 2, 0.0003, 1), 'Гематит': ('hematite', 'kg', 0.5, 0.0002, 1), 'Малахит': ('malachite', 'kg', 2, 0.00025, 1),
    'Льняные семена': ('flaxseed', 'kg', 0.01, 0.0015, 1), 'Картофель': ('potatoes', 't', 5, 1.5, 2), 'Свёкла': ('beets', 't', 5, 1.5, 2), 'Хмель': ('hops', 't', 50, 8, 2),
    'Хлопок': ('cotton', 't', 60, 4, 2),
    'Ножницы': ('scissors', 'pc', 0.3, 0.0005, 1), 'Топоры': ('axes', 'pc', 0.5, 0.003, 1), 'Пилы': ('saws', 'pc', 0.5, 0.005, 1),
    'Ткацкий станок': ('looms', 'pc', 10, 2, 5), 'Котлы': ('cauldrons', 'pc', 2, 0.05, 1), 'Бутылки': ('bottles', 'pc', 0.05, 0.001, 1),
    # семена полей без рецепта в альманахе (FIELDS); шестое — порча за день, ppm, из альманаха («Порча - -1% в день»); масса — альманаха, у овса,
    # ячменя и риса её там нет: насыпная плотность зерна — овёс 430, ячмень 620, рис-сырец 580 кг/м³ (допущение по справочникам)
    'Овёс': ('oats', 'kg', 0.15, 1 / 430, 1), 'Ячмень': ('barley', 'kg', 0.2, 1 / 620, 1), 'Рис': ('rice', 'kg', 0.3, 1 / 580, 1),
    'Конопляные семена': ('hemp_seeds', 'kg', 0.05, 1 / 750, 1, 10000), 'Клевер': ('clover', 'kg', 0.05, 1 / 100, 1, 10000),
    'Маниок': ('cassava', 't', 5, 1000 / 600, 2, 70000),
}
# Так же в игре, другим названием: винтов нет (автор, 01.01.2027) — гвозди; пшеница — товар wheat (единица — кг)
SAME = {'Винты': ('nails', 'pc'), 'Пшеница': ('wheat', 'kg1')}
# Не переносятся, с причиной
SKIP = {}
# Перенесены после частей по алфавиту (автор, 02.01.2027: «Все, склад и две башни, и поля тоже выкладывай»): склад — его стадии в альманахе
# названы (малый, средний, большой), а не «Вариант N»; пшеничное поле — семенное зерно в стройке (сев), хоть пшеница и портится.
LATER = {'r675', 'r606'}
LATER_FILE = '20270102081902_almanac_more.sql'
# Поля, у которых в альманахе нет стадий (автор, 02.01.2027: «Найди там альтернативный способ … время … есть в энциклопедии»). Работа и её
# ×N — из энциклопедии: сев ×5 (статья «Посев»: сырьё — ячмень, конопляные семена, овёс…; пшеничное, льняное поле), посадка ×20 с 200 л
# воды (рис и маниок — сырьё «Посадки»; картофельное поле). Семена — реальная норма высева, пересчитанная к полю игры так же, как пшеница:
# 50 кг пшеницы — её норма 60–75 фунтов на акр (Kansas Crop Planting Guide L818), овёс 64–96 → 60 кг, ячмень 72–96 → 60 кг, клевер 8–10 → 7 кг;
# конопля на волокно 45 кг/га (OMAFRA) → 30 кг; рис рассадой 71 кг/га (PhilRice) → 45 кг; маниок — черенки 20–25 см, 12 300 на га (IITA),
# около 1,8 т/га — как семенной картофель 2–2,5 т/га, поэтому 40 кг против 50 кг картофеля. Местность и основание — как у пшеничного поля.
FIELDS = {'r531': ('Oat Field', 'Посев', 'x5', 'Овёс 60 кг'), 'r805': ('Barley Field', 'Посев', 'x5', 'Ячмень 60 кг'),
          'r400': ('Clover Field', 'Посев', 'x5', 'Клевер 7 кг'), 'r421': ('Hemp Field', 'Посев', 'x5', 'Конопляные семена 30 кг'),
          'r617': ('Rice Field', 'Посадка', 'x20', 'Рис 45 кг (основной ингредиент), Питьевая вода 200 л'),
          'r480': ('Cassava Field', 'Посадка', 'x20', 'Маниок 40 кг (основной ингредиент), Питьевая вода 200 л')}
FIELDS_FILE = '20270102084422_almanac_fields.sql'


def with_fields(md):
    """Дописывает полям без рецепта (FIELDS) условия пшеничного поля и стадию в словах альманаха: дальше их читают как любые другие."""
    wheat = md[md.index('<a id="r606"></a>'):]
    land = re.search(r'Допустимая местность - ([^.]*)\.', wheat)[1]
    for code, (en, job, n, need) in FIELDS.items():
        a = md.index(f'<a id="{code}"></a>'); b = md.index('<a id=', a + 10)
        need = need if '(' in need else need + ' (основной ингредиент)'
        add = (f"* **Как создать / получить / активировать (вход):**\n  * *Место / интерфейс:* Строительство и развитие участка.\n"
               f"  * *Предварительные условия:* Допустимая местность - {land}. Основание - Вспаханное поле.\n"
               f"  * *Стоимость / рецепт:* Материалы и требования приведены ниже по стадиям.\n\n**Стадии и варианты**\n\n"
               f"* **Вариант 1 [{en}]** - прочность 40, срок службы 350. [{job}] {n}: {need}. Перевозка зависит от ресурсов. Основание - Вспаханное поле.\n\n")
        md = md[:b] + add + md[b:]
    return md


RU_STAGE, EN_STAGE, UK_STAGE = 'стадия {n}', 'stage {n}', 'стадія {n}'
# Слова названий стадий, которые альманах перевёл наполовину: основание «Аббатство Nave» — стадия «Abbey Nave»
WORDS = {'фундамент': 'foundations', 'сердце': 'heart', 'одноуровневый': 'one-level', 'двухуровневый': 'two-level', 'трёхуровневый': 'three-level', 'пруд': 'pond', 'top': 'top', 'деревянный': 'wooden', 'деревянная': 'wooden', 'каменный': 'stone', 'каменная': 'stone', 'малый': 'small', 'малая': 'small',
         'средний': 'medium', 'средняя': 'medium', 'большой': 'large', 'большая': 'large', 'башня': 'tower', 'аббатство': 'abbey', 'с': 'with', 'аркады': 'arcades'}


def slug(code, codes):
    return codes[code].rstrip('/').split('/')[-1].replace('-', '_')


def articles(md, codes):
    out = []
    for m in re.finditer(r'<a id="(r\d+)"></a>\s*\n+### (.*?)\n(.*?)(?=\n<a id=|\Z)', md, re.S):
        if 'Материалы и требования приведены ниже по стадиям' in m[3] and m[1] in codes and '/buildings/' in codes[m[1]]:
            out.append((re.sub(r'\s*\[.*', '', m[2]).replace(' - постройка', '').strip(), m[1], m[3]))
    return sorted(out, key=lambda a: a[0].lower().replace('ё', 'е'))


def tokens(s, en_title):
    t = re.findall(r"[a-zа-яё']+", s.lower())
    return {WORDS.get(w, w) for w in t} | ({w for w in re.findall(r"[a-z']+", en_title.lower())} if any(w in s.lower() for w in ['церковь', 'собор', 'зал', 'мельница', 'пирамида', 'маяк'] if False) else set())


def resolve(base, variants, n, kind, title, en_title):
    """Код основания стадии n; None — свободный гекс; '?' — не нашли."""
    base = base.strip()
    parts = [p.strip() for p in base.split(' / ')]
    named = [p for p in parts if p not in ('свободный гекс', 'свободный участок')]
    if not named or (n == 1 and len(named) < len(parts)): return None  # «свободный гекс / Пар Поле»: у игры одно основание — свободный гекс
    b = named[0]
    if b in BASES: return BASES[b]
    # внутри статьи: среди прежних стадий — та, чьё английское название ближе всего
    if b == f'{title} фундамент' and not any('foundation' in v.lower() for _, v in variants):  # фундамента в альманахе нет (часовня)
        return None if n == 1 else f'{kind}_s1'
    words = {WORDS.get(w, w) for w in re.findall(r"[a-zа-яё'-]+", b.lower().replace(title.lower(), ' '))}
    best, score = None, 0
    for vn, ven in variants:
        if vn >= n: break
        sc = len(words & set(re.findall(r"[a-z'-]+", ven.lower())))
        if sc >= score and sc > 0: best, score = vn, sc
    if best is None and b.lower().startswith(title.lower()[:6]) and n > 1:
        return f'{kind}_s{n - 1}'  # «Мастерская», «Апсида аббатской церкви»: сама статья — прежняя стадия
    return f'{kind}_s{best}' if best else '?'


def main(argv):
    md = with_fields(H.apply_source(E.read_source()))
    codes = json.load(open(os.path.join(HERE, 'codes.json'), encoding='utf-8'))
    names = H.names(json.load(open(os.path.join(HERE, 'tm', 'names.json'), encoding='utf-8')))
    C.JOBS.update(JOBS)
    for ru, (code, kind, *_rest) in NEW_GOODS.items(): C.GOODS[ru] = (code, kind)
    C.GOODS.update(SAME)
    plan = []
    for title, code, body in articles(md, codes):
        plain = re.sub(r'\]\(#r\d+\)', ']', body)
        cond = ' '.join(re.findall(r'Предварительные условия:\*? ?\*?(.*)', plain))
        variants = [(int(a), b) for a, b in re.findall(r'\* \*\*Вариант (\d+) \[(.*?)\]\*\*', plain)]
        vbase = {int(a): b for a, b in re.findall(r'\* \*\*Вариант (\d+) \[[^\]]*\]\*\* - .*?Основание - ([^.]*)\.', plain)}
        st, missing = C.stages(md, code)
        if st and 'ru' in st[0]:  # стадии по названиям: основание — прежняя стадия того же названия (Средний склад на Малом)
            variants = [(x['n'], x['en']) for x in st]
            named = {x['ru'].lower(): x['n'] for x in st}
            vbase = {x['n']: x['base_ru'] for x in st if x['base_ru']}
            for x in st:
                if x['base_ru'] and x['base_ru'].lower() in named: BASES.setdefault(x['base_ru'], f"{slug(code, codes)}_s{named[x['base_ru'].lower()]}")
        land = re.search(r'Допустимая местность - ([^.]*)\.', cond)
        kind = slug(code, codes)
        why = []
        if code in IN_GAME and code not in MORE: why.append('уже в игре')
        if code in SKIP: why.append(SKIP[code])
        if not st: why.append('у статьи нет стадий с работами')
        if missing: why.append('нет в игре: ' + ', '.join(sorted(missing)))
        stages = []
        for s in st:
            b = resolve(vbase.get(s['n'], 'свободный гекс' if s['n'] == 1 else f'{title}'), variants, s['n'], kind, title, names.get(title, {}).get('en', ''))
            if b == '?': why.append(f'стадия {s["n"]}: основание «{vbase.get(s["n"])}» не найдено'); break
            if not s['jobs']: break  # стадия альманаха без работ (пятый дом северо-восточных аркад): её и дальше не построить
            stages.append({**s, 'code': f'{kind}_s{s["n"]}', 'base': b})
        if code in MORE:  # только недостающие стадии; коды — как у тех, что уже есть (square2 на square)
            ren = {f'{kind}_s{x["n"]}': MORE[code](x['n']) for x in stages}
            stages = [{**x, 'code': ren[x['code']], 'base': ren.get(x['base'], x['base'])} for x in stages if x['code'] != f'{kind}_s1']
            if not stages: why.append('уже в игре')
        plan.append({'title': title, 'article': code, 'kind': kind, 'url': codes[code], 'why': why, 'stages': stages,
                     'terrain': [LAND[k] for k in (land[1].split(' / ') if land else []) if k in LAND] or None,
                     'apart': int((re.search(r'минимум (\d+)', cond) or [0, 0])[1]), 'road': 'Нужна дорога' in cond,
                     'asks': (re.search(r'Требуется ([^.]*)\.', cond) or [None, None])[1]})
    # Вид склада и вместимость: стадия вмещает не меньше прежней и того же вида (economy.catalog_faults); прежняя может быть в другой статье
    kinds = {'hut1': 'pantry', 'square': None, 'market': None, **{c: 'general' for c in STREETS}}
    stores = {'hut1': 5, 'square': 0, 'market': 0, **{c: 10 for c in STREETS}}
    todo = [x for p in plan if not p['why'] for x in p['stages']]
    for _ in range(len(todo)):
        left = []
        for x in todo:
            if x['base'] and x['base'] not in stores: left.append(x); continue
            x['store'] = max(x['store'], stores.get(x['base'], 0))
            x['kind'] = kinds.get(x['base']) or ('general' if x['store'] else None)
            kinds[x['code']], stores[x['code']] = x['kind'], x['store']
        if not left or len(left) == len(todo): break
        todo = left
    for x in todo:  # основание не найдено среди построек: проверит sql()
        x.setdefault('kind', 'general' if x['store'] else None)
    if argv and argv[0] == '--list':
        for p in plan: print(p['article'], p['title'], len(p['stages']), '; '.join(p['why']) or 'ok')
        return
    return plan


if __name__ == '__main__' and sys.argv[1:] != ['--write']:
    main(sys.argv[1:])


# ---------- вывод ----------
UNIT = {'pc': ('pcs', 'шт.', 'шт.'), 't': ('t', 'т', 'т'), 'kg': ('kg', 'кг', 'кг'), 'l': ('l', 'л', 'л'), 'len': ('yin', 'інь', 'инь')}


# Эти постройки — сами дорога, как улицы: к ним можно пристраивать то, чему «Нужна дорога» (развилки, перекрёстки, проспекты,
# мосты, ворота, площади и входы во дворец; ворота ставят на дорогу, через них она и идёт).
CARRIES = re.compile(r'развилка|Развилка|Перекрёсток|проспект|Мост|ворота|Ворота|вход во дворец|[Пп]лощадь')


def in_part(title, lo, hi):
    c = title[0].upper().replace('Ё', 'Е')
    return lo <= c <= hi


def part_no(plan):
    """Номер части каждой статьи: по первой букве, но не раньше части, где её основание (Главная площадь стоит на мощёной площади)."""
    no = {p['article']: len(PARTS) if p['article'] in LATER else len(PARTS) + 1 if p['article'] in FIELDS else next(i for i, (lo, hi, _f) in enumerate(PARTS) if in_part(p['title'], lo, hi))
          for p in plan if not p['why']}
    where = {x['code']: p['article'] for p in plan if not p['why'] for x in p['stages']}
    for _ in range(len(no)):
        moved = False
        for p in plan:
            if p['why']: continue
            for x in p['stages']:
                a = where.get(x['base'])
                if a and a != p['article'] and no[a] > no[p['article']]: no[p['article']] = no[a]; moved = True
        if not moved: break
    return no


_NO = {}
ALL_PARTS = [*PARTS, ('+', '+', LATER_FILE), ('++', '++', FIELDS_FILE)]  # после букв: LATER, затем поля FIELDS


def chosen(plan, parts):
    """Статьи частей parts (пары букв из PARTS), в порядке альманаха."""
    if id(plan) not in _NO: _NO.clear(); _NO[id(plan)] = part_no(plan)
    no, want = _NO[id(plan)], {i for i, (lo, hi, _f) in enumerate(ALL_PARTS) if (lo, hi) in parts}
    return [p for p in plan if not p['why'] and no[p['article']] in want]


def goods_of(ps):
    used = []
    for p in ps:
        for s in p['stages']:
            for j in s['jobs']:
                for g in [*j['need'], *[x for v in j.get('alt', {}).values() for x in v]]:
                    if g not in used: used.append(g)
    by_code = {v[0]: (ru, v) for ru, v in NEW_GOODS.items()}
    return [(g, *by_code[g]) for g in used if g in by_code]


def jobs_of(ps):
    out = []
    for p in ps:
        for s in p['stages']:
            for j in s['jobs']:
                if j['job'] in JOBS.values() and j['job'] not in out: out.append(j['job'])
    return out


HEAD = """-- Buildings of the almanac in the game, part {n} of the alphabet: {lo}–{hi} (the author, 02.01.2027: «Перенести все постройки. В алфавитном
-- порядке.», «полный и полноценный перенос»; docs/almanac-buildings.md). {b} buildings with all their stages, {g} goods the merchant sells, {w} works.
-- Made by `python3 -I tools/enc50/buildings.py --write` from the encyclopedia (tools/enc50/source.md.gz), as the streets: the numbers ×N,
-- the goods, the conditions «Местность», «минимум N гексов от» (hexes, as economy.why counts them) and «Нужна дорога» (one of the six
-- hexes around). Not checked yet: «Требуется …» (another building of the settlement, e.g. a temple for the Great Pyramid).
-- Goods: prices in coins (assumed: a medieval scale where a table is 3) in the comment of each row, vol is m³ of one unit in millionths.
-- Metals, pigments, glue and gold go by weight (lead, copper, bronze in t; sheets of the almanac in square yins: lead 2 mm, 22.7 kg,
-- copper 1 mm, 9 kg; gold, glue, pigments in kg, a troy ounce 31.1 g). Screws are not in the game (medieval): nails, one for one.
-- sort: right after the buildings of today, without gaps (economy.sync counts the types by it). Only the first stage of a building keeps
-- the distance from another one of its kind and the need of a road. Forks, crossings, avenues, bridges, gates, squares and the entrance of
-- the palace are a road themselves (road), as the streets. A stage holds as much as the one before it at least.
"""


LATER_HEAD = """-- Buildings of the almanac in the game after the parts by the alphabet (the author, 02.01.2027: «Все, склад и две башни, и поля тоже выкладывай»;
-- docs/almanac-buildings.md): {b} buildings with all their stages, {g} goods the merchant sells, {w} works, and the specializations that stand on them.
-- Made by `python3 -I tools/enc50/buildings.py --write` from the encyclopedia (tools/enc50/source.md.gz), as the parts before it.
-- The warehouse: its stages are named in the almanac (small, medium, large), not «Вариант N». The wheat field: wheat spoils, and the seed
-- grain of the sowing goes into the work all the same (what spoils is only what lies free in the stores, not what a work holds).
"""
FIELDS_HEAD = """-- The fields that the almanac gives no stages (the author, 02.01.2027: «Найди там альтернативный способ и время выращивания культур», «время
-- сколько это займёт есть в … энциклопедии»; docs/almanac-buildings.md): {b} fields, {g} goods (their seed) the merchant sells, {w} works.
-- The work and its ×N are the encyclopedia's (sowing ×5, planting ×20 with 200 l of water, as the wheat, flax and potato fields); the seed
-- is the real seed rate, scaled to a field of the game as the wheat is (FIELDS in tools/enc50/buildings.py). Terrain and base: as the wheat field.
"""
# Сев и посадка берут семена, а они (пшеница) портятся: в остальных работах портящееся по-прежнему ошибка каталога
SPOILS = {'wheat'}  # товары игры, что портятся (economy.resources.spoil > 0), из тех, что берёт сев
FAULTS_SQL = """create function pg_temp.patch(f regprocedure, a text, b text) returns void language plpgsql as $$
declare d text := replace(pg_get_functiondef(f), E'\\r\\n', E'\\n');
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'almanac_more: % differs at «%»', f, left(a, 60); end if;
  execute replace(d, a, b);
end $$;
select pg_temp.patch('economy.catalog_faults()', $a$join economy.resources r on r.code = q.key where r.spoil > 0$a$,
  $b$join economy.resources r on r.code = q.key where r.spoil > 0 and j->>'job' not in ('sowing', 'planting')$b$);"""
_SPEC_HAVE = []  # товары специализаций, уже выложенных (SPEC_FILE): после товаров частей


def sql(plan, idx, tail=''):
    """Миграция части idx (ALL_PARTS): текст, постройки, новые товары, новые работы."""
    lo, hi, _file = ALL_PARTS[idx]
    ps = chosen(plan, [(lo, hi)])
    # основание из той же части — раньше стоящего на нём (Главная площадь после площади); иначе по алфавиту
    mine = {x['code']: p['article'] for p in ps for x in p['stages']}
    done, order = set(), []
    def put(p):
        if p['article'] in done: return
        done.add(p['article'])
        for x in p['stages']:
            a = mine.get(x['base'])
            if a and a != p['article']: put(next(q for q in ps if q['article'] == a))
        order.append(p)
    for p in ps: put(p)
    ps = order
    before = chosen(plan, [(a, b) for a, b, _f in ALL_PARTS[:idx]])
    have = {g for g, *_ in goods_of(before)} | (set(_SPEC_HAVE) if idx >= len(PARTS) else set())
    first_id = FIRST_ID + len(have)
    new = [x for x in goods_of(ps) if x[0] not in have]
    jobs = [x for x in jobs_of(ps) if x not in jobs_of(before)]
    known = OLD | STREETS | {x['code'] for p in [*before, *ps] for x in p['stages']}
    bad = [f"{x['code']} <- {x['base']}" for p in ps for x in p['stages'] if x['base'] and x['base'] not in known]
    if bad: raise SystemExit('основания, которых нет в игре и в этой части: ' + ', '.join(bad))
    out = [(FIELDS_HEAD if idx == len(PARTS) + 1 else LATER_HEAD if idx == len(PARTS) else HEAD).format(n=idx + 1, lo=lo, hi=hi, b=len(ps), g=len(new), w=len(jobs))]
    if idx == len(PARTS) and any(g in SPOILS for p in ps for x in p['stages'] for j in x['jobs'] for g in j['need']):
        out.append('-- ---------- seed that spoils ----------')
        out.append(FAULTS_SQL)
    if new:
        out.append('-- ---------- goods ----------')
        out.append('insert into economy.resources(id, code, price, bulk, spoil, food, vol, step, stores) values')
        rows = []
        for i, (code, ru, (_, kind, price, vol, bulk, *spoil)) in enumerate(new):
            step = 1000 if kind == 'pc' else 1
            rows.append((f"  ({first_id + i}, '{code}', {round(price * 1000000)}, {bulk}, {spoil[0] if spoil else 0}, false, {max(1, round(vol * 1000000))}, {step}, '{{general}}')", f" -- {ru}: {price} за {UNIT[kind][2]}"))
        out.append('\n'.join(r + (';' if i == len(rows) - 1 else ',') + c for i, (r, c) in enumerate(rows)))
    if jobs:
        every = ['surveying', 'earthworks', 'carpentry', 'cladding', 'joinery', 'masonry', 'felling', 'roofing', 'parquet', 'glazing', 'furnishing', *jobs_of([*before, *ps])]
        out.append('\n-- ---------- who works ----------\n-- New works: ' + ', '.join(jobs) + '. Every lord can them as well as the others (50).')
        out.append("alter table economy.units alter column skills set default '{" + ','.join(f'"{j}":50' for j in every) + "}';")
        out.append("update economy.units set skills = skills || '{" + ','.join(f'"{j}":50' for j in jobs) + f"}}' where not skills ? '{jobs[0]}';")
    if any(x['code'].startswith('market') for p in ps for x in p['stages']):
        out.append("\n-- ---------- the market ----------\n-- The stages of the market square are a market too (the merchant, trade).")
        out.append("create or replace function economy.has_market(p_id bigint) returns boolean language sql stable set search_path = '' as $$\n"
                   "  select exists (select 1 from economy.works w where w.settlement_id = p_id and w.type ~ '^market[0-9]*$' and w.count > 0);\n$$;")
    recipes, terrains, rows, n = {}, {}, [], 0
    kinds = {'hut1': 'pantry', 'square': None, 'market': None}
    stores = {'hut1': 5, 'square': 0, 'market': 0, 'street_ew1': 10, 'street_nesw1': 10}
    for p in before:
        for x in p['stages']: kinds[x['code']], stores[x['code']] = x['kind'], x['store']
    for p in ps:
        t = '{' + ','.join(p['terrain']) + '}' if p['terrain'] else None
        tk = terrains.setdefault(t, len(terrains) + 1)
        carries = 'true' if CARRIES.search(p['title']) else 'false'
        for x in p['stages']:
            j = json.dumps(x['jobs'], ensure_ascii=False, separators=(',', ':'))
            k = recipes.setdefault(j, len(recipes) + 1)
            base = f"'{x['base']}'" if x['base'] else 'null'
            first = not x['base'] or x['base'] in OLD | STREETS
            road = 'true' if first and p['road'] else 'false'
            rows.append(f"('{x['code']}', {n}, {base}, {x['store']}, {x['housing']}, {road}, {p['apart'] if first else 0}, {repr(x['kind']) if x['kind'] else 'null'}, {tk}, {k}, {carries})")
            n += 1
    out.append('\n-- ---------- buildings ----------')
    out.append('with r(k, jobs) as (values\n' + ',\n'.join(f"  ({k}, '{j}')" for j, k in recipes.items()) + '\n),')
    out.append('t(tk, terrain) as (values\n' + ',\n'.join(f"  ({k}, {('$$' + v + '$$') if v else 'null'}::text[])" for v, k in terrains.items()) + '\n),')
    out.append('v(code, n, base, store, housing, needs_road, apart, kind, tk, k, carries) as (values\n' + ',\n'.join('  ' + ', '.join(rows[x:x + 2]) for x in range(0, len(rows), 2)) + '\n)')
    out.append("""insert into economy.building_types(code, sort, base, store, housing, kind, wears, terrain, road, needs_road, apart, labour, upkeep, jobs)
  select v.code, (select max(sort) from economy.building_types) + 1 + v.n, v.base, v.store, v.housing, v.kind, true,
    t.terrain, v.carries, v.needs_road, v.apart, economy.minutes(r.jobs::jsonb), 0, r.jobs::jsonb from v join r using (k) join t using (tk);
update economy.building_types b set -- for the pages opened before this change, as in `construction`
  timber = coalesce((select d.qty from economy.needs(b.jobs) d where d.resource = 6), 0), stone = coalesce((select d.qty from economy.needs(b.jobs) d where d.resource = 7), 0)
  where b.code in (select code from v);""".replace('where b.code in (select code from v);', "where b.code in (" + ', '.join(f"'{x['code']}'" for p in ps for x in p['stages']) + ");"))
    if tail: out.append(tail)
    out.append(f"""
do $$ declare v text; begin
  select string_agg(a, '; ') into v from economy.audit() a;
  if v is not null then raise exception '{_file[15:-4]}: %', v; end if;
end $$;""")
    return '\n'.join(out) + '\n', ps, new, jobs


def all_jobs(plan):
    return jobs_of(chosen(plan, [(a, b) for a, b, _f in ALL_PARTS]))


def js(plan, names, specs=()):
    ps = chosen(plan, [(a, b) for a, b, _f in ALL_PARTS])
    data = [[p['kind'], p['article'], p['url'].split('/buildings/')[1], [s['code'] for s in p['stages']]] for p in ps]
    sdata = [[s['code'], s['article'], s['url'].split('/buildings/')[1]] for s in specs]
    fake = [*ps, *[{'stages': [{'jobs': s['jobs']}]} for s in specs]]
    with open(os.path.join(ROOT, 'js', 'almanacbuildings.js'), 'w', encoding='utf-8') as f:
        f.write('// Постройки альманаха в игре (docs/almanac-buildings.md), части по алфавиту; файл пишет tools/enc50/buildings.py — руками не править.\n')
        f.write("// [вид, код статьи справочника (значок), адрес статьи в разделе «Здания», коды стадий]. Названия — js/almanacbuildingsstrings.js. Без DOM.\n")
        f.write("import './almanacbuildingsstrings.js';\n\n")
        f.write('export const ALMANAC_BUILDINGS = ' + json.dumps(data, ensure_ascii=False).replace('"', "'") + ';\n')
        f.write('/** Ключ — код стадии без номера (abbey_church_s2 → abbey_church_s), как их ищет js/goods.js: значок, адрес статьи; адреса статей в игре. */\n')
        f.write('export const ALMANAC_ICONS = Object.fromEntries(ALMANAC_BUILDINGS.map(([k, c]) => [`${k}_s`, c]));\n')
        f.write('export const ALMANAC_ARTICLES = Object.fromEntries(ALMANAC_BUILDINGS.map(([k, , u]) => [`${k}_s`, u]));\n')
        f.write("export const ALMANAC_URLS = ALMANAC_BUILDINGS.map(([, , u]) => `/encyclopedia/buildings/${u}`);\n")
        f.write('/** Рыночная площадь и её стадии альманаха (market2, market3): рынок, купец, торговля. */\n')
        f.write("export const isMarket = (code) => /^market\\d*$/.test(code ?? '');\n")
        f.write('/** Вид постройки по коду стадии: abbey_church_s2 → abbey_church. */\n')
        f.write("export const almanacKind = (code) => (code ?? '').replace(/_s\\d+$/, '');\n")
        roads = [c for p in ps if CARRIES.search(p['title']) for c in [x['code'] for x in p['stages']]]
        f.write('/** Постройки, которые сами дорога (развилки, ворота…): рядом с ними можно то, чему «Нужна дорога». */\n')
        f.write('export const ALMANAC_ROADS = new Set(' + json.dumps(roads).replace('"', "'") + ');\n')
        f.write('/** Новые работы (навык поселенца 50, как у прочих): список навыков в окне поселенца. */\n')
        f.write('export const ALMANAC_JOBS = ' + json.dumps(all_jobs(plan)).replace('"', "'") + ';\n')
        f.write('/** Специализации [код, статья (значок), адрес]: постройка остаётся собой и получает ремесло (places.spec, пятое у места). */\n')
        f.write('export const ALMANAC_SPECS = ' + json.dumps(sdata, ensure_ascii=False).replace('"', "'") + ';\n')
        f.write('export const isSpec = (code) => ALMANAC_SPECS.some(([c]) => c === code);\n')
        f.write('/** Значок и статья специализации по её коду. */\n')
        f.write('export const SPEC_ICONS = Object.fromEntries(ALMANAC_SPECS.map(([k, c]) => [k, c]));\n')
        f.write('export const SPEC_ARTICLES = Object.fromEntries(ALMANAC_SPECS.map(([k, , u]) => [k, u]));\n')
        f.write("export const SPEC_URLS = ALMANAC_SPECS.map(([, , u]) => `/encyclopedia/buildings/${u}`);\n")
        icons = {code: names_code(ru) for code, ru, _ in goods_of(fake)}
        f.write('/** Значки новых товаров — статьи автора. */\n')
        f.write('export const ALMANAC_GOODS = ' + json.dumps({k: v for k, v in icons.items() if v}, ensure_ascii=False).replace('"', "'") + ';\n')
    langs = {'en': {}, 'uk': {}, 'ru': {}}
    for p in ps:
        t = {'ru': p['title'], 'en': names.get(p['title'], {}).get('en', p['title']), 'uk': names.get(p['title'], {}).get('uk', p['title'])}
        for s in p['stages']:
            for lang, pat in (('en', EN_STAGE), ('uk', UK_STAGE), ('ru', RU_STAGE)):
                langs[lang][f"eco.b.{s['code']}"] = t[lang] if len(p['stages']) == 1 else f"{t[lang]}: {pat.format(n=s['n'])}"
    for sp in specs:
        for lang in langs: langs[lang][f"eco.b.{sp['code']}"] = names.get(sp['title'], {}).get(lang, sp['title']) if lang != 'ru' else sp['title']
    for lang, v in (('en', ('Add the craft', '{name}: the craft of this building')), ('uk', ('Додати ремесло', '{name}: ремесло цієї будівлі')), ('ru', ('Добавить ремесло', '{name}: ремесло этой постройки'))):
        langs[lang]['spec.do'], langs[lang]['spec.has'] = v
    for code, ru, (_, kind, *_r) in goods_of(fake):
        t = {'ru': ru, 'en': names.get(ru, {}).get('en', ru), 'uk': names.get(ru, {}).get('uk', ru)}
        for i, lang in enumerate(('en', 'uk', 'ru')):
            langs[lang][f'eco.r.{code}'] = f'{t[lang]}, {UNIT[kind][i]}'
    for ru, code in JOBS.items():
        if code not in all_jobs(plan): continue
        t = {'ru': ru, 'en': names.get(ru, {}).get('en', ru), 'uk': names.get(ru, {}).get('uk', ru)}
        for lang in langs:
            langs[lang][f'eco.job.{code}'] = t[lang]; langs[lang][f'works.trade.{code}'] = t[lang]
    with open(os.path.join(ROOT, 'js', 'almanacbuildingsstrings.js'), 'w', encoding='utf-8') as f:
        f.write('// Названия построек альманаха, их стадий, новых товаров и работ (EN, UK, RU) — из перевода справочника (tools/enc50/tm/names.json).\n')
        f.write('// Файл пишет tools/enc50/buildings.py — руками не править. docs/almanac-buildings.md.\n')
        f.write("import { DICT } from './i18n.js';\n\nexport const ALMANAC_STRINGS = ")
        f.write(json.dumps(langs, ensure_ascii=False, indent=1) + ';\n')
        f.write('for (const [lang, s] of Object.entries(ALMANAC_STRINGS)) Object.assign(DICT[lang], s);\n')


def names_code(ru):
    md = _md()
    m = re.search(r'<a id="(r\d+)"></a>\s*\n+### ' + re.escape(ru) + r' \[', md)
    return m[1] if m and os.path.exists(os.path.join(ROOT, 'enc-img', 'icon', m[1] + '.webp')) else None


_MD = []


def _md():
    if not _MD: _MD.append(E.read_source())
    return _MD[0]


def emit(argv):
    names = H.names(json.load(open(os.path.join(HERE, 'tm', 'names.json'), encoding='utf-8')))
    plan = main([])
    for idx, (_lo, _hi, f) in enumerate(PARTS):
        body, ps, new, jobs = sql(plan, idx)
        with open(os.path.join(ROOT, 'supabase', 'migrations', f), 'w', encoding='utf-8') as fh: fh.write(body)
        print(f'{f}: {len(ps)} построек, {sum(len(p["stages"]) for p in ps)} стадий, {len(new)} новых товаров, {len(jobs)} новых работ, {len(body) // 1024} КБ', file=sys.stderr)
    specs = specialties(plan)
    done = [s for s in specs if s['code'] not in SPEC_LATER]
    body, sps, new, jobs = spec_sql(plan, done)
    _SPEC_HAVE[:] = [g for g, *_ in new]
    later_specs = [s for s in specs if s['code'] in SPEC_LATER and not s['why']]
    # новые товары специализаций после склада — после товаров построек части LATER
    _b, lps, lnew, _j = sql(plan, len(PARTS))
    tail, ls_new = spec_rows(plan, later_specs, [*_SPEC_HAVE, *[g for g, *_ in lnew]])
    lbody, lps, lnew, ljobs = sql(plan, len(PARTS), tail)
    with open(os.path.join(ROOT, 'supabase', 'migrations', LATER_FILE), 'w', encoding='utf-8') as fh: fh.write(lbody)
    fbody, fps, fnew, fjobs = sql(plan, len(PARTS) + 1)
    with open(os.path.join(ROOT, 'supabase', 'migrations', FIELDS_FILE), 'w', encoding='utf-8') as fh: fh.write(fbody)
    print(f'{FIELDS_FILE}: {len(fps)} полей, {len(fnew)} новых товаров, {len(fjobs)} новых работ', file=sys.stderr)
    print(f'{LATER_FILE}: {len(lps)} построек, {sum(len(p["stages"]) for p in lps)} стадий, {len(later_specs)} специализаций, {len(lnew) + len(ls_new)} новых товаров, {len(ljobs)} новых работ, {len(lbody) // 1024} КБ', file=sys.stderr)
    with open(os.path.join(ROOT, 'supabase', 'migrations', SPEC_FILE), 'w', encoding='utf-8') as fh: fh.write(body)
    print(f'{SPEC_FILE}: {len(sps)} специализаций, {len(new)} новых товаров, {len(jobs)} новых работ, {len(body) // 1024} КБ', file=sys.stderr)
    for s in specs:
        if s['why'] or s['lost']: print('  ', s['title'], '; '.join(s['why']), ('без оснований: ' + ' / '.join(s['lost'])) if s['lost'] else '', file=sys.stderr)
    js(plan, names, [s for s in done if not s['why']] + later_specs)




# ---------- специализации (статьи «Специализация постройки»: парусная мастерская, таверна, лавки) ----------
# Постройка остаётся собой (жильё, склад, стадии) и получает ремесло: places.spec. Рецепт — строка «Стоимость / рецепт».
SPEC_FILE = '20270102075804_almanac_specialties.sql'
# «Базовая постройка» альманаха -> виды построек игры (все их стадии); None — такой постройки в игре нет
SPEC_BASES = {'Мастерская': ['workshop'], 'Кузница': ['forge'], 'Водяная мельница': ['watermill'], 'Ветряная мельница': ['windmill'],
              'Перекрёсток': ['crossing'], 'Крыло': ['wing'], 'Перегонка': ['distillery'], 'Хижины': ['hut'], 'Улица': ['street'],
              'Развилка': ['fork', 'east_fork', 'southeast_fork', 'southwest_fork'],
              'Аркады': ['east_arcades', 'west_arcades_with_passage', 'northeast_arcades_with_passage', 'southwest_arcades_with_passage'],
              'Склад': ['warehouse']}
# Специализации, чьё основание пришло позже (склад, LATER): в LATER_FILE, не в SPEC_FILE
SPEC_LATER = {'provision_store_sp', 'materials_depot_sp', 'equipment_depot_sp', 'goods_warehouse_sp'}


def specialties(plan):
    md = _md_applied()
    codes = json.load(open(os.path.join(HERE, 'codes.json'), encoding='utf-8'))
    fam = {}
    for p in plan:
        if not p['why']: fam.setdefault(p['kind'], []).extend(x['code'] for x in p['stages'])
    fam['hut'] = [f'hut{i}' for i in range(1, 7)]
    fam['street'] = sorted(STREETS)
    out = []
    for m in re.finditer(r'<a id="(r\d+)"></a>\s*\n+### (.*?)\n(.*?)(?=\n<a id=|\Z)', md, re.S):
        if 'Специализация постройки' not in m[3] or m[1] not in codes: continue
        plain = re.sub(r'\]\(#r\d+\)', ']', m[3])
        title = re.sub(r'\s*\[.*', '', m[2]).strip()
        rec = re.search(r'Стоимость / рецепт:\*? ?(.*)', plain)
        cond = ' '.join(re.findall(r'Предварительные условия:\*? ?\*?(.*)', plain))
        land = re.search(r'Допустимая местность - ([^.]*)\.', cond)
        names = [x.strip() for x in (re.search(r'Базовая постройка - ([^.]*)\.', cond) or [None, ''])[1].split(' / ') if x.strip()]
        missing = set()
        jobs = C.stage_jobs(rec[1], missing) if rec else []
        bases = [c for n in dict.fromkeys(names) for k in SPEC_BASES.get(n, []) for c in fam.get(k, [])]
        why = []
        if not jobs: why.append('нет рецепта')
        if missing: why.append('нет в игре: ' + ', '.join(sorted(missing)))
        if not bases: why.append('основания нет в игре: ' + ' / '.join(names))
        out.append({'title': title, 'article': m[1], 'kind': slug(m[1], codes), 'code': slug(m[1], codes) + '_sp', 'url': codes[m[1]], 'jobs': jobs,
                    'bases': bases, 'names': names, 'lost': [n for n in names if n not in SPEC_BASES],
                    'terrain': [LAND[k] for k in (land[1].split(' / ') if land else []) if k in LAND] or None, 'why': why})
    return sorted(out, key=lambda a: a['title'].lower().replace('ё', 'е'))


_MDA = []


def _md_applied():
    if not _MDA: _MDA.append(H.apply_source(E.read_source()))
    return _MDA[0]


SPEC_HEAD = """-- Specializations of the almanac (the author, 02.01.2027: «полный и полноценный перенос»; docs/almanac-buildings.md): a building stays
-- itself (its stage, housing and storage) and takes a craft, as «Специализация постройки» of the almanac: the sail loft on a workshop, a tavern
-- on a street. Made by `python3 -I tools/enc50/buildings.py --write`. The recipe is the line «Стоимость / рецепт»; the buildings it may stand on
-- are every stage of the kinds that «Базовая постройка» names and the game has (bases). The crafts themselves (what a sail loft makes) are not
-- in the game yet: the specialization is built, it stands, it is razed with its building.

-- ---------- the mechanic ----------
alter table economy.building_types add column bases text[]; -- a specialization: the buildings it is added to; null: an ordinary building
alter table economy.places add column spec text references economy.building_types(code); -- the specialization of the building, if any
alter table economy.sites drop constraint sites_op_check;
alter table economy.sites add constraint sites_op_check check (op in ('build', 'upgrade', 'repair', 'fell', 'specialize'));

create function pg_temp.patch(f regprocedure, a text, b text) returns void language plpgsql as $$
declare d text := replace(pg_get_functiondef(f), E'\\r\\n', E'\\n');
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'almanac_specialties: % differs at «%»', f, left(a, 60); end if;
  execute replace(d, a, b);
end $$;

-- where: on a building of its bases that has no specialization yet, on its terrain; nothing else
select pg_temp.patch('economy.why(economy.plots, economy.building_types)', $a$  select case
    when g.land = 7 then 'terrain'$a$, $b$  select case
    when b.bases is not null then case
      when not exists (select 1 from economy.places q where q.x = g.x and q.y = g.y and q.type = any (b.bases) and q.site_id is null and q.spec is null) then 'base'
      when b.terrain is not null and g.terrain is not null and not g.terrain && b.terrain then 'terrain' end
    when g.land = 7 then 'terrain'$b$);
select pg_temp.patch('economy.spots(bigint)', $a$    if b.base is not null then$a$, $b$    if b.bases is not null then
      select array_agg(f order by private.cell_distance(s.x, s.y, f.x, f.y), f.y, f.x) into v_some from economy.plots f
       where f.settlement_id = p_id and exists (select 1 from economy.places q where q.x = f.x and q.y = f.y and q.type = any (b.bases));
    elsif b.base is not null then$b$);
-- build: a specialization is added to the building of the hex, which stands and serves meanwhile
select pg_temp.patch('public.economy_do(bigint, text, jsonb, uuid)', $a$(v_place.id is not null and v_place.type is distinct from b.base)$a$,
  $b$(v_place.id is not null and v_place.type is distinct from b.base and not v_place.type = any (coalesce(b.bases, '{}')))$b$);
select pg_temp.patch('public.economy_do(bigint, text, jsonb, uuid)', $a$v_op := case when v_place.id is null then 'build' else 'upgrade' end;$a$,
  $b$v_op := case when v_place.id is null then 'build' when b.bases is not null then 'specialize' else 'upgrade' end;$b$);
-- razed with its building
select pg_temp.patch('public.economy_do(bigint, text, jsonb, uuid)', $a$    update economy.works set count = count - 1, crew = least(crew, (count - 1) * b.workers) where settlement_id = p_id and type = b.code and count > 0;
$a$, $b$    update economy.works set count = count - 1, crew = least(crew, (count - 1) * b.workers) where settlement_id = p_id and type = b.code and count > 0;
    if v_place.spec is not null then update economy.works set count = count - 1, crew = 0 where settlement_id = p_id and type = v_place.spec and count > 0; end if;
$b$);
-- over: the building takes the specialization; its works are added to what it was made of
select pg_temp.patch('economy.finish(bigint)', $a$  if s.op = 'repair' then$a$, $b$  if s.op = 'specialize' then
    update economy.places set spec = s.type, site_id = null, made = made || v_made where id = q.id;
  elsif s.op = 'repair' then$b$);
select pg_temp.patch('economy.sync(bigint)', $a$        if v_site.was is not null then$a$, $b$        if v_site.was is not null and v_site.op <> 'specialize' then$b$);
-- the audit counts the specializations as buildings
select pg_temp.patch('economy.audit()', $a$where q.site_id is null or s.was is not null group by 1, 2) p$a$,
  $b$where q.site_id is null or s.was is not null group by 1, 2
      union all select q.settlement_id, q.spec, count(*) from economy.places q where q.spec is not null group by 1, 2) p$b$);
-- the page: the specialization is the fifth of a place
select pg_temp.patch('economy.page(bigint, boolean)', $a$jsonb_build_array(q.x, q.y, q.type, q.site_id)$a$, $b$jsonb_build_array(q.x, q.y, q.type, q.site_id, q.spec)$b$);
"""


def spec_sql(plan, specs):
    ps = [s for s in specs if not s['why']]
    parts_ps = chosen(plan, [(a, b) for a, b, _f in PARTS])
    have = {g for g, *_ in goods_of(parts_ps)}
    fake = [{'stages': [{'jobs': s['jobs']}]} for s in ps]
    new = [x for x in goods_of(fake) if x[0] not in have]
    jobs = [x for x in jobs_of(fake) if x not in jobs_of(parts_ps)]
    out = [SPEC_HEAD]
    if new:
        first = FIRST_ID + len(have)
        out.append('-- ---------- goods ----------\ninsert into economy.resources(id, code, price, bulk, spoil, food, vol, step, stores) values')
        rows = [(f"  ({first + i}, '{code}', {round(price * 1000000)}, {bulk}, 0, false, {max(1, round(vol * 1000000))}, {1000 if kind == 'pc' else 1}, '{{general}}')", f" -- {ru}: {price} за {UNIT[kind][2]}")
                for i, (code, ru, (_, kind, price, vol, bulk, *_s)) in enumerate(new)]
        out.append('\n'.join(r + (';' if i == len(rows) - 1 else ',') + c for i, (r, c) in enumerate(rows)))
    if jobs:
        every = ['surveying', 'earthworks', 'carpentry', 'cladding', 'joinery', 'masonry', 'felling', 'roofing', 'parquet', 'glazing', 'furnishing', *jobs_of([*parts_ps, *fake])]
        out.append('\n-- New works: ' + ', '.join(jobs) + '. Every lord can them (50).')
        out.append("alter table economy.units alter column skills set default '{" + ','.join(f'"{j}":50' for j in every) + "}';")
        out.append("update economy.units set skills = skills || '{" + ','.join(f'"{j}":50' for j in jobs) + f"}}' where not skills ? '{jobs[0]}';")
    recipes, terrains, rows = {}, {}, []
    for n, s in enumerate(ps):
        t = '{' + ','.join(s['terrain']) + '}' if s['terrain'] else None
        tk = terrains.setdefault(t, len(terrains) + 1)
        k = recipes.setdefault(json.dumps(s['jobs'], ensure_ascii=False, separators=(',', ':')), len(recipes) + 1)
        rows.append(f"('{s['code']}', {n}, '{{{','.join(s['bases'])}}}', {tk}, {k})")
    out.append('\n-- ---------- specializations ----------')
    out.append('with r(k, jobs) as (values\n' + ',\n'.join(f"  ({k}, '{j}')" for j, k in recipes.items()) + '\n),')
    out.append('t(tk, terrain) as (values\n' + ',\n'.join(f"  ({k}, {('$$' + v + '$$') if v else 'null'}::text[])" for v, k in terrains.items()) + '\n),')
    out.append('v(code, n, bases, tk, k) as (values\n' + ',\n'.join('  ' + r for r in rows) + '\n)')
    out.append("""insert into economy.building_types(code, sort, bases, store, housing, wears, terrain, labour, upkeep, jobs)
  select v.code, (select max(sort) from economy.building_types) + 1 + v.n, v.bases::text[], 0, 0, false, t.terrain, economy.minutes(r.jobs::jsonb), 0, r.jobs::jsonb
    from v join r using (k) join t using (tk);

do $$ declare v text; begin
  select string_agg(a, '; ') into v from economy.audit() a;
  if v is not null then raise exception 'almanac_specialties: %', v; end if;
end $$;""")
    return '\n'.join(out) + '\n', ps, new, jobs




def spec_rows(plan, specs, have):
    """Строки специализаций для LATER_FILE (механика уже есть): новые товары после have и постройки; (текст, новые товары)."""
    fake = [{'stages': [{'jobs': s['jobs']}]} for s in specs]
    have = set(have) | {g for g, *_ in goods_of(chosen(plan, [(a, b) for a, b, _f in ALL_PARTS]))}
    new = [x for x in goods_of(fake) if x[0] not in have]
    if not specs: return '', new
    out = []
    if new:
        first = FIRST_ID + len(have)
        out.append('-- ---------- goods of the specializations ----------\ninsert into economy.resources(id, code, price, bulk, spoil, food, vol, step, stores) values')
        rows = [(f"  ({first + i}, '{code}', {round(price * 1000000)}, {bulk}, 0, false, {max(1, round(vol * 1000000))}, {1000 if kind == 'pc' else 1}, '{{general}}')", f" -- {ru}: {price} за {UNIT[kind][2]}")
                for i, (code, ru, (_, kind, price, vol, bulk, *_s)) in enumerate(new)]
        out.append('\n'.join(r + (';' if i == len(rows) - 1 else ',') + c for i, (r, c) in enumerate(rows)))
    recipes, terrains, rows = {}, {}, []
    for n, s in enumerate(specs):
        t = '{' + ','.join(s['terrain']) + '}' if s['terrain'] else None
        tk = terrains.setdefault(t, len(terrains) + 1)
        k = recipes.setdefault(json.dumps(s['jobs'], ensure_ascii=False, separators=(',', ':')), len(recipes) + 1)
        rows.append(f"('{s['code']}', {n}, '{{{','.join(s['bases'])}}}', {tk}, {k})")
    out.append('\n-- ---------- specializations of the warehouse ----------')
    out.append('with r(k, jobs) as (values\n' + ',\n'.join(f"  ({k}, '{j}')" for j, k in recipes.items()) + '\n),')
    out.append('t(tk, terrain) as (values\n' + ',\n'.join(f"  ({k}, {('$$' + v + '$$') if v else 'null'}::text[])" for v, k in terrains.items()) + '\n),')
    out.append('v(code, n, bases, tk, k) as (values\n' + ',\n'.join('  ' + r for r in rows) + '\n)')
    out.append("""insert into economy.building_types(code, sort, bases, store, housing, wears, terrain, labour, upkeep, jobs)
  select v.code, (select max(sort) from economy.building_types) + 1 + v.n, v.bases::text[], 0, 0, false, t.terrain, economy.minutes(r.jobs::jsonb), 0, r.jobs::jsonb
    from v join r using (k) join t using (tk);""")
    return '\n'.join(out), new


if __name__ == '__main__' and sys.argv[1:] == ['--write']:
    emit(sys.argv[1:])
