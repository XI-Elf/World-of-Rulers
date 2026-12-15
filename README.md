# World of Rulers

MMO RTS в условном феодальном средневековье на гексовой карте.

- Атлас мира на 1 000 000 гексов: `map/` (формат данных и проверка в [map/README.md](map/README.md)).
- Дизайн-документ: [docs/GDD.md](docs/GDD.md)
- Исходный концепт: [docs/concept-original.md](docs/concept-original.md)

## Сборка и деплой

`npm run build` собирает сайт в `public/`:

- корень: атлас из `map/` на 1000×1000 гексов с островами и речной сетью. В карточке гекса есть строка «Володіння»: «нічия земля», пока игроки не создали титулов (`map/data/titles.js`), иначе ссылка на страницу титула. Титулы стоят на карте значками: щит с головным убором по типу титула и подпись (`map/markers.js`); [Полный обзор атласа](docs/world-map-overview.png);
- `/gdd/`: дизайн-документ, карта 237×240 (`/gdd/map.html`) и страница каждой клетки `/gdd/hex/QQQ-RRR`.

На Vercel `vercel.json` задаёт команду сборки и папку `public`.

## GitHub Pages (альтернатива)

Settings > Pages, Deploy from a branch, main, / (root). Корневой `index.html` открывает атлас. GDD на Pages не собирается.
