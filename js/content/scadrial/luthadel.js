import { THEMES } from '../themes.js';
import { rng, coast, trail, circlePts, label, scatter, speckle, insideEllipse, compass, cartouche, frame, fmt } from '../../art/svg.js';

const C = { x: 500, y: 330, rx: 360, ry: 250 };
const KREDIK = { x: 500, y: 215 };
const RIVER = [[-20, 372], [200, 350], [380, 388], [560, 362], [760, 394], [1020, 372]];

const riverY = (x) => {
  for (let i = 0; i < RIVER.length - 1; i++) {
    const [ax, ay] = RIVER[i], [bx, by] = RIVER[i + 1];
    if (x >= ax && x <= bx) return ay + ((x - ax) / (bx - ax)) * (by - ay);
  }
  return 370;
};

/* Kredik Shaw, "la colina de las mil agujas": un racimo de torres afiladas. */
function spires() {
  const r = rng('agujas');
  const list = [];
  for (let i = 0; i < 34; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 62;
    list.push([KREDIK.x + Math.cos(a) * d * 1.3, KREDIK.y + Math.sin(a) * d * 0.6, 14 + r() * 38, 3 + r() * 4]);
  }
  list.sort((p, q) => p[1] - q[1]);
  return list.map(([x, y, h, w]) => `<path class="spire" d="M${fmt(x - w)},${fmt(y)} L${fmt(x)},${fmt(y - h)} L${fmt(x + w)},${fmt(y)}Z"/>`).join('');
}

function art() {
  const wall = coast(circlePts(C.x, C.y, C.rx, C.ry, 16), { seed: 'luth-muro', depth: 3, amount: 0.07 });
  const inCity = (x, y) => insideEllipse(x, y, C.x, C.y, C.rx - 14, C.ry - 14);
  const free = (x, y) =>
    inCity(x, y) &&
    Math.abs(y - riverY(x)) > 16 &&
    Math.hypot((x - KREDIK.x) / 1.4, y - KREDIK.y) > 70 &&
    Math.hypot(x - 720, y - 260) > 50 &&
    Math.hypot(x - 380, y - 470) > 42;
  return [
    `<rect class="land-plain" width="1000" height="640"/>`,
    `<path class="land-hi" d="${wall}"/>`,
    scatter('luth-casas', 1100, free, { w: [5, 10], h: [4, 8], rot: 12, box: [C.x - C.rx, C.y - C.ry, C.x + C.rx, C.y + C.ry] }),
    `<path class="river" d="${trail(RIVER, { seed: 'channerel', depth: 2, amount: 0.04 })}"/>`,
    `<path class="wall" d="${wall}"/>`,
    `<ellipse class="court" cx="${KREDIK.x}" cy="${KREDIK.y}" rx="92" ry="44"/>`,
    spires(),
    `<rect class="bldg-major" x="690" y="230" width="60" height="60"/>`,
    [[690, 230], [750, 230], [690, 290], [750, 290]].map(([x, y]) => `<circle class="bldg-major" cx="${x}" cy="${y}" r="9"/>`).join(''),
    `<circle class="court" cx="380" cy="470" r="34"/><circle class="town-dot" cx="380" cy="470" r="6"/>`,
    speckle('luth-ceniza', 900, () => true, { cls: 'ash', r: [0.5, 1.6] }),
    `<ellipse class="mist" cx="300" cy="200" rx="240" ry="60"/><ellipse class="mist" cx="700" cy="460" rx="280" ry="70" style="animation-delay:-6s"/><ellipse class="mist" cx="520" cy="330" rx="320" ry="50" style="animation-delay:-12s"/>`,
    label(KREDIK.x, KREDIK.y + 64, 'Kredik Shaw', { cls: 'lbl lbl-town', size: 15 }),
    label(720, 318, 'Fortaleza Venture', { cls: 'lbl lbl-town', size: 13 }),
    label(380, 522, 'Plaza de la Fuente', { cls: 'lbl lbl-town', size: 13 }),
    label(880, 400, 'Río Channerel', { cls: 'lbl lbl-sea', size: 14 }),
    label(C.x - C.rx + 50, C.y + C.ry - 10, 'Muralla', { cls: 'lbl lbl-small', size: 13 }),
    compass(915, 560, 28),
    cartouche(160, 58, 'Luthadel', 'Capital del Imperio Final'),
    frame(1000, 640),
  ].join('');
}

export default {
  id: 'luthadel',
  parent: 'scadrial',
  kind: 'ciudad',
  view: 'map',
  name: 'Luthadel',
  lifespan: { to: 'imperio-final' },
  summary: 'La capital del Imperio Final, ennegrecida por la ceniza. Desde Kredik Shaw gobierna el Lord Legislador; los nobles viven en grandes fortalezas y los skaa, en barrios miserables.',
  facts: ['Kredik Shaw: el palacio del Lord Legislador', 'Fortalezas de las grandes casas nobles, como la Venture', 'Atravesada por el río Channerel'],
  books: ['El Imperio Final', 'El Pozo de la Ascensión', 'El Héroe de las Eras'],
  map: { width: 1000, height: 640, maxZoom: 8, theme: THEMES.scadrialAsh, art, hotspots: [] },
};
