import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { rng, craggy, polyPath, nearPath, inside, label, seaLabel, compass, cartouche, frame, fmt } from '../../art/svg.js';

/*
 * De oeste a este, siempre subiendo: la bahía con los muelles, fuera de la
 * muralla; el Distrito Bajo; el Distrito Antiguo en el centro (calles en
 * patrón cimático); las terrazas, que trepan la ladera como un anfiteatro; y
 * arriba el Distrito Real. La Puerta Juramentada, al norte del Distrito Real,
 * sobre los acantilados. Del Distrito Antiguo hay plano en los libros y se usa
 * de guía; el resto de las calles es interpretación propia.
 */
const LAND = [
  [118, 236], [146, 196], [182, 154], [236, 126], [310, 100], [420, 90], [540, 80], [660, 70], [760, 62], [870, 58], [1015, 48], [1015, 655], [-15, 655],
  [-15, 580], [44, 556], [92, 520], [84, 478], [128, 462], [176, 446], [208, 404], [216, 350], [204, 298], [168, 262],
];
const COAST = polyPath(craggy(LAND, { seed: 'thaylen', step: 3, bite: 1.5 }));
const WALL = [[352, 98], [343, 180], [336, 250], [333, 320], [337, 400], [346, 470], [364, 536]];
const ANCIENT = { x: 500, y: 320, r: 90 };
const PALACE = { x: 872, y: 320 };
const GATE = { x: 800, y: 130 };

/* Terrazas: arcos con centro en la parte baja; `r` radio, `h` media altura. */
const HILL = { x: 430, y: 320 };
const TIERS = [{ r: 215, h: 186 }, { r: 260, h: 180 }, { r: 304, h: 172 }, { r: 347, h: 162 }, { r: 388, h: 148 }];
const TIER_COLORS = ['#6b6557', '#776f5f', '#837a67', '#8f8570', '#a2967c'];
const arc = (r, h, n = 14) => {
  const a = Math.asin(h / r);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = -a + (2 * a * i) / n;
    return [HILL.x + Math.cos(t) * r, HILL.y + Math.sin(t) * r];
  });
};
const line = (pts) => `M${pts.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' L')}`;

/* ---------- casas ---------- */

/* Techos a dos aguas: [lado al sol, lado en sombra]. */
const ROOFS = [['#b0704f', '#83503b'], ['#bda179', '#8f7757'], ['#87919a', '#5f6972'], ['#a07c5f', '#745743'], ['#b0704f', '#83503b']];

/** Dibuja muchas casas `[x, y, largo, ancho, ángulo]` en unos pocos trazos. */
function houses(seed, spots) {
  const r = rng(seed);
  const sun = ROOFS.map(() => ''), shade = ROOFS.map(() => '');
  let shadow = '';
  for (const [x, y, w, h, a] of spots) {
    const c = Math.cos(a), s = Math.sin(a);
    const p = (u, v, o = 0) => `${fmt(x + u * c - v * s + o)},${fmt(y + u * s + v * c + o)}`;
    const u = w / 2, v = h / 2, k = Math.floor(r() * ROOFS.length);
    // la luz viene del noroeste
    const flip = -s * -0.7 + c * -0.7 < 0 ? 1 : -1;
    shadow += `M${p(-u, -v, 1.5)} L${p(u, -v, 1.5)} L${p(u, v, 1.5)} L${p(-u, v, 1.5)}Z`;
    sun[k] += `M${p(-u, -v * flip)} L${p(u, -v * flip)} L${p(u, 0)} L${p(-u, 0)}Z`;
    shade[k] += `M${p(-u, 0)} L${p(u, 0)} L${p(u, v * flip)} L${p(-u, v * flip)}Z`;
  }
  return (
    `<path d="${shadow}" fill="#0d0b0a" opacity="0.45"/>` +
    ROOFS.map(([a, b], i) => `<path d="${sun[i]}" fill="${a}"/><path d="${shade[i]}" fill="${b}"/>`).join('')
  );
}

const inCity = [...WALL.map(([x, y]) => [x + 13, y]), [470, 540], [580, 530], [640, 512], [640, 112], [500, 104], [366, 112]];

/** Distritos Bajo, Norte y Sur: anillos de casas alrededor del Antiguo. */
function lowerCity() {
  const r = rng('thaylen-casas');
  const { x: cx, y: cy } = ANCIENT;
  const spots = [];
  let trees = '';
  for (let k = 0, R = 106; R < 270; R += 10, k++) {
    if (k % 3 === 2) { R -= 1.5; continue; } // calle
    const n = Math.floor((2 * Math.PI * R) / 10.4);
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      const spoke = Math.abs(((a / (Math.PI / 8) + 0.5) % 1) - 0.5) * (Math.PI / 8) * R;
      if (spoke < 4.5) continue;
      const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
      if (!inside(x, y, inCity) || Math.hypot(x - HILL.x, y - HILL.y) > TIERS[0].r - 14) continue;
      if (r() < 0.05) trees += `M${fmt(x - 3)},${fmt(y)}a3,3 0 1 0 6,0a3,3 0 1 0 -6,0`;
      else spots.push([x, y, 6.8 + r() * 2.2, 5.6 + r() * 1.6, a + Math.PI / 2 + (r() - 0.5) * 0.12]);
    }
  }
  return `<path class="garden" d="${trees}"/>${houses('th-bajo', spots)}`;
}

/** Muros de contención de las terrazas, y casas siguiendo cada curva. */
function terraces() {
  const r = rng('thaylen-terrazas');
  let out = '';
  const spots = [];
  TIERS.forEach(({ r: R, h }, i) => {
    const edge = line(arc(R, h));
    out +=
      `<path d="${edge}" transform="translate(-7 5)" fill="none" stroke="#0b0908" stroke-opacity="0.4" stroke-width="9"/>` +
      `<path d="${edge}" transform="translate(-3 2)" fill="none" stroke="#4a4238" stroke-width="8"/>` +
      `<path d="${edge}" transform="translate(-3 2)" fill="none" stroke="#8d806a" stroke-width="7" stroke-dasharray="1.2 4.2"/>` +
      `<path d="${edge}" transform="translate(1 0)" fill="none" stroke="#d8ccb0" stroke-width="1.8"/>`;
    if (i === TIERS.length - 1) return;
    for (const off of [10, 20]) {
      const rr = R + off, a = Math.asin((h - 8) / rr), n = Math.floor((2 * a * rr) / 10.6);
      for (let j = 0; j < n; j++) {
        const t = -a + ((j + 0.5) * 2 * a) / n;
        const x = HILL.x + Math.cos(t) * rr, y = HILL.y + Math.sin(t) * rr;
        if (Math.abs(y - HILL.y) < 9 || j % 7 === 6 || r() < 0.04) continue;
        spots.push([x, y, 7 + r() * 2.2, 6 + r() * 1.6, t + Math.PI / 2]);
      }
    }
    // la calle de cada terraza, que dobla hacia la siguiente
    out += `<path class="road" d="${line(arc(R + 32, h - 10))}"/>`;
    const up = i % 2 ? 1 : -1;
    const [a, b] = [R + 32, TIERS[i + 1].r + 32].map((rr) => {
      const y = up * (h - 34);
      return [HILL.x + Math.sqrt(rr * rr - y * y), HILL.y + y];
    });
    if (i < TIERS.length - 2) out += `<path class="road-major" d="${line([a, b])}"/>`;
  });
  // la escalinata mayor, derecho desde el Distrito Antiguo hasta el palacio
  const x0 = ANCIENT.x + ANCIENT.r, x1 = PALACE.x - 30;
  out += `<path d="M${x0},${HILL.y} H${x1}" stroke="#d8ccb0" stroke-width="8"/>`;
  for (const { r: R } of TIERS) out += `<path d="M${HILL.x + R - 10},${HILL.y} h13" stroke="#4a4238" stroke-width="8" stroke-dasharray="1 1.6"/>`;
  return out + houses('th-terrazas', spots);
}

/*
 * El Distrito Antiguo sigue un patrón cimático con simetría de cuatro: dos
 * avenidas en cruz, una plaza partida en cada punto cardinal, una plaza
 * redonda en cada diagonal y un rombo en el centro.
 */
function ancientWard() {
  const { x, y, r: R } = ANCIENT;
  const P = (deg, d) => [x + Math.cos((deg * Math.PI) / 180) * d, y + Math.sin((deg * Math.PI) / 180) * d];
  const quad = [0, 90, 180, 270];
  const rounds = [...quad.map((d) => [...P(d, R * 0.74), R * 0.16]), ...quad.map((d) => [...P(d + 45, R * 0.62), R * 0.13])];
  const roads = [
    [P(180, R), P(0, R)], [P(270, R), P(90, R)],
    [...quad.map((d) => P(d, R * 0.36)), P(0, R * 0.36)],
    ...quad.map((d) => [P(d, R * 0.74), P(d + 45, R * 0.62), P(d + 90, R * 0.74)]),
    ...quad.map((d) => [P(d + 45, R * 0.27), P(d + 45, R * 0.95)]),
  ];
  const spots = [];
  const rnd = rng('th-antiguo');
  for (let gx = -R; gx <= R; gx += 6.4) {
    for (let gy = -R; gy <= R; gy += 6.4) {
      const px = x + gx, py = y + gy;
      if (Math.hypot(gx, gy) > R - 5) continue;
      if (rounds.some(([a, b, q]) => Math.hypot(px - a, py - b) < q + 4.6)) continue;
      if (roads.some((pts) => nearPath(px, py, pts, 5))) continue;
      // las manzanas se tuercen a 45° entre las avenidas
      const turned = Math.abs(gx) + Math.abs(gy) > R * 0.36;
      spots.push([px, py, 5.4 + rnd(), 4.8 + rnd() * 0.8, turned ? Math.atan2(gy, gx) + Math.PI / 2 : Math.PI / 4]);
    }
  }
  const outline = polyPath(Array.from({ length: 24 }, (_, i) => P(i * 15, R * (i % 6 === 0 ? 1.03 : i % 3 === 0 ? 0.985 : 1))));
  return (
    `<path d="${outline}" fill="#b3a485" fill-opacity="0.75" stroke="#2a2018" stroke-width="5"/><path d="${outline}" fill="none" stroke="#d8ccb0" stroke-width="2.4"/>` +
    `<path d="${roads.map(line).join(' ')}" fill="none" stroke="#e2d6b8" stroke-width="4.4" stroke-linejoin="round"/>` +
    houses('th-antiguo', spots) +
    rounds.map(([a, b, q], i) => {
      const cut = i < 4 ? (i % 2 ? `M${fmt(a)},${fmt(b - q)} v${fmt(q * 2)}` : `M${fmt(a - q)},${fmt(b)} h${fmt(q * 2)}`) : '';
      return (
        `<circle cx="${fmt(a)}" cy="${fmt(b)}" r="${fmt(q)}" fill="${i < 4 ? '#8f7f62' : '#6f8a5c'}" stroke="#e2d6b8" stroke-width="2.6"/>` +
        (cut ? `<path d="${cut}" stroke="#e2d6b8" stroke-width="4"/>` : `<circle cx="${fmt(a)}" cy="${fmt(b)}" r="2.6" fill="#e2d6b8" stroke="#2a2018" stroke-width="0.7"/>`)
      );
    }).join('')
  );
}

/** Edificio visto desde arriba y un poco de frente: `d` es lo alto que es. */
const block = (x, y, w, h, d, top, side) =>
  `<path d="M${fmt(x + 3)},${fmt(y + h)} h${fmt(w + 3)} v${fmt(-h)} h3 v${fmt(h + d + 3)} h${fmt(-w - 6)}Z" fill="#0b0908" opacity="0.35"/>` +
  `<rect x="${fmt(x)}" y="${fmt(y + h)}" width="${fmt(w)}" height="${fmt(d)}" fill="${side}" stroke="#2a2018" stroke-width="0.7"/>` +
  `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}" fill="${top}" stroke="#2a2018" stroke-width="0.8"/>`;

function royalWard() {
  const { x, y } = PALACE;
  let out = '';
  // jardines y mansiones
  out += [[-26, -76, 52, 26], [-26, 52, 52, 26]].map(([dx, dy, w, h]) => `<rect class="garden" x="${x + dx}" y="${y + dy}" width="${w}" height="${h}" rx="5"/>`).join('');
  // diez templos, cinco a cada lado
  for (let i = 0; i < 10; i++) {
    const side = i < 5 ? -1 : 1, k = i % 5;
    const tx = x + 50 - k * 19.5 - 7, ty = y + side * (112 - Math.abs(k - 2) * 7) - 7;
    out += block(tx, ty, 14, 12, 4, '#d9cba6', '#80745c') + `<path d="M${fmt(tx + 2)},${fmt(ty + 6)} h10" stroke="#8a5a3c" stroke-width="1.6"/>`;
  }
  // mansiones, con su patio adelante
  for (const [dx, dy] of [[-18, -92], [6, -94], [30, -90], [36, -68], [36, -48], [36, 38], [36, 58], [-18, 82], [6, 84], [30, 80]]) {
    out += block(x + dx, y + dy, 16, 10, 3.5, dx % 4 ? '#b0846a' : '#a9a08c', '#665844');
  }
  // palacio: patio de entrada, alas y cúpula
  out += `<rect x="${x - 28}" y="${y - 24}" width="30" height="44" fill="#9a8c6e"/>` + block(x - 28, y - 36, 34, 14, 6, '#cdbb92', '#75684f') + block(x - 28, y + 16, 34, 14, 6, '#cdbb92', '#75684f') + block(x - 2, y - 40, 36, 74, 7, '#dccba4', '#75684f');
  out += `<circle cx="${x + 16}" cy="${y - 3}" r="13" fill="#8d5f31" stroke="#2a2018" stroke-width="1"/><circle cx="${x + 15}" cy="${y - 4.5}" r="10" fill="#d79a4e"/><circle cx="${x + 12}" cy="${y - 7}" r="4" fill="#f7d79a"/>`;
  return out;
}

function gate() {
  const { x, y } = GATE;
  const pillars = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2;
    return `<circle cx="${fmt(x + Math.cos(a) * 26)}" cy="${fmt(y + Math.sin(a) * 26)}" r="2.4" fill="#e2d6b8" stroke="#2a2018" stroke-width="0.6"/>`;
  }).join('');
  return (
    `<path d="${line([[x + 10, y + 28], [818, 205], [829, 255], [835, 318]])}" fill="none" stroke="#4a4238" stroke-width="8"/><path d="${line([[x + 10, y + 28], [818, 205], [829, 255], [835, 318]])}" fill="none" stroke="#d8ccb0" stroke-width="5"/>` +
    `<ellipse cx="${x + 1}" cy="${y + 7}" rx="33" ry="32" fill="#0b0908" opacity="0.45"/><circle cx="${x}" cy="${y + 4}" r="31" fill="#5a5144"/><circle cx="${x}" cy="${y}" r="31" fill="#a2967c" stroke="#d8ccb0" stroke-width="1.4"/>` +
    `<circle class="oathgate" cx="${x}" cy="${y}" r="20"/><circle class="oathgate-glyph" cx="${x}" cy="${y}" r="13"/>${pillars}`
  );
}

/* ---------- la muralla y el puerto ---------- */

function wall(ruined) {
  const d = line(WALL);
  const towers = [WALL[0], WALL[1], WALL[2], [333, 308], [333, 332], WALL[4], WALL[5], WALL[6]];
  return (
    `<path d="${d}" transform="translate(5 3)" fill="none" stroke="#0b0908" stroke-opacity="0.45" stroke-width="9"/>` +
    `<path d="${d}" fill="none" stroke="#5a5144" stroke-width="9" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#cbbd9c" stroke-width="5" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="#5a5144" stroke-width="5" stroke-dasharray="1 4"/>` +
    `<path d="M327,320 h12" stroke="#3a2f26" stroke-width="13"/>` +
    towers.map(([x, y]) => block(x - 7, y - 7, 14, 12, 5, '#d8ccb0', '#75684f')).join('') +
    // la brecha que abrió la batalla
    (ruined ? `<path d="M320,418 L352,408 L350,440 L324,446Z" fill="#6b6557"/><path class="ruin" d="M322,420 l9,-5 l4,9 l-8,7Z M338,428 l9,-3 l2,9 l-10,3Z M328,440 l8,-2 l3,7 l-9,2Z"/>` : '')
  );
}

/** Barco visto desde arriba. */
const boat = (x, y, a, s, sail) =>
  `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-18,0 Q-16,-6 -8,-6 H8 Q16,-5 21,0 Q16,5 8,6 H-8 Q-16,6 -18,0Z" fill="#6b452c" stroke="#24170e" stroke-width="1"/><path d="M-14,0 H15" stroke="#c99a52" stroke-width="1"/><path d="M-9,-10 Q-3,0 -9,10 L-6,10 Q1,0 -6,-10Z M4,-11 Q10,0 4,11 L7,11 Q14,0 7,-11Z" fill="${sail}" stroke="#4a3a2a" stroke-width="0.7"/></g>`;

const PIERS = [[190, 280, 44], [204, 306, 58], [212, 332, 66], [214, 358, 70], [210, 384, 62], [202, 410, 52], [184, 436, 38]];

function harbour(ruined) {
  const r = rng('muelles');
  if (ruined) {
    let wreck = '';
    for (const [x, y, len] of PIERS) {
      for (let k = 0; k < 5; k++) {
        const px = x - r() * len, py = y + (r() - 0.5) * 12, a = (r() - 0.5) * 2;
        wreck += `M${fmt(px)},${fmt(py)} l${fmt(8 * Math.cos(a))},${fmt(8 * Math.sin(a))} l2,3 l${fmt(-8 * Math.cos(a))},${fmt(-8 * Math.sin(a))}Z`;
      }
    }
    return `<path class="ruin" d="${wreck}"/>` + `<g opacity="0.75" transform="rotate(38 150 350)"><path d="M132,350 Q134,344 142,344 H156 l-3,5 l5,3 l-6,4 H142 Q134,356 132,350Z" fill="#4a3324" stroke="#24170e"/></g>`;
  }
  return (
    PIERS.map(([x, y, len]) => `<path d="M${x - len + 2},${y + 6} h${len}" stroke="#04141d" stroke-opacity="0.5" stroke-width="7"/><path d="M${x - len},${y} h${len + 6}" stroke="#2a2018" stroke-width="8"/><path d="M${x - len},${y} h${len + 6}" stroke="#a08660" stroke-width="6.4" stroke-dasharray="3 0.8"/>`).join('') +
    boat(168, 319, 180, 0.62, '#efe4c6') + boat(160, 345, 0, 0.7, '#e7d3a8') + boat(156, 371, 180, 0.62, '#efe4c6') + boat(172, 397, 0, 0.55, '#dcb9a0') +
    boat(74, 330, 12, 0.95, '#efe4c6') + boat(46, 420, -24, 0.7, '#e7d3a8') + boat(96, 150, 140, 0.8, '#efe4c6')
  );
}

/** Afuera de la muralla: depósitos antes de la Tormenta Eterna, ruinas después. */
function field(ruined) {
  const r = rng('campo');
  const spots = [];
  let rubble = '', debris = '';
  for (let x = 196; x < 324; x += 15) {
    for (let y = 150; y < 500; y += 13) {
      const px = x + (r() - 0.5) * 3, py = y + (r() - 0.5) * 3;
      const shore = y < 262 ? 0 : y < 300 ? 218 : y < 420 ? 232 : 216;
      if (px < shore || Math.abs(y - 320) < 9 || (y > 214 && y < 234) || (y > 402 && y < 420) || r() < 0.16) continue;
      if (x > 318 || (x < 212 && y < 170)) continue;
      if (ruined) {
        // paredes sueltas de lo que fueron los depósitos
        if (r() < 0.55) {
          rubble += `M${fmt(px - 5)},${fmt(py + 3)} v${fmt(-4 - r() * 3)} h${fmt(3 + r() * 7)} `;
          rubble += r() < 0.5 ? `m1,3 v${fmt(2 + r() * 3)} h-3 ` : '';
        }
        if (r() < 0.6) debris += `M${fmt(px + r() * 8)},${fmt(py + r() * 6)}l3,-1l1,2.4l-3,1.2Z`;

      } else spots.push([px, py, 10 + r() * 2.5, 7 + r() * 2, r() < 0.8 ? 0 : Math.PI / 2]);
    }
  }
  return (
    `<path class="road-major" d="M222,320 L330,320 M226,224 L336,224 M222,411 L334,411 M226,224 L236,300 L236,400 L222,436"/>` +
    (ruined ? `<path d="${rubble}" transform="translate(1.4 1.4)" fill="none" stroke="#0d0b0a" stroke-opacity="0.55" stroke-width="2.4"/><path d="${rubble}" fill="none" stroke="#a7967a" stroke-width="2.2"/><path d="${debris}" fill="#5d4c3a" stroke="#1d1610" stroke-width="0.5"/>` : houses('th-depositos', spots))
  );
}

/*
 * Geografía: Thaylenah es una isla de roca gris y montañosa. La ciudad sube
 * por la ladera hacia el este; las montañas la cierran por el sur y el este.
 * El campo junto a la bahía es más llano.
 */
const TERRAIN = {
  key: 'ciudad-thaylen',
  seed: 'thaylen-terreno',
  snow: 0.3,
  land: [COAST],
  base: { color: '#625e53', tex: 'rock' },
  zones: [
    { pts: [[170, 150], [350, 110], [350, 520], [180, 500], [230, 400], [230, 300]], color: '#6f6a50', tex: 'grass' },
    { pts: [[340, 100], [640, 90], [640, 530], [360, 535]], color: '#6e6757', tex: 'rock' },
    ...TIERS.map(({ r, h }, i) => ({ pts: [...arc(r, h), [945, 320 + h], [945, 320 - h]], color: TIER_COLORS[i], tex: 'rock' })),
    { pts: [[700, 60], [1000, 50], [1000, 170], [700, 170]], color: '#6f6c5c', tex: 'rock' },
    { pts: [[945, 60], [1000, 60], [1000, 640], [930, 640], [940, 400]], color: '#6d6a66', tex: 'mountain' },
    { pts: [[0, 560], [120, 540], [360, 556], [640, 535], [860, 500], [1000, 500], [1000, 640], [0, 640]], color: '#6d6a66', tex: 'mountain' },
  ],
  relief: [
    { chain: [[60, 610], [200, 578], [360, 598], [540, 582], [700, 572], [860, 560], [980, 520]], width: 58, height: 1.15 },
    { chain: [[985, 540], [978, 400], [986, 260], [972, 140]], width: 46, height: 1.05 },
    { chain: [[740, 536], [880, 524]], width: 30, height: 0.4 },
  ],
  sea: { deep: '#0a2135', shelf: '#1b5a76' },
};

function art({ ruined = false } = {}) {
  return [
    ground(TERRAIN),
    `<path class="land-edge" d="${COAST}"/>`,
    field(ruined),
    harbour(ruined),
    lowerCity(),
    terraces(),
    ancientWard(),
    royalWard(),
    gate(),
    wall(ruined),
    seaLabel(64, 268, 'Estrecho', { size: 15 }),
    seaLabel(240, 70, 'Mar', { size: 15 }),
    ruined ? label(272, 262, 'Campo de Thaylen', { cls: 'lbl lbl-town', size: 13 }) : label(268, 196, 'Muelles y depósitos', { cls: 'lbl lbl-town', size: 13 }),
    ruined ? label(272, 278, 'arrasado por la Tormenta Eterna', { cls: 'lbl lbl-town', size: 10 }) : '',
    label(330, 562, 'Muralla', { cls: 'lbl lbl-small', size: 12 }),
    label(378, 320, 'Distrito Bajo', { cls: 'lbl lbl-town', size: 13, rotate: -90 }),
    label(ANCIENT.x, ANCIENT.y + ANCIENT.r + 18, 'Distrito Antiguo', { cls: 'lbl lbl-town', size: 15 }),
    label(485, 160, 'Distrito Norte', { cls: 'lbl lbl-town', size: 13 }),
    label(485, 486, 'Distrito Sur', { cls: 'lbl lbl-town', size: 13 }),
    label(708, 238, 'Terrazas', { cls: 'lbl lbl-town', size: 14 }),
    label(PALACE.x, PALACE.y + 164, 'Distrito Real', { cls: 'lbl lbl-town', size: 15 }),
    label(PALACE.x, PALACE.y + 180, 'palacio y diez templos', { cls: 'lbl lbl-town', size: 11 }),
    ruined ? '' : label(GATE.x - 42, GATE.y + 5, 'Puerta Juramentada', { cls: 'lbl lbl-town', size: 13, anchor: 'end' }),
    ruined ? label(500, 622, 'Escenario de la Batalla del Campo de Thaylen', { cls: 'lbl lbl-town', size: 15 }) : '',
    compass(62, 86, 28),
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
