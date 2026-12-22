import { THEMES } from '../themes.js';
import {
  coast, jagged, trail, circlePts, landmass, regionLabel, seaLabel, label, townDot,
  volcano, speckle, graticule, compass, cartouche, frame,
} from '../../art/svg.js';
import { ground } from '../../art/terrain.js';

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

/*
 * El mar entra por el oeste y forma un golfo que llega casi al centro; al
 * fondo, el Dominio Remoto cierra el cuadro. Al norte y al este la tierra
 * sigue más allá del borde. Las costas son un dibujo propio.
 */
const EMPIRE = fe([
  [-60, 128], [40, 150], [82, 142], [118, 176], [158, 170], [182, 212], [174, 250], [200, 286], [184, 326], [206, 362], [190, 402], [212, 436], [204, 466],
  [236, 496], [280, 490], [312, 514], [349, 520], [378, 504], [410, 512], [438, 530], [470, 518], [497, 526], [520, 548], [508, 574], [526, 596],
  [562, 606], [548, 634], [580, 652], [612, 648], [620, 676], [584, 690], [560, 712], [520, 704], [492, 722], [452, 712], [424, 732], [384, 720],
  [344, 738], [300, 728], [268, 748], [240, 800], [1120, 800], [1120, -60], [-60, -60],
]);
const ISLANDS = [
  [[168, 612], [208, 590], [246, 602], [286, 588], [330, 598], [368, 614], [412, 634], [424, 658], [396, 668], [380, 686], [334, 682], [296, 698], [252, 688], [222, 668], [186, 666], [158, 644]],
  [[108, 528], [140, 518], [158, 534], [146, 556], [118, 566], [96, 552]],
  circlePts(428, 586, 13, 9, 7), circlePts(74, 634, 22, 15, 9), circlePts(474, 648, 11, 9, 7), circlePts(126, 706, 14, 10, 7), circlePts(462, 598, 7, 6, 6),
];
const LAKES = [
  // el lago Tyrian abraza al monte por el oeste y el sur
  [[520, 326], [537, 332], [540, 350], [530, 366], [532, 386], [548, 397], [566, 394], [580, 384], [587, 396], [577, 411], [554, 420], [526, 417], [502, 403], [489, 382], [497, 360], [511, 346]],
  circlePts(662, 367, 22, 13, 10),
  // el Lago Negro
  [[694, 420], [706, 440], [702, 466], [712, 492], [704, 520], [690, 532], [680, 510], [686, 484], [676, 458], [682, 432]],
  // el lago del norte del río Seran
  [[884, 560], [908, 552], [926, 570], [920, 594], [932, 612], [912, 628], [890, 616], [896, 594], [878, 582]],
];

const RIVERS_E1 = [
  [[1120, 330], [1020, 352], [935, 368], [850, 375], [760, 382], [700, 378], [680, 370]],
  [[644, 372], [622, 391], [600, 425], [575, 452], [548, 470], [520, 500], [505, 524]],
  [[657, 95], [640, 160], [600, 225], [580, 290], [570, 326], [538, 342]],
  [[892, 620], [874, 650], [880, 690], [856, 724], [850, 780]],
  [[494, 392], [478, 388], [460, 384], [428, 372], [390, 388], [360, 420], [340, 470], [330, 514]],
  [[800, 250], [760, 300], [736, 311], [700, 345], [675, 362]],
];

const BORDERS_E1 = [
  [[195, 150], [420, 140], [600, 165], [800, 130], [930, 120], [1120, 96]],
  [[930, 120], [948, 250], [935, 380], [952, 445], [940, 590], [962, 700], [950, 800]],
  [[500, 158], [512, 300], [480, 440], [430, 505]],
  [[512, 300], [600, 300], [690, 335], [780, 362], [935, 380]],
  [[540, 560], [640, 476], [760, 452], [930, 445]],
  [[480, 440], [560, 412], [610, 410]],
];

const ASHMOUNTS = [
  ['Torinost', 551, 215], ['Kalling', 688, 271], ['Morag', 418, 290], ['Zerinah', 458, 489],
  ['Faleast', 644, 515], ['Doriel', 575, 580],
];

/* [nombre, x, y, opciones de la etiqueta] en el marco del mapa oficial */
const TOWNS_E1 = [
  ['Tremredare', 335, 306, { dy: -9 }],
  ['Austrex', 549, 463, { dx: -7, dy: 4, anchor: 'end' }],
  ['Lekal', 540, 502, { dx: -7, dy: 4, anchor: 'end' }],
  ['Tathingdwen', 657, 100, { dx: 8, dy: 4, anchor: 'start' }],
  ['Pozos de Hathsin', 553, 312, { dx: -8, dy: 4, anchor: 'end' }],
  ['Arguois', 621, 297, { dy: -9 }],
  ['Haverfrex', 657, 317, { dx: 8, dy: 4, anchor: 'start' }],
  ['Holstep', 636, 345, { dx: 8, dy: 4, anchor: 'start' }],
  ['Tresting', 584, 322, { dy: -8 }],
  ['Valtroux', 625, 357, { dx: 8, dy: 10, anchor: 'start' }],
  ['Fellise', 593, 406, { dy: 14 }],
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
const URTEAU = FE(736, 311).map(Math.round);
const FADREX = FE(428, 365).map(Math.round);
const TYRIAN = [557, 370];

const COAST_E1 = {
  empire: jagged(EMPIRE, { seed: 'imperio', amount: 0.09, detail: 6, bite: 0.5 }),
  islands: ISLANDS.map((pts, i) => jagged(fe(pts), { seed: `isla-sur-${i}`, amount: 0.09, detail: 5, bite: 0.5 })),
  lakes: LAKES.map((pts, i) => coast(fe(pts), { seed: `lago-${i}`, depth: 2, amount: 0.08 })),
};

/*
 * Geografía del Imperio Final: tierra parda cubierta de ceniza, más negra
 * alrededor de los montes de ceniza y del centro, donde están las
 * plantaciones; más rojiza y seca al oeste, y fría y pelada en las montañas
 * de Terris. Sin nieve en las cumbres: lo que cae es ceniza.
 */
const TERRAIN_E1 = {
  key: 'scadrial-imperio',
  seed: 'imperio-terreno',
  snow: 0,
  land: [COAST_E1.empire, ...COAST_E1.islands],
  base: { color: '#4d3f36', tex: 'rock' },
  zones: [
    { name: 'Terris', pts: fe([[170, -30], [940, -30], [935, 120], [800, 128], [600, 160], [420, 138], [190, 150]]), color: '#453f3b', tex: 'mountain' },
    { name: 'Oeste', pts: fe([[190, 150], [420, 140], [505, 170], [512, 300], [480, 440], [420, 500], [190, 440]]), color: '#604636', tex: 'sand' },
    { name: 'Norte', pts: fe([[505, 165], [800, 130], [935, 125], [935, 375], [780, 360], [690, 335], [512, 300]]), color: '#53473d', tex: 'grass' },
    { name: 'Este', pts: fe([[640, 480], [930, 445], [960, 600], [940, 780], [590, 780], [540, 570]]), color: '#57482f', tex: 'grass' },
    { name: 'Centro', pts: fe([[500, 300], [610, 300], [700, 338], [790, 365], [770, 450], [640, 476], [540, 520], [480, 440]]), color: '#413731', tex: 'grass' },
    { name: 'Plantaciones', pts: fe([[576, 330], [650, 330], [668, 420], [640, 450], [580, 440]]), color: '#54452f', tex: 'fields' },
    { name: 'Islas del Sur', pts: fe([[60, 570], [460, 575], [460, 780], [60, 780]]), color: '#5b4a3a', tex: 'sand' },
    { name: 'Dominio Creciente', pts: fe([[1120, -60], [962, -60], [946, 90], [968, 240], [944, 400], [966, 560], [948, 800], [1120, 800]]), color: '#574132', tex: 'rock' },
    ...[...ASHMOUNTS.map(([, x, y]) => [x, y]), TYRIAN].map(([x, y]) => ({ pts: fe(circlePts(x, y, 32, 30, 9)), color: '#2b2422', tex: 'rock' })),
  ],
  sea: { deep: '#16252e', shelf: '#45616c' },
  lakes: COAST_E1.lakes.map((d) => ({ d, color: '#2c434e' })),
  relief: [
    { chain: fe([[215, 62], [360, 45], [480, 72], [560, 42], [700, 62], [820, 45], [925, 82]]), width: 34, height: 1.25 },
    { chain: fe([[300, 18], [460, 22], [640, 12], [800, 16]]), width: 26, height: 0.8 },
    { chain: fe([[222, 130], [240, 200], [225, 290], [250, 390]]), width: 24, height: 1 },
    { chain: fe([[885, 170], [900, 260], [872, 335]]), width: 22, height: 0.9 },
    { chain: fe([[350, 210], [400, 235], [440, 225]]), width: 18, height: 0.55 },
    { blob: [...FE(290, 642), 70, 18], height: 0.6 },
    { blob: [...FE(860, 560), 42, 36], height: 0.75 },
    { blob: [...FE(428, 365), 20, 15], height: 0.6 }, // las rocas de Fadrex
    { blob: [...FE(690, 590), 50, 34], height: 0.3 },
    { blob: [...FE(640, 230), 44, 26], height: 0.3 },
    { blob: [...FE(330, 420), 46, 24], height: 0.25 },
    ...ASHMOUNTS.map(([, x, y]) => ({ blob: [...FE(x, y), 19, 17], height: 1.7 })),
    { blob: [...FE(...TYRIAN), 15, 14], height: 1.7 },
  ],
};

function empireArt() {
  const onLand = (x, y) => y > 20 && y < 620 && x > 30 && x < 970;
  const [tx, ty] = FE(...TYRIAN);
  return [
    ground(TERRAIN_E1),
    graticule(1000, 640),
    `<circle class="sun-haze" cx="880" cy="70" r="150"/><circle class="sun-haze" cx="880" cy="70" r="80"/>`,
    landmass(COAST_E1.empire, 'land-edge'),
    COAST_E1.islands.map((d) => landmass(d, 'land-edge')).join(''),
    COAST_E1.lakes.map((d) => `<path class="water-edge" d="${d}"/>`).join(''),
    RIVERS_E1.map((pts, i) => `<path class="river-thin" d="${trail(fe(pts), { seed: `rio-e1-${i}` })}"/>`).join(''),
    BORDERS_E1.map((pts, i) => {
      const d = jagged(fe(pts), { seed: `dom-${i}`, amount: 0.05, detail: 6, closed: false, bite: 0.18 });
      return `<path class="border-under major" d="${d}"/><path class="border major" d="${d}"/>`;
    }).join(''),
    speckle('ceniza', 850, onLand, { cls: 'ash', r: [0.5, 1.6] }),
    ASHMOUNTS.map(([, x, y]) => volcano(...FE(x, y), 14, { slopes: false })).join(''),
    volcano(tx, ty, 12, { slopes: false }),
    ASHMOUNTS.map(([n, x, y]) => { const [px, py] = FE(x, y); return label(px, py + 22, n, { cls: 'lbl lbl-small', size: 9 }); }).join(''),
    label(tx - 4, ty + 21, 'Tyrian', { cls: 'lbl lbl-small', size: 9 }),
    seaLabel(...FE(537, 412), 'Lago Tyrian', { size: 9, spacing: 0.2 }),
    seaLabel(...FE(700, 550), 'Lago Negro', { size: 10, spacing: 0.4 }),
    seaLabel(...FE(905, 646), 'Lago Seran', { size: 10, spacing: 0.4 }),
    regionLabel(...FE(560, 92), 'Dominio de Terris', { size: 12 }),
    regionLabel(...FE(810, 225), 'Dominio Norte', { size: 12 }),
    regionLabel(...FE(330, 262), 'Dominio Oeste', { size: 12 }),
    regionLabel(...FE(790, 442), 'Dominio Central', { size: 11 }),
    regionLabel(...FE(300, 450), 'Dominio Sur', { size: 12 }),
    regionLabel(...FE(800, 520), 'Dominio Este', { size: 12 }),
    seaLabel(...FE(352, 562), 'Mar del Sur', { size: 17 }),
    label(...FE(290, 668), 'Islas del Sur', { cls: 'lbl lbl-small', size: 11 }),
    regionLabel(...FE(142, 140), 'Dominio Lejano', { size: 9 }),
    regionLabel(...FE(1010, 330), 'Dominio Creciente', { size: 10, rotate: 90 }),
    regionLabel(...FE(660, 736), 'Dominio Remoto', { size: 10 }),
    TOWNS_E1.map(([n, x, y, o]) => townDot(...FE(x, y), n, { size: 10, ...o })).join(''),
    compass(945, 585, 26),
    cartouche(150, 50, 'Scadrial', 'El Imperio Final'),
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
const BILMING = BA(133, 847).map(Math.round);
const SERAN = BA(676, 1030).map(Math.round); // en el borde sur, donde el tren cruza la cordillera Seran
const RAILS = [
  [[271, 793], [240, 700], [210, 609], [194, 494]],
  [[271, 793], [303, 768], [330, 680], [340, 579], [385, 434], [456, 267], [490, 108]],
  [[271, 793], [380, 720], [450, 653], [520, 560], [600, 470]],
  [[271, 793], [274, 893], [335, 945], [345, 1100]],
  [[271, 793], [386, 899], [470, 960], [577, 933], [646, 974], [676, 1030]],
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
  ['Vindiel-Cameux', 305, 842, { dy: 15 }],
  ['Doxonar', 274, 893, { dx: -7, dy: 4, anchor: 'end' }],
  ['Doriel', 386, 899, { dx: 7, dy: 4, anchor: 'start' }],
  ['Tarier', 335, 945, { dy: 15 }],
  ['Elmsdel', 577, 933, { dy: -8 }],
  ['Garmet', 646, 974, { dy: 15 }],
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

/* La costa: el mar queda al oeste; la tierra sigue hasta más allá del cuadro. */
const COAST_E2 = {
  land: jagged(
    [...WEST_SEA.slice(0, -1), ...ba([[1420, 1280], [1420, -60], [-640, -60]])],
    { seed: 'mar-oeste', amount: 0.05, detail: 6, bite: 0.5 },
  ),
  tyrian: coast(TYRIAN_SEA, { seed: 'mar-tyrian', depth: 3, amount: 0.12 }),
  lakes: NORTH_LAKES.map(([x, y, rx, ry], i) => coast(ba(circlePts(x, y, rx, ry, 8)), { seed: `lago-n${i}`, depth: 2, amount: 0.15 })),
};

/*
 * Geografía de la Cuenca: Armonía la hizo fértil, así que adentro del anillo
 * de cordilleras hay campos, pasto y bosques. Afuera, los Ásperos: tierra
 * seca y dura, de colinas y polvo.
 */
const TERRAIN_E2 = {
  key: 'scadrial-cuenca',
  seed: 'cuenca-terreno',
  land: [COAST_E2.land],
  base: { color: '#7a6748', tex: 'sand' },
  zones: [
    { name: 'Ásperos del norte', pts: ba([[-640, -60], [1420, -60], [1420, 330], [700, 420], [400, 330], [100, 420], [-640, 480]]), color: '#80704f', tex: 'rock' },
    { name: 'Ásperos del este', pts: ba([[820, 380], [1420, 330], [1420, 1280], [860, 1280]]), color: '#816b48', tex: 'sand' },
    { name: 'Costa norte', pts: ba([[-640, 520], [40, 480], [140, 520], [120, 680], [-640, 660]]), color: '#6a7145', tex: 'grass' },
    { name: 'Cuenca', pts: ba([[110, 480], [300, 400], [420, 395], [600, 450], [700, 520], [745, 640], [750, 800], [725, 940], [650, 1030], [560, 1085], [400, 1150], [120, 1150], [90, 800]]), color: '#4c653a', tex: 'grass' },
    { name: 'Campos del Irongate', pts: ba([[230, 690], [420, 650], [640, 690], [640, 800], [480, 860], [290, 850]]), color: '#62753f', tex: 'fields' },
    { name: 'Campos del sur', pts: ba([[280, 870], [470, 880], [600, 900], [560, 1000], [360, 1010]]), color: '#5d703d', tex: 'fields' },
    { name: 'Campos del norte', pts: ba([[210, 520], [340, 480], [420, 540], [360, 630], [230, 620]]), color: '#5e713e', tex: 'fields' },
    { name: 'Bosques del este', pts: ba([[600, 520], [700, 560], [740, 700], [660, 680], [560, 600]]), color: '#3b5a33', tex: 'forest' },
    { name: 'Bosques del sur', pts: ba([[600, 830], [735, 820], [715, 940], [620, 910]]), color: '#3b5a33', tex: 'forest' },
    { name: 'Bosques de la costa', pts: ba([[150, 1010], [340, 1040], [400, 1150], [270, 1150]]), color: '#3d5d36', tex: 'forest' },
    ...RIM.map((pts) => ({ pts: ba([...pts.map(([x, y]) => [x - 18, y - 24]), ...[...pts].reverse().map(([x, y]) => [x + 18, y + 24])]), color: '#77705f', tex: 'mountain' })),
  ],
  sea: { deep: '#0b2740', shelf: '#2b7390' },
  lakes: [COAST_E2.tyrian, ...COAST_E2.lakes].map((d) => ({ d, color: '#2a6a88' })),
  relief: [
    ...RIM.map((pts) => ({ chain: ba(pts), width: 26, height: 1.2 })),
    { blob: [...BA(520, 200), 30, 14], height: 0.7 },
    { blob: [...BA(660, 400), 34, 20], height: 0.8 },
    // los Ásperos: serranías anchas y gastadas, no cordilleras
    { chain: ba([[880, 60], [960, 200], [900, 330], [980, 430]]), width: 62, height: 0.6 },
    { chain: ba([[1130, 120], [1220, 330], [1140, 560]]), width: 70, height: 0.55 },
    { blob: [...BA(930, 620), 46, 30], height: 0.45 },
    { chain: ba([[900, 860], [1000, 960], [940, 1120]]), width: 60, height: 0.55 },
    { blob: [...BA(1180, 860), 50, 60], height: 0.5 },
    { chain: ba([[-460, 180], [-340, 300], [-200, 330]]), width: 26, height: 0.8 },
    { blob: [...BA(-120, 180), 60, 30], height: 0.45 },
    { blob: [...BA(300, 320), 60, 18], height: 0.35 },
    { blob: [...BA(760, 160), 40, 26], height: 0.4 },
    { blob: [...BA(840, 1140), 60, 26], height: 0.4 },
  ],
};

function basinArt() {
  return [
    ground(TERRAIN_E2),
    graticule(1000, 640),
    landmass(COAST_E2.land, 'land-edge'),
    [COAST_E2.tyrian, ...COAST_E2.lakes].map((d) => `<path class="water-edge" d="${d}"/>`).join(''),
    `<path class="river-thin" d="${trail(ba(IRONGATE), { seed: 'irongate' })}"/>`,
    `<path class="river-thin" d="${trail(ba([[668, 1040], [610, 990], [540, 985], [470, 1000], [400, 960], [330, 870], [285, 800]]), { seed: 'rio-seran' })}" style="stroke-width:2"/>`,
    RAILS.map((pts, i) => {
      const d = trail(ba(pts), { seed: `riel${i}`, depth: 1, amount: 0.04 });
      return `<path class="rail-bed" d="${d}"/><path class="rail" d="${d}"/>`;
    }).join(''),
    TOWNS_E2.map(([n, x, y, o]) => townDot(...BA(x, y), n, { size: 10, ...o })).join(''),
    regionLabel(...BA(440, 700), 'Cuenca de Elendel', { size: 15, spacing: 6 }),
    regionLabel(...BA(400, 330), 'Ásperos del Norte', { size: 13 }),
    regionLabel(...BA(1000, 745), 'Ásperos del Sur', { size: 12 }),
    regionLabel(...BA(-280, 420), 'Los Ásperos', { size: 12 }),
    label(...BA(150, 412), 'Cordillera Channerel', { cls: 'lbl lbl-small', size: 10, rotate: -12 }),
    label(...BA(590, 408), 'Cordillera Faleast', { cls: 'lbl lbl-small', size: 10, rotate: 20 }),
    label(...BA(735, 1040), 'Cordillera Seran', { cls: 'lbl lbl-small', size: 10, rotate: -48 }),
    label(...BA(600, 745), 'Río Irongate', { cls: 'lbl lbl-small', size: 10, rotate: -5 }),
    seaLabel(...BA(-80, 740), 'Mar de Tomend', { size: 14 }),
    seaLabel(...BA(-80, 1090), 'Mar de Lennes', { size: 14 }),
    seaLabel(...BA(330, 52), 'Mar Tyrian', { size: 11 }),
    label(...BA(-260, 1180), '↓ Al sur, más allá del océano, el Continente Sur', { cls: 'lbl lbl-note', size: 11 }),
    compass(945, 585, 26),
    cartouche(150, 50, 'Scadrial', 'La Cuenca de Elendel'),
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
        'Dividido en dominios: Central, Norte, Sur, Este, Oeste y Terris, entre otros',
        'Los Pozos de Hathsin, al norte de Luthadel, son la única fuente de atium',
        'Rashek acercó el planeta al sol; los montes de ceniza tapan su luz',
        'Magia: alomancia, feruquimia y hemalurgia',
      ],
      books: ['El Imperio Final', 'El Pozo de la Ascensión', 'El Héroe de las Eras'],
      globe: {
        radius: 6.4, seed: 'scadrial', sea: ['#1b1410', '#3a2b20'], land: ['#3b2f28', '#6b5848'],
        seaLevel: 0.44, ash: 0.6, ashColor: '#17110e', clouds: { color: '#5a4a40', amount: 0.5 }, atmosphere: '#d0602e',
      },
      map: { width: 1000, height: 640, maxZoom: 6, theme: { ...THEMES.scadrialAshTerrain, water: '#86a0ac' }, art: empireArt, hotspots: [
        { place: 'luthadel', x: LUTHADEL[0], y: LUTHADEL[1], labelPos: 'right' },
        { place: 'urteau', x: URTEAU[0], y: URTEAU[1], labelPos: 'above' },
        { place: 'fadrex', x: FADREX[0], y: FADREX[1] },
      ] },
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
      map: { width: 1000, height: 640, maxZoom: 6, theme: THEMES.scadrialHarmonyTerrain, art: basinArt, hotspots: [
        { place: 'elendel', x: Math.round(ELENDEL[0]), y: Math.round(ELENDEL[1]) },
        { place: 'bilming', x: BILMING[0], y: BILMING[1], labelPos: 'left' },
        { place: 'nueva-seran', x: SERAN[0], y: SERAN[1] },
      ] },
    },
    {
      from: 'metal-perdido',
      summary: 'La época de El metal perdido: Elendel enfrenta la amenaza del Grupo y de un dios extraño, Trell.',
    },
  ],
};
