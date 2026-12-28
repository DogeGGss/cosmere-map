/**
 * Las laderas que abrazan a Kharbranth: peñascos que salen del paredón, piedras
 * sueltas en las cornisas, farallones en la costa, y dónde crece cada cosa. Todo
 * nace de un triángulo de la montaña, así que nada queda en el aire.
 */
import { LITE } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';
import { LIGHTHOUSE, rockAt, mountain } from '../kharbranth-plano.js';

const { sin, cos, PI, abs, min, max, floor, hypot, sqrt } = Math;
const TAU = PI * 2;

/** Una piedra de capas: cada una un poco corrida y de otro tamaño, con el canto roto. */
function layered(THREE, seed, { layers = 5, sides = 9 } = {}) {
  const r = rng(seed), pos = [], turn = r() * TAU, ring = [];
  const wide = Array.from({ length: sides }, () => 0.78 + r() * 0.34);
  const tri = (...p) => p.forEach((q) => pos.push(...q));
  const outline = (y, k, dx, dz) => wide.map((w, i) => {
    const a = turn + (i / sides) * TAU, q = w * k * (0.93 + r() * 0.14);
    return [cos(a) * q + dx, y + (r() - 0.5) * 0.05, sin(a) * q + dz];
  });
  let y = -0.55, dx = 0, dz = 0;
  for (let i = 0; i < layers; i++) {
    const t = i / layers, h = (1.15 / layers) * (0.7 + r() * 0.6), k = sqrt(1 - (t - 0.3) ** 2 * 1.25) + (r() - 0.5) * 0.2;
    dx += (r() - 0.5) * 0.14;
    dz += (r() - 0.5) * 0.14;
    ring.push(outline(y, k * 0.97, dx, dz), outline(y + h * 0.82, k, dx, dz), outline(y + h, k * 0.9, dx, dz));
    y += h;
  }
  for (let i = 1; i < ring.length; i++) for (let j = 0; j < sides; j++) {
    const k = (j + 1) % sides, [a, b, c, d] = [ring[i - 1][j], ring[i - 1][k], ring[i][j], ring[i][k]];
    tri(a, c, b);
    tri(b, c, d);
  }
  const lid = ring.at(-1), mid = [dx, y + 0.02, dz];
  for (let j = 0; j < sides; j++) tri(lid[j], mid, lid[(j + 1) % sides]);
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Un farallón: una columna gastada por el mar, con vetas, cintura y la punta torcida. */
function stack(THREE, seed, noise) {
  const r = rng(seed), H = LITE ? 14 : 26, N = LITE ? 12 : 20, pos = [], idx = [], o = r() * 50, bx = (r() - 0.5) * 0.7, bz = (r() - 0.5) * 0.7;
  for (let i = 0; i <= H; i++) {
    const t = i / H, y = -0.55 + t * 1.1, bed = t * 9 + noise(t * 3 + o, 2, 0) * 2, f = bed - floor(bed);
    const k = (1.08 - t * 0.62 - 0.16 * sin(min(1, t * 2.6) * PI)) * sqrt(max(0.02, 1 - max(0, (t - 0.93) / 0.07) ** 2)) * (0.93 + (f < 0.75 ? f * 0.16 : (1 - f) * 0.48));
    for (let j = 0; j < N; j++) {
      const a = (j / N) * TAU, q = k * (0.4 + noise(cos(a) * 1.5 + o, t * 1.8, sin(a) * 1.5) * 0.75 + noise(cos(a) * 3.4 + o, t * 5, sin(a) * 3.4) * 0.5);
      pos.push(cos(a) * q + bx * t * t, y, sin(a) * q + bz * t * t);
      if (i < H) idx.push(i * N + j, (i + 1) * N + j, i * N + ((j + 1) % N), i * N + ((j + 1) % N), (i + 1) * N + j, (i + 1) * N + ((j + 1) % N));
    }
  }
  pos.push(bx, 0.56, bz);
  for (let j = 0; j < N; j++) idx.push(H * N + j, (H + 1) * N, H * N + ((j + 1) % N));
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Los paredones de verdad: parte las aristas largas de las caras empinadas y
 * corre cada punto para afuera o para adentro, con capas que sobresalen, grietas
 * y contrafuertes. Donde empieza la ciudad no se mueve nada.
 */
export function carve(slopes, noise, { rockAt: rockAt_ = rockAt, box: [x0, x1, z0, z1] = [-135, 135, -150, 1e6] } = {}) {
  let { pos, idx } = slopes;
  const nor = new Float64Array(pos.length), STEP = LITE ? 4.4 : 2.1;
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], e = [0, 1, 2].map((q) => pos[b + q] - pos[a + q]), f = [0, 1, 2].map((q) => pos[c + q] - pos[a + q]);
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    for (const v of [a, b, c]) for (let q = 0; q < 3; q++) nor[v + q] += n[q];
  }
  const dir = [];
  for (let i = 0; i < nor.length; i += 3) {
    const s = nor[i + 1] < 0 ? -1 : 1, l = hypot(nor[i], nor[i + 1], nor[i + 2]) || 1;
    dir.push((nor[i] / l) * s, (nor[i + 1] / l) * s, (nor[i + 2] / l) * s);
  }
  pos = pos.slice();
  const near = (a) => pos[a * 3] > x0 && pos[a * 3] < x1 && pos[a * 3 + 2] > z0 && pos[a * 3 + 2] < z1;
  const cut = (a, b) => abs(pos[a * 3 + 1] - pos[b * 3 + 1]) > STEP && near(a) && near(b);
  for (let pass = 0; pass < 5; pass++) {
    const mids = new Map(), next = [];
    const mid = (a, b) => {
      if (!cut(a, b)) return -1;
      const key = a < b ? a * 1e7 + b : b * 1e7 + a;
      let m = mids.get(key);
      if (m === undefined) {
        mids.set(key, (m = pos.length / 3));
        for (const list of [pos, dir]) for (let q = 0; q < 3; q++) list.push((list[a * 3 + q] + list[b * 3 + q]) / 2);
      }
      return m;
    };
    for (let t = 0; t < idx.length; t += 3) {
      let [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]], [p, q, s] = [mid(a, b), mid(b, c), mid(c, a)];
      const n = (p >= 0) + (q >= 0) + (s >= 0);
      if (!n) next.push(a, b, c);
      else if (n === 3) next.push(a, p, s, p, b, q, s, q, c, p, q, s);
      else {
        // se gira hasta que la arista entera (o la partida, si es una sola) quede en ca
        while (n === 1 ? s < 0 : s >= 0) [a, b, c, p, q, s] = [b, c, a, q, s, p];
        if (n === 1) next.push(a, b, s, b, c, s);
        else next.push(p, b, q, a, p, q, a, q, c);
      }
    }
    idx = next;
    if (!mids.size) break;
  }
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]], ny = dir[i + 1], up = 1 - min(1, max(0, (ny - 0.45) / 0.35));
    if (!up || x < x0 - 5 || x > x1 + 5 || z < z0 - 6) continue;
    const { d } = rockAt_(x, z), free = min(1, max(0, (d - 1.6) / 3)), l = hypot(dir[i], dir[i + 2]) || 1;
    if (!free) continue;
    // capas: cada una sale de golpe y se mete de a poco; el alto cambia de un lado al otro
    const bed = y / 3.1 + noise(x / 21, 3, z / 21) * 2.4, fine = y / 1.05 + noise(x / 9, 8, z / 9) * 1.6, f = bed - floor(bed), layer = floor(bed);
    const hard = noise(layer * 3.7 + x / 30, 7, z / 30), out = (f < 0.8 ? 0.35 + f * 0.8 : (1 - f) * 5) * (0.25 + hard * 1.5) + (fine - floor(fine)) * 0.3;
    const rib = (noise(x / 4.6, y / 26, z / 4.6) - 0.5) * 2.6 + (noise(x / 12, y / 40 + 5, z / 12) - 0.5) * 3.4;
    const move = (out - 0.6 + rib) * up * free;
    pos[i] += (dir[i] / l) * move;
    pos[i + 2] += (dir[i + 2] / l) * move;
  }
  return { pos, idx };
}

/** Las piedras de la orilla y los farallones: `[x, z, radio, alto]`. Los barcos pasan por afuera. */
export function shoreRocks() {
  const r = rng('kh-orilla'), list = [[-88, 52, 3, 13], [-94.5, 55, 2, 7], [-81, 41, 1.7, 5], [86, 50, 2.6, 11], [79, 41, 1.9, 6.5], [113, 53, 3.2, 12], [119, 51, 1.8, 6]];
  for (let i = 0; i < 900 && list.length < (LITE ? 60 : 110); i++) {
    const x = (r() < 0.5 ? -1 : 1) * (70 + r() * 75), z = 4 + r() * 52, { d } = rockAt(x, z), s = 0.45 + r() ** 2 * 1.9;
    if (d < -2.6 || d > 0.4 || list.some(([a, b, q]) => hypot(a - x, b - z) < q + s * 0.6)) continue;
    list.push([x, z, s, s * (0.7 + r() * 0.7)]);
  }
  return list;
}

/**
 * @param slopes la malla de la montaña: `pos` e `idx`; `rock`, su material.
 * @returns `spots`: lugares para plantas, `{ x, y, z, flat, thick }` (qué tan llano, y qué tan tupido es ahí); `walls`: para enredaderas, con su `ry`.
 */
export function buildSlopes(THREE, { root, slopes, rock, shore, place, noise, land = {} }) {
  const { rockAt: rockAt_ = rockAt, mountain: mountain_ = mountain, more = 1, edge = 1.35, within = (x, y, z) => abs(x) <= 150 && z >= -165 && y >= 1.5 && hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z) >= 10 } = land;
  const r = rng('kh-laderas'), { pos, idx } = slopes, at = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  const steep = [], level = [];
  for (let t = 0; t < idx.length; t += 3) {
    const [A, B, C] = [at(idx[t]), at(idx[t + 1]), at(idx[t + 2])], x = (A[0] + B[0] + C[0]) / 3, y = (A[1] + B[1] + C[1]) / 3, z = (A[2] + B[2] + C[2]) / 3;
    if (!within(x, y, z)) continue;
    const { d } = rockAt_(x, z);
    if (d < 1) continue;
    const e = B.map((q, j) => q - A[j]), f = C.map((q, j) => q - A[j]);
    let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const l = hypot(...n) * (n[1] < 0 ? -1 : 1);
    n = n.map((v) => v / l);
    (n[1] < 0.5 ? steep : n[1] > 0.72 ? level : []).push({ A, B, C, x, y, z, d, n, size: abs(l) / 2 });
  }
  const pick = (list) => list[floor(r() * list.length)];
  /** Un punto cualquiera de un triángulo. */
  const on = ({ A, B, C }) => {
    let u = r(), v = r();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    return A.map((a, i) => a + (B[i] - a) * u + (C[i] - a) * v);
  };

  const KINDS = LITE ? 3 : 6, crags = Array.from({ length: KINDS }, () => []), stones = Array.from({ length: KINDS }, () => []), towers = [[], []];
  // los paredones grandes llevan más: se elige por superficie
  let sum = 0;
  const heap = steep.map((t) => (sum += min(40, t.size)));
  const bySize = () => {
    const q = r() * sum;
    let a = 0, b = heap.length - 1;
    while (a < b) heap[(a + b) >> 1] < q ? (a = ((a + b) >> 1) + 1) : (b = (a + b) >> 1);
    return steep[a];
  };
  for (let i = 0, n = (LITE ? 80 : 170) * more; i < n; i++) {
    const t = bySize(), [x, y, z] = on(t), s = 0.8 + r() ** 2 * 2;
    if (rockAt_(x, z).d < s * edge + 0.8 || y < 1) continue; // lejos de las casas
    crags[floor(r() * KINDS)].push([x - t.n[0] * s * 0.5, y, z - t.n[2] * s * 0.5, r() * TAU, [s * (1.1 + r() * 0.7), s * (0.3 + r() * 0.35), s * (0.9 + r() * 0.5)]]);
  }
  for (let i = 0, n = (LITE ? 160 : 520) * more; i < n; i++) {
    const t = pick(level), [x, y, z] = on(t), s = 0.22 + r() ** 3 * 1.5;
    if (rockAt_(x, z).d < s + 1 || noise(x / 9 + 60, 1, z / 9) < 0.47) continue;
    stones[floor(r() * KINDS)].push([x, y + s * 0.12, z, r() * TAU, [s * (1 + r() * 0.4), s * (0.6 + r() * 0.5), s]]);
  }
  shore.forEach(([x, z, s, h], i) => {
    if (h > 4) towers[i % 2].push([x, h * 0.5 - 1, z, r() * TAU, [s * 1.15, h, s * 1.15]]);
    else stones[i % KINDS].push([x, max(-0.1, mountain_(x, z)) + s * 0.05, z, r() * TAU, [s * (1 + r() * 0.4), h, s]]);
  });
  const lay = (geo, list) => {
    if (!list.length) return;
    const m = new THREE.InstancedMesh(geo, rock, list.length);
    list.forEach((o, i) => m.setMatrixAt(i, place(...o)));
    m.castShadow = m.receiveShadow = true;
    root.add(m);
  };
  for (let k = 0; k < KINDS; k++) {
    const geo = layered(THREE, `kh-peña-${k}`, { layers: LITE ? 3 : 4 + (k % 3), sides: LITE ? 7 : 8 + (k % 3) });
    lay(geo, [...crags[k], ...stones[k]]);
  }
  towers.forEach((list, i) => lay(stack(THREE, `kh-farallon-${i}`, noise), list));

  /* dónde crece algo: en manchones, tupidos al medio y ralos en el borde */
  const spots = [], walls = [];
  for (let i = 0, n = (LITE ? 1500 : 4600) * more; i < n; i++) {
    const t = pick(level), [x, y, z] = on(t), thick = noise(x / 13, 4, z / 13) * 0.65 + noise(x / 5 + 20, 4, z / 5) * 0.35;
    if (t.d > 1.4 && thick > 0.43 && r() < (thick - 0.4) * 5) spots.push({ x, y, z, flat: t.n[1], thick });
  }
  for (let i = 0, n = (LITE ? 300 : 900) * more; i < n; i++) {
    const t = pick(steep), [x, y, z] = on(t);
    if (t.n[1] < 0.24 && t.d > 1.6 && y > 6 && noise(x / 9 + 9, y / 9, z / 9) > 0.57) walls.push({ x: x + t.n[0] * 0.05, y, z: z + t.n[2] * 0.05, ry: Math.atan2(t.n[0], t.n[2]) });
  }
  return { spots, walls };
}
