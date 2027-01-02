#!/usr/bin/env python3
"""Камень по видам (автор, 02.01.2027: «Какой камень. У нас нет такого ресурса. У нас гранит, базальт, известняк, песчаник, кирпичи, мрамор»).

Прежде рецепты из альманаха сводили «Кирпичи / Известняк / Гранит / Песчаник / Базальт / Мрамор 8 куб. иней» к одному товару stone.
Здесь тот же разбор (catalog.stage_jobs), но каждый камень — свой товар: главный — первый в строке альманаха, остальные — замена тем же
количеством (alt); где строка допускает гранит, главный — он (прежний общий камень стал гранитом, им и строили). python3 -I tools/enc50/stones.py печатает JSON: код постройки -> [[номер работы, главный, [замены]], …] — по нему
строится миграция *_stones.sql (docs/stones.md): `python3 -I tools/enc50/stones.py --write` (построек, что есть в базе: список — SQL_CODES).
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import catalog as C  # noqa: E402

# название в альманахе -> товар игры
CODES = {'Кирпичи': 'bricks', 'Известняк': 'limestone', 'Гранит': 'granite', 'Песчаник': 'sandstone', 'Базальт': 'basalt', 'Мрамор': 'marble'}
FILE = '20270102151345_stones.sql'
STREETS = 'street_ew=r735 street_enw=r736 street_esw=r737 street_wne=r738 street_wse=r739 street_nese=r740 street_nesw=r742 street_nwse=r743 street_nwsw=r745'

_good = C.good


def good(name, amount):
    g = _good(name, amount)
    return (CODES[name], g[1]) if g and g[0] == 'stone' else g


def stones(jobs):
    """-> [[номер работы, {камень: тысячные}, {камень: [замены]}], …] для работ с камнем (в одной работе их может быть два: известняк и мрамор)."""
    out = []
    for i, j in enumerate(jobs):
        need = {k: q for k, q in j['need'].items() if k in CODES.values()}
        alt = {k: a for k, a in (j.get('alt') or {}).items() if k in need}
        for k in list(need):  # гранит главным, где альманах его допускает: прежний камень стал гранитом, у поселенцев его 100 м³
            opts = [k, *alt.get(k, [])]
            if 'granite' in opts and k != 'granite' and 'granite' not in need:
                q = need.pop(k); alt.pop(k, None); need['granite'] = q
                alt['granite'] = [o for o in opts if o != 'granite']
        if need: out.append([i, need, alt])
    return out


def main():
    C.good = good
    import buildings as B  # noqa: E402  (после подмены: buildings зовёт C.stage_jobs)
    plan = B.main([])
    res = {}
    for p in plan:
        if p['why'] and not p['stages']: continue
        for x in p['stages']:
            s = stones(x['jobs'])
            if s: res[x['code']] = s
    for s in B.specialties(plan):
        t = stones(s['jobs'])
        if t: res[s['code']] = t
    md = B.H.apply_source(B.E.read_source())
    for pair in STREETS.split():
        kind, c = pair.split('=')
        for st in C.stages(md, c)[0]:
            t = stones(st['jobs'])
            if t: res[f'{kind}{st["n"]}'] = t
    return res


# Каменные сваи (миграция stilts): альманаха у них нет; камень — как у кладки из природного камня в альманахе (без кирпича: сваи каменные)
OWN = {'stone_stilts_s1': [[2, {'granite': 8000}, {'granite': ['limestone', 'sandstone', 'basalt', 'marble']}]]}
# Новые товары: как прежний камень (он становится гранитом), значок — статья энциклопедии
NEW = [(96, 'bricks', 'r89'), (97, 'limestone', 'r77'), (98, 'sandstone', 'r155'), (99, 'basalt', 'r7'), (100, 'marble', 'r137')]
ICON = {'granite': 'r28', **{c: r for _, c, r in NEW}}

HEAD = """-- Stone by its kind (the author, 02.01.2027: «Какой камень. У нас нет такого ресурса. У нас гранит, базальт, известняк, песчаник, кирпичи,
-- мрамор»; docs/stones.md). The almanac names the stone of every masonry: «Кирпичи / Известняк / Гранит / Песчаник / Базальт / Мрамор 8 куб.
-- иней»; the parts before this one made it one good, stone. Now each is a good: the first of the almanac's line is what the work needs, the
-- others replace it in the same amount (alt), as lime and clay; where the line allows granite, granite is the first (the old stone is granite,
-- every building took it so far). Made by `python3 -I tools/enc50/stones.py --write`.
-- The old stone becomes granite (its id, price, stocks, the merchant's offers and the settlers' 100 m³): granite is taken by the most works
-- of the almanac, so nothing of a stock is lost. The new goods have the old stone's price, bulk and storage (an assumption, as before).
"""


def sql(res, codes):
    rows = [(c, i, k, q, a.get(k, [])) for c in sorted(codes) for i, n, a in (OWN.get(c) or res[c]) for k, q in n.items()]
    kinds = {}  # списки замен: коротко, буквой
    for *_r, a in rows: kinds.setdefault(json.dumps(a, separators=(',', ':')), chr(ord('a') + len(kinds)))
    alts = ',\n'.join(f"  ('{k}', '{j}'::jsonb)" for j, k in kinds.items())
    vals = ',\n'.join(', '.join(f"('{c}', {i}, '{k}', {q}, '{kinds[json.dumps(a, separators=(',', ':'))]}')" for c, i, k, q, a in rows[x:x + 3]) for x in range(0, len(rows), 3))
    goods = ', '.join(f"({i}, '{c}')" for i, c, _ in NEW)
    return HEAD + f"""
create function pg_temp.patch(f regprocedure, a text, b text) returns void language plpgsql as $$
declare d text := replace(pg_get_functiondef(f), E'\\r\\n', E'\\n');
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'stones: % differs at «%»', f, left(a, 60); end if;
  execute replace(d, a, b);
end $$;

update economy.resources set code = 'granite' where id = 7 and code = 'stone';
insert into economy.resources(id, code, price, bulk, spoil, food, vol, step, stores)
  select n.id, n.code, r.price, r.bulk, r.spoil, r.food, r.vol, r.step, r.stores from (values {goods}) n(id, code), economy.resources r where r.id = 7;

-- the lists of replacements
create temp table a(k text, alts jsonb);
insert into a values
{alts};
-- code, the number of the work, a stone it needs (two in a few works: granite and marble), how much, its replacements
create temp table r(code text, i int, good text, qty bigint, k text);
insert into r values
{vals};
create temp table s as select r.code, r.i, jsonb_object_agg(r.good, r.qty) need, jsonb_object_agg(r.good, a.alts) filter (where a.alts <> '[]') alts
  from r join a using (k) group by r.code, r.i;
do $$ declare v text; begin -- the almanac's stones add up to the stone of the work, and every work with stone is here
  select string_agg(b.code || ' ' || (o - 1), ', ') into v from economy.building_types b cross join lateral jsonb_array_elements(b.jobs) with ordinality e(j, o)
    left join s on s.code = b.code and s.i = o - 1
    where j->'need' ? 'stone' and (s.code is null or (select sum(value::bigint) from jsonb_each_text(s.need)) <> (j->'need'->>'stone')::bigint);
  if v is not null then raise exception 'stones: the stone differs: %', v; end if;
end $$;
with w as (
  select b.code, jsonb_agg(case when s.code is null then j else
      jsonb_set(j, '{{need}}', (j->'need') - 'stone' || s.need)
      || case when s.alts is not null then jsonb_build_object('alt', coalesce(j->'alt', '{{}}') || s.alts) else '{{}}' end
    end order by o) jobs
  from economy.building_types b cross join lateral jsonb_array_elements(b.jobs) with ordinality e(j, o) left join s on s.code = b.code and s.i = o - 1
  where b.code in (select code from s) group by b.code
)
update economy.building_types b set jobs = w.jobs from w where w.code = b.code;
update economy.building_types b set -- for the pages opened before this change: stone of any kind
  stone = coalesce((select sum(d.qty) from economy.needs(b.jobs) d where d.resource in (7, {', '.join(str(i) for i, _, _ in NEW)})), 0)
  where b.code in (select code from s);

-- the settlers' 100 m³ of stone are granite
select pg_temp.patch('economy_open(bigint,jsonb)', $a$when 'stone' then 100000$a$, $b$when 'granite' then 100000$b$);

do $$ declare v text; begin
  if exists (select 1 from economy.building_types b, jsonb_array_elements(b.jobs) j where j->'need' ? 'stone') then raise exception 'stones: stone is left'; end if;
  select string_agg(a, '; ') into v from economy.audit() a;
  if v is not null then raise exception 'stones: %', v; end if;
end $$;
-- the temporary tables s, r, a go with the session
"""


if __name__ == '__main__':
    res = main()
    if sys.argv[1:] == ['--write']:
        codes = json.load(open(os.path.join(HERE, 'stones_codes.json'), encoding='utf-8'))
        root = os.path.dirname(os.path.dirname(HERE))
        open(os.path.join(root, 'supabase', 'migrations', FILE), 'w', encoding='utf-8').write(sql(res, codes))
    else:
        json.dump(res, sys.stdout, ensure_ascii=False, sort_keys=True)
