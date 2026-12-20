import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { rng, coast, jagged, circlePts, label, mountains, compass, cartouche, frame, fmt } from '../../art/svg.js';

/*
 * Urithiru desde arriba, con el norte arriba.
 *
 * Diez niveles de dieciocho pisos cada uno, cada nivel un poco más chico que
 * el de abajo. Desde el frente parecen círculos, pero son medias lunas: el
 * lado plano mira al este, hacia el Origen, y es una pared lisa y vertical,
 * sin balcones; sólo el centro se abre al este. Los otros lados están llenos
 * de balcones y los bordes de los niveles bajos se funden con las montañas,
 * al norte y al sur. Frente a la torre (al oeste) está la gran meseta con las
 * diez plataformas de las Puertas Juramentadas en círculo. Todo está tan alto
 * que las nubes y las tormentas pasan por debajo, del lado este.
 */
const T = { x: 640, y: 320 }; // centro del lado plano de la torre
const TIERS = [250, 226, 203, 181, 160, 140, 121, 103, 86, 70];
const PLAZA = { x: 225, y: 320, r: 138 };
const GATES = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
  return { x: PLAZA.x + Math.cos(a) * PLAZA.r, y: PLAZA.y + Math.sin(a) * PLAZA.r * 0.92 };
});
/* Vetas de la piedra de la torre: rojas, blancas y naranjas, como las cuchillas de viento. */
const STRATA = ['#8c6a58', '#a39482', '#93705a', '#b2a592', '#8f6650', '#a8988a', '#966f58', '#b6aa98', '#8e6c5c', '#ada08e'];

/** Media luna de un nivel: semicírculo con el lado plano hacia el este. */
function tier(r, cx = T.x) {
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI / 2 + (i / 40) * Math.PI;
    pts.push([cx + Math.cos(a) * r, T.y + Math.sin(a) * r]);
  }
  return `M${pts.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' L')}Z`;
}

/* Balcones: pequeñas salientes en el borde curvo de cada nivel. */
function balconies(r, seed) {
  const rr = rng(seed);
  let d = '';
  const n = Math.round(r / 5);
  for (let i = 1; i < n; i++) {
    if (rr() < 0.35) continue;
    const a = Math.PI / 2 + (i / n) * Math.PI;
    const x0 = T.x + Math.cos(a) * r, y0 = T.y + Math.sin(a) * r;
    const x1 = T.x + Math.cos(a) * (r + 4), y1 = T.y + Math.sin(a) * (r + 4);
    d += `M${fmt(x0)},${fmt(y0)} L${fmt(x1)},${fmt(y1)} `;
  }
  return `<path class="balcony" d="${d}"/>`;
}

/* Nervaduras de la fachada: líneas radiales en cada nivel. */
function ribs() {
  let d = '';
  for (let k = 0; k < TIERS.length - 1; k++) {
    const r0 = TIERS[k + 1], r1 = TIERS[k];
    const n = 12 + (9 - k);
    for (let i = 1; i < n; i++) {
      const a = Math.PI / 2 + (i / n) * Math.PI;
      d += `M${fmt(T.x + Math.cos(a) * r0)},${fmt(T.y + Math.sin(a) * r0)} L${fmt(T.x + Math.cos(a) * r1)},${fmt(T.y + Math.sin(a) * r1)} `;
    }
  }
  return `<path class="rib" d="${d}"/>`;
}

function gatePlatform({ x, y }, active) {
  return (
    `<circle class="oathgate" cx="${fmt(x)}" cy="${fmt(y)}" r="22"/>` +
    `<circle class="oathgate-glyph" cx="${fmt(x)}" cy="${fmt(y)}" r="16"/>` +
    `<rect class="bldg-major" x="${fmt(x - 5)}" y="${fmt(y - 5)}" width="10" height="10"/>` +
    // rampa hacia la plaza
    `<path class="ramp" d="M${fmt(x + (PLAZA.x - x) * 0.16)},${fmt(y + (PLAZA.y - y) * 0.16)} L${fmt(x + (PLAZA.x - x) * 0.3)},${fmt(y + (PLAZA.y - y) * 0.3)}"/>` +
    (active ? `<circle class="glow-ring" cx="${fmt(x)}" cy="${fmt(y)}" r="28"/>` : '')
  );
}

/*
 * Geografía: la meseta es de piedra fría y clara; las montañas que la
 * rodean, nevadas. Del lado este, debajo, sólo hay un mar de nubes.
 */
const LAND = [[-40, -40], [1040, -40], [1040, 96], [900, 110], [760, 80], [660, 66], [646, 320], [660, 574], [760, 560], [900, 530], [1040, 544], [1040, 680], [-40, 680]];
const LAND_D = jagged(LAND, { seed: 'ur-tierra', amount: 0.02, detail: 8, bite: 0.5 });
const TERRAIN = {
  key: 'urithiru',
  seed: 'urithiru-terreno',
  land: [LAND_D],
  base: { color: '#5f5c56', tex: 'rock' },
  zones: [
    { pts: [[-40, -40], [1040, -40], [1040, 110], [600, 96], [380, 110], [-40, 130]], color: '#74777a', tex: 'ice' },
    { pts: [[-40, 520], [380, 530], [600, 548], [1040, 530], [1040, 680], [-40, 680]], color: '#74777a', tex: 'ice' },
    { pts: [[640, 40], [1040, 40], [1040, 120], [660, 130]], color: '#6e6d69', tex: 'mountain' },
    { pts: [[640, 520], [1040, 520], [1040, 600], [660, 600]], color: '#6e6d69', tex: 'mountain' },
    { pts: [[-40, 140], [90, 140], [90, 500], [-40, 500]], color: '#67645e', tex: 'mountain' },
  ],
  relief: [{ blob: [140, 10, 330, 95], height: 1.2 }, { blob: [140, 630, 330, 95], height: 1.2 }, { blob: [840, 20, 200, 85], height: 1.3 }, { blob: [840, 620, 200, 85], height: 1.3 }, { blob: [-10, 320, 70, 260], height: 1 }],
  sea: { deep: '#8e9db0', shelf: '#b9c5d3' },
};

function art({ inhabited = false, occupied = false } = {}) {
  const r = rng('urithiru');
  const clouds = Array.from({ length: 12 }, (_, i) => [700 + r() * 320, 120 + r() * 420, i])
    .map(([x, y, i]) => `<ellipse class="cloud" cx="${fmt(x)}" cy="${fmt(y)}" rx="${fmt(80 + r() * 60)}" ry="${fmt(30 + r() * 20)}" style="animation-delay:-${i * 1.3}s"/>`)
    .join('');

  let rings = '';
  TIERS.forEach((rad, i) => {
    rings += `<path class="tower-tier" style="fill:${STRATA[i]}" d="${tier(rad)}"/>`;
    // la cornisa de cada nivel: en los niveles bajos, campos de cultivo
    if (i < 9) rings += `<path class="${inhabited ? 'tier-field' : 'tier-field dead'}" d="${tier((rad + TIERS[i + 1]) / 2)}"/>`;
    rings += balconies(rad, `balc${i}`);
  });

  let windows = '';
  if (inhabited) {
    for (let i = 0; i < 110; i++) {
      const rad = 74 + r() * 176, a = Math.PI / 2 + 0.08 + r() * (Math.PI - 0.16);
      windows += `<circle class="window-light" cx="${fmt(T.x + Math.cos(a) * rad)}" cy="${fmt(T.y + Math.sin(a) * rad)}" r="${fmt(1 + r() * 1.4)}"/>`;
    }
  }

  return [
    ground(TERRAIN),
    clouds,
    `<path class="land-edge" d="${LAND_D}"/>`,

    // la meseta de las Puertas y el camino a la torre
    `<path class="court" d="${coast(circlePts(PLAZA.x, PLAZA.y, PLAZA.r - 34, (PLAZA.r - 34) * 0.92, 16), { seed: 'ur-plaza', depth: 1, amount: 0.03 })}"/>`,
    inhabited ? `<g class="camp-dot-g">${Array.from({ length: 70 }, () => { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * (PLAZA.r - 44); return `<circle cx="${fmt(PLAZA.x + Math.cos(a) * d)}" cy="${fmt(PLAZA.y + Math.sin(a) * d * 0.92)}" r="${fmt(1.4 + r() * 1.6)}"/>`; }).join('')}</g>` : '',
    `<path class="road-major" d="M${PLAZA.x + PLAZA.r - 30},${PLAZA.y} L${T.x - TIERS[0]},${T.y}"/>`,
    GATES.map((g) => gatePlatform(g, inhabited)).join(''),

    // la torre
    `<path class="tower-shadow" d="${tier(TIERS[0] + 6, T.x + 8)}"/>`,
    rings,
    ribs(),
    // la pared este, lisa, y el atrio que se abre al este en el centro
    `<path class="tower-face" d="M${T.x},${T.y - TIERS[0]} L${T.x},${T.y + TIERS[0]}"/>`,
    `<rect class="${inhabited ? 'atrium lit' : 'atrium'}" x="${T.x - 46}" y="${T.y - 9}" width="46" height="18"/>`,
    `<path class="${inhabited ? 'crystal lit' : 'crystal'}" d="M${T.x - 30},${T.y - 9} l7,9 l-7,9 l-7,-9Z"/>`,
    windows,
    occupied ? `<rect class="occupied-veil" width="1000" height="640"/><circle class="void-glow" cx="${T.x - 40}" cy="${T.y}" r="150"/>` : '',

    label(T.x - 100, T.y + 4, 'Diez niveles en media luna', { cls: 'lbl lbl-small', size: 10, anchor: 'end' }),
    label(T.x + 14, T.y - 30, 'Pared este: lisa,', { cls: 'lbl lbl-small', size: 11, anchor: 'start' }),
    label(T.x + 14, T.y - 16, 'sin balcones, frente al Origen', { cls: 'lbl lbl-small', size: 11, anchor: 'start' }),
    label(T.x + 14, T.y + 22, 'Atrio abierto al este', { cls: 'lbl lbl-small', size: 10, anchor: 'start' }),
    label(T.x - 30, T.y + 32, 'Columna de cristal', { cls: 'lbl lbl-small', size: 9 }),
    label(T.x - 200, T.y + TIERS[0] - 40, 'Mercado del Breakaway, en los niveles bajos', { cls: 'lbl lbl-note', size: 10, anchor: 'end' }),
    label(PLAZA.x, PLAZA.y - 6, 'Meseta de las', { cls: 'lbl lbl-town', size: 13 }),
    label(PLAZA.x, PLAZA.y + 11, 'Puertas Juramentadas', { cls: 'lbl lbl-town', size: 13 }),
    label(PLAZA.x, PLAZA.y + 30, inhabited ? 'las puertas abiertas llevan a otras ciudades' : 'diez plataformas en círculo', { cls: 'lbl lbl-small', size: 10 }),
    label(880, 330, 'Mar de nubes', { cls: 'lbl lbl-sea', size: 15 }),
    label(880, 350, 'las tormentas pasan por debajo', { cls: 'lbl lbl-small', size: 11 }),
    label(500, 622, occupied ? 'Ocupada por los Fusionados' : inhabited ? 'Habitada por la coalición de monarcas y los Caballeros Radiantes' : 'Abandonada: frío, silencio y nubes debajo', { cls: inhabited ? 'lbl lbl-alert' : 'lbl lbl-note', size: 13 }),
    compass(940, 600, 26),
    cartouche(150, 40, 'Urithiru', 'Por encima de las nubes'),
    frame(1000, 640),
  ].join('');
}

/* En la Tormenta Eterna las Puertas vuelven a funcionar: algunas llevan a otros mapas. */
const GATE_LINKS = [
  { place: 'llanuras-quebradas', label: 'Narak', i: 6 },
  { place: 'kholinar', label: 'Kholinar', i: 8 },
  { place: 'ciudad-thaylen', label: 'Thaylen', i: 1 },
  { place: 'azimir', label: 'Azimir', i: 3 },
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
    'Diez niveles semicirculares de 18 pisos cada uno',
    'Diez plataformas de Puertas Juramentadas en la meseta, frente a la torre',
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
        hotspots: GATE_LINKS.map(({ place, label: l, i }) => ({ place, label: l, x: GATES[i].x, y: GATES[i].y, labelPos: GATES[i].y < PLAZA.y ? 'above' : 'below' })),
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
  ],
};
