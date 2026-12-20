import { THEMES } from '../themes.js';
import { rng, coast, circlePts, label, mountains, speckle, compass, cartouche, frame, fmt } from '../../art/svg.js';

/*
 * Vista desde arriba. La torre se apoya en la ladera de la montaña (oeste) y
 * su lado plano mira al este, hacia el Origen de las tormentas. Frente a ella,
 * una gran plaza rodeada por las diez plataformas de las Puertas Juramentadas.
 * Está por encima de las nubes.
 */
const T = { x: 360, y: 320 };        // centro del lado plano de la torre
const PLAZA = { x: 700, y: 320, r: 175 };
const GATES = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
  return { x: PLAZA.x + Math.cos(a) * PLAZA.r, y: PLAZA.y + Math.sin(a) * PLAZA.r * 0.82 };
});

/* Media luna de un nivel: semicírculo con el lado plano hacia el este. */
function tier(r) {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI / 2 + (i / 24) * Math.PI;
    pts.push([T.x + Math.cos(a) * r, T.y + Math.sin(a) * r]);
  }
  return `M${pts.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' L')}Z`;
}

function gatePlatform({ x, y }, active) {
  return (
    `<circle class="oathgate" cx="${fmt(x)}" cy="${fmt(y)}" r="26"/>` +
    `<circle class="oathgate-glyph" cx="${fmt(x)}" cy="${fmt(y)}" r="19"/>` +
    `<rect class="bldg-major" x="${fmt(x - 6)}" y="${fmt(y - 6)}" width="12" height="12"/>` +
    (active ? `<circle class="glow-ring" cx="${fmt(x)}" cy="${fmt(y)}" r="32"/>` : '')
  );
}

function art({ inhabited = false, occupied = false } = {}) {
  const r = rng('urithiru');
  const plateau = coast(
    [[40, 120], [200, 60], [480, 70], [760, 90], [930, 150], [960, 320], [930, 500], [760, 575], [480, 585], [200, 570], [40, 510], [70, 320]],
    { seed: 'meseta-ur', depth: 3, amount: 0.08 },
  );
  const tiers = [270, 245, 220, 195, 170, 145, 120, 95, 70, 45];
  let rings = '';
  tiers.forEach((rad, i) => {
    rings += `<path class="${i % 2 ? 'land-hi' : 'land'} tower-tier" d="${tier(rad)}"/>`;
    if (i < 9) rings += `<path class="tier-field" d="${tier(rad - 6)}"/>`;
  });
  let windows = '';
  if (inhabited) {
    for (let i = 0; i < 90; i++) {
      const rad = 50 + r() * 215, a = Math.PI / 2 + r() * Math.PI;
      windows += `<circle class="window-light" cx="${fmt(T.x + Math.cos(a) * rad)}" cy="${fmt(T.y + Math.sin(a) * rad)}" r="${fmt(1.2 + r() * 1.6)}"/>`;
    }
  }
  const clouds = circlePts(500, 320, 560, 360, 18)
    .map(([x, y], i) => `<ellipse class="cloud" cx="${fmt(x)}" cy="${fmt(y)}" rx="${fmt(140 + r() * 80)}" ry="${fmt(50 + r() * 30)}" style="animation-delay:-${i * 1.3}s"/>`)
    .join('');

  return [
    clouds,
    `<path class="land-plain" d="${plateau}"/>`,
    mountains(60, 170, { count: 9, spreadX: 40, spreadY: 90, seed: 'ur-n', size: 22 }),
    mountains(60, 470, { count: 9, spreadX: 40, spreadY: 90, seed: 'ur-s', size: 22 }),
    `<ellipse class="court" cx="${PLAZA.x}" cy="${PLAZA.y}" rx="${PLAZA.r - 40}" ry="${fmt((PLAZA.r - 40) * 0.82)}"/>`,
    inhabited ? speckle('ur-campamento', 90, (x, y) => Math.hypot(x - PLAZA.x, (y - PLAZA.y) / 0.82) < PLAZA.r - 50, { cls: 'camp-dot-g', r: [1.5, 3] }) : '',
    rings,
    `<path class="${inhabited ? 'tower-window lit' : 'tower-window'}" d="M${T.x},${T.y - 270} L${T.x},${T.y + 270}"/>`,
    windows,
    GATES.map((g) => gatePlatform(g, inhabited)).join(''),
    label(T.x - 130, T.y + 6, 'Urithiru', { cls: 'lbl lbl-region', size: 26, spacing: 8 }),
    label(T.x + 18, T.y - 285, 'Lado plano: ventanales hacia el Origen', { cls: 'lbl lbl-small', size: 13, anchor: 'start' }),
    label(PLAZA.x, PLAZA.y + 6, 'Plaza de las Puertas Juramentadas', { cls: 'lbl lbl-town', size: 14 }),
    label(PLAZA.x, PLAZA.y + 26, 'Diez plataformas en círculo', { cls: 'lbl lbl-small', size: 12 }),
    label(500, 618, occupied ? 'Ocupada por los Fusionados' : inhabited ? 'Habitada por la coalición de monarcas y los Caballeros Radiantes' : 'Abandonada: frío, silencio y nubes debajo', { cls: inhabited ? 'lbl lbl-alert' : 'lbl lbl-note', size: 13 }),
    compass(915, 560, 28),
    cartouche(170, 50, 'Urithiru', 'Por encima de las nubes'),
    frame(1000, 640),
  ].join('');
}

/* En la Tormenta Eterna las Puertas vuelven a funcionar: algunas llevan a otros mapas. */
const GATE_LINKS = [
  { place: 'llanuras-quebradas', label: 'Puerta a Narak', i: 5 },
  { place: 'kholinar', label: 'Puerta a Kholinar', i: 6 },
  { place: 'ciudad-thaylen', label: 'Puerta a Thaylen', i: 9 },
  { place: 'azimir', label: 'Puerta a Azimir', i: 2 },
];

const base = { width: 1000, height: 640, maxZoom: 6 };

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
    'Diez plataformas de Puertas Juramentadas frente a la torre',
    'En las montañas de Ur, entre Emul y Hexi',
    'La torre es la manifestación física de un spren vinculador',
  ],
  books: ['El Archivo de las Tormentas'],
  map: { ...base, theme: THEMES.urithiruAbandoned, art: () => art(), hotspots: [] },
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
      map: { ...base, theme: THEMES.rosharOccupied, art: () => art({ inhabited: true, occupied: true }), hotspots: [] },
    },
  ],
};
