import * as THREE from 'three';
import { apparentMag, starName, CON_FR, fmt, NOW_YEAR } from './data.js';

// Étoile visible à l'œil nu dont la distance (en années-lumière) colle le mieux à l'âge
export function findBirthStar(D, ageYears) {
  let best = -1, bd = Infinity;
  for (let i = 0; i < D.n; i++) {
    const nm = D.N[i]; if (!nm) continue;
    const x = D.P[i * 3], y = D.P[i * 3 + 1], z = D.P[i * 3 + 2];
    const d = Math.hypot(x, y, z);
    if (d < 1) continue;
    if (apparentMag(D, i, 0, 0, 0) > 6.0) continue;
    // on favorise un peu les étoiles qui ont un vrai nom
    const diff = Math.abs(d - ageYears) - (nm[0] && !/ G\. /.test(nm[0]) ? Math.min(2, 0.3 + ageYears * 0.06) : 0);
    if (diff < bd) { bd = diff; best = i; }
  }
  return best;
}

export async function birthSequence(e, sound, ui, i, birth) {
  const D = e.D;
  const p = new THREE.Vector3(D.P[i * 3], D.P[i * 3 + 1], D.P[i * 3 + 2]);
  const dist = p.length();
  const { name } = starName(D, i);
  const con = CON_FR[D.CL[D.K[i]]] || '';
  const age = (Date.now() - birth.getTime()) / (365.25 * 864e5);
  const exact = Math.abs(dist - age) < 1.2;
  const info = { i, name, con, dist, age, year: Math.round(NOW_YEAR - dist), birthYear: birth.getFullYear(), exact };

  e.cancelAnims();
  e.controls = false;
  e.setFocus(null);
  e.allLines.visible = false;
  e.camera.position.set(0, 0, 0);
  ui.birthTarget(i);

  ui.story(`Tu as ${fmt(age, 1)} ans. Cherchons l’étoile dont la lumière a voyagé aussi longtemps que toi.`);
  if (!await e.wait(2.6)) return;
  if (!await e.turnTo(p, 3)) return;
  ui.story(`<b>${name}</b>${con ? `, dans ${con}` : ''}. Sa lumière qui touche tes yeux ce soir est partie ${exact ? 'l’année de ta naissance' : `vers ${info.year}`}, à ${fmt(dist)} années-lumière d’ici.`);
  if (!await e.wait(4.5)) return;
  ui.story('Allons-y.');
  sound.swell();
  const stop = p.clone().multiplyScalar(1 - Math.max(0.006, 0.04 / dist));
  if (!await e.flyTo(stop, 7, p)) return;
  ui.story(`Te voilà près de ${name}.`);
  // photo pour la carte
  ui.grabShot();
  if (!await e.wait(2.2)) return;
  ui.birthTarget(-1);
  if (!await e.turnTo(new THREE.Vector3(0, 0, 0), 3)) return;
  ui.story(`Ce petit point, c’est le Soleil. Si quelqu’un vivait ici et regardait la Terre ce soir, il la verrait telle qu’elle était le jour de ta naissance.`);
  sound.chime([0, 7, 12, 19], 261.6, 0.35);
  if (!await e.wait(6)) return;
  ui.story('');
  ui.showCard(info);
}

// Carte à partager, 1080 × 1350
export async function drawCard(shot, info) {
  await document.fonts?.ready;
  const W = 1080, H = 1350, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#04050b'; g.fillRect(0, 0, W, H);
  if (shot) {
    const s = Math.max(W / shot.width, H / shot.height);
    const w = shot.width * s, h = shot.height * s;
    g.drawImage(shot, (W - w) / 2, (H - h) / 2 - 120, w, h);
  }
  const grad = g.createLinearGradient(0, H * 0.45, 0, H);
  grad.addColorStop(0, 'rgba(4,5,11,0)'); grad.addColorStop(0.55, 'rgba(4,5,11,.85)'); grad.addColorStop(1, 'rgba(4,5,11,.97)');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);

  const X = 84;
  g.fillStyle = '#ffc766'; g.font = '600 30px "Space Grotesk", sans-serif';
  g.fillText('Lumière en retard', X, 110);

  g.fillStyle = 'rgba(236,233,224,.85)'; g.font = '400 46px Inter, sans-serif';
  g.fillText('La lumière de', X, 870);
  g.fillStyle = '#fff';
  let size = 128; g.font = `700 ${size}px "Space Grotesk", sans-serif`;
  while (g.measureText(info.name).width > W - 2 * X && size > 60) { size -= 6; g.font = `700 ${size}px "Space Grotesk", sans-serif`; }
  g.fillText(info.name, X, 870 + size + 10);
  g.fillStyle = 'rgba(236,233,224,.92)'; g.font = '400 46px Inter, sans-serif';
  const y3 = 870 + size + 90;
  g.fillText(info.exact ? 'est partie l’année de ma naissance.' : `est partie vers ${info.year}.`, X, y3);
  g.fillStyle = 'rgba(236,233,224,.55)'; g.font = '400 32px Inter, sans-serif';
  g.fillText(`${fmt(info.dist)} années-lumière${info.con ? ' · ' + info.con : ''}`, X, y3 + 64);

  g.fillStyle = '#ffc766'; g.font = '500 30px Inter, sans-serif';
  g.fillText(`Trouve la tienne → ${location.host}`, X, H - 70);
  return c;
}
