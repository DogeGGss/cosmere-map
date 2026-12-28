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

const BOW = Z.map((_, k) => bow(k)), HALF = Z.map((_, k) => halfWidth(k)); // se piden decenas de miles de veces
/** El borde de adelante de una terraza entera. */
const edge = (k, x) => Z[k] + BOW[k] * min(1.4, (x / HALF[k]) ** 2) + 0.7 * sin(x * 0.11 + k * 0.25);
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
  while (k < TOP && z < Z[k + 1] - 0.71) k++; // hasta acá seguro que llega; de ahí en más, borde por borde
  while (k < TOP && z <= edge(k + 1, x)) k++;
  return k;
}

/* ---------- la Ralinsa ---------- */

export const ROAD_W = 2.6;
/** Hasta dónde se abre la ciudad para que pase: el camino y sus muros. */
export const ROAD_CUT = ROAD_W / 2 + 0.13;
/** Cada cuánto hay un punto del camino. */
export const ROAD_STEP = 0.5;
export const ROAD = (() => {
  const legs = 7, R = 2.3, h = R / 4; // radio de las curvas, en metros y en terrazas
  const reach = (k) => 0.68 * halfWidth(k);
  // cada tramo sube según su largo: así la cuesta es pareja
  let ks = Array.from({ length: legs + 1 }, (_, i) => (i / legs) * TOP);
  const xs = () => ks.map((k, i) => (i === 0 ? 3 : i === legs ? 0 : reach(k) * (i % 2 ? 1 : -1)));
  for (let n = 0; n < 8; n++) {
    const x = xs(), len = x.slice(1).map((v, i) => abs(v - x[i]) + (i === legs - 1 ? 16 : 7)), sum = len.reduce((a, b) => a + b);
    ks = [0];
    len.forEach((l) => ks.push(ks.at(-1) + (l / sum) * TOP));
  }
  const x = xs(), way = [[x[0], 0.12]];
  const arc = (cx, ck, s, from, to) => {
    for (let i = 0; i <= 14; i++) {
      const a = lerp(from, to, i / 14);
      way.push([cx + s * R * Math.cos(a), ck + h * sin(a)]);
    }
  };
  for (let i = 1; i < legs; i++) arc(x[i] - Math.sign(x[i]) * R, ks[i], Math.sign(x[i]), -Math.PI / 2, Math.PI / 2);
  // la última curva encara la explanada
  const s = Math.sign(x[legs - 1]), last = TOP - 0.3 - h;
  arc(s * R, last, -s, -Math.PI / 2, 0);
  // de (lugar a lo ancho, terraza) a metros, con un punto cada medio metro
  const raw = [];
  for (let i = 1; i < way.length; i++) {
    const n = max(1, Math.ceil(abs(way[i][0] - way[i - 1][0])));
    for (let j = 0; j < n; j++) {
      const px = lerp(way[i - 1][0], way[i][0], j / n), k = lerp(way[i - 1][1], way[i][1], j / n);
      raw.push([px, front(k, px)]);
    }
  }
  const door = front(TOP, 0);
  raw.push([0, front(way.at(-1)[1], 0)], [0, door - 5]);
  const path = [];
  let left = 0;
  for (let i = 1; i < raw.length; i++) {
    const [a, b] = [raw[i - 1], raw[i]], l = hypot(b[0] - a[0], b[1] - a[1]);
    for (; left < l; left += ROAD_STEP) path.push([lerp(a[0], b[0], left / l), 0, lerp(a[1], b[1], left / l)]);
    left -= l;
  }
  // la cuesta, pareja del muelle a la explanada
  const from = 3, to = path.findIndex((p) => p[0] ** 2 < 0.01 && p[2] < door + 0.6);
  const climb = path.map((_, i) => lerp(Y[0], Y[TOP], clamp((i - from) / (to - from))) + 0.02);
  return path.map((p, i) => {
    const w = min(4, i, path.length - 1 - i), near = climb.slice(i - w, i + w + 1);
    return [p[0], near.reduce((a, b) => a + b) / near.length, p[2]];
  });
})();
/** Hacia dónde va el camino en cada punto: [x, z]. */
export const ROAD_DIR = ROAD.map((p, i) => {
  const a = ROAD[max(0, i - 1)], b = ROAD[min(ROAD.length - 1, i + 1)], d = hypot(b[0] - a[0], b[2] - a[2]) || 1;
  return [(b[0] - a[0]) / d, (b[2] - a[2]) / d];
});

const cells = new Map(), key = (x, z) => floor(x / 4) * 4096 + floor(z / 4);
ROAD.forEach((p, i) => {
  if (!i) return;
  const seen = new Set();
  for (const dx of [-5, -2.5, 0, 2.5, 5]) for (const dz of [-5, -2.5, 0, 2.5, 5]) seen.add(key(p[0] + dx, p[2] + dz));
  for (const id of seen) cells.get(id)?.push(i) ?? cells.set(id, [i]);
});
/** La Ralinsa más cercana: a qué distancia y a qué altura pasa (hasta 4 de distancia; más lejos, 9). */
export function roadNear(x, z) {
  const list = cells.get(key(x, z));
  if (!list) return { d: 9, y: 0 };
  let d = 81, y = 0;
  for (const i of list) {
    const a = ROAD[i - 1], b = ROAD[i], ux = b[0] - a[0], uz = b[2] - a[2];
    let t = ((x - a[0]) * ux + (z - a[2]) * uz) / (ux * ux + uz * uz);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = a[0] + ux * t - x, pz = a[2] + uz * t - z, q = px * px + pz * pz;
    if (q < d) {
      d = q;
      y = a[1] + (b[1] - a[1]) * t;
    }
  }
  d = Math.sqrt(d);
  // en las dos puntas el camino termina recto
  for (let s = -1; s < 2; s += 2) {
    const i = s < 0 ? 0 : ROAD.length - 1, dx = x - ROAD[i][0], dz = z - ROAD[i][2];
    if (dx * dx + dz * dz > 9) continue;
    const past = (dx * ROAD_DIR[i][0] + dz * ROAD_DIR[i][1]) * s;
    if (past > -1) d = max(d, ROAD_CUT + past);
  }
  return { d, y };
}

/** La altura del piso: la de la terraza o, en la Ralinsa, la del camino. */
export function floorAt(x, z, k = terraceAt(x, z)) {
  const near = roadNear(x, z);
  return near.d < ROAD_CUT ? near.y : Y[k];
}

/* Las escalinatas que suben derecho,
 de terraza en terraza: en qué parte del ancho está cada una. */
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
  // junto a la ciudad la roca sube enseguida: ninguna terraza termina en el aire
  const hug = hypot(x, z) > 160 || z > 4 ? -99 : base + min(5, (d + 0.4) * 4);
  if (d <= 0) return max(base - 5 + max(-6, d), hug);
  const far = soft(110, 330, hypot(x, z + 40)), ridge = 1 - abs(fbm(noise, x / 88 + 7, 0, z / 88 + 3, 4) - 0.5) * 3.4;
  // los cabos bajan hacia el mar; al lado de la ciudad los peñascos la pasan de largo
  let top = 25 + 0.72 * max(0, 14 - z) + (ridge - 0.45) * (30 + 26 * far) + (fbm(noise, x / 24, 5, z / 24, 3) - 0.5) * 24;
  top = min(top, 134 + (ridge - 0.4) * 52) * (1 - 0.4 * soft(120, 420, abs(x))); // hacia los lados la sierra baja
  const flat = 1 - soft(5, 15, hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z)); // el asiento del faro
  top = max(lerp(top, 27, flat), base + 6);
  // el paredón: tramos casi a plomo y, entre uno y otro, una cornisa
  const rough = d + (fbm(noise, x / 11 + 30, 2, z / 11, 3) - 0.5) * 7 * soft(0, 5, d), q = max(0, rough) / 3.4 + noise(x / 16, 9, z / 16) * 0.8 * soft(0, 3, d), step = floor(q), climb = (step + soft(0, 0.6, q - step)) / 4;
  const rise = 0.84 * clamp(climb) + 0.16 * soft(6, 46, d);
  const y = lerp(base - 1, top, rise) + (noise(x / 4.2, 3, z / 4.2) - 0.5) * 1.8 * soft(1, 6, d);
  return max(y, hug);
}

