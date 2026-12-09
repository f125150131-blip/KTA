'use strict';

// Tiny WebAudio SFX kit - no assets, everything synthesised.
const Sfx = {
  ctx: null,
  master: null,
  sirenOsc: null,
  sirenGain: null,
  sirenOn: false,
  azanEl: null,
  azanMuted: false,
  azanNodes: null,
  muted: false,

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  },

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },

  _noise(dur) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    return src;
  },

  shot() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = this._noise(0.16);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1600, t);
    filt.frequency.exponentialRampToValueAtTime(320, t + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    src.connect(filt).connect(g).connect(this.master);
    src.start(t);
  },

  hit() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(60, t + 0.12);
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + 0.15);
  },

  crash() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = this._noise(0.3);
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    src.connect(filt).connect(g).connect(this.master);
    src.start(t);
  },

  pickup() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    [660, 990].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.28, t + i * 0.08 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.22);
      o.connect(g).connect(this.master);
      o.start(t + i * 0.08); o.stop(t + i * 0.08 + 0.25);
    });
  },

  missionDone() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    [523, 659, 784, 1046].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square';
      o.frequency.value = f;
      const st = t + i * 0.11;
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.16, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.3);
      o.connect(g).connect(this.master);
      o.start(st); o.stop(st + 0.32);
    });
  },

  // Asli azan ki recording (Wikimedia Commons, CC0) — sab se achi awaaz.
  azan() {
    if (this.muted || this.azanMuted) return;
    if (!this.azanEl) {
      this.azanEl = new Audio('assets/audio/azan.mp3');
      this.azanEl.preload = 'auto';
      this.azanEl.volume = 1;
      this.azanEl.addEventListener('error', () => this.azanVoice());
    }
    try {
      this.azanEl.pause();
      this.azanEl.currentTime = 0;
      this.azanEl.volume = 0.95;
      const p = this.azanEl.play();
      if (p && p.catch) p.catch(() => this.azanVoice());
      return;
    } catch (e) { /* file fail -> speech fallback */ }
    this.azanVoice();
  },

  // azan ko rok do (pause / game band / mute)
  stopAzan() {
    try {
      if (this.azanEl && !this.azanEl.paused) {
        this.azanEl.pause();
        this.azanEl.currentTime = 0;
      }
    } catch (e) { /* ignore */ }
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    if (this.azanNodes) {
      for (const o of this.azanNodes) { try { o.stop(); } catch (e) { /* ignore */ } }
      this.azanNodes = null;
    }
  },

  // backup: browser ki awaaz (agar mp3 na chale)
  azanVoice() {
    if (this.muted || this.azanMuted) return;
    const text = 'Allahu Akbar. Allahu Akbar. Allahu Akbar. Allahu Akbar. '
      + 'Ash hadu an la ilaha illallah. Ash hadu an la ilaha illallah. '
      + 'Ash hadu anna Muhammadar rasulullah. Ash hadu anna Muhammadar rasulullah. '
      + 'Hayya alas salah. Hayya alas salah. Hayya alal falah. Hayya alal falah. '
      + 'Allahu Akbar. Allahu Akbar. La ilaha illallah.';
    try {
      if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
        window.speechSynthesis.cancel();
        const u = new window.SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices() || [];
        let v = voices.find(x => /^(ar|ur|hi)/i.test(x.lang || ''));
        if (!v) v = voices.find(x => /^en/i.test(x.lang || ''));
        if (v) u.voice = v;
        u.lang = v ? v.lang : 'ar-SA';
        u.rate = 0.72;
        u.pitch = 0.9;
        u.volume = 1;
        window.speechSynthesis.speak(u);
        // agar awaaz na nikle to tone fallback
        setTimeout(() => {
          try {
            if (!window.speechSynthesis.speaking && !window.speechSynthesis.pending) this.azanTone();
          } catch (e) { /* ignore */ }
        }, 1600);
        return;
      }
    } catch (e) { /* niche tone fallback */ }
    this.azanTone();
  },

  // awaaz na ho to lambi sur wali call
  azanTone() {
    if (!this.ctx || this.muted || this.azanMuted) return;
    const ctx = this.ctx, t0 = ctx.currentTime;
    const nodes = this.azanNodes = [];
    const notes = [220, 220, 246.9, 261.6, 220, 196, 220, 246.9, 220, 196, 174.6, 196, 220];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      nodes.push(o);
      o.type = 'sine';
      o.frequency.value = f;
      const t = t0 + i * 1.1;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.05);
      o.connect(g).connect(this.master);
      o.start(t); o.stop(t + 1.1);
    });
    setTimeout(() => { if (this.azanNodes === nodes) this.azanNodes = null; }, notes.length * 1100 + 200);
  },

  siren(on) {
    if (!this.ctx || this.muted) { if (!on) this.stopSiren(); return; }
    if (on && !this.sirenOn) {
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = 700;
      lfo.frequency.value = 0.9;
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain).connect(o.frequency);
      g.gain.value = 0.035;
      o.connect(g).connect(this.master);
      o.start(); lfo.start();
      this.sirenOsc = o; this.sirenLfo = lfo; this.sirenGain = g;
      this.sirenOn = true;
    } else if (!on) {
      this.stopSiren();
    }
  },

  stopSiren() {
    if (!this.sirenOn) return;
    try {
      this.sirenOsc.stop();
      this.sirenLfo.stop();
    } catch (e) { /* already stopped */ }
    this.sirenOn = false;
  }
};
