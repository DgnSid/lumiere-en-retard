import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { bvToRgb } from './data.js';

const deg = Math.PI / 180;
// Direction (repère de la scène) à partir d'ascension droite / déclinaison en degrés
export function radec(ra, dec) {
  const a = ra * deg, d = dec * deg;
  return new THREE.Vector3(Math.cos(d) * Math.cos(a), Math.sin(d), -Math.cos(d) * Math.sin(a));
}

const starVert = /* glsl */`
  attribute float absmag; attribute vec3 color;
  uniform float uPix; uniform float uLim; uniform float uBoost;
  varying vec3 vCol; varying float vA;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float d = length(mv.xyz);
    float m = absmag + 5.0 * (log(max(d, 1e-4) / 3.26156) / 2.302585 - 1.0);
    float f = pow(10.0, -0.4 * (m - uLim));
    float s = f < 1.0 ? 2.0 : 2.0 + 3.4 * pow(log2(f), 0.85);
    vA = clamp(f, 0.0, 1.0) * uBoost;
    if (d < 0.004 || vA < 0.025) { gl_PointSize = 0.0; vA = 0.0; }
    else gl_PointSize = min(s, 64.0) * uPix;
    vCol = color;
    // les étoiles très brillantes nourrissent le bloom
    vCol *= 1.0 + clamp(log2(max(f, 1.0)) * 0.12, 0.0, 1.6);
    gl_Position = projectionMatrix * mv;
  }`;
const starFrag = /* glsl */`
  varying vec3 vCol; varying float vA;
  void main(){
    float r = length(gl_PointCoord - 0.5) * 2.0;
    if (r > 1.0) discard;
    float core = smoothstep(0.42, 0.0, r);
    float halo = exp(-r * 4.5) * 0.5 * (1.0 - r);
    vec3 c = mix(vCol, vec3(1.0), core * 0.6);
    gl_FragColor = vec4(c * (core * 1.4 + halo) * vA, 1.0);
  }`;

const skyVert = /* glsl */`
  varying vec3 vDir;
  void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const skyFrag = /* glsl */`
  uniform vec3 uNgp; uniform vec3 uGc; uniform float uI;
  varying vec3 vDir;
  float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float a = 0.5, s = 0.0; for(int i=0;i<4;i++){ s += a*n(p); p *= 2.07; a *= 0.5; } return s; }
  void main(){
    vec3 d = normalize(vDir);
    float b = asin(clamp(dot(d, uNgp), -1.0, 1.0));
    float toGc = acos(clamp(dot(d, uGc), -1.0, 1.0));
    float band = exp(-pow(b / 0.16, 2.0));
    float bulge = exp(-pow(toGc / 0.55, 2.0)) * exp(-pow(b / 0.28, 2.0));
    float cloud = fbm(d * 6.0);
    float dust = smoothstep(0.45, 0.75, fbm(d * 11.0 + 3.1)) * exp(-pow(b / 0.05, 2.0));
    float L = (band * (0.35 + 0.65 * cloud) + bulge * 1.2) * (1.0 - 0.75 * dust);
    vec3 col = mix(vec3(0.42, 0.5, 0.78), vec3(1.0, 0.78, 0.55), clamp(bulge * 1.5, 0.0, 1.0));
    float neb = pow(fbm(d * 3.0 + 7.0), 3.0) * 0.25;
    vec3 c = col * L * 0.16 * uI + vec3(0.25, 0.12, 0.35) * neb * 0.12 * uI;
    gl_FragColor = vec4(c, 1.0);
  }`;

export class Engine {
  constructor(root, D) {
    this.D = D;
    this.root = root;
    const renderer = this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.pix = Math.min(devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(this.pix);
    renderer.setSize(innerWidth, innerHeight);
    root.prepend(renderer.domElement);
    renderer.domElement.id = 'gl';

    const scene = this.scene = new THREE.Scene();
    const camera = this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.0005, 2e5);
    scene.add(camera);

    // Voie lactée procédurale (suit la caméra : c'est un fond « infini »)
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(1000, 64, 32),
      new THREE.ShaderMaterial({
        uniforms: { uNgp: { value: radec(192.85948, 27.12825) }, uGc: { value: radec(266.40499, -28.93617) }, uI: { value: 1 } },
        vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false,
      })
    );
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    camera.add(this.sky); // on annule la rotation de la caméra plus bas

    // Étoiles
    const n = D.n, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const c = bvToRgb(D.CI[i]); col.set(c, i * 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(D.P, 3));
    g.setAttribute('absmag', new THREE.BufferAttribute(D.AM, 1));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.starMat = new THREE.ShaderMaterial({
      uniforms: { uPix: { value: this.pix }, uLim: { value: 6.4 }, uBoost: { value: 1 } },
      vertexShader: starVert, fragmentShader: starFrag,
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    });
    this.stars = new THREE.Points(g, this.starMat);
    this.stars.frustumCulled = false;
    scene.add(this.stars);

    // Toutes les lignes de constellations
    const lp = new Float32Array(D.S.length * 3);
    D.S.forEach((si, k) => lp.set(D.P.subarray(si * 3, si * 3 + 3), k * 3));
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    this.allLines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x6f8cff, transparent: true, opacity: 0.25, depthWrite: false }));
    this.allLines.frustumCulled = false;
    this.allLines.visible = false;
    scene.add(this.allLines);

    // Constellation mise en avant (jeu / tours)
    this.focusMat = new THREE.LineBasicMaterial({ color: 0xffc766, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.focusLines = new THREE.LineSegments(new THREE.BufferGeometry(), this.focusMat);
    this.focusLines.frustumCulled = false;
    scene.add(this.focusLines);
    this.ringMat = new THREE.ShaderMaterial({
      uniforms: { uPix: { value: this.pix }, uOp: { value: 0 }, uCol: { value: new THREE.Color(0xffc766) } },
      vertexShader: `uniform float uPix; void main(){ gl_PointSize = 22.0*uPix; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform float uOp; uniform vec3 uCol; void main(){ float r=length(gl_PointCoord-0.5)*2.0; float a=smoothstep(0.12,0.0,abs(r-0.75)); gl_FragColor=vec4(uCol*a*uOp,1.0); }`,
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    });
    this.rings = new THREE.Points(new THREE.BufferGeometry(), this.ringMat);
    this.rings.frustumCulled = false;
    scene.add(this.rings);

    // Traînées de vitesse (dans le repère caméra)
    const SN = 500;
    this.streakP = new Float32Array(SN * 3);
    for (let i = 0; i < SN * 3; i++) this.streakP[i] = (Math.random() * 2 - 1) * 1.0;
    const sp = new Float32Array(SN * 6);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.streakMat = new THREE.LineBasicMaterial({ color: 0xbfd4ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.streaks = new THREE.LineSegments(sg, this.streakMat);
    this.streaks.frustumCulled = false;
    camera.add(this.streaks);

    // Post-traitement
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.7, 0.4, 0.45);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    // État de la caméra
    this.yaw = 0; this.pitch = 0;
    this.angVel = new THREE.Vector2();
    this.vel = new THREE.Vector3();
    this.input = { x: 0, y: 0, z: 0, boost: 1 };
    this.impulse = 0;
    this.controls = false;
    this.speedFn = () => Math.max(0.5, camera.position.length() * 0.15);
    this.streakRef = null;
    this.onFrame = [];
    this.anims = [];
    this._lastPos = new THREE.Vector3();
    this._t = performance.now();

    this._bindInput();
    addEventListener('resize', () => this.resize());
    renderer.setAnimationLoop(() => this._frame());
  }

  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
    this.composer.setSize(innerWidth, innerHeight);
  }

  applyCam() {
    this.camera.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
  }
  static angles(dir) {
    const d = dir.clone().normalize();
    return [Math.atan2(-d.x, -d.z), Math.asin(Math.max(-1, Math.min(1, d.y)))];
  }
  lookAt(p) { [this.yaw, this.pitch] = Engine.angles(p.clone().sub(this.camera.position)); this.applyCam(); }
  forward() { return new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion); }

  // Animation générique ; renvoie une promesse
  anim(dur, step) {
    return new Promise(res => this.anims.push({ t: 0, dur, step, res }));
  }
  wait(s) { return this.anim(s, () => {}); }
  cancelAnims() { for (const a of this.anims) a.res(false); this.anims = []; }

  // Tourne le regard vers un point
  turnTo(p, dur = 1.6) {
    const [ty, tp] = Engine.angles(p.clone().sub(this.camera.position));
    const y0 = this.yaw, p0 = this.pitch;
    const dy = Math.atan2(Math.sin(ty - y0), Math.cos(ty - y0));
    return this.anim(dur, k => { const e = easeInOut(k); this.yaw = y0 + dy * e; this.pitch = p0 + (tp - p0) * e; this.applyCam(); });
  }
  // Vol avec vitesse « exponentielle » (lent → très vite → lent), regard fixé sur look (ou sur la destination)
  flyTo(to, dur = 6, look = null) {
    const from = this.camera.position.clone();
    const dist = from.distanceTo(to);
    this.streakRef = Math.max(dist / dur / 6, 1e-3);
    return this.anim(dur, k => {
      const e = easeInOutExpo(k);
      this.camera.position.lerpVectors(from, to, e);
      if (look) this.lookAt(look);
    }).then(r => { this.streakRef = null; return r; });
  }

  // Constellation en surbrillance
  setFocus(ab) {
    const c = ab && this.D.cons[ab];
    this.focus = c || null;
    if (!c) { this.focusMat.opacity = 0; this.ringMat.uniforms.uOp.value = 0; return; }
    const D = this.D;
    const arr = new Float32Array(c.segs.length * 3);
    c.segs.forEach((si, k) => arr.set(D.P.subarray(si * 3, si * 3 + 3), k * 3));
    this.focusLines.geometry.dispose();
    this.focusLines.geometry = new THREE.BufferGeometry();
    this.focusLines.geometry.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const rp = new Float32Array(c.stars.length * 3);
    c.stars.forEach((si, k) => rp.set(D.P.subarray(si * 3, si * 3 + 3), k * 3));
    this.rings.geometry.dispose();
    this.rings.geometry = new THREE.BufferGeometry();
    this.rings.geometry.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  }
  centroid(ab) {
    const c = this.D.cons[ab], v = new THREE.Vector3();
    for (const i of c.stars) { v.x += this.D.P[i * 3]; v.y += this.D.P[i * 3 + 1]; v.z += this.D.P[i * 3 + 2]; }
    return v.divideScalar(c.stars.length);
  }

  // Projette un point 3D à l'écran
  project(p, out = {}) {
    const v = this._pv || (this._pv = new THREE.Vector3());
    v.copy(p).project(this.camera);
    out.x = (v.x + 1) / 2 * innerWidth; out.y = (1 - v.y) / 2 * innerHeight;
    out.visible = v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15;
    return out;
  }

  // Étoile la plus proche d'un point de l'écran
  pick(x, y) {
    const D = this.D, cam = this.camera.position, v = new THREE.Vector3();
    let best = -1, bs = 1e9;
    for (let i = 0; i < D.n; i++) {
      v.set(D.P[i * 3], D.P[i * 3 + 1], D.P[i * 3 + 2]);
      const dc = v.distanceTo(cam); if (dc < 0.004) continue;
      const m = D.AM[i] + 5 * (Math.log10(dc / 3.26156) - 1); if (m > 7) continue;
      v.project(this.camera); if (v.z > 1) continue;
      const sx = (v.x + 1) / 2 * innerWidth, sy = (1 - v.y) / 2 * innerHeight;
      const dp = Math.hypot(sx - x, sy - y);
      const score = dp + m * 3;
      if (dp < 26 && score < bs) { bs = score; best = i; }
    }
    return best;
  }

  snapshot() { this.composer.render(); return this.renderer.domElement; }

  _bindInput() {
    const el = this.renderer.domElement, pts = new Map();
    let last = null, moved = 0, pinch = 0, lastT = 0;
    el.addEventListener('pointerdown', e => {
      el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      last = [e.clientX, e.clientY]; moved = 0; lastT = performance.now(); this.dragging = true; this.angVel.set(0, 0);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    });
    el.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (!this.controls) return;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        this.impulse += (d - pinch) * 0.012; pinch = d; moved = 99; return;
      }
      const dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY];
      moved += Math.abs(dx) + Math.abs(dy);
      const k = this.camera.fov / 62 * 0.0034;
      const now = performance.now(), dt = Math.max(8, now - lastT) / 1000; lastT = now;
      this.yaw += dx * k; this.pitch = clamp(this.pitch + dy * k, -1.55, 1.55);
      this.angVel.set(dx * k / dt, dy * k / dt).multiplyScalar(0.5);
      this.applyCam();
    });
    const up = e => {
      pts.delete(e.pointerId);
      if (pts.size === 0) {
        this.dragging = false;
        if (performance.now() - lastT > 80) this.angVel.set(0, 0);
        if (moved < 6 && this.onTap) this.onTap(e.clientX, e.clientY);
      }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { e.preventDefault(); if (this.controls) this.impulse += -Math.sign(e.deltaY) * 0.6; }, { passive: false });
    const keys = this.keys = {};
    addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; keys[e.code] = true; if (e.code === 'Space') e.preventDefault(); });
    addEventListener('keyup', e => { keys[e.code] = false; });
    addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  }

  _frame() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this._t) / 1000); this._t = now;
    const cam = this.camera, k = this.keys;

    // animations
    if (this.anims.length) {
      const a = this.anims[0];
      a.t += dt / a.dur; const kk = Math.min(1, a.t); a.step(kk);
      if (kk >= 1) { this.anims.shift(); a.res(true); }
    }

    if (this.controls) {
      // regard inertiel
      if (!this.dragging && this.angVel.lengthSq() > 1e-6) {
        this.yaw += this.angVel.x * dt; this.pitch = clamp(this.pitch + this.angVel.y * dt, -1.55, 1.55);
        this.angVel.multiplyScalar(Math.exp(-dt * 5)); this.applyCam();
      }
      const kb = (a, b) => (a ? 1 : 0) - (b ? 1 : 0);
      const ix = kb(k.KeyD || k.ArrowRight, k.KeyA || k.ArrowLeft) + this.input.x;
      const iy = kb(k.KeyE || k.Space, k.KeyC) + this.input.y;
      const iz = kb(k.KeyS || k.ArrowDown, k.KeyW || k.ArrowUp) + this.input.z - this.impulse * 4;
      this.impulse *= Math.exp(-dt * 6);
      const boost = (k.ShiftLeft || k.ShiftRight ? 5 : 1) * this.input.boost;
      const sp = this.speedFn() * boost;
      const target = new THREE.Vector3(ix, iy, iz).clampLength(0, 6).applyQuaternion(cam.quaternion).multiplyScalar(sp);
      this.vel.lerp(target, 1 - Math.exp(-dt * 2.8));
      cam.position.addScaledVector(this.vel, dt);
    } else {
      this.vel.multiplyScalar(Math.exp(-dt * 4));
    }

    // traînées de vitesse
    const moveV = cam.position.clone().sub(this._lastPos).divideScalar(Math.max(dt, 1e-3));
    this._lastPos.copy(cam.position);
    const ref = this.streakRef ?? this.speedFn();
    const ratio = Math.min(3, moveV.length() / ref);
    const sOp = clamp((ratio - 0.6) / 1.6, 0, 1);
    this.streakMat.opacity = sOp * 0.55;
    this.streaks.visible = sOp > 0.01;
    if (this.streaks.visible) {
      const loc = moveV.clone().applyQuaternion(cam.quaternion.clone().invert()).normalize();
      const P = this.streakP, arr = this.streaks.geometry.attributes.position.array;
      const step = ratio * dt * 3.5, len = 0.05 + ratio * 0.25;
      for (let i = 0; i < P.length; i += 3) {
        P[i] -= loc.x * step; P[i + 1] -= loc.y * step; P[i + 2] -= loc.z * step;
        for (let j = 0; j < 3; j++) { if (P[i + j] > 1) P[i + j] -= 2; else if (P[i + j] < -1) P[i + j] += 2; }
        const o = i * 2;
        arr[o] = P[i]; arr[o + 1] = P[i + 1]; arr[o + 2] = P[i + 2];
        arr[o + 3] = P[i] + loc.x * len; arr[o + 4] = P[i + 1] + loc.y * len; arr[o + 5] = P[i + 2] + loc.z * len;
      }
      this.streaks.geometry.attributes.position.needsUpdate = true;
    }

    // le ciel tourne avec l'univers, pas avec la caméra
    this.sky.quaternion.copy(cam.quaternion).invert();

    for (const f of this.onFrame) f(dt);
    this.composer.render();
  }
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeInOutExpo = t => {
  // accélère et freine de façon exponentielle : on traverse le vide très vite
  if (t <= 0) return 0; if (t >= 1) return 1;
  return t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2;
};
