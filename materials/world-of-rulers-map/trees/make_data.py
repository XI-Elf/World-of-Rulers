# Характеристики пород для World of Rulers из энциклопедии Lands of Lords (снято 22.12.2026, lol_raw/*.json).
# Запуск: python3 make_data.py -> data/<порода>_data.json
# Правила (ТЗ автора, раздел 7): названия — под системы WoR; механики, которых в игре нет, не включаются в игру:
# они лежат как исходные данные с "in_game": false. Неясное — null и вопрос в "open_questions", без выдумок.
import json
import os
import re
from trees_text import NAMES, DESC, GROUP, STAGE_NAMES, RES, WOOD, SKILLS
from atlas_prompts import ORDER

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'lol_raw')
OUT = os.path.join(HERE, 'data')

# Поверхности WoR (js/terrain/hexstore.js SURFACES и SHORE): plain, meadow, steppe, marsh, sand, rock, drybed,
# granite, basalt, limestone, sandstone, marble, clay; побережье coast, берег bank.
GROUND_WOR = {'Plain': 'plain', 'Meadow': 'meadow', 'Marsh': 'marsh', 'Bank': 'bank', 'Clayey Soil': 'clay'}
GROUND_HINT = {
    'Chalky Soil': 'возможно limestone, но в WoR известняк — горы, а не почва',
    'Limey Plateau': 'возможно limestone (горы)',
    'Silt': 'возможно bank (речной ил у берега)',
    'Bushland': 'кустарник: в WoR есть запасная текстура scrub, на карте её нет',
    'Shrubland': 'кустарник: в WoR есть запасная текстура scrub, на карте её нет',
    'Tundra': 'в WoR нет',
    'Schist': 'в WoR нет',
    'Slate': 'в WoR нет (сланец есть только в цветах геологии)',
}
# Ресурсы, которые уже есть в WoR (js/mapview.js RESOURCE_COLORS).
WOR_RESOURCES = {'Peat': 'peat', 'Guano': 'guano'}
BIOME_KEYS = {'taïga': 'taiga'}

UNIT = {'m³': 'm3', 'kg': 'kg', 'l': 'l'}


def slug(s):
    return re.sub(r'[^a-z0-9]+', '_', s.lower()).strip('_')


def res_entry(name, tree_key, d):
    is_wood = name not in RES  # всё, чего нет в словаре RES, — древесина породы (Oak, Apple Wood, Lime Wood ...)
    if name in RES:
        key, names = WOR_RESOURCES.get(name, slug(name)), RES[name]
    elif is_wood:
        key, names = f'{tree_key}_wood', WOOD[tree_key]
    else:
        key, names = slug(name), (name, None, None)
    return {'key': key, 'lol': name, 'names': {'en': names[0], 'uk': names[1], 'ru': names[2]},
            'in_game': name in WOR_RESOURCES}


def build(key):
    d = json.load(open(os.path.join(RAW, f'{key}.json')))
    group = next(g for g, ks in GROUP.items() if key in ks)
    q = []
    lol_stages = d['stages']
    if len(lol_stages) < 6:
        q.append(f'В Lands of Lords у породы {len(lol_stages)} стадии/стадий ('
                 + ', '.join(s['lol_name'] for s in lol_stages)
                 + '); по ТЗ WoR их 6 + мёртвая. Значения стадий, которых там нет, оставлены пустыми (null) — задать при балансе.')
    if key == 'hazel':
        q.append('У лещины в Lands of Lords нет стадии Medium: их Mature = наши «Средние» по значениям (240), их Old = наши «Зрелые» (280). Так и сопоставлено.')
    if d['growth_biomes'] is None:
        q.append('На странице нет модификаторов роста по биомам (только температура). Неясно: штрафа нет или данных нет.')
    if key == 'willow':
        q.append('У ивы в Lands of Lords нет древесины: она даёт и сажается лозой (Wicker).')
    q.append('Мёртвая стадия (7) — решение WoR, в Lands of Lords её нет: прочность, защита и бонусы не заданы.')

    # Сопоставление стадий: по порядку; у лещины 3-я и 4-я стадии LoL идут в наши 3 и 4 по значениям — это тот же порядок.
    stages = []
    for i, (skey, en, uk, ru) in enumerate(STAGE_NAMES):
        src = lol_stages[i] if (i < len(lol_stages) and skey != 'dead') else None
        e = {'n': i + 1, 'key': skey, 'names': {'en': en, 'uk': uk, 'ru': ru}, 'lol_stage': src['lol_name'] if src else None,
             'resistance': src['resistance'] if src else None, 'defense': None, 'skills': None,
             'simultaneous_actions': src['simultaneous_actions'] if src else None}
        if src and src['defense']:
            m, p, mi, ex = src['defense']
            e['defense'] = {'melee': m, 'polearms': p, 'missiles': mi, 'explosions': ex, 'from_outside': src['defense_outside']}
        if src:
            e['skills'] = {SKILLS[k][0]: v for k, v in src['skills'].items()} if src['skills'] else {}
        stages.append(e)

    grounds = d['ground_types']
    wor = sorted({GROUND_WOR[g] for g in grounds if g in GROUND_WOR})
    unmapped = [g for g in grounds if g not in GROUND_WOR and not g.endswith('Deposit')]
    deposits = [g for g in grounds if g.endswith('Deposit')]

    lifespans = {s['lifespan'] for s in lol_stages}
    out = {
        'id': key,
        'group': group,
        'names': dict(zip(('en', 'uk', 'ru'), NAMES[key])),
        'description': dict(zip(('en', 'uk', 'ru'), DESC[key])),
        'description_status': 'черновик WoR, написан заново (не текст Lands of Lords)',
        'source': {'name': 'Lands of Lords', 'url': d['url'], 'lol_name': d['lol_name'], 'checked': '2026-12-22'},
        'climate': {'min_c': d['temp_min_c'], 'max_c': d['temp_max_c'], 'optimal_c': None,
                    'note': 'Оптимальная температура в Lands of Lords не указана.'},
        'growth': {'in_game': False, 'lifespan': lifespans.pop() if len(lifespans) == 1 else None,
                   'biome_modifiers_pct': {BIOME_KEYS.get(b, b): v for b, v in (d['growth_biomes'] or {}).items()} or None,
                   'note': 'Скорость роста в Lands of Lords задана поправками по биомам; биомов в WoR пока нет. '
                           'Lifespan — как на странице, единица (дни/годы) там не названа.'},
        'terrain': {'wor_surfaces': wor, 'lol_ground_types': grounds,
                    'unmapped': {g: GROUND_HINT.get(g, 'в WoR нет') for g in unmapped},
                    'lol_deposits': deposits,
                    'note': 'В WoR руда — слой поверх поверхности, а не тип почвы, поэтому месторождения из списка LoL не переносятся.'},
        'planting': {'in_game': False, 'built_from': d['planting'].get('built_from'),
                     'skill': {'key': 'plantation', 'amount': d['planting']['skill_amount']},
                     'resources': [dict(res_entry(r['name'], key, d), amount=r['amount'], unit=UNIT.get(r['unit'], r['unit']),
                                        role=r['role']) for r in d['planting']['resources']]},
        'production': {'in_game': False, 'resources': [res_entry(r, key, d) for r in d['production']]},
        'training': {'in_game': False, 'lol_units': d['training']},
        'compatibility': {'in_game': False, 'lol': d['compatibility']},
        'stages': stages,
        'open_questions': q,
    }
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    for key in ORDER:
        j = build(key)
        with open(os.path.join(OUT, f'{key}_data.json'), 'w') as f:
            json.dump(j, f, ensure_ascii=False, indent=1)
    print(len(ORDER), 'files in', OUT)


if __name__ == '__main__':
    main()
