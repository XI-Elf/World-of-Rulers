#!/usr/bin/env python3
"""Фрагменты для перевода: python3 -I tools/enc50/make_segments.py <папка>
Пишет <папка>/segments.json (шаблон -> сколько раз и где встречается), <папка>/names.json (названия статей),
<папка>/labels.json (подписи полей). Уже переведённое (tm/en.json, tm/uk.json) помечается."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import enc50 as E

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
arts, extra = E.parse(E.read_source())
excluded = {a['id'] for a in arts if E.is_god_article(a)}
keep = [a for a in arts if a['id'] not in excluded]
names = E.Names(keep)
titles = {a['id']: E.full_title(a) for a in keep}
for a in keep: titles.setdefault(a['id'], a['title'])

segs, labels = {}, {}

def add(text, ctx):
    for s in E.sentences(text):
        tpl, _ = E.normalize(s, names, titles)
        e = segs.setdefault(tpl, {'n': 0, 'ctx': ctx})
        e['n'] += 1

for a in keep:
    for b in a['blocks']:
        if b['t'] == 'f':
            if b['k'] == 'Культы': continue
            labels[b['k']] = labels.get(b['k'], 0) + 1
        v = E.drop_gods(b['v'], excluded)
        if v: add(v, a['h'])
for blk in extra['legend']:
    labels[blk['h']] = 1
    for ln in blk['lines']: add(ln, 'Условные обозначения')
for ln in extra['stats_intro'] + extra.get('skills_intro', []): add(ln, '5.1 Характеристики и навыки')
for st in extra['stats']:
    for ln in st['lines']: add(ln, st['title'])
for row in extra['skills_table']: add(row[2], 'Таблица навыков: ' + row[0])

nm = {}
for a in keep:
    nm.setdefault(a['title'], {'en': a['en'], 'cat': a['cat']})
    if a['en'] and not nm[a['title']]['en']: nm[a['title']]['en'] = a['en']
    if a['suffix']: nm.setdefault(a['suffix'], {'en': None, 'cat': 'суффикс названия'})
for st in extra['stats']: nm.setdefault(st['title'], {'en': None, 'cat': 'Характеристика ' + st['code']})

json.dump(segs, open(f'{out}/segments.json', 'w'), ensure_ascii=False, indent=0)
json.dump(nm, open(f'{out}/names.json', 'w'), ensure_ascii=False, indent=0)
json.dump(labels, open(f'{out}/labels.json', 'w'), ensure_ascii=False, indent=0)
print('articles', len(arts), 'excluded', len(excluded), sorted(excluded, key=lambda x: int(x[1:]) if x[1:].isdigit() else 0))
print('segments', len(segs), 'chars', sum(len(k) for k in segs), 'names', len(nm), 'labels', len(labels))
