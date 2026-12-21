/* DEPTHBOUND — Terraria Core Expansion:
 * 1. Авто-тайлинг блоков (контуры + скругления + висячие корни/сталактиты)
 * 2. Крюк-кошка (Q), аксессуары, двойной прыжок
 * 3. Бомбы / Динамит и Огненные стрелы
 * 4. Кислород под водой (O2)
 * 5. Дуга взмаха меча
 * 6. Монеты и NPC Торговец (магазин)
 */
'use strict';

const Expansion = {
  hook: null,
  bombs: [],
  merchant: null,
  shopOpen: false,

  SHOP_ITEMS: [
    { id: 193, n: 5, price: 25 },
    { id: 194, n: 2, price: 55 },
    { id: 192, n: 25, price: 20 },
    { id: 17, n: 20, price: 15 },
    { id: 151, n: 2, price: 35 },
    { id: 152, n: 2, price: 30 },
    { id: 200, n: 1, price: 90 },
    { id: 201, n: 1, price: 120 },
    { id: 202, n: 1, price: 110 },
    { id: 203, n: 1, price: 140 },
    { id: 212, n: 1, price: 80 }
  ],

  reset() {
    this.hook = null;
    this.bombs = [];
    this.shopOpen = false;
    this.initMerchant();
  },

  hasAccessory(id) {
    const p = G.player;
    if (!p) return false;
    for (let i = 3; i < 5; i++) {
      if (p.equip[i] && p.equip[i].id === id) return true;
    }
    // Крюк-кошка работает также прямо из инвентаря
    if (id === I.HOOK) {
      for (const s of p.inv) if (s && s.id === id) return true;
    }
    return false;
  },

  /* ===== 1. АВТО-ТАЙЛИНГ ===== */
  drawAutoTileEdges(ctx, w, x, y, X, Y, f) {
    const b = BLOCKS[f];
    if (!b || !b.solid || b.glass || b.door) return;
    const up = SOLID[w.get(x, y - 1)];
    const dn = SOLID[w.get(x, y + 1)];
    const lt = SOLID[w.get(x - 1, y)];
    const rt = SOLID[w.get(x + 1, y)];

    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    if (!up) ctx.fillRect(X, Y, 16, 1);
    if (!dn) ctx.fillRect(X, Y + 15, 16, 1);
    if (!lt) ctx.fillRect(X, Y, 1, 16);
    if (!rt) ctx.fillRect(X + 15, Y, 1, 16);

    // Скругленные внешние углы (подрезаем 1px угол мягким фоном)
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    if (!up && !lt) ctx.fillRect(X, Y, 1, 1);
    if (!up && !rt) ctx.fillRect(X + 15, Y, 1, 1);
    if (!dn && !lt) ctx.fillRect(X, Y + 15, 1, 1);
    if (!dn && !rt) ctx.fillRect(X + 15, Y + 15, 1, 1);

    // Подсветка верхней кромки блока на свету
    if (!up) {
      ctx.fillStyle = f === B.GRASS ? 'rgba(170,255,120,0.28)' : 'rgba(255,255,255,0.14)';
      ctx.fillRect(X + 1, Y + 1, 14, 1);
    }

    // Висячие корни / сталактиты под потолком пещер
    if (!dn && (f === B.STONE || f === B.DIRT || f === B.BASALT) && y > w.surf[x] + 5) {
      const h = hash2(x, y, 17);
      if (h < 0.14) {
        const len = 3 + ((h * 50) | 0) % 5;
        ctx.fillStyle = f === B.DIRT ? '#5a3d24' : '#4a4c5c';
        ctx.fillRect(X + 6, Y + 16, 3, Math.max(2, len - 2));
        ctx.fillRect(X + 7, Y + 16, 1, len);
      }
    }
  },

  /* ===== 2. КРЮК-КОШКА (Q) ===== */
  fireHook() {
    const p = G.player;
    if (!p || p.dead || G.state !== 'play' || G.ui.anyOpen()) return;
    if (!this.hasAccessory(I.HOOK) && G.mode !== 'creative') {
      toast('Нужен Крюк-кошка (купите у Торговца или скрафтите на верстаке)');
      return;
    }
    if (this.hook) { this.hook = null; return; }
    const sx = p.x, sy = p.y + 0.5;
    const ang = Math.atan2(G.my - sy, G.mx - sx);
    this.hook = {
      x: sx, y: sy,
      vx: Math.cos(ang) * 34, vy: Math.sin(ang) * 34,
      latched: false, life: 0.55
    };
    Snd.sfx('swing');
  },

  updateHook(dt) {
    const h = this.hook, p = G.player, w = G.world;
    if (!h || !p || p.dead) { this.hook = null; return; }

    if (!h.latched) {
      h.life -= dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      if (h.life <= 0 || Math.hypot(h.x - p.x, h.y - p.y) > 16) {
        this.hook = null;
        return;
      }
      const tid = w.get(Math.floor(h.x), Math.floor(h.y));
      if (SOLID[tid]) {
        h.latched = true;
        Snd.sfx('mine');
        if (typeof Effects !== 'undefined') Effects.mineSparks(Math.floor(h.x), Math.floor(h.y), tid, false);
      }
    } else {
      const dx = h.x - p.x, dy = h.y - (p.y + 0.5);
      const dist = Math.hypot(dx, dy);
      if (dist < 1.1 || dist > 20 || !SOLID[w.get(Math.floor(h.x), Math.floor(h.y))]) {
        p.vx *= 0.4; p.vy = Math.min(p.vy, -2);
        this.hook = null;
        return;
      }
      const pull = 22;
      p.vx = (dx / dist) * pull;
      p.vy = (dy / dist) * pull;
      p.landVy = 0; // гасит урон от падения
      p.airJumps = 1;
    }
  },

  drawHook(ctx) {
    const h = this.hook, p = G.player;
    if (!h || !p) return;
    const x1 = p.x * 16, y1 = (p.y + 0.6) * 16;
    const x2 = h.x * 16, y2 = h.y * 16;
    ctx.strokeStyle = '#9aa8c4';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.fillStyle = '#e0ecff';
    ctx.fillRect(x2 - 2, y2 - 2, 4, 4);
  },

  /* ===== 3. БОМБЫ И ДИНАМИТ ===== */
  throwBomb(it) {
    const p = G.player;
    const ang = Math.atan2(G.my - (p.y + 0.5), G.mx - p.x);
    this.bombs.push({
      x: p.x, y: p.y + 0.5,
      vx: Math.cos(ang) * 14 + p.vx * 0.35,
      vy: Math.sin(ang) * 14 - 3,
      fuse: it.id === I.DYNAMITE ? 2.4 : 1.9,
      radius: it.radius || 3,
      dmg: it.dmg || 45,
      dyn: it.id === I.DYNAMITE
    });
    Snd.sfx('swing');
  },

  updateBombs(dt) {
    const w = G.world;
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.fuse -= dt;
      b.vy = Math.min(b.vy + GRAV * 0.7 * dt, 24);
      const nx = b.x + b.vx * dt;
      if (SOLID[w.get(Math.floor(nx), Math.floor(b.y))]) b.vx *= -0.45; else b.x = nx;
      const ny = b.y + b.vy * dt;
      if (SOLID[w.get(Math.floor(b.x), Math.floor(ny + 0.25))]) { b.vy *= -0.35; b.vx *= 0.75; } else b.y = ny;

      if (Math.random() < 0.6 && typeof Effects !== 'undefined') {
        Effects.spawn(b.x, b.y - 0.2, rnd(-1.5, 1.5), rnd(-3, -1), 0.25, '#ffd24a', 1.8, 10, true);
      }

      if (b.fuse <= 0) {
        this.explode(b);
        this.bombs.splice(i, 1);
      }
    }
  },

  explode(b) {
    const w = G.world, cx = Math.floor(b.x), cy = Math.floor(b.y), r = b.radius;
    Snd.sfx('boom');
    shake(b.dyn ? 0.65 : 0.38);
    if (typeof Effects !== 'undefined') {
      Effects.ring(b.x, b.y, '#ff9a3a', r + 1.2, 0.32);
      Effects.hitFlash(b.x, b.y, '#ffae3a', true);
    }
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r + 0.5) continue;
        const tx = cx + dx, ty = cy + dy;
        if (tx <= 1 || ty <= 1 || tx >= w.w - 2 || ty >= w.h - 2) continue;
        const id = w.get(tx, ty), bl = BLOCKS[id];
        if (!bl || id === 0 || bl.liq || bl.altar || bl.chest || id === B.OBSIDIAN) continue;
        breakBlock(tx, ty);
      }
    }
    // Урон врагам в радиусе взрыва
    for (const e of G.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - b.x, e.y - b.y);
      if (d <= r + 1.5) hurtEnemy(e, b.dmg, (e.x - b.x) * 4, -6);
    }
  },

  drawBombs(ctx) {
    for (const b of this.bombs) {
      const ic = Sprites.icons[b.dyn ? I.DYNAMITE : I.BOMB];
      if (ic) ctx.drawImage(ic, b.x * 16 - 6, b.y * 16 - 6, 12, 12);
    }
  },

  /* ===== 4. КИСЛОРОД ПОД ВОДОЙ ===== */
  updateOxygen(dt) {
    const p = G.player, w = G.world;
    if (!p || !w || p.dead) return;
    if (p.oxygen === undefined) p.oxygen = 100;
    const headInWater = w.get(Math.floor(p.x), Math.floor(p.y + 0.2)) === B.WATER;
    if (headInWater && G.mode !== 'creative') {
      p.oxygen = Math.max(0, p.oxygen - dt * 10);
      if (p.oxygen <= 0) {
        p.drownT = (p.drownT || 0) - dt;
        if (p.drownT <= 0) { p.drownT = 0.8; hurtPlayer(8, p.x, true); }
      }
    } else {
      p.oxygen = Math.min(100, p.oxygen + dt * 35);
    }
  },

  /* ===== 5. ДУГА ВЗМАХА МЕЧА ===== */
  drawSwordArc(ctx, p) {
    if (!p || p.dead || p.useKind !== 'attack' || p.useT <= 0) return;
    const s = p.inv[p.sel], it = s && ITEMS[s.id];
    if (!it || it.type !== 'weapon') return;
    const dur = p.useDur || 0.3;
    const prog = 1 - clamp(p.useT / dur, 0, 1);
    const col = it.id === I.ABYSS_BLADE ? 'rgba(190,110,255,' : it.id === I.ROOT_BLADE ? 'rgba(100,240,120,' : 'rgba(255,235,175,';
    ctx.save();
    ctx.translate(p.x * 16, (p.y + 0.7) * 16);
    if (p.face < 0) ctx.scale(-1, 1);
    ctx.strokeStyle = col + (0.75 * (1 - prog)).toFixed(2) + ')';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(4, 0, 18, -1.2 + prog * 1.4, -0.2 + prog * 1.8);
    ctx.stroke();
    ctx.restore();
  },

  /* ===== 6. NPC ТОРГОВЕЦ И МОНЕТЫ ===== */
  initMerchant() {
    if (!G.world) return;
    const sp = G.world.spawn;
    const mx = clamp(sp.x + 5, 5, G.world.w - 6);
    const my = G.world.surf[mx] - 1.5;
    this.merchant = { x: mx, y: my, w: 0.6, h: 1.4, vx: 0, vy: 0, face: -1, homeX: mx, waitT: 2, anim: 0 };
  },

  updateMerchant(dt) {
    const m = this.merchant;
    if (!m || !G.world) return;
    m.anim += dt;
    m.waitT -= dt;
    if (m.waitT <= 0) {
      m.waitT = rnd(2, 5);
      const dx = m.homeX - m.x;
      if (Math.abs(dx) > 6) m.vx = Math.sign(dx) * 1.8;
      else m.vx = Math.random() < 0.5 ? 0 : (Math.random() < 0.5 ? -1.4 : 1.4);
      if (m.vx) m.face = Math.sign(m.vx);
    }
    m.vy = Math.min(m.vy + GRAV * dt, MAXFALL);
    moveBox(m, dt);
  },

  drawMerchant(ctx) {
    const m = this.merchant, p = G.player;
    if (!m || !p) return;
    const look = { skin: [240, 200, 165], hair: [220, 220, 235], shirt: [155, 65, 195], pants: [60, 48, 88], style: 2 };
    const pose = Math.abs(m.vx) > 0.2 ? 'walk' + (Math.floor(m.anim * 6) % 4) : 'idle0';
    const spr = playerFrame(look, pose);
    ctx.save();
    ctx.translate(Math.round(m.x * 16), Math.round((m.y + m.h) * 16));
    if (m.face < 0) ctx.scale(-1, 1);
    ctx.drawImage(spr, -12, -22);
    ctx.restore();

    if (Math.hypot(p.x - m.x, p.y - m.y) < 5.5) {
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText('Торговец [ПКМ]', m.x * 16 + 1, m.y * 16 - 5);
      ctx.fillStyle = '#ffd36a';
      ctx.fillText('Торговец [ПКМ]', m.x * 16, m.y * 16 - 6);
    }
  },

  tryTalkMerchant(tx, ty) {
    const m = this.merchant, p = G.player;
    if (!m || !p) return false;
    if (Math.hypot(tx + 0.5 - m.x, ty + 0.5 - (m.y + 0.7)) < 2.2 && Math.hypot(p.x - m.x, p.y - m.y) < 6.5) {
      this.openShop();
      return true;
    }
    return false;
  },

  openShop() {
    UI.closeAll();
    this.shopOpen = true;
    const coins = G.player.coins || 0;
    const rows = this.SHOP_ITEMS.map((o, idx) => {
      const it = ITEMS[o.id];
      const ok = G.mode === 'creative' || coins >= o.price;
      return `<div class="wl">
        <div class="slot" style="cursor:default"><img src="${Sprites.iconURL[o.id]}">${o.n > 1 ? `<span class="cnt">${o.n}</span>` : ''}</div>
        <div class="nm"><b>${it.n}</b><small>${it.desc || ''}</small></div>
        <div class="btn sm ${ok ? '' : 'dis'}" data-buy="${idx}">${o.price} 🪙</div>
      </div>`;
    }).join('');
    UI.setScreen(
      `<div class="box" style="width:580px">
        <h2>Лавка торговца <span style="float:right;color:#ffd36a;font-size:16px">Монеты: ${coins} 🪙</span></h2>
        ${rows}
        <div style="margin-top:12px">${UI.btn('Закрыть', 'closeshop')}</div>
      </div>`,
      'dim'
    );
    Snd.sfx('click');
  },

  buy(idx) {
    const o = this.SHOP_ITEMS[idx], p = G.player;
    if (!o || !p) return;
    p.coins = p.coins || 0;
    if (G.mode !== 'creative' && p.coins < o.price) { Snd.sfx('hurt'); return; }
    if (G.mode !== 'creative') p.coins -= o.price;
    const left = addItem(o.id, o.n);
    if (left > 0) dropItem(p.x, p.y, o.id, left);
    Snd.sfx('pickup');
    toast('Куплено: ' + ITEMS[o.id].n + (o.n > 1 ? ' ×' + o.n : ''));
    this.openShop();
  }
};
