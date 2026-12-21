import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { rng, jagged, trail, circlePts, label, speckle, nearPath, mesa, compass, cartouche, frame } from '../../art/svg.js';
import { ASH_ROOFS, houses, spread, block, tower } from '../../art/city.js';

/*
 * Ciudad Fadrex. De los libros: no tiene muralla, pero la rodean formaciones
 * de roca, altas y sueltas, que la defienden mejor que un muro; la abastece
 * un canal; y tiene la fortaleza Orielle y la sede regional del Cantón de los
 * Recursos, un bloque de paredes lisas y ventanas chicas. El trazado exacto
 * es una interpretación propia.
 */
const C = { x: 500, y: 325 };
const CANAL = [[1020, 372], [900, 380], [800, 356], [700, 352], [604, 340]];
const DOCK = { x: 588, y: 340 };
const KEEP = { x: 420, y: 245 };
const CANTON = { x: 540, y: 420 };
const ROADS = [
  [[588, 340], [500, 325], [420, 262]],
  [[500, 325], [470, 420], [430, 500], [360, 640]],
  [[500, 325], [380, 340], [230, 320], [-20, 350]],
  [[500, 325], [540, 230], [600, 150], [640, -20]],
];

/* Las rocas: un anillo de riscos con pasos por donde entran el canal y los caminos. */
const ROCKS = (() => {
  const r = rng('fadrex-rocas');
  const list = [];
  for (let ring = 0; ring < 3; ring++) {
    const n = 26 + ring * 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.12;
      const k = 1 + ring * 0.27 + (r() - 0.5) * 0.14;
      const x = C.x + Math.cos(a) * 262 * k, y = C.y + Math.sin(a) * 178 * k;
      const s = (17 + r() * 15) * (1 - ring * 0.12);
      const h = 16 + r() * 20 - ring * 4;
      if (nearPath(x, y, CANAL, 40) || ROADS.some((p) => nearPath(x, y, p, 34))) continue;
      if (r() < 0.3 * ring) continue;
      list.push({ x, y, h, d: jagged(circlePts(x, y, s * 1.15, s * 0.8, 7, r() * 2), { seed: `risco${ring}-${i}`, amount: 0.16, detail: 6, bite: 0.4 }) });
    }
  }
  return list.sort((p, q) => p.y - q.y);
})();

const TERRAIN = {
  key: 'fadrex',
  seed: 'fadrex-terreno',
  snow: 0,
  land: ['M0,0 H1000 V640 H0Z'],
  base: { color: '#6a4c39', tex: 'sand' },
  zones: [
    { pts: [[0, 0], [1000, 0], [1000, 120], [0, 150]], color: '#5e473a', tex: 'rock' },
    { pts: circlePts(C.x, C.y, 380, 262, 14), color: '#664b3b', tex: 'rock' },
    { pts: circlePts(C.x, C.y, 215, 140, 12), color: '#51433a', tex: 'grass' },
  ],
  relief: [
    { blob: [120, 130, 110, 60], height: 0.6 }, { blob: [890, 120, 100, 60], height: 0.5 },
    { blob: [110, 540, 100, 60], height: 0.5 }, { blob: [820, 570, 110, 50], height: 0.45 },
  ],
  sea: { deep: '#100d0e', shelf: '#3a2a26' },
};

function art() {
  const free = (x, y) =>
    Math.hypot((x - C.x) / 212, (y - C.y) / 134) < 1 &&
    Math.hypot(x - KEEP.x, y - KEEP.y) > 36 && Math.hypot(x - CANTON.x, y - CANTON.y) > 32 &&
    Math.hypot(x - DOCK.x, y - DOCK.y) > 26 && Math.hypot(x - C.x, y - C.y) > 15 &&
    !nearPath(x, y, CANAL, 13) && !ROADS.some((p) => nearPath(x, y, p, 7));
  const canal = trail(CANAL, { seed: 'conway', depth: 2, amount: 0.05 });
  const { x: kx, y: ky } = KEEP, { x: cx, y: cy } = CANTON;
  return [
    ground(TERRAIN),
    `<path class="river" d="${canal}"/>`,
    ROADS.map((p, i) => `<path class="road-major" d="${trail(p, { seed: `fad-camino${i}`, depth: 2, amount: 0.06 })}"/>`).join(''),
    `<rect class="water" x="${DOCK.x - 16}" y="${DOCK.y - 13}" width="34" height="26" rx="3"/>`,
    [0, 1, 2].map((i) => `<rect class="dock" x="${DOCK.x - 13 + i * 11}" y="${DOCK.y - 20}" width="4" height="13"/>`).join(''),
    houses('fad-techos', spread('fad-casas', 900, free, { streets: [...ROADS, CANAL], w: [7, 12], h: [5, 8], box: [285, 185, 715, 465] }), ASH_ROOFS),
    `<circle class="court" cx="${C.x}" cy="${C.y}" r="11"/>`,
    // fortaleza Orielle
    `<rect class="court" x="${kx - 25}" y="${ky - 22}" width="50" height="44"/>` + block(kx - 14, ky - 17, 28, 20, 11, '#a08c76', '#57483c') + block(kx - 5, ky - 25, 10, 9, 12, '#b39d84', '#65544a'),
    [[-25, -22], [25, -22], [-25, 22], [25, 22]].map(([dx, dy]) => tower(kx + dx, ky + dy, 11)).join(''),
    // el Cantón: un bloque
    block(cx - 24, cy - 19, 48, 26, 11, '#8b8580', '#46413f') + `<rect x="${cx - 12}" y="${cy - 12}" width="24" height="11" fill="#46413f"/>`,
    ROCKS.map(({ d, h }) => mesa(d, h)).join(''),
    speckle('fad-ceniza', 700, () => true, { cls: 'ash', r: [0.5, 1.5] }),
    `<ellipse class="mist" cx="320" cy="470" rx="250" ry="50"/><ellipse class="mist" cx="690" cy="180" rx="240" ry="50" style="animation-delay:-7s"/>`,
    label(kx, ky + 42, 'Fortaleza Orielle', { cls: 'lbl lbl-town', size: 13 }),
    label(cx, cy + 32, 'Cantón de los Recursos', { cls: 'lbl lbl-town', size: 13 }),
    label(DOCK.x + 6, DOCK.y + 30, 'Muelle', { cls: 'lbl lbl-small', size: 12 }),
    label(900, 408, 'Canal Conway', { cls: 'lbl lbl-sea', size: 13, rotate: -2 }),
    label(470, 72, 'Riscos', { cls: 'lbl lbl-region', size: 13, spacing: 4, upper: true }),
    label(500, 622, 'Sin muralla: la defienden las rocas · trazado orientativo', { cls: 'lbl lbl-note', size: 12 }),
    compass(945, 585, 26),
    cartouche(165, 40, 'Fadrex', 'La ciudad entre las rocas'),
    frame(1000, 640),
  ].join('');
}

export default {
  id: 'fadrex',
  parent: 'scadrial',
  kind: 'ciudad',
  view: 'map',
  name: 'Ciudad Fadrex',
  lifespan: { to: 'imperio-final' },
  summary:
    'Centro comercial del Dominio Oeste. No tiene muralla, pero la rodean formaciones de roca que la hacen muy difícil de atacar.',
  facts: [
    'Las rocas de alrededor funcionan como una fortificación natural',
    'Sede regional del Cantón de los Recursos, que maneja el comercio y los impuestos',
    'Fortaleza de la Casa Orielle',
    'Varios canales de la zona la conectan con el resto del Imperio',
    'Aparece sobre todo en El Héroe de las Eras',
  ],
  books: ['El Héroe de las Eras'],
  map: {
    width: 1000,
    height: 640,
    maxZoom: 8,
    theme: { ...THEMES.scadrialAshTerrain, land2: '#94806f', 'mesa-top': '#8b6750', 'mesa-side': '#4a3227', 'mesa-edge': '#e0b48c' },
    art,
    hotspots: [],
  },
};
