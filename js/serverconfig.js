// Адрес сервера игры (Supabase) и публичный ключ. Оба значения публичные: их видит любой браузер,
// права игрока проверяет сервер. Проект Supabase «world-of-rulers» (организация VES), создан 22.12.2026.
export const SERVER_URL = 'https://pxkjledxpibzbpwyiqcb.supabase.co';
export const SERVER_KEY = 'sb_publishable_iNXQiU-uldAP-QsudL76JQ_jXhfzLAn';
// Публичный ключ сайта Cloudflare Turnstile (капча «я не робот» при регистрации). Пусто — капчи нет.
// Ставить вместе с секретом TURNSTILE_SECRET_KEY в функции signup: с секретом без этого ключа регистрация не пройдёт.
export const TURNSTILE_SITE_KEY = '0x4AAAAAAG8svAzhUQFXLxxq';
