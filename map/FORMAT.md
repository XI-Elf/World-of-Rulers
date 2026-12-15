# World atlas format

The map uses a 1000 × 1000 pointy-top odd-r hex grid. Coordinates are zero-based (column, row), stored row-major. Each tile has a terrain ID, signed elevation in metres and moisture. The six neighbors are (c−1,r), (c+1,r), (c+(r&1)−1,r−1), (c+(r&1),r−1), (c+(r&1)−1,r+1), (c+(r&1),r+1), clipped to the grid. The map is fictional and carries no real-world place names.

Freshwater is stored separately in `data/rivers.js`. Each branch has `kind`, ordered `cells` (row-major indices), and `bed` (integer metres, non-increasing to the sea). `main` lines end in a coastal land cell adjacent to a sea hex; `tributary` lines end at a mainland confluence. Land cells under a river keep their original biome and elevation.
