import { THEMES } from '../themes.js';
import {
  rng, coast, trail, circlePts, landmass, regionLabel, seaLabel, label, townDot,
  mountainChain, mountains, hills, graticule, compass, cartouche, frame,
} from '../../art/svg.js';

/*
 * Mapa de Roshar. La forma del continente y la ubicación de naciones y
 * ciudades siguen el mapa oficial de Juramentada (Isaac Stewart) como guía,
 * redibujados a mano alzada: no es una copia ni está a escala.
 *
 * Coordenadas: 1000 × 640.
 */

/* Contorno del supercontinente, en sentido horario desde la costa de Shinovar. */
export const OUTLINE = [
  // Shinovar e Iri (oeste)
  [202, 300], [204, 266], [214, 232], [234, 204], [258, 182], [284, 156], [304, 134], [322, 132], [332, 146],
  // Rira, hasta Kurth
  [328, 166], [348, 180], [384, 184], [412, 182], [432, 190], [424, 204], [398, 210], [366, 214], [334, 218], [306, 226],
  // costa sur del Mar Reshi
  [296, 244], [322, 254], [356, 260], [396, 264], [436, 262], [470, 256], [500, 248],
  // costa norte: Tu Bayla, Jah Keved, Herdaz, Alezkar
  [532, 244], [572, 232], [606, 222], [646, 220], [684, 208], [716, 200], [748, 190], [784, 192], [816, 190],
  [852, 208], [876, 244], [894, 276], [904, 308], [912, 340], [912, 364],
  // costa este (Océano de los Orígenes)
  [906, 398], [912, 430], [910, 452], [896, 474], [882, 490], [864, 518], [850, 540], [816, 538],
  // costa sur de las Tierras Heladas
  [788, 514], [744, 506], [700, 502], [652, 498], [610, 492], [578, 484], [562, 474],
  // Mar de Tarat (entra desde el suroeste)
  [584, 462], [620, 461], [652, 455], [676, 448], [668, 436], [644, 428], [608, 428], [574, 434], [544, 441], [520, 452],
  // costa sur: Marat, Tukar, Tashikk, Liafor, Steen
  [498, 482], [466, 494], [432, 498], [398, 496], [370, 492], [334, 480], [304, 462], [282, 452], [256, 447], [226, 450], [208, 446],
  // ensenada del Mar Aimiano y vuelta a Shinovar
  [206, 428], [216, 414], [204, 404], [198, 380], [198, 340],
];

const THAYLENAH = [[546, 506], [588, 500], [640, 506], [688, 514], [704, 528], [664, 544], [612, 554], [566, 548], [544, 530]];
const AIMIA = [[60, 330], [96, 318], [132, 330], [150, 360], [140, 396], [152, 420], [126, 440], [92, 432], [70, 404], [80, 380], [58, 356]];
const LAGOPURO = [[398, 300], [426, 292], [458, 296], [474, 306], [460, 318], [428, 322], [404, 316]];

/* Zonas para los puntos clicables y las ocupaciones. */
export const AREA = {
  alezkar: [[690, 246], [742, 230], [800, 226], [846, 236], [870, 262], [872, 300], [846, 336], [818, 368], [806, 410], [774, 434], [714, 446], [684, 430], [674, 380], [672, 318], [678, 272]],
  herdaz: [[676, 214], [716, 202], [748, 192], [784, 194], [790, 224], [742, 230], [690, 246], [678, 236]],
  jahKeved: [[560, 238], [606, 224], [646, 222], [676, 214], [678, 272], [672, 318], [674, 380], [684, 430], [652, 426], [610, 426], [584, 420], [566, 380], [556, 330], [548, 284]],
  iri: [[204, 266], [214, 232], [234, 204], [258, 182], [284, 156], [304, 134], [322, 132], [332, 146], [326, 168], [304, 192], [296, 226], [290, 250], [262, 270], [236, 276]],
  marat: [[418, 456], [462, 444], [520, 452], [498, 482], [466, 494], [432, 498], [414, 480]],
  azir: [[300, 350], [346, 340], [396, 346], [430, 362], [432, 398], [404, 424], [358, 428], [320, 414], [294, 390]],
  llanuras: [[800, 424], [830, 418], [856, 430], [858, 458], [832, 470], [804, 464], [794, 444]],
};
const areaPath = (pts, seed) => coast(pts, { seed, depth: 2, amount: 0.06 });

/* Las altas tormentas soplan desde el Origen, en el este, hacia el oeste. */
function storms() {
  const r = rng('altas-tormentas');
  let out = '';
  for (let i = 0; i < 7; i++) {
    const y = 120 + i * 66 + r() * 20;
    const pts = [];
    for (let x = 1010; x >= 30; x -= 70) pts.push([x, y + Math.sin(x / 130 + i) * 16 + (r() - 0.5) * 10]);
    out += `<path class="storm" style="animation-delay:-${(r() * 7).toFixed(2)}s" d="${trail(pts, { seed: `st${i}`, depth: 1, amount: 0.05 })}"/>`;
  }
  return `<g>${out}</g>`;
}

/* Arco de islas: las Islas Reshi al norte y las de la costa este. */
function islands() {
  const r = rng('islas');
  const spots = [
    ...[[512, 112], [540, 104], [572, 118], [604, 126], [636, 134], [664, 148], [690, 160], [716, 172], [742, 182], [470, 120], [446, 140], [500, 140], [560, 150], [620, 160], [680, 182], [398, 128], [372, 112]],
    ...[[880, 222], [902, 240], [928, 262], [946, 300], [930, 410], [936, 440]],
    ...[[226, 478], [246, 482], [270, 480]],
  ];
  return spots
    .map(([x, y], i) => {
      const s = 5 + r() * 9;
      return `<path class="land" d="${coast(circlePts(x, y, s * 1.6, s * 0.7, 7, r() * 0.6), { seed: `isla${i}`, depth: 2, amount: 0.25 })}"/>`;
    })
    .join('');
}

function borders() {
  const lines = [
    [[300, 192], [286, 230], [262, 268], [236, 278]], // Iri / Shinovar y Babatharnam
    [[548, 284], [556, 330], [566, 380], [584, 420]], // Tu Bayla / Jah Keved
    [[678, 214], [678, 272], [672, 318], [674, 380], [684, 430]], // Jah Keved / Alezkar
    [[690, 246], [742, 230], [790, 224]], // Herdaz / Alezkar
    [[432, 362], [432, 398], [404, 424], [380, 452]], // Azir / Emul
    [[330, 414], [358, 428], [404, 424]], // Azir / Tashikk
    [[474, 404], [520, 412], [560, 404]], // Emul / Triax
  ];
  return lines.map((pts, i) => `<path class="border" d="${trail(pts, { seed: `fr${i}`, depth: 2, amount: 0.05 })}"/>`).join('');
}

function occupation(zones) {
  return zones.map((z) => `<path class="occupied-zone" d="${areaPath(AREA[z], `oc-${z}`)}"/>`).join('');
}

function art({ occupied = [] } = {}) {
  return [
    graticule(1000, 640),
    storms(),
    landmass(coast(OUTLINE, { seed: 'roshar', depth: 3, amount: 0.07 })),
    landmass(coast(THAYLENAH, { seed: 'thaylenah', depth: 3, amount: 0.12 })),
    landmass(coast(AIMIA, { seed: 'aimia', depth: 3, amount: 0.18 })),
    islands(),
    `<path class="water" d="${coast(LAGOPURO, { seed: 'lagopuro', depth: 2, amount: 0.12 })}"/>`,
    `<path class="water" d="${coast(circlePts(748, 404, 12, 6, 8, 0.6), { seed: 'rathalas', depth: 2, amount: 0.2 })}"/>`,
    occupation(occupied),
    borders(),

    // relieve
    mountainChain([[236, 214], [234, 250], [238, 290], [246, 330], [258, 364]], { seed: 'brumosas', size: 9, step: 13 }),
    mountainChain([[280, 160], [272, 186]], { seed: 'iri-n', size: 7, step: 12 }),
    mountainChain([[404, 366], [440, 360], [476, 366], [506, 378]], { seed: 'ur', size: 9, step: 14 }),
    mountainChain([[664, 300], [666, 330], [662, 360], [668, 384]], { seed: 'comecuernos', size: 10, step: 13 }),
    mountains(842, 380, { count: 14, spreadX: 26, spreadY: 56, seed: 'irreclamadas', size: 7 }),
    hills(820, 300, { count: 10, spreadX: 30, spreadY: 40, seed: 'irr-colinas' }),
    hills(760, 470, { count: 10, spreadX: 60, spreadY: 18, seed: 'heladas' }),

    // océanos y mares
    seaLabel(500, 66, 'Profundidades del Norte', { size: 16, spacing: 4 }),
    seaLabel(500, 600, 'Profundidades del Sur', { size: 16, spacing: 4 }),
    seaLabel(800, 128, 'Océano de Aguavapor', { size: 13, rotate: 20 }),
    label(968, 330, 'Océano de los Orígenes', { cls: 'lbl lbl-alert', size: 12, rotate: 90 }),
    seaLabel(36, 300, 'Océano Interminable', { size: 13, rotate: -90 }),
    seaLabel(180, 400, 'Mar Aimiano', { size: 11, rotate: 64 }),
    seaLabel(560, 140, 'Islas Reshi', { size: 12 }),
    seaLabel(456, 236, 'Mar Reshi', { size: 11 }),
    seaLabel(436, 310, 'Lagopuro', { size: 9 }),
    seaLabel(612, 447, 'Mar de Tarat', { size: 9 }),
    seaLabel(705, 512, 'Estrecho de Longbrow', { size: 8 }),

    // naciones y regiones
    regionLabel(100, 384, 'Aimia', { size: 11 }),
    regionLabel(220, 330, 'Shinovar', { size: 11, rotate: -80 }),
    label(250, 300, 'Montañas Brumosas', { cls: 'lbl lbl-small', size: 8, rotate: 74 }),
    regionLabel(262, 226, 'Iri', { size: 12 }),
    regionLabel(364, 200, 'Rira', { size: 11 }),
    regionLabel(344, 282, 'Babatharnam', { size: 9, spacing: 2 }),
    regionLabel(436, 282, 'Marabethia', { size: 8, spacing: 2 }),
    regionLabel(420, 338, 'Yulay', { size: 8 }),
    regionLabel(318, 354, 'Desh', { size: 8 }),
    regionLabel(300, 384, 'Yezier', { size: 7 }),
    regionLabel(268, 402, 'Alm', { size: 7 }),
    regionLabel(266, 438, 'Liafor', { size: 7 }),
    regionLabel(232, 449, 'Steen', { size: 7 }),
    regionLabel(332, 442, 'Tashikk', { size: 8 }),
    regionLabel(380, 481, 'Tukar', { size: 9 }),
    regionLabel(418, 424, 'Emul', { size: 9 }),
    regionLabel(456, 474, 'Marat', { size: 9 }),
    regionLabel(488, 440, 'Hexi Mayor', { size: 7, spacing: 2 }),
    regionLabel(480, 424, 'Tu Fallia', { size: 7, spacing: 2 }),
    regionLabel(548, 421, 'Triax', { size: 8 }),
    regionLabel(520, 312, 'Tu Bayla', { size: 9 }),
    regionLabel(592, 352, 'Bavland', { size: 7 }),
    regionLabel(620, 296, 'Jah Keved', { size: 12 }),
    label(664, 344, 'Picos Comecuernos', { cls: 'lbl lbl-small', size: 8, rotate: -84 }),
    regionLabel(726, 214, 'Herdaz', { size: 9 }),
    regionLabel(746, 490, 'Tierras Heladas', { size: 11 }),
    regionLabel(856, 340, 'Colinas Irreclamadas', { size: 7, spacing: 2, rotate: -70 }),
    regionLabel(624, 540, 'Thaylenah', { size: 9 }),

    // ciudades (sin página propia, por ahora)
    townDot(318, 142, 'Rall Elorim', { size: 8, dy: -6 }),
    townDot(262, 194, 'Kasitor', { size: 8, dy: -6 }),
    townDot(273, 256, 'Eila', { size: 8, dy: 11 }),
    townDot(423, 193, 'Kurth', { size: 8, dy: -6 }),
    townDot(325, 296, 'Panatham', { size: 8, dy: 11 }),
    townDot(481, 336, 'Fu Namir', { size: 8, dy: 11 }),
    townDot(443, 372, 'Zawfix', { size: 8, dy: 11 }),
    townDot(377, 415, 'Azimir', { size: 8, dy: 11 }),
    townDot(340, 430, 'Yeddaw', { size: 7, dy: -6 }),
    townDot(361, 454, 'Sesemalex Dar', { size: 7, dy: 10 }),
    townDot(524, 279, 'Ru Parat', { size: 8, dy: 11 }),
    townDot(592, 302, 'Elanar', { size: 8, dy: 11 }),
    townDot(643, 334, 'Valath', { size: 8, dy: 11 }),
    townDot(592, 392, 'Silnasen', { size: 8, dy: 11 }),
    townDot(626, 418, 'Vedenar', { size: 8, dy: -6 }),
    townDot(656, 418, 'Dumadari', { size: 7, dy: 10 }),
    townDot(678, 447, 'Karanak', { size: 7, dy: 10 }),
    townDot(677, 219, 'Northgrip', { size: 7, dy: 10 }),
    townDot(757, 280, 'Revolar', { size: 8, dy: 11 }),
    townDot(788, 314, 'Kholinar', { size: 9, dy: -6 }),
    townDot(831, 321, 'Shulin', { size: 7, dy: 10 }),
    townDot(862, 266, 'Varikev', { size: 7, dy: 10 }),
    townDot(774, 380, 'Rathalas', { size: 8, dy: 11 }),
    townDot(899, 390, 'Sombra del Alba', { size: 7, dy: -6, anchor: 'end' }),
    townDot(898, 466, 'Nueva Natanan', { size: 7, dy: 23, anchor: 'end' }),
    townDot(627, 518, 'Klna', { size: 7, dy: -6 }),

    compass(70, 120, 30),
    cartouche(140, 560, 'Roshar', 'Guiado por el mapa de Juramentada'),
    frame(1000, 640),
  ].join('');
}

const HOTSPOTS = [
  { place: 'alezkar', x: 744, y: 346, area: areaPath(AREA.alezkar, 'a-alezkar') },
  { place: 'llanuras-quebradas', x: 826, y: 444, area: areaPath(AREA.llanuras, 'a-llanuras') },
  { place: 'azir', x: 392, y: 380, area: areaPath(AREA.azir, 'a-azir'), labelPos: 'above' },
  { place: 'urithiru', x: 462, y: 395, labelPos: 'right' },
  { place: 'kharbranth', x: 582, y: 468 },
  { place: 'ciudad-thaylen', x: 579, y: 518, labelPos: 'left' },
];

const base = { width: 1000, height: 640, maxZoom: 6, theme: THEMES.roshar, hotspots: HOTSPOTS };

export default {
  id: 'roshar',
  parent: 'sistema-roshar',
  space: {
    orbit: 20,
    radius: 1.8,
    moons: [
      { name: 'Salas', radius: 0.3, distance: 3.4, color: '#a47ce0', note: 'Violeta' },
      { name: 'Nomon', radius: 0.48, distance: 4.5, color: '#d8e8ff', note: 'Blanco azulada, la mayor' },
      { name: 'Mishim', radius: 0.24, distance: 5.6, color: '#7fd890', note: 'Verde, la más pequeña' },
    ],
  },
  kind: 'planeta',
  view: 'map',
  name: 'Roshar',
  summary:
    'Un mundo de piedra y tormentas. Las altas tormentas barren el supercontinente desde el Origen, en el este, y la vida se adapta a ellas: plantas que se esconden, animales con caparazón.',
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
  map: { ...base, art: () => art() },
  states: [
    {
      to: 'era-soledad',
      summary:
        'Los Caballeros Radiantes son una leyenda lejana y las Desolaciones parecen cosa del pasado. Las naciones vorin, Azir y sus vecinos comercian y guerrean como siempre.',
    },
    {
      from: 'guerra-venganza',
      to: 'guerra-venganza',
      summary:
        'Alezkar, unificada por Gavilar y Dalinar, lleva sus ejércitos a las Llanuras Quebradas para vengar al rey asesinado. Jah Keved se hunde en una guerra civil.',
    },
    {
      from: 'tormenta-eterna',
      summary:
        'La Tormenta Eterna sopla en sentido contrario a las altas tormentas. Los parshmenios despiertan como cantores, regresan los Fusionados y toman Alezkar y Herdaz.',
      facts: [
        'Ocupadas: Alezkar y Herdaz',
        'La coalición de Dalinar une a Azir, Thaylenah y otros reinos',
        'Esquirlas: Honor y Cultivación; Odium, confinado en Braize',
      ],
      globe: {
        radius: 7.2, seed: 'roshar', sea: ['#06303d', '#1d8a96'], land: ['#76624a', '#cdb68c'],
        seaLevel: 0.52, freq: 1.9, continent: { lon: 0.4, lat: 0.1, cut: 0.35, strength: 0.5 },
        ice: 0.08, clouds: { color: '#e4d4ff', amount: 0.42, stormy: true }, atmosphere: '#a98bff',
      },
      map: { ...base, art: () => art({ occupied: ['alezkar', 'herdaz'] }) },
    },
    {
      from: 'ritmo-guerra',
      summary:
        'Un año de guerra. Odium controla Alezkar, Herdaz, Jah Keved (tras la traición de Taravangian), Iri y Marat. La coalición resiste en Azir, Thaylenah y las Llanuras Quebradas, y el frente se estanca en Emul.',
      facts: [
        'Bajo Odium: Alezkar, Herdaz, Jah Keved, Iri y Marat',
        'Coalición: Azir y sus vecinos, Thaylenah, las Llanuras',
        'Frente principal: Emul',
      ],
      map: { ...base, art: () => art({ occupied: ['alezkar', 'herdaz', 'jahKeved', 'iri', 'marat'] }) },
    },
  ],
};
