"""Энциклопедия-справочник автора (Encyclopedia-50-RU.md): разбор, отбор и разбиение текста на фрагменты.

Общая часть для make_segments.py (фрагменты для перевода) и build.py (файлы data/enc/).
Фрагмент — предложение, в котором ссылки, названия статей, числа и английские термины в [ ]
заменены метками ⟦L1⟧, ⟦N1⟧, ⟦#1⟧, ⟦E1⟧. Одинаковые фрагменты переводятся один раз.
"""
import gzip, json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.join(HERE, 'source.md.gz')

CAT_SEC = {'Элементы и ресурсы': 1, 'Предметы и сооружения': 2, 'Юниты и персонажи': 3,
           'Организации и фракции': 4, 'Действия и механики': 5, 'Действия и механики - Навыки': 5}

# Боги-покровители культов и реликвии с их именами — персонажи другой игры, в энциклопедию не входят
# (решение автора игры ещё не принято). Упоминания в других статьях убираются.
GOD_RE = re.compile(r"(?<![\wА-Яа-яЁё])(?:Байгон|Бизус|Каабе|Каллаш|Кастау|Кро|Ов[эе] Аш|Про Зак|Рико Ри|Riko Re|Рсел'Ор|Ургос|Финдус)"
                    r"(?:а|у|ом|е|ы)?(?![\wА-Яа-яЁё])")


def read_source(path=SOURCE):
    op = gzip.open if path.endswith('.gz') else open
    with op(path, 'rt', encoding='utf-8') as f:
        return no_screws(f.read())


# Винтов в игре нет (автор 01.01.2027): их статья не входит, в рецептах на их месте гвозди (сам справочник пишет «Гвозди / Винты»).
# Статья о гвоздях получает то, для чего нужны были только винты. Упоминания в остальных статьях меняет build.py — после перевода.
SCREWS, NAILS = 'r19', 'r23'


def no_screws(md):
    part = lambda rid: re.search(rf'<a id="{rid}"></a>.*?(?=<a id=)', md, re.S).group(0)
    need = re.compile(r'(\* \*\*Входит в требования:\*\* )(.*)\.')
    old, nails = part(SCREWS), part(NAILS)
    links = list(dict.fromkeys(need.search(nails)[2].split(', ') + need.search(old)[2].split(', ')))
    links.sort(key=lambda s: s.lower().replace('ё', 'е'))
    new = need.sub(lambda m: m[1] + ', '.join(links) + '.', nails)
    new = new.replace('Укладка паркета 5.', 'Укладка паркета 5, Инженерия 10, Столярство 5, Плотничество 5.')
    return md.replace(nails, new).replace(old, '')


def parse(md):
    """-> (articles, extra) где extra — вступление 5.1, характеристики, таблица навыков, условные обозначения."""
    lines = md.split('\n')
    arts, cur, field, pending = [], None, None, None
    noid = 0
    extra = {'legend': [], 'stats_intro': [], 'stats': [], 'skills_table': []}
    mode = None  # 'legend' | 'stats_intro' | 'stat' | 'skills_table'
    stat = None
    for i, ln in enumerate(lines):
        m = re.match(r'<a id="([^"]+)"></a>\s*$', ln)
        if m:
            pending = m.group(1)
            continue
        if ln.startswith('## '):
            cur = field = None
            mode = 'legend' if ln.startswith('## Условные') else None
            if ln.startswith('## Содержание'): mode = 'toc'
            continue
        if ln.startswith('### '):
            h = ln[4:].strip()
            if h.startswith('5.1.'): mode, cur = 'stats_intro', None; continue
            if h.startswith('5.2.'): mode, cur = 'skills_table', None; continue
            if h.startswith('5.3.'): mode, cur = None, None; continue
            if mode in ('legend', 'toc'):
                extra['legend'].append({'h': h, 'lines': []}); mode = 'legend'; cur = None; continue
            mm = re.match(r'^(.*?)(?: \[([^\]]+)\])?(?: - (.+))?$', h)
            aid = pending if pending and pending.startswith('r') else None
            if not aid:
                noid += 1; aid = f'x{noid}'
            cur = {'id': aid, 'line': i + 1, 'h': h, 'title': mm.group(1), 'en': mm.group(2), 'suffix': mm.group(3), 'blocks': []}
            arts.append(cur); pending = None; field = None; mode = 'art'
            continue
        if ln.startswith('#### '):
            h = ln[5:].strip()
            mm = re.match(r'^(.*?) \[(\w+)\]$', h)
            stat = {'id': pending, 'title': mm.group(1), 'code': mm.group(2), 'lines': []}
            extra['stats'].append(stat); pending = None; mode = 'stat'
            continue
        if mode == 'legend':
            if extra['legend'] and ln.strip(): extra['legend'][-1]['lines'].append(ln)
            continue
        if mode == 'stats_intro':
            if ln.strip(): extra['stats_intro'].append(ln)
            continue
        if mode == 'stat':
            if ln.strip() and not ln.startswith('[К таблице'): stat['lines'].append(ln)
            continue
        if mode == 'skills_table':
            if ln.startswith('|') and not ln.startswith('|---') and not ln.startswith('| Навык '):
                extra['skills_table'].append([c.strip() for c in ln.strip().strip('|').split('|')])
            elif ln.strip() and not ln.startswith('|'):
                extra.setdefault('skills_intro', []).append(ln)
            continue
        if mode != 'art' or cur is None:
            continue
        m = re.match(r'^\* \*\*(.+?):\*\*\s?(.*)$', ln)
        if m:
            field = {'t': 'f', 'k': m.group(1), 'v': m.group(2), 'd': 0}
            cur['blocks'].append(field); continue
        m = re.match(r'^  \* \*(.+?):\*\s?(.*)$', ln)
        if m:
            cur['blocks'].append({'t': 'f', 'k': m.group(1), 'v': m.group(2), 'd': 1}); continue
        if not ln.strip() or ln.startswith('[К таблице'):
            continue
        m = re.match(r'^\*\*(.+)\*\*$', ln)
        if m:
            cur['blocks'].append({'t': 'h', 'v': m.group(1)}); continue
        m = re.match(r'^\* (.*)$', ln)
        if m:
            cur['blocks'].append({'t': 'li', 'v': m.group(1)}); continue
        cur['blocks'].append({'t': 'p', 'v': ln})
    for a in arts:
        cat = next((b['v'] for b in a['blocks'] if b['t'] == 'f' and b['k'] == 'Категория'), None)
        a['cat'] = cat
        a['skill'] = cat == 'Действия и механики - Навыки'
        a['blocks'] = [b for b in a['blocks'] if not (b['t'] == 'f' and b['k'] == 'Категория')]
    return arts, extra


def full_title(a):
    return a['title'] + (f" - {a['suffix']}" if a['suffix'] else '')


def is_god_article(a):
    return a['cat'] == 'Организации и фракции' and bool(GOD_RE.fullmatch(a['title'])) or \
        a['cat'] == 'Предметы и сооружения' and bool(GOD_RE.search(a['title']))


SENT_SPLIT = re.compile(r'(?<=[.!?])\s+(?=[А-ЯЁA-Z"«\[*(])')
LINK_RE = re.compile(r'\[([^\]]*)\]\(#([A-Za-z0-9]+)\)')


def sentences(text):
    return [s for s in SENT_SPLIT.split(text) if s]


def drop_gods(text, excluded_ids):
    """Убирает из текста упоминания богов: пункты перечислений, а предложение — если от него ничего не осталось."""
    def bad(s):
        return GOD_RE.search(LINK_RE.sub(lambda m: m.group(1), s)) or any(m.group(2) in excluded_ids for m in LINK_RE.finditer(s))
    out = []
    for s in sentences(text):
        if not bad(s):
            out.append(s); continue
        # перечисление «Заголовок: a, b, c.» или «Заголовок - a, b.»
        m = re.match(r'^(.*?(?::| - ))(.+?)(\.?)$', s)
        if m and not bad(m.group(1)):
            items = [x for x in m.group(2).split(', ') if not bad(x)]
            keep = [x for x in items if not re.fullmatch(r'при молитве среднего качества|зависит от расстояния|для всех юнитов домена', x)]
            if keep:
                out.append(m.group(1) + ', '.join(items) + m.group(3))
        # прочее предложение с именем бога выбрасывается
    return ' '.join(out)


class Names:
    """Названия статей в тексте: точное совпадение (с заглавной) -> метка ⟦N⟧."""

    def __init__(self, arts):
        self.by_name = {}
        for a in arts:
            for n in (full_title(a), a['title']):
                if n and len(n) > 2:
                    self.by_name.setdefault(n, a['id'])
        alts = sorted(self.by_name, key=len, reverse=True)
        self.re = re.compile(r'(?<![\wА-Яа-яЁё⟦])(' + '|'.join(re.escape(n) for n in alts) + r')(?![\wА-Яа-яЁё])')


NUM_RE = re.compile(r'(?:(?<=x)|(?<![\wА-Яа-яЁё⟦]))[-+]?\d+(?:\.\d+)?(?![\wА-Яа-яЁё])')
EN_RE = re.compile(r'\[([^\]]+)\](?!\()')


def normalize(s, names, titles_by_id):
    """Предложение -> (шаблон, слоты). Слоты: [('L', id, lower), ('N', id), ('#', '12'), ('E', 'term')]."""
    slots = []
    counters = {'L': 0, 'N': 0, '#': 0, 'E': 0}

    def put(kind, val):
        counters[kind] += 1
        slots.append((kind, counters[kind], val))
        return f'⟦{kind}{counters[kind]}⟧'

    def link(m):
        text, rid = m.group(1), m.group(2)
        title = titles_by_id.get(rid)
        if title is not None and text.lower() == title.lower():
            return put('L', (rid, text[:1].islower()))
        return m.group(0)  # склонённое название — переводчик видит его как есть, ссылка (#id) сохраняется

    # английские термины в [ ] (кроме ссылок) — без перевода
    s = EN_RE.sub(lambda m: put('E', m.group(1)), s)
    # ссылки со склонённым текстом прячем на время, чтобы их не задели названия и числа
    hidden = []
    def hide(m):
        if link_ok(m, titles_by_id):
            return link(m)
        hidden.append(m.group(0))
        return f'⟦H{len(hidden)}⟧'
    s = LINK_RE.sub(hide, s)
    s = names.re.sub(lambda m: put('N', names.by_name[m.group(1)]), s)
    s = NUM_RE.sub(lambda m: put('#', m.group(0)), s)
    for i, h in enumerate(hidden, 1):
        s = s.replace(f'⟦H{i}⟧', h)
    return s, slots


def link_ok(m, titles_by_id):
    t = titles_by_id.get(m.group(2))
    return t is not None and m.group(1).lower() == t.lower()


def fill(template, slots, render):
    """Обратно: шаблон (переведённый) + слоты -> текст. render(kind, val) -> строка."""
    def sub(m):
        kind, n = m.group(1), int(m.group(2))
        for k, i, v in slots:
            if k == kind and i == n:
                return render(kind, v)
        raise KeyError(m.group(0))
    return re.sub(r'⟦([LN#E])(\d+)⟧', sub, template)
