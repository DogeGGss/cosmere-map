import { THEMES } from '../themes.js';
import { rosharShore, AREA, rosharGround } from './roshar.js';
import {
  coast, jagged, trail, crescent, landmass, regionLabel, seaLabel, label, townDot, mountainChain, mountains, hills,
  graticule, compass, cartouche, frame, trimmed,
} from '../../art/svg.js';

/*
 * Alezkar con el norte arriba, como en el mapa de Roshar.
 *
 * El mapa oficial de Alezkar (Isaac Stewart) está girado: lo orientaron por
 * su diagonal más larga. Las posiciones de ciudades, ríos y principados se
 * leyeron de ese mapa (coordenadas `O`) y se convierten al norte arriba con
 * una transformación ajustada sobre nueve ciudades que aparecen en ambos
 * mapas (error menor a 8 unidades). La costa viene del mapa de Roshar.
 */
const WIN = { x: 560, y: 190, s: 1000 / 437 }; // ventana del mundo que muestra este mapa

/** Del mapa de Roshar (mundo) a este mapa. */
const W = ([x, y]) => [(x - WIN.x) * WIN.s, (y - WIN.y) * WIN.s];
/** Del mapa oficial de Alezkar (girado) a este mapa. */
const O = ([x, y]) => W([0.18599 * x - 0.10469 * y + 767.524, 0.09819 * x + 0.20101 * y + 152.588]);

/* Relieve: Montañas del Hacedor de Soles, Picos Comecuernos, Colinas Irreclamadas y Tierras Heladas. */
const RELIEF = [
  { chain: [[210, 826], [290, 780], [371, 739]].map(O), width: 34, height: 0.9 },
  { chain: [[664, 290], [666, 330], [662, 360], [668, 392]].map(W), width: 50, height: 1.1 },
  { blob: [...O([800, 700]), 80, 130], height: 0.7 },
  { blob: [...O([760, 420]), 70, 100], height: 0.3 },
  { blob: [...W([760, 476]), 100, 22], height: 0.25 },
];
const KHOLINAR = O([427, 577]);
const LLANURAS = O([891, 1030]);

const TOWNS = [
  ['Varikev', [650, 233]], ['Relanas', [514, 282]], ['Dalilak', [266, 188], { dy: 15 }], ['Mourn\'s Vault', [167, 303]],
  ['Revolar', [254, 510]], ['Farcoast', [111, 558], { dy: 15 }], ['Shulin', [650, 521]], ['Kelathar', [248, 684]],
  ['Savalashi', [355, 830], { anchor: 'start', dx: 7, dy: 4 }], ['Davinar', [421, 958]], ['Shamel', [316, 987]], ['Darkhill', [260, 1107]],
  ['Rashir', [359, 1151]], ['Karanak', [264, 1297]], ['Dumadari', [124, 1281]],
];

const PRINCEDOMS = [
  ['Sadeas', [165, 350]], ['Aladar', [370, 375]], ['Roion', [590, 360]], ['Vamah', [130, 505]],
  ['Ruthar', [175, 615]], ['Kholin', [560, 650]], ['Thanadal', [320, 900]], ['Hatham', [220, 1035]],
  ['Sebarial', [300, 1120]], ['Bethab', [230, 1230]], ['Corona del Este', [560, 1060]],
];

const SEA_OF_SPEARS = [[440, 930], [486, 924], [522, 958], [536, 1030], [506, 1092], [456, 1112], [428, 1060], [436, 990]];

const path = (pts, opts) => trail(pts, opts);
/** Frontera: punto y raya fino sobre un trazo oscuro, en tramos rectos. */
const border = (pts, seed) => {
  const d = jagged(pts, { seed, amount: 0.04, detail: 8, closed: false, bite: 0.18 });
  return `<path class="border-under major" d="${d}"/><path class="border major" d="${d}"/>`;
};

function blades() {
  const [x, y] = KHOLINAR;
  return [[-26, -18, 30, 6, -0.3], [18, -24, 26, 5, -0.15], [-14, 20, 24, 5, -0.4], [26, 16, 22, 5, -0.2]]
    .map(([dx, dy, l, w, a]) => `<path class="blade" d="${crescent(x + dx, y + dy, l, w, a)}"/>`)
    .join('');
}

/** `divided`: antes de la unificación. `occupied`: después de la Tormenta Eterna. */
function art({ divided = false, occupied = false } = {}) {
  const land = jagged(rosharShore().map(W), { seed: 'alez-costa', amount: 0.05, detail: 3, bite: 0.4 });
  const shore = trimmed(land); // para dibujar; el relieve usa la costa entera
  const spears = jagged(SEA_OF_SPEARS.map(O), { seed: 'lanzas', amount: 0.1, detail: 5, bite: 0.4 });
  const alezkar = coast(AREA.alezkar.map(W), { seed: 'alez-zona', depth: 2, amount: 0.04 });
  return [
    rosharGround('alezkar', W, [land], { lakes: [{ d: spears, color: '#2b7f9c' }], relief: RELIEF }),
    graticule(1000, 640),
    landmass(shore, 'land-edge'),
    `<path class="water-edge" d="${spears}"/>`,
    // la ocupación: un borde violeta hacia adentro, sin tapar el relieve ni meterse en el mar
    occupied
      ? `<clipPath id="alez-tierra"><path d="${shore}"/></clipPath><clipPath id="alez-reino"><path d="${alezkar}"/></clipPath><g clip-path="url(#alez-tierra)"><g clip-path="url(#alez-reino)" class="occupied-edge">` +
        [64, 40, 18].map((w) => `<path d="${alezkar}" stroke-width="${w}"/>`).join('') + '</g></g>'
      : '',

    // fronteras
    border([[678, 214], [678, 272], [672, 318], [674, 380], [684, 430]].map(W), 'f-jk'),
    border([[690, 246], [742, 230], [790, 224]].map(W), 'f-hz'),
    border([[560, 190], [600, 300], [600, 450], [640, 560], [600, 800], [560, 1000], [620, 1150]].map(O), 'f-irr'),
    border([[640, 1160], [520, 1240], [400, 1300], [300, 1340]].map(O), 'f-th'),

    // ríos y caminos
    `<path class="river-thin" d="${path([[220, 330], [330, 400], [470, 450], [620, 470]].map(O), { seed: 'r-viento' })}"/>`,
    `<path class="river-thin" d="${path([[680, 1130], [560, 1200], [440, 1262], [330, 1330]].map(O), { seed: 'r-muerte' })}"/>`,
    `<path class="road" d="${path([[427, 577], [430, 700], [460, 840], [510, 905]].map(O), { seed: 'c-sur' })}"/>`,
    `<path class="road" d="${path([[427, 577], [400, 460], [440, 360], [514, 282]].map(O), { seed: 'c-norte' })}"/>`,
    `<path class="road" d="${path([[254, 510], [330, 540], [427, 577]].map(O), { seed: 'c-oeste' })}"/>`,
    `<path class="road" d="${path([[510, 905], [700, 990], [891, 1030]].map(O), { seed: 'c-llanuras' })}"/>`,

    // relieve
    blades(),

    // mares
    seaLabel(...O([270, 150]), 'Bahía de Elibath', { size: 12 }),
    seaLabel(...O([700, 160]), 'Bahía Hoel', { size: 11 }),
    seaLabel(...W([620, 445]), 'Mar de Tarat', { size: 12 }),
    label(...W([960, 330]), 'Océano de los Orígenes', { cls: 'lbl lbl-alert', size: 13, rotate: 90 }),

    // regiones
    regionLabel(340, 372, 'Alezkar', { size: 20, spacing: 8 }), // entre los Picos Comecuernos y Savalashi
    regionLabel(...W([720, 214]), 'Herdaz', { size: 13 }),
    regionLabel(...W([610, 300]), 'Jah Keved', { size: 15 }),
    regionLabel(...O([820, 560]), 'Colinas Irreclamadas', { size: 11, spacing: 3, rotate: -62 }),
    label(...W([652, 340]), 'Picos Comecuernos', { cls: 'lbl lbl-small', size: 11, rotate: -86 }),
    label(430, 300, 'Montañas del Hacedor de Soles', { cls: 'lbl lbl-small', size: 10 }),
    label(...O([470, 1020]), 'Mar de Lanzas', { cls: 'lbl lbl-small', size: 10 }),
    label(...O([420, 470]), 'Río Corredor del Viento', { cls: 'lbl lbl-small', size: 10, rotate: 22 }),
    PRINCEDOMS.map(([n, p]) => label(...O(p), n, { cls: 'lbl lbl-domain', size: 10.5, spacing: 1.6, upper: true })).join(''),

    // ciudades
    TOWNS.map(([n, p, o]) => townDot(...O(p), n, { size: 10, dy: -7, ...o })).join(''),
    townDot(...O([260, 324]), 'Piedralar', { size: 11, dy: 15 }),
    townDot(...O([510, 905]), 'Rathalas', { size: 11, dy: -7 }),

    compass(935, 80, 30),
    cartouche(150, 38, 'Alezkar', occupied ? 'Ocupada por los Fusionados' : divided ? 'Principados rivales, sin un rey' : 'Los diez principados'),
    frame(1000, 640),
  ].join('');
}

const base = {
  width: 1000,
  height: 640,
  maxZoom: 6,
  hotspots: [
    { place: 'kholinar', x: Math.round(KHOLINAR[0]), y: Math.round(KHOLINAR[1]), labelPos: 'above' },
    { place: 'llanuras-quebradas', x: Math.round(LLANURAS[0]), y: Math.round(LLANURAS[1]) },
  ],
};

export default {
  id: 'alezkar',
  parent: 'roshar',
  kind: 'region',
  view: 'map',
  name: 'Alezkar',
  summary: 'Reino guerrero del este de Roshar, repartido en diez principados gobernados por altos príncipes. Su capital es Kholinar.',
  facts: [
    'Capital: Kholinar',
    'Diez principados, cada uno con su alto príncipe',
    'Sociedad dividida entre ojos claros y ojos oscuros',
    'Piedralar, el pueblo de Kaladin, está en el principado de Sadeas',
  ],
  books: ['El Archivo de las Tormentas'],
  map: { ...base, theme: THEMES.rosharTerrain, art: () => art() },
  states: [
    {
      to: 'era-soledad',
      summary: 'Los altos príncipes gobiernan sus principados como reinos rivales. Pasarán siglos hasta que Gavilar Kholin y su hermano Dalinar los unan por la fuerza.',
      map: { ...base, theme: THEMES.rosharTerrain, art: () => art({ divided: true }) },
    },
    {
      from: 'guerra-venganza',
      to: 'guerra-venganza',
      summary:
        'Reino unificado por Gavilar Kholin. Tras su asesinato reina su hijo Elhokar, y los altos príncipes combaten a los parshendi en las Llanuras Quebradas.',
      facts: ['Rey: Elhokar Kholin', 'Capital: Kholinar', 'El ejército está en las Llanuras Quebradas'],
    },
    {
      from: 'tormenta-eterna',
      summary: 'Alezkar cae ante los cantores y los Fusionados. Kholinar es ocupada y el gobierno alezi se traslada a Urithiru.',
      facts: ['Ocupada por los cantores', 'Gobierno en el exilio, en Urithiru'],
      map: { ...base, theme: THEMES.rosharTerrain, art: () => art({ occupied: true }) },
    },
    {
      from: 'viento-verdad',
      summary:
        'Sigue bajo Odium. Muerto Dalinar, los alezi que quedan en Urithiru buscan cómo gobernarse: Renarin se pone al frente de las conversaciones, pero no quiere ocupar el lugar de su padre.',
      facts: ['Ocupada por los cantores', 'Gobierno en el exilio, en Urithiru', 'Renarin rechaza la corona'],
    },
  ],
};
