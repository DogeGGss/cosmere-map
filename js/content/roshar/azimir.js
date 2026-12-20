import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { rng, label, hills, compass, cartouche, frame, fmt } from '../../art/svg.js';

/*
 * Azimir, guiado por el plano oficial de la ciudad: una grilla densa de
 * manzanas cuadradas, cruzada por grandes avenidas diagonales que convergen
 * en el Palacio de Bronce, en el centro. El Gran Mercado, bajo una cúpula de
 * bronce, queda justo al sur del palacio y está construido sobre la
 * plataforma de la Puerta Juramentada. Muchos techos son de bronce, obra de
 * un Moldeador de Almas.
 */
const CITY = { x0: 140, y0: 70, x1: 860, y1: 580 };
const PALACE = { x: 500, y: 290, r: 62 };
const MARKET = { x: 478, y: 420, r: 44 };
const STEP = 30;
const RAYS = [22, 45, 68, 112, 135, 158, 202, 225, 248, 292, 315, 338].map((d) => (d * Math.PI) / 180);

/** Punto donde un rayo desde el palacio sale de la ciudad. */
function rayEnd(a) {
  const dx = Math.cos(a), dy = Math.sin(a);
  const tx = dx > 0 ? (CITY.x1 - PALACE.x) / dx : (CITY.x0 - PALACE.x) / dx;
  const ty = dy > 0 ? (CITY.y1 - PALACE.y) / dy : (CITY.y0 - PALACE.y) / dy;
  const t = Math.min(tx, ty);
  return [PALACE.x + dx * t, PALACE.y + dy * t];
}

function nearRay(x, y) {
  return RAYS.some((a) => {
    const dx = x - PALACE.x, dy = y - PALACE.y;
    const along = dx * Math.cos(a) + dy * Math.sin(a);
    const across = -dx * Math.sin(a) + dy * Math.cos(a);
    return along > 0 && Math.abs(across) < 9;
  });
}

function blocks() {
  const r = rng('azimir-manzanas');
  let out = '';
  for (let x = CITY.x0; x < CITY.x1; x += STEP) {
    for (let y = CITY.y0; y < CITY.y1; y += STEP) {
      const pad = 4, w = STEP - pad * 2;
      const cx = x + STEP / 2, cy = y + STEP / 2;
      if (Math.abs(cx - PALACE.x) < 14 || Math.abs(cy - PALACE.y) < 14) continue; // avenidas en cruz
      if (Math.hypot(cx - PALACE.x, cy - PALACE.y) < PALACE.r + 26) continue;
      if (Math.hypot(cx - MARKET.x, cy - MARKET.y) < MARKET.r + 18) continue;
      if (nearRay(cx, cy)) continue;
      const cls = r() < 0.2 ? 'bronze' : 'bldg';
      if (r() < 0.5) {
        out += `<rect class="${cls}" x="${x + pad}" y="${y + pad}" width="${w}" height="${fmt(w / 2 - 1)}"/><rect class="${cls}" x="${x + pad}" y="${fmt(y + pad + w / 2 + 1)}" width="${w}" height="${fmt(w / 2 - 1)}"/>`;
      } else {
        out += `<rect class="${cls}" x="${x + pad}" y="${y + pad}" width="${w}" height="${w}"/>`;
      }
    }
  }
  return out;
}

/** Calles de la grilla, una cada manzana. */
function streetGrid() {
  let d = '';
  for (let x = CITY.x0; x <= CITY.x1; x += STEP) d += `M${x},${CITY.y0} L${x},${CITY.y1} `;
  for (let y = CITY.y0; y <= CITY.y1; y += STEP) d += `M${CITY.x0},${y} L${CITY.x1},${y} `;
  return d;
}

function palace() {
  const { x, y, r } = PALACE;
  return (
    `<circle class="court" cx="${x}" cy="${y}" r="${r}"/>` +
    `<rect class="bronze" x="${x - 34}" y="${y - 22}" width="68" height="44"/>` +
    [[-34, -22], [34, -22], [-34, 22], [34, 22]].map(([dx, dy]) => `<circle class="bronze" cx="${x + dx}" cy="${y + dy}" r="7"/>`).join('') +
    [0, 1, 2, 3].map((i) => {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      return `<circle class="garden" cx="${fmt(x + Math.cos(a) * r * 0.72)}" cy="${fmt(y + Math.sin(a) * r * 0.72)}" r="7"/>`;
    }).join('')
  );
}

/*
 * Geografía: tierra seca y cálida de Azir; la ciudad, empedrada, de piedra
 * más clara. Afuera, algo de matorral.
 */
const TERRAIN = {
  key: 'azimir',
  seed: 'azimir-terreno',
  land: ['M0,0 H1000 V640 H0Z'],
  base: { color: '#7e6642', tex: 'sand' },
  zones: [
    { pts: [[0, 0], [120, 0], [120, 640], [0, 640]], color: '#6e6b44', tex: 'grass' },
    { pts: [[CITY.x0 - 10, CITY.y0 - 10], [CITY.x1 + 10, CITY.y0 - 10], [CITY.x1 + 10, CITY.y1 + 10], [CITY.x0 - 10, CITY.y1 + 10]], color: '#8c7756', tex: 'rock' },
  ],
  sea: { deep: '#0a2135', shelf: '#1b5a76' },
};

function art({ gateOpen = false } = {}) {
  const { x, y, r } = MARKET;
  const rays = RAYS.map((a) => {
    const [ex, ey] = rayEnd(a);
    return `<path class="road-major" d="M${fmt(PALACE.x + Math.cos(a) * PALACE.r)},${fmt(PALACE.y + Math.sin(a) * PALACE.r)} L${fmt(ex)},${fmt(ey)}"/>`;
  }).join('');
  return [
    ground(TERRAIN),
    hills(60, 320, { count: 12, spreadX: 40, spreadY: 220, seed: 'azm-o' }),
    hills(940, 320, { count: 12, spreadX: 40, spreadY: 220, seed: 'azm-e' }),
    `<rect class="land-hi" x="${CITY.x0 - 8}" y="${CITY.y0 - 8}" width="${CITY.x1 - CITY.x0 + 16}" height="${CITY.y1 - CITY.y0 + 16}"/>`,
    `<path class="road" d="${streetGrid()}"/>`,
    blocks(),
    `<path class="road-major" d="M${PALACE.x},${CITY.y0 - 8} L${PALACE.x},${CITY.y1 + 8} M${CITY.x0 - 8},${PALACE.y} L${CITY.x1 + 8},${PALACE.y}"/>`,
    rays,
    palace(),
    `<circle class="court" cx="${x}" cy="${y}" r="${r + 12}"/>`,
    `<circle class="dome" cx="${x}" cy="${y}" r="${r}"/>`,
    `<path class="oathgate-glyph" d="M${x - r},${y} A${r},${r} 0 0 1 ${x + r},${y} M${x},${y - r} L${x},${y + r}"/>`,
    gateOpen ? `<circle class="glow-ring" cx="${x}" cy="${y}" r="${r + 10}"/>` : '',
    label(PALACE.x + PALACE.r + 8, PALACE.y - PALACE.r + 4, 'Palacio de Bronce', { cls: 'lbl lbl-town', size: 14, anchor: 'start' }),
    gateOpen
      ? label(x, y + r + 44, 'Gran Mercado · Puerta abierta', { cls: 'lbl lbl-town', size: 12 })
      : label(x - r - 12, y + 5, 'Gran Mercado', { cls: 'lbl lbl-town', size: 13, anchor: 'end' }),
    label(500, 618, 'Grilla de manzanas y avenidas diagonales hacia el palacio', { cls: 'lbl lbl-note', size: 13 }),
    compass(935, 585, 26),
    cartouche(170, 38, 'Azimir', 'Capital de Azir'),
    frame(1000, 640),
  ].join('');
}

const base = { width: 1000, height: 640, maxZoom: 8, theme: THEMES.azirTerrain, hotspots: [] };

export default {
  id: 'azimir',
  parent: 'azir',
  kind: 'ciudad',
  view: 'map',
  name: 'Azimir',
  summary:
    'La capital de Azir, una de las ciudades más grandes y antiguas de Roshar. Sus calles forman una grilla perfecta y muchos techos son de bronce, creados por un Moldeador de Almas.',
  facts: [
    'Palacio de Bronce: en el centro, donde convergen las avenidas',
    'El Gran Mercado está construido sobre una Puerta Juramentada',
    'Más poblada que Kholinar',
  ],
  books: ['El Archivo de las Tormentas', 'Danzante del filo'],
  map: { ...base, art: () => art() },
  states: [
    {
      to: 'era-soledad',
      summary: 'Una de las ciudades más antiguas de Roshar. Nadie recuerda que la cúpula del Gran Mercado cubre una Puerta Juramentada.',
    },
    {
      from: 'guerra-venganza',
      to: 'guerra-venganza',
      summary: 'Una ola de asesinatos deja vacío el trono del Primer Aqasix una y otra vez: cada nuevo elegido muere a manos de Szeth.',
    },
    {
      from: 'tormenta-eterna',
      summary:
        'Gawx, salvado por Lift, es coronado Primer Aqasix como Yanagawn I. Azir se une a la coalición de Dalinar y la Puerta Juramentada del Gran Mercado se reabre hacia Urithiru.',
      facts: ['Primer Aqasix: Yanagawn I (Gawx)', 'Puerta Juramentada reabierta hacia Urithiru'],
      map: { ...base, art: () => art({ gateOpen: true }), hotspots: [{ place: 'urithiru', x: MARKET.x, y: MARKET.y, label: 'Puerta a Urithiru' }] },
    },
  ],
};
