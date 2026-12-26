// Визуальный слой на WebGL2: один проход по экрану, всё считается от мировых координат,
// поэтому швов между чанками нет. Входные текстуры — данные гексов и поля из js/terrain/fields.js.
//
// Что делает фрагментный шейдер в каждой точке экрана:
//  1. Мировая точка → лёгкое смещение шумом (domain warping) — только для весов смешивания.
//  2. Ближний план: три ближайших гекса (треугольник центров), веса 1 − smoothstep(r0, r1, d),
//     нормированные; у каждого гекса — своя текстура типа поверхности со своим сдвигом и
//     отражением (вариант гекса по координатам и seed мира) — так узор не повторяется.
//     Смешивание сохраняет контраст (mean + Σw(c − mean)/√Σw²), чтобы переходы не мылились.
//  3. Дальний план (гекс мельче пары пикселей): те же узоры, но с весами из долей типов
//     поверхности — отдельные гексы там уже неразличимы, мип-уровни сглаживают края.
//     Вид карты не зависит от масштаба (автор, 23.12.2026; образец — самое крупное приближение):
//     размер узора, рельеф, линии заданы в инях, масштаб лишь уменьшает готовую картинку.
//  4. Цветокоррекция каждого типа (оттенок, насыщенность, яркость, контраст) в линейном
//     пространстве; крупная вариация цвета шумом.
//  5. Рельеф: градиент поля высот (+ мелкий шум рельефа по склонам) → нормаль → единое
//     направленное освещение и затенение впадин.
//  6. Вода — отдельный слой по точному полю расстояния до кромки: мелководье показывает дно,
//     глубже — вода; влажный грунт у берега.
//  7. Горизонтали по поясам высот.

import { DOMAIN, NX1, NY1, NX2, NY2 } from './fields.js';
import { hasOwnArt, TILE_YIN, TILE_MIX } from '../textures.js';

export const LAYERS = ['plain', 'meadow', 'steppe', 'marsh', 'sand', 'rock', 'sea', 'lake'];
// Слои массива текстур: типы по порядку LAYERS, вторая текстура равнины (из первого набора
// автора, 19.12.2026) — на карте равнина пятнами смешивает обе (plainMix в шейдере).
// Дальше — горы по породам и мраморный карьер (рисунки автора, 21.12.2026). Одна картинка грузится
// в память видеокарты один раз: материалы с одной картинкой делят слой массива (uLayer).
// Побережье и берег (материалы 15, 16) — свои рисунки автора; пока их нет (AWAITED в js/textures.js),
// клетки рисуются узором своей поверхности (uShoreOwn = 0).
export const TEX_LAYERS = [...LAYERS, 'plain_alt', 'granite', 'basalt', 'limestone', 'sandstone', 'marble', 'clay', 'coast', 'bank'];
const NMAT = TEX_LAYERS.length;

// Цветокоррекция типов: [оттенок r, g, b, насыщенность, яркость, контраст].
// Сейчас все нейтральные: текстуры автора показываются без подкраски.
// По решению автора игры (2026-12-20) текстуры показываются как есть: все значения нейтральные.
const AS_IS = [1.0, 1.0, 1.0, 1.0, 1.0, 1.0];
export const GRADE = {
  plain: AS_IS, plain_alt: AS_IS, meadow: AS_IS, steppe: AS_IS, marsh: AS_IS,
  sand: AS_IS, rock: AS_IS, sea: AS_IS, lake: AS_IS,
  granite: AS_IS, basalt: AS_IS, limestone: AS_IS, sandstone: AS_IS, marble: AS_IS, clay: AS_IS,
  coast: AS_IS, bank: AS_IS,
};

export const PARAMS = {
  blendInner: 0.05,  // радиус «своей» текстуры вокруг центра гекса, инь
  blendOuter: 0.86,  // дальше гекс не влияет (≤ √3/2, иначе нужен 4-й сосед)
  warp: 0.3,         // смещение границ шумом, инь (меньше половины гекса — тип не теряется)
  wideBlend: 0.55,   // насколько оттенок тянется к сглаженным долям типов (широкие переходы)
  macro: 0,          // крупная вариация яркости (выключена: текстуры автора как есть)
  exaggeration: 3.4, // вертикальное преувеличение рельефа для освещения
  shade: 0.95,       // сила освещения
  sunHeight: 0.62,   // высота солнца над горизонтом, радианы (~35°): ниже — объёмнее склоны
  castShadow: 0,     // падающие тени гор: выключены по решению автора игры (2026-12-19); 1 — включить
  castStrength: 0.42, // насколько темнеет место в тени
  castExaggeration: 2.2, // преувеличение высот для падающих теней
  micro: 0.35,       // мелкий шум рельефа на склонах
  ao: 0.9,           // сила затенения впадин
  lightWarp: 1.5,    // искажение формы освещения, инь (мало: тень должна оставаться над своими гексами)
  ridges: 1.2,       // сила рельефного шума среднего масштаба на склонах (гребни вместо гладких куполов)
  contrastKeep: 0.5, // 0 — обычное смешивание, 1 — с полным сохранением контраста узора
  waterWarp: 0.0,    // волнистость узора воды, инь
  widen: 0.6,        // на сколько пикселей экрана расширять воду (тонкие реки на общем плане)
  uvWarp: 0.06,      // искажение узора против повторов (доля плитки)
  variant: 0,        // разброс яркости по вариантам гексов (выключен: текстуры автора как есть)
  patch: 26.0,       // шаг шума, по которому узор меняет сдвиг (против повторов плитки), инь
  fadeFrom: 1.5, fadeTo: 3.5, // размер гекса в пикселях: переход дальнего плана в ближний
  refScale: 120,     // образцовый масштаб (самое крупное приближение), px на инь: толщина линий
  wetWidth: 2.5,     // ширина влажного берега, инь
};

const VS = `#version 300 es
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.0, 1.0); }`;

const FS = `#version 300 es
precision highp float; precision highp int;
precision highp usampler2DArray; precision highp sampler2DArray;
uniform usampler2DArray uHex; uniform ivec3 uHexDim; // lw, w, h
uniform sampler2DArray uSdf; uniform ivec3 uSdfDim; // lw, step, layers
uniform sampler2D uH, uLight, uFracA, uFracB, uNoise;
uniform sampler2DArray uTex;
uniform vec3 uCam;        // смещение камеры от uOrigin (x, y) и масштаб (css px на инь)
uniform vec2 uOrigin;     // опорная точка мира (кратна 1024 иням)
uniform vec2 uView;       // размер вида, css px
uniform float uDpr;       // пикселей холста на css px
uniform vec4 uDomain;
uniform uint uSeed;
uniform vec4 uLod0, uLod1; // размер плитки текстуры в инях (xy) и фаза узора в опорной точке (zw)
uniform float uLodF;
uniform vec4 uGradeA[${NMAT}], uGradeB[${NMAT}];
uniform vec3 uMean[${NMAT}];
uniform int uLayer[${NMAT}]; // материал → слой массива текстур
uniform ivec2 uShoreOwn; // 1 — у побережья (x) / берега (y) есть свой рисунок
uniform vec4 uP, uL, uQ, uR, uS, uT; // см. PARAMS
uniform float uContour, uFade;
out vec4 outColor;

const float ROW_H = 0.8660254037844386;
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

uint hash(ivec2 p, uint salt) {
  uint h = (uint(p.x + 1048576) * 0x27d4eb2du) ^ (uint(p.y + 1048576) * 0x165667b1u) ^ (uSeed + salt);
  h = (h ^ (h >> 15)) * 0x2c1b3c6du; h = (h ^ (h >> 12)) * 0x297a2d39u;
  return h ^ (h >> 15);
}
uint hexCell(ivec2 h) {
  if (h.x < 0 || h.y < 0 || h.x >= uHexDim.y || h.y >= uHexDim.z) return 16u; // за краем — море
  int l = h.x / uHexDim.x;
  return texelFetch(uHex, ivec3(h.x - l * uHexDim.x, h.y, l), 0).r;
}
vec2 uv2(vec2 P) { return (P - uDomain.xy) / uDomain.zw; }
float sdfAt(vec2 P) {
  vec2 t = P - uDomain.xy;
  int l = clamp(int(floor((t.x - 1.0) / float(uSdfDim.y))), 0, uSdfDim.z - 1);
  vec2 uv = vec2(t.x - float(l * uSdfDim.y), t.y) / vec2(float(uSdfDim.x), uDomain.w);
  return (texture(uSdf, vec3(uv, float(l))).r * 255.0 - 128.0) / 16.0;
}
vec3 grade(vec3 c, int m) {
  vec4 a = uGradeA[m];
  c *= a.rgb;
  c = mix(vec3(dot(c, LUMA)), c, a.w);
  return max(c * uGradeB[m].x, 0.0);
}
vec3 gradedMean(int m) { return grade(uMean[m], m); }
vec3 gradeSample(vec3 c, int m) { vec3 g = grade(c, m), mu = gradedMean(m); return max(mu + (g - mu) * uGradeB[m].y, 0.0); }
float decGrad(float b) { float e = (b * 255.0 - 127.5) / 127.5, a = e * e; return sign(e) * a / max(1e-4, 1.0 - a); }
// шум: в текстуре 256×256 узлы решётки через 8 текселей (32 на период); p — в шагах решётки
// (уровень 0: смещения узоров и границ одинаковы при любом масштабе)
float noise1(vec2 p) { return textureLod(uNoise, p / 32.0, 0.0).b; }
vec2 noise2(vec2 p) { return textureLod(uNoise, p / 32.0, 0.0).rg * 2.0 - 1.0; }
// то же для мелкого рельефа: мип-уровни убирают детали мельче пикселя
vec2 noise2m(vec2 p) { return texture(uNoise, p / 32.0).rg * 2.0 - 1.0; }

// узор текстуры слоя m с вариантом h (сдвиг и отражения), смешение двух соседних масштабов.
// Производные берутся от непрерывных координат (gU0, gU1), иначе на стыках вариантов
// выбирался бы мелкий мип-уровень и проступала бы сетка.
vec2 gU0, gU1, gDx0, gDy0, gDx1, gDy1;
// против повторов: местность разбита шумом на пятна, в каждом узор со своим сдвигом; между пятнами
// узкий переход по самому рисунку. Пятна заданы в инях, поэтому не меняются при зуме.
vec2 gOffA, gOffB; float gPatch;
void patches(vec2 P) {
  float k = noise1(P / uQ.y + 0.23) * 9.0, i = floor(k);
  gPatch = k - i;
  gOffA = fract(sin(vec2(3.0, 7.0) * i) * 43.7585); gOffB = fract(sin(vec2(3.0, 7.0) * (i + 1.0)) * 43.7585);
}
vec3 tap(vec2 uv, float L, vec2 dx, vec2 dy) {
  if (gPatch < 0.3) return textureGrad(uTex, vec3(uv + gOffA, L), dx, dy).rgb;
  if (gPatch > 0.7) return textureGrad(uTex, vec3(uv + gOffB, L), dx, dy).rgb;
  vec3 a = textureGrad(uTex, vec3(uv + gOffA, L), dx, dy).rgb, b = textureGrad(uTex, vec3(uv + gOffB, L), dx, dy).rgb;
  return mix(a, b, smoothstep(0.4, 0.6, gPatch + 0.4 * (gPatch - 0.3) * (0.7 - gPatch) * dot(b - a, vec3(4.0))));
}
vec3 texSample(int m, uint h) {
  vec2 off = vec2(float(h & 0xffffu), float(h >> 16)) / 65536.0;
  vec2 fl = vec2((h & 0x100u) != 0u ? -1.0 : 1.0, (h & 0x20000u) != 0u ? -1.0 : 1.0);
  float L = float(uLayer[m]);
  vec3 a = tap(gU0 * fl + off, L, gDx0 * fl, gDy0 * fl);
  vec3 b = tap(gU1 * fl + off.yx, L, gDx1 * fl, gDy1 * fl);
  return mix(a, b, uLodF);
}
// равнина: две текстуры (слои 0 и 8) пятнами по мировым координатам, с мягкими переходами
float plainK;
float plainMix(vec2 P) {
  float n = noise1(P / 97.0) * 0.6 + noise1(P / 31.0 + 0.47) * 0.4;
  return smoothstep(0.4, 0.6, n);
}
vec3 matSample(int m, uint h) {
  vec3 c = gradeSample(texSample(m, h), m);
  if (m == 0 && plainK > 0.0) c = mix(c, gradeSample(texSample(8, h), 8), plainK);
  return c;
}
vec3 matMean(int m) {
  vec3 c = gradedMean(m);
  if (m == 0) c = mix(c, gradedMean(8), plainK);
  return c;
}
// доли: 0 равнина, 1 луг, 2 степь, 3 болото, 4 песок, 5 скалы (fracB.g), 6 глина (fracB.a)
int argmaxFrac(vec4 a, vec4 b) {
  int m = 0; float v = a.x;
  if (a.y > v) { v = a.y; m = 1; } if (a.z > v) { v = a.z; m = 2; } if (a.w > v) { v = a.w; m = 3; }
  if (b.x > v) { v = b.x; m = 4; } if (b.y > v) { v = b.y; m = 5; } if (b.a > v) { v = b.a; m = 6; }
  return m;
}
// материал доли (скалы — порода ближайшего гекса rockM, глина — свой материал 14)
int fracMat(int f, int rockM) { return f == 5 ? rockM : f == 6 ? 14 : f; }
// треугольник центров решётки гексов (шаг 1), в котором лежит точка: осевые координаты вершин
void triangle(vec2 P, out ivec2 v[3]) {
  float r = P.y / ROW_H, q = P.x - r * 0.5;
  float fq = floor(q), fr = floor(r);
  ivec2 b = ivec2(int(fq), int(fr));
  if ((q - fq) + (r - fr) < 1.0) { v[0] = b; v[1] = b + ivec2(1, 0); v[2] = b + ivec2(0, 1); }
  else { v[0] = b + ivec2(1, 1); v[1] = b + ivec2(1, 0); v[2] = b + ivec2(0, 1); }
}
ivec2 axialToOffset(ivec2 a) { return ivec2(a.x + (a.y - (a.y & 1)) / 2, a.y); }
vec2 axialCenter(ivec2 a) { return vec2(float(a.x) + float(a.y) * 0.5, float(a.y) * ROW_H); }

void main() {
  vec2 frag = gl_FragCoord.xy / uDpr;
  vec2 rel = (frag - uView * 0.5) / uCam.z + uCam.xy; // от опорной точки, точно
  vec2 P = rel + uOrigin;                             // мировые координаты, инь
  vec2 T = uv2(P);
  plainK = plainMix(P);
  patches(P);
  float s = uCam.z, hexPx = s * uDpr;
  gU0 = rel / uLod0.xy + uLod0.zw; gU1 = rel / uLod1.xy + uLod1.zw;
  gDx0 = dFdx(gU0); gDy0 = dFdy(gU0); gDx1 = dFdx(gU1); gDy1 = dFdy(gU1);
  // против повторов: плавное искажение узора низкочастотным шумом в мировых координатах
  // (непрерывное — без швов), плюс два масштаба узора и крупная вариация цвета ниже
  gU0 += noise2(P / (uLod0.x * 0.43) + 0.13) * uS.x + noise2(P / (uLod0.x * 0.17) + 0.61) * uS.x * 0.4;
  gU1 += noise2(P / (uLod1.x * 0.43) + 0.29) * uS.x + noise2(P / (uLod1.x * 0.17) + 0.83) * uS.x * 0.4;

  // ---- рельеф и освещение ----
  // искажение формы освещения низкочастотным шумом: круглые горы не читаются шарами
  vec2 lw = noise2(P / 61.0) * uQ.x + noise2(P / 19.3 + 0.31) * uQ.x * 0.45;
  vec4 lt = texture(uLight, uv2(P + lw));
  vec2 g = vec2(decGrad(lt.r), decGrad(lt.g));
  float slope = length(g);
  g *= uL.x;
  // мелкий рельеф на склонах
  vec2 gm = noise2m(P / 9.7 + 0.71) * uR.w + noise2m(P / 3.1 + 0.17) + 0.5 * noise2m(P / 1.13 + 0.53);
  g += gm * uL.z * (0.12 + slope);
  vec3 n = normalize(vec3(-g, 1.0));
  vec3 Ld = normalize(vec3(-0.7071 * cos(uT.w), 0.7071 * cos(uT.w), sin(uT.w))); // свет с северо-запада, высота солнца uT.w
  float shade = mix(1.0, clamp(dot(n, Ld) / Ld.z, 0.15, 1.9), uL.y);
  float ao = mix(1.0, lt.b, uL.w);
  float D = sdfAt(P);                       // > 0 суша, < 0 вода, инь (±8)
  float dc = (lt.a * 255.0 - 128.0) / 2.0;  // то же грубо, ±64
  float wet = (1.0 - smoothstep(0.0, uQ.w, D)) * step(0.0, D);
  vec4 fA = texture(uFracA, T), fBv = texture(uFracB, T);
  vec2 fB = fBv.rg;
  float lake = fBv.b;
  float hgt = texture(uH, T).r, hfw = max(fwidth(hgt), 1e-4);
  vec2 wn = noise2(P / 31.0) * uR.y;
  // падающая тень: идём от точки к солнцу по полю высот и смотрим, не заслоняет ли его склон
  float castSh = 1.0;
  if (uT.x > 0.0) {
    vec2 dl = normalize(Ld.xy);
    float tanE = Ld.z / length(Ld.xy), ex = uT.z, h0 = hgt * ex, occ = 0.0, d = 1.5;
    for (int i = 0; i < 11; i++) {
      float hq = textureLod(uH, uv2(P + dl * d), 0.0).r * ex;
      occ = max(occ, (hq - h0 - d * tanE) / (0.8 + d * 0.22));
      d *= 1.5;
    }
    castSh = 1.0 - uT.y * smoothstep(0.0, 1.0, occ);
  }

  // ближайший гекс (для вида воды)
  ivec2 tv[3]; triangle(P, tv);
  ivec2 nearHex = axialToOffset(tv[0]); float nearD = distance(P, axialCenter(tv[0]));
  for (int k = 1; k < 3; k++) { float d = distance(P, axialCenter(tv[k])); if (d < nearD) { nearD = d; nearHex = axialToOffset(tv[k]); } }
  // доля скал на дальнем плане — материалом породы ближайшего гекса (гранит, базальт…)
  int nearM = int(hexCell(nearHex) & 15u) - 1;
  int rockM = nearM >= 7 && nearM <= 11 ? nearM + 2 : 5;

  // ---- ближний план: смешивание текстур трёх ближайших гексов ----
  vec3 col = vec3(0.0);
  if (uFade > 0.0) {
    vec2 Pw = P + noise2(P / 4.1) * uP.z * 0.55 + noise2(P / 1.3 + 0.41) * uP.z * 0.45 + noise2(P / 0.47 + 0.77) * uP.z * 0.2;
    ivec2 v[3]; triangle(Pw, v);
    float ws[3]; vec3 cs[3], ms[3]; float sw = 0.0;
    int tms[3]; vec3 raw[3]; // одинаковый материал соседних гексов читается один раз
    for (int k = 0; k < 3; k++) {
      ivec2 h = axialToOffset(v[k]);
      vec2 c = axialCenter(v[k]);
      float w = 1.0 - smoothstep(uP.x, uP.y, distance(Pw, c));
      uint cell = hexCell(h);
      int m = int(cell & 15u) - 1;
      if (m < 0) { m = argmaxFrac(textureLod(uFracA, uv2(c), 0.0), textureLod(uFracB, uv2(c), 0.0)); if (m == 6) m = 12; } // под водой — грунт берега (глина — тип 12)
      float bed = m == 6 ? 0.8 : 1.0; // сухое русло: узор песка, темнее
      if (m == 6) m = 4;
      else if (m >= 7) m += 2; // породы (гранит, базальт, известняк, песчаник, мрамор) — материалы 9–13, глина — 14
      int tm = m;
      // побережье и берег — своим рисунком (материалы 15, 16), пока его нет — узором своей поверхности
      uint shr = (cell >> 6) & 3u;
      if (shr == 1u && uShoreOwn.x == 1) tm = 15;
      else if (shr == 2u && uShoreOwn.y == 1) tm = 16;
      // склон и влажность меняют только вид смешивания, не тип клетки
      if (m == 5 || (m >= 9 && m <= 13)) w *= 1.0 + 2.0 * smoothstep(0.12, 0.6, slope);
      else if (m <= 1) w *= 1.0 + 0.6 * (1.0 - smoothstep(0.04, 0.3, slope));
      else if (m == 3) w *= 1.0 + 1.5 * (1.0 - smoothstep(0.0, 10.0, dc));
      ws[k] = w; sw += w;
      // узор у одного типа общий (соседние гексы одного типа стыкуются без швов);
      // вариант гекса — небольшой сдвиг яркости и тона, смешиваемый теми же весами
      uint hv = hash(h, 0u);
      vec3 vt = 1.0 + uS.y * (vec3(float(hv & 255u), float((hv >> 8) & 255u), float((hv >> 16) & 255u)) / 127.5 - 1.0) * vec3(1.0, 0.6, 0.6).xxx;
      vt = mix(vec3(vt.x), vt, 0.3);
      tms[k] = tm;
      if (k > 0 && tms[0] == tm) raw[k] = raw[0];
      else if (k == 2 && tms[1] == tm) raw[k] = raw[1];
      else raw[k] = matSample(tm, uint(tm) * 0x9E3779B9u);
      cs[k] = raw[k] * vt * bed;
      ms[k] = matMean(tm) * vt * bed;
    }
    vec3 mu = vec3(0.0), dev = vec3(0.0); float w2 = 0.0, wmax = 0.0;
    for (int k = 0; k < 3; k++) { float w = ws[k] / max(sw, 1e-5); mu += w * ms[k]; dev += w * (cs[k] - ms[k]); w2 += w * w; wmax = max(wmax, w); }
    col = max(mu + dev / mix(1.0, sqrt(max(w2, 1e-5)), uR.x), 0.0);
    // широкие природные переходы: оттенок плавно тянется к сглаженным долям типов вокруг
    // (поле долей 2 иня, билинейно), детали узора остаются от своих гексов
    vec3 alb = vec3(0.0);
    float fs[7] = float[7](fA.x, fA.y, fA.z, fA.w, fB.x, fB.y, fBv.a);
    for (int m = 0; m < 7; m++) alb += fs[m] * matMean(fracMat(m, rockM));
    // в центре гекса (вес своего гекса ≈ 1) — свой тип без примеси: одиночный гекс не теряется
    col *= mix(vec3(1.0), clamp(alb / max(mu, vec3(1e-3)), 0.5, 2.0), uS.z * step(0.0, D) * clamp(2.0 * (1.0 - wmax), 0.0, 1.0));
  }
  // ---- дальний план: те же узоры, веса — доли типов ----
  if (uFade < 1.0) {
    float fs[7] = float[7](fA.x, fA.y, fA.z, fA.w, fB.x, fB.y, fBv.a);
    vec3 far = vec3(0.0);
    for (int m = 0; m < 7; m++) if (fs[m] > 0.02) { int fm = fracMat(m, rockM); far += fs[m] * matSample(fm, uint(fm) * 0x9E3779B9u); }
      else far += fs[m] * matMean(fracMat(m, rockM));
    // полоса побережья и берега (клетки суши у воды, шириной около иня): доля пикселя, которую она занимает
    float px = 1.0 / hexPx, cov = clamp((min(D + px * 0.5, 1.0) - max(D - px * 0.5, 0.0)) / px, 0.0, 1.0);
    if (cov > 0.01) {
      vec2 gd = vec2(sdfAt(P + vec2(1.0, 0.0)) - sdfAt(P - vec2(1.0, 0.0)), sdfAt(P + vec2(0.0, 1.0)) - sdfAt(P - vec2(0.0, 1.0)));
      vec2 pw = P - gd / max(length(gd), 1e-3) * (D + 0.7); // ближайшая вода: море — побережье, иначе берег
      ivec2 pv[3]; triangle(pw, pv);
      uint wt = 0u;
      for (int k = 0; k < 3; k++) { uint t = (hexCell(axialToOffset(pv[k])) >> 4) & 3u; if (t != 0u) { wt = t; break; } }
      int sm = wt == 1u ? 15 : 16;
      if (wt != 0u && (sm == 15 ? uShoreOwn.x : uShoreOwn.y) == 1) {
        cov *= clamp(1.0 - fA.w - fB.y, 0.0, 1.0); // на скалах и болоте полосы нет (js/shore.js)
        far = mix(far, matSample(sm, uint(sm) * 0x9E3779B9u), cov);
      }
    }
    col = uFade <= 0.0 ? far : mix(far, col, uFade);
  }

  // крупная вариация цвета и яркости
  float mac = noise1(P / 211.0) * 0.6 + noise1(P / 67.3 + 0.37) * 0.4 - 0.5;
  col *= 1.0 + uP.w * 2.0 * mac;
  col *= mix(vec3(1.0), vec3(1.02, 1.0, 0.97), clamp(mac * 2.0, -1.0, 1.0));
  // влажный грунт у воды
  col = mix(col, col * vec3(0.72, 0.76, 0.78), wet * 0.65);
  col *= shade * ao * castSh;

  // ---- вода ----
  float aa = 0.8 / hexPx;
  float widen = uR.z / hexPx; // тонкие реки и протоки видны и на общем плане
  D -= widen;
  if (D < aa * 2.0) {
    uint nc = hexCell(nearHex);
    bool river = ((nc >> 4) & 3u) == 3u && lake < 0.5;
    float depth = max(-D, -dc);
    float scale = river ? 1.4 : mix(9.0, 5.0, lake);
    vec2 keep0 = gU0, keep1 = gU1;
    gU0 += wn / uLod0.xy; gU1 += wn / uLod1.xy;
    vec3 wc = mix(gradeSample(texSample(6, 0u), 6), gradeSample(texSample(7, 0u), 7), lake);
    gU0 = keep0; gU1 = keep1;
    wc *= mix(1.0, 0.72, smoothstep(4.0, 48.0, depth));
    float a = mix(0.42, 1.0, smoothstep(0.0, scale, depth));
    vec3 water = mix(col * vec3(0.62, 0.74, 0.78), wc, a);
    col = mix(col, water, smoothstep(-aa, aa, -D));
  }
  // береговая линия — тонкая, как раньше
  // толщина линий задана в инях по образцовому масштабу: мельче пикселя линия бледнеет
  float q = hexPx / uS.w, thick = max(q, 1.0), faint = min(q, 1.0);
  float dpx = abs(D) * hexPx / thick;
  col = mix(col, vec3(0.11, 0.085, 0.027), (1.0 - smoothstep(0.4, 1.4, dpx)) * 0.4 * faint);

  // ---- горизонтали ----
  if (uContour * faint > 0.004 && D > 0.0) {
    float ln = 0.0;
    const float LV[6] = float[6](2.0, 5.0, 10.0, 16.0, 24.0, 34.0);
    for (int i = 0; i < 6; i++) ln = max(ln, 1.0 - smoothstep(0.5, 1.4, abs(hgt - LV[i]) / hfw / thick));
    col = mix(col, vec3(0.1, 0.06, 0.021), ln * uContour * faint);
  }

  // линейный цвет → sRGB, лёгкий дизеринг против полос
  vec3 srgb = mix(col * 12.92, 1.055 * pow(max(col, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));
  float dn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  outColor = vec4(srgb + dn / 255.0, 1.0);
}`;

// Рисунок руд (js/mapview.js): прозрачная картинка прямоугольником мира между землёй и деревьями.
const VS_OVER = `#version 300 es
uniform vec4 uRect; out vec2 vUv; // углы в координатах отсечения: запад, юг, восток, север
void main() { vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)); vUv = vec2(q.x, 1.0 - q.y); gl_Position = vec4(mix(uRect.xy, uRect.zw, q), 0.0, 1.0); }`;
const FS_OVER = `#version 300 es
precision highp float; uniform sampler2D uImg; in vec2 vUv; out vec4 o;
void main() { o = texture(uImg, vUv); }`;

/** Запускает сборку программы и не ждёт её: большой шейдер телефон собирает до секунды. */
function startProgram(gl, vs, fs) {
  const p = gl.createProgram(), shaders = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
    return s;
  });
  gl.linkProgram(p);
  return { p, shaders };
}
/** Итог сборки: адреса параметров; ошибка — с текстом от драйвера. */
function finishProgram(gl, { p, shaders }) {
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Программа: ' + [gl.getProgramInfoLog(p), ...shaders.map((s) => gl.getShaderInfoLog(s))].filter(Boolean).join('; '));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}
/** Ждёт сборки программ, не останавливая страницу (KHR_parallel_shader_compile; без него — сразу спрашиваем итог). */
export async function buildPrograms(gl, sources) {
  const started = sources.map(([vs, fs]) => startProgram(gl, vs, fs));
  const ext = gl.getExtension('KHR_parallel_shader_compile');
  if (ext) while (!gl.isContextLost() && !started.every(({ p }) => gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR))) await new Promise((ok) => setTimeout(ok, 16));
  return started.map((s) => finishProgram(gl, s));
}

/**
 * Чёткость картинки под скорость устройства. push(мс кадра) — во время движения карты; quality — доля точек экрана
 * по каждой оси (0,5…1) в движении, still — в покое: там кадр один, и он может быть медленнее, но не дольше
 * STILL_MS, чтобы не задержать ответ на следующее касание.
 */
const STILL_MS = 120;
export class Pace {
  quality = 1; still = 1; #t = []; #limit = Infinity;
  push(ms) {
    if (this.#t.push(ms) < 10) return false;
    const med = this.#t.sort((a, b) => a - b)[5], q = this.quality; // медиана: одиночная заминка не в счёт
    this.#t = [];
    if (med > 24 && q > 0.5) { this.#limit = q; this.quality = Math.max(0.5, q * Math.max(0.6, Math.sqrt(17 / med))); }
    else if (med < 18 && q < 1 && Math.min(1, q + 0.1) < this.#limit) this.quality = Math.min(1, q + 0.1); // выше того, что уже не тянуло, не поднимаемся
    this.still = Math.min(1, Math.max(q, q * Math.sqrt(STILL_MS / med)));
    return this.quality !== q;
  }
}

/** Генерирует бесшовную текстуру шума 256×256 из seed мира (4 независимых канала). */
export function makeNoise(seed, N = 256, G = 32) {
  let st = (seed >>> 0) || 1;
  const rnd = () => { st ^= st << 13; st >>>= 0; st ^= st >>> 17; st ^= st << 5; st >>>= 0; return st / 4294967296; };
  const out = new Uint8Array(N * N * 4);
  for (let ch = 0; ch < 4; ch++) {
    const lat = Float32Array.from({ length: G * G }, rnd);
    const at = (i, j) => lat[((j % G + G) % G) * G + ((i % G + G) % G)];
    const k = N / G;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = x / k, fy = y / k, i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const v = (at(i, j) * (1 - sx) + at(i + 1, j) * sx) * (1 - sy) + (at(i, j + 1) * (1 - sx) + at(i + 1, j + 1) * sx) * sy;
      out[(y * N + x) * 4 + ch] = Math.round(v * 255);
    }
  }
  return out;
}

export class GLTerrain {
  /** Бросает ошибку, если WebGL2 или нужные размеры текстур недоступны (тогда работает 2D-карта). */
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 недоступен');
    this.canvas = canvas; this.gl = gl;
    this.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if (this.maxTex < Math.max(NX2, NY1)) throw new Error(`Мало MAX_TEXTURE_SIZE: ${this.maxTex}`);
    this.vao = gl.createVertexArray();
    this.tex = {};
    this.pace = new Pace();
    this.grade = structuredClone(GRADE);
    this.params = { ...PARAMS };
    this.lost = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onLost?.(); });
  }

  /** Собирает программы; пока они собираются, страница работает. */
  async compile() {
    const [main, over] = await buildPrograms(this.gl, [[VS, FS], [VS_OVER, FS_OVER]]);
    this.prog = main.p; this.u = main.u; this.over = over;
  }

  #make(unit, target, setup) {
    const gl = this.gl, t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t);
    setup(gl);
    return { t, unit, target };
  }

  #params(gl, target, filter, wrap, mip = false) {
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrap);
  }

  // imageH — высота исходного «изображения» для 3D-загрузок: без неё WebGL считает его высотой
  // загружаемого прямоугольника и отвергает пропуск строк (частичное обновление)
  #unpack(rowLen = 0, skipPx = 0, skipRows = 0, align = 1, imageH = 0) {
    const gl = this.gl;
    gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT, imageH);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, rowLen); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, skipPx);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, skipRows); gl.pixelStorei(gl.UNPACK_ALIGNMENT, align);
  }

  /** Загружает данные гексов и поля целиком. */
  upload(store, fields) {
    const gl = this.gl;
    this.store = store; this.fields = fields;
    // клетки: R8UI, слоями по ширине (ширина карты может быть больше MAX_TEXTURE_SIZE)
    const hlw = Math.min(this.maxTex, store.w), hl = Math.ceil(store.w / hlw);
    this.hexDim = [hlw, store.w, store.h, hl];
    this.tex.hex = this.#make(0, gl.TEXTURE_2D_ARRAY, (g) => {
      this.#params(g, g.TEXTURE_2D_ARRAY, g.NEAREST, g.CLAMP_TO_EDGE);
      g.texStorage3D(g.TEXTURE_2D_ARRAY, 1, g.R8UI, hlw, store.h, hl);
    });
    this.#uploadHex(0, 0, store.w, store.h);
    // точное поле воды: R8, слои с перекрытием в 2 текселя (для линейной фильтрации на стыке)
    const slw = Math.min(this.maxTex, NX1), step = slw >= NX1 ? slw : slw - 2, sl = slw >= NX1 ? 1 : Math.ceil((NX1 - 2) / step);
    this.sdfDim = [slw, step, sl];
    this.tex.sdf = this.#make(1, gl.TEXTURE_2D_ARRAY, (g) => {
      this.#params(g, g.TEXTURE_2D_ARRAY, g.LINEAR, g.CLAMP_TO_EDGE);
      g.texStorage3D(g.TEXTURE_2D_ARRAY, 1, g.R8, slw, NY1, sl);
    });
    this.#uploadSdf(0, 0, NX1, NY1);
    const tex2 = (unit, fmt, mip) => this.#make(unit, gl.TEXTURE_2D, (g) => {
      this.#params(g, g.TEXTURE_2D, g.LINEAR, g.CLAMP_TO_EDGE, mip);
      g.texStorage2D(g.TEXTURE_2D, mip ? Math.floor(Math.log2(Math.max(NX2, NY2))) + 1 : 1, fmt, NX2, NY2);
    });
    this.tex.h = tex2(2, gl.R16F, false);
    this.tex.light = tex2(3, gl.RGBA8, false);
    this.tex.fracA = tex2(4, gl.RGBA8, true);
    this.tex.fracB = tex2(5, gl.RGBA8, true);
    for (const f of ['heights', 'lighting', 'fractions']) this.#upload2(f, 0, 0, NX2, NY2);
    this.tex.noise = this.#make(6, gl.TEXTURE_2D, (g) => {
      this.#params(g, g.TEXTURE_2D, g.LINEAR, g.REPEAT, true);
      this.#unpack();
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, 256, 256, 0, g.RGBA, g.UNSIGNED_BYTE, makeNoise(store.seed));
      g.generateMipmap(g.TEXTURE_2D);
    });
  }

  #uploadHex(x0, y0, x1, y1) {
    const gl = this.gl, [lw, w, , layers] = this.hexDim;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex.hex.t);
    for (let l = 0; l < layers; l++) {
      const a = Math.max(x0, l * lw), b = Math.min(x1, (l + 1) * lw, w);
      if (b <= a) continue;
      this.#unpack(w, a, y0, 1, this.store.h);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, a - l * lw, y0, l, b - a, y1 - y0, 1, gl.RED_INTEGER, gl.UNSIGNED_BYTE, this.store.cells);
    }
  }

  #uploadSdf(i0, j0, i1, j1) {
    const gl = this.gl, [lw, step, layers] = this.sdfDim;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex.sdf.t);
    for (let l = 0; l < layers; l++) {
      const a = Math.max(i0, l * step), b = Math.min(i1, l * step + lw, NX1);
      if (b <= a) continue;
      this.#unpack(NX1, a, j0, 1, NY1);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, a - l * step, j0, l, b - a, j1 - j0, 1, gl.RED, gl.UNSIGNED_BYTE, this.fields.sdf);
    }
  }

  #upload2(field, i0, j0, i1, j1) {
    const gl = this.gl, f = this.fields;
    const put = (tex, fmt, type, data) => {
      gl.activeTexture(gl.TEXTURE0 + tex.unit); gl.bindTexture(gl.TEXTURE_2D, tex.t);
      this.#unpack(NX2, i0, j0);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, i0, j0, i1 - i0, j1 - j0, fmt, type, data);
    };
    if (field === 'heights') put(this.tex.h, gl.RED, gl.FLOAT, f.h2);
    else if (field === 'lighting') put(this.tex.light, gl.RGBA, gl.UNSIGNED_BYTE, f.light);
    else if (field === 'fractions') {
      put(this.tex.fracA, gl.RGBA, gl.UNSIGNED_BYTE, f.fracA);
      put(this.tex.fracB, gl.RGBA, gl.UNSIGNED_BYTE, f.fracB);
      this.mipsDirty = true;
    }
  }

  /** Частичное обновление текстур после пересчёта чанков (ChunkUpdater.flush). */
  apply({ updates, hexes }) {
    // соседи тоже: у них могло смениться побережье/берег
    for (const h of hexes) this.#uploadHex(Math.max(0, h.x - 1), Math.max(0, h.y - 1), Math.min(this.store.w, h.x + 2), Math.min(this.store.h, h.y + 2));
    for (const { field, rect } of updates) {
      if (field === 'water') this.#uploadSdf(...rect);
      else if (field !== 'waterDist') this.#upload2(field, ...rect);
    }
  }

  /** Место под рисунки поверхности: массив текстур sRGB size, слоёв count; layerOf — материал → слой. */
  startTextures(layerOf, count, size) {
    const gl = this.gl, [tw, th] = this.tile = size;
    this.layerOf = layerOf;
    this.layerMeans = [];
    this.tex.tex = this.#make(7, gl.TEXTURE_2D_ARRAY, (g) => {
      this.#params(g, g.TEXTURE_2D_ARRAY, g.LINEAR, g.REPEAT, true);
      const an = g.getExtension('EXT_texture_filter_anisotropic'); // анизотропия, если есть
      if (an) g.texParameterf(g.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, g.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      g.texStorage3D(g.TEXTURE_2D_ARRAY, Math.floor(Math.log2(Math.max(tw, th))) + 1, g.SRGB8_ALPHA8, tw, th, count);
    });
  }

  /** Рисунок слоя l: готовые пиксели и средний цвет (js/terrain/pixels.js). */
  putTexture(l, px, mean) {
    const gl = this.gl, [tw, th] = this.tile;
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex.tex.t);
    this.#unpack();
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, l, tw, th, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    this.layerMeans[l] = mean;
  }

  /** Все рисунки на месте: уменьшенные копии и средние цвета материалов. */
  finishTextures() {
    const gl = this.gl;
    this.means = this.layerOf.map((l) => this.layerMeans[l]);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex.tex.t);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    this.ready = true;
  }

  /**
   * Рисунок руд между землёй и деревьями: canvas — снимок размером w×h css-пикселей для камеры cam; null — руд нет.
   */
  setOres(canvas, cam = null, w = 0, h = 0) {
    this.ores = canvas && { cam: { ...cam }, w, h };
    if (!canvas || this.lost) return;
    const gl = this.gl;
    this.oreTex ||= gl.createTexture();
    gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, this.oreTex);
    this.#params(gl, gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE);
    this.#unpack();
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }

  #drawOres(cam, W, H) {
    const gl = this.gl, { cam: c, w, h } = this.ores, { p, u } = this.over, hw = w / 2 / c.s, hh = h / 2 / c.s, kx = (2 * cam.s) / W, ky = (2 * cam.s) / H;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, this.oreTex);
    gl.uniform1i(u.uImg, 10);
    gl.uniform4f(u.uRect, (c.x - hw - cam.x) * kx, (c.y - hh - cam.y) * ky, (c.x + hw - cam.x) * kx, (c.y + hh - cam.y) * ky);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
  }

  /** Кадр. cam — камера MapView (x, y в инях, s — css px на инь), W×H — размер вида в css px,
   *  withTrees — рисовать деревья (js/terrain/gltrees.js; на слабых устройствах самый крупный план рисует 2D-холст),
   *  moving — карта движется: чёткость под скорость устройства, в покое — полная. */
  render(cam, W, H, withTrees = true, moving = false) {
    if (!this.ready || this.lost) return;
    const gl = this.gl, P = this.params;
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * (moving ? this.pace.quality : this.pace.still);
    const cw = Math.max(1, Math.round(W * dpr)), ch = Math.max(1, Math.round(H * dpr));
    if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; }
    const rdpr = cw / W;
    if (this.mipsDirty) {
      for (const t of [this.tex.fracA, this.tex.fracB]) { gl.activeTexture(gl.TEXTURE0 + t.unit); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.generateMipmap(gl.TEXTURE_2D); }
      this.mipsDirty = false;
    }
    gl.viewport(0, 0, cw, ch);
    gl.useProgram(this.prog);
    for (const [name, t] of Object.entries(this.tex)) { gl.activeTexture(gl.TEXTURE0 + t.unit); gl.bindTexture(t.target, t.t); }
    const u = this.u;
    const samp = { uHex: 'hex', uSdf: 'sdf', uH: 'h', uLight: 'light', uFracA: 'fracA', uFracB: 'fracB', uNoise: 'noise', uTex: 'tex' };
    for (const [n, k] of Object.entries(samp)) gl.uniform1i(u[n], this.tex[k].unit);
    gl.uniform3i(u.uHexDim, this.hexDim[0], this.hexDim[1], this.hexDim[2]);
    gl.uniform3i(u.uSdfDim, ...this.sdfDim);
    // опорная точка мира — в двойной точности на CPU, в шейдер идут малые числа
    const ox = Math.round(cam.x / 1024) * 1024, oy = Math.round(cam.y / 1024) * 1024;
    gl.uniform2f(u.uOrigin, ox, oy);
    gl.uniform3f(u.uCam, cam.x - ox, cam.y - oy, cam.s);
    gl.uniform2f(u.uView, W, H);
    gl.uniform1f(u.uDpr, rdpr);
    gl.uniform4f(u.uDomain, DOMAIN.x0, DOMAIN.y0, DOMAIN.w, DOMAIN.h);
    gl.uniform1ui(u.uSeed, this.store.seed >>> 0);
    // размер узора постоянный в инях (два масштаба вместе, js/textures.js): карта одна при любом зуме
    const lod = (k) => {
      const sx = TILE_YIN[0] * k, sy = TILE_YIN[1] * k;
      const fr = (v, p) => { const q = v / p; return q - Math.floor(q); };
      return [sx, sy, fr(ox, sx), fr(oy, sy)];
    };
    gl.uniform4f(u.uLod0, ...lod(1)); gl.uniform4f(u.uLod1, ...lod(2));
    gl.uniform1f(u.uLodF, TILE_MIX);
    const ga = [], gb = [], mm = [];
    TEX_LAYERS.forEach((k, i) => { const g = this.grade[k]; ga.push(g[0], g[1], g[2], g[3]); gb.push(g[4], g[5], 0, 0); mm.push(...this.means[i]); });
    gl.uniform4fv(u.uGradeA, ga); gl.uniform4fv(u.uGradeB, gb); gl.uniform3fv(u.uMean, mm);
    gl.uniform1iv(u.uLayer, this.layerOf);
    gl.uniform2i(u.uShoreOwn, hasOwnArt('coast') ? 1 : 0, hasOwnArt('bank') ? 1 : 0);
    gl.uniform4f(u.uP, P.blendInner, P.blendOuter, P.warp, P.macro);
    gl.uniform4f(u.uL, P.exaggeration, P.shade, P.micro, P.ao);
    gl.uniform4f(u.uQ, P.lightWarp, P.patch, 0, P.wetWidth);
    gl.uniform4f(u.uR, P.contrastKeep, P.waterWarp, P.widen, P.ridges);
    gl.uniform4f(u.uS, P.uvWarp, P.variant, P.wideBlend, P.refScale);
    gl.uniform4f(u.uT, P.castShadow, P.castStrength, P.castExaggeration, P.sunHeight);
    const sm = (a, b, v) => { const x = Math.max(0, Math.min(1, (v - a) / (b - a))); return x * x * (3 - 2 * x); };
    gl.uniform1f(u.uContour, 0.5);
    gl.uniform1f(u.uFade, sm(P.fadeFrom, P.fadeTo, cam.s * rdpr));
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.ores) this.#drawOres(cam, W, H);
    if (withTrees && this.trees) this.trees.render(cam, W, H, rdpr, moving);
  }

  /** Подстройка чёткости под скорость устройства (во время движения карты). */
  adapt(frameMs) { return this.pace.push(frameMs); }

  /** Деревья ещё дорисовывают свой снимок (js/terrain/gltrees.js). */
  get busy() { return !!this.trees?.busy && !this.lost; }
  /** Часть этой работы без перерисовки экрана; true — снимок готов, пора показать кадр. */
  work() { return this.trees.work(false); }
}
