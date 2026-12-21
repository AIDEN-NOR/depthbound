/* DEPTHBOUND MOD 2: PIRATES (Пиратское вторжение)
 * - Запуск Картой пиратов (ПКМ)
 * - Волны пиратов-матросов и стрелков, прогресс 0% -> 100%
 * - На 70% появляется босс Капитан Чёрной Бездны с наградой (Абордажная сабля + монеты)
 */
'use strict';

const ModPirates = {
  active: false,
  kills: 0,
  targetKills: 18,
  spawnT: 0,
  captainSpawned: false,

  enabled() {
    return Settings.v.modPirates !== false;
  },

  reset() {
    this.active = false;
    this.kills = 0;
    this.captainSpawned = false;
    this.spawnT = 0;
  },

  startInvasion() {
    if (!this.enabled()) { toast('Мод Пиратов выключен в настройках'); return false; }
    if (this.active) { toast('Пиратское вторжение уже идёт!'); return false; }
    this.active = true;
    this.kills = 0;
    this.captainSpawned = false;
    this.spawnT = 1.5;
    G.bossBanner = { t: 4.0, txt: 'ПИРАТСКОЕ ВТОРЖЕНИЕ!', sub: 'Пираты приближаются с востока!' };
    Snd.sfx('boom');
    shake(0.35);
    return true;
  },

  onEnemyKill(e) {
    if (!this.active || !e.def.pirate) return;
    this.kills += e.type === 'pirate_captain' ? 5 : 1;
    if (this.kills >= this.targetKills) {
      this.active = false;
      G.bossBanner = { t: 4.5, txt: 'ПИРАТЫ РАЗБИТЫ!', sub: 'Получено +250 🪙 и сокровища!' };
      if (G.player) G.player.coins = (G.player.coins || 0) + 250;
      Snd.sfx('level');
    }
  },

  update(dt) {
    if (!this.enabled() || !this.active || !G.player || G.player.dead) return;
    this.spawnT -= dt;
    if (this.spawnT > 0) return;
    this.spawnT = 2.6;

    const pirateCount = G.enemies.filter(e => e.def.pirate && !e.dead).length;
    if (pirateCount >= 7) return;

    const p = G.player, w = G.world;
    const side = Math.random() < 0.5 ? -1 : 1;
    const sx = clamp(Math.floor(p.x + side * rnd(18, 28)), 5, w.w - 6);
    const sy = w.surf[sx] - 2.2;

    if (!this.captainSpawned && this.kills >= Math.floor(this.targetKills * 0.65)) {
      this.captainSpawned = true;
      const cap = makeEnemy('pirate_captain', sx, sy);
      cap.spawnT = 0;
      G.boss = cap;
      G.bossBanner = { t: 3.5, txt: 'КАПИТАН ЧЁРНОЙ БЕЗДНЫ!', sub: 'Босс пиратского рейда' };
      return;
    }

    const kind = Math.random() < 0.35 ? 'pirate_gunner' : 'pirate';
    makeEnemy(kind, sx, sy);
  },

  hudText() {
    if (!this.active) return '';
    const pct = Math.min(100, Math.round(this.kills / this.targetKills * 100));
    return `<br><span style="color:#ff7a7a">☠ Пираты: ${pct}%</span>`;
  }
};
