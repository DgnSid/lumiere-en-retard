// Chargement du catalogue d'étoiles (HYG v4.1) et utilitaires

export const LY_PER_PC = 3.26156;
export const NOW_YEAR = new Date().getFullYear();

export async function loadStars(onProgress) {
  // le catalogue est découpé en morceaux (public/stars/) puis recollé ici
  const meta = await (await fetch('/stars/index.json')).json();
  let got = 0;
  const parts = await Promise.all(Array.from({ length: meta.parts }, async (_, k) => {
    const r = await fetch(`/stars/part-${String(k).padStart(2, '0')}.txt`);
    if (!r.ok) throw new Error('catalogue introuvable');
    const t = await r.text();
    got += t.length; onProgress?.(got);
    return t;
  }));
  const text = parts.join('');
  const raw = JSON.parse(text);
  addExtras(raw);
  const n = raw.M.length;
  const D = {
    n,
    P: new Float32Array(raw.P),      // positions (années-lumière), axe Y = pôle nord céleste
    AM: new Float32Array(raw.M),     // magnitude absolue
    CI: raw.C,                        // indice de couleur B-V
    K: raw.K, CL: raw.CL,             // constellation de chaque étoile
    N: raw.N, H: raw.H,               // noms, numéros Hipparcos
    S: raw.S, CM: raw.CM,             // segments des constellations
  };
  D.cons = {};
  for (const [ab, s0, s1] of D.CM) {
    if (s1 <= s0) continue;
    const segs = D.S.slice(s0, s1);
    D.cons[ab] = { ab, segs, stars: [...new Set(segs)] };
  }
  return D;
}

// Étoiles absentes du catalogue (trop faibles à l'œil nu) mais célèbres pour leurs planètes
function addExtras(raw) {
  const extra = [
    // TRAPPIST-1 : AD 346,62°, Déc −5,04°, 12,47 pc, magnitude V ≈ 18,8
    { name: 'TRAPPIST-1', ra: 346.622, dec: -5.0414, pc: 12.47, absmag: 18.3, ci: 2.0, con: 'Aqr' },
  ];
  for (const s of extra) {
    const a = s.ra * Math.PI / 180, d = s.dec * Math.PI / 180, r = s.pc * LY_PER_PC;
    const x = r * Math.cos(d) * Math.cos(a), y = r * Math.cos(d) * Math.sin(a), z = r * Math.sin(d);
    const i = raw.M.length;
    raw.P.push(+x.toFixed(2), +z.toFixed(2), +(-y).toFixed(2));
    raw.M.push(s.absmag); raw.C.push(s.ci); raw.K.push(raw.CL.indexOf(s.con)); raw.H.push(0);
    raw.N[i] = [s.name, ''];
  }
}

export function starPos(D, i, v) {
  return v.set(D.P[i * 3], D.P[i * 3 + 1], D.P[i * 3 + 2]);
}

export function apparentMag(D, i, x, y, z) {
  const d = Math.hypot(D.P[i * 3] - x, D.P[i * 3 + 1] - y, D.P[i * 3 + 2] - z);
  return D.AM[i] + 5 * (Math.log10(Math.max(d, 1e-4) / LY_PER_PC) - 1);
}

// « 82 Eri » → « 82 Eridani », « α Cen » → « α Centauri »
const GEN = {And:"Andromedae",Ant:"Antliae",Aps:"Apodis",Aqr:"Aquarii",Aql:"Aquilae",Ara:"Arae",Ari:"Arietis",Aur:"Aurigae",Boo:"Bootis",Cae:"Caeli",Cam:"Camelopardalis",Cnc:"Cancri",CVn:"Canum Venaticorum",CMa:"Canis Majoris",CMi:"Canis Minoris",Cap:"Capricorni",Car:"Carinae",Cas:"Cassiopeiae",Cen:"Centauri",Cep:"Cephei",Cet:"Ceti",Cha:"Chamaeleontis",Cir:"Circini",Col:"Columbae",Com:"Comae Berenices",CrA:"Coronae Australis",CrB:"Coronae Borealis",Crv:"Corvi",Crt:"Crateris",Cru:"Crucis",Cyg:"Cygni",Del:"Delphini",Dor:"Doradus",Dra:"Draconis",Equ:"Equulei",Eri:"Eridani",For:"Fornacis",Gem:"Geminorum",Gru:"Gruis",Her:"Herculis",Hor:"Horologii",Hya:"Hydrae",Hyi:"Hydri",Ind:"Indi",Lac:"Lacertae",Leo:"Leonis",LMi:"Leonis Minoris",Lep:"Leporis",Lib:"Librae",Lup:"Lupi",Lyn:"Lyncis",Lyr:"Lyrae",Men:"Mensae",Mic:"Microscopii",Mon:"Monocerotis",Mus:"Muscae",Nor:"Normae",Oct:"Octantis",Oph:"Ophiuchi",Ori:"Orionis",Pav:"Pavonis",Peg:"Pegasi",Per:"Persei",Phe:"Phoenicis",Pic:"Pictoris",Psc:"Piscium",PsA:"Piscis Austrini",Pup:"Puppis",Pyx:"Pyxidis",Ret:"Reticuli",Sge:"Sagittae",Sgr:"Sagittarii",Sco:"Scorpii",Scl:"Sculptoris",Sct:"Scuti",Ser:"Serpentis",Sex:"Sextantis",Tau:"Tauri",Tel:"Telescopii",Tri:"Trianguli",TrA:"Trianguli Australis",Tuc:"Tucanae",UMa:"Ursae Majoris",UMi:"Ursae Minoris",Vel:"Velorum",Vir:"Virginis",Vol:"Volantis",Vul:"Vulpeculae"};
function pretty(alt) {
  const m = alt.match(/^(.*?)\s+([A-Za-z]{3})$/);
  if (!m || !GEN[m[2]]) return alt;
  const head = m[1].replace(/\s*G\.$/, '').trim();
  return `${head} ${GEN[m[2]]}`;
}

export function starName(D, i) {
  const n = D.N[i], hip = D.H[i];
  if (n && n[0]) return { name: / G\. /.test(n[0]) ? pretty(n[0]) : n[0], alt: n[1] ? pretty(n[1]) : '' };
  if (n && n[1]) return { name: pretty(n[1]), alt: hip ? `HIP ${hip}` : '' };
  return { name: hip ? `HIP ${hip}` : 'Étoile sans nom', alt: '' };
}

export function bvToRgb(bv) {
  bv = Math.max(-0.4, Math.min(2.0, bv ?? 0.6));
  const t = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)) / 100;
  let r, g, b;
  if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; }
  else { r = 329.7 * Math.pow(t - 60, -0.1332); g = 288.12 * Math.pow(t - 60, -0.0755); b = 255; }
  const c = v => Math.max(0, Math.min(255, v)) / 255;
  return [c(r), c(g), c(b)];
}

export const fmt = (n, d) => n.toLocaleString('fr-FR', { maximumFractionDigits: d ?? (n < 10 ? 1 : 0) });
export const yearStr = y => (y > 0 ? String(y) : `${(-y + 1).toLocaleString('fr-FR')} av. J.-C.`);

export const CON_FR = {And:"Andromède",Ant:"Machine pneumatique",Aps:"Oiseau de paradis",Aqr:"Verseau",Aql:"Aigle",Ara:"Autel",Ari:"Bélier",Aur:"Cocher",Boo:"Bouvier",Cae:"Burin",Cam:"Girafe",Cnc:"Cancer",CVn:"Chiens de chasse",CMa:"Grand Chien",CMi:"Petit Chien",Cap:"Capricorne",Car:"Carène",Cas:"Cassiopée",Cen:"Centaure",Cep:"Céphée",Cet:"Baleine",Cha:"Caméléon",Cir:"Compas",Col:"Colombe",Com:"Chevelure de Bérénice",CrA:"Couronne australe",CrB:"Couronne boréale",Crv:"Corbeau",Crt:"Coupe",Cru:"Croix du Sud",Cyg:"Cygne",Del:"Dauphin",Dor:"Dorade",Dra:"Dragon",Equ:"Petit Cheval",Eri:"Éridan",For:"Fourneau",Gem:"Gémeaux",Gru:"Grue",Her:"Hercule",Hor:"Horloge",Hya:"Hydre",Hyi:"Hydre mâle",Ind:"Indien",Lac:"Lézard",Leo:"Lion",LMi:"Petit Lion",Lep:"Lièvre",Lib:"Balance",Lup:"Loup",Lyn:"Lynx",Lyr:"Lyre",Men:"Table",Mic:"Microscope",Mon:"Licorne",Mus:"Mouche",Nor:"Règle",Oct:"Octant",Oph:"Ophiuchus",Ori:"Orion",Pav:"Paon",Peg:"Pégase",Per:"Persée",Phe:"Phénix",Pic:"Peintre",Psc:"Poissons",PsA:"Poisson austral",Pup:"Poupe",Pyx:"Boussole",Ret:"Réticule",Sge:"Flèche",Sgr:"Sagittaire",Sco:"Scorpion",Scl:"Sculpteur",Sct:"Écu de Sobieski",Ser:"Serpent",Sex:"Sextant",Tau:"Taureau",Tel:"Télescope",Tri:"Triangle",TrA:"Triangle austral",Tuc:"Toucan",UMa:"Grande Ourse",UMi:"Petite Ourse",Vel:"Voiles",Vir:"Vierge",Vol:"Poisson volant",Vul:"Petit Renard"};

// [année, texte] — année négative = avant J.-C.
export const EVENTS = [
  [-300000,"Les premiers <i>Homo sapiens</i> connus vivent au Maroc (Jebel Irhoud)."],
  [-100000,"Nos ancêtres vivent encore presque tous en Afrique."],
  [-45000,"Les plus anciennes peintures rupestres connues sont réalisées (Sulawesi)."],
  [-20000,"Plein cœur de la dernière ère glaciaire : la mer est 120 m plus bas qu'aujourd'hui."],
  [-9500,"Construction de Göbekli Tepe, l'un des plus vieux sanctuaires du monde."],
  [-7000,"Le Sahara est vert : lacs, girafes et hippopotames."],
  [-3200,"Invention de l'écriture à Sumer."],
  [-3000,"Début de la construction de Stonehenge."],
  [-2560,"Achèvement de la Grande Pyramide de Gizeh."],
  [-1754,"Hammurabi fait graver son code de lois à Babylone."],
  [-1323,"Mort du pharaon Toutânkhamon."],
  [-776,"Premiers Jeux olympiques antiques."],
  [-331,"Alexandre le Grand fonde Alexandrie."],
  [-221,"Qin Shi Huang unifie la Chine."],
  [-44,"Assassinat de Jules César."],
  [79,"Le Vésuve ensevelit Pompéi."],
  [476,"Chute de l'Empire romain d'Occident."],
  [800,"Charlemagne est couronné empereur."],
  [1000,"Des Vikings atteignent l'Amérique du Nord."],
  [1054,"Des astronomes chinois voient exploser la supernova qui deviendra la nébuleuse du Crabe."],
  [1235,"Soundiata Keïta fonde l'empire du Mali."],
  [1324,"Mansa Moussa fait son célèbre pèlerinage chargé d'or jusqu'à La Mecque."],
  [1450,"Gutenberg met au point l'imprimerie à caractères mobiles."],
  [1492,"Christophe Colomb atteint les Caraïbes."],
  [1543,"Copernic publie que la Terre tourne autour du Soleil."],
  [1609,"Galilée pointe une lunette vers le ciel."],
  [1645,"Règne de Houégbadja, vers le début du royaume du Danxomè (Abomey)."],
  [1687,"Newton publie les <i>Principia</i> et la loi de la gravitation."],
  [1727,"Le roi Agaja du Danxomè prend Ouidah."],
  [1769,"James Watt brevette sa machine à vapeur."],
  [1789,"Révolution française."],
  [1804,"Haïti proclame son indépendance."],
  [1818,"Ghézo devient roi d'Abomey."],
  [1848,"Abolition de l'esclavage dans les colonies françaises."],
  [1859,"Darwin publie <i>L'Origine des espèces</i>."],
  [1876,"Graham Bell fait breveter le téléphone."],
  [1894,"Le roi Béhanzin se rend aux troupes françaises."],
  [1903,"Premier vol motorisé des frères Wright."],
  [1914,"Début de la Première Guerre mondiale."],
  [1928,"Fleming découvre la pénicilline."],
  [1945,"Fin de la Seconde Guerre mondiale."],
  [1957,"Spoutnik, premier satellite artificiel."],
  [1960,"Le Dahomey devient indépendant."],
  [1969,"Des humains marchent sur la Lune."],
  [1975,"Le Dahomey prend le nom de Bénin."],
  [1990,"Conférence nationale des forces vives au Bénin."],
  [1991,"Le Web s'ouvre au public."],
  [2007,"Sortie du premier iPhone."],
  [2012,"Le rover Curiosity se pose sur Mars."],
  [2020,"Pandémie de Covid-19."],
  [2022,"Premières images du télescope spatial James Webb."],
];

export function nearestEvent(year) {
  let best = EVENTS[0], bd = Infinity;
  for (const e of EVENTS) { const d = Math.abs(e[0] - year); if (d < bd) { bd = d; best = e; } }
  return { ev: best, close: bd <= Math.max(4, Math.abs(NOW_YEAR - year) * 0.12) };
}
