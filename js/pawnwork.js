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

/** Значок в углу портрета вне поля (списки, панели); у родителя должен быть position. Пусто, если лорд свободен. */
export const busyBadge = (p, at) => (isBusy(p, at) ? `<svg class="pawn-badge" viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true">${hourglass()}</svg>` : '');
