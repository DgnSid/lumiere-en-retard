import './style.css';
import * as THREE from 'three';
import { loadStars, starName, apparentMag, CON_FR, fmt, yearStr, nearestEvent, NOW_YEAR } from './data.js';
import { Engine } from './engine.js';
import { Sound } from './audio.js';
import { Game, LEVELS, drawTarget } from './game.js';
import { findBirthStar, birthSequence, drawCard } from './birth.js';
import { Companion } from './companion.js';
import { Narrator } from './narrator.js';
import { storyFor, TOUR, FAMOUS } from './stories.js';

const $ = id => document.getElementById(id);
const sound = new Sound();
let e, game, D, companion, narrator;
let mode = 'loading';

// ---------- écrans ----------
const SCREENS = ['loading', 'home', 'story', 'card', 'levels', 'hud', 'win', 'explore'];
function show(...ids) { for (const s of SCREENS) $(s).classList.toggle('on', ids.includes(s)); }
function setMode(m) {
  mode = m; document.body.dataset.mode = m;
  const guide = m === 'story' || m === 'explore' || m === 'card';
  if (companion) {
    $('guide').classList.toggle('on', guide); companion.show(guide);
    if (m !== 'explore') stopTour(false);
    narrator.stop();
  }
  $('touch').classList.toggle('on', matchMedia('(pointer:coarse)').matches && (m === 'game' || m === 'explore'));
}
addEventListener('pointerdown', () => sound.start(), { once: false, capture: true });

// ---------- démarrage ----------
loadStars(b => { $('loadPct').textContent = `${Math.round(b / 1024)} Ko`; })
  .then(data => { D = data; boot(); })
  .catch(err => { console.error(err); $('loading').querySelector('p').textContent = 'Impossible de charger les étoiles. Recharge la page.'; });

function boot() {
  e = new Engine($('app'), D);
  game = new Game(e, sound, gameUI);
  e.onFrame.push(frame);
  e.onTap = tap;
  companion = new Companion($('lumiCv'));
  e.onFrame.push(dt => companion.update(dt));
  narrator = new Narrator(sound, companion, $('caption'));
  $('gVoice').classList.toggle('off', !narrator.voiceOn);
  $('gVoice').onclick = () => { narrator.setVoice(!narrator.voiceOn); $('gVoice').classList.toggle('off', !narrator.voiceOn); };
  $('gSkip').onclick = () => narrator.skip();
  $('lumiCv').onclick = () => {
    sound.start(); companion.poke();
    if (!narrator.lumi.talking) {
      const l = ['Hé, ça chatouille !', 'Toc toc ! Oui, c’est moi, Lumi.', 'Touche une étoile, je te raconte son histoire.', 'J’ai vu passer beaucoup de lumière, tu sais.'];
      narrator.say(l[Math.random() * l.length | 0]);
    }
  };
  buildLabels();
  buildLevels();
  $('mute').classList.toggle('off', sound.muted);
  const route = location.hash.slice(1);
  if (route === 'jouer') goLevels(); else if (route === 'explorer') goExplore(); else goHome();
}

// ---------- étiquettes HTML ----------
const L = {};
function buildLabels() {
  const box = $('labels');
  const mk = (cls, txt) => { const d = document.createElement('div'); d.className = 'lbl ' + cls; d.textContent = txt; box.appendChild(d); return d; };
  L.sun = mk('sun', 'Soleil');
  L.star = mk('star', '');
  L.sel = mk('star sel', '');
  L.planets = [['Proxima Centauri', 'Proxima b'], ['TRAPPIST-1', 'TRAPPIST-1 · 7 planètes'], ['Helvetios', '51 Pegasi b'], ['Ran', 'Epsilon Eridani b']]
    .map(([star, label]) => {
      const i = findIdx(star); if (i < 0) return null;
      const el = mk('planet', label);
      el.onclick = () => { if (mode !== 'explore') return; if (tourOn) stopTour(true); sound.start(); showInfo(i); narrator.say(storyFor(D, i).lines); };
      return { i, el, p: new THREE.Vector3().fromArray(D.P, i * 3) };
    }).filter(Boolean);
  L.cons = Object.keys(D.cons).map(ab => ({ ab, c: e.centroid(ab), el: mk('', CON_FR[ab] || ab) }));
}
const pr = {};
function place(el, p, show = true) {
  if (!show) { el.style.display = 'none'; return false; }
  e.project(p, pr);
  if (!pr.visible) { el.style.display = 'none'; return false; }
  el.style.display = 'block'; el.style.left = pr.x + 'px'; el.style.top = pr.y + 'px';
  return true;
}
const ORIGIN = new THREE.Vector3();
let birthStar = -1, selStar = -1;
const tmp = new THREE.Vector3();

function frame(dt) {
  const r = e.camera.position.length();
  // étiquettes
  const showSun = (mode === 'explore' || mode === 'story' || mode === 'card') && r > 0.3;
  place(L.sun, ORIGIN, showSun);
  if (birthStar >= 0) { L.star.textContent = starName(D, birthStar).name; place(L.star, tmp.fromArray(D.P, birthStar * 3)); }
  else L.star.style.display = 'none';
  if (mode === 'explore' && selStar >= 0) place(L.sel, tmp.fromArray(D.P, selStar * 3)); else L.sel.style.display = 'none';
  for (const pl of L.planets) {
    if (mode !== 'explore' || pl.i === selStar) { pl.el.style.display = 'none'; continue; }
    if (place(pl.el, pl.p)) pl.el.style.opacity = Math.max(0.35, 1 - pl.p.distanceTo(e.camera.position) / 300);
  }
  const showCons = mode === 'explore' && e.allLines.visible;
  for (const c of L.cons) {
    if (!showCons) { c.el.style.display = 'none'; continue; }
    if (place(c.el, c.c)) c.el.style.opacity = r < 30 ? 1 : Math.max(0, 1 - (r - 30) / 250);
  }
  // accueil : le ciel dérive doucement
  if (mode === 'home') { e.yaw += dt * 0.012; e.applyCam(); }
  // exploration
  if (mode === 'explore') {
    $('exDist').textContent = r < 0.05 ? 'Depuis la Terre' : `${fmt(r)} années-lumière du Soleil`;
    $('exSub').textContent = r < 0.05 ? 'Glisse pour regarder · avance avec ZQSD, les flèches ou la molette · touche une étoile'
      : r < 1 ? `La lumière du Soleil met ${fmt(r * 365.25)} jours à t’atteindre.` : `D’ici, tu verrais la Terre de l’année ${yearStr(Math.round(NOW_YEAR - r))}.`;
    e.allLines.material.opacity = 0.25 * Math.max(0.25, 1 - r / 400);
  }
  sound.speed(Math.min(3, e.vel.length() / Math.max(e.speedFn(), 1e-6)) * (e.controls ? 1 : 0) + (e.streakRef ? e.streakMat.opacity * 4 : 0));
}

// ---------- accueil ----------
function goHome() {
  game.stop(); e.cancelAnims(); birthStar = -1;
  setMode('home'); show('home');
  history.replaceState(null, '', location.pathname);
  e.controls = false; e.setFocus(null); e.allLines.visible = false;
  e.camera.position.set(0, 0, 0);
  e.lookAt(e.centroid('Ori'));
}
$('birthForm').addEventListener('submit', ev => {
  ev.preventDefault();
  const v = $('birth').value; if (!v) return;
  const [y, m, d] = v.split('-').map(Number);
  const birth = new Date(y, m - 1, d);
  const age = (Date.now() - birth.getTime()) / (365.25 * 864e5);
  if (!(age > 0.2 && age < 130)) { $('birth').setCustomValidity('Entre une vraie date de naissance.'); $('birth').reportValidity(); return; }
  $('birth').setCustomValidity('');
  sound.start();
  const i = findBirthStar(D, age);
  setMode('story'); show('story');
  birthSequence(e, sound, storyUI, i, birth);
});
$('birth').addEventListener('input', () => $('birth').setCustomValidity(''));
$('goPlay').onclick = goLevels;
$('goExplore').onclick = goExplore;
$('goLumi').onclick = () => { location.href = '/lumi/index.html'; };
document.querySelectorAll('[data-go=home]').forEach(b => b.onclick = goHome);

// ---------- étoile de naissance ----------
let shot = null, cardCanvas = null, cardInfo = null;
const storyUI = {
  story(html) { if (html) narrator.say(html.replace(/<[^>]+>/g, '')); },
  say(lines) { return narrator.say(lines); },
  birthTarget(i) { birthStar = i; },
  grabShot() {
    const src = e.snapshot();
    shot = document.createElement('canvas'); shot.width = src.width; shot.height = src.height;
    shot.getContext('2d').drawImage(src, 0, 0);
  },
  async showCard(info) {
    cardInfo = info;
    cardCanvas = await drawCard(shot, info);
    $('cardImg').src = cardCanvas.toDataURL('image/jpeg', 0.9);
    $('cardTitle').textContent = info.name;
    $('cardSub').textContent = info.exact
      ? `Sa lumière a voyagé ${fmt(info.dist)} ans pour arriver jusqu’à toi. Elle est partie quand tu es né.`
      : `Sa lumière a voyagé ${fmt(info.dist)} ans. C’est l’étoile visible à l’œil nu la plus proche de ton âge.`;
    setMode('card'); show('card');
    narrator.say('Garde bien ta carte. Et si tu la partages, tes amis pourront trouver leur étoile aussi !');
  },
};
$('skip').onclick = async () => {
  narrator.stop();
  e.cancelAnims();
  if (birthStar >= 0 || mode === 'story') {
    // saute à la fin du récit
    const i = birthStar;
    if (i >= 0) {
      const p = new THREE.Vector3().fromArray(D.P, i * 3);
      e.camera.position.copy(p.clone().multiplyScalar(1 - Math.max(0.006, 0.04 / p.length())));
      e.lookAt(p); e.composer.render();
      if (!shot) storyUI.grabShot();
      e.lookAt(ORIGIN);
      const { name } = starName(D, i);
      const dist = p.length();
      const birth = new Date($('birth').value);
      const age = (Date.now() - birth.getTime()) / (365.25 * 864e5);
      birthStar = -1;
      storyUI.story('');
      storyUI.showCard({ i, name, con: CON_FR[D.CL[D.K[i]]] || '', dist, age, year: Math.round(NOW_YEAR - dist), exact: Math.abs(Math.round(NOW_YEAR - dist) - birth.getFullYear()) <= 1 });
    } else goHome();
  }
};
function cardBlob() { return new Promise(r => cardCanvas.toBlob(r, 'image/png')); }
$('share').onclick = async () => {
  const blob = await cardBlob();
  const file = new File([blob], 'mon-etoile.png', { type: 'image/png' });
  const text = `La lumière de ${cardInfo.name} est partie l’année de ma naissance. Trouve la tienne :`;
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text, url: location.origin }); return; }
    if (navigator.share) { await navigator.share({ text, url: location.origin }); return; }
  } catch (err) { if (err?.name === 'AbortError') return; }
  download();
};
function download() {
  const a = document.createElement('a');
  a.href = cardCanvas.toDataURL('image/png'); a.download = `mon-etoile-${(cardInfo?.name || 'etoile').toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.png`;
  document.body.appendChild(a); a.click(); a.remove();
}
$('download').onclick = download;
$('copyLink').onclick = async () => {
  try { await navigator.clipboard.writeText(location.origin); $('copyLink').textContent = 'Lien copié ✓'; }
  catch { $('copyLink').textContent = location.origin; }
  setTimeout(() => ($('copyLink').textContent = 'Copier le lien du site'), 2500);
};
$('cardPlay').onclick = goLevels;
$('cardHome').onclick = goHome;

// ---------- jeu ----------
function fmtTime(t) { const m = Math.floor(t / 60), s = Math.floor(t % 60); return `${m}:${String(s).padStart(2, '0')}`; }
function buildLevels() {
  $('levelGrid').innerHTML = LEVELS.map((lv, k) => {
    const b = game.best(lv.id);
    const st = b ? (b < 45 ? '★★★' : b < 100 ? '★★' : '★') : '';
    return `<button class="lv ghost${lv.alien ? ' alien' : ''}" data-k="${k}"><b>${lv.title}</b><span>${lv.alien ? 'Ciel extraterrestre' : 'Depuis la Terre'}${b ? ' · record ' + fmtTime(b) : ''}</span>${st ? `<span class="st">${st}</span>` : ''}</button>`;
  }).join('');
  $('levelGrid').querySelectorAll('.lv').forEach(b => b.onclick = () => startLevel(+b.dataset.k));
}
function goLevels() {
  game.stop(); e.cancelAnims(); birthStar = -1;
  buildLevels();
  setMode('levels'); show('levels');
  history.replaceState(null, '', '#jouer');
  e.controls = false; e.setFocus(null); e.allLines.visible = false;
  e.camera.position.set(0, 0, 0); e.lookAt(e.centroid('Cas'));
}
let curLevel = 0;
function startLevel(k) {
  curLevel = k;
  sound.start();
  setMode('game'); show('hud');
  game.start(LEVELS[k]);
}
const gameUI = {
  gameStart(level, g) {
    $('lvTitle').textContent = level.title;
    requestAnimationFrame(() => drawTarget($('targetCv'), D, level.con, g.target));
  },
  gameTick({ pct, facing, time, hint, target, centroid }) {
    $('pctTxt').textContent = `${Math.round(pct * 100)} %`;
    $('pctBar').style.width = `${pct * 100}%`;
    $('timer').textContent = fmtTime(time);
    $('faceTxt').textContent = !facing ? 'Tourne-toi vers la constellation' : pct > 0.85 ? 'Tout près… avance doucement' : '';
    const hm = $('hintMark');
    if (hint) {
      e.project(target, pr);
      hm.style.display = 'block';
      if (pr.visible && target.distanceTo(e.camera.position) > 0.01) { hm.classList.remove('edge'); hm.style.left = pr.x + 'px'; hm.style.top = pr.y + 'px'; hm.style.transform = ''; }
      else {
        // flèche au bord de l'écran
        const loc = target.clone().sub(e.camera.position).applyQuaternion(e.camera.quaternion.clone().invert());
        const a = Math.atan2(loc.x, loc.y);
        const R = Math.min(innerWidth, innerHeight) * 0.38;
        hm.classList.add('edge');
        hm.style.left = innerWidth / 2 + Math.sin(a) * R + 'px'; hm.style.top = innerHeight / 2 - Math.cos(a) * R + 'px';
        hm.style.transform = `rotate(${a}rad)`;
      }
    } else hm.style.display = 'none';
  },
  gameWin({ level, time, stars, record, msg }) {
    setTimeout(() => {
      $('winStars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      $('winTitle').textContent = level.title;
      $('winMsg').textContent = msg;
      $('winTime').textContent = `Temps : ${fmtTime(time)}${record ? ' · nouveau record' : ''}`;
      $('nextLv').style.display = curLevel < LEVELS.length - 1 ? '' : 'none';
      show('win'); setMode('win');
    }, 1700);
  },
};
$('hintBtn').onclick = () => game.hint();
$('quitGame').onclick = goLevels;
$('nextLv').onclick = () => startLevel(curLevel + 1);
$('retryLv').onclick = () => startLevel(curLevel);
$('winLevels').onclick = goLevels;
addEventListener('keydown', ev => { if (ev.code === 'KeyH' && mode === 'game') game.hint(); });

// ---------- exploration ----------
function goExplore() {
  const from = mode;
  game.stop(); e.cancelAnims(); birthStar = -1; selStar = -1;
  setMode('explore'); show('explore');
  history.replaceState(null, '', '#explorer');
  $('info').classList.remove('show');
  e.setFocus(null);
  e.allLines.visible = $('exLines').classList.contains('on');
  e.speedFn = () => Math.max(0.6, e.camera.position.length() * 0.18);
  e.controls = true;
  if (from !== 'explore') { e.camera.position.set(0, 0, 0); e.vel.set(0, 0, 0); e.lookAt(e.centroid('Ori')); }
  if (!introDone) {
    introDone = true;
    setTimeout(() => mode === 'explore' && !tourOn && narrator.say([
      'Salut, moi c’est Lumi. Ça fait très, très longtemps que je voyage avec la lumière des étoiles.',
      'Touche une étoile et je te raconte son histoire. Ou alors, lance la visite : je t’emmène voir mes préférées.',
    ]), 600);
  }
}
let introDone = false;
$('exLines').onclick = () => { e.allLines.visible = !e.allLines.visible; $('exLines').classList.toggle('on', e.allLines.visible); };
$('exHome').onclick = async () => {
  stopTour(false);
  selStar = -1; $('info').classList.remove('show');
  e.controls = false;
  await e.turnTo(ORIGIN, 1.2);
  await e.flyTo(new THREE.Vector3(), 4);
  await e.turnTo(e.centroid('Ori'), 1.5);
  if (mode === 'explore') e.controls = true;
};
function tap(x, y) {
  if (mode !== 'explore') return;
  const i = e.pick(x, y);
  if (i < 0) { selStar = -1; $('info').classList.remove('show'); return; }
  if (tourOn) stopTour(true);
  sound.start();
  showInfo(i);
  narrator.say(storyFor(D, i).lines);
}
function showInfo(i) {
  selStar = i;
  const p = new THREE.Vector3().fromArray(D.P, i * 3), d = p.length();
  const { name, alt } = starName(D, i);
  $('inName').textContent = name;
  const con = CON_FR[D.CL[D.K[i]]];
  $('inCon').textContent = [alt, con].filter(Boolean).join(' · ');
  const yr = Math.round(NOW_YEAR - d);
  $('inYear').textContent = (d > 1500 ? '≈ ' : '') + yearStr(yr);
  const { ev, close } = nearestEvent(yr);
  $('inEv').innerHTML = `${close ? 'À peu près au même moment' : 'Repère le plus proche'} : <b>${yearStr(ev[0])}</b>, ${ev[1]}`;
  const m = apparentMag(D, i, e.camera.position.x, e.camera.position.y, e.camera.position.z);
  $('inDist').textContent = `${fmt(d)} années-lumière du Soleil · ${fmt(p.distanceTo(e.camera.position))} de toi · magnitude ${m.toFixed(1)}`;
  $('info').classList.add('show');
}
// ---------- visite guidée ----------
let tourOn = false, tourTk = 0;
const findIdx = name => { for (const k in D.N) if (D.N[k][0] === name) return +k; return -1; };
function stopTour(back) {
  if (!tourOn) return;
  tourOn = false; tourTk++;
  e.cancelAnims(); narrator.stop();
  $('exTour').textContent = 'Visite avec Lumi';
  if (mode === 'explore') e.controls = true;
}
async function runTour() {
  sound.start();
  tourOn = true; const tk = ++tourTk;
  $('exTour').textContent = 'Arrêter la visite';
  $('info').classList.remove('show');
  e.controls = false;
  const alive = () => tk === tourTk && mode === 'explore';
  let first = true;
  for (const name of TOUR) {
    const i = findIdx(name); if (i < 0) continue;
    const p = new THREE.Vector3().fromArray(D.P, i * 3);
    const st = storyFor(D, i);
    const d = p.distanceTo(e.camera.position);
    const near = D.AM[i] > 10 ? 0.03 : Math.max(0.08, Math.min(2, p.length() * 0.01));
    const dest = p.clone().add(e.camera.position.clone().sub(p).normalize().multiplyScalar(near));
    const say = narrator.say(first ? `On commence par ${st.name}. Accroche-toi !` : `Prochaine étape : ${st.name}.`);
    first = false;
    selStar = i;
    await e.turnTo(p, 1.4); if (!alive()) return;
    await e.flyTo(dest, d > 100 ? 6 : 4.5, p); if (!alive()) return;
    await say; if (!alive()) return;
    showInfo(i);
    if (!await narrator.say(st.lines) || !alive()) return;
    await new Promise(r => setTimeout(r, 500)); if (!alive()) return;
  }
  $('info').classList.remove('show'); selStar = -1;
  const out = narrator.say('Et voilà ! On rentre à la maison.');
  await e.turnTo(ORIGIN, 1.4); if (!alive()) return;
  await e.flyTo(new THREE.Vector3(), 6); if (!alive()) return;
  await e.turnTo(e.centroid('Ori'), 1.5); await out; if (!alive()) return;
  await narrator.say('Maintenant, à toi de voler. Touche n’importe quelle étoile, et je te raconte.');
  stopTour(false);
}
$('exTour').onclick = () => (tourOn ? stopTour(true) : runTour());

$('infoX').onclick = () => { selStar = -1; $('info').classList.remove('show'); };
$('inGo').onclick = async () => {
  if (selStar < 0) return;
  const p = new THREE.Vector3().fromArray(D.P, selStar * 3);
  const back = e.camera.position.clone().sub(p).normalize().multiplyScalar(Math.max(0.05, p.distanceTo(e.camera.position) * 0.003));
  $('info').classList.remove('show');
  e.controls = false;
  await e.turnTo(p, 1.2);
  await e.flyTo(p.clone().add(back), 5, p);
  if (mode === 'explore') e.controls = true;
};

// ---------- tactile ----------
function hold(id, on, off) {
  const b = $(id);
  b.addEventListener('pointerdown', ev => { ev.preventDefault(); b.setPointerCapture(ev.pointerId); b.classList.add('held'); on(); });
  const up = () => { b.classList.remove('held'); off(); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
}
hold('tFwd', () => (e.input.z = -1), () => (e.input.z = 0));
hold('tBack', () => (e.input.z = 1), () => (e.input.z = 0));
$('tBoost').onclick = () => { e.input.boost = e.input.boost > 1 ? 1 : 5; $('tBoost').classList.toggle('held', e.input.boost > 1); };

// ---------- son ----------
$('mute').onclick = () => { sound.start(); sound.setMuted(!sound.muted); $('mute').classList.toggle('off', sound.muted); };
