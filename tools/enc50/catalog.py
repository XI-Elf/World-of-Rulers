#!/usr/bin/env python3
"""Рецепты построек игры прямо из альманаха автора (автор, 02.01.2027: «По стройкам у тебя все данные есть… Просто возьми их и обработай»).

python3 -I tools/enc50/catalog.py <код статьи> … печатает (с --sql вид=код … — строки для миграции) строки VALUES для economy.building_types: по строке на каждую стадию статьи
(«Вариант N»), с работами, материалами и заменами в единицах игры. Текст — тот же, что в энциклопедии (hexgrid.apply_source, в том
числе streets.py). Чего нет в игре, печатается в stderr и в рецепт не входит; необязательное — в `extra`. Правила перевода единиц —
docs/streets.md, раздел «Из альманаха в игру».
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import enc50 as E  # noqa: E402
import hexgrid as H  # noqa: E402

JOBS = {'Землемерие': 'surveying', 'Земляные работы': 'earthworks', 'Плотницкое дело': 'carpentry', 'Облицовка': 'cladding', 'Столярное дело': 'joinery',
        'Кладка': 'masonry', 'Кровельные работы': 'roofing', 'Укладка паркета': 'parquet', 'Остекление': 'glazing', 'Меблировка': 'furnishing'}
STONE = {'Кирпичи', 'Известняк', 'Гранит', 'Песчаник', 'Базальт', 'Мрамор'}
# товар игры и единица: 'm3' — кубический инь, тысячная — литр; 't' — тонна, тысячная — кг; 'pc' — штука; 'l' — литр
GOODS = {'Песок': ('sand', 't'), 'Известь': ('lime', 't'), 'Глина': ('clay', 't'), 'Свинец': ('lead', 't'), 'Гвозди': ('nails', 'pc'), 'Стекло': ('glass', 'pc'),
         'Льняное масло': ('linseed', 'l'), 'Воск': ('wax', 'l'), 'Столы': ('tables', 'pc'), 'Стулья': ('chairs', 'pc'), 'Кровати': ('beds', 'pc'),
         'Черепица': ('tiles', 'sq'), 'Кровельный сланец': ('slate', 'sq')}
# что делают или добывают в игре: это берётся главным, если альманах даёт выбор (остальное — замена, если число то же)
MADE = ['timber', 'stone', 'sand', 'lime', 'clay', 'nails']
SQ = 56  # тысячных м³ древесины на кв. инь обшивки, кровли, паркета: 7 м³ на 125 (допущение амбара, docs/construction.md)
SHEET_KG = {'Свинец': 22.7, 'Медь': 9.0}  # лист свинца 2 мм, меди 1 мм: кг на кв. инь
WOOD_KG = 600  # кг в м³ древесины, если альманах меряет её килограммами (столярная древесина вместо свинца при остеклении)


def good(name, amount):
    """-> (код, тысячные) или None: название альманаха и «8 куб. иней», «750 кг», «>18 т», «40 кв. иней», «1 л», «50»."""
    m = re.match(r'[>≥]?\s*([\d.,]+)\s*(.*)$', amount.strip())
    if not m: return None
    n, unit = float(m[1].replace(',', '.')), m[2].strip()
    if name in STONE and unit.startswith('куб'): return 'stone', round(n * 1000)
    if 'древесина' in name.lower():
        if unit.startswith('куб'): return 'timber', round(n * 1000)
        if unit.startswith('кв'): return 'timber', round(n * SQ)
        if unit == 'кг': return 'timber', max(1, round(n * 1000 / WOOD_KG))
        return None
    if name not in GOODS: return None
    code, kind = GOODS[name]
    if kind == 't':
        if unit.startswith('кв') and name in SHEET_KG: return code, round(n * SHEET_KG[name])  # листы металла: кг на кв. инь
        return (code, round(n * (1000 if unit == 'т' else 1))) if unit.rstrip('.') in ('т', 'кг') else None
    if kind == 'len': return (code, round(n * 1000)) if unit.startswith('ин') or unit == '' else None  # «Ткань 100» — тоже ини
    if kind == 'kg1': return (code, round(n * 1000)) if unit == 'кг' else None  # товар игры, единица — кг
    if kind == 'kg':  # килограмм, тысячная — грамм; унция — тройская, 31,1 г; литр семян — 0,7 кг
        k = {'кг': 1000, 'т': 1000000, 'унц': 31.1, 'л': 700}.get(unit.rstrip('.'))
        return (code, round(n * k)) if k else None
    if kind == 'l': return (code, round(n * 1000)) if unit == 'л' else None
    if kind == 'sq': return (code, round(n * 1000)) if unit.startswith('кв') else None
    return code, round(n * 1000)


def stage_jobs(text, missing):
    jobs = []
    for m in re.finditer(r'\[([^\]]+)\] x(\d+)(?:: (.*?))?(?=\. (?:\[|Перевозка|Основание|Распиловка|Обработка)|\.?$)', text):
        if m[1] not in JOBS: missing.add(f'работа {m[1]}'); continue
        j = {'job': JOBS[m[1]], 'n': int(m[2]), 'need': {}}
        alt, extra = {}, []
        for part in re.split(r', (?=[А-ЯЁ>])', m[3] or ''):
            opt = 'необязательно' in part
            p = re.sub(r'\s*\((?:основной ингредиент|необязательно)\)', '', part).strip(' .')
            mm = re.match(r'(.*?)\s+([>≥]?\s*[\d.,]+.*)$', p)
            if not mm: continue
            got = [g for g in (good(n.strip(), mm[2]) for n in mm[1].split(' / ')) if g]
            got = [g for i, g in enumerate(got) if g[0] not in [x[0] for x in got[:i]]]
            if not got:
                if not opt: missing.add(mm[1])
                continue
            if opt:
                extra += [g[0] for g in got if g[0] not in extra]; continue
            got.sort(key=lambda g: MADE.index(g[0]) if g[0] in MADE else 99)
            (code, q), rest = got[0], [g for g in got[1:] if g[1] == got[0][1] and g[0] != 'wax']  # замена — тем же числом тысячных; воска в игре нет
            j['need'][code] = j['need'].get(code, 0) + q
            if rest: alt[code] = [g[0] for g in rest]
        if 'timber' in j['need'] and 'timber' not in alt: alt['timber'] = ['birch_timber', 'pine_timber']  # любая древесина: и берёзовая, и сосновая
        if alt: j['alt'] = alt
        extra = [e for e in extra if e == 'wax']  # необязательное, чего в игре нет: страница называет его (goods.wax); льняное масло с миграции streets — товар
        if extra: j['extra'] = extra
        jobs.append(j)
    return jobs


def stages(md, code):
    start = md.index(f'<a id="{code}"></a>'); part = md[start:md.index('<a id=', start + 10)]
    part = re.sub(r'\]\(#r\d+\)', ']', part)
    out, missing = [], set()
    for m in re.finditer(r'\* \*\*Вариант (\d+) \[(.*?)\]\*\* - (.*)', part):
        s = m[3]
        num = lambda r: int((re.search(r, s) or [0, 0])[1])
        out.append({'n': int(m[1]), 'en': m[2], 'store': num(r'склад (\d+) куб'), 'housing': num(r'жильё (\d+) жител'), 'jobs': stage_jobs(s, missing)})
    if not out and '**Стадии и варианты**' in part:  # стадии по названиям, без «Вариант N» (склад: малый, средний, большой); по порядку
        for i, m in enumerate(re.finditer(r'\* \*\*([^*\[\]]+?) \[(.*?)\]\*\* - (.*)', part.split('**Стадии и варианты**', 1)[1]), 1):
            s = m[3]
            num = lambda r: int((re.search(r, s) or [0, 0])[1])
            out.append({'n': i, 'en': m[2], 'ru': m[1], 'store': num(r'склад (\d+) куб'), 'housing': num(r'жильё (\d+) жител'), 'jobs': stage_jobs(s, missing),
                        'base_ru': (re.search(r'Основание - ([^.]*)\.', s) or [None, None])[1]})
    return out, missing


def sql(pairs):  # noqa: C901
    """Две части миграции: r(k, jobs) — разные рецепты стадий, v(code, n, base, store, housing, needs_road, k) — стадии; kind=статья …:
    стадии — kind1, kind2…; основание — прежняя стадия. Одинаковые рецепты (у улиц их всего шесть) пишутся один раз."""
    md, recipes, rows, i = H.apply_source(E.read_source()), {}, [], 0
    for pair in pairs:
        kind, c = pair.split('=')
        st, missing = stages(md, c)
        if missing: raise SystemExit(f'{c}: в игре нет {", ".join(sorted(missing))}: рецепт был бы легче альманаха')
        start = md.index(f'<a id="{c}"></a>'); cond = ' '.join(re.findall(r'Предварительные условия:\*? ?\*?(.*)', md[start:md.index('<a id=', start + 10)]))
        for s in st:
            j = json.dumps(s['jobs'], ensure_ascii=False, separators=(',', ':'))
            k = recipes.setdefault(j, len(recipes) + 1)
            base = 'null' if s['n'] == 1 else f"'{kind}{s['n'] - 1}'"
            road = 'true' if s['n'] == 1 and 'Нужна дорога' in cond else 'false'
            rows.append(f"('{kind}{s['n']}', {i}, {base}, {s['store']}, {s['housing']}, {road}, {k})")
            i += 1
    print('r(k, jobs) as (values\n' + ',\n'.join(f"  ({k}, '{j}')" for j, k in recipes.items()) + '\n),')
    print('v(code, n, base, store, housing, needs_road, k) as (values\n' + ',\n'.join('  ' + ', '.join(rows[x:x + 3]) for x in range(0, len(rows), 3)) + '\n)')


def main(codes):
    if codes and codes[0] == '--sql': return sql(codes[1:])
    md = H.apply_source(E.read_source())
    for c in codes:
        st, missing = stages(md, c)
        if missing: print(f'{c}: не в игре — {", ".join(sorted(missing))}', file=sys.stderr)
        for s in st:
            print(json.dumps({'article': c, **s}, ensure_ascii=False))


if __name__ == '__main__':
    main(sys.argv[1:])
