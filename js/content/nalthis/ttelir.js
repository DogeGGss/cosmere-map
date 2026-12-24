import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { rng, once, craggy, polyPath, circlePts, label, regionLabel, seaLabel, nearPath, inside, trail, cartouche, frame, fmt } from '../../art/svg.js';
import { rampart, tower, dome, block, line } from '../../art/city.js';
import { district, rooftops, crowd, along, polygon, turret, brush } from '../../art/barrios.js';

/*
 * T'Telir. El mapa del libro (un tapiz, "no está a escala") sirve de guía
 * para lo que queda cerca de qué: la ciudad en media luna sobre la bahía, los
 * muelles, la muralla del lado de tierra, la Corte de los Dioses en su meseta
 * junto al agua, las Tierras Altas al noroeste, el mercado y los dos jardines.
 * El dibujo, las calles y los palacios son propios.
 */
const p = {
  oeste: [108, 318], cruce: [448, 306], norte: [372, 104], corte: [500, 452], sur: [478, 602],
};
const W1 = [p.oeste, [215, 332], [330, 322], p.cruce];
const E1 = [p.cruce, [520, 284], [594, 264]];
const N1 = [p.cruce, [424, 220], [392, 158], p.norte];
const N2 = [p.norte, [500, 90], [620, 98], [735, 100]];
const S1 = [p.cruce, [470, 380], p.corte];
const S2 = [p.corte, [488, 530], p.sur];
const M1 = [[128, 410], [230, 442], [330, 452], [412, 450], p.corte];
const SHORE = [[735, 100], [680, 142], [632, 186], [600, 232], [594, 264], [596, 300], [614, 340], [652, 372], [706, 398], [762, 432], [806, 478], [846, 528], [884, 576]];
const COAST = [[912, -30], [872, 28], [806, 66], ...SHORE, [950, 612], [1030, 626]];
const WALL = [[856, 40], [760, 30], [640, 26], [500, 22], [372, 34], [262, 72], [176, 136], [122, 220], p.oeste, [128, 410], [170, 492], [232, 556], [330, 588], p.sur, [620, 608], [760, 606], [884, 590]];
const COURT = { x: 620, y: 468, rx: 104, ry: 60 };
const MARKET = { x: 326, y: 454, rx: 58, ry: 27 }, STATUES = { x: 372, y: 96, rx: 62, ry: 27 }, CROSS = { x: 448, y: 306, rx: 37, ry: 26 };
const back = (l) => [...l].reverse();
const inOval = (x, y, o, m = 0) => Math.hypot((x - o.x) / (o.rx + m), (y - o.y) / (o.ry + m)) < 1;

/* Los techos de los idrianos, apagados; los demás los elige `dye`. */
const BRIGHT = ['#e6d5ab'];
const DRAB = ['#7d6a55', '#8a7862', '#6d5f50', '#917c62', '#756a5e', '#86654c'];

/*
 * Cada cuadra elige su familia de colores: de lejos se ven barrios rojos,
 * azules o dorados, y no un confeti. Los de siempre (crema y teja) los unen.
 */
const FAMILIES = [
  ['#c4473c', '#d5604a', '#b23c44', '#dd8156'], ['#dfa840', '#e8bd63', '#cf8f35', '#e6cf98'], ['#3b8f98', '#52a7a8', '#2f7688', '#7dbdb4'],
  ['#4b78b4', '#6791c4', '#3d6299', '#8fb0d2'], ['#8b559e', '#a56fb3', '#743f88', '#c08cc0'], ['#b84f72', '#cc6d88', '#9f3f63', '#dc97a2'], ['#5a9450', '#77aa62', '#487d46', '#a3bf78'],
];
const PLAIN = ['#e6d5ab', '#d9c190', '#c98a5e', '#b87650'];
function dye(lots, seed) {
  const r = rng(seed);
  // semillas repartidas por la ciudad: manda la más cercana
  const seeds = Array.from({ length: 95 }, () => [60 + r() * 860, 20 + r() * 600, Math.floor(r() * FAMILIES.length)]);
  for (const l of lots) {
    if (l.drab) continue;
    const [x, y] = l.p[0];
    let best = Infinity, fam = 0;
    for (const [sx, sy, k] of seeds) {
      const d = Math.hypot(sx - x, sy - y) + r() * 13;
      if (d < best) [best, fam] = [d, k];
    }
    const own = FAMILIES[fam];
    l.roof = r() < 0.3 ? PLAIN[Math.floor(r() * PLAIN.length)] : own[Math.floor(r() * own.length)];
  }
  return lots;
}

/* Edificios grandes: casas de baños, salones de tintoreros y mansiones, con su cúpula. */
const HALLS = [
  [560, 62, 1, '#dfa840'], [690, 62, 0.8, '#3b8f98'], [520, 150, 1.15, '#c4473c'], [610, 134, 0.85, '#8b559e'], [470, 206, 0.8, '#4b78b4'], [560, 218, 0.95, '#dfa840'],
  [540, 330, 1.1, '#b84f72'], [520, 398, 0.75, '#3b8f98'], [200, 386, 0.95, '#4b78b4'], [292, 370, 1.05, '#c4473c'], [398, 392, 1.1, '#dfa840'],
  [226, 498, 0.95, '#8b559e'], [300, 540, 0.85, '#3b8f98'], [420, 520, 1.15, '#c4473c'], [560, 574, 0.9, '#4b78b4'], [668, 582, 0.8, '#5a9450'], [800, 556, 0.8, '#dfa840'],
];
const inHall = (x, y) => HALLS.some(([a, b, s]) => Math.abs(x - a) < 21 * s && y > b - 17 * s && y < b + 19 * s);
function hall(x, y, s, color) {
  const w = 30 * s, h = 13 * s, d = 8 * s, dark = shade(color, 0.6);
  let doors = '';
  for (let i = 0; i < 6; i++) doors += `M${fmt(x - w / 2 + (w * (i + 0.5)) / 6)},${fmt(y + h / 2 + 2 * s)}v${fmt(d - 2.4 * s)}`;
  return (
    `<rect x="${fmt(x - w / 2 - 4 * s)}" y="${fmt(y - h / 2 - 5 * s)}" width="${fmt(w + 8 * s)}" height="${fmt(h + d + 10 * s)}" fill="#dcc592" stroke="#6a5334" stroke-width="0.7"/>` +
    block(x - w / 2, y - h / 2, w, h, d, '#efe0ba', '#b59c6e') + `<path d="${doors}" stroke="#4a3826" stroke-width="${fmt(1.7 * s)}"/>` +
    dome(x - w * 0.34, y - 1 * s, 3.6 * s, { dark, mid: color, light: '#fff1cf' }) + dome(x + w * 0.34, y - 1 * s, 3.6 * s, { dark, mid: color, light: '#fff1cf' }) +
    dome(x, y - 3 * s, 7.4 * s, { ribs: 8, dark, mid: color, light: '#fff1cf' })
  );
}

const COURT_N = [[690, 414], [622, 398], [552, 412], [516, 440]];
const COURT_S = [[514, 500], [552, 536], [622, 552], [694, 538], [732, 506]];
const DISTRICTS = [
  // las Tierras Altas, el barrio de los idrianos
  [[...W1, ...N1.slice(1), [372, 34], [262, 72], [176, 136], [122, 220]], { roofs: DRAB, drab: true, block: 430, lot: 50, streets: [6, 4, 2.6], height: [1.6, 3.2], empty: 0.07 }],
  [[...N2, [806, 66], ...WALL.slice(0, 5)], { roofs: BRIGHT, block: 620, lot: 92 }],
  [[...N1, ...N2.slice(1), ...SHORE.slice(1, 5), ...back(E1).slice(1, -1)], { roofs: BRIGHT, block: 700, lot: 98, streets: [9, 5.4, 3.4] }],
  [[...E1, ...SHORE.slice(5, 9), ...COURT_N, p.corte, [470, 380]], { roofs: BRIGHT, block: 860, lot: 132, streets: [10, 6, 4], height: [3, 5.4] }],
  [[...W1, ...S1.slice(1), ...back(M1).slice(1)], { roofs: BRIGHT, block: 640, lot: 94, streets: [9, 5.2, 3.2] }],
  [[...M1, ...S2.slice(1), [330, 588], [232, 556], [170, 492]], { roofs: BRIGHT, block: 680, lot: 90 }],
  [[p.corte, ...COURT_S, [716, 566], [760, 606], [620, 608], ...back(S2).slice(0, -1)], { roofs: BRIGHT, block: 800, lot: 116, streets: [9, 5.6, 3.6] }],
  [[...SHORE.slice(8), [884, 590], [760, 606], [716, 566], [732, 506], [736, 452], [716, 420]], { roofs: BRIGHT, block: 560, lot: 70 }],
];

const LAND = once(() => craggy([[-30, -30], ...COAST, [1030, 690], [-30, 690]], { seed: 'ttelir', step: 3, bite: 0.55 }));
const TERRAIN = once(() => ({
  key: 'ttelir',
  seed: 'ttelir-terreno',
  snow: 0,
  land: [polyPath(LAND())],
  base: { color: '#2f7a37', tex: 'forest' },
  zones: [
    { pts: [[0, 250], [90, 260], [100, 400], [60, 470], [0, 470]], color: '#5c9a3e', tex: 'fields' },
    { pts: [[250, 600], [560, 616], [560, 640], [250, 640]], color: '#5c9a3e', tex: 'fields' },
    { pts: [[0, 0], [240, 0], [120, 130], [0, 180]], color: '#27692f', tex: 'forest' },
  ],
  relief: [{ blob: [40, 90, 70, 50], height: 0.35 }, { blob: [70, 570, 70, 40], height: 0.3 }, { blob: [860, 625, 90, 14], height: 0.2 }],
  sea: { deep: '#0c4a6c', shelf: '#38b4bf', zones: [{ pts: [[610, 200], [760, 110], [860, 200], [820, 400], [640, 350]], color: '#1f8ea6' }] },
}));

/** Los muelles: tablas que salen derecho de la costa. */
function piers() {
  const r = rng('ttelir-muelles');
  let shade = '', deck = '', plank = '';
  const spots = [];
  for (const [x, y, a] of along(SHORE, 25, 10)) {
    const l = 24 + r() * 20, nx = Math.sin(a), ny = -Math.cos(a), s = nx > 0 || (nx > -0.3 && ny < 0) ? 1 : -1;
    const ex = x + nx * l * s, ey = y + ny * l * s, sx = x - nx * s * 3, sy = y - ny * s * 3;
    shade += `M${fmt(sx + 2)},${fmt(sy + 4)}L${fmt(ex + 2)},${fmt(ey + 4)}`;
    deck += `M${fmt(sx)},${fmt(sy)}L${fmt(ex)},${fmt(ey)}`;
    plank += `M${fmt(x)},${fmt(y)}L${fmt(ex)},${fmt(ey)}`;
    if (r() < 0.6) spots.push([x + nx * l * s * 0.72 - ny * 8, y + ny * l * s * 0.72 + nx * 8, Math.atan2(ny * s, nx * s)]);
  }
  const sails = ['#f3e6c4', '#e2593f', '#f0b545', '#3f9fae', '#b565b0', '#f3e6c4'];
  const boats = spots.map(([x, y, a], i) =>
    `<g transform="translate(${fmt(x)} ${fmt(y)}) rotate(${fmt((a * 180) / Math.PI)}) scale(${fmt(0.7 + r() * 0.4)})"><path d="M-9,1q9,7 20,1q-10,9 -20,3Z" fill="#06283a" opacity="0.5"/><path d="M-9,-3.4h11q7,1 9,3.4q-2,2.4 -9,3.4h-11Z" fill="#6b4529" stroke="#22140c" stroke-width="0.8"/><path d="M-1,-5.5q5,5.5 0,11q-3,-5.5 0,-11Z" fill="${sails[i % sails.length]}" stroke="#3a2a1c" stroke-width="0.5"/></g>`).join('');
  return (
    `<path d="${shade}" stroke="#06283a" stroke-opacity="0.45" stroke-width="5.5"/><path d="${deck}" stroke="#3a281a" stroke-width="5.6"/><path d="${deck}" stroke="#b08a5e" stroke-width="4"/>` +
    `<path d="${plank}" stroke="#3a281a" stroke-opacity="0.45" stroke-width="4" stroke-dasharray="0.5 2"/>${boats}`
  );
}

/** Barco grande, en medio de la bahía. */
const ship = (x, y, s, sail) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-22,8q-14,3 -26,1M-20,12q-10,3 -20,3" stroke="#d8f0f2" stroke-opacity="0.55" fill="none"/><path d="M-20,2h40l-7,10h-26Z" fill="#5a3823" stroke="#1d120b" stroke-width="1.2"/><path d="M-18,5h36" stroke="#e0ab42" stroke-width="1.4"/><path d="M-6,1V-26M8,1V-20" stroke="#1d120b" stroke-width="1.7"/><path d="M-5,-26q13,9 13,21h-13ZM9,-20q9,7 9,17h-9Z" fill="${sail}" stroke="#3a2a1c" stroke-width="0.8"/></g>`;

/** Jardín: césped, senderos, canteros de flores y árboles. */
function garden(o, seed) {
  const r = rng(seed);
  const trees = [], petals = ['', '', '', ''];
  for (let i = 0; i < 26; i++) {
    const a = r() * 7, k = 0.74 + r() * 0.2;
    trees.push([o.x + Math.cos(a) * o.rx * k, o.y + Math.sin(a) * o.ry * k, 0.9 + r() * 1.3]);
  }
  for (let i = 0; i < 260; i++) {
    const a = r() * 7, k = 0.3 + r() * 0.42;
    petals[Math.floor(a * 1.4) % 4] += `M${fmt(o.x + Math.cos(a) * o.rx * k)},${fmt(o.y + Math.sin(a) * o.ry * k)}h0.01`;
  }
  return (
    `<ellipse cx="${o.x}" cy="${o.y}" rx="${o.rx}" ry="${o.ry}" fill="#69a044" stroke="#ead9ae" stroke-width="3"/><ellipse cx="${o.x}" cy="${o.y}" rx="${o.rx * 0.98}" ry="${o.ry * 0.98}" fill="none" stroke="#2e2212" stroke-opacity="0.3" stroke-width="0.8"/>` +
    `<path d="M${o.x - o.rx},${o.y}h${o.rx * 2}M${o.x},${o.y - o.ry}v${o.ry * 2}" stroke="#ead9ae" stroke-width="3.6"/>` +
    petals.map((d, i) => `<path d="${d}" stroke="${['#e0457b', '#f2b93b', '#8a55c7', '#f3f0e0'][i]}" stroke-width="1.7" stroke-linecap="round"/>`).join('') + brush(`${seed}-arboles`, trees, '#2f7a37')
  );
}

/** Los D'Denir: guerreros de piedra, en filas sobre el césped. */
function statues(list, s = 1) {
  return list.map(([x, y]) =>
    `<g transform="translate(${fmt(x)} ${fmt(y)}) scale(${s})"><ellipse cx="2.4" cy="1.4" rx="4.4" ry="1.7" fill="#0a0706" opacity="0.4"/><rect x="-3" y="-1" width="6" height="2.6" fill="#8f8a80" stroke="#2f2b26" stroke-width="0.5"/><path d="M-2.3,-1v-6.4q2.3,-2.2 4.6,0v6.4Z" fill="#c9c4b8" stroke="#2f2b26" stroke-width="0.6"/><circle cx="0" cy="-9.6" r="1.6" fill="#d8d3c6" stroke="#2f2b26" stroke-width="0.6"/><path d="M3.6,0v-12" stroke="#a39d90" stroke-width="1"/></g>`).join('');
}

/** La plaza del mercado, llena de toldos. */
function market() {
  const r = rng('ttelir-puestos');
  const colors = ['#e2593f', '#f0b545', '#3f9fae', '#b565b0', '#f3e6c4', '#6aa84f'];
  let shade = '';
  const cloth = colors.map(() => ''), folds = colors.map(() => ''), people = [];
  for (let y = MARKET.y - MARKET.ry; y < MARKET.y + MARKET.ry; y += 9.4) {
    for (let x = MARKET.x - MARKET.rx; x < MARKET.x + MARKET.rx; x += 10.8) {
      const a = x + (r() - 0.5) * 3, b = y + (r() - 0.5) * 2;
      if (!inOval(a, b, MARKET, -6)) continue;
      people.push([a + 5, b + 5], [a - 4, b + 5]);
      if (r() < 0.16 || inOval(a, b, { ...MARKET, rx: 13, ry: 10 })) continue;
      const k = Math.floor(r() * colors.length), w = 6 + r() * 2.4, h = 4.8 + r();
      shade += `M${fmt(a - w / 2 + 1.4)},${fmt(b - h / 2 + 2.6)}h${fmt(w)}v${fmt(h)}h${fmt(-w)}Z`;
      cloth[k] += `M${fmt(a - w / 2)},${fmt(b - h / 2)}h${fmt(w)}v${fmt(h)}h${fmt(-w)}Z`;
      folds[k] += `M${fmt(a - w / 2)},${fmt(b)}h${fmt(w)}v${fmt(h / 2)}h${fmt(-w)}Z`;
    }
  }
  return (
    `<ellipse cx="${MARKET.x}" cy="${MARKET.y}" rx="${MARKET.rx}" ry="${MARKET.ry}" fill="#d9c08e" stroke="#7a6240" stroke-width="1"/><path d="${shade}" fill="#0a0706" opacity="0.4"/>` +
    colors.map((c, i) => `<path d="${cloth[i]}" fill="${c}"/><path d="${folds[i]}" fill="#000" opacity="0.2"/>`).join('') + crowd('ttelir-gente-mercado', people, 3.4) + statues([[MARKET.x, MARKET.y + 6]], 1.6)
  );
}

/*
 * La Corte de los Dioses: una meseta amurallada con césped, un palacio de
 * cada color por Retornado y, en un extremo, el del Rey-Dios, negro.
 */
const PALACES = ['#d8433b', '#f0b13c', '#3a9b57', '#3c78c4', '#e58ab0', '#7f4fb0', '#f3ead2', '#e4752f', '#2fa3ad', '#b5325f', '#8bb84a', '#c9d8ee', '#a8653a', '#5a5fc0', '#eacb56'];
const shade = (hex, k) => `#${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('')}`;
function palace(x, y, color) {
  return (
    block(x - 9, y - 7, 18, 9, 6.5, color, shade(color, 0.55)) + block(x - 5.5, y - 10, 11, 6, 4.5, shade(color, 1.18), shade(color, 0.62)) +
    `<path d="M${fmt(x - 7)},${fmt(y + 3.6)}v4M${fmt(x - 3.4)},${fmt(y + 3.6)}v4M${fmt(x + 3.4)},${fmt(y + 3.6)}v4M${fmt(x + 7)},${fmt(y + 3.6)}v4" stroke="#fff6dc" stroke-opacity="0.8" stroke-width="1.1"/>` +
    dome(x, y - 9, 3.4, { dark: shade(color, 0.6), mid: color, light: '#fff6dc' })
  );
}
function blackPalace(x, y) {
  let out = `<ellipse cx="${x + 5}" cy="${y + 13}" rx="29" ry="13" fill="#0a0706" opacity="0.5"/>`;
  [[46, 24, 8], [34, 17, 8], [22, 11, 8], [11, 6, 7]].forEach(([w, h, d], i) => {
    const t = y - 8 - i * 8.4 + (24 - h) / 2;
    out += `<rect x="${x - w / 2}" y="${fmt(t + h)}" width="${w}" height="${d}" fill="#0c0b10" stroke="#3c3945" stroke-width="0.5"/><rect x="${x - w / 2}" y="${fmt(t)}" width="${w}" height="${h}" fill="${['#24222b', '#2b2933', '#33303c', '#3d3a47'][i]}" stroke="#5a5666" stroke-width="0.6"/>`;
  });
  return `${out}<path d="M${x - 3.5},${y + 24}v-7a3.5,3.5 0 0 1 7,0v7Z" fill="#000" stroke="#6a6577" stroke-width="0.7"/>`;
}
function court() {
  const { x, y, rx, ry } = COURT, r = rng('ttelir-corte');
  const rim = circlePts(x, y, rx, ry, 40);
  const cliff = rim.filter(([, b]) => b >= y - 1).sort((a, b) => b[0] - a[0]);
  const foot = cliff.map(([a, b]) => [x + (a - x) * 1.03, b + 19]);
  let cracks = '';
  for (const [a, b] of along(cliff, 5)) cracks += `M${fmt(a)},${fmt(b + 4)}l${fmt((r() - 0.5) * 3)},${fmt(8 + r() * 9)}`;
  const ring = Array.from({ length: PALACES.length }, (_, i) => {
    const a = 0.62 + (i / (PALACES.length - 1)) * (Math.PI * 2 - 1.24);
    return [x + Math.cos(a) * (rx - 21), y + Math.sin(a) * (ry - 17) + 1, PALACES[(i * 4) % PALACES.length]];
  }).sort((a, b) => a[1] - b[1]);
  const arena = { x: x - 28, y: y + 1 };
  const trees = [];
  while (trees.length < 34) {
    const a = r() * 7, k = Math.sqrt(r()) * 0.6, tx = x + Math.cos(a) * rx * k, ty = y + Math.sin(a) * ry * k;
    if (Math.hypot((tx - arena.x) / 28, (ty - arena.y) / 19) > 1 && Math.abs(ty - y) > 6 && Math.hypot((tx - x - 62) / 38, (ty - y) / 32) > 1) trees.push([tx, ty, 0.8 + r()]);
  }
  return [
    `<path d="${polygon([...cliff, ...back(foot)], 5, 7)}" fill="#0a0706" opacity="0.4"/><path d="${polygon([...cliff, ...back(foot)])}" fill="#9a7d58" stroke="#3a2a1a" stroke-width="0.9"/><path d="${cracks}" stroke="#5a4229" stroke-opacity="0.7" stroke-width="1"/>`,
    `<path d="${polygon(rim)}" fill="#74ab4a"/>`,
    `<path d="M${x - rx},${y}h${rx * 1.45}" stroke="#f1e2b8" stroke-width="5"/>`,
    `<path d="${ring.map(([a, b]) => `M${fmt(a)},${fmt(b + 5)}L${fmt(x + (a - x) * 0.5)},${fmt(y + (b - y) * 0.35)}`).join('')}" stroke="#f1e2b8" stroke-width="2"/>`,
    brush('ttelir-corte-arboles', trees, '#2f7a37'),
    // el anfiteatro donde se reúnen los dioses
    [[27, 17, '#e9dab4'], [22, 13.6, '#c9b688'], [17, 10.4, '#e9dab4'], [12, 7.2, '#c08a5a']].map(([a, b, c]) => `<ellipse cx="${arena.x}" cy="${arena.y}" rx="${a}" ry="${b}" fill="${c}" stroke="#4a3a26" stroke-width="0.7"/>`).join(''),
    ring.filter(([, b]) => b < y).map((q) => palace(...q)).join(''),
    blackPalace(x + 66, y - 1),
    ring.filter(([, b]) => b >= y).map((q) => palace(...q)).join(''),
    rampart(rim, { close: true }),
    // la entrada, con su rampa
    `<path d="M${x - rx - 3},${y - 5}l-19,1v10l19,3Z" fill="#e6d3a6" stroke="#4a3a26" stroke-width="0.9"/>`,
    tower(x - rx, y - 8, 9), tower(x - rx, y + 8, 9),
  ].join('');
}

/** La ciudad entera: queda pintada en la imagen del terreno. */
function city() {
  const r = rng('ttelir');
  const land = LAND();
  const avenues = [W1, E1, N1, N2, S1, S2, M1];
  const edges = [...avenues.map((pts) => ({ pts, margin: 5.5 })), { pts: COAST, margin: 13 }, { pts: WALL, margin: 11 }];
  const free = (x, y) => !inOval(x, y, COURT, 9) && !(inOval(x, y - 19, COURT, 7) && y > COURT.y) && !(Math.abs(y - COURT.y) < 13 && x > 488 && x < 530) &&
    !inOval(x, y, MARKET, 5) && !inOval(x, y, STATUES, 5) && !inOval(x, y, CROSS, 5) && !inHall(x, y) && inside(x, y, land);
  const lots = dye(DISTRICTS.flatMap(([poly, o], i) => district(`ttelir-barrio${i}`, poly, { along: edges, free, ...o }).map((l) => ({ ...l, drab: !!o.drab }))), 'ttelir-tintes');
  const ground2 = [...COAST.slice(1, -2), ...back(WALL)];
  const fields = [];
  const petals = ['#e0457b', '#f2a93b', '#8a55c7', '#3f8fd0', '#f4dc5a'].map((c) => [c, '']);
  for (const [fx, fy, a, b] of [[46, 300, 38, 24], [54, 392, 40, 26], [330, 622, 60, 11], [690, 626, 46, 8]]) {
    for (let v = -b; v <= b; v += 2.3) for (let u = -a; u <= a; u += 2) if (Math.hypot(u / a, v / b) < 1 && r() < 0.86) petals[Math.floor((v + b) / 7) % 5][1] += `M${fmt(fx + u + (r() - 0.5))},${fmt(fy + v + (r() - 0.5))}h0.01`;
    fields.push([fx, fy, a + 6, b + 6]);
  }
  const roads = [[p.oeste, [60, 344], [-20, 346]], [p.sur, [492, 626], [486, 660]], [[232, 556], [190, 600], [150, 660]]];
  const wood = [];
  const wallLoop = [...WALL, ...back(COAST.slice(2, -2))];
  for (let i = 0; i < 5000 && wood.length < 430; i++) {
    const x = r() * 1000, y = r() * 640;
    if (inside(x, y, land) && inside(x + 9, y - 6, land) && !inside(x, y, wallLoop) && !nearPath(x, y, WALL, 13) && !roads.some((l) => nearPath(x, y, l, 7)) && !fields.some(([a, b, c, d]) => Math.hypot((x - a) / c, (y - b) / d) < 1)) wood.push([x, y, 2 + r() * 4.4]);
  }
  const walkers = avenues.flatMap((l) => along(l, 4).filter(() => r() < 0.7));
  // banderines de colores sobre las avenidas
  const flags = petals.map(() => '');
  for (const l of avenues) for (const [x, y, a] of along(l, 11)) for (let k = -2; k <= 2; k++) flags[Math.floor(r() * 5)] += `M${fmt(x - Math.sin(a) * k * 2.2)},${fmt(y + Math.cos(a) * k * 2.2)}h0.01`;
  const rows = [];
  for (let i = -3; i <= 3; i++) for (const j of [-1, 1]) rows.push([STATUES.x + i * 13 + (i < 0 ? -1 : i > 0 ? 1 : 0) * 2, STATUES.y + j * 9 + 5]);
  const greens = [];
  for (let i = 0; i < 6000 && greens.length < 420; i++) {
    const [poly] = DISTRICTS[Math.floor(r() * DISTRICTS.length)], q = poly[Math.floor(r() * poly.length)];
    const x = q[0] + (r() - 0.5) * 190, y = q[1] + (r() - 0.5) * 170;
    if (inside(x, y, ground2) && free(x, y) && !nearPath(x, y, COAST, 16) && !avenues.some((l) => nearPath(x, y, l, 6)) && !inHall(x, y) && !lots.some(({ p: h }) => Math.hypot(h[0][0] - x, h[0][1] - y) < 5.5)) greens.push([x, y, 0.8 + r() * 0.8]);
  }
  return [
    brush('ttelir-selva', wood, '#256330'),
    petals.map(([c, d]) => `<path d="${d}" stroke="${c}" stroke-width="1.9" stroke-linecap="round"/>`).join(''),
    roads.map((l, i) => `<path d="${trail(l, { seed: `ttelir-camino${i}`, depth: 2, amount: 0.05 })}" fill="none" stroke="#3a2a1a" stroke-opacity="0.5" stroke-width="9"/><path d="${trail(l, { seed: `ttelir-camino${i}`, depth: 2, amount: 0.05 })}" fill="none" stroke="#d9bf8c" stroke-width="6.4"/>`).join(''),
    piers(),
    `<path d="${polygon(ground2)}" fill="#a8906a"/><path d="${polygon(DISTRICTS[0][0])}" fill="#8b7557"/>`,
    // el malecón
    `<path d="${line([[850, 44], ...COAST.slice(2, -2)])}" fill="none" stroke="#3a2a1a" stroke-width="10" stroke-linejoin="round"/><path d="${line([[850, 44], ...COAST.slice(2, -2)])}" fill="none" stroke="#dcc89c" stroke-width="7.4" stroke-linejoin="round"/>`,
    avenues.map((l) => `<path d="${line(l)}" fill="none" stroke="#e0ca98" stroke-width="9" stroke-linejoin="round"/>`).join(''),
    brush('ttelir-patios', greens, '#3d8040'),
    rooftops(lots, { wall: '#4a3826' }),
    HALLS.map((h) => hall(...h)).join(''),
    flags.map((d, i) => `<path d="${d}" stroke="${petals[i][0]}" stroke-width="1.5"/>`).join(''),
    crowd('ttelir-gente', walkers, 3.6),
    garden(STATUES, 'ttelir-jardin-n'), statues(rows, 1),
    garden(CROSS, 'ttelir-jardin-c'), `<circle cx="${CROSS.x}" cy="${CROSS.y}" r="7" fill="#e9dab4" stroke="#4a3a26" stroke-width="0.8"/><circle cx="${CROSS.x}" cy="${CROSS.y}" r="4.6" fill="#4fb6c6"/>`,
    market(),
    court(),
    rampart(WALL),
    WALL.filter((_, i) => i && i < WALL.length - 1 && i !== 8 && i !== 13).map(([x, y]) => tower(x, y, 12)).join(''),
    [p.oeste, p.sur].map(([x, y], i) => (i ? tower(x - 11, y, 14) + tower(x + 11, y, 14) : tower(x, y - 12, 14) + tower(x, y + 11, 14))).join(''),
    // los faros de las dos puntas y el del puerto
    turret(856, 36, 11, 20, '#c8453b'), turret(888, 572, 11, 20, '#c8453b'), turret(603, 246, 8, 15, '#3f8f96'),
    ship(752, 236, 1.05, '#f3e6c4'), ship(858, 316, 1.25, '#e2593f'), ship(700, 300, 0.7, '#f0b545'), ship(930, 470, 0.95, '#3f9fae'), ship(930, 150, 0.8, '#f3e6c4'), ship(812, 396, 0.62, '#b565b0'),
  ].join('');
}

function art() {
  return [
    ground({ ...TERRAIN(), over: city }),
    label(COURT.x - 16, COURT.y - 74, 'Corte de los Dioses', { cls: 'lbl lbl-town', size: 17 }),
    label(COURT.x + 146, COURT.y + 2, 'Palacio negro', { cls: 'lbl lbl-small', size: 11 }),
    label(MARKET.x, MARKET.y + 42, 'Mercado', { cls: 'lbl lbl-town', size: 14 }),
    label(CROSS.x, CROSS.y + 40, 'Jardín del Cruce', { cls: 'lbl lbl-town', size: 13 }),
    label(STATUES.x, STATUES.y + 41, 'Jardín de los D’Denir', { cls: 'lbl lbl-town', size: 13 }),
    regionLabel(238, 214, 'Tierras Altas', { size: 14, spacing: 4 }),
    label(238, 231, 'el barrio idriano', { cls: 'lbl lbl-small', size: 11 }),
    label(676, 232, 'Muelles', { cls: 'lbl lbl-town', size: 14, anchor: 'start' }),
    seaLabel(850, 250, 'Mar Brillante', { size: 19 }),
    label(54, 361, 'Camino a Idris', { cls: 'lbl lbl-small', size: 10.5 }),
    label(56, 436, 'Lágrimas de Edgli', { cls: 'lbl lbl-small', size: 11 }),
    label(840, 20, 'Trazado orientativo', { cls: 'lbl lbl-note', size: 12, anchor: 'end' }),
    cartouche(128, 48, 'T’Telir', 'La capital de Hallandren'),
    frame(1000, 640),
  ].join('');
}

export default {
  id: 'ttelir',
  parent: 'nalthis',
  kind: 'ciudad',
  view: 'map',
  name: 'T’Telir',
  summary:
    'La capital de Hallandren rodea una bahía del Mar Brillante. Es puerto, mercado y jardín, y nadie se guarda un color. Sobre una meseta amurallada, junto al agua, viven los Retornados: es la Corte de los Dioses.',
  facts: [
    'Gobierna el Rey-Dios Susebron, desde el palacio negro de la Corte',
    'Cada Retornado tiene un palacio de su color, y todos se reúnen en el anfiteatro',
    'Las Tierras Altas son el barrio donde viven los idrianos que bajaron a buscar trabajo',
    'Los D’Denir, guerreros de piedra, adornan jardines y plazas',
    'La muralla sólo hace falta del lado de tierra: del otro está la bahía',
  ],
  books: ['El aliento de los dioses'],
  map: { width: 1000, height: 640, maxZoom: 7, theme: THEMES.nalthis, art, hotspots: [] },
};
