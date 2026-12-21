/* DEPTHBOUND — игрок: управление, добыча, строительство, бой, инвентарь */
'use strict';
const REACH = 5.6;
function newPlayer(look, name) {
  const p = {
    name: name || 'Странник', look, x: 0, y: 0, w: 0.6, h: 1.4, vx: 0, vy: 0, face: 1, onGround: false, climb: false,
    level: 1, xp: 0, hp: 100, maxHp: 100, mana: 20, maxMana: 20, inv: new Array(40).fill(null), equip: [null, null, null, null, null], sel: 0,
    coins: 40, oxygen: 100, airJumps: 0,
    iframes: 0, dead: false, deadT: 0, anim: 0, useT: 0, useKind: '', atkCd: 0, swingHit: true, mineProg: 0, mineKey: '', placeCd: 0,
    spawn: null, lastDmg: 99, manaCd: 0, stepT: 0, coyote: 0, held: null, stats: { kills: 0, blocks: 0, deaths: 0, crafted: 0 }
  };
  return p;
}
function giveStarter(p) {
  [[100, 1], [110, 1], [17, 20], [26, 20], [151, 2]].forEach(a => addItem(a[0], a[1], p));
}
function canAdd(id, p) {
  p = p || G.player; const it = ITEMS[id]; if (!it) return false;
  for (const s of p.inv) { if (!s) return true; if (s.id === id && s.n < it.stack) return true; }
  return false;
}
function addItem(id, n, p) {
  p = p || G.player; const it = ITEMS[id]; if (!it) return 0;
  if (G.mode === 'creative' && !p.noCreativeBlock) { /* в творческом режиме подбор разрешён, но не нужен */ }
  for (let i = 0; i < p.inv.length && n > 0; i++) { const s = p.inv[i]; if (s && s.id === id && s.n < it.stack) { const a = Math.min(n, it.stack - s.n); s.n += a; n -= a; } }
  for (let i = 0; i < p.inv.length && n > 0; i++) { if (!p.inv[i]) { const a = Math.min(n, it.stack); p.inv[i] = { id, n: a }; n -= a; } }
  if (G.uiDirty !== undefined) G.uiDirty = true;
  return n;
}
function countItem(id) { if (G.mode === 'creative') return 9999; let c = 0; for (const s of G.player.inv) if (s && s.id === id) c += s.n; return c; }
function removeItem(id, n) {
  if (G.mode === 'creative') return;
  const inv = G.player.inv; for (let i = inv.length - 1; i >= 0 && n > 0; i--) { const s = inv[i]; if (s && s.id === id) { const a = Math.min(n, s.n); s.n -= a; n -= a; if (s.n <= 0) inv[i] = null; } }
  G.uiDirty = true;
}
function playerDef() { let d = 0; for (let i = 0; i < 3; i++) { const s = G.player.equip[i]; if (s && ITEMS[s.id] && ITEMS[s.id].def) d += ITEMS[s.id].def; } return d; }
function playerDmgMult() { return 1 + 0.06 * (G.player.level - 1); }
function gainXP(n) {
  const p = G.player; p.xp += n; p.stats.kills++;
  let need = Math.floor(40 * Math.pow(p.level, 1.3));
  while (p.xp >= need) { p.xp -= need; p.level++; p.maxHp += 10; p.maxMana += 5; p.hp = p.maxHp; p.mana = p.maxMana; Snd.sfx('level'); toast('Уровень ' + p.level + '! Здоровье и мана восстановлены'); burst(p.x, p.y + 0.8, '#ffe27a', 24, 7); need = Math.floor(40 * Math.pow(p.level, 1.3)); }
}
function hurtPlayer(dmg, srcx, ignoreDef) {
  const p = G.player; if (p.dead || G.mode === 'creative') return;
  if (!ignoreDef && p.iframes > 0) return;
  dmg = ignoreDef ? Math.round(dmg) : Math.max(1, Math.round(dmg - playerDef() * 0.5));
  p.hp -= dmg; p.iframes = ignoreDef ? 0.4 : 0.9; p.lastDmg = 0; p.useT = 0;
  const s = p.x >= srcx ? 1 : -1; p.vx = s * 7; p.vy = Math.min(p.vy, -6); p.climb = false;
  floatText(p.x, p.y - 0.4, '-' + dmg, '#ff5a5a'); Snd.sfx('hurt'); shake(0.25); burst(p.x, p.y + 0.8, '#c22', 8, 5);
  if (p.hp <= 0) { p.hp = 0; die(); }
}
function die() {
  const p = G.player; p.dead = true; p.deadT = 0; p.stats.deaths++; Snd.sfx('die'); shake(0.6);
  G.ui.closeAll && G.ui.closeAll();
  if (G.mode === 'hardcore') { G.meta.dead = true; G.gameOver = true; saveWorld(true); }
}
function respawn() {
  const p = G.player, w = G.world, sp = p.spawn || w.spawn;
  p.x = sp.x; p.y = sp.y; p.vx = p.vy = 0; p.hp = p.maxHp; p.mana = p.maxMana; p.dead = false; p.iframes = 2;
  G.enemies = G.enemies.filter(e => !e.def.boss && e.def.xp < 100 ? e.type !== 'x' : false); G.enemies = []; G.boss = null; G.projs = []; G.hazards = [];
  for (let i = 0; i < 12; i++) if (boxHit(w, p.x - p.w / 2, p.y, p.w, p.h)) p.y -= 1;
  toast('Вы возродились');
}
function reachOK(tx, ty, r) { const p = G.player; return Math.hypot(tx + 0.5 - p.x, ty + 0.5 - (p.y + 0.9)) <= (r || (G.mode === 'creative' ? 14 : REACH)); }
function breakBlock(tx, ty, noDrop) {
  const w = G.world, id = w.get(tx, ty), b = BLOCKS[id]; if (!b || id === 0) return;
  if (b.chest) { const k = tx + ',' + ty, c = w.chests[k]; if (c) { c.forEach(s => { if (s) dropItem(tx + 0.5, ty + 0.5, s.id, s.n); }); delete w.chests[k]; } if (G.openChest === k) G.ui.closeAll(); }
  if (typeof Effects !== 'undefined') Effects.blockBreak(tx, ty, id);
  else burst(tx + 0.5, ty + 0.5, blockColor(id), b.instant ? 4 : 10, 5);
  if (typeof ModArcana !== 'undefined') ModArcana.onBlockBreak(id);
  let dropId = b.drop !== undefined ? b.drop : id; if (b.nodrop) dropId = 0;
  if (!noDrop && G.mode !== 'creative' && dropId) dropItem(tx + 0.5, ty + 0.5, dropId, 1, rnd(-1.5, 1.5), -3);
  w.set(tx, ty, 0); G.player.stats.blocks++;
  // растения без опоры
  const up = BLOCKS[w.get(tx, ty - 1)];
  if (up && (up.decor || up.cactus || up.id === B.TORCH) && !SOLID[w.get(tx, ty)] && !(up.cactus && w.get(tx, ty) === B.CACTUS)) { if (up.decor && up.id !== B.TORCH && up.id !== B.LAMP || up.cactus) breakBlock(tx, ty - 1); }
}
const BCOL = {};
function blockColor(id) { if (BCOL[id]) return BCOL[id]; const t = Sprites.tex[id] && Sprites.tex[id][0]; if (!t) return '#888'; const d = t.getContext('2d').getImageData(7, 8, 1, 1).data; return BCOL[id] = 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')'; }
function canPlaceAt(tx, ty, id) {
  const w = G.world, cur = w.get(tx, ty), cb = BLOCKS[cur], b = BLOCKS[id];
  if (cur !== 0 && !(cb.liq || (cb.decor && cb.id !== B.TORCH)) ) return false;
  if (cb.liq && cur === B.LAVA) return false;
  if (b.solid) { // не внутри игрока
    const p = G.player; if (!p.dead && tx + 1 > p.x - p.w / 2 && tx < p.x + p.w / 2 && ty + 1 > p.y && ty < p.y + p.h) return false;
    for (const e of G.enemies) if (!e.def.fly && tx + 1 > e.x - e.w / 2 && tx < e.x + e.w / 2 && ty + 1 > e.y && ty < e.y + e.h) return false;
  }
  const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let sup = w.getBg(tx, ty) > 0;
  for (const n of nb) { const t = w.get(tx + n[0], ty + n[1]); if (t !== 0 && !BLOCKS[t].liq) sup = true; }
  if (b.decor && id !== B.TORCH && id !== B.LAMP) { const below = w.get(tx, ty + 1); sup = SOLID[below] === 1; if (id === B.MUSHROOM || id === B.CRYSTALDECO || id === B.FLOWER || id === B.TUFT) sup = SOLID[below] === 1; }
  if (id === B.CACTUS) { const below = w.get(tx, ty + 1); sup = below === B.SAND || below === B.CACTUS; }
  return sup;
}
function blockSwapTarget(tx, ty) { return tx >= 0 && ty >= 0 && tx < G.world.w && ty < G.world.h; }
function usePlace(tx, ty) {
  const p = G.player, s = p.inv[p.sel]; if (!s) return false; const it = ITEMS[s.id];
  if (!reachOK(tx, ty) || !blockSwapTarget(tx, ty)) return false;
  const w = G.world;
  if (it.type === 'block') {
    if (!canPlaceAt(tx, ty, it.place)) return false;
    w.set(tx, ty, it.place); if (it.place === B.CHEST) w.chests[tx + ',' + ty] = new Array(20).fill(null);
    if (G.mode !== 'creative') { s.n--; if (s.n <= 0) p.inv[p.sel] = null; G.uiDirty = true; }
    Snd.sfx('place'); burst(tx + 0.5, ty + 0.5, blockColor(it.place), 3, 3); p.useT = 0.2; p.useKind = 'mine'; return true;
  }
  if (it.type === 'wall') {
    if (w.getBg(tx, ty) === it.wall) return false;
    let sup = false; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(n => { if (w.get(tx + n[0], ty + n[1]) || w.getBg(tx + n[0], ty + n[1])) sup = true; });
    if (!sup && w.get(tx, ty) === 0) return false;
    w.setBg(tx, ty, it.wall); if (G.mode !== 'creative') { s.n--; if (s.n <= 0) p.inv[p.sel] = null; G.uiDirty = true; } Snd.sfx('place'); p.useT = 0.2; p.useKind = 'mine'; return true;
  }
  return false;
}
function useRight(tx, ty) {
  if (typeof Expansion !== 'undefined' && Expansion.tryTalkMerchant(tx, ty)) return;
  const p = G.player, w = G.world, id = w.get(tx, ty), b = BLOCKS[id], s = p.inv[p.sel], it = s ? ITEMS[s.id] : null;
  if (reachOK(tx, ty, 6.5) && id) {
    if (b.door) { w.set(tx, ty, id === B.DOOR ? B.DOOR_OPEN : B.DOOR); Snd.sfx('door'); return; }
    if (b.chest) { G.ui.openChest(tx + ',' + ty); Snd.sfx('chest'); return; }
    if (b.station) { G.ui.openCraft(); return; }
    if (b.bed) {
      p.spawn = { x: tx + 0.5, y: ty - p.h + 1 }; toast('Точка возрождения установлена');
      if (G.time > 19.5 || G.time < 5) { G.time = 6; toast('Вы выспались. Наступило утро'); } Snd.sfx('place'); return;
    }
    if (b.altar) { useAltar(b.altar, tx, ty); return; }
    if (b.crucible && typeof ModArcana !== 'undefined') { ModArcana.openCrucible(); return; }
    if (b.macerator && typeof ModIndustrial !== 'undefined') { ModIndustrial.openMacerator(); return; }
    if (b.generator && typeof ModIndustrial !== 'undefined') { ModIndustrial.openGeneratorInfo(); return; }
  }
  if (it && it.summon === 'pirates' && typeof ModPirates !== 'undefined') {
    if (ModPirates.startInvasion() && G.mode !== 'creative') { s.n--; if (s.n <= 0) p.inv[p.sel] = null; G.uiDirty = true; }
    return;
  }
  if (it && it.type === 'armor') { equipFromSlot(p.sel); return; }
  if (it && (it.type === 'block' || it.type === 'wall')) { if (usePlace(tx, ty)) { } }
}
function useAltar(kind, tx, ty) {
  if (kind === 'forest') {
    if (G.boss) { toast('Босс уже пробуждён'); return; }
    summonBoss('root', tx + 0.5, ty + 1);
  } else {
    if (G.boss) { toast('Босс уже пробуждён'); return; }
    if (countItem(I.ABYSS_CORE) < 1) { toast('Нужно Ядро Бездны (создаётся на верстаке)'); return; }
    removeItem(I.ABYSS_CORE, 1); summonBoss('heart', tx + 0.5, ty - 1);
  }
}
function equipFromSlot(i) {
  const p = G.player, s = p.inv[i]; if (!s) return; const it = ITEMS[s.id]; if (it.type !== 'armor') return;
  const old = p.equip[it.slot]; p.equip[it.slot] = s; p.inv[i] = old; G.uiDirty = true; Snd.sfx('click');
}
function tryUseItem(dt) {
  const p = G.player, s = p.inv[p.sel], it = s ? ITEMS[s.id] : null, w = G.world;
  const tx = Math.floor(G.mx), ty = Math.floor(G.my);
  p.face = G.mx >= p.x ? 1 : -1;
  if (it && it.type === 'consume') {
    if (p.atkCd <= 0) { p.atkCd = 0.6; if (it.heal && p.hp < p.maxHp) { p.hp = Math.min(p.maxHp, p.hp + it.heal); floatText(p.x, p.y, '+' + it.heal, '#6f6'); } else if (it.mana && p.mana < p.maxMana) { p.mana = Math.min(p.maxMana, p.mana + it.mana); floatText(p.x, p.y, '+' + it.mana, '#6af'); } else return; Snd.sfx('pickup'); if (G.mode !== 'creative') { s.n--; if (s.n <= 0) p.inv[p.sel] = null; G.uiDirty = true; } }
    return;
  }
  if (it && it.type === 'wand' && typeof ModArcana !== 'undefined') {
    ModArcana.useWand(it); return;
  }
  if (it && it.type === 'bow') {
    if (p.atkCd > 0) return;
    if (G.mode !== 'creative' && countItem(I.ARROW_FIRE) < 1) {
      if (!p.warnT || p.warnT <= 0) { toast('Нужны огненные стрелы (крафт или Торговец)'); p.warnT = 1.4; }
      return;
    }
    if (G.mode !== 'creative') removeItem(I.ARROW_FIRE, 1);
    const a = Math.atan2(G.my - (p.y + 0.5), G.mx - p.x);
    addProj({ x: p.x + Math.cos(a) * 0.8, y: p.y + 0.5 + Math.sin(a) * 0.8, vx: Math.cos(a) * 26, vy: Math.sin(a) * 26 - 1.5, grav: 16, dmg: it.dmg * playerDmgMult(), col: '#ff9a2a', r: 0.28, life: 2.2 });
    p.atkCd = it.cd || 0.4; p.useT = 0.25; p.useKind = 'attack'; p.swingHit = true; Snd.sfx('shoot'); return;
  }
  if (it && it.type === 'bomb') {
    if (p.atkCd > 0) return;
    if (typeof Expansion !== 'undefined') Expansion.throwBomb(it);
    if (G.mode !== 'creative') { s.n--; if (s.n <= 0) p.inv[p.sel] = null; G.uiDirty = true; }
    p.atkCd = 0.45; p.useT = 0.22; p.useKind = 'attack'; p.swingHit = true; return;
  }
  if (it && (it.type === 'weapon' || it.type === 'staff')) {
    if (p.atkCd > 0) return;
    if (it.type === 'staff') {
      if (p.mana < it.mana && G.mode !== 'creative') return; if (G.mode !== 'creative') { p.mana -= it.mana; p.manaCd = 0.8; }
      const a = Math.atan2(G.my - (p.y + 0.6), G.mx - p.x);
      addProj({ x: p.x + Math.cos(a), y: p.y + 0.6 + Math.sin(a), vx: Math.cos(a) * 22, vy: Math.sin(a) * 22, dmg: it.dmg * playerDmgMult(), col: '#8ab4ff', r: 0.35, life: 1.6 });
      p.atkCd = 0.35; p.useT = 0.3; p.useKind = 'attack'; p.swingHit = true; Snd.sfx('shoot'); return;
    }
    p.atkCd = it.cd || 0.4; p.useT = 0.3; p.useKind = 'attack'; p.swingHit = false; p.useDur = 0.3; Snd.sfx('swing'); return;
  }
  // добыча
  const isTool = it && it.type === 'tool';
  const placeable = it && (it.type === 'block' || it.type === 'wall');
  if (placeable) { if (p.placeCd <= 0) { if (usePlace(tx, ty)) p.placeCd = 0.12; } return; }
  if (it && it.type !== 'tool' && it.type !== 'mat' && it.type !== 'armor' && it.type !== 'summon') return;
  const power = isTool ? it.power : 1, tier = isTool ? it.tier : 0;
  mineTile(tx, ty, power, tier, dt);
}
function mineTile(tx, ty, power, tier, dt) {
  const p = G.player, w = G.world;
  if (!reachOK(tx, ty) || !blockSwapTarget(tx, ty)) { p.mineKey = ''; return; }
  let id = w.get(tx, ty), wallMode = false;
  if (id === 0 || BLOCKS[id].liq) { if (w.getBg(tx, ty) && id === 0) wallMode = true; else { p.mineKey = ''; return; } }
  const key = tx + ',' + ty + (wallMode ? 'w' : ''); if (key !== p.mineKey) { p.mineKey = key; p.mineProg = 0; }
  const b = wallMode ? { h: 1, t: 0 } : BLOCKS[id];
  if (!wallMode && b.chest) { const c = w.chests[tx + ',' + ty]; if (c && c.some(x => x)) { if (!p.warnT || p.warnT <= 0) { toast('Сначала опустошите сундук'); p.warnT = 1.2; } return; } }
  if (b.t > tier && G.mode !== 'creative') { if (!p.warnT || p.warnT <= 0) { toast('Нужна кирка получше (уровень ' + b.t + ')'); p.warnT = 1.5; } return; }
  p.useT = 0.2; p.useKind = 'mine'; p.useDur = 0.2; p.mineT = (p.mineT || 0) + dt;
  p.mineProg += dt * power; if (p.mineT > 0.17) { p.mineT = 0; Snd.sfx('mine'); if (typeof Effects !== 'undefined') Effects.mineSparks(tx, ty, id, wallMode); else burst(tx + 0.5, ty + 0.5, wallMode ? '#555' : blockColor(id), 2, 3); }
  const need = G.mode === 'creative' ? 0 : Math.max(0.06, b.h);
  if (p.mineProg >= need) {
    p.mineProg = 0; p.mineKey = '';
    if (wallMode) { const oldBg = w.getBg(tx, ty); w.setBg(tx, ty, 0); Snd.sfx('break'); if (G.mode !== 'creative') { const wid = [0, 52, 51, 50, 53][oldBg || 0]; if (wid) dropItem(tx + 0.5, ty + 0.5, wid, 1, rnd(-1.5, 1.5), -3); } }
    else { breakBlock(tx, ty); Snd.sfx('break'); }
  }
}
function updatePlayer(dt) {
  const p = G.player, w = G.world, K = G.keys;
  p.anim += dt; p.iframes = Math.max(0, p.iframes - dt); p.atkCd = Math.max(0, p.atkCd - dt); p.placeCd = Math.max(0, p.placeCd - dt); p.lastDmg += dt; p.warnT = (p.warnT || 0) - dt;
  if (p.dead) { p.deadT += dt; p.vx *= 0.9; p.vy = Math.min(p.vy + GRAV * dt, MAXFALL); moveBox(p, dt); if (p.deadT > 3 && !G.gameOver && G.mode !== 'hardcore') respawn(); return; }
  if (p.useT > 0) p.useT -= dt;
  // мана и здоровье
  p.manaCd -= dt; if (p.manaCd <= 0) p.mana = Math.min(p.maxMana, p.mana + 5 * dt);
  if (typeof Expansion !== 'undefined' && Expansion.hasAccessory(I.RING_REGEN) && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 3.0 * dt);
  if (p.lastDmg > 5 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 1.2 * dt);
  const blocked = G.ui.anyOpen();
  const L = !blocked && (K.KeyA || K.ArrowLeft), Rr = !blocked && (K.KeyD || K.ArrowRight), run = K.ShiftLeft || K.ShiftRight, jumpK = !blocked && K.Space, up = !blocked && (K.KeyW || K.ArrowUp), down = !blocked && (K.KeyS || K.ArrowDown);
  const inW = inLiquid(p, B.WATER) || w.get(Math.floor(p.x), Math.floor(p.y + 0.3)) === B.WATER;
  const bootMult = (typeof Expansion !== 'undefined' && Expansion.hasAccessory(I.BOOTS)) ? 1.35 : 1;
  const spd = (run ? 8.6 : 5.4) * bootMult * (inW ? 0.6 : 1);
  const dir = (Rr ? 1 : 0) - (L ? 1 : 0);
  p.vx = lerp(p.vx, dir * spd, clamp(dt * (p.onGround ? 16 : 7), 0, 1));
  if (dir && p.useT <= 0) p.face = dir;
  // лестница
  const lt = BLOCKS[w.get(Math.floor(p.x), Math.floor(p.y + p.h * 0.5))].ladder || BLOCKS[w.get(Math.floor(p.x), Math.floor(p.y + p.h - 0.2))].ladder;
  if (lt && (up || down)) p.climb = true; if (!lt) p.climb = false;
  if (p.climb) { p.vy = up ? -5.5 : down ? 5.5 : 0; if (jumpK) { p.climb = false; p.vy = -13; } }
  else {
    p.vy = Math.min(p.vy + GRAV * (inW ? 0.3 : 1) * dt, inW ? 7 : MAXFALL);
    if (p.onGround) p.airJumps = (typeof Expansion !== 'undefined' && Expansion.hasAccessory(I.CLOUD_BOTTLE)) ? 1 : 0;
    p.coyote = p.onGround ? 0.1 : p.coyote - dt;
    if (inW) { if (jumpK) p.vy = Math.max(p.vy - 70 * dt, -7); p.vx *= 0.97; }
    else if (jumpK && !p.jumpHeld) {
      if (typeof Expansion !== 'undefined' && Expansion.hook && Expansion.hook.latched) {
        Expansion.hook = null; p.vy = -19.5; Snd.sfx('jump');
      } else if (p.coyote > 0) {
        p.vy = -20.5; p.coyote = 0; Snd.sfx('jump');
      } else if (p.airJumps > 0) {
        p.airJumps--; p.vy = -19.5; p.landVy = 0; Snd.sfx('jump');
        if (typeof Effects !== 'undefined') Effects.ring(p.x, p.y + p.h, '#eef8ff', 1.2, 0.25);
      }
    }
  }
  p.jumpHeld = jumpK;
  if (down && !p.climb) p.dropT = 0.2;
  const wasAir = !p.onGround; const lastVy = p.vy;
  p.canStep = true; p.stepH = 1; moveBox(p, dt);
  if (p.onGround && wasAir && p.landVy > 8) { Snd.sfx('land'); if (p.landVy > 27 && G.mode !== 'creative') hurtPlayer((p.landVy - 27) * 3.6, p.x, true); p.landVy = 0; }
  if (p.onGround && Math.abs(p.vx) > 1.5) { p.stepT -= dt * (run ? 1.6 : 1); if (p.stepT <= 0) { p.stepT = 0.34; Snd.sfx('step'); } }
  // лава, кактус
  const cx = Math.floor(p.x), cy1 = Math.floor(p.y + 0.4), cy2 = Math.floor(p.y + p.h - 0.2);
  if ([w.get(cx, cy1), w.get(cx, cy2)].includes(B.LAVA)) { p.lavaT = (p.lavaT || 0) - dt; if (p.lavaT <= 0) { p.lavaT = 0.4; hurtPlayer(14, p.x + 0.001, true); } }
  if ([w.get(cx, cy1), w.get(cx, cy2)].includes(B.CACTUS) && p.iframes <= 0) hurtPlayer(8, p.x + (Math.random() - 0.5));
  if (inW && !p.wasW) { Snd.sfx('splash'); } p.wasW = inW;
  if (p.y > w.h + 5) { p.y = 10; }
  // использование предмета
  if (!blocked) {
    if (G.mouse.l) tryUseItem(dt); else { p.mineKey = ''; p.mineProg = 0; }
    if (G.mouse.r && G.mouseRClick) { G.mouseRClick = false; useRight(Math.floor(G.mx), Math.floor(G.my)); }
    else if (G.mouse.r && p.placeCd <= 0) { const s = p.inv[p.sel]; if (s && (ITEMS[s.id].type === 'block' || ITEMS[s.id].type === 'wall') && !BLOCKS[w.get(Math.floor(G.mx), Math.floor(G.my))].door) { if (usePlace(Math.floor(G.mx), Math.floor(G.my))) p.placeCd = 0.12; } }
  } else { G.mouseRClick = false; }
  G.mouseRClick = false;
  // удар мечом: в середине замаха
  if (p.useKind === 'attack' && !p.swingHit && p.useT < 0.18) {
    p.swingHit = true; const s = p.inv[p.sel], it = s && ITEMS[s.id]; if (it && it.type === 'weapon') {
      const x0 = p.face > 0 ? p.x - 0.2 : p.x - 3.0, x1 = x0 + 3.2; let hit = false;
      for (const e of G.enemies) {
        if (e.dead || e.spawnT > 0 || e.alpha === 0) continue;
        if (e.x + e.w / 2 > x0 && e.x - e.w / 2 < x1 && e.y + e.h > p.y - 0.8 && e.y < p.y + p.h + 0.4) {
          let dmg = it.dmg * playerDmgMult(); if (Math.random() < 0.1) { dmg *= 1.6; floatText(e.x, e.y - 0.8, 'КРИТ!', '#ffd23a'); } hurtEnemy(e, dmg, p.face * 9, -4); hit = true;
        }
      }
      if (hit) shake(0.12);
    }
  }
  // исследование карты
  G.explore(p.x, p.y);
}
function playerPose() {
  const p = G.player;
  if (p.dead) return 'dead'; if (p.iframes > 0.6 && p.lastDmg < 0.4) return 'hurt';
  if (p.useT > 0) { const dur = p.useDur || 0.3, f = Math.min(2, Math.floor((1 - p.useT / dur) * 3)); return (p.useKind === 'attack' ? 'attack' : 'mine') + Math.max(0, f); }
  if (p.climb) return 'walk' + (Math.floor(p.anim * 8) % 4);
  if (!p.onGround) return p.vy < 0 ? 'jump' : 'fall';
  if (Math.abs(p.vx) > 0.8) return 'walk' + (Math.floor(p.anim * (Math.abs(p.vx) > 7 ? 14 : 9)) % 4);
  return 'idle' + (Math.floor(p.anim * 1.6) % 2);
}
