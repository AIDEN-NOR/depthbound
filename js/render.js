/* DEPTHBOUND — отрисовка: небо, параллакс, блоки, свет, существа, погода */
'use strict';
const Render = {
  stars: [], clouds: [], layers: {}, lightCv: null, lightCtx: null, lightBuf: null, flashCache: new WeakMap(), skyCv: null, layCv: null, rain: [], bgBlend: [1, 0, 0], logoCv: null, time: 0
};
function initRender() {
  const rng = mulberry(4242);
  for (let i = 0; i < 160; i++) Render.stars.push({ x: rng(), y: rng() * 0.7, s: rng() < 0.15 ? 2 : 1, p: rng() * 6 });
  for (let i = 0; i < 9; i++) Render.clouds.push({ x: rng(), y: 0.04 + rng() * 0.32, s: 0.6 + rng() * 1.2, v: 0.004 + rng() * 0.008, k: i % 3 });
  Render.cloudSpr = [0, 1, 2].map(k => { const c = mkCanvas(64, 24), g = c.getContext('2d'), r = mulberry(k * 7 + 3); g.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { const cx = 10 + i * 7 + r() * 4, rr = 5 + r() * 6; g.beginPath(); g.arc(cx, 16 - r() * 3, rr, 0, 6.3); g.fill(); } g.fillStyle = '#fff'; g.fillRect(4, 14, 56, 8); g.fillStyle = 'rgba(150,170,210,.45)'; g.fillRect(4, 19, 56, 3); return c; });
  Render.skyCv = mkCanvas(16, 16); Render.layCv = mkCanvas(16, 16);
  Render.lightCv = mkCanvas(16, 16); Render.lightCtx = Render.lightCv.getContext('2d');
  // слои параллакса: 3 биома x 3 слоя
  const pal = {
    0: [[[110, 140, 185], 'mount'], [[62, 120, 96], 'hill'], [[34, 86, 52], 'trees']],
    1: [[[205, 150, 105], 'mesa'], [[220, 170, 100], 'dune'], [[188, 140, 80], 'cacti']],
    2: [[[170, 195, 230], 'peak'], [[200, 220, 240], 'hill'], [[60, 100, 90], 'pines']]
  };
  [0, 1, 2].forEach(b => Render.layers[b] = pal[b].map((l, li) => makeLayer(l[0], l[1], li, b)));
}
function makeLayer(col, kind, li, b) {
  const W = 1024, H = 220, c = mkCanvas(W, H), g = c.getContext('2d'), r = mulberry(li * 100 + b * 7 + 1);
  const ph = [r() * 6, r() * 6, r() * 6, r() * 6], T = Math.PI * 2;
  const hf = x => { const u = x / W * T; return 0.5 + 0.22 * Math.sin(u * 2 + ph[0]) + 0.14 * Math.sin(u * 5 + ph[1]) + 0.08 * Math.sin(u * 11 + ph[2]) + 0.04 * Math.sin(u * 23 + ph[3]); };
  const kind2 = kind;
  for (let x = 0; x < W; x++) {
    let h = hf(x);
    if (kind2 === 'mount' || kind2 === 'peak') h = Math.pow(Math.abs(Math.sin(x / W * T * 3 + ph[0])) * 0.55 + h * 0.55, 1.2) * 0.95;
    else if (kind2 === 'mesa') { h = Math.round(h * 5) / 5 * 0.9; }
    else if (kind2 === 'dune') h = h * 0.6;
    else if (kind2 === 'hill') h = h * 0.65;
    else h = h * 0.5;
    const top = Math.floor(H - 20 - h * (H - 40));
    g.fillStyle = css(col, (x % 3 === 0 ? 4 : 0)); g.fillRect(x, top, 1, H - top);
    if (kind2 === 'peak' || (kind2 === 'hill' && b === 2)) { g.fillStyle = '#f4f9ff'; g.fillRect(x, top, 1, 6 + (hash2(x >> 2, 3, 5) * 4 | 0)); }
    g.fillStyle = css(col, -22); g.fillRect(x, top + 2, 1, 2);
  }
  if (kind2 === 'trees' || kind2 === 'pines' || kind2 === 'cacti') {
    for (let x = 0; x < W; x += 6 + (r() * 6 | 0)) {
      const base = Math.floor(H - 20 - hf(x) * 0.5 * (H - 40)), th = 14 + r() * 22; g.fillStyle = css(col, -14);
      if (kind2 === 'trees') { g.fillRect(x + 3, base - th * 0.5, 2, th * 0.5); g.beginPath(); g.arc(x + 4, base - th * 0.6, 5 + r() * 4, 0, 6.3); g.fill(); g.fillStyle = css(col, 12); g.fillRect(x, base - th * 0.8, 3, 2); }
      else if (kind2 === 'pines') { for (let k = 0; k < 4; k++) { const wd = 8 - k * 2; g.fillRect(x + 4 - wd / 2, base - th + k * 6, wd, 6); } g.fillRect(x + 3, base - 4, 2, 4); }
      else { g.fillRect(x, base - th * 0.6, 3, th * 0.6); g.fillRect(x - 3, base - th * 0.4, 3, 2); g.fillRect(x + 3, base - th * 0.5, 3, 2); }
    }
  }
  c.fillCol = css(col, 0);
  return c;
}
function dayLight(t) {
  if (t >= 7 && t <= 17) return 1; if (t > 5 && t < 7) return lerp(0.1, 1, smooth((t - 5) / 2));
  if (t > 17 && t < 19.5) return lerp(1, 0.1, smooth((t - 17) / 2.5)); return 0.1;
}
function drawSky(g, W, H, time, camX, camY, Z, biome, rain) {
  const D = dayLight(time), dusk = Math.max(Math.exp(-Math.pow((time - 18.4) / 0.9, 2)), Math.exp(-Math.pow((time - 5.9) / 0.8, 2)));
  const top = [lerp(8, 82, D) , lerp(10, 160, D), lerp(32, 250, D)], bot = [lerp(26, 188, D), lerp(30, 224, D), lerp(70, 255, D)];
  const dt = [60, 60, 130], db = [255, 140, 80];
  const tc = top.map((v, i) => lerp(v, dt[i], dusk * 0.7)), bc = bot.map((v, i) => lerp(v, db[i], dusk * 0.85));
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, css(tc)); gr.addColorStop(1, css(bc)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // звёзды
  const sa = clamp(1 - D * 1.4, 0, 1) * (1 - rain * 0.7);
  if (sa > 0.02) Render.stars.forEach(s => { g.globalAlpha = sa * (0.6 + 0.4 * Math.sin(Render.time * 2 + s.p)); g.fillStyle = '#fff'; g.fillRect(Math.floor(s.x * W), Math.floor(s.y * H), s.s * Z, s.s * Z); });
  g.globalAlpha = 1;
  // солнце и луна
  const sunP = (time - 6) / 12, moonT = time >= 18 ? (time - 18) / 12 : (time + 6) / 12;
  if (sunP > -0.05 && sunP < 1.05) { const sx = W * (0.08 + 0.84 * sunP), sy = H * 0.62 - Math.sin(clamp(sunP, 0, 1) * Math.PI) * H * 0.5; const gl = glowSprite(255, 210 - dusk * 60 | 0, 120); g.globalAlpha = 0.9 * (1 - rain * 0.6); g.drawImage(gl, sx - 100 * Z / 3, sy - 100 * Z / 3, 200 * Z / 3, 200 * Z / 3); g.fillStyle = dusk > 0.3 ? '#ffb060' : '#fff6c0'; g.fillRect(sx - 8 * Z, sy - 8 * Z, 16 * Z, 16 * Z); g.fillStyle = '#fffbe0'; g.fillRect(sx - 6 * Z, sy - 6 * Z, 12 * Z, 12 * Z); g.globalAlpha = 1; }
  if (D < 0.9 && moonT >= 0 && moonT <= 1) { const mx = W * (0.08 + 0.84 * moonT), my = H * 0.62 - Math.sin(moonT * Math.PI) * H * 0.5; g.globalAlpha = (1 - D) * (1 - rain * 0.6); g.fillStyle = '#e8eefc'; g.fillRect(mx - 6 * Z, my - 6 * Z, 12 * Z, 12 * Z); g.fillStyle = '#b8c4e0'; g.fillRect(mx - 3 * Z, my - 2 * Z, 3 * Z, 3 * Z); g.fillRect(mx + 1 * Z, my + 2 * Z, 2 * Z, 2 * Z); g.globalAlpha = 1; }
  // слои
  const lc = Render.layCv; if (lc.width !== W || lc.height !== H) { lc.width = W; lc.height = H; } const lg = lc.getContext('2d'); lg.clearRect(0, 0, W, H); lg.imageSmoothingEnabled = false;
  // облака
  Render.clouds.forEach(c => { const sp = Render.cloudSpr[c.k], cw = 64 * c.s * Z / 2; let x = ((c.x + Render.time * c.v) % 1.4) * (W + cw * 2) - cw; lg.globalAlpha = 0.5 + 0.4 * D * (1 - rain * 0.4); lg.drawImage(sp, x - camX * 0.02 * Z, c.y * H - camY * 0.05 * Z, cw, 24 * c.s * Z / 2); }); lg.globalAlpha = 1;
  const fx = [0.08, 0.2, 0.42], fy = [0.18, 0.3, 0.5];
  for (let li = 0; li < 3; li++) {
    for (let b = 0; b < 3; b++) {
      const a = Render.bgBlend[b]; if (a < 0.01) continue; const img = Render.layers[b][li]; lg.globalAlpha = a;
      const iw = 1024 * Z, ih = 220 * Z; const bottom = H * 0.64 + (78 * 16 - camY * 16 - 0) * Z * fy[li] * 0.0 + (78 - camY - 12) * 16 * Z * fy[li];
      let ox = -((camX * 16 * fx[li] * Z) % iw); if (ox > 0) ox -= iw;
      for (let x = ox; x < W; x += iw) lg.drawImage(img, x, bottom - ih, iw, ih);
      lg.fillStyle = img.fillCol; lg.fillRect(0, bottom - 1, W, H - bottom + 2);
    }
    lg.globalAlpha = 1;
  }
  // тон
  const nightK = clamp(1 - D * 1.2, 0, 1) * 0.72;
  lg.globalCompositeOperation = 'source-atop';
  if (nightK > 0) { lg.fillStyle = `rgba(12,18,52,${nightK})`; lg.fillRect(0, 0, W, H); }
  if (dusk > 0.05) { lg.fillStyle = `rgba(255,110,50,${dusk * 0.32})`; lg.fillRect(0, 0, W, H); }
  if (rain > 0) { lg.fillStyle = `rgba(70,80,100,${rain * 0.4})`; lg.fillRect(0, 0, W, H); }
  lg.globalCompositeOperation = 'source-over';
  g.drawImage(lc, 0, 0);
  if (rain > 0) { g.fillStyle = `rgba(60,70,90,${rain * 0.35})`; g.fillRect(0, 0, W, H); }
}
/* ===== свет ===== */
function computeLight(w, x0, y0, vw, vh, D, outCtx) {
  const pad = 9, LW = vw + pad * 2, LH = vh + pad * 2, rx = x0 - pad, ry = y0 - pad;
  if (!Render.lightBuf || Render.lightBuf.length < LW * LH) Render.lightBuf = new Float32Array(LW * LH + 64);
  const L = Render.lightBuf, em = [];
  for (let j = 0; j < LH; j++) {
    const wy = ry + j;
    for (let i = 0; i < LW; i++) {
      const wx = rx + i, k = j * LW + i; let v = 0.03;
      if (wx < 0 || wx >= w.w) { L[k] = D; continue; }
      if (wy < 0) { L[k] = D; continue; }
      if (wy >= w.h) { L[k] = 0; continue; }
      if (wy < w.sky[wx]) v = D;
      const f = w.fg[wy * w.w + wx], b = BLOCKS[f];
      if (b.light) { if (b.light > v) v = b.light; }
      L[k] = v;
    }
  }
  // добавим эмиттеры-сущности
  if (typeof Lighting !== 'undefined') Lighting.injectDynamicLights(L, LW, LH, rx, ry, G.player);
  const sol = (i, j) => { const wx = rx + i, wy = ry + j; if (wx < 0 || wx >= w.w || wy < 0 || wy >= w.h) return 0; const f = w.fg[wy * w.w + wx]; return SOLID[f] && f !== B.GLASS ? 1 : 0; };
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 1; j < LH - 1; j++) for (let i = 1; i < LW - 1; i++) { const k = j * LW + i, d = sol(i, j) ? 0.76 : 0.915; let v = L[k - 1] * d; const u = L[k - LW] * d; if (u > v) v = u; if (v > L[k]) L[k] = v; }
    for (let j = LH - 2; j > 0; j--) for (let i = LW - 2; i > 0; i--) { const k = j * LW + i, d = sol(i, j) ? 0.76 : 0.915; let v = L[k + 1] * d; const u = L[k + LW] * d; if (u > v) v = u; if (v > L[k]) L[k] = v; }
  }
  return { L, LW, LH, pad };
}
function renderLight(ctx, w, x0, y0, vw, vh, D, darkCol, extraEm) {
  const li = computeLight(w, x0, y0, vw, vh, D), L = li.L, pad = li.pad, cvw = vw + 2, cvh = vh + 2, cv = Render.lightCv;
  if (cv.width !== cvw || cv.height !== cvh) { cv.width = cvw; cv.height = cvh; }
  const img = Render.lightCtx.createImageData(cvw, cvh), d = img.data;
  for (let j = 0; j < cvh; j++) for (let i = 0; i < cvw; i++) {
    const k = (j - 1 + pad) * li.LW + (i - 1 + pad); let v = L[k]; v = v > 1 ? 1 : v;
    const a = Math.pow(1 - v, 1.35) * 0.97, o = (j * cvw + i) * 4; d[o] = darkCol[0]; d[o + 1] = darkCol[1]; d[o + 2] = darkCol[2]; d[o + 3] = a * 255;
  }
  Render.lightCtx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.drawImage(cv, (x0 - 1) * 16, (y0 - 1) * 16, cvw * 16, cvh * 16); ctx.imageSmoothingEnabled = false;
}
function flashSprite(spr) {
  let f = Render.flashCache.get(spr); if (f) return f; f = mkCanvas(spr.width, spr.height); const g = f.getContext('2d'); g.drawImage(spr, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, f.width, f.height); Render.flashCache.set(spr, f); return f;
}
/* ===== основной рендер мира ===== */
function renderGame(ctx, W, H, Z) {
  const w = G.world, p = G.player; Render.time += G.dtReal || 0.016;
  const cam = G.cam, vwT = W / (16 * Z), vhT = H / (16 * Z);
  let shx = 0, shy = 0; if (G.shake > 0.01) { shx = (Math.random() - 0.5) * G.shake * 10; shy = (Math.random() - 0.5) * G.shake * 10; }
  const camU = Math.round(cam.x * 16 + shx), camV = Math.round(cam.y * 16 + shy);
  // биом фона
  const cbx = clamp(Math.floor(cam.x + vwT / 2), 0, w.w - 1), tb = w.bio[cbx];
  for (let b = 0; b < 3; b++) Render.bgBlend[b] = lerp(Render.bgBlend[b], b === tb ? 1 : 0, 0.02);
  const rain = G.weather.rain, D = G.daylight;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  drawSky(ctx, W, H, G.time, camU / 16, camV / 16, Z, tb, rain);
  if (typeof Lighting !== 'undefined') Lighting.drawUndergroundParallax(ctx, W, H, camU, camV, Z, p, w);
  ctx.setTransform(Z, 0, 0, Z, -camU * Z, -camV * Z); ctx.imageSmoothingEnabled = false;
  const x0 = Math.floor(camU / 16) - 1, y0 = Math.floor(camV / 16) - 1, x1 = x0 + Math.ceil(W / (16 * Z)) + 3, y1 = y0 + Math.ceil(H / (16 * Z)) + 3;
  const em = [], fr = Math.floor(Render.time * 8) & 3, tex = Sprites.tex, wt = Sprites.wall, tnow = Render.time;
  for (let y = Math.max(0, y0); y < Math.min(w.h, y1); y++) {
    for (let x = Math.max(0, x0); x < Math.min(w.w, x1); x++) {
      const k = y * w.w + x, f = w.fg[k], bgw = w.bg[k], X = x * 16, Y = y * 16;
      const b = f ? BLOCKS[f] : null;
      if (!(b && b.solid && !b.glass && !b.door)) {
        if (bgw) ctx.drawImage(wt[bgw], X, Y); else if (y > w.surf[x] + 7) { ctx.fillStyle = '#07070c'; ctx.fillRect(X, Y, 16, 16); }
      }
      if (!f) continue;
      if (b.liq) {
        const above = w.get(x, y - 1) === f, wave = Math.sin(tnow * 2.2 + x * 0.9) * 1.2;
        if (f === B.WATER) { const top = above ? 0 : 2 + wave | 0; ctx.fillStyle = 'rgba(40,110,225,0.62)'; ctx.fillRect(X, Y + top, 16, 16 - top); if (!above) { ctx.fillStyle = 'rgba(190,230,255,0.75)'; ctx.fillRect(X, Y + top, 16, 1); } ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(X + ((x * 5 + (tnow * 6 | 0)) % 14), Y + 4 + ((y * 3) % 8), 2, 1); }
        else { const top = above ? 0 : 2 + wave | 0; ctx.fillStyle = '#ff5a14'; ctx.fillRect(X, Y + top, 16, 16 - top); ctx.fillStyle = '#ffb02a'; ctx.fillRect(X + ((x * 7 + (tnow * 3 | 0)) % 12), Y + top + 2 + (y % 5), 4, 2); ctx.fillStyle = '#ffe27a'; if (!above) ctx.fillRect(X, Y + top, 16, 1); em.push({ x: x, y: y, c: [255, 110, 30], r: 3.2, a: 0.5 }); }
        continue;
      }
      let t;
      const arr = tex[f];
      if (f === B.TORCH) t = arr[(fr + x) & 3]; else if (f === B.FLOWER) t = arr[(x * 7 + y) & 3]; else if (f === B.BOOKSHELF) t = arr[(x + y) & 3]; else t = arr[(hash2(x, y, 3) * 4) | 0];
      ctx.drawImage(t, X, Y);
      if (typeof Expansion !== 'undefined') Expansion.drawAutoTileEdges(ctx, w, x, y, X, Y, f);
      if (f === B.GRASS || f === B.SNOW) { /* верхняя кромка */ }
      if (b.light && b.lc && b.light > 0.3 && f !== B.WATER) em.push({ x, y, c: b.lc, r: f === B.TORCH ? 4.5 : b.light * 4, a: f === B.TORCH ? 0.55 + Math.sin(tnow * 11 + x) * 0.07 : 0.4 });
    }
  }
  // трещины и курсор
  if (p.mineKey && p.mineProg > 0) { const [kx, ky] = p.mineKey.replace('w', '').split(',').map(Number); const wall = p.mineKey.endsWith('w'); const id = w.get(kx, ky); const need = Math.max(0.06, wall ? 1 : (BLOCKS[id] ? BLOCKS[id].h : 1)); const st = Math.min(4, Math.floor(p.mineProg / need * 5)); ctx.drawImage(Sprites.cracks[st], kx * 16, ky * 16); }
  // капли/дропы
  G.drops.forEach(d => { const ic = Sprites.icons[d.id]; if (!ic) return; const bob = Math.sin(Render.time * 3 + d.x) * 1.2; const bl = BLOCKS[d.id]; if (bl && bl.light) em.push({ x: d.x - 0.5, y: d.y - 0.5, c: bl.lc || [255, 255, 255], r: 1.4, a: 0.35 }); ctx.drawImage(ic, d.x * 16 - 5, d.y * 16 - 7 + bob, 10, 10); });
  // существа
  if (typeof Expansion !== 'undefined') Expansion.drawMerchant(ctx);
  G.enemies.forEach(e => drawEnemy(ctx, e, em));
  if (typeof Expansion !== 'undefined') Expansion.drawHook(ctx);
  drawPlayer(ctx, p);
  if (typeof Expansion !== 'undefined') { Expansion.drawSwordArc(ctx, p); Expansion.drawBombs(ctx); }
  // снаряды
  G.projs.forEach(q => { const c = q.col || '#fff'; const g2 = ctx; g2.fillStyle = c; g2.fillRect(q.x * 16 - q.r * 8, q.y * 16 - q.r * 8, q.r * 16, q.r * 16); g2.fillStyle = '#fff'; g2.fillRect(q.x * 16 - 1, q.y * 16 - 1, 2, 2); em.push({ x: q.x - 0.5, y: q.y - 0.5, c: hexRGB(c), r: 2.2, a: 0.6 }); });
  G.hazards.forEach(h => drawHazard(ctx, h));
  G.parts.forEach(q => { ctx.globalAlpha = clamp(q.life / q.max, 0, 1); ctx.fillStyle = q.col; ctx.fillRect(q.x * 16, q.y * 16, q.size, q.size); }); ctx.globalAlpha = 1;
  if (typeof Effects !== 'undefined') Effects.drawWorld(ctx);
  if (typeof ModArcana !== 'undefined') ModArcana.draw(ctx);
  // боссовые лучи
  const bo = G.boss; if (bo && bo.type === 'heart' && bo.state === 'beam') { const angs = bo.beams || []; angs.forEach(a => { ctx.save(); ctx.translate(bo.x * 16, bo.y * 16); ctx.rotate(a); if (!bo.fired) { ctx.fillStyle = `rgba(255,80,120,${0.3 + 0.3 * Math.sin(Render.time * 30)})`; ctx.fillRect(0, -1, 640, 2); } else { ctx.fillStyle = 'rgba(200,120,255,0.55)'; ctx.fillRect(0, -10, 640, 20); ctx.fillStyle = '#fff'; ctx.fillRect(0, -3, 640, 6); } ctx.restore(); }); }
  // освещение
  const px = clamp(Math.floor(p.x), 0, w.w - 1), bm = w.biomeAt(px, Math.floor(p.y));
  const dcol = bm === 'mush' ? [14, 8, 46] : bm === 'crystal' ? [6, 10, 48] : bm === 'volcano' ? [44, 6, 2] : [4, 6, 18];
  G.dcol = G.dcol || dcol.slice(); for (let i = 0; i < 3; i++) G.dcol[i] = lerp(G.dcol[i], dcol[i], 0.03);
  const vx0 = Math.floor(camU / 16), vy0 = Math.floor(camV / 16), vw = Math.ceil(W / (16 * Z)) + 1, vh = Math.ceil(H / (16 * Z)) + 1;
  renderLight(ctx, w, vx0, vy0, vw, vh, D * (1 - rain * 0.3), G.dcol.map(Math.round));
  // свечение
  if (typeof Lighting !== 'undefined') {
    const pl = Lighting.getPlayerLight(p);
    if (pl) em.push({ x: p.x - 0.5, y: p.y + 0.1, c: pl.c, r: pl.r, a: pl.a });
  }
  ctx.globalCompositeOperation = 'lighter';
  em.forEach(e => { const gl = glowSprite(e.c[0], e.c[1], e.c[2]); const r = e.r * 16; ctx.globalAlpha = e.a; ctx.drawImage(gl, (e.x + 0.5) * 16 - r, (e.y + 0.5) * 16 - r, r * 2, r * 2); });
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  // курсор
  if (!G.ui.anyOpen() && !p.dead && G.mode) { const tx = Math.floor(G.mx), ty = Math.floor(G.my); if (reachOK(tx, ty)) { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1; ctx.strokeRect(tx * 16 + 0.5, ty * 16 + 0.5, 15, 15); } else { ctx.strokeStyle = 'rgba(255,90,90,0.5)'; ctx.strokeRect(tx * 16 + 0.5, ty * 16 + 0.5, 15, 15); } }
  // тексты урона
  ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center';
  G.texts.forEach(t => { ctx.globalAlpha = clamp(t.t * 2, 0, 1); ctx.fillStyle = '#000'; ctx.fillText(t.txt, t.x * 16 + 1, t.y * 16 + 1); ctx.fillStyle = t.col; ctx.fillText(t.txt, t.x * 16, t.y * 16); }); ctx.globalAlpha = 1;
  // полоски здоровья
  G.enemies.forEach(e => { if (e.def.boss || e.hp >= e.maxhp) return; const bw = 14, bx = e.x * 16 - bw / 2, by = e.y * 16 - 5; ctx.fillStyle = '#300'; ctx.fillRect(bx, by, bw, 2); ctx.fillStyle = '#e33'; ctx.fillRect(bx, by, bw * clamp(e.hp / e.maxhp, 0, 1), 2); });
  // погода (экранное пространство)
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (typeof Effects !== 'undefined') Effects.drawAmbient(ctx, W, H, Z, p, w);
  drawWeather(ctx, W, H, Z, tb, camU, camV);
  if (typeof Lighting !== 'undefined') Lighting.drawAtmosphereOverlay(ctx, W, H, p, w);
}
function hexRGB(c) { if (c[0] === '#') { if (c.length === 4) return [parseInt(c[1] + c[1], 16), parseInt(c[2] + c[2], 16), parseInt(c[3] + c[3], 16)]; return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; } return [255, 255, 255]; }
function drawPlayer(ctx, p) {
  const pose = playerPose(), spr = playerFrame(p.look, pose), face = p.face;
  ctx.save(); const cx = Math.round(p.x * 16), by = Math.round((p.y + p.h) * 16);
  if (p.iframes > 0 && Math.floor(Render.time * 20) % 2 === 0 && !p.dead) ctx.globalAlpha = 0.55;
  ctx.translate(cx, by); if (face < 0) ctx.scale(-1, 1);
  const dead = pose === 'dead';
  ctx.drawImage(spr, -12, dead ? -20 : -22);
  // предмет в руке
  const s = p.inv[p.sel], it = s && ITEMS[s.id];
  if (it && !dead && (it.type === 'tool' || it.type === 'weapon' || it.type === 'staff' || it.type === 'block' || it.type === 'consume')) {
    const P = POSES[pose]; const a = P.aa, bob = P.bob; const hx = -12 + 12 + Math.sin(a) * 5 + 4 - 4 + 1, hy = -22 + 9 + bob + Math.cos(a) * 5 + 1;
    if (it.type === 'tool' || it.type === 'weapon' || it.type === 'staff') { ctx.save(); ctx.translate(hx, hy); ctx.rotate(Math.PI * 3 / 4 - a); ctx.drawImage(Sprites.icons[it.id], -3, -13); ctx.restore(); }
    else { ctx.drawImage(Sprites.icons[it.id], hx - 2, hy - 3, 8, 8); }
  }
  ctx.restore(); ctx.globalAlpha = 1;
}
function drawEnemy(ctx, e, em) {
  const fr = Sprites.enemy[e.type]; if (!fr) return; let spr;
  if (e.type === 'root') spr = fr[(e.phase === 2 ? 2 : 0) + ((e.jumping || Math.floor(e.anim * 3) & 1) ? 1 : 0)];
  else if (e.type === 'heart') spr = fr[(e.phase >= 3 ? 2 : 0) + ((Math.floor(Render.time * 3)) & 1)];
  else spr = fr[Math.floor(e.anim * (e.type === 'bat' ? 12 : 5)) % fr.length];
  const sw = spr.width, sh = spr.height, d = e.def;
  const cx = e.x * 16, cy = d.fly ? (e.y + e.h / 2) * 16 - sh / 2 : (e.y + e.h) * 16 - sh + (e.type === 'jumper' ? 1 : 0);
  ctx.save(); ctx.translate(cx, 0);
  if (e.face < 0 && e.type !== 'heart') ctx.scale(-1, 1);
  if (e.alpha !== undefined) ctx.globalAlpha = clamp(e.alpha, 0, 1);
  if (e.spawnT > 0 && e.type === 'root') { const rise = 1 - e.spawnT / 2.6; ctx.beginPath(); ctx.rect(-sw, e.y * 16, sw * 2, e.h * 16); ctx.clip(); ctx.drawImage(spr, -sw / 2, cy + (1 - rise) * sh); }
  else {
    if (e.type === 'sandworm') { ctx.restore(); ctx.save(); const sg = Sprites.enemy.sandseg[0]; e.trail.forEach((t, i) => { if (i % 2 === 1) ctx.drawImage(sg, t.x * 16 - 6, (t.y + e.h) * 16 - 12 + 1, 12 - (i >> 2), 12 - (i >> 2)); }); ctx.translate(cx, 0); if (e.face < 0) ctx.scale(-1, 1); }
    ctx.drawImage(spr, -sw / 2, cy);
    if (e.flash > 0) { ctx.globalAlpha = 0.65; ctx.drawImage(flashSprite(spr), -sw / 2, cy); }
  }
  ctx.restore(); ctx.globalAlpha = 1;
  if (e.type === 'heart') em.push({ x: e.x - 0.5, y: e.y + e.h / 2 - 0.5, c: e.phase >= 3 ? [255, 60, 120] : [120, 120, 255], r: 7, a: 0.45 * (e.alpha === undefined ? 1 : e.alpha) });
  else if (e.type === 'golem' || e.type === 'shard') em.push({ x: e.x - 0.5, y: e.y + e.h / 2 - 0.5, c: [130, 160, 255], r: 3, a: 0.35 });
  else if (e.type === 'salamander') em.push({ x: e.x - 0.5, y: e.y + e.h / 2 - 0.5, c: [255, 120, 40], r: 3, a: 0.4 });
  else if (e.type === 'parasite') em.push({ x: e.x - 0.5, y: e.y + e.h / 2 - 0.5, c: [110, 140, 255], r: 2.4, a: 0.3 });
  else if (e.type === 'ghost') em.push({ x: e.x - 0.5, y: e.y + e.h / 2 - 0.5, c: [160, 200, 255], r: 3, a: 0.25 * (e.alpha || 0) });
  else if (e.type === 'root' && e.phase === 2) em.push({ x: e.x - 0.5, y: e.y + 1, c: [255, 80, 40], r: 5, a: 0.3 });
}
function drawHazard(ctx, h) {
  const X = h.x * 16, Y = h.y * 16;
  if (h.t < 0) { ctx.fillStyle = `rgba(120,80,40,${0.4 + 0.4 * Math.sin(Render.time * 30)})`; ctx.fillRect(X - 8, Y - 1, 16, 2); return; }
  const grow = Math.min(1, h.t / 0.12), shrink = h.t > h.life - 0.2 ? (h.life - h.t) / 0.2 : 1, hh = h.h * 16 * grow * shrink;
  ctx.fillStyle = '#4a2e18'; ctx.beginPath(); ctx.moveTo(X - 8, Y); ctx.lineTo(X - 4, Y - hh * 0.6); ctx.lineTo(X, Y - hh); ctx.lineTo(X + 4, Y - hh * 0.6); ctx.lineTo(X + 8, Y); ctx.fill();
  ctx.fillStyle = '#6a4a2a'; ctx.fillRect(X - 2, Y - hh * 0.8, 2, hh * 0.8); ctx.fillStyle = '#3f9a40'; ctx.fillRect(X - 6, Y - hh * 0.5, 3, 2); ctx.fillRect(X + 3, Y - hh * 0.3, 3, 2);
}
function drawWeather(ctx, W, H, Z, biome, camU, camV) {
  const r = G.weather.rain, w = G.world, p = G.player; if (r < 0.02) { Snd.setRain(0); return; }
  const sx = clamp(Math.floor(p.x), 0, w.w - 1), exposed = p.y < w.sky[sx] + 3 || w.sky[sx] > p.y;
  const vis = exposed ? 1 : 0; G.rainVis = lerp(G.rainVis || 0, vis, 0.05); Snd.setRain(r * (0.25 + 0.75 * G.rainVis));
  const rv = r * G.rainVis; if (rv < 0.03) return;
  const snow = biome === 2, n = Math.floor(rv * 260 * (W * H / 2073600)) + 20;
  while (Render.rain.length < n) Render.rain.push({ x: Math.random(), y: Math.random(), s: 0.7 + Math.random() * 0.6 });
  Render.rain.length = Math.min(Render.rain.length, n); const dt = G.dtReal || 0.016;
  ctx.strokeStyle = 'rgba(170,200,255,0.55)'; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1, Z * 0.6);
  ctx.beginPath();
  for (const d of Render.rain) {
    d.y += dt * (snow ? 0.12 : 1.4) * d.s; d.x += dt * (snow ? Math.sin(Render.time + d.s * 6) * 0.03 : -0.18); if (d.y > 1) { d.y = -0.02; d.x = Math.random(); } if (d.x < 0) d.x += 1;
    const X = d.x * W, Y = d.y * H;
    if (snow) ctx.fillRect(X, Y, Z * 1.2, Z * 1.2); else { ctx.moveTo(X, Y); ctx.lineTo(X - 3 * Z * 0.5, Y + 10 * Z * d.s); }
  }
  if (!snow) ctx.stroke();
}
/* ===== сцена главного меню ===== */
const MenuScene = { t: 0, look: null };
function renderMenu(ctx, W, H, dt) {
  MenuScene.t += dt; const t = MenuScene.t; Render.time += dt;
  const Z = Math.max(2, Math.round(H / 270)), camX = 380 + t * 1.6;
  Render.bgBlend = [1, 0, 0];
  const time = 18.2 + Math.sin(t * 0.03) * 0.15;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  drawSky(ctx, W, H, time, camX, 70, Z, 0, 0);
  const groundY = Math.floor(H * 0.78 / (16 * Z)) * 16 * Z;
  ctx.setTransform(Z, 0, 0, Z, 0, 0); ctx.imageSmoothingEnabled = false;
  const camU = camX * 16 * 0.9, gy = groundY / Z, x0 = Math.floor(camU / 16) - 1, n = Math.ceil(W / (16 * Z)) + 3;
  for (let i = 0; i < n; i++) {
    const tx = x0 + i, X = tx * 16 - camU;
    ctx.drawImage(Sprites.tex[B.GRASS][(hash2(tx, 0, 3) * 4) | 0], X, gy);
    for (let k = 1; k < 8; k++) ctx.drawImage(Sprites.tex[k < 4 ? B.DIRT : B.STONE][(hash2(tx, k, 3) * 4) | 0], X, gy + k * 16);
    const hr = hash2(tx, 9, 11);
    if (hr < 0.14 && hash2(tx - 1, 9, 11) >= 0.14 && hash2(tx - 2, 9, 11) >= 0.14) { const th = 5 + (hash2(tx, 5, 5) * 5 | 0); for (let k = 1; k <= th; k++) ctx.drawImage(Sprites.tex[B.WOOD][0], X, gy - k * 16); for (let dy = -2; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) < 4) ctx.drawImage(Sprites.tex[B.LEAVES][(dx + dy + 8) & 3], X + dx * 16, gy - (th + dy) * 16); }
    else if (hr < 0.4) ctx.drawImage(Sprites.tex[hr < 0.25 ? B.TUFT : B.FLOWER][hr < 0.3 ? 0 : (tx & 3)], X, gy - 16);
  }
  // герой идёт
  const look = MenuScene.look || DEFAULT_LOOK, pose = 'walk' + (Math.floor(t * 9) % 4), spr = playerFrame(look, pose);
  ctx.drawImage(spr, Math.floor(W / Z * 0.36) - 12, gy - 22);
  const it = Sprites.icons[100]; const P = POSES[pose]; ctx.save(); ctx.translate(Math.floor(W / Z * 0.36) + Math.sin(P.aa) * 5 + 1, gy - 22 + 9 + P.bob + Math.cos(P.aa) * 5 + 1); ctx.rotate(Math.PI * 3 / 4 - P.aa); ctx.drawImage(it, -3, -13); ctx.restore();
  // закатный тон
  ctx.setTransform(1, 0, 0, 1, 0, 0); const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(20,10,40,0.25)'); gr.addColorStop(0.7, 'rgba(255,120,60,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0.45)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  // светлячки
  for (let i = 0; i < 24; i++) { const fx = (hash2(i, 1, 9) * W + Math.sin(t * 0.5 + i) * 30 + t * 6 * (i % 3 - 1)) % W, fy = H * (0.45 + hash2(i, 2, 9) * 0.3) + Math.sin(t + i * 2) * 14; ctx.fillStyle = `rgba(255,240,150,${0.4 + 0.4 * Math.sin(t * 3 + i)})`; ctx.fillRect((fx + W) % W, fy, Z, Z); }
}
const DEFAULT_LOOK = { skin: [236, 188, 150], hair: [90, 55, 30], shirt: [60, 120, 200], pants: [70, 60, 110], style: 0 };
/* ===== логотип ===== */
const FONT5 = {
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'], E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'], T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'], B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'], U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  N: ['10001', '11001', '10101', '10101', '10011', '10001', '10001']
};
function makeLogo() {
  const txt = 'DEPTHBOUND', s = 6, c = mkCanvas((txt.length * 6 + 2) * s, 12 * s), g = c.getContext('2d');
  const draw = (ox, oy, col) => { g.fillStyle = col; for (let i = 0; i < txt.length; i++) FONT5[txt[i]].forEach((row, y) => { for (let x = 0; x < 5; x++) if (row[x] === '1') g.fillRect((ox + i * 6 + x + 1) * s, (oy + y + 1) * s, s, s); }); };
  draw(0, 2, '#1a0f2e'); draw(1, 1, '#1a0f2e'); draw(1, 2, '#1a0f2e'); draw(0, 1, '#1a0f2e'); draw(1, 3, '#1a0f2e');
  draw(0, 1.5, '#3a1f6e'); // тень
  g.save(); const gr = g.createLinearGradient(0, 0, 0, 10 * s); gr.addColorStop(0, '#ffe9a0'); gr.addColorStop(0.45, '#ff9a4a'); gr.addColorStop(0.5, '#8ab4ff'); gr.addColorStop(1, '#5a3aff');
  g.fillStyle = gr; for (let i = 0; i < txt.length; i++) FONT5[txt[i]].forEach((row, y) => { for (let x = 0; x < 5; x++) if (row[x] === '1') g.fillRect((i * 6 + x + 1) * s, (y + 1) * s, s, s); });
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,255,255,0.25)'; for (let i = 0; i < txt.length; i++) FONT5[txt[i]].forEach((row, y) => { for (let x = 0; x < 5; x++) if (row[x] === '1' && y === 0) g.fillRect((i * 6 + x + 1) * s, (y + 1) * s, s, 2); }); g.restore();
  return c;
}
