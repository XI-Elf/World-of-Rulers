// Текст миграции по её имени без номера версии: имя файла — «<версия в журнале базы>_<имя>.sql» (README «Миграции базы»).
import { readFileSync, readdirSync } from 'node:fs';

export const MIGRATIONS = new URL('../supabase/migrations/', import.meta.url);

export function migration(name) {
  const file = readdirSync(MIGRATIONS).filter((f) => f.replace(/^\d+_/, '') === `${name}.sql`).sort().pop();
  if (!file) throw new Error(`нет миграции ${name}`);
  return readFileSync(new URL(file, MIGRATIONS), 'utf8');
}
