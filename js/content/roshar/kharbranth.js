import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { rng, craggy, polyPath, nearPath, label, seaLabel, cartouche, frame, fmt } from '../../art/svg.js';

/*
 * Kharbranth se ve de frente, desde el puerto, y no desde arriba: así la
 * muestran los libros. La ciudad sube apilada por una grieta de la montaña;
 * la Ralinsa, la calle principal, va en zigzag de los muelles al Cónclave, y
 * las casas están pintadas de colores según su función. El faro queda afuera,
 * sobre la cresta. La composición y el dibujo son propios.
 */
const QUAY = 516; // línea del muelle
const CONCLAVE = { x: 505, y: 182 };
const LIGHTHOUSE = { x: 905, y: 292 };
const ROAD = [[500, 520], [628, 480], [392, 436], [606, 392], [414, 350], [578, 312], [440, 278], [548, 250], [466, 226], [520, 205], [505, 186]];

/** De lejos (arriba) a cerca (abajo): 0 a 1. */
const near = (y) => Math.max(0, Math.min(1, (y - 190) / (QUAY - 190)));
/** Hasta dónde llega la ciudad a cada altura. */
const between = (pts, y) => {
  for (let i = 1; i < pts.length; i++) {
    const [ya, xa] = pts[i - 1], [yb, xb] = pts[i];
    if (y <= yb) return xa + ((xb - xa) * (y - ya)) / (yb - ya);
  }
  return pts[pts.length - 1][1];
};
const LEFT = [[190, 452], [240, 404], [300, 348], [360, 286], [420, 226], [470, 180], [520, 142]];
const RIGHT = [[190, 558], [240, 606], [300, 664], [360, 712], [420, 766], [470, 812], [520, 846]];

/* Montañas a los dos lados; la grieta, en el medio. */
const MOUNTAIN = polyPath(craggy(
  [
    [0, 168], [50, 134], [96, 158], [150, 118], [206, 142], [250, 128], [300, 168], [352, 158], [410, 142], [456, 108], [506, 88], [552, 104],
    [604, 132], [660, 112], [716, 132], [770, 118], [816, 176], [852, 238], [882, 288], [930, 296], [964, 330], [1010, 352], [1010, 700], [-10, 700], [-10, 180],
  ],
  { seed: 'kh-montes', step: 3, bite: 1.5 },
));
const SEA_PTS = [[-20, 542], [40, 532], [96, 540], [140, 528], [850, 528], [896, 540], [948, 530], [1020, 544], [1020, 700], [-20, 700]];
const SEA_SHORE = polyPath(craggy(SEA_PTS, { seed: 'kh-orilla', step: 3, bite: 0.7 }));

const TERRAIN = {
  key: 'kharbranth',
  seed: 'kharbranth-vista',
  snow: 0.25,
  land: [MOUNTAIN],
  base: { color: '#7a7064', tex: 'mountain' },
  zones: [
    { pts: [[450, 180], [560, 180], [850, 520], [860, 560], [130, 560], [140, 520]], color: '#7a6d5a', tex: 'rock' },
    { pts: [[0, 440], [150, 430], [140, 560], [0, 560]], color: '#5e6650', tex: 'grass' },
    { pts: [[850, 400], [1000, 380], [1000, 560], [850, 560]], color: '#5e6650', tex: 'grass' },
  ],
  // acantilados: nervaduras que bajan hacia el mar
  relief: [
    { chain: [[26, 170], [48, 320], [20, 500]], width: 56, height: 0.589 },
    { chain: [[110, 160], [142, 290], [96, 440]], width: 56, height: 0.651 },
    { chain: [[196, 150], [234, 250], [176, 390]], width: 50, height: 0.62 },
    { chain: [[290, 180], [318, 240], [282, 310]], width: 40, height: 0.527 },
    { chain: [[430, 130], [505, 112], [585, 130]], width: 40, height: 0.496 },
    { chain: [[660, 134], [686, 220], [742, 320]], width: 44, height: 0.558 },
    { chain: [[764, 142], [812, 270], [850, 400]], width: 52, height: 0.62 },
    { chain: [[884, 310], [910, 400], [900, 500]], width: 44, height: 0.496 },
    { chain: [[980, 360], [970, 500]], width: 44, height: 0.434 },
  ],
  sea: { deep: '#28445f', shelf: '#b98a62' }, // el cielo, con el resplandor detrás de los montes
  lakes: [{ d: SEA_SHORE, color: '#17536a' }],
};

const mix = (a, b, t) => {
  const n = (h, i) => parseInt(h.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(n(a, i) * (1 - t) + n(b, i) * t).toString(16).padStart(2, '0')).join('')}`;
};
const lerp = (a, b, t) => a + (b - a) * t;
const HAZE = '#8f979c';
/* Colores de las casas: [frente, techo]. El costado es el frente en sombra. */
const PAINT = [
  ['#b4583f', '#d08463'], ['#c58f45', '#e0b56c'], ['#d6c7a2', '#efe5c8'], ['#4e7c9b', '#79a5bf'], ['#6b8d5e', '#93b182'],
  ['#c4bfb1', '#e2ded2'], ['#7f6590', '#a58bb3'], ['#bd7f7c', '#d9a5a0'], ['#a8744f', '#c99a72'], ['#d6c7a2', '#efe5c8'],
];

/** ¿La casa taparía la Ralinsa? */
function onRoad(x, y, w, h) {
  const d = 2 + near(y) * 4;
  for (const px of [x, x + w / 2, x + w * 1.2]) {
    for (let k = 0; k <= 4; k++) if (nearPath(px, y - (h * k) / 4, ROAD, d)) return true;
  }
  return false;
}

/*
 * La ciudad destruida: paredes ennegrecidas, de alturas rotas y sin techo.
 * Las filas de adelante tapan a las de atrás, como en la ciudad entera.
 */
const CHAR = [['#4b4039', '#2c2523'], ['#5a4c42', '#332a27'], ['#433b3d', '#282326'], ['#66564a', '#3a2f2b']];
function wreckRow(y, r) {
  const t = near(y), size = 9 + t * 17, haze = (1 - t) * 0.22;
  const walls = CHAR.map(() => ''), sides = CHAR.map(() => '');
  let holes = '', embers = '', rubble = '';
  const x1 = between(RIGHT, y);
  let x = between(LEFT, y);
  while (x < x1) {
    const w = size * (0.75 + r() * 0.9), base = y + (r() - 0.5) * 3, c = Math.floor(r() * CHAR.length);
    let h = size * (0.35 + r() * r() * 1.15);
    if (onRoad(x, base, w, h)) h *= 0.4;
    if (r() < 0.24 || onRoad(x, base, w, h)) {
      // sólo escombros
      for (let k = 0; k < 4; k++) rubble += `M${fmt(x + (w * k) / 4)},${fmt(base)}l${fmt(size * 0.12)},${fmt(-size * (0.1 + r() * 0.16))}l${fmt(size * 0.16)},${fmt(size * 0.12)}Z`;
    } else {
      // el borde de arriba, quebrado
      const n = 4, top = Array.from({ length: n + 1 }, (_, i) => [x + (w * i) / n, base - h * (0.55 + r() * 0.45)]);
      walls[c] += `M${fmt(x)},${fmt(base)}${top.map(([a, b]) => `L${fmt(a)},${fmt(b)}`).join('')}L${fmt(x + w)},${fmt(base)}Z`;
      const [ex, ey] = top[n], d = w * 0.2;
      sides[c] += `M${fmt(ex)},${fmt(base)}V${fmt(ey)}l${fmt(d)},${fmt(d * 0.2)}V${fmt(base - d * 0.5)}Z`;
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        if (h < size * 0.6 || r() < 0.35) continue;
        const win = `M${fmt(x + w * (0.22 + i * 0.4))},${fmt(base - h * (0.18 + j * 0.24))}v${fmt(-size * 0.15)}h${fmt(size * 0.11)}v${fmt(size * 0.15)}Z`;
        if (r() < 0.1) embers += win;
        else holes += win;
      }
    }
    x += w * 1.12 + r() * size * 0.3;
  }
  const stroke = `stroke="#120d0e" stroke-width="${fmt(0.35 + t * 0.4)}" stroke-linejoin="round"`;
  return (
    sides.map((d, i) => `<path d="${d}" fill="${mix(CHAR[i][1], HAZE, haze)}" ${stroke}/>`).join('') +
    walls.map((d, i) => `<path d="${d}" fill="${mix(CHAR[i][0], HAZE, haze)}" ${stroke}/>`).join('') +
    `<path d="${rubble}" fill="${mix('#6b5c50', HAZE, haze)}" stroke="#120d0e" stroke-width="0.4"/><path d="${holes}" fill="#0f0b0d"/><path d="${embers}" fill="#ff8a4a"/>`
  );
}

/** Columnas de humo: bocanadas que se agrandan y se aclaran al subir. */
function fumes() {
  const r = rng('kh-humo');
  return [[330, 420, 1], [470, 330, 0.75], [640, 380, 0.95], [560, 470, 1.1], [240, 480, 0.9], [760, 470, 1]].map(([x, y, s], i) => {
    let out = '';
    for (let k = 13; k >= 0; k--) {
      const u = k / 13, rad = (7 + u * 34) * s;
      out += `<ellipse cx="${fmt(x + u * u * 95 * s + (r() - 0.5) * 12)}" cy="${fmt(y - u * 250 * s)}" rx="${fmt(rad)}" ry="${fmt(rad * 0.72)}" fill="url(#kh-humo)" opacity="${(0.62 - u * 0.4).toFixed(2)}"/>`;
    }
    return `<ellipse cx="${x}" cy="${y}" rx="${26 * s}" ry="${13 * s}" fill="url(#kh-brasa)"/>${out}`;
  }).join('');
}

/** El Cónclave y el faro, partidos. */
function brokenLandmarks() {
  const { x, y } = CONCLAVE, l = LIGHTHOUSE;
  const ink = 'stroke="#120d0e" stroke-width="0.9" stroke-linejoin="round"';
  return (
    `<path d="M${x - 78},${y} v-20 l9,3 l8,-5 l10,9 l8,-3 l7,8 l10,-2 v10Z M${x + 26},${y} v-9 l8,-6 l9,2 l9,-7 l10,5 l8,-6 l8,3 v18Z" fill="#4c433f" ${ink}/>` +
    `<path d="M${x - 28},${y} v-30 l8,4 l5,-9 l9,12 l7,-3 l6,10 l9,-6 l12,9 v13Z" fill="#5d5149" ${ink}/>` +
    `<path d="M${x - 24},${y - 3}v-22 M${x - 16},${y - 3}v-19 M${x - 8},${y - 3}v-14 M${x + 9},${y - 3}v-12 M${x + 18},${y - 3}v-7 M${x - 72},${y - 3}v-14 M${x - 64},${y - 3}v-10 M${x + 40},${y - 3}v-9 M${x + 62},${y - 3}v-14" stroke="#8f8071" stroke-width="2.4"/>` +
    `<path d="M${x - 86},${y} h172 v4 h-172Z" fill="#6b5e54" ${ink}/>` +
    `<path d="M${l.x - 11},${l.y + 6} L${l.x - 8},${l.y - 26} l5,5 l4,-8 l3,9 l4,-3 L${l.x + 11},${l.y + 6}Z" fill="#77695b" ${ink}/><path d="M${l.x + 14},${l.y + 8} l26,5 l3,-9 l-25,-6Z" fill="#5a4e46" ${ink}/>`
  );
}

/** Una hilera de casas, juntando las del mismo color en un solo trazo. */
function row(y, r) {
  const t = near(y), size = 9 + t * 17, haze = (1 - t) * 0.34;
  const fronts = {}, sides = {}, tops = {};
  let dark = '', lit = '', extra = '';
  const x1 = between(RIGHT, y) + (r() - 0.5) * 16;
  let x = between(LEFT, y) + (r() - 0.5) * 16;
  while (x < x1) {
    let w = size * (0.75 + r() * 0.8), h = size * (0.8 + r() * 0.95);
    const c = Math.floor(r() * PAINT.length), roll = r();
    const base = y + (r() - 0.5) * 3;
    // al lado de la Ralinsa, casas más bajas y angostas para no taparla
    if (onRoad(x, base, w, h)) { w *= 0.62; h *= 0.55; }
    const d = w * 0.22, e = d * 0.6;
    if (!onRoad(x, base, w, h)) {
      if (roll < 0.06) {
        // árboles entre las casas
        for (let k = 0; k < 3; k++) extra += `<circle cx="${fmt(x + (w * (k + 0.5)) / 3)}" cy="${fmt(base - size * (0.25 + r() * 0.2))}" r="${fmt(size * (0.2 + r() * 0.1))}" fill="${mix('#4b6b3d', HAZE, haze)}" stroke="#1e2a18" stroke-width="0.5"/>`;
      } else {
        const X = fmt(x), top = fmt(base - h), W = fmt(w);
        fronts[c] = `${fronts[c] ?? ''}M${X},${fmt(base)}V${top}h${W}V${fmt(base)}Z`;
        sides[c] = `${sides[c] ?? ''}M${fmt(x + w)},${fmt(base)}V${top}l${fmt(d)},${fmt(-e)}V${fmt(base - e)}Z`;
        tops[c] = `${tops[c] ?? ''}M${X},${top}l${fmt(d)},${fmt(-e)}h${W}l${fmt(-d)},${fmt(e)}Z`;
        const nx = Math.max(1, Math.floor(w / (size * 0.36))), ny = Math.max(1, Math.floor(h / (size * 0.48)));
        const ww = size * 0.1, wh = size * 0.18;
        for (let i = 0; i < nx; i++) {
          for (let j = 0; j < ny; j++) {
            if (r() < 0.18) continue;
            const win = `M${fmt(x + ((i + 0.5) * w) / nx - ww / 2)},${fmt(base - h + ((j + 0.35) * h) / ny)}h${fmt(ww)}v${fmt(wh)}h${fmt(-ww)}Z`;
            if (r() < 0.2) lit += win;
            else dark += win;
          }
        }
        if (roll > 0.94) {
          // cúpula
          const cx = x + w / 2, q = w * 0.36, dome = PAINT[(c + 3) % PAINT.length][1];
          extra += `<path d="M${fmt(cx - q)},${top}a${fmt(q)},${fmt(q * 1.1)} 0 0 1 ${fmt(q * 2)},0Z M${fmt(cx)},${fmt(base - h - q * 1.1)}v${fmt(-q * 0.6)}" fill="${mix(dome, HAZE, haze)}" stroke="#2a2018" stroke-width="0.7"/>`;
        }
      }
    }
    x += w + d + r() * size * 0.16;
  }
  const paint = (set, color) => Object.entries(set).map(([c, d]) => `<path d="${d}" fill="${mix(color(PAINT[c]), HAZE, haze)}" stroke="#2a2018" stroke-width="${fmt(0.35 + t * 0.4)}" stroke-linejoin="round"/>`).join('');
  return (
    paint(sides, ([f]) => mix(f, '#1f1a22', 0.5)) + paint(tops, ([, top]) => top) + paint(fronts, ([f]) => f) +
    `<path d="${dark}" fill="#2b2430" fill-opacity="0.8"/><path d="${lit}" fill="#ffd98a"/>${extra}`
  );
}

/** Campanario: una torre fina con su campana a la vista. */
function belfry(x, y) {
  const s = 0.55 + near(y) * 0.75;
  const p = (dx, dy) => `${fmt(x + dx * s)},${fmt(y + dy * s)}`;
  return (
    `<path d="M${p(-5, 0)} L${p(-5, -40)} L${p(5, -40)} L${p(5, 0)}Z" fill="#ddd0ae" stroke="#2a2018" stroke-width="0.8"/>` +
    `<path d="M${p(5, 0)} L${p(5, -40)} L${p(8, -42)} L${p(8, -2)}Z" fill="#7d705a"/>` +
    `<path d="M${p(-3.4, -24)} L${p(-3.4, -34)} L${p(3.4, -34)} L${p(3.4, -24)}Z" fill="#33283a"/>` +
    `<path d="M${p(-7, -40)} L${p(1, -56)} L${p(9, -42)}Z" fill="#8d4333" stroke="#2a2018" stroke-width="0.8"/>` +
    `<path d="M${p(-2.6, -25)} Q${p(-2, -32)} ${p(0, -32.6)} Q${p(2, -32)} ${p(2.6, -25)}Z" fill="#ffd36a"/>`
  );
}
const BELFRIES = [[452, 262], [600, 292], [350, 332], [512, 338], [676, 372], [292, 404], [474, 416], [728, 440], [226, 462], [574, 462], [350, 500], [796, 506]];

/** La Ralinsa: más ancha cuanto más cerca, con su muro de contención. */
function ralinsa(broken) {
  const seg = (dy, color, extra) =>
    ROAD.slice(1).map((b, i) => {
      const a = ROAD[i], w = 3 + near((a[1] + b[1]) / 2) * 8;
      return `<path d="M${a[0]},${a[1] + dy * near(a[1])} L${b[0]},${b[1] + dy * near(b[1])}" stroke="${color}" stroke-width="${fmt(w + extra)}" stroke-linecap="round" fill="none"/>`;
    }).join('');
  if (!broken) return seg(5, '#3a322c', 1.5) + seg(0, '#d9c8a0', 0);
  // tapada a medias por los escombros
  const r = rng('kh-escombros');
  let heaps = '';
  for (let i = 1; i < ROAD.length; i++) for (let k = 0; k < 7; k++) {
    const u = r(), x = lerp(ROAD[i - 1][0], ROAD[i][0], u), y = lerp(ROAD[i - 1][1], ROAD[i][1], u), s = 2 + near(y) * 6;
    heaps += `M${fmt(x - s)},${fmt(y + s * 0.4)}l${fmt(s * (0.3 + r() * 0.5))},${fmt(-s * (0.5 + r() * 0.5))}l${fmt(s * 0.6)},${fmt(s * 0.25)}l${fmt(s * 0.7)},${fmt(s * (0.3 + r() * 0.3))}Z`;
  }
  return `${seg(5, '#1d1618', 1.5)}${seg(0, '#8c7c6a', 0)}<path d="${heaps}" fill="#4a3f3b" stroke="#120d0e" stroke-width="0.5"/>`;
}

function conclave() {
  const { x, y } = CONCLAVE;
  const stone = '#e4d8b8', dark = '#a3957a';
  const cols = (from, n, step, h) => Array.from({ length: n }, (_, i) => `M${fmt(from + i * step)},${y - 3}v${-h}`).join('');
  return (
    // alas talladas contra la roca
    `<path d="M${x - 78},${y} v-22 h52 v22Z M${x + 26},${y} v-22 h52 v22Z" fill="${dark}" stroke="#2a2018" stroke-width="0.9"/>` +
    `<path d="M${x - 81},${y - 22} h58 v-4 h-58Z M${x + 23},${y - 22} h58 v-4 h-58Z" fill="${stone}" stroke="#2a2018" stroke-width="0.7"/>` +
    // cuerpo central, frontón y cúpula
    `<path d="M${x - 20},${y - 42} a20,19 0 0 1 40,0Z" fill="#d6a452" stroke="#2a2018" stroke-width="1"/><path d="M${x},${y - 61} v-11" stroke="#d6a452" stroke-width="2"/>` +
    `<path d="M${x - 28},${y} v-32 h56 v32Z" fill="${dark}" stroke="#2a2018" stroke-width="0.9"/>` +
    `<path d="M${x - 33},${y - 31} L${x},${y - 47} L${x + 33},${y - 31}Z" fill="${stone}" stroke="#2a2018" stroke-width="0.9"/>` +
    `<path d="${cols(x - 24, 7, 8, 27)}" stroke="${stone}" stroke-width="3"/><path d="${cols(x - 74, 7, 7.6, 18)}${cols(x + 29, 7, 7.6, 18)}" stroke="${stone}" stroke-width="2.2"/>` +
    `<path d="M${x - 86},${y} h172 v4 h-172Z" fill="${stone}" stroke="#2a2018" stroke-width="0.7"/>`
  );
}

function lighthouse() {
  const { x, y } = LIGHTHOUSE;
  return (
    `<path d="M${x},${y - 66} L${x - 210},${y - 104} L${x - 210},${y - 40}Z" fill="#ffe9a8" opacity="0.13"/>` +
    `<path d="M${x - 11},${y + 6} L${x - 7},${y - 56} h14 L${x + 11},${y + 6}Z" fill="#d9ceb2" stroke="#2a2018" stroke-width="1"/>` +
    `<path d="M${x + 1},${y + 6} L${x + 1},${y - 56} h6 L${x + 11},${y + 6}Z" fill="#8c8069"/>` +
    `<path d="M${x - 10},${y - 56} h20 v-3 h-20Z" fill="#6d5a44"/><rect x="${x - 5}" y="${y - 72}" width="10" height="13" fill="#ffe08a" stroke="#2a2018" stroke-width="0.8"/>` +
    `<path d="M${x - 8},${y - 72} L${x},${y - 84} L${x + 8},${y - 72}Z" fill="#8d4333" stroke="#2a2018" stroke-width="0.8"/>`
  );
}

/** Muralla del puerto con sus arcos, y los muelles que entran al agua. */
function harbour(burnt) {
  let arches = '';
  for (let x = 158; x < 840; x += 22) arches += `M${x},532 v-7 a6,6 0 0 1 12,0 v7Z`;
  const piers = [190, 300, 410, 560, 680, 790].map((x, i) => {
    const l = burnt ? 7 + (i % 3) * 6 : 26 + (i % 3) * 9;
    return `<path d="M${x},532 l${-5},${l} h30 l${-5},${-l}Z" fill="#8a7052" stroke="#2a2018" stroke-width="0.9"/><path d="M${x - 5},${532 + l} v7 M${x + 25},${532 + l} v7" stroke="#3a2c20" stroke-width="3"/>`;
  }).join('');
  return `<path d="M138,${QUAY - 2} h712 l6,18 h-724Z" fill="${burnt ? '#5b5048' : '#a5977d'}" stroke="#2a2018" stroke-width="1"/><path d="${arches}" fill="${burnt ? '#1a1416' : '#3a3230'}"/>${piers}`;
}

/** Barco visto de costado: `s` el tamaño, `dir` hacia dónde va. */
function ship(x, y, s, dir, sail) {
  const mast = (mx, h, w) =>
    `<path d="M${mx},-8 V${-h}" stroke="#3a2a1c" stroke-width="1.6"/>` +
    [0.3, 0.62].map((k, i) => `<path d="M${mx - w * (1 - i * 0.2)},${-h * (k + 0.3)} q${w * 0.3},${h * 0.13} 0,${h * 0.27} h${w * 2 * (1 - i * 0.2)} q${w * 0.34},${-h * 0.14} 0,${-h * 0.27}Z" fill="${sail}" stroke="#4a3a2a" stroke-width="0.8"/>`).join('');
  return (
    `<g transform="translate(${x} ${y}) scale(${s * dir} ${s})"><ellipse cx="0" cy="4" rx="46" ry="5" fill="#0b2a3a" opacity="0.55"/>` +
    `${mast(-18, 50, 11)}${mast(6, 62, 13)}<path d="M20,-9 L52,-26 L20,-46Z" fill="${sail}" stroke="#4a3a2a" stroke-width="0.8"/><path d="M34,-10 L56,-20" stroke="#3a2a1c" stroke-width="1.6"/>` +
    `<path d="M-42,-14 h10 l3,5 h52 l18,-3 q-8,16 -18,17 h-52 q-11,-2 -13,-19Z" fill="#6b452c" stroke="#24170e" stroke-width="1.1"/><path d="M-30,-4 h58" stroke="#c99a52" stroke-width="1.3"/></g>`
  );
}

function art({ destroyed = false } = {}) {
  const r = rng('kharbranth');
  const rows = [];
  for (let y = 208; y < QUAY; y += 9.5 + near(y) * 9) rows.push(y);
  rows.push(QUAY);
  const items = [...rows.map((y) => [y, () => (destroyed ? wreckRow : row)(y, r)]), ...(destroyed ? [] : BELFRIES).map(([x, y]) => [y + 0.5, () => belfry(x, y)])].sort((a, b) => a[0] - b[0]);
  let waves = '';
  for (let i = 0; i < 90; i++) {
    const y = 548 + r() * 86, w = 8 + (y - 540) * 0.32 * r();
    waves += `M${fmt(14 + r() * 935)},${fmt(y)}q${fmt(w / 2)},-2 ${fmt(w)},0`;
  }
  return [
    ground(TERRAIN),
    `<path class="land-edge" d="${MOUNTAIN}"/>`,
    destroyed
      ? '<defs><linearGradient id="kh-noche" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1024" stop-opacity="0.86"/><stop offset="0.3" stop-color="#2a1626" stop-opacity="0.66"/><stop offset="1" stop-color="#140c18" stop-opacity="0.5"/></linearGradient>' +
        '<radialGradient id="kh-humo"><stop offset="0" stop-color="#b3a4a3" stop-opacity="0.85"/><stop offset="0.55" stop-color="#b3a4a3" stop-opacity="0.6"/><stop offset="1" stop-color="#b3a4a3" stop-opacity="0"/></radialGradient>' +
        '<radialGradient id="kh-brasa"><stop offset="0" stop-color="#ff9a4a" stop-opacity="0.75"/><stop offset="1" stop-color="#ff5a2a" stop-opacity="0"/></radialGradient></defs>' +
        '<rect width="1000" height="640" fill="url(#kh-noche)"/>'
      : '',
    destroyed ? brokenLandmarks() : conclave(),
    ralinsa(destroyed),
    items.map(([, draw]) => draw()).join(''),
    `<path d="${waves}" fill="none" stroke="#a9dbe6" stroke-opacity="0.45" stroke-width="1.1"/>`,
    harbour(destroyed),
    destroyed
      ? fumes()
      : [lighthouse(), ship(236, 596, 0.95, 1, '#efe4c6'), ship(624, 612, 1.15, -1, '#e7d3a8'), ship(930, 582, 0.6, -1, '#dcc9c0'), ship(60, 574, 0.5, 1, '#efe4c6')].join(''),
    label(CONCLAVE.x, 104, 'Cónclave', { cls: 'lbl lbl-town', size: 17 }),
    label(CONCLAVE.x + 98, 160, 'Palanaeum', { cls: 'lbl lbl-town', size: 13, anchor: 'start' }),
    label(CONCLAVE.x + 98, 174, 'en lo hondo de la roca', { cls: 'lbl lbl-small', size: 11, anchor: 'start' }),
    label(498, 464, 'La Ralinsa', { cls: 'lbl lbl-town', size: 14, rotate: 10 }),
    label(LIGHTHOUSE.x + 16, LIGHTHOUSE.y - 40, 'Faro', { cls: 'lbl lbl-town', size: 13, anchor: 'start' }),
    label(500, 588, 'Puerto', { cls: 'lbl lbl-town', size: 14 }),
    seaLabel(410, 624, 'Mar de Tarat', { size: 14 }),
    label(828, 626, 'Vista desde el puerto', { cls: 'lbl lbl-note', size: 13 }),
    cartouche(170, 50, 'Kharbranth', destroyed ? 'Destruida por Odium' : 'La Ciudad de las Campanas'),
    frame(1000, 640),
  ].join('');
}

export default {
  id: 'kharbranth',
  parent: 'roshar',
  kind: 'ciudad',
  view: 'map',
  name: 'Kharbranth',
  summary:
    'Ciudad-estado independiente, la "Ciudad de las Campanas", en una bahía resguardada de las tormentas. Famosa por sus hospitales y por el Palanaeum, la biblioteca más grande de Roshar.',
  facts: [
    'Palanaeum: más de setecientos mil textos, dentro del Cónclave',
    'Sus cirujanos y hospitales son famosos en todo Roshar',
    'Edificios pintados de colores según su función',
  ],
  books: ['El Archivo de las Tormentas'],
  map: { width: 1000, height: 640, maxZoom: 8, theme: THEMES.rosharTerrain, art: () => art(), hotspots: [] },
  states: [
    {
      from: 'guerra-venganza',
      to: 'guerra-venganza',
      summary:
        'Gobierna el rey Taravangian, querido por el pueblo por su dedicación a los hospitales. Jasnah Kholin estudia en el Palanaeum, y allí Shallan se convierte en su pupila.',
      facts: ['Rey: Taravangian', 'Jasnah y Shallan estudian en el Palanaeum'],
    },
    {
      from: 'tormenta-eterna',
      summary:
        'Taravangian, ahora también rey de Jah Keved, se une a la coalición de Dalinar y termina traicionándola. Su hija, la reina Savrahalidem, declara neutral a Kharbranth.',
      facts: ['Reina: Savrahalidem', 'Neutral en la guerra'],
    },
    {
      from: 'viento-verdad',
      summary:
        'El sexto de los diez días, Odium destruye la ciudad. Es la que Taravangian gobernó, y por la que dijo hacer todo, antes de convertirse en el Recipiente de Odium.',
      facts: ['Destruida en el sexto día', 'Fue la ciudad de Taravangian, ahora Recipiente de Odium'],
      map: { width: 1000, height: 640, maxZoom: 8, theme: THEMES.rosharTerrain, art: () => art({ destroyed: true }), hotspots: [] },
    },
  ],
};
