// Внешность лорда. Игрок выбирает только пол, лицо и одежда выпадают случайно; перебрасывать можно сколько угодно.
// Хранится коротким кодом из трёх знаков: версия, номер лица, номер одежды (0–9, a–z). Номера — это картинки
// assets/lords/<пол>-face-N.webp и <пол>-outfit-N.webp: новые только дописывать в конец, иначе изменятся лица
// уже созданных лордов. Модуль без DOM (тесты в node). Портрет собирает js/lordart.js.

/** Версия 1 — рисованные кодом портреты; ни одного лорда с ней не сохранено. */
export const LOOK_VERSION = '2';
/** Сколько картинок есть для каждого пола. */
export const FACES = 13;
export const OUTFITS = 5; // рыцарь, полководец, парадный доспех, знать, герцог
const RADIX = 36;
/**
 * Вид кода. Та же строка — в функции signup и в базе (миграция 0003): менять вместе. Число картинок здесь
 * не проверяется, чтобы новые лица не требовали обновлять сервер; его проверяет decodeLook.
 */
export const LOOK_RE = /^2[0-9a-z][0-9a-z]$/;

/**
 * Особые портреты: 'x' + два знака, готовые картинки assets/portraits/<код>.webp (портрет) и <код>-mini.webp (лицо для
 * миниатюры). Игрок не выбирает их при регистрации (signup проверяет LOOK_RE) — получает письмом от игры (миграция 0018).
 * mini — середина гекса и его радиус в пикселях картинки -mini (320×320).
 */
export const SPECIAL_RE = /^x[0-9a-z]{2}$/;
export const SPECIALS = {
  x01: { mini: { cx: 160, cy: 160, r: 142 } }, // снежный барс на троне, король
  x02: { mini: { cx: 160, cy: 160, r: 142 } }, // снежный барс на троне, королева
};
/** Код особого портрета → его описание; null, если код не особый или такой картинки нет. */
export const specialLook = (code) => (SPECIAL_RE.test(String(code)) && Object.hasOwn(SPECIALS, code) ? SPECIALS[code] : null);

const even = (n, rnd) => Math.min(n - 1, Math.floor(rnd() * n));

/** Бросок: новая внешность лорда этого пола, не такая, как prev (код прошлого броска). rnd — как Math.random. */
export function rollLook(sex, prev = null, rnd = Math.random) {
  if (sex !== 'm' && sex !== 'f') throw new Error(`unknown sex: ${sex}`);
  const last = decodeLook(prev);
  // Лицо меняется при каждом броске: иначе кнопка порой меняла бы только одежду или ничего.
  let face = even(last ? FACES - 1 : FACES, rnd);
  if (last && face >= last.face) face++;
  return encodeLook({ face, outfit: even(OUTFITS, rnd) });
}

export const encodeLook = ({ face, outfit }) => LOOK_VERSION + face.toString(RADIX) + outfit.toString(RADIX);

/** Код → { face, outfit }; null, если код не наш или такой картинки нет. */
export function decodeLook(code) {
  if (!LOOK_RE.test(String(code))) return null;
  const face = parseInt(code[1], RADIX), outfit = parseInt(code[2], RADIX);
  return face < FACES && outfit < OUTFITS ? { face, outfit } : null;
}
