// Son d'ambiance génératif (Web Audio) — démarre au premier geste de l'utilisateur
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = (() => { try { return localStorage.getItem('ler-muted') === '1'; } catch { return false; } })();
  }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);

    // réverbération synthétique
    const rev = ctx.createConvolver();
    const len = ctx.sampleRate * 4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    rev.buffer = ir;
    this.rev = ctx.createGain(); this.rev.gain.value = 0.5;
    this.rev.connect(rev).connect(this.master);

    // nappe : accord grave légèrement désaccordé
    this.pad = ctx.createGain(); this.pad.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.4;
    this.pad.connect(lp); lp.connect(this.master); lp.connect(this.rev);
    for (const [f, dt] of [[55, 0], [82.4, 3], [110, -4], [164.8, 5]]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt;
      const g = ctx.createGain(); g.gain.value = f < 100 ? 0.09 : 0.045;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05 + Math.random() * 0.08;
      const lg = ctx.createGain(); lg.gain.value = 0.03; lfo.connect(lg).connect(g.gain); lfo.start();
      o.connect(g).connect(this.pad); o.start();
    }
    this.pad.gain.linearRampToValueAtTime(0.6, ctx.currentTime + 4);

    // souffle (vitesse)
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const ns = ctx.createBufferSource(); ns.buffer = nb; ns.loop = true;
    this.windF = ctx.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.frequency.value = 300; this.windF.Q.value = 0.8;
    this.wind = ctx.createGain(); this.wind.gain.value = 0;
    ns.connect(this.windF).connect(this.wind).connect(this.master); ns.start();

    // tonalité « chaud/froid » du jeu
    this.tone = ctx.createOscillator(); this.tone.type = 'sine'; this.tone.frequency.value = 220;
    this.toneG = ctx.createGain(); this.toneG.gain.value = 0;
    this.tone.connect(this.toneG); this.toneG.connect(this.master); this.toneG.connect(this.rev); this.tone.start();
  }
  setMuted(m) {
    this.muted = m;
    try { localStorage.setItem('ler-muted', m ? '1' : '0'); } catch {}
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.1);
  }
  speed(r) { // r : 0..3
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.wind.gain.setTargetAtTime(Math.min(0.25, r * 0.08), t, 0.2);
    this.windF.frequency.setTargetAtTime(250 + r * 500, t, 0.2);
  }
  align(a, on) { // a : 0..1
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone.frequency.setTargetAtTime(196 * Math.pow(2, a * 2), t, 0.15);
    this.toneG.gain.setTargetAtTime(on ? 0.015 + a * a * 0.06 : 0, t, 0.2);
  }
  chime(notes = [0, 4, 7, 12, 16], base = 392, gap = 0.12) {
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + 0.02;
    notes.forEach((s, i) => {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = base * Math.pow(2, s / 12);
      const g = ctx.createGain(); const t = t0 + i * gap;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
      o.connect(g); g.connect(this.master); g.connect(this.rev); o.start(t); o.stop(t + 2.4);
    });
  }
  babble(n = 5) { // petite voix de robot (bips)
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + 0.02;
    for (let i = 0; i < n; i++) {
      const f = 380 + Math.random() * 380, t = t0 + i * 0.09;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (0.8 + Math.random() * 0.5), t + 0.07);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.1);
    }
  }
  swell() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.pad.gain.cancelScheduledValues(t);
    this.pad.gain.setTargetAtTime(1.1, t, 1.5);
    this.pad.gain.setTargetAtTime(0.6, t + 6, 3);
  }
}
