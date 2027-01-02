// Сборка на Vercel (buildCommand в vercel.json): ставит номер выкладки в js/buildinfo.js, sw.js и version.json
// (по нему открытые страницы узнают о новой версии, js/update.js).
// Новый номер — новый sw.js: браузер ставит новый сервис-воркер, а тот заводит свой кеш файлов,
// поэтому после выкладки игрок получает весь новый набор файлов разом, а не вперемешку со старыми.
// Ошибки здесь не валят выкладку: без номера сайт работает как раньше, только без кеша на телефоне.
// Тяжёлые файлы (FILE_DIRS) получают отпечатки содержимого: по ним sw.js хранит их между выкладками.
// FIELDS_CODE — отпечаток кода расчёта рельефа: по нему посчитанные высоты и свет хранятся на устройстве
// между выкладками, пока этот код и данные карты не меняются (js/terrain/build.js).
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

/** Номер выкладки из переменных Vercel (коммит + выкладка), только буквы, цифры, «-». */
export function buildId(env = process.env) {
  const sha = (env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 12);
  const dep = (env.VERCEL_DEPLOYMENT_ID || '').replace(/^dpl_/, '').slice(0, 10);
  const id = [sha, dep].filter(Boolean).join('-') || `t${Date.now().toString(36)}`;
  return id.replace(/[^a-zA-Z0-9-]/g, '');
}

const hashOf = (...bufs) => { const h = createHash('sha256'); for (const b of bufs) h.update(b); return h.digest('hex').slice(0, 12); };

/** Папки, файлы которых sw.js хранит между выкладками (с подпапками). */
export const FILE_DIRS = ['data', 'textures', 'field-photos', 'building-photos', 'assets', 'js', 'supabase/functions/_shared']; // последнее — общий код игры и сервера
/**
 * Код и стили тоже хранятся между выкладками: после выкладки заново скачивается только то, что в ней
 * изменилось. Кроме js/buildinfo.js — его эта же сборка меняет после подсчёта отпечатков. Статьи энциклопедии
 * (enc/<язык>/a/, тысячи файлов) в список не входят, чтобы он оставался маленьким: они хранятся до выкладки, как прежде.
 */
const SKIP = new Set(['/js/buildinfo.js']);
// Страницы (*.html) — без отпечатков: на тестовых выкладках Vercel дописывает в них свою панель, и содержимое
// не совпало бы с отпечатком. Они маленькие и хранятся до выкладки, как прежде.
const ROOT_FILE = /\.css$/;

/** { '/data/terrain.bin.gz': 'отпечаток', … } — файлы FILE_DIRS, стили сайта, списки энциклопедии (скрытые и README пропускаются). */
export function fileHashes(dir = root) {
  const out = {};
  const add = (r) => { if (!SKIP.has(r)) out[r] = hashOf(readFileSync(dir + r)); };
  const walk = (rel, deep = true) => {
    for (const name of readdirSync(dir + rel).sort()) {
      if (name.startsWith('.') || /^readme/i.test(name)) continue;
      const r = `${rel}/${name}`, st = statSync(dir + r);
      if (st.isDirectory()) { if (deep) walk(r); } else if (st.isFile()) add(r);
    }
  };
  for (const d of FILE_DIRS) { try { walk(`/${d}`); } catch { /* папки нет */ } }
  for (const name of readdirSync(dir).sort()) if (ROOT_FILE.test(name) && statSync(`${dir}/${name}`).isFile()) add(`/${name}`);
  try { for (const lang of readdirSync(`${dir}/enc`).sort()) if (statSync(`${dir}/enc/${lang}`).isDirectory()) walk(`/enc/${lang}`, false); } catch { /* нет энциклопедии */ }
  return out;
}

/** Отпечаток js/terrain/build.js со всем, что он подключает (относительные import), и данных рельефа. */
export function fieldsCode(dir = root) {
  const seen = new Set(), queue = ['/js/terrain/build.js'], bufs = [];
  while (queue.length) {
    const f = queue.shift();
    if (seen.has(f) || f.endsWith('/buildinfo.js')) continue; // номер выкладки в отпечаток не входит
    seen.add(f);
    const text = readFileSync(dir + f, 'utf8');
    bufs.push(f, text);
    for (const [, spec] of text.matchAll(/^\s*import\b[^'"]*['"](\.{1,2}\/[^'"]+)['"]/gm)) queue.push(new URL(spec, `file://${f}`).pathname);
  }
  for (const f of ['elevation.json', 'elevation.bin.gz', 'terrain.json', 'terrain.bin.gz']) bufs.push(f, readFileSync(`${dir}/data/${f}`));
  return hashOf(...bufs);
}

/** Подставляет список отпечатков вместо пустого `const FILES = {};` в sw.js. */
export function stampFiles(text, files) {
  if (!/^const FILES = \{\};$/m.test(text)) throw new Error('не нашёл const FILES = {};');
  return text.replace(/^const FILES = \{\};$/m, () => `const FILES = ${JSON.stringify(files)};`);
}

/** Подставляет номер вместо 'dev' в строке-объявлении (pattern — начало строки). */
export function stamp(text, pattern, id) {
  const re = new RegExp(`(${pattern} = )'dev'`);
  if (!re.test(text)) throw new Error(`не нашёл ${pattern} = 'dev'`);
  return text.replace(re, `$1'${id}'`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const id = buildId();
    for (const [file, pattern] of [['js/buildinfo.js', 'export const BUILD'], ['sw.js', 'const VERSION']]) {
      const p = root + file;
      writeFileSync(p, stamp(readFileSync(p, 'utf8'), pattern, id));
    }
    writeFileSync(root + 'version.json', `${JSON.stringify({ build: id })}\n`);
    console.log(`номер выкладки: ${id}`);
  } catch (e) {
    console.warn('номер выкладки не поставлен (сайт будет без кеша на телефоне):', e.message);
  }
  // Ошибка здесь не мешает выкладке: файлы тогда хранятся до следующей выкладки, как раньше.
  try {
    const files = fileHashes(), p = root + 'sw.js';
    writeFileSync(p, stampFiles(readFileSync(p, 'utf8'), files));
    // тот же список — в version.json: воркер прежней выкладки по нему берёт из кеша всё, что не изменилось
    const v = JSON.parse(readFileSync(root + 'version.json', 'utf8'));
    if (v.build !== 'dev') writeFileSync(root + 'version.json', `${JSON.stringify({ build: v.build, files })}\n`);
    console.log(`файлов с отпечатками: ${Object.keys(files).length}`);
  } catch (e) { console.warn('отпечатки файлов не поставлены:', e.message); }
  try {
    const p = root + 'js/buildinfo.js', code = fieldsCode();
    writeFileSync(p, stamp(readFileSync(p, 'utf8'), 'export const FIELDS_CODE', code));
    console.log(`код рельефа: ${code}`);
  } catch (e) { console.warn('отпечаток кода рельефа не поставлен:', e.message); }
}
