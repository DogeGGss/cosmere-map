import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { rng, jagged, trail, landmass, label, scatter, mountainChain, mountains, seaLabel, compass, cartouche, frame, fmt } from '../../art/svg.js';

/*
 * De oeste a este: el Campo de Thaylen (fuera de la muralla, con los muelles),
 * el Distrito Bajo, el Distrito Antiguo en el centro (calles en patrón
 * cimático), los distritos Norte y Sur, las terrazas que suben la ladera y el
 * Distrito Real arriba. La Puerta Juramentada, al norte del Distrito Real,
 * junto a los acantilados.
 */
const LAND = [[150, 250], [190, 140], [330, 100], [520, 80], [700, 70], [1200, 40], [1200, 900], [-200, 900], [-200, 560], [100, 520], [170, 440], [130, 350]];
const COAST = jagged(LAND, { seed: 'thaylen', amount: 0.08, detail: 7, bite: 0.55 });
const WALL_X = 330;
const ANCIENT = { x: 505, y: 320, r: 72 };
const ROYAL = { x: 830, y: 320 };
const GATE = { x: 800, y: 130 };

/*
 * El Distrito Antiguo sigue un patrón cimático con simetría de cuatro, como
 * en el plano oficial: dos avenidas en cruz, una plaza semicircular en cada
 * punto cardinal, una plaza redonda en cada diagonal y un rombo en el centro.
 */
function cymatic() {
  const { x, y, r } = ANCIENT;
  const P = (a, d) => [x + Math.cos(a) * d, y + Math.sin(a) * d];
  let roads = `M${x - r},${y} L${x + r},${y} M${x},${y - r} L${x},${y + r} `;
  const d = r * 0.42;
  roads += `M${x},${fmt(y - d)} L${fmt(x + d)},${y} L${x},${fmt(y + d)} L${fmt(x - d)},${y}Z `;
  let plazas = '';
  for (let i = 0; i < 4; i++) {
    const card = (i * Math.PI) / 2, diag = card + Math.PI / 4;
    const [cx, cy] = P(card, r * 0.8), [dx, dy] = P(diag, r * 0.58);
    plazas += `<circle class="court" cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(r * 0.15)}"/>`;
    plazas += `<circle class="court" cx="${fmt(dx)}" cy="${fmt(dy)}" r="${fmt(r * 0.17)}"/>`;
    roads += `M${fmt(dx)},${fmt(dy)} m-${fmt(r * 0.17)},0 a${fmt(r * 0.17)},${fmt(r * 0.17)} 0 1 0 ${fmt(r * 0.34)},0 a${fmt(r * 0.17)},${fmt(r * 0.17)} 0 1 0 -${fmt(r * 0.34)},0 `;
    // calles que unen cada plaza diagonal con las cardinales vecinas
    const [ax, ay] = P(card, r * 0.8), [bx, by] = P(card + Math.PI / 2, r * 0.8);
    roads += `M${fmt(ax)},${fmt(ay)} Q${fmt(dx)},${fmt(dy)} ${fmt(bx)},${fmt(by)} `;
  }
  return (
    `<circle class="land-hi" cx="${x}" cy="${y}" r="${r}"/>` +
    scatter('th-antiguo', 160, (px, py) => Math.hypot(px - x, py - y) < r - 4, { w: [3, 6], h: [3, 6], rot: 45, box: [x - r, y - r, x + r, y + r] }) +
    plazas +
    `<path class="road" d="${roads}"/><circle class="road-major" cx="${x}" cy="${y}" r="${fmt(r * 0.8)}"/><circle class="wall-thin" cx="${x}" cy="${y}" r="${r}"/>`
  );
}

function royalWard() {
  const { x, y } = ROYAL;
  let temples = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + ((i - 4.5) / 10) * Math.PI * 0.9;
    temples += `<rect class="bldg-major" x="${fmt(x + Math.cos(a) * 75 - 6)}" y="${fmt(y + Math.sin(a) * 110 + 110 - 6)}" width="12" height="12"/>`;
  }
  return (
    `<rect class="land-hi" x="${x - 60}" y="${y - 110}" width="120" height="220" rx="16"/>` +
    `<rect class="bronze" x="${x - 30}" y="${y - 25}" width="60" height="50"/>` +
    temples
  );
}

function docks(ruined) {
  const r = rng('muelles');
  let out = '';
  for (let i = 0; i < 9; i++) {
    const y = 300 + i * 26 + r() * 6;
    const len = 30 + r() * 30;
    out += ruined ? `<path class="ruin" d="M${fmt(160 - len)},${fmt(y)} L160,${fmt(y)}"/>` : `<rect class="dock" x="${fmt(158 - len)}" y="${fmt(y - 3)}" width="${fmt(len)}" height="6"/>`;
  }
  return out;
}

/*
 * Geografía: Thaylenah es una isla de roca gris y montañosa. La ciudad sube
 * por la ladera hacia el este; las montañas la cierran por el sur y el este.
 * El Campo de Thaylen, junto al agua, es más llano.
 */
const TERRAIN = {
  key: 'ciudad-thaylen',
  seed: 'thaylen-terreno',
  land: [COAST],
  base: { color: '#5e5b52', tex: 'rock' },
  zones: [
    { pts: [[160, 160], [330, 150], [330, 510], [160, 520]], color: '#6c6754', tex: 'rock' },
    { pts: [[620, 120], [760, 110], [770, 520], [620, 530]], color: '#6a655a', tex: 'rock' },
    { pts: [[740, 180], [900, 180], [900, 470], [740, 470]], color: '#7d7668', tex: 'rock' },
    { pts: [[880, 60], [1000, 60], [1000, 600], [890, 600]], color: '#706c66', tex: 'mountain' },
    { pts: [[120, 540], [1000, 520], [1000, 640], [120, 640]], color: '#6e6a62', tex: 'mountain' },
    { pts: [[700, 70], [880, 70], [880, 170], [700, 170]], color: '#7a7568', tex: 'mountain' },
  ],
  sea: { deep: '#0a2135', shelf: '#1b5a76' },
};

function art({ ruined = false } = {}) {
  const inField = (x, y) => x > 175 && x < WALL_X - 10 && y > 170 && y < 500;
  const inCity = (x, y) => x > WALL_X + 8 && x < 740 && y > 120 && y < 520 && Math.hypot(x - ANCIENT.x, y - ANCIENT.y) > ANCIENT.r + 6;
  return [
    ground(TERRAIN),
    landmass(COAST, 'land-edge'),
    seaLabel(70, 200, 'Estrecho', { size: 15 }),
    seaLabel(250, 70, 'Mar', { size: 15 }),
    mountainChain([[200, 560], [400, 590], [600, 570], [800, 590], [960, 560]], { seed: 'th-s', size: 16, step: 24 }),
    mountains(950, 300, { count: 9, spreadX: 30, spreadY: 200, seed: 'th-e', size: 14 }),
    ruined
      ? scatter('th-ruinas', 70, inField, { cls: 'ruin', w: [6, 14], h: [5, 10] })
      : scatter('th-almacenes', 260, inField, { w: [6, 12], h: [5, 9] }),
    docks(ruined),
    scatter('th-casas', 900, inCity, { w: [4, 9], h: [4, 8], rot: 10 }),
    [640, 680, 720, 760].map((x, i) => `<path class="terrace" d="${trail([[x, 140], [x + 12, 320], [x, 500]], { seed: `ter${i}` })}"/>`).join(''),
    cymatic(),
    royalWard(),
    `<path class="road-major" d="M${ROYAL.x + 60},${ROYAL.y - 40} L1010,${ROYAL.y - 90} M${ROYAL.x + 60},${ROYAL.y} L1010,${ROYAL.y} M${ROYAL.x + 60},${ROYAL.y + 40} L1010,${ROYAL.y + 90}"/>`,
    `<path class="road-major" d="M${ROYAL.x - 20},${ROYAL.y - 110} L${GATE.x},${GATE.y + 30}"/>`,
    `<circle class="oathgate" cx="${GATE.x}" cy="${GATE.y}" r="30"/><circle class="oathgate-glyph" cx="${GATE.x}" cy="${GATE.y}" r="20"/>`,
    `<path class="${ruined ? 'wall' : 'wall'}" d="M${WALL_X},110 L${WALL_X},520"/>`,
    ruined ? `<path class="ruin" d="M${WALL_X - 12},300 L${WALL_X + 12},340"/>` : '',
    label(250, ruined ? 340 : 150, ruined ? 'Campo de Thaylen' : 'Muelles y almacenes', { cls: 'lbl lbl-town', size: 14 }),
    ruined ? label(250, 362, '(arrasado por la Tormenta Eterna)', { cls: 'lbl lbl-small', size: 12 }) : '',
    label(WALL_X, 540, 'Muralla', { cls: 'lbl lbl-small', size: 12 }),
    label(390, 320, 'Distrito Bajo', { cls: 'lbl lbl-small', size: 13, rotate: -90 }),
    label(ANCIENT.x, ANCIENT.y + ANCIENT.r + 20, 'Distrito Antiguo', { cls: 'lbl lbl-town', size: 14 }),
    label(505, 170, 'Distrito Norte', { cls: 'lbl lbl-small', size: 13 }),
    label(505, 490, 'Distrito Sur', { cls: 'lbl lbl-small', size: 13 }),
    label(700, 540, 'Terrazas', { cls: 'lbl lbl-small', size: 13 }),
    label(ROYAL.x, ROYAL.y + 140, 'Distrito Real', { cls: 'lbl lbl-town', size: 14 }),
    label(ROYAL.x, ROYAL.y + 158, 'palacio y diez templos', { cls: 'lbl lbl-small', size: 12 }),
    ruined ? '' : label(GATE.x - 40, GATE.y + 5, 'Puerta Juramentada', { cls: 'lbl lbl-town', size: 13, anchor: 'end' }),
    ruined ? label(500, 618, 'Escenario de la Batalla del Campo de Thaylen', { cls: 'lbl lbl-alert', size: 13 }) : '',
    compass(70, 570, 28),
    cartouche(500, 40, 'Ciudad Thaylen', ''),
    frame(1000, 640),
  ].join('');
}

const base = { width: 1000, height: 640, maxZoom: 8, theme: THEMES.rosharTerrain, hotspots: [] };

export default {
  id: 'ciudad-thaylen',
  parent: 'roshar',
  kind: 'ciudad',
  view: 'map',
  name: 'Ciudad Thaylen',
  summary:
    'La capital de Thaylenah, en la costa noroeste de su isla mayor. Gran puerto de comercio y banca, construida en la ladera y protegida de las tormentas por las montañas.',
  facts: [
    'Distrito Antiguo: el más viejo, con calles en patrón cimático',
    'La Puerta Juramentada está junto al Distrito Real',
    'Una de las ciudades más antiguas de Roshar',
  ],
  books: ['El Archivo de las Tormentas'],
  map: { ...base, art: () => art() },
  states: [
    {
      from: 'tormenta-eterna',
      summary:
        'La Tormenta Eterna golpea de lleno la ciudad y arrasa los muelles. Al final de Juramentada, la Batalla del Campo de Thaylen enfrenta a la coalición de Dalinar con las fuerzas de Odium.',
      facts: ['Reina: Fen Rnamdi', 'Se une a la coalición de Dalinar', 'Puerta Juramentada reabierta hacia Urithiru'],
      map: { ...base, art: () => art({ ruined: true }), hotspots: [{ place: 'urithiru', x: GATE.x, y: GATE.y, label: 'Puerta a Urithiru', labelPos: 'above' }] },
    },
  ],
};
