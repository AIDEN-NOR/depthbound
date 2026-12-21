/* DEPTHBOUND — интерфейс: HUD, инвентарь, крафт, меню */
'use strict';
const $ = id => document.getElementById(id);
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; const c = $('toasts'); c.appendChild(d); while (c.children.length > 4) c.removeChild(c.firstChild); setTimeout(() => d.remove(), 3000); }
const COLS = {
  skin: [[255, 224, 196], [236, 188, 150], [198, 134, 96], [141, 85, 54], [96, 60, 40], [190, 225, 190]],
  hair: [[40, 28, 20], [90, 55, 30], [190, 120, 50], [230, 200, 90], [200, 60, 60], [150, 110, 230], [230, 230, 240]],
  shirt: [[60, 120, 200], [200, 60, 70], [70, 170, 90], [230, 180, 50], [150, 80, 200], [60, 60, 70], [230, 230, 230], [240, 130, 50]],
  pants: [[70, 60, 110], [50, 50, 60], [110, 80, 50], [60, 100, 80], [120, 50, 60], [80, 90, 120]]
};
const rgbs = c => 'rgb(' + c.join(',') + ')';
const UI = {
  inv: false, craft: false, map: false, screen: null, chest: null, recSel: 0, filter: 'all', creativeTab: 0, near: { bench: false, furnace: false }, held: null, dragFrom: null, hbBuilt: false, lastHB: 0,
  anyOpen() { return this.inv || this.craft || this.map || !!this.screen || G.paused || G.state !== 'play'; },
  closeAll() { this.returnHeld(); this.inv = this.craft = this.map = false; G.openChest = null; this.chest = null; this.refreshPanels(); },
  returnHeld() { if (this.held) { const left = addItem(this.held.id, this.held.n); if (left > 0) dropItem(G.player.x, G.player.y, this.held.id, left); this.held = null; this.updateHeld(); } },
  toggleInv() { if (this.inv) this.closeAll(); else { this.closeAll(); this.inv = true; this.refreshPanels(); Snd.sfx('click'); } },
  toggleCraft() { if (this.craft) this.closeAll(); else { this.closeAll(); this.craft = true; this.refreshPanels(); Snd.sfx('click'); } },
  toggleMap() { if (this.map) this.closeAll(); else { this.closeAll(); this.map = true; this.refreshPanels(); } },
  openChest(key) { this.closeAll(); this.inv = true; this.chest = key; G.openChest = key; this.refreshPanels(); },
  openCraft() { if (!this.craft) { this.closeAll(); this.craft = true; this.refreshPanels(); } },
  slotRef(c, i) { return { c, i }; },
  getSlot(c, i) { const p = G.player; if (c === 'inv') return p.inv[i]; if (c === 'eq') return p.equip[i]; if (c === 'chest') { const ch = G.world.chests[this.chest]; return ch ? ch[i] : null; } return null; },
  setSlot(c, i, v) { const p = G.player; if (c === 'inv') p.inv[i] = v; else if (c === 'eq') p.equip[i] = v; else if (c === 'chest') { const ch = G.world.chests[this.chest]; if (ch) ch[i] = v; } },
  slotHTML(c, i, extra) {
    const s = this.getSlot(c, i), sel = (c === 'inv' && i === G.player.sel) ? ' sel' : '';
    return `<div class="slot${sel}${c === 'eq' ? ' eq' : ''}" data-c="${c}" data-i="${i}" ${extra || ''}>${s ? `<img src="${Sprites.iconURL[s.id]}">${s.n > 1 ? `<span class="cnt">${s.n}</span>` : ''}` : ''}</div>`;
  },
  click(c, i, right, shift) {
    const p = G.player; let s = this.getSlot(c, i); Snd.sfx('click');
    if (c === 'eq' && this.held) {
      const hit = ITEMS[this.held.id];
      if (i < 3 && !(hit.type === 'armor' && hit.slot === i)) return;
      if (i >= 3 && hit.type !== 'acc') return;
    }
    if (shift && !this.held && s) {
      if (this.chest && (c === 'inv' || c === 'chest')) { const to = c === 'inv' ? 'chest' : 'inv'; const arr = to === 'inv' ? p.inv : G.world.chests[this.chest]; const it = ITEMS[s.id]; let n = s.n; for (let k = 0; k < arr.length && n > 0; k++) { if (arr[k] && arr[k].id === s.id && arr[k].n < it.stack) { const a = Math.min(n, it.stack - arr[k].n); arr[k].n += a; n -= a; } } for (let k = 0; k < arr.length && n > 0; k++) if (!arr[k]) { arr[k] = { id: s.id, n }; n = 0; } if (n <= 0) this.setSlot(c, i, null); else s.n = n; }
      else if (ITEMS[s.id].type === 'armor' && c === 'inv') { equipFromSlot(i); }
      else if (c === 'eq') { const left = addItem(s.id, s.n); if (!left) this.setSlot(c, i, null); }
      else if (c === 'inv') { const to = i < 10 ? 10 : 0, end = i < 10 ? 40 : 10; for (let k = to; k < end; k++) { const t = p.inv[k]; if (!t) { p.inv[k] = s; p.inv[i] = null; break; } if (t.id === s.id && t.n + s.n <= ITEMS[s.id].stack) { t.n += s.n; p.inv[i] = null; break; } } }
      this.refreshPanels(); G.uiDirty = true; return;
    }
    if (right) {
      if (!this.held && s) { if (ITEMS[s.id].type === 'armor' && c === 'inv') { equipFromSlot(i); this.refreshPanels(); return; } const half = Math.ceil(s.n / 2); this.held = { id: s.id, n: half }; s.n -= half; if (s.n <= 0) this.setSlot(c, i, null); }
      else if (this.held && (!s || s.id === this.held.id) && (!s || s.n < ITEMS[s.id].stack)) { if (!s) this.setSlot(c, i, { id: this.held.id, n: 1 }); else s.n++; this.held.n--; if (this.held.n <= 0) this.held = null; }
    } else {
      if (!this.held) { if (s) { this.held = s; this.setSlot(c, i, null); } }
      else if (!s) { this.setSlot(c, i, this.held); this.held = null; }
      else if (s.id === this.held.id) { const mx = ITEMS[s.id].stack, a = Math.min(mx - s.n, this.held.n); s.n += a; this.held.n -= a; if (this.held.n <= 0) this.held = null; }
      else { this.setSlot(c, i, this.held); this.held = s; }
    }
    G.uiDirty = true; this.updateHeld(); this.refreshPanels();
  },
  updateHeld() { const h = $('held'); if (!this.held) { h.style.display = 'none'; return; } h.style.display = 'block'; h.innerHTML = `<img src="${Sprites.iconURL[this.held.id]}">${this.held.n > 1 ? `<span>${this.held.n}</span>` : ''}`; },
  stats() {
    const p = G.player, s = p.inv[p.sel], it = s && ITEMS[s.id], atk = it && it.dmg ? Math.round(it.dmg * playerDmgMult()) : 0;
    return `Здоровье: <b>${Math.ceil(p.hp)}/${p.maxHp}</b><br>Мана: <b>${Math.floor(p.mana)}/${p.maxMana}</b><br>Защита: <b>${playerDef()}</b><br>Сила атаки: <b>${atk || '—'}</b><br>Скорость: <b>5.4 / 8.6</b><br>Уровень: <b>${p.level}</b><br>Опыт: <b>${p.xp}/${Math.floor(40 * Math.pow(p.level, 1.3))}</b><br>Побеждено: <b>${p.stats.kills}</b>`;
  },
  refreshPanels() {
    const P = $('panels'); if (!G.player) { P.innerHTML = ''; return; } const p = G.player;
    let html = '';
    if (this.inv) {
      let g = ''; for (let i = 0; i < 40; i++) g += this.slotHTML('inv', i);
      let eq = ''; const lab = ['Шлем', 'Нагрудник', 'Поножи', 'Аксессуар 1', 'Аксессуар 2']; for (let i = 0; i < 5; i++) eq += `<div style="display:flex;align-items:center;gap:8px;font-size:12px">${this.slotHTML('eq', i)}${lab[i]}</div>`;
      let chest = ''; if (this.chest && G.world.chests[this.chest]) { let cg = ''; for (let i = 0; i < 20; i++) cg += this.slotHTML('chest', i); chest = `<div><h3>Сундук</h3><div class="grid" style="grid-template-columns:repeat(5,48px)">${cg}</div></div>`; }
      let cre = ''; if (G.mode === 'creative') { let cg = ''; ITEMS.forEach(it => { if (it) cg += `<div class="slot" data-c="cre" data-i="${it.id}" title="${it.n}"><img src="${Sprites.iconURL[it.id]}"></div>`; }); cre = `<div><h3>Все предметы</h3><div class="grid" style="grid-template-columns:repeat(6,48px);max-height:340px;overflow-y:auto">${cg}</div></div>`; }
      html += `<div class="panel" id="invp"><div><h3>Экипировка</h3><div class="eqcol">${eq}</div><div class="stats">${this.stats()}</div></div>
        <div><h3>Инвентарь <span style="font-size:11px;color:#9a94c8;text-transform:none;letter-spacing:0">(верхний ряд — быстрый доступ)</span></h3><div class="grid" style="grid-template-columns:repeat(10,48px)">${g}</div>
        <div style="margin-top:8px"><span class="btn sm" data-act="sort">Сортировать</span> <span class="btn sm" data-act="close">Закрыть (E)</span></div></div>${chest}${cre}</div>`;
    }
    if (this.craft) html += this.craftHTML();
    if (this.map) html += `<div class="panel" id="mapp" style="left:50%;top:50%;transform:translate(-50%,-50%)"><h3>Карта мира <span style="font-size:11px;color:#9a94c8;text-transform:none;letter-spacing:0">(M — закрыть)</span></h3><canvas id="bigmap" width="800" height="300" style="width:min(88vw,1000px);image-rendering:pixelated;border:2px solid #3a2f80;background:#000"></canvas></div>`;
    P.innerHTML = html; if (this.map) this.drawBigMap();
  },
  stationsNear() {
    const p = G.player, w = G.world, r = { bench: false, furnace: false }; const px = Math.floor(p.x), py = Math.floor(p.y + 0.7);
    for (let y = py - 4; y <= py + 4; y++) for (let x = px - 6; x <= px + 6; x++) { const b = BLOCKS[w.get(x, y)]; if (b && b.station) r[b.station] = true; }
    if (G.mode === 'creative') r.bench = r.furnace = true; return r;
  },
  canCraft(r) { if (r.st && !this.near[r.st]) return false; return r.inp.every(a => countItem(a[0]) >= a[1]); },
  craftHTML() {
    this.near = this.stationsNear(); const list = RECIPES.map((r, i) => ({ r, i })).filter(o => this.filter === 'all' || this.canCraft(o.r));
    if (this.recSel >= RECIPES.length) this.recSel = 0;
    let g = ''; list.forEach(o => { const ok = this.canCraft(o.r); g += `<div class="rec ${ok ? 'ok' : 'no'} ${o.i === this.recSel ? 'sel' : ''}" data-rec="${o.i}"><img src="${Sprites.iconURL[o.r.out]}">${o.r.n > 1 ? `<span class="cnt">${o.r.n}</span>` : ''}</div>`; });
    const r = RECIPES[this.recSel], it = ITEMS[r.out], stN = { bench: 'Верстак', furnace: 'Печь' };
    let ing = r.inp.map(a => { const have = countItem(a[0]), ok = have >= a[1]; return `<div class="ing"><img src="${Sprites.iconURL[a[0]]}"><span class="${ok ? 'good' : 'bad'}">${ITEMS[a[0]].n}: ${G.mode === 'creative' ? '∞' : have} / ${a[1]}</span></div>`; }).join('');
    const stOk = !r.st || this.near[r.st];
    return `<div class="panel" id="craftp"><div style="flex:1"><h3>Рецепты</h3><div style="margin-bottom:6px"><span class="tab ${this.filter === 'all' ? 'on' : ''}" data-filter="all">Все</span><span class="tab ${this.filter === 'ok' ? 'on' : ''}" data-filter="ok">Доступные</span></div><div class="rlist">${g || '<div style="grid-column:1/-1;color:#9a94c8">Нет доступных рецептов</div>'}</div></div>
    <div style="width:240px;border-left:2px solid #3a2f80;padding-left:14px"><h3>Создание</h3><div style="display:flex;align-items:center;gap:10px"><div class="slot" style="cursor:default"><img src="${Sprites.iconURL[r.out]}"></div><div><b style="color:#ffd36a">${it.n}</b><br>Получите: ×${r.n}</div></div>
    <div style="margin-top:10px;font-size:13px;color:#9a94c8">Требуется:</div>${ing}
    <div class="ing" style="font-size:13px">Станция: <span class="${stOk ? 'good' : 'bad'}">${r.st ? stN[r.st] + (stOk ? ' ✓ рядом' : ' — нет рядом') : 'не нужна'}</span></div>
    <div class="btn ${this.canCraft(r) ? '' : 'dis'}" data-act="craft" style="width:100%;margin-top:8px">Создать</div><div class="btn sm" data-act="close" style="width:100%">Закрыть (C)</div></div></div>`;
  },
  doCraft() {
    const r = RECIPES[this.recSel]; if (!this.canCraft(r)) { Snd.sfx('hurt'); return; }
    r.inp.forEach(a => removeItem(a[0], a[1])); const left = addItem(r.out, r.n); if (left > 0) dropItem(G.player.x, G.player.y, r.out, left);
    G.player.stats.crafted++; Snd.sfx('craft'); floatText(G.player.x, G.player.y - 0.5, '+' + r.n + ' ' + ITEMS[r.out].n, '#8affb0'); this.refreshPanels();
  },
  sortInv() {
    const p = G.player, items = []; for (let i = 10; i < 40; i++) if (p.inv[i]) items.push(p.inv[i]);
    const m = {}; items.forEach(s => { if (!m[s.id]) m[s.id] = 0; m[s.id] += s.n; });
    const ids = Object.keys(m).map(Number).sort((a, b) => a - b); const out = [];
    ids.forEach(id => { let n = m[id]; const mx = ITEMS[id].stack; while (n > 0) { const a = Math.min(n, mx); out.push({ id, n: a }); n -= a; } });
    for (let i = 10; i < 40; i++) p.inv[i] = out[i - 10] || null; this.refreshPanels(); G.uiDirty = true; Snd.sfx('click');
  },
  tipHTML(c, i) {
    let it; if (c === 'cre') it = ITEMS[i]; else { const s = this.getSlot(c, i); if (!s) return ''; it = ITEMS[s.id]; }
    const mult = playerDmgMult(), L = []; L.push(`<b>${it.n}</b>`);
    const tn = { block: 'Блок', wall: 'Фоновая стена', tool: 'Инструмент', weapon: 'Оружие', staff: 'Магический посох', armor: 'Броня', consume: 'Расходуемое', mat: 'Материал', summon: 'Предмет призыва' };
    L.push(`<span class="d">${tn[it.type] || ''}</span>`);
    if (it.dmg) L.push(`Урон: <span class="g">${Math.round(it.dmg * mult)}</span>`); if (it.power) L.push(`Скорость добычи: <span class="g">×${it.power}</span> (ур. ${it.tier})`);
    if (it.def !== undefined) L.push(`Защита: <span class="g">+${it.def}</span>`); if (it.mana && it.type === 'staff') L.push(`Расход маны: ${it.mana}`);
    if (it.type === 'block') { const b = BLOCKS[it.place]; if (b.h) L.push(`Прочность: ${b.h}` + (b.t ? `, нужна кирка ур. ${b.t}` : '')); if (b.station) L.push('Рабочая станция'); }
    if (it.desc) L.push(`<span class="d">${it.desc}</span>`); return L.join('<br>');
  },
  drawBigMap() {
    const cv = $('bigmap'); if (!cv) return; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#000'; g.fillRect(0, 0, 800, 300); g.drawImage(G.mapCv, 0, 0);
    const p = G.player; g.fillStyle = '#fff'; g.fillRect(p.x - 2, p.y - 2, 5, 5); g.fillStyle = '#f33'; g.fillRect(p.x - 1, p.y - 1, 3, 3);
    G.world.altars.forEach(a => { if (G.explored[a.y * G.world.w + a.x]) { g.fillStyle = a.t === 'forest' ? '#6f6' : '#c8f'; g.fillRect(a.x - 2, a.y - 2, 4, 4); } });
    const sp = G.world.spawn; g.fillStyle = '#ffd23a'; g.fillRect(sp.x - 1, sp.y - 1, 3, 3);
  },
  /* ===== HUD ===== */
  buildHotbar() { const hb = $('hotbar'); hb.innerHTML = ''; for (let i = 0; i < 10; i++) { const d = document.createElement('div'); d.className = 'slot'; d.dataset.c = 'inv'; d.dataset.i = i; hb.appendChild(d); } this.hbBuilt = true; },
  updateHUD(dt) {
    if (!G.player) return; const p = G.player;
    if (!this.hbBuilt) this.buildHotbar();
    this.lastHB -= dt; if (G.uiDirty || this.lastHB <= 0) {
      this.lastHB = 0.25; const hb = $('hotbar').children;
      for (let i = 0; i < 10; i++) { const s = p.inv[i], d = hb[i]; d.className = 'slot' + (i === p.sel ? ' sel' : ''); d.innerHTML = `<span class="key">${i === 9 ? 0 : i + 1}</span>` + (s ? `<img src="${Sprites.iconURL[s.id]}">${s.n > 1 ? `<span class="cnt">${s.n}</span>` : ''}` : ''); }
      if (this.inv) { const st = document.querySelector('#invp .stats'); if (st) st.innerHTML = this.stats(); }
      if (this.craft && !this.craftBusy) { /* список обновляется по действиям */ }
      G.uiDirty = false;
    }
    $('hpFill').style.width = (p.hp / p.maxHp * 100) + '%'; $('hpTxt').textContent = Math.ceil(p.hp) + ' / ' + p.maxHp;
    $('mpFill').style.width = (p.mana / p.maxMana * 100) + '%'; $('mpTxt').textContent = Math.floor(p.mana) + ' / ' + p.maxMana;
    const need = Math.floor(40 * Math.pow(p.level, 1.3)); $('xpFill').style.width = (p.xp / need * 100) + '%'; $('lvlTxt').textContent = 'Ур. ' + p.level;
    const o2b = $('o2Bar');
    if (o2b) {
      const ox = p.oxygen === undefined ? 100 : p.oxygen;
      if (ox < 99.5) { o2b.classList.remove('hidden'); $('o2Fill').style.width = ox + '%'; $('o2Txt').textContent = 'O2 ' + Math.ceil(ox) + '%'; }
      else o2b.classList.add('hidden');
    }
    const w = G.world, hh = Math.floor(G.time), mm = Math.floor((G.time - hh) * 60), dep = Math.floor(p.y + p.h - 78);
    const bm = w.biomeAt(Math.floor(p.x), Math.floor(p.y));
    const zone = dep < 5 ? 'Поверхность' : dep < 55 ? 'Пещеры' : dep < 120 ? 'Глубины' : 'Бездна';
    const modHud = (typeof ModPirates !== 'undefined' ? ModPirates.hudText() : '') + (typeof ModIndustrial !== 'undefined' ? ModIndustrial.hudText() : '');
    $('info').innerHTML = `<b>${BIOME_NAMES[bm] || bm}</b> • ${zone}<br>${dep < 0 ? 'Высота: ' + (-dep) : 'Глубина: ' + dep} м • 🪙 ${p.coins || 0}<br>${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${G.isNight ? '(ночь)' : '(день)'}${G.weather.rain > 0.2 ? ' • Дождь' : ''}<br>${DIFFS[G.mode]}${Settings.v.fps ? ' • FPS: ' + G.fps : ''}${modHud}`;
    const bb = $('bossbar'); if (G.boss && !G.boss.dead) { bb.classList.remove('hidden'); $('bossname').textContent = G.boss.def.n; $('bossFill').style.width = clamp(G.boss.hp / G.boss.maxhp * 100, 0, 100) + '%'; } else bb.classList.add('hidden');
    const bn = $('banner'); if (G.bossBanner && G.bossBanner.t > 0) { G.bossBanner.t -= dt; bn.innerHTML = G.bossBanner.txt + (G.bossBanner.sub ? `<small>${G.bossBanner.sub}</small>` : ''); bn.classList.add('on'); } else bn.classList.remove('on');
    // миникарта
    const mc = $('minimap'), mg = mc.getContext('2d'); mg.imageSmoothingEnabled = false; mg.fillStyle = '#000'; mg.fillRect(0, 0, 160, 110);
    mg.drawImage(G.mapCv, Math.floor(p.x - 80), Math.floor(p.y - 55), 160, 110, 0, 0, 160, 110);
    if (Math.floor(Render.time * 2) % 2) { mg.fillStyle = '#fff'; mg.fillRect(78, 53, 4, 4); } mg.fillStyle = '#f33'; mg.fillRect(79, 54, 2, 2);
    G.enemies.forEach(e => { const ex = Math.floor(e.x - p.x + 80), ey = Math.floor(e.y - p.y + 55); if (ex >= 0 && ex < 160 && ey >= 0 && ey < 110 && Math.hypot(e.x - p.x, e.y - p.y) < 40) { mg.fillStyle = e.def.boss ? '#c8f' : '#f55'; mg.fillRect(ex, ey, 2, 2); } });
    if (this.craft && !this.craftBusy) { this.craftTimer = (this.craftTimer || 0) - dt; if (this.craftTimer <= 0) { this.craftTimer = 0.6; const n0 = JSON.stringify(this.near); this.near = this.stationsNear(); if (JSON.stringify(this.near) !== n0) this.refreshPanels(); } }
  },
  /* ===== экраны ===== */
  setScreen(html, cls) { const s = $('screens'); s.innerHTML = html ? `<div class="screen ${cls || ''}">${html}</div>` : ''; this.screen = html ? true : null; },
  hideScreen() { this.setScreen(''); },
  btn(txt, act, extra) { return `<div class="btn" data-act="${act}" ${extra || ''}>${txt}</div>`; },
  mainMenu() {
    G.state = 'menu'; G.paused = false; $('hud').classList.add('hidden'); $('panels').innerHTML = '';
    const has = !!localStorage.getItem('db_last');
    this.setScreen(`<div class="menu"><img id="logo" src="${Render.logoURL}"><div class="sub">ТАЙНЫ ГЛУБИН</div>
      ${this.btn('Продолжить', 'continue', has ? '' : 'disabled')}${this.btn('Новая игра', 'newworld')}${this.btn('Выбор мира', 'worlds')}${this.btn('Создание персонажа', 'char')}${this.btn('Настройки', 'settings')}${this.btn('Управление', 'controls')}${this.btn('Об игре', 'about')}</div>
      <div class="foot"><b>AIDEN GAMES</b><br>Версия 1.0</div>`);
    Snd.setMode('menu');
  },
  async worldsScreen() {
    let list = []; try { list = await DB.all('meta'); } catch (e) { }
    list.sort((a, b) => (b.played || 0) - (a.played || 0));
    const rows = list.map(m => `<div class="wl"><div class="nm"><b>${esc(m.name)}</b><small>${DIFFS[m.mode] || m.mode} • сид: ${esc(m.seed)} • ${new Date(m.played || m.created).toLocaleString('ru-RU')}${m.dead ? ' • <span class="bad">ПОГИБ (хардкор)</span>' : ''}</small></div>
      ${m.dead ? '' : `<div class="btn sm" data-act="play" data-id="${m.id}">Играть</div>`}<div class="btn sm" data-act="delworld" data-id="${m.id}">Удалить</div></div>`).join('') || '<div style="color:#9a94c8;padding:16px 0">Сохранённых миров пока нет. Создайте первый!</div>';
    this.setScreen(`<div class="box" style="width:640px"><h2>Выбор мира</h2>${rows}<div style="margin-top:14px">${this.btn('Новый мир', 'newworld')}${this.btn('Назад', 'back')}</div></div>`, 'dim');
  },
  newWorldScreen() {
    const ch = Chars.current();
    this.setScreen(`<div class="box"><h2>Новый мир</h2>
      <div class="row">Название мира <input type="text" id="nwName" maxlength="24" value="Мир ${(Math.random() * 900 + 100) | 0}"></div>
      <div class="row">Seed (пусто — случайный) <input type="text" id="nwSeed" maxlength="24" placeholder="например: aiden"></div>
      <div class="row">Сложность <select id="nwMode"><option value="normal">Обычный — возрождение после гибели</option><option value="hard">Сложный — сильнее враги</option><option value="hardcore">Хардкор — гибель завершает забег</option><option value="creative">Творческий — бесконечные ресурсы</option></select></div>
      <div class="row">Персонаж <b style="color:#ffd36a">${esc(ch.name)}</b> <span class="btn sm" data-act="char">Изменить</span></div>
      <div class="row" style="color:#9a94c8;font-size:13px">Размер мира: 800 × 300 блоков</div>
      <div style="margin-top:10px">${this.btn('Создать мир и играть', 'create')}${this.btn('Назад', 'back')}</div></div>`, 'dim');
  },
  charScreen() {
    const chars = Chars.list(); let cur = Chars.current(); const st = { id: cur.id, name: cur.name, look: Object.assign({}, cur.look) };
    this.charState = st;
    const sw = (k, cols) => cols.map((c, i) => `<span class="sw ${JSON.stringify(st.look[k]) === JSON.stringify(c) ? 'on' : ''}" data-sw="${k}" data-v="${i}" style="background:${rgbs(c)}"></span>`).join('');
    this.setScreen(`<div class="box" style="width:640px"><h2>Создание персонажа</h2><div style="display:flex;gap:26px">
      <div style="text-align:center"><canvas id="charPrev" width="192" height="192" style="background:linear-gradient(#2a2060,#7a4a80);border:3px solid #6b5bd2"></canvas></div>
      <div style="flex:1"><div class="row">Имя <input type="text" id="chName" maxlength="16" value="${esc(st.name)}" style="min-width:150px"></div>
      <div>Кожа<br>${sw('skin', COLS.skin)}</div><div>Волосы<br>${sw('hair', COLS.hair)}</div><div>Одежда<br>${sw('shirt', COLS.shirt)}</div><div>Штаны<br>${sw('pants', COLS.pants)}</div>
      <div class="row">Причёска <span><span class="tab ${st.look.style === 0 ? 'on' : ''}" data-style="0">Короткая</span><span class="tab ${st.look.style === 1 ? 'on' : ''}" data-style="1">Длинная</span><span class="tab ${st.look.style === 2 ? 'on' : ''}" data-style="2">Хохолок</span></span></div>
      ${chars.length > 1 ? `<div class="row">Сохранённые <select id="chSel">${chars.map(c => `<option value="${c.id}" ${c.id === st.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>` : ''}
      </div></div><div style="margin-top:12px">${this.btn('Сохранить', 'charsave')}${this.btn('Создать нового', 'charnew')}${chars.length > 1 ? this.btn('Удалить', 'chardel') : ''}${this.btn('Назад', 'back')}</div></div>`, 'dim');
    this.drawCharPrev();
  },
  drawCharPrev() { const cv = $('charPrev'); if (!cv || !this.charState) return; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 192, 192); const spr = playerFrame(this.charState.look, 'idle' + (Math.floor(Date.now() / 600) % 2)); g.drawImage(spr, 0, -10, 192, 192); MenuScene.look = this.charState.look; },
  settingsScreen() {
    const s = Settings.v;
    this.setScreen(`<div class="box" style="width:520px"><h2>Настройки</h2>
      <div class="row">Громкость музыки <input type="range" id="stMusic" min="0" max="100" value="${Math.round(s.music * 100)}"></div>
      <div class="row">Громкость эффектов <input type="range" id="stSfx" min="0" max="100" value="${Math.round(s.sfx * 100)}"></div>
      <div class="row">Показывать FPS <input type="checkbox" id="stFps" ${s.fps ? 'checked' : ''}></div>
      <div class="row">Дождь и снег <input type="checkbox" id="stWeather" ${s.weather ? 'checked' : ''}></div>
      <div class="row">Масштаб графики <select id="stZoom"><option value="0">Авто</option><option value="2">×2</option><option value="3">×3</option><option value="4">×4</option></select></div>
      <div class="row">Полноэкранный режим (F) ${this.btn('Переключить', 'fs', 'style="width:auto"')}</div>
      <div style="margin-top:12px;padding-top:10px;border-top:1px solid #3a2f80"><b style="color:#ffd36a">Подключаемые моды</b></div>
      <div class="row">Мод Arcana (магия Thaumcraft) <input type="checkbox" id="stModArcana" ${s.modArcana !== false ? 'checked' : ''}></div>
      <div class="row">Мод Pirates (пиратское вторжение) <input type="checkbox" id="stModPirates" ${s.modPirates !== false ? 'checked' : ''}></div>
      <div class="row">Мод Industrial (EU, дробитель, джетпак) <input type="checkbox" id="stModIndustrial" ${s.modIndustrial !== false ? 'checked' : ''}></div>
      <div style="margin-top:10px">${this.btn('Назад', 'back')}</div></div>`, 'dim');
    $('stZoom').value = s.zoom;
  },
  controlsScreen() {
    this.setScreen(`<div class="box" style="width:600px"><h2>Управление</h2><div class="keys">
      <b>A / D</b><span>Движение влево / вправо</span><b>Shift</b><span>Бег</span><b>Пробел</b><span>Прыжок (в воде — плыть вверх)</span><b>W / S</b><span>Лестница вверх / вниз; S — спрыгнуть с платформы</span>
      <b>ЛКМ</b><span>Действие предмета: добыча, удар, магия, зелье, установка</span><b>ПКМ</b><span>Строительство и взаимодействие (двери, сундуки, кровать, алтари, верстак)</span>
      <b>E</b><span>Инвентарь</span><b>C</b><span>Крафт</span><b>M</b><span>Карта мира</span><b>Q</b><span>Крюк-кошка (если есть)</span><b>1 – 0</b><span>Выбор предмета в панели быстрого доступа (колесо мыши тоже)</span>
      <b>ESC</b><span>Пауза / закрыть окно</span><b>F</b><span>Полноэкранный режим</span></div>
      <div style="margin-top:14px">${this.btn('Обучение', 'tutorial')}${this.btn('Назад', 'back')}</div></div>`, 'dim');
  },
  aboutScreen() {
    this.setScreen(`<div class="box" style="width:600px"><h2>Об игре</h2><p style="line-height:22px"><b style="color:#ffd36a">DEPTHBOUND — Тайны глубин</b> — процедурная 2D-песочница: исследуйте мир, спускайтесь в кристаллические и вулканические глубины, добывайте руды, стройте дом, создавайте снаряжение и сражайтесь с существами и боссами.</p><p style="line-height:22px">Миры создаются из seed, мир сохраняется автоматически в вашем браузере (IndexedDB). Игра работает без регистрации и серверов.</p><p style="color:#9a94c8">Разработка: <b>AIDEN GAMES</b> • Версия 1.0 • Графика и музыка создаются программно.</p><div>${this.btn('Назад', 'back')}</div></div>`, 'dim');
  },
  tutorialScreen(page, after) {
    const pages = [
      ['Добро пожаловать!', 'Вы — странник у начала огромного мира. Двигайтесь на <b>A/D</b>, прыгайте <b>Пробелом</b>, бегите с <b>Shift</b>. Цель — исследовать, выжить и победить древних стражей.'],
      ['Добыча и строительство', '<b>ЛКМ</b> с киркой — добыча блоков (нужен уровень кирки!). Выбранный блок устанавливается <b>ПКМ</b> или ЛКМ. Выбирайте предметы клавишами <b>1–0</b>. Предметы выпадают — подходите, чтобы подобрать.'],
      ['Крафт', 'Нажмите <b>C</b>. Начните с дерева: брёвна → доски → верстак. Руды переплавляются в <b>печи</b> в слитки. Станции должны быть рядом с вами. Ночью появляются опасные существа — постройте дом с кроватью (ПКМ — точка возрождения).'],
      ['Глубины и боссы', 'Чем глубже — тем опаснее и ценнее. <b>Лесной алтарь</b> у поверхности (ПКМ) пробуждает Хранителя корней. В кристаллических глубинах стоит <b>Алтарь бездны</b>: создайте Ядро Бездны на верстаке и призовите Сердце Бездны. Игра сохраняется автоматически.']
    ];
    const pg = pages[page];
    this.setScreen(`<div class="box" style="width:560px"><h2>${pg[0]}</h2><p style="line-height:24px;font-size:16px">${pg[1]}</p><div style="color:#9a94c8;margin:8px 0">Страница ${page + 1} из ${pages.length}</div><div>${page < pages.length - 1 ? this.btn('Далее', 'tutnext', `data-p="${page + 1}"`) : this.btn('Играть!', 'tutend')}${page < pages.length - 1 ? this.btn('Пропустить', 'tutend') : ''}</div></div>`, 'dim');
    this.tutAfter = after;
  },
  pauseScreen() { G.paused = true; this.setScreen(`<div class="menu"><h2 style="letter-spacing:6px;color:#ffd36a;text-shadow:3px 3px 0 #000;font-size:32px">ПАУЗА</h2>${this.btn('Продолжить', 'resume')}${this.btn('Сохранить игру', 'savenow')}${this.btn('Настройки', 'settings')}${this.btn('Управление', 'controls')}${this.btn('Сохранить и выйти в меню', 'tomenu')}</div>`, 'dim'); },
  deathScreen(hard) { this.setScreen(`<div class="dead"><h1>${hard ? 'ЗАБЕГ ЗАВЕРШЁН' : 'ВЫ ПОГИБЛИ'}</h1><p style="font-size:18px">${hard ? 'Хардкор: персонаж потерян. Остальные ваши миры не затронуты.' : 'Возрождение через мгновение…'}</p>${hard ? this.btn('В главное меню', 'tomenu') : ''}</div>`, 'dim'); },
  loading(txt, p) {
    if (!$('lbar')) this.setScreen(`<div class="box load"><h2>Создание мира</h2><div id="ltxt"></div><div class="pbar"><i id="lbar"></i></div></div>`, 'dim');
    $('ltxt').textContent = txt; $('lbar').style.width = Math.round(p * 100) + '%';
  },
  back() { this.backFn ? this.backFn() : this.mainMenu(); }
};
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
