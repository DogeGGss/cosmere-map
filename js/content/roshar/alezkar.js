import { THEMES } from '../themes.js';
import {
  coast, trail, crescent, landmass, regionLabel, label, townDot, mountains, mountainChain, hills,
  speckle, graticule, compass, cartouche, frame,
} from '../../art/svg.js';

/* La tierra se extiende fuera del cuadro: sólo la costa norte queda a la vista. */
const LAND = [
  [-200, 96], [60, 108], [150, 86], [240, 104], [330, 82], [420, 102], [510, 86], [600, 110],
  [690, 90], [770, 106], [860, 84], [940, 102], [1200, 92], [1200, 900], [-200, 900],
];

/* Formaciones de roca cerca de la capital. */
function blades() {
  return [[355, 232, 50, 9, -0.25], [402, 270, 44, 8, -0.2], [338, 282, 38, 7, -0.3], [418, 222, 34, 6, -0.15]]
    .map(([x, y, l, w, a]) => `<path class="blade" d="${crescent(x, y, l, w, a)}"/>`)
    .join('');
}

function art({ divided = false, occupied = false } = {}) {
  return [
    graticule(1000, 640),
    landmass(coast(LAND, { seed: 'alezkar', depth: 4, amount: 0.12 })),
    `<path class="border" d="${trail([[770, 110], [760, 260], [790, 400], [770, 640]], { seed: 'frontera-este' })}"/>`,
    hills(880, 280, { count: 26, spreadX: 90, spreadY: 150, seed: 'irreclamadas' }),
    label(880, 150, 'Colinas Irreclamadas', { cls: 'lbl lbl-small', size: 14 }),
    mountainChain([[120, 560], [240, 545], [360, 575], [470, 552]], { seed: 'alez-sur', size: 13, step: 18 }),
    mountains(620, 520, { count: 8, spreadX: 60, spreadY: 25, seed: 'alez-se', size: 11 }),
    mountains(170, 300, { count: 7, spreadX: 45, spreadY: 30, seed: 'alez-o', size: 10 }),
    blades(),
    divided
      ? [
          `<path class="border" d="${trail([[260, 110], [300, 300], [240, 470], [280, 640]], { seed: 'p1' })}"/>`,
          `<path class="border" d="${trail([[520, 100], [500, 320], [560, 640]], { seed: 'p2' })}"/>`,
          `<path class="border" d="${trail([[0, 380], [260, 400], [500, 330], [770, 360]], { seed: 'p3' })}"/>`,
          label(640, 250, 'Principados rivales', { cls: 'lbl lbl-note', size: 15 }),
        ].join('')
      : '',
    occupied ? `<circle class="void-glow" cx="380" cy="250" r="90"/><circle class="void-glow" cx="560" cy="400" r="60"/>` : '',
    occupied ? speckle('ocupacion', 60, () => true, { cls: 'ash-light', r: [1, 2.2], box: [280, 160, 680, 470] }) : '',
    townDot(560, 400, 'Revolar', { size: 13 }),
    regionLabel(470, 470, 'Alezkar', { size: 34, spacing: 14 }),
    occupied ? label(380, 345, 'Ocupada por los cantores', { cls: 'lbl lbl-alert', size: 12 }) : '',
    compass(80, 170, 30),
    cartouche(500, 52, 'Alezkar', 'Reino de Roshar'),
    frame(1000, 640),
  ].join('');
}

const base = {
  width: 1000,
  height: 640,
  hotspots: [
    { place: 'kholinar', x: 380, y: 250 },
    { place: 'llanuras-quebradas', x: 895, y: 420, label: 'Llanuras Quebradas →', labelPos: 'above' },
  ],
};

export default {
  id: 'alezkar',
  parent: 'roshar',
  kind: 'region',
  view: 'map',
  name: 'Alezkar',
  summary: 'Reino guerrero del centro-este de Roshar, gobernado por altos príncipes. Su capital es Kholinar.',
  facts: ['Capital: Kholinar', 'Sociedad dividida entre ojos claros y ojos oscuros', 'Cultura centrada en la guerra y el vorinismo'],
  books: ['El Archivo de las Tormentas'],
  map: { ...base, theme: THEMES.roshar, art: () => art() },
  states: [
    {
      to: 'imperio-final',
      summary: 'Faltan siglos para que Gavilar Kholin una a los altos príncipes rivales en un solo reino.',
      map: { ...base, theme: THEMES.roshar, art: () => art({ divided: true }) },
    },
    {
      from: 'era-2',
      to: 'era-2',
      summary:
        'Reino unificado por Gavilar Kholin. Tras su asesinato reina su hijo Elhokar, y los altos príncipes combaten a los parshendi en las Llanuras Quebradas.',
      facts: ['Rey: Elhokar Kholin', 'Capital: Kholinar', 'El ejército está en las Llanuras Quebradas'],
    },
    {
      from: 'tormenta-eterna',
      summary: 'Alezkar cae ante los cantores y los Fusionados. Kholinar es ocupada y el gobierno alezi se traslada a Urithiru.',
      facts: ['Ocupada por los cantores', 'Gobierno en el exilio, en Urithiru'],
      map: { ...base, theme: THEMES.rosharOccupied, art: () => art({ occupied: true }) },
    },
  ],
};
