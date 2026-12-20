import { THEMES } from '../themes.js';
import {
  rng, coast, trail, circlePts, landmass, regionLabel, seaLabel, label, townDot,
  mountainChain, mountains, graticule, compass, cartouche, frame,
} from '../../art/svg.js';

/* Contorno estilizado del supercontinente (no es una copia del mapa oficial). */
const OUTLINE = [
  [78, 330], [100, 262], [150, 205], [222, 165], [300, 128], [372, 118], [420, 150], [470, 178],
  [530, 150], [600, 135], [680, 150], [760, 178], [835, 212], [892, 258], [930, 305], [918, 352],
  [870, 384], [812, 410], [752, 440], [690, 468], [632, 470], [585, 442], [532, 452], [476, 482],
  [414, 520], [345, 540], [268, 548], [198, 522], [146, 474], [106, 410],
];

const ALEZKAR_AREA = coast([[555, 168], [630, 150], [705, 166], [745, 205], [730, 262], [680, 296], [610, 300], [562, 266], [545, 214]], { seed: 'alez-area', depth: 2, amount: 0.1 });
const AZIR_AREA = coast([[290, 372], [362, 360], [418, 382], [430, 430], [400, 470], [340, 478], [290, 452], [276, 410]], { seed: 'azir-area', depth: 2, amount: 0.1 });
const LLANURAS_AREA =coast([[782, 214], [836, 226], [874, 266], [860, 310], [812, 322], [776, 292], [770, 246]], { seed: 'll-area', depth: 2, amount: 0.1 });

/* Las altas tormentas soplan desde el Origen, en el este, hacia el oeste. */
function storms() {
  const r = rng('altas-tormentas');
  let out = '';
  for (let i = 0; i < 7; i++) {
    const y = 140 + i * 62 + r() * 20;
    const pts = [];
    for (let x = 1010; x >= 30; x -= 70) pts.push([x, y + Math.sin(x / 130 + i) * 16 + (r() - 0.5) * 10]);
    out += `<path class="storm" style="animation-delay:-${(r() * 7).toFixed(2)}s" d="${trail(pts, { seed: `st${i}`, depth: 1, amount: 0.05 })}"/>`;
  }
  return `<g>${out}</g>`;
}

function art() {
  const islands = [[456, 92, 14], [482, 76, 9], [432, 78, 8], [503, 98, 7]]
    .map(([x, y, s], i) => `<path class="land" d="${coast(circlePts(x, y, s, s * 0.75, 7), { seed: `reshi${i}`, depth: 2, amount: 0.25 })}"/>`)
    .join('');
  return [
    graticule(1000, 640),
    storms(),
    landmass(coast(OUTLINE, { seed: 'roshar', depth: 4, amount: 0.15 })),
    landmass(coast([[805, 492], [852, 478], [898, 498], [893, 538], [845, 560], [806, 536]], { seed: 'thaylenah', depth: 3, amount: 0.2 })),
    islands,
    mountainChain([[208, 198], [214, 270], [222, 340], [218, 410], [204, 470]], { seed: 'brumosas', size: 11, step: 15 }),
    label(180, 345, 'Montañas Brumosas', { cls: 'lbl lbl-small', size: 12, rotate: -84 }),
    mountains(475, 300, { count: 10, spreadX: 55, spreadY: 24, seed: 'centro', size: 10 }),
    mountains(700, 400, { count: 6, spreadX: 40, spreadY: 18, seed: 'sur', size: 9 }),
    regionLabel(130, 338, 'Shinovar', { size: 13 }),
    regionLabel(262, 208, 'Iri', { size: 13 }),
    regionLabel(345, 165, 'Rira', { size: 12 }),
    seaLabel(470, 56, 'Islas Reshi', { size: 13 }),
    regionLabel(262, 505, 'Babatharnam', { size: 11, spacing: 2 }),
    regionLabel(436, 470, 'Tukar', { size: 11 }),
    regionLabel(512, 430, 'Emul', { size: 11 }),
    seaLabel(410, 350, 'Lagopuro', { size: 13 }),
    regionLabel(540, 372, 'Jah Keved', { size: 14 }),
    regionLabel(626, 340, 'Herdaz', { size: 11 }),
    label(478, 330, 'Montañas de Ur', { cls: 'lbl lbl-small', size: 11 }),
    regionLabel(768, 428, 'Tierras Heladas', { size: 11, spacing: 2 }),
    regionLabel(850, 524, 'Thaylenah', { size: 11, spacing: 2 }),
    label(745, 322, 'Colinas Irreclamadas', { cls: 'lbl lbl-small', size: 11 }),
    label(968, 320, 'Origen de las tormentas', { cls: 'lbl lbl-alert', size: 11, rotate: 90 }),
    seaLabel(560, 590, 'Las tormentas cruzan el continente de este a oeste', { size: 13 }),
    compass(905, 92, 32),
    cartouche(150, 62, 'Roshar', 'Mapa estilizado, no a escala'),
    frame(1000, 640),
  ].join('');
}

const map = {
  width: 1000,
  height: 640,
  theme: THEMES.roshar,
  art,
  hotspots: [
    { place: 'alezkar', x: 648, y: 222, area: ALEZKAR_AREA },
    { place: 'llanuras-quebradas', x: 822, y: 266, area: LLANURAS_AREA },
    { place: 'azir', x: 350, y: 430, area: AZIR_AREA, labelPos: 'above' },
    { place: 'urithiru', x: 478, y: 296, labelPos: 'above' },
    { place: 'kharbranth', x: 640, y: 448 },
    { place: 'ciudad-thaylen', x: 818, y: 494, labelPos: 'above' },
  ],
};

export default {
  id: 'roshar',
  parent: 'cosmere',
  kind: 'planeta',
  view: 'map',
  name: 'Roshar',
  summary:
    'Un mundo de piedra y tormentas. Las altas tormentas barren el supercontinente desde el este, y la vida se adapta a ellas: plantas que se esconden, animales con caparazón.',
  facts: [
    'Esquirlas: Honor y Cultivación; Odium, confinado en Braize',
    'Sistema: Ashyn, Roshar y Braize',
    'Tres lunas: Salas, Nomon y Mishim',
    'Spren: seres del Reino Cognitivo que se manifiestan en el Físico',
  ],
  books: ['El Archivo de las Tormentas'],
  globe: {
    radius: 7.2, seed: 'roshar', sea: ['#06303d', '#1d8a96'], land: ['#76624a', '#cdb68c'],
    seaLevel: 0.52, freq: 1.9, continent: { lon: 0.4, lat: 0.1, cut: 0.35, strength: 0.5 },
    ice: 0.08, clouds: { color: '#e8f6ff', amount: 0.36, stormy: true }, atmosphere: '#6fd3ff',
  },
  map,
  states: [
    {
      to: 'imperio-final',
      summary:
        'Siglos antes de El Archivo de las Tormentas. Los Caballeros Radiantes son una leyenda lejana y las Desolaciones parecen cosa del pasado.',
    },
    {
      from: 'tormenta-eterna',
      summary:
        'La Tormenta Eterna sopla en sentido contrario a las altas tormentas. Los parshmenios despiertan como cantores, regresan los Fusionados y comienza una nueva Desolación.',
      globe: {
        radius: 7.2, seed: 'roshar', sea: ['#06303d', '#1d8a96'], land: ['#76624a', '#cdb68c'],
        seaLevel: 0.52, freq: 1.9, continent: { lon: 0.4, lat: 0.1, cut: 0.35, strength: 0.5 },
        ice: 0.08, clouds: { color: '#e4d4ff', amount: 0.42, stormy: true }, atmosphere: '#a98bff',
      },
    },
  ],
};
