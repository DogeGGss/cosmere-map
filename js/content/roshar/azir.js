import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { jagged, trail, landmass, regionLabel, label, townDot, mountains, mountainChain, hills, graticule, compass, cartouche, frame } from '../../art/svg.js';

/* La tierra sale del cuadro hacia el sur y el este; sólo se ve la costa noroeste. */
const LAND = [[-200, 230], [60, 170], [180, 110], [330, 80], [520, 70], [700, 60], [1200, 50], [1200, 900], [-200, 900]];
const COAST = jagged(LAND, { seed: 'azir', amount: 0.08, detail: 7, bite: 0.55 });

/*
 * Geografía: Azir es tierra cálida y seca, de arcilla y matorral, con montañas
 * al norte (hacia Yulay y Babatharnam). Emul, al este, es más árido y rojizo;
 * Tashikk, al sur, un poco más verde. El río trae una franja de vegetación.
 */
const ZONES = [
  { pts: [[-200, 300], [1200, 300], [1200, 900], [-200, 900]], color: '#87683f', tex: 'sand' },
  { pts: [[700, 40], [1200, 40], [1200, 900], [730, 900], [760, 420], [720, 260]], color: '#7f6040', tex: 'sand' },
  { pts: [[-200, 540], [740, 548], [740, 900], [-200, 900]], color: '#6b6a42', tex: 'grass' },
  { pts: [[400, 170], [460, 160], [520, 330], [620, 470], [600, 520], [500, 420], [430, 300]], color: '#6c6d40', tex: 'grass' },
  { pts: [[180, 100], [640, 90], [660, 170], [200, 190]], color: '#76705f', tex: 'mountain' },
  { pts: [[240, 340], [370, 340], [360, 420], [250, 420]], color: '#7d6c52', tex: 'mountain' },
];
const TERRAIN = { key: 'azir', seed: 'azir-terreno', land: [COAST], base: { color: '#7c6342', tex: 'sand' }, zones: ZONES, sea: { deep: '#0a2135', shelf: '#1b5a76' } };

const border = (pts, seed) => {
  const d = jagged(pts, { seed, amount: 0.04, detail: 8, closed: false, bite: 0.18 });
  return `<path class="border-under major" d="${d}"/><path class="border major" d="${d}"/>`;
};

function art() {
  return [
    ground(TERRAIN),
    graticule(1000, 640),
    landmass(COAST, 'land-edge'),
    border([[700, 70], [720, 260], [760, 420], [740, 640]], 'az-e'),
    border([[180, 560], [400, 545], [620, 575], [740, 560]], 'az-s'),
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
  map: { width: 1000, height: 640, theme: THEMES.azirTerrain, art, hotspots: [{ place: 'azimir', x: 640, y: 505 }] },
  states: [
    {
      from: 'tormenta-eterna',
      summary: 'Bajo el Primer Aqasix Yanagawn I, Azir se une a la coalición de Dalinar Kholin contra los Fusionados.',
    },
  ],
};
