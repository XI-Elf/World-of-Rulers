# World of Rulers

Interactive atlas: 1,000,000 hex tiles, stored in map/data. Selecting a tile opens its details and, once players' titles exist in map/data/titles.js, the page of the title that holds it. Open map/index.html locally or deploy the repository as a static site.

## Vercel
Import XI-Elf/World-of-Rulers with the repository root as Root Directory. The checked-in vercel.json selects map as Output Directory. No build or install command is required.

## GitHub Pages (alternative)
In Settings > Pages, select Deploy from a branch, main, / (root). The root index opens the atlas. Pages must be enabled by a repository administrator.

See map/README.md for the data format and verification command.
