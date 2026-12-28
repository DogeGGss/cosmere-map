/**
 * La planta de Ciudad Thaylen para el modelo 3D; sigue al relieve de
 * ciudad-thaylen.js, mirado desde el mar. El mar está hacia +z y la montaña
 * hacia -z; el norte queda a la izquierda. De abajo hacia arriba: los muelles y
 * el campo, afuera de la muralla; el Distrito Bajo, con el Antiguo en el medio;
 * las terrazas, en arcos como las gradas de un anfiteatro; y el Distrito Real.
 * La Puerta Juramentada está aparte, sobre los acantilados.
 *
 * En las terrazas un lugar se nombra por su arco: `rho`, la distancia al
 * centro, y `u`, cuánto se camina por el arco desde el eje de la ciudad.
 */
import { makeNoise3, fbm } from '../../art/random.js';

const { abs, min, max, floor, sin, cos, hypot, atan2, PI } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const soft = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const TAU = PI * 2;
/** Interpola una tabla `[[z, valor], …]` ordenada de mayor a menor z. */
const along = (table, z) => {
  if (z >= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) if (z >= table[i][0]) return lerp(table[i - 1][1], table[i][1], (z - table[i - 1][0]) / (table[i][0] - table[i - 1][0]));
  return table.at(-1)[1];
};

export const SHORE = 46; // el borde de la ribera
export const BACK = -160; // el paredón detrás del palacio
/** La muralla: baja y muy ancha, un poco combada hacia el mar. */
export const WALL = { half: 1.7, h: 4.4, gates: [-27, 0, 25], z: (x) => 7 - 6 * (x / 61) ** 2 };
export const AXIS = -22; // z del centro de los arcos
export const RINGS = [58, 68.5, 79, 89.5, 100];
export const LEVELS = [1.4, 7, 12.6, 18.2, 23.8, 30.2];
export const TOP = RINGS.length;
export const ANCIENT = { x: 0, z: -41, r: 19, y: 2.8 };
export const GATE = { x: -62, z: -126, r: 8.6, y: 34 };
export const PALACE = { x: 0, z: -146 };
/** Medio ancho de la escalinata mayor. */
export const GRAND = 3;
/** Las rampas: una por muro, alternando de lado; entre qué `u` suben, y hasta dónde sigue el rellano. */
export const RAMP = { from: 9, to: 38, end: 41, w: 2.3, side: (i) => (i % 2 ? -1 : 1) };

export const onArc = (rho, u) => [sin(u / rho) * rho, AXIS - cos(u / rho) * rho];
/** Dónde cae un punto respecto de los arcos. */
export function polar(x, z) {
  const rho = hypot(x, z - AXIS);
  return { rho, u: atan2(x, AXIS - z) * rho };
}
/** En qué terraza está (0, la ciudad baja y el campo). */
export function terraceAt(x, z) {
  if (z > AXIS) return 0;
  const rho = hypot(x, z - AXIS);
  let k = 0;
  while (k < TOP && rho >= RINGS[k]) k++;
  return k;
}

const LIMIT = [[60, 61], [-5, 61], [-22, 57], [-38, 54], [-51, 50], [-69, 49], [-83, 47], [-96, 45], [-114, 43], [-160, 43]];
/** Hasta dónde llega la ciudad de cada lado (`s`: -1 o 1); de ahí en más, la roca. */
export const limit = (z, s) => along(LIMIT, z) + (z < 0 ? min(1, -z / 12) * (s < 0 ? 0.9 * sin(z * 0.21) - 0.6 : 0.9 * sin(z * 0.17 + 2) - 0.6) : 0);

/* ---------- los caminos ---------- */

const { x: AX, z: AZ, r: AR } = ANCIENT;
const around = (r, from = 0, to = TAU, n = 40) => Array.from({ length: n + 1 }, (_, i) => {
  const a = lerp(from, to, i / n);
  return [AX + sin(a) * r, AZ + cos(a) * r];
});
/** Las calles anulares del Distrito Bajo, y las que salen del Antiguo como rayos. */
export const LANES = [22.6, 32.2, 41.8, 51.4];
export const SPOKES = [0.42, 0.85, 1.32, 1.82, 2.4].flatMap((a) => [a, -a]);
/** Por dónde va la calle de una terraza: por el medio y, al cruzar la escalinata, por el borde. */
export const streetAt = (k, u) => RINGS[k - 1] + lerp(1.7, 5.1, soft(5, 9, abs(u)));
const street = (k, from, to) => Array.from({ length: 41 }, (_, i) => {
  const u = lerp(from, to, i / 40);
  return onArc(streetAt(k, u), u);
});

/* Cada camino: por dónde pasa, cuánto mide de medio ancho y, si es de una sola terraza, cuál (`k`). */
export const ROADS = [
  { w: 2.2, k: 0, pts: [[0, SHORE - 1.4], [0, AZ + AR]] }, // del puerto al Distrito Antiguo
  { w: GRAND + 1.1, pts: [[0, AZ - AR + 0.5], [0, AXIS - RINGS[4] - 14]] }, // la escalinata mayor
  ...[WALL.gates[0], WALL.gates[2]].map((x) => ({ w: 1.5, pts: [[x, SHORE - 1.4], [x, WALL.z(x) - 4], [x * 0.62, -17.5]] })),
  { w: 1.5, pts: [[-66, 24.6], [-27, 26.5], [0, 27], [25, 26.5], [66, 24.6]] }, // la que cruza el campo
  { w: 1.1, pts: Array.from({ length: 31 }, (_, i) => lerp(-58, 58, i / 30)).map((x) => [x, WALL.z(x) - 3.4]) }, // la ronda, por dentro de la muralla
  ...LANES.map((r, i) => ({ w: i ? 0.95 : 1.35, k: 0, pts: around(r) })),
  ...SPOKES.map((a) => ({ w: 0.95, k: 0, pts: [[AX + sin(a) * 22, AZ + cos(a) * 22], [AX + sin(a) * 62, AZ + cos(a) * 62]] })),
  ...[1, 2, 3, 4].map((k) => ({ w: 1, k, pts: street(k, -52, 52) })),
  // de cada calle a la boca de la rampa, y de su rellano a la calle de arriba
  ...RINGS.flatMap((R, i) => {
    const s = RAMP.side(i), foot = onArc(R - RAMP.w / 2, s * (RAMP.from - 0.6)), head = [onArc(R - RAMP.w / 2, s * (RAMP.end - 1.4)), onArc(R + 5.1, s * (RAMP.end - 1.4))];
    return [{ w: 1.1, k: i, pts: [i ? onArc(RINGS[i - 1] + 4.6, s * 6.5) : [s * 5.5, AZ - 24], foot] }, { w: 1.2, pts: head }];
  }),
];
const boxes = ROADS.map(({ pts, w, k = -1 }) => pts.slice(1).map((b, i) => {
  const a = pts[i];
  return [min(a[0], b[0]) - 6, max(a[0], b[0]) + 6, min(a[1], b[1]) - 6, max(a[1], b[1]) + 6, a, b, w, k];
})).flat();
const cells = new Map(), key = (x, z) => floor(x / 6) * 4096 + floor(z / 6);
for (const q of boxes) for (let x = q[0]; x <= q[1] + 6; x += 6) for (let z = q[2]; z <= q[3] + 6; z += 6) cells.get(key(x, z))?.push(q) ?? cells.set(key(x, z), [q]);
/** Cuánto falta para llegar al borde del camino más cercano (negativo: adentro; lejos, 5). */
export function roadGap(x, z) {
  let d = 5;
  const here = terraceAt(x, z);
  for (const [x0, x1, z0, z1, a, b, w, k] of cells.get(key(x, z)) ?? []) {
    if ((k >= 0 && k !== here) || x < x0 || x > x1 || z < z0 || z > z1) continue;
    const ux = b[0] - a[0], uz = b[1] - a[1], t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1));
    d = min(d, hypot(a[0] + ux * t - x, a[1] + uz * t - z) - w);
  }
  return d;
}

/** Si un punto cae sobre una rampa o su rellano. */
export function onRamp(x, z, gap = 0) {
  const { rho, u } = polar(x, z);
  return RINGS.some((R, i) => rho > R - RAMP.w - gap && rho < R + 0.05 && u * RAMP.side(i) > RAMP.from - gap && u * RAMP.side(i) < RAMP.end + gap);
}

/* Las rutas de los que caminan: `[x, y, z]`, con un punto cada medio metro. */
export const STEP = 0.5;
export function trace(pts) {
  const out = [];
  let left = 0;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]], l = hypot(b[0] - a[0], b[2] - a[2]);
    for (; left < l; left += STEP) out.push(a.map((v, k) => lerp(v, b[k], left / l)));
    left -= l;
  }
  // las esquinas se redondean
  return out.map((p, i) => {
    const w = min(3, i, out.length - 1 - i), near = out.slice(i - w, i + w + 1);
    return [near.reduce((s, q) => s + q[0], 0) / near.length, p[1], near.reduce((s, q) => s + q[2], 0) / near.length];
  });
}
const flat = (y, list) => list.map(([x, z]) => [x, y, z]);
export const ROUTES = (() => {
  const G = LEVELS[0], climb = flat(G, [[0, SHORE - 4], [0, AZ + 23], ...around(22.6, 0, PI * 0.93, 30), [5.5, AZ - 24]]);
  RINGS.forEach((R, i) => {
    const s = RAMP.side(i), y0 = LEVELS[i], y1 = LEVELS[i + 1], r = R - RAMP.w / 2;
    for (let q = 0; q <= 24; q++) climb.push(((u, y) => [onArc(r, s * u)[0], y, onArc(r, s * u)[1]])(lerp(RAMP.from - 0.4, RAMP.to, q / 24), lerp(y0, y1, max(0, q - 0.3) / 23.7)));
    climb.push(...flat(y1, [onArc(r, s * (RAMP.end - 1.4)), onArc(R + 4.2, s * (RAMP.end - 1.4))]));
    if (i < 4) climb.push(...flat(y1, street(i + 1, s * 38.4, -s * 6.4)));
    else climb.push(...flat(y1, [onArc(R + 3, s * 30), onArc(R + 3, s * 8), [0, AXIS - R - 2.6]]));
  });
  return [
    trace(climb),
    ...[1, 2, 3, 4].map((k) => trace(flat(LEVELS[k], street(k, -limit(AXIS - RINGS[k - 1], -1) * 0.93, limit(AXIS - RINGS[k - 1], 1) * 0.93)))),
    trace(flat(G, around(32.2, -1.7, 1.7, 40))),
    trace(flat(G, around(22.6, -PI, PI, 60))),
    trace(flat(G, [[-54, 25], [-27, 26.5], [0, 27], [25, 26.5], [54, 25]])),
    ...[WALL.gates[0], WALL.gates[2]].map((x) => trace(flat(G, [[x, SHORE - 7], [x, WALL.z(x) - 4], [x * 0.64, -18]]))),
  ];
})();

/* ---------- la montaña y la costa ---------- */

const noise = makeNoise3('thaylen-montaña');
/* La altura de la ciudad contra la roca, de cada lado: antes de cada muro ya va por la de arriba. */
const EDGES = [-1, 1].map((s) => {
  const table = [[60, LEVELS[0]]];
  RINGS.forEach((R, i) => {
    let z = AXIS;
    while (z > BACK && hypot(limit(z, s), z - AXIS) < R) z -= 0.25;
    table.push([z + 3.5, LEVELS[i]], [z + 0.6, LEVELS[i + 1]]);
  });
  return [...table, [-400, LEVELS[TOP]]];
});
/* La costa norte (x del borde del acantilado) y la del frente (z, según x). */
const NORTH = [[60, -76], [44, -84], [31, -96], [18, -99], [4, -86], [-12, -79], [-28, -87], [-44, -106], [-58, -110], [-74, -93], [-90, -81], [-108, -87], [-126, -97], [-142, -90], [-156, -84], [-172, -104], [-190, -132], [-210, -142], [-230, -120], [-250, -112], [-275, -138], [-305, -168], [-340, -150], [-380, -128], [-430, -150], [-480, -120], [-530, -40], [-560, 80]];
const FRONT = [[-61, SHORE + 2], [-66, SHORE + 6], [-74, SHORE + 7], [-84, SHORE - 1], [-96, 34], [-120, 24]];
const SOUTH = [[61, SHORE + 2], [68, 54], [78, 66], [88, 67], [98, 52], [110, 38], [122, 41], [134, 60], [147, 80], [160, 86], [174, 72], [188, 44], [206, 30], [228, 46], [250, 66], [275, 50], [305, 10], [340, 4], [375, -30], [420, -60], [470, -150], [520, -300], [560, -480]];
/* Los peñones sueltos: [x, z, radio, alto]. */
const ISLETS = [[-116, 38, 8.5, 9], [-128, 27, 5.5, 5], [-134, -34, 11, 17], [-121, -20, 5, 7], [-124, -152, 8, 13], [-178, -86, 17, 22], [186, 88, 12, 15], [201, 76, 6.5, 7], [116, 62, 4.6, 6], [240, 96, 16, 13]];
const shoreZ = (x) => {
  if (abs(x) <= 61) return SHORE;
  const T = x < 0 ? FRONT : SOUTH, a = abs(x);
  for (let i = 1; i < T.length; i++) if (a <= abs(T[i][0])) return lerp(T[i - 1][1], T[i][1], soft(abs(T[i - 1][0]), abs(T[i][0]), a));
  return T.at(-1)[1];
};

/** Qué tan adentro de la roca está un punto (negativo: la ciudad o el mar) y desde qué altura arranca. */
export function rockAt(x, z) {
  const s = x < 0 ? -1 : 1, city = max((abs(x) - limit(z, s) - 0.6) * 0.95, BACK - z);
  // cabos y caletas: la costa se tuerce a lo grande y también de a poco, salvo contra la ciudad
  const wild = soft(66, 88, abs(x)), wave = wild && (fbm(noise, x / 44 + 9, 1, z / 44, 3) - 0.5) * 46 + (fbm(noise, x / 12, 6, z / 12, 2) - 0.5) * 11;
  let sea = min(shoreZ(x) - z, x - along(NORTH, z), z + 548) + wave * wild;
  if (x > -72 && x < 66) sea = max(sea, min(x + 73, shoreZ(x) - z));
  for (const [a, b, R, h] of ISLETS) {
    const far = hypot(x - a, z - b);
    if (far < R * 1.7) sea = max(sea, (R - far) + (fbm(noise, x / 6 + 70, h, z / 6, 2) - 0.5) * R * 0.9);
  }
  const wc = 1 / max(0.3, city), ws = 1 / max(0.3, sea), y = along(EDGES[s < 0 ? 0 : 1], z);
  return { d: min(city, sea), base: (y * wc - 6 * ws) / (wc + ws), city, sea };
}

const RIDGE = [[50, 5], [30, 7.5], [0, 11], [-40, 16], [-80, 23], [-112, 30], [-140, 35], [-165, 46], [-200, 66]];
/** La altura de la roca: acantilados al norte, estribaciones al sur y la sierra atrás. */
export function mountain(x, z) {
  const { d, base, city, sea } = rockAt(x, z), s = x < 0 ? -1 : 1;
  const hug = z > WALL.z(61) + 2 || city > 40 ? -99 : along(EDGES[s < 0 ? 0 : 1], z) + min(3.4, (city + 0.4) * 3);
  if (d <= 0) return max(base - 5 + max(-6, d), city > -0.6 && d > -1 ? hug : -99);
  const ridge = 1 - abs(fbm(noise, x / 78 + 7, 0, z / 78 + 3, 4) - 0.5) * 3.4, bump = fbm(noise, x / 22, 5, z / 22, 3) - 0.5;
  const north = along(RIDGE, z) + bump * 9, behind = 32 + 0.86 * max(0, BACK + 6 - z) + (ridge - 0.45) * 66 + bump * 18;
  const south = 9 + 0.78 * max(0, abs(x) - 61) + 0.3 * max(0, 34 - z) + (ridge - 0.45) * 36 * soft(66, 120, x) + bump * 14;
  let top = x < 0 ? lerp(north, behind, soft(-150, -205, z) * soft(-150, -40, x + max(0, BACK - z) * 0.4)) : max(south, lerp(0, behind, soft(-130, -165, z)));
  if (z < BACK && abs(x) < 70) top = lerp(top, behind, 1 - soft(40, 70, abs(x)));
  top = min(top, 128 + (ridge - 0.4) * 50) * (1 - 0.35 * soft(160, 480, abs(x)));
  // hacia el mar la isla baja: una barranca, alta o casi playa según el lugar, y de ahí para arriba en ladera
  const bluff = max(2.5 + 25 * soft(0.38, 0.66, fbm(noise, x / 52 + 3, 8, z / 52, 2)), x < 0 ? north * soft(-215, -160, z) * soft(-128, -100, x) : 0);
  top = min(top, bluff + (0.42 + 0.9 * soft(0.34, 0.66, fbm(noise, x / 36 + 20, 8, z / 36, 2))) * max(0, sea - 6) + bump * 6);
  for (const [a, b, R, h] of ISLETS) if (hypot(x - a, z - b) < R * 1.7) top = h * (0.75 + bump);
  const seat = hypot(x - GATE.x, z - GATE.z), flatten = 1 - soft(GATE.r + 1.2, GATE.r + 6, seat);
  top = lerp(top, GATE.y - 0.9, flatten);
  const pass = x > GATE.x && x < -40 ? 1 - soft(2.4, 6, abs(z - GATE.z)) : 0; // el paso de la Puerta al Distrito Real
  if (pass) top = min(top, lerp(top, 28.6, pass));
  top = max(top, base + (pass || flatten ? 0 : 3.4));
  const rough = d + (fbm(noise, x / 11 + 30, 2, z / 11, 3) - 0.5) * 7 * soft(0, 5, d) * (1 - flatten), q = max(0, rough) / 3.2 + noise(x / 16, 9, z / 16) * 0.8 * soft(0, 3, d), step = floor(q), climb = (step + soft(0, 0.6, q - step)) / 3;
  const rise = 0.86 * clamp(climb) + 0.14 * soft(5, 40, d);
  const y = lerp(base - 1, top, max(rise, flatten * soft(0, 4, d))) + (noise(x / 4.2, 3, z / 4.2) - 0.5) * 1.7 * soft(1, 6, d) * (1 - flatten);
  const out = max(y, pass ? min(hug, 29.4) : hug);
  return out < 0.4 ? out * 3 - 0.8 : out; // corta el agua con pendiente: nada queda a ras del mar
}

/* ---------- el Distrito Antiguo ---------- */

/**
 * Su planta es una estrella de cuatro puntas: cuatro avenidas que se afinan
 * hacia afuera, una plaza en rombo en el medio y otra redonda en cada diagonal.
 * Cuánto falta para llegar a lo abierto (negativo: ya se está en una calle o una plaza).
 */
export function starGap(x, z) {
  const a = abs(x - AX), b = abs(z - AZ), star = ((a ** 0.62 + b ** 0.62) ** (1 / 0.62) - 15) * 0.5;
  return min(star, min(a, b) - 1.25, hypot(a - 10.1, b - 10.1) - 2.9, 17.2 - hypot(a, b));
}
/** Las plazas redondas de las diagonales. */
export const ROUNDS = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [AX + a * 10.1, AZ + b * 10.1]);

/** Qué hay en un punto, para saber si algo entra ahí: la terraza (1 a 5), el Bajo, el Antiguo, el campo, o nada. */
export function areaAt(x, z) {
  if (abs(x) > limit(z, x < 0 ? -1 : 1) - 0.5 || z < BACK + 0.5) return null;
  const k = terraceAt(x, z);
  if (k) return hypot(x, z - AXIS) - RINGS[k - 1] > 0.55 ? k : null;
  const r = hypot(x - AX, z - AZ);
  if (r < AR - 1) return 'antiguo';
  if (r < AR + 1.4) return null;
  const w = WALL.z(x);
  return z < w - 2.1 ? 'bajo' : z > w + 3 && z < SHORE - 7.6 ? 'campo' : null;
}
export const gapAt = (x, z) => (hypot(x - AX, z - AZ) < AR ? starGap(x, z) : roadGap(x, z));
export const heightOf = (area) => (area === 'antiguo' ? ANCIENT.y : typeof area === 'number' ? LEVELS[area] : LEVELS[0]);
