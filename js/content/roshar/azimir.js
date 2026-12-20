import { THEMES } from '../themes.js';
import { rng, label, hills, compass, cartouche, frame, fmt } from '../../art/svg.js';

/*
 * Azimir: una grilla ordenada y simétrica, con techos de bronce (obra de un
 * Moldeador de Almas). El Palacio de Bronce al norte; el Gran Mercado, bajo
 * una cúpula, está construido sobre la plataforma de la Puerta Juramentada.
 */
const CITY = { x0: 150, y0: 90, x1: 850, y1: 560 };
const PALACE = { x: 500, y: 165 };
const MARKET = { x: 500, y: 390, r: 70 };
const STEP = 50;

function blocks() {
  const r = rng('azimir-manzanas');
  let out = '';
  for (let x = CITY.x0; x < CITY.x1; x += STEP) {
    for (let y = CITY.y0; y < CITY.y1; y += STEP) {
      const cx = x + STEP / 2, cy = y + STEP / 2;
      if (Math.abs(cx - 500) < 30) continue; // gran avenida
      if (Math.hypot(cx - PALACE.x, cy - PALACE.y) < 95) continue;
      if (Math.hypot(cx - MARKET.x, cy - MARKET.y) < MARKET.r + 30) continue;
      const cls = r() < 0.22 ? 'bronze' : 'bldg';
      // cada manzana se divide en dos o cuatro edificios, en espejo
      const pad = 6, w = STEP - pad * 2;
      if (r() < 0.5) {
        out += `<rect class="${cls}" x="${x + pad}" y="${y + pad}" width="${w}" height="${fmt(w / 2 - 2)}"/><rect class="${cls}" x="${x + pad}" y="${fmt(y + pad + w / 2 + 2)}" width="${w}" height="${fmt(w / 2 - 2)}"/>`;
      } else {
        const h = w / 2 - 2;
        out += [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => `<rect class="${cls}" x="${fmt(x + pad + i * (h + 4))}" y="${fmt(y + pad + j * (h + 4))}" width="${fmt(h)}" height="${fmt(h)}"/>`).join('');
      }
    }
  }
  return out;
}

function palace() {
  const { x, y } = PALACE;
  return (
    `<rect class="bronze" x="${x - 80}" y="${y - 50}" width="160" height="100"/>` +
    `<rect class="court" x="${x - 45}" y="${y - 25}" width="90" height="50"/>` +
    [[-80, -50], [80, -50], [-80, 50], [80, 50]].map(([dx, dy]) => `<circle class="bronze" cx="${x + dx}" cy="${y + dy}" r="12"/>`).join('') +
    `<circle class="garden" cx="${x - 25}" cy="${y}" r="7"/><circle class="garden" cx="${x + 25}" cy="${y}" r="7"/>`
  );
}

function art({ gateOpen = false } = {}) {
  const { x, y, r } = MARKET;
  return [
    `<rect class="land-plain" width="1000" height="640"/>`,
    hills(70, 320, { count: 12, spreadX: 50, spreadY: 220, seed: 'azm-o' }),
    hills(930, 320, { count: 12, spreadX: 50, spreadY: 220, seed: 'azm-e' }),
    `<rect class="land-hi" x="${CITY.x0 - 10}" y="${CITY.y0 - 10}" width="${CITY.x1 - CITY.x0 + 20}" height="${CITY.y1 - CITY.y0 + 20}"/>`,
    blocks(),
    `<path class="road-major" d="M500,${CITY.y0 - 10} L500,${CITY.y1 + 10}"/>`,
    `<path class="road-major" d="M${CITY.x0 - 10},${y} L${CITY.x1 + 10},${y}"/>`,
    palace(),
    `<circle class="court" cx="${x}" cy="${y}" r="${r + 18}"/>`,
    `<circle class="dome" cx="${x}" cy="${y}" r="${r}"/>`,
    `<path class="oathgate-glyph" d="M${x - r},${y} A${r},${r} 0 0 1 ${x + r},${y} M${x},${y - r} L${x},${y + r}"/>`,
    gateOpen ? `<circle class="glow-ring" cx="${x}" cy="${y}" r="${r + 10}"/>` : '',
    label(PALACE.x, PALACE.y + 76, 'Palacio de Bronce', { cls: 'lbl lbl-town', size: 15 }),
    label(x, y + r + 40, gateOpen ? 'Gran Mercado · Puerta Juramentada abierta' : 'Gran Mercado (bajo una cúpula de bronce)', { cls: 'lbl lbl-town', size: 14 }),
    label(500, 612, 'Calles en grilla, simétricas: el orden azishano', { cls: 'lbl lbl-note', size: 13 }),
    compass(915, 560, 28),
    cartouche(170, 50, 'Azimir', 'Capital de Azir'),
    frame(1000, 640),
  ].join('');
}

const base = { width: 1000, height: 640, maxZoom: 8, theme: THEMES.azir, hotspots: [] };

export default {
  id: 'azimir',
  parent: 'azir',
  kind: 'ciudad',
  view: 'map',
  name: 'Azimir',
  summary:
    'La capital de Azir, una de las ciudades más grandes y antiguas de Roshar. Sus calles forman una grilla perfecta y muchos techos son de bronce, creados por un Moldeador de Almas.',
  facts: [
    'Palacio de Bronce: sede del gobierno y hogar del Primer Aqasix',
    'El Gran Mercado está construido sobre una Puerta Juramentada',
    'Más poblada que Kholinar',
  ],
  books: ['El Archivo de las Tormentas', 'Danzante del filo'],
  map: { ...base, art: () => art() },
  states: [
    {
      to: 'imperio-final',
      summary: 'Una de las ciudades más antiguas de Roshar. Nadie recuerda que la cúpula del Gran Mercado cubre una Puerta Juramentada.',
    },
    {
      from: 'era-2',
      to: 'era-2',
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
