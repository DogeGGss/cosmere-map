import { THEMES } from '../themes.js';
import { coast, trail, landmass, regionLabel, label, townDot, mountains, mountainChain, hills, speckle, graticule, compass, cartouche, frame } from '../../art/svg.js';

/* La tierra sale del cuadro hacia el sur y el este; sólo se ve la costa noroeste. */
const LAND = [[-200, 230], [60, 170], [180, 110], [330, 80], [520, 70], [700, 60], [1200, 50], [1200, 900], [-200, 900]];

function art() {
  return [
    graticule(1000, 640),
    landmass(coast(LAND, { seed: 'azir', depth: 4, amount: 0.1 })),
    speckle('arena', 260, (x, y) => y > 140, { cls: 'ash-light', r: [0.6, 1.4] }),
    `<path class="border" d="${trail([[700, 70], [720, 260], [760, 420], [740, 640]], { seed: 'az-e' })}"/>`,
    `<path class="border" d="${trail([[180, 560], [400, 545], [620, 575], [740, 560]], { seed: 'az-s' })}"/>`,
    mountainChain([[220, 150], [360, 130], [500, 140], [620, 120]], { seed: 'az-n', size: 13, step: 20 }),
    mountains(300, 380, { count: 7, spreadX: 50, spreadY: 30, seed: 'az-c', size: 10 }),
    hills(860, 300, { count: 16, spreadX: 90, spreadY: 140, seed: 'az-h' }),
    `<path class="river-thin" d="${trail([[420, 160], [470, 300], [540, 420], [600, 500]], { seed: 'az-rio' })}"/>`,
    townDot(330, 260, ''),
    townDot(450, 330, ''),
    townDot(260, 470, ''),
    regionLabel(420, 250, 'Azir', { size: 36, spacing: 16 }),
    label(420, 282, 'Imperio azishano', { cls: 'lbl lbl-note', size: 15 }),
    regionLabel(860, 470, 'Emul', { size: 15 }),
    regionLabel(460, 610, 'Tashikk', { size: 15 }),
    compass(915, 120, 30),
    cartouche(150, 50, 'Azir', 'Corazón del Imperio'),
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
  map: { width: 1000, height: 640, theme: THEMES.azir, art, hotspots: [{ place: 'azimir', x: 640, y: 505 }] },
  states: [
    {
      from: 'tormenta-eterna',
      summary: 'Bajo el Primer Aqasix Yanagawn I, Azir se une a la coalición de Dalinar Kholin contra los Fusionados.',
    },
  ],
};
