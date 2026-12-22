import { THEMES } from '../themes.js';
import { rosharShore, RIVERS, BORDERS, RELIEF, rosharGround } from './roshar.js';
import { rng, once, circlePts, nearPath, jagged, trail, landmass, regionLabel, seaLabel, label, townDot, graticule, compass, cartouche, frame, trimmed } from '../../art/svg.js';
import { houses, spread, dome, ROOFS } from '../../art/city.js';
import { along, brush, polygon } from '../../art/barrios.js';

/*
 * Azir y sus vecinos, vistos de cerca: la costa, las montañas, los ríos y las
 * fronteras son los del mapa de Roshar, así que los dos mapas coinciden.
 * De los libros: Tashikk es llano y de pasto pardo; Yeddaw está cavada en la
 * roca, en zanjas, con los cultivos arriba; Azimir tiene cúpulas de bronce.
 * Los caminos y las aldeas sin nombre son una interpretación propia.
 */
const WIN = { x: 250, y: 330, s: 4 }; // ventana del mundo que muestra este mapa
/** Del mapa de Roshar (mundo) a este mapa. */
const W = ([x, y]) => [(x - WIN.x) * WIN.s, (y - WIN.y) * WIN.s];
const AZIMIR = W([377, 415]);
const URITHIRU = W([462, 395]);

const RELIEF_HERE = RELIEF.map((it) =>
  it.chain
    ? { ...it, height: it.height * 0.6, chain: it.chain.map(W), width: it.width * WIN.s }
    : { ...it, height: it.height * 0.6, blob: [...W(it.blob), it.blob[2] * WIN.s, it.blob[3] * WIN.s] },
);

const ZAWFIX = W([443, 372]), YEDDAW = W([340, 430]), SESEMALEX = W([362, 462]), BERIZHET = W([290, 431]);
/* Colores más dorados que los del mapa grande: de cerca, un solo naranja quedaba vacío. */
const ZONES_HERE = [
  { pts: [[215, 60], [420, 90], [560, 170], [715, 210], [725, 330], [610, 372], [430, 388], [280, 330], [180, 235]], color: '#b98d55', tex: 'sand' },
  { pts: [[250, 110], [400, 150], [470, 240], [380, 300], [270, 230]], color: '#c59c62', tex: 'rock' },
  { pts: [[560, 210], [700, 230], [700, 320], [600, 330]], color: '#a87b4c', tex: 'rock' },
  { pts: [[60, 380], [200, 330], [330, 370], [460, 398], [450, 430], [250, 470], [40, 470]], color: '#a39252', tex: 'grass' }, // pasto de Tashikk y Liafor
  { pts: [[600, 370], [720, 320], [760, 400], [720, 470], [590, 450]], color: '#ad7650', tex: 'sand' }, // Emul
  { pts: [[330, 560], [500, 470], [660, 450], [780, 500], [720, 640], [330, 640]], color: '#a57a52', tex: 'rock' }, // Tukar
  { pts: circlePts(500, 330, 95, 46, 11), color: '#97894a', tex: 'fields' }, // cultivos de Azimir
  { pts: [[560, 372], [640, 326], [700, 302], [712, 324], [650, 360], [580, 398]], color: '#8f8a4c', tex: 'fields' }, // vega del río
  { pts: circlePts(YEDDAW[0], YEDDAW[1], 62, 30, 10), color: '#8f8a4c', tex: 'fields' },
  { pts: circlePts(BERIZHET[0], BERIZHET[1], 52, 26, 10), color: '#8d8b4a', tex: 'fields' },
];
const OUTCROPS = [[330, 170, 34, 18], [440, 130, 40, 18], [300, 262, 26, 14], [600, 250, 34, 18], [664, 390, 30, 16], [560, 560, 44, 18], [690, 560, 36, 18], [420, 262, 22, 12]];
/* Caminos de caravanas. */
const ROADS = [
  [AZIMIR, [560, 290], [640, 235], [710, 200], ZAWFIX],
  [AZIMIR, [430, 376], YEDDAW, [260, 396], BERIZHET, [60, 414]],
  [AZIMIR, [420, 270], [330, 215], [236, 180], [170, 110]],
  [AZIMIR, [470, 220], [480, 130], [520, 50]],
  [[AZIMIR[0] + 64, AZIMIR[1] + 24], [650, 410], [740, 450], [860, 500], [1010, 520]],
  [SESEMALEX, [560, 520], [650, 500], [740, 450]],
];
/* El río que baja a Sesemalex Dar, entre Emul y Tukar. */
const EMUL_RIVER = [[770, 470], [700, 486], [630, 478], [560, 500], [500, 510], [456, 520]];
const VILLAGES = [
  [300, 200], [376, 226], [455, 180], [560, 290], [640, 235], [420, 285], [350, 318], [230, 150], [500, 100], [596, 180],
  [250, 392], [100, 380], [80, 300], [130, 446], [640, 410], [700, 380], [740, 448], [560, 522], [640, 556], [500, 585], [860, 496], [820, 580], [920, 540], [600, 612],
];

/** Lo que se pinta encima del terreno: caminos, ciudades, aldeas, matas y barcos. */
function details() {
  const r = rng('azir-detalles');
  const lines = RIVERS.map(([, pts]) => pts.map(W)).concat([EMUL_RIVER]);
  const roads = ROADS.map((p, i) => trail(p, { seed: `az-camino${i}`, depth: 2, amount: 0.07 }));
  const homes = [];
  /** Casitas alrededor de un punto. */
  const settle = (x, y, n, rx, ry, hole = 0) => {
    homes.push(...spread(`az-${Math.round(x)}-${Math.round(y)}`, n, (a, b) => {
      const d = Math.hypot((a - x) / rx, (b - y) / ry);
      return d < 1 && d > hole && !lines.some((l) => nearPath(a, b, l, 5));
    }, { streets: ROADS, w: [3.6, 6], h: [2.8, 4], gap: 0.5, box: [x - rx, y - ry, x + rx, y + ry] }));
  };
  VILLAGES.forEach(([x, y]) => settle(x, y, 7 + Math.floor(r() * 6), 13, 9));
  settle(...AZIMIR, 150, 44, 26, 0.42);
  settle(...ZAWFIX, 46, 24, 14);
  settle(SESEMALEX[0] + 4, SESEMALEX[1] + 6, 60, 28, 16);
  settle(...BERIZHET, 44, 23, 13);
  // Yeddaw: zanjas en la roca, con los cultivos arriba
  let trench = '';
  for (let i = -4; i <= 4; i++) trench += `M${YEDDAW[0] - 25 + Math.abs(i) * 2.4},${YEDDAW[1] + i * 3.3}h${50 - Math.abs(i) * 4.8}`;
  for (let i = -2; i <= 2; i++) trench += `M${YEDDAW[0] + i * 10},${YEDDAW[1] - 13 + Math.abs(i) * 3}v${26 - Math.abs(i) * 6}`;
  const plants = [];
  while (plants.length < 190) {
    const x = r() * 1000, y = r() * 640;
    const mountains = y < 90 || (x < 180 && y < 270) || (x > 725 && y < 440);
    if (!mountains && !homes.some(([a, b]) => Math.hypot(a - x, b - y) < 9) && !ROADS.some((l) => nearPath(x, y, l, 6))) plants.push([x, y, 0.8 + r() * 2.6]);
  }
  // los árboles y las matas se juntan a la orilla de los ríos
  for (const l of lines) for (const [x, y] of along(l, 12)) if (r() < 0.75) plants.push([x + (r() - 0.5) * 20, y + (r() < 0.5 ? -7 : 7), 1.2 + r() * 1.6]);
  const ship = (x, y, k) =>
    `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-15,5q-9,2 -16,1M-14,8q-8,2 -13,2" stroke="#d8f0f2" stroke-opacity="0.5" fill="none"/><path d="M-12,1h24l-4,6h-16Z" fill="#4a2f1f" stroke="#1d120b" stroke-width="0.8"/><path d="M-1,-15v16" stroke="#1d120b" stroke-width="1.2"/><path d="M0,-15q11,6 9,13h-9Z" fill="#efe0bd" stroke="#6b563a" stroke-width="0.6"/><path d="M-2,-12q-8,5 -7,10h7Z" fill="#cdb98f" stroke="#6b563a" stroke-width="0.6"/></g>`;
  const [ax, ay] = AZIMIR;
  return [
    `<clipPath id="az-suelo"><path d="${LAND()}"/></clipPath><g clip-path="url(#az-suelo)">`,
    roads.map((d) => `<path d="${d}" fill="none" stroke="#3c2614" stroke-opacity="0.45" stroke-width="3.6"/><path d="${d}" fill="none" stroke="#ecd3a0" stroke-opacity="0.6" stroke-width="1.5"/>`).join(''),
    brush('az-matas', plants, '#5d6233'),
    `<path d="${polygon(circlePts(YEDDAW[0], YEDDAW[1], 31, 18, 12))}" fill="#a5834f" stroke="#4a3018" stroke-width="1"/><path d="${trench}" stroke="#2a1a0e" stroke-width="1.9" stroke-linecap="round"/><path d="${trench}" transform="translate(0 0.9)" stroke="#d9a75c" stroke-opacity="0.45" stroke-width="0.6"/>`,
    // Azimir: la plaza y las cúpulas de bronce
    `<ellipse cx="${ax}" cy="${ay}" rx="46" ry="28" fill="#c9a877" stroke="#4a3018" stroke-width="1.2"/>`,
    houses('az-techos', homes, [...ROOFS, ['#c9a26b', '#94714a'], ['#d8b98a', '#a5835a']]),
    '</g>',
    [[-12, -3, 4], [12, -3, 4], [-7, 6, 3.4], [7, 6, 3.4]].map(([dx, dy, s]) => dome(ax + dx, ay + dy, s)).join('') + dome(ax, ay - 2, 7.5, { ribs: 8 }),
    ship(150, 516, 0.8), ship(330, 486, 0.62), ship(262, 548, 0.9), ship(468, 452, 0.5), ship(930, 612, 0.7),
  ].join('');
}

const LAND = once(() => jagged(rosharShore().map(W), { seed: 'azir-costa', amount: 0.06, detail: 4, bite: 0.4 }));

function art() {
  const land = LAND();
  const shore = trimmed(land); // para dibujar; el relieve usa la costa entera
  return [
    rosharGround('azir', W, [land], {
      relief: [...RELIEF_HERE, ...OUTCROPS.map((blob) => ({ blob, height: 0.3 }))], snow: 0.4, zones: ZONES_HERE, over: details, overScale: 2.5,
    }),
    graticule(1000, 640),
    landmass(shore, 'land-edge'),
    RIVERS.map(([w, pts], i) => `<path class="river-thin" style="stroke-width:${w * 2.6}" d="${trail(pts.map(W), { seed: `rio${i}`, depth: 3, amount: 0.12 })}"/>`).join(''),
    `<path class="river-thin" d="${trail(EMUL_RIVER, { seed: 'rio-emul', depth: 3, amount: 0.12 })}"/>`,
    `<clipPath id="azir-tierra"><path d="${shore}"/></clipPath><g clip-path="url(#azir-tierra)">`,
    BORDERS.map(({ pts, major }, i) => {
      const d = jagged(pts.map(W), { seed: `az-fr${i}`, amount: 0.04, detail: 8, closed: false, bite: 0.18 });
      return `<path class="border-under${major ? ' major' : ''}" d="${d}"/><path class="border${major ? ' major' : ''}" d="${d}"/>`;
    }).join(''),
    '</g>',

    regionLabel(...W([362, 384]), 'Azir', { size: 36, spacing: 16 }),
    label(...W([362, 391]), 'Imperio azishano', { cls: 'lbl lbl-note', size: 15 }),
    regionLabel(...W([285, 354]), 'Desh', { size: 14 }),
    regionLabel(...W([303, 388]), 'Yezier', { size: 14 }),
    regionLabel(...W([271, 404]), 'Alm', { size: 13 }),
    regionLabel(...W([270, 436]), 'Liafor', { size: 14 }),
    regionLabel(...W([318, 420]), 'Tashikk', { size: 16 }),
    regionLabel(...W([427, 432]), 'Emul', { size: 16 }),
    regionLabel(...W([392, 482]), 'Tukar', { size: 18 }),
    regionLabel(...W([452, 472]), 'Marat', { size: 18 }),
    regionLabel(...W([482, 420]), 'Tu Fallia', { size: 12, spacing: 3 }),
    seaLabel(...W([322, 458]), 'Golfo de Tashikk', { size: 14, rotate: -4 }),
    townDot(...ZAWFIX, 'Zawfix', { size: 13, dy: 28 }),
    townDot(...YEDDAW, 'Yeddaw', { size: 13, dy: 32 }),
    townDot(...BERIZHET, 'Berizhet', { size: 13, dy: 26 }),
    townDot(...SESEMALEX, 'Sesemalex Dar', { size: 13, dy: 34 }),
    compass(930, 575, 28),
    cartouche(140, 556, 'Azir', 'Corazón del Imperio'),
    frame(1000, 640),
  ].join('');
}

export default {
  id: 'azir',
  parent: 'roshar',
  kind: 'region',
  view: 'map',
  name: 'Azir',
  summary:
    'El corazón del Imperio azishano, famoso por su burocracia: casi todo se resuelve con ensayos, formularios y sellos. Lo gobierna el Primer Aqasix desde Azimir.',
  facts: ['Capital: Azimir', 'Gobernante: el Primer Aqasix, elegido', 'Vecinos: Tashikk y Emul'],
  books: ['El Archivo de las Tormentas', 'Danzante del filo'],
  map: { width: 1000, height: 640, theme: THEMES.rosharTerrain, art, hotspots: [
    { place: 'azimir', x: AZIMIR[0], y: AZIMIR[1] },
    { place: 'urithiru', x: URITHIRU[0], y: URITHIRU[1], labelPos: 'above' },
  ] },
  states: [
    {
      from: 'tormenta-eterna',
      summary: 'Bajo el Primer Aqasix Yanagawn I, Azir se une a la coalición de Dalinar Kholin contra los Fusionados.',
    },
    {
      from: 'viento-verdad',
      summary:
        'Emul y Tashikk se pasan al bando de Odium y Azimir resiste un asedio de diez días. Azir conserva su trono y sigue siendo libre, y la Tormenta Eterna no llega hasta sus tierras.',
    },
  ],
};
