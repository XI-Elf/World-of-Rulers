// Песочные часы на изображении пешки, пока лорд занят делом: строит или идёт (просьба автора игры, 01.01.2027): docs/pawn-works.md.
// works — секунды работы до конца на момент ответа сервера (pawns_map, my_pawns); null — лорд свободен.

/** Строит ли пешка сейчас: p — из pawnsState(), at — performance.now() на момент ответа. */
export const isWorking = (p, at, now = performance.now()) => p?.works != null && Number(p.works) > (now - at) / 1000;

/** Занят ли лорд любым делом: стройка или дорога (идущего на поле нет, его видно в списках и панелях). */
export const isBusy = (p, at, now) => !!p?.walk || isWorking(p, at, now);

const TURN = 4000; // мс, как в style.css (.hourglass-turn)
/**
 * Значок: круг с часами, размер 2×2 вокруг нуля. Поле перерисовывает пешки целиком, поэтому оборот
 * начинается с того места, где был бы по общим часам: значок не дёргается.
 */
export const hourglass = (now = Date.now()) => `<circle class="hourglass-back" r="1"/><g class="hourglass-turn" style="animation-delay:-${now % TURN}ms">
  <circle r="1" fill="none"/><path class="hourglass-glass" d="M-.42-.56H.42C.42-.2.1-.12.1 0S.42.2.42.56H-.42C-.42.2-.1.12-.1 0S-.42-.2-.42-.56Z"/>
  <path class="hourglass-sand" d="M-.27-.3H.27C.2-.14.05-.1 0 0-.05-.1-.2-.14-.27-.3ZM-.34.5C-.3.3-.12.24 0 .2.12.24.3.3.34.5Z"/><path class="hourglass-caps" d="M-.52-.6H.52M-.52.6H.52"/></g>`;

// Звёздочки оглушённого (просьба автора, 01.01.2027). Оглушения в игре ещё нет: сервер поля stun не присылает, и значка не видно.
/** Оглушена ли пешка: stun — секунды до конца оглушения на момент ответа сервера, как works. */
export const isStunned = (p, at, now = performance.now()) => p?.stun != null && Number(p.stun) > (now - at) / 1000;
const STAR = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.14 : 0.34, a = (i * Math.PI) / 5; return `${(r * Math.sin(a)).toFixed(3)},${(-r * Math.cos(a)).toFixed(3)}`; }).join(' ');
const SPIN = 2400; // мс, как в style.css (.stars-turn)
/** Три звёздочки ходят по кругу; размер и место — как у песочных часов. */
export const stars = (now = Date.now()) => `<circle class="hourglass-back" r="1"/><g class="stars-turn" style="animation-delay:-${now % SPIN}ms"><circle r="1" fill="none"/>${[0, 120, 240].map((a) => `<g transform="rotate(${a}) translate(0 -.52)"><polygon class="stars-star" points="${STAR}"/></g>`).join('')}</g>`;

/** Что сейчас на пешке: { icon, label — ключ подписи } или null. Оглушённый не работает, поэтому звёздочки важнее часов. */
export const pawnMark = (p, at) => (isStunned(p, at) ? { icon: stars(), label: 'pawn.stunned' } : isBusy(p, at) ? { icon: hourglass(), label: 'pawn.works' } : null);
/** Значок в углу портрета вне поля (списки, панели); у родителя должен быть position. Пусто, если лорд свободен. */
export const busyBadge = (p, at) => { const m = pawnMark(p, at); return m ? `<svg class="pawn-badge" viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true">${m.icon}</svg>` : ''; };
