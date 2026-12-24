// Заранее посчитанные поля ландшафта (data/terrain.json + data/terrain.bin.gz, пишет tools/terrain_bake.mjs).
// Клетки гексов, точное поле воды, грубое расстояние до воды и доли поверхности зависят только от
// data/surface.geojson — считать их на каждом устройстве при каждом открытии карты долго (на телефоне
// десятки секунд). Файл даёт те же байты, что расчёт (проверяет tests/terrain.test.mjs). Высоты и свет
// по-прежнему считаются на месте: они быстрые, а в сжатом виде весили бы больше, чем всё остальное.
// Если поверхность или высоты поменялись, а файл не пересобран, отпечатки не совпадут — тогда
// ландшафт считается полностью, как раньше.
import { NX1, NX2, NY1, NY2 } from './fields.js';

export const BAKED_FORMAT = 1;

const fnv = (h, x) => Math.imul(h ^ x, 0x01000193);

/** Отпечаток поверхности: все координаты (точно, по битам) и свойства объектов, seed. */
export function surfaceKey(fc) {
  const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);
  let h = fnv(0x811c9dc5, fc.features.length);
  const num = (v) => { f64[0] = v; h = fnv(fnv(h, u32[0]), u32[1]); };
  const walk = (c) => { if (typeof c === 'number') num(c); else if (Array.isArray(c)) for (const x of c) walk(x); };
  for (const f of fc.features) {
    if (f.geometry) { h = fnv(h, f.geometry.type.length); walk(f.geometry.coordinates); }
    const s = JSON.stringify(f.properties ?? null);
    for (let i = 0; i < s.length; i++) h = fnv(h, s.charCodeAt(i));
  }
  num(fc.seed ?? 0);
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Отпечаток поля высот (значения uint16). */
export function elevationKey(values) {
  let h = fnv(0x811c9dc5, values.length);
  for (let i = 0; i < values.length; i++) h = fnv(h, values[i]);
  return (h >>> 0).toString(16).padStart(8, '0');
}

// Разделы файла: имя, тип, длина. Разделы выровнены по 4 байта.
const sections = (w, h) => [
  ['cells', Uint8Array, w * h],
  ['sdf', Uint8Array, NX1 * NY1],
  ['wd', Int16Array, NX2 * NY2],
  ['fracA', Uint8Array, NX2 * NY2 * 4],
  ['fracB', Uint8Array, NX2 * NY2 * 4],
];
const pad4 = (n) => (n + 3) & ~3;

// Грубое расстояние до воды: ±√n·2 иня, n — квадрат расстояния в текселях (целое, ≤ 1024 после обрезки
// до ±64 иней). Храним n со знаком — в сжатом виде вдвое меньше, восстанавливается бит в бит.
const WD_CELL = 2;
const wdEncode = (v) => Math.sign(v) * Math.round((v / WD_CELL) ** 2);
const wdDecode = (n) => Math.sign(n) * Math.sqrt(Math.abs(n)) * WD_CELL;

/** Поля → байты (без сжатия). Бросает ошибку, если что-то не восстанавливается точно. */
export function encodeBaked(cells, f, w, h) {
  const list = sections(w, h);
  const total = list.reduce((s, [, T, n]) => s + pad4(n * T.BYTES_PER_ELEMENT), 0);
  const out = new Uint8Array(total), offsets = {};
  let off = 0;
  for (const [name, T, n] of list) {
    const dst = new T(out.buffer, off, n);
    if (name === 'cells') dst.set(cells);
    else if (name === 'wd') {
      for (let i = 0; i < n; i++) {
        const e = wdEncode(f.wd[i]);
        if (Math.fround(wdDecode(e)) !== f.wd[i]) throw new Error(`wd[${i}] = ${f.wd[i]} не восстанавливается`);
        dst[i] = e;
      }
    } else if (name === 'sdf') { // разность с рядом ниже — лучше сжимается
      const s = f.sdf;
      for (let i = 0; i < n; i++) dst[i] = i < NX1 ? s[i] : (s[i] - s[i - NX1]) & 255;
    } else dst.set(f[name]);
    offsets[name] = off;
    off += pad4(n * T.BYTES_PER_ELEMENT);
  }
  return { bytes: out, offsets };
}

/** Байты → {cells, sdf, wd, fracA, fracB} (массивы — части одного буфера). */
export function decodeBaked(bytes, meta) {
  const list = sections(meta.w, meta.h);
  if (meta.format !== BAKED_FORMAT) throw new Error(`terrain: формат ${meta.format}`);
  const need = list.reduce((s, [, T, n]) => s + pad4(n * T.BYTES_PER_ELEMENT), 0);
  if (bytes.byteLength !== need) throw new Error(`terrain: ${bytes.byteLength} байт вместо ${need}`);
  const r = {};
  for (const [name, T, n] of list) {
    const src = new T(bytes.buffer, bytes.byteOffset + meta.offsets[name], n);
    if (name === 'wd') {
      const wd = new Float32Array(n);
      for (let i = 0; i < n; i++) wd[i] = wdDecode(src[i]);
      r.wd = wd;
    } else if (name === 'sdf') {
      for (let i = NX1; i < n; i++) src[i] = (src[i] + src[i - NX1]) & 255;
      r.sdf = src;
    } else r[name] = src;
  }
  return r;
}

export async function gunzip(bytes) {
  if (!(bytes[0] === 0x1f && bytes[1] === 0x8b)) return bytes; // сервер уже распаковал
  if (typeof DecompressionStream === 'function') {
    const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  const { gunzipSync } = await import('node:zlib');
  return new Uint8Array(gunzipSync(bytes));
}
