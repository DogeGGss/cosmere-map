import { THEMES } from '../themes.js';
import {
  coast, trail, circlePts, landmass, regionLabel, seaLabel, label, townDot, mountains, mountainChain,
  volcano, speckle, hills, graticule, compass, cartouche, frame,
} from '../../art/svg.js';

/*
 * Los dos mapas de Scadrial se orientan con los mapas oficiales (el del
 * Imperio Final y el de la Cuenca de Elendel): la forma de las costas, los
 * nombres y dónde queda cada lugar. Las coordenadas se escriben en el marco
 * de esos mapas y se convierten al nuestro con FE() y BA(); el dibujo es
 * propio.
 */

/* ---------- Era 1: el Imperio Final ---------- */

const FE = (x, y) => [x - 50, 25 + (y - 40) * 0.86];
const fe = (pts) => pts.map(([x, y]) => FE(x, y));

const EMPIRE = fe([
  [190, -20], [175, 40], [200, 90], [180, 130], [206, 170], [178, 215], [196, 250], [170, 290], [202, 330], [186, 370], [200, 410], [178, 445], [205, 478], [280, 493], [349, 522],
  [410, 511], [470, 520], [497, 524], [514, 550], [523, 593], [549, 636], [575, 690], [600, 780],
  [935, 780], [952, 700], [924, 650], [946, 600], [912, 540], [940, 480], [920, 430], [950, 380], [924, 330], [942, 280], [912, 230], [946, 170], [922, 110], [942, 50], [930, -20],
]);
const SOUTH_LAND = fe([[90, 560], [180, 552], [262, 572], [330, 585], [382, 620], [405, 672], [422, 780], [90, 780]]);
const LAKES = [
  [550, 372, 50, 46, 'tyrian'], [662, 367, 22, 13, 'luthadel'], [690, 476, 15, 55, 'este'],
];

const RIVERS_E1 = [
  [[935, 368], [850, 375], [760, 382], [700, 378], [680, 370]],
  [[644, 372], [622, 391], [600, 425], [575, 452], [548, 470], [520, 500], [505, 524]],
  [[657, 95], [640, 160], [600, 225], [580, 290], [575, 330]],
  [[502, 385], [460, 382], [428, 365], [390, 385], [360, 420], [330, 470]],
  [[800, 250], [760, 300], [736, 311], [700, 345], [675, 362]],
];

const BORDERS_E1 = [
  [[195, 150], [420, 140], [600, 165], [800, 130], [930, 120]],
  [[500, 158], [512, 300], [480, 440], [430, 505]],
  [[512, 300], [600, 300], [690, 335], [780, 362], [935, 380]],
  [[540, 560], [640, 476], [760, 452], [930, 445]],
  [[480, 440], [560, 412], [610, 410]],
];

const ASHMOUNTS = [
  ['Torinost', 551, 215], ['Kalling', 688, 271], ['Orag', 418, 290], ['Zerinah', 458, 489],
  ['Faleast', 644, 515], ['Doriel', 575, 580],
];

/* [nombre, x, y, opciones de la etiqueta] en el marco del mapa oficial */
const TOWNS_E1 = [
  ['Ciudad Fadrex', 428, 365, { dy: 18 }],
  ['Urteau', 736, 311, { dy: -9 }],
  ['Tremredare', 335, 306, { dy: -9 }],
  ['Austrex', 549, 463, { dx: -7, dy: 4, anchor: 'end' }],
  ['Lekal', 540, 502, { dx: -7, dy: 4, anchor: 'end' }],
  ['Tathingdwen', 657, 100, { dx: 8, dy: 4, anchor: 'start' }],
  ['Pozos de Hathsin', 553, 312, { dx: -8, dy: 4, anchor: 'end' }],
  ['Arguois', 621, 297, { dy: -9 }],
  ['Haverfrex', 657, 317, { dx: 8, dy: 4, anchor: 'start' }],
  ['Holstep', 636, 345, { dx: 8, dy: 4, anchor: 'start' }],
  ['Tresting', 584, 335, { dx: -6, dy: 14, anchor: 'end' }],
  ['Valtroux', 625, 357, { dx: 8, dy: 10, anchor: 'start' }],
  ['Fellise', 593, 406, { dx: -7, dy: 4, anchor: 'end' }],
  ['Suisna', 636, 429, { dx: 8, dy: 4, anchor: 'start' }],
  ['Longsfollow', 553, 435, { dx: -7, dy: 4, anchor: 'end' }],
  ['Chardees', 439, 346, { dy: -9 }],
  ['Chakath', 350, 358, { dy: -9 }],
  ['Mantiz', 369, 398, { dy: 15 }],
  ['Garthwood', 557, 520, { dy: 15 }],
  ['Vetitan', 588, 505, { dx: 8, dy: 4, anchor: 'start' }],
  ['Erlac', 750, 567, { dx: 8, dy: 4, anchor: 'start' }],
  ['Urbene', 791, 615, { dx: 8, dy: 4, anchor: 'start' }],
  ['Convento de Seran', 761, 658, { dy: 15 }],
];

const LUTHADEL = FE(622, 391).map(Math.round);

function empireArt() {
  const lakeShape = ([x, y, rx, ry, s]) => coast(fe(circlePts(x, y, rx, ry, 10)), { seed: `lago-${s}`, depth: 2, amount: 0.12 });
  const onLand = (x, y) => y > 20 && y < 620 && x > 150 && x < 880;
  const [tx, ty] = FE(554, 372);
  return [
    graticule(1000, 640),
    `<circle class="sun-haze" cx="880" cy="70" r="150"/><circle class="sun-haze" cx="880" cy="70" r="80"/>`,
    landmass(coast(EMPIRE, { seed: 'imperio', depth: 3, amount: 0.16 })),
    landmass(coast(SOUTH_LAND, { seed: 'tierra-sur', depth: 3, amount: 0.12 })),
    LAKES.map((l) => `<path class="water" d="${lakeShape(l)}"/>`).join(''),
    speckle('ceniza', 900, onLand, { cls: 'ash', r: [0.6, 2] }),
    RIVERS_E1.map((pts, i) => `<path class="river-thin" d="${trail(fe(pts), { seed: `rio-e1-${i}` })}"/>`).join(''),
    BORDERS_E1.map((pts, i) => `<path class="border" d="${trail(fe(pts), { seed: `dom-${i}` })}"/>`).join(''),
    mountainChain(fe([[230, 60], [360, 45], [480, 70], [560, 40], [700, 60], [820, 45], [910, 80]]), { seed: 'terris', size: 12, step: 22 }),
    mountainChain(fe([[215, 120], [240, 200], [225, 290], [250, 380]]), { seed: 'oeste', size: 10, step: 20 }),
    mountainChain(fe([[880, 170], [900, 260], [870, 330]]), { seed: 'norte-e', size: 10, step: 20 }),
    mountains(...FE(300, 650), { count: 12, spreadX: 80, spreadY: 25, seed: 'sur-m', size: 10 }),
    mountains(...FE(860, 560), { count: 8, spreadX: 40, spreadY: 40, seed: 'este-m', size: 9 }),
    hills(...FE(470, 250), { count: 14, spreadX: 50, spreadY: 40, seed: 'colinas-o' }),
    ASHMOUNTS.map(([, x, y]) => volcano(...FE(x, y), 14)).join(''),
    volcano(tx, ty + 6, 12),
    ASHMOUNTS.map(([n, x, y]) => { const [px, py] = FE(x, y); return label(px, py + 14, n, { cls: 'lbl lbl-small', size: 10 }); }).join(''),
    label(tx, ty + 22, 'Tyrian', { cls: 'lbl lbl-small', size: 10 }),
    regionLabel(...FE(560, 72), 'Dominio de Terris', { size: 12 }),
    regionLabel(...FE(790, 225), 'Dominio Norte', { size: 12 }),
    regionLabel(...FE(330, 235), 'Dominio Oeste', { size: 12 }),
    regionLabel(...FE(740, 418), 'Dominio Central', { size: 11 }),
    regionLabel(...FE(300, 450), 'Dominio Sur', { size: 12 }),
    regionLabel(...FE(800, 520), 'Dominio Este', { size: 12 }),
    seaLabel(...FE(462, 598), 'Mar del Sur', { size: 14 }),
    TOWNS_E1.map(([n, x, y, o]) => townDot(...FE(x, y), n, { size: 10, ...o })).join(''),
    label(500, 626, 'La ceniza cae del cielo y las brumas cubren todo cada noche', { cls: 'lbl lbl-note', size: 12 }),
    compass(945, 585, 26),
    cartouche(130, 50, 'Scadrial', 'El Imperio Final'),
    frame(1000, 640),
  ].join('');
}

/* ---------- Era 2: la Cuenca de Elendel ---------- */

const BA = (x, y) => [290 + x * 0.55, 10 + (y - 40) * 0.55];
const ba = (pts) => pts.map(([x, y]) => BA(x, y));

/* Los mares del oeste (Tomend y Lennes) y el mar Tyrian, al norte. */
const WEST_SEA = ba([
  [-620, 640], [-200, 600], [60, 650], [150, 668], [197, 690], [232, 742], [262, 790], [240, 815], [200, 828],
  [150, 830], [127, 846], [172, 870], [200, 894], [156, 961], [121, 1000], [160, 1030], [190, 1049], [262, 1100],
  [318, 1135], [340, 1250], [-620, 1250],
]);
const TYRIAN_SEA = ba(circlePts(330, 50, 110, 42, 12));
const NORTH_LAKES = [[260, 250, 34, 14], [560, 200, 40, 12], [140, 330, 30, 10]];

const RIM = [
  [[-300, 500], [-100, 480], [0, 470], [100, 450], [200, 410], [300, 385], [400, 360]],
  [[420, 385], [520, 400], [620, 440], [700, 490], [740, 560]],
  [[748, 590], [756, 700], [748, 820], [732, 930]],
  [[720, 960], [680, 1010], [630, 1050], [590, 1090]],
];

const ELENDEL = BA(271, 793);
const RAILS = [
  [[271, 793], [240, 700], [210, 609], [194, 494]],
  [[271, 793], [303, 768], [330, 680], [340, 579], [385, 434], [456, 267], [490, 108]],
  [[271, 793], [380, 720], [450, 653], [520, 560], [600, 470]],
  [[271, 793], [274, 893], [335, 945], [345, 1100]],
  [[271, 793], [386, 899], [470, 960], [577, 933], [646, 974]],
  [[271, 793], [459, 796], [581, 759], [738, 737]],
  [[271, 793], [169, 643], [101, 522]],
  [[228, 232], [337, 223], [410, 240], [456, 267]],
  [[456, 267], [577, 228], [692, 311]],
];
const IRONGATE = [[1000, 700], [738, 737], [650, 752], [581, 759], [500, 765], [433, 768], [350, 780], [271, 793]];

/* [nombre, x, y, opciones] en el marco del mapa oficial */
const TOWNS_E2 = [
  ['Dryport', 303, 768, { dx: 7, dy: -5, anchor: 'start' }],
  ['Steine', 459, 796, { dy: 15 }],
  ['Vindiel-Cameux', 305, 842, { dx: 7, dy: 4, anchor: 'start' }],
  ['Doxonar', 274, 893, { dx: -7, dy: 4, anchor: 'end' }],
  ['Doriel', 386, 899, { dx: 7, dy: 4, anchor: 'start' }],
  ['Tarier', 335, 945, { dy: 15 }],
  ['Elmsdel', 577, 933, { dy: -8 }],
  ['Garmet', 646, 974, { dy: 15 }],
  ['Bilming', 133, 847, { dx: -7, dy: 4, anchor: 'end' }],
  ['Wyllion', 169, 643, { dx: -7, dy: 4, anchor: 'end' }],
  ['Zarlomu', 210, 609, { dx: 7, dy: 4, anchor: 'start' }],
  ['Alendel', 340, 579, { dx: 7, dy: 4, anchor: 'start' }],
  ['Rashekin', 450, 653, { dx: 7, dy: 4, anchor: 'start' }],
  ['Mycondwel', 101, 522, { dy: -8 }],
  ['Tathingdwel', 194, 494, { dy: -8 }],
  ['Drypost', 385, 434, { dx: 7, dy: 4, anchor: 'start' }],
  ['True Madil', 456, 267, { dx: 7, dy: 4, anchor: 'start' }],
  ['Callingfale', 490, 108, { dx: 7, dy: 4, anchor: 'start' }],
  ['Covingtar', 337, 223, { dy: -8 }],
  ['Weathering', 228, 232, { dx: -7, dy: 4, anchor: 'end' }],
  ['Feltrel', 141, 300, { dy: 15 }],
  ['Recodo de Isaeuc', 577, 228, { dy: -8 }],
  ['Far Dorest', 692, 311, { dx: -7, dy: 4, anchor: 'end' }],
  ['Faradan', 703, 362, { dy: 15 }],
];

function basinArt() {
  const inBasin = (x, y) => {
    const [cx, cy] = BA(420, 800);
    return ((x - cx) / 190) ** 2 + ((y - cy) / 190) ** 2 < 1;
  };
  return [
    graticule(1000, 640),
    `<rect class="land-plain" width="1000" height="640"/>`,
    `<path class="land-hi" d="${coast(ba(circlePts(420, 800, 330, 340, 16)), { seed: 'cuenca', depth: 2, amount: 0.08 })}"/>`,
    `<path class="water" d="${coast(WEST_SEA, { seed: 'mar-oeste', depth: 3, amount: 0.08 })}"/>`,
    `<path class="water" d="${coast(TYRIAN_SEA, { seed: 'mar-tyrian', depth: 2, amount: 0.1 })}"/>`,
    NORTH_LAKES.map(([x, y, rx, ry], i) => `<path class="water" d="${coast(ba(circlePts(x, y, rx, ry, 8)), { seed: `lago-n${i}`, depth: 2, amount: 0.15 })}"/>`).join(''),
    speckle('campos', 340, inBasin, { cls: 'field', r: [2, 4.5] }),
    `<path class="river-thin" d="${trail(ba(IRONGATE), { seed: 'irongate' })}"/>`,
    RAILS.map((pts, i) => {
      const d = trail(ba(pts), { seed: `riel${i}`, depth: 1, amount: 0.04 });
      return `<path class="rail-bed" d="${d}"/><path class="rail" d="${d}"/>`;
    }).join(''),
    RIM.map((pts, i) => mountainChain(ba(pts), { seed: `borde${i}`, size: 11, step: 18 })).join(''),
    mountains(...BA(520, 210), { count: 8, spreadX: 30, spreadY: 14, seed: 'isaeuc', size: 9 }),
    mountains(...BA(640, 380), { count: 8, spreadX: 40, spreadY: 25, seed: 'faradan', size: 9 }),
    mountains(...BA(950, 300), { count: 16, spreadX: 70, spreadY: 140, seed: 'asperos-e', size: 10 }),
    mountains(...BA(980, 900), { count: 14, spreadX: 60, spreadY: 140, seed: 'asperos-se', size: 10 }),
    mountains(...BA(-300, 300), { count: 14, spreadX: 90, spreadY: 90, seed: 'asperos-o', size: 10 }),
    hills(...BA(300, 330), { count: 16, spreadX: 70, spreadY: 30, seed: 'colinas-n' }),
    TOWNS_E2.map(([n, x, y, o]) => townDot(...BA(x, y), n, { size: 10, ...o })).join(''),
    regionLabel(...BA(420, 700), 'Cuenca de Elendel', { size: 15, spacing: 6 }),
    regionLabel(...BA(400, 330), 'Ásperos del Norte', { size: 13 }),
    regionLabel(...BA(900, 1060), 'Ásperos del Sur', { size: 12 }),
    regionLabel(...BA(-280, 420), 'Los Ásperos', { size: 12 }),
    label(...BA(150, 440), 'Cordillera Channerel', { cls: 'lbl lbl-small', size: 10, rotate: -20 }),
    label(...BA(600, 455), 'Cordillera Faleast', { cls: 'lbl lbl-small', size: 10, rotate: 28 }),
    label(...BA(690, 1050), 'Cordillera Seran', { cls: 'lbl lbl-small', size: 10, rotate: -45 }),
    label(...BA(600, 745), 'Río Irongate', { cls: 'lbl lbl-small', size: 10, rotate: -5 }),
    seaLabel(...BA(-40, 790), 'Mar de Tomend', { size: 14 }),
    seaLabel(...BA(-40, 1090), 'Mar de Lennes', { size: 14 }),
    seaLabel(...BA(330, 52), 'Mar Tyrian', { size: 11 }),
    label(...BA(-260, 1180), '↓ Al sur, más allá del océano, el Continente Sur', { cls: 'lbl lbl-note', size: 11 }),
    compass(945, 585, 26),
    cartouche(130, 50, 'Scadrial', 'La Cuenca de Elendel'),
    frame(1000, 640),
  ].join('');
}

export default {
  id: 'scadrial',
  parent: 'sistema-scadrial',
  space: { orbit: 16, radius: 1.8 },
  kind: 'planeta',
  view: 'map',
  name: 'Scadrial',
  summary: 'El mundo de la alomancia, la feruquimia y la hemalurgia.',
  facts: ['Esquirlas: Conservación y Ruina'],
  books: ['Nacidos de la Bruma'],
  states: [
    {
      to: 'imperio-final',
      // Rashek acercó el planeta al sol para quemar la Profundidad; Armonía corrigió la órbita.
      space: { orbit: 11, radius: 1.8 },
      summary:
        'El Imperio Final del Lord Legislador: cielo rojizo, lluvia de ceniza de los montes de ceniza y brumas cada noche. Las plantas son marrones y los skaa viven esclavizados.',
      facts: [
        'Esquirlas: Conservación y Ruina',
        'Gobernante: el Lord Legislador, desde Luthadel',
        'Dividido en dominios: Central, Norte, Sur, Este, Oeste y Terris',
        'Los Pozos de Hathsin, al norte de Luthadel, son la única fuente de atium',
        'Rashek acercó el planeta al sol; los montes de ceniza tapan su luz',
        'Magia: alomancia, feruquimia y hemalurgia',
      ],
      books: ['El Imperio Final', 'El Pozo de la Ascensión', 'El Héroe de las Eras'],
      globe: {
        radius: 6.4, seed: 'scadrial', sea: ['#1b1410', '#3a2b20'], land: ['#3b2f28', '#6b5848'],
        seaLevel: 0.44, ash: 0.6, ashColor: '#17110e', clouds: { color: '#5a4a40', amount: 0.5 }, atmosphere: '#d0602e',
      },
      map: { width: 1000, height: 640, maxZoom: 6, theme: THEMES.scadrialAsh, art: empireArt, hotspots: [{ place: 'luthadel', x: LUTHADEL[0], y: LUTHADEL[1], labelPos: 'above' }] },
    },
    {
      from: 'era-2',
      summary:
        'Tras la Catacendre, Sazed rehízo el mundo como Armonía. Siglos después, la Cuenca de Elendel, rodeada por los Ásperos, vive una revolución industrial: ferrocarriles, electricidad y alomancia.',
      facts: [
        'Esquirla: Armonía (Conservación y Ruina unidas)',
        'Capital: Elendel, en la costa del Mar de Tomend',
        'El ferrocarril une Elendel con los pueblos de la cuenca y de los Ásperos',
        'Magia: alomancia, feruquimia y hemalurgia',
      ],
      books: ['Aleación de ley', 'Sombras de identidad', 'Brazales de duelo', 'El metal perdido'],
      globe: {
        radius: 6.4, seed: 'scadrial', sea: ['#0a2a4f', '#2b6fa1'], land: ['#3f6b3a', '#b0a070'],
        seaLevel: 0.48, ice: 0.1, clouds: { color: '#ffffff', amount: 0.3 }, atmosphere: '#8fc4ff',
      },
      map: { width: 1000, height: 640, maxZoom: 6, theme: THEMES.scadrialHarmony, art: basinArt, hotspots: [{ place: 'elendel', x: Math.round(ELENDEL[0]), y: Math.round(ELENDEL[1]) }] },
    },
    {
      from: 'metal-perdido',
      summary: 'La época de El metal perdido: Elendel enfrenta la amenaza del Grupo y de un dios extraño, Trell.',
    },
  ],
};
