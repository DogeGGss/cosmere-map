import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { rng, jagged, trail, label, mesa, seaLabel, compass, cartouche, frame, fmt } from '../../art/svg.js';
import { houses, block, dome } from '../../art/city.js';

/*
 * Nueva Seran. De los libros: más de una docena de terrazas de piedra
 * enormes y planas, separadas por arroyos que caen en cascada de una a otra
 * hasta el río que va hacia Elendel; góndolas aéreas, rampas y puentes entre
 * ellas; casas chicas y sólo tres rascacielos. El lugar exacto de cada
 * terraza es una interpretación propia: acá bajan de este a oeste.
 */
/* [x, y, medio ancho, medio alto, altura] */
const TERRACES = [
  [295, 185, 76, 40, 14], [465, 160, 74, 38, 19], [635, 145, 76, 40, 25], [812, 158, 74, 42, 32],
  [215, 300, 66, 40, 12], [378, 292, 70, 42, 17], [548, 276, 74, 42, 23], [722, 274, 74, 42, 29], [888, 292, 60, 42, 35],
  [308, 420, 76, 42, 14], [488, 408, 78, 42, 19], [672, 404, 78, 42, 25], [848, 422, 70, 42, 32],
  [420, 535, 78, 36, 14], [606, 530, 80, 36, 19],
];
const [SHORES, UNIVERSITY, DOWNTOWN] = [TERRACES[3], TERRACES[6], TERRACES[10]];
/* Líneas de góndolas: las terrazas por las que pasa cada una. */
const LINES = [[3, 2, 6, 10, 9, 4], [8, 7, 6, 5, 0], [12, 11, 10, 13]];

const blockPts = ([x, y, w, h]) =>
  [[-1, -0.6], [-0.65, -1], [0.6, -1], [1, -0.65], [1, 0.55], [0.7, 1], [-0.6, 1], [-1, 0.6]].map(([a, b]) => [x + a * w, y + b * h]);

const TERRAIN = {
  key: 'nueva-seran',
  seed: 'seran-terreno',
  land: ['M0,0 H1000 V640 H0Z'],
  base: { color: '#485e39', tex: 'grass' },
  zones: [
    { pts: [[0, 0], [190, 0], [120, 240], [0, 330]], color: '#5f7040', tex: 'fields' },
    { pts: [[180, 100], [960, 70], [990, 480], [700, 590], [330, 590], [130, 330]], color: '#525c40', tex: 'rock' },
    { pts: [[700, 640], [780, 560], [950, 480], [970, 40], [1000, 0], [1000, 640]], color: '#77705f', tex: 'mountain' },
    { pts: [[0, 560], [300, 600], [300, 640], [0, 640]], color: '#77705f', tex: 'mountain' },
  ],
  relief: [
    { chain: [[1000, 40], [975, 240], [980, 420], [900, 560], [740, 630]], width: 64, height: 1.1 },
    { chain: [[20, 620], [160, 610], [260, 640]], width: 50, height: 0.8 },
  ],
  sea: { deep: '#0b2740', shelf: '#2b7390' },
};

/** Una terraza con sus casas, el arroyo que la cruza y la cascada del borde. */
function terrace(t, i, r) {
  const [x, y, w, h, up] = t;
  const d = jagged(blockPts(t), { seed: `terraza${i}`, amount: 0.13, detail: 9, bite: 0.3 });
  const sx = x + (r() < 0.5 ? -1 : 1) * w * (0.35 + r() * 0.3); // por dónde cae el agua
  const spots = [];
  for (let gx = -w + 15; gx < w - 12; gx += 10.5) {
    for (let gy = -h + 11; gy < h - 8; gy += 9.5) {
      const px = x + gx + (r() - 0.5) * 2.5, py = y + gy + (r() - 0.5) * 2;
      const corner = Math.abs(gx) / w + Math.abs(gy) / h > 1.38;
      if (corner || Math.abs(px - sx) < 8 || r() < 0.13) continue;
      if ([SHORES, UNIVERSITY].includes(t) && Math.hypot((px - x) / 1.6, py - y) < 24) continue;
      spots.push([px, py, 7 + r() * 2.2, 5.4 + r() * 1.4, (r() < 0.25 ? Math.PI / 2 : 0) + (r() - 0.5) * 0.2]);
    }
  }
  return (
    mesa(d, up) + houses(`seran-techos${i}`, spots) +
    `<path class="stream" d="M${fmt(sx + 5)},${fmt(y - h * 0.8)} Q${fmt(sx - 5)},${y} ${fmt(sx)},${fmt(y + h - 2)}"/>` +
    `<path class="fall" d="M${fmt(sx)},${fmt(y + h - 2)} V${fmt(y + h + up)}"/><ellipse class="foam" cx="${fmt(sx)}" cy="${fmt(y + h + up + 1)}" rx="9" ry="3.4"/>`
  );
}

/** Puentes entre terrazas vecinas (van por debajo de las terrazas: sólo se ve el tramo del medio). */
function bridges() {
  const pairs = [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7], [7, 8], [9, 10], [10, 11], [11, 12], [13, 14], [0, 5], [1, 6], [2, 7], [3, 8], [5, 10], [6, 11], [7, 12], [9, 13], [10, 14]];
  return pairs.map(([a, b]) => {
    const d = `M${TERRACES[a][0]},${TERRACES[a][1] + 6} L${TERRACES[b][0]},${TERRACES[b][1] + 6}`;
    return `<path class="span-under" d="${d}"/><path class="span" d="${d}"/>`;
  }).join('');
}

/** Cables con sus torres y, si no se pidió menos movimiento, las cabinas que van y vienen. */
function gondolas(stops, i) {
  const pts = stops.map((s) => [TERRACES[s][0], TERRACES[s][1] - 4]);
  let d = `M${pts[0].join(',')}`;
  for (let k = 1; k < pts.length; k++) {
    const [ax, ay] = pts[k - 1], [bx, by] = pts[k];
    d += ` Q${fmt((ax + bx) / 2)},${fmt((ay + by) / 2 + 9)} ${bx},${by}`; // el cable cuelga un poco
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cabins = [0, 1, 2]
    .map((k) => `<g><path class="gondola" d="M-5,1 h10 v6 q0,3 -3,3 h-4 q-3,0 -3,-3Z"/><animateMotion dur="${70 + i * 10}s" begin="-${k * 13}s" repeatCount="indefinite" keyPoints="0;1;0" keyTimes="0;0.5;1" calcMode="linear" path="${d}"/></g>`)
    .join('');
  return `<path class="gondola-line" d="${d}"/>${pts.map(([x, y]) => `<circle class="pylon" cx="${x}" cy="${y}" r="3.4"/>`).join('')}${still ? '' : cabins}`;
}

const tower = (x, y, h) =>
  block(x - 6, y - h - 7, 12, 8, h, '#d8cba6', '#6d6350') + `<path d="M${x - 4},${y - h + 5} V${y - 3} M${x},${y - h + 5} V${y - 3} M${x + 4},${y - h + 5} V${y - 3}" stroke="#f2d98c" stroke-opacity="0.75" stroke-width="1.2" stroke-dasharray="1.6 2"/>`;

function art() {
  const r = rng('nueva-seran');
  const order = TERRACES.map((t, i) => [t, i]).sort(([a], [b]) => a[1] - b[1]);
  const [mx, my] = SHORES, [ux, uy] = UNIVERSITY, [sx, sy] = DOWNTOWN;
  const rail = trail([[95, -20], [118, 150], [116, 330], [160, 470], [250, 575], [330, 660]], { seed: 'seran-riel', depth: 1, amount: 0.03 });
  const streams = [
    [[985, 240], [800, 226], [620, 218], [440, 230], [290, 244], [150, 262], [60, 330]],
    [[985, 370], [780, 354], [560, 354], [400, 360], [240, 366], [130, 372], [60, 345]],
    [[960, 505], [760, 490], [580, 476], [390, 486], [230, 480], [120, 410], [60, 350]],
  ];
  return [
    ground(TERRAIN),
    // los arroyos corren entre las terrazas y se juntan en el río, al oeste
    streams.map((p, i) => `<path class="river" style="stroke-width:6" d="${trail(p, { seed: `seran-arroyo${i}`, depth: 2, amount: 0.05 })}"/>`).join(''),
    `<path class="river" d="${trail([[62, 340], [30, 330], [-20, 270]], { seed: 'seran-rio', depth: 1, amount: 0.05 })}"/>`,
    `<path class="rail-bed" d="${rail}"/><path class="rail" d="${rail}"/>`,
    bridges(),
    order.map(([t, i]) => terrace(t, i, r)).join(''),
    // la mansión, en la terraza más alta; la universidad; los tres rascacielos
    `<rect class="garden" x="${mx - 32}" y="${my - 24}" width="64" height="42" rx="4"/>` + block(mx - 17, my - 17, 34, 15, 8, '#d9cba8', '#7d6f57'),
    block(ux - 36, uy - 22, 22, 15, 7, '#d9cba8', '#7d6f57') + block(ux + 14, uy - 22, 22, 15, 7, '#d9cba8', '#7d6f57') + dome(ux, uy - 12, 9),
    tower(sx - 34, sy + 10, 26),
    tower(sx + 26, sy + 4, 32),
    tower(sx + 46, sy + 16, 22),
    LINES.map(gondolas).join(''),
    block(104, 219, 28, 12, 6, '#a3866a', '#5b4636'),
    label(94, 234, 'Estación', { cls: 'lbl lbl-town', size: 12, anchor: 'end' }),
    label(mx, my + 32, 'Mansión Shores', { cls: 'lbl lbl-town', size: 13 }),
    label(ux, uy + 32, 'Universidad', { cls: 'lbl lbl-town', size: 13 }),
    label(sx, sy + 34, 'Rascacielos', { cls: 'lbl lbl-town', size: 13 }),
    seaLabel(68, 392, 'Río hacia Elendel', { size: 12 }),
    label(866, 576, 'Cordillera Seran', { cls: 'lbl lbl-region', size: 12, spacing: 3, upper: true, rotate: -30 }),
    label(500, 622, 'El rugido de las cascadas se oye en toda la ciudad · trazado orientativo', { cls: 'lbl lbl-note', size: 12 }),
    compass(62, 575, 26),
    cartouche(500, 42, 'Nueva Seran', 'La ciudad de las cascadas'),
    frame(1000, 640),
  ].join('');
}

export default {
  id: 'nueva-seran',
  parent: 'scadrial',
  kind: 'ciudad',
  view: 'map',
  name: 'Nueva Seran',
  lifespan: { from: 'era-2' },
  summary:
    'En el borde sur de la Cuenca, donde el tren cruza la cordillera Seran. Está construida sobre más de una docena de terrazas de piedra, y el agua cae en cascada de una a otra.',
  facts: [
    'Góndolas aéreas, a unos treinta metros de altura, unen las terrazas',
    'También hay rampas y puentes para carruajes y peatones',
    'Casas más chicas que las de Elendel y sólo tres rascacielos',
    'Mansión de la familia Shores',
    'Los arroyos terminan en el río que va hacia Elendel',
  ],
  books: ['Brazales de duelo'],
  map: {
    width: 1000,
    height: 640,
    maxZoom: 8,
    theme: { ...THEMES.scadrialHarmonyTerrain, 'mesa-top': '#a39a7c', 'mesa-side': '#5a5341', 'mesa-edge': '#f0e6c4' },
    art,
    hotspots: [],
  },
};
