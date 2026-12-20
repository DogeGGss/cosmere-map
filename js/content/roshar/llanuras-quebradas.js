import { THEMES } from '../themes.js';
import { rng, coast, circlePts, label, hills, speckle, compass, cartouche, frame, fmt } from '../../art/svg.js';

const E = { x: 575, y: 330, rx: 370, ry: 250 };
const CELL = 44;

/* Mesetas: una grilla irregular de celdas, achicadas para dejar abismos entre ellas. */
function buildPlateaus() {
  const r = rng('mesetas');
  const x0 = E.x - E.rx - CELL, y0 = E.y - E.ry - CELL;
  const cols = Math.ceil((E.rx * 2 + CELL * 2) / CELL), rows = Math.ceil((E.ry * 2 + CELL * 2) / CELL);
  const P = [];
  for (let i = 0; i <= cols; i++) {
    P[i] = [];
    for (let j = 0; j <= rows; j++) P[i][j] = [x0 + i * CELL + (r() - 0.5) * CELL * 0.85, y0 + j * CELL + (r() - 0.5) * CELL * 0.85];
  }
  const cells = [];
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const q = [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]];
      const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
      if (((cx - E.x) / E.rx) ** 2 + ((cy - E.y) / E.ry) ** 2 > 1 - r() * 0.12) continue;
      const shrink = 0.64 + r() * 0.2;
      const pts = q.map(([x, y]) => [cx + (x - cx) * shrink, cy + (y - cy) * shrink]);
      cells.push({ i, j, cx, cy, d: coast(pts, { seed: `m${i}-${j}`, depth: 3, amount: 0.22 }) });
    }
  }
  return cells;
}

const PLATEAUS = buildPlateaus();
const nearest = (x, y) => PLATEAUS.reduce((best, c) => (Math.hypot(c.cx - x, c.cy - y) < Math.hypot(best.cx - x, best.cy - y) ? c : best));
const NARAK = nearest(820, 330);
const TORRE = nearest(640, 190);

const HIGHPRINCES = ['Kholin', 'Sadeas', 'Aladar', 'Roion', 'Sebarial', 'Hatham', 'Ruthar', 'Thanadal', 'Vamah', 'Bethab'];
const CAMPS = HIGHPRINCES.map((name, i) => {
  const t = i / (HIGHPRINCES.length - 1);
  return { name, x: 128 + Math.sin(t * Math.PI) * 34, y: 92 + t * 470 };
});

function camps(active) {
  return CAMPS.map(({ name, x, y }) => {
    const ring = `<circle class="${active ? 'camp' : 'camp-ruin'}" cx="${fmt(x)}" cy="${fmt(y)}" r="22"/>`;
    const dots = active ? circlePts(x, y, 11, 11, 7).map(([dx, dy]) => `<circle class="camp-dot" cx="${fmt(dx)}" cy="${fmt(dy)}" r="2.4"/>`).join('') : '';
    const name_ = active ? label(x - 30, y + 4, name, { cls: 'lbl lbl-town', size: 11, anchor: 'end' }) : '';
    return ring + dots + name_;
  }).join('');
}

function bridges() {
  const r = rng('puentes');
  const byKey = new Map(PLATEAUS.map((c) => [`${c.i},${c.j}`, c]));
  let out = '';
  for (const c of PLATEAUS) {
    if (c.cx > E.x + 120 || r() > 0.45) continue;
    const n = byKey.get(`${c.i + 1},${c.j}`) ?? byKey.get(`${c.i},${c.j + 1}`);
    if (!n) continue;
    const mx = (c.cx + n.cx) / 2, my = (c.cy + n.cy) / 2;
    const dx = n.cx - c.cx, dy = n.cy - c.cy, len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len;
    out += `<path class="bridge" d="M${fmt(mx - ux * 14)},${fmt(my - uy * 14)} L${fmt(mx + ux * 14)},${fmt(my + uy * 14)}"/>`;
  }
  return out;
}

function art({ era = 'guerra' } = {}) {
  const chasm = coast(circlePts(E.x, E.y, E.rx + 18, E.ry + 18, 16), { seed: 'abismo', depth: 3, amount: 0.08 });
  const plateaus = PLATEAUS.map((c) => `<path class="${c === NARAK || (era === 'guerra' && c === TORRE) ? 'plateau-hi' : 'plateau'}" d="${c.d}"/>`).join('');
  return [
    `<rect class="land-plain" width="1000" height="640"/>`,
    hills(70, 330, { count: 12, spreadX: 40, spreadY: 260, seed: 'll-colinas' }),
    `<path class="chasm" d="${chasm}"/>`,
    plateaus,
    era === 'guerra' ? bridges() : '',
    era !== 'oyentes' ? camps(era === 'guerra') : '',
    speckle('ll-polvo', 120, () => true, { cls: 'ash-light', r: [0.6, 1.4], box: [200, 80, 950, 580] }),
    label(NARAK.cx, NARAK.cy + 34, era === 'oyentes' ? 'Narak · ciudad de los oyentes' : era === 'guerra' ? 'Narak · bastión parshendi' : 'Narak · Puerta Juramentada', { cls: 'lbl lbl-town', size: 13 }),
    `<circle class="town-dot" cx="${fmt(NARAK.cx)}" cy="${fmt(NARAK.cy)}" r="5"/>`,
    era === 'guerra' ? label(TORRE.cx, TORRE.cy - 26, 'La Torre', { cls: 'lbl lbl-town', size: 13 }) : '',
    era === 'guerra' ? label(150, 612, 'Campamentos de guerra de los altos príncipes', { cls: 'lbl lbl-note', size: 13 }) : '',
    era === 'tormenta' ? label(150, 612, 'Antiguos campamentos de guerra', { cls: 'lbl lbl-note', size: 13 }) : '',
    era === 'guerra' ? label(560, 612, 'Puentes tendidos entre mesetas', { cls: 'lbl lbl-note', size: 13 }) : '',
    label(975, 330, 'Hacia el Origen →', { cls: 'lbl lbl-alert', size: 11, rotate: 90 }),
    compass(915, 560, 28),
    cartouche(560, 48, 'Llanuras Quebradas', 'Mesetas separadas por abismos'),
    frame(1000, 640),
  ].join('');
}

const base = { width: 1000, height: 640, maxZoom: 7, hotspots: [] };

export default {
  id: 'llanuras-quebradas',
  parent: 'roshar',
  kind: 'region',
  view: 'map',
  name: 'Llanuras Quebradas',
  summary: 'Una vasta extensión de mesetas separadas por abismos profundos, en el este de Roshar. En los abismos viven los demonios del abismo, cuyos corazones gema son un tesoro.',
  facts: ['Mesetas separadas por abismos', 'Demonios del abismo y sus corazones gema', 'Narak, en el centro-este'],
  books: ['El Archivo de las Tormentas'],
  map: { ...base, theme: THEMES.roshar, art: () => art({ era: 'guerra' }) },
  states: [
    {
      to: 'imperio-final',
      summary: 'Siglos antes de la guerra. La región es tierra de los oyentes, a quienes los alezi llamarán parshendi; los ejércitos alezi todavía no han llegado.',
      map: { ...base, theme: THEMES.roshar, art: () => art({ era: 'oyentes' }) },
    },
    {
      from: 'era-2',
      to: 'era-2',
      summary:
        'La Guerra de la Venganza: los diez altos príncipes acampan en el borde occidental y compiten por los corazones gema en carreras de mesetas, cruzando los abismos con puentes.',
      facts: ['Diez campamentos de guerra, uno por alto príncipe', 'Cuadrillas de puentes, como el Puente Cuatro', 'Narak, bastión de los parshendi'],
    },
    {
      from: 'tormenta-eterna',
      summary: 'Terminada la guerra, Narak se convierte en una avanzada alezi: su Puerta Juramentada conecta con Urithiru.',
      facts: ['Narak: avanzada con Puerta Juramentada', 'Los campamentos de guerra pierden su papel central'],
      map: { ...base, theme: THEMES.roshar, art: () => art({ era: 'tormenta' }) },
    },
  ],
};
