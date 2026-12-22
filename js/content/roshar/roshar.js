import { THEMES } from '../themes.js';
import {
  rng, coast, craggy, polyPath, jagged, trail, circlePts, landmass, regionLabel, seaLabel, label, townDot,
  graticule, compass, cartouche, frame, inside, fmt, once,
} from '../../art/svg.js';
import { ground, prepaint } from '../../art/terrain.js';

/*
 * Mapa de Roshar. La forma del continente y la ubicación de naciones y
 * ciudades siguen el mapa oficial de Juramentada (Isaac Stewart) como guía,
 * redibujados a mano alzada: no es una copia ni está a escala.
 *
 * Coordenadas: 1000 × 640.
 */

/*
 * Contorno del supercontinente, en sentido horario desde la costa de Shinovar.
 * Lleva a propósito los rasgos por los que se reconoce el mapa del libro: los
 * fiordos de Rira y Herdaz, el brazo de tierra del este, las entradas de las
 * Tierras Heladas y el golfo largo entre Tashikk y Tukar.
 */
export const OUTLINE = [
  // costa oeste de Shinovar, hacia el norte
  [198, 392], [187, 370], [174, 348], [165, 330], [168, 316], [161, 304], [164, 288], [171, 270], [168, 256], [180, 244], [187, 231], [200, 220],
  // entrada entre Shinovar e Iri
  [208, 230], [205, 246], [211, 262], [219, 270], [225, 254], [222, 240], [232, 226], [240, 208], [250, 194],
  // Iri y la punta de Rall Elorim
  [260, 174], [274, 164], [282, 148], [297, 136], [306, 124], [322, 118], [346, 112], [362, 104], [380, 105], [370, 114], [350, 121], [342, 129], [326, 133], [336, 140], [328, 152], [320, 168], [326, 182], [318, 194],
  // Rira: dos dedos de tierra hacia el este
  [330, 200], [346, 187], [360, 188], [373, 180], [390, 183], [404, 177], [428, 182], [441, 196], [428, 205], [410, 202], [396, 208], [378, 209], [360, 218], [380, 217], [398, 211], [408, 217], [396, 226], [376, 228], [356, 236], [338, 234],
  // fiordo de Rira y costa sur del Mar Reshi
  [326, 226], [308, 224], [294, 230], [300, 240], [314, 243], [326, 250], [344, 254], [356, 264], [380, 268], [400, 275], [418, 272], [432, 277], [450, 271], [472, 276], [494, 284],
  // Tu Bayla y Jah Keved
  [508, 272], [516, 262], [532, 254], [540, 244], [556, 240], [562, 230], [582, 226], [594, 219], [612, 222], [634, 216], [648, 218], [660, 212], [670, 203], [680, 206], [692, 197], [706, 192],
  // Herdaz: canales angostos entre lenguas de tierra
  [709, 206], [716, 216], [724, 229], [721, 212], [724, 199], [732, 195], [735, 210], [742, 224], [743, 206], [750, 189], [757, 200], [761, 214], [772, 222], [776, 236], [779, 220], [784, 208], [794, 212], [806, 224], [822, 219],
  // norte de Alezkar
  [838, 227], [842, 244], [856, 252], [862, 240], [880, 236], [886, 246], [874, 256], [878, 270], [894, 276], [910, 284], [906, 298], [920, 306],
  // la bahía larga del este y el brazo de tierra que la cierra
  [914, 324], [918, 338], [912, 352], [920, 354], [929, 338], [936, 318], [934, 304], [944, 294], [954, 302], [950, 320], [944, 338], [930, 352], [924, 366], [911, 371],
  // costa del Origen, hasta Nueva Natanan
  [902, 384], [898, 398], [889, 408], [892, 422], [884, 438], [888, 452], [880, 464], [882, 478], [872, 490], [868, 502],
  // costa sur de las Tierras Heladas
  [852, 512], [842, 526], [830, 528], [818, 540], [804, 535], [790, 541], [772, 538], [760, 546], [742, 542], [728, 549], [710, 546],
  // las entradas largas del estrecho
  [704, 536], [720, 531], [744, 527], [724, 522], [704, 519], [692, 512], [712, 509], [732, 506], [756, 499], [734, 497], [716, 499], [702, 493], [686, 501], [672, 495], [656, 499], [644, 504], [632, 496], [614, 497], [602, 490], [588, 489], [576, 482],
  // Kharbranth y la península gris
  [567, 474], [576, 464], [573, 452], [582, 443], [592, 440], [600, 450], [606, 464], [618, 474], [630, 468], [624, 454], [614, 446], [630, 441], [648, 443], [660, 437], [674, 434],
  // costa norte del Mar de Tarat
  [677, 426], [664, 420], [652, 424], [645, 418], [637, 402], [633, 416], [620, 426], [604, 424], [590, 429], [574, 420], [560, 425], [548, 423], [542, 434], [548, 444], [536, 456], [528, 450], [532, 442], [519, 450], [506, 464],
  // costa sur: Marat y Tukar
  [488, 480], [474, 487], [466, 484], [454, 498], [440, 494], [424, 497], [412, 490], [396, 494], [380, 499], [366, 494], [350, 499], [336, 493], [322, 498], [306, 491], [290, 496], [278, 490], [264, 492],
  // punta oeste de Tukar y el golfo que entra hasta Azimir
  [260, 485], [276, 480], [292, 485], [308, 479], [320, 480], [312, 469], [326, 465], [340, 466], [346, 457], [362, 458], [378, 452], [392, 444], [400, 432], [408, 420], [396, 426], [384, 436], [368, 441], [352, 444], [336, 442], [322, 448], [306, 453], [290, 448], [274, 453], [256, 451], [240, 453], [226, 448], [213, 451],
  // Steen, Liafor y la bahía de Shinovar
  [206, 441], [215, 428], [230, 429], [240, 420], [250, 412], [247, 402], [255, 392], [246, 380], [239, 388], [236, 402], [229, 392], [231, 376], [222, 384], [220, 400], [212, 392], [213, 372], [207, 380], [205, 398],
];

const THAYLENAH = [
  [536, 501], [546, 507], [558, 498], [570, 503], [578, 512], [592, 508], [604, 513], [614, 505], [628, 503], [636, 512], [650, 514], [658, 522], [674, 526], [680, 535], [696, 538], [708, 550],
  [694, 553], [680, 547], [666, 554], [648, 551], [636, 559], [620, 561], [604, 553], [590, 551], [580, 541], [566, 537], [562, 526], [548, 522], [544, 512],
];
/* Aimia: una medialuna rota que abraza una bahía. */
const AIMIA = [
  [70, 318], [80, 324], [74, 340], [82, 352], [78, 364], [90, 376], [98, 386], [110, 384], [112, 368], [106, 352], [112, 338], [108, 328], [122, 326], [126, 340], [120, 352], [124, 366], [122, 380], [134, 388], [148, 382], [157, 394], [152, 410], [144, 422],
  [130, 420], [120, 431], [106, 427], [94, 430], [86, 418], [74, 412], [68, 398], [56, 388], [58, 372], [49, 358], [54, 344], [50, 332], [62, 326],
];
const LAGOPURO = [[378, 304], [390, 295], [410, 291], [430, 295], [452, 292], [470, 297], [488, 299], [497, 313], [488, 325], [470, 328], [454, 334], [434, 332], [418, 330], [402, 325], [386, 317]];

/* Zonas para los puntos clicables y las ocupaciones. */
export const AREA = {
  alezkar: [[690, 246], [742, 230], [800, 226], [846, 236], [870, 262], [872, 300], [846, 336], [818, 368], [806, 410], [774, 434], [714, 446], [684, 430], [674, 380], [672, 318], [678, 272]],
  herdaz: [[676, 214], [716, 202], [748, 192], [784, 194], [790, 224], [742, 230], [690, 246], [678, 236]],
  jahKeved: [[560, 238], [606, 224], [646, 222], [676, 214], [678, 272], [672, 318], [674, 380], [684, 430], [652, 426], [610, 426], [584, 420], [566, 380], [556, 330], [548, 284]],
  iri: [[220, 232], [250, 188], [280, 144], [320, 112], [388, 98], [380, 122], [340, 140], [332, 170], [322, 200], [300, 226], [296, 244], [286, 262], [250, 262], [228, 250]],
  marat: [[424, 456], [462, 444], [524, 446], [500, 484], [456, 506], [420, 500], [416, 478]],
  azir: [[300, 350], [346, 340], [396, 346], [430, 362], [432, 398], [404, 424], [358, 428], [320, 414], [294, 390]],
  emul: [[432, 364], [450, 384], [456, 404], [456, 432], [462, 444], [424, 456], [402, 453], [380, 452], [404, 424], [432, 398]],
  tashikk: [[288, 424], [320, 416], [358, 430], [402, 425], [380, 452], [352, 470], [338, 482], [306, 472], [306, 446]],
  llanuras: [[800, 424], [830, 418], [856, 430], [858, 458], [832, 470], [804, 464], [794, 444]],
};
const areaPath = (pts, seed) => coast(pts, { seed, depth: 2, amount: 0.06 });

/** Costa del continente ya quebrada (también la usa el mapa de Alezkar, así coinciden). */
export const rosharShore = once(() => craggy(OUTLINE, { seed: 'roshar', bite: ([, y]) => (y > 436 ? 1.7 : 1.2) }));

/* Costas ya trazadas (se usan para la textura del terreno y para las líneas de costa). */
const COAST = once(() => ({
  roshar: polyPath(rosharShore()),
  thaylenah: polyPath(craggy(THAYLENAH, { seed: 'thaylenah', bite: 0.8 })),
  aimia: polyPath(craggy(AIMIA, { seed: 'aimia', bite: 0.7 })),
  lagopuro: polyPath(craggy(LAGOPURO, { seed: 'lagopuro', bite: 0.6 })),
  rathalas: polyPath(craggy([[736, 414], [738, 404], [746, 402], [752, 394], [762, 394], [768, 387], [770, 396], [762, 402], [760, 410], [750, 410], [744, 418]], { seed: 'rathalas', bite: 0.45 })),
}));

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

/*
 * La Tormenta Eterna cuando ya no hay altas tormentas: nubes oscuras sobre
 * todo el mapa, que sopla desde el oeste, con relámpagos rojos. Azir y
 * Urithiru quedan afuera, en un claro.
 */
const CLEARING = { x: 398, y: 388, rx: 210, ry: 118 };
function everstorm() {
  const { x, y, rx, ry } = CLEARING;
  const r = rng('tormenta-eterna');
  const inside = (px, py) => ((px - x) / (rx * 0.72)) ** 2 + ((py - y) / (ry * 0.72)) ** 2 < 1;
  let winds = '', bolts = '';
  for (let i = 0; i < 8; i++) {
    const y0 = 96 + i * 64 + r() * 18;
    let run = [];
    const flush = () => {
      if (run.length > 2) winds += `<path class="storm everstorm" style="animation-delay:-${(r() * 7).toFixed(2)}s" d="${trail(run, { seed: `te${i}-${Math.round(run[0][0])}`, depth: 1, amount: 0.05 })}"/>`;
      run = [];
    };
    for (let px = -10; px <= 1010; px += 60) {
      const p = [px, y0 + Math.sin(px / 120 + i) * 16 + (r() - 0.5) * 10];
      if (inside(...p)) flush();
      else run.push(p);
    }
    flush();
  }
  for (const [bx, by, s] of [[96, 196, 1], [212, 92, 0.8], [470, 100, 0.9], [596, 176, 1], [716, 128, 0.9], [908, 208, 1.1], [936, 520, 1], [700, 576, 0.9], [300, 560, 1], [120, 486, 0.8]]) {
    let d = `M${bx},${by}`, side = '';
    for (let k = 0; k < 5; k++) {
      d += `l${fmt((r() - 0.45) * 13 * s)},${fmt((6 + r() * 5) * s)}`;
      if (k === 2) side = `m0,0l${fmt((r() < 0.5 ? -1 : 1) * 9 * s)},${fmt(8 * s)}`;
    }
    bolts += `<path class="bolt" style="animation-delay:-${(r() * 6).toFixed(2)}s" d="${d}${side}"/>`;
  }
  return (
    `<radialGradient id="roshar-claro" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${x} ${y}) scale(${rx} ${ry})">` +
    '<stop offset="0.45" stop-color="#160d26" stop-opacity="0"/><stop offset="1" stop-color="#160d26" stop-opacity="0.5"/></radialGradient>' +
    `<rect width="1000" height="640" fill="url(#roshar-claro)"/><g>${winds}${bolts}</g>`
  );
}

/*
 * Islas: [x, y, medio largo, medio ancho, giro]. Al norte, el arco de las
 * Reshi, que sigue por la costa de Herdaz y dobla hacia el sur por el este;
 * al oeste, las de Iri; al sur, la hilera que une Tukar con Aimia.
 */
const ISLANDS = once(() => {
  const big = [
    // Iri
    [264, 148, 9, 3.5, -0.5], [244, 164, 5, 3, -0.6], [234, 178, 7, 3.5, -0.8], [218, 188, 7, 3, -0.7], [226, 202, 5, 2.6, -0.9], [208, 208, 6, 3, -1],
    // arco de las Reshi
    [396, 118, 11, 3.5, -0.2], [420, 111, 8, 3, -0.3], [438, 120, 6, 2.6, 0], [452, 111, 9, 3.6, -0.5], [468, 102, 6, 3, -0.4], [488, 106, 17, 6, -0.4], [512, 99, 13, 3.6, 0.1], [540, 102, 13, 4, 0.2], [526, 114, 8, 3, 0.2],
    [562, 130, 17, 5, -0.15], [572, 110, 14, 3.4, 0.05], [598, 112, 8, 3.6, 0.5], [620, 122, 13, 4, 0.3], [644, 136, 10, 3.4, 0.3], [660, 166, 14, 5, 0.6], [684, 146, 13, 4, 0.5], [704, 158, 11, 4, 0.4], [690, 168, 7, 3, 0.6],
    [716, 174, 11, 4, 0.2], [734, 162, 7, 3, 0.4], [736, 180, 5, 9, -0.4], [746, 172, 9, 3, 0.4], [764, 176, 12, 4, 0.3], [770, 194, 11, 4, 0.5], [788, 188, 8, 3, 0.3],
    [396, 160, 8, 3, -0.2], [414, 168, 9, 3, 0.1], [430, 166, 5, 2.4, 0.4], [470, 174, 6, 2.6, 0.5], [590, 208, 6, 3, -0.2], [618, 206, 7, 3, 0], [668, 188, 7, 3, 0.1], [566, 218, 6, 2.4, -0.5], [522, 250, 7, 2.4, -0.7],
    // costa de Herdaz y arco del este
    [814, 203, 22, 5, 0.1], [842, 212, 9, 3.4, 0.4], [864, 208, 6, 3, 0.4], [866, 222, 10, 3.4, 0.6], [884, 222, 8, 3.4, 0.5], [904, 236, 9, 4, 0.7], [902, 254, 7, 3, 0.8], [922, 254, 8, 4.5, 1], [936, 270, 5, 9, -0.2], [922, 276, 4, 8, -0.4],
    [916, 402, 4, 12, 0.15], [908, 426, 3, 7, 0.2], [912, 444, 4.5, 8, -0.1], [902, 464, 9, 5, 0.3],
    // sur
    [810, 550, 11, 2.6, 0], [548, 456, 4, 8, 0.9], [560, 434, 6, 2.6, 0.2], [574, 432, 5, 2.4, -0.2], [528, 474, 4, 2, 0.5],
    [240, 482, 13, 5, 0.1], [207, 478, 13, 4.5, 0.15], [222, 490, 6, 2.4, 0], [186, 472, 6, 2.6, 0.2], [170, 472, 5, 2.4, 0.4], [156, 464, 7, 3, 0.5], [142, 456, 6, 2.6, 0.4], [128, 448, 5, 2.4, 0.4], [112, 444, 6, 2.4, 0.2],
    // Aimia
    [92, 300, 20, 5, -0.65], [116, 284, 6, 3, -0.6], [140, 338, 4, 6, 0.3], [94, 338, 4, 6, 0.2],
  ];
  const r = rng('islotes');
  // islotes y peñascos sueltos alrededor de las islas grandes
  const small = big.flatMap(([x, y, a]) =>
    Array.from({ length: r() < 0.55 ? 1 + Math.floor(r() * 2) : 0 }, () => {
      const t = r() * Math.PI * 2, d = a + 4 + r() * 7;
      return [x + Math.cos(t) * d, y + Math.sin(t) * d * 0.7, 1.4 + r() * 1.8, 1 + r(), r() * 3];
    }),
  );
  // peñascos pegados a la costa: más al sur, donde la orilla está más rota
  const skerries = [];
  for (let i = 0; i < rosharShore().length; i += 5) {
    const [x, y] = rosharShore()[i];
    if (r() > (y > 436 ? 0.3 : 0.12)) continue;
    const t = r() * Math.PI * 2, d = 4 + r() * 5;
    const p = [x + Math.cos(t) * d, y + Math.sin(t) * d];
    if (![[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].some(([dx, dy]) => inside(p[0] + dx, p[1] + dy, rosharShore()))) skerries.push([...p, 1.1 + r() * 1.7, 0.8 + r() * 0.8, r() * 3]);
  }
  return [...big, ...small, ...skerries].map(([x, y, a, b, rot], i) => {
    const pts = circlePts(0, 0, a, b, a > 9 || b > 9 ? 11 : 7).map(([px, py]) => [x + px * Math.cos(rot) - py * Math.sin(rot), y + px * Math.sin(rot) + py * Math.cos(rot)]);
    return polyPath(craggy(pts, { seed: `isla${i}`, step: 1.2, bite: Math.min(0.55, b * 0.13) }));
  });
});

/* Ríos: [grosor, puntos], del nacimiento a la boca. */
export const RIVERS = [
  [1.5, [[838, 336], [812, 322], [792, 306], [786, 282], [778, 258], [775, 230]]], // Alezkar, por Kholinar
  [1.1, [[846, 292], [820, 284], [796, 276], [784, 270]]],
  [1.1, [[738, 330], [748, 306], [766, 288], [784, 274]]],
  [1.2, [[826, 420], [800, 414], [780, 424], [754, 422], [742, 416]]], // hacia el Mar de Lanzas
  [1.1, [[806, 376], [790, 386], [768, 392]]],
  [1.4, [[736, 336], [718, 360], [702, 382], [690, 404], [676, 426]]], // Alezkar / Jah Keved, al sur
  [1.4, [[660, 372], [652, 388], [640, 398], [637, 404]]], // Vedenar
  [1.3, [[690, 330], [706, 300], [700, 272], [690, 244], [680, 206]]], // Alezkar / Jah Keved, al norte
  [1.3, [[578, 316], [574, 294], [556, 276], [553, 256], [557, 240]]], // Tu Bayla / Jah Keved
  [1.1, [[596, 420], [606, 402], [604, 386]]],
  [1.6, [[462, 404], [444, 404], [428, 412], [408, 420]]], // Azir, hasta el golfo
  [1.2, [[446, 442], [430, 452], [418, 466], [424, 482], [424, 497]]], // Tukar / Marat
  [1.2, [[288, 372], [268, 384], [262, 398], [249, 410]]], // Alm
  [1.1, [[262, 306], [240, 312], [228, 330], [226, 352], [231, 376]]], // Shinovar
  [1, [[206, 300], [214, 322], [226, 338]]],
  [1, [[322, 318], [336, 296], [346, 274], [350, 260]]], // Babatharnam
  [1.1, [[846, 470], [812, 480], [778, 484], [756, 499]]], // Tierras Heladas
  [1, [[792, 500], [770, 516], [744, 527]]],
];

/*
 * Geografía. Las altas tormentas llegan desde el Origen (este) cargadas de
 * crem y pierden fuerza hacia el oeste. Los colores siguen la idea del mapa
 * del libro: verde profundo en Shinovar, praderas en torno al Lagopuro,
 * naranja en Makabak, oliva y ocre en los reinos vorin, y tonos pálidos y
 * fríos en las Tierras Heladas y Thaylenah.
 */
const ZONES = [
  // oeste
  { name: 'Iri', pts: AREA.iri, color: '#4f6d48', tex: 'grass' },
  { name: 'Rira', pts: [[316, 160], [452, 164], [452, 232], [300, 244], [298, 184]], color: '#56734a', tex: 'grass' },
  { name: 'Babatharnam y Marabethia', pts: [[286, 238], [546, 232], [552, 290], [520, 350], [380, 346], [330, 312], [286, 296]], color: '#55793f', tex: 'grass' },
  { name: 'Makabak', pts: [[300, 336], [360, 344], [446, 356], [560, 400], [556, 440], [500, 500], [250, 506], [262, 420], [268, 380]], color: '#98653c', tex: 'sand' },
  { name: 'Alm y Yezier', pts: [[240, 376], [290, 366], [310, 400], [300, 424], [240, 430]], color: '#92804a', tex: 'sand' },
  { name: 'Liafor y Steen', pts: [[196, 424], [262, 422], [330, 430], [320, 462], [200, 462]], color: '#8f6d43', tex: 'sand' },
  { name: 'Tukar y Marat', pts: [[250, 474], [400, 452], [500, 440], [500, 506], [250, 506]], color: '#925a3b', tex: 'sand' },
  { name: 'Triax', pts: [[500, 396], [612, 398], [612, 432], [540, 436]], color: '#8a7748', tex: 'rock' },
  { name: 'Shinovar', pts: [[190, 262], [224, 262], [244, 286], [256, 322], [254, 372], [244, 400], [200, 404], [190, 340]], color: '#2f6a2c', tex: 'forest' },
  // centro y este
  { name: 'Tu Bayla', pts: [[498, 270], [556, 246], [566, 330], [556, 384], [480, 366], [494, 330]], color: '#5f7d42', tex: 'grass' },
  { name: 'Jah Keved', pts: AREA.jahKeved, color: '#6a713f', tex: 'rock' },
  { name: 'Herdaz', pts: AREA.herdaz, color: '#66733f', tex: 'rock' },
  { name: 'Alezkar', pts: AREA.alezkar, color: '#857648', tex: 'rock' },
  { name: 'Norte de Alezkar', pts: [[784, 196], [900, 226], [900, 300], [846, 300], [800, 262]], color: '#8b7b4d', tex: 'rock' },
  { name: 'Colinas Irreclamadas', pts: [[858, 290], [908, 296], [906, 350], [886, 440], [832, 414], [820, 372]], color: '#6b6250', tex: 'rock' },
  { name: 'Costa del Origen', pts: [[904, 230], [970, 230], [970, 480], [890, 480], [896, 400], [908, 340]], color: '#8f6d48', tex: 'rock' },
  { name: 'Llanuras Quebradas', pts: [[792, 416], [834, 408], [864, 428], [866, 462], [834, 476], [800, 470], [786, 446]], color: '#7d6e4f', tex: 'plateau' },
  // sur
  { name: 'Tierras Heladas', pts: [[640, 446], [700, 454], [790, 470], [884, 462], [890, 500], [820, 560], [690, 560], [660, 500]], color: '#7f8f6c', tex: 'ice' },
  { name: 'Península de Kharbranth', pts: [[556, 436], [650, 436], [690, 470], [690, 508], [560, 500]], color: '#75807a', tex: 'ice' },
  { name: 'Thaylenah', pts: [[526, 494], [620, 498], [720, 540], [710, 566], [600, 566], [530, 530]], color: '#6e7a78', tex: 'rock' },
  { name: 'Aimia', pts: [[40, 270], [166, 270], [166, 440], [40, 440]], color: '#566c66', tex: 'rock' },
  { name: 'Islas Reshi', pts: [[386, 90], [800, 90], [800, 200], [380, 180]], color: '#4a7a3c', tex: 'grass' },
  { name: 'Islas de Iri', pts: [[196, 140], [280, 132], [238, 214], [196, 218]], color: '#4a7040', tex: 'grass' },
  // montañas
  { name: 'Costa montañosa de Shinovar', pts: [[186, 226], [204, 222], [202, 270], [194, 320], [206, 384], [196, 392], [160, 330], [162, 270]], color: '#66695c', tex: 'mountain' },
  { name: 'Montañas Brumosas', pts: [[226, 240], [262, 250], [296, 300], [300, 372], [262, 398], [250, 380], [258, 330], [240, 286]], color: '#6b6c62', tex: 'mountain' },
  { name: 'Montañas del norte de Azir', pts: [[284, 288], [330, 304], [380, 330], [440, 344], [440, 366], [370, 356], [296, 330]], color: '#6f6b5c', tex: 'mountain' },
  { name: 'Montañas de Urithiru', pts: [[400, 344], [512, 356], [600, 366], [606, 400], [510, 400], [480, 440], [440, 436], [440, 390], [400, 370]], color: '#76736d', tex: 'mountain' },
  { name: 'Picos Comecuernos', pts: [[650, 268], [678, 268], [674, 384], [640, 384]], color: '#74716b', tex: 'mountain' },
];

const SEA = {
  deep: '#0b2a4a',
  shelf: '#2a8fb0',
  zones: [
    { name: 'Mar Reshi, cálido y poco profundo', pts: [[310, 116], [500, 106], [700, 160], [800, 196], [700, 214], [520, 268], [300, 262]], color: '#1b7690' },
    { name: 'Bahía de Aimia', pts: [[70, 310], [150, 300], [150, 390], [80, 380]], color: '#1f7f92' },
    { name: 'Mar de Tarat y estrecho', pts: [[520, 420], [690, 415], [760, 500], [710, 540], [540, 510]], color: '#1c6f8e' },
    { name: 'Golfo de Tashikk', pts: [[200, 440], [400, 430], [380, 470], [200, 490]], color: '#1c6f8e' },
    { name: 'Costa este', pts: [[800, 200], [900, 220], [950, 290], [930, 380], [900, 480], [890, 300]], color: '#1c6f8e' },
  ],
};

const BASE = { color: '#6b6244', tex: 'rock' };

/* Relieve: cordilleras (chain) y macizos o colinas (blob). height 1 = montaña alta. */
export const RELIEF = [
  { chain: [[196, 232], [180, 262], [176, 300], [184, 338], [198, 376]], width: 24, height: 0.95 }, // costa de Shinovar
  { chain: [[236, 254], [260, 284], [276, 320], [276, 356], [264, 390]], width: 42, height: 1.2 }, // Montañas Brumosas
  { chain: [[290, 300], [328, 322], [368, 338], [410, 350]], width: 28, height: 0.95 }, // norte de Azir
  { chain: [[304, 142], [282, 172], [266, 196]], width: 24, height: 0.85 }, // Iri
  { chain: [[344, 200], [380, 194], [418, 192]], width: 14, height: 0.6 }, // Rira
  { chain: [[418, 356], [456, 368], [500, 378], [546, 382], [592, 384]], width: 36, height: 1.2 }, // Urithiru y hacia el este
  { chain: [[458, 398], [456, 430]], width: 28, height: 0.85 }, // al sur de Urithiru
  { chain: [[664, 276], [662, 310], [656, 346], [648, 376]], width: 26, height: 1.1 }, // Picos Comecuernos
  { chain: [[692, 336], [730, 328], [774, 338]], width: 26, height: 0.85 }, // Montañas del Hacedor de Soles
  { chain: [[888, 304], [868, 340], [844, 376], [838, 404]], width: 48, height: 0.95 }, // Colinas Irreclamadas
  { chain: [[896, 340], [880, 386], [870, 424]], width: 34, height: 0.8 },
  { chain: [[866, 440], [846, 480]], width: 30, height: 0.5 },
  { chain: [[590, 528], [626, 534], [664, 540]], width: 22, height: 0.85 }, // Thaylenah
  { chain: [[62, 350], [82, 396], [112, 408], [142, 404]], width: 20, height: 0.6 }, // Aimia
  { blob: [610, 480, 30, 12], height: 0.35 }, // península de Kharbranth
  { blob: [760, 480, 70, 22], height: 0.25 }, // Tierras Heladas
  { blob: [600, 300, 40, 40], height: 0.22 }, // Jah Keved
  { blob: [800, 260, 50, 26], height: 0.22 }, // norte de Alezkar
  { blob: [400, 476, 60, 12], height: 0.25 }, // Tukar
];

/**
 * Terreno de Roshar para un mapa que muestra una parte del mundo (Alezkar,
 * por ejemplo): `T` pasa un punto del mapa de Roshar al otro mapa. `zones`
 * agrega zonas propias de ese mapa y `over`, un dibujo que se pinta encima.
 */
export function rosharGround(key, T, land, { lakes = [], islands = [], relief = [], snow = 1, zones = [], over, overScale } = {}) {
  const move = (z) => ({ ...z, pts: z.pts.map(T) });
  return ground({ key, seed: 'roshar-terreno', land, base: BASE, zones: [...ZONES.map(move), ...zones], sea: { ...SEA, zones: SEA.zones.map(move) }, lakes, islands, relief, snow, over, overScale });
}

const TERRAIN = once(() => ({
  key: 'roshar',
  seed: 'roshar-terreno',
  land: [COAST().roshar, COAST().thaylenah, COAST().aimia, ...ISLANDS()],
  base: BASE,
  zones: ZONES,
  sea: SEA,
  relief: RELIEF,
  lakes: [
    { d: COAST().lagopuro, color: '#3a9a9a' },
    { d: COAST().rathalas, color: '#2b7f9c' },
  ],
}));
// Se pide de antemano, cuando ya se ve lo primero, para que el mapa esté listo al entrar.
addEventListener('cosmere:calma', () => prepaint(TERRAIN()), { once: true });

function terrainLayer() {
  return ground(TERRAIN());
}

/*
 * Fronteras: una línea fina de puntos y rayas sobre un trazo oscuro suave,
 * en tramos rectos, como en el mapa oficial. Las más importantes (entre
 * reinos grandes) son un poco más marcadas.
 */
export const BORDERS = [
  // reinos grandes
  { major: true, pts: [[548, 284], [556, 330], [566, 380], [584, 420]] }, // Tu Bayla / Jah Keved
  { major: true, pts: [[678, 214], [678, 272], [672, 318], [674, 380], [684, 430]] }, // Jah Keved / Alezkar
  { major: true, pts: [[680, 240], [742, 230], [790, 224], [800, 198]] }, // Herdaz / Alezkar
  { major: true, pts: [[684, 430], [714, 446], [774, 434], [806, 410], [818, 368], [846, 336], [872, 300], [870, 262], [846, 236]] }, // Alezkar / Tierras Heladas y Colinas Irreclamadas
  { major: true, pts: [[300, 192], [286, 230], [262, 268], [236, 278]] }, // Iri / Shinovar y Babatharnam
  { major: true, pts: [[432, 362], [432, 398], [404, 424], [380, 452]] }, // Azir / Emul
  { major: true, pts: [[300, 350], [346, 340], [396, 346], [430, 362]] }, // Azir / Babatharnam y Yulay
  { major: true, pts: [[294, 390], [320, 414], [358, 428], [404, 424]] }, // Azir / Yezier y Tashikk
  // reinos chicos
  { pts: [[324, 148], [314, 176], [300, 192]] }, // Rira / Iri
  { pts: [[392, 262], [396, 296]] }, // Babatharnam / Marabethia
  { pts: [[484, 252], [474, 304]] }, // Marabethia / Tu Bayla
  { pts: [[470, 318], [486, 340], [500, 372]] }, // Yulay / Tu Bayla
  { pts: [[474, 404], [520, 412], [560, 404]] }, // Emul / Triax
  { pts: [[452, 404], [456, 432], [464, 446]] }, // Emul / Tu Fallia
  { pts: [[464, 446], [500, 440], [524, 452]] }, // Tu Fallia / Hexi
  { pts: [[418, 456], [414, 480], [432, 498]] }, // Tukar / Marat
  { pts: [[380, 452], [352, 470], [338, 482]] }, // Tashikk / Tukar
  { pts: [[294, 390], [262, 396], [244, 392]] }, // Yezier / Alm
  { pts: [[244, 420], [288, 424], [306, 446]] }, // Alm / Liafor y Tashikk
  { pts: [[246, 448], [250, 424]] }, // Steen / Liafor
  { pts: [[264, 330], [300, 350]] }, // Babatharnam / Desh
];

function borders() {
  return BORDERS.map(({ pts, major }, i) => {
    const d = jagged(pts, { seed: `fr${i}`, amount: 0.04, detail: 6, closed: false, bite: 0.18 });
    return `<path class="border-under${major ? ' major' : ''}" d="${d}"/><path class="border${major ? ' major' : ''}" d="${d}"/>`;
  }).join('');
}

function rivers() {
  return RIVERS.map(([w, pts], i) => `<path class="river-thin" style="stroke-width:${w}" d="${trail(pts, { seed: `rio${i}`, depth: 3, amount: 0.12 })}"/>`).join('');
}

/** Recorta a la costa del continente (zonas ocupadas, fronteras). */
const onLand = (body) => `<g clip-path="url(#roshar-tierra)">${body}</g>`;

function occupation(zones) {
  if (!zones.length) return '';
  const shapes = zones.map((z) => `<path class="occupied-zone" d="${areaPath(AREA[z], `oc-${z}`)}"/>`).join('');
  return onLand(shapes);
}

/** `eternal`: ya no hay altas tormentas, sólo la Tormenta Eterna; Thaylenah pasó a Odium y las Llanuras son de los oyentes. */
function art({ occupied = [], eternal = false } = {}) {
  return [
    terrainLayer(),
    graticule(1000, 640),
    eternal ? '' : storms(),
    ...[COAST().roshar, COAST().thaylenah, COAST().aimia].map((d) => landmass(d, 'land-edge')),
    ISLANDS().map((d) => `<path class="land-edge" d="${d}"/>`).join(''),
    `<path class="water-edge" d="${COAST().lagopuro}"/>`,
    `<path class="water-edge" d="${COAST().rathalas}"/>`,
    `<clipPath id="roshar-tierra"><path d="${COAST().roshar}"/></clipPath>`,
    rivers(),
    occupation(occupied),
    eternal ? `<path class="occupied-zone" d="${COAST().thaylenah}"/>${onLand(`<path class="free-zone" d="${areaPath(AREA.llanuras, 'a-llanuras')}"/>`)}` : '',
    onLand(borders()),
    eternal ? everstorm() : '',

    // (el relieve va pintado en el terreno: ver RELIEF)

    // océanos y mares
    seaLabel(500, 66, 'Profundidades del Norte', { size: 16, spacing: 4 }),
    seaLabel(500, 600, 'Profundidades del Sur', { size: 16, spacing: 4 }),
    seaLabel(800, 128, 'Océano de Aguavapor', { size: 13, rotate: 20 }),
    label(968, 330, 'Océano de los Orígenes', { cls: 'lbl lbl-alert', size: 12, rotate: 90 }),
    seaLabel(36, 300, 'Océano Interminable', { size: 13, rotate: -90 }),
    seaLabel(150, 330, 'Mar Aimiano', { size: 10, rotate: 66 }),
    seaLabel(560, 140, 'Islas Reshi', { size: 12 }),
    seaLabel(456, 236, 'Mar Reshi', { size: 11 }),
    seaLabel(438, 316, 'Lagopuro', { size: 12, spacing: 2 }),
    seaLabel(584, 438, 'Mar de Tarat', { size: 8 }),
    seaLabel(668, 513, 'Estrecho de Longbrow', { size: 7, rotate: 12 }),

    // naciones y regiones
    regionLabel(106, 410, 'Aimia', { size: 10 }),
    regionLabel(220, 330, 'Shinovar', { size: 11, rotate: -80 }),
    label(264, 316, 'Montañas Brumosas', { cls: 'lbl lbl-small', size: 8, rotate: 74 }),
    regionLabel(262, 226, 'Iri', { size: 12 }),
    regionLabel(384, 200, 'Rira', { size: 10 }),
    regionLabel(344, 282, 'Babatharnam', { size: 9, spacing: 2 }),
    regionLabel(438, 287, 'Marabethia', { size: 7, spacing: 2 }),
    regionLabel(424, 346, 'Yulay', { size: 8 }),
    regionLabel(318, 354, 'Desh', { size: 8 }),
    regionLabel(300, 384, 'Yezier', { size: 7 }),
    regionLabel(268, 402, 'Alm', { size: 7 }),
    regionLabel(266, 438, 'Liafor', { size: 7 }),
    regionLabel(228, 442, 'Steen', { size: 7 }),
    regionLabel(328, 438, 'Tashikk', { size: 8 }),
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
    townDot(362, 462, 'Sesemalex Dar', { size: 7, dy: 10 }),
    townDot(524, 279, 'Ru Parat', { size: 8, dy: 11 }),
    townDot(592, 302, 'Elanar', { size: 8, dy: 11 }),
    townDot(643, 334, 'Valath', { size: 8, dy: 11 }),
    townDot(592, 392, 'Silnasen', { size: 8, dy: 11 }),
    townDot(624, 416, 'Vedenar', { size: 8, dy: -6 }),
    townDot(660, 415, 'Dumadari', { size: 7, dy: -5 }),
    townDot(678, 447, 'Karanak', { size: 7, dy: 10 }),
    townDot(661, 224, 'Northgrip', { size: 7, dy: 10 }),
    townDot(757, 280, 'Revolar', { size: 8, dy: 11 }),
    townDot(788, 314, 'Kholinar', { size: 9, dy: -6 }),
    townDot(831, 321, 'Shulin', { size: 7, dy: 10 }),
    townDot(862, 266, 'Varikev', { size: 7, dy: 10 }),
    townDot(774, 380, 'Rathalas', { size: 8, dy: 11 }),
    townDot(882, 392, 'Sombra del Alba', { size: 7, dy: -6, anchor: 'end' }),
    townDot(902, 464, 'Nueva Natanan', { size: 7, dy: 14 }),
    townDot(630, 511, 'Klna', { size: 7, dy: 10 }),
    townDot(238, 483, 'Icewater', { size: 7, dy: 13 }),
    townDot(768, 232, 'Mourn\'s Vault', { size: 7, dy: 10 }),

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
  { place: 'kharbranth', x: 580, y: 467 },
  { place: 'ciudad-thaylen', x: 598, y: 526, labelPos: 'left' },
];

const base = { width: 1000, height: 640, maxZoom: 6, theme: THEMES.rosharTerrain, hotspots: HOTSPOTS };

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
    'Esquirlas: Honor y Cultivación',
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
    {
      from: 'viento-verdad',
      summary:
        'Dalinar renuncia al poder de Honor para no destruir el mundo; Odium lo absorbe y se convierte en Retribución. La luz tormentosa desaparece, la Tormenta Eterna devora a las altas tormentas y Roshar queda aislado del resto del Cosmere.',
      facts: [
        'Bajo Odium: también Emul, Tashikk y Thaylenah',
        'Azir conserva su trono; las Llanuras Quebradas son de los oyentes',
        'Sin luz tormentosa, las Puertas Juramentadas no funcionan',
        'Azir y Urithiru quedan a salvo de la Tormenta Eterna',
        'Kaladin ocupa el lugar de Jezrien entre los Heraldos',
        'Esquirlas: Retribución (Odium y Honor); Cultivación huyó',
      ],
      globe: {
        radius: 7.2, seed: 'roshar', sea: ['#0a1c30', '#2a5a78'], land: ['#5c4c48', '#a08c80'],
        seaLevel: 0.52, freq: 1.9, continent: { lon: 0.4, lat: 0.1, cut: 0.35, strength: 0.5 },
        ice: 0.08, clouds: { color: '#7d6596', amount: 0.62, stormy: true }, atmosphere: '#c0607a',
      },
      map: { ...base, art: () => art({ occupied: ['alezkar', 'herdaz', 'jahKeved', 'iri', 'marat', 'emul', 'tashikk'], eternal: true }) },
    },
  ],
};
