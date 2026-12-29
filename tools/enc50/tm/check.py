#!/usr/bin/env python3
"""Проверка перевода: python3 -I check.py in/chunk_XX.json out/chunk_XX.en.json out/chunk_XX.uk.json"""
import json, re, sys
src = json.load(open(sys.argv[1]))
ph = lambda s: sorted(re.findall(r'⟦[A-Z#]+\d+⟧', s))
links = lambda s: sorted(re.findall(r'\]\(#[A-Za-z0-9]+\)', s))
bad = 0
for path, lang in ((sys.argv[2], 'en'), (sys.argv[3], 'uk')):
    try:
        out = json.load(open(path))
    except Exception as e:
        print(path, 'НЕ ЧИТАЕТСЯ:', e); bad += 1; continue
    for k, v in src.items():
        t = out.get(k)
        if not isinstance(t, str) or not t.strip():
            print(lang, k, 'нет перевода'); bad += 1; continue
        if ph(t) != ph(v['ru']):
            print(lang, k, 'метки не совпадают', ph(v['ru']), '->', ph(t)); bad += 1
        if links(t) != links(v['ru']):
            print(lang, k, 'ссылки (#id) не совпадают'); bad += 1
        if lang == 'en' and re.search('[А-Яа-яЁёІіЇїЄєҐґ]', re.sub(r'⟦[^⟧]*⟧', '', t)):
            print(lang, k, 'кириллица в английском:', t[:120]); bad += 1
        if lang == 'uk' and re.search('[ЫыЭэЪъЁё]', t):
            print(lang, k, 'русские буквы в украинском:', t[:120]); bad += 1
    extra = set(out) - set(src)
    if extra: print(lang, 'лишние ключи', list(extra)[:5]); bad += 1
print('ОШИБОК:', bad, 'из', len(src))
