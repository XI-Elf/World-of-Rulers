// Внешность лорда. Игрок выбирает только пол, всё остальное — случайно; перебрасывать можно сколько угодно.
// Внешность хранится коротким кодом: версия и по одному знаку (0–9, a–z) на каждый признак. Код, а не
// зерно случайности, — чтобы лицо не изменилось, когда поменяются шансы или появятся новые причёски.
// Модуль без DOM (тесты в node). Рисует портрет js/lordart.js.

export const LOOK_VERSION = '1';

const S = 36; // плавный признак: 36 ступеней

/** Признаки по порядку знаков кода: [название, число значений]. Порядок и смысл значений в версии 1 не менять. */
export const GENES = [
  ['skin', 8], ['faceWidth', S], ['jaw', S], ['chin', S], ['chinLength', S],
  ['eyeColor', 7], ['eyeSize', S], ['eyeTilt', S], ['eyeGap', S],
  ['browThick', S], ['browArch', S],
  ['noseWidth', S], ['noseLength', S], ['mouthWidth', S], ['lips', S],
  ['hair', 8], ['hairColor', 9], ['beard', 6], ['mark', 7],
];
const RADIX = 36;
/** Точная проверка кода. Та же строка — в функции signup и в базе (миграция 0003): менять вместе. */
export const LOOK_RE = /^1[0-7][0-9a-z]{4}[0-6][0-9a-z]{9}[0-7][0-8][0-5][0-6]$/;

// Волосы: 0 чёрные, 1 тёмно-каштановые, 2 каштановые, 3 русые, 4 светлые, 5 рыжие, 6 тёмно-рыжие, 7 пепельные, 8 седые.
// Цвет волос зависит от кожи: у светлой кожи он любой, у тёмной почти всегда тёмный.
const HAIR_BY_SKIN = {
  light: [8, 16, 20, 18, 14, 9, 7, 5, 3],
  middle: [26, 30, 22, 8, 3, 2, 4, 2, 3],
  dark: [62, 28, 5, 0, 0, 0, 1, 0, 4],
};
// Глаза: 0 тёмно-карие, 1 карие, 2 ореховые, 3 зелёные, 4 серые, 5 голубые, 6 янтарные.
const EYES_BY_SKIN = {
  light: [8, 20, 16, 14, 16, 22, 4],
  middle: [30, 34, 14, 8, 4, 4, 6],
  dark: [62, 28, 4, 1, 1, 0, 4],
};
const tone = (skin) => (skin <= 3 ? 'light' : skin <= 5 ? 'middle' : 'dark');

const BEARD = [34, 16, 12, 12, 17, 9]; // нет, щетина, усы, эспаньолка, короткая борода, длинная борода
const MARK = [62, 9, 7, 7, 5, 5, 5]; // нет, веснушки, родинка у губ, родинка на щеке, шрам на брови, шрам на щеке, шрам на подбородке

function weighted(weights, rnd) {
  let r = rnd() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r < 0) return i; }
  return weights.findLastIndex((w) => w > 0);
}
const even = (n, rnd) => Math.min(n - 1, Math.floor(rnd() * n));
/** Плавные признаки чаще средние, крайние редки: иначе половина лиц выходит карикатурой. */
const middling = (rnd) => Math.min(S - 1, Math.floor(((rnd() + rnd()) / 2) * S));

/** Бросок: новая случайная внешность лорда этого пола. rnd — как Math.random. */
export function rollLook(sex, rnd = Math.random) {
  if (sex !== 'm' && sex !== 'f') throw new Error(`unknown sex: ${sex}`);
  const g = {};
  for (const [name, n] of GENES) g[name] = n === S ? middling(rnd) : even(n, rnd);
  g.hairColor = weighted(HAIR_BY_SKIN[tone(g.skin)], rnd);
  g.eyeColor = weighted(EYES_BY_SKIN[tone(g.skin)], rnd);
  g.beard = sex === 'm' ? weighted(BEARD, rnd) : 0;
  g.mark = weighted(MARK, rnd);
  return encodeLook(g);
}

export const encodeLook = (g) => LOOK_VERSION + GENES.map(([name]) => g[name].toString(RADIX)).join('');

/** Код → признаки; null, если код не наш. */
export function decodeLook(code) {
  if (!LOOK_RE.test(String(code))) return null;
  return Object.fromEntries(GENES.map(([name], i) => [name, parseInt(code[i + 1], RADIX)]));
}
