// Начальная страница (/): вход, регистрация, «Забыл пароль», счётчики игроков,
// день недели, популярные темы игроков. Подписи на трёх языках добавляются в общий
// словарь i18n при импорте. Модуль без DOM (тесты в node).
import { DICT } from './i18n.js';

/** Экраны начальной страницы и их адреса. */
export const SCREENS = { login: '/', register: '/register', forgot: '/forgot' };
export const screenFromPath = (pathname) => {
  const p = pathname.replace(/\/+$/, '') || '/';
  return Object.keys(SCREENS).find((k) => SCREENS[k] === p) ?? 'login';
};

/**
 * Куда идти после входа: ?next=/map… со страниц игры (js/gate.js) и форума. Только карта, клетки, страницы лорда, аккаунт и форум этого сайта,
 * любой другой адрес — просто карта.
 */
export function nextPath(search) {
  const n = new URLSearchParams(search).get('next') ?? '';
  return /^\/map(\/[0-9A-Za-z]{1,20})?(\?(at=[0-9A-Za-z]{1,20}|(speed|debug)=?))?$/.test(n) || /^\/(lord|lord\/unit|account|mail)$/.test(n) || /^\/forum(\/(world|game|new\/(world|game)|t\/\d{1,15}))?(\?p=\d{1,5})?$/.test(n) || /^\/settlement\/\d{1,15}(\/(residents|buildings(\/(land|new))?|resources(\/(short|market))?|finances|edit))?$/.test(n) ? n : '/map';
}

export const STRINGS = {
  en: {
    'start.me.of': '{name} of House {house}', 'start.me.head': 'Head of {place}',
    'start.title': 'World of Rulers',
    'start.toMap': 'Map',
    'start.toEnc': 'Encyclopedia',
    'start.lang': 'Language',
    'start.login.h': 'Sign in',
    'start.needLogin': 'The map is open to players only: sign in or register.',
    'start.needLogin.forum': 'Only players can write on the forum: sign in or register.',
    'start.login.name': 'Email',
    'start.login.pass': 'Password',
    'start.login.btn': 'Sign in',
    'start.register': 'Register',
    'start.forgot': 'Forgot your password?',
    'start.reg.h': 'Registration',
    'start.reg.account': 'Account',
    'start.reg.name': 'Player name',
    'start.reg.email': 'Email',
    'start.reg.pass': 'Password',
    'start.reg.pass2': 'Repeat password',
    'start.reg.char': 'Your lord',
    'start.reg.charName': 'Name',
    'start.reg.house': 'House',
    'start.reg.sex': 'Sex',
    'start.reg.male': 'Male',
    'start.reg.female': 'Female',
    'lord.pickSex': 'Choose the sex, and the lord’s looks will be random.',
    'lord.roll': 'Roll again',
    'lord.hint': 'Only the sex is up to you. Roll as many times as you like.',
    'lord.portrait': 'Portrait of the lord',
    'lord.mini': 'The lord on a cell’s field',
    'lord.house': 'House {house}',
    'start.reg.btn': 'Create account',
    'start.forgot.h': 'Password recovery',
    'start.forgot.p': 'Enter the email you registered with. We will send you a link to set a new password.',
    'start.forgot.btn': 'Send link',
    'start.back': '← Back to sign in',
    'start.err.passMatch': 'The passwords do not match.',
    'start.err.passShort': 'The password must be at least 8 characters long.',
    'start.notReady': 'Accounts do not work yet: the game has no account server so far. Nothing was sent anywhere.',
    'start.players': 'Players in the game',
    'start.online': 'Online now',
    'start.topics': 'Popular player topics',
    'start.topics.empty': 'No player records yet.',
    'start.topics.by': 'by {who}',
    'start.day.aria': 'Today: {date}',
  },
  uk: {
    'start.me.of': '{name} з дому {house}', 'start.me.head': 'Голова поселення {place}',
    'start.title': 'World of Rulers',
    'start.toMap': 'Карта',
    'start.toEnc': 'Енциклопедія',
    'start.lang': 'Мова',
    'start.login.h': 'Вхід',
    'start.needLogin': 'Мапа відкрита лише гравцям: потрібен вхід або реєстрація.',
    'start.needLogin.forum': 'Писати на форумі можуть лише гравці: потрібен вхід або реєстрація.',
    'start.login.name': 'Email',
    'start.login.pass': 'Пароль',
    'start.login.btn': 'Увійти',
    'start.register': 'Реєстрація',
    'start.forgot': 'Забули пароль?',
    'start.reg.h': 'Реєстрація',
    'start.reg.account': 'Обліковий запис',
    'start.reg.name': 'Ім’я гравця',
    'start.reg.email': 'Email',
    'start.reg.pass': 'Пароль',
    'start.reg.pass2': 'Повторіть пароль',
    'start.reg.char': 'Ваш лорд',
    'start.reg.charName': 'Ім’я',
    'start.reg.house': 'Дім',
    'start.reg.sex': 'Стать',
    'start.reg.male': 'Чоловіча',
    'start.reg.female': 'Жіноча',
    'lord.pickSex': 'Оберіть стать, і зовнішність лорда випаде випадково.',
    'lord.roll': 'Перекинути',
    'lord.hint': 'Обрати можна лише стать. Перекидайте скільки завгодно, доки не сподобається.',
    'lord.portrait': 'Портрет лорда',
    'lord.mini': 'Лорд на полі клітинки',
    'lord.house': 'Дім {house}',
    'start.reg.btn': 'Створити обліковий запис',
    'start.forgot.h': 'Відновлення пароля',
    'start.forgot.p': 'Вкажіть email, з яким ви реєструвалися. Ми надішлемо посилання, щоб задати новий пароль.',
    'start.forgot.btn': 'Надіслати посилання',
    'start.back': '← Назад до входу',
    'start.err.passMatch': 'Паролі не збігаються.',
    'start.err.passShort': 'Пароль має бути не коротшим за 8 символів.',
    'start.notReady': 'Облікові записи поки не працюють: у гри ще немає сервера облікових записів. Нічого нікуди не надіслано.',
    'start.players': 'Гравців у грі',
    'start.online': 'Зараз у мережі',
    'start.topics': 'Популярні теми гравців',
    'start.topics.empty': 'Записів гравців поки немає.',
    'start.topics.by': 'від {who}',
    'start.day.aria': 'Сьогодні: {date}',
  },
  ru: {
    'start.me.of': '{name} из дома {house}', 'start.me.head': 'Глава поселения {place}',
    'start.title': 'World of Rulers',
    'start.toMap': 'Карта',
    'start.toEnc': 'Энциклопедия',
    'start.lang': 'Язык',
    'start.login.h': 'Вход',
    'start.needLogin': 'Карта открыта только игрокам: нужен вход или регистрация.',
    'start.needLogin.forum': 'Писать на форуме могут только игроки: нужен вход или регистрация.',
    'start.login.name': 'Email',
    'start.login.pass': 'Пароль',
    'start.login.btn': 'Войти',
    'start.register': 'Регистрация',
    'start.forgot': 'Забыли пароль?',
    'start.reg.h': 'Регистрация',
    'start.reg.account': 'Учётная запись',
    'start.reg.name': 'Имя игрока',
    'start.reg.email': 'Email',
    'start.reg.pass': 'Пароль',
    'start.reg.pass2': 'Повторите пароль',
    'start.reg.char': 'Ваш лорд',
    'start.reg.charName': 'Имя',
    'start.reg.house': 'Дом',
    'start.reg.sex': 'Пол',
    'start.reg.male': 'Мужской',
    'start.reg.female': 'Женский',
    'lord.pickSex': 'Выберите пол, и внешность лорда выпадет случайно.',
    'lord.roll': 'Перебросить',
    'lord.hint': 'Выбрать можно только пол. Перебрасывайте сколько угодно, пока не понравится.',
    'lord.portrait': 'Портрет лорда',
    'lord.mini': 'Лорд на поле клетки',
    'lord.house': 'Дом {house}',
    'start.reg.btn': 'Создать учётную запись',
    'start.forgot.h': 'Восстановление пароля',
    'start.forgot.p': 'Укажите email, с которым вы регистрировались. Мы пришлём ссылку, чтобы задать новый пароль.',
    'start.forgot.btn': 'Прислать ссылку',
    'start.back': '← Назад ко входу',
    'start.err.passMatch': 'Пароли не совпадают.',
    'start.err.passShort': 'Пароль должен быть не короче 8 символов.',
    'start.notReady': 'Учётные записи пока не работают: у игры ещё нет сервера учётных записей. Ничего никуда не отправлено.',
    'start.players': 'Игроков в игре',
    'start.online': 'Сейчас в сети',
    'start.topics': 'Популярные темы игроков',
    'start.topics.empty': 'Записей игроков пока нет.',
    'start.topics.by': 'от {who}',
    'start.day.aria': 'Сегодня: {date}',
  },
};
for (const [code, strings] of Object.entries(STRINGS)) Object.assign(DICT[code], strings);

/**
 * День для карточки «сегодня»: число, месяц (в падеже для даты) и день недели
 * на языке страницы, по часам посетителя.
 */
export function dayParts(date, loc) {
  const parts = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long' }).formatToParts(date);
  const month = parts.find((p) => p.type === 'month')?.value ?? '';
  const weekday = new Intl.DateTimeFormat(loc, { weekday: 'long' }).format(date);
  const cap = (s) => s.charAt(0).toLocaleUpperCase(loc) + s.slice(1);
  return { day: date.getDate(), month, weekday: cap(weekday), full: new Intl.DateTimeFormat(loc, { dateStyle: 'full' }).format(date) };
}
