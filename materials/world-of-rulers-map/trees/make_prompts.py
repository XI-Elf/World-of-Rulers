# Промпты v1 (22.12.2026, заменены новым ТЗ — см. atlas_prompts.py). Список пород и описания вида берут отсюда.
# Запуск: python3 make_prompts.py  ->  ../prompts-trees.md и ../prompts-trees.tsv
# Новое дерево: добавить строку в TREES (ключ = латинское имя файла), перезапустить.
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_MD = os.path.join(HERE, '..', 'prompts-trees-v1.md')
OUT_TSV = os.path.join(HERE, '..', 'prompts-trees-v1.tsv')

# 7 стадий: 6 стадий роста, как в Lands of Lords (Saplings, Young, Medium, Mature, High, Ancient), + мёртвое.
# crown — поперечник кроны на текстуре карты в пикселях (плитка 1026x1533 ~ 4x6 гексов, гекс ~256 px),
# cover — сколько картинки закрыто деревьями.
STAGES = [
    dict(n=1, key='sapling', ru='Ростки', en='seedlings', crown=(8, 20), cover='less than a tenth of the image',
         map='freshly sprouted {name} seedlings, each a tiny cluster of first leaves: {seedling}',
         photo='a close view of the ground with freshly sprouted {name} seedlings only a few centimetres high, {seedling}, among grass and old leaf litter, the camera low and close'),
    dict(n=2, key='young', ru='Молодые', en='young saplings', crown=(30, 55), cover='about a fifth of the image',
         map='young {name} saplings with thin small crowns of {foliage}',
         photo='young {name} saplings from knee to head height with thin stems and small crowns of {foliage}, a sparse young growth on open ground'),
    dict(n=3, key='medium', ru='Средние', en='medium trees', crown=(70, 110), cover='about half of the image, clear gaps between crowns',
         map='medium-sized {name} trees, {top}',
         photo='a stand of medium-sized {name} trees about eight to twelve metres tall, slim trunks with {bark}, crowns of {foliage}'),
    dict(n=4, key='mature', ru='Зрелые', en='mature trees', crown=(120, 170), cover='about three quarters of the image, crowns touching in places',
         map='mature {name} trees, {top}',
         photo='a mature {name} wood, full-grown trees with straight trunks and {bark}, crowns of {foliage}'),
    dict(n=5, key='high', ru='Высокие', en='tall trees', crown=(170, 230), cover='nearly all of the image, a closed canopy with only small gaps',
         map='a tall closed {name} forest canopy, {top}',
         photo='a tall {name} forest with high trunks and {bark}, a closed canopy of {foliage} far overhead, shaded forest floor'),
    dict(n=6, key='ancient', ru='Вековые', en='ancient trees', crown=(230, 320), cover='nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen',
         map='an ancient old-growth {name} forest of a few huge irregular crowns, {old}, one or two fallen giant trunks lying in the gaps',
         photo='an ancient old-growth {name} forest, huge old trunks with {bark}, {old}, moss, a fallen giant trunk, dim light under the canopy'),
    dict(n=7, key='dead', ru='Мёртвые', en='dead trees', crown=(120, 200), cover='about two fifths of the image',
         map='dead {name} trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, {dead}, a few fallen grey trunks',
         photo='standing dead {name} trees, no leaves or needles at all, bare grey weathered branches, {dead}, broken tops, peeling bark, fallen dead trunks on the ground'),
]

# ключ файла: ru, ua (папка на Диске), name (англ.), size (множитель размера кроны), seedling, foliage, top (крона сверху),
# old (вековое), bark, dead, place (где фото).
TREES = {
    'oak': dict(ru='Дуб', ua='Дуб', name='oak', size=1.1,
        seedling='a pair of deeply lobed oak leaves on a short stem',
        foliage='dark green deeply lobed leaves',
        top='broad rounded crowns built of many lumpy clusters of dark green lobed leaves',
        old='enormous spreading crowns on heavy gnarled crooked limbs',
        bark='thick deeply furrowed grey-brown bark',
        dead='thick crooked limbs with broken stubs',
        place='open oak woodland with grass between the trees'),
    'birch': dict(ru='Берёза', ua='Береза', name='birch', size=0.8,
        seedling='tiny serrated triangular leaves on a thread-thin reddish stem',
        foliage='small light green serrated leaves on fine drooping twigs',
        top='small light airy crowns of fine drooping twigs with small fresh green leaves',
        old='tall loose crowns with long weeping twigs',
        bark='white bark with black horizontal marks',
        dead='thin white trunks with peeling white bark and fine drooping dead twigs',
        place='a bright birch grove with grass'),
    'beech': dict(ru='Бук', ua='Бук', name='beech', size=1.1,
        seedling='two broad kidney-shaped seed leaves and a first pair of small oval leaves',
        foliage='glossy oval green leaves in flat layered sprays',
        top='dense smooth rounded crowns of glossy oval green leaves in flat layered sprays',
        old='huge domed crowns over massive smooth limbs',
        bark='smooth silver-grey bark',
        dead='smooth grey trunks with bracket fungi',
        place='a beech forest floor of brown fallen leaves with little undergrowth'),
    'ash': dict(ru='Ясень', ua='Ясен', name='ash', size=1.0,
        seedling='a slim stem with a first small leaf made of a few pointed leaflets',
        foliage='light feathery compound leaves of many pointed leaflets',
        top='light open feathery crowns of bright green compound leaves, ground-coloured gaps showing through',
        old='tall open domed crowns on long upswept limbs',
        bark='pale grey bark with diamond-shaped ridges',
        dead='pale grey upswept branches with stout thick twig tips',
        place='a mixed lowland wood with grass'),
    'maple': dict(ru='Клён', ua='Клен', name='maple', size=0.95,
        seedling='two long strap-like seed leaves and a first pair of small lobed leaves, a winged seed lying nearby',
        foliage='broad five-lobed bright green leaves',
        top='round dense crowns of broad five-lobed bright green leaves',
        old='wide rounded crowns on thick forked limbs',
        bark='grey finely ridged bark',
        dead='regularly forked opposite branching',
        place='a mixed broadleaf wood'),
    'linden': dict(ru='Липа', ua='Липа', name='linden (lime tree)', size=1.05,
        seedling='small heart-shaped serrated leaves on a short stem',
        foliage='heart-shaped green leaves with pale yellow-green flower bracts',
        top='dense tall dome-shaped crowns of heart-shaped green leaves with pale yellow-green flower bracts',
        old='huge dense domes, several trunks grown from one old base',
        bark='grey-brown ridged bark with sprouting shoots at the base',
        dead='a dense mass of fine zigzag twigs and burls with shoots at the base',
        place='a broadleaf wood'),
    'alder': dict(ru='Ольха', ua='Вільха', name='black alder', size=0.8,
        seedling='tiny round leaves on wet dark mud',
        foliage='dark green round blunt-tipped leaves with small dark cones',
        top='dark green rounded to slightly conical crowns of round blunt leaves with small dark cones',
        old='tall uneven crowns, several trunks from one stool',
        bark='dark grey-brown bark',
        dead='dark branches with tiny black woody cones still hanging',
        place='wet riverside ground with puddles and sedge'),
    'willow': dict(ru='Ива', ua='Верба', name='white willow', size=0.9,
        seedling='slender shoots with narrow silvery leaves',
        foliage='narrow long silvery grey-green leaves',
        top='soft loose silvery grey-green crowns of narrow long leaves',
        old='wide ragged crowns on leaning split trunks',
        bark='rough deeply fissured grey bark',
        dead='leaning split trunks and long thin whip-like twigs',
        place='a riverbank with tall grass and water at the edge'),
    'poplar': dict(ru='Тополь', ua='Тополя', name='black poplar', size=1.0,
        seedling='tiny triangular shiny leaves on a thin stem',
        foliage='triangular shiny green leaves with a silvery shimmer',
        top='tall loose crowns of shiny triangular green leaves with a silvery shimmer',
        old='very large irregular crowns with heavy arching limbs',
        bark='dark deeply fissured grey bark with burls',
        dead='tall straight trunks with steep upward branches',
        place='a floodplain with grass'),
    'pine': dict(ru='Сосна', ua='Сосна', name='Scots pine', size=0.9,
        seedling='a tiny starburst of fine bluish-green needles on a thin stem',
        foliage='tufts of long bluish-green needles',
        top='rounded flat-topped crowns of bluish-green needle tufts in irregular clumps, orange branches visible between the clumps',
        old='broad flat umbrella-like crowns on tall bare orange trunks',
        bark='orange-red flaky bark high on the trunk and grey-brown plated bark below',
        dead='bare orange-grey branches with flaking bark',
        place='a sandy pine forest floor covered with fallen needles and moss'),
    'spruce': dict(ru='Ель', ua='Ялина', name='Norway spruce', size=0.75,
        seedling='a tiny whorl of short sharp dark green needles',
        foliage='short dark green needles on drooping branchlets',
        top='dark green star-shaped crowns with pointed tops and dense spoke-like radial branches',
        old='very tall dense dark crowns, some tops broken',
        bark='reddish-grey scaly bark',
        dead='bare grey branches radiating like spokes, a few with hanging lichen',
        place='a dark spruce forest floor with moss'),
    'fir': dict(ru='Пихта', ua='Ялиця', name='silver fir', size=0.8,
        seedling='a small whorl of soft flat needles',
        foliage='soft flat dark green needles with silvery undersides',
        top='dense dark green conical crowns of soft flat needles, upright cones on the tops',
        old='flattened rounded nest-like tops on tall crowns',
        bark='smooth silvery grey bark',
        dead='silvery grey trunks with bare spoke-like branches',
        place='a shady mountain fir forest with moss and ferns'),
    'larch': dict(ru='Лиственница', ua='Модрина', name='European larch', size=0.85,
        seedling='a tiny tuft of soft light green needles',
        foliage='soft bright light green needle tufts',
        top='airy soft conical crowns of bright light green needle tufts, branches showing through',
        old='tall irregular crowns with long drooping branches',
        bark='red-brown deeply furrowed bark',
        dead='grey bare branches with a few small old cones and a broken top',
        place='a light mountain larch wood with grass'),
    'cedar': dict(ru='Кедр', ua='Кедр', name='cedar of Lebanon', size=1.1,
        seedling='a small cluster of short blue-green needles',
        foliage='clusters of short dark blue-green needles in flat horizontal layers',
        top='broad flat-topped crowns of horizontal layered plates of dark blue-green needle clusters',
        old='huge flat tabletop crowns made of wide horizontal tiers',
        bark='dark grey fissured bark',
        dead='wide horizontal bare grey branches in tiers',
        place='a dry mountain slope'),
    'juniper': dict(ru='Можжевельник', ua='Ялівець', name='common juniper', size=0.4,
        seedling='a tiny sprig of prickly grey-green needles',
        foliage='prickly grey-green to blue-green needles with dark blue berries',
        top='small dense clumps of prickly grey-green to blue-green needles, some narrow and columnar, some low and spreading, with dark blue berries',
        old='large sprawling clumps and twisted columns',
        bark='thin reddish-brown shredding bark',
        dead='twisted silver-grey dead stems',
        place='a dry heathland slope with grass and stones'),
    'apple': dict(ru='Яблоня', ua='Яблуня', name='apple', size=0.6,
        seedling='a few small oval serrated leaves on a short stem',
        foliage='mid-green oval leaves with small red-green apples',
        top='low broad rounded crowns of mid-green oval leaves dotted with small red-green apples',
        old='wide low crowns on gnarled leaning hollow trunks',
        bark='scaly grey-brown bark',
        dead='gnarled crooked branches on hollow leaning trunks',
        place='an old grassy orchard'),
    'pear': dict(ru='Груша', ua='Груша', name='pear', size=0.6,
        seedling='a few small glossy oval leaves on a short stem',
        foliage='glossy dark green leaves with a few small yellow-green pears',
        top='upright narrow pyramid-shaped crowns of glossy dark green leaves with a few small yellow-green pears',
        old='tall upright crowns on thick dark trunks',
        bark='dark grey bark cracked into small square plates',
        dead='steep upward dark branches',
        place='an old grassy orchard'),
    'cherry': dict(ru='Вишня', ua='Вишня', name='sour cherry', size=0.5,
        seedling='small glossy oval serrated leaves on a reddish stem',
        foliage='glossy green leaves with clusters of small dark red cherries',
        top='small rounded crowns of glossy green leaves with clusters of small dark red cherries',
        old='wide crowns on thin twisted trunks with drooping branches',
        bark='shiny red-brown bark with horizontal bands',
        dead='thin twisted branches with dried gum on the bark',
        place='an old grassy orchard'),
    'chestnut': dict(ru='Каштан', ua='Каштан', name='sweet chestnut', size=1.05,
        seedling='a pair of long narrow serrated leaves on a short stem beside an opened chestnut',
        foliage='long narrow glossy serrated leaves with pale spiny green husks',
        top='broad rounded crowns of long narrow glossy green leaves dotted with pale spiny green husks',
        old='huge wide crowns on massive spirally twisted trunks',
        bark='deeply furrowed grey-brown bark twisting in a spiral',
        dead='massive spirally twisted trunks with hollow cavities',
        place='a broadleaf hillside wood'),
    'hazel': dict(ru='Лещина', ua='Ліщина', name='hazel', size=0.55,
        seedling='a few small round soft hairy leaves on a short stem',
        foliage='round soft serrated leaves with clusters of green hazelnuts in leafy husks',
        top='low wide multi-stemmed bushy crowns of round soft green leaves',
        old='large sprawling clumps of many old stems from one base',
        bark='smooth shiny grey-brown bark on many thin stems',
        dead='clumps of thin grey stems fanning out from one base',
        place='the edge of a broadleaf wood'),
    'walnut': dict(ru='Грецкий орех', ua='Волоський горіх', name='walnut', size=1.0,
        seedling='a short stem with a first compound leaf of a few large leaflets beside a split walnut shell',
        foliage='large compound leaves of broad leathery leaflets with round green walnut husks',
        top='broad open rounded crowns of large compound leaves of broad leathery leaflets with round green walnut husks',
        old='very wide crowns on thick low-branching trunks',
        bark='silvery grey bark with deep diamond-shaped furrows',
        dead='thick pale grey limbs spreading wide',
        place='an old grassy orchard'),
    'apricot': dict(ru='Абрикос', ua='Абрикос', name='apricot', size=0.6,
        seedling='a few small heart-round glossy leaves on a reddish stem',
        foliage='round heart-shaped glossy leaves with small orange apricots',
        top='rounded spreading crowns of round glossy green leaves dotted with small orange apricots',
        old='wide crowns on crooked dark trunks',
        bark='dark reddish-brown cracked bark',
        dead='crooked dark branches with dried gum on the bark',
        place='an old grassy orchard on a sunny slope'),
    'plum': dict(ru='Слива', ua='Слива', name='plum', size=0.5,
        seedling='a few small oval serrated leaves on a reddish stem',
        foliage='oval dull green leaves with small dark blue-purple plums',
        top='small rounded upright crowns of oval green leaves dotted with small dark blue-purple plums',
        old='crowded crowns on thin leaning trunks with suckers at the base',
        bark='dark grey-brown bark',
        dead='thin dark crooked branches and suckers at the base',
        place='an old grassy orchard'),
}

MAP_TAIL = ('seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval '
            'world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency '
            'is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, '
            'no text, no borders, portrait 1026x1533')
MINI_TAIL = ('seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, '
             'only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure '
             'white background; no ground, no shadows, no text, no borders, portrait 1026x1533')
PHOTO_TAIL = ('{place}, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, '
              'no tools, no text, landscape 1536x1024')


def px(r, k):
    return f'{round(r[0] * k)} to {round(r[1] * k)} pixels'


def prompts(key, t, s):
    k = t['size']
    body = s['map'].format(**t)
    m = (f"Seamless tileable top-down overlay texture for a strategy game map, {body}, each crown {px(s['crown'], k)} across, "
         f"scattered unevenly and naturally, trees cover {s['cover']}, everything else fully transparent, {MAP_TAIL}")
    mini = (f"Seamless tileable top-down overlay texture for a small minimap, {body}, drawn larger and simpler, each crown "
            f"{px(s['crown'], k * 1.3)} across, trees cover {s['cover']}, {MINI_TAIL}")
    photo = f"Realistic landscape photograph of {s['photo'].format(**t)}, " + PHOTO_TAIL.format(**t)
    base = f"{key}_{s['n']}_{s['key']}"
    return [(f'{base}_map.png', 'Карта', m), (f'{base}_minimap.png', 'Мини-карта', mini), (f'{base}_photo.png', 'Фото клетки', photo)]


def main():
    md = ['# Промпты: деревья (World of Rulers, 22.12.2026)', '',
          'На каждое дерево 7 стадий, на каждую стадию три картинки:',
          '- **Карта:** слой поверх поверхности (луг, равнина и т.д.). Вид строго сверху, только деревья, фон прозрачный. '
          'Бесшовная плитка 1026×1533; одна плитка ≈ 4 гекса в ширину и 6 в высоту, гекс ≈ 256 пикселей. '
          'Размер крон в промпте задан в пикселях под этот масштаб.',
          '- **Мини-карта:** то же, крупнее и проще. Тоже прозрачный фон, 1026×1533.',
          '- **Фото клетки:** фото для страницы клетки, 1536×1024.',
          '',
          'Стадии 1–6 — как в Lands of Lords (Saplings, Young, Medium, Mature, High, Ancient); 7-я — мёртвые деревья без листьев и хвои.',
          '',
          'Если генератор не умеет прозрачный фон, пусть рисует на чисто белом — фон уберу скриптом, как у руд.',
          '',
          'Имя файла: `<дерево>_<стадия>_<вид>.png`, например `oak_4_mature_map.png`. Картинки — в папку своего дерева в «Деревья».',
          '',
          'Что я выбрал сам (можно поменять): листва летняя; кедр — ливанский, как в Lands of Lords (не сибирский/европейский); '
          'каштан — съедобный, как там же (не конский); в Lands of Lords у каждой стадии ещё 5 вариантов густоты — здесь густота задана самой стадией.',
          '',
          '| № | Стадия | Ключ |', '|---|---|---|']
    md += [f"| {s['n']} | {s['ru']} | {s['key']} |" for s in STAGES]
    md += ['', '| Дерево | Папка на Диске | Ключ |', '|---|---|---|']
    md += [f"| {t['ru']} | {t['ua']} | {k} |" for k, t in TREES.items()]
    tsv = ['file\ttree\tstage\tview\tprompt']
    for key, t in TREES.items():
        md += ['', f"## {t['ru']} ({t['ua']}, `{key}`)"]
        for s in STAGES:
            md += ['', f"### {s['n']}. {s['ru']}"]
            for fn, view, p in prompts(key, t, s):
                md += ['', f'{view} — `{fn}`:', '```', p, '```']
                tsv.append(f"{fn}\t{t['ru']}\t{s['ru']}\t{view}\t{p}")
    open(OUT_MD, 'w').write('\n'.join(md) + '\n')
    open(OUT_TSV, 'w').write('\n'.join(tsv) + '\n')
    print(len(TREES), 'trees,', len(tsv) - 1, 'prompts')


if __name__ == '__main__':
    main()
