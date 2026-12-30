#!/usr/bin/env python3
import json, re, sys
src = json.load(open(sys.argv[1])); bad = 0
try:
    out = json.load(open(sys.argv[2]))
except Exception as e:
    print('НЕ ЧИТАЕТСЯ', e); sys.exit(1)
for k, v in src.items():
    t = out.get(k)
    if not isinstance(t, dict) or not t.get('en') or not t.get('uk'):
        print(k, 'нет перевода'); bad += 1; continue
    if v['en'] and t['en'] != v['en']:
        print(k, 'en изменён'); bad += 1
    if re.search('[А-Яа-яЁёІіЇїЄєҐґ]', t['en']):
        print(k, 'кириллица в en'); bad += 1
    if re.search('[ЫыЭэЪъЁё]', t['uk']):
        print(k, 'русские буквы в uk', t['uk']); bad += 1
print('ОШИБОК:', bad, 'из', len(src))
