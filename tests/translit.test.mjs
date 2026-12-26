// Имена лордов, домов и доменов: латиница в данных, кириллица на русском и украинском сайте.
import test from 'node:test';
import assert from 'node:assert/strict';
import { translit } from '../js/translit.js';

const cases = [
  // латиница, русский, украинский
  ['Smith', 'Смит', 'Сміт'],
  ['Smithstead', 'Смитстед', 'Смітстед'],
  ['Vladimir Sokolov', 'Владимир Соколов', 'Владімір Соколов'],
  ['Mykola', 'Микола', 'Микола'],
  ['Bohdan', 'Богдан', 'Богдан'],
  ['Olha', 'Ольга', 'Ольга'],
  ['Hanna', 'Ганна', 'Ганна'],
  ['Hryhorii', 'Григорий', 'Григорій'],
  ['Uzhhorod', 'Ужгород', 'Ужгород'],
  ['Harald', 'Харальд', 'Харальд'],
  ['Hugo', 'Хуго', 'Хуго'],
  ['Mykhailo', 'Михайло', 'Михайло'],
  ['Helga', 'Хельга', 'Хельга'],
  ['Albert', 'Альберт', 'Альберт'],
  ['Wolfgang', 'Вольфганг', 'Вольфганг'],
  ['Olga', 'Ольга', 'Ольга'],
  ['Volkov', 'Волков', 'Волков'],
  ['Kolchak', 'Колчак', 'Колчак'],
  ['Wells', 'Веллс', 'Веллс'],
  ['Cecil', 'Сесил', 'Сесіл'],
  ['Yaroslav', 'Ярослав', 'Ярослав'],
  ['Yulia', 'Юлия', 'Юлія'],
  ['Kyiv', 'Киив', 'Київ'],
  ['John', 'Джон', 'Джон'],
  ['Zhukov', 'Жуков', 'Жуков'],
  ['Shchukin', 'Щукин', 'Щукін'],
  ['Charles', 'Чарлес', 'Чарлес'],
  ['Lucy', 'Луси', 'Лусі'],
  ["O'Neil", 'О’Нейл', 'О’Нейл'],
  ['Elena', 'Элена', 'Елена'],
  ['ASH', 'АШ', 'АШ'],
];

test('кириллица на русском и украинском', () => {
  for (const [lat, ru, uk] of cases) {
    assert.equal(translit(lat, 'ru'), ru, lat);
    assert.equal(translit(lat, 'uk'), uk, lat);
  }
});

test('на английском и в пустых значениях — без изменений; не латиница остаётся', () => {
  assert.equal(translit('Smith', 'en'), 'Smith');
  assert.equal(translit(null, 'ru'), null);
  assert.equal(translit('', 'ru'), '');
  assert.equal(translit('Бар 3', 'ru'), 'Бар 3');
});
