import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { rng, roughen, circlePts, label, seaLabel, regionLabel, speckle, trail, compass, cartouche, frame, fmt } from '../../art/svg.js';
import { block } from '../../art/city.js';
import { district, rooftops, trenches, footbridges, crowd, lamps, along, polygon, fortress, ministry, turret, brush } from '../../art/barrios.js';

/*
 * Ciudad Fadrex. De los libros: no tiene muralla, pero la roca que la rodea
 * sube en terrazas y la defiende mejor que un muro; sólo se entra por un
 * corredor angosto, por donde también pasa el canal; adentro están el muelle,
 * el Cantón de los Recursos (un bloque de paredes lisas), la fortaleza
 * Orielle, la enfermería y varios pozos. El trazado es una interpretación
 * propia.
 */
const C = { x: 470, y: 348, rx: 245, ry: 150 };
const GATE = { x: 764, y: 172 };
const PASS = -0.78; // hacia dónde se abre el corredor (ángulo sobre la elipse)
const OUTSIDE = [[1020, 26], [930, 70], [850, 118], [764, 172], [705, 218], [668, 250]];
const INSIDE = [[668, 250], [632, 310], [598, 372], [556, 404], [510, 420]];
const CANAL = [...OUTSIDE, ...INSIDE.slice(1)];
const BASIN = [[492, 408], [530, 396], [572, 388], [588, 402], [560, 424], [520, 438], [494, 432]];
const PLAZA = { x: 462, y: 312 };
const P = [PLAZA.x, PLAZA.y];
const KEEP = { x: 352, y: 336 }, CANTON = { x: 440, y: 398 }, INFIRMARY = { x: 600, y: 262 };
const WELLS = [[405, 262], [545, 320], [345, 420], [560, 458], [668, 368]];
/* Avenidas: salen de la plaza y separan los barrios. */
const AVENUES = [[P, [430, 205]], [P, [262, 350]], [P, [510, 420]], [P, [632, 310]], [[510, 420], [345, 462]], [[598, 372], [630, 460]]];

const STONE = ['#a08672', '#8f7766', '#b0937b', '#87766a', '#a08672', '#94705a'];
const NOBLE = ['#b59c86', '#a48c79', '#c0a78e', '#8d7f77', '#a48c79'];
const POOR = ['#6b5445', '#7a5f4b', '#5f4c40', '#80644e', '#6b5445'];

const DISTRICTS = [
  [[[668, 250], [600, 215], [520, 200], [430, 205], P, [632, 310]], { roofs: STONE, lot: 74 }],
  [[[430, 205], [345, 232], [285, 285], [262, 350], P], { roofs: NOBLE, block: 860, lot: 112, streets: [9, 6, 4], height: [3, 5] }],
  [[[262, 350], [285, 415], [345, 462], [510, 420], P], { roofs: STONE, lot: 72 }],
  [[P, [632, 310], [598, 372], [556, 404], [510, 420]], { roofs: STONE, lot: 80 }],
  [[[510, 420], [345, 462], [440, 488], [540, 486], [630, 460], [598, 372], [556, 404]], { roofs: POOR, block: 420, lot: 44, streets: [5, 3.6, 2.4], height: [1.6, 3.2] }],
  [[[598, 372], [630, 460], [690, 415], [715, 350], [705, 290], [668, 250], [632, 310]], { roofs: POOR, block: 430, lot: 48, streets: [5, 3.6, 2.4], height: [1.6, 3.2] }],
];

const TERRAIN = {
  key: 'fadrex',
  seed: 'fadrex-terreno',
  snow: 0,
  land: ['M0,0 H1000 V640 H0Z'],
  base: { color: '#6e4e3a', tex: 'sand' },
  zones: [
    { pts: circlePts(C.x, C.y, 455, 318, 14), color: '#6a4a37', tex: 'rock' },
    { pts: [[730, 250], [780, 120], [880, 50], [1000, 0], [1000, 130], [860, 200]], color: '#64503a', tex: 'grass' },
    { pts: circlePts(C.x, C.y, 262, 172, 14), color: '#584638', tex: 'grass' },
  ],
  relief: [
    { chain: [[110, 60], [40, 200], [30, 380], [90, 560]], width: 70, height: 0.8 },
    { chain: [[210, 40], [420, 20], [620, 40]], width: 60, height: 0.7 },
    { chain: [[180, 610], [420, 630], [680, 610]], width: 56, height: 0.6 },
    { chain: [[860, 300], [900, 420], [850, 540]], width: 76, height: 0.8 },
  ],
  sea: { deep: '#100d0e', shelf: '#3a2a26' },
};

/* La roca: capas de terrazas cada vez más altas y rotas, abiertas sólo en el corredor. */
const STRATA = ['#5b3c2c', '#6e4a36', '#4c3124', '#7a543d', '#553828'];
const TOPS = ['#80593f', '#91684b', '#a3795a', '#b38a69'];
const at = (a, k) => [C.x + Math.cos(a) * C.rx * k, C.y + Math.sin(a) * C.ry * k];

/** Una terraza: la cima en `pts` y, debajo, la pared con sus vetas. */
function ledge(pts, h, top) {
  let wall = '';
  const d = polygon(pts);
  for (let k = h; k > 0; k -= 2) wall += `<path d="${d}" transform="translate(0 ${k})" fill="${STRATA[Math.floor(k / 2) % STRATA.length]}"/>`;
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const ring = (k) => polygon(pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]));
  return (
    `<path d="${d}" transform="translate(${fmt(h * 0.6)} ${fmt(h * 1.5)})" fill="#0a0706" opacity="0.4"/>${wall}` +
    `<path d="${d}" fill="${TOPS[Math.min(top, 3)]}" stroke="#e3b792" stroke-opacity="0.5" stroke-width="0.9"/>` +
    `<path d="${ring(0.9)}${ring(0.74)}" fill="none" stroke="#3d271c" stroke-opacity="0.28" stroke-width="1.1" stroke-dasharray="9 4 3 5"/>`
  );
}

function rocks() {
  const r = rng('fadrex-rocas');
  const from = PASS + 0.13, span = Math.PI * 2 - 0.26;
  const front = (a) => Math.max(0, Math.sin(a)); // al frente la roca se aleja: así no tapa la ciudad
  let art = '', up = 0;
  // [tramos, hueco entre ellos, borde interior, borde exterior, alto, cuántos faltan]
  const layers = [[6, -0.03, 1.03, 1.86, 11, 0], [9, 0.07, 1.15, 1.7, 13, 0], [12, 0.1, 1.27, 1.58, 14, 0.12], [13, 0.2, 1.36, 1.5, 15, 0.3]];
  layers.forEach(([n, gap, near, far, h, missing], l) => {
    up += h;
    const cuts = Array.from({ length: n + 1 }, (_, i) => from + (span * (i + (i && i < n ? (r() - 0.5) * 0.75 : 0))) / n);
    const pieces = [];
    for (let i = 0; i < n; i++) {
      const wide = gap * (0.4 + r() * 1.2);
      const s = cuts[i] + (i ? wide / 2 : l * 0.05), e = cuts[i + 1] - (i < n - 1 ? wide / 2 : l * 0.05);
      const inner = near + r() * 0.09 + front((s + e) / 2) * (0.03 + l * 0.05), outer = Math.max(inner + 0.12, far + (r() - 0.5) * 0.24);
      if (r() < missing || e - s < 0.1) continue;
      const m = Math.max(2, Math.round((e - s) / 0.13)), pts = [];
      for (let j = 0; j <= m; j++) pts.push(at(s + ((e - s) * j) / m, inner + (r() - 0.5) * 0.09));
      for (let j = m; j >= 0; j--) pts.push(at(s + ((e - s) * j) / m, outer + (r() - 0.5) * 0.2));
      const d = roughen(pts, { seed: `fad-roca${l}-${i}`, depth: 3, amount: 0.2 }).map(([x, y]) => [x, y - up]);
      pieces.push([at((s + e) / 2, inner)[1], ledge(d, h, l)]);
    }
    art += pieces.sort((p, q) => p[0] - q[0]).map(([, d]) => d).join('');
  });
  // agujas sueltas, por afuera
  const spires = [];
  for (let i = 0; i < 54; i++) {
    const a = from + 0.06 + r() * (span - 0.12), [x, y] = at(a, 1.9 + r() * 0.35), s = 5 + r() * r() * 17, h = 10 + r() * 18;
    spires.push([y, ledge(roughen(circlePts(x, y - h, s * 1.2, s * 0.8, 6, r() * 2), { seed: `fad-aguja${i}`, depth: 2, amount: 0.24 }), h, 1 + Math.floor(r() * 2))]);
  }
  spires.sort((p, q) => p[0] - q[0]);
  return spires.filter(([y]) => y < C.y).map(([, d]) => d).join('') + art + spires.filter(([y]) => y >= C.y).map(([, d]) => d).join('');
}

/** El muelle: la dársena, los embarcaderos y las barcazas. */
function harbor() {
  const barge = (x, y, a) =>
    `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-9,-2.6h14l4,2.6l-4,2.6h-14Z" fill="#3a281c" stroke="#17100c" stroke-width="0.6"/><rect x="-6.5" y="-1.6" width="4" height="3.2" fill="#b98a4e"/><rect x="-1.5" y="-1.6" width="4" height="3.2" fill="#8a7a68"/></g>`;
  const piers = [[506, 402, 12], [521, 398, 13], [537, 394, 12], [553, 390, 11]];
  return (
    `<path d="${polygon(BASIN)}" fill="#2a1f19" stroke="#0a0706" stroke-opacity="0.5" stroke-width="7" stroke-linejoin="round"/><path d="${polygon(BASIN)}" fill="#3f5561" stroke="#a48e78" stroke-width="2.6" stroke-linejoin="round"/>` +
    `<path d="M505,428q12,-5 24,-4M540,416q12,-6 26,-8M512,420q8,-3 14,-2" fill="none" stroke="#9fb9c2" stroke-opacity="0.45"/>` +
    piers.map(([x, y, l]) => `<path d="M${x + 1.5},${y + 1.5}v${l}" stroke="#0a0706" stroke-opacity="0.5" stroke-width="3.6"/><path d="M${x},${y}v${l}" stroke="#a98763" stroke-width="3.2" stroke-dasharray="1.6 0.5"/>`).join('') +
    barge(529, 411, 84) + barge(545, 408, 80) + barge(512, 427, -14) + barge(566, 408, -28) + barge(646, 287, -58) + barge(812, 142, 149) + barge(902, 87, 151)
  );
}

/** Las puertas: un muro bajo entre las dos paredes del corredor, con el canal por debajo. */
function gates() {
  const { x, y } = GATE;
  const wall = [[x - 34, y - 46], [x - 14, y - 17], [x + 14, y + 17], [x + 40, y + 50]];
  const d = `M${wall.map((p) => p.join(',')).join('L')}`;
  return (
    `<path d="${d}" transform="translate(5 13)" fill="none" stroke="#0a0706" stroke-opacity="0.45" stroke-width="9"/><path d="${d}" transform="translate(0 7)" fill="none" stroke="#4b3e36" stroke-width="9"/>` +
    `<path d="${d}" fill="none" stroke="#241a15" stroke-width="9.6"/><path d="${d}" fill="none" stroke="#a89582" stroke-width="7.4"/><path d="${d}" fill="none" stroke="#5e5046" stroke-width="7.4" stroke-dasharray="1.2 3.6"/>` +
    turret(x - 13, y - 17, 7, 11) + turret(x + 9, y + 8, 7, 11) + turret(x + 30, y + 36, 7, 11)
  );
}

/** La ciudad y la roca: se guardan pintadas en la imagen del terreno. */
function city() {
  const r = rng('fadrex');
  const free = (x, y) =>
    !(Math.abs(x - KEEP.x) < 41 && Math.abs(y - KEEP.y) < 37) && !(Math.abs(x - CANTON.x) < 37 && Math.abs(y - CANTON.y) < 32) &&
    !(Math.abs(x - INFIRMARY.x) < 21 && Math.abs(y - INFIRMARY.y) < 17) && Math.hypot((x - PLAZA.x) / 1.35, y - PLAZA.y) > 17 &&
    WELLS.every(([a, b]) => Math.hypot(x - a, y - b) > 8) && !(x > 482 && x < 598 && y > 382 && y < 446 && Math.hypot((x - 540) / 1.6, y - 413) < 33);
  const borders = [{ pts: CANAL, margin: 12 }, ...AVENUES.map((pts) => ({ pts, margin: 4.5 }))];
  const lots = DISTRICTS.flatMap(([poly, o], i) => district(`fad-barrio${i}`, poly, { along: borders, free, ...o }));
  const lights = lots.filter(() => r() < 0.05).map(({ p, h }) => [p[0][0], p[0][1] + h]);
  const road = [[1020, 66], [938, 104], [866, 150], [786, 204], [728, 246], [694, 262]];
  const walkers = [...AVENUES, road].flatMap((l) => along(l, 6).filter(() => r() < 0.6));
  const scrub = Array.from({ length: 60 }, () => [r() * 1000, r() * 640, 2 + r() * 5]).filter(([x, y]) => Math.hypot((x - C.x) / 440, (y - C.y) / 300) > 1);
  const { x: ix, y: iy } = INFIRMARY;
  return [
    brush('fad-matas', scrub, '#54402b'),
    `<path d="${trail(road, { seed: 'fad-camino', depth: 1, amount: 0.04 })}" fill="none" stroke="#f8e6d0" stroke-opacity="0.35" stroke-width="5" stroke-linecap="round"/>`,
    DISTRICTS.map(([p]) => `<path d="${polygon(p)}" fill="#6a5443"/>`).join(''),
    trenches([CANAL], 17, { depth: 4, bed: '#3f5561', worn: '#5b7683', rim: '#9a846d' }),
    rooftops(lots, { wall: '#33251d' }),
    harbor(),
    footbridges('fad-puentes', [INSIDE.slice(0, 4)], 17, { every: 44 }),
    // la plaza del mercado
    `<ellipse cx="${P[0]}" cy="${P[1]}" rx="21" ry="15" fill="#947a63" stroke="#241a15" stroke-width="0.8"/><ellipse cx="${P[0]}" cy="${P[1]}" rx="14" ry="10" fill="none" stroke="#c4a98a" stroke-opacity="0.5"/>`,
    crowd('fad-plaza', Array.from({ length: 30 }, () => P), 11),
    crowd('fad-gente', walkers, 3),
    WELLS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.6" fill="#7d6553"/><circle cx="${x}" cy="${y}" r="3.4" fill="#c0aa93" stroke="#241a15" stroke-width="0.6"/><circle cx="${x}" cy="${y}" r="2" fill="#2f4854"/>`).join(''),
    block(ix - 16, iy - 12, 32, 12, 8, '#c9b8a2', '#6a5b4e') + block(ix - 5, iy - 14, 10, 15, 9, '#d8c8b2', '#74655a'),
    fortress(KEEP.x, KEEP.y, { w: 58, h: 48 }),
    ministry(CANTON.x, CANTON.y, { w: 52, h: 24, d: 18 }),
    lamps(lights),
    rocks(),
    gates(),
    `<g fill="#0c0706" opacity="0.55">${speckle('fad-ceniza', 420, () => true, { cls: 'ash', r: [0.4, 1.2] })}</g>`,
  ].join('');
}

function art() {
  const { x: ix, y: iy } = INFIRMARY;
  return [
    ground({ ...TERRAIN, over: city }),
    `<ellipse class="mist" cx="300" cy="500" rx="250" ry="46"/><ellipse class="mist" cx="690" cy="200" rx="240" ry="46" style="animation-delay:-7s"/>`,
    label(KEEP.x, KEEP.y + 46, 'Fortaleza Orielle', { cls: 'lbl lbl-town', size: 13 }),
    label(CANTON.x, CANTON.y + 43, 'Cantón de los Recursos', { cls: 'lbl lbl-town', size: 13 }),
    label(GATE.x + 52, GATE.y + 30, 'Puertas de la ciudad', { cls: 'lbl lbl-town', size: 13, anchor: 'start' }),
    label(ix, iy + 22, 'Enfermería', { cls: 'lbl lbl-town', size: 12 }),
    label(P[0], P[1] - 20, 'Mercado', { cls: 'lbl lbl-town', size: 12 }),
    label(600, 420, 'Muelle', { cls: 'lbl lbl-town', size: 12, anchor: 'start' }),
    label(668, 385, 'Pozo', { cls: 'lbl lbl-small', size: 11 }),
    label(405, 279, 'Pozo', { cls: 'lbl lbl-small', size: 11 }),
    seaLabel(872, 88, 'Canal Conway', { size: 13, rotate: -31 }),
    regionLabel(470, 92, 'Terrazas de roca', { size: 12, spacing: 4 }),
    label(470, 624, 'Sin muralla: la defiende la roca · trazado orientativo', { cls: 'lbl lbl-note', size: 12 }),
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
    'La roca sube en terrazas a su alrededor, como una fortificación natural',
    'Se entra por un solo corredor angosto entre las rocas',
    'Sede regional del Cantón de los Recursos, que maneja el comercio y los impuestos',
    'Fortaleza de la Casa Orielle',
    'El canal Conway, la ruta principal hacia el oeste, pasa cerca',
    'Aparece sobre todo en El Héroe de las Eras',
  ],
  books: ['El Héroe de las Eras'],
  map: {
    width: 1000,
    height: 640,
    maxZoom: 6,
    theme: { ...THEMES.scadrialAshTerrain, land2: '#94806f' },
    art,
    hotspots: [],
  },
};
