// La « voix » de Lumi : des sous-titres et un petit babillage de robot (bips).
export class Narrator {
  constructor(sound, companion, captionEl) {
    this.sound = sound; this.lumi = companion; this.cap = captionEl;
    this.token = 0;
    this.skipFn = null;
  }

  stop() {
    this.token++;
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
      let done = false, guard, beat;
      const finish = () => { if (done) return; done = true; clearTimeout(guard); clearInterval(beat); this.skipFn = null; resolve(); };
      this.skipFn = finish;
      // temps de lecture confortable du sous-titre
      const readMs = Math.max(2200, text.length * 58);
      const n = Math.min(10, 3 + (text.length / 14 | 0));
      this.sound.babble?.(n);
      beat = setInterval(() => { if (tk === this.token) this.lumi.word(); }, 160);
      setTimeout(() => clearInterval(beat), n * 90);
      guard = setTimeout(finish, readMs);
    });
  }
}
