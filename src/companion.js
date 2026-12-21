// Lumi en petit, dans un coin de l'écran : il flotte, parle, cligne des yeux, réagit.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export class Companion {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    const scene = this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.35;
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    this.camera.position.set(0, 0.95, 4.2);
    this.camera.lookAt(0, 0.82, 0);
    scene.add(new THREE.HemisphereLight(0x9fb4ff, 0x2a1f3d, 0.9));
    const key = new THREE.DirectionalLight(0xffe2b8, 2.2); key.position.set(2, 3, 3); scene.add(key);
    const rim = new THREE.DirectionalLight(0x7f9bff, 1.6); rim.position.set(-3, 1, -2); scene.add(rim);

    this.build();
    this.t = 0; this.blinkT = 2; this.blink = 0; this.happy = 0; this.surprise = 0;
    this.talking = false; this.pulse = 0; this.waveT = 0; this.ant = new THREE.Vector2(); this.antV = new THREE.Vector2();
    this.visible = false;
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  build() {
    const M = this.M = {
      suit: new THREE.MeshStandardMaterial({ color: 0xdcd7cc, roughness: 0.55 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x2b3256, roughness: 0.55, metalness: 0.1 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xffc766, roughness: 0.28, metalness: 0.75 }),
      visor: new THREE.MeshPhysicalMaterial({ color: 0x0a0d1c, roughness: 0.06, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 2.2 }),
      eye: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.6, 1.8) }),
      bulb: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.25, 0.45) }),
      flame: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.2, 0.4), transparent: true, opacity: 0.85, depthWrite: false }),
    };
    const add = (p, g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
    const G = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };

    const root = this.root = G(this.scene);
    const hips = this.hips = G(root, 0, 0.52, 0);
    add(hips, new THREE.SphereGeometry(0.235, 24, 16), M.dark).scale.set(1.05, 0.62, 0.85);
    const spine = this.spine = G(hips, 0, 0.04, 0);
    add(spine, new THREE.CapsuleGeometry(0.29, 0.2, 8, 24), M.suit, 0, 0.27, 0);
    add(spine, new THREE.TorusGeometry(0.275, 0.042, 10, 36), M.gold, 0, 0.08, 0).rotation.x = Math.PI / 2;
    add(spine, new RoundedBoxGeometry(0.26, 0.15, 0.07, 3, 0.03), M.dark, 0, 0.3, 0.255);
    this.lights = [0x7ff3ff, 0xffc766, 0xff8fb1].map((c, i) =>
      add(spine, new THREE.SphereGeometry(0.022, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6) }), -0.07 + i * 0.07, 0.3, 0.292));
    add(spine, new RoundedBoxGeometry(0.4, 0.42, 0.2, 4, 0.06), M.suit, 0, 0.32, -0.29);
    this.flames = [-1, 1].map(s => {
      add(spine, new THREE.CylinderGeometry(0.06, 0.075, 0.12, 16), M.dark, s * 0.11, 0.08, -0.31);
      const f = add(spine, new THREE.ConeGeometry(0.05, 0.22, 16), M.flame, s * 0.11, -0.08, -0.31); f.rotation.x = Math.PI; return f;
    });
    const neck = this.neck = G(spine, 0, 0.6, 0);
    add(neck, new THREE.CylinderGeometry(0.1, 0.12, 0.1, 20), M.dark, 0, 0.02, 0);
    const head = this.head = G(neck, 0, 0.3, 0);
    add(head, new THREE.SphereGeometry(0.36, 48, 32), M.suit);
    add(head, new THREE.SphereGeometry(0.3, 48, 32), M.visor, 0, -0.01, 0.2).scale.set(1.08, 0.8, 0.64);
    [-1, 1].forEach(s => { const e = add(head, new THREE.CylinderGeometry(0.1, 0.1, 0.07, 24), M.gold, s * 0.355, 0, 0); e.rotation.z = Math.PI / 2; });
    const eyes = this.eyes = G(head, 0, 0.01, 0.385);
    this.eyeL = add(eyes, new THREE.CapsuleGeometry(0.034, 0.055, 6, 12), M.eye, 0.095, 0, 0);
    this.eyeR = add(eyes, new THREE.CapsuleGeometry(0.034, 0.055, 6, 12), M.eye, -0.095, 0, 0);
    this.hapL = add(eyes, new THREE.TorusGeometry(0.048, 0.016, 8, 20, Math.PI), M.eye, 0.095, -0.015, 0);
    this.hapR = add(eyes, new THREE.TorusGeometry(0.048, 0.016, 8, 20, Math.PI), M.eye, -0.095, -0.015, 0);
    this.hapL.visible = this.hapR.visible = false;
    const ant = this.antenna = G(head, 0.13, 0.32, -0.03);
    add(ant, new THREE.CylinderGeometry(0.014, 0.018, 0.22, 8), M.dark, 0, 0.11, 0);
    this.bulb = add(ant, new THREE.SphereGeometry(0.05, 16, 12), M.bulb, 0, 0.24, 0);
    const arm = s => {
      const sh = G(spine, s * 0.36, 0.47, 0);
      add(sh, new THREE.SphereGeometry(0.1, 16, 12), M.suit);
      add(sh, new THREE.CapsuleGeometry(0.083, 0.12, 6, 16), M.suit, 0, -0.13, 0);
      const el = G(sh, 0, -0.27, 0);
      add(el, new THREE.CapsuleGeometry(0.078, 0.1, 6, 16), M.suit, 0, -0.1, 0);
      add(el, new THREE.TorusGeometry(0.075, 0.025, 8, 20), M.gold, 0, -0.18, 0).rotation.x = Math.PI / 2;
      add(el, new THREE.SphereGeometry(0.1, 20, 14), M.dark, 0, -0.27, 0);
      return { sh, el };
    };
    this.armL = arm(1); this.armR = arm(-1);
    const leg = s => {
      const hp = G(hips, s * 0.13, -0.02, 0);
      add(hp, new THREE.CapsuleGeometry(0.1, 0.08, 6, 16), M.dark, 0, -0.1, 0);
      const kn = G(hp, 0, -0.235, 0);
      add(kn, new THREE.CapsuleGeometry(0.095, 0.06, 6, 16), M.suit, 0, -0.07, 0);
      const ft = G(kn, 0, -0.2, 0.03);
      add(ft, new RoundedBoxGeometry(0.21, 0.13, 0.3, 3, 0.05), M.dark);
      add(ft, new RoundedBoxGeometry(0.215, 0.035, 0.305, 2, 0.015), M.gold, 0, -0.055, 0);
      return { hp, kn };
    };
    this.legL = leg(1); this.legR = leg(-1);
    root.rotation.y = -0.35;
  }

  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  show(v) { this.visible = v; }
  wave() { this.waveT = 1.8; this.happy = 1.8; }
  poke() { this.surprise = 1; this.antV.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14); }
  word() { this.pulse = 1; this.antV.x += (Math.random() - 0.5) * 2; }

  update(dt) {
    if (!this.visible) return;
    if (this.canvas.width !== Math.round(this.canvas.clientWidth * this.renderer.getPixelRatio())) this.resize();
    const t = (this.t += dt);
    // flotte en apesanteur
    this.root.position.y = Math.sin(t * 1.3) * 0.05;
    this.root.rotation.z = Math.sin(t * 0.7) * 0.06;
    this.root.rotation.y = -0.35 + Math.sin(t * 0.4) * 0.12;
    this.flames.forEach(f => f.scale.set(1, 0.55 + Math.random() * 0.35, 1));
    // jambes qui pendent, bras relâchés
    this.legL.hp.rotation.x = -0.25 + Math.sin(t * 1.3) * 0.08; this.legR.hp.rotation.x = 0.05 + Math.sin(t * 1.3 + 1) * 0.08;
    this.legL.kn.rotation.x = 0.45; this.legR.kn.rotation.x = 0.3;
    this.pulse = Math.max(0, this.pulse - dt * 4);
    const talk = this.talking ? 1 : 0;
    let aRz = -0.35 - talk * 0.15, aRx = -0.3 - talk * (0.35 + Math.sin(t * 5) * 0.2), eR = -0.5 - talk * 0.6;
    let aLz = 0.3 + talk * 0.1, aLx = -0.15 + talk * Math.sin(t * 4 + 1) * 0.15, eL = -0.4;
    if (this.waveT > 0) {
      this.waveT -= dt; const e = Math.min(1, this.waveT * 4, (1.8 - this.waveT) * 6);
      aRz = -2.5 * e + aRz * (1 - e); aRx = -0.2 * e + aRx * (1 - e); eR = -0.3;
      this.armR.el.rotation.z = Math.sin(t * 14) * 0.55 * e;
    } else this.armR.el.rotation.z = damp(this.armR.el.rotation.z, 0, 10, dt);
    const R = (o, x, z) => { o.rotation.x = damp(o.rotation.x, x, 8, dt); o.rotation.z = damp(o.rotation.z, z, 8, dt); };
    R(this.armR.sh, aRx, aRz); R(this.armL.sh, aLx, aLz);
    this.armR.el.rotation.x = damp(this.armR.el.rotation.x, eR, 8, dt); this.armL.el.rotation.x = damp(this.armL.el.rotation.x, eL, 8, dt);
    // tête : hoche quand il parle
    const bob = talk ? Math.sin(t * 9) * 0.04 + this.pulse * 0.08 : 0;
    this.head.rotation.x = damp(this.head.rotation.x, 0.08 + bob, 14, dt);
    this.head.rotation.y = damp(this.head.rotation.y, 0.3 + Math.sin(t * 0.5) * 0.15, 4, dt);
    this.head.rotation.z = damp(this.head.rotation.z, talk ? Math.sin(t * 3) * 0.06 : 0, 6, dt);
    this.spine.scale.setScalar(1 + Math.sin(t * 2.2) * 0.01);
    // yeux
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blink = 0.14; this.blinkT = 2 + Math.random() * 3; }
    this.blink = Math.max(0, this.blink - dt);
    this.happy = Math.max(0, this.happy - dt); this.surprise = Math.max(0, this.surprise - dt * 1.2);
    const hp = this.happy > 0;
    this.eyeL.visible = this.eyeR.visible = !hp; this.hapL.visible = this.hapR.visible = hp;
    const sur = 1 + this.surprise * 0.45, sy = (this.blink > 0 ? 0.12 : 1) * sur * (1 - this.pulse * 0.25);
    [this.eyeL, this.eyeR].forEach(e => e.scale.set(sur, damp(e.scale.y, sy, 40, dt), sur));
    // lumières du torse : elles « parlent »
    this.lights.forEach((l, i) => l.scale.setScalar(talk ? 0.6 + this.pulse * 0.9 * ((i + Math.floor(t * 8)) % 2 ? 1 : 0.4) : 0.7 + 0.4 * Math.max(0, Math.sin(t * 3 - i * 1.3))));
    // antenne à ressort
    this.antV.x += (-this.ant.x * 90 - this.antV.x * 6) * dt; this.antV.y += (-this.ant.y * 90 - this.antV.y * 6) * dt;
    this.ant.addScaledVector(this.antV, dt);
    this.antenna.rotation.x = this.ant.x; this.antenna.rotation.z = this.ant.y;
    this.bulb.scale.setScalar(1 + Math.sin(t * 3) * 0.08 + this.pulse * 0.3);
    this.renderer.render(this.scene, this.camera);
  }
}
