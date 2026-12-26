import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { coast, trail, label, regionLabel, seaLabel, scatter, circlePts, compass, cartouche, frame, fmt } from '../../art/svg.js';

/*
 * Elendel, orientada con el plano oficial de la ciudad (El metal perdido):
 * un gran círculo partido en ocho octantes, numerados en el sentido de las
 * agujas del reloj desde el norte. Los separan canales radiales y el río
 * Irongate, que la cruza de este a oeste hasta la bahía Hammondar. En el
 * centro, el Campo del Renacimiento. Las coordenadas se escriben en el marco
 * del plano oficial y se convierten con E(); el dibujo es propio.
 */
export const E = (x, y) => [500 + (x - 604) * 0.82, 320 + (y - 382) * 0.82];
export const es = (pts) => pts.map(([x, y]) => E(x, y));
export const [CX, CY] = E(604, 382);
export const R = 246;
export const HUB = 40;

export const BAY = es([[-40, 250], [120, 262], [230, 292], [292, 330], [300, 372], [270, 410], [292, 460], [250, 520], [180, 560], [120, 640], [80, 800], [-40, 800]]);
export const RIVER = es([[1100, 395], [918, 391], [800, 385], [604, 382], [420, 376], [300, 372]]);
export const CANALS = [-90, -45, 45, 90, 135, -135].map((d) => (d * Math.PI) / 180);
const OCTANTS = ['1.º', '2.º', '3.º', '4.º', '5.º', '6.º', '7.º', '8.º'];

/* [nombre, x, y, dx, dy, ancla] lugares de los libros, en el marco del plano oficial */
export const SPOTS = [
  ['Mansión del Gobernador', 618, 343, 0, -9, 'middle'],
  ['Universidad', 622, 277, -7, 4, 'end'],
  ['Mansión Tekiel', 746, 274, 7, -1, 'start'],
  ['Plaza Lestib', 687, 330, 7, 4, 'start'],
  ['Casa de los Procedimientos', 720, 360, 7, 12, 'start'],
  ['Paseo Hammond', 888, 347, 0, -9, 'middle'],
  ['Eastbridge', 918, 391, 0, 15, 'middle'],
  ['Muelles Mercantes', 312, 358, -8, -6, 'end'],
  ['Mansión Ladrian', 685, 540, 7, 4, 'start'],
  ['La Aldea', 531, 562, -7, 4, 'end'],
  ['Breakouts', 378, 635, 0, 15, 'middle'],
  ['Paseo Demoux', 670, 705, 0, 15, 'middle'],
  ['Paseo Tindwyl', 823, 569, 7, 4, 'start'],
  ['Madion Ways', 673, 159, 7, 18, 'start'],
];

export const RAILS = [
  [[1100, 250], [880, 180], [700, 120], [560, 110], [420, 150], [300, 250], [250, 330]],
  [[1100, 560], [900, 600], [760, 660], [604, 700], [500, 760]],
  [[604, 382], [470, 470], [380, 560], [300, 640]],
];

function along(a, d) {
  return [CX + Math.cos(a) * d, CY + Math.sin(a) * d];
}

export function nearWater(x, y) {
  const a = Math.atan2(y - CY, x - CX);
  const d = Math.hypot(x - CX, y - CY);
  if (Math.abs(y - CY) < 12) return true; // el río
  return CANALS.some((b) => {
    let diff = Math.abs(a - b) % (Math.PI * 2);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    return diff < Math.PI / 2 && diff * d < 9;
  });
}

export function inBay(x, y) {
  let ok = false;
  for (let i = 0, j = BAY.length - 1; i < BAY.length; j = i++) {
    const [xi, yi] = BAY[i], [xj, yj] = BAY[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ok = !ok;
  }
  return ok;
}

const BAY_COAST = coast(BAY, { seed: 'bahia', depth: 3, amount: 0.1 });

/* La ciudad, sobre tierra apisonada; alrededor, los campos fértiles de la Cuenca. */
const TERRAIN = {
  key: 'elendel',
  seed: 'elendel-terreno',
  land: ['M0,0 H1000 V640 H0Z'],
  base: { color: '#56683c', tex: 'fields' },
  zones: [
    { pts: [[0, 0], [260, 0], [200, 160], [0, 200]], color: '#4c653a', tex: 'grass' },
    { pts: circlePts(CX, CY, R + 34, R + 34, 18), color: '#5c594d', tex: 'rock' },
  ],
  sea: { deep: '#0b2740', shelf: '#2b7390' },
  lakes: [{ d: BAY_COAST, color: '#1d5473' }],
};

function art() {
  const buildings = scatter(
    'el-casas',
    1500,
    (x, y) => {
      const d = Math.hypot(x - CX, y - CY);
      return d > HUB + 10 && d < R + 30 && !inBay(x, y) && !nearWater(x, y) && Math.abs(d - R) > 6 && Math.abs(d - 150) > 5;
    },
    { w: [4, 8], h: [3, 7], rot: 35, box: [0, 0, 1000, 640] },
  );
  const canals = CANALS.map((a) => {
    const [x0, y0] = along(a, HUB), [x1, y1] = along(a, R + 70);
    return `<path class="river-thin" d="M${fmt(x0)},${fmt(y0)} L${fmt(x1)},${fmt(y1)}"/>`;
  }).join('');
  const avenues = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
    const a = -Math.PI / 2 + Math.PI / 8 + (i * Math.PI) / 4;
    const [x0, y0] = along(a, HUB), [x1, y1] = along(a, R + 40);
    return `<path class="road" d="M${fmt(x0)},${fmt(y0)} L${fmt(x1)},${fmt(y1)}"/>`;
  }).join('');
  const octants = OCTANTS.map((n, i) => {
    const a = -Math.PI / 2 + Math.PI / 8 + (i * Math.PI) / 4;
    const [x, y] = along(a, 200);
    return regionLabel(x, y + 4, `${n} octante`, { size: 11, spacing: 2 });
  }).join('');
  return [
    ground(TERRAIN),
    buildings,
    `<path class="land-edge" d="${BAY_COAST}"/>`,
    `<path class="river" d="${trail(RIVER, { seed: 'irongate', depth: 2, amount: 0.03 })}"/>`,
    canals,
    avenues,
    `<circle class="road-major" cx="${fmt(CX)}" cy="${fmt(CY)}" r="${R}"/>`,
    `<circle class="road" cx="${fmt(CX)}" cy="${fmt(CY)}" r="150"/>`,
    RAILS.map((pts, i) => {
      const d = trail(es(pts), { seed: `el-riel${i}`, depth: 1, amount: 0.04 });
      return `<path class="rail-bed" d="${d}"/><path class="rail" d="${d}"/>`;
    }).join(''),
    `<circle class="court" cx="${fmt(CX)}" cy="${fmt(CY)}" r="${HUB}"/>`,
    `<circle class="garden" cx="${fmt(CX)}" cy="${fmt(CY)}" r="${HUB - 10}"/>`,
    `<circle class="statue" cx="${fmt(CX - 9)}" cy="${fmt(CY)}" r="4"/><circle class="statue" cx="${fmt(CX + 9)}" cy="${fmt(CY)}" r="4"/>`,
    SPOTS.map(([n, x, y, dx, dy, a]) => {
      const [px, py] = E(x, y);
      return `<g class="town"><circle class="town-dot" cx="${fmt(px)}" cy="${fmt(py)}" r="2.6"/>${label(px + dx, py + dy, n, { cls: 'lbl lbl-small', size: 9.5, anchor: a })}</g>`;
    }).join(''),
    octants,
    label(CX, CY + HUB + 14, 'Campo del Renacimiento', { cls: 'lbl lbl-town', size: 12 }),
    label(...E(850, 410), 'Río Irongate', { cls: 'lbl lbl-sea', size: 11 }),
    seaLabel(...E(120, 470), 'Bahía Hammondar', { size: 13 }),
    compass(945, 585, 26),
    cartouche(150, 40, 'Elendel', 'Capital de la Cuenca'),
    frame(1000, 640),
  ].join('');
}

const base = { width: 1000, height: 640, maxZoom: 8, theme: { ...THEMES.scadrialHarmonyTerrain, land2: '#a08f74' }, art, hotspots: [] };
// modelo 3D: la vista que se abre primero, al atardecer o de noche según la época
const scene = (look) => ({ load: () => import('./3d/elendel.js'), options: { look } });

export default {
  id: 'elendel',
  parent: 'scadrial',
  kind: 'ciudad',
  view: 'map',
  name: 'Elendel',
  lifespan: { from: 'era-2' },
  summary:
    'La gran ciudad de la Cuenca, fundada tras la Catacendre. Una metrópolis de ferrocarriles, canales, luces eléctricas y casas nobles industriales.',
  facts: [
    'Dividida en ocho octantes, separados por canales y por el río Irongate',
    'En el centro, el Campo del Renacimiento, con las estatuas de Vin y Elend, la Guerrera Ascendente y el Último Emperador, y flores todo el año',
    'Al oeste, la bahía Hammondar y los muelles',
    'Centro político y comercial de la Cuenca',
  ],
  books: ['Aleación de ley', 'Sombras de identidad', 'Brazales de duelo', 'El metal perdido'],
  map: { ...base, scene: scene('atardecer') },
  states: [
    {
      from: 'metal-perdido',
      summary:
        'La capital de la Cuenca, años más tarde. La luz eléctrica ya llegó a casi todas las calles y los rascacielos se ven encendidos desde la bahía cuando bajan las brumas.',
      map: { ...base, scene: scene('noche') },
    },
  ],
};
