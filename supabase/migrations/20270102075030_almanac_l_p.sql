-- Buildings of the almanac in the game, part 3 of the alphabet: Л–П (the author, 02.01.2027: «Перенести все постройки. В алфавитном
-- порядке.», «полный и полноценный перенос»; docs/almanac-buildings.md). 28 buildings with all their stages, 10 goods the merchant sells, 2 works.
-- Made by `python3 -I tools/enc50/buildings.py --write` from the encyclopedia (tools/enc50/source.md.gz), as the streets: the numbers ×N,
-- the goods, the conditions «Местность», «минимум N гексов от» (hexes, as economy.why counts them) and «Нужна дорога» (one of the six
-- hexes around). Not checked yet: «Требуется …» (another building of the settlement, e.g. a temple for the Great Pyramid).
-- Goods: prices in coins (assumed: a medieval scale where a table is 3) in the comment of each row, vol is m³ of one unit in millionths.
-- Metals, pigments, glue and gold go by weight (lead, copper, bronze in t; sheets of the almanac in square yins: lead 2 mm, 22.7 kg,
-- copper 1 mm, 9 kg; gold, glue, pigments in kg, a troy ounce 31.1 g). Screws are not in the game (medieval): nails, one for one.
-- sort: right after the buildings of today, without gaps (economy.sync counts the types by it). Only the first stage of a building keeps
-- the distance from another one of its kind and the need of a road. Forks, crossings, avenues, bridges, gates, squares and the entrance of
-- the palace are a road themselves (road), as the streets. A stage holds as much as the one before it at least.

-- ---------- goods ----------
insert into economy.resources(id, code, price, bulk, spoil, food, vol, step, stores) values
  (68, 'potatoes', 5000000, 2, 0, false, 1500000, 1, '{general}'), -- Картофель: 5 за т
  (69, 'hammers', 500000, 1, 0, false, 1000, 1000, '{general}'), -- Молотки: 0.5 за шт.
  (70, 'tongs', 500000, 1, 0, false, 1000, 1000, '{general}'), -- Клещи: 0.5 за шт.
  (71, 'tents', 5000000, 1, 0, false, 100000, 1000, '{general}'), -- Палатки: 5 за шт.
  (72, 'flaxseed', 10000, 1, 0, false, 1500, 1, '{general}'), -- Льняные семена: 0.01 за кг
  (73, 'pots', 100000, 1, 0, false, 3000, 1000, '{general}'), -- Горшки: 0.1 за шт.
  (74, 'tanks', 8000000, 3, 0, false, 1000000, 1000, '{general}'), -- Цистерны: 8 за шт.
  (75, 'tin', 50000, 1, 0, false, 137, 1, '{general}'), -- Олово: 0.05 за кг
  (76, 'pipes', 1000000, 1, 0, false, 10000, 1000, '{general}'), -- Трубы: 1 за шт.
  (77, 'silver', 5000000, 1, 0, false, 95, 1, '{general}'); -- Серебро: 5 за кг

-- ---------- who works ----------
-- New works: sowing, plumbing. Every lord can them as well as the others (50).
alter table economy.units alter column skills set default '{"surveying":50,"earthworks":50,"carpentry":50,"cladding":50,"joinery":50,"masonry":50,"felling":50,"roofing":50,"parquet":50,"glazing":50,"furnishing":50,"architecture":50,"sculpture":50,"cabinetry":50,"marquetry":50,"turning":50,"seafaring":50,"smithing":50,"engineering":50,"painting":50,"fire":50,"planting":50,"ceremony":50,"ploughing":50,"gardening":50,"sowing":50,"plumbing":50}';
update economy.units set skills = skills || '{"sowing":50,"plumbing":50}' where not skills ? 'sowing';

-- ---------- buildings ----------
with r(k, jobs) as (values
  (1, '[{"job":"surveying","n":25,"need":{}},{"job":"earthworks","n":25,"need":{}},{"job":"masonry","n":75,"need":{"stone":150000,"sand":37000}}]'),
  (2, '[{"job":"surveying","n":10,"need":{}},{"job":"masonry","n":25,"need":{"stone":38000,"sand":2500,"lime":1250},"alt":{"lime":["clay"]}}]'),
  (3, '[{"job":"ploughing","n":20,"need":{}}]'),
  (4, '[{"job":"planting","n":20,"need":{"potatoes":50,"water":200000}}]'),
  (5, '[{"job":"surveying","n":5,"need":{}},{"job":"carpentry","n":65,"need":{"timber":15000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"masonry","n":10,"need":{"stone":15000,"sand":1500,"lime":500},"alt":{"lime":["clay"]}},{"job":"roofing","n":45,"need":{"timber":12600,"nails":45000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"parquet","n":25,"need":{"timber":2800},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"joinery","n":30,"need":{"timber":3000,"nails":8000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"glazing","n":15,"need":{"glass":60000,"timber":25,"lime":6,"linseed":2000},"alt":{"timber":["birch_timber","pine_timber"]}}]'),
  (6, '[{"job":"surveying","n":5,"need":{}},{"job":"earthworks","n":10,"need":{}},{"job":"masonry","n":75,"need":{"stone":113000,"sand":11000,"lime":3750},"alt":{"lime":["clay"]}},{"job":"carpentry","n":65,"need":{"timber":15000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"roofing","n":30,"need":{"tiles":150000,"nails":30000},"alt":{"tiles":["slate"]}},{"job":"joinery","n":20,"need":{"timber":2000,"nails":5000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"glazing","n":25,"need":{"glass":100000,"timber":42,"lime":10,"linseed":3000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"furnishing","n":5,"need":{"tables":5000}}]'),
  (7, '[{"job":"surveying","n":5,"need":{}},{"job":"earthworks","n":10,"need":{}},{"job":"masonry","n":75,"need":{"stone":113000,"sand":11000,"lime":3750},"alt":{"lime":["clay"]}},{"job":"carpentry","n":60,"need":{"timber":15000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"roofing","n":30,"need":{"tiles":150000,"nails":30000},"alt":{"tiles":["slate"]}},{"job":"joinery","n":20,"need":{"timber":2000,"nails":5000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"glazing","n":15,"need":{"glass":60000,"timber":25,"lime":6,"linseed":2000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"cabinetry","n":5,"need":{"timber":2000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"furnishing","n":5,"need":{"tables":5000,"buckets":10000,"hammers":5000,"tongs":5000}}]'),
  (8, '[{"job":"surveying","n":5,"need":{}},{"job":"earthworks","n":10,"need":{}},{"job":"masonry","n":110,"need":{"stone":165000,"sand":16000,"lime":5500},"alt":{"lime":["clay"]}},{"job":"carpentry","n":50,"need":{"timber":13000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"roofing","n":30,"need":{"tiles":150000,"nails":30000},"alt":{"tiles":["slate"]}},{"job":"joinery","n":10,"need":{"timber":1000,"nails":3000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"cabinetry","n":5,"need":{"timber":2000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"furnishing","n":6,"need":{"tables":6000,"buckets":10000,"hammers":5000,"tongs":5000,"beds":2000,"chairs":2000}}]'),
  (9, '[{"job":"earthworks","n":10,"need":{}},{"job":"furnishing","n":20,"need":{"tents":8000}}]'),
  (10, '[{"job":"surveying","n":20,"need":{}},{"job":"earthworks","n":20,"need":{}},{"job":"carpentry","n":120,"need":{"timber":30000},"alt":{"timber":["birch_timber","pine_timber"]}}]'),
  (11, '[{"job":"surveying","n":10,"need":{}}]'),
  (12, '[{"job":"sowing","n":5,"need":{"flaxseed":50000}}]'),
  (13, '[{"job":"surveying","n":25,"need":{}},{"job":"masonry","n":300,"need":{"stone":450000,"sand":45000,"lime":15000},"alt":{"lime":["clay"]}}]'),
  (14, '[{"job":"architecture","n":50,"need":{}},{"job":"carpentry","n":120,"need":{"timber":30000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"masonry","n":500,"need":{"stone":750000,"sand":75000,"lime":25000},"alt":{"lime":["clay"]}},{"job":"joinery","n":50,"need":{"timber":5000,"nails":13000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"parquet","n":80,"need":{"timber":8960},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"glazing","n":30,"need":{"glass":120000,"lead":30,"lime":12,"linseed":3000}},{"job":"furnishing","n":5,"need":{"beds":1000,"tables":1000,"chairs":1000,"lanterns":1000}}]'),
  (15, '[{"job":"carpentry","n":20,"need":{"timber":5000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"roofing","n":15,"need":{"slate":75000,"nails":15000},"alt":{"slate":["tiles"]}},{"job":"parquet","n":10,"need":{"timber":1120},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"glazing","n":250,"need":{"glass":1000000,"lead":250,"lime":100,"linseed":25000}},{"job":"fire","n":100,"need":{"timber":4167},"alt":{"timber":["birch_timber","pine_timber"]}}]'),
  (16, '[{"job":"carpentry","n":5,"need":{"timber":2000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"cladding","n":5,"need":{"timber":1400,"nails":5000},"alt":{"timber":["birch_timber","pine_timber"]}}]'),
  (17, '[{"job":"surveying","n":50,"need":{}},{"job":"carpentry","n":90,"need":{"timber":23000},"alt":{"timber":["birch_timber","pine_timber"]}}]'),
  (18, '[{"job":"carpentry","n":130,"need":{"timber":33000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]}]'),
  (19, '[{"job":"carpentry","n":120,"need":{"timber":30000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"roofing","n":60,"need":{"timber":16800,"nails":60000},"alt":{"timber":["birch_timber","pine_timber"]}}]'),
  (20, '[{"job":"architecture","n":25,"need":{}},{"job":"carpentry","n":90,"need":{"timber":23000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"masonry","n":400,"need":{"stone":600000,"sand":60000,"lime":20000}}]'),
  (21, '[{"job":"surveying","n":25,"need":{}},{"job":"earthworks","n":150,"need":{}},{"job":"carpentry","n":60,"need":{"timber":15000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"masonry","n":500,"need":{"stone":750000,"sand":65000,"lime":25000},"alt":{"lime":["clay"]}}]'),
  (22, '[{"job":"architecture","n":100,"need":{}},{"job":"carpentry","n":1800,"need":{"timber":450000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"masonry","n":60,"need":{"stone":90000,"sand":6000,"lime":3000},"alt":{"lime":["clay"]}},{"job":"roofing","n":250,"need":{"slate":1250000,"nails":250000},"alt":{"slate":["tiles"]}},{"job":"joinery","n":200,"need":{"timber":20000,"nails":50000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"painting","n":500,"need":{"lime":2500,"linseed":250000,"hematite":100000,"malachite":50000,"azurite":50000,"orpiment":25000}},{"job":"marquetry","n":150,"need":{"gold":1866,"glue":1182}},{"job":"furnishing","n":5,"need":{"tables":1000,"jugs":1000,"goblets":1000,"candles":100000}},{"job":"ceremony","n":50,"need":{}}]'),
  (23, '[{"job":"ploughing","n":20,"need":{}},{"job":"carpentry","n":5,"need":{"timber":2000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"cladding","n":5,"need":{"timber":1400,"nails":5000},"alt":{"timber":["birch_timber","pine_timber"]}}]'),
  (24, '[{"job":"surveying","n":10,"need":{}},{"job":"earthworks","n":10,"need":{}},{"job":"masonry","n":60,"need":{"stone":90000,"sand":9000,"lime":3000},"alt":{"lime":["clay"]}},{"job":"carpentry","n":5,"need":{"timber":2000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"cladding","n":5,"need":{"timber":1400,"nails":5000},"alt":{"timber":["birch_timber","pine_timber"]}}]'),
  (25, '[{"job":"surveying","n":15,"need":{}},{"job":"earthworks","n":15,"need":{}},{"job":"masonry","n":120,"need":{"stone":180000,"sand":18000,"lime":6000},"alt":{"lime":["clay"]}},{"job":"carpentry","n":80,"need":{"timber":20000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"roofing","n":50,"need":{"tiles":250000,"nails":50000},"alt":{"tiles":["slate"]}},{"job":"parquet","n":50,"need":{"timber":5600},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"joinery","n":30,"need":{"timber":3000,"nails":8000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"cabinetry","n":5,"need":{"timber":2000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"furnishing","n":6,"need":{"tables":6000,"buckets":5000,"pots":5000,"knives":10000,"baskets":25000,"beds":2000,"chairs":2000}}]'),
  (26, '[{"job":"surveying","n":5,"need":{}},{"job":"earthworks","n":5,"need":{}},{"job":"masonry","n":50,"need":{"stone":75000,"sand":7500,"lime":2500},"alt":{"lime":["clay"]}},{"job":"carpentry","n":35,"need":{"timber":8000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"roofing","n":30,"need":{"tiles":150000,"nails":30000},"alt":{"tiles":["slate"]}},{"job":"parquet","n":20,"need":{"timber":2240},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"joinery","n":15,"need":{"timber":2000,"nails":4000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"plumbing","n":62,"need":{"tanks":2000,"tin":2053,"pipes":60000},"alt":{"tin":["silver"]}},{"job":"glazing","n":15,"need":{"glass":60000,"timber":25,"lime":6,"linseed":2000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"furnishing","n":5,"need":{"barrels":5000,"buckets":10000}}]'),
  (27, '[{"job":"surveying","n":10,"need":{}},{"job":"masonry","n":5,"need":{"stone":8000,"sand":750,"lime":250},"alt":{"lime":["clay"]}},{"job":"carpentry","n":30,"need":{"timber":8000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"cladding","n":50,"need":{"timber":14000,"nails":50000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"joinery","n":20,"need":{"timber":2000,"nails":5000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"glazing","n":10,"need":{"glass":40000,"timber":17,"lime":4,"linseed":1000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"furnishing","n":1,"need":{"tables":1000,"chairs":2000}}]'),
  (28, '[{"job":"surveying","n":5,"need":{}},{"job":"earthworks","n":5,"need":{}},{"job":"carpentry","n":20,"need":{"timber":5000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"masonry","n":30,"need":{"stone":45000,"sand":4500,"lime":1500},"alt":{"lime":["clay"]}},{"job":"roofing","n":15,"need":{"timber":4200,"nails":15000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"parquet","n":20,"need":{"timber":2240},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"joinery","n":10,"need":{"timber":1000,"nails":3000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"glazing","n":10,"need":{"glass":40000,"timber":17,"lime":4,"linseed":1000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"furnishing","n":1,"need":{"beds":2000,"tables":1000,"chairs":2000}}]'),
  (29, '[{"job":"surveying","n":5,"need":{}},{"job":"earthworks","n":5,"need":{}},{"job":"carpentry","n":20,"need":{"timber":5000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"masonry","n":30,"need":{"stone":45000,"sand":4500,"lime":1500},"alt":{"lime":["clay"]}},{"job":"roofing","n":15,"need":{"timber":4200,"nails":15000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"parquet","n":20,"need":{"timber":2240},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"joinery","n":10,"need":{"timber":1000,"nails":3000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"glazing","n":10,"need":{"glass":40000,"timber":17,"lime":4,"linseed":1000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"furnishing","n":2,"need":{"beds":4000,"tables":1000,"chairs":4000}}]'),
  (30, '[{"job":"surveying","n":5,"need":{}},{"job":"earthworks","n":5,"need":{}},{"job":"carpentry","n":20,"need":{"timber":5000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"masonry","n":30,"need":{"stone":45000,"sand":4500,"lime":1500},"alt":{"lime":["clay"]}}]'),
  (31, '[{"job":"earthworks","n":10,"need":{}},{"job":"masonry","n":10,"need":{"stone":20000}}]'),
  (32, '[{"job":"masonry","n":50,"need":{"stone":75000,"sand":7500,"lime":2500},"alt":{"lime":["clay"]}},{"job":"carpentry","n":5,"need":{"timber":2000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"cladding","n":5,"need":{"timber":1400,"nails":5000},"alt":{"timber":["birch_timber","pine_timber"]}}]'),
  (33, '[{"job":"surveying","n":5,"need":{}},{"job":"earthworks","n":5,"need":{}},{"job":"masonry","n":40,"need":{"stone":60000,"sand":6000,"lime":2000},"alt":{"lime":["clay"]}},{"job":"carpentry","n":30,"need":{"timber":8000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"cladding","n":5,"need":{"timber":1400,"nails":5000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"roofing","n":20,"need":{"tiles":100000,"nails":20000},"alt":{"tiles":["slate"]}},{"job":"parquet","n":20,"need":{"timber":2240},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"joinery","n":15,"need":{"timber":2000,"nails":4000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"plumbing","n":62,"need":{"tanks":2000,"tin":2053,"pipes":60000},"alt":{"tin":["silver"]}},{"job":"glazing","n":15,"need":{"glass":60000,"timber":25,"lime":6,"linseed":2000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"cabinetry","n":5,"need":{"timber":2000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"furnishing","n":5,"need":{"barrels":5000,"buckets":10000,"shovels":5000}}]'),
  (34, '[{"job":"masonry","n":20,"need":{"stone":30000,"sand":3000,"lime":1000},"alt":{"lime":["clay"]}}]'),
  (35, '[{"job":"surveying","n":5,"need":{}}]'),
  (36, '[{"job":"surveying","n":10,"need":{}},{"job":"earthworks","n":10,"need":{}},{"job":"masonry","n":300,"need":{"stone":450000,"sand":45000,"lime":15000},"alt":{"lime":["clay"]}},{"job":"carpentry","n":60,"need":{"timber":15000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"roofing","n":50,"need":{"tiles":250000,"nails":50000},"alt":{"tiles":["slate"]}},{"job":"cabinetry","n":5,"need":{"timber":2000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"furnishing","n":5,"need":{"barrels":5000}}]'),
  (37, '[{"job":"earthworks","n":50,"need":{}},{"job":"carpentry","n":100,"need":{"timber":25000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]}]'),
  (38, '[{"job":"carpentry","n":20,"need":{"timber":5000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"roofing","n":10,"need":{"timber":2800,"nails":10000},"alt":{"timber":["birch_timber","pine_timber"]}}]'),
  (39, '[{"job":"earthworks","n":50,"need":{}},{"job":"masonry","n":200,"need":{"stone":300000,"sand":30000,"lime":10000}}]')
),
t(tk, terrain) as (values
  (1, $${bushland,chalk,clay,coal,copper,diamonds,emeralds,gold,ice,iron,lead,plateau,marsh,meadow,plain,rubies,salt,sapphires,schist,shrubland,silt,silver,slate,saltmarsh,tin,tundra,basalt,granite,guano,limestone,marble,sandstone,bank,coast}$$::text[]),
  (2, $${bushland,chalk,clay,coal,copper,emeralds,gold,marsh,meadow,plain,sapphires,silt,silver,tundra,bank}$$::text[]),
  (3, $${bushland,chalk,clay,coal,copper,emeralds,gold,meadow,plain,sapphires,silt,silver,tundra,bank}$$::text[]),
  (4, $${bushland,chalk,clay,coal,copper,diamonds,emeralds,gold,ice,iron,lead,plateau,marsh,meadow,plain,rubies,salt,sapphires,schist,shrubland,silt,silver,slate,saltmarsh,tin,tundra,basalt,granite,guano,limestone,marble,sandstone}$$::text[]),
  (5, $${bushland,chalk,clay,coal,copper,diamonds,emeralds,gold,ice,iron,lead,plateau,marsh,meadow,plain,rubies,sapphires,schist,shrubland,silt,silver,slate,tin,tundra,basalt,granite,guano,limestone,marble,sandstone,bank}$$::text[]),
  (6, $${coast,dam,bank}$$::text[]),
  (7, $${copper}$$::text[]),
  (8, $${canal,river,pond,sea,bank,coast}$$::text[]),
  (9, $${marble}$$::text[]),
  (10, $${bushland,chalk,clay,coal,copper,diamonds,emeralds,gold,ice,iron,lead,plateau,marsh,meadow,plain,rubies,salt,sapphires,schist,shrubland,silt,silver,slate,saltmarsh,tin,tundra}$$::text[]),
  (11, $${bushland,chalk,clay,coal,copper,diamonds,emeralds,gold,iron,plateau,marsh,meadow,plain,rubies,sapphires,schist,shrubland,silt,silver,slate,tin,tundra,basalt,granite,guano,limestone,marble,sandstone,bank}$$::text[]),
  (12, $${tin}$$::text[]),
  (13, $${bushland,chalk,clay,coal,copper,emeralds,gold,marsh,meadow,plain,sapphires,silt,silver,tundra}$$::text[]),
  (14, $${bushland,chalk,clay,coal,copper,diamonds,emeralds,gold,ice,iron,lead,plateau,marsh,meadow,plain,rubies,salt,sapphires,schist,shrubland,silt,silver,slate,saltmarsh,tin,tundra,bank,coast}$$::text[]),
  (15, $${sandstone}$$::text[]),
  (16, $${silt,bank,dunes}$$::text[]),
  (17, $${meadow}$$::text[]),
  (18, $${coast,canal,dam}$$::text[])
),
v(code, n, base, store, housing, needs_road, apart, kind, tk, k, carries) as (values
  ('square2', 0, 'square', 0, 0, false, 2, null, 1, 1, true), ('great_square_s1', 1, 'square2', 0, 0, false, 0, null, 1, 2, true),
  ('field_s1', 2, null, 0, 0, false, 0, null, 2, 3, false), ('potato_field_s1', 3, 'field_s1', 0, 0, false, 0, null, 3, 4, false),
  ('workshop_s1', 4, null, 50, 5, false, 0, 'general', 4, 5, false), ('workshop_s2', 5, 'workshop_s1', 100, 15, false, 0, 'general', 4, 6, false),
  ('workshop_s3', 6, 'workshop_s2', 150, 25, false, 0, 'general', 4, 6, false), ('forge_s1', 7, 'workshop_s1', 100, 5, false, 0, 'general', 4, 7, false),
  ('forge_s2', 8, 'forge_s1', 120, 15, false, 0, 'general', 4, 8, false), ('forge_s3', 9, 'forge_s2', 150, 25, false, 0, 'general', 4, 8, false),
  ('camp_s1', 10, null, 0, 0, false, 0, null, 4, 9, false), ('camp_s2', 11, 'camp_s1', 50, 0, false, 0, 'general', 4, 10, false),
  ('plantation_s1', 12, null, 0, 0, false, 0, null, 5, 11, false), ('flax_field_s1', 13, 'field_s1', 0, 0, false, 0, null, 3, 12, false),
  ('lighthouse_s1', 14, null, 0, 0, false, 16, null, 6, 13, false), ('lighthouse_s2', 15, 'lighthouse_s1', 25, 1, false, 0, 'general', 6, 14, false),
  ('lighthouse_s3', 16, 'lighthouse_s2', 25, 1, false, 0, 'general', 6, 15, false), ('copper_mine_s1', 17, null, 50, 0, false, 8, 'general', 7, 16, false),
  ('bridge_s1', 18, null, 0, 0, false, 0, null, 8, 17, true), ('bridge_s2', 19, 'bridge_s1', 0, 0, false, 0, null, 8, 18, true),
  ('bridge_s3', 20, 'bridge_s2', 0, 0, false, 0, null, 8, 19, true), ('bridge_s4', 21, 'bridge_s1', 0, 0, false, 0, null, 8, 20, true),
  ('marble_quarry_s1', 22, null, 50, 0, false, 8, 'general', 9, 16, false), ('hall_of_prayer_for_good_harvests_s1', 23, null, 0, 0, false, 0, null, 10, 21, false),
  ('hall_of_prayer_for_good_harvests_s2', 24, 'hall_of_prayer_for_good_harvests_s1', 0, 0, false, 0, null, 10, 22, false), ('vegetable_garden_s1', 25, null, 15, 0, false, 2, 'general', 11, 23, false),
  ('tin_mine_s1', 26, null, 50, 0, false, 8, 'general', 12, 16, false), ('fallow_s1', 27, 'field_s1', 0, 0, false, 0, null, 13, 3, false),
  ('bakehouse_s1', 28, null, 10, 0, true, 8, 'general', 1, 24, false), ('bakehouse_s2', 29, 'bakehouse_s1', 100, 20, false, 0, 'general', 1, 25, false),
  ('distillery_s1', 30, null, 25, 0, false, 4, 'general', 14, 26, false), ('crossing_s1', 31, null, 10, 20, true, 0, 'general', 1, 27, true),
  ('crossing_s2', 32, 'crossing_s1', 20, 45, false, 0, 'general', 1, 28, true), ('crossing_s3', 33, 'crossing_s2', 30, 65, false, 0, 'general', 1, 29, true),
  ('crossing_s4', 34, 'crossing_s3', 35, 85, false, 0, 'general', 1, 30, true), ('sandstone_quarry_s1', 35, null, 50, 0, false, 8, 'general', 15, 16, false),
  ('sandpit_s1', 36, null, 50, 0, true, 8, 'general', 16, 16, false), ('tar_kiln_s1', 37, null, 0, 0, true, 4, null, 14, 31, false),
  ('tar_kiln_s2', 38, 'tar_kiln_s1', 10, 0, false, 0, 'general', 14, 32, false), ('brewery_s1', 39, null, 25, 0, false, 8, 'general', 4, 33, false),
  ('brewery_s2', 40, 'brewery_s1', 50, 0, false, 0, 'general', 4, 33, false), ('pillory_s1', 41, 'square2', 0, 0, false, 0, null, 1, 34, false),
  ('forage_hay_field_s1', 42, null, 0, 0, false, 0, null, 17, 35, false), ('powder_house_s1', 43, null, 75, 0, false, 8, 'general', 1, 36, false),
  ('dock_s1', 44, null, 0, 0, false, 0, null, 18, 37, false), ('dock_s2', 45, 'dock_s1', 0, 0, false, 0, null, 18, 38, false),
  ('dock_s3', 46, null, 0, 0, false, 0, null, 18, 39, false)
)
insert into economy.building_types(code, sort, base, store, housing, kind, wears, terrain, road, needs_road, apart, labour, upkeep, jobs)
  select v.code, (select max(sort) from economy.building_types) + 1 + v.n, v.base, v.store, v.housing, v.kind, true,
    t.terrain, v.carries, v.needs_road, v.apart, economy.minutes(r.jobs::jsonb), 0, r.jobs::jsonb from v join r using (k) join t using (tk);
update economy.building_types b set -- for the pages opened before this change, as in `construction`
  timber = coalesce((select d.qty from economy.needs(b.jobs) d where d.resource = 6), 0), stone = coalesce((select d.qty from economy.needs(b.jobs) d where d.resource = 7), 0)
  where b.code in ('square2', 'great_square_s1', 'field_s1', 'potato_field_s1', 'workshop_s1', 'workshop_s2', 'workshop_s3', 'forge_s1', 'forge_s2', 'forge_s3', 'camp_s1', 'camp_s2', 'plantation_s1', 'flax_field_s1', 'lighthouse_s1', 'lighthouse_s2', 'lighthouse_s3', 'copper_mine_s1', 'bridge_s1', 'bridge_s2', 'bridge_s3', 'bridge_s4', 'marble_quarry_s1', 'hall_of_prayer_for_good_harvests_s1', 'hall_of_prayer_for_good_harvests_s2', 'vegetable_garden_s1', 'tin_mine_s1', 'fallow_s1', 'bakehouse_s1', 'bakehouse_s2', 'distillery_s1', 'crossing_s1', 'crossing_s2', 'crossing_s3', 'crossing_s4', 'sandstone_quarry_s1', 'sandpit_s1', 'tar_kiln_s1', 'tar_kiln_s2', 'brewery_s1', 'brewery_s2', 'pillory_s1', 'forage_hay_field_s1', 'powder_house_s1', 'dock_s1', 'dock_s2', 'dock_s3');

do $$ declare v text; begin
  select string_agg(a, '; ') into v from economy.audit() a;
  if v is not null then raise exception 'almanac_l_p: %', v; end if;
end $$;
