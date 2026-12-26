// Начало игры (тексты автора игры, 24.12.2026): приветственное письмо при первом открытии карты и
// подсказки «Первые шаги» в углу карты, по одной. Пока у лорда нет поселения — подсказки 1–3
// (выбрать место, правила места, как основать); после основания — 4–5 (поздравление и площадь).
// Что игрок уже видел, хранится в браузере (localStorage) отдельно для каждой учётной записи.
// Логика выбора — без DOM (тесты в node); показ — mountFirstSteps.
import { DICT, t, onLangChange } from './i18n.js';
import { nm, nmPlace } from './translit.js';

const STRINGS = {
  en: {
    'fs.h': 'First steps', 'fs.next': 'Next', 'fs.hide': 'Hide', 'fs.ok': 'Got it', 'fs.show': 'First steps',
    'fs.1': 'Open the map and choose a place for your first settlement.',
    'fs.2': 'The centre of a settlement stands on land: not on mountains, rocks, a marsh or a dry riverbed. It needs two rings of free land around it and at least 48 yin to the nearest settlements.',
    'fs.3': 'Tap a hex and open its page. First place your lord on the hex, then press “Found”. The first settlement is free.',
    'fs.4': 'Congratulations! {name} is your first hamlet, and around it lies your domain. The ⌂ button on the map will always take you to your lands.',
    'fs.5': 'The centre of your settlement already has a square. See the encyclopedia for what can be built next.',
    'fs.letter.from': 'From World of Rulers',
    'fs.letter.h': 'Welcome to World of Rulers',
    'fs.letter.hi.m': 'Greetings, Lord {name}, and welcome to World of Rulers!',
    'fs.letter.hi.f': 'Greetings, Lady {name}, and welcome to World of Rulers!',
    'fs.letter.p1': 'This is a medieval world where the players themselves found settlements, create states, trade and wage war.',
    'fs.letter.p2': 'Your house {house} has no land yet. To begin, follow the hints: they will appear one after another. Look for answers to your questions in the {enc} and on the {forum}.',
    'fs.letter.enc': 'encyclopedia', 'fs.letter.forum': 'forum',
    'fs.letter.p3': 'May your house prosper! The World of Rulers team',
  },
  uk: {
    'fs.h': 'Перші кроки', 'fs.next': 'Далі', 'fs.hide': 'Сховати', 'fs.ok': 'Зрозуміло', 'fs.show': 'Перші кроки',
    'fs.1': 'Відкрийте карту й оберіть місце для свого першого поселення.',
    'fs.2': 'Центр поселення ставиться на суходіл: не на гори, скелі, болото чи сухе русло. Навколо потрібні два кільця вільного суходолу, а до сусідніх поселень — не менше 48 інів.',
    'fs.3': 'Натисніть на гекс і відкрийте його сторінку. Спершу поставте на гекс свого лорда, потім натисніть «Заснувати». Перше поселення безкоштовне.',
    'fs.4': 'Вітаємо! {name} — ваш перший хутір, а навколо нього ваш домен. Кнопка ⌂ на карті завжди приведе вас до ваших володінь.',
    'fs.5': 'У центрі поселення вже стоїть площа. Що можна будувати далі, дивіться в енциклопедії.',
    'fs.letter.from': 'Від World of Rulers',
    'fs.letter.h': 'Ласкаво просимо до World of Rulers',
    'fs.letter.hi.m': 'Вітаємо, лорде {name}, і ласкаво просимо до World of Rulers!',
    'fs.letter.hi.f': 'Вітаємо, леді {name}, і ласкаво просимо до World of Rulers!',
    'fs.letter.p1': 'Це середньовічний світ, де гравці самі засновують поселення, створюють держави, торгують і воюють.',
    'fs.letter.p2': 'У вашого дому {house} поки немає землі. Щоб почати, дотримуйтеся підказок: вони з’являтимуться одна за одною. Відповіді на запитання шукайте в {enc} та на {forum}.',
    'fs.letter.enc': 'енциклопедії', 'fs.letter.forum': 'форумі',
    'fs.letter.p3': 'Бажаємо вашому дому процвітання! Команда World of Rulers',
  },
  ru: {
    'fs.h': 'Первые шаги', 'fs.next': 'Далее', 'fs.hide': 'Скрыть', 'fs.ok': 'Понятно', 'fs.show': 'Первые шаги',
    'fs.1': 'Откройте карту и выберите место для своего первого поселения.',
    'fs.2': 'Центр поселения ставится на сушу: не на горы, скалы, болото или сухое русло. Вокруг нужны два кольца свободной суши, а до соседних поселений — не меньше 48 иней.',
    'fs.3': 'Нажмите на гекс и откройте его страницу. Сначала поставьте на гекс своего лорда, затем нажмите «Основать». Первое поселение бесплатно.',
    'fs.4': 'Поздравляем! {name} — ваш первый хутор, а вокруг него ваш домен. Кнопка ⌂ на карте всегда приведёт вас к вашим владениям.',
    'fs.5': 'В центре поселения уже стоит площадь. Что можно строить дальше, смотрите в энциклопедии.',
    'fs.letter.from': 'От World of Rulers',
    'fs.letter.h': 'Добро пожаловать в World of Rulers',
    'fs.letter.hi.m': 'Здравствуйте, лорд {name}, и добро пожаловать в World of Rulers!',
    'fs.letter.hi.f': 'Здравствуйте, леди {name}, и добро пожаловать в World of Rulers!',
    'fs.letter.p1': 'Это средневековый мир, где игроки сами основывают поселения, создают государства, торгуют и воюют.',
    'fs.letter.p2': 'У вашего дома {house} пока нет земли. Чтобы начать, следуйте подсказкам, они будут появляться одна за другой. Ответы на вопросы ищите в {enc} и на {forum}.',
    'fs.letter.enc': 'энциклопедии', 'fs.letter.forum': 'форуме',
    'fs.letter.p3': 'Желаем вашему дому процветания! Команда World of Rulers',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
export { STRINGS };

export const BEFORE = ['fs.1', 'fs.2', 'fs.3']; // нет поселения
export const AFTER = ['fs.4', 'fs.5'];           // первое поселение основано

/**
 * Что показать. state — сохранённое { letter, before, after, hidden }: прочитано ли письмо, номер подсказки
 * до и после основания (сколько уже пролистано), подсказки скрыты. mine — свои поселения (по порядку основания).
 * Возвращает { letter: bool, hints: [ключи], step, stage: 'before' | 'after' | null }.
 */
export function plan(state, mine) {
  const s = { letter: false, before: 0, after: 0, hidden: false, ...state };
  if (!mine.length) {
    return { letter: !s.letter, stage: 'before', step: Math.min(s.before, BEFORE.length - 1), hints: s.hidden ? [] : BEFORE };
  }
  // поздравление — только тем, кто начинал с подсказок на этом устройстве, и один раз
  if (s.started && s.after < AFTER.length) return { letter: false, stage: 'after', step: s.after, hints: AFTER };
  return { letter: false, stage: null, step: 0, hints: [] };
}

const keyOf = (uid) => `wor.firststeps.${uid}`;
const load = (uid) => { try { return JSON.parse(localStorage.getItem(keyOf(uid)) || '{}') || {}; } catch { return {}; } };
const save = (uid, s) => { try { localStorage.setItem(keyOf(uid), JSON.stringify(s)); } catch { /* приватный режим */ } };
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * Показ на карте. root — элемент карты (main), getLord() → Promise<{ name, house, sex } | null>.
 * Возвращает update(mine, uid, visible): вызвать после загрузки своих поселений и при показе/скрытии карты.
 */
export function mountFirstSteps(root, getLord) {
  const box = document.createElement('div'); // не aside и не header: у них на сайте общие стили боковой панели
  box.className = 'fs-box'; box.hidden = true; box.setAttribute('aria-live', 'polite');
  const pill = document.createElement('button');
  pill.type = 'button'; pill.className = 'fs-pill'; pill.hidden = true;
  const letter = document.createElement('div');
  letter.className = 'fs-letter-wrap'; letter.hidden = true;
  root.append(box, pill, letter); // всё внутри карты: роутер меняет <body>, а узлы карты сохраняет
  let uid = null, mine = [], visible = false, lord = null;

  const render = () => {
    if (!uid || !visible) { box.hidden = pill.hidden = letter.hidden = true; return; }
    const st = load(uid), p = plan(st, mine);
    // письмо
    if (p.letter && lord) {
      const hi = t(lord.sex === 'f' ? 'fs.letter.hi.f' : 'fs.letter.hi.m', { name: esc(nm(lord.name)) });
      const p2 = t('fs.letter.p2', { house: `<b>${esc(nm(lord.house))}</b>`, enc: `<a href="/encyclopedia">${t('fs.letter.enc')}</a>`, forum: `<a href="/forum">${t('fs.letter.forum')}</a>` });
      letter.innerHTML = `<div class="fs-letter" role="dialog" aria-modal="true" aria-labelledby="fs-letter-h">
        <p class="fs-from">${t('fs.letter.from')}</p><h2 id="fs-letter-h">${t('fs.letter.h')}</h2>
        <p>${hi}</p><p>${t('fs.letter.p1')}</p><p>${p2}</p><p>${t('fs.letter.p3')}</p>
        <button type="button" class="fs-btn" data-fs="letter">${t('fs.ok')}</button></div>`;
      letter.hidden = false;
    } else letter.hidden = true;
    // подсказки
    if (!p.hints.length) {
      box.hidden = true;
      pill.hidden = !(p.stage === 'before' && st.hidden); pill.textContent = t('fs.show');
      return;
    }
    pill.hidden = true;
    const key = p.hints[p.step], last = p.step >= p.hints.length - 1;
    const text = t(key, { name: `<b>${esc(nmPlace(mine[0]?.name ?? ''))}</b>` });
    box.innerHTML = `<div class="fs-head"><b>${t('fs.h')}</b><span>${p.step + 1} / ${p.hints.length}</span></div><p>${text}</p>
      <div class="fs-row">${p.stage === 'before'
        ? `${last ? '' : `<button type="button" class="fs-btn" data-fs="next">${t('fs.next')}</button>`}<button type="button" class="fs-btn fs-ghost" data-fs="hide">${t('fs.hide')}</button>`
        : `<button type="button" class="fs-btn" data-fs="${last ? 'done' : 'next'}">${last ? t('fs.ok') : t('fs.next')}</button>`}</div>`;
    box.hidden = false;
    if (p.stage === 'before' && !st.started) save(uid, { ...st, started: true });
  };

  const act = (what) => {
    const st = load(uid), p = plan(st, mine);
    if (what === 'letter') st.letter = true;
    else if (what === 'hide') st.hidden = true;
    else if (what === 'next' || what === 'done') st[p.stage] = (st[p.stage] || 0) + 1;
    save(uid, st); render();
  };
  for (const el of [box, letter]) el.addEventListener('click', (e) => { const b = e.target.closest('[data-fs]'); if (b) act(b.dataset.fs); });
  pill.addEventListener('click', () => { const st = load(uid); st.hidden = false; save(uid, st); render(); });
  onLangChange(render);

  return function update(list, user, isVisible) {
    mine = list; uid = user; visible = isVisible;
    if (uid && !lord && !mine.length) getLord().then((l) => { lord = l; render(); }).catch(() => {});
    render();
  };
}
