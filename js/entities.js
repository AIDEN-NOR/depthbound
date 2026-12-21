/* DEPTHBOUND — физика, существа, боссы, снаряды */
'use strict';
const GRAV = 58, MAXFALL = 42;
function boxHit(w, l, t, bw, bh) {
  const x0 = Math.floor(l), x1 = Math.floor(l + bw - 0.001), y0 = Math.floor(t), y1 = Math.floor(t + bh - 0.001);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (SOLID[w.get(x, y)]) return true;
  return false;
}
function platBelow(w, e, ny) {
  if (e.dropT > 0) return false;
  const l = Math.floor(e.x - e.w / 2), r = Math.floor(e.x + e.w / 2 - 0.001), by = Math.floor(ny + e.h);
  const oldBottom = e.y + e.h;
  if (oldBottom > by + 0.05) return false;
  for (let x = l; x <= r; x++) { const b = BLOCKS[w.get(x, by)]; if (b && b.plat) return true; }
  return false;
}
function moveBox(e, dt) {
  const w = G.world; e.hitWall = false; e.hitCeil = false;
  if (e.noclip) { e.x += e.vx * dt; e.y += e.vy * dt; return; }
  let nx = e.x + e.vx * dt;
  if (boxHit(w, nx - e.w / 2, e.y, e.w, e.h)) {
    let stepped = false;
    if (e.onGround && e.canStep !== false) {
      for (let s = 1; s <= (e.stepH || 1); s++) { if (!boxHit(w, nx - e.w / 2, e.y - s, e.w, e.h) && !boxHit(w, e.x - e.w / 2, e.y - s, e.w, e.h)) { e.y -= s; stepped = true; break; } }
    }
    if (!stepped) {
      if (e.vx > 0) nx = Math.floor(nx + e.w / 2) - e.w / 2 - 0.0005; else nx = Math.floor(nx - e.w / 2) + 1 + e.w / 2 + 0.0005;
      e.vx = 0; e.hitWall = true;
    }
  }
  e.x = clamp(nx, e.w / 2 + 1, w.w - e.w / 2 - 1);
  let ny = e.y + e.vy * dt;
  const wasGround = e.onGround; e.onGround = false;
  let hit = boxHit(w, e.x - e.w / 2, ny, e.w, e.h);
  if (!hit && e.vy > 0 && platBelow(w, e, ny)) hit = true;
  if (hit) {
    if (e.vy > 0) { ny = Math.floor(ny + e.h) - e.h; e.onGround = true; e.landVy = e.vy; } else { ny = Math.floor(ny) + 1; e.hitCeil = true; }
    e.vy = 0;
  }
  e.y = ny;
  if (e.dropT > 0) e.dropT -= dt;
}
function inLiquid(e, id) { const w = G.world; return w.get(Math.floor(e.x), Math.floor(e.y + e.h * 0.6)) === id; }

/* ===== снаряды, частицы и пр. ===== */
function addProj(p) { p.life = p.life || 3; p.r = p.r || 0.3; G.projs.push(p); }
function addParticle(x, y, vx, vy, life, col, size, grav) { if (G.parts.length > 600) return; G.parts.push({ x, y, vx, vy, life, max: life, col, size: size || 2, grav: grav === undefined ? 20 : grav }); }
function burst(x, y, col, n, spd) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), s = rnd(0.3, 1) * (spd || 6); addParticle(x, y, Math.cos(a) * s, Math.sin(a) * s - 2, rnd(0.3, 0.8), col, rndi(1, 3)); } }
function floatText(x, y, txt, col) { G.texts.push({ x, y, txt, col: col || '#fff', t: 1.1 }); }
function dropItem(x, y, id, n, vx, vy) { G.drops.push({ x, y, vx: vx === undefined ? rnd(-3, 3) : vx, vy: vy === undefined ? rnd(-6, -3) : vy, id, n, t: 0, delay: 0.5 }); }
function shake(a) { G.shake = Math.max(G.shake, a); }

function updateProjs(dt) {
  const p = G.player, w = G.world;
  for (let i = G.projs.length - 1; i >= 0; i--) {
    const q = G.projs[i]; q.life -= dt;
    q.vy += (q.grav || 0) * dt; q.x += q.vx * dt; q.y += q.vy * dt;
    let dead = q.life <= 0;
    if (!dead && !q.noTile && SOLID[w.get(Math.floor(q.x), Math.floor(q.y))]) { dead = true; burst(q.x, q.y, q.col || '#fff', 6, 4); }
    if (!dead && Math.random() < 0.6) addParticle(q.x, q.y, rnd(-1, 1), rnd(-1, 1), 0.3, q.col || '#fff', 2, 0);
    if (!dead) {
      if (q.hostile) {
        if (!p.dead && Math.abs(q.x - p.x) < p.w / 2 + q.r && q.y > p.y - q.r && q.y < p.y + p.h + q.r) { hurtPlayer(q.dmg, q.x); dead = true; }
      } else {
        for (const e of G.enemies) { if (e.dead || e.spawnT > 0) continue; if (Math.abs(q.x - e.x) < e.w / 2 + q.r && q.y > e.y - q.r && q.y < e.y + e.h + q.r) { hurtEnemy(e, q.dmg, q.vx * 0.3, -3); dead = true; break; } }
      }
    }
    if (dead) G.projs.splice(i, 1);
  }
  for (let i = G.hazards.length - 1; i >= 0; i--) {
    const h = G.hazards[i]; h.t += dt;
    if (h.t > h.life) { G.hazards.splice(i, 1); continue; }
    if (h.t > 0 && !h.hit && !p.dead && p.x + p.w / 2 > h.x - h.w / 2 && p.x - p.w / 2 < h.x + h.w / 2 && p.y + p.h > h.y - h.h && p.y < h.y) { hurtPlayer(h.dmg, h.x); h.hit = true; }
    if (h.t > 0 && !h.started) { h.started = true; burst(h.x, h.y, '#6a4a2a', 8, 5); shake(0.15); }
  }
  for (let i = G.parts.length - 1; i >= 0; i--) { const q = G.parts[i]; q.life -= dt; q.vy += q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.life <= 0) G.parts.splice(i, 1); }
  for (let i = G.texts.length - 1; i >= 0; i--) { const t = G.texts[i]; t.t -= dt; t.y -= dt * 1.5; if (t.t <= 0) G.texts.splice(i, 1); }
}
function updateDrops(dt) {
  const p = G.player, w = G.world;
  for (let i = G.drops.length - 1; i >= 0; i--) {
    const d = G.drops[i]; d.t += dt; d.vy = Math.min(d.vy + GRAV * 0.7 * dt, 25);
    let nx = d.x + d.vx * dt; if (SOLID[w.get(Math.floor(nx), Math.floor(d.y))]) { d.vx = 0; nx = d.x; } d.x = nx;
    let ny = d.y + d.vy * dt;
    if (SOLID[w.get(Math.floor(d.x), Math.floor(ny + 0.25))] || BLOCKS[w.get(Math.floor(d.x), Math.floor(ny + 0.25))].plat) { if (d.vy > 0) { ny = Math.floor(ny + 0.25) - 0.25; d.vx *= 0.7; } d.vy = d.vy > 2 ? -d.vy * 0.3 : 0; }
    d.y = ny;
    if (w.get(Math.floor(d.x), Math.floor(d.y)) === B.LAVA) { G.drops.splice(i, 1); continue; }
    if (d.t > 300) { G.drops.splice(i, 1); continue; }
    if (p.dead || d.t < d.delay) continue;
    const dx = p.x - d.x, dy = p.y + p.h / 2 - d.y, dist = Math.hypot(dx, dy);
    if (dist < 3 && canAdd(d.id)) { d.vx += dx / dist * 30 * dt; d.vy += dy / dist * 30 * dt - 0; d.vy -= GRAV * 0.7 * dt * 0.9; }
    if (dist < 0.8) { const left = addItem(d.id, d.n); if (left < d.n) { Snd.sfx('pickup'); floatText(p.x, p.y - 0.5, '+' + (d.n - left) + ' ' + ITEMS[d.id].n, '#ffe27a'); } if (left <= 0) G.drops.splice(i, 1); else d.n = left; }
  }
}

/* ===== существа ===== */
function diffMult() { return G.mode === 'hard' ? [1.7, 1.5] : [1, 1]; }
function makeEnemy(type, x, y, bonus) {
  const d = ENEMIES[type], dm = diffMult(), depth = 1 + (y / WORLD_H) * (d.boss ? 0 : 0.8), night = (!d.boss && G.isNight && y < 110) ? 1.3 : 1;
  const hp = d.hp * dm[0] * depth * night * (bonus || 1);
  const e = { type, def: d, x, y, w: d.w, h: d.h, vx: 0, vy: 0, hp, maxhp: hp, dmg: d.dmg * dm[1] * depth * night, spd: d.spd, face: 1, t: rnd(0, 1), anim: 0, flash: 0, onGround: false, state: '', cd: 2, trail: [], a: 0, noclip: !!d.noclip, spawnT: 0, born: 0 };
  if (type === 'beetle') e.stepH = 1;
  if (d.boss) { e.stepH = 1; e.spawnT = 2.6; e.phase = 1; e.cd = 3; e.alpha = 1; }
  G.enemies.push(e); return e;
}
function hurtEnemy(e, dmg, kx, ky) {
  if (e.dead || e.spawnT > 0) return;
  dmg = Math.max(1, Math.round(dmg)); e.hp -= dmg; e.flash = 0.14; floatText(e.x, e.y - 0.3, String(dmg), '#fff');
  if (!e.def.boss) { e.vx += kx || 0; if (e.def.fly) e.vy += ky || 0; else if (e.onGround) e.vy = Math.min(e.vy, ky || -3); } else { e.vx += (kx || 0) * 0.05; }
  Snd.sfx('hit');
  if (typeof Effects !== 'undefined') Effects.hitFlash(e.x, e.y + e.h / 2, e.def.boss ? '#9fe' : '#ff6b6b', !!e.def.boss);
  else burst(e.x, e.y + e.h / 2, e.def.boss ? '#9fe' : '#c33', 4, 4);
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  e.dead = true; const d = e.def; burst(e.x, e.y + e.h / 2, d.boss ? '#fff' : '#d44', d.boss ? 60 : 14, d.boss ? 14 : 7);
  gainXP(d.xp);
  if (typeof ModArcana !== 'undefined') ModArcana.onEnemyKill(e);
  if (typeof ModPirates !== 'undefined') ModPirates.onEnemyKill(e);
  const coinDrop = Math.max(2, Math.round(d.xp * (d.boss ? 0.6 : 0.45)));
  if (G.player) { G.player.coins = (G.player.coins || 0) + coinDrop; floatText(e.x, e.y - 0.7, '+' + coinDrop + ' 🪙', '#ffd36a'); }
  d.drops.forEach(r => { if (Math.random() < r[3]) dropItem(e.x, e.y + e.h / 2, r[0], rndi(r[1], r[2])); });
  if (d.boss) {
    shake(1); Snd.sfx('boom'); G.boss = null; G.bossBanner = { t: 4, txt: d.n + ' повержен!' };
    if (e.type === 'root') { dropItem(e.x, e.y, 180, 1); dropItem(e.x, e.y, 15, rndi(5, 8)); dropItem(e.x, e.y, 123, rndi(5, 8)); dropItem(e.x, e.y, 151, 4); dropItem(e.x, e.y, 14, 10); }
    else { dropItem(e.x, e.y, 181, 1); dropItem(e.x, e.y, 124, rndi(6, 10)); dropItem(e.x, e.y, 15, rndi(8, 14)); dropItem(e.x, e.y, 152, 5); dropItem(e.x, e.y, 151, 5); }
    G.flags[e.type + 'Down'] = true; G.world.flags[e.type + 'Down'] = true;
  }
}
function summonBoss(type, x, y) {
  if (G.boss) { toast('Босс уже сражается с вами!'); return false; }
  const e = makeEnemy(type, x, y, 1); G.boss = e; e.y = y - e.h; if (type === 'heart') { e.y = y - 12; e.alpha = 0; }
  e.x = x; G.bossBanner = { t: 4.5, txt: e.def.n.toUpperCase(), sub: type === 'root' ? 'Хранитель корней пробудился' : 'Сердце Бездны открыло глаза' };
  Snd.sfx('roar'); shake(1.2); burst(x, y, type === 'root' ? '#5fe05f' : '#b080ff', 50, 12);
  return true;
}
function nearestSolidBelow(x, y, max) { for (let i = 0; i < max; i++) if (SOLID[G.world.get(x, y + i)]) return y + i; return -1; }

function updateEnemy(e, dt) {
  const p = G.player, d = e.def, w = G.world;
  e.t += dt; e.anim += dt; e.flash = Math.max(0, e.flash - dt);
  const dx = p.x - e.x, dy = (p.y + p.h / 2) - (e.y + e.h / 2), dist = Math.hypot(dx, dy), dir = dx >= 0 ? 1 : -1;
  if (!d.boss && dist > 75) { e.dead = true; e.gone = true; return; }
  if (e.spawnT > 0) { e.spawnT -= dt; if (e.type === 'root') { burst(e.x + rnd(-2, 2), e.y + e.h, '#5a3a20', 2, 6); if (Math.random() < 0.1) shake(0.4); } if (e.type === 'heart') { e.alpha = 1 - e.spawnT / 2.6; if (Math.random() < 0.4) burst(e.x + rnd(-3, 3), e.y + rnd(0, 3), '#b080ff', 1, 8); } return; }
  const fly = d.fly;
  if (!fly) { e.vy = Math.min(e.vy + GRAV * dt, MAXFALL); }
  const inW = inLiquid(e, B.WATER); if (inW && !fly) { e.vy *= 0.9; e.vy -= GRAV * 0.5 * dt; }
  if (inLiquid(e, B.LAVA) && !d.boss && e.type !== 'salamander') hurtEnemy(e, 12 * dt + 0.5, 0, 0);
  switch (e.type) {
    case 'jumper':
      if (e.onGround) { e.vx *= 0.8; e.t -= dt * 0; e.cd -= dt; if (e.cd <= 0 && dist < 22) { e.vy = -rnd(11, 15); e.vx = dir * rnd(4, 7) * (e.spd / 3.2); e.cd = rnd(0.7, 1.6); e.face = dir; } }
      break;
    case 'beetle':
      if (dist < 24) { e.vx = lerp(e.vx, dir * e.spd, dt * 6); e.face = dir; if (e.hitWall && e.onGround) e.vy = -11; } else e.vx *= 0.9;
      break;
    case 'bat': {
      const tx = p.x + Math.sin(e.t * 2.3) * 3, ty = p.y - 0.4 + Math.sin(e.t * 3.1) * 1.8;
      if (dist < 22) { e.vx = lerp(e.vx, clamp(tx - e.x, -1, 1) * e.spd, dt * 3); e.vy = lerp(e.vy, clamp(ty - e.y, -1, 1) * e.spd * 0.8, dt * 3); } else { e.vx = lerp(e.vx, Math.sin(e.t) * 2, dt); e.vy = lerp(e.vy, Math.cos(e.t * 1.3) * 1.5, dt); }
      e.face = e.vx >= 0 ? 1 : -1; if (e.hitWall) e.vx = -e.vx; break;
    }
    case 'parasite':
      if (dist < 20) { e.vx = lerp(e.vx, dir * e.spd, dt * 4); e.face = dir; } else e.vx *= 0.9;
      if (e.hitWall && e.onGround) e.vy = -9;
      e.cd -= dt; if (e.cd <= 0 && dist < 15) { e.cd = 2.4; const a = Math.atan2(dy - 3, dx); const sp = 11; addProj({ x: e.x, y: e.y + 0.2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 4, grav: 10, dmg: e.dmg * 0.8, hostile: true, col: '#8aa0ff', r: 0.35, life: 3 }); Snd.sfx('shoot', 0.5); }
      break;
    case 'ghost': {
      const night = G.isNight || e.y > w.surf[clamp(Math.floor(e.x), 0, w.w - 1)] + 12;
      e.alpha = lerp(e.alpha === undefined ? 0 : e.alpha, night ? 0.75 : 0, dt * 1.5);
      if (!night && e.alpha < 0.05) { e.dead = true; e.gone = true; return; }
      const sp = e.spd * (0.7 + 0.3 * Math.sin(e.t * 2));
      if (dist < 28) { e.vx = lerp(e.vx, dx / (dist + 0.1) * sp, dt * 2); e.vy = lerp(e.vy, dy / (dist + 0.1) * sp + Math.sin(e.t * 3) * 1.2, dt * 2); }
      e.face = dx >= 0 ? 1 : -1; break;
    }
    case 'sandworm':
      if (e.onGround) { e.cd -= dt; if (dist < 26) { e.vx = lerp(e.vx, dir * e.spd, dt * 5); e.face = dir; } if (e.cd <= 0 && dist < 14) { e.vy = -15; e.vx = dir * 9; e.cd = rnd(2, 3.2); } if (e.hitWall) e.vy = -10; }
      e.trailT = (e.trailT || 0) + dt; if (e.trailT > 0.07) { e.trailT = 0; e.trail.unshift({ x: e.x, y: e.y }); if (e.trail.length > 12) e.trail.pop(); }
      break;
    case 'golem':
      if (dist < 24) { e.vx = lerp(e.vx, dir * e.spd, dt * 4); e.face = dir; }
      if (e.hitWall && e.onGround) e.vy = -12; e.cd -= dt;
      if (e.cd <= 0 && dist < 12 && e.onGround) { e.vy = -14; e.cd = 3.4; e.slam = true; }
      if (e.slam && e.onGround && e.t > 0.3) { e.slam = false; shake(0.5); Snd.sfx('boom'); [-1, 1].forEach(s => addProj({ x: e.x, y: e.y + e.h - 0.4, vx: s * 9, vy: 0, dmg: e.dmg * 0.7, hostile: true, col: '#8ab0ff', r: 0.5, life: 1.3 })); burst(e.x, e.y + e.h, '#8ab0ff', 12, 6); }
      break;
    case 'salamander':
      if (dist < 24) { const want = dist > 9 ? dir : dist < 5 ? -dir : 0; e.vx = lerp(e.vx, want * e.spd, dt * 4); e.face = dir; }
      if (e.hitWall && e.onGround) e.vy = -11;
      e.cd -= dt; if (e.cd <= 0 && dist < 18) { e.cd = 2.2; const a = Math.atan2(dy - 2, dx), sp = 12; addProj({ x: e.x + dir, y: e.y + 0.2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, grav: 6, dmg: e.dmg * 0.8, hostile: true, col: '#ff8a2a', r: 0.4, life: 3 }); Snd.sfx('shoot', 0.6); }
      break;
    case 'shard':
      e.vx = lerp(e.vx, dx / (dist + 0.1) * e.spd, dt * 2.5); e.vy = lerp(e.vy, dy / (dist + 0.1) * e.spd, dt * 2.5); e.face = dir; e.life = (e.life || 9) - dt; if (e.life <= 0) { e.dead = true; e.gone = true; }
      break;
    case 'root': updateRoot(e, dt, dx, dy, dist, dir); break;
    case 'heart': updateHeart(e, dt, dx, dy, dist, dir); break;
    case 'pirate':
      if (dist < 32) { e.vx = lerp(e.vx, dir * e.spd, dt * 6); e.face = dir; }
      if (e.hitWall && e.onGround) e.vy = -13;
      break;
    case 'pirate_gunner':
      if (dist < 30) { const want = dist > 11 ? dir : dist < 6 ? -dir : 0; e.vx = lerp(e.vx, want * e.spd, dt * 5); e.face = dir; }
      if (e.hitWall && e.onGround) e.vy = -12;
      e.cd -= dt;
      if (e.cd <= 0 && dist < 20) {
        e.cd = 2.0;
        const a = Math.atan2(dy - 0.5, dx);
        addProj({ x: e.x + dir * 0.8, y: e.y + 0.6, vx: Math.cos(a) * 18, vy: Math.sin(a) * 18, grav: 2, dmg: e.dmg * 0.85, hostile: true, col: '#ffd24a', r: 0.25, life: 2.2 });
        Snd.sfx('shoot', 0.7);
      }
      break;
    case 'pirate_captain':
      if (dist < 40) { e.vx = lerp(e.vx, dir * e.spd, dt * 5); e.face = dir; }
      if (e.hitWall && e.onGround) e.vy = -15;
      e.cd -= dt;
      if (e.cd <= 0 && dist < 26) {
        e.cd = 2.4;
        for (let k = -1; k <= 1; k++) {
          const a = Math.atan2(dy - 1.5, dx) + k * 0.14;
          addProj({ x: e.x + dir, y: e.y + 0.8, vx: Math.cos(a) * 16, vy: Math.sin(a) * 16 - 2, grav: 12, dmg: e.dmg * 0.85, hostile: true, col: '#ff7a2a', r: 0.42, life: 2.6 });
        }
        Snd.sfx('boom', 0.6);
      }
      break;
  }
  if (e.knock) { e.vx += e.knock; e.knock = 0; }
  if (d.fly && !d.noclip) { moveBox(e, dt); } else if (d.noclip) { e.x += e.vx * dt; e.y += e.vy * dt; } else {
    const wasAir = !e.onGround; moveBox(e, dt);
    if (e.type === 'root' && wasAir && e.onGround && e.jumping) { e.jumping = false; shake(0.8); Snd.sfx('boom'); burst(e.x, e.y + e.h, '#7a5a3a', 30, 10); if (!p.dead && p.onGround && Math.abs(p.x - e.x) < 9) hurtPlayer(e.dmg * 0.7, e.x); [-1, 1].forEach(s => addProj({ x: e.x + s * 2, y: e.y + e.h - 0.4, vx: s * 10, vy: 0, dmg: e.dmg * 0.5, hostile: true, col: '#8a6a3a', r: 0.5, life: 1 })); }
  }
  // контакт с игроком
  if (!p.dead && e.alpha !== 0 && p.iframes <= 0 && Math.abs(p.x - e.x) < (p.w + e.w) / 2 - 0.05 && p.y < e.y + e.h && p.y + p.h > e.y) { hurtPlayer(e.dmg, e.x); if (!d.boss) e.vx = -dir * 4; }
}
function updateRoot(e, dt, dx, dy, dist, dir) {
  const p = G.player, w = G.world, ph2 = e.hp < e.maxhp * 0.5;
  if (ph2 && e.phase === 1) { e.phase = 2; G.bossBanner = { t: 3, txt: 'ЯРОСТЬ ЛЕСА', sub: 'Вторая фаза' }; Snd.sfx('roar'); shake(1); burst(e.x, e.y + 2, '#ff4a2a', 40, 12); }
  const sp = e.spd * (ph2 ? 1.5 : 1);
  if (e.onGround && !e.jumping) { e.vx = lerp(e.vx, dir * sp, dt * 3); e.face = dir; if (e.hitWall) e.vy = -16; }
  e.cd -= dt * (ph2 ? 1.5 : 1);
  if (e.cd <= 0 && e.onGround) {
    const r = Math.random(); e.cd = rnd(2, 3.2);
    if (r < 0.34) { e.vy = -23; e.vx = clamp(dx, -14, 14) * 0.9; e.jumping = true; Snd.sfx('jump'); }
    else if (r < 0.7) {
      const n = ph2 ? 6 : 4;
      for (let i = 0; i < n; i++) { const hx = Math.floor(p.x + (i - (n - 1) / 2) * 2.2 + rnd(-0.6, 0.6)); const gy = nearestSolidBelow(hx, Math.floor(p.y) - 2, 16); if (gy >= 0) G.hazards.push({ x: hx + 0.5, y: gy, w: 1.2, h: 4.5, t: -0.9 - i * 0.12, life: 0.7, dmg: e.dmg * 0.8, kind: 'root' }); }
      Snd.sfx('roar');
    } else {
      const cnt = G.enemies.filter(x => x.type === 'jumper').length;
      if (cnt < 8) for (let i = 0; i < 3; i++) { const j = makeEnemy('jumper', e.x + rnd(-4, 4), e.y, 0.8); j.vy = -9; j.vx = rnd(-5, 5); }
      burst(e.x, e.y, '#5fe05f', 20, 8); Snd.sfx('shoot');
    }
  }
  if (dist > 60) { e.x = p.x + rnd(-8, 8); e.y = p.y - 6; e.vy = 0; }
}
function updateHeart(e, dt, dx, dy, dist, dir) {
  const p = G.player;
  const ph = e.hp > e.maxhp * 0.66 ? 1 : e.hp > e.maxhp * 0.33 ? 2 : 3;
  if (ph !== e.phase) { e.phase = ph; G.bossBanner = { t: 3, txt: 'СЕРДЦЕ ПЕРЕРОЖДАЕТСЯ', sub: 'Фаза ' + ph }; Snd.sfx('roar'); shake(1); }
  e.alpha = e.alpha === undefined ? 1 : e.alpha;
  if (e.state === 'tele') { e.st = (e.st || 0) + dt; if (e.st < 0.45) e.alpha = 1 - e.st / 0.45; else { if (!e.moved) { e.moved = true; const a = rnd(0, 6.28); e.x = p.x + Math.cos(a) * rnd(7, 10); e.y = p.y - 3 + Math.sin(a) * 4; burst(e.x, e.y, '#c080ff', 25, 8); } e.alpha = Math.min(1, (e.st - 0.45) / 0.4); if (e.st > 0.85) { e.state = ''; e.moved = false; e.st = 0; e.alpha = 1; spawnWave(e, ph === 3 ? 22 : 14); e.cd = 1.4; } }
    e.vx = e.vy = 0; return;
  }
  if (e.state === 'beam') {
    e.st += dt; e.vx *= 0.9; e.vy *= 0.9;
    if (e.st > 1.0 && !e.fired) { e.fired = true; e.beamT = 0.55; Snd.sfx('beam'); shake(0.3); }
    if (e.fired) { e.beamT -= dt; const angles = e.beams; angles.forEach(a => { for (let s = 1; s < 40; s += 0.5) { const bx = e.x + Math.cos(a) * s, by = e.y + Math.sin(a) * s; if (!p.dead && p.iframes <= 0 && Math.abs(bx - p.x) < 0.7 && by > p.y - 0.3 && by < p.y + p.h + 0.3) { hurtPlayer(e.dmg * 0.9, bx); break; } } }); if (e.beamT <= 0) { e.state = ''; e.fired = false; e.cd = rnd(1.2, 2); } }
    return;
  }
  const orb = e.t * 0.7; const tx = p.x + Math.cos(orb) * 7, ty = p.y - 5 + Math.sin(orb * 1.3) * 2;
  e.vx = lerp(e.vx, clamp(tx - e.x, -6, 6) * 0.9, dt * 2); e.vy = lerp(e.vy, clamp(ty - e.y, -6, 6) * 0.9, dt * 2); e.face = dir;
  e.cd -= dt * (ph === 3 ? 1.3 : 1);
  if (e.cd <= 0) {
    const r = Math.random(), a = Math.atan2(dy, dx);
    if (r < 0.34) { e.state = 'beam'; e.st = 0; e.fired = false; e.beams = ph === 1 ? [a] : [a, a + 0.55, a - 0.55]; e.aim = a; Snd.sfx('beam'); }
    else if (r < 0.58) { e.state = 'tele'; e.st = 0; e.moved = false; }
    else if (r < 0.8) { spawnWave(e, ph === 3 ? 22 : 14); e.cd = 1.6; }
    else { const cnt = G.enemies.filter(x => x.type === 'shard').length; if (cnt < 6) for (let i = 0; i < (ph === 1 ? 2 : 3); i++) { const s = makeEnemy('shard', e.x + rnd(-2, 2), e.y + rnd(-1, 2), 1); s.vx = rnd(-6, 6); s.vy = rnd(-6, 6); } burst(e.x, e.y, '#b080ff', 20, 8); Snd.sfx('shoot'); e.cd = 2; }
    if (e.cd <= 0) e.cd = ph === 1 ? 2.3 : ph === 2 ? 1.8 : 1.3;
  }
}
function spawnWave(e, n) {
  const rot = rnd(0, 6.28); Snd.sfx('boom'); shake(0.3);
  for (let i = 0; i < n; i++) { const a = rot + i / n * 6.283; addProj({ x: e.x, y: e.y, vx: Math.cos(a) * 7, vy: Math.sin(a) * 7, dmg: e.dmg * 0.55, hostile: true, col: '#c080ff', r: 0.38, life: 4.5 }); }
}
function updateEnemies(dt) {
  for (let i = G.enemies.length - 1; i >= 0; i--) { const e = G.enemies[i]; updateEnemy(e, dt); if (e.dead) { if (e === G.boss && !e.def.boss) { } G.enemies.splice(i, 1); } }
  if (G.boss && G.boss.dead) G.boss = null;
}
function spawnTick(dt) {
  G.spawnT -= dt; if (G.spawnT > 0) return; G.spawnT = rnd(1, 2.2);
  const p = G.player, w = G.world, night = G.isNight;
  const cap = G.boss ? 4 : night ? 14 : 9; if (G.enemies.length >= cap) return;
  for (let tries = 0; tries < 8; tries++) {
    const side = Math.random() < 0.5 ? -1 : 1, x = p.x + side * rnd(17, 30), y = p.y + rnd(-13, 13), tx = Math.floor(x);
    let ty = Math.floor(y);
    if (tx < 3 || tx > w.w - 4 || ty < 2 || ty > w.h - 6) continue;
    const surf = w.surf[tx], bm = w.biomeAt(tx, ty), onSurface = ty < surf + 3 && w.sky[tx] >= surf - 1; let list = [], ground = true;
    if (G.boss) continue;
    if (ty < surf - 1 || (ty < surf + 3 && w.sky[tx] > ty - 2)) {
      if (bm === 'forest') list = night ? ['ghost', 'jumper', 'jumper'] : (Math.random() < 0.6 ? ['jumper'] : []);
      else if (bm === 'desert') list = ['sandworm'];
      else if (bm === 'snow') list = night ? ['ghost'] : (Math.random() < 0.3 ? ['jumper'] : []);
      if (!list.length) continue;
      const ep = list[rndi(0, list.length - 1)]; if (ep === 'ghost') ground = false;
      if (ground) { ty = surf - 1 - Math.ceil(ENEMIES[ep].h); } else ty = surf - rndi(4, 10);
      placeSpawn(ep, tx, ty, ground); return;
    }
    if (ty < surf + 9) continue;
    if (bm === 'mush') list = ['parasite', 'parasite', 'bat'];
    else if (bm === 'crystal') list = ['golem', 'bat', 'beetle'];
    else if (bm === 'volcano') list = ['salamander', 'salamander', 'bat'];
    else list = ['beetle', 'bat', 'bat', 'beetle'];
    if (night && ty < 120) list.push('ghost');
    const ep = list[rndi(0, list.length - 1)], d = ENEMIES[ep]; ground = !d.fly;
    placeSpawn(ep, tx, ty, ground); return;
  }
}
function placeSpawn(ep, tx, ty, ground) {
  const d = ENEMIES[ep], w = G.world;
  if (ground) {
    let ok = false;
    for (let i = 0; i < 14; i++) { const yy = ty + i; if (boxHit(w, tx - d.w / 2, yy - d.h, d.w, d.h)) { if (i === 0) return; break; } if (SOLID[w.get(tx, yy)]) { ty = yy - 0; ok = true; break; } }
    if (!ok) return;
    if (boxHit(w, tx - d.w / 2, ty - d.h - 0.01, d.w, d.h)) return;
    if (w.get(tx, ty - 1) === B.LAVA || w.get(tx, ty - 1) === B.WATER) return;
    makeEnemy(ep, tx + 0.5, ty - d.h - 0.01);
  } else {
    if (boxHit(w, tx - d.w / 2, ty, d.w, d.h) && !d.noclip) return;
    makeEnemy(ep, tx + 0.5, ty);
  }
}
