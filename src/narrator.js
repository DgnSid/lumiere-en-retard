// La voix de Lumi : synthèse vocale du navigateur + sous-titres.
// Sans voix française disponible, Lumi « babille » en bips et les sous-titres restent.
export class Narrator {
  constructor(sound, companion, captionEl) {
    this.sound = sound; this.lumi = companion; this.cap = captionEl;
    this.synth = window.speechSynthesis || null;
    this.voice = null;
    this.token = 0;
    this.skipFn = null;
    try { this.voiceOn = localStorage.getItem('ler-voice') !== '0'; } catch { this.voiceOn = true; }
    if (this.synth) {
      this.pick();
      this.synth.addEventListener?.('voiceschanged', () => this.pick());
    }
  }

  pick() {
    const vs = this.synth.getVoices().filter(v => /^fr/i.test(v.lang));
    if (!vs.length) { this.voice = null; return; }
    const score = v => (/fr[-_]FR/i.test(v.lang) ? 4 : 0) + (/google|amélie|amelie|audrey|thomas|marie|denise|henri|eloise|natural|premium|enhanced/i.test(v.name) ? 3 : 0) + (v.localService ? 1 : 0);
    this.voice = vs.sort((a, b) => score(b) - score(a))[0];
  }
  get canSpeak() { return !!(this.synth && this.voice && this.voiceOn); }

  setVoice(on) {
    this.voiceOn = on;
    try { localStorage.setItem('ler-voice', on ? '1' : '0'); } catch {}
    if (!on) this.synth?.cancel();
  }

  stop() {
    this.token++;
    this.synth?.cancel();
    this.skipFn?.();
    this.lumi.talking = false;
    this.caption('');
  }
  skip() { this.skipFn?.(); }

  caption(text) {
    const c = this.cap;
    if (!text) { c.classList.remove('on'); return; }
    c.textContent = text; c.classList.add('on');
  }

  // Dit une suite de répliques. Renvoie false si on a été interrompu.
  async say(lines) {
    if (typeof lines === 'string') lines = [lines];
    const tk = ++this.token;
    this.synth?.cancel();
    for (const line of lines) {
      if (tk !== this.token) return false;
      this.caption(line);
      this.lumi.talking = true;
      await this.line(line, tk);
      this.lumi.talking = false;
      if (tk !== this.token) return false;
      await new Promise(r => setTimeout(r, 380));
    }
    if (tk === this.token) setTimeout(() => { if (tk === this.token) this.caption(''); }, 2500);
    return tk === this.token;
  }

  line(text, tk) {
    return new Promise(resolve => {
      let done = false;
      const finish = () => { if (done) return; done = true; clearTimeout(guard); clearInterval(beat); this.skipFn = null; resolve(); };
      this.skipFn = () => { this.synth?.cancel(); finish(); };
      const readMs = Math.max(1800, text.length * 62);
      let guard, beat;
      if (this.canSpeak) {
        const u = new SpeechSynthesisUtterance(text);
        u.voice = this.voice; u.lang = this.voice.lang;
        u.pitch = 1.45; u.rate = 1.03; u.volume = 1;
        u.onboundary = () => { if (tk === this.token) this.lumi.word(); };
        u.onend = finish; u.onerror = finish;
        this.synth.speak(u);
        // certains navigateurs n'envoient jamais « onend » : filet de sécurité
        guard = setTimeout(finish, readMs * 2.2 + 4000);
        // si le navigateur ne donne pas les mots, on anime quand même
        beat = setInterval(() => this.lumi.word(), 260);
      } else {
        // babillage robot + temps de lecture
        const n = Math.min(10, 3 + (text.length / 14 | 0));
        this.sound.babble?.(n);
        beat = setInterval(() => this.lumi.word(), 160);
        setTimeout(() => clearInterval(beat), n * 90);
        guard = setTimeout(finish, readMs);
      }
    });
  }
}
