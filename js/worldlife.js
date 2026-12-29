// «Жизнь мира» на начальной странице вошедшего игрока (выбор автора игры, 28.12.2026): самые новые лорды
// и самые новые домены мира. Данные — функция сервера world_life (миграция 20261229154446_world_life):
// лорды открыты всем, домены — только вошедшему игроку. Ничего не придумывается: пусто в мире — блока нет.
import { t, locale } from './i18n.js';
import { esc } from './common.js';
import { nm } from './translit.js';
import { lordMiniature } from './lordart.js';
import './worldlifestrings.js';
import './startstrings.js'; // «Дом …» (lord.house)

const day = (iso) => new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'long' });

/** Разметка блока по ответу сервера ({ lords, domains }); пустая строка, если показывать нечего. */
export function worldLifeHtml(life) {
  const lords = life?.lords ?? [], domains = life?.domains ?? [];
  if (!lords.length && !domains.length) return '';
  const lordRow = (l) => `<li class="st-life-row"><span class="rt-lord"><span class="rt-face">${l.look ? lordMiniature(l.look, l.sex) : ''}</span>
    <span class="rt-name"><b><a href="/lord/${Number(l.id)}">${esc(nm(l.name))}</a></b><span>${esc(t('lord.house', { house: nm(l.house) }))}</span></span></span>
    <time datetime="${esc(l.born)}">${esc(day(l.born))}</time></li>`;
  const domainRow = (d) => `<li class="st-life-row"><span class="rt-name"><b><a href="/settlement/${Number(d.id)}">${esc(nm(d.name))}</a></b>
    <span><a href="/lord/${Number(d.lord_id)}">${esc(nm(d.lord))}</a>, ${esc(t('lord.house', { house: nm(d.house) }))}</span></span>
    <time datetime="${esc(d.founded)}">${esc(day(d.founded))}</time></li>`;
  const part = (key, list, row) => (list.length ? `<h3>${esc(t(key))}</h3><ul>${list.map(row).join('')}</ul>` : '');
  return `<h2 class="st-topics-h">${esc(t('life.h'))}</h2>${part('life.lords', lords, lordRow)}${part('life.domains', domains, domainRow)}`;
}

/** Загружает и рисует блок в el; ошибка сервера — блок скрыт. Возвращает перерисовку (смена языка). */
export function mountWorldLife(el, load) {
  let life = null;
  const draw = () => { const html = worldLifeHtml(life); el.innerHTML = html; el.hidden = !html; };
  draw();
  Promise.resolve().then(load).then((d) => { life = d; draw(); }, () => { life = null; draw(); });
  return draw;
}
