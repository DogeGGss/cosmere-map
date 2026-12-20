import { THEMES } from '../themes.js';
import {
  rng, coast, jagged, trail, circlePts, landmass, regionLabel, seaLabel, label, townDot,
  graticule, compass, cartouche, frame,
} from '../../art/svg.js';
import { ground, prepaint } from '../../art/terrain.js';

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

/* Costas ya trazadas (se usan para la textura del terreno y para las líneas de costa). */
const COAST = {
  roshar: jagged(OUTLINE, { seed: 'roshar', amount: 0.06, detail: 5, bite: 0.6 }),
  thaylenah: jagged(THAYLENAH, { seed: 'thaylenah', amount: 0.1, detail: 4, bite: 0.55 }),
  aimia: jagged(AIMIA, { seed: 'aimia', amount: 0.14, detail: 4, bite: 0.55 }),
  lagopuro: coast(LAGOPURO, { seed: 'lagopuro', depth: 2, amount: 0.12 }),
  rathalas: coast(circlePts(748, 404, 12, 6, 8, 0.6), { seed: 'rathalas', depth: 2, amount: 0.2 }),
};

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

/* Arco de islas: las Islas Reshi al norte, las de la costa este y las del suroeste. */
const ISLANDS = (() => {
  const r = rng('islas');
  const spots = [
    ...[[512, 112], [540, 104], [572, 118], [604, 126], [636, 134], [664, 148], [690, 160], [716, 172], [742, 182], [470, 120], [446, 140], [500, 140], [560, 150], [620, 160], [680, 182], [398, 128], [372, 112]],
    ...[[880, 222], [902, 240], [928, 262], [946, 300], [930, 410], [936, 440]],
    ...[[226, 478], [246, 482], [270, 480]],
  ];
  return spots.map(([x, y], i) => {
    const s = 5 + r() * 9;
    return jagged(circlePts(x, y, s * 1.6, s * 0.7, 7, r() * 0.6), { seed: `isla${i}`, amount: 0.2, detail: 3 });
  });
})();

/*
 * Geografía. Las altas tormentas llegan desde el Origen (este) cargadas de
 * crem y pierden fuerza hacia el oeste: el este es roca pelada, el centro
 * piedra con campos de brotes de roca, y el oeste tiene más tierra y plantas,
 * hasta Shinovar, protegida por las Montañas Brumosas, donde hay pasto y
 * árboles. Al sur, las Tierras Heladas son frías y pálidas; Azir y sus
 * vecinos (Makabak) son tierras cálidas y secas.
 */
const ZONES = [
  // oeste: más vida cuanto más lejos del Origen
  { name: 'Iri', pts: AREA.iri, color: '#56603e', tex: 'grass' },
  { name: 'Rira', pts: [[316, 146], [440, 168], [444, 214], [300, 232], [298, 184]], color: '#5b6247', tex: 'grass' },
  { name: 'Costa del Mar Reshi', pts: [[294, 238], [546, 232], [552, 290], [500, 302], [420, 300], [330, 304], [286, 292]], color: '#4f6a42', tex: 'grass' },
  { name: 'Makabak', pts: [[262, 300], [420, 316], [446, 356], [432, 424], [380, 452], [300, 452], [262, 420], [258, 340]], color: '#7c6644', tex: 'sand' },
  { name: 'Liafor y Steen', pts: [[204, 428], [262, 424], [300, 448], [298, 472], [214, 470]], color: '#5d6b42', tex: 'grass' },
  { name: 'Tukar y Emul', pts: [[334, 446], [430, 420], [470, 440], [452, 502], [334, 502]], color: '#7e5b3d', tex: 'sand' },
  { name: 'Marat', pts: AREA.marat, color: '#6f6a44', tex: 'grass' },
  { name: 'Shinovar', pts: [[192, 300], [200, 262], [224, 258], [236, 282], [244, 322], [254, 362], [258, 404], [238, 432], [212, 442], [194, 404]], color: '#3c6c31', tex: 'forest' },
  // centro y este: piedra
  { name: 'Tu Bayla y Bavland', pts: [[476, 300], [560, 282], [580, 420], [522, 444], [470, 420]], color: '#625a40', tex: 'rock' },
  { name: 'Jah Keved', pts: AREA.jahKeved, color: '#5f5844', tex: 'rock' },
  { name: 'Herdaz', pts: AREA.herdaz, color: '#5a5448', tex: 'rock' },
  { name: 'Alezkar', pts: AREA.alezkar, color: '#615645', tex: 'rock' },
  { name: 'Colinas Irreclamadas', pts: [[818, 228], [892, 258], [908, 330], [884, 420], [832, 414], [810, 330]], color: '#54504a', tex: 'rock' },
  { name: 'Costa del Origen', pts: [[884, 196], [970, 196], [970, 570], [856, 548], [892, 446], [908, 330]], color: '#4a4947', tex: 'rock' },
  { name: 'Llanuras Quebradas', pts: [[792, 416], [834, 408], [864, 428], [866, 462], [834, 476], [800, 470], [786, 446]], color: '#75684e', tex: 'plateau' },
  // sur
  { name: 'Tierras Heladas', pts: [[556, 470], [600, 452], [700, 466], [800, 468], [884, 486], [864, 552], [700, 520], [556, 494]], color: '#717c80', tex: 'ice' },
  { name: 'Thaylenah', pts: THAYLENAH, color: '#5c5a4f', tex: 'rock' },
  { name: 'Aimia', pts: AIMIA, color: '#4f4541', tex: 'rock' },
  { name: 'Islas Reshi', pts: [[350, 90], [770, 140], [770, 200], [350, 152]], color: '#4b6e44', tex: 'grass' },
  // montañas
  { name: 'Montañas Brumosas', pts: [[224, 206], [248, 204], [254, 290], [268, 366], [250, 374], [232, 302], [220, 240]], color: '#6b6c62', tex: 'mountain' },
  { name: 'Montañas de Urithiru', pts: [[396, 352], [512, 362], [516, 394], [400, 386]], color: '#76736d', tex: 'mountain' },
  { name: 'Picos Comecuernos', pts: [[654, 290], [678, 290], [682, 394], [654, 394]], color: '#74716b', tex: 'mountain' },
];

const SEA = {
  deep: '#0a2135',
  shelf: '#1b5a76',
  zones: [
    { name: 'Mar Reshi, cálido y poco profundo', pts: [[300, 90], [790, 140], [790, 236], [296, 250]], color: '#17616f' },
    { name: 'Mar de Tarat', pts: [[530, 420], [690, 420], [690, 470], [530, 470]], color: '#195468' },
  ],
};

const BASE = { color: '#5c5245', tex: 'rock' };

/* Relieve: cordilleras (chain) y macizos o colinas (blob). height 1 = montaña alta. */
const RELIEF = [
  { chain: [[236, 210], [234, 250], [238, 290], [246, 330], [258, 368]], width: 24, height: 1.1 }, // Montañas Brumosas
  { chain: [[282, 156], [272, 190]], width: 16, height: 0.8 }, // montes de Iri
  { chain: [[400, 368], [440, 360], [476, 366], [508, 380]], width: 26, height: 1.25 }, // montañas de Urithiru
  { chain: [[664, 296], [666, 330], [662, 360], [668, 388]], width: 20, height: 1 }, // Picos Comecuernos
  { blob: [842, 380, 30, 60], height: 0.7 }, // Colinas Irreclamadas, al sur
  { blob: [826, 300, 34, 44], height: 0.35 },
  { blob: [760, 472, 62, 18], height: 0.25 }, // Tierras Heladas
  { blob: [620, 528, 46, 12], height: 0.55 }, // Thaylenah
  { blob: [104, 384, 26, 40], height: 0.45 }, // Aimia
  { blob: [570, 300, 50, 40], height: 0.22 }, // colinas de Jah Keved
];

/**
 * Terreno de Roshar para un mapa que muestra una parte del mundo (Alezkar,
 * por ejemplo): `T` pasa un punto del mapa de Roshar al otro mapa.
 */
export function rosharGround(key, T, land, { lakes = [], islands = [], relief = [] } = {}) {
  const move = (z) => ({ ...z, pts: z.pts.map(T) });
  return ground({ key, seed: 'roshar-terreno', land, base: BASE, zones: ZONES.map(move), sea: { ...SEA, zones: SEA.zones.map(move) }, lakes, islands, relief });
}

const TERRAIN = {
  key: 'roshar',
  seed: 'roshar-terreno',
  land: [COAST.roshar, COAST.thaylenah, COAST.aimia, ...ISLANDS],
  base: BASE,
  zones: ZONES,
  sea: SEA,
  relief: RELIEF,
  lakes: [
    { d: COAST.lagopuro, color: '#3a9a9a' },
    { d: COAST.rathalas, color: '#2b6878' },
  ],
};
// Se pinta de antemano, en un momento libre, para que el mapa ya esté listo al entrar.
(window.requestIdleCallback ?? ((fn) => setTimeout(fn, 1500)))(() => prepaint(TERRAIN), { timeout: 4000 });

function terrainLayer() {
  return ground(TERRAIN);
}

/*
 * Fronteras: una línea fina de puntos y rayas sobre un trazo oscuro suave,
 * en tramos rectos, como en el mapa oficial. Las más importantes (entre
 * reinos grandes) son un poco más marcadas.
 */
const BORDERS = [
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

function occupation(zones) {
  return zones.map((z) => `<path class="occupied-zone" d="${areaPath(AREA[z], `oc-${z}`)}"/>`).join('');
}

function art({ occupied = [] } = {}) {
  return [
    terrainLayer(),
    graticule(1000, 640),
    storms(),
    ...[COAST.roshar, COAST.thaylenah, COAST.aimia].map((d) => landmass(d, 'land-edge')),
    ISLANDS.map((d) => `<path class="land-edge" d="${d}"/>`).join(''),
    `<path class="water-edge" d="${COAST.lagopuro}"/>`,
    `<path class="water-edge" d="${COAST.rathalas}"/>`,
    occupation(occupied),
    borders(),

    // (el relieve va pintado en el terreno: ver RELIEF)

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
