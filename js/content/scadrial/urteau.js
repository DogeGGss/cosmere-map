import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { rng, circlePts, label, regionLabel, speckle, nearPath, compass, cartouche, frame, fmt } from '../../art/svg.js';
import { spread, houses, ASH_ROOFS } from '../../art/city.js';
import { district, rooftops, trenches, footbridges, crowd, lamps, along, polygon, fortress, ministry, brush } from '../../art/barrios.js';

/*
 * Urteau. De los libros: los canales anchos, secos desde hace un siglo, que
 * se usan como calles hundidas; la fosa del mercado; los Harrows, el barrio
 * pobre y hundido; las Calles Blancas; la Plaza Vieja; el acueducto de Lord
 * Fedre; el Cantón de la Inquisición; la vieja fortaleza de la Casa Venture;
 * y ninguna muralla (el Lord Legislador las prohibía fuera de Luthadel). El
 * trazado es una interpretación propia.
 */
// Los canales, por tramos: los barrios se apoyan en los mismos puntos.
const WEST = [[-20, 352], [70, 330], [140, 334], [205, 318]];
const NORTH = [[205, 318], [262, 296], [330, 262], [388, 246], [450, 222], [520, 210], [590, 214], [655, 220], [715, 238], [768, 268], [815, 292]];
const EAST = [[815, 292], [862, 284], [905, 273], [960, 280], [1020, 262]];
const SOUTH_W = [[205, 318], [230, 360], [270, 392], [325, 414], [385, 426]];
const SOUTH_E = [[655, 426], [715, 406], [770, 372], [800, 336], [815, 292]];
const HARROWS = [[385, 426], [345, 462], [300, 500], [262, 536], [238, 566], [214, 610], [205, 660]];
const NW = [[450, 222], [468, 176], [462, 130], [440, 84], [446, 30], [430, -20]];
const NE = [[715, 238], [742, 190], [738, 150], [708, 108], [704, 60], [728, -20]];
const SE = [[655, 426], [652, 470], [664, 514], [688, 556], [684, 610], [700, 660]];
const EE = [[770, 372], [815, 404], [860, 432], [920, 470], [1020, 520]];
const CANALS = [WEST, NORTH, EAST, SOUTH_W, SOUTH_E, NW, NE, SE, EE];
const PIT = [[385, 412], [430, 398], [500, 404], [560, 396], [620, 402], [662, 414], [668, 440], [630, 462], [560, 458], [500, 470], [430, 464], [388, 446]];

const KEEP = { x: 600, y: 132 }, CANTON = { x: 625, y: 292 }, SQUARE = { x: 440, y: 322 };
const back = (l) => [...l].reverse();

const WOOD = ['#8a6a4f', '#7a5f4b', '#9a7a58', '#6f5a4c', '#8a6a4f', '#7d6c62', '#935f45'];
const WHITE = ['#ab9d8b', '#9c8e7e', '#b5a792', '#928577', '#8c735d', '#ab9d8b'];
const POOR = ['#5d4a3c', '#6b5543', '#54453b', '#74593f', '#4d4038'];
const OLD = ['#8f7561', '#a08468', '#7d6656', '#86807b', '#97694d', '#8f7561'];

const DISTRICTS = [
  // la isla del centro, entre los dos brazos del canal
  [[...NORTH, ...back(SOUTH_E).slice(1), [620, 402], [560, 396], [500, 404], [430, 398], ...back(SOUTH_W).slice(0, -1)], { roofs: OLD, block: 760, lot: 84, streets: [10, 6, 3.4] }],
  [[...NORTH.slice(0, 5), ...NW.slice(1, 4), [352, 92], [270, 140], [222, 205], [196, 262]], { roofs: WOOD, block: 640, lot: 70, streets: [9, 5.5, 3.2] }],
  // Calles Blancas
  [[...NW.slice(0, 4), [520, 66], [620, 60], ...back(NE).slice(1), ...back(NORTH).slice(3, 6)], { roofs: WHITE, block: 900, lot: 120, streets: [11, 7, 4.5], height: [3, 5.5] }],
  [[...NE.slice(0, 5), [775, 84], [848, 130], [893, 200], [905, 273], [862, 284], [815, 292], [768, 268]], { roofs: WOOD, block: 620, lot: 72 }],
  [[...EAST.slice(0, 3), [914, 345], [892, 400], [860, 432], [815, 404], [770, 372], [800, 336]], { roofs: WOOD, block: 560, lot: 62 }],
  [[...SE.slice(0, 4), [742, 552], [812, 510], [860, 432], [815, 404], [770, 372], [715, 406]], { roofs: WOOD, block: 560, lot: 64 }],
  [[[388, 446], [430, 464], [500, 470], [560, 458], [630, 462], [655, 452], ...SE.slice(1, 4), [600, 588], [490, 596], [370, 588], [238, 566], ...back(HARROWS).slice(3, 6)], { roofs: OLD, block: 600, lot: 66, streets: [9, 5.5, 3.2] }],
  // Harrows
  [[...SOUTH_W, ...HARROWS.slice(1, 5), [176, 536], [118, 474], [96, 402], [140, 334]], { roofs: POOR, block: 330, lot: 34, streets: [4, 3, 2.2], height: [1.4, 3], empty: 0.09 }],
];

const TERRAIN = {
  key: 'urteau',
  seed: 'urteau-terreno',
  snow: 0,
  land: ['M0,0 H1000 V640 H0Z'],
  base: { color: '#5b4a3a', tex: 'grass' },
  zones: [
    { pts: [[0, 0], [330, 0], [240, 120], [170, 230], [0, 300]], color: '#5f4b32', tex: 'fields' },
    { pts: [[0, 380], [80, 400], [130, 520], [190, 640], [0, 640]], color: '#5a4732', tex: 'fields' },
    { pts: [[740, 590], [860, 480], [1000, 420], [1000, 640], [720, 640]], color: '#5f4b32', tex: 'fields' },
    { pts: [[800, 0], [1000, 0], [1000, 210], [930, 180], [860, 80]], color: '#4b4039', tex: 'rock' },
    { pts: circlePts(505, 335, 425, 285, 14), color: '#4d4036', tex: 'grass' },
  ],
  relief: [
    { blob: [925, 70, 95, 58], height: 0.95 }, { chain: [[790, -10], [860, 20], [960, 150], [1010, 190]], width: 46, height: 0.6 },
    { blob: [60, 330, 60, 34], height: 0.25 }, { blob: [560, 630, 130, 26], height: 0.3 },
  ],
  sea: { deep: '#100d0e', shelf: '#3a2a26' },
};

const inPoly = (x, y, p) => {
  let odd = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) odd = !odd;
  }
  return odd;
};

/** La fosa del mercado: una hondonada con puestos de lona, gente y escaleras. */
function market() {
  const r = rng('urteau-puestos');
  const inside = (x, y, m = 0) => [[m, 0], [-m, 0], [0, m], [0, -m - 7]].every(([dx, dy]) => inPoly(x + dx, y + dy, PIT));
  let shade = '';
  const cloth = ['', '', '', ''], folds = ['', '', '', ''];
  const people = [];
  for (let y = 404; y < 468; y += 10.5) {
    for (let x = 392; x < 664; x += 11.5) {
      const px = x + (r() - 0.5) * 4, py = y + (r() - 0.5) * 2.5;
      if (!inside(px, py, 6)) continue;
      people.push([px + 5, py + 6], [px, py + 6], [px - 5, py + 5]);
      if (r() < 0.2) continue;
      const k = Math.floor(r() * 4), w = 6.5 + r() * 2.5, h = 5 + r() * 1.5;
      shade += `M${fmt(px - w / 2 + 1.5)},${fmt(py - h / 2 + 3)}h${fmt(w)}v${fmt(h)}h${fmt(-w)}Z`;
      cloth[k] += `M${fmt(px - w / 2)},${fmt(py - h / 2)}h${fmt(w)}v${fmt(h)}h${fmt(-w)}Z`;
      folds[k] += `M${fmt(px - w / 2)},${fmt(py)}h${fmt(w)}v${fmt(h / 2)}h${fmt(-w)}Z`;
    }
  }
  const stairs = [[455, 399], [590, 397], [470, 468], [600, 463]]
    .map(([x, y]) => [0, 2.2, 4.4, 6.6].map((d) => `M${x - 5},${y + d}h10`).join('')).join('');
  return (
    `<path d="${polygon(PIT)}" fill="#2a1f19" stroke="#0a0706" stroke-opacity="0.5" stroke-width="9" stroke-linejoin="round"/>` +
    `<path d="${polygon(PIT)}" fill="#33261e" stroke="#9a846d" stroke-width="3" stroke-linejoin="round"/>` +
    `<path d="${polygon(PIT.map(([x, y]) => [526 + (x - 526) * 0.985, y < 432 ? y + 8 : y - 1.5]))}" fill="#8b7156"/>` +
    `<path d="${shade}" fill="#0a0706" opacity="0.5"/>` +
    ['#b9583a', '#c79a4c', '#77808a', '#a98a68'].map((c, i) => `<path d="${cloth[i]}" fill="${c}"/><path d="${folds[i]}" fill="#000" opacity="0.24"/>`).join('') +
    `<path d="${stairs}" stroke="#c4ab8c" stroke-width="1.3"/>` + crowd('urt-mercado', people, 4)
  );
}

/** El acueducto: una canaleta de piedra sobre arcos, cortada antes de llegar a la isla. */
function aqueduct() {
  const line = [[850, -20], [800, 62], [758, 118], [706, 176], [672, 206]];
  const d = `M${line.map((p) => p.join(',')).join('L')}`;
  const piers = along(line, 15, 6).map(([x, y]) => `M${fmt(x)},${fmt(y + 1)}v13`).join('');
  return (
    `<path d="${d}" transform="translate(9 17)" fill="none" stroke="#0a0706" stroke-opacity="0.42" stroke-width="7"/>` +
    `<path d="${piers}" stroke="#241a15" stroke-width="6.4"/><path d="${piers}" stroke="#7a6d60" stroke-width="4.6"/>` +
    `<path d="${d}" fill="none" stroke="#241a15" stroke-width="9"/><path d="${d}" fill="none" stroke="#b6a693" stroke-width="7"/><path d="${d}" fill="none" stroke="#4b4039" stroke-width="2.6"/>` +
    [[664, 214, 3], [657, 211, 2.2], [668, 222, 2.4], [660, 221, 1.8]].map(([x, y, s]) => `<rect x="${x - s}" y="${y - s}" width="${s * 2}" height="${s * 1.7}" fill="#b6a693" stroke="#241a15" stroke-width="0.7" transform="rotate(${x % 40} ${x} ${y})"/>`).join('')
  );
}

/** La ciudad entera: se guarda pintada en la imagen del terreno. */
function city() {
  const r = rng('urteau');
  const wide = 19;
  const free = (x, y) =>
    !(Math.abs(x - KEEP.x) < 45 && Math.abs(y - KEEP.y) < 41) && !(Math.abs(x - CANTON.x) < 38 && Math.abs(y - CANTON.y) < 35) &&
    Math.hypot((x - SQUARE.x) / 1.35, y - SQUARE.y) > 21;
  const lots = DISTRICTS.flatMap(([poly, o], i) => district(`urt-barrio${i}`, poly, { margin: wide / 2 + 3.5, along: [...CANALS, HARROWS, [...PIT, PIT[0]]].map((pts) => ({ pts })), free, ...o }));
  const inCity = (x, y) => DISTRICTS.some(([p]) => inPoly(x, y, p));
  const walkers = [...CANALS, HARROWS].flatMap((c) => along(c, 5).filter(([x, y]) => Math.hypot((x - 510) / 420, (y - 335) / 270) < 1 && r() < 0.6));
  const lights = lots.filter(() => r() < 0.045).map(({ p, h }) => [p[0][0], p[0][1] + h]);
  // caseríos sueltos: sin muralla, la ciudad se deshilacha en el campo
  const outskirts = spread('urt-afueras', 130, (x, y) => {
    const d = Math.hypot((x - 505) / 420, (y - 335) / 285);
    return d < 1.06 && !inCity(x, y) && !DISTRICTS.some(([p]) => p.some(([a, b]) => Math.hypot(a - x, b - y) < 9)) && ![...CANALS, HARROWS].some((c) => nearPath(x, y, c, 17));
  }, { streets: [...CANALS, HARROWS], w: [6, 11], h: [5, 7], box: [60, 30, 960, 620] });
  const wood = [];
  while (wood.length < 46) {
    const x = r() * 1000, y = r() * 640;
    if (!inCity(x, y) && Math.hypot((x - 505) / 440, (y - 335) / 300) > 1 && ![...CANALS, HARROWS].some((c) => nearPath(x, y, c, 22))) wood.push([x, y, 3 + r() * 8]);
  }
  return [
    brush('urt-matas', wood),
    DISTRICTS.map(([p], i) => `<path d="${polygon(p)}" fill="${i === 2 ? '#7d6e5e' : i === 7 ? '#43352a' : '#5f4e3f'}"/>`).join(''),
    trenches(CANALS, wide), trenches([HARROWS], 25, { depth: 9, bed: '#5e4b3b', worn: '#6f5945' }),
    houses('urt-techos', outskirts, ASH_ROOFS),
    rooftops(lots),
    market(),
    crowd('urt-gente', walkers, 5),
    footbridges('urt-puentes', CANALS, wide, { every: 62, inside: (x, y) => Math.hypot((x - 510) / 400, (y - 335) / 255) < 1 }),
    footbridges('urt-puentes-h', [HARROWS.slice(0, 5)], 25, { every: 40 }),
    // Plaza Vieja, con su fuente seca
    `<ellipse cx="${SQUARE.x}" cy="${SQUARE.y}" rx="25" ry="18" fill="#8b7660" stroke="#241a15" stroke-width="0.8"/><ellipse cx="${SQUARE.x}" cy="${SQUARE.y}" rx="17" ry="12" fill="none" stroke="#b79f82" stroke-opacity="0.5"/><circle cx="${SQUARE.x}" cy="${SQUARE.y}" r="4.5" fill="#b6a693" stroke="#241a15"/><circle cx="${SQUARE.x}" cy="${SQUARE.y}" r="2.4" fill="#33261e"/>`,
    crowd('urt-plaza', Array.from({ length: 34 }, () => [SQUARE.x, SQUARE.y]), 13),
    ministry(CANTON.x, CANTON.y),
    fortress(KEEP.x, KEEP.y),
    aqueduct(),
    lamps(lights),
    `<g fill="#0c0706" opacity="0.55">${speckle('urt-ceniza', 420, () => true, { cls: 'ash', r: [0.4, 1.2] })}</g>`,
  ].join('');
}

function art() {
  return [
    ground({ ...TERRAIN, over: city }),
    `<ellipse class="mist" cx="280" cy="170" rx="230" ry="46"/><ellipse class="mist" cx="720" cy="500" rx="260" ry="50" style="animation-delay:-8s"/>`,
    label(526, 487, 'Fosa del mercado', { cls: 'lbl lbl-town', size: 14 }),
    label(KEEP.x, KEEP.y + 50, 'Fortaleza Venture', { cls: 'lbl lbl-town', size: 13 }),
    label(CANTON.x, CANTON.y + 45, 'Cantón de la Inquisición', { cls: 'lbl lbl-town', size: 13 }),
    label(SQUARE.x, SQUARE.y + 34, 'Plaza Vieja', { cls: 'lbl lbl-town', size: 13 }),
    label(858, 42, 'Acueducto de Lord Fedre', { cls: 'lbl lbl-town', size: 12, anchor: 'start' }),
    regionLabel(560, 48, 'Calles Blancas', { size: 11, spacing: 3 }),
    regionLabel(196, 452, 'Harrows', { size: 13, spacing: 4 }),
    label(62, 316, 'Canal seco', { cls: 'lbl lbl-small', size: 12, rotate: -8 }),
    label(950, 302, 'Canal seco', { cls: 'lbl lbl-small', size: 12, rotate: -5 }),
    label(110, 170, 'Plantaciones', { cls: 'lbl lbl-small', size: 12 }),
    label(845, 560, 'Plantaciones', { cls: 'lbl lbl-small', size: 12 }),
    label(470, 624, 'Los canales vacíos hacen de calles · trazado orientativo', { cls: 'lbl lbl-note', size: 12 }),
    compass(945, 585, 26),
    cartouche(150, 40, 'Urteau', 'La ciudad de los canales secos'),
    frame(1000, 640),
  ].join('');
}

export default {
  id: 'urteau',
  parent: 'scadrial',
  kind: 'ciudad',
  view: 'map',
  name: 'Urteau',
  lifespan: { to: 'imperio-final' },
  summary:
    'La ciudad más grande del Dominio Norte, al noreste de Luthadel. Sus canales se secaron hace un siglo y la gente los usa como calles hundidas entre las casas.',
  facts: [
    'Hogar ancestral de la Casa Venture',
    'Los canales secos, con paredes de unos tres metros, son las calles principales',
    'La fosa del mercado y los Harrows, el barrio pobre, están en las partes más hundidas',
    'Sin murallas: el Lord Legislador las prohibía fuera de Luthadel',
    'Aparece sobre todo en El Héroe de las Eras',
  ],
  books: ['El Héroe de las Eras'],
  map: { width: 1000, height: 640, maxZoom: 6, theme: { ...THEMES.scadrialAshTerrain, land2: '#8a7362' }, art, hotspots: [] },
};
