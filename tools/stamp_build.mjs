// Сборка на Vercel (buildCommand в vercel.json): ставит номер выкладки в js/buildinfo.js, sw.js и version.json
// (по нему открытые страницы узнают о новой версии, js/update.js).
// Новый номер — новый sw.js: браузер ставит новый сервис-воркер, а тот заводит свой кеш файлов,
// поэтому после выкладки игрок получает весь новый набор файлов разом, а не вперемешку со старыми.
// Ошибки здесь не валят выкладку: без номера сайт работает как раньше, только без кеша на телефоне.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

/** Номер выкладки из переменных Vercel (коммит + выкладка), только буквы, цифры, «-». */
export function buildId(env = process.env) {
  const sha = (env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 12);
  const dep = (env.VERCEL_DEPLOYMENT_ID || '').replace(/^dpl_/, '').slice(0, 10);
  const id = [sha, dep].filter(Boolean).join('-') || `t${Date.now().toString(36)}`;
  return id.replace(/[^a-zA-Z0-9-]/g, '');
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
}
