/* DEPTHBOUND — процедурная музыка и звуки (Web Audio API) */
'use strict';
const Snd = {
  ctx: null, vol: { music: 0.6, sfx: 0.8 }, modeName: null, step: 0, next: 0, timer: null, rainG: null, nbuf: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(c.destination);
    this.musicG = c.createGain(); this.musicG.gain.value = this.vol.music * 0.5; this.musicG.connect(this.master);
    this.sfxG = c.createGain(); this.sfxG.gain.value = this.vol.sfx; this.sfxG.connect(this.master);
    this.delay = c.createDelay(1); this.delay.delayTime.value = 0.38; const fb = c.createGain(); fb.gain.value = 0.33;
    this.delay.connect(fb); fb.connect(this.delay); this.delay.connect(this.musicG);
    const len = c.sampleRate; this.nbuf = c.createBuffer(1, len, c.sampleRate); const d = this.nbuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // дождь
    const rs = c.createBufferSource(); rs.buffer = this.nbuf; rs.loop = true;
    const hp = c.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 3200; hp.Q.value = 0.4;
    this.rainG = c.createGain(); this.rainG.gain.value = 0; rs.connect(hp); hp.connect(this.rainG); this.rainG.connect(this.sfxG); rs.start();
    this.timer = setInterval(() => this.schedule(), 100); this.next = c.currentTime + 0.1;
  },
  setVol(k, v) { this.vol[k] = v; if (!this.ctx) return; if (k === 'music') this.musicG.gain.value = v * 0.5; else this.sfxG.gain.value = v; },
  setRain(v) { if (this.rainG) this.rainG.gain.setTargetAtTime(v * 0.18, this.ctx.currentTime, 0.5); },
  setMode(m) { if (m !== this.modeName) { this.modeName = m; this.step = 0; } },
  tone(f, t, dur, type, vol, att, dest, slideTo) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.musicG); o.start(t); o.stop(t + dur + 0.05); return g;
  },
  noise(t, dur, vol, freq, q, type, dest, sweepTo) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.nbuf; const f = c.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(freq, t); if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur); f.Q.value = q || 1;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(dest || this.sfxG); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  MODES: {
    menu: { root: 57, scale: [0, 2, 4, 7, 9], prog: [0, -3, -5, -7], bpm: 76, arp: 0.5, pad: 'triangle', bass: 1, drum: 0 },
    day: { root: 60, scale: [0, 2, 4, 7, 9], prog: [0, 5, 7, 2], bpm: 88, arp: 0.42, pad: 'sine', bass: 1, drum: 0 },
    night: { root: 52, scale: [0, 3, 5, 7, 10], prog: [0, -2, -4, -5], bpm: 60, arp: 0.2, pad: 'triangle', bass: 1, drum: 0 },
    cave: { root: 45, scale: [0, 1, 5, 7, 8], prog: [0, 0, -2, -4], bpm: 50, arp: 0.14, pad: 'sine', bass: 1, drum: 0, dark: true },
    mush: { root: 55, scale: [0, 2, 3, 7, 9], prog: [0, 3, 5, 2], bpm: 64, arp: 0.35, pad: 'sine', bass: 1, drum: 0 },
    boss: { root: 43, scale: [0, 1, 3, 5, 7, 8], prog: [0, 0, -2, 1], bpm: 150, arp: 0.7, pad: 'sawtooth', bass: 1, drum: 1 }
  },
  hz(m) { return 440 * Math.pow(2, (m - 69) / 12); },
  schedule() {
    const c = this.ctx; if (!c || !this.modeName || this.vol.music <= 0) return;
    const M = this.MODES[this.modeName]; if (!M) return;
    while (this.next < c.currentTime + 0.35) {
      const t = this.next, spb = 60 / M.bpm / 2, i = this.step % 8, bar = Math.floor(this.step / 8), ch = M.prog[bar % M.prog.length];
      const root = M.root + ch;
      if (i === 0) {
        [0, 2, 4].forEach((d, k) => { const g = this.tone(this.hz(root + M.scale[d]), t, spb * 8, M.pad, M.pad === 'sawtooth' ? 0.035 : 0.09, spb * 2, this.musicG); });
        if (M.bass) this.tone(this.hz(root - 12), t, spb * 4, 'sine', 0.2, 0.05);
      }
      if (i === 4 && M.bass) this.tone(this.hz(root - 12 + (M.dark ? 0 : 7)), t, spb * 3, 'sine', 0.14, 0.05);
      if (Math.random() < M.arp) {
        const n = M.scale[Math.floor(Math.random() * M.scale.length)] + (Math.random() < 0.4 ? 12 : 0);
        const g = this.tone(this.hz(root + 12 + n), t, spb * 1.6, M.pad === 'sawtooth' ? 'square' : 'triangle', M.pad === 'sawtooth' ? 0.05 : 0.11, 0.01); try { g.connect(this.delay); } catch (e) { }
      }
      if (M.drum) {
        if (i % 4 === 0) this.tone(120, t, 0.2, 'sine', 0.5, 0.005, this.musicG, 40);
        if (i % 4 === 2) this.noise(t, 0.12, 0.25, 1800, 1, 'bandpass', this.musicG);
        this.noise(t, 0.04, 0.07, 7000, 1, 'highpass', this.musicG);
      }
      this.step++; this.next += spb;
    }
  },
  sfx(n, v) {
    const c = this.ctx; if (!c) return; const t = c.currentTime; v = v || 1;
    switch (n) {
      case 'mine': this.noise(t, 0.09, 0.5 * v, 900 + Math.random() * 500, 2, 'bandpass'); this.tone(150 + Math.random() * 60, t, 0.08, 'square', 0.12, 0.003, this.sfxG); break;
      case 'break': this.noise(t, 0.2, 0.7, 500, 1, 'lowpass'); this.noise(t, 0.12, 0.4, 2500, 2, 'bandpass'); break;
      case 'place': this.noise(t, 0.07, 0.5, 350, 1, 'lowpass'); this.tone(110, t, 0.1, 'sine', 0.3, 0.003, this.sfxG, 70); break;
      case 'step': this.noise(t, 0.05, 0.16 * v, 260 + Math.random() * 120, 1, 'lowpass'); break;
      case 'jump': this.tone(280, t, 0.14, 'triangle', 0.18, 0.005, this.sfxG, 520); break;
      case 'land': this.noise(t, 0.1, 0.3, 200, 1, 'lowpass'); break;
      case 'swing': this.noise(t, 0.16, 0.3, 700, 1, 'bandpass', this.sfxG, 2400); break;
      case 'hit': this.noise(t, 0.1, 0.5, 600, 1, 'bandpass'); this.tone(200, t, 0.1, 'sawtooth', 0.2, 0.003, this.sfxG, 90); break;
      case 'hurt': this.tone(380, t, 0.25, 'sawtooth', 0.3, 0.005, this.sfxG, 120); this.noise(t, 0.12, 0.3, 900, 1); break;
      case 'die': this.tone(300, t, 0.9, 'sawtooth', 0.35, 0.01, this.sfxG, 40); break;
      case 'pickup': this.tone(880, t, 0.08, 'square', 0.1, 0.003, this.sfxG); this.tone(1320, t + 0.06, 0.1, 'square', 0.1, 0.003, this.sfxG); break;
      case 'level': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.09, 0.3, 'triangle', 0.25, 0.01, this.sfxG)); break;
      case 'shoot': this.tone(900, t, 0.2, 'sine', 0.25, 0.005, this.sfxG, 300); this.noise(t, 0.15, 0.15, 3000, 1, 'highpass'); break;
      case 'click': this.tone(660, t, 0.05, 'square', 0.08, 0.002, this.sfxG); break;
      case 'craft': this.tone(500, t, 0.1, 'triangle', 0.2, 0.005, this.sfxG); this.tone(750, t + 0.08, 0.16, 'triangle', 0.2, 0.005, this.sfxG); this.noise(t, 0.08, 0.25, 4000, 1, 'highpass'); break;
      case 'door': this.noise(t, 0.12, 0.35, 300, 2, 'lowpass'); break;
      case 'chest': this.tone(300, t, 0.15, 'triangle', 0.2, 0.005, this.sfxG, 450); break;
      case 'roar': this.tone(90, t, 1.6, 'sawtooth', 0.5, 0.05, this.sfxG, 35); this.noise(t, 1.2, 0.35, 300, 1, 'lowpass'); break;
      case 'beam': this.tone(1200, t, 0.5, 'sawtooth', 0.2, 0.02, this.sfxG, 200); break;
      case 'splash': this.noise(t, 0.3, 0.4, 1500, 1, 'bandpass', this.sfxG, 400); break;
      case 'boom': this.noise(t, 0.6, 0.7, 250, 1, 'lowpass'); this.tone(70, t, 0.5, 'sine', 0.5, 0.01, this.sfxG, 30); break;
    }
  }
};
