import { THEMES } from '../themes.js';
import {
  rng, coast, trail, crescent, circlePts, label, scatter, speckle, insideEllipse, hills,
  compass, cartouche, frame,
} from '../../art/svg.js';

const C = { x: 480, y: 340 };
const WALL = { rx: 300, ry: 225 };
const HILL = { x: 610, y: 238, r: 78 };
const GATE = { x: 688, y: 214 };

/* Cuchillas de viento: enormes aletas de roca curvadas por las tormentas. */
const BLADES = [
  [300, 250, 190, 26, -0.32], [360, 400, 210, 30, -0.28], [470, 470, 170, 22, -0.22],
  [250, 360, 140, 20, -0.35], [520, 330, 150, 22, -0.3], [610, 420, 180, 26, -0.25],
  [430, 200, 140, 18, -0.38], [700, 330, 120, 18, -0.3], [330, 510, 120, 16, -0.25],
];

function nearBlade(x, y) {
  return BLADES.some(([bx, by, l, w, a]) => {
    const dx = x - bx, dy = y - by;
    const u = dx * Math.cos(a) + dy * Math.sin(a);
    const v = -dx * Math.sin(a) + dy * Math.cos(a);
    return Math.abs(u) < l / 2 + 6 && v > -w - 8 && v < 8;
  });
}

function art({ occupied = false } = {}) {
  const r = rng('kholinar-calles');
  const inside = (x, y) => insideEllipse(x, y, C.x, C.y, WALL.rx - 14, WALL.ry - 14);
  const wall = coast(circlePts(C.x, C.y, WALL.rx, WALL.ry, 18), { seed: 'kh-muralla', depth: 2, amount: 0.05 });
  const gates = [[C.x - WALL.rx, C.y + 10], [C.x + WALL.rx - 4, C.y + 30], [C.x - 20, C.y + WALL.ry], [C.x - 60, C.y - WALL.ry + 2]];
  const roads = gates
    .map(([gx, gy], i) => `<path class="road-major" d="${trail([[gx, gy], [(gx + HILL.x) / 2 + (r() - 0.5) * 40, (gy + HILL.y) / 2 + (r() - 0.5) * 40], [HILL.x - 30, HILL.y + 40]], { seed: `kh-av${i}` })}"/>`)
    .join('');
  let streets = '';
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = 60 + r() * 200;
    const x = C.x + Math.cos(a) * d * 1.1, y = C.y + Math.sin(a) * d * 0.8;
    const b = a + Math.PI / 2 + (r() - 0.5);
    const len = 40 + r() * 70;
    streets += `<path class="road" d="${trail([[x, y], [x + Math.cos(b) * len, y + Math.sin(b) * len]], { seed: `kh-c${i}` })}"/>`;
  }
  const buildings = scatter('kh-casas', 900, (x, y) => inside(x, y) && !nearBlade(x, y) && Math.hypot(x - HILL.x, y - HILL.y) > HILL.r + 6, {
    w: [5, 11], h: [4, 9], rot: 25, box: [C.x - WALL.rx, C.y - WALL.ry, C.x + WALL.rx, C.y + WALL.ry],
  });
  const blades = BLADES.map(([x, y, l, w, a]) => `<path class="blade-shadow" d="${crescent(x + 5, y + 6, l, w, a)}"/><path class="blade" d="${crescent(x, y, l, w, a)}"/>`).join('');
  const contours = [1, 0.72, 0.45].map((k, i) => `<path class="contour" d="${coast(circlePts(HILL.x, HILL.y, HILL.r * k, HILL.r * k * 0.85, 10), { seed: `kh-col${i}`, depth: 2, amount: 0.1 })}"/>`).join('');

  return [
    `<rect class="land-plain" width="1000" height="640"/>`,
    hills(120, 140, { count: 14, spreadX: 90, spreadY: 80, seed: 'kh-h1' }),
    hills(880, 520, { count: 14, spreadX: 90, spreadY: 80, seed: 'kh-h2' }),
    speckle('kh-campos', 140, (x, y) => !insideEllipse(x, y, C.x, C.y, WALL.rx + 20, WALL.ry + 20), { cls: 'ash-light', r: [0.8, 1.6] }),
    `<path class="land-hi" d="${wall}"/>`,
    streets,
    roads,
    buildings,
    contours,
    blades,
    `<path class="wall" d="${wall}"/>`,
    gates.map(([x, y]) => `<rect class="bldg-major" x="${x - 7}" y="${y - 7}" width="14" height="14"/>`).join(''),
    `<circle class="oathgate" cx="${GATE.x}" cy="${GATE.y}" r="17"/><circle class="oathgate-glyph" cx="${GATE.x}" cy="${GATE.y}" r="11"/>`,
    label(GATE.x + 26, GATE.y - 18, 'Puerta Juramentada', { cls: 'lbl lbl-town', size: 13, anchor: 'start' }),
    label(255, 222, 'Cuchillas de viento', { cls: 'lbl lbl-small', size: 14, rotate: -18 }),
    label(C.x - WALL.rx + 30, C.y + WALL.ry - 6, 'Muralla', { cls: 'lbl lbl-small', size: 13 }),
    occupied
      ? [
          `<circle class="void-glow" cx="${HILL.x}" cy="${HILL.y}" r="120"/>`,
          `<circle class="void-glow" cx="400" cy="400" r="90"/>`,
          `<circle class="void-glow" cx="300" cy="280" r="70"/>`,
          label(480, 600, 'Ciudad ocupada por los cantores y los Fusionados', { cls: 'lbl lbl-alert', size: 13 }),
        ].join('')
      : '',
    compass(915, 90, 30),
    cartouche(170, 58, 'Kholinar', 'Capital de Alezkar'),
    frame(1000, 640),
  ].join('');
}

const base = {
  width: 1000,
  height: 640,
  maxZoom: 8,
  hotspots: [{ place: 'palacio-kholinar', x: HILL.x, y: HILL.y }],
};

export default {
  id: 'kholinar',
  parent: 'alezkar',
  kind: 'ciudad',
  view: 'map',
  name: 'Kholinar',
  summary: 'La capital de Alezkar, construida entre las cuchillas de viento: enormes formaciones de roca esculpidas por las tormentas.',
  facts: [
    'Capital del reino de Alezkar',
    'Rodeada por una gran muralla',
    'El palacio se alza sobre una colina, junto a la plataforma de la Puerta Juramentada',
  ],
  books: ['El Archivo de las Tormentas'],
  map: { ...base, theme: THEMES.roshar, art: () => art() },
  states: [
    {
      to: 'imperio-final',
      summary: 'La antigua ciudad ya se alza entre las cuchillas de viento, siglos antes de los acontecimientos de los libros.',
    },
    {
      from: 'era-2',
      to: 'era-2',
      summary: 'Capital del reino unificado. Mientras el rey Elhokar está en las Llanuras Quebradas, la reina Aesudan gobierna la ciudad.',
    },
    {
      from: 'tormenta-eterna',
      summary: 'Tras el asedio de Juramentada, la ciudad cae y queda en manos de los cantores y los Fusionados.',
      facts: ['Ocupada por los cantores', 'La Puerta Juramentada queda bajo control enemigo'],
      map: { ...base, theme: THEMES.rosharOccupied, art: () => art({ occupied: true }) },
    },
  ],
};
