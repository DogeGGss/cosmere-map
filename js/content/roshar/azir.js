import { THEMES } from '../themes.js';
import { SHORE, RIVERS, BORDERS, RELIEF, rosharGround } from './roshar.js';
import { jagged, trail, landmass, regionLabel, seaLabel, label, townDot, graticule, compass, cartouche, frame, trimmed } from '../../art/svg.js';

/*
 * Azir y sus vecinos, vistos de cerca: la costa, las montañas, los ríos y las
 * fronteras son los del mapa de Roshar, así que los dos mapas coinciden.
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

function art() {
  const land = jagged(SHORE.map(W), { seed: 'azir-costa', amount: 0.06, detail: 4, bite: 0.4 });
  const shore = trimmed(land); // para dibujar; el relieve usa la costa entera
  return [
    rosharGround('azir', W, [land], { relief: RELIEF_HERE, snow: 0.4 }),
    graticule(1000, 640),
    landmass(shore, 'land-edge'),
    RIVERS.map(([w, pts], i) => `<path class="river-thin" style="stroke-width:${w * 2.6}" d="${trail(pts.map(W), { seed: `rio${i}`, depth: 3, amount: 0.12 })}"/>`).join(''),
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
    regionLabel(...W([326, 434]), 'Tashikk', { size: 16 }),
    regionLabel(...W([427, 432]), 'Emul', { size: 16 }),
    regionLabel(...W([392, 482]), 'Tukar', { size: 18 }),
    regionLabel(...W([452, 472]), 'Marat', { size: 18 }),
    regionLabel(...W([482, 420]), 'Tu Fallia', { size: 12, spacing: 3 }),
    seaLabel(...W([322, 458]), 'Golfo de Tashikk', { size: 14, rotate: -4 }),
    townDot(...W([443, 372]), 'Zawfix', { size: 13, dy: 18 }),
    townDot(...W([340, 430]), 'Yeddaw', { size: 13, dy: 18 }),
    townDot(...W([362, 462]), 'Sesemalex Dar', { size: 13, dy: 18 }),
    compass(930, 575, 28),
    cartouche(430, 46, 'Azir', 'Corazón del Imperio'),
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
  ],
};
