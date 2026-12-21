import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { rng, coast, trail, label, scatter, speckle, compass, cartouche, frame, fmt } from '../../art/svg.js';

/*
 * Luthadel, orientada con el plano oficial de la ciudad: una muralla de
 * contorno irregular con ocho puertas que llevan nombres de metales, el río
 * Channerel que la cruza de norte a sureste, Kredik Shaw al este del río y
 * los distritos (las Madrigueras de Ceniza, la Hilera de los Álamos, los
 * Retorcidos, el Distrito Industrial...). Las coordenadas se escriben en el
 * marco del plano oficial y se convierten con L(); el dibujo es propio.
 */
export const L = (x, y) => [30 + x * 0.94, 8 + y * 0.8];
export const ls = (pts) => pts.map(([x, y]) => L(x, y));

export const WALL = ls([
  [55, 204], [118, 165], [243, 157], [368, 141], [462, 110], [541, 125], [603, 157], [682, 149], [807, 133],
  [886, 172], [948, 266], [956, 376], [948, 470], [933, 549], [901, 627], [870, 674], [807, 690], [745, 705],
  [682, 713], [603, 690], [525, 705], [415, 697], [306, 690], [180, 674], [86, 658], [55, 596], [47, 470], [47, 345],
]);
export const RIVER = ls([[440, -20], [470, 63], [509, 188], [556, 313], [603, 439], [682, 549], [713, 658], [726, 737], [740, 830]]);
export const KREDIK = L(650, 405);
export const FOUNTAIN = L(400, 310);

/* Avenidas principales: de cada puerta hacia el centro. */
export const GATES = [
  ['Puerta de Acero', 219, 150], ['Puerta de Estaño', 666, 150], ['Puerta de Peltre', 905, 215],
  ['Puerta de Zinc', 952, 423], ['Puerta de Latón', 818, 692], ['Puerta de Cobre', 572, 705],
  ['Puerta de Bronce', 313, 692], ['Puerta de Hierro', 50, 389],
];
export const AVENUES = [
  [[219, 150], [300, 230], [400, 310], [520, 360], [650, 405]],
  [[666, 150], [660, 260], [650, 405]],
  [[905, 215], [780, 300], [650, 405]],
  [[952, 423], [800, 430], [650, 405]],
  [[818, 692], [745, 541], [650, 405]],
  [[572, 705], [580, 560], [610, 470], [650, 405]],
  [[313, 692], [415, 494], [470, 420], [560, 400]],
  [[50, 389], [200, 370], [300, 340], [400, 310]],
  [[400, 310], [470, 220], [541, 125]],
  [[118, 165], [219, 282], [306, 455], [384, 564], [415, 697]],
];

const DISTRICTS = [
  ['Madrigueras de Ceniza', 150, 196, -16],
  ['Hilera de los Álamos', 150, 238, -4],
  ['Los Retorcidos', 225, 285, -14],
  ['Distrito Hotelero', 175, 350, 8],
  ['Puerta Vieja', 300, 452, 0],
  ['Distrito Comercial', 380, 570, 16],
  ['Madrigueras de Hollín', 737, 200, 0],
  ['Blockstreet', 870, 340, 0],
  ['Distrito Industrial', 810, 465, -6],
  ['Puentesur', 748, 548, 28],
  ['Brassgate', 840, 636, 0],
];

/* [nombre, x, y, dx, dy, ancla] lugares de los libros */
export const SPOTS = [
  ['Fortaleza Venture', 596, 266, 0, -9, 'middle'],
  ['Fortaleza Lekal', 776, 337, 0, -9, 'middle'],
  ['Fortaleza Erikeller', 580, 517, -7, 4, 'end'],
  ['Tienda de Clubs', 470, 384, -7, 4, 'end'],
  ['Escondite de Camon', 326, 357, 0, 14, 'middle'],
  ['Cantón de la Ortodoxia', 690, 380, 8, 4, 'start'],
  ['Cantón de la Inquisición', 596, 470, -7, 4, 'end'],
  ['Cantón de los Recursos', 721, 486, 8, 4, 'start'],
  ['Cantón de las Finanzas', 431, 455, 7, 4, 'start'],
  ['Mercado skaa', 431, 666, 0, -9, 'middle'],
  ['Guarnición', 243, 219, 0, -8, 'middle'],
  ['Plaza Ahlstrom', 784, 274, 0, -9, 'middle'],
];

/* Kredik Shaw, "la colina de las mil agujas": un racimo de torres afiladas. */
function spires([kx, ky]) {
  const r = rng('agujas');
  const list = [];
  for (let i = 0; i < 30; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 34;
    list.push([kx + Math.cos(a) * d * 1.3, ky + Math.sin(a) * d * 0.6, 12 + r() * 30, 2.5 + r() * 3]);
  }
  list.sort((p, q) => p[1] - q[1]);
  return list.map(([x, y, h, w]) => `<path class="spire" d="M${fmt(x - w)},${fmt(y)} L${fmt(x)},${fmt(y - h)} L${fmt(x + w)},${fmt(y)}Z"/>`).join('');
}

/** Punto dentro del polígono de la muralla (ray casting). */
export function inside(x, y, poly = WALL) {
  let ok = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ok = !ok;
  }
  return ok;
}

export function nearRiver(x, y) {
  for (let i = 0; i < RIVER.length - 1; i++) {
    const [ax, ay] = RIVER[i], [bx, by] = RIVER[i + 1];
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    if (Math.hypot(x - (ax + t * (bx - ax)), y - (ay + t * (by - ay))) < 20) return true;
  }
  return false;
}

/* Alrededor, plantaciones y tierra con ceniza; adentro de la muralla, suelo apisonado y más negro. */
const TERRAIN = {
  key: 'luthadel',
  seed: 'luthadel-terreno',
  snow: 0,
  land: ['M0,0 H1000 V640 H0Z'],
  base: { color: '#51433a', tex: 'grass' },
  zones: [
    { pts: [[0, 0], [1000, 0], [1000, 90], [560, 80], [0, 110]], color: '#5a4936', tex: 'fields' },
    { pts: [[0, 570], [1000, 580], [1000, 640], [0, 640]], color: '#5a4936', tex: 'fields' },
    { pts: WALL, color: '#41362f', tex: 'rock' },
  ],
  sea: { deep: '#100d0e', shelf: '#3a2a26' },
};

function art() {
  const wall = coast(WALL, { seed: 'luth-muro', depth: 2, amount: 0.05 });
  const free = (x, y) =>
    inside(x, y) && !nearRiver(x, y) &&
    Math.hypot((x - KREDIK[0]) / 1.3, y - KREDIK[1]) > 44 &&
    Math.hypot(x - FOUNTAIN[0], y - FOUNTAIN[1]) > 22;
  return [
    ground(TERRAIN),
    scatter('luth-casas', 1700, free, { w: [4, 9], h: [3, 7], rot: 25, box: [60, 90, 940, 590] }),
    AVENUES.map((pts, i) => `<path class="road-major" d="${trail(ls(pts), { seed: `av${i}`, depth: 2, amount: 0.05 })}"/>`).join(''),
    `<path class="river" d="${trail(RIVER, { seed: 'channerel', depth: 2, amount: 0.04 })}"/>`,
    `<path class="road-major" d="M${L(509, 243).map(fmt).join(',')} L${L(620, 243).map(fmt).join(',')}"/>`,
    `<path class="wall" d="${wall}"/>`,
    GATES.map(([, x, y]) => { const [gx, gy] = L(x, y); return `<rect class="bldg-major" x="${fmt(gx - 6)}" y="${fmt(gy - 6)}" width="12" height="12"/>`; }).join(''),
    `<circle class="court" cx="${fmt(FOUNTAIN[0])}" cy="${fmt(FOUNTAIN[1])}" r="18"/><circle class="water" cx="${fmt(FOUNTAIN[0])}" cy="${fmt(FOUNTAIN[1])}" r="6"/>`,
    `<ellipse class="court" cx="${fmt(KREDIK[0])}" cy="${fmt(KREDIK[1])}" rx="56" ry="30"/>`,
    spires(KREDIK),
    SPOTS.map(([n, x, y, dx, dy, a]) => {
      const [px, py] = L(x, y);
      return `<g class="town"><circle class="town-dot" cx="${fmt(px)}" cy="${fmt(py)}" r="2.6"/>${label(px + dx, py + dy, n, { cls: 'lbl lbl-small', size: 9.5, anchor: a })}</g>`;
    }).join(''),
    speckle('luth-ceniza', 900, () => true, { cls: 'ash', r: [0.5, 1.6] }),
    `<ellipse class="mist" cx="300" cy="200" rx="240" ry="60"/><ellipse class="mist" cx="700" cy="460" rx="280" ry="70" style="animation-delay:-6s"/><ellipse class="mist" cx="520" cy="330" rx="320" ry="50" style="animation-delay:-12s"/>`,
    DISTRICTS.map(([n, x, y, rot]) => label(...L(x, y), n, { cls: 'lbl lbl-region', size: 11, spacing: 2, upper: true, rotate: rot })).join(''),
    GATES.map(([n, x, y]) => {
      const [gx, gy] = L(x, y);
      const out = gy < 200 ? [0, -12, 'middle'] : gy > 520 ? [0, 22, 'middle'] : gx < 300 ? [-10, 4, 'end'] : [10, 4, 'start'];
      return label(gx + out[0], gy + out[1], n, { cls: 'lbl lbl-small', size: 10, anchor: out[2] });
    }).join(''),
    label(FOUNTAIN[0], FOUNTAIN[1] + 32, 'Plaza de la Fuente', { cls: 'lbl lbl-town', size: 11 }),
    label(...L(560, 232), 'Puente de la Muralla Vieja', { cls: 'lbl lbl-small', size: 9.5 }),
    label(...L(470, 40), 'Río Channerel', { cls: 'lbl lbl-sea', size: 13, rotate: 68 }),
    compass(945, 585, 26),
    cartouche(150, 40, 'Luthadel', 'Capital del Imperio Final'),
    frame(1000, 640),
  ].join('');
}

export default {
  id: 'luthadel',
  parent: 'scadrial',
  kind: 'ciudad',
  view: 'map',
  name: 'Luthadel',
  lifespan: { to: 'imperio-final' },
  summary:
    'La capital del Imperio Final, ennegrecida por la ceniza. Desde Kredik Shaw gobierna el Lord Legislador; los nobles viven en grandes fortalezas y los skaa, en barrios miserables.',
  facts: [
    'Kredik Shaw: el palacio del Lord Legislador, la colina de las mil agujas',
    'Ocho puertas con nombres de metales: Acero, Estaño, Peltre, Zinc, Latón, Cobre, Bronce y Hierro',
    'Fortalezas de las grandes casas nobles, como la Venture y la Lekal',
    'Los cantones del Ministerio de Acero tienen sus sedes en la ciudad',
    'Atravesada por el río Channerel',
  ],
  books: ['El Imperio Final', 'El Pozo de la Ascensión', 'El Héroe de las Eras'],
  map: {
    width: 1000,
    height: 640,
    maxZoom: 8,
    theme: { ...THEMES.scadrialAshTerrain, land2: '#87705f' },
    art,
    hotspots: [{ place: 'kredik-shaw', x: Math.round(KREDIK[0]), y: Math.round(KREDIK[1] + 12), label: 'Kredik Shaw' }],
    // modelo 3D (js/content/scadrial/3d/luthadel.js): la vista que se abre primero
    scene: { load: () => import('./3d/luthadel.js'), options: {} },
  },
};
