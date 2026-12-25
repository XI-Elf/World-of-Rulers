// Подписи почты между персонажами (EN, UK, RU): страница /mail, меню лорда, выбор портрета. Игрок — на «вы».
import { DICT } from './i18n.js';

const STRINGS = {
  en: {
    'mail.h': 'Mail', 'mail.menu': 'Mail', 'mail.menu.n': 'Mail ({n})', 'mail.unread': '{n} unread',
    'mail.in': 'Inbox', 'mail.out': 'Sent', 'mail.new': 'Write a letter',
    'mail.empty.in': 'No letters yet.', 'mail.empty.out': 'You have not sent any letters yet.',
    'mail.loading': 'Loading…', 'mail.error': 'The mail could not be loaded. Check the internet and try again.',
    'mail.from': 'From', 'mail.to': 'To', 'mail.subject': 'Subject', 'mail.body': 'Letter', 'mail.noSubject': '(no subject)',
    'mail.game': 'World of Rulers', 'mail.gone.lord': 'a lord who has left the game',
    'mail.back': 'All letters', 'mail.reply': 'Reply', 'mail.remove': 'Delete from this folder', 'mail.removed': 'The letter was deleted from your folder.',
    'mail.send': 'Send', 'mail.sent': 'The letter has been sent.', 'mail.toPh': 'House surname or name of a lord', 'mail.pick': 'Choose the recipient from the list.', 'mail.guess': 'The letter will go to {name}, house {house}.', 'mail.many': 'House {house} has several lords: choose one.', 'mail.none': 'No lord with this name or house.',
    'mail.write.to': 'Write a letter', 'mail.re': 'Re: {s}',
    'mail.offer.portraits': 'New portraits for your lord', 'mail.accept': 'Accept', 'mail.decline': 'Decline',
    'mail.offer.accepted': 'You accepted the offer. You can switch portraits on your lord’s page.', 'mail.offer.declined': 'You declined the offer.',
    'mail.offer.pending': 'Waiting for your answer',
    'mail.err.self': 'You cannot write to yourself.', 'mail.err.no_recipient': 'There is no such lord.', 'mail.err.empty': 'The letter is empty.',
    'mail.err.too_long': 'The letter is too long (up to 4000 characters).', 'mail.err.bad_subject': 'The subject must be one line of up to 120 characters.',
    'mail.err.rate': 'You have sent many letters this hour. Try again later.', 'mail.err.no_lord': 'You have no lord yet.',
    'mail.err.answered': 'This offer has already been answered.', 'mail.err.gone': 'This letter is no longer in your folder.', 'mail.err.server': 'Something went wrong. Try again.',
    'portrait.h': 'Portrait', 'portrait.change': 'Change portrait', 'portrait.pick': 'Show this portrait', 'portrait.current': 'shown now', 'portrait.err': 'The portrait could not be changed. Try again.',
  },
  uk: {
    'mail.h': 'Пошта', 'mail.menu': 'Пошта', 'mail.menu.n': 'Пошта ({n})', 'mail.unread': 'Непрочитаних: {n}',
    'mail.in': 'Вхідні', 'mail.out': 'Надіслані', 'mail.new': 'Написати лист',
    'mail.empty.in': 'Листів поки немає.', 'mail.empty.out': 'Ви ще не надсилали листів.',
    'mail.loading': 'Завантаження…', 'mail.error': 'Не вдалося завантажити пошту. Перевірте інтернет і спробуйте ще раз.',
    'mail.from': 'Від', 'mail.to': 'Кому', 'mail.subject': 'Тема', 'mail.body': 'Лист', 'mail.noSubject': '(без теми)',
    'mail.game': 'World of Rulers', 'mail.gone.lord': 'лорд, який покинув гру',
    'mail.back': 'Усі листи', 'mail.reply': 'Відповісти', 'mail.remove': 'Видалити з цієї теки', 'mail.removed': 'Лист видалено з вашої теки.',
    'mail.send': 'Надіслати', 'mail.sent': 'Лист надіслано.', 'mail.toPh': 'Прізвище дому або ім’я лорда', 'mail.pick': 'Виберіть отримувача зі списку.', 'mail.guess': 'Лист отримає {name}, дім {house}.', 'mail.many': 'У домі {house} кілька лордів: виберіть одного.', 'mail.none': 'Немає лорда з таким ім’ям або домом.',
    'mail.write.to': 'Написати лист', 'mail.re': 'Re: {s}',
    'mail.offer.portraits': 'Нові портрети для вашого лорда', 'mail.accept': 'Прийняти', 'mail.decline': 'Відхилити',
    'mail.offer.accepted': 'Ви прийняли пропозицію. Змінити портрет можна на сторінці вашого лорда.', 'mail.offer.declined': 'Ви відхилили пропозицію.',
    'mail.offer.pending': 'Чекає на вашу відповідь',
    'mail.err.self': 'Не можна писати самому собі.', 'mail.err.no_recipient': 'Такого лорда немає.', 'mail.err.empty': 'Лист порожній.',
    'mail.err.too_long': 'Лист задовгий (до 4000 знаків).', 'mail.err.bad_subject': 'Тема — один рядок до 120 знаків.',
    'mail.err.rate': 'Ви надіслали багато листів за цю годину. Спробуйте пізніше.', 'mail.err.no_lord': 'У вас ще немає лорда.',
    'mail.err.answered': 'На цю пропозицію вже відповіли.', 'mail.err.gone': 'Цього листа вже немає у вашій теці.', 'mail.err.server': 'Щось пішло не так. Спробуйте ще раз.',
    'portrait.h': 'Портрет', 'portrait.change': 'Змінити портрет', 'portrait.pick': 'Показувати цей портрет', 'portrait.current': 'зараз показано', 'portrait.err': 'Не вдалося змінити портрет. Спробуйте ще раз.',
  },
  ru: {
    'mail.h': 'Почта', 'mail.menu': 'Почта', 'mail.menu.n': 'Почта ({n})', 'mail.unread': 'Непрочитанных: {n}',
    'mail.in': 'Входящие', 'mail.out': 'Отправленные', 'mail.new': 'Написать письмо',
    'mail.empty.in': 'Писем пока нет.', 'mail.empty.out': 'Вы ещё не отправляли писем.',
    'mail.loading': 'Загрузка…', 'mail.error': 'Не удалось загрузить почту. Проверьте интернет и попробуйте ещё раз.',
    'mail.from': 'От', 'mail.to': 'Кому', 'mail.subject': 'Тема', 'mail.body': 'Письмо', 'mail.noSubject': '(без темы)',
    'mail.game': 'World of Rulers', 'mail.gone.lord': 'лорд, покинувший игру',
    'mail.back': 'Все письма', 'mail.reply': 'Ответить', 'mail.remove': 'Удалить из этой папки', 'mail.removed': 'Письмо удалено из вашей папки.',
    'mail.send': 'Отправить', 'mail.sent': 'Письмо отправлено.', 'mail.toPh': 'Фамилия дома или имя лорда', 'mail.pick': 'Выберите получателя из списка.', 'mail.guess': 'Письмо получит {name}, дом {house}.', 'mail.many': 'В доме {house} несколько лордов: выберите одного.', 'mail.none': 'Нет лорда с таким именем или домом.',
    'mail.write.to': 'Написать письмо', 'mail.re': 'Re: {s}',
    'mail.offer.portraits': 'Новые портреты для вашего лорда', 'mail.accept': 'Принять', 'mail.decline': 'Отклонить',
    'mail.offer.accepted': 'Вы приняли предложение. Сменить портрет можно на странице вашего лорда.', 'mail.offer.declined': 'Вы отклонили предложение.',
    'mail.offer.pending': 'Ждёт вашего ответа',
    'mail.err.self': 'Нельзя писать самому себе.', 'mail.err.no_recipient': 'Такого лорда нет.', 'mail.err.empty': 'Письмо пустое.',
    'mail.err.too_long': 'Письмо слишком длинное (до 4000 знаков).', 'mail.err.bad_subject': 'Тема — одна строка до 120 знаков.',
    'mail.err.rate': 'Вы отправили много писем за этот час. Попробуйте позже.', 'mail.err.no_lord': 'У вас ещё нет лорда.',
    'mail.err.answered': 'На это предложение уже ответили.', 'mail.err.gone': 'Этого письма уже нет в вашей папке.', 'mail.err.server': 'Что-то пошло не так. Попробуйте ещё раз.',
    'portrait.h': 'Портрет', 'portrait.change': 'Сменить портрет', 'portrait.pick': 'Показывать этот портрет', 'portrait.current': 'показан сейчас', 'portrait.err': 'Не удалось сменить портрет. Попробуйте ещё раз.',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);

export const MAIL_STRINGS = STRINGS;
/** Текст ошибки почты по коду AccountError (mail_<код>). */
export const mailError = (code) => {
  const k = `mail.err.${String(code).replace(/^mail_/, '')}`;
  return k in STRINGS.en ? k : 'mail.err.server';
};
