// Les histoires que Lumi raconte. Chaque histoire est une liste de répliques courtes
// (une réplique = un sous-titre = une phrase prononcée).
import { starName, CON_FR, fmt, nearestEvent, NOW_YEAR } from './data.js';

// Étoiles célèbres : ce que leur nom veut dire, puis une ou deux choses à savoir.
export const FAMOUS = {
  'Sirius': {
    name: 'Sirius',
    lines: [
      'Sirius ! C’est l’étoile la plus brillante de tout le ciel nocturne. Son nom vient du grec et veut dire « brûlante ».',
      'Dans l’Égypte ancienne, son retour à l’aube annonçait la crue du Nil. Tout un calendrier tournait autour d’elle.',
      'Et elle n’est pas seule : une minuscule étoile tourne autour d’elle, Sirius B. Une naine blanche, grosse comme la Terre mais aussi lourde que le Soleil.',
    ],
  },
  'Canopus': {
    lines: [
      'Canopus est la deuxième étoile la plus brillante du ciel. On la voit très bien depuis le sud, et depuis le Bénin aussi.',
      'Les sondes spatiales s’en servent comme repère pour savoir dans quel sens elles sont tournées. Une vraie boussole de l’espace.',
    ],
  },
  'Arcturus': {
    lines: [
      'Arcturus, « le gardien de l’ourse ». Elle suit la Grande Ourse dans le ciel, comme si elle la surveillait.',
      'En 1933, on a ouvert l’Exposition universelle de Chicago avec sa lumière, captée par un télescope. Une lumière partie au moment de l’Exposition précédente, quarante ans plus tôt.',
    ],
  },
  'Vega': {
    name: 'Véga',
    lines: [
      'Véga, l’étoile de la Lyre. Il y a environ quatorze mille ans, c’était elle, l’étoile polaire. Et dans douze mille ans, elle le redeviendra.',
      'En 1850, c’est la toute première étoile, après le Soleil, dont on a réussi à prendre une photographie.',
    ],
  },
  'Capella': {
    lines: [
      'Capella, « la petite chèvre » en latin. On croit voir une étoile, mais ce sont en réalité deux couples d’étoiles. Quatre soleils en un seul point lumineux.',
    ],
  },
  'Rigel': {
    lines: [
      'Rigel, « le pied » d’Orion, en arabe. C’est une supergéante bleue, des dizaines de milliers de fois plus lumineuse que le Soleil.',
      'Elle est si brillante qu’on la voit sans peine d’ici, malgré la distance énorme.',
    ],
  },
  'Procyon': {
    lines: [
      'Procyon veut dire « avant le chien ». Elle se lève juste avant Sirius, l’étoile du Grand Chien. Elle l’annonce, en quelque sorte.',
      'Comme Sirius, elle cache une petite naine blanche qui tourne autour d’elle.',
    ],
  },
  'Betelgeuse': {
    name: 'Bételgeuse',
    lines: [
      'Bételgeuse, l’épaule rouge d’Orion. Son nom vient de l’arabe, il désigne la main ou l’épaule d’un géant du ciel.',
      'C’est une supergéante rouge. Si on la mettait à la place du Soleil, elle avalerait Mercure, Vénus, la Terre et même Mars.',
      'Fin 2019, elle a brusquement perdu une grande partie de son éclat. Tout le monde a cru qu’elle allait exploser. C’était en fait un nuage de poussière qu’elle avait craché.',
      'Mais un jour, elle explosera vraiment en supernova. Ce jour-là, on la verra même en plein jour.',
    ],
  },
  'Achernar': {
    lines: [
      'Achernar, « la fin du fleuve » Éridan. Elle tourne sur elle-même si vite qu’elle est complètement aplatie, comme un ballon qu’on écrase.',
    ],
  },
  'Altair': {
    name: 'Altaïr',
    lines: [
      'Altaïr, « l’aigle qui vole ». Elle fait un tour sur elle-même en à peu près neuf heures seulement. Le Soleil, lui, met près d’un mois.',
      'Avec Véga et Deneb, elle forme le grand Triangle de l’été.',
    ],
  },
  'Aldebaran': {
    name: 'Aldébaran',
    lines: [
      'Aldébaran, « le suiveur » en arabe. Elle semble suivre les Pléiades dans le ciel, toute la nuit.',
      'La sonde Pioneer 10, lancée en 1972, file dans sa direction. Elle passera près d’elle dans environ deux millions d’années.',
    ],
  },
  'Antares': {
    lines: [
      'Antarès, « la rivale de Mars ». Elle est si rouge que les anciens la comparaient à la planète Mars.',
      'C’est le cœur du Scorpion, une supergéante rouge, des centaines de fois plus large que le Soleil.',
    ],
  },
  'Spica': {
    lines: [
      'Spica, « l’épi de blé » que tient la Vierge.',
      'Il y a plus de deux mille ans, l’astronome grec Hipparque l’a observée et a découvert que tout le ciel glisse lentement au fil des siècles. On appelle ça la précession.',
    ],
  },
  'Pollux': {
    lines: [
      'Pollux, l’un des deux jumeaux des Gémeaux. C’est une géante orange, et on a trouvé une planète géante qui tourne autour d’elle.',
    ],
  },
  'Castor': {
    lines: [
      'Castor, l’autre jumeau. Elle a l’air d’une seule étoile, mais c’est un système de six étoiles qui tournent les unes autour des autres.',
    ],
  },
  'Fomalhaut': {
    lines: [
      'Fomalhaut, « la bouche du poisson ». Elle est entourée d’un immense anneau de poussière et de glace, que le télescope Hubble a photographié.',
    ],
  },
  'Deneb': {
    lines: [
      'Deneb, « la queue » du Cygne. C’est l’une des étoiles les plus lumineuses qu’on puisse voir à l’œil nu.',
      'Elle est tellement loin que sa distance reste mal connue. Les astronomes hésitent encore.',
    ],
  },
  'Regulus': {
    name: 'Régulus',
    lines: [
      'Régulus, « le petit roi », le cœur du Lion. Elle tourne si vite sur elle-même qu’elle est presque au bord de se déchirer.',
    ],
  },
  'Polaris': {
    name: 'l’étoile Polaire',
    lines: [
      'L’étoile Polaire ! Elle reste presque immobile au-dessus du pôle Nord, pendant que tout le ciel tourne autour d’elle.',
      'Contrairement à ce qu’on croit, ce n’est pas une étoile très brillante. Mais elle a guidé des marins pendant des siècles.',
      'Depuis Cotonou, on la voit tout juste, très basse au-dessus de l’horizon nord.',
    ],
  },
  'Algol': {
    lines: [
      'Algol, « la tête du démon ». Tous les trois jours environ, elle baisse d’éclat pendant quelques heures, puis se rallume.',
      'Ce n’est pas de la magie : une deuxième étoile passe devant elle et la cache en partie. Une éclipse d’étoiles.',
    ],
  },
  'Mira': {
    lines: [
      'Mira, « la merveilleuse ». Pendant quelques mois on la voit bien, puis elle disparaît presque, avant de revenir. Elle respire, sur un cycle de près d’un an.',
    ],
  },
  'Mizar': {
    lines: [
      'Mizar, dans la queue de la Grande Ourse. Juste à côté, il y a une petite étoile, Alcor. Autrefois, savoir les distinguer servait de test pour la vue.',
      'Mizar est aussi la première étoile double découverte avec une lunette, au dix-septième siècle.',
    ],
  },
  'Bellatrix': {
    lines: [
      'Bellatrix, « la guerrière », l’autre épaule d’Orion. Une étoile bleue, très chaude.',
    ],
  },
  'Rigil Kentaurus': {
    name: 'Alpha du Centaure',
    lines: [
      'Alpha du Centaure ! C’est le système d’étoiles le plus proche du Soleil. Deux étoiles presque jumelles du Soleil, plus une troisième, toute petite : Proxima.',
      'Sa lumière met à peine plus de quatre ans à nous arriver. Juste à côté, pour une étoile.',
    ],
  },
  'Toliman': {
    lines: [
      'Toliman, la compagne d’Alpha du Centaure. Les deux étoiles tournent l’une autour de l’autre en un peu moins de quatre-vingts ans.',
    ],
  },
  "Barnard's Star": {
    name: 'l’étoile de Barnard',
    lines: [
      'L’étoile de Barnard. C’est l’étoile qui se déplace le plus vite dans notre ciel. En une vie humaine, on la voit bouger par rapport aux autres.',
    ],
  },
  'Proxima Centauri': {
    name: 'Proxima du Centaure',
    planet: true,
    lines: [
      'Proxima du Centaure, l’étoile la plus proche du Soleil. Une petite naine rouge, trop faible pour être vue à l’œil nu.',
      'En 2016, on a découvert une planète autour d’elle : Proxima b. Un peu plus lourde que la Terre, et à la bonne distance pour que de l’eau puisse rester liquide.',
      'Mais Proxima est colérique. Elle crache de violentes éruptions qui pourraient arracher l’atmosphère de sa planète. Personne ne sait encore si la vie y est possible.',
    ],
  },
  'TRAPPIST-1': {
    planet: true,
    lines: [
      'TRAPPIST-1. Une toute petite étoile rouge, à peine plus grosse que la planète Jupiter. Invisible à l’œil nu.',
      'En 2017, des astronomes, avec une équipe belge de Liège, ont annoncé sept planètes de la taille de la Terre autour d’elle. Sept !',
      'Elles sont toutes plus proches de leur étoile que Mercure ne l’est du Soleil. Et plusieurs sont dans la zone où l’eau pourrait être liquide.',
      'Le télescope James Webb les observe en ce moment pour savoir si elles ont une atmosphère.',
    ],
  },
  'Helvetios': {
    name: '51 Pegasi',
    planet: true,
    lines: [
      '51 Pegasi, qu’on appelle aussi Helvetios. Elle ressemble beaucoup au Soleil.',
      'En 1995, deux astronomes suisses, Michel Mayor et Didier Queloz, ont trouvé une planète autour d’elle. C’était la toute première planète découverte autour d’une étoile comme le Soleil.',
      'Une géante comme Jupiter, qui fait le tour de son étoile en à peine quatre jours. Ils ont reçu le prix Nobel de physique pour ça, en 2019.',
    ],
  },
  'Ran': {
    name: 'Epsilon Eridani',
    planet: true,
    lines: [
      'Epsilon Eridani, qu’on appelle aussi Ran. Une étoile jeune, un peu plus petite que le Soleil.',
      'Une planète géante tourne autour d’elle, entourée de ceintures de poussière, un peu comme notre propre système solaire quand il était jeune.',
    ],
  },
};

// La visite guidée de Lumi
export const TOUR = ['Proxima Centauri', 'Sirius', 'Vega', 'TRAPPIST-1', 'Helvetios', 'Betelgeuse', 'Polaris', 'Rigel'];

const COLOR = ci => ci < 0 ? ['bleue', 'très chaude, bien plus chaude que le Soleil'] : ci < 0.3 ? ['blanche', 'plus chaude que le Soleil']
  : ci < 0.6 ? ['blanc-jaune', 'un peu plus chaude que le Soleil'] : ci < 0.85 ? ['jaune', 'un peu comme notre Soleil']
  : ci < 1.4 ? ['orange', 'un peu plus froide que le Soleil'] : ['rouge', 'bien plus froide que le Soleil'];

export const yearSpoken = y => (y > 0 ? String(y) : `${(-y + 1).toLocaleString('fr-FR')} avant notre ère`);
const clean = s => s.replace(/<[^>]+>/g, '');
const lowerFirst = s => s.charAt(0).toLowerCase() + s.slice(1);

// Ligne « j'étais là » : ce qui se passait sur Terre quand la lumière est partie
export function timeLine(dist) {
  if (dist < 1) return null;
  const y = Math.round(NOW_YEAR - dist);
  const { ev, close } = nearestEvent(y);
  const when = dist > 1500 ? `vers ${yearSpoken(y)}` : `en ${yearSpoken(y)}`;
  if (close) return `La lumière que tu vois est partie ${when}. J’étais là, tu sais. À ce moment-là, sur Terre : ${lowerFirst(clean(ev[1]))}`;
  return `La lumière que tu vois est partie ${when}. Pour te donner une idée, le repère le plus proche sur Terre, c’est ${yearSpoken(ev[0])} : ${lowerFirst(clean(ev[1]))}`;
}

export function storyFor(D, i) {
  const { name } = starName(D, i);
  const raw = D.N[i]?.[0];
  const f = FAMOUS[raw];
  const dist = Math.hypot(D.P[i * 3], D.P[i * 3 + 1], D.P[i * 3 + 2]);
  const con = CON_FR[D.CL[D.K[i]]];
  const lines = [];
  if (f) {
    lines.push(...f.lines);
    lines.push(`Elle est à ${fmt(dist)} années-lumière du Soleil.`);
  } else {
    const [col, temp] = COLOR(D.CI[i]);
    const opener = [`Ça, c’est ${name}`, `Tiens, ${name}`, `Ah, ${name}`][i % 3];
    lines.push(`${opener}${con ? `, dans la constellation ${con}` : ''}. Une étoile ${col}, ${temp}.`);
    lines.push(`Elle est à ${fmt(dist)} années-lumière d’ici.`);
  }
  const t = timeLine(dist);
  if (t) lines.push(t);
  return { name: f?.name || name, lines, planet: !!f?.planet };
}
