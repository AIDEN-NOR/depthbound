/* DEPTHBOUND MOD 3: INDUSTRIAL (в стиле IndustrialCraft)
 * - Энергия EU (Energy Units), вырабатываемая Угольным генератором из угля
 * - Дробитель руд (×2 слитка с каждой руды за энергию EU)
 * - Электробур (копает в 3× быстрее) и Реактивный ранец / Джетпак (полёт на Пробеле)
 */
'use strict';

const ModIndustrial = {
  genTimer: 0,

  enabled() {
    return Settings.v.modIndustrial !== false;
  },

  ensureEU() {
    const p = G.player;
    if (!p) return 0;
    if (p.eu === undefined) p.eu = 200;
    if (p.maxEu === undefined) p.maxEu = 1000;
    return p.eu;
  },

  nearMachine(prop, rad) {
    const p = G.player, w = G.world;
    if (!p || !w) return false;
    const px = Math.floor(p.x), py = Math.floor(p.y + 0.7), r = rad || 8;
    for (let y = py - r; y <= py + r; y++) {
      for (let x = px - r; x <= px + r; x++) {
        const b = BLOCKS[w.get(x, y)];
        if (b && b[prop]) return { x, y };
      }
    }
    return false;
  },

  update(dt) {
    if (!this.enabled() || !G.player || G.player.dead) return;
    const p = G.player;
    this.ensureEU();

    // Угольный генератор рядом автоматически заряжает EU
    const gen = this.nearMachine('generator', 10);
    if (gen && p.eu < p.maxEu) {
      this.genTimer -= dt;
      if (this.genTimer <= 0) {
        this.genTimer = 1.0;
        if (G.mode === 'creative' || countItem(B.COAL) > 0) {
          if (G.mode !== 'creative' && Math.random() < 0.25) removeItem(B.COAL, 1);
          p.eu = Math.min(p.maxEu, p.eu + 60);
          if (typeof Effects !== 'undefined') Effects.spawn(gen.x + 0.5, gen.y, rnd(-0.6, 0.6), -2.5, 0.6, '#ffae3a', 2, -4, true);
        }
      }
    }

    // Джетпак (если экипирован в слоте аксессуара и зажат Пробел в воздухе)
    const hasJet = typeof Expansion !== 'undefined' && Expansion.hasAccessory(I.JETPACK);
    if (hasJet && !G.ui.anyOpen() && G.keys.Space && !p.onGround && (G.mode === 'creative' || p.eu > 2)) {
      p.vy = Math.max(p.vy - 82 * dt, -12.5);
      p.landVy = 0;
      if (G.mode !== 'creative') p.eu = Math.max(0, p.eu - 26 * dt);
      if (typeof Effects !== 'undefined') {
        Effects.spawn(p.x - p.face * 0.25, p.y + p.h * 0.7, rnd(-1.2, 1.2), rnd(3, 6), 0.28, Math.random() < 0.5 ? '#ff9a2a' : '#ffe27a', 2.4, 8, true);
      }
    }
  },

  MACERATE_LIST: [
    { ore: 9, out: 120, n: 2, eu: 40, label: 'Медная руда → 2 Медных слитка' },
    { ore: 10, out: 121, n: 2, eu: 50, label: 'Железная руда → 2 Железных слитка' },
    { ore: 11, out: 122, n: 2, eu: 60, label: 'Серебряная руда → 2 Серебряных слитка' },
    { ore: 12, out: 123, n: 2, eu: 75, label: 'Золотая руда → 2 Золотых слитка' },
    { ore: 15, out: 124, n: 2, eu: 100, label: 'Эфирит → 2 Эфиритовых слитка' }
  ],

  openMacerator() {
    if (!this.enabled()) { toast('Мод IndustrialCraft выключен в настройках'); return; }
    UI.closeAll();
    const eu = Math.floor(this.ensureEU());
    const rows = this.MACERATE_LIST.map((r, idx) => {
      const have = countItem(r.ore);
      const ok = G.mode === 'creative' || (have >= 1 && eu >= r.eu);
      return `<div class="wl">
        <div class="slot" style="cursor:default"><img src="${Sprites.iconURL[r.out]}"><span class="cnt">×2</span></div>
        <div class="nm"><b>${r.label}</b><small>В наличии руды: ${have} • Требуется: ${r.eu} EU</small></div>
        <div class="btn sm ${ok ? '' : 'dis'}" data-macerate="${idx}">Дробить ×2</div>
      </div>`;
    }).join('');
    UI.setScreen(
      `<div class="box" style="width:600px">
        <h2>Дробитель руд (Industrial) <span style="float:right;color:#70e0ff;font-size:15px">⚡ ${eu} / ${G.player.maxEu} EU</span></h2>
        ${rows}
        <div style="margin-top:10px">${UI.btn('Закрыть', 'closeshop')}</div>
      </div>`,
      'dim'
    );
    Snd.sfx('click');
  },

  macerate(idx) {
    const r = this.MACERATE_LIST[idx], p = G.player;
    if (!r || !p) return;
    const ok = G.mode === 'creative' || (countItem(r.ore) >= 1 && (p.eu || 0) >= r.eu);
    if (!ok) { Snd.sfx('hurt'); return; }
    if (G.mode !== 'creative') { removeItem(r.ore, 1); p.eu -= r.eu; }
    const left = addItem(r.out, r.n);
    if (left > 0) dropItem(p.x, p.y, r.out, left);
    Snd.sfx('craft');
    toast('Переработано ×2: ' + ITEMS[r.out].n);
    this.openMacerator();
  },

  openGeneratorInfo() {
    const eu = Math.floor(this.ensureEU());
    toast(`⚡ Угольный генератор активен! Заряд: ${eu}/${G.player.maxEu} EU (авто-зарядка из угля в инвентаре)`);
  },

  hudText() {
    if (!this.enabled() || !G.player) return '';
    const hasTech = this.nearMachine('generator', 10) || this.nearMachine('macerator', 10) ||
      (typeof Expansion !== 'undefined' && Expansion.hasAccessory(I.JETPACK));
    if (!hasTech) return '';
    return `<br><span style="color:#70e0ff">⚡ EU: ${Math.floor(G.player.eu || 0)}/${G.player.maxEu || 1000}</span>`;
  }
};
