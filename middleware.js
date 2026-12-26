// Vercel Routing Middleware: страна игрока для языка по умолчанию (js/i18n.js, langForCountry).
// Vercel сам кладёт страну в заголовок x-vercel-ip-country; здесь она только переносится в куку
// 'wor-cc' на 30 дней, чтобы страница прочла её сразу при загрузке. Внешних сервисов нет.
// Работает только на адресах страниц (без точки в пути): файлы, картинки и данные не трогает.
export const config = { matcher: ['/((?!.*\\.).*)'] };

export default function middleware(request) {
  const cc = (request.headers.get('x-vercel-ip-country') || '').toUpperCase();
  const have = /(?:^|;\s*)wor-cc=([A-Za-z]{2})(?:;|$)/.exec(request.headers.get('cookie') || '');
  const headers = { 'x-middleware-next': '1' };
  if (/^[A-Z]{2}$/.test(cc) && (!have || have[1].toUpperCase() !== cc)) {
    headers['set-cookie'] = `wor-cc=${cc}; Path=/; Max-Age=2592000; SameSite=Lax; Secure`;
  }
  return new Response(null, { headers });
}
