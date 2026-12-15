/* DEPTHBOUND — сохранения (IndexedDB) и настройки */
'use strict';
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      if (this.db) return res(this.db);
      if (!window.indexedDB) return rej(new Error('IndexedDB недоступен'));
      const r = indexedDB.open('depthbound', 1);
      r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('meta', { keyPath: 'id' }); d.createObjectStore('data'); };
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async tx(store, mode, fn) {
    const d = await this.open();
    return new Promise((res, rej) => { const t = d.transaction(store, mode), s = t.objectStore(store), r = fn(s); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
  },
  put(store, val, key) { return this.tx(store, 'readwrite', s => key === undefined ? s.put(val) : s.put(val, key)); },
  get(store, key) { return this.tx(store, 'readonly', s => s.get(key)); },
  del(store, key) { return this.tx(store, 'readwrite', s => s.delete(key)); },
  all(store) { return this.tx(store, 'readonly', s => s.getAll()); }
};
const Settings = {
  v: { music: 0.6, sfx: 0.8, fps: false, zoom: 0, weather: true },
  load() { try { Object.assign(this.v, JSON.parse(localStorage.getItem('db_settings') || '{}')); } catch (e) { } Snd.vol.music = this.v.music; Snd.vol.sfx = this.v.sfx; },
  save() { try { localStorage.setItem('db_settings', JSON.stringify(this.v)); } catch (e) { } }
};
const Chars = {
  list() { try { return JSON.parse(localStorage.getItem('db_chars') || '[]'); } catch (e) { return []; } },
  save(l) { try { localStorage.setItem('db_chars', JSON.stringify(l)); } catch (e) { } },
  current() { const l = this.list(); const id = localStorage.getItem('db_char'); return l.find(c => c.id === id) || l[0] || { id: 'def', name: 'Странник', look: DEFAULT_LOOK }; }
};
function serializePlayer(p) {
  return { name: p.name, look: p.look, x: p.x, y: p.y, level: p.level, xp: p.xp, hp: p.hp, maxHp: p.maxHp, mana: p.mana, maxMana: p.maxMana, inv: p.inv, equip: p.equip, sel: p.sel, spawn: p.spawn, stats: p.stats, dead: p.dead };
}
let saving = false;
async function saveWorld(silent) {
  if (!G.world || !G.meta || saving) return; saving = true;
  try {
    const w = G.world, meta = G.meta; meta.played = Date.now(); meta.playtime = (meta.playtime || 0) + (Date.now() - (G.sessionStart || Date.now())) / 1000; G.sessionStart = Date.now();
    const data = { fg: w.fg, bg: w.bg, surf: w.surf, bio: w.bio, chests: w.chests, altars: w.altars, spawn: w.spawn, flags: G.flags, time: G.time, player: serializePlayer(G.player), explored: G.explored, w: w.w, h: w.h };
    await DB.put('data', data, meta.id); await DB.put('meta', Object.assign({}, meta));
    try { localStorage.setItem('db_last', meta.id); } catch (e) { }
    if (!silent) toast('Игра сохранена');
  } catch (e) { console.warn('save', e); toast('Не удалось сохранить: ' + (e && e.message || e)); }
  saving = false;
}
