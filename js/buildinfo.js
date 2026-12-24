// Номер выкладки. На Vercel его ставит tools/stamp_build.mjs (buildCommand в vercel.json);
// в репозитории — 'dev': тогда сервис-воркер не включается и посчитанный рельеф не сохраняется.
export const BUILD = 'dev';
