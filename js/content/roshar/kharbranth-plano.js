/**
 * La planta de Kharbranth para el modelo 3D: una grieta en la montaña, ancha en
 * el puerto y angosta arriba, con la ciudad en terrazas y la Ralinsa subiendo en
 * zigzag de los muelles al Cónclave. El mar está hacia +z y la montaña hacia -z.
 *
 * Un lugar de la ciudad se nombra por su terraza: `k` entero es el borde de
 * adelante de la terraza k, y k + 0.5, el medio.
 */
import { rng, makeNoise3, fbm } from '../../art/random.js';

const { abs, min, max, floor, sin, hypot } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const soft = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export const TERRACES = 26;
export const TOP = TERRACES + 1; // la explanada del Cónclave
export const QUAY = { y: 1.4, front: 7 };
const r = rng('kh-plano');

/* Cada terraza: dónde empieza (en el eje), a qué altura está y cuánto mide de ancho. */
const Z = [2], Y = [QUAY.y];
for (let k = 1; k <= TOP; k++) {
  Z[k] = Z[k - 1] - (k === 1 ? 4 : 4 + (r() - 0.5) * 0.7);
  Y[k] = Y[k - 1] + 2.7 + (r() - 0.5) * 0.6;
}
export const levelOf = (k) => Y[k];
export const BACK = Z[TOP] - 21; // el paredón detrás del Cónclave
export const halfWidth = (k) => 18 + 46 * clamp((TOP - k) / TOP) ** 0.85;
/** Hasta dónde llega de cada lado (`s`: -1 o 1): la roca se mete y se abre, distinta en cada costado. */
export const limit = (k, s) => halfWidth(k) * (s < 0 ? 1 + 0.1 * sin(k * 0.62 + 0.6) + 0.055 * sin(k * 1.7) : 1 + 0.11 * sin(k * 0.47 + 3.4) + 0.05 * sin(k * 1.45 + 1));
const bow = (k) => 12 * soft(0, 15, k) - 6 * soft(15, TOP, k); // los costados se adelantan, como en un anfiteatro

/** El borde de adelante de una terraza entera. */
const edge = (k, x) => Z[k] + bow(k) * min(1.4, (x / halfWidth(k)) ** 2) + 0.7 * sin(x * 0.11 + k * 0.25);
/** Lo mismo para cualquier punto entre dos terrazas. */
export function front(k, x) {
  const i = clamp(floor(k), 0, TOP - 1);
  return lerp(edge(i, x), edge(i + 1, x), k - i);
}
const mid = (k) => (k <= 0 ? Y[0] : k >= TOP ? Y[TOP] : (Y[k - 1] + Y[k]) / 2);
/** La altura de la ladera, sin escalones. */
export const slope = (k) => lerp(mid(floor(k)), mid(floor(k) + 1), k - floor(k));

/** En qué terraza cae un punto (0: el muelle). */
export function terraceAt(x, z) {
  let k = 0;
  while (k < TOP && z <= edge(k + 1, x)) k++;
  return k;
}

/* ---------- la Ralinsa ---------- */

export const ROAD_W = 2.5;
export const ROAD = (() => {
  const legs = 9, reach = (k) => 0.62 * halfWidth(k);
  // cada tramo sube según su largo: así la cuesta es pareja
  let ks = Array.from({ length: legs + 1 }, (_, i) => (i / legs) * TOP);
  const xs = () => ks.map((k, i) => (i === 0 ? 3 : i === legs ? 0 : reach(k) * (i % 2 ? 1 : -1)));
  for (let n = 0; n < 8; n++) {
    const x = xs(), len = x.slice(1).map((v, i) => abs(v - x[i]) + 5), sum = len.reduce((a, b) => a + b);
    ks = [0];
    len.forEach((l) => ks.push(ks.at(-1) + (l / sum) * TOP));
  }
  const x = xs(), raw = [];
  for (let i = 0; i < legs; i++) {
    const n = Math.round(abs(x[i + 1] - x[i]) / 0.4);
    for (let j = 0; j < n; j++) raw.push([lerp(x[i], x[i + 1], j / n), lerp(ks[i], ks[i + 1], j / n)]);
  }
  raw.push([x[legs], TOP]);
  // las curvas, redondeadas
  const pts = [];
  for (let i = 0; i < raw.length; i += 2) {
    const w = min(6, i, raw.length - 1 - i);
    let a = 0, b = 0;
    for (let j = -w; j <= w; j++) {
      a += raw[i + j][0];
      b += raw[i + j][1];
    }
    pts.push([a / (2 * w + 1), b / (2 * w + 1)]);
  }
  const path = pts.map(([px, k]) => [px, slope(k), front(k, px)]), end = path.at(-1);
  for (let i = 1; i <= 7; i++) path.push([end[0], Y[TOP], end[2] - i * 0.8]); // entra en la explanada
  return path.map((p, i) => [p[0], path.slice(max(0, i - 4), i + 5).reduce((s, q) => s + q[1], 0) / (min(path.length, i + 5) - max(0, i - 4)), p[2]]);
})();

const cells = new Map(), key = (x, z) => `${floor(x / 4)},${floor(z / 4)}`;
ROAD.forEach((p) => {
  for (const dx of [-4, 0, 4]) for (const dz of [-4, 0, 4]) {
    const id = key(p[0] + dx, p[2] + dz);
    cells.set(id, [...(cells.get(id) ?? []), p]);
  }
});
/** La Ralinsa más cercana: a qué distancia y a qué altura pasa (hasta 4 de distancia; más lejos, Infinity). */
export function roadNear(x, z) {
  let d = Infinity, y = 0;
  for (const p of cells.get(key(x, z)) ?? []) {
    const q = hypot(p[0] - x, p[2] - z);
    if (q < d) [d, y] = [q, p[1]];
  }
  return { d, y };
}

/** La altura del piso de la ciudad: la terraza, cortada donde pasa la Ralinsa. */
export function floorAt(x, z, k = terraceAt(x, z)) {
  const near = roadNear(x, z), w = 1 - soft(ROAD_W / 2 + 0.6, ROAD_W / 2 + 1.6, near.d);
  return w > 0 ? lerp(Y[k], near.y - 0.12 - 0.3 * soft(0.1, 0.7, abs(Y[k] - near.y)), w) : Y[k];
}

/* Las escalinatas que suben derecho, de terraza en terraza: en qué parte del ancho está cada una. */
export const STAIRS = [-0.72, -0.4, 0.06, 0.38, 0.7];
export const stairX = (i, k) => (STAIRS[i] + 0.035 * sin(k * 0.5 + i * 2)) * halfWidth(k);

/* ---------- la montaña ---------- */

const noise = makeNoise3('kh-montaña');
/* Hasta dónde llega la ciudad de cada lado, según la profundidad: [z, x, altura]. */
const SIDES = [-1, 1].map((s) => Array.from({ length: TOP + 1 }, (_, k) => [edge(k, s * limit(k, s)), limit(k, s), Y[k]]));
function side(z, x) {
  const SIDE = SIDES[x < 0 ? 0 : 1];
  if (z >= SIDE[0][0]) return SIDE[0];
  for (let i = 1; i < SIDE.length; i++) if (z >= SIDE[i][0]) {
    const [a, b] = [SIDE[i - 1], SIDE[i]], t = (z - a[0]) / (b[0] - a[0]);
    return [z, lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  }
  return SIDE.at(-1);
}
/* La costa: dos cabos que abrazan la bahía. */
const COAST = [[60, 2], [68, 10], [80, 30], [96, 46], [116, 44], [140, 26], [200, 14], [320, 24], [900, 0]];
function coast(x) {
  const a = abs(x) * (x < 0 ? 0.94 : 1);
  for (let i = 1; i < COAST.length; i++) if (a <= COAST[i][0]) return lerp(COAST[i - 1][1], COAST[i][1], soft(COAST[i - 1][0], COAST[i][0], max(a, COAST[0][0]))) + (x < 0 ? 5 * soft(80, 100, a) : 0);
  return 0;
}

export const LIGHTHOUSE = { x: 101, z: 27 };

/** Qué tan adentro de la roca está un punto (negativo: la ciudad o el mar) y desde qué altura arranca el paredón. */
export function rockAt(x, z) {
  const [, half, y] = side(z, x), a = abs(x);
  const city = max((a - half - 0.6) * 0.92, BACK - z), sea = coast(x) - z;
  const wc = 1 / max(0.3, city), ws = 1 / max(0.3, sea);
  return { d: min(city, sea), base: (y * wc - 6 * ws) / (wc + ws) };
}

/** La altura de la montaña: paredones con cornisas y, arriba, lomas que suben hacia el fondo. */
export function mountain(x, z) {
  const { d, base } = rockAt(x, z);
  if (d <= 0) return base - 5 + max(-6, d);
  const far = soft(110, 330, hypot(x, z + 40)), ridge = 1 - abs(fbm(noise, x / 88 + 7, 0, z / 88 + 3, 4) - 0.5) * 3.4;
  // los cabos bajan hacia el mar; al lado de la ciudad los peñascos la pasan de largo
  let top = 25 + 0.72 * max(0, 14 - z) + (ridge - 0.45) * (30 + 26 * far) + (fbm(noise, x / 24, 5, z / 24, 3) - 0.5) * 24;
  top = min(top, 134 + (ridge - 0.4) * 52) * (1 - 0.4 * soft(120, 420, abs(x))); // hacia los lados la sierra baja
  const flat = 1 - soft(5, 15, hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z)); // el asiento del faro
  top = max(lerp(top, 27, flat), base + 6);
  // el paredón: tramos casi a plomo y, entre uno y otro, una cornisa
  const rough = d + (fbm(noise, x / 11 + 30, 2, z / 11, 3) - 0.5) * 7 * soft(0, 5, d), q = max(0, rough) / 3.4 + noise(x / 16, 9, z / 16) * 0.8 * soft(0, 3, d), step = floor(q), climb = (step + soft(0, 0.6, q - step)) / 4;
  const rise = 0.84 * clamp(climb) + 0.16 * soft(6, 46, d);
  return lerp(base - 1, top, rise) + (noise(x / 4.2, 3, z / 4.2) - 0.5) * 1.8 * soft(1, 6, d);
}

