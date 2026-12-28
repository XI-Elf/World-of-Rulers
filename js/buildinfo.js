// Номер выкладки. На Vercel его ставит tools/stamp_build.mjs (buildCommand в vercel.json);
// в репозитории — 'dev': тогда сервис-воркер не включается и посчитанный рельеф не сохраняется.
export const BUILD = 'dev';
// Отпечаток кода расчёта рельефа и его данных (tools/stamp_build.mjs, fieldsCode): посчитанные высоты и свет
// хранятся на устройстве, пока он не меняется, — и после выкладок, не трогавших рельеф. 'dev' — не хранятся.
export const FIELDS_CODE = 'dev';
