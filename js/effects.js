/* DEPTHBOUND — пул частиц, искры, осколки, кольца удара и подземные споры */
'use strict';

const Effects = {
  MAX_PARTS: 450,
  pool: [],
  rings: [],
  ambient: [],
  ambientInit: false,
  quality: 1.0,

  init() {
    if (this.pool.length === 0) {
      for (let i = 0; i < this.MAX_PARTS; i++) {
        this.pool.push({
          alive: false, x: 0, y: 0, vx: 0, vy: 0,
          life: 0, max: 1, col: '#fff', size: 2, grav: 20, glow: false, drag: 0.98
        });
      }
    }
    if (!this.ambientInit) {
      this.ambientInit = true;
      for (let i = 0; i < 42; i++) {
        this.ambient.push({
          x: Math.random(), y: Math.random(),
          vx: (Math.random() - 0.5) * 0.025,
          vy: (Math.random() - 0.5) * 0.02,
          phase: Math.random() * 6.28,
          s: 1 + Math.random() * 1.5
        });
      }
    }
  },

  spawn(x, y, vx, vy, life, col, size, grav, glow) {
    if (this.quality < 0.6 && Math.random() > this.quality) return;
    for (let i = 0; i < this.MAX_PARTS; i++) {
      const p = this.pool[i];
      if (!p.alive) {
        p.alive = true;
        p.x = x; p.y = y; p.vx = vx; p.vy = vy;
        p.life = life; p.max = life;
        p.col = col || '#fff';
        p.size = size || 2;
        p.grav = grav === undefined ? 20 : grav;
        p.glow = !!glow;
        p.drag = glow ? 0.96 : 0.985;
        return;
      }
    }
  },

  ring(x, y, col, maxR, life) {
    if (this.rings.length > 24) this.rings.shift();
    this.rings.push({ x, y, col: col || '#fff', r: 0.15, maxR: maxR || 1.6, life: life || 0.25, max: life || 0.25 });
  },

  mineSparks(tx, ty, id, wallMode) {
    const cx = tx + 0.5, cy = ty + 0.5;
    const isOre = !wallMode && typeof ORE !== 'undefined' && ORE[id];
    const baseCol = wallMode ? '#666' : blockColor(id);
    const n = isOre ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.28), s = rnd(1.5, 4.8);
      const spark = isOre && i < 2;
      this.spawn(
        cx + rnd(-0.25, 0.25), cy + rnd(-0.25, 0.25),
        Math.cos(a) * s, Math.sin(a) * s - 1.5,
        rnd(0.2, 0.45),
        spark ? '#fff2a0' : baseCol,
        spark ? 1.5 : rndi(1, 3),
        spark ? 14 : 22,
        spark
      );
    }
  },

  blockBreak(tx, ty, id) {
    const cx = tx + 0.5, cy = ty + 0.5;
    const b = BLOCKS[id];
    const col = blockColor(id);
    const isCrystal = id === B.CRYSTAL || id === B.ETHER || id === B.CRYSTALDECO;
    const count = b && b.instant ? 5 : 12;
    for (let i = 0; i < count; i++) {
      const a = rnd(0, 6.28), s = rnd(1.5, 6.5);
      this.spawn(
        cx + rnd(-0.3, 0.3), cy + rnd(-0.3, 0.3),
        Math.cos(a) * s, Math.sin(a) * s - 2.4,
        rnd(0.3, 0.75),
        isCrystal && i % 2 === 0 ? '#c8f4ff' : col,
        rndi(1, 3),
        isCrystal ? 12 : 24,
        isCrystal
      );
    }
    if (b && b.h >= 3) {
      this.ring(cx, cy, isCrystal ? '#80e8ff' : '#d8d0c0', 0.9, 0.18);
      shake(0.05);
    }
  },

  hitFlash(x, y, col, heavy) {
    const n = heavy ? 12 : 6;
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.28), s = rnd(2, heavy ? 8 : 5);
      this.spawn(x, y, Math.cos(a) * s, Math.sin(a) * s - 1.5, rnd(0.2, 0.5), col || '#ff8080', heavy ? 2.5 : 1.8, 16, true);
    }
    this.ring(x, y, col || '#fff', heavy ? 2.0 : 1.1, 0.2);
  },

  update(dt) {
    if (G.fps > 0) {
      if (G.fps < 42) this.quality = Math.max(0.4, this.quality - dt * 0.5);
      else if (G.fps > 54) this.quality = Math.min(1.0, this.quality + dt * 0.3);
    }

    for (let i = 0; i < this.MAX_PARTS; i++) {
      const p = this.pool[i];
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; continue; }
      p.vx *= p.drag;
      p.vy += p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) { this.rings.splice(i, 1); continue; }
      r.r = lerp(r.maxR, 0.15, r.life / r.max);
    }

    for (let i = 0; i < this.ambient.length; i++) {
      const a = this.ambient[i];
      a.x += (a.vx + Math.sin(Render.time * 0.8 + a.phase) * 0.006) * dt;
      a.y += a.vy * dt;
      if (a.x < 0) a.x += 1; if (a.x > 1) a.x -= 1;
      if (a.y < 0) a.y += 1; if (a.y > 1) a.y -= 1;
    }
  },

  drawWorld(ctx) {
    for (let i = 0; i < this.MAX_PARTS; i++) {
      const p = this.pool[i];
      if (!p.alive) continue;
      const a = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.col;
      const sz = p.size * (0.5 + 0.5 * a);
      ctx.fillRect(p.x * 16 - sz * 0.5, p.y * 16 - sz * 0.5, sz, sz);
    }

    if (this.rings.length > 0) {
      ctx.lineWidth = 1.2;
      for (let i = 0; i < this.rings.length; i++) {
        const r = this.rings[i];
        ctx.globalAlpha = clamp(r.life / r.max, 0, 1) * 0.7;
        ctx.strokeStyle = r.col;
        ctx.beginPath();
        ctx.arc(r.x * 16, r.y * 16, r.r * 16, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  },

  drawAmbient(ctx, W, H, Z, p, w) {
    if (!p || !w) return;
    const sx = clamp(Math.floor(p.x), 0, w.w - 1);
    const depth = p.y - w.surf[sx];
    const bm = w.biomeAt(sx, Math.floor(p.y));
    const underground = depth > 5;
    if (!underground && !G.isNight) return;

    let col = 'rgba(255, 240, 145,';
    let rise = 0;
    if (bm === 'mush') col = 'rgba(130, 175, 255,';
    else if (bm === 'crystal') col = 'rgba(110, 245, 255,';
    else if (bm === 'volcano') { col = 'rgba(255, 130, 45,'; rise = -0.04; }
    else if (underground) col = 'rgba(180, 200, 255,';

    const count = Math.floor(this.ambient.length * this.quality);
    for (let i = 0; i < count; i++) {
      const a = this.ambient[i];
      if (rise) { a.y += rise * (G.dtReal || 0.016); if (a.y < 0) a.y += 1; }
      const flicker = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(Render.time * 2.5 + a.phase));
      ctx.fillStyle = col + flicker.toFixed(2) + ')';
      const sz = Math.max(1.5, a.s * Z * 0.45);
      ctx.fillRect(a.x * W, a.y * H, sz, sz);
    }
  }
};
