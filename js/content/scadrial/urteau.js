import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { rng, trail, circlePts, label, speckle, nearPath, compass, cartouche, frame, fmt } from '../../art/svg.js';
import { ASH_ROOFS, houses, spread, block, tower } from '../../art/city.js';

/*
 * Urteau. De los libros: los canales anchos, secos desde hace un siglo, que
 * se usan como calles hundidas; el mercado en una de esas fosas; el Cantón de
 * la Inquisición; la vieja fortaleza de la Casa Venture; y ninguna muralla
 * (el Lord Legislador las prohibía fuera de Luthadel). El trazado exacto es
 * una interpretación propia.
 */
const PIT = { x: 500, y: 335, w: 118, h: 62 };
const CANALS = [
  [[-20, 372], [130, 356], [270, 362], [390, 338], [500, 335], [630, 330], [760, 300], [880, 306], [1020, 276]],
  [[500, 335], [494, 250], [520, 170], [506, 90], [530, -20]],
  [[500, 335], [512, 430], [490, 510], [512, 580], [500, 660]],
  [[270, 362], [262, 270], [330, 190], [420, 160], [520, 170], [640, 178], [730, 220], [760, 300]],
  [[270, 362], [280, 450], [360, 512], [490, 510], [620, 504], [716, 440], [760, 300]],
];
const LANES = [
  [[180, 220], [360, 270], [500, 250], [650, 250], [820, 200]],
  [[170, 470], [330, 420], [512, 430], [660, 400], [850, 430]],
  [[330, 190], [390, 338], [360, 512]],
  [[640, 178], [630, 330], [620, 504]],
];
const KEEP = { x: 690, y: 262 };
const CANTON = { x: 412, y: 222 };

const TERRAIN = {
  key: 'urteau',
  seed: 'urteau-terreno',
  snow: 0,
  land: ['M0,0 H1000 V640 H0Z'],
  base: { color: '#54463b', tex: 'grass' },
  zones: [
    { pts: [[0, 0], [300, 0], [190, 170], [0, 230]], color: '#5c4a36', tex: 'fields' },
    { pts: [[720, 470], [1000, 400], [1000, 640], [640, 640]], color: '#5c4a36', tex: 'fields' },
    { pts: circlePts(500, 335, 350, 235, 12), color: '#4a3f38', tex: 'rock' },
  ],
  relief: [{ blob: [880, 90, 110, 60], height: 0.45 }, { blob: [90, 540, 90, 60], height: 0.35 }],
  sea: { deep: '#100d0e', shelf: '#3a2a26' },
};

function market() {
  const r = rng('urteau-puestos');
  let out = `<rect class="pit" x="${PIT.x - PIT.w / 2}" y="${PIT.y - PIT.h / 2}" width="${PIT.w}" height="${PIT.h}" rx="5"/>`;
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 4; j++) {
      if (r() < 0.2) continue;
      out += `<rect class="stall-${'abc'[Math.floor(r() * 3)]}" x="${fmt(PIT.x - 50 + i * 13 + r() * 2)}" y="${fmt(PIT.y - 25 + j * 13.5 + r() * 2)}" width="8" height="6"/>`;
    }
  }
  return out;
}

function art() {
  // la ciudad se deshilacha hacia los bordes: no tiene muralla que la corte
  const free = (x, y) => {
    const d = Math.hypot((x - 500) / 345, (y - 335) / 232);
    if (d > 1 || (d > 0.78 && Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5) % 1 < (d - 0.78) * 4)) return false;
    if (Math.abs(x - PIT.x) < PIT.w / 2 + 9 && Math.abs(y - PIT.y) < PIT.h / 2 + 9) return false;
    if (Math.hypot(x - KEEP.x, y - KEEP.y) < 40 || Math.hypot(x - CANTON.x, y - CANTON.y) < 34) return false;
    return !CANALS.some((c) => nearPath(x, y, c, 17)) && !LANES.some((c) => nearPath(x, y, c, 6));
  };
  const bed = CANALS.map((c, i) => trail(c, { seed: `urt-canal${i}`, depth: 1, amount: 0.04 }));
  const { x: kx, y: ky } = KEEP, { x: cx, y: cy } = CANTON;
  return [
    ground(TERRAIN),
    LANES.map((c, i) => `<path class="road" d="${trail(c, { seed: `urt-calle${i}`, depth: 1, amount: 0.05 })}"/>`).join(''),
    ...['dry-canal', 'dry-canal-in', 'dry-canal-mid'].map((cls) => bed.map((d) => `<path class="${cls}" d="${d}"/>`).join('')),
    houses('urt-techos', spread('urt-casas', 1500, free, { streets: [...CANALS, ...LANES], w: [7, 13], h: [5, 8], box: [130, 80, 870, 590] }), ASH_ROOFS),
    market(),
    // fortaleza Venture: patio con cuatro torres
    `<rect class="court" x="${kx - 28}" y="${ky - 24}" width="56" height="48"/>` + block(kx - 15, ky - 17, 30, 22, 10, '#a08c76', '#57483c'),
    [[-28, -24], [28, -24], [-28, 24], [28, 24]].map(([dx, dy]) => tower(kx + dx, ky + dy, 12)).join(''),
    // Cantón: un bloque macizo, sin adornos
    `<rect class="court" x="${cx - 25}" y="${cy - 21}" width="50" height="42"/>` + block(cx - 18, cy - 17, 36, 24, 9, '#8b8580', '#46413f'),
    speckle('urt-ceniza', 700, () => true, { cls: 'ash', r: [0.5, 1.5] }),
    `<ellipse class="mist" cx="300" cy="170" rx="230" ry="50"/><ellipse class="mist" cx="700" cy="480" rx="260" ry="55" style="animation-delay:-8s"/>`,
    label(PIT.x, PIT.y + 48, 'Mercado de la fosa', { cls: 'lbl lbl-town', size: 13 }),
    label(kx, ky + 46, 'Fortaleza Venture', { cls: 'lbl lbl-town', size: 13 }),
    label(cx, cy + 38, 'Cantón de la Inquisición', { cls: 'lbl lbl-town', size: 13 }),
    label(100, 345, 'Canal seco', { cls: 'lbl lbl-small', size: 12, rotate: -5 }),
    label(920, 280, 'Canal seco', { cls: 'lbl lbl-small', size: 12, rotate: -9 }),
    label(120, 120, 'Plantaciones', { cls: 'lbl lbl-small', size: 12 }),
    label(850, 540, 'Plantaciones', { cls: 'lbl lbl-small', size: 12 }),
    label(500, 622, 'Los canales vacíos hacen de calles · trazado orientativo', { cls: 'lbl lbl-note', size: 12 }),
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
    'Sin murallas: el Lord Legislador las prohibía fuera de Luthadel',
    'Aparece sobre todo en El Héroe de las Eras',
  ],
  books: ['El Héroe de las Eras'],
  map: { width: 1000, height: 640, maxZoom: 8, theme: { ...THEMES.scadrialAshTerrain, land2: '#8a7362' }, art, hotspots: [] },
};
