import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import {
  rng, coast, trail, crescent, circlePts, label, scatter, hills,
  compass, cartouche, frame, fmt,
} from '../../art/svg.js';

/*
 * Kholinar es una de las "ciudades del alba", con un trazado cimático: en el
 * plano oficial es un triángulo redondeado con simetría de tres, círculos en
 * las esquinas y avenidas en forma de lente. Lo que sigue se guía por esa
 * forma y por lo que cuenta la Coppermind: el palacio en el norte, sobre una
 * meseta; la Puerta Juramentada (el Estrado del Monasterio) unida a él por el
 * Paseo del Sol; el Parque del Hacedor de Soles en el norte; las Cataratas
 * Imposibles y el Monumento Lanacin en el suroeste; la muralla que incorpora
 * las cuchillas de viento.
 */
const C = { x: 490, y: 330 };
const R = 256;
const VERTS = [-90, 30, 150].map((d) => {
  const a = (d * Math.PI) / 180;
  return [C.x + Math.cos(a) * R, C.y + Math.sin(a) * R];
});
const SIDE = Math.hypot(VERTS[1][0] - VERTS[0][0], VERTS[1][1] - VERTS[0][1]);
const LOBES = VERTS.map(([x, y]) => [C.x + (x - C.x) * 0.5, C.y + (y - C.y) * 0.5]);
const LOBE_R = R * 0.3;

const PALACE = { x: LOBES[0][0], y: LOBES[0][1] - 18, r: 50 };
const GATE = { x: PALACE.x + 92, y: PALACE.y - 4 };

/** Triángulo de Reuleaux: cada lado es un arco centrado en el vértice opuesto. */
function reuleaux(scale = 1) {
  const v = VERTS.map(([x, y]) => [C.x + (x - C.x) * scale, C.y + (y - C.y) * scale]);
  const r = SIDE * scale;
  return `M${fmt(v[0][0])},${fmt(v[0][1])} A${fmt(r)},${fmt(r)} 0 0 1 ${fmt(v[1][0])},${fmt(v[1][1])} A${fmt(r)},${fmt(r)} 0 0 1 ${fmt(v[2][0])},${fmt(v[2][1])} A${fmt(r)},${fmt(r)} 0 0 1 ${fmt(v[0][0])},${fmt(v[0][1])}Z`;
}

function inReuleaux(x, y, scale = 0.95) {
  const r = SIDE * scale;
  return VERTS.every(([vx, vy]) => Math.hypot(x - (C.x + (vx - C.x) * scale), y - (C.y + (vy - C.y) * scale)) <= r);
}

/* Avenidas: anillos alrededor de los tres lóbulos, el círculo central y las lentes entre ellos. */
function avenues() {
  let out = LOBES.map(([x, y]) => `<circle class="road-major" cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(LOBE_R)}"/>`).join('');
  out += `<circle class="road-major" cx="${C.x}" cy="${C.y}" r="${fmt(R * 0.17)}"/>`;
  for (let i = 0; i < 3; i++) {
    const [ax, ay] = LOBES[i], [bx, by] = LOBES[(i + 1) % 3];
    const d = Math.hypot(bx - ax, by - ay);
    out += `<path class="road-major" d="M${fmt(ax)},${fmt(ay)} A${fmt(d * 0.8)},${fmt(d * 0.8)} 0 0 1 ${fmt(bx)},${fmt(by)} A${fmt(d * 0.8)},${fmt(d * 0.8)} 0 0 1 ${fmt(ax)},${fmt(ay)}"/>`;
  }
  // calles radiales dentro de cada lóbulo
  LOBES.forEach(([x, y], i) => {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + i;
      out += `<path class="road" d="M${fmt(x + Math.cos(a) * LOBE_R * 0.25)},${fmt(y + Math.sin(a) * LOBE_R * 0.25)} L${fmt(x + Math.cos(a) * LOBE_R)},${fmt(y + Math.sin(a) * LOBE_R)}"/>`;
    }
  });
  return out;
}

/* Cuchillas de viento: aletas de roca a lo largo de la muralla y dentro de la ciudad. */
const BLADES = (() => {
  const r = rng('kh-cuchillas');
  const out = [];
  for (let i = 0; i < 12; i++) {
    const t = i / 12;
    const a = -Math.PI / 2 + t * Math.PI * 2 + (r() - 0.5) * 0.2;
    const d = R * (0.86 + r() * 0.12);
    out.push([C.x + Math.cos(a) * d, C.y + Math.sin(a) * d * 0.9, 70 + r() * 60, 10 + r() * 8, a + Math.PI / 2 - 0.3]);
  }
  out.push([C.x - 120, C.y + 40, 90, 14, -0.3], [C.x + 110, C.y + 60, 80, 12, -0.25], [C.x - 10, C.y + 150, 70, 11, -0.35]);
  return out;
})();

/*
 * Geografía: alrededor, campos de cultivo y colinas de piedra; adentro, la
 * ciudad empedrada; la colina del palacio, de roca más clara; los parques,
 * verdes.
 */
const TERRAIN = {
  key: 'kholinar',
  seed: 'kholinar-terreno',
  land: ['M0,0 H1000 V640 H0Z'],
  base: { color: '#5f6644', tex: 'fields' },
  zones: [
    { pts: [[0, 0], [260, 0], [200, 260], [0, 300]], color: '#665d4a', tex: 'rock' },
    { pts: [[760, 420], [1000, 380], [1000, 640], [720, 640]], color: '#665d4a', tex: 'rock' },
    { d: reuleaux(), color: '#59544c', tex: 'rock' },
    { pts: circlePts(PALACE.x, PALACE.y, PALACE.r * 1.4, PALACE.r * 1.05, 12), color: '#7a7060', tex: 'rock' },
  ],
  sea: { deep: '#0a2135', shelf: '#1b5a76' },
};

function art({ occupied = false } = {}) {
  const inside = (x, y) =>
    inReuleaux(x, y) &&
    Math.hypot(x - PALACE.x, y - PALACE.y) > PALACE.r + 8 &&
    Math.hypot(x - GATE.x, y - GATE.y) > 30;
  const blades = BLADES.map(([x, y, l, w, a]) => `<path class="blade-shadow" d="${crescent(x + 5, y + 6, l, w, a)}"/><path class="blade" d="${crescent(x, y, l, w, a)}"/>`).join('');
  const contours = [1, 0.7, 0.42].map((k, i) => `<path class="contour" d="${coast(circlePts(PALACE.x, PALACE.y, PALACE.r * k * 1.3, PALACE.r * k, 10), { seed: `kh-col${i}`, depth: 2, amount: 0.1 })}"/>`).join('');
  // Una puerta en el medio de cada arco de la muralla (el arco está centrado en el vértice opuesto).
  const gates = [0, 1, 2].map((i) => {
    const [ax, ay] = VERTS[i], [bx, by] = VERTS[(i + 1) % 3], [ox, oy] = VERTS[(i + 2) % 3];
    const mx = (ax + bx) / 2 - ox, my = (ay + by) / 2 - oy, d = Math.hypot(mx, my);
    return [ox + (mx / d) * SIDE, oy + (my / d) * SIDE];
  });
  const sw = [C.x - 150, C.y + 110];

  return [
    ground(TERRAIN),
    hills(110, 120, { count: 14, spreadX: 80, spreadY: 70, seed: 'kh-h1' }),
    hills(890, 540, { count: 14, spreadX: 80, spreadY: 70, seed: 'kh-h2' }),
    `<path class="river" d="${trail([[1010, 70], [880, 110], [790, 90], [740, 40], [700, -10]], { seed: 'kh-rio' })}"/>`,
    label(860, 90, 'Río Corredor del Viento', { cls: 'lbl lbl-small', size: 12, rotate: -8 }),
    scatter('kh-casas', 1300, inside, { w: [4, 9], h: [4, 8], rot: 30, box: [C.x - R, C.y - R, C.x + R, C.y + R] }),
    avenues(),
    `<circle class="garden" cx="${fmt(PALACE.x - 78)}" cy="${fmt(PALACE.y + 6)}" r="24"/>`,
    `<circle class="garden" cx="${fmt(sw[0])}" cy="${fmt(sw[1])}" r="20"/>`,
    `<path class="river-thin" d="M${fmt(sw[0] - 10)},${fmt(sw[1] - 8)} l8,6 l-6,6 l8,6"/>`,
    `<rect class="statue" x="${fmt(sw[0] + 34)}" y="${fmt(sw[1] + 22)}" width="6" height="6"/>`,
    contours,
    `<rect class="bldg-major" x="${fmt(PALACE.x - 26)}" y="${fmt(PALACE.y - 16)}" width="52" height="32"/>`,
    `<path class="road-major" d="M${fmt(PALACE.x + 26)},${fmt(PALACE.y)} L${fmt(GATE.x - 22)},${fmt(GATE.y)}"/>`,
    `<circle class="oathgate" cx="${GATE.x}" cy="${GATE.y}" r="22"/><circle class="oathgate-glyph" cx="${GATE.x}" cy="${GATE.y}" r="14"/>`,
    blades,
    `<path class="wall" d="${reuleaux()}"/>`,
    gates.map(([x, y]) => `<rect class="bldg-major" x="${fmt(x - 7)}" y="${fmt(y - 7)}" width="14" height="14"/>`).join(''),

    label(GATE.x + 28, GATE.y - 14, 'Estrado del Monasterio', { cls: 'lbl lbl-town', size: 12, anchor: 'start' }),
    label(GATE.x + 28, GATE.y + 2, '(la Puerta Juramentada)', { cls: 'lbl lbl-small', size: 11, anchor: 'start' }),
    label((PALACE.x + GATE.x) / 2, PALACE.y - 12, 'Paseo del Sol', { cls: 'lbl lbl-small', size: 10 }),
    label(PALACE.x - 78, PALACE.y + 44, 'Parque del Hacedor de Soles', { cls: 'lbl lbl-small', size: 10 }),
    label(sw[0] - 4, sw[1] + 30, 'Cataratas Imposibles', { cls: 'lbl lbl-small', size: 10 }),
    label(sw[0] + 40, sw[1] + 52, 'Monumento Lanacin', { cls: 'lbl lbl-small', size: 10 }),
    label(130, 300, 'Cuchillas de viento', { cls: 'lbl lbl-small', size: 13, rotate: -60 }),
    label(VERTS[2][0] + 40, VERTS[2][1] + 30, 'Muralla', { cls: 'lbl lbl-small', size: 12 }),
    occupied
      ? [
          `<circle class="void-glow" cx="${PALACE.x}" cy="${PALACE.y}" r="110"/>`,
          `<circle class="void-glow" cx="${LOBES[2][0]}" cy="${LOBES[2][1]}" r="80"/>`,
          `<circle class="void-glow" cx="${GATE.x}" cy="${GATE.y}" r="50"/>`,
          `<rect class="occupied-veil" width="1000" height="640"/>`,
            label(C.x, 612, 'Ciudad ocupada por los cantores y los Fusionados', { cls: 'lbl lbl-alert', size: 13 }),
        ].join('')
      : '',
    compass(915, 560, 30),
    cartouche(150, 50, 'Kholinar', 'Una ciudad del alba'),
    frame(1000, 640),
  ].join('');
}

const base = {
  width: 1000,
  height: 640,
  maxZoom: 8,
  hotspots: [{ place: 'palacio-kholinar', x: Math.round(PALACE.x), y: Math.round(PALACE.y) }],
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
    'Muralla de sesenta pies que incorpora las cuchillas de viento',
  ],
  books: ['El Archivo de las Tormentas'],
  map: { ...base, theme: THEMES.rosharTerrain, art: () => art() },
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
      map: { ...base, theme: THEMES.rosharOccupied, art: () => art({ occupied: true }) },
    },
  ],
};
