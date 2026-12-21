import * as THREE from 'three';
import { clamp } from './engine.js';
import { CON_FR, fmt } from './data.js';

// Niveaux : retrouver le seul point de vue où la constellation prend sa forme
export const LEVELS = [
  { id: 'ori', con: 'Ori', title: 'Orion' },
  { id: 'cas', con: 'Cas', title: 'Cassiopée' },
  { id: 'uma', con: 'UMa', title: 'La Grande Ourse' },
  { id: 'cru', con: 'Cru', title: 'La Croix du Sud' },
  { id: 'sco', con: 'Sco', title: 'Le Scorpion' },
  { id: 'cyg', con: 'Cyg', title: 'Le Cygne' },
  { id: 'leo', con: 'Leo', title: 'Le Lion' },
  { id: 'ori-ald', con: 'Ori', title: 'Orion, vu d’Aldébaran', from: 'Aldebaran', alien: true },
  { id: 'uma-vega', con: 'UMa', title: 'La Grande Ourse, vue de Véga', from: 'Vega', alien: true },
];

const WIN_ERR = 0.02;     // écart de forme toléré (2 %)
const SPAWN_ERR = 0.3;    // forme déformée de 30 % au départ
const FACE_ANGLE = 0.6;   // il faut regarder vers la constellation (rad)

export class Game {
  constructor(engine, sound, ui) {
    this.e = engine; this.s = sound; this.ui = ui;
    this.active = false;
    engine.onFrame.push(dt => this.tick(dt));
  }

  best(id) { try { return +localStorage.getItem('ler-best-' + id) || 0; } catch { return 0; } }
  setBest(id, t) { try { localStorage.setItem('ler-best-' + id, String(t)); } catch {} }

  findStar(name) {
    for (const k in this.e.D.N) if (this.e.D.N[k][0] === name) return +k;
    return -1;
  }

  // angles entre toutes les paires d'étoiles, vus depuis v
  angles(v) {
    const D = this.e.D, ids = this.ids, n = ids.length, u = this._u || (this._u = []);
    for (let a = 0; a < n; a++) {
      const i = ids[a];
      const x = D.P[i * 3] - v.x, y = D.P[i * 3 + 1] - v.y, z = D.P[i * 3 + 2] - v.z, l = Math.hypot(x, y, z);
      u[a * 3] = x / l; u[a * 3 + 1] = y / l; u[a * 3 + 2] = z / l;
    }
    const out = new Float32Array(n * (n - 1) / 2);
    let k = 0;
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
      out[k++] = Math.acos(clamp(u[a * 3] * u[b * 3] + u[a * 3 + 1] * u[b * 3 + 1] + u[a * 3 + 2] * u[b * 3 + 2], -1, 1));
    }
    return out;
  }
  err(v) {
    const A = this.angles(v), T = this.T;
    let s = 0; for (let k = 0; k < A.length; k++) s += Math.abs(A[k] - T[k]);
    return s / A.length / this.Tmean;
  }

  start(level) {
    const e = this.e, D = e.D;
    this.level = level;
    const c = D.cons[level.con];
    this.ids = c.stars;
    this.centroid = e.centroid(level.con);

    // point de vue cible
    this.target = new THREE.Vector3();
    if (level.from) {
      const si = this.findStar(level.from);
      this.target.set(D.P[si * 3], D.P[si * 3 + 1], D.P[si * 3 + 2]);
      this.target.addScaledVector(this.centroid.clone().sub(this.target).normalize(), 0.05);
    }
    this.T = this.angles(this.target);
    this.Tmean = this.T.reduce((a, b) => a + b, 0) / this.T.length;

    // point de départ : on se décale jusqu'à ce que la forme soit bien cassée
    const los = this.centroid.clone().sub(this.target).normalize();
    let minD = Infinity;
    for (const i of this.ids) minD = Math.min(minD, this.target.distanceTo(new THREE.Vector3(D.P[i * 3], D.P[i * 3 + 1], D.P[i * 3 + 2])));
    const rnd = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
    const perp = rnd.sub(los.clone().multiplyScalar(rnd.dot(los))).normalize();
    const dir = perp.addScaledVector(los, (Math.random() - 0.5) * 0.8).normalize();
    let lo = 0, hi = minD * 0.85;
    for (let it = 0; it < 30; it++) {
      const m = (lo + hi) / 2;
      if (this.err(this.target.clone().addScaledVector(dir, m)) < SPAWN_ERR) lo = m; else hi = m;
    }
    this.spawnD = (lo + hi) / 2;
    const spawn = this.target.clone().addScaledVector(dir, this.spawnD);
    this.e0 = Math.max(this.err(spawn), WIN_ERR * 2);

    e.cancelAnims();
    e.camera.position.copy(spawn);
    e.vel.set(0, 0, 0);
    e.lookAt(this.centroid);
    e.setFocus(level.con);
    e.allLines.visible = false;
    e.focusMat.opacity = 0.3;
    e.ringMat.uniforms.uOp.value = 0.55;
    this.pct = 0;
    e.speedFn = () => this.spawnD * 0.09 * (1 - 0.75 * smooth(0.55, 0.95, this.pct));
    e.controls = true;
    this.time = 0; this.penalty = 0; this.won = false; this.active = true;
    this.ui.gameStart(level, this);
  }

  hint() {
    if (!this.active || this.won) return;
    this.penalty += 20;
    this.hintUntil = this.time + 4;
  }

  stop() {
    this.active = false;
    this.s.align(0, false);
    this.e.setFocus(null);
  }

  tick(dt) {
    if (!this.active) return;
    const e = this.e, cam = e.camera.position;
    if (!this.won) this.time += dt;
    const err = this.err(cam);
    this.pct = clamp(Math.log(this.e0 / err) / Math.log(this.e0 / WIN_ERR), 0, 1);
    const toC = this.centroid.clone().sub(cam).normalize();
    const facing = e.forward().angleTo(toC) < FACE_ANGLE;
    if (!this.won) {
      e.focusMat.opacity = 0.22 + this.pct * 0.55;
      this.s.align(this.pct, true);
    }
    this.ui.gameTick({ pct: this.pct, facing, time: this.time + this.penalty, hint: this.hintUntil > this.time, target: this.target, centroid: this.centroid });
    if (!this.won && err < WIN_ERR && facing) this.win();
  }

  async win() {
    this.won = true;
    const e = this.e, total = this.time + this.penalty, lv = this.level;
    e.controls = false;
    this.s.align(1, false);
    this.s.chime();
    const b = this.best(lv.id);
    const record = !b || total < b;
    if (record) this.setBest(lv.id, total);
    e.anim(1.6, k => {
      e.camera.position.lerp(this.target, 0.08 + k * 0.2);
      e.lookAt(this.centroid);
      e.focusMat.opacity = 0.77 + k * 0.23;
    });
    const stars = total < 45 ? 3 : total < 100 ? 2 : 1;
    const msg = lv.alien
      ? `Voilà la forme que prend ${CON_FR[lv.con]} dans le ciel de ${lv.from === 'Vega' ? 'Véga' : 'Aldébaran'}. Un habitant de là-bas y verrait sans doute tout autre chose.`
      : `Tu es revenu sur Terre. C’est le seul endroit de l’univers où ${CON_FR[lv.con]} a cette forme.`;
    this.ui.gameWin({ level: lv, time: total, stars, record, msg, dist: fmt(this.spawnD) });
  }
}

function smooth(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

// Dessine la forme cible (vue depuis le point de vue gagnant) dans un canvas 2D
export function drawTarget(canvas, D, con, target) {
  const c = D.cons[con], ctx = canvas.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2), W = canvas.clientWidth, H = canvas.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const cen = new THREE.Vector3();
  for (const i of c.stars) cen.add(new THREE.Vector3(D.P[i * 3], D.P[i * 3 + 1], D.P[i * 3 + 2]));
  cen.divideScalar(c.stars.length);
  const cam = new THREE.PerspectiveCamera(60, 1, 0.001, 1e6);
  cam.position.copy(target); cam.up.set(0, 1, 0); cam.lookAt(cen); cam.updateMatrixWorld();
  const pts = {}; let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const i of c.stars) {
    const v = new THREE.Vector3(D.P[i * 3], D.P[i * 3 + 1], D.P[i * 3 + 2]).project(cam);
    pts[i] = [v.x, -v.y];
    minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x); minY = Math.min(minY, -v.y); maxY = Math.max(maxY, -v.y);
  }
  const s = Math.min((W - 24) / (maxX - minX || 1), (H - 24) / (maxY - minY || 1));
  const ox = W / 2 - (minX + maxX) / 2 * s, oy = H / 2 - (minY + maxY) / 2 * s;
  ctx.strokeStyle = 'rgba(255,199,102,.85)'; ctx.lineWidth = 1.4; ctx.beginPath();
  for (let k = 0; k < c.segs.length; k += 2) {
    const a = pts[c.segs[k]], b = pts[c.segs[k + 1]];
    ctx.moveTo(ox + a[0] * s, oy + a[1] * s); ctx.lineTo(ox + b[0] * s, oy + b[1] * s);
  }
  ctx.stroke();
  ctx.fillStyle = '#fff';
  for (const i of c.stars) {
    const m = D.AM[i] + 5 * (Math.log10(target.distanceTo(new THREE.Vector3(D.P[i * 3], D.P[i * 3 + 1], D.P[i * 3 + 2])) / 3.26156) - 1);
    const r = clamp(3.2 - m * 0.45, 1.2, 4);
    ctx.beginPath(); ctx.arc(ox + pts[i][0] * s, oy + pts[i][1] * s, r, 0, Math.PI * 2); ctx.fill();
  }
}
