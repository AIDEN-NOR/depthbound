/* DEPTHBOUND — мир: генерация, доступ к блокам, вода */
'use strict';
const SOLID = new Uint8Array(64), BLOCKSKY = new Uint8Array(64);
BLOCKS.forEach(b => { if (b) { SOLID[b.id] = b.solid ? 1 : 0; BLOCKSKY[b.id] = (b.solid && !b.glass) || b.id === 18 || b.id === 19 || b.id === 20 ? 1 : 0; } });

class World {
  constructor(seedStr, w, h) {
    this.w = w || WORLD_W; this.h = h || WORLD_H; this.seedStr = String(seedStr);
    this.s = strSeed(seedStr) | 0;
    this.fg = new Uint8Array(this.w * this.h); this.bg = new Uint8Array(this.w * this.h);
    this.sky = new Int16Array(this.w); this.surf = new Int16Array(this.w); this.bio = new Uint8Array(this.w);
    this.chests = {}; this.altars = []; this.spawn = { x: this.w / 2, y: 60 };
    this.onChange = null; this.flags = {};
  }
  get(x, y) { if (x < 0 || x >= this.w || y >= this.h) return 3; if (y < 0) return 0; return this.fg[y * this.w + x]; }
  getBg(x, y) { if (x < 0 || x >= this.w || y < 0 || y >= this.h) return 0; return this.bg[y * this.w + x]; }
  solid(x, y) { return SOLID[this.get(x, y)] === 1; }
  set(x, y, id) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return;
    this.fg[y * this.w + x] = id; this.recalcSky(x);
    if (this.onChange) this.onChange(x, y);
  }
  setBg(x, y, id) { if (x < 0 || x >= this.w || y < 0 || y >= this.h) return; this.bg[y * this.w + x] = id; this.recalcSky(x); if (this.onChange) this.onChange(x, y); }
  recalcSky(x) {
    const w = this.w; let y = 0;
    for (; y < this.h; y++) { if (BLOCKSKY[this.fg[y * w + x]] || this.bg[y * w + x]) break; }
    this.sky[x] = y;
  }
  biomeAt(x, y) {
    x = clamp(x | 0, 0, this.w - 1);
    const sf = this.surf[x];
    if (y < sf + 6) return ['forest', 'desert', 'snow'][this.bio[x]];
    if (y >= 245) return 'volcano';
    if (y >= 175) return 'crystal';
    if (y >= 105 && fbm(x / 45, y / 45, this.s + 5) > 0.6) return 'mush';
    return 'cave';
  }
  fillRect(x0, y0, x1, y1, id, bg) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (x < 1 || x >= this.w - 1 || y < 1 || y >= this.h - 1) continue;
      this.fg[y * this.w + x] = id; if (bg !== undefined) this.bg[y * this.w + x] = bg;
    }
  }
  loot(y, rng) {
    const it = [], d = y / this.h, add = (id, a, b, p) => { if (rng() < p) it.push([id, a + Math.floor(rng() * (b - a + 1))]); };
    add(17, 6, 16, 0.9); add(151, 1, 3, 0.5); add(26, 10, 30, 0.5);
    if (d < 0.5) { add(120, 2, 6, 0.6); add(121, 1, 4, 0.45); add(8, 5, 15, 0.6); if (rng() < 0.3) it.push([130 + Math.floor(rng() * 3), 1]); }
    else { add(122, 2, 5, 0.5); add(123, 2, 5, 0.5); add(14, 2, 8, 0.6); add(152, 1, 3, 0.5); if (rng() < 0.3) it.push([133 + Math.floor(rng() * 6), 1]); }
    if (d > 0.7) { add(124, 1, 3, 0.45); add(13, 4, 10, 0.6); add(15, 1, 3, 0.4); }
    return it;
  }
  placeChest(x, y, rng) {
    this.set(x, y, B.CHEST);
    const slots = new Array(20).fill(null), l = this.loot(y, rng);
    l.forEach((e, i) => { if (i < 20) slots[i] = { id: e[0], n: e[1] }; });
    this.chests[x + ',' + y] = slots;
  }
  async generate(prog) {
    const W = this.w, H = this.h, s = this.s, rng = mulberry(s ^ 0x9e3779b9);
    const step = async (p, t) => { if (prog) prog(p, t); await tick(); };
    await step(0.02, 'Рельеф и биомы…');
    const cx = W / 2;
    for (let x = 0; x < W; x++) {
      let nn = clamp((fbm(x / 140 + 11, 3.3, s + 1, 2) - 0.5) * 2.2 + 0.5, 0, 1);
      const sb = clamp(1 - (Math.abs(x - cx) - 25) / 60, 0, 1); nn = lerp(nn, 0.5, sb);
      this.bio[x] = nn < 0.38 ? 2 : nn > 0.62 ? 1 : 0;
      let h = 78 + (fbm(x / 70, 1.1, s, 3) - 0.5) * 34 + (fbm(x / 15, 2.2, s, 2) - 0.5) * 5;
      const mt = clamp((0.45 - nn) / 0.25, 0, 1); h -= mt * mt * 34;
      h = lerp(h, 78, sb); this.surf[x] = Math.round(h);
    }
    for (let x = 0; x < W; x++) {
      const h = this.surf[x], b = this.bio[x], dd = 4 + (hash2(x, 1, s) * 3 | 0);
      for (let y = h; y < H; y++) {
        const d = y - h; let t = B.STONE;
        if (b === 0) t = d === 0 ? B.GRASS : d < dd ? B.DIRT : B.STONE;
        else if (b === 1) t = d < 9 ? B.SAND : d < 16 ? B.SANDSTONE : B.STONE;
        else t = d < 3 ? B.SNOW : d < 8 ? B.DIRT : B.STONE;
        if (t === B.STONE && y >= 245 + (hash2(x, y, s) * 4 | 0)) t = B.BASALT;
        this.fg[y * W + x] = t; this.bg[y * W + x] = d >= 1 ? (d < 7 ? 1 : 2) : 0;
      }
      if (x % 100 === 99) await step(0.02 + 0.1 * x / W, 'Рельеф и биомы…');
    }
    await step(0.14, 'Пещеры…');
    for (let x = 1; x < W - 1; x++) {
      for (let y = this.surf[x] + 8; y < H - 2; y++) {
        const d = y - this.surf[x]; const thr = 0.026 + Math.min(0.03, d / 2800);
        const a = fbm(x / 26, y / 16, s + 10, 3); let c = Math.abs(a - 0.5) < thr;
        if (!c) c = fbm(x / 50 + 30, y / 32, s + 11, 2) > 0.675;
        if (!c && y > 105 && y < 175 && fbm(x / 45, y / 45, s + 5) > 0.6 && fbm(x / 14, y / 12, s + 12) > 0.46) c = true;
        if (c) this.fg[y * W + x] = 0;
      }
      if (x % 80 === 79) await step(0.14 + 0.2 * x / W, 'Пещеры…');
    }
    const carveCircle = (cxx, cyy, r, id) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 1) { const tx = (cxx + x) | 0, ty = (cyy + y) | 0; if (tx > 1 && tx < W - 2 && ty > this.surf[tx] + 7 && ty < H - 2) this.fg[ty * W + tx] = id || 0; } };
    for (let k = 0; k < 90; k++) {
      let x = rng() * W, y = 95 + rng() * 190, a = rng() * 6.28; const r = 1.5 + rng() * 1.5;
      for (let i = 0; i < 160; i++) { a += (rng() - 0.5) * 0.7; x += Math.cos(a) * 1.5; y += Math.sin(a) * 0.9; carveCircle(x, y, r); }
    }
    await step(0.38, 'Руды…');
    const vein = (id, y0, y1, count, s0, s1) => {
      for (let k = 0; k < count; k++) {
        let x = 2 + rng() * (W - 4) | 0, y = y0 + rng() * (y1 - y0) | 0; const n = s0 + rng() * (s1 - s0) | 0;
        for (let i = 0; i < n; i++) {
          if (x > 1 && x < W - 2 && y > this.surf[x] + 10 && y < H - 2) { const t = this.fg[y * W + x]; if (t === B.STONE || t === B.BASALT) this.fg[y * W + x] = id; }
          x += rndi(-1, 1); y += rndi(-1, 1);
        }
      }
    };
    vein(B.COAL, 80, 210, 520, 6, 13); vein(B.COPPER, 75, 175, 420, 5, 11); vein(B.IRON, 110, 235, 380, 5, 10);
    vein(B.SILVER, 160, 262, 260, 4, 8); vein(B.GOLD, 190, 292, 240, 4, 7); vein(B.CRYSTAL, 178, 299, 420, 4, 9);
    vein(B.ETHER, 240, 298, 55, 3, 5); vein(B.OBSIDIAN, 250, 298, 90, 4, 9);
    // подземные карманы песка и земли
    vein(B.DIRT, 90, 200, 120, 8, 16); vein(B.SAND, 90, 160, 30, 6, 12);
    await step(0.5, 'Лава и озёра…');
    for (let x = 1; x < W - 1; x++) for (let y = 268; y < H - 1; y++) { if (this.fg[y * W + x] === 0) this.fg[y * W + x] = B.LAVA; }
    for (let x = 1; x < W - 1; x++) for (let y = 250; y < H - 1; y++) {
      const t = this.fg[y * W + x]; if ((t === B.BASALT || t === B.STONE) && (this.fg[y * W + x + 1] === B.LAVA || this.fg[(y - 1) * W + x] === B.LAVA || this.fg[y * W + x - 1] === B.LAVA) && rng() < 0.45) this.fg[y * W + x] = B.OBSIDIAN;
    }
    for (let x = 0; x < W; x++) { this.fg[(H - 1) * W + x] = B.BASALT; this.fg[(H - 2) * W + x] = this.fg[(H - 2) * W + x] === B.LAVA ? B.LAVA : B.BASALT; }
    // озёра
    for (let k = 0; k < 18; k++) {
      const w0 = rndi(12, 26), x0 = rndi(10, W - w0 - 10), x1 = x0 + w0;
      if (Math.abs(x0 + w0 / 2 - cx) < 12) continue;
      const L = Math.max(this.surf[x0], this.surf[x1]);
      if (this.bio[x0 + (w0 >> 1)] === 2 && rng() < 0.5) continue;
      for (let x = x0; x <= x1; x++) {
        const t = (x - x0) / w0, dep = Math.round(Math.sin(t * Math.PI) * 5) + 1;
        for (let y = this.surf[x]; y < L; y++) this.fg[y * W + x] = 0;
        for (let y = L; y < L + dep; y++) this.fg[y * W + x] = B.WATER;
        const fl = L + dep; if (this.fg[fl * W + x] === 0) this.fg[fl * W + x] = B.SAND; else if (this.fg[fl * W + x] !== B.WATER) this.fg[fl * W + x] = this.bio[x] === 1 ? B.SAND : this.fg[fl * W + x] === B.GRASS ? B.DIRT : this.fg[fl * W + x];
        this.fg[(fl + 1) * W + x] = this.fg[(fl + 1) * W + x] || B.SAND;
        this.surf[x] = L;
      }
    }
    await step(0.6, 'Деревья и растения…');
    let lastTree = -10;
    for (let x = 4; x < W - 4; x++) {
      const y = this.surf[x], t = this.fg[y * W + x], b = this.bio[x];
      if (this.fg[(y - 1) * W + x] !== 0) continue;
      if (t === B.GRASS) {
        if (x - lastTree > 4 && rng() < 0.16) { lastTree = x; this.tree(x, y - 1, rng); }
        else if (rng() < 0.12) this.fg[(y - 1) * W + x] = B.FLOWER; else if (rng() < 0.3) this.fg[(y - 1) * W + x] = B.TUFT;
        else if (rng() < 0.03) this.bush(x, y - 1);
      } else if (t === B.SNOW && x - lastTree > 4 && rng() < 0.1) { lastTree = x; this.pine(x, y - 1, rng); }
      else if (t === B.SAND && b === 1 && rng() < 0.05 && x - lastTree > 4) { lastTree = x; const hh = rndi(2, 5); for (let i = 0; i < hh; i++) this.fg[(y - 1 - i) * W + x] = B.CACTUS; }
    }
    // подземные растения
    for (let x = 2; x < W - 2; x++) for (let y = this.surf[x] + 10; y < H - 3; y++) {
      if (this.fg[y * W + x] !== 0 || !SOLID[this.fg[(y + 1) * W + x]] || this.fg[(y + 1) * W + x] === B.LAVA) continue;
      const bm = this.biomeAt(x, y);
      if (bm === 'mush' && rng() < 0.18) this.fg[y * W + x] = B.MUSHROOM;
      else if (bm === 'crystal' && rng() < 0.12) this.fg[y * W + x] = B.CRYSTALDECO;
    }
    for (let x = 2; x < W - 2; x++) for (let y = 106; y < 174; y++) { if (this.fg[y * W + x] === B.STONE && this.biomeAt(x, y) === 'mush' && hash2(x, y, s + 3) < 0.22) this.fg[y * W + x] = B.MUSHB; }
    await step(0.72, 'Постройки и алтари…');
    // спавн
    const sx = Math.floor(cx); const sy = this.surf[sx]; this.spawn = { x: sx + 0.5, y: sy - 3 };
    // лесные алтари
    const altarSpots = [sx + rndi(30, 42), sx - rndi(30, 42)];
    altarSpots.forEach(ax => this.buildForestAltar(ax));
    // алтари бездны
    for (let k = 0; k < 2; k++) this.buildAbyssAltar(rndi(60, W - 60), rndi(200, 228), rng);
    // руины
    for (let k = 0; k < 14; k++) { const surfaceRuin = k < 5; const x = rndi(20, W - 30); if (Math.abs(x - sx) < 14) continue; this.ruin(x, surfaceRuin ? this.surf[x] - 1 : rndi(110, 270), rng, surfaceRuin); }
    // шахты
    for (let k = 0; k < 8; k++) this.mine(rndi(30, W - 90), rndi(100, 180), rng);
    // тайные комнаты
    for (let k = 0; k < 16; k++) this.hidden(rndi(10, W - 14), rndi(100, 285), rng);
    // факелы-свечение у спавна и стены на поверхности
    for (let x = 0; x < W; x++) this.recalcSky(x);
    // убедимся, что игрок не в блоке
    for (let y = sy - 8; y < sy; y++) for (let x = sx - 1; x <= sx + 1; x++) if (this.fg[y * W + x] && this.fg[y * W + x] !== B.FLOWER) this.fg[y * W + x] = 0;
    await step(1, 'Готово');
  }
  tree(x, y, rng) {
    const W = this.w, hh = rndi(5, 12), r = hh > 8 ? rndi(3, 4) : rndi(2, 3);
    for (let i = 0; i < hh; i++) this.fg[(y - i) * W + x] = B.WOOD;
    const top = y - hh;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) {
      if ((dx * dx) / ((r + 1) * (r + 1)) + (dy * dy) / (r * r) <= 1.05 && rng() < 0.93) { const tx = x + dx, ty = top + dy; if (tx > 0 && tx < W - 1 && ty > 0 && this.fg[ty * W + tx] === 0) this.fg[ty * W + tx] = B.LEAVES; }
    }
    this.fg[top * W + x] = B.WOOD;
    if (hh > 7) { this.fg[(y - 2) * W + x - 1] = B.WOOD; this.fg[(y - 3) * W + x - 1] = B.LEAVES; }
  }
  pine(x, y, rng) {
    const W = this.w, hh = rndi(6, 10);
    for (let i = 0; i < hh; i++) this.fg[(y - i) * W + x] = B.WOOD;
    for (let i = 2; i < hh + 1; i++) { const rw = Math.max(0, Math.min(3, Math.floor((hh + 1 - i) / 2.2))); for (let dx = -rw; dx <= rw; dx++) if (this.fg[(y - i) * W + x + dx] === 0) this.fg[(y - i) * W + x + dx] = (i % 2 === 0 && Math.abs(dx) === rw && rng() < 0.4) ? B.SNOW : B.LEAVES; }
    this.fg[(y - hh - 1) * W + x] = B.LEAVES;
  }
  bush(x, y) { const W = this.w; for (let dx = -1; dx <= 1; dx++) if (this.fg[y * W + x + dx] === 0) this.fg[y * W + x + dx] = B.LEAVES; if (this.fg[(y - 1) * W + x] === 0) this.fg[(y - 1) * W + x] = B.LEAVES; }
  buildForestAltar(ax) {
    const W = this.w; ax = clamp(ax, 6, W - 7); const y0 = this.surf[ax];
    for (let dx = -3; dx <= 3; dx++) { for (let y = y0 - 9; y < y0; y++) this.fg[y * W + ax + dx] = 0; this.fg[y0 * W + ax + dx] = B.BRICK; this.fg[(y0 + 1) * W + ax + dx] = this.fg[(y0 + 1) * W + ax + dx] || B.DIRT; this.surf[ax + dx] = y0; this.bio[ax + dx] = 0; }
    this.fg[(y0 - 1) * W + ax] = B.ALTAR_F; this.fg[(y0 - 1) * W + ax - 3] = B.BRICK; this.fg[(y0 - 2) * W + ax - 3] = B.BRICK; this.fg[(y0 - 3) * W + ax - 3] = B.TORCH;
    this.fg[(y0 - 1) * W + ax + 3] = B.BRICK; this.fg[(y0 - 2) * W + ax + 3] = B.BRICK; this.fg[(y0 - 3) * W + ax + 3] = B.TORCH;
    this.altars.push({ x: ax, y: y0 - 1, t: 'forest' });
  }
  buildAbyssAltar(ax, ay, rng) {
    this.fillRect(ax - 9, ay - 6, ax + 9, ay + 4, 0, 4); this.fillRect(ax - 10, ay + 5, ax + 10, ay + 6, B.BRICK, 4);
    this.fillRect(ax - 10, ay - 7, ax + 10, ay - 7, B.BRICK, 4); this.fillRect(ax - 10, ay - 6, ax - 10, ay + 4, B.BRICK, 4); this.fillRect(ax + 10, ay - 6, ax + 10, ay + 4, B.BRICK, 4);
    // проходы
    this.fillRect(ax - 10, ay + 1, ax - 10, ay + 4, 0); this.fillRect(ax + 10, ay + 1, ax + 10, ay + 4, 0);
    this.fillRect(ax - 14, ay + 2, ax - 11, ay + 4, 0, 2); this.fillRect(ax + 11, ay + 2, ax + 14, ay + 4, 0, 2);
    this.fg[(ay + 4) * this.w + ax] = B.ALTAR_A; this.altars.push({ x: ax, y: ay + 4, t: 'abyss' });
    this.fg[(ay + 4) * this.w + ax - 6] = B.TORCH; this.fg[(ay + 4) * this.w + ax + 6] = B.TORCH; this.fg[(ay - 3) * this.w + ax - 9] = B.TORCH; this.fg[(ay - 3) * this.w + ax + 9] = B.TORCH;
    this.placeChest(ax + 4, ay + 4, rng);
  }
  ruin(x, y, rng, surface) {
    const w = rndi(8, 12), h = 6, W = this.w;
    if (x + w >= W - 2 || y < 8 || y + h >= this.h - 4) return;
    for (let yy = y - h; yy <= y; yy++) for (let xx = x; xx < x + w; xx++) {
      const wall = xx === x || xx === x + w - 1 || yy === y - h || yy === y;
      if (!surface) { this.fg[yy * W + xx] = wall ? B.BRICK : 0; } else if (wall) this.fg[yy * W + xx] = B.BRICK; else this.fg[yy * W + xx] = 0;
      this.bg[yy * W + xx] = 4;
      if (wall && rng() < 0.22 && yy !== y) this.fg[yy * W + xx] = 0;
    }
    this.fg[(y - 1) * W + x] = 0; this.fg[(y - 2) * W + x] = 0; this.fg[(y - 1) * W + x + w - 1] = 0; this.fg[(y - 2) * W + x + w - 1] = 0;
    this.fg[(y - 3) * W + x + 2] = B.TORCH; this.fg[(y - 3) * W + x + w - 3] = B.TORCH;
    if (rng() < 0.5) this.fg[(y - 1) * W + x + (w >> 1)] = B.TABLE;
    this.placeChest(x + 2 + (rng() * (w - 5) | 0), y - 1, rng);
  }
  mine(x, y, rng) {
    const len = rndi(35, 60), W = this.w;
    for (let i = 0; i < len; i++) {
      for (let j = 0; j < 4; j++) { const xx = x + i, yy = y - j; if (xx >= W - 2) return; this.fg[yy * W + xx] = 0; this.bg[yy * W + xx] = 3; }
      if (i % 7 === 3) { this.fg[(y - 4) * W + x + i] = B.PLANKS; this.fg[(y - 3) * W + x + i] = B.PLANKS; this.fg[(y - 3) * W + x + i + 1] = B.PLANKS; }
      if (i % 7 === 0 && i > 0) this.fg[(y - 3) * W + x + i] = B.TORCH;
      if (i % 12 === 6) { this.fg[(y - 3) * W + x + i] = B.PLANKS; }
    }
    this.placeChest(x + len - 2, y, rng);
  }
  hidden(x, y, rng) {
    const W = this.w; if (x + 8 >= W || y + 6 >= this.h - 3) return;
    for (let yy = y - 1; yy <= y + 5; yy++) for (let xx = x - 1; xx <= x + 7; xx++) { const edge = yy === y - 1 || yy === y + 5 || xx === x - 1 || xx === x + 7; this.fg[yy * W + xx] = edge ? B.BRICK : 0; this.bg[yy * W + xx] = 4; }
    this.fg[(y + 1) * W + x + 3] = B.TORCH; this.placeChest(x + 5, y + 4, rng); if (rng() < 0.5) this.fg[(y + 4) * W + x + 1] = B.TABLE;
  }
  /* поток воды и лавы + реакция вода + лава -> обсидиан */
  stepWater(x0, y0, x1, y1, n) {
    const W = this.w;
    for (let i = 0; i < n; i++) {
      const x = rndi(Math.max(1, x0), Math.min(W - 2, x1)), y = rndi(Math.max(1, y0), Math.min(this.h - 3, y1));
      const cur = this.fg[y * W + x];
      if (cur !== B.WATER && cur !== B.LAVA) continue;
      if (cur === B.LAVA && Math.random() < 0.65) continue; // лава течёт медленнее
      const opp = cur === B.WATER ? B.LAVA : B.WATER;
      const nb = [[0, 1], [0, -1], [-1, 0], [1, 0]];
      let reacted = false;
      for (const [dx, dy] of nb) {
        if (this.fg[(y + dy) * W + (x + dx)] === opp) {
          this.set(x + dx, y + dy, B.OBSIDIAN);
          this.set(x, y, 0);
          if (typeof Effects !== 'undefined') Effects.spawn(x + 0.5, y + 0.5, rnd(-1, 1), -3, 0.5, '#d8e4f0', 2.5, -6, false);
          reacted = true;
          break;
        }
      }
      if (reacted) continue;
      const below = this.fg[(y + 1) * W + x];
      if (below === 0 || below === B.TORCH || below === B.TUFT || below === B.FLOWER) { this.set(x, y + 1, cur); this.set(x, y, 0); continue; }
      if (below === cur) continue;
      const d = Math.random() < 0.5 ? -1 : 1, side = this.fg[y * W + x + d];
      if ((side === 0 || side === B.TUFT) && this.fg[(y + 1) * W + x + d] !== 0) { this.set(x + d, y, cur); this.set(x, y, 0); }
    }
  }
}
