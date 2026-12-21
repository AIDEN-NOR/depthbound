/* DEPTHBOUND — динамическое освещение, параллакс пещер и атмосферный туман глубины */
'use strict';

const Lighting = {
  caveLayers: null,
  vignetteCv: null,
  vignetteW: 0,
  vignetteH: 0,

  init() {
    this.caveLayers = [
      this._makeCaveSilhouette(1024, 240, 101, [18, 16, 30], 0.55),
      this._makeCaveSilhouette(1024, 240, 202, [11, 10, 20], 0.8)
    ];
  },

  _makeCaveSilhouette(W, H, seed, col, density) {
    const c = mkCanvas(W, H), g = c.getContext('2d'), rng = mulberry(seed);
    g.fillStyle = css(col, 0);
    for (let x = 0; x < W; x += 12 + (rng() * 18 | 0)) {
      if (rng() > density) continue;
      const w = 10 + (rng() * 24 | 0);
      const topH = 26 + (rng() * 75 | 0);
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + w, 0);
      g.lineTo(x + w * 0.5, topH);
      g.closePath();
      g.fill();

      if (rng() < 0.7) {
        const botH = 24 + (rng() * 68 | 0);
        g.beginPath();
        g.moveTo(x - 4, H);
        g.lineTo(x + w + 6, H);
        g.lineTo(x + w * 0.5, H - botH);
        g.closePath();
        g.fill();
      }
    }
    g.fillStyle = css(col, -6);
    for (let i = 0; i < 6; i++) {
      const px = (rng() * W) | 0, pw = 18 + (rng() * 26 | 0);
      g.fillRect(px, 0, pw, H);
    }
    return c;
  },

  getPlayerLight(p) {
    if (!p || p.dead) return null;
    const s = p.inv[p.sel];
    const id = s ? s.id : 0;
    if (id === B.TORCH) return { r: 6.2, intensity: 0.96, c: [255, 175, 78], a: 0.58 + Math.sin(Render.time * 12) * 0.06 };
    if (id === B.LAMP) return { r: 7.0, intensity: 1.0, c: [255, 232, 155], a: 0.55 };
    if (id === I.STAFF || id === B.CRYSTAL || id === B.CRYSTALDECO) return { r: 5.5, intensity: 0.85, c: [125, 165, 255], a: 0.48 };
    if (id === B.ETHER || id === I.ABYSS_BLADE) return { r: 5.8, intensity: 0.88, c: [110, 255, 225], a: 0.48 };
    if (id === I.ROOT_BLADE) return { r: 4.5, intensity: 0.72, c: [110, 240, 130], a: 0.36 };
    return { r: 3.8, intensity: 0.52, c: [170, 195, 245], a: 0.22 };
  },

  injectDynamicLights(L, LW, LH, rx, ry, p) {
    const stamp = (wx, wy, val, rad) => {
      const cx = Math.floor(wx) - rx, cy = Math.floor(wy) - ry;
      const rr = Math.ceil(rad);
      for (let dy = -rr; dy <= rr; dy++) {
        const j = cy + dy;
        if (j < 0 || j >= LH) continue;
        for (let dx = -rr; dx <= rr; dx++) {
          const i = cx + dx;
          if (i < 0 || i >= LW) continue;
          const dist = Math.hypot(dx, dy);
          if (dist > rad) continue;
          const v = val * (1 - dist / (rad + 0.5));
          const k = j * LW + i;
          if (v > L[k]) L[k] = v;
        }
      }
    };

    const pl = this.getPlayerLight(p);
    if (pl) stamp(p.x, p.y + 0.6, pl.intensity, pl.r * 0.55);

    if (G.projs) {
      for (let i = 0; i < G.projs.length; i++) {
        const q = G.projs[i];
        stamp(q.x, q.y, 0.82, 2.2);
      }
    }
    if (G.boss && !G.boss.dead) {
      stamp(G.boss.x, G.boss.y + G.boss.h * 0.5, 0.9, 5.0);
    }
  },

  drawUndergroundParallax(ctx, W, H, camU, camV, Z, p, w) {
    if (!this.caveLayers || !p || !w) return;
    const sx = clamp(Math.floor(p.x), 0, w.w - 1);
    const depth = p.y - w.surf[sx];
    const alpha = clamp((depth - 4) / 18, 0, 1);
    if (alpha <= 0.01) return;

    const bm = w.biomeAt(sx, Math.floor(p.y));
    const bgCol = bm === 'mush' ? '#0e0a26' : bm === 'crystal' ? '#080e28' : bm === 'volcano' ? '#240906' : '#090912';
    ctx.save();
    ctx.globalAlpha = alpha * 0.92;
    ctx.fillStyle = bgCol;
    ctx.fillRect(0, 0, W, H);

    const speeds = [0.12, 0.28];
    for (let li = 0; li < this.caveLayers.length; li++) {
      const img = this.caveLayers[li];
      const iw = img.width * Z * 0.75, ih = Math.max(H, img.height * Z * 0.85);
      let ox = -((camU * speeds[li] * Z) % iw);
      if (ox > 0) ox -= iw;
      const oy = -((camV * speeds[li] * 0.4 * Z) % (ih * 0.35));
      ctx.globalAlpha = alpha * (li === 0 ? 0.5 : 0.7);
      for (let x = ox; x < W; x += iw) {
        ctx.drawImage(img, x, oy, iw, ih);
      }
    }
    ctx.restore();
  },

  drawAtmosphereOverlay(ctx, W, H, p, w) {
    if (!p || !w) return;
    const sx = clamp(Math.floor(p.x), 0, w.w - 1);
    const depth = Math.max(0, p.y - w.surf[sx]);
    const bm = w.biomeAt(sx, Math.floor(p.y));
    const depthFactor = clamp(depth / 110, 0, 1);

    if (depthFactor > 0.08) {
      const fogCol =
        bm === 'mush' ? 'rgba(65, 45, 165,' :
        bm === 'crystal' ? 'rgba(45, 115, 220,' :
        bm === 'volcano' ? 'rgba(210, 55, 20,' :
        'rgba(18, 24, 52,';
      const gr = ctx.createLinearGradient(0, H * 0.55, 0, H);
      gr.addColorStop(0, fogCol + '0)');
      gr.addColorStop(1, fogCol + (0.14 + depthFactor * 0.16).toFixed(3) + ')');
      ctx.fillStyle = gr;
      ctx.fillRect(0, H * 0.55, W, H * 0.45);
    }

    if (this.vignetteW !== W || this.vignetteH !== H || !this.vignetteCv) {
      this.vignetteW = W;
      this.vignetteH = H;
      const vc = mkCanvas(W, H), vg = vc.getContext('2d');
      const rg = vg.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.32, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.56);
      rg.addColorStop(0, 'rgba(0,0,0,0)');
      rg.addColorStop(1, 'rgba(4,4,14,0.75)');
      vg.fillStyle = rg;
      vg.fillRect(0, 0, W, H);
      this.vignetteCv = vc;
    }
    ctx.globalAlpha = 0.22 + depthFactor * 0.42;
    ctx.drawImage(this.vignetteCv, 0, 0);
    ctx.globalAlpha = 1;

    const hpRatio = p.hp / Math.max(1, p.maxHp);
    if (!p.dead && hpRatio < 0.3) {
      const pulse = (0.3 - hpRatio) / 0.3 * (0.2 + 0.15 * Math.sin(Render.time * 7));
      const rg = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.35, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.55);
      rg.addColorStop(0, 'rgba(220,20,40,0)');
      rg.addColorStop(1, `rgba(220,20,40,${pulse.toFixed(3)})`);
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);
    }
  }
};
