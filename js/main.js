/* DEPTHBOUND — главный модуль: состояние, ввод, цикл, запуск */
'use strict';
const G = {
  state: 'menu', paused: false, world: null, player: null, enemies: [], projs: [], parts: [], hazards: [], texts: [], drops: [], cam: { x: 0, y: 0 },
  keys: {}, mouse: { l: false, r: false }, mx: 0, my: 0, cx: 0, cy: 0, time: 8, daylight: 1, isNight: false, weather: { rain: 0, target: 0, timer: 90 }, shake: 0,
  meta: null, mode: 'normal', boss: null, flags: {}, ui: UI, spawnT: 3, uiDirty: true, dtReal: 0.016, fps: 0, explored: null, mapCv: null, camU: 0, camV: 0, Z: 3, gameOver: false, bossBanner: null
};
const DAYLEN = 720; // секунд на сутки
let cvs, ctx, lastT = 0, fpsC = 0, fpsT = 0, hudT = 0, saveT = 0, musicT = 0, mapDirty = false, mapImg = null, mapCtx = null, expT = 0, waterT = 0, deadShown = false;
const Nav = { stack: [] };
function show(name, arg) {
  UI.cur = name;
  ({ main: () => { Nav.stack = []; UI.mainMenu(); }, worlds: () => UI.worldsScreen(), new: () => UI.newWorldScreen(), char: () => UI.charScreen(), settings: () => UI.settingsScreen(), controls: () => UI.controlsScreen(), about: () => UI.aboutScreen(), pause: () => { Nav.stack = []; UI.pauseScreen(); } })[name]();
}
function nav(name) { if (UI.cur) Nav.stack.push(UI.cur); show(name); }
function goBack() { const n = Nav.stack.pop(); if (n) show(n); else if (G.state === 'play') show('pause'); else show('main'); }

/* ===== карта ===== */
const MAPC = {};
function mapRGB(id) { if (MAPC[id]) return MAPC[id]; let c; if (ORE[id] && id !== 14 && id !== 15) c = ORE[id]; else if (id === 14) c = [110, 150, 255]; else if (id === 15) c = [80, 255, 220]; else if (id === B.WATER) c = [50, 110, 220]; else if (id === B.LAVA) c = [255, 100, 30]; else { const m = /(\d+),(\d+),(\d+)/.exec(blockColor(id)); c = m ? [+m[1], +m[2], +m[3]] : [128, 128, 128]; } return MAPC[id] = c; }
function paintMapPixel(x, y) {
  const w = G.world, k = y * w.w + x, o = k * 4, d = mapImg.data, f = w.fg[k]; let c;
  const b = BLOCKS[f];
  if (f && (b.solid || b.liq || b.station || b.chest || b.altar)) c = mapRGB(f); else if (w.bg[k]) c = [28, 26, 38]; else if (y < w.surf[x] + 4) c = [96, 150, 220]; else c = [6, 6, 10];
  d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
}
G.explore = function (px, py) {
  expT -= G.dtReal; if (expT > 0) return; expT = 0.15; const w = G.world, rx = 28, ry = 18, cx = Math.floor(px), cy = Math.floor(py); let ch = false;
  for (let y = Math.max(0, cy - ry); y <= Math.min(w.h - 1, cy + ry); y++) for (let x = Math.max(0, cx - rx); x <= Math.min(w.w - 1, cx + rx); x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry; if (dx * dx + dy * dy > 1) continue; const k = y * w.w + x; if (!G.explored[k]) { G.explored[k] = 1; paintMapPixel(x, y); ch = true; }
  }
  if (ch) mapDirty = true;
};
function initMap() {
  const w = G.world; if (!G.explored) G.explored = new Uint8Array(w.w * w.h);
  G.mapCv = mkCanvas(w.w, w.h); mapCtx = G.mapCv.getContext('2d'); mapImg = mapCtx.createImageData(w.w, w.h);
  for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) { const k = y * w.w + x; if (G.explored[k]) paintMapPixel(x, y); }
  mapCtx.putImageData(mapImg, 0, 0); mapDirty = false;
  w.onChange = (x, y) => { if (G.explored[y * w.w + x]) { paintMapPixel(x, y); mapDirty = true; } };
}
/* ===== запуск игры ===== */
function startGame(world, player, meta, data) {
  Object.assign(G, { world, player, meta, mode: meta.mode, enemies: [], projs: [], parts: [], hazards: [], texts: [], drops: [], boss: null, gameOver: false, paused: false, shake: 0, spawnT: 4, bossBanner: null, openChest: null });
  G.flags = (data && data.flags) || {}; G.time = (data && data.time) || 8; G.explored = (data && data.explored) || null; G.sessionStart = Date.now();
  G.weather = { rain: 0, target: 0, timer: rnd(60, 140) };
  initMap(); if (typeof Expansion !== 'undefined') Expansion.reset(); if (typeof ModPirates !== 'undefined') ModPirates.reset(); UI.inv = UI.craft = UI.map = false; UI.chest = null; UI.held = null; UI.updateHeld(); UI.hideScreen(); UI.refreshPanels();
  G.state = 'play'; G.cam.x = player.x - 20; G.cam.y = player.y - 11; deadShown = false; $('hud').classList.remove('hidden'); UI.hbBuilt = false; G.uiDirty = true;
  MenuScene.look = player.look; saveT = 30;
}
function randSeed() { return String(Math.floor(Math.random() * 1e9)); }
async function createWorld(name, seed, mode) {
  UI.setScreen(''); UI.loading('Подготовка…', 0); await tick();
  seed = (seed || '').trim() || randSeed();
  const world = new World(seed); await world.generate((p, t) => UI.loading(t, p));
  const ch = Chars.current(), p = newPlayer(ch.look, ch.name); p.x = world.spawn.x; p.y = world.spawn.y; giveStarter(p);
  const meta = { id: 'w' + Date.now().toString(36) + Math.floor(Math.random() * 1000), name: name || 'Мир', seed, mode, created: Date.now(), played: Date.now(), playtime: 0, dead: false };
  G.world = world; G.mode = mode; G.player = p; startGame(world, p, meta, null); await saveWorld(true);
  Snd.setMode('day');
  if (!localStorage.getItem('db_tut')) { localStorage.setItem('db_tut', '1'); G.paused = true; UI.tutorialScreen(0); }
}
async function loadWorld(id) {
  UI.setScreen(''); UI.loading('Загрузка мира…', 0.3); await tick();
  let data, meta;
  try { data = await DB.get('data', id); meta = (await DB.all('meta')).find(m => m.id === id); } catch (e) { }
  if (!data || !meta) { toast('Сохранение не найдено'); show('main'); return; }
  if (meta.dead) { toast('Этот хардкор-забег завершён'); show('worlds'); return; }
  const world = new World(meta.seed, data.w, data.h); world.fg = data.fg; world.bg = data.bg; world.surf = data.surf; world.bio = data.bio; world.chests = data.chests || {}; world.altars = data.altars || []; world.spawn = data.spawn; world.flags = data.flags || {};
  for (let x = 0; x < world.w; x++) world.recalcSky(x);
  const d = data.player, p = newPlayer(d.look, d.name); Object.assign(p, d);
  while (p.equip.length < 5) p.equip.push(null);
  if (p.coins === undefined) p.coins = 40;
  p.vx = p.vy = 0; p.dead = false; if (p.hp <= 0) p.hp = p.maxHp; p.iframes = 2;
  G.world = world; G.mode = meta.mode; G.player = p; startGame(world, p, meta, data);
  try { localStorage.setItem('db_last', id); } catch (e) { }
  toast('Мир «' + meta.name + '» загружен');
}
async function toMenu() { await saveWorld(true); G.state = 'menu'; G.world = null; G.player = null; G.paused = false; UI.closeAll(); Nav.stack = []; show('main'); }
/* ===== ввод ===== */
function setupInput() {
  window.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('keydown', e => {
    Snd.init(); if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') { if (e.code === 'Escape') e.target.blur(); return; }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    G.keys[e.code] = true; if (e.repeat) return;
    if (e.code === 'KeyF') { toggleFS(); return; }
    if (e.code === 'Escape') {
      if (G.state !== 'play') { if (UI.screen && UI.cur !== 'main') goBack(); return; }
      if (UI.inv || UI.craft || UI.map) { UI.closeAll(); return; }
      if (UI.screen && G.paused) { if (UI.cur === 'pause') { UI.hideScreen(); G.paused = false; } else if (UI.cur) goBack(); return; }
      if (!G.gameOver && !(G.player && G.player.dead)) show('pause'); return;
    }
    if (G.state !== 'play' || G.paused || UI.screen) return;
    if (G.player.dead) return;
    if (e.code === 'KeyE') UI.toggleInv(); else if (e.code === 'KeyC') UI.toggleCraft(); else if (e.code === 'KeyM') UI.toggleMap();
    else if (e.code === 'KeyQ' && typeof Expansion !== 'undefined') Expansion.fireHook();
    else if (/^Digit\d$/.test(e.code)) { const n = +e.code[5]; G.player.sel = n === 0 ? 9 : n - 1; G.uiDirty = true; }
  });
  window.addEventListener('keyup', e => { delete G.keys[e.code]; });
  window.addEventListener('blur', () => { G.keys = {}; G.mouse.l = G.mouse.r = false; });
  window.addEventListener('mousemove', e => { G.cx = e.clientX; G.cy = e.clientY; const h = $('held'); h.style.left = (e.clientX + 6) + 'px'; h.style.top = (e.clientY + 6) + 'px'; moveTip(e); });
  cvs.addEventListener('mousedown', e => { Snd.init(); if (e.button === 0) G.mouse.l = true; if (e.button === 2) { G.mouse.r = true; G.mouseRClick = true; } });
  window.addEventListener('mouseup', e => {
    if (e.button === 0) G.mouse.l = false; if (e.button === 2) G.mouse.r = false;
    if (UI.dragFrom && UI.held) { const t = e.target.closest && e.target.closest('.slot[data-c]'); if (t && t.dataset.c !== 'cre' && !(t.dataset.c === UI.dragFrom.c && +t.dataset.i === UI.dragFrom.i)) UI.click(t.dataset.c, +t.dataset.i, false, false); }
    UI.dragFrom = null;
  });
  cvs.addEventListener('wheel', e => { if (G.state === 'play' && !UI.anyOpen()) { const p = G.player; p.sel = (p.sel + (e.deltaY > 0 ? 1 : 9)) % 10; G.uiDirty = true; } e.preventDefault(); }, { passive: false });
  document.addEventListener('mousedown', e => {
    const sl = e.target.closest && e.target.closest('.slot[data-c]'); if (!sl || G.state !== 'play') return;
    const c = sl.dataset.c, i = +sl.dataset.i;
    if (c === 'cre') { if (UI.held) UI.held = null; else UI.held = { id: i, n: ITEMS[i].stack > 1 ? Math.min(ITEMS[i].stack, 100) : 1 }; UI.updateHeld(); return; }
    if (!UI.inv && c === 'inv') { G.player.sel = i; G.uiDirty = true; Snd.sfx('click'); return; }
    if (c === 'inv' && !UI.inv) return;
    UI.click(c, i, e.button === 2, e.shiftKey); if (e.button === 0) UI.dragFrom = { c, i };
  });
  document.addEventListener('click', onClick);
  document.addEventListener('input', e => {
    const id = e.target.id; if (id === 'stMusic') { Settings.v.music = e.target.value / 100; Snd.setVol('music', Settings.v.music); Settings.save(); } else if (id === 'stSfx') { Settings.v.sfx = e.target.value / 100; Snd.setVol('sfx', Settings.v.sfx); Settings.save(); }
    else if (id === 'stFps') { Settings.v.fps = e.target.checked; Settings.save(); } else if (id === 'stWeather') { Settings.v.weather = e.target.checked; Settings.save(); }
    else if (id === 'stModArcana') { Settings.v.modArcana = e.target.checked; Settings.save(); }
    else if (id === 'stModPirates') { Settings.v.modPirates = e.target.checked; Settings.save(); }
    else if (id === 'stModIndustrial') { Settings.v.modIndustrial = e.target.checked; Settings.save(); }
    else if (id === 'chName' && UI.charState) UI.charState.name = e.target.value;
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'stZoom') { Settings.v.zoom = +e.target.value; Settings.save(); } else if (e.target.id === 'chSel') { localStorage.setItem('db_char', e.target.value); UI.charScreen(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') saveWorld(true); });
  window.addEventListener('beforeunload', () => { if (G.state === 'play') saveWorld(true); });
  window.addEventListener('resize', resize);
}
function toggleFS() { const d = document, el = d.documentElement; if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else (el.requestFullscreen || el.webkitRequestFullscreen || (() => { })).call(el); }
function moveTip(e) {
  const t = $('tip'), sl = e.target.closest && e.target.closest('.slot[data-c], .rec'); let html = '';
  if (sl && G.player) { if (sl.dataset.c) { html = UI.tipHTML(sl.dataset.c, +sl.dataset.i); } else if (sl.dataset.rec) { const r = RECIPES[+sl.dataset.rec]; html = UI.tipHTML('cre', r.out); } }
  if (!html) { t.classList.add('hidden'); return; } t.innerHTML = html; t.classList.remove('hidden');
  let x = e.clientX + 16, y = e.clientY + 16; const r = t.getBoundingClientRect(); if (x + r.width > innerWidth) x = e.clientX - r.width - 10; if (y + r.height > innerHeight) y = innerHeight - r.height - 6; t.style.left = x + 'px'; t.style.top = y + 'px';
}
async function onClick(e) {
  const t = e.target; Snd.init();
  const rec = t.closest && t.closest('.rec'); if (rec) { UI.recSel = +rec.dataset.rec; UI.refreshPanels(); Snd.sfx('click'); return; }
  const buy = t.closest && t.closest('[data-buy]'); if (buy && typeof Expansion !== 'undefined') { Expansion.buy(+buy.dataset.buy); return; }
  const arc = t.closest && t.closest('[data-arcana]'); if (arc && typeof ModArcana !== 'undefined') { ModArcana.craftAlchemy(+arc.dataset.arcana); return; }
  const mac = t.closest && t.closest('[data-macerate]'); if (mac && typeof ModIndustrial !== 'undefined') { ModIndustrial.macerate(+mac.dataset.macerate); return; }
  const tab = t.closest && t.closest('[data-filter]'); if (tab) { UI.filter = tab.dataset.filter; UI.refreshPanels(); return; }
  const sw = t.closest && t.closest('[data-sw]'); if (sw && UI.charState) { UI.charState.look[sw.dataset.sw] = COLS[sw.dataset.sw][+sw.dataset.v]; UI.rebuildSwatches(); return; }
  const st = t.closest && t.closest('[data-style]'); if (st && UI.charState) { UI.charState.look.style = +st.dataset.style; UI.rebuildSwatches(); return; }
  const b = t.closest && t.closest('[data-act]'); if (!b || b.hasAttribute('disabled')) return;
  const act = b.dataset.act; Snd.sfx('click');
  switch (act) {
    case 'continue': { const id = localStorage.getItem('db_last'); if (id) loadWorld(id); break; }
    case 'newworld': nav('new'); break; case 'worlds': nav('worlds'); break; case 'char': nav('char'); break; case 'settings': nav('settings'); break; case 'controls': nav('controls'); break; case 'about': nav('about'); break;
    case 'back': goBack(); break;
    case 'play': loadWorld(b.dataset.id); break;
    case 'delworld': if (confirm('Удалить этот мир безвозвратно? Другие миры не пострадают.')) { await DB.del('data', b.dataset.id); await DB.del('meta', b.dataset.id); if (localStorage.getItem('db_last') === b.dataset.id) localStorage.removeItem('db_last'); UI.worldsScreen(); } break;
    case 'create': { const name = $('nwName').value.trim() || 'Мир', seed = $('nwSeed').value, mode = $('nwMode').value; Nav.stack = []; createWorld(name, seed, mode); break; }
    case 'charsave': case 'charnew': {
      const st = UI.charState, list = Chars.list(); const name = ($('chName').value.trim() || 'Странник').slice(0, 16);
      if (act === 'charnew' || !list.find(c => c.id === st.id)) { const id = 'c' + Date.now().toString(36); list.push({ id, name, look: st.look }); localStorage.setItem('db_char', id); }
      else { const c = list.find(c => c.id === st.id); c.name = name; c.look = st.look; localStorage.setItem('db_char', c.id); }
      Chars.save(list); toast('Персонаж сохранён'); goBack(); break;
    }
    case 'chardel': { const list = Chars.list().filter(c => c.id !== UI.charState.id); Chars.save(list); localStorage.removeItem('db_char'); UI.charScreen(); break; }
    case 'fs': toggleFS(); break;
    case 'tutorial': UI.tutorialScreen(0); break;
    case 'tutnext': UI.tutorialScreen(+b.dataset.p); break;
    case 'tutend': UI.hideScreen(); if (G.state === 'play') G.paused = false; else show('main'); break;
    case 'resume': UI.hideScreen(); G.paused = false; break;
    case 'savenow': saveWorld(false); break;
    case 'tomenu': toMenu(); break;
    case 'sort': UI.sortInv(); break; case 'close': UI.closeAll(); break; case 'craft': UI.doCraft(); break;
    case 'closeshop': UI.hideScreen(); if (typeof Expansion !== 'undefined') Expansion.shopOpen = false; break;
  }
}
UI.rebuildSwatches = function () { const st = UI.charState; document.querySelectorAll('[data-sw]').forEach(el => { const k = el.dataset.sw; el.classList.toggle('on', JSON.stringify(st.look[k]) === JSON.stringify(COLS[k][+el.dataset.v])); }); document.querySelectorAll('[data-style]').forEach(el => el.classList.toggle('on', +el.dataset.style === st.look.style)); UI.drawCharPrev(); };
/* ===== цикл ===== */
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2); let w = Math.floor(innerWidth * dpr), h = Math.floor(innerHeight * dpr);
  if (w > 2560) { h = Math.floor(h * 2560 / w); w = 2560; } if (cvs.width !== w || cvs.height !== h) { cvs.width = w; cvs.height = h; }
  G.Z = Settings.v.zoom > 0 ? Settings.v.zoom : clamp(Math.round(h / 330), 2, 6);
}
function updateGame(dt) {
  const p = G.player, w = G.world;
  const n = Math.max(1, Math.ceil(dt / 0.02)), sdt = dt / n;
  for (let i = 0; i < n; i++) { updatePlayer(sdt); updateEnemies(sdt); updateProjs(sdt); updateDrops(sdt); }
  if (typeof Effects !== 'undefined') Effects.update(dt);
  if (typeof Expansion !== 'undefined') { Expansion.updateHook(dt); Expansion.updateBombs(dt); Expansion.updateOxygen(dt); Expansion.updateMerchant(dt); }
  if (typeof ModArcana !== 'undefined') ModArcana.update(dt);
  if (typeof ModPirates !== 'undefined') ModPirates.update(dt);
  if (typeof ModIndustrial !== 'undefined') ModIndustrial.update(dt);
  if (G.state !== 'play') return;
  G.time = (G.time + dt * 24 / DAYLEN) % 24; G.daylight = dayLight(G.time); G.isNight = G.time >= 19.5 || G.time < 5;
  if (!p.dead) spawnTick(dt);
  // погода
  const wt = G.weather; wt.timer -= dt; if (wt.timer <= 0) { wt.target = wt.target > 0 ? 0 : (Settings.v.weather && Math.random() < 0.6 ? rnd(0.5, 1) : 0); wt.timer = wt.target > 0 ? rnd(40, 100) : rnd(80, 220); } if (!Settings.v.weather) wt.target = 0;
  wt.rain = lerp(wt.rain, wt.target, dt * 0.25);
  G.shake = Math.max(0, G.shake - dt * 2.2);
  // вода
  waterT -= dt; if (waterT <= 0) { waterT = 0.06; w.stepWater(Math.floor(p.x) - 40, Math.floor(p.y) - 25, Math.floor(p.x) + 40, Math.floor(p.y) + 25, 60); }
  // камера
  const W = cvs.width, H = cvs.height, Z = G.Z, vw = W / (16 * Z), vh = H / (16 * Z);
  const tx = clamp(p.x - vw / 2 + p.vx * 0.12, 0, Math.max(0, w.w - vw)), ty = clamp(p.y + p.h / 2 - vh / 2 - 0.5, 0, Math.max(0, w.h - vh));
  const k = 1 - Math.exp(-7 * dt); G.cam.x += (tx - G.cam.x) * k; G.cam.y += (ty - G.cam.y) * k;
  // музыка
  musicT -= dt; if (musicT <= 0) {
    musicT = 0.5; let m; const bm = w.biomeAt(Math.floor(p.x), Math.floor(p.y));
    if (G.boss) m = 'boss'; else if (p.y > w.surf[clamp(Math.floor(p.x), 0, w.w - 1)] + 10) m = bm === 'mush' ? 'mush' : 'cave'; else m = G.isNight ? 'night' : 'day'; Snd.setMode(m);
  }
  // автосохранение
  saveT -= dt; if (saveT <= 0) { saveT = 30; saveWorld(true); }
  // смерть
  if (p.dead && !deadShown) { deadShown = true; UI.setScreen(''); UI.deathScreen(G.mode === 'hardcore'); } else if (!p.dead && deadShown) { deadShown = false; UI.hideScreen(); }
  if (mapDirty) { mapCtx.putImageData(mapImg, 0, 0); mapDirty = false; if (UI.map) UI.drawBigMap(); }
}
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (ts - lastT) / 1000 || 0.016); lastT = ts; G.dtReal = dt; fpsC++; fpsT += dt; if (fpsT >= 1) { G.fps = fpsC; fpsC = 0; fpsT = 0; }
  const W = cvs.width, H = cvs.height;
  if (G.state === 'menu') { renderMenu(ctx, W, H, dt); if (UI.cur === 'char') UI.drawCharPrev(); Snd.setMode('menu'); return; }
  if (!G.world) return;
  // мышь в мире
  const r = cvs.getBoundingClientRect(), sc = W / r.width, Z = G.Z;
  G.mx = ((G.cx - r.left) * sc / Z + G.camU) / 16; G.my = ((G.cy - r.top) * sc / Z + G.camV) / 16;
  if (!G.paused) updateGame(dt);
  else if (!UI.screen) { }
  if (G.state !== 'play') return;
  G.camU = Math.round(G.cam.x * 16); G.camV = Math.round(G.cam.y * 16);
  renderGame(ctx, W, H, Z);
  hudT += dt; if (hudT > 0.05) { UI.updateHUD(hudT); hudT = 0; }
}
function boot() {
  cvs = $('game'); ctx = cvs.getContext('2d', { alpha: false }); Settings.load(); initSprites(); initRender();
  if (typeof Lighting !== 'undefined') Lighting.init();
  if (typeof Effects !== 'undefined') Effects.init();
  Render.logoURL = makeLogo().toDataURL(); MenuScene.look = Chars.current().look;
  setupInput(); resize(); show('main'); requestAnimationFrame(frame);
  DB.open().catch(() => toast('IndexedDB недоступен — сохранения не будут работать'));
  window.addEventListener('error', e => console.error('Ошибка игры:', e.message));
  window.G = G; window.__db = { Snd, Render };
}
window.addEventListener('DOMContentLoaded', boot);
