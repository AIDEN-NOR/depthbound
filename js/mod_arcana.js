/* DEPTHBOUND MOD 1: ARCANA (в стиле Thaumcraft)
 * - 5 аспектов (Ignis, Aqua, Terra, Ordo, Perditio), получаемых при добыче и в бою
 * - Магический Тигель (ПКМ): алхимия и исследования без лишней рутины
 * - Жезл молний (цепная молния) и Жезл копателя (магический луч добычи)
 */
'use strict';

const ModArcana = {
  bolts: [],
  beams: [],

  enabled() {
    return Settings.v.modArcana !== false;
  },

  ensureAspects() {
    const p = G.player;
    if (!p) return null;
    if (!p.aspects) p.aspects = { ignis: 4, aqua: 4, terra: 6, ordo: 4, perditio: 4 };
    return p.aspects;
  },

  gain(kind, amount) {
    if (!this.enabled()) return;
    const a = this.ensureAspects();
    if (!a) return;
    a[kind] = (a[kind] || 0) + (amount || 1);
  },

  onBlockBreak(id) {
    if (!this.enabled()) return;
    if (id === B.COAL || id === B.LAVA || id === B.BASALT) this.gain('ignis', 1);
    else if (id === B.ICE || id === B.SNOW) this.gain('aqua', 1);
    else if (id === B.CRYSTAL || id === B.ETHER || id === B.GOLD) this.gain('ordo', 2);
    else if (id === B.OBSIDIAN) this.gain('perditio', 2);
    else if (id === B.STONE || id === B.IRON || id === B.COPPER) { if (Math.random() < 0.35) this.gain('terra', 1); }
  },

  onEnemyKill(e) {
    if (!this.enabled()) return;
    this.gain('perditio', e.def.boss ? 12 : 1);
    if (e.type === 'salamander') this.gain('ignis', 3);
    if (e.type === 'golem' || e.type === 'heart') this.gain('ordo', 4);
  },

  ALCHEMY: [
    { out: 210, n: 1, name: 'Жезл молний', cost: { ignis: 6, ordo: 6, perditio: 4 } },
    { out: 211, n: 1, name: 'Жезл копателя', cost: { terra: 10, ordo: 6 } },
    { out: 123, n: 3, name: 'Трансмутация: 3 Золотых слитка', cost: { terra: 6, ignis: 4, ordo: 4 } },
    { out: 124, n: 2, name: 'Трансмутация: 2 Эфиритовых слитка', cost: { ordo: 8, perditio: 8, aqua: 4 } },
    { out: 151, n: 3, name: 'Эликсир жизни ×3', cost: { aqua: 4, terra: 4 } }
  ],

  openCrucible() {
    if (!this.enabled()) { toast('Мод Arcana выключен в настройках'); return; }
    UI.closeAll();
    const a = this.ensureAspects();
    const badges = `🔥 Ignis: <b>${a.ignis}</b> • 💧 Aqua: <b>${a.aqua}</b> • 🪨 Terra: <b>${a.terra}</b> • ✨ Ordo: <b>${a.ordo}</b> • 🌑 Perditio: <b>${a.perditio}</b>`;
    const rows = this.ALCHEMY.map((r, idx) => {
      const ok = G.mode === 'creative' || Object.entries(r.cost).every(([k, v]) => (a[k] || 0) >= v);
      const costStr = Object.entries(r.cost).map(([k, v]) => `${k}: ${v}`).join(', ');
      return `<div class="wl">
        <div class="slot" style="cursor:default"><img src="${Sprites.iconURL[r.out]}">${r.n > 1 ? `<span class="cnt">${r.n}</span>` : ''}</div>
        <div class="nm"><b>${r.name}</b><small>Аспекты: ${costStr}</small></div>
        <div class="btn sm ${ok ? '' : 'dis'}" data-arcana="${idx}">Синтез</div>
      </div>`;
    }).join('');
    UI.setScreen(
      `<div class="box" style="width:620px">
        <h2>Магический тигель (Arcana)</h2>
        <div style="margin-bottom:10px;padding:8px 10px;background:#120c20;border:1px solid #5a4aa8;font-size:13px">${badges}</div>
        ${rows}
        <div style="margin-top:10px">${UI.btn('Закрыть', 'closeshop')}</div>
      </div>`,
      'dim'
    );
    Snd.sfx('click');
  },

  craftAlchemy(idx) {
    const r = this.ALCHEMY[idx], a = this.ensureAspects();
    if (!r || !a) return;
    const ok = G.mode === 'creative' || Object.entries(r.cost).every(([k, v]) => (a[k] || 0) >= v);
    if (!ok) { Snd.sfx('hurt'); return; }
    if (G.mode !== 'creative') Object.entries(r.cost).forEach(([k, v]) => a[k] -= v);
    const left = addItem(r.out, r.n);
    if (left > 0) dropItem(G.player.x, G.player.y, r.out, left);
    Snd.sfx('craft');
    if (typeof Effects !== 'undefined') Effects.ring(G.player.x, G.player.y + 0.5, '#c080ff', 2.2, 0.35);
    toast('Синтезировано: ' + r.name);
    this.openCrucible();
  },

  useWand(it) {
    if (!this.enabled()) return;
    const p = G.player;
    if (p.atkCd > 0) return;
    if (G.mode !== 'creative' && p.mana < (it.mana || 4)) return;

    if (it.wand === 'lightning') {
      if (G.mode !== 'creative') { p.mana -= it.mana; p.manaCd = 0.8; }
      p.atkCd = 0.38; p.useT = 0.25; p.useKind = 'attack'; p.swingHit = true;
      Snd.sfx('shoot');
      const targets = G.enemies
        .filter(e => !e.dead && Math.hypot(e.x - G.mx, e.y - G.my) < 10 && Math.hypot(e.x - p.x, e.y - p.y) < 18)
        .sort((a, b) => Math.hypot(a.x - G.mx, a.y - G.my) - Math.hypot(b.x - G.mx, b.y - G.my))
        .slice(0, 3);
      let sx = p.x, sy = p.y + 0.5;
      if (targets.length === 0) {
        this.bolts.push({ x1: sx, y1: sy, x2: G.mx, y2: G.my, life: 0.16 });
      } else {
        for (const e of targets) {
          this.bolts.push({ x1: sx, y1: sy, x2: e.x, y2: e.y + e.h * 0.5, life: 0.2 });
          hurtEnemy(e, it.dmg * playerDmgMult(), (e.x - sx) * 2, -3);
          sx = e.x; sy = e.y + e.h * 0.5;
        }
      }
    } else if (it.wand === 'excavate') {
      const tx = Math.floor(G.mx), ty = Math.floor(G.my);
      const id = G.world.get(tx, ty), b = BLOCKS[id];
      if (!b || id === 0 || b.liq || b.altar || b.chest || Math.hypot(tx - p.x, ty - p.y) > 12) return;
      if (G.mode !== 'creative') { p.mana -= it.mana; p.manaCd = 0.5; }
      p.atkCd = 0.14; p.useT = 0.18; p.useKind = 'mine';
      this.beams.push({ x1: p.x, y1: p.y + 0.5, x2: tx + 0.5, y2: ty + 0.5, life: 0.14 });
      breakBlock(tx, ty);
      Snd.sfx('break');
    }
  },

  update(dt) {
    for (let i = this.bolts.length - 1; i >= 0; i--) { this.bolts[i].life -= dt; if (this.bolts[i].life <= 0) this.bolts.splice(i, 1); }
    for (let i = this.beams.length - 1; i >= 0; i--) { this.beams[i].life -= dt; if (this.beams[i].life <= 0) this.beams.splice(i, 1); }
  },

  draw(ctx) {
    for (const b of this.bolts) {
      ctx.strokeStyle = '#fff699';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x1 * 16, b.y1 * 16);
      const midx = (b.x1 + b.x2) * 8 + rnd(-8, 8), midy = (b.y1 + b.y2) * 8 + rnd(-8, 8);
      ctx.lineTo(midx, midy);
      ctx.lineTo(b.x2 * 16, b.y2 * 16);
      ctx.stroke();
    }
    for (const m of this.beams) {
      ctx.strokeStyle = '#50f5dc';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(m.x1 * 16, m.y1 * 16);
      ctx.lineTo(m.x2 * 16, m.y2 * 16);
      ctx.stroke();
    }
  }
};
