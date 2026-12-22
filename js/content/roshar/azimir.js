import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { houses, dome, line } from '../../art/city.js';
import { rng, circlePts, nearPath, label, compass, cartouche, frame, fmt } from '../../art/svg.js';

/*
 * Azimir, guiado por el plano oficial de la ciudad: una grilla densa de
 * manzanas cuadradas cruzada por grandes avenidas diagonales, simétrica de
 * este a oeste. En el centro, el Palacio de Bronce dentro de su parque; al
 * norte, un abanico de avenidas; al sudeste del palacio, el Gran Mercado, bajo
 * una cúpula de bronce, construido sobre la plataforma de la Puerta
 * Juramentada. Muchos techos son de bronce, obra de un Moldeador de Almas.
 * Las avenidas son una versión simplificada; las casas, invención propia.
 */
const PALACE = { x: 500, y: 326 };
const PARK = { rx: 56, ry: 78 };
const MARKET = { x: 583, y: 442, r: 29 };
const STEP = 29;

/* ---------- avenidas: se dibuja la mitad este y se refleja ---------- */
const HALF = [
  // las dos avenidas que enmarcan el palacio, y las que las cruzan
  [[87, -260], [87, 280]], [[0, -116], [400, -116]], [[0, 116], [400, 116]],
  // el abanico del norte
  [[0, -260], [0, -78]], [[24, -260], [48, -116]], [[50, -260], [87, -116]],
  // diagonales que salen de las cuatro esquinas del palacio
  [[87, -116], [240, -269]], [[87, 116], [250, 279]], [[87, -116], [232, -72]], [[87, 116], [232, 72]],
  [[87, -116], [30, -54]], [[87, 116], [30, 54]],
  // y las de las dos plazas del este
  [[232, -72], [232, 72]], [[232, -72], [400, -240]], [[232, 72], [400, 240]], [[232, -72], [400, 40]], [[232, 72], [400, -40]],
  [[232, -72], [160, -269]], [[232, 72], [160, 279]],
];
const PLAZAS = [[232, -72], [232, 72], [-232, -72], [-232, 72], [-87, 116], [87, -116], [-87, -116]].map(([x, y]) => [PALACE.x + x, PALACE.y + y]);

/** Borde de la ciudad: un rectángulo de puntas gastadas, que se deshilacha en manzanas sueltas. */
const edge = (x, y) => Math.abs((x - 500) / 392) ** 5 + Math.abs((y - 338) / 250) ** 5;

/** Acerca la punta `a` hacia `b` hasta que quede dentro de la ciudad. */
function trim(a, b) {
  let [x, y] = a;
  const dx = (b[0] - x) / 60, dy = (b[1] - y) / 60;
  for (let i = 0; i < 59 && edge(x, y) > 0.86; i++) { x += dx; y += dy; }
  return [x, y];
}
const AVENUES = HALF.flatMap((pts) => [1, -1].map((s) => {
  const [a, b] = pts.map(([x, y]) => [PALACE.x + x * s, PALACE.y + y]);
  return [trim(a, b), trim(b, a)];
}));

const ROOFS = [
  ['#cdb48a', '#a68c66'], ['#c09c6c', '#957650'], ['#d8c6a0', '#b29d78'], ['#b98d62', '#8c6746'], ['#cdb48a', '#a68c66'],
  ['#dd9a48', '#94581f'], // bronce
];

/** `siege`: después de los diez días, con lo quemado alrededor del Gran Mercado. */
function town(siege) {
  const r = rng('azimir-manzanas');
  const spots = [];
  let trees = '';
  for (let i = -14; i <= 14; i++) {
    for (let j = -10; j <= 10; j++) {
      const cx = PALACE.x + i * STEP, cy = PALACE.y + j * STEP;
      if (edge(cx, cy) > 0.72 + r() * 0.4) continue;
      const kind = r();
      const cells =
        kind < 0.1 ? [[0, 0, 23, 21]] : // un edificio grande
        kind < 0.24 ? [[0, -6, 23, 10], [0, 6, 23, 10]] :
        kind < 0.36 ? [[-6, 0, 10, 23, 1], [6, 0, 10, 23, 1]] :
        [[-6, -6], [6, -6], [-6, 6], [6, 6]].map(([a, b]) => [a, b, 10.6, 10.2]);
      for (const [dx, dy, w, h, up] of cells) {
        const x = cx + dx, y = cy + dy, big = Math.max(w, h) > 12;
        const parts = big && AVENUES.some((p) => nearPath(x, y, p, 17)) ? [[-6, 0], [6, 0]].map(([a, b]) => (up ? [x + b, y + a, 10, 10] : [x + a, y + b, 10, 10])) : [[x, y, up ? h : w, up ? w : h, up]];
        for (const [px, py, pw, ph, turn] of parts) {
          if (((px - PALACE.x) / (PARK.rx + 9)) ** 2 + ((py - PALACE.y) / (PARK.ry + 9)) ** 2 < 1) continue;
          if (Math.hypot(px - MARKET.x, py - MARKET.y) < MARKET.r + 20) continue;
          if (PLAZAS.some(([a, b]) => Math.hypot(px - a, py - b) < 18)) continue;
          if (AVENUES.some((p) => nearPath(px, py, p, 8.4))) {
            // contra la avenida, una casa más chica si entra
            if (!AVENUES.some((p) => nearPath(px, py, p, 6.2)) && r() < 0.9) spots.push([px, py, 6, 5.6, 0]);
            continue;
          }
          if (r() < 0.025) trees += `<circle cx="${fmt(px)}" cy="${fmt(py)}" r="4"/>`;
          else spots.push([px, py, pw, ph, turn ? Math.PI / 2 : 0]);
        }
      }
    }
  }
  return `<g fill="#6a7d45" stroke="#2f3a1c" stroke-width="0.7">${trees}</g>${siege ? burnt(spots) : houses('azimir-techos', spots, ROOFS)}`;
}

/** Casas quemadas: más cuanto más cerca de la cúpula y del camino al palacio. */
function burnt(spots) {
  const r = rng('azimir-asedio');
  const well = [];
  let ground = '', walls = '';
  for (const s of spots) {
    const [x, y, w, h] = s;
    const d = Math.min(Math.hypot(x - MARKET.x, y - MARKET.y), Math.hypot(x - (PALACE.x + 62), y - (PALACE.y + 66)) + 16);
    if (r() > 0.95 - (d - 48) / 80) { well.push(s); continue; }
    const u = w / 2, v = h / 2;
    ground += `M${fmt(x - u - 1)},${fmt(y - v - 1)}h${fmt(w + 2)}v${fmt(h + 2)}h${fmt(-w - 2)}Z`;
    walls += `M${fmt(x - u)},${fmt(y + v * (r() * 1.4 - 0.4))}V${fmt(y - v)}H${fmt(x + u * (r() * 1.4 - 0.4))}`;
    if (r() < 0.6) walls += `M${fmt(x + u)},${fmt(y - v * r() * 0.6)}V${fmt(y + v)}h${fmt(-w * (0.2 + r() * 0.5))}`;
  }
  return `${houses('azimir-techos', well, ROOFS)}<path d="${ground}" fill="#33251b" opacity="0.82"/><path d="${walls}" fill="none" stroke="#c4ab80" stroke-width="1.5"/>`;
}

/** El cerco que los defensores armaron alrededor de la cúpula. */
function barricade() {
  const { x, y, r } = MARKET, q = r + 25;
  let stakes = '', wall = '';
  for (let k = 0; k < 60; k++) {
    if (k % 15 < 2) continue; // las bocacalles
    const a = (k / 60) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    stakes += `M${fmt(x + c * (q + 3))},${fmt(y + s * (q + 3))}L${fmt(x + c * (q - 5))},${fmt(y + s * (q - 5))}`;
    wall += `M${fmt(x + c * q)},${fmt(y + s * q)}A${q},${q} 0 0 1 ${fmt(x + Math.cos(a + 0.105) * q)},${fmt(y + Math.sin(a + 0.105) * q)}`;
  }
  return `<path d="${wall}" stroke="#2a1c10" stroke-width="5" fill="none"/><path d="${wall}" stroke="#8b6a43" stroke-width="3" fill="none"/><path d="${stakes}" stroke="#e0c898" stroke-width="1.2"/>`;
}

function streets() {
  const inCity = AVENUES.map((pts) => line(pts)).join(' ');
  return (
    `<path d="${inCity}" fill="none" stroke="#3a2a18" stroke-opacity="0.45" stroke-width="8"/><path d="${inCity}" fill="none" stroke="#e4d3ac" stroke-width="5.4"/>` +
    PLAZAS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="#d9c69c" stroke="#7c6342" stroke-width="1.4"/><circle cx="${x}" cy="${y}" r="4.4" fill="#4a93a8" stroke="#7c6342" stroke-width="1.6"/>`).join('')
  );
}

/** El Palacio de Bronce: cúpulas, agujas y hasta los árboles son de bronce. */
function palace() {
  const { x, y } = PALACE;
  const r = rng('azimir-parque');
  let green = '', metal = '';
  for (let i = 0; i < 90; i++) {
    const a = r() * Math.PI * 2, k = 0.8 + r() * 0.15;
    const px = x + Math.cos(a) * PARK.rx * k, py = y + Math.sin(a) * PARK.ry * k;
    if (Math.abs(px - x) < 7 || Math.abs(py - y) < 6) continue;
    const c = `<circle cx="${fmt(px)}" cy="${fmt(py)}" r="${fmt(2.2 + r() * 1.6)}"/>`;
    if (r() < 0.4) metal += c;
    else green += c;
  }
  const diamond = (s) => `M${x},${y - 50 * s} Q${x + 14 * s},${y - 18 * s} ${x + 44 * s},${y} Q${x + 14 * s},${y + 18 * s} ${x},${y + 50 * s} Q${x - 14 * s},${y + 18 * s} ${x - 44 * s},${y} Q${x - 14 * s},${y - 18 * s} ${x},${y - 50 * s}Z`;
  const spire = (px, py, h) => `<path d="M${fmt(px + 2)},${fmt(py + 2)} l${fmt(h * 0.7)},${fmt(h * 0.5)}" stroke="#0b0908" stroke-opacity="0.4" stroke-width="3"/>${dome(px, py, 4.6)}<path d="M${fmt(px)},${fmt(py)} v${-h}" stroke="#8d5f31" stroke-width="2"/><path d="M${fmt(px)},${fmt(py)} v${-h}" stroke="#f7d79a" stroke-width="0.8"/>`;
  return (
    `<ellipse cx="${x}" cy="${y}" rx="${PARK.rx}" ry="${PARK.ry}" fill="#7f8350" stroke="#e4d3ac" stroke-width="4"/>` +
    `<path d="M${x},${y - PARK.ry} V${y + PARK.ry} M${x - PARK.rx},${y} H${x + PARK.rx}" stroke="#e4d3ac" stroke-width="6"/>` +
    `<g fill="#4f6b36" stroke="#26351a" stroke-width="0.6">${green}</g><g fill="#c98a3e" stroke="#5e3a14" stroke-width="0.7">${metal}</g>` +
    `<path d="${diamond(1.06)}" transform="translate(4 7)" fill="#0b0908" opacity="0.4"/><path d="${diamond(1)}" transform="translate(0 6)" fill="#5e3a14"/><path d="${diamond(1)}" fill="#b47a3a" stroke="#f0c480" stroke-width="1.4"/><path d="${diamond(0.8)}" fill="#c98f4c" stroke="#7c4f20" stroke-width="0.8"/>` +
    [[0, -27, 7.5], [-24, 0, 7.5], [24, 0, 7.5], [0, 27, 7.5]].map(([dx, dy, q]) => dome(x + dx, y + dy, q, { ribs: 8 })).join('') +
    dome(x, y, 14, { ribs: 12 }) +
    [[-13, -14], [13, -14], [-13, 14], [13, 14], [0, -43], [0, 43]].map(([dx, dy]) => spire(x + dx, y + dy, 11)).join('')
  );
}

/** El Gran Mercado: una sola cúpula enorme, con los puestos desbordando alrededor. */
function market(open) {
  const { x, y, r } = MARKET;
  const stalls = [r + 9, r + 15].flatMap((q, k) => circlePts(x, y, q, q, 26 + k * 6, k * 0.1)).filter((_, i) => i % 7 !== 3);
  return (
    `<circle cx="${x}" cy="${y}" r="${r + 21}" fill="#d9c69c" stroke="#7c6342" stroke-width="1.6"/>` +
    stalls.map(([a, b], i) => `<rect class="stall-${'abc'[i % 3]}" x="${fmt(a - 2)}" y="${fmt(b - 2)}" width="4" height="4"/>`).join('') +
    `<circle cx="${x}" cy="${y}" r="${r + 3}" fill="#7c5526" stroke="#2a2018"/>${dome(x, y, r, { ribs: 16 })}` +
    `<circle cx="${x}" cy="${y}" r="6" fill="${open ? '#9fe6ff' : '#5e3a14'}" stroke="#f0c480" stroke-width="1.2"/>` +
    (open ? `<circle class="glow-ring" cx="${x}" cy="${y}" r="${r + 21}"/>` : '')
  );
}

/* Caminos que salen de la ciudad y algunas chacras. */
const ROADS = [[[886, 210], [1000, 178]], [[886, 442], [1000, 468]], [[114, 210], [0, 164]], [[114, 442], [0, 460]], [[587, 584], [597, 640]], [[413, 584], [395, 640]]];

/*
 * Geografía: tierra seca y cálida de Azir; la ciudad, empedrada, de piedra
 * más clara. Afuera, algo de matorral y cultivos.
 */
const TERRAIN = {
  key: 'azimir',
  seed: 'azimir-terreno',
  land: ['M0,0 H1000 V640 H0Z'],
  base: { color: '#85693f', tex: 'sand' },
  zones: [
    { pts: [[0, 0], [90, 0], [110, 220], [80, 420], [100, 640], [0, 640]], color: '#74703f', tex: 'grass' },
    { pts: [[900, 250], [1000, 230], [1000, 420], [910, 400]], color: '#7d763f', tex: 'fields' },
    { pts: [[0, 480], [90, 470], [100, 590], [0, 600]], color: '#7d763f', tex: 'fields' },
    { pts: [[150, 94], [850, 94], [885, 130], [888, 548], [850, 586], [150, 586], [112, 548], [115, 130]], color: '#a88e64', tex: 'sand' },
  ],
  relief: [{ blob: [40, 190, 80, 170], height: 0.22 }, { blob: [965, 150, 80, 130], height: 0.22 }],
  sea: { deep: '#0a2135', shelf: '#1b5a76' },
};

function art({ gateOpen = false, siege = false } = {}) {
  const roads = ROADS.map(line).join(' ');
  return [
    ground(TERRAIN),
    `<path d="${roads}" fill="none" stroke="#e4d3ac" stroke-opacity="0.55" stroke-width="5"/>`,
    streets(),
    town(siege),
    palace(),
    market(gateOpen),
    siege ? barricade() : '',
    label(PALACE.x, PALACE.y - 88, 'Palacio de Bronce', { cls: 'lbl lbl-town', size: 16 }),
    gateOpen
      ? label(MARKET.x, MARKET.y + MARKET.r + 40, 'Gran Mercado', { cls: 'lbl lbl-town', size: 13 })
      : label(MARKET.x, MARKET.y + MARKET.r + 38, 'Gran Mercado', { cls: 'lbl lbl-town', size: 15 }),
    siege ? label(MARKET.x, MARKET.y + MARKET.r + 54, 'los barrios quemados del asedio', { cls: 'lbl lbl-town', size: 10 }) : '',
    label(500, 612, 'Cada avenida lleva a una plaza, y las plazas, al palacio', { cls: 'lbl lbl-note', size: 13 }),
    compass(938, 580, 26),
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
    'Palacio de Bronce: paredes, agujas y hasta árboles hechos de bronce',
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
    {
      from: 'viento-verdad',
      summary:
        'Durante diez días Odium intenta tomarla a través de la Puerta Juramentada, sitiada bajo la cúpula del Gran Mercado. La ciudad cae al noveno, pero Adolin y los suyos conservan el palacio y el trono hasta el final, y Azir sigue siendo libre.',
      facts: [
        'Defendida por Adolin, Yanagawn y el comandante Kushkam',
        'Maya y otros ojos muertos acuden en su ayuda',
        'Adolin forma un grupo para seguir protegiendo Azir',
        'La Puerta Juramentada dejó de funcionar',
      ],
      map: { ...base, art: () => art({ siege: true }) },
    },
  ],
};
