// Растр гексов: поле (x, y) считается сушей, если центр его гекса лежит внутри контура материка.
import { ROW_H, hexCenter } from './coords.js';

export class FieldGrid {
  constructor(feature) {
    const p = feature.properties;
    this.feature = feature;
    this.maxX = Math.floor(p.width_yin);
    this.maxY = Math.floor(p.height_yin / ROW_H);
    this.w = this.maxX + 1;
    this.h = this.maxY + 1;
    this.land = new Uint8Array(this.w * this.h);
    this.rings = feature.geometry.coordinates.flat(1);
    this.#rasterize();
  }

  #rasterize() {
    // рёбра контура: сортируем по нижней y, чтобы для каждой строки перебирать только активные
    const edges = [];
    for (const ring of this.rings) {
      for (let i = 0, n = ring.length - 1; i < n; i++) {
        const [x1, y1] = ring[i], [x2, y2] = ring[i + 1];
        if (y1 !== y2) edges.push(y1 < y2 ? [y1, y2, x1, (x2 - x1) / (y2 - y1)] : [y2, y1, x2, (x1 - x2) / (y1 - y2)]);
      }
    }
    edges.sort((a, b) => a[0] - b[0]);
    let next = 0, active = [];
    const xs = [];
    for (let y = 0; y < this.h; y++) {
      const Y = y * ROW_H, off = hexCenter(0, y).X;
      while (next < edges.length && edges[next][0] <= Y) active.push(edges[next++]);
      active = active.filter((e) => e[1] > Y);
      xs.length = 0;
      for (const e of active) xs.push(e[2] + (Y - e[0]) * e[3] - off);
      xs.sort((a, b) => a - b);
      const row = y * this.w;
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.max(0, Math.ceil(xs[k])), b = Math.min(this.maxX, Math.floor(xs[k + 1]));
        if (b >= a) this.land.fill(1, row + a, row + b + 1);
      }
    }
    let n = 0;
    const land = this.land;
    for (let i = 0; i < land.length; i++) n += land[i];
    this.landCount = n;
  }

  inBounds(x, y) { return x >= 0 && y >= 0 && x <= this.maxX && y <= this.maxY; }
  isLand(x, y) { return this.inBounds(x, y) && this.land[y * this.w + x] === 1; }
  /** 'land' | 'water' | 'outside' */
  kind(x, y) { return !this.inBounds(x, y) ? 'outside' : this.isLand(x, y) ? 'land' : 'water'; }
}
