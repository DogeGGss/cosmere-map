import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { houses, block, dome, rampart, tower, line } from '../../art/city.js';
import { rng, crescent, circlePts, inside, nearPath, trail, mesa, polyPath, craggy, label, compass, cartouche, frame, fmt } from '../../art/svg.js';

/*
 * Kholinar es una de las "ciudades del alba", con un trazado cimático: en el
 * plano oficial es un triángulo de puntas redondeadas con simetría de tres,
 * un gran barrio circular en cada punta y manzanas en forma de lente entre
 * ellos. Lo que sigue se guía por esa forma y por lo que cuenta la
 * Coppermind: el palacio en el norte, sobre una meseta; la Puerta Juramentada
 * (el Estrado del Monasterio) unida a él por el Paseo del Sol; una puerta con
 * su plaza en el medio de cada lado; la muralla, que incorpora las cuchillas
 * de viento. Las calles menores son interpretación propia.
 */
const C = { x: 490, y: 352 };
const TIP = 247, ROUND = 40;
const rad = (d) => (d * Math.PI) / 180;
const at = (x, y, a, r) => [x + Math.cos(a) * r, y + Math.sin(a) * r];
const VERTS = [-90, 30, 150].map((d) => at(C.x, C.y, rad(d), TIP));
const SIDE = TIP * Math.sqrt(3);

/** Contorno de la muralla: arcos centrados en la punta opuesta, unidos por esquinas redondas. */
const WALL = VERTS.flatMap(([x, y], i) => {
  const dir = -90 + i * 120, opp = VERTS[(i + 2) % 3];
  const corner = Array.from({ length: 7 }, (_, k) => at(x, y, rad(dir - 30 + k * 10), ROUND));
  const side = Array.from({ length: 13 }, (_, k) => at(opp[0], opp[1], rad(dir + 30 + ((k + 1) * 60) / 14), SIDE + ROUND));
  return [...corner, ...side];
});
const scaled = (k) => WALL.map(([x, y]) => [C.x + (x - C.x) * k, C.y + (y - C.y) * k]);

/* Los tres barrios redondos, y las puertas en el medio de cada lado. */
const WARDS = [-90, 30, 150].map((d) => at(C.x, C.y, rad(d), 146));
const WARD_R = 98;
const GATES = [0, 1, 2].map((i) => {
  const a = rad(-30 + i * 120), opp = VERTS[(i + 2) % 3];
  return { a, p: at(opp[0], opp[1], a, SIDE + ROUND), plaza: at(opp[0], opp[1], a, SIDE + ROUND - 34) };
});

const PALACE = { x: WARDS[0][0], y: WARDS[0][1] - 6 };
const GATE = { x: PALACE.x + 96, y: PALACE.y + 10 };
const PARK = { x: PALACE.x - 78, y: PALACE.y + 14, r: 21 };
const FALLS = { x: C.x - 172, y: C.y + 78 };
const LANACIN = { x: C.x - 112, y: C.y + 104 };

/* ---------- avenidas ---------- */

const bow = ([ax, ay], [bx, by], k) => {
  const mx = (ax + bx) / 2 - (by - ay) * k, my = (ay + by) / 2 + (bx - ax) * k;
  return Array.from({ length: 13 }, (_, i) => {
    const t = i / 12, u = 1 - t;
    return [u * u * ax + 2 * u * t * mx + t * t * bx, u * u * ay + 2 * u * t * my + t * t * by];
  });
};
const ring = (x, y, r) => circlePts(x, y, r, r, 40).concat([[x + r, y]]);
const AVENUES = [
  ...WARDS.map(([x, y]) => ring(x, y, WARD_R)),
  ring(C.x, C.y, 44),
  // lentes entre los barrios
  ...WARDS.flatMap((w, i) => [bow(w, WARDS[(i + 1) % 3], 0.3), bow(w, WARDS[(i + 1) % 3], -0.24)]),
  // de cada puerta al centro
  ...GATES.map(({ plaza }) => [plaza, at(C.x, C.y, Math.atan2(plaza[1] - C.y, plaza[0] - C.x), 44)]),
];

/* ---------- cuchillas de viento ---------- */

/** `[x, y, largo, ancho, ángulo]`: aletas de roca a lo largo de la muralla y dentro de la ciudad. */
const BLADES = (() => {
  const r = rng('kh-cuchillas');
  const out = [];
  for (let i = 0; i < WALL.length; i += 5) {
    const [x, y] = WALL[i], [nx, ny] = WALL[(i + 1) % WALL.length];
    if (GATES.some(({ p }) => Math.hypot(p[0] - x, p[1] - y) < 52)) continue;
    const a = Math.atan2(ny - y, nx - x), l = 86 + r() * 46;
    out.push([...at(x, y, a - Math.PI / 2, 6), l, l * 0.17, a + (r() - 0.5) * 0.24]);
  }
  out.push([C.x - 84, C.y - 30, 92, 15, -1.05], [C.x + 88, C.y - 26, 96, 15, 1.1], [C.x + 6, C.y + 118, 96, 14, 0.08], [WARDS[1][0] + 44, WARDS[1][1] - 40, 66, 11, 0.7], [WARDS[2][0] - 34, WARDS[2][1] - 46, 66, 11, -0.6]);
  return out;
})();

/** Aleta de roca con sus vetas rojas, blancas y naranjas. */
function blade([x, y, l, w, a]) {
  const nx = Math.sin(a) * w, ny = -Math.cos(a) * w;
  const layer = (k, off, color) => `<path d="${crescent(x + nx * off, y + ny * off, l * k, w * k * 0.9, a)}" fill="${color}"/>`;
  return (
    `<path d="${crescent(x + 7, y + 9, l * 1.03, w * 1.2, a)}" fill="#0b0908" opacity="0.5"/>` +
    `<path d="${crescent(x, y, l, w * 1.15, a)}" fill="#74412f" stroke="#2a1812" stroke-width="1.2"/>` +
    layer(0.93, 0.1, '#a85a3a') + layer(0.84, 0.2, '#8a4634') + layer(0.75, 0.31, '#c4b3a0') + layer(0.69, 0.37, '#8f4b38') + layer(0.55, 0.5, '#b9703f') + layer(0.4, 0.62, '#9a5340')
  );
}

/* ---------- casas ---------- */

const KEEP_OUT = [
  [PALACE.x, PALACE.y, 48], [GATE.x, GATE.y, 32], [PARK.x, PARK.y, PARK.r + 5], [C.x, C.y, 20],
  [FALLS.x, FALLS.y, 20], [LANACIN.x, LANACIN.y, 13], ...GATES.map(({ plaza }) => [...plaza, 23]),
];
const inner = scaled(0.945);

function free(x, y) {
  if (!inside(x, y, inner)) return false;
  if (KEEP_OUT.some(([a, b, r]) => Math.hypot(x - a, y - b) < r)) return false;
  if (y > PALACE.y - 9 && y < GATE.y + 9 && x > PALACE.x && x < GATE.x) return false;
  if (BLADES.some(([bx, by, l, w, a]) => {
    const u = (x - bx) * Math.cos(a) + (y - by) * Math.sin(a), v = -(x - bx) * Math.sin(a) + (y - by) * Math.cos(a);
    return Math.abs(u) < l * 0.46 && v < 6 && v > -w * 1.15 - 4;
  })) return false;
  return !AVENUES.some((pts) => nearPath(x, y, pts, 6.6));
}

/** Dónde va cada casa `[x, y, largo, ancho, ángulo]` y cada árbol. */
function townSpots() {
  const r = rng('kh-casas');
  const spots = [], trees = [];
  const add = (x, y, a) => {
    if (!free(x, y)) return;
    if (r() < 0.04) trees.push([x, y]);
    else spots.push([x, y, 6.8 + r() * 2, 5.4 + r() * 1.6, a + (r() - 0.5) * 0.12]);
  };
  // dentro de cada barrio, anillos alrededor de su plaza
  WARDS.forEach(([cx, cy], w) => {
    for (let R = 20, k = 0; R < WARD_R - 5; k++, R += k % 3 ? 9 : 13) {
      const n = Math.floor((2 * Math.PI * R) / 9.4);
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) / n) * Math.PI * 2;
        const spoke = Math.abs((((a + w) / (Math.PI / 6) + 24.5) % 1) - 0.5) * (Math.PI / 6) * R;
        if (spoke > 4) add(cx + Math.cos(a) * R, cy + Math.sin(a) * R, a + Math.PI / 2);
      }
    }
  });
  // en el resto, hileras paralelas a la muralla
  for (let k = 0, inset = 0.925; inset > 0.12; k++, inset -= k % 3 ? 0.033 : 0.05) {
    const pts = scaled(inset);
    let left = 0;
    pts.forEach(([ax, ay], i) => {
      const [bx, by] = pts[(i + 1) % pts.length], len = Math.hypot(bx - ax, by - ay);
      for (; left < len; left += 9.4) {
        const x = ax + ((bx - ax) * left) / len, y = ay + ((by - ay) * left) / len;
        if (WARDS.some(([wx, wy]) => Math.hypot(x - wx, y - wy) < WARD_R + 6)) continue;
        add(x, y, Math.atan2(by - ay, bx - ax));
      }
      left -= len;
    });
  }
  return { spots, trees };
}

function town() {
  const { spots, trees } = townSpots();
  const dots = trees.map(([x, y]) => `M${fmt(x - 3)},${fmt(y)}a3,3 0 1 0 6,0a3,3 0 1 0 -6,0`).join('');
  return `<path class="garden" d="${dots}"/>${houses('kholinar-techos', spots, [['#9d6a55', '#744b3d'], ['#a8977c', '#7d6e59'], ['#8b949b', '#626b73'], ['#6f7f94', '#4d5a6d'], ['#b39a72', '#877253']])}`;
}

function streets() {
  const d = AVENUES.map(line).join(' ');
  return `<path d="${d}" fill="none" stroke="#2a2018" stroke-opacity="0.5" stroke-width="8.4" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#c9bc9d" stroke-width="5.6" stroke-linejoin="round"/>`;
}

/* ---------- lugares ---------- */

/** El palacio, en el centro del barrio norte, sobre su meseta. */
function palace() {
  const { x, y } = PALACE;
  const top = '#c9b48c', side = '#6f6047';
  const plateau = polyPath(craggy(circlePts(x, y, 45, 34, 16), { seed: 'kh-meseta', step: 3, bite: 0.6 }));
  return (
    `<g style="--mesa-top:#8d8069;--mesa-side:#52483a;--mesa-edge:#d8ccb0">${mesa(plateau, 11)}</g>` +
    `<path d="${line([[x, y + 14], [x, y + 46]])}" stroke="#4a4238" stroke-width="10"/><path d="${line([[x, y + 14], [x, y + 46]])}" stroke="#d8ccb0" stroke-width="7" stroke-dasharray="1.6 1.1"/>` +
    block(x - 34, y - 18, 68, 13, 6, top, side) + block(x - 34, y - 18, 13, 30, 6, top, side) + block(x + 21, y - 18, 13, 30, 6, top, side) +
    block(x - 13, y - 22, 26, 22, 9, '#d8c49b', side) + dome(x, y - 12, 9, { ribs: 8 }) +
    [[-34, -20], [26, -20], [-34, 8], [26, 8]].map(([dx, dy]) => block(x + dx - 1, y + dy - 1, 10, 9, 8, '#dccba4', side)).join('')
  );
}

/** El Estrado del Monasterio: la plataforma redonda de la Puerta Juramentada, y el Paseo del Sol que lleva a ella. */
function monastery() {
  const { x, y } = GATE;
  const walk = [[PALACE.x + 34, PALACE.y + 2], [x - 24, y]];
  const pillars = circlePts(x, y, 21, 21, 10).map(([a, b]) => `<circle cx="${fmt(a)}" cy="${fmt(b)}" r="1.9" fill="#e2d6b8" stroke="#2a2018" stroke-width="0.6"/>`).join('');
  return (
    `<path d="${line(walk)}" transform="translate(3 6)" stroke="#0b0908" stroke-opacity="0.45" stroke-width="8"/><path d="${line(walk)}" transform="translate(0 3)" stroke="#5a5144" stroke-width="8"/><path d="${line(walk)}" stroke="#dccba4" stroke-width="7"/><path d="${line(walk)}" stroke="#8d5f31" stroke-width="3"/>` +
    `<ellipse cx="${x + 2}" cy="${y + 8}" rx="28" ry="27" fill="#0b0908" opacity="0.45"/><circle cx="${x}" cy="${y + 4}" r="26" fill="#5a5144"/><circle cx="${x}" cy="${y}" r="26" fill="#a2967c" stroke="#d8ccb0" stroke-width="1.4"/>` +
    `<circle class="oathgate" cx="${x}" cy="${y}" r="16"/><circle class="oathgate-glyph" cx="${x}" cy="${y}" r="10"/>${pillars}`
  );
}

function landmarks() {
  const r = rng('kh-parque');
  let trees = '';
  for (let i = 0; i < 26; i++) {
    const [x, y] = at(PARK.x, PARK.y, r() * 6.3, Math.sqrt(r()) * (PARK.r - 4));
    trees += `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(2 + r() * 1.6)}"/>`;
  }
  const { x, y } = FALLS;
  return (
    // Parque del Hacedor de Soles
    `<circle cx="${PARK.x}" cy="${PARK.y}" r="${PARK.r}" fill="#5f7d4d" stroke="#d8ccb0" stroke-width="1.8"/><g fill="#36552f" stroke="#1e2f1a" stroke-width="0.5">${trees}</g>` +
    // Cataratas Imposibles: el agua cae en escalones, en círculo
    `<circle cx="${x}" cy="${y}" r="16" fill="#6b6557" stroke="#d8ccb0" stroke-width="1.6"/><circle cx="${x}" cy="${y}" r="13" fill="#2f7f9c"/>` +
    `<g fill="none" stroke="#e6f6ff"><circle cx="${x}" cy="${y}" r="10.4" stroke-width="2.4" stroke-dasharray="2.2 1.2"/><circle cx="${x}" cy="${y}" r="6.6" stroke-width="2" stroke-dasharray="1.6 1.2" stroke-opacity="0.8"/></g><circle cx="${x}" cy="${y}" r="3.4" fill="#174f66"/>` +
    // Monumento Lanacin
    `<circle cx="${LANACIN.x}" cy="${LANACIN.y}" r="8.5" fill="#b3a485" stroke="#2a2018" stroke-width="0.8"/>${block(LANACIN.x - 3, LANACIN.y - 6, 6, 6, 5, '#e6dcc4', '#8a7d64')}` +
    // plaza central y las tres plazas de las puertas, con sus puestos
    `<circle cx="${C.x}" cy="${C.y}" r="17" fill="#b3a485" stroke="#d8ccb0" stroke-width="1.6"/><circle cx="${C.x}" cy="${C.y}" r="6" fill="#7a6d56" stroke="#2a2018" stroke-width="0.8"/>` +
    GATES.map(({ plaza: [px, py] }, k) => `<circle cx="${fmt(px)}" cy="${fmt(py)}" r="19" fill="#a99a7b" stroke="#d8ccb0" stroke-width="1.4"/>` +
      circlePts(px, py, 13, 13, 9, k).map(([a, b], i) => `<rect class="stall-${'abc'[i % 3]}" x="${fmt(a - 2)}" y="${fmt(b - 2)}" width="4" height="4"/>`).join('')).join('')
  );
}

/** Dónde se abre la muralla cuando cae la ciudad: el lado sur, junto a su puerta. */
const BREACH = [Math.round(WALL.length * 0.44), Math.round(WALL.length * 0.44) + 2];

function defences(fallen) {
  const n = WALL.length;
  const run = fallen ? [...WALL.slice(BREACH[1]), ...WALL.slice(0, BREACH[0] + 1)] : WALL;
  const towers = WALL.filter((p, i) => i % 5 === 3 && !GATES.some(({ p: g }) => Math.hypot(p[0] - g[0], p[1] - g[1]) < 26) && !(fallen && i >= BREACH[0] && i <= BREACH[1]));
  const gates = GATES.map(({ a, p: [x, y] }) => {
    const t = a + Math.PI / 2;
    const out = at(x, y, a, Math.min(150, (640 - y) / Math.max(0.01, Math.sin(a))));
    return (
      `<path d="${line([[x, y], out])}" class="road-major"/>` +
      `<path d="${line([at(x, y, a, -6), at(x, y, a, 6)])}" stroke="#3a2f26" stroke-width="15"/>` +
      [-13, 13].map((o) => tower(...at(x, y, t, o), 15)).join('')
    );
  });
  let rubble = '';
  if (fallen) {
    const r = rng('kh-brecha');
    const [ax, ay] = WALL[BREACH[0]], [bx, by] = WALL[BREACH[1] % n];
    for (let i = 0; i < 34; i++) {
      const t = r(), x = ax + (bx - ax) * t + (r() - 0.5) * 26, y = ay + (by - ay) * t + (r() - 0.5) * 34, s = 2 + r() * 4;
      rubble += `M${fmt(x - s)},${fmt(y)} l${fmt(s)},${fmt(-s)} l${fmt(s)},${fmt(s * 0.7)} l${fmt(-s * 0.6)},${fmt(s)}Z`;
    }
    rubble = `<path d="${rubble}" fill="#a89b80" stroke="#1d1610" stroke-width="0.8"/>`;
  }
  return rampart(run, { close: !fallen }) + towers.map(([x, y]) => tower(x, y, 11)).join('') + gates.join('') + rubble;
}

/*
 * Geografía: alrededor, pasto y colinas de piedra, con cultivos cerca del
 * río; adentro, la ciudad empedrada.
 */
const RIVER = [[1000, 194], [930, 178], [872, 128], [806, 112], [748, 66], [722, 0]];
const FIELDS = [[[770, 180], [860, 170], [930, 230], [900, 300], [790, 290]], [[60, 420], [170, 400], [200, 500], [120, 560], [50, 520]]];
const TERRAIN = {
  key: 'kholinar',
  seed: 'kholinar-terreno',
  land: ['M0,0 H1000 V640 H0Z'],
  base: { color: '#676548', tex: 'grass' },
  zones: [
    { pts: [[0, 0], [300, 0], [220, 230], [0, 330]], color: '#6d6353', tex: 'rock' },
    { pts: [[760, 440], [1000, 380], [1000, 640], [700, 640]], color: '#6d6353', tex: 'rock' },
    ...FIELDS.map((pts) => ({ pts, color: '#7b7a4c', tex: 'fields' })),
    { pts: scaled(1.02), color: '#655d50', tex: 'rock' },
  ],
  relief: [{ chain: [[40, 220], [110, 130], [220, 110]], width: 80, height: 0.4 }, { chain: [[800, 600], [880, 520], [980, 480]], width: 80, height: 0.4 }],
  sea: { deep: '#0a2135', shelf: '#1b5a76' },
};

function art({ occupied = false } = {}) {
  const river = trail(RIVER, { seed: 'kh-rio' });
  return [
    ground(TERRAIN),
    `<path d="${river}" fill="none" stroke="#2f3b30" stroke-opacity="0.6" stroke-width="17"/><path d="${river}" fill="none" stroke="${occupied ? '#4d4a8a' : '#3f8ca6'}" stroke-width="12"/>`,
    streets(),
    town(),
    landmarks(),
    palace(),
    monastery(),
    defences(occupied),
    BLADES.map(blade).join(''),

    label(868, 106, 'Río Corredor del Viento', { cls: 'lbl lbl-town', size: 13, anchor: 'start', rotate: 22 }),
    label(GATE.x + 34, GATE.y - 4, 'Estrado del Monasterio', { cls: 'lbl lbl-town', size: 13, anchor: 'start' }),
    label(GATE.x + 34, GATE.y + 11, 'la Puerta Juramentada', { cls: 'lbl lbl-town', size: 11, anchor: 'start' }),
    label((PALACE.x + GATE.x) / 2 + 4, GATE.y + 20, 'Paseo del Sol', { cls: 'lbl lbl-town', size: 9 }),
    label(PARK.x - 4, PARK.y + 36, 'Parque del Hacedor de Soles', { cls: 'lbl lbl-town', size: 10 }),
    label(FALLS.x, FALLS.y + 28, 'Cataratas Imposibles', { cls: 'lbl lbl-town', size: 11 }),
    label(LANACIN.x + 8, LANACIN.y + 21, 'Monumento Lanacin', { cls: 'lbl lbl-town', size: 10 }),
    label(172, 250, 'Cuchillas de viento', { cls: 'lbl lbl-town', size: 14, rotate: -62 }),
    label(778, 420, 'Muralla', { cls: 'lbl lbl-town', size: 13, anchor: 'start' }),
    occupied
      ? [
          `<circle class="void-glow" cx="${PALACE.x}" cy="${PALACE.y}" r="110"/>`,
          `<circle class="void-glow" cx="${fmt(WARDS[2][0])}" cy="${fmt(WARDS[2][1])}" r="80"/>`,
          `<circle class="void-glow" cx="${GATE.x}" cy="${GATE.y}" r="50"/>`,
          '<rect class="occupied-veil" width="1000" height="640"/>',
          label(C.x, 618, 'Ciudad ocupada por los cantores y los Fusionados', { cls: 'lbl lbl-alert', size: 14 }),
        ].join('')
      : '',
    compass(920, 565, 28),
    cartouche(150, 50, 'Kholinar', 'Una ciudad del alba'),
    frame(1000, 640),
  ].join('');
}

/** La planta, para el modelo 3D (3d/kholinar.js). */
export const PLAN = { C, WALL, GATES, WARDS, AVENUES, BLADES, PALACE, PARK, FALLS, LANACIN, BREACH, RIVER, FIELDS, townSpots };

const scene = (options) => ({ load: () => import('./3d/kholinar.js'), options });

const base = {
  width: 1000,
  height: 640,
  maxZoom: 8,
  hotspots: [{ place: 'palacio-kholinar', x: Math.round(PALACE.x), y: Math.round(PALACE.y) - 34, labelPos: 'above' }],
};

export default {
  id: 'kholinar',
  parent: 'alezkar',
  kind: 'ciudad',
  view: 'map',
  name: 'Kholinar',
  summary:
    'La capital de Alezkar, una de las antiguas ciudades del alba. La protegen de las tormentas las cuchillas de viento: enormes aletas de roca con vetas rojas, blancas y naranjas, como las paredes de Urithiru.',
  facts: [
    'Trazado cimático con simetría de tres',
    'El palacio está en el norte, sobre una meseta',
    'La Puerta Juramentada es el Estrado del Monasterio, sede de los fervorosos Kholin',
    'Muralla de sesenta pies que incorpora las cuchillas de viento, con una puerta en el medio de cada lado',
  ],
  books: ['El Archivo de las Tormentas'],
  map: { ...base, theme: THEMES.rosharTerrain, art: () => art(), scene: scene({ look: 'peace' }) },
  states: [
    {
      to: 'era-soledad',
      summary: 'La antigua ciudad ya se alza entre las cuchillas de viento. Tras la muerte del Hacedor de Soles pasa a uno de sus hijos, fundador de la casa Kholin.',
    },
    {
      from: 'guerra-venganza',
      to: 'guerra-venganza',
      summary: 'Capital del reino unificado. Mientras el rey Elhokar está en las Llanuras Quebradas, la reina Aesudan gobierna la ciudad.',
    },
    {
      from: 'tormenta-eterna',
      summary:
        'Tras el asedio de Juramentada, un truenoclasto abre la muralla y la ciudad cae: es la primera vez en la historia moderna que Kholinar es tomada. Queda en manos de los cantores y los Fusionados.',
      facts: ['Ocupada por los cantores', 'La Puerta Juramentada, corrompida por Sja-anat, deja de funcionar'],
      map: { ...base, theme: THEMES.rosharOccupied, art: () => art({ occupied: true }), scene: scene({ look: 'occupied' }) },
    },
    {
      from: 'viento-verdad',
      summary: 'La capital alezi sigue en manos de los cantores y los Fusionados, ahora bajo una Tormenta Eterna que ya no se va.',
      facts: ['Ocupada por los cantores', 'Sin luz tormentosa, ninguna Puerta Juramentada funciona'],
    },
  ],
};
