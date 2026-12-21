import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { jagged, landmass, circlePts, label, seaLabel, nearPath, compass, cartouche, frame, fmt } from '../../art/svg.js';
import { ROOFS, houses, spread, block, line } from '../../art/city.js';
import { inside } from './luthadel.js';

/*
 * Bilming. De los libros: el único puerto grande de la Cuenca además de
 * Elendel, centro industrial, con un puerto impresionante de clípers y
 * cargueros; un tren elevado; y en el centro la Torre de la Independencia, a
 * la que llaman «la Shaw» porque recuerda a las agujas de Kredik Shaw. El
 * trazado exacto es una interpretación propia.
 */
const LAND = [
  [250, -40], [262, 60], [300, 120], [286, 176], [330, 214], [372, 236], [386, 290], [380, 350], [350, 396], [300, 420],
  [282, 470], [240, 520], [262, 580], [230, 700], [1060, 700], [1060, -40],
];
const COAST = jagged(LAND, { seed: 'bilming', amount: 0.05, detail: 7, bite: 0.45 });
const TOWER = { x: 610, y: 315 };
const RECORDS = { x: 664, y: 256 };
const LOOP = circlePts(TOWER.x, TOWER.y, 150, 112, 18);
const LINE = [[TOWER.x + 150, TOWER.y], [850, 330], [1020, 310]];
const AVENUES = [
  [[395, 315], [TOWER.x, TOWER.y], [1010, 372]],
  [[560, -20], [TOWER.x, TOWER.y], [640, 660]],
  [[330, 110], [470, 210], [TOWER.x, TOWER.y], [800, 500], [900, 660]],
  [[290, 540], [450, 430], [TOWER.x, TOWER.y], [760, 150], [860, -20]],
];
/* Calles en anillo alrededor de la torre; las de afuera se cortan antes de la costa. */
const ring = (rx, ry, open) =>
  Array.from({ length: 41 }, (_, i) => {
    const a = (i / 40 - 0.5) * open;
    return [TOWER.x + Math.cos(a) * rx, TOWER.y + Math.sin(a) * ry];
  });
const RINGS = [ring(84, 63, Math.PI * 2), ring(205, 162, Math.PI * 2), ring(268, 218, 4.3)];
const WAREHOUSES = [[398, 252], [404, 280], [404, 338], [394, 366], [384, 394]];
const FACTORIES = [[420, 120], [470, 96], [520, 130], [400, 500], [450, 530], [510, 506], [820, 190], [866, 160], [850, 470], [905, 440]];

const TERRAIN = {
  key: 'bilming',
  seed: 'bilming-terreno',
  land: [COAST],
  base: { color: '#58653f', tex: 'grass' },
  zones: [
    { pts: [[840, -20], [1020, -20], [1020, 260], [900, 200]], color: '#5f7040', tex: 'fields' },
    { pts: [[860, 520], [1020, 440], [1020, 660], [800, 660]], color: '#5f7040', tex: 'fields' },
    { pts: circlePts(TOWER.x, TOWER.y, 330, 270, 14), color: '#6a675b', tex: 'rock' },
  ],
  sea: { deep: '#0b2740', shelf: '#2b7390' },
};

const STREETS = [...AVENUES, ...RINGS];

/** ¿Se puede construir acá? Lejos de las calles, el tren, las fábricas y el agua. */
function free(x, y) {
  if (!inside(x - 20, y, LAND) || !inside(x, y + 14, LAND) || !inside(x, y - 14, LAND)) return false;
  if (Math.hypot(x - TOWER.x, y - TOWER.y) < 36 || Math.hypot(x - RECORDS.x, y - RECORDS.y) < 25) return false;
  if (AVENUES.some((a) => nearPath(x, y, a, 9)) || RINGS.some((a) => nearPath(x, y, a, 7))) return false;
  if (nearPath(x, y, [...LOOP, LOOP[0]], 9) || nearPath(x, y, LINE, 9)) return false;
  if (WAREHOUSES.some(([wx, wy]) => Math.abs(x - wx) < 22 && Math.abs(y - wy) < 15)) return false;
  return !FACTORIES.some(([fx, fy]) => Math.abs(x - fx) < 33 && Math.abs(y - fy) < 24);
}
const away = (x, y) => Math.hypot((x - TOWER.x) / 330, (y - TOWER.y) / 275);

/** Casas por toda la ciudad, que ralean hacia afuera, y edificios altos en el centro. */
function town() {
  const low = spread('bilming-casas', 1500, (x, y) => {
    const d = away(x, y);
    return d > 0.35 && d < 1 && !(d > 0.76 && Math.abs(Math.sin(x * 12.99 + y * 78.23) * 43758.5) % 1 < (d - 0.76) * 3.6) && free(x, y);
  }, { streets: STREETS, w: [8, 14], h: [6, 9], box: [300, 40, 940, 600] });
  const tall = spread('bilming-altos', 120, (x, y) => away(x, y) < 0.37 && free(x, y), { streets: [], w: [9, 14], h: [8, 11], gap: 1.6, box: [480, 200, 740, 430] });
  return (
    houses('bilming-techos', low, ROOFS) +
    tall
      .sort((a, b) => a[1] - b[1])
      .map(([x, y, w, h]) => {
        const up = 4 + 13 * (0.42 - away(x, y)) * 2.2;
        return block(x - w / 2, y - h / 2 - up, w, h, up, '#d3c6a4', '#75684f') +
          `<path d="M${fmt(x - w / 2 + 1.5)},${fmt(y + h / 2 - up / 2)} h${fmt(w - 3)}" stroke="#f2d98c" stroke-opacity="0.7" stroke-width="1" stroke-dasharray="1.6 1.4"/>`;
      })
      .join('')
  );
}

/** Fábrica: nave larga con techo en dientes de sierra y chimenea con humo. */
const factory = ([x, y]) => {
  const teeth = [0, 1, 2, 3].map((i) => `<rect x="${x - 24 + i * 12}" y="${y - 13}" width="5" height="22" fill="#6b5a49"/>`).join('');
  return (
    block(x - 24, y - 13, 48, 22, 6, '#a3866a', '#5b4636') + teeth +
    block(x + 14, y - 26, 7, 6, 17, '#8f5a45', '#6d4334') +
    `<path class="smoke" d="M${x + 17},${y - 28} q-6,-9 0,-17 q6,-8 1,-16"/>`
  );
};
/** Galpón del puerto. */
const warehouse = ([x, y]) => block(x - 15, y - 8, 30, 13, 4, '#8e8b80', '#57544c') + `<path d="M${x - 15},${y - 1.5} h30" stroke="#57544c" stroke-width="0.8"/>`;

/* Barcos vistos desde arriba: [x, y, giro]. */
const at = ([x, y, a], body) => `<g transform="translate(${x} ${y}) rotate(${a})">${body}</g>`;
const clipper = (p) => at(p, `<path class="hull" d="M-17,0 Q-12,-5 6,-5 Q14,-3 19,0 Q14,3 6,5 Q-12,5 -17,0Z"/><path class="sail" d="M-9,-8 Q-5,0 -9,8Z M0,-9 Q4,0 0,9Z M8,-7 Q12,0 8,7Z"/>`);
const cargo = (p) => at(p, `<path class="hull" d="M-22,-5 H12 L22,0 L12,5 H-22Z"/><rect class="stall-a" x="-16" y="-3" width="8" height="6"/><rect class="stall-b" x="-6" y="-3" width="8" height="6"/>`);
const warship = (p) => at(p, `<path class="hull-iron" d="M-30,-6 H12 L32,0 L12,6 H-30Z"/><path class="hull-iron" d="M6,0 H18 M-16,0 H-26"/><circle class="bldg-tall-side" cx="-16" cy="0" r="3.6"/><circle class="bldg-tall-side" cx="6" cy="0" r="3.6"/>`);

function art({ warships = false } = {}) {
  const loop = `M${LOOP.map((p) => p.map(fmt).join(',')).join(' L')}Z`;
  const track = `${loop} M${LINE.map((p) => p.join(',')).join(' L')}`;
  const { x: tx, y: ty } = TOWER;
  return [
    ground(TERRAIN),
    landmass(COAST, 'land-edge'),
    RINGS.map((p) => `<path class="street" d="${line(p)}"/>`).join(''),
    AVENUES.map((p) => `<path class="street wide" d="${line(p)}"/>`).join(''),
    [250, 274, 298, 322, 346, 370].map((y, i) => `<rect class="dock" x="${318 - (i % 2) * 14}" y="${y}" width="${68 + (i % 2) * 14}" height="5"/>`).join(''),
    WAREHOUSES.map(warehouse).join(''),
    town(),
    FACTORIES.map(factory).join(''),
    `<path class="elevated-under" d="${track}" transform="translate(3 4)"/><path class="elevated" d="${track}"/>`,
    [0, 4, 9, 13].map((i) => `<circle class="pylon" cx="${fmt(LOOP[i][0])}" cy="${fmt(LOOP[i][1])}" r="4.5"/>`).join(''),
    block(RECORDS.x - 17, RECORDS.y - 14, 34, 18, 8, '#cdbf9b', '#6f6350'),
    // la torre: una aguja central con otras más bajas alrededor
    `<circle class="court" cx="${tx}" cy="${ty}" r="27"/>`,
    [[-14, 5, 34], [14, 5, 34], [-7, 9, 26], [7, 9, 26], [0, 8, 66]].map(([dx, dy, h]) => `<path class="spire" d="M${tx + dx - 6},${ty + dy} L${tx + dx},${ty + dy - h} L${tx + dx + 6},${ty + dy}Z"/>`).join(''),
    [[296, 264, 176], [282, 312, 184], [286, 360, 176], [130, 200, 24], [90, 420, -16]].map(clipper).join(''),
    [[278, 288, 2], [270, 336, -3], [190, 470, 8]].map(cargo).join(''),
    warships ? [[180, 262, 4], [164, 306, -2], [180, 350, 6]].map(warship).join('') + label(166, 386, 'Los nuevos acorazados', { cls: 'lbl lbl-alert', size: 11 }) : '',
    label(tx, ty + 32, 'Torre de la Independencia', { cls: 'lbl lbl-town', size: 13 }),
    label(RECORDS.x, RECORDS.y + 26, 'Registros e Investigación', { cls: 'lbl lbl-town', size: 12 }),
    label(312, 408, 'Puerto', { cls: 'lbl lbl-town', size: 14, anchor: 'end' }),
    label(470, 156, 'Fábricas', { cls: 'lbl lbl-small', size: 13 }),
    label(455, 558, 'Fábricas', { cls: 'lbl lbl-small', size: 13 }),
    label(880, 316, 'Tren elevado', { cls: 'lbl lbl-small', size: 12, rotate: -5 }),
    seaLabel(120, 560, 'Mar de Tomend', { size: 15 }),
    label(560, 622, 'Trazado orientativo', { cls: 'lbl lbl-note', size: 12 }),
    compass(945, 585, 26),
    cartouche(150, 50, 'Bilming', 'El otro puerto de la Cuenca'),
    frame(1000, 640),
  ].join('');
}

const base = { width: 1000, height: 640, maxZoom: 8, theme: THEMES.scadrialHarmonyTerrain, hotspots: [] };

export default {
  id: 'bilming',
  parent: 'scadrial',
  kind: 'ciudad',
  view: 'map',
  name: 'Bilming',
  lifespan: { from: 'era-2' },
  summary: 'Ciudad industrial en la costa, al suroeste de Elendel. Es el único puerto grande de la Cuenca además de la capital.',
  facts: [
    'Un puerto enorme, con clípers y barcos de carga',
    'La Torre de la Independencia se levanta en el centro',
    'Un tren elevado recorre la ciudad',
    'Un gran centro industrial',
  ],
  books: ['El metal perdido'],
  map: { ...base, art: () => art() },
  states: [
    {
      from: 'metal-perdido',
      summary:
        'Todas las pistas de Wayne y Marasi llevan a Bilming. En el puerto hay un nuevo tipo de barco de guerra, con casco blindado y torretas.',
      facts: [
        'A la Torre de la Independencia la llaman «la Shaw», porque recuerda a las agujas de Kredik Shaw',
        'El Grupo opera en secreto en la ciudad',
        'Acorazados con torretas en el puerto',
        'Un tren elevado recorre la ciudad',
      ],
      map: { ...base, art: () => art({ warships: true }) },
    },
  ],
};
