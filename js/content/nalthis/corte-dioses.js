import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { rng, once, circlePts, polyPath, label, seaLabel, inside, nearPath, cartouche, frame, fmt } from '../../art/svg.js';
import { rampart, tower, dome, block, houses, spread } from '../../art/city.js';
import { along, brush, polygon, crowd } from '../../art/barrios.js';
import { RX, RZ, ARENA, KING, GATE, RING, FOUNTAINS, STATUES, GALLERIES, GODS, PALACES, SHORE, toPlan } from './corte-plano.js';

/*
 * La Corte de los Dioses vista desde arriba, con la misma planta que el modelo
 * 3D (corte-plano.js). En los libros es una meseta amurallada con césped, un
 * palacio por cada Retornado, el anfiteatro donde se reúnen y el palacio negro
 * del Rey-Dios; dónde va cada cosa es una interpretación propia.
 */
const S = 6.3;
const [CX, CY] = toPlan(0, 0);
const oval = (rx, rz, n = 60) => circlePts(CX, CY, rx * S, rz * S, n);
const away = (x, y, k) => Math.hypot((x - CX) / ((RX + k) * S), (y - CY) / ((RZ + k) * S)) > 1;

const TERRAIN = once(() => ({
  key: 'corte-dioses',
  seed: 'corte-terreno',
  snow: 0,
  land: [polyPath([...SHORE.slice(5, 13).map((p) => toPlan(...p)), [1100, 700], [-60, 700], [-60, -60]])],
  base: { color: '#b0905f', tex: 'sand' },
  zones: [{ pts: oval(RX, RZ), color: '#6aa544', tex: 'grass' }],
  relief: [],
  sea: { deep: '#0c4a6c', shelf: '#38b4bf' },
}));

/* Un color de techos por barrio, como en T’Telir. */
const HOODS = [['#d2503f', '#9c362b'], ['#e6ac40', '#b07c24'], ['#3f98a0', '#2a6d74'], ['#9660aa', '#6b407c'], ['#5480bd', '#3a5a8c'], ['#c65a7e', '#94405c'], ['#639c58', '#46723e']];

/** Cúpula de un palacio, con sus gajos. */
const cap = (x, y, r, [mid, light, dark]) => dome(x, y, r, { ribs: r > 5 ? 8 : 0, dark, mid, light });
const slab = (x, y, w, h, fill, line = '#5a4227') => `<rect x="${fmt(x - w / 2)}" y="${fmt(y - h / 2)}" width="${fmt(w)}" height="${fmt(h)}" fill="${fill}" stroke="${line}" stroke-width="0.8"/>`;

/* Cada tipo de palacio, con el frente hacia abajo; una unidad = una del modelo. */
const ROOF = {
  torre: (c) => slab(-1.9 * S, -0.4 * S, 7.8 * S, 6.4 * S, c[1]) + slab(-1.6 * S, -1.2 * S, 4.4 * S, 3.6 * S, '#efe0ba') + slab(-1.6 * S, -1.2 * S, 2.8 * S, 2 * S, c[0]) + cap(3.7 * S, -0.6 * S, 16, c) + cap(-5.2 * S, 2.2 * S, 7.5, c),
  terrazas: (c) => slab(0, -0.2 * S, 11.4 * S, 7.8 * S, '#efe0ba') + slab(0, -1.3 * S, 8 * S, 5 * S, c[1]) + slab(0, -1.6 * S, 5 * S, 3.6 * S, '#f5e8c8') + slab(0, 4 * S, 2.5 * S, 2.8 * S, '#d8c08c') + cap(0, -1.6 * S, 12, c) + cap(-4.5 * S, 2.4 * S, 5.4, c) + cap(4.5 * S, 2.4 * S, 5.4, c),
  gemelas: (c) => slab(0, -2.9 * S, 7.4 * S, 2.8 * S, c[0]) + slab(0, 0.2 * S, 6 * S, 2.3 * S, '#f5e8c8') + slab(-3.9 * S, 0.4 * S, 4.6 * S, 4.6 * S, '#e2cd9e') + slab(3.9 * S, 0.4 * S, 4.6 * S, 4.6 * S, '#e2cd9e') + cap(-3.9 * S, 0.4 * S, 11, c) + cap(3.9 * S, 0.4 * S, 11, c),
  patio: (c) => slab(0, 0, 12 * S, 9 * S, '#eadcb8') + slab(0, -2.9 * S, 11.8 * S, 3 * S, c[0]) + slab(-4.5 * S, 1.3 * S, 2.8 * S, 5.4 * S, c[0]) + slab(4.5 * S, 1.3 * S, 2.8 * S, 5.4 * S, c[0]) + `<circle cx="0" cy="${2 * S}" r="7" fill="#4fc0cc" stroke="#5a4227"/>` + cap(0, -2.9 * S, 11, c) + cap(-4.5 * S, 2.4 * S, 8, c) + cap(4.5 * S, 2.4 * S, 8, c),
  cupula: (c) => slab(0, -0.5 * S, 9 * S, 7.2 * S, c[1]) + slab(0, 3.7 * S, 5.6 * S, 1.6 * S, '#f5e8c8') + [[-3, 1.6], [3, 1.6], [-3, -2.6], [3, -2.6]].map(([x, z]) => cap(x * S, z * S, 6.4, c)).join('') + cap(0, -0.5 * S, 18, c) + [[-4.6, -3.9], [4.6, -3.9], [-4.6, 2.9], [4.6, 2.9]].map(([x, z]) => cap(x * S, z * S, 4.2, c)).join(''),
  pabellon: (c) => slab(0, -2.7 * S, 10.4 * S, 3.2 * S, c[1]) + Array.from({ length: 8 }, (_, i) => slab((i - 3.5) * 1.24 * S, 1.4 * S, 1.24 * S, 4.9 * S, i % 2 ? '#f3e2bd' : c[0])).join('') + cap(-4.7 * S, -2.7 * S, 7.4, c) + cap(4.7 * S, -2.7 * S, 7.4, c) + cap(0, -2.7 * S, 9, c),
};

function court() {
  const r = rng('corte-plano');
  const P = ([x, z]) => toPlan(x, z);
  const road = (a, b, w) => `<path d="M${P(a).map(fmt).join()}L${P(b).map(fmt).join()}" stroke="#ecd9aa" stroke-width="${w}"/>`;
  const shoreline = SHORE.slice(5, 13).map(P);
  const gate = toPlan(GATE.x, 0);
  // la ciudad, abajo
  const land = [...shoreline, [1100, 700], [-60, 700], [-60, -60]];
  const free = (x, y) => away(x, y, 12) && inside(x, y, land) && inside(x + 14, y - 14, land) && !(Math.abs(y - CY) < 34 && x < gate[0]);
  const lots = spread('corte-casas', 900, free, { w: [9, 17], h: [7, 12], gap: 1.6 });
  const wards = Array.from({ length: 34 }, (_, i) => [r() * 1000, r() * 640, i % HOODS.length]);
  const hood = (l) => wards.reduce((a, b) => (Math.hypot(a[0] - l[0], a[1] - l[1]) < Math.hypot(b[0] - l[0], b[1] - l[1]) ? a : b))[2];
  const wood = [], town = [], petals = [], cypress = [];
  for (let i = 0; i < 700; i++) {
    const a = r() * 7, k = 1.02 + r() * 0.13;
    wood.push([CX + Math.cos(a) * RX * S * k, CY + Math.sin(a) * (RZ * S * k + 6), 2.5 + r() * 4]);
  }
  for (let i = 0; i < 260; i++) if (free(...(town[i] = [r() * 1000, r() * 640])) === false) town[i] = null;
  const clear = (x, y, m) => Math.abs(y - CY) > 20 + m && Math.hypot(x - toPlan(ARENA.x, 0)[0], y - CY) > (ARENA.r + 3) * S + m && !(x > toPlan(KING.x - 26, 0)[0] - m && Math.abs(y - CY) < 17 * S + m) &&
    !PALACES.some((q) => Math.hypot(toPlan(q.x, 0)[0] - x, toPlan(0, q.z)[1] - y) < 45 + m) && !FOUNTAINS.some((f) => Math.hypot(P(f)[0] - x, P(f)[1] - y) < 34 + m) && Math.abs(Math.hypot((x - CX) / RING.rx, (y - CY) / RING.rz) / S - 1) * 160 > 11 + m;
  for (let i = 0; i < 2400; i++) {
    const a = r() * 7, k = Math.sqrt(r()) * 0.95, x = CX + Math.cos(a) * RX * S * k, y = CY + Math.sin(a) * RZ * S * k;
    if (!clear(x, y, 3)) continue;
    if (k > 0.82 || r() < 0.18) (r() < 0.5 ? cypress : petals).push([x, y, 2.6 + r() * 4]);
  }
  const blooms = ['#e35a9a', '#f0b13c', '#d8483f', '#a663cf'];
  const [ax] = toPlan(ARENA.x, 0), [kx] = toPlan(KING.x, 0);
  const rings = [[1.03, '#8a5a3a'], [1, '#dcb98a'], [0.9, '#f0dcb0'], [0.8, '#d0b27c'], [0.7, '#f0dcb0'], [0.6, '#d0b27c'], [0.48, '#e9c48a']];
  let arcs = '';
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2, R = ARENA.r * S;
    arcs += `M${fmt(ax + Math.cos(a) * R * 0.48)},${fmt(CY + Math.sin(a) * R * 0.48)}L${fmt(ax + Math.cos(a) * R)},${fmt(CY + Math.sin(a) * R)}`;
  }
  const tiers = [[27, 28, '#1f1d25'], [21.5, 22.5, '#292631'], [16, 17, '#34303d'], [11, 11.5, '#403b4a'], [6.6, 6.6, '#4d4859'], [3.4, 3.4, '#6a6478']];
  const crowdAt = [...along([P([GATE.x, 0]), P([KING.x - 26, 0])], 7), ...along(oval(RING.rx, RING.rz, 50), 14)];
  const steps = Array.from({ length: 22 }, (_, i) => `M${fmt(gate[0] - 12 - i * 8.6)},${CY - 23}v46`).join('');
  return [
    HOODS.map((c, i) => houses(`corte-techos${i}`, lots.filter((l) => hood(l) === i), [c, c, ['#e8d3a6', '#b89f70']])).join(''),
    brush('corte-selva', wood, '#2a6a34'), brush('corte-patios', town.filter(Boolean).map(([x, y]) => [x, y, 2.4]), '#3d8040'),
    // el borde de roca y su sombra
    `<path d="${polygon(oval(RX + 5, RZ + 5), 7, 12)}" fill="#1a0f0a" opacity="0.4"/><path d="${polygon(oval(RX + 4.4, RZ + 4.4))}" fill="#a07c58" stroke="#4a3220"/>`,
    // la escalinata
    `<rect x="${fmt(gate[0] - 206)}" y="${CY - 28}" width="212" height="56" fill="#cdb182" stroke="#4a3220"/><rect x="${fmt(gate[0] - 206)}" y="${CY - 22}" width="212" height="44" fill="#ecd9aa"/><path d="${steps}" stroke="#8a6c44" stroke-width="1.3"/>`,
    `<path d="${polygon(oval(RX, RZ))}" fill="#6fae48"/><path d="${polygon(oval(RX - 5, RZ - 5))}" fill="#7cba50"/>`,
    `<path d="${polygon(oval(RING.rx, RING.rz))}" fill="none" stroke="#c7aa74" stroke-width="20"/><path d="${polygon(oval(RING.rx, RING.rz))}" fill="none" stroke="#ecd9aa" stroke-width="17"/>`,
    road([GATE.x, 0], [KING.x - 22, 0], 34),
    PALACES.map((q) => road([q.x, q.z], [q.x + Math.sin(q.ry) * 11, q.z + Math.cos(q.ry) * 11], 14)).join(''),
    FOUNTAINS.map((f) => road([f[0], 0], [f[0], f[1] * 1.8], 12)).join(''),
    brush('corte-cipreses', cypress, '#2f7a37'), blooms.map((c, i) => brush(`corte-flores${i}`, petals.filter((_, k) => k % 4 === i), c)).join(''),
    crowd('corte-gente', crowdAt.filter(() => r() < 0.7), 5),
    // el anfiteatro
    `<circle cx="${fmt(ax + 5)}" cy="${CY + 7}" r="${fmt(ARENA.r * S)}" fill="#1a0f0a" opacity="0.35"/>`,
    rings.map(([k, c]) => `<circle cx="${fmt(ax)}" cy="${CY}" r="${fmt(ARENA.r * S * k)}" fill="${c}" stroke="#6a4c2c" stroke-width="0.7"/>`).join(''), `<path d="${arcs}" stroke="#8a6c44" stroke-width="1.2"/>`,
    FOUNTAINS.map(P).map(([x, y]) => `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="32" fill="#ecd9aa"/><circle cx="${fmt(x)}" cy="${fmt(y)}" r="21" fill="#4fc0cc" stroke="#a88858" stroke-width="4"/><circle cx="${fmt(x)}" cy="${fmt(y)}" r="10" fill="#8fe0e6" stroke="#ecd9aa" stroke-width="2.4"/><circle cx="${fmt(x)}" cy="${fmt(y)}" r="3" fill="#e6b456"/>`).join(''),
    GALLERIES.map(P).map(([x, y]) => slab(x, y, 15, 72, '#f5e8c8') + `<path d="M${fmt(x)},${fmt(y - 33)}v66" stroke="#c3352f" stroke-width="4" stroke-dasharray="7 5"/>`).join(''),
    STATUES.map(P).map(([x, y]) => block(x - 5, y - 5, 10, 8, 3, '#d8d3c6', '#8f8a80') + `<circle cx="${fmt(x)}" cy="${fmt(y - 2)}" r="2.6" fill="#f0ece0" stroke="#4a453c" stroke-width="0.7"/>`).join(''),
    // los palacios
    PALACES.map((q) => {
      const [x, y] = P([q.x, q.z]);
      return `<g transform="translate(${fmt(x)} ${fmt(y)}) rotate(${fmt((-q.ry * 180) / Math.PI)})"><rect x="-38" y="-28" width="82" height="64" fill="#1a0f0a" opacity="0.3"/>${slab(0, 0, 12 * S, 9 * S, '#dcc592')}${ROOF[q.type](GODS[q.god])}</g>`;
    }).join(''),
    // el palacio negro
    `<rect x="${fmt(kx - 78)}" y="${CY - 78}" width="176" height="182" fill="#0a0706" opacity="0.4"/>`,
    `<rect x="${fmt(kx - KING.d * S * 0.5 - 76)}" y="${CY - 21}" width="80" height="42" fill="#3a3642" stroke="#0a0810"/><path d="${Array.from({ length: 15 }, (_, i) => `M${fmt(kx - KING.d * S * 0.5 - 72 + i * 5.2)},${CY - 21}v42`).join('')}" stroke="#15131a" stroke-width="1.2"/>`,
    tiers.map(([w, h, c], i) => {
      const x = kx + i * 3.4, W = w * S, H = h * S;
      const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => slab(x + a * (W / 2 - 6), CY + b * (H / 2 - 6), 9, 9, '#5a5468', '#0a0810')).join('');
      return slab(x, CY, W, H, c, '#6a6478') + (i < 5 ? corners : '');
    }).join(''),
    rampart(oval(RX, RZ, 68), { close: true }),
    oval(RX, RZ, 17).slice(0, 17).filter(([x]) => x > gate[0] + 14).map(([x, y]) => tower(x, y, 21)).join(''),
    tower(gate[0], CY - 34, 25), tower(gate[0], CY + 34, 25),
    [[gate[0], CY - 36], [gate[0], CY + 32]].map(([x, y]) => cap(x, y, 9, GODS[0])).join(''),
  ].join('');
}

function art() {
  const at = (x, z, text, cls, size, o) => label(...toPlan(x, z), text, { cls: `lbl ${cls}`, size, ...o });
  return [
    ground({ ...TERRAIN(), over: court }),
    at(KING.x + 1, 1, 'Palacio del Rey-Dios', 'lbl-town', 16),
    at(ARENA.x, 1, 'Anfiteatro', 'lbl-town', 15),
    at(-1, -24.2, 'Palacios de los Retornados', 'lbl-town', 14),
    at(-46, 9, 'D’Denir', 'lbl-small', 12),
    at(FOUNTAINS[1][0], FOUNTAINS[1][1] + 7.6, 'Jardines', 'lbl-small', 12),
    at(GATE.x - 15, -7, 'Escalinata', 'lbl-small', 12),
    seaLabel(928, 40, 'Mar Brillante', { size: 15 }),
    label(60, 610, 'T’Telir, al pie de la meseta', { cls: 'lbl lbl-note', size: 12, anchor: 'start' }),
    label(940, 610, 'Trazado orientativo', { cls: 'lbl lbl-note', size: 12, anchor: 'end' }),
    cartouche(150, 46, 'La Corte', 'de los Dioses'),
    frame(1000, 640),
  ].join('');
}

export default {
  id: 'corte-dioses',
  parent: 'ttelir',
  kind: 'edificio',
  view: 'map',
  name: 'Corte de los Dioses',
  summary:
    'Una meseta amurallada en el corazón de T’Telir donde viven los Retornados, los dioses de Hallandren. Cada uno tiene su palacio, sus sacerdotes y su color. El más grande, negro, es el del Rey-Dios.',
  facts: [
    'Los Retornados murieron y volvieron a la vida, sin recuerdos de quiénes eran',
    'Cada semana, un Retornado necesita recibir un Aliento para seguir vivo',
    'En el anfiteatro, los dioses escuchan a los sacerdotes debatir los asuntos del reino',
    'Alrededor de quien junta muchos Alientos, los colores se ven más intensos',
  ],
  books: ['El aliento de los dioses'],
  map: {
    width: 1000,
    height: 640,
    maxZoom: 6,
    theme: THEMES.nalthis,
    art,
    hotspots: [],
    scene: { load: () => import('./3d/corte-dioses.js'), options: {} },
  },
};
