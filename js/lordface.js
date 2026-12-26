// Миниатюра и портрет лорда для страниц: у каждой картинки свои id внутри SVG (один лорд бывает на странице
// несколько раз), у лорда без сохранённой внешности — силуэт.
import { lordMiniature, lordPortrait } from './lordart.js';

let n = 0;
const own = (svg) => { const k = ++n; return svg.replace(/(id="|url\(#)lord-/g, `$1lord${k}-`); };
const BLANK = '<svg class="lord-blank" viewBox="0 0 100 115.47" aria-hidden="true"><path d="M50 0l50 28.87v57.73L50 115.47 0 86.6V28.87z" fill="#4d4a40" stroke="#c9a55c" stroke-width="3"/><circle cx="50" cy="46" r="17" fill="#b9b2a3"/><path d="M20 92c0-20 13-29 30-29s30 9 30 29l-30 17z" fill="#b9b2a3"/></svg>';

export const miniatureOf = (lord, label = '') => own(lordMiniature(lord.look, lord.sex, { label })) || BLANK;
export const portraitOf = (lord, label = '') => own(lordPortrait(lord.look, lord.sex, { label })) || BLANK;
