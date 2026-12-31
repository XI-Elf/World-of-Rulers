// Оформление общей карты по образцу автора (31.12.2026): виньетка, справа сверху — роза ветров, снизу — подсказки
// управления. Карточки гекса и фильтра слоёв из образца нет — убраны по слову автора в тот же день: касание гекса
// сразу открывает его страницу. Вид — theme.css, описание — docs/look.md.
import { t, onLangChange } from './i18n.js';
import './mapuistrings.js';

const MOUSE = (part) => `<svg viewBox="0 0 14 18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="1.500" y="1" width="11" height="16" rx="5.500"/>${part}</svg>`;
const LEFT = '<path d="M7 1.200v6.300H1.700c0-3.800 1.800-6.300 5.300-6.300z" fill="currentColor" stroke="none"/>';
const ray = (a, r, w, o) => `<g transform="rotate(${a} 50 50)"><path d="M50 ${50 - r}L${50 + w} 50H50z" fill="currentColor" fill-opacity="${o}"/><path d="M50 ${50 - r}L${50 - w} 50H50z" fill="#1b130b" fill-opacity=".75"/></g>`;
const ROSE = `<svg viewBox="0 0 100 100" aria-hidden="true" stroke="currentColor" stroke-width=".9" fill="none"><circle cx="50" cy="50" r="32"/><circle cx="50" cy="50" r="28.500" stroke-opacity=".6"/><circle cx="50" cy="50" r="12" stroke-opacity=".6"/>
  ${[45, 135, 225, 315].map((a) => ray(a, 27, 5, 0.75)).join('')}${[0, 90, 180, 270].map((a) => ray(a, 37, 6, 1)).join('')}
  <g fill="currentColor" stroke="none" font-size="10" font-weight="600" text-anchor="middle"><text x="50" y="10">N</text><text x="50" y="98">S</text><text x="94" y="53.500">E</text><text x="6" y="53.500">W</text></g></svg>`;

/** Собирает оформление карты. view — MapView, toLord() — к своему лорду. */
export function mountMapUi({ view, toLord }) {
  const main = view.canvas.parentElement;
  const add = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; main.append(e); return e; };
  add('div', 'mapui-shade').setAttribute('aria-hidden', 'true');
  const rose = add('button', 'mapui-rose', ROSE), hints = add('div', 'mapui-hints');
  rose.type = 'button';
  rose.addEventListener('click', () => toLord());

  // ---------- подсказки снизу ----------
  function drawHints() {
    const item = (key, ico) => `<span>${t(key)} <kbd class="mapui-key">${ico}</kbd></span>`;
    hints.innerHTML = item('mu.move', MOUSE(`${LEFT}<path d="M7 9.500v5M5.300 13L7 14.700 8.700 13"/>`)) + item('mu.zoom', MOUSE('<path d="M7 4v4" stroke-width="2.200"/>')) + item('mu.select', MOUSE(LEFT));
  }
  function draw() {
    rose.title = t('mu.rose'); rose.setAttribute('aria-label', t('mu.rose'));
    drawHints();
  }
  draw();
  onLangChange(draw);
}
