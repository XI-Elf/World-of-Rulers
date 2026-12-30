# Промпты деревьев по ТЗ автора (22.12.2026, «система дерев та лісових насаджень»):
#   <key>_map.png          — один атлас на породу: 7 строк (6 стадий роста + мёртвое) × 4 столбца (1–4 дерева на гексе)
#   <key>_stages.png       — одно реалистичное изображение для страницы гекса: 7 стадий одной породы слева направо, без фона
#   мини-карта отдельно не генерируется: те же деревья из атласа, уменьшенные кодом (автор, 22.12.2026)
# Запуск: python3 atlas_prompts.py -> ../prompts-trees.md, ../prompts-trees.tsv
import os
from make_prompts import TREES
from trees_text import NAMES, STAGE_NAMES

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_MD = os.path.join(HERE, '..', 'prompts-trees.md')
OUT_TSV = os.path.join(HERE, '..', 'prompts-trees.tsv')
ORDER = ['oak', 'birch', 'beech', 'ash', 'maple', 'linden', 'alder', 'willow', 'poplar',
         'pine', 'spruce', 'fir', 'larch', 'cedar', 'juniper',
         'apple', 'pear', 'cherry', 'plum', 'apricot', 'walnut', 'chestnut', 'hazel']


def atlas(t):
    n = t['name']
    return (
        f"A sprite sheet (texture atlas) of {n} trees for a strategy game map. One tall image divided into an invisible grid "
        f"of 4 equal columns and 7 equal rows, 28 cells of the same size, 256x256 pixels each; every cell holds one separate "
        f"small group of {n} trees standing on one hexagonal map tile. "
        f"ONE CELL = ONE HEXAGON: imagine a pointy-top hexagon (vertices at top and bottom) seen from about 45 degrees above, "
        f"so it looks squashed vertically, placed in the lower part of the cell; it is the ground of one map tile. "
        f"Every trunk stands inside this hexagon, and the WHOLE group, all crowns, branches and trunks, must fit inside this "
        f"single hexagon tile and inside its cell: nothing sticks out sideways past the hexagon, and nothing crosses into a "
        f"neighbouring cell. "
        f"Rows from top to bottom are growth stages: "
        f"row 1 seedlings, tiny sprouts with first leaves ({t['seedling']}); "
        f"row 2 young saplings with a thin stem and a small crown; "
        f"row 3 medium trees with a formed trunk and crown; "
        f"row 4 mature fully grown trees; "
        f"row 5 tall trees with a big crown and a thick trunk; "
        f"row 6 ancient trees with a massive trunk and clear signs of age, {t['old']}; "
        f"row 7 dead trees of full size with no leaves or needles at all, bare grey weathered branches, {t['dead']}. "
        f"Trees grow from row 1 to row 6: row 1 tiny on the tile, row 6 filling most of the cell; row 7 is about the size of row 4. "
        f"Columns from left to right are density on the same one tile: column 1 one tree, column 2 two trees, column 3 three "
        f"trees, column 4 four trees (in row 1 one to four clumps of sprouts). IMPORTANT for columns 2, 3 and 4: the group of "
        f"two, three or four trees takes the SAME hexagon footprint as the single tree in column 1, it does not get wider; "
        f"the trees stand close together on that one tile, placed naturally and asymmetrically, never in a line, some in front "
        f"and some behind, and their crowns may overlap each other like in a real forest. To make them fit, the trees in a "
        f"group may be slightly slimmer, but they keep the height and look of their row, so a row reads as one age in all "
        f"four columns. Sprouts in row 1 are only the young plant itself: no acorns, nuts, seeds, shells or cones lying next to "
        f"them. "
        f"Species look, botanically recognisable: {t['top']}, {t['foliage']}, trunks with {t['bark']}. "
        f"Style: hand-painted medieval cartographic map illustration, oblique view from about 45 degrees above, thin dark ink "
        f"outlines, natural muted colours, soft light from the upper left, the same style and scale in every cell. "
        f"The same trees are also shown shrunk on a small minimap, so every tree has a clear bold silhouette and a distinct "
        f"species colour that stay readable when scaled down to a few pixels. "
        f"Fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background. "
        f"No ground, no grass, no soil, no shadows on the ground, no hex outlines, no grid lines, no frames, no labels, "
        f"no numbers, no text. Portrait image 1024x1792."
    )


PANELS = [
    'seedlings, a tiny sprout a few centimetres high with first leaves ({seedling})',
    'young, a sapling about head height with a thin stem and a small crown',
    'medium, a tree with a formed trunk and crown',
    'mature, a fully grown tree, {top}',
    'tall, a big tree with a large crown and a thick trunk',
    'ancient, a huge old tree with a massive trunk and clear signs of age, {old}, moss',
    'dead, the same tree of full size dead and leafless, no leaves or needles at all, bare grey weathered branches, {dead}, peeling bark',
]


def photo(t):
    panels = '; '.join(f'slot {i + 1} {p.format(**t)}' for i, p in enumerate(PANELS))
    return (f"Photorealistic image showing the life of one {t['name']} tree in 7 growth stages on a single image: 7 separate "
            f"cut-out {t['name']} trees standing side by side from left to right in 7 equal tall slots with clear empty space "
            f"between them, nothing overlapping a neighbouring slot, each tree scaled to fill the height of its slot, seen from "
            f"about 45 degrees above: {panels}. Botanically accurate {t['name']}: {t['foliage']}, trunk with {t['bark']}. "
            f"Realistic photographic detail of bark, leaves and needles, the same soft natural daylight from the upper left and "
            f"the same colour treatment on every tree. Fully transparent background (PNG with alpha), the trees isolated like "
            f"cut-outs; if transparency is not possible, a flat pure white background. No ground, no grass, no soil, no shadows "
            f"on the ground, no horizon, no sky, no people, no animals, no buildings, no labels, no numbers, no text, "
            f"no interface. Landscape image 1536x1024")


def main():
    md = ['# Промпты деревьев по ТЗ (World of Rulers, 22.12.2026)', '',
          'На каждую породу 2 картинки и файл характеристик <порода>_data.json:',
          '- **Атлас карты** `<порода>_map.png`: одна картинка, 7 строк сверху вниз (паростки, молодые, средние, зрелые, высокие, '
          'стародавние, мёртвые) × 4 столбца (1, 2, 3, 4 дерева). Ячейки 256×256, вся картинка 1024×1792, прозрачный фон, вид под 45°. '
          'Ячейка = один гекс: группа из 2–4 деревьев целиком умещается в том же гексе, что и одно дерево (правка автора 23.12.2026).',
          '- **Изображение гекса** `<порода>_stages.png`: одно реалистичное изображение, 7 стадий одного дерева слева направо '
          '(7 равных ячеек с промежутками, чтобы код мог разрезать), без фона, 1536×1024, вид под 45°.',
          '- **Мини-карта** отдельно не генерируется: деревья из атласа уменьшает код, поэтому в промпте атласа — чёткие силуэты.',
          '',
          'Если генератор не даёт 1024×1792, пусть делает самый высокий вертикальный формат (например 1024×1536): код режет атлас '
          'на равную сетку 4×7. Обе картинки без фона; если генератор не умеет прозрачный фон — белый фон, его уберёт скрипт.',
          '',
          '| Строка атласа / панель фото | Стадия |', '|---|---|']
    md += [f'| {i + 1} | {s[3]} |' for i, s in enumerate(STAGE_NAMES)]
    tsv = ['file\ttree\tstage_or_kind\tprompt']
    for key in ORDER:
        t = TREES[key]
        ru = NAMES[key][2]
        md += ['', f'## {ru} ({NAMES[key][1]}, `{key}`)', '', f'Атлас карты — `{key}_map.png`:', '```', atlas(t), '```']
        tsv.append(f'{key}_map.png\t{ru}\tатлас карты (7 стадий × 4 густоты)\t{atlas(t)}')
        fn = f'{key}_stages.png'
        md += ['', f'Изображение гекса (7 стадий) — `{fn}`:', '```', photo(t), '```']
        tsv.append(f'{fn}\t{ru}\tизображение гекса (7 стадий)\t{photo(t)}')
    open(OUT_MD, 'w').write('\n'.join(md) + '\n')
    open(OUT_TSV, 'w').write('\n'.join(tsv) + '\n')
    print(len(ORDER), 'trees,', len(tsv) - 1, 'prompts')


if __name__ == '__main__':
    main()
