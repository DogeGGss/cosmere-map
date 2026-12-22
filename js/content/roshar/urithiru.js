import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { rng, jagged, label, compass, cartouche, frame, fmt } from '../../art/svg.js';
import { TIERS, PIERS, GATES, GATE_R, PLATEAU, arc } from './urithiru-plano.js';

/*
 * Urithiru desde arriba, con el norte arriba. Las medidas están en
 * urithiru-plano.js y son las mismas del modelo en 3D.
 *
 * Diez niveles de dieciocho pisos: los dos de abajo, muy anchos y con
 * terrazas de cultivo, y ocho que suben casi a plomo. El lado este es una
 * pared lisa, sin balcones, abierta sólo en el ventanal del atrio. La montaña
 * abraza la torre por el norte y el sur. Al oeste está la meseta y, pegadas a
 * su borde, las diez columnas de roca con las Puertas Juramentadas. Todo está
 * tan alto que las nubes y las tormentas pasan por debajo.
 */
const T = { x: 700, y: 320 }; // el eje de la torre
const K = 5.8; // una unidad de las medidas, en el plano
const at = ([x, z]) => [T.x + x * K, T.y + z * K];
const path = (pts, close = true) => `M${pts.map((p) => at(p).map(fmt).join(',')).join(' L')}${close ? 'Z' : ''}`;
const EDGE = at([6, 0])[0]; // la pared este
const PLAZA = { x: at([-60, 0])[0], y: T.y };
const DOORS = GATES.map(({ name, x, z }) => ({ name, x: at([x, z])[0], y: at([x, z])[1] }));
/* Vetas de la piedra de la torre, como las de las cuchillas de viento. */
const STRATA = ['#8c6a58', '#a39482', '#93705a', '#b2a592', '#8f6650', '#a8988a', '#966f58', '#b6aa98', '#8e6c5c', '#ada08e'];

const tier = (r) => path(arc(r, 48));

/* Balcones: pequeñas salientes en el borde curvo de cada nivel. */
function balconies(r, seed) {
  const rr = rng(seed);
  const n = Math.round(r * 1.6), pts = arc(r, n), out = arc(r + 0.6, n);
  return `<path class="balcony" d="${pts.map((p, i) => (i && i < n && rr() > 0.35 ? path([p, out[i]], false) : '')).join(' ')}"/>`;
}

/* Los arbotantes: diez pilares enormes unidos entre sí y con el segundo nivel. */
function buttresses() {
  const piers = PIERS.angles.map((a) => [-Math.cos(a) * PIERS.r, Math.sin(a) * PIERS.r]);
  return (
    `<path class="buttress" d="${path(piers, false)} ${PIERS.angles.map((a) => path([[-Math.cos(a) * TIERS[1], Math.sin(a) * TIERS[1]], [-Math.cos(a) * PIERS.r, Math.sin(a) * PIERS.r]], false)).join(' ')}"/>` +
    piers.map((p, i) => {
      const [x, y] = at(p);
      return `<rect class="bldg-major" x="${fmt(x - 9)}" y="${fmt(y - 9)}" width="18" height="18" transform="rotate(${fmt((-PIERS.angles[i] * 180) / Math.PI)} ${fmt(x)} ${fmt(y)})"/>`;
    }).join('')
  );
}

function gatePlatform({ x, y }, active) {
  const r = GATE_R * K, a = Math.atan2(T.y - y, PLAZA.x - x);
  const p = (d) => `${fmt(x + Math.cos(a) * d)},${fmt(y + Math.sin(a) * d)}`;
  return (
    `<path class="ramp" d="M${p(r - 2)} L${p(r + 20)}"/>` +
    `<circle class="oathgate" cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(r)}"/>` +
    `<circle class="oathgate-glyph" cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(r * 0.72)}"/>` +
    `<circle class="bldg-major" cx="${fmt(x)}" cy="${fmt(y)}" r="7"/>` +
    (active ? `<circle class="glow-ring" cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(r + 5)}"/>` : '')
  );
}

/*
 * Geografía: la montaña al norte y al sur, la base de la torre y la meseta.
 * Todo lo demás es un mar de nubes.
 */
const NORTH = [[-40, -40], [1040, -40], [1040, 56], [930, 96], [850, 168], [790, 250], [736, 290], [640, 290], [520, 170], [452, 84], [330, 70], [180, 104], [70, 80], [-40, 110]];
const SOUTH = NORTH.map(([x, y], i) => [x, 640 - y + (i % 3) * 6]).reverse();
const LAND = [
  jagged(NORTH, { seed: 'ur-norte', amount: 0.03, detail: 8, bite: 0.6 }),
  jagged(SOUTH, { seed: 'ur-sur', amount: 0.03, detail: 8, bite: 0.6 }),
  jagged(arc(43.5, 40, 2).map(at), { seed: 'ur-base', amount: 0.02, detail: 5, bite: 0.4 }),
  jagged(PLATEAU.map(([x, z]) => at([x * 1.01, z * 1.05])), { seed: 'ur-meseta', amount: 0.025, detail: 6, bite: 0.4 }),
];
const TERRAIN = {
  key: 'urithiru',
  seed: 'urithiru-terreno',
  land: LAND,
  base: { color: '#7d6d60', tex: 'rock' },
  zones: [
    { pts: [[-40, -40], [1040, -40], [1040, 90], [480, 90], [-40, 120]], color: '#66686c', tex: 'ice' },
    { pts: [[-40, 520], [480, 550], [1040, 550], [1040, 680], [-40, 680]], color: '#66686c', tex: 'ice' },
    { pts: [[480, 60], [1040, 60], [860, 200], [736, 300], [560, 240]], color: '#76695f', tex: 'mountain' },
    { pts: [[480, 580], [1040, 580], [860, 440], [736, 340], [560, 400]], color: '#76695f', tex: 'mountain' },
  ],
  relief: [
    { blob: [760, 70, 210, 130], height: 1.35 }, { blob: [760, 575, 210, 125], height: 1.25 },
    { blob: [240, 10, 330, 70], height: 0.6 }, { blob: [240, 632, 330, 70], height: 0.6 },
  ],
  sea: { deep: '#8e9db0', shelf: '#b9c5d3' },
};

/** `beacon`: sin luz tormentosa; las Puertas no andan y un pilar de luz rodea la torre. */
function art({ inhabited = false, occupied = false, beacon = false } = {}) {
  const gates = inhabited && !beacon;
  const r = rng('urithiru');
  const clouds = [[860, 270], [960, 330], [900, 400], [820, 330], [80, 190], [40, 320], [90, 440], [200, 170], [220, 480], [360, 150], [370, 500], [980, 230]]
    .map(([x, y], i) => `<ellipse class="cloud" cx="${fmt(x + r() * 30)}" cy="${fmt(y + r() * 20)}" rx="${fmt(60 + r() * 50)}" ry="${fmt(20 + r() * 16)}" style="animation-delay:-${i * 1.3}s"/>`)
    .join('');

  let rings = '';
  TIERS.forEach((rad, i) => {
    rings += `<path class="tower-tier" style="fill:${STRATA[i]}" d="${tier(rad)}"/>`;
    // las terrazas anchas de abajo son campos de cultivo
    if (i < 2) for (const k of i ? [0.22, 0.5, 0.78] : [0.3, 0.7]) rings += `<path class="${inhabited ? 'tier-field' : 'tier-field dead'}" d="${path(arc(rad + (TIERS[i + 1] - rad) * k, 48), false)}"/>`;
    rings += balconies(rad, `balc${i}`);
  });

  let windows = '';
  if (inhabited) {
    for (let i = 0; i < 110; i++) {
      const [x, y] = at(arc(9 + r() * 25, 100)[4 + Math.floor(r() * 92)]);
      windows += `<circle class="window-light" cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(1 + r() * 1.4)}"/>`;
    }
  }

  return [
    ground(TERRAIN),
    clouds,
    LAND.map((d) => `<path class="land-edge" d="${d}"/>`).join(''),

    // la meseta, las columnas de las Puertas y el camino a la torre
    `<path class="court" d="${path(PLATEAU)}"/>`,
    inhabited ? `<g class="camp-dot-g">${Array.from({ length: 70 }, () => { const [x, y] = at([-46 - r() * 28, (r() < 0.5 ? -1 : 1) * (3 + r() * 9)]); return `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(1.4 + r() * 1.6)}"/>`; }).join('')}</g>` : '',
    `<path class="road-major" d="${path([[-80, 0], [-34, 0]], false)}"/>`,
    DOORS.map((g, i) => gatePlatform(g, gates && GATE_LINKS.some((l) => l.i === i))).join(''),

    // la torre
    beacon ? `<rect width="1000" height="640" fill="#150d24" opacity="0.34"/>${[64, 40, 18].map((w) => `<path class="beacon" style="stroke-width:${w}" d="${tier(TIERS[0] + 1.5)}"/>`).join('')}` : '',
    `<path class="tower-shadow" d="${tier(TIERS[0] + 1.5)}"/>`,
    rings,
    buttresses(),
    // la pared este, lisa, y el atrio que se abre en el centro
    `<path class="tower-face" d="${path([[6, -33.4], [6, 33.4]], false)}"/>`,
    `<rect class="${inhabited ? 'atrium lit' : 'atrium'}" x="${fmt(EDGE - 40)}" y="${T.y - 13}" width="40" height="26"/>`,
    `<path class="${inhabited ? 'crystal lit' : 'crystal'}" d="M${fmt(EDGE - 22)},${T.y - 10} l8,10 l-8,10 l-8,-10Z"/>`,
    windows,
    occupied ? `<rect class="occupied-veil" width="1000" height="640"/><circle class="void-glow" cx="${T.x - 20}" cy="${T.y}" r="150"/>` : '',

    label(EDGE + 12, T.y - 40, 'Pared este, lisa,', { cls: 'lbl lbl-small', size: 11, anchor: 'start' }),
    label(EDGE + 12, T.y - 22, 'frente al Origen', { cls: 'lbl lbl-small', size: 11, anchor: 'start' }),
    label(EDGE + 12, T.y + 8, 'Ventanal del atrio', { cls: 'lbl lbl-small', size: 11, anchor: 'start' }),
    label(...at([-13, 4.5]), 'Diez niveles', { cls: 'lbl lbl-town', size: 13 }),
    label(PLAZA.x, PLAZA.y - 34, 'Meseta de las', { cls: 'lbl lbl-town', size: 13 }),
    label(PLAZA.x, PLAZA.y - 14, 'Puertas Juramentadas', { cls: 'lbl lbl-town', size: 13 }),
    label(PLAZA.x, PLAZA.y + 24, beacon ? 'dejaron de funcionar' : inhabited ? 'algunas vuelven a abrirse' : 'diez columnas de roca sobre el abismo', { cls: 'lbl lbl-small', size: 10 }),
    inhabited ? DOORS.map((g, i) => (gates && !occupied && GATE_LINKS.some((l) => l.i === i) ? '' : label(g.x, g.y + (g.y < T.y ? -38 : 46), g.name, { cls: 'lbl lbl-small', size: 10 }))).join('') : '',
    label(905, 420, 'Mar de nubes', { cls: 'lbl lbl-sea', size: 15 }),
    label(905, 440, beacon ? 'debajo sopla la Tormenta Eterna' : 'las tormentas pasan por debajo', { cls: 'lbl lbl-small', size: 11 }),
    label(500, 622, beacon ? 'Un pilar de luz la separa de la Tormenta Eterna' : occupied ? 'Ocupada por los Fusionados' : inhabited ? 'Habitada por la coalición de monarcas y los Caballeros Radiantes' : 'Abandonada: frío, silencio y nubes debajo', { cls: inhabited ? 'lbl lbl-alert' : 'lbl lbl-note', size: 13 }),
    compass(940, 600, 26),
    cartouche(150, 40, 'Urithiru', 'Por encima de las nubes'),
    frame(1000, 640),
  ].join('');
}

/* En la Tormenta Eterna las Puertas vuelven a funcionar: algunas llevan a otros mapas. */
const GATE_LINKS = [
  { place: 'llanuras-quebradas', label: 'Narak', i: 6 },
  { place: 'kholinar', label: 'Kholinar', i: 7 },
  { place: 'ciudad-thaylen', label: 'Thaylen', i: 5 },
  { place: 'azimir', label: 'Azimir', i: 4 },
];

const base = { width: 1000, height: 640, maxZoom: 6 };
/** Modelo 3D (js/content/roshar/3d/urithiru.js): la vista que se abre primero. */
const scene = (options) => ({ load: () => import('./3d/urithiru.js'), options });

export default {
  id: 'urithiru',
  parent: 'roshar',
  kind: 'ciudad',
  view: 'map',
  name: 'Urithiru',
  summary:
    'La ciudad-torre de los Caballeros Radiantes y antiguo centro de los Reinos de Plata, en las montañas del centro de Roshar. Está tan alto que las tormentas pasan por debajo.',
  facts: [
    'Diez niveles de 18 pisos cada uno: una base muy ancha, con arbotantes, y ocho que suben casi a plomo',
    'Diez Puertas Juramentadas sobre columnas de roca, alrededor de la meseta',
    'La pared este es lisa y sin balcones; mira al Origen de las tormentas',
    'En las montañas de Ur, entre Emul y Hexi',
    'La torre es la manifestación física de un spren vinculador',
  ],
  books: ['El Archivo de las Tormentas'],
  map: { ...base, theme: THEMES.urithiruAbandoned, art: () => art(), hotspots: [], scene: scene({ look: 'abandoned' }) },
  states: [
    {
      to: 'era-soledad',
      summary: 'Abandonada desde hace milenios. Los Radiantes se fueron cuando la torre dejó de funcionar, y las Puertas Juramentadas fueron selladas: para el mundo, Urithiru es un mito.',
    },
    {
      from: 'guerra-venganza',
      to: 'guerra-venganza',
      summary:
        'Una ciudad perdida que Jasnah Kholin intenta encontrar. Al final de Palabras radiantes, Shallan guía al ejército alezi hasta ella a través de la Puerta Juramentada de Narak.',
    },
    {
      from: 'tormenta-eterna',
      summary:
        'Sede de la coalición de monarcas, del gobierno alezi en el exilio y de los Caballeros Radiantes refundados. Los alezi se reparten la torre en "principados", aunque no logran hacer funcionar la calefacción ni el elevador principal.',
      facts: [
        'Gobernada por Dalinar y Navani Kholin',
        'Las Puertas Juramentadas de Vedenar, Azimir y Ciudad Thaylen vuelven a abrirse',
        'Shallan expulsa de la torre a Re-Shephir, una de los Deshechos',
      ],
      map: {
        ...base,
        theme: THEMES.urithiru,
        art: () => art({ inhabited: true }),
        scene: scene({ look: 'inhabited', links: GATE_LINKS }),
        hotspots: GATE_LINKS.map(({ place, label: l, i }) => ({ place, label: l, x: Math.round(DOORS[i].x), y: Math.round(DOORS[i].y), labelPos: DOORS[i].y < T.y ? 'above' : 'below' })),
      },
    },
    {
      from: 'ritmo-guerra',
      summary:
        'Los Fusionados toman la torre y empiezan a corromper al Hermano, el spren que la habita: casi todos los Radiantes caen inconscientes. Kaladin resiste desde adentro y Navani termina vinculándose con el Hermano, que vuelve a despertar la torre.',
      facts: [
        'Ocupada por los Fusionados y los cantores',
        'Sólo Kaladin queda despierto entre los Radiantes',
        'Navani se vuelve la Vinculadora del Hermano',
      ],
      map: { ...base, theme: THEMES.rosharOccupied, art: () => art({ inhabited: true, occupied: true }), hotspots: [], scene: scene({ look: 'occupied' }) },
    },
    {
      from: 'viento-verdad',
      summary:
        'El certamen de campeones se decide en lo alto de la torre: ahí Dalinar renuncia al poder de Honor y muere para salvar a su nieto Gavinor. El Hermano envuelve a Navani en cristal, y Urithiru es el lugar donde los Radiantes siguen activos.',
      facts: [
        'Un pilar de luz la protege de la Tormenta Eterna',
        'Navani, dentro de un cristal, unida al Hermano',
        'El Padre Tormenta muere con el juramento de Dalinar',
        'Las Puertas Juramentadas dejaron de funcionar',
      ],
      map: { ...base, theme: THEMES.urithiru, art: () => art({ inhabited: true, beacon: true }), hotspots: [], scene: scene({ look: 'beacon' }) },
    },
  ],
};
