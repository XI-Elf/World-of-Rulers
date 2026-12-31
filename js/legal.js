// Страницы /terms, /rules, /privacy (открывает section.html): документ на языке сайта, основной текст — украинский.
import './legalstrings.js';
import { t, getLang } from './i18n.js';
import { LEGAL_DOCS, legalHtml } from './legaltext.js';

const cache = new Map();
const load = (doc, lang) => {
  const key = `${doc}.${lang}`;
  if (!cache.has(key)) {
    const p = fetch(`/legal/${key}.txt`).then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))));
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key);
};

const otherDocs = (doc) => Object.entries(LEGAL_DOCS).map(([href, d]) => (d === doc
  ? `<b>${t(`legal.${d}`)}</b>` : `<a href="${href}">${t(`legal.${d}`)}</a>`)).join(' · ');

/** Нарисовать документ doc ('terms' | 'rules' | 'privacy') в root; original — показать украинский текст при другом языке сайта. */
export async function renderLegal(root, doc, { original = false } = {}) {
  const lang = original ? 'uk' : getLang();
  document.title = `${t(`legal.${doc}`)} — World of Rulers`;
  root.innerHTML = `<p class="enc-empty">${t('legal.loading')}</p>`;
  let text;
  try { text = await load(doc, lang); } catch {
    root.innerHTML = `<p class="enc-empty">${t('legal.error')}</p><p><button class="fo-btn" type="button" data-legal-retry>${t('legal.retry')}</button></p>`;
    root.querySelector('[data-legal-retry]').addEventListener('click', () => renderLegal(root, doc, { original }));
    return;
  }
  const note = lang !== 'uk' ? `<p class="lg-note">${t('legal.note')} <button type="button" class="lg-link" data-legal-uk>${t('legal.original')}</button></p>` : '';
  root.innerHTML = `<nav class="lg-docs" aria-label="${t('legal.docs')}">${otherDocs(doc)}</nav>${note}<article class="lg-doc" lang="${lang}">${legalHtml(text)}</article>`;
  root.querySelector('[data-legal-uk]')?.addEventListener('click', () => renderLegal(root, doc, { original: true }));
}
