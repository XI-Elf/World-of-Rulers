#!/usr/bin/env python3
"""Сборка статей справочника автора в enc/: python3 -I tools/enc50/build.py

enc/<язык>/<раздел>.json — список статей раздела: [{ k: адрес, s: подраздел, t: название, d: коротко }];
enc/<язык>/a/<адрес>.json — статья: { t: название, h: html }. Статьи, совпавшие с уже написанными
(типы местности, руды, деревья, площадь, рынок, перемещение), дополняют их: { at: 'раздел/подраздел/ключ' }.
Переводы — tools/enc50/tm/ (en.json, uk.json: шаблон фрагмента -> перевод; names.json: названия)."""
import html, json, os, re, shutil, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import enc50 as E
import hexgrid as H
from groups import regroup

ROOT = os.path.dirname(os.path.dirname(E.HERE))
OUT = os.path.join(ROOT, 'enc')
IMG = os.path.join(ROOT, 'enc-img')  # картинки автора к статьям: icon/<код>.webp, photo/<код>.<расширение> (tools/enc50/images.py)
LANGS = ('en', 'uk', 'ru')


def have(kind):
    d = os.path.join(IMG, kind)
    # код -> расширение файла (картинки автора лежат как есть: значки .webp, фото .png/.webp/.jpg)
    return {os.path.splitext(f)[0]: os.path.splitext(f)[1][1:] for f in os.listdir(d)
            if f.lower().endswith(('.webp', '.png', '.jpg'))} if os.path.isdir(d) else {}

# Фэнтези (автор 29.12.2026: «всё фентези из справочника и игры убрать, кроме культов»)
FANTASY = {'r940', 'r953', 'r618', 'r803', 'r549', 'r591', 'r244', 'r443', 'r356',
           'r1213', 'r1639', 'r1456'}  # 30.12: Тени, Телепатический контакт, Одушевление (автоматоны с ИИ)
# Служебные статьи другой игры (автор 30.12.2026: «ці записи забери»): администрация игры, модераторы, Эндшпиль и его награда
META = {'r807', 'r1627', 'r1264', 'r834', 'r861', 'r868', 'r874', 'r1049', 'r1079', 'r1081', 'r1123', 'r1135', 'r1209', 'r1229', 'r462'}
# Предложения о токенах, премиуме и «быть в сети» — правила чужого сайта, а не игры
META_SENT = re.compile(r'токен|премиум|он-лайн|в сети')
FANTASY |= META
# Административные здания, которые не строятся (автор 02.01.2027: «Башня закона и Башню администратора не игровые объекты они не
# строятся . Это административные здания. Убери их вообще из игры»)
ADMIN = {'r267', 'r268'}
FANTASY |= ADMIN
FANTASY |= H.DROP  # стороны север и юг, которых у гекса нет

# Статьи, которые уже есть в энциклопедии: русское название в справочнике -> раздел/подраздел/ключ
EXISTING = {
    'Берег': 'geology/shores/bank', 'Болото': 'geology/shores/marsh', 'Побережье': 'geology/shores/coast',
    'Луг': 'geology/plains/meadow', 'Базальтовые скалы': 'geology/mountains/basalt', 'Гранитные скалы': 'geology/mountains/granite',
    'Известняк - местность': 'geology/mountains/limestone', 'Песчаник - местность': 'geology/mountains/sandstone',
    'Месторождение железа': 'resources/ores/iron', 'Месторождение меди': 'resources/ores/copper', 'Месторождение олова': 'resources/ores/tin',
    'Месторождение свинца': 'resources/ores/lead', 'Месторождение серебра': 'resources/ores/silver', 'Месторождение золота': 'resources/ores/gold',
    'Дубы': 'resources/trees/oak', 'Березы': 'resources/trees/birch', 'Сосны': 'resources/trees/pine',
    'Площадь': 'buildings/public/square', 'Рыночная площадь': 'buildings/public/market',
    'Движение': 'actions/travel/move', 'Морской вояж': 'actions/travel/voyage', 'Вторжение': 'actions/travel/intrusion',
    'Запрос доступа': 'actions/travel/access', 'Право прохода': 'actions/travel/passage',
}
LEGEND = {'Числа и игровые параметры': ('Numbers and game parameters', 'Числа та ігрові параметри', 'Числа и игровые параметры'),
          'Меры и единицы': ('Measures and units', 'Міри та одиниці', 'Меры и единицы'),
          'Как читать спрос и температуру': ('How to read demand and temperature', 'Як читати попит і температуру', 'Как читать спрос и температуру')}
TECH_SUFFIX = {'местность', 'Элементы и ресурсы', 'постройка', 'Действия и механики', 'навык', 'действие'}
# Подписи полей
LABELS = {
    'Описание и роль': ('Description', 'Опис'), 'Характеристики и параметры': ('Properties', 'Характеристики'),
    'Как создать / получить / активировать (вход)': ('How to make or obtain', 'Як створити або отримати'),
    'Место / интерфейс': ('Where', 'Де'), 'Стоимость / рецепт': ('Cost and recipe', 'Вартість і рецепт'),
    'Время / перезарядка': ('Time', 'Час'), 'Предварительные условия': ('Requirements', 'Попередні умови'),
    'Применение и зависимости (выход)': ('Use', 'Застосування'), 'Хранение': ('Storage', 'Зберігання'),
    'Снаряжение': ('Equipment', 'Спорядження'), 'Входит в требования': ('Required for', 'Потрібне для'),
    'Производство на объектах': ('Produced at', 'Виробляють у'), 'Находки': ('Finds', 'Знахідки'),
    'Обучение': ('Training', 'Навчання'), 'Производство': ('Production', 'Виробництво'),
    'Выпускаемая продукция': ('Products', 'Продукція'), 'Связанные навыки': ('Related skills', 'Пов’язані навички'),
    'Обучение юнитов': ('Unit training', 'Навчання юнітів'), 'Специализации': ('Specialisations', 'Спеціалізації'),
    'Специалисты и уровень навыка': ('Specialists and skill level', 'Фахівці й рівень навички'), 'Сырьё': ('Raw materials', 'Сировина'),
    'Реликвии': ('Relics', 'Реліквії'), 'Уникальные объекты': ('Unique objects', 'Унікальні об’єкти'),
    'Местность': ('Terrain', 'Місцевість'), 'Боеприпасы': ('Ammunition', 'Боєприпаси'), 'Здания': ('Buildings', 'Будівлі'),
    'Связанное действие': ('Related action', 'Пов’язана дія'), 'Связанный навык': ('Related skill', 'Пов’язана навичка'),
}


def load(name):
    return json.load(open(os.path.join(E.HERE, 'tm', name), encoding='utf-8'))


def slugify(s):
    s = re.sub(r"['’]", '', s.lower())
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-') or 'x'


def place(a):
    """-> (раздел, подраздел) для статьи справочника."""
    sec = E.CAT_SEC.get(a['cat'])
    fields = {b['k'] for b in a['blocks'] if b['t'] == 'f'}
    desc = next((b['v'] for b in a['blocks'] if b['t'] == 'f' and b['k'] == 'Описание и роль'), '')
    if sec == 1:
        if a['title'].startswith(('Месторождение', 'Залежи')): return 'resources', 'ores'
        if 'Находки' in fields: return 'geology', 'terrain'
        return 'resources', 'materials'
    if sec == 2:
        if desc.startswith('Реликвия'): return 'items', 'relics'
        if any(b['t'] == 'h' and b['v'].startswith('Стадии') for b in a['blocks']): return 'buildings', 'structures'
        # предмет — то, что весит, потребляется, производится на объектах или служит снаряжением;
        # мастерские («специализация»), посадки и помещения («выпускаемая продукция») и прочее — сооружения
        allt = ' '.join(b['v'] for b in a['blocks'])
        if 'Специализация' in allt or 'Выпускаемая продукция' in fields: return 'buildings', 'structures'
        if re.search(r'Масса|Потребление', allt) or fields & {'Производство на объектах', 'Снаряжение'}: return 'items', 'goods'
        return 'buildings', 'structures'
    if sec == 3:
        return ('units', 'positions') if re.search(r'Должность в организации', desc + ' '.join(b['v'] for b in a['blocks'])) else ('units', 'people')
    if sec == 4: return 'organizations', 'orgs'
    if a['skill']: return 'skills', 'skills'
    where = ' '.join(b['v'] for b in a['blocks'] if b['t'] == 'f' and b['k'] == 'Место / интерфейс')
    if where.startswith('Альманах'): return 'almanac', 'holidays'
    return 'actions', 'mechanics'


def main():
    arts, extra = E.parse(H.apply_source(E.read_source()))  # текст под гексы: hexgrid.py
    gods = {a['id'] for a in arts if E.is_god_article(a)}
    keep = [a for a in arts if a['id'] not in gods]
    screws = {'id': E.SCREWS, 'title': 'Винты', 'suffix': None}  # статьи нет, но слово в чужих статьях надо узнать
    names_re = E.Names(keep + [screws])
    titles_ru = {a['id']: E.full_title(a) for a in keep + [screws]}
    tm = {lang: H.migrate_tm(load(f'{lang}.json'), lang) for lang in ('en', 'uk')}
    nm = H.names(load('names.json'))

    def tr_name(ru, lang):
        if lang == 'ru' or ru is None: return ru
        e = nm.get(ru)
        return e[lang] if e else ru

    def art_title(a, lang, slug=False):
        t = tr_name(a['title'], lang) if not (lang == 'en' and a['en'] and not re.search('[А-Яа-я]', a['en'])) else a['en']
        # служебные приписки справочника («- постройка», «- местность»…) различали одноимённые статьи в одном файле;
        # в энциклопедии они стоят в разных разделах, и в названии их нет (адрес статьи прежний)
        if a['suffix'] and (slug or a['suffix'] not in TECH_SUFFIX):
            t += f" - {tr_name(a['suffix'], lang)}"
        return t

    # адреса статей
    url, used, entries = {}, set(), []
    for a in keep:
        if a['id'] in FANTASY: continue
        at = EXISTING.get(E.full_title(a))
        if at:
            url[a['id']] = '/encyclopedia/' + at
            entries.append((a, None, None, None, at)); continue
        sec, sub = regroup(a, *place(a))
        base = slugify(art_title(a, 'en', slug=True)); slug, n = base, 1
        while slug in used: n += 1; slug = f'{base}-{n}'
        used.add(slug)
        url[a['id']] = f'/encyclopedia/{sec}/{sub}/{slug}'
        entries.append((a, sec, sub, slug, None))
    for st in extra['stats']:
        slug = 'attr-' + st['code'].lower()
        url[st['id']] = f'/encyclopedia/skills/attributes/{slug}'
    url['tableSkills'] = '/encyclopedia/skills/skills'

    stat_title = {st['id']: st for st in extra['stats']}
    # код статьи справочника (rN, statXX) -> адрес: по нему tools/enc50/images.py берёт картинки автора
    json.dump(dict(sorted(url.items())), open(os.path.join(E.HERE, 'codes.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    icons, photos = have('icon'), have('photo')

    def pics(code):  # c — код статьи, если у неё есть значок; p — расширение полного фото, если оно есть
        if code not in icons: return {}
        return {'c': code, 'p': photos[code]} if code in photos else {'c': code}

    def title_of(rid, lang):
        if rid in stat_title: return tr_name(stat_title[rid]['title'], lang)
        a = next((x for x in keep if x['id'] == rid), None)
        return art_title(a, lang) if a else None

    title_cache = {}

    def tt(rid, lang):
        k = (rid, lang)
        if k not in title_cache: title_cache[k] = title_of(rid, lang)
        return title_cache[k]

    SENT, SCREW = '\x00X\x00', '\x02'

    def render_slot(lang):
        def r(kind, v):
            if kind == '#':
                return v if lang == 'ru' else v
            if kind == 'E':
                return f'[{v}]\x01'  # английский термин в скобках; \x01 — не ссылка
            rid, low = (v if kind == 'L' else (v, False))
            if rid == E.SCREWS: return SCREW
            if rid in FANTASY: return SENT
            t = tt(rid, lang) or ''
            if low: t = t[:1].lower() + t[1:]
            return f'[{t}](#{rid})'
        return r

    def no_screws(s, lang):
        """«Гвозди / Винты 3» — «Гвозди 3», «Винты 4» — «Гвозди 4», а в перечислениях без количества винты выпадают."""
        if SCREW not in s: return s
        s = re.sub(rf'(\[[^\]]*\]\(#{E.NAILS}\)) / {SCREW}', r'\1', s)
        s = re.sub(rf'{SCREW}(?= \d)', lambda m: f'[{tt(E.NAILS, lang)}](#{E.NAILS})', s)
        return re.sub(rf', "?{SCREW}"?(?=[,.]|$)|"?{SCREW}"?, ', '', s)

    def drop_sentinel(s):
        """Убирает из перечисления исключённые статьи: элементы через «, » и варианты через « / »; без перечисления — всю фразу."""
        if SENT not in s: return s
        m = re.match(r'^(.*?(?::| - ))(.+?)([.]?)$', s)
        if m and SENT in m.group(1): return ''
        head, body, tail = m.groups() if m else ('', s[:-1] if s.endswith('.') else s, '.' if s.endswith('.') else '')
        if not m and ', ' not in body and ' / ' not in body: return ''
        items = []
        for x in body.split(', '):
            alts = [a for a in x.split(' / ') if SENT not in a]
            if alts: items.append(' / '.join(alts))
        return head + ', '.join(items) + tail if items else ''

    missing = set()
    echo = [0]

    def text(v, lang, gods_filter=True):
        if gods_filter: v = E.drop_gods(v, gods)
        out = []
        for s in E.sentences(v):
            if META_SENT.search(s): continue
            tpl, slots = E.normalize(s, names_re, titles_ru)
            if lang != 'ru' and re.search('[А-Яа-яЁё]', tpl):
                t = tm[lang].get(tpl)
                if t is None: missing.add(tpl); t = tpl
            else:
                t = tpl
            t = drop_sentinel(no_screws(E.fill(t, slots, render_slot(lang)), lang))
            if t: out.append(t)
        return ' '.join(out)

    def md(s):
        """Markdown фрагмента -> html. Ссылки (#id) — на адреса статей; исключённые — простым текстом."""
        parts, last = [], 0
        for m in re.finditer(r'\[([^\]]*)\](\(#([A-Za-z0-9]+)\)|\x01)', s):
            parts.append(html.escape(s[last:m.start()], quote=False))
            label = html.escape(m.group(1), quote=False)
            if m.group(2) == '\x01':
                parts.append(f'[{label}]')
            else:
                u = url.get(m.group(3))
                parts.append(f'<a href="{u}" data-nav>{label}</a>' if u else label)
            last = m.end()
        parts.append(html.escape(s[last:], quote=False))
        h = ''.join(parts)
        h = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', h)
        h = re.sub(r'(?<![\w*])\*([^*\s][^*]*?)\*(?!\w)', r'<i>\1</i>', h)
        return h

    def label(k, lang):
        if lang == 'ru': return k
        return LABELS.get(k, (k, k))[0 if lang == 'en' else 1]

    def plain(s):
        s = re.sub(r'\[([^\]]*)\](\(#[A-Za-z0-9]+\)|\x01)', r'\1', s)
        return re.sub(r'[\s"«».,:!-]+', ' ', s).strip().lower()

    def no_echo(v, a, lang):
        """Описание без предложений, которые только повторяют название статьи («Мост. Мост через реку…»)."""
        names = {plain(art_title(a, lang)), plain(art_title(a, lang, slug=True)), plain(tr_name(a['title'], lang) or '')}
        if lang == 'en' and a['en']: names.add(plain(a['en']))
        keep = [x for x in E.sentences(v) if plain(x) not in names]
        # «Восточные ворота. склад 10 куб. иней…» — название с точкой перед строчной буквой
        if keep:
            m = re.match(r'^("?(?:\[[^\]]*\]\(#[A-Za-z0-9]+\)|[^.]+)"?)\. (?=[a-zа-яіїєґё])', keep[0])
            if m and plain(m.group(1)) in names:
                rest = keep[0][m.end():]
                keep[0] = rest[:1].upper() + rest[1:]
        echo[0] += ' '.join(keep) != v
        return ' '.join(keep)

    def body(blocks, lang, a=None):
        out, ul = [], False
        for b in blocks:
            if b['t'] == 'f' and b['k'] == 'Культы': continue
            v = text(b['v'], lang) if b['v'] else ''
            if a and b['t'] == 'f' and b['k'] == 'Описание и роль': v = no_echo(v, a, lang)
            if b['t'] == 'f' and not v and b['d'] == 0 and b['k'] != 'Как создать / получить / активировать (вход)': continue
            if b['t'] == 'f' and b['d'] == 1 and not v: continue
            if b['t'] == 'li':
                if not v: continue
                if not ul: out.append('<ul class="e50-ul">'); ul = True
                out.append(f'<li>{md(v)}</li>'); continue
            if ul: out.append('</ul>'); ul = False
            if b['t'] == 'f':
                cls = 'e50-f' + (' e50-sub' if b['d'] else '')
                lb = html.escape(label(b['k'], lang))
                out.append(f'<p class="{cls}"><b>{lb}:</b> {md(v)}</p>' if v else f'<p class="{cls}"><b>{lb}</b></p>')
            elif b['t'] == 'h':
                out.append(f'<h3 class="e50-h">{md(v)}</h3>')
            else:
                out.append(f'<p>{md(v)}</p>')
        if ul: out.append('</ul>')
        return ''.join(out)

    def short(a, lang):
        d = next((b['v'] for b in a['blocks'] if b['t'] == 'f' and b['k'] == 'Описание и роль'), '')
        s = no_echo(text(d, lang), a, lang)
        s = re.sub(r'\[([^\]]*)\](\(#[A-Za-z0-9]+\)|\x01)', lambda m: m.group(1) if m.group(2) != '\x01' else f'[{m.group(1)}]', s)
        s = s.replace('**', '')
        m = re.match(r'^.*?[.!?](?=\s|$)', s)
        return (m.group(0) if m else s)[:240]

    def lines_blocks(lines):
        bl = []
        for ln in lines:
            m = re.match(r'^\* (.*)$', ln)
            if m: bl.append({'t': 'li', 'v': m.group(1)}); continue
            m = re.match(r'^\*\*(.+)\*\*$', ln)
            if m: bl.append({'t': 'h', 'v': m.group(1)}); continue
            bl.append({'t': 'p', 'v': ln})
        return bl

    if os.path.isdir(OUT): shutil.rmtree(OUT)
    counts = {}
    for lang in LANGS:
        os.makedirs(f'{OUT}/{lang}/a', exist_ok=True)
        lists = {}
        for a, sec, sub, slug, at in entries:
            h = body(a['blocks'], lang, a)
            if at:
                key = at.replace('/', '~')
                json.dump({'at': at, 'h': h, **pics(a['id'])}, open(f'{OUT}/{lang}/a/{key}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
                continue
            t = art_title(a, lang)
            json.dump({'t': t, 'h': h, **pics(a['id'])}, open(f'{OUT}/{lang}/a/{slug}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
            lists.setdefault(sec, []).append({'k': slug, 's': sub, 't': t, 'd': short(a, lang), **pics(a['id'])})
        for st in extra['stats']:
            slug = 'attr-' + st['code'].lower()
            t = f"{tr_name(st['title'], lang)} ({st['code']})"
            bl = lines_blocks([text(ln, lang, False) for ln in st['lines']])
            h = ''.join(f'<p>{md(b["v"])}</p>' if b['t'] == 'p' else
                        f'<h3 class="e50-h">{md(b["v"])}</h3>' if b['t'] == 'h' else
                        f'<li>{md(b["v"])}</li>' for b in bl)
            h = re.sub(r'((?:<li>.*?</li>)+)', r'<ul class="e50-ul">\1</ul>', h)
            json.dump({'t': t, 'h': h, **pics(st['id'])}, open(f'{OUT}/{lang}/a/{slug}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
            first = text(st['lines'][0], lang, False) if st['lines'] else ''
            lists.setdefault('skills', []).insert(len([x for x in lists.get('skills', []) if x['s'] == 'attributes']),
                                                  {'k': slug, 's': 'attributes', 't': t, 'd': re.sub(r'\[([^\]]*)\]\(#\w+\)', r'\1', first), **pics(st['id'])})
        # условные обозначения — в альманахе
        for i, blk in enumerate(b for b in extra['legend'] if b['h'] in ('Числа и игровые параметры', 'Меры и единицы', 'Как читать спрос и температуру')):
            slug = ['notation-numbers', 'notation-units', 'notation-demand'][i]
            rows, h = [], []
            for raw in blk['lines']:
                ln = H.units_line(raw, lang) or text(raw, lang, False)
                if raw.startswith('|'):
                    if raw.startswith('|---'): continue
                    rows.append([c.strip() for c in ln.strip().strip('|').split('|')]); continue
                if rows: h.append(table(rows, md)); rows = []
                h.append(f'<p>{md(ln[2:] if ln.startswith("- ") else ln)}</p>')
            if rows: h.append(table(rows, md))
            t = LEGEND[blk['h']][LANGS.index(lang)]
            json.dump({'t': t, 'h': ''.join(h)}, open(f'{OUT}/{lang}/a/{slug}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
            lists.setdefault('almanac', []).insert(i, {'k': slug, 's': 'notation', 't': t, 'd': ''})
        intro = ' '.join(text(ln, lang, False) for ln in extra['stats_intro'][:1])
        lists['_skills_intro'] = re.sub(r'\[([^\]]*)\]\(#\w+\)', r'\1', intro)
        for sec, items in lists.items():
            if sec.startswith('_'): continue
            json.dump(items, open(f'{OUT}/{lang}/{sec}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
            counts.setdefault(sec, len(items))
        # картинки автора к уже написанным статьям (площадь, рынок…): адрес раздел/подраздел/ключ -> код
        if lang == LANGS[0]:
            json.dump({at: pics(a['id']) for a, _, _, _, at in entries if at and pics(a['id'])},
                      open(f'{OUT}/written.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        json.dump({'skillsIntro': lists['_skills_intro']}, open(f'{OUT}/{lang}/meta.json', 'w', encoding='utf-8'), ensure_ascii=False)
    print('статьи по разделам:', counts, 'дополняют написанные:', sum(1 for e in entries if e[4]))
    print('повторов названия убрано (в описаниях и строках списков, на трёх языках):', echo[0])
    print('исключены: богов', len(gods), 'фэнтези', len(FANTASY))
    if missing:
        print('НЕТ ПЕРЕВОДА', len(missing)); [print('  ', m[:150]) for m in list(missing)[:20]]


def table(rows, md):
    head, *data = rows
    th = ''.join(f'<th>{md(c)}</th>' for c in head)
    tb = ''.join('<tr>' + ''.join(f'<td>{md(c)}</td>' for c in r) + '</tr>' for r in data)
    return f'<table class="e50-t"><tr>{th}</tr>{tb}</table>'


if __name__ == '__main__':
    main()
