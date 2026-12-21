/* DEPTHBOUND — процедурная пиксельная графика */
'use strict';
const Sprites = {
  tex: [], wall: [], icons: [], cracks: [], enemy: {}, player: {}, glows: {}, iconURL: {}
};
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function css(c, d) { d = d || 0; return 'rgb(' + clamp(c[0] + d | 0, 0, 255) + ',' + clamp(c[1] + d | 0, 0, 255) + ',' + clamp(c[2] + d | 0, 0, 255) + ')'; }
function px(g, x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
function speckle(g, rng, c, n, sp, w, h) {
  w = w || 16; h = h || 16;
  for (let i = 0; i < n; i++) { const x = rng() * w | 0, y = rng() * h | 0; px(g, x, y, 1, 1, css(c, (rng() - 0.5) * sp)); }
}
const ORE = { 8: [28, 28, 34], 9: [214, 120, 60], 10: [205, 170, 150], 11: [205, 222, 240], 12: [255, 214, 70], 14: [120, 170, 255], 15: [80, 255, 220] };
const BASE = {
  1: [121, 85, 58], 2: [121, 85, 58], 3: [112, 114, 126], 4: [112, 76, 44], 5: [52, 140, 62], 6: [228, 202, 132], 7: [236, 244, 251],
  13: [42, 26, 66], 23: [190, 230, 245], 26: [170, 122, 72], 27: [64, 84, 190], 29: [126, 112, 130], 32: [208, 172, 102], 33: [150, 206, 242], 34: [64, 56, 70]
};
function oreBlob(g, rng, col, base, count, big) {
  for (let k = 0; k < count; k++) {
    const x = 2 + rng() * 10 | 0, y = 2 + rng() * 10 | 0;
    const s = big ? 3 : 2;
    // Terraria-style 3-tone ore cluster with dark socket + bright specular
    px(g, x - 1, y - 1, s + 2, s + 2, css(base, -34));
    px(g, x, y, s, s, css(col, -18));
    px(g, x, y, Math.max(1, s - 1), Math.max(1, s - 1), css(col, 24));
    px(g, x, y, 1, 1, css(col, 75));
    if (rng() < 0.65) px(g, x + s, y + 1, 1, 1, css(col, -8));
  }
}
function outlineCanvas(c, col) {
  const w = c.width, h = c.height, src = c.getContext('2d').getImageData(0, 0, w, h).data;
  const out = mkCanvas(w, h), og = out.getContext('2d');
  og.fillStyle = col || 'rgba(12,8,20,0.85)';
  const aAt = (x, y) => (x >= 0 && y >= 0 && x < w && y < h) ? src[(y * w + x) * 4 + 3] > 20 : false;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!aAt(x, y) && (aAt(x - 1, y) || aAt(x + 1, y) || aAt(x, y - 1) || aAt(x, y + 1))) {
        og.fillRect(x, y, 1, 1);
      }
    }
  }
  og.drawImage(c, 0, 0);
  return out;
}
function drawBlockTex(id, v) {
  const c = mkCanvas(16, 16), g = c.getContext('2d'), rng = mulberry(id * 977 + v * 131 + 5);
  const base = BASE[id] || (ORE[id] ? (id === 14 ? [96, 102, 122] : id === 15 ? [48, 56, 74] : BASE[3]) : null);
  const bl = BLOCKS[id];
  if (base && !bl.custom) {
    px(g, 0, 0, 16, 16, css(base));
    // Terraria-style organic rocky clusters & pebbles
    for (let i = 0; i < 16; i++) {
      const rw = 2 + (rng() * 3 | 0), rh = 1 + (rng() * 2 | 0);
      px(g, rng() * (16 - rw) | 0, rng() * (16 - rh) | 0, rw, rh, css(base, (rng() - 0.5) * 34));
    }
    speckle(g, rng, base, 36, 46);
    if (id === 3 || ORE[id] || id === 34) {
      for (let i = 0; i < 6; i++) {
        const sx = rng() * 12 | 0, sy = rng() * 13 | 0;
        px(g, sx, sy, 3, 1, css(base, -32));
        px(g, sx, sy + 1, 2, 1, css(base, 22));
      }
    }
    if (ORE[id]) oreBlob(g, rng, ORE[id], base, id === 14 || id === 15 ? 5 : 4, id === 8 || id === 9);
    px(g, 0, 0, 16, 1, 'rgba(255,255,255,0.12)');
    px(g, 0, 15, 16, 1, 'rgba(0,0,0,0.22)');
  }
  switch (id) {
    case 2:
      // Terraria-style lush layered grass turf
      px(g, 0, 0, 16, 5, css([54, 158, 52]));
      speckle(g, rng, [66, 182, 58], 26, 55, 16, 5);
      for (let x = 0; x < 16; x++) {
        const drop = 1 + ((rng() * 3) | 0);
        if (rng() < 0.78) px(g, x, 5, 1, drop, css([42, 132, 42]));
        if (rng() < 0.45) px(g, x, 5 + drop, 1, 1, css([92, 62, 40]));
      }
      px(g, 0, 0, 16, 1, css([132, 232, 92]));
      px(g, 0, 1, 16, 1, css([88, 198, 72]));
      break;
    case 4: for (let x = 0; x < 16; x += 4) { px(g, x, 0, 1, 16, css(base, -30)); px(g, x + 2, 0, 1, 16, css(base, 12)); } speckle(g, rng, base, 20, 30); break;
    case 5: for (let i = 0; i < 14; i++) px(g, rng() * 15 | 0, rng() * 15 | 0, 2, 2, css([40, 110, 50], rng() * 30)); for (let i = 0; i < 10; i++) px(g, rng() * 15 | 0, rng() * 15 | 0, 2, 1, css([100, 190, 80])); break;
    case 7: px(g, 0, 0, 16, 1, '#fff'); for (let i = 0; i < 8; i++) px(g, rng() * 16 | 0, rng() * 16 | 0, 1, 1, '#cfe3f3'); break;
    case 13: for (let i = 0; i < 5; i++) { px(g, rng() * 12 | 0, rng() * 14 | 0, 3, 1, css([150, 80, 220])); } break;
    case 23: px(g, 0, 0, 16, 16, 'rgba(180,225,245,0.35)'); px(g, 0, 0, 16, 1, '#dff'); px(g, 0, 15, 16, 1, '#8ab'); px(g, 0, 0, 1, 16, '#cef'); px(g, 15, 0, 1, 16, '#8ab'); px(g, 3, 3, 1, 4, '#fff'); px(g, 4, 3, 3, 1, '#fff'); break;
    case 26: for (let y = 0; y < 16; y += 4) { px(g, 0, y, 16, 1, css(base, -35)); px(g, 0, y + 1, 16, 1, css(base, 15)); } px(g, 3, 2, 1, 1, '#432'); px(g, 12, 6, 1, 1, '#432'); px(g, 5, 10, 1, 1, '#432'); px(g, 11, 14, 1, 1, '#432'); break;
    case 27: for (let i = 0; i < 4; i++) px(g, 1 + rng() * 12 | 0, 1 + rng() * 12 | 0, 3, 2, css([180, 210, 255])); break;
    case 29: px(g, 0, 0, 16, 16, css([70, 60, 76])); for (let r = 0; r < 4; r++) { const off = r % 2 ? 4 : 0; for (let x = -off; x < 16; x += 8) px(g, x + 1, r * 4 + 1, 7, 3, css(base, (rng() - 0.5) * 30)); } break;
    case 32: for (let y = 3; y < 16; y += 5) px(g, 0, y, 16, 1, css(base, -28)); break;
    case 33: px(g, 2, 2, 1, 5, '#fff'); px(g, 3, 2, 3, 1, '#fff'); px(g, 10, 9, 1, 4, '#eaf8ff'); break;
    case 15: for (let i = 0; i < 3; i++) px(g, 2 + rng() * 11 | 0, 2 + rng() * 11 | 0, 1, 1, '#fff'); break;
    case 14: for (let i = 0; i < 2; i++) px(g, 2 + rng() * 11 | 0, 2 + rng() * 11 | 0, 1, 1, '#fff'); break;
  }
  return c;
}
function drawObject(id, f) {
  const c = mkCanvas(16, 16), g = c.getContext('2d'), rng = mulberry(id * 31 + 7);
  switch (id) {
    case B.TORCH: px(g, 7, 6, 2, 9, '#6b4423'); px(g, 7, 6, 1, 9, '#8a5a2e'); px(g, 6, 3 - (f & 1), 4, 3, '#ff9a1f'); px(g, 7, 1 - (f & 1), 2, 3, '#ffd34a'); px(g, 7, 4, 2, 2, '#fff2a0'); if (f > 1) px(g, 9, 2, 1, 1, '#ff7a1f'); break;
    case B.BENCH: px(g, 0, 7, 16, 3, '#b07a42'); px(g, 0, 7, 16, 1, '#d29a5a'); px(g, 1, 10, 2, 6, '#6e4724'); px(g, 13, 10, 2, 6, '#6e4724'); px(g, 3, 4, 3, 3, '#aab'); px(g, 9, 5, 4, 2, '#c33'); px(g, 3, 12, 10, 1, '#6e4724'); break;
    case B.FURNACE: px(g, 1, 2, 14, 14, '#6e6e7a'); px(g, 0, 0, 16, 3, '#55555f'); px(g, 5, 0, 6, 2, '#3a3a42'); px(g, 3, 7, 10, 7, '#222'); px(g, 4, 10, 8, 3, '#ff7a1a'); px(g, 6, 9, 4, 2, '#ffd23a'); for (let i = 0; i < 12; i++) px(g, rng() * 14 | 0, 3 + rng() * 12 | 0, 1, 1, '#808090'); break;
    case B.CHEST: px(g, 1, 5, 14, 10, '#8a5a2c'); px(g, 1, 2, 14, 5, '#a06a34'); px(g, 1, 7, 14, 1, '#4a2e14'); px(g, 0, 2, 16, 1, '#caa24a'); px(g, 0, 14, 16, 1, '#caa24a'); px(g, 7, 6, 2, 4, '#f0d060'); px(g, 7, 8, 2, 1, '#6b4a10'); px(g, 3, 3, 4, 1, '#c88a4a'); break;
    case B.BED: px(g, 0, 7, 16, 8, '#6e4724'); px(g, 0, 5, 3, 10, '#6e4724'); px(g, 3, 6, 4, 3, '#f4f4f4'); px(g, 3, 9, 13, 4, '#c43b4b'); px(g, 3, 9, 13, 1, '#e86070'); px(g, 0, 14, 2, 2, '#432'); px(g, 14, 14, 2, 2, '#432'); break;
    case B.DOOR: px(g, 3, 0, 10, 16, '#8a5a2c'); px(g, 3, 0, 10, 1, '#b07a42'); px(g, 4, 2, 3, 5, '#6e4724'); px(g, 9, 2, 3, 5, '#6e4724'); px(g, 4, 9, 3, 5, '#6e4724'); px(g, 9, 9, 3, 5, '#6e4724'); px(g, 11, 8, 1, 2, '#f0d060'); break;
    case B.DOOR_OPEN: px(g, 1, 0, 3, 16, '#8a5a2c'); px(g, 1, 0, 1, 16, '#b07a42'); px(g, 3, 8, 1, 2, '#f0d060'); break;
    case B.LADDER: px(g, 3, 0, 2, 16, '#8a5a2c'); px(g, 11, 0, 2, 16, '#8a5a2c'); for (let y = 2; y < 16; y += 4) px(g, 3, y, 10, 2, '#b07a42'); break;
    case B.PLATFORM: px(g, 0, 0, 16, 4, '#a8703a'); px(g, 0, 0, 16, 1, '#d29a5a'); px(g, 0, 3, 16, 1, '#6e4724'); px(g, 3, 1, 1, 1, '#432'); px(g, 12, 1, 1, 1, '#432'); break;
    case B.ALTAR_F: px(g, 1, 12, 14, 4, '#586a58'); px(g, 3, 9, 10, 3, '#6c826c'); px(g, 5, 6, 6, 3, '#7c967c'); px(g, 7, 1, 2, 5, '#58e07a'); px(g, 6, 3, 4, 2, '#9dffb0'); px(g, 5, 12, 6, 1, '#58e07a'); break;
    case B.ALTAR_A: px(g, 1, 12, 14, 4, '#403060'); px(g, 3, 9, 10, 3, '#523c80'); px(g, 5, 6, 6, 3, '#6a4ca0'); px(g, 6, 0, 4, 6, '#b070ff'); px(g, 7, 1, 2, 3, '#f0d0ff'); px(g, 5, 12, 6, 1, '#b070ff'); break;
    case B.TABLE: px(g, 0, 7, 16, 2, '#b07a42'); px(g, 0, 7, 16, 1, '#d29a5a'); px(g, 2, 9, 2, 7, '#6e4724'); px(g, 12, 9, 2, 7, '#6e4724'); px(g, 6, 3, 4, 4, '#e8e0c0'); px(g, 7, 1, 2, 2, '#ff9a1f'); break;
    case B.FLOWER: { const col = [['#ff5a7a', '#ffd0dc'], ['#ffd23a', '#fff6b0'], ['#a07aff', '#e0d0ff'], ['#ff8a2a', '#ffd0a0']][f % 4]; px(g, 7, 8, 1, 8, '#3c9a3c'); px(g, 5, 11, 2, 1, '#3c9a3c'); px(g, 6, 5, 3, 3, col[0]); px(g, 7, 4, 1, 1, col[0]); px(g, 7, 8, 1, 1, col[0]); px(g, 7, 6, 1, 1, col[1]); break; }
    case B.TUFT: for (let i = 0; i < 6; i++) { const x = 2 + i * 2, h = 4 + (rng() * 7 | 0); px(g, x, 16 - h, 1, h, i % 2 ? '#4cb040' : '#3a9a34'); } break;
    case B.CACTUS: px(g, 5, 0, 6, 16, '#3a9a52'); px(g, 5, 0, 2, 16, '#58c06e'); px(g, 0, 5, 5, 3, '#3a9a52'); px(g, 0, 2, 3, 4, '#3a9a52'); px(g, 11, 7, 5, 3, '#3a9a52'); px(g, 13, 4, 3, 4, '#3a9a52'); for (let i = 0; i < 6; i++) px(g, 5 + (rng() * 6 | 0), rng() * 16 | 0, 1, 1, '#eaffd0'); break;
    case B.MUSHROOM: px(g, 7, 9, 2, 7, '#e8e0f0'); px(g, 4, 5, 8, 4, '#4a6aff'); px(g, 5, 4, 6, 1, '#6a8aff'); px(g, 5, 6, 1, 1, '#c0d0ff'); px(g, 9, 5, 2, 1, '#c0d0ff'); break;
    case B.CRYSTALDECO: px(g, 6, 5, 4, 11, '#6a8aff'); px(g, 7, 2, 2, 4, '#9ab0ff'); px(g, 3, 9, 3, 7, '#4a64d0'); px(g, 11, 8, 3, 8, '#8a6aff'); px(g, 7, 3, 1, 8, '#e0e8ff'); break;
    case B.LAMP: px(g, 7, 0, 2, 4, '#555'); px(g, 4, 4, 8, 9, '#ffe9a0'); px(g, 5, 5, 6, 7, '#fff7d0'); px(g, 3, 4, 10, 1, '#555'); px(g, 4, 13, 8, 2, '#555'); break;
    case B.BOOKSHELF: px(g, 0, 0, 16, 16, '#6e4724'); px(g, 1, 1, 14, 6, '#3a2410'); px(g, 1, 9, 14, 6, '#3a2410'); { const cs = ['#c33', '#37b', '#3a5', '#da3', '#93c']; for (let i = 0; i < 6; i++) { px(g, 1 + i * 2 + 1, 2, 2, 5, cs[(i + f) % 5]); px(g, 1 + i * 2, 10, 2, 5, cs[(i * 2 + 1) % 5]); } } break;
    case B.CRUCIBLE: px(g, 2, 6, 12, 8, '#38304a'); px(g, 1, 5, 14, 2, '#5a4e78'); px(g, 3, 14, 3, 2, '#241e30'); px(g, 10, 14, 3, 2, '#241e30'); px(g, 3, 4, 10, 2, '#b06aff'); px(g, 5 + (f & 1) * 3, 2, 2, 2, '#e8b8ff'); px(g, 4, 9, 8, 2, '#8a4aff'); break;
    case B.GENERATOR: px(g, 1, 2, 14, 14, '#565e6e'); px(g, 1, 2, 14, 2, '#828ea2'); px(g, 2, 5, 12, 5, '#2b303c'); px(g, 3, 6, 4, 3, f & 1 ? '#ff9a2a' : '#ff5a1a'); px(g, 9, 6, 4, 3, '#ffd23a'); px(g, 3, 11, 10, 3, '#383e4c'); px(g, 5, 12, 6, 1, '#58e090'); break;
    case B.MACERATOR: px(g, 1, 2, 14, 14, '#4e6078'); px(g, 1, 2, 14, 2, '#7c96b8'); px(g, 3, 4, 10, 5, '#1e2836'); px(g, 4 + (f & 1), 5, 3, 3, '#70e0ff'); px(g, 9 - (f & 1), 5, 3, 3, '#70e0ff'); px(g, 3, 11, 10, 3, '#2d3a4c'); px(g, 6, 12, 4, 1, '#ffe27a'); break;
  }
  return c;
}
function drawWall(i) {
  const c = mkCanvas(16, 16), g = c.getContext('2d'), rng = mulberry(i * 55 + 1), col = WALLS[i].c;
  px(g, 0, 0, 16, 16, css(col)); speckle(g, rng, col, 30, 26);
  if (i === 3) for (let y = 0; y < 16; y += 4) px(g, 0, y, 16, 1, css(col, -28));
  if (i === 4) for (let r = 0; r < 4; r++) { px(g, 0, r * 4, 16, 1, css(col, -30)); px(g, (r % 2 ? 4 : 0) + 4, r * 4, 1, 4, css(col, -30)); px(g, (r % 2 ? 4 : 0) + 12, r * 4, 1, 4, css(col, -30)); }
  px(g, 0, 0, 16, 16, 'rgba(0,0,0,0.12)');
  return c;
}
/* ===== иконки предметов ===== */
const MATC = [[168, 120, 70], [214, 120, 60], [205, 210, 222], [250, 214, 70], [80, 255, 220]];
function drawIcon(id) {
  const it = ITEMS[id], c = mkCanvas(16, 16), g = c.getContext('2d');
  if (it.type === 'block' || it.type === 'wall') {
    if (it.type === 'wall') { g.drawImage(Sprites.wall[it.wall], 0, 0); px(g, 0, 0, 16, 1, 'rgba(255,255,255,.3)'); px(g, 0, 15, 16, 1, 'rgba(0,0,0,.4)'); return c; }
    const t = Sprites.tex[it.place]; g.drawImage(t[0], 0, 0); return c;
  }
  const mc = MATC[it.mat || 0];
  const pt = (x, y, col) => px(g, x, y, 1, 1, col);
  if (it.type === 'tool') {
    for (let i = 0; i < 10; i++) { pt(3 + i, 13 - i, '#6e4724'); pt(4 + i, 13 - i, '#8a5a2c'); }
    [[5, 4], [6, 3], [7, 2], [8, 2], [9, 2], [10, 3], [11, 4], [12, 5], [12, 6], [13, 7], [6, 5], [7, 4], [8, 3], [9, 3], [10, 4], [11, 5]].forEach(p => pt(p[0], p[1], css(mc, -10)));
    [[6, 3], [7, 2], [8, 2], [9, 2]].forEach(p => pt(p[0], p[1], css(mc, 55)));
  } else if (it.type === 'weapon') {
    const col = id === 180 ? [90, 200, 90] : id === 181 ? [190, 110, 255] : mc;
    for (let i = 0; i < 9; i++) { pt(5 + i, 11 - i, css(col, 0)); pt(6 + i, 11 - i, css(col, 50)); pt(5 + i, 12 - i, css(col, -50)); }
    for (let i = 0; i < 3; i++) { pt(3 + i, 12 - i + 1, '#caa24a'); pt(5 - i + 1, 9 + i, '#caa24a'); }
    pt(2, 14, '#6e4724'); pt(3, 13, '#6e4724'); pt(4, 12, '#6e4724'); pt(13, 2, '#fff');
    if (id === 181) { pt(9, 6, '#fff'); pt(11, 4, '#fff'); }
  } else if (it.type === 'armor') {
    const s = it.slot;
    if (s === 0) { px(g, 3, 4, 10, 7, css(mc)); px(g, 2, 7, 12, 4, css(mc, -20)); px(g, 4, 5, 8, 1, css(mc, 50)); px(g, 5, 9, 6, 2, '#222'); px(g, 7, 2, 2, 2, css(mc, 40)); }
    else if (s === 1) { px(g, 3, 3, 10, 11, css(mc)); px(g, 1, 3, 3, 5, css(mc, -20)); px(g, 12, 3, 3, 5, css(mc, -20)); px(g, 6, 3, 4, 2, '#222'); px(g, 5, 6, 6, 1, css(mc, 50)); px(g, 7, 8, 2, 4, css(mc, -30)); }
    else { px(g, 3, 2, 10, 4, css(mc)); px(g, 3, 6, 4, 8, css(mc, -10)); px(g, 9, 6, 4, 8, css(mc, -10)); px(g, 2, 13, 5, 2, css(mc, -40)); px(g, 9, 13, 5, 2, css(mc, -40)); px(g, 4, 3, 8, 1, css(mc, 50)); }
  } else if (it.mat !== undefined && id >= 120 && id < 130) {
    px(g, 2, 8, 12, 5, css(mc, -35)); px(g, 3, 7, 10, 5, css(mc)); px(g, 4, 7, 8, 1, css(mc, 60)); px(g, 5, 4, 8, 4, css(mc, -20)); px(g, 6, 4, 6, 1, css(mc, 50));
  } else switch (id) {
    case 150: for (let i = 0; i < 10; i++) { pt(3 + i, 14 - i, '#6e4724'); pt(4 + i, 14 - i, '#8a5a2c'); } px(g, 10, 1, 4, 4, '#7a9aff'); px(g, 11, 0, 2, 6, '#9ab4ff'); px(g, 11, 2, 2, 2, '#fff'); break;
    case 151: case 152: { const col = id === 151 ? '#e83a4a' : '#3a7aff'; px(g, 6, 1, 4, 3, '#caa'); px(g, 5, 4, 6, 2, '#d8e8f0'); px(g, 3, 6, 10, 8, '#d8e8f0'); px(g, 4, 8, 8, 5, col); px(g, 4, 8, 8, 1, id === 151 ? '#ff8a96' : '#8ab4ff'); px(g, 5, 7, 2, 1, '#fff'); break; }
    case 160: px(g, 3, 6, 10, 8, '#5ad25a'); px(g, 5, 4, 6, 3, '#5ad25a'); px(g, 5, 7, 2, 2, '#fff'); px(g, 4, 6, 3, 1, '#a0ffa0'); break;
    case 161: px(g, 2, 5, 12, 8, '#6a4a2a'); px(g, 3, 4, 10, 2, '#8a6a3a'); px(g, 7, 4, 1, 9, '#3a2410'); px(g, 4, 7, 2, 2, '#a07a4a'); break;
    case 162: px(g, 1, 4, 14, 3, '#6a3a9a'); px(g, 2, 7, 12, 3, '#6a3a9a'); px(g, 4, 10, 8, 2, '#6a3a9a'); px(g, 7, 3, 2, 9, '#3a1a5a'); px(g, 3, 5, 1, 1, '#caa0ff'); break;
    case 163: px(g, 5, 8, 6, 6, '#7a9aff'); px(g, 3, 5, 3, 3, '#9ab4ff'); px(g, 9, 3, 3, 4, '#9ab4ff'); px(g, 11, 9, 2, 2, '#c0d0ff'); px(g, 2, 11, 2, 2, '#c0d0ff'); break;
    case 164: px(g, 4, 3, 8, 10, 'rgba(180,255,255,.85)'); px(g, 6, 5, 4, 6, 'rgba(255,255,255,.9)'); px(g, 5, 13, 2, 2, 'rgba(180,255,255,.7)'); px(g, 9, 13, 2, 2, 'rgba(180,255,255,.7)'); break;
    case 165: px(g, 6, 2, 4, 3, '#f0ead8'); px(g, 5, 5, 6, 4, '#f0ead8'); px(g, 6, 9, 4, 3, '#e0d8c0'); px(g, 7, 12, 2, 2, '#d0c8b0'); break;
    case 166: px(g, 3, 3, 10, 10, '#5a6a9a'); px(g, 5, 5, 6, 6, '#8ab0ff'); px(g, 6, 6, 3, 3, '#e0f0ff'); px(g, 3, 3, 10, 1, '#8a9ac8'); break;
    case 167: px(g, 3, 4, 10, 8, '#e8661a'); px(g, 4, 5, 8, 2, '#ffae3a'); px(g, 5, 8, 6, 2, '#b8420a'); px(g, 7, 3, 2, 1, '#ffd23a'); break;
    case 170: px(g, 4, 3, 8, 10, '#8a3aff'); px(g, 3, 5, 10, 6, '#a05aff'); px(g, 6, 5, 4, 6, '#e0b0ff'); px(g, 7, 6, 2, 2, '#fff'); break;
    case 190: case 191: { const bc = id === 191 ? '#b8c4d8' : '#a8703a'; px(g, 5, 2, 2, 2, bc); px(g, 7, 3, 2, 2, bc); px(g, 8, 5, 2, 6, bc); px(g, 7, 11, 2, 2, bc); px(g, 5, 12, 2, 2, bc); px(g, 5, 4, 1, 8, '#e8e4d8'); break; }
    case 192: for (let i = 0; i < 9; i++) pt(3 + i, 12 - i, '#8a5a2c'); px(g, 11, 2, 3, 3, '#ff8a2a'); px(g, 12, 3, 2, 2, '#ffe27a'); px(g, 2, 12, 2, 2, '#fff'); break;
    case 193: ellipseRows(g, 8, 9, 5, 5, '#2b2d38', '#14151c', '#585c70'); px(g, 7, 2, 2, 3, '#a08050'); px(g, 8, 1, 2, 2, '#ff9a2a'); px(g, 9, 1, 1, 1, '#fff2a0'); break;
    case 194: px(g, 5, 4, 6, 10, '#d83434'); px(g, 5, 6, 6, 1, '#222'); px(g, 5, 11, 6, 1, '#222'); px(g, 6, 4, 2, 10, '#ff5a5a'); px(g, 7, 2, 2, 2, '#d8c088'); px(g, 8, 1, 2, 2, '#ffae2a'); break;
    case 200: for (let i = 0; i < 7; i++) pt(3 + i, 12 - i, '#7a8498'); px(g, 9, 3, 4, 2, '#b8c4d8'); px(g, 11, 5, 2, 4, '#b8c4d8'); px(g, 12, 2, 2, 2, '#fff'); break;
    case 201: px(g, 6, 1, 4, 2, '#a8703a'); px(g, 4, 3, 8, 11, 'rgba(180,225,255,0.65)'); px(g, 5, 7, 6, 5, '#eef8ff'); px(g, 6, 6, 4, 2, '#fff'); break;
    case 202: px(g, 3, 4, 4, 8, '#3a7a52'); px(g, 3, 10, 9, 4, '#2a5a3a'); px(g, 4, 5, 2, 5, '#60c078'); px(g, 9, 10, 4, 2, '#ffd36a'); break;
    case 203: px(g, 4, 4, 8, 8, '#ffd36a'); px(g, 6, 6, 4, 4, '#120c20'); px(g, 6, 2, 4, 3, '#ff4a6a'); px(g, 7, 2, 2, 1, '#ffb0c0'); break;
    case 210: for (let i = 0; i < 10; i++) pt(3 + i, 13 - i, '#4a2e6a'); px(g, 10, 1, 4, 4, '#ffe24a'); px(g, 11, 2, 2, 2, '#fff'); break;
    case 211: for (let i = 0; i < 10; i++) pt(3 + i, 13 - i, '#4a2e6a'); px(g, 10, 1, 4, 4, '#50f0d8'); px(g, 11, 2, 2, 2, '#fff'); break;
    case 212: px(g, 2, 3, 12, 10, '#e0c48a'); px(g, 3, 4, 10, 8, '#c8a86a'); px(g, 6, 6, 4, 4, '#c02828'); px(g, 7, 7, 2, 2, '#fff'); break;
    case 213: for (let i = 0; i < 10; i++) { pt(4 + i, 12 - i, '#dfe8f8'); pt(5 + i, 12 - i, '#fff'); } px(g, 2, 11, 4, 3, '#ffd36a'); break;
    case 214: px(g, 2, 6, 7, 5, '#4e6078'); px(g, 3, 7, 4, 2, '#70e0ff'); px(g, 9, 7, 5, 3, '#b8c4d8'); px(g, 13, 8, 2, 1, '#fff'); break;
    case 215: px(g, 3, 3, 4, 10, '#6a768a'); px(g, 9, 3, 4, 10, '#6a768a'); px(g, 5, 5, 6, 4, '#ffd36a'); px(g, 4, 13, 2, 2, '#ff8a2a'); px(g, 10, 13, 2, 2, '#ff8a2a'); break;
    default: px(g, 4, 4, 8, 8, '#aaa');
  }
  return c;
}
function buildCracks() {
  for (let s = 0; s < 5; s++) {
    const c = mkCanvas(16, 16), g = c.getContext('2d'), rng = mulberry(99);
    g.fillStyle = 'rgba(0,0,0,0.75)';
    for (let k = 0; k < 3 + s * 3; k++) { let x = 8, y = 8; const a = rng() * 6.28; for (let i = 0; i < 4 + s * 2; i++) { x += Math.cos(a + rng() - .5) * 1.2; y += Math.sin(a + rng() - .5) * 1.2; if (x >= 0 && x < 16 && y >= 0 && y < 16) g.fillRect(x | 0, y | 0, 1, 1); } }
    Sprites.cracks.push(c);
  }
}
/* ===== персонаж ===== */
const POSES = {};
(function () {
  POSES.idle0 = { bob: 0, la: 0, lb: 0, aa: 0.05, ab: -0.05 }; POSES.idle1 = { bob: 1, la: 0, lb: 0, aa: 0.12, ab: -0.1 };
  for (let i = 0; i < 4; i++) { const s = Math.sin(i * Math.PI / 2), co = Math.cos(i * Math.PI / 2); POSES['walk' + i] = { bob: i % 2 ? 0 : 1, la: s * 2.4, lb: -s * 2.4, ha: co > 0.5 ? 1 : 0, hb: co < -0.5 ? 1 : 0, aa: s * 0.8, ab: -s * 0.8 }; }
  POSES.jump = { bob: 0, la: 2, lb: -1, ha: 0, hb: 2, aa: 2.4, ab: 2.0 }; POSES.fall = { bob: 0, la: 1, lb: -1, ha: 1, hb: 1, aa: 2.6, ab: 2.4 };
  POSES.mine0 = { bob: 0, la: 0, lb: 0, aa: 2.9, ab: 0.2 }; POSES.mine1 = { bob: 0, la: 0, lb: 0, aa: 1.6, ab: 0.2 }; POSES.mine2 = { bob: 1, la: 0, lb: 0, aa: 0.4, ab: 0.2 };
  POSES.attack0 = { bob: 0, la: -1, lb: 1, aa: 2.9, ab: -0.3 }; POSES.attack1 = { bob: 0, la: -1, lb: 1, aa: 1.6, ab: -0.3 }; POSES.attack2 = { bob: 1, la: 1, lb: -1, aa: 0.2, ab: -0.3 };
  POSES.hurt = { bob: 0, la: 1, lb: -1, aa: -1.2, ab: -1.0 }; POSES.dead = { bob: 0, la: 0, lb: 0, aa: 0, ab: 0, dead: true };
})();
function armLine(g, sx, sy, a, len, col, col2) {
  for (let t = 0; t <= len; t += 0.5) { const x = Math.round(sx + Math.sin(a) * t), y = Math.round(sy + Math.cos(a) * t); px(g, x - 1, y, 2, 2, col); }
  const x = Math.round(sx + Math.sin(a) * len), y = Math.round(sy + Math.cos(a) * len); px(g, x - 1, y, 2, 2, col2);
}
function playerFrame(look, pn) {
  const key = [look.skin, look.hair, look.shirt, look.pants, look.style, pn].join('|');
  if (Sprites.player[key]) return Sprites.player[key];
  const P = POSES[pn], c = mkCanvas(24, 24), g = c.getContext('2d');
  const skin = look.skin, hair = look.hair, shirt = look.shirt, pants = look.pants;
  const ox = 4, bob = P.bob;
  const lc = (x, d, h) => { px(g, ox + x, 15 + bob + (h ? -h : 0), 3, 6 - bob + 1 - (h ? -h : 0) * 0, css(pants, d)); px(g, ox + x - 0, 20 + (h ? -h : 0), 4, 2, css([60, 40, 30], d)); };
  // ноги
  lc(5 + Math.round(P.lb || 0), -35, P.hb || 0); lc(8 + Math.round(P.la || 0), 0, P.ha || 0);
  // дальняя рука
  armLine(g, ox + 7, 9 + bob, P.ab, 5, css(shirt, -40), css(skin, -30));
  // торс
  px(g, ox + 5, 9 + bob, 6, 7, css(shirt)); px(g, ox + 5, 9 + bob, 6, 1, css(shirt, 30)); px(g, ox + 5, 14 + bob, 6, 1, css([80, 60, 40])); px(g, ox + 7, 9 + bob, 2, 1, css(skin));
  // голова
  px(g, ox + 5, 2 + bob, 6, 7, css(skin)); px(g, ox + 5, 8 + bob, 6, 1, css(skin, -25));
  px(g, ox + 8, 5 + bob, 2, 2, '#fff'); px(g, ox + 9, 5 + bob, 1, 2, '#1a2a4a'); px(g, ox + 9, 8 + bob, 2, 1, css(skin, -50));
  // волосы
  px(g, ox + 4, 1 + bob, 8, 3, css(hair)); px(g, ox + 4, 1 + bob, 8, 1, css(hair, 35)); px(g, ox + 4, 3 + bob, 2, 5, css(hair, -15));
  if (look.style === 1) { px(g, ox + 3, 3 + bob, 3, 9, css(hair, -15)); } if (look.style === 2) { px(g, ox + 6, -0 + bob, 3, 2, css(hair, 20)); px(g, ox + 10, 3 + bob, 2, 2, css(hair)); }
  // передняя рука
  armLine(g, ox + 8, 9 + bob, P.aa, 5, css(shirt, 10), css(skin));
  const outlined = outlineCanvas(c, 'rgba(14,10,24,0.92)');
  if (P.dead) { const d = mkCanvas(24, 24), dg = d.getContext('2d'); dg.translate(12, 12); dg.rotate(Math.PI / 2); dg.drawImage(outlined, -12, -12); dg.setTransform(1, 0, 0, 1, 0, 0); Sprites.player[key] = d; return d; }
  Sprites.player[key] = outlined; return outlined;
}
/* ===== враги ===== */
function ellipseRows(g, cx, cy, rx, ry, col, dark, hi) {
  for (let y = -ry; y <= ry; y++) {
    const hw = Math.round(rx * Math.sqrt(1 - (y * y) / (ry * ry + 0.01)));
    px(g, cx - hw, cy + y, hw * 2 + 1, 1, col);
    px(g, cx - hw, cy + y, 1, 1, dark); px(g, cx + hw, cy + y, 1, 1, dark);
  }
  px(g, cx - rx + 2, cy - ry + 1, rx, 1, hi);
}
function buildEnemies() {
  const E = Sprites.enemy;
  const frames = (w, h, n, fn) => { const a = []; for (let i = 0; i < n; i++) { const c = mkCanvas(w, h), g = c.getContext('2d'); fn(g, i, w, h); a.push(outlineCanvas(c, 'rgba(12,8,20,0.88)')); } return a; };
  E.jumper = frames(18, 14, 2, (g, f) => { const sq = f ? 2 : 0; ellipseRows(g, 9, 8 - sq / 2 | 0, 8 - (f ? 0 : 0), 5 + sq / 2 | 0, '#58c85a', '#2a7a34', '#a8f0a0'); px(g, 5, 6, 2, 2, '#fff'); px(g, 11, 6, 2, 2, '#fff'); px(g, 6, 7, 1, 1, '#111'); px(g, 12, 7, 1, 1, '#111'); px(g, 8, 0, 1, 3, '#3a9a34'); px(g, 8, 0, 3, 1, '#4cc040'); px(g, 7, 10, 4, 1, '#2a7a34'); });
  E.beetle = frames(20, 12, 2, (g, f) => { ellipseRows(g, 10, 6, 9, 5, '#6b6b7a', '#2e2e3a', '#a8a8bc'); px(g, 10, 1, 1, 10, '#2e2e3a'); px(g, 5, 4, 2, 2, '#8a8a9c'); px(g, 13, 6, 2, 2, '#8a8a9c'); px(g, 17, 5, 3, 3, '#444'); px(g, 18, 5, 1, 1, '#f44'); for (let i = 0; i < 3; i++) px(g, 3 + i * 5 + (f ? 1 : 0), 11, 2, 1, '#222'); });
  E.bat = frames(20, 12, 2, (g, f) => { px(g, 8, 4, 4, 5, '#4a2a6a'); px(g, 9, 3, 2, 2, '#4a2a6a'); px(g, 8, 6, 1, 1, '#f44'); px(g, 11, 6, 1, 1, '#f44'); if (f) { px(g, 1, 1, 7, 2, '#5a3a8a'); px(g, 2, 3, 6, 3, '#5a3a8a'); px(g, 12, 1, 7, 2, '#5a3a8a'); px(g, 12, 3, 6, 3, '#5a3a8a'); } else { px(g, 1, 6, 7, 2, '#5a3a8a'); px(g, 3, 8, 5, 3, '#5a3a8a'); px(g, 12, 6, 7, 2, '#5a3a8a'); px(g, 12, 8, 5, 3, '#5a3a8a'); } px(g, 8, 2, 1, 2, '#2a1a3a'); px(g, 11, 2, 1, 2, '#2a1a3a'); });
  E.parasite = frames(16, 20, 2, (g, f) => { px(g, 6, 9 + f, 4, 8, '#d8d0e8'); px(g, 5, 16, 2, 3, '#b0a8c8'); px(g, 9, 16, 2, 3, '#b0a8c8'); ellipseRows(g, 8, 6 + f, 7, 4, '#6a5ae8', '#2a1a8a', '#b0b8ff'); px(g, 4, 5 + f, 2, 2, '#e0e8ff'); px(g, 10, 7 + f, 2, 2, '#e0e8ff'); px(g, 6, 11 + f, 1, 1, '#f44'); px(g, 9, 11 + f, 1, 1, '#f44'); });
  E.ghost = frames(16, 22, 2, (g, f) => { g.globalAlpha = 0.8; px(g, 3, 2, 10, 16, '#c8d8f0'); px(g, 4, 1, 8, 1, '#c8d8f0'); px(g, 5, 0, 6, 1, '#c8d8f0'); for (let i = 0; i < 4; i++) px(g, 3 + i * 3, 18, 3, 2 + ((i + f) % 2) * 2, '#c8d8f0'); g.globalAlpha = 1; px(g, 5, 6, 2, 3, '#101830'); px(g, 9, 6, 2, 3, '#101830'); px(g, 6, 12, 4, 2, '#101830'); px(g, 5, 3, 3, 1, '#fff'); });
  E.sandworm = frames(16, 14, 2, (g, f) => { ellipseRows(g, 8, 8, 7, 5, '#d0a860', '#7a5a28', '#f0d890'); px(g, 12, 6, 4, 4, '#a07a3a'); px(g, 13, 6, 1, 1, '#111'); if (f) { px(g, 14, 9, 2, 3, '#fff'); px(g, 11, 10, 2, 2, '#fff'); } else px(g, 13, 9, 3, 1, '#fff'); for (let i = 0; i < 3; i++) px(g, 3 + i * 3, 4, 2, 1, '#a07a3a'); });
  E.sandseg = frames(12, 12, 1, g => { ellipseRows(g, 6, 6, 5, 5, '#c89a50', '#7a5a28', '#f0d890'); px(g, 3, 4, 6, 1, '#a07a3a'); });
  E.golem = frames(28, 34, 2, (g, f) => { px(g, 6, 8, 16, 18, '#58628a'); px(g, 8, 4, 12, 8, '#6a76a0'); px(g, 6, 8, 16, 1, '#8a96c0'); px(g, 10, 7, 3, 3, '#ffe27a'); px(g, 16, 7, 3, 3, '#ffe27a'); px(g, 11, 14, 6, 6, '#8ab0ff'); px(g, 13, 15, 2, 3, '#e8f4ff'); px(g, 1, 10 + f * 2, 6, 14, '#4a5478'); px(g, 21, 10 + f * 2, 6, 14, '#4a5478'); px(g, 0, 22 + f * 2, 8, 5, '#5a6690'); px(g, 20, 22 + f * 2, 8, 5, '#5a6690'); px(g, 7, 26, 6, 8, '#4a5478'); px(g, 15, 26, 6, 8, '#4a5478'); px(g, 12, 0, 2, 5, '#8ab0ff'); px(g, 17, 1, 2, 4, '#b090ff'); px(g, 4, 6, 3, 4, '#8ab0ff'); px(g, 21, 6, 2, 3, '#b090ff'); });
  E.salamander = frames(28, 14, 2, (g, f) => { px(g, 3, 4, 20, 6, '#c8381a'); px(g, 3, 4, 20, 1, '#ff7a2a'); px(g, 21, 2, 6, 6, '#d8481a'); px(g, 25, 3, 1, 1, '#ffe24a'); px(g, 26, 6, 2, 1, '#400'); for (let i = 0; i < 5; i++) px(g, 5 + i * 4, 2, 2, 3, '#ffb02a'); px(g, 0, 6, 4, 2, '#a02a10'); px(g, 5, 10 + f, 3, 3 - f, '#8a2410'); px(g, 17, 10 + (1 - f), 3, 3 - (1 - f), '#8a2410'); px(g, 12, 10, 2, 3, '#8a2410'); px(g, 8, 6, 2, 2, '#ffd23a'); px(g, 14, 6, 3, 2, '#ffd23a'); });
  E.shard = frames(12, 12, 2, (g, f) => { g.fillStyle = f ? '#c0a0ff' : '#a080ff'; g.beginPath(); g.moveTo(6, 0); g.lineTo(11, 6); g.lineTo(6, 11); g.lineTo(1, 6); g.closePath(); g.fill(); px(g, 5, 3, 2, 5, '#f0e8ff'); });
  E.root = [0, 1, 2, 3].map(i => { const c = mkCanvas(64, 80), g = c.getContext('2d'), rng = mulberry(7), f = i & 1, ph2 = i > 1; px(g, 14, 18, 36, 48, '#5a3a20'); for (let k = 0; k < 120; k++) px(g, 14 + rng() * 36 | 0, 18 + rng() * 48 | 0, 1, 3 + (rng() * 5 | 0), css([90, 58, 30], (rng() - .5) * 50)); px(g, 12, 20, 4, 40, '#3a2410'); px(g, 48, 20, 4, 40, '#3a2410'); ellipseRows(g, 32, 14, 22, 12, '#2f7a34', '#1a4a1e', '#6ad060'); for (let k = 0; k < 30; k++) px(g, 12 + rng() * 40 | 0, 4 + rng() * 20 | 0, 2, 2, css([60, 160, 60], (rng() - .5) * 60)); const eye = ph2 ? '#ff4a2a' : '#7aff7a'; px(g, 20, 30, 7, 5, '#111'); px(g, 37, 30, 7, 5, '#111'); px(g, 22, 31, 4, 3, eye); px(g, 39, 31, 4, 3, eye); px(g, 24, 42, 16, 4, '#241408'); for (let k = 0; k < 5; k++) px(g, 25 + k * 3, 42, 1, 3, '#d8c8a0'); px(g, 0, 28 + f * 3, 14, 6, '#4a2e18'); px(g, 50, 28 + f * 3, 14, 6, '#4a2e18'); px(g, 0, 24 + f * 3, 6, 6, '#3f9a40'); px(g, 58, 24 + f * 3, 6, 6, '#3f9a40'); for (let k = 0; k < 5; k++) { px(g, 10 + k * 9, 66, 5, 14, '#3a2410'); px(g, 8 + k * 9 + f * (k % 2 ? 1 : -1), 74, 6, 6, '#4a2e18'); } px(g, 30, 0, 3, 6, '#7aff7a'); if (ph2) { px(g, 14, 18, 36, 2, '#ff4a2a'); px(g, 30, 50, 4, 10, '#ff8a3a'); } return c; });
  E.heart = [0, 1, 2, 3].map(i => { const c = mkCanvas(56, 56), g = c.getContext('2d'), f = i & 1, ph = i >> 1; g.fillStyle = ph ? '#8a2ad8' : '#5a6aff'; g.beginPath(); g.moveTo(28, 1); g.lineTo(52, 18); g.lineTo(46, 44); g.lineTo(28, 55); g.lineTo(10, 44); g.lineTo(4, 18); g.closePath(); g.fill(); g.fillStyle = ph ? '#c060ff' : '#8ab0ff'; g.beginPath(); g.moveTo(28, 1); g.lineTo(52, 18); g.lineTo(28, 24); g.lineTo(4, 18); g.closePath(); g.fill(); g.fillStyle = ph ? '#4a1488' : '#3a44c0'; g.beginPath(); g.moveTo(28, 24); g.lineTo(46, 44); g.lineTo(28, 55); g.closePath(); g.fill(); g.fillStyle = f ? '#fff' : '#d8f0ff'; g.beginPath(); g.moveTo(28, 14); g.lineTo(38, 28); g.lineTo(28, 42); g.lineTo(18, 28); g.closePath(); g.fill(); g.fillStyle = ph ? '#ff3a6a' : '#3affe0'; g.beginPath(); g.moveTo(28, 20); g.lineTo(33, 28); g.lineTo(28, 36); g.lineTo(23, 28); g.closePath(); g.fill(); px(g, 0, 20, 3, 6, '#b0c8ff'); px(g, 53, 26, 3, 6, '#b0c8ff'); px(g, 24, 0, 2, 5, '#e0e8ff'); return c; });
  E.pirate = frames(20, 24, 2, (g, f) => { px(g, 6, 3, 8, 3, '#c82838'); px(g, 6, 6, 8, 5, '#e6b892'); px(g, 10, 7, 2, 2, '#111'); px(g, 6, 11, 8, 7, '#f0eef5'); px(g, 6, 13, 8, 2, '#c82838'); px(g, 6, 18, 3, 5 - f, '#2c2c38'); px(g, 11, 18, 3, 4 + f, '#2c2c38'); px(g, 14, 11, 5, 2, '#dfe8f8'); });
  E.pirate_gunner = frames(20, 24, 2, (g, f) => { px(g, 5, 2, 10, 4, '#24202c'); px(g, 6, 6, 8, 5, '#e6b892'); px(g, 10, 7, 2, 2, '#111'); px(g, 6, 11, 8, 7, '#344878'); px(g, 6, 18, 3, 5 - f, '#2c2c38'); px(g, 11, 18, 3, 4 + f, '#2c2c38'); px(g, 13, 12, 6, 2, '#6a4a2a'); px(g, 17, 11, 2, 2, '#ffae3a'); });
  E.pirate_captain = frames(28, 34, 2, (g, f) => { px(g, 5, 1, 18, 6, '#1a1420'); px(g, 7, 2, 14, 2, '#ffd36a'); px(g, 12, 4, 4, 2, '#fff'); px(g, 8, 7, 12, 7, '#e6b892'); px(g, 10, 9, 3, 2, '#111'); px(g, 15, 9, 3, 2, '#111'); px(g, 9, 13, 10, 3, '#3a2214'); px(g, 6, 14, 16, 11, '#a81c2c'); px(g, 12, 14, 4, 11, '#ffd36a'); px(g, 8, 25, 4, 8 - f, '#1e1c28'); px(g, 16, 25, 4, 7 + f, '#1e1c28'); px(g, 22, 14, 6, 3, '#dfe8f8'); });
}
function glowSprite(r, g2, b) {
  const k = r + ',' + g2 + ',' + b; if (Sprites.glows[k]) return Sprites.glows[k];
  const c = mkCanvas(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${r},${g2},${b},0.75)`); gr.addColorStop(0.35, `rgba(${r},${g2},${b},0.28)`); gr.addColorStop(1, `rgba(${r},${g2},${b},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); Sprites.glows[k] = c; return c;
}
const OBJ_IDS = [17, 18, 19, 20, 21, 22, 43, 24, 25, 30, 31, 35, 36, 37, 38, 39, 40, 41, 42, 44, 45, 46];
function initSprites() {
  for (let id = 1; id < BLOCKS.length; id++) {
    const arr = [];
    if (OBJ_IDS.includes(id)) { for (let v = 0; v < 4; v++) arr.push(drawObject(id, v)); }
    else if (BLOCKS[id].liq) arr.push(mkCanvas(16, 16));
    else for (let v = 0; v < 4; v++) arr.push(drawBlockTex(id, v));
    Sprites.tex[id] = arr;
  }
  for (let i = 1; i < WALLS.length; i++) Sprites.wall[i] = drawWall(i);
  buildCracks(); buildEnemies();
  for (let id = 0; id < ITEMS.length; id++) if (ITEMS[id]) { Sprites.icons[id] = drawIcon(id); Sprites.iconURL[id] = Sprites.icons[id].toDataURL(); }
}
