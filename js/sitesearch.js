// Поиск в полосе вкладок: статьи энциклопедии (по названию на текущем языке) и клетка по коду.
// Игроков, организаций и тем форума здесь пока нет — искать их станет можно, когда они появятся.
// Модуль без DOM (тесты в node).
import { TREE } from './enctree.js';
import { parseCode } from './coords.js';
import { t, locale } from './i18n.js';
import { signedInNow } from './navstrings.js';
import { loadedLists, loadAll } from './encdata.js';

/** Списки статей справочника грузятся при первом открытии поиска; cb — перерисовать результаты. */
export function onReady(cb) { loadAll().then(cb, () => {}); }

const norm = (s) => s.toLocaleLowerCase(locale()).replace(/ё/g, 'е');

/** Результаты поиска: [{ title, where, href }]; не больше limit. */
export function search(query, limit = 8, signedIn = signedInNow()) {
  const q = norm(query.trim());
  if (!q) return [];
  const out = [];
  // клетка открывается только игрокам, поэтому гостю код клетки не предлагается
  if (signedIn) try {
    const { canonical } = parseCode(query);
    out.push({ title: canonical, where: t('search.cell'), href: `/map/${canonical}` });
  } catch { /* не код клетки */ }
  const starts = [], inside = [];
  for (const [sec, node] of Object.entries(TREE)) {
    for (const sub of node.subs) {
      for (const item of sub.items) {
        const title = t(item.title), n = norm(title);
        const hit = { title, where: `${t('enc.title')} · ${t(`enc.sub.${sub.key}`)}`, href: `/encyclopedia/${sec}/${sub.key}/${item.key}` };
        if (n.startsWith(q) || n.split(/[\s-]+/).some((w) => w.startsWith(q))) starts.push(hit);
        else if (n.includes(q)) inside.push(hit);
      }
    }
  }
  for (const x of loadedLists()) {
    const n = norm(x.t);
    const hit = { title: x.t, where: `${t('enc.title')} · ${t(`enc.sub.${x.s}`)}`, href: `/encyclopedia/${x.sec}/${x.s}/${x.k}` };
    if (n.startsWith(q) || n.split(/[\s-]+/).some((w) => w.startsWith(q))) starts.push(hit);
    else if (n.includes(q)) inside.push(hit);
  }
  return out.concat(starts, inside).slice(0, limit);
}
