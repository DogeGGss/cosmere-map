import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import {
  rng, once, craggy, polyPath, circlePts, trail, nearPath, inside, landmass, regionLabel, seaLabel, label, townDot, graticule, compass, cartouche, frame, fmt,
} from '../../art/svg.js';
import { spread, houses } from '../../art/city.js';
import { along, brush, polygon } from '../../art/barrios.js';

/*
 * Mapa de Nalthis. No hay un mapa oficial del mundo: sólo el de T'Telir. De
 * los libros sale lo que está cerca de qué: Hallandren, un valle selvático en
 * la costa oeste del Mar Brillante, un mar interior con islas; Idris, en las
 * montañas del norte, con Bevalis en un valle; más montañas hacia donde sale
 * el sol; Pahn Kahl, al sur; y Tedradel, del otro lado del mar. Las formas,
 * los ríos y las distancias son una interpretación propia.
 */
const TTELIR = [426, 300], BEVALIS = [322, 92];

const WEST_COAST = [
  [596, 172], [556, 206], [512, 212], [476, 232], [462, 262], [434, 282], [424, 304], [440, 324], [478, 328], [512, 346], [522, 384], [500, 418], [476, 440],
  [484, 476], [510, 506], [498, 546], [462, 568], [448, 604], [462, 690],
];
const EAST_COAST = [[884, 690], [872, 610], [902, 556], [896, 498], [922, 446], [902, 390], [928, 330], [900, 268], [848, 232], [806, 226], [768, 196], [716, 186], [662, 192], [628, 168]];
const LAND = [[-30, -30], [1030, -30], [1030, 690], ...EAST_COAST, ...WEST_COAST, [-30, 690]];
const ISLES = [
  [606, 316, 26, 13], [648, 340, 13, 8], [580, 352, 9, 6], [694, 292, 15, 9], [622, 436, 34, 17], [676, 462, 14, 9], [586, 470, 10, 6], [776, 366, 22, 12], [806, 392, 9, 6], [744, 528, 26, 13], [700, 560, 9, 6], [792, 506, 8, 5],
];
const SHORE = once(() => craggy(LAND, { seed: 'nalthis', bite: 1.25 }));
const COAST = once(() => polyPath(SHORE()));
const ISLANDS = once(() => ISLES.map(([x, y, a, b], i) => polyPath(craggy(circlePts(x, y, a, b, 10, i), { seed: `nal-isla${i}`, bite: 1.1 }))));

const RIVERS = [
  [2.6, [[296, 128], [300, 176], [330, 214], [372, 240], [398, 276], [424, 298]]],
  [2.2, [[150, 150], [168, 214], [222, 262], [270, 330], [342, 372], [420, 402], [496, 420]]],
  [1.7, [[70, 330], [140, 372], [222, 386], [300, 366]]],
  [1.8, [[96, 520], [190, 500], [290, 530], [380, 520], [488, 484]]],
  [1.5, [[560, 96], [560, 140], [576, 184]]],
  [1.6, [[990, 250], [950, 300], [922, 332]]],
  [1.4, [[996, 470], [950, 484], [900, 500]]],
];
/* El camino de las montañas a la capital, por los pasos del norte. */
const ROAD = [BEVALIS, [350, 122], [344, 160], [376, 196], [398, 244], TTELIR];
const COAST_ROADS = [[TTELIR, [392, 348], [430, 396], [446, 440], [440, 520], [420, 600]], [TTELIR, [340, 296], [250, 288], [150, 300]]];
const HAMLETS = [[376, 196], [340, 296], [250, 288], [430, 396], [446, 440], [440, 520], [420, 600], [150, 300], [250, 420], [330, 470], [210, 560], [120, 440], [500, 180], [300, 40], [60, 62], [420, 60], [960, 420], [950, 300], [930, 560], [860, 180]];

/* Donde crecen las Lágrimas de Edgli, las flores de los tintes. */
const FLOWERS = [[356, 330, 30, 14], [380, 372, 24, 12], [300, 256, 26, 11], [458, 380, 18, 12], [404, 470, 22, 14], [292, 312, 24, 9], [330, 408, 24, 11]];
const PETALS = ['#e0457b', '#f2a93b', '#8a55c7', '#e8623a', '#3f8fd0', '#f4dc5a'];

function flowerFields() {
  const r = rng('nal-flores');
  const d = PETALS.map(() => '');
  for (const [x, y, a, b] of FLOWERS) {
    const turn = (r() - 0.5) * 0.7, c = Math.cos(turn), s = Math.sin(turn);
    const hue = Math.floor(r() * PETALS.length);
    for (let v = -b; v <= b; v += 1.9) {
      const row = (hue + Math.floor((v + b) / 5.6)) % PETALS.length;
      const w = a * Math.sqrt(Math.max(0, 1 - (v / b) ** 2));
      for (let u = -w; u <= w; u += 1.7) if (r() < 0.86) d[row] += `M${fmt(x + u * c - v * s + (r() - 0.5))},${fmt(y + u * s + v * c + (r() - 0.5))}h0.01`;
    }
  }
  return d.map((p, i) => `<path d="${p}" stroke="${PETALS[i]}" stroke-width="1.6" stroke-linecap="round"/>`).join('');
}

const ship = (x, y, k, sail) =>
  `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-15,5q-9,2 -16,1M-14,8q-8,2 -13,2" stroke="#d8f0f2" stroke-opacity="0.5" fill="none"/><path d="M-12,1h24l-4,6h-16Z" fill="#4a2f1f" stroke="#1d120b" stroke-width="0.8"/><path d="M-1,0V-17" stroke="#1d120b" stroke-width="1.2"/><path d="M0,-17q9,6 9,14h-9ZM-2,-14q-7,5 -7,11h7Z" fill="${sail}" stroke="#3a2a1c" stroke-width="0.6"/></g>`;

/** Lo que se pinta encima del terreno: selva, campos de flores, aldeas y barcos. */
function details() {
  const r = rng('nalthis-detalles');
  const shore = SHORE();
  const lines = [...RIVERS.map(([, p]) => p), ROAD, ...COAST_ROADS];
  const dry = (x, y) => inside(x, y, shore) && [[7, 0], [-7, 0], [0, 7], [0, -7]].every(([a, b]) => inside(x + a, y + b, shore));
  const inField = (x, y) => FLOWERS.some(([a, b, c, d]) => Math.hypot((x - a) / (c + 5), (y - b) / (d + 5)) < 1);
  const clear = (x, y, m) => dry(x, y) && !inField(x, y) && !HAMLETS.some(([a, b]) => Math.hypot(a - x, b - y) < 11) && Math.hypot(x - TTELIR[0], y - TTELIR[1]) > 24 && !lines.some((l) => nearPath(x, y, l, m));
  const jungle = [], light = [], pines = [];
  for (let i = 0; i < 5200; i++) {
    const x = r() * 1000, y = r() * 640;
    if (x < 540 && y > 188 && y < 540 && jungle.length < 760) { if (clear(x, y, 5)) jungle.push([x, y, 1.6 + r() * 3]); }
    else if (x < 540 && y >= 520 && light.length < 170) { if (clear(x, y, 5)) light.push([x, y, 1 + r() * 2.2]); }
    else if (y < 175 && pines.length < 150) { if (clear(x, y, 5)) pines.push([x, y, 0.8 + r() * 1.6]); }
  }
  for (const [x, y, a, b] of ISLES) for (let i = 0; i < a / 2.4; i++) jungle.push([x + (r() - 0.5) * a, y + (r() - 0.5) * b, 1 + r() * 1.4]);
  const homes = HAMLETS.flatMap(([x, y], i) => spread(`nal-aldea${i}`, 7 + Math.floor(r() * 6), (a, b) => Math.hypot((a - x) / 12, (b - y) / 8) < 1 && dry(a, b), { streets: lines, w: [3.4, 5.4], h: [2.6, 3.8], gap: 0.5, box: [x - 12, y - 8, x + 12, y + 8] }));
  // T'Telir de lejos: una media luna de techos de colores alrededor de la bahía
  const city = spread('nal-ttelir', 150, (x, y) => Math.hypot((x - 414) / 30, (y - 302) / 27) < 1 && dry(x, y), { streets: [WEST_COAST.slice(4, 9)], w: [3.2, 5], h: [2.6, 3.6], gap: 0.3, box: [384, 274, 446, 332] });
  const bevalis = spread('nal-bevalis', 34, (x, y) => Math.hypot((x - BEVALIS[0]) / 17, (y - BEVALIS[1]) / 10) < 1, { w: [3.2, 5], h: [2.6, 3.6], gap: 0.5, box: [304, 80, 340, 104] });
  const roads = [ROAD, ...COAST_ROADS].map((p, i) => trail(p, { seed: `nal-camino${i}`, depth: 2, amount: 0.08 }));
  return [
    brush('nal-pinos', pines, '#3b5340'), brush('nal-claros', light, '#56803a'), brush('nal-selva', jungle, '#2a6a34'),
    flowerFields(),
    roads.map((d) => `<path d="${d}" fill="none" stroke="#2e2212" stroke-opacity="0.5" stroke-width="3.4"/><path d="${d}" fill="none" stroke="#efd9a6" stroke-opacity="0.75" stroke-width="1.5"/>`).join(''),
    `<path d="${polygon(circlePts(412, 302, 31, 28, 14).filter(([x, y]) => inside(x, y, shore)))}" fill="#c4a878"/>`,
    houses('nal-techos', homes, [['#b98c5e', '#8a6542'], ['#a87850', '#7a5538']]),
    houses('nal-techos-idris', bevalis, [['#8d8a84', '#65625d'], ['#a39a8c', '#767066'], ['#857462', '#5f5245']]),
    houses('nal-techos-ttelir', city, [['#d9483f', '#a5332d'], ['#f0a93a', '#b97c24'], ['#2f9aa8', '#1f6f7a'], ['#9a55b8', '#6f3a88'], ['#f1e3c0', '#c2b28c'], ['#4f9e4a', '#377334']]),
    ship(556, 300, 0.62, '#f2d9a0'), ship(540, 268, 0.8, '#e88a6a'), ship(560, 402, 0.7, '#f3ead2'), ship(716, 402, 0.9, '#9fd0c8'), ship(842, 330, 0.7, '#f2d9a0'), ship(586, 246, 0.55, '#d9a0c0'), ship(828, 470, 0.6, '#f3ead2'), ship(600, 574, 0.75, '#f2d9a0'),
  ].join('');
}

const TERRAIN = once(() => ({
  key: 'nalthis',
  seed: 'nalthis-terreno',
  land: [COAST(), ...ISLANDS()],
  base: { color: '#55793f', tex: 'grass' },
  zones: [
    { pts: [[-20, 170], [180, 190], [330, 176], [470, 190], [560, 200], [560, 540], [380, 552], [180, 530], [-20, 548]], color: '#2f7a37', tex: 'forest' },
    { pts: [[60, 250], [180, 230], [260, 300], [200, 400], [80, 420]], color: '#27692f', tex: 'forest' },
    { pts: [[290, 240], [410, 230], [500, 330], [520, 400], [440, 480], [330, 430], [250, 330]], color: '#5c9a3e', tex: 'fields' },
    { pts: [[-20, 548], [180, 530], [380, 552], [520, 540], [520, 660], [-20, 660]], color: '#7d9a45', tex: 'grass' }, // Pahn Kahl
    { pts: [[-20, -20], [640, -20], [630, 150], [480, 182], [330, 172], [160, 190], [-20, 168]], color: '#56634f', tex: 'mountain' }, // Idris
    { pts: [[250, 70], [400, 66], [404, 112], [330, 124], [256, 110]], color: '#6f8a52', tex: 'grass' }, // el valle de Bevalis
    { pts: [[640, -20], [1020, -20], [1020, 210], [860, 226], [760, 190], [640, 170]], color: '#5e604c', tex: 'mountain' },
    { pts: [[880, 220], [1020, 200], [1020, 660], [860, 660]], color: '#b08f52', tex: 'sand' }, // Tedradel
    { pts: [[930, 260], [1020, 260], [1020, 440], [950, 430]], color: '#a88a56', tex: 'rock' },
  ],
  sea: {
    deep: '#0b3f63', shelf: '#35b3bd',
    zones: [
      { pts: [[430, 230], [600, 190], [700, 250], [660, 380], [520, 420], [430, 330]], color: '#1f8ea6' },
      { pts: [[560, 400], [700, 420], [780, 540], [700, 600], [560, 540]], color: '#1d8099' },
    ],
  },
  relief: [
    { chain: [[-10, 84], [70, 60], [150, 78], [232, 48], [300, 30]], width: 44, height: 1.15 },
    { chain: [[300, 30], [390, 22], [470, 50], [560, 36], [640, 60]], width: 40, height: 1.1 },
    { chain: [[20, 150], [110, 136], [200, 140], [286, 146]], width: 30, height: 0.95 },
    { chain: [[404, 142], [470, 126], [540, 128], [610, 110]], width: 30, height: 0.95 },
    { chain: [[660, 90], [740, 70], [820, 110], [900, 100], [1000, 160]], width: 44, height: 1.05 }, // hacia donde sale el sol
    { chain: [[720, 140], [800, 170], [880, 186]], width: 26, height: 0.7 },
    { blob: [110, 300, 60, 34], height: 0.28 }, { blob: [170, 470, 56, 30], height: 0.25 }, { blob: [300, 590, 70, 24], height: 0.25 },
    { chain: [[980, 300], [960, 400], [990, 520]], width: 34, height: 0.4 },
    { blob: [606, 316, 14, 7], height: 0.35 }, { blob: [622, 436, 18, 9], height: 0.4 }, { blob: [744, 528, 14, 7], height: 0.35 },
  ],
  snow: 0.3,
  overScale: 2.5,
}));

function art() {
  return [
    ground({ ...TERRAIN(), over: details }),
    graticule(1000, 640),
    landmass(COAST(), 'land-edge'),
    ISLANDS().map((d) => `<path class="land-edge" d="${d}"/>`).join(''),
    RIVERS.map(([w, pts], i) => `<path class="river-thin" style="stroke-width:${w}" d="${trail(pts, { seed: `nal-rio${i}`, depth: 3, amount: 0.12 })}"/>`).join(''),
    regionLabel(168, 34, 'Idris', { size: 19, spacing: 9 }),
    label(168, 52, 'Las tierras altas', { cls: 'lbl lbl-small', size: 11 }),
    regionLabel(178, 350, 'Hallandren', { size: 21, spacing: 8 }),
    label(178, 369, 'La única selva del mundo conocido', { cls: 'lbl lbl-small', size: 11 }),
    regionLabel(200, 602, 'Pahn Kahl', { size: 15, spacing: 6 }),
    regionLabel(952, 366, 'Tedradel', { size: 12, spacing: 2 }),
    townDot(...BEVALIS, 'Bevalis', { size: 12 }),
    label(388, 172, 'Pasos del norte', { cls: 'lbl lbl-small', size: 11, anchor: 'start' }),
    label(330, 430, 'Campos de Lágrimas de Edgli', { cls: 'lbl lbl-small', size: 10.5 }),
    seaLabel(690, 238, 'Mar Brillante', { size: 21 }),
    label(690, 256, 'o Mar Interior', { cls: 'lbl lbl-small', size: 11 }),
    label(690, 624, 'No existe un mapa oficial de Nalthis: las formas son una interpretación', { cls: 'lbl lbl-note', size: 11.5 }),
    compass(945, 585, 26),
    cartouche(830, 46, 'Nalthis', 'El mundo de los colores'),
    frame(1000, 640),
  ].join('');
}

export default {
  id: 'nalthis',
  parent: 'sistema-nalthis',
  space: { orbit: 14, radius: 1.7, moons: [{ name: 'Rrendos', radius: 0.36, distance: 3.6, color: '#c8c0b8' }] },
  kind: 'planeta',
  view: 'map',
  name: 'Nalthis',
  summary:
    'Un mundo de colores vivos. Cada persona nace con un Aliento que puede entregarse o venderse, y los Retornados vuelven de la muerte para ser adorados como dioses. Hallandren, rica y selvática, e Idris, austera y montañosa, se miran con recelo desde hace trescientos años.',
  facts: [
    'Esquirla: Dotación',
    'Hallandren e Idris fueron un solo reino, hasta que una gran guerra los separó',
    'Con las Lágrimas de Edgli, flores que sólo crecen en Hallandren, se hacen los tintes que la enriquecen',
    'Magia: el Despertar. Quien junta Alientos puede dar vida a los objetos, y gasta color para hacerlo',
    'Capital de Hallandren: T’Telir. Capital de Idris: Bevalis',
  ],
  books: ['El aliento de los dioses'],
  globe: {
    radius: 6, seed: 'nalthis', sea: ['#0b3b5c', '#22a3b8'], land: ['#2e7d3a', '#e0b64a'],
    seaLevel: 0.52, ice: 0.08, clouds: { color: '#ffffff', amount: 0.28 }, atmosphere: '#b8f0ff',
  },
  map: { width: 1000, height: 640, maxZoom: 6, theme: THEMES.nalthis, art, hotspots: [{ place: 'ttelir', x: TTELIR[0], y: TTELIR[1], labelPos: 'right' }] },
};
