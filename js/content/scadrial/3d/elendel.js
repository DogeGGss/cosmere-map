/**
 * Elendel en 3D, con la misma planta que el plano (../elendel.js): la gran
 * rueda partida en ocho octantes por los canales y el río Irongate, las
 * manzanas en anillos, los primeros rascacielos cerca del centro, el puerto
 * sobre la bahía Hammondar, los ferrocarriles y, en el medio, el Campo del
 * Renacimiento con las estatuas de Vin y Elend. Las piezas están en era2.js.
 *
 * `look`: 'atardecer' (Era 2) o 'noche' (El metal perdido, con la ciudad
 * electrificada).
 *
 * Unidades: una unidad = 10 del plano; x crece hacia el este y z hacia el sur.
 * El centro de la rueda es el origen. Las piezas miden en metros y entran a
 * escala C.
 */
import { LITE, canvasTexture } from '../../../views/scene3d.js';
import { rng, makeNoise3, fbm } from '../../../art/random.js';
import { roughen } from '../../../art/svg.js';
import { earth, flagstones, scaled, fuse } from '../../../art/piezas3d.js';
import { waterMaterial } from '../../../art/agua3d.js';
import { E, es, R, BAY, RIVER, CANALS, SPOTS, RAILS, nearWater } from '../elendel.js';
import { atmosphere, skyAndSun, smoke, steamTrail } from './aire.js';
import { industrial } from './era2.js';
import { STREETS, streets, quayTexture } from './suelo.js';
import { waterfront } from './orilla.js';
import { port } from './puerto.js';
import { farmland, markings, rural, hedge } from './campo.js';
import { railway, RAIL, HALF, WHEELS, SIDE } from './tren.js';

const P = ([x, y]) => [(x - 500) / 10, (y - 320) / 10];
const at = (x, y) => P(E(x, y)); // del marco del plano oficial a la escena
const spot = (name) => at(...SPOTS.find((s) => s[0] === name).slice(1, 3));
const C = 0.1;
const RAD = R / 10, MID = 15;
const ISLE = 4.6, MOAT = 5.3; // el parque del centro es una isla: los canales nacen en su foso
const TURN = 17.4, END = RAD + 5.4; // a mitad de camino y al final, cada canal tiene una dársena donde las lanchas dan la vuelta
const WATER = -0.115; // el agua corre un metro y pico por debajo de la calle
const TAU = Math.PI * 2;
const AVENUES = Array.from({ length: 8 }, (_, i) => -Math.PI / 2 + Math.PI / 8 + (i * Math.PI) / 4);
const polar = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];

const LOOKS = {
  atardecer: {
    sky: ['#4d78b4', '#a9b6cf', '#ffd9a4'], fog: '#e3c7a6', haze: '#dcc8b4',
    sun: 3.3, sunColor: '#ffd2a0', hemi: ['#d3e0f4', '#7a7258', 1.9], fill: ['#b9c9ec', 0.9], exposure: 1,
    disc: { r: 80, y: 235, color: '#fff3d2', pure: false, halo: 0.34, glow: ['255,225,170', '255,190,120', '255,170,100'] },
    lit: 0.24, glow: 0.45, street: 0, halo: 0.3, density: 0.34, height: 0.7,
    water: ['#1f5068', '#ffd6a2', '#7f9fc4', '#ffc98a'], canal: ['#1d4a50', '#b08e6c', '#7d97ac', '#ffc98a'], shoal: '#4f8f87', smoke: ['0.36, 0.33, 0.33', '0.86, 0.77, 0.69'], land: '#ffffff',
  },
  noche: {
    sky: ['#0b1229', '#1d2b52', '#5b5d88'], fog: '#3b4870', haze: '#6f7fae',
    sun: 1.25, sunColor: '#9db4ee', hemi: ['#7d93cc', '#30324a', 1.35], fill: ['#c79a7a', 0.35], exposure: 1.08,
    disc: null,
    lit: 0.52, glow: 1.25, street: 0.17, halo: 0.95, density: 0.5, height: 1.05,
    water: ['#0a1a30', '#4a5684', '#131f42', '#4a5080'], canal: ['#0c1c2c', '#6a5a5c', '#18264a', '#8a6a50'], shoal: '#1a3b4c', smoke: ['0.16, 0.17, 0.24', '0.38, 0.42, 0.56'], land: '#b4bce0',
  },
};

/* ---------- geometría en el plano ---------- */

/** Los puntos de una línea en una lista plana, con su recuadro: se recorren miles de veces. */
const flats = new WeakMap();
function flat(pts) {
  let f = flats.get(pts);
  if (!f) {
    f = { p: Float64Array.from(pts.flat()), x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    for (const [x, z] of pts) {
      f.x0 = Math.min(f.x0, x);
      f.x1 = Math.max(f.x1, x);
      f.z0 = Math.min(f.z0, z);
      f.z1 = Math.max(f.z1, z);
    }
    flats.set(pts, f);
  }
  return f;
}

function inPoly(x, z, pts) {
  const f = flat(pts), p = f.p, n = p.length;
  if (x > f.x1 || x < f.x0 || z > f.z1 || z < f.z0) return false;
  let ok = false;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const zi = p[i + 1], zj = p[j + 1];
    if (zi > z !== zj > z && x < ((p[j] - p[i]) * (z - zi)) / (zj - zi) + p[i]) ok = !ok;
  }
  return ok;
}

function distToLine(x, z, pts) {
  const { p } = flat(pts);
  let best = Infinity;
  for (let i = 0; i < p.length - 2; i += 2) {
    const ax = p[i], az = p[i + 1], ex = p[i + 2] - ax, ez = p[i + 3] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
    const dx = x - (ax + t * ex), dz = z - (az + t * ez), d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/** ¿Pasa la línea a menos de `d`? */
function within(x, z, pts, d) {
  const f = flat(pts);
  return x > f.x0 - d && x < f.x1 + d && z > f.z0 - d && z < f.z1 + d && distToLine(x, z, pts) < d;
}

/** Una curva suave por esos puntos, con un punto cada `step`. */
function smooth(THREE, pts, step = 0.8) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  return c.getSpacedPoints(Math.max(2, Math.round(c.getLength() / step))).map((p) => [p.x, p.z]);
}

/**
 * Recorrido por una línea: dónde está, a qué altura y hacia dónde mira a
 * cierta distancia. Si es `closed`, da la vuelta y sigue sin cortes.
 */
function track(pts, { closed = false, height = () => 0 } = {}) {
  if (closed) pts = [...pts, pts[0]];
  const acc = [0], ys = pts.map(([x, z]) => height(x, z));
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = acc[acc.length - 1];
  return {
    pts, acc, total,
    at(s) {
      s = closed ? ((s % total) + total) % total : Math.max(0, Math.min(total, s));
      let lo = 1, hi = acc.length - 1;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (acc[m] < s) lo = m + 1;
        else hi = m;
      }
      const len = acc[lo] - acc[lo - 1] || 1, t = (s - acc[lo - 1]) / len, [ax, az] = pts[lo - 1], [bx, bz] = pts[lo];
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, y: ys[lo - 1] + (ys[lo] - ys[lo - 1]) * t, ry: -Math.atan2(bz - az, bx - ax), tilt: Math.atan2(ys[lo] - ys[lo - 1], len) };
    },
  };
}
/** Redondea las esquinas de una línea cerrada. */
const soften = (pts, times = 2) => {
  for (; times; times--) pts = pts.flatMap(([x, z], i) => (([u, v]) => [[x * 0.75 + u * 0.25, z * 0.75 + v * 0.25], [x * 0.25 + u * 0.75, z * 0.25 + v * 0.75]])(pts[(i + 1) % pts.length]));
  return pts;
};
/** Ida y vuelta por una línea, siempre por la derecha: `off(i)` es lo que se aparta del medio. */
function thereAndBack(pts, off) {
  const n = pts.length, dir = (i) => {
    const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(n - 1, i + 1)], l = Math.hypot(bx - ax, bz - az) || 1;
    return [(bx - ax) / l, (bz - az) / l];
  };
  const side = (i, k) => (([dx, dz]) => [pts[i][0] - dz * off(i) * k, pts[i][1] + dx * off(i) * k])(dir(i));
  const turn = (i, k) => Array.from({ length: 9 }, (_, j) => {
    const [dx, dz] = dir(i), o = off(i), a = ((j + 1) / 10) * Math.PI, f = Math.sin(a) * o * k, s = Math.cos(a) * o * k;
    return [pts[i][0] + dx * f - dz * s, pts[i][1] + dz * f + dx * s];
  });
  return [...pts.map((_, i) => side(i, 1)), ...turn(n - 1, 1), ...pts.map((_, i) => side(n - 1 - i, -1)), ...turn(0, -1)];
}

/** Una cinta a lo largo de una línea. `off` la corre hacia un costado; `h` le da altura (muelles, terraplenes). */
function ribbon(THREE, pts, width, y, off = 0, h = 0) {
  const pos = [], uv = [];
  const lanes = h ? [[-1, y], [-1, y + h], [1, y + h], [1, y]] : [[-1, y], [1, y]];
  let run = 0, prev = null;
  pts.forEach(([x, z], i) => {
    const [px, pz] = pts[Math.max(0, i - 1)], [nx, nz] = pts[Math.min(pts.length - 1, i + 1)];
    const dx = nx - px, dz = nz - pz, len = Math.hypot(dx, dz) || 1;
    if (i) run += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
    const row = lanes.map(([k, up]) => {
      const yy = typeof up === 'function' ? up(x, z) : up;
      const o = off + (k * width) / 2;
      return [x + (dz / len) * o, yy, z - (dx / len) * o, run, o + (h ? yy : 0)];
    });
    if (prev) for (let j = 0; j < lanes.length - 1; j++) for (const v of [prev[j], row[j], prev[j + 1], row[j], row[j + 1], prev[j + 1]]) {
      pos.push(v[0], v[1], v[2]);
      uv.push(v[3], v[4]);
    }
    prev = row;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/** Arena con piedritas, para las playas de la bahía. */
function sandTexture(THREE) {
  const r = rng('la-arena');
  return canvasTexture(THREE, 256, 256, (g) => {
    g.fillStyle = '#b9a581';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '84,68,46' : '244,232,202'},${r() * 0.3})`;
      g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1 + r() * 2);
    }
  }, { repeat: [1, 1] });
}

/** El muro de un canal: la cara que da al agua y, arriba, la piedra del borde. `k`: de qué lado está el agua. */
function quayWall(THREE, pts, k, off) {
  const pos = [], uv = [], CUT = [[0, -0.2, 0], [0, 0.03, 0.54], [-0.014, 0.03, 0.54], [-0.014, 0.055, 0.65], [0.13, 0.055, 1], [0.13, -0.02, 0.9]]; // [hacia tierra, alto, v]
  let run = 0, prev = null;
  pts.forEach(([x, z], i) => {
    const [px, pz] = pts[Math.max(0, i - 1)], [nx, nz] = pts[Math.min(pts.length - 1, i + 1)], len = Math.hypot(nx - px, nz - pz) || 1, ux = (nz - pz) / len, uz = -(nx - px) / len;
    if (i) run += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
    const row = CUT.map(([o, y, v]) => [x + ux * (off + o * k), y, z + uz * (off + o * k), run, v]);
    if (prev) for (let j = 0; j < CUT.length - 1; j++) for (const v of k > 0 ? [prev[j], prev[j + 1], row[j], row[j], prev[j + 1], row[j + 1]] : [prev[j], row[j], prev[j + 1], row[j], row[j + 1], prev[j + 1]]) {
      pos.push(v[0], v[1], v[2]);
      uv.push(v[3], v[4]);
    }
    prev = row;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Parte los triángulos de un piso hasta que ningún lado pase de `most(x, z)`.
 * En uno de miles de metros la placa de video calcula mal en qué punto está, y
 * lo pintado encima salta cuando se mueve la cámara. Cada lado se corta siempre
 * por el medio, igual para los dos triángulos que lo comparten: no quedan rendijas.
 */
function quilt(THREE, geo, most) {
  const pos = [...geo.attributes.position.array], idx = [], halves = new Map(), todo = [];
  const over = (a, b) => {
    const ax = pos[a * 3], az = pos[a * 3 + 2], bx = pos[b * 3], bz = pos[b * 3 + 2], l = Math.hypot(ax - bx, az - bz);
    return l > most((ax + bx) / 2, (az + bz) / 2) ? l : 0;
  };
  const half = (a, b) => {
    const key = a < b ? a * 1e6 + b : b * 1e6 + a;
    if (!halves.has(key)) {
      halves.set(key, pos.length / 3);
      for (let i = 0; i < 3; i++) pos.push((pos[a * 3 + i] + pos[b * 3 + i]) / 2);
    }
    return halves.get(key);
  };
  for (let i = 0; i < geo.index.count; i += 3) todo.push([0, 1, 2].map((k) => geo.index.getX(i + k)));
  while (todo.length) {
    const [a, b, c] = todo.pop(), l = [over(a, b), over(b, c), over(c, a)], m = Math.max(...l);
    if (!m) idx.push(a, b, c);
    else {
      const [p, q, s] = m === l[0] ? [a, b, c] : m === l[1] ? [b, c, a] : [c, a, b], h = half(p, q);
      todo.push([p, h, s], [h, q, s]);
    }
  }
  const out = new THREE.BufferGeometry(), n = pos.length / 3;
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: n * 2 }, (_, i) => pos[(i >> 1) * 3 + (i % 2) * 2]), 2));
  out.setIndex(idx);
  geo.dispose();
  return out;
}

const ringPts = (d, n = 160) => Array.from({ length: n + 1 }, (_, i) => polar((i / n) * TAU, d));

/* ---------- la ciudad ---------- */

/** Rascacielos: [pieza, alto, rumbo en grados (0 = este, 90 = sur), distancia]. Los del sur, más bajos: no tapan el parque. */
const SKYLINE = [
  ['escalonado', 88, -52, 8.2], ['ladrillo', 62, -83, 11.6], ['reloj', 82, -29, 6.9], ['cuna', 54, -60, 12.4],
  ['obra', 58, -36, 12.8], ['escalonado', 66, 30, 9.4], ['ladrillo', 54, 14, 12.6], ['cuna', 36, 56, 7.7],
  ['ladrillo', 38, 79, 10.4], ['ladrillo', 46, 104, 8.4], ['reloj', 66, 122, 10.6], ['escalonado', 58, 152, 9],
  ['ladrillo', 66, -154, 8.2], ['escalonado', 70, -122, 9.2], ['cuna', 48, -140, 12.2], ['obra', 46, 62, 12.6], ['ladrillo', 48, -106, 13],
];

/** Qué se construye en cada zona, y cuántas veces por cada tanto. */
const MIX = {
  centro: { oficina: 5, esquina: 4, piedra: 3, tienda: 1.4 },
  mixto: { adosada: 5, clara: 3.4, tienda: 2, vivienda: 1.7, piedra: 1.5, esquina: 0.3 },
  noble: { palacete: 3, quinta: 3, piedra: 1.4, adosada: 1 },
  pobre: { vivienda: 4, casilla: 4, tienda: 1, clara: 0.7 },
  puerto: { vivienda: 3, tienda: 1.4, casilla: 1.2 },
};
const TINTS = ['#ffffff', '#f3e3d6', '#e2d2c8', '#fff1dc', '#d9c4b8', '#eadfe0', '#cfc4bb'];
const LEAVES = ['#6f9a4a', '#88ab52', '#5c8644', '#a3b257', '#7c9f55'];
const AWNINGS = ['#b8453a', '#3f6f8f', '#4f8a5b', '#d8b25a', '#efe4cf'];

const degOf = (x, z) => (Math.atan2(z, x) * 180) / Math.PI;
function zone(x, z) {
  const d = Math.hypot(x, z), a = degOf(x, z);
  if (d < 10.4) return 'centro';
  if (Math.abs(a) > 146 && d > 13.5) return 'puerto';
  if ((a > 98 && d > 12.5) || (a < -56 && a > -88 && d > 17)) return 'pobre';
  if ((a > -45 && a < -4) || (a > 45 && a < 88)) return 'noble';
  return 'mixto';
}

export function build(THREE, { look: name = 'atardecer' } = {}) {
  const look = LOOKS[name], night = name === 'noche';
  const root = new THREE.Group();
  const fog = new THREE.Fog(look.fog, 85, 460);
  const air = atmosphere(THREE, { unit: 1, height: look.height, density: look.density, look });
  const G = industrial(THREE, air, look), { mats } = G;
  const sunDir = new THREE.Vector3(-1, 0.12, -0.32).normalize();
  skyAndSun(THREE, root, { dir: [-1, -0.32], light: [-0.72, 0.7], span: 38, look });

  const lam = (o) => air.dress(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...o }), { ash: 0 });
  const lay = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    root.add(m);
    return m;
  };
  const put = (piece, list, shadow = true, small = false) => {
    const g = piece.instances(mats, list);
    if (small) for (const o of g.children) o.userData.small = true; // sólo se dibuja de cerca
    if (!shadow) g.traverse((o) => (o.castShadow = false));
    root.add(g);
  };
  /** Lo que rodea la ciudad va en seis gajos: el que queda a espaldas de la cámara no se dibuja. */
  const scatter = (piece, list, shadow, small) => {
    const parts = Array.from({ length: 6 }, () => []);
    for (const o of list) parts[Math.floor(((Math.atan2(o.z, o.x) + Math.PI) / TAU) * 5.999)].push(o);
    for (const part of parts) if (part.length) put(piece, part, shadow, small);
  };
  /** Junta en un solo material (`pintado`, con el color en los vértices) todo lo que es de un color liso: menos mallas que dibujar. */
  mats.pintado = lam({ vertexColors: true });
  const condense = (piece, keep = new Set()) => {
    const all = [];
    for (const [k, list] of Object.entries(piece.parts)) {
      const m = mats[k];
      if (k === 'pintado' || keep.has(k) || !m?.isMeshLambertMaterial || m.map || m.emissive.getHex()) continue;
      for (const g of list) {
        const c = new Float32Array(g.attributes.position.count * 3);
        const tone = g.userData.tone; // cuánto más claro u oscuro va cada punto
        for (let i = 0; i < c.length; i += 3) c.set([m.color.r, m.color.g, m.color.b].map((v) => v * (tone ? tone[i / 3] : 1)), i);
        all.push(g.setAttribute('color', new THREE.BufferAttribute(c, 3)));
      }
      delete piece.parts[k];
    }
    if (all.length) piece.parts.pintado = all;
    return piece;
  };
  const fixed = new G.Pieza(); // los edificios sueltos, todos juntos: una malla por material
  const solid = (piece, x, z, ry = 0, s = C, y = 0) => fixed.absorb(piece, x, y, z, ry, s);
  const r = rng('elendel-3d'), pick = (list) => list[Math.floor(r() * list.length)];
  const tint = (list) => new THREE.Color(pick(list));

  /* ---------- la bahía, el río y los canales ---------- */

  // la costa del plano sigue hacia el oeste hasta perderse en la bruma
  const wild = smooth(THREE, roughen(BAY.slice(0, 11), { seed: 'bahia-3d', depth: 2, amount: 0.07, closed: false }).map(P), 0.7);
  // en el puerto la costa es obra: malecones rectos, abiertos en la boca del río (entre QUAY[2] y QUAY[3])
  const QUAY = [[-31.4, -7.7], [-26.3, -4.7], [-25.3, -1.75], [-25.3, 0.05], [-27.1, 1.8], [-26.4, 6.6], [-29.9, 11.75]];
  const nearest = ([x, z]) => wild.reduce((b, p, i) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(wild[b][0] - x, wild[b][1] - z) ? i : b), 0);
  const cutLine = (a, b, step = 0.5) => {
    const m = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
    return Array.from({ length: m }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / m, a[1] + ((b[1] - a[1]) * i) / m]);
  };
  const north = wild.slice(0, nearest(QUAY[0])), south = wild.slice(nearest(QUAY[6]) + 1);
  const shore = [...north, ...QUAY.slice(1).flatMap((q, i) => cutLine(QUAY[i], q)), QUAY[6], ...south];
  /** Cada malecón: `on(s, out)` da el punto a `s` de la punta y `out` mar adentro, y `ry` mira al agua. */
  const quays = [0, 1, 3, 4, 5].map((i) => {
    const [a, b] = [QUAY[i], QUAY[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
    return { len, on: (s, out = 0) => [a[0] + dx * s - dz * out, a[1] + dz * s + dx * out], ry: Math.atan2(-dz, dx) };
  });
  const bayPts = [...shore, [-62, 70], [-120, 160], [-300, 420], [-1500, 900], [-1500, -520], [-420, -150], [-150, -48], [-80, -20]];
  const inBay = (x, z) => inPoly(x, z, bayPts);
  const nearBay = (x, z, pad) => x < -14 && (inBay(x, z) || inBay(x - pad, z) || inBay(x - pad * 0.7, z + pad * 0.7) || inBay(x - pad * 0.7, z - pad * 0.7));

  const river = smooth(THREE, [[300, 34], [170, 12], [100, 5], ...roughen(RIVER, { seed: 'irongate', depth: 2, amount: 0.03, closed: false }).map(P), [-28, -0.85]], 0.8);
  const east = river.filter(([x, z]) => x > 0 && Math.hypot(x, z) > MOAT - 0.5), west = river.filter(([x, z]) => x < 0 && Math.hypot(x, z) > MOAT - 0.5);
  const byX = river.filter(([x]) => Math.abs(x) < 40).sort((a, b) => a[0] - b[0]);
  const riverZ = (x) => {
    const i = Math.max(1, byX.findIndex((p) => p[0] >= x)), [ax, az] = byX[i - 1], [bx, bz] = byX[i];
    return az + (bz - az) * Math.max(0, Math.min(1, (x - ax) / (bx - ax || 1)));
  };
  // el río entero, hacia el este, y a qué altura está la llanura
  const eastward = river.filter(([x]) => x > -30).sort((a, b) => a[0] - b[0]), LEVEL = -0.012;
  const farZ = (x) => {
    let lo = 1, hi = eastward.length - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (eastward[m][0] < x) lo = m + 1;
      else hi = m;
    }
    const [ax, az] = eastward[lo - 1], [bx, bz] = eastward[lo];
    return az + (bz - az) * Math.max(0, Math.min(1, (x - ax) / (bx - ax || 1)));
  };
  // a qué distancia de la costa está cada punto: lo usan el agua (bajíos y espuma) y el suelo (dónde se abre)
  const coast = (() => {
    const n = 192, box = [-62, -36, 50, 86], reach = 4, data = new Uint8Array(n * n);
    // la boca del río no es costa: la bahía se mete un poco entre sus dos muros
    const gap = shore.findIndex((p) => p === QUAY[2] || Math.hypot(p[0] - QUAY[2][0], p[1] - QUAY[2][1]) < 1e-6), end = shore.findIndex((p) => Math.hypot(p[0] - QUAY[3][0], p[1] - QUAY[3][1]) < 1e-6), near = ([x, z]) => x > -72 && z < 60;
    const lines = [shore.slice(0, gap + 1).filter(near), shore.slice(end).filter(near), ...[-0.9, 0.9].map((k) => [-25.3, -24, -23, -22, -21].map((x) => [x, riverZ(x) + k]))];
    const inMouth = (x, z) => x > -25.8 && x < -21 && Math.abs(z - riverZ(x)) < 0.9;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = box[0] + ((i + 0.5) / n) * box[2], z = box[1] + ((j + 0.5) / n) * box[3], d = Math.min(reach, ...lines.map((l) => distToLine(x, z, l))) * (inBay(x, z) || inMouth(x, z) ? -1 : 1);
      data[j * n + i] = Math.round((d / reach / 2 + 0.5) * 255);
    }
    const map = new THREE.DataTexture(data, n, n, THREE.RedFormat);
    map.magFilter = map.minFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    return { map, box, reach, calm: RAD + 7, shoal: look.shoal };
  })();
  const water = waterMaterial(THREE, look, sunDir, fog, { coast });
  const delta = waterMaterial(THREE, { ...look, water: look.canal }, sunDir, fog, { scale: 2.4, fade: [-25.1, -22.2] }); // la boca del río se va perdiendo en la bahía
  // la de los canales es más oscura y casi quieta
  const still = waterMaterial(THREE, { ...look, water: look.canal }, sunDir, fog, { scale: 2.4 });
  const wet = (geo, mat = still) => root.add(new THREE.Mesh(geo, mat));
  wet(new THREE.ShapeGeometry(new THREE.Shape(bayPts.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, WATER, 0), water);
  wet(new THREE.PlaneGeometry(3.7, 1.86).rotateX(-Math.PI / 2).translate(-23.5, WATER, riverZ(-23.5)), water);
  const quay = lam({ map: quayTexture(THREE) });
  /** Muro de contención a lo largo de `pts`: `k` dice de qué lado queda el agua. */
  const wall = (pts, k, off = 0) => pts.length > 1 && lay(quayWall(THREE, pts, k, off), quay);
  const rails = [
    [...es([...RAILS[0]].reverse().slice(1)).map(P), [48, -17], [70, -26], [130, -44], [320, -90]],
    [[320, 60], [130, 34], [70, 26], ...es(RAILS[1]).map(P), [-12, 44], [-6, 70], [20, 130], [60, 300]],
    [...es(RAILS[2].slice(1)).map(P), [-25.6, 27], [-21, 37], [-14.4, 44.5], [-6.75, 70.3], [19.3, 130.4], [59.2, 300.3]],
  ].map((pts) => smooth(THREE, pts, 0.6));
  // la terminal, del lado de afuera del anillo: en los andenes la vía va derecha, y recién después dobla
  {
    const line = rails[2].slice(rails[2].findIndex(([x, z]) => Math.hypot(x, z) > MID + 2.1)), way = track(line), q = way.at(8.6), l = Math.hypot(q.x - line[0][0], q.z - line[0][1]);
    const straight = [0, 1.5, 3, 4.5, 6, 7.4].map((s) => [line[0][0] + ((q.x - line[0][0]) * s) / l, line[0][1] + ((q.z - line[0][1]) * s) / l]);
    rails[2] = smooth(THREE, [...straight, ...line.filter((_, i) => way.acc[i] > 10 && i % 3 === 0)], 0.6);
  }
  /** Las otras dos vías de la estación: van a la par y se juntan con la principal pasando el camino de ronda. */
  const sidings = [-1, 1].map((k) => {
    const way = track(rails[2]), pts = [];
    for (let s = 0; s <= 12; s += 0.4) {
      const { x, z, ry } = way.at(s), o = k * SIDE * C * (1 - THREE.MathUtils.smoothstep(s, 7.9, 11.8));
      pts.push([x + Math.sin(ry) * o, z + Math.cos(ry) * o]);
    }
    return pts;
  });
  const banks = (pts, w, open = false, mat = still) => {
    wet(ribbon(THREE, pts, w + 0.04, WATER + (mat === delta ? 0.004 : 0)), mat);
    const town = pts.filter(([x, z]) => Math.hypot(x, z) < (open ? END - 0.98 : RAD + 7.6) && Math.hypot(x, z) > MOAT - 0.1 && !inBay(x, z));
    // el borde se corta en la dársena y donde pasan las vías
    const parts = [[]];
    for (const p of town) {
      if (open && Math.abs(Math.hypot(...p) - TURN) < 0.69) parts.push([]);
      else parts[parts.length - 1].push(p);
    }
    for (const run of parts) for (const k of [-1, 1]) wall(run, k, k * (w / 2));
  };
  banks(east, 1.8);
  // fuera de la ciudad no hay muros: la orilla baja en barro y pasto
  for (const k of [-1, 1]) {
    const run = eastward.slice(eastward.findIndex(([x, z]) => x > 0 && Math.hypot(x, z) >= RAD + 7.6) - 2), pos = []; // arranca donde termina el muro
    let prev = null;
    run.forEach(([x, z], i) => {
      const [ax, az] = run[Math.max(0, i - 1)], [bx, bz] = run[Math.min(run.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az), nx = (-(bz - az) / l) * k, nz = ((bx - ax) / l) * k;
      const row = [[0.86, WATER - 0.03], [1.03, -0.06], [1.2, LEVEL + 0.004]].map(([o, y]) => [x + nx * o, y, z + nz * o]);
      if (prev) for (let j = 0; j < 2; j++) {
        const [a, b] = k > 0 ? [prev, row] : [row, prev]; // la cara buena, hacia arriba en las dos orillas
        pos.push(...a[j], ...a[j + 1], ...b[j], ...b[j], ...a[j + 1], ...b[j + 1]);
      }
      prev = row;
    });
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    lay(geo, lam({ color: '#75704a' }));
  }
  banks(west, 1.8, false, delta);
  const basins = [];
  for (const a of CANALS) {
    // cada canal termina afuera de la ciudad, en una dársena redonda
    const [x, z] = polar(a, END);
    if (!inBay(x, z)) {
      basins.push([x, z]);
      wet(new THREE.CircleGeometry(1.05, 36).rotateX(-Math.PI / 2).translate(x, WATER, z));
      wall(Array.from({ length: 41 }, (_, i) => (([p, q]) => [x + p, z + q])(polar(a + Math.PI + 0.35 + (i / 40) * (TAU - 0.7), 1.05))), -1);
    }
    banks([...Array.from({ length: 121 }, (_, i) => MOAT - 0.4 + (i / 120) * (END - 0.3 - MOAT)), TURN - 0.692, TURN + 0.692, END - 0.984].sort((p, q) => p - q).map((d) => polar(a, d)), 0.72, true);
  }
  for (const a of CANALS) {
    const [x, z] = polar(a, TURN);
    wet(new THREE.CircleGeometry(0.78, 32).rotateX(-Math.PI / 2).translate(x, WATER, z));
    for (const k of [0, Math.PI]) wall(Array.from({ length: 21 }, (_, i) => (([p, q]) => [x + p, z + q])(polar(a + k + 0.47 + (i / 20) * (Math.PI - 0.94), 0.78))), -1);
  }
  wet(ribbon(THREE, ringPts((ISLE + MOAT) / 2, 90), MOAT - ISLE + 0.04, () => WATER));
  wall(ringPts(ISLE, 90), 1);
  // el borde de afuera del foso se abre donde sale cada canal
  const mouths = [...CANALS.map((a) => [a, 0.36]), [0, 0.9], [Math.PI, 0.9]];
  const gap = (a, d) => mouths.some(([m, w]) => Math.abs(Math.atan2(Math.sin(a - m), Math.cos(a - m))) * d < w);
  for (let i = 0, run = []; i <= 360; i++) {
    const a = (i / 360) * TAU;
    if (!gap(a, MOAT) && i < 360) run.push(polar(a, MOAT));
    else {
      wall(run, -1);
      run = [];
    }
  }
  // los malecones del puerto y, a los lados, la playa
  for (const pts of [QUAY.slice(0, 3), QUAY.slice(3)]) wall(pts.slice(1).flatMap((q, i) => cutLine(pts[i], q)).concat([pts[pts.length - 1]]), 1);
  {
    const sand = lam({ map: sandTexture(THREE) }), rb = rng('la-playa'), n3 = makeNoise3('la-playa');
    for (const [run, end] of [[[...cutLine([-150, -48], [-80, -20], 2), ...cutLine([-80, -20], north[0], 1), ...north], 1], [[...south, ...cutLine(south[south.length - 1], [-62, 70], 1.5), ...cutLine([-62, 70], [-120, 160], 3)], 0]]) {
      const CUT = [[0.95, 0.006], [0.1, 0.004], [-0.5, -0.06], [-1.5, -0.2]], pos = [], uv = [];
      let prev = null;
      run.forEach(([x, z], i) => {
        const [px, pz] = run[Math.max(0, i - 1)], [nx, nz] = run[Math.min(run.length - 1, i + 1)], l = Math.hypot(nx - px, nz - pz) || 1, ux = (nz - pz) / l, uz = -(nx - px) / l;
        const close = Math.min(1, (end ? run.length - 1 - i : i) / 3), wide = (0.45 + 0.75 * fbm(n3, x * 0.4, z * 0.4, 0, 3)) * (0.12 + 0.88 * close);
        const row = CUT.map(([o, y], j) => [x + ux * o * (j < 1 ? wide * 1.5 : j > 1 ? wide * 1.3 : 1) , y, z + uz * o * (j < 1 ? wide * 1.5 : j > 1 ? wide * 1.3 : 1)]);
        if (prev) for (let j = 0; j < 3; j++) for (const v of [prev[j], prev[j + 1], row[j], row[j], prev[j + 1], row[j + 1]]) {
          pos.push(...v);
          uv.push(v[0] / 2, v[2] / 2);
        }
        prev = row;
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.computeVertexNormals();
      if (geo.attributes.normal.getY(0) < 0) geo.attributes.normal.array.forEach((v, i, a) => (a[i] = -v));
      lay(geo, sand);
      for (const [x, z] of run) if (Math.hypot(x, z) < 75 && rb() < 0.4) for (let k = 0; k < 3; k++) {
        const g = new THREE.IcosahedronGeometry(0.5 + rb() * 1.1, 0).scale(1.2, 0.7, 1);
        fixed.absorb(new G.Pieza().add('roca', g), x + (rb() - 0.5) * 1.4, -0.06, z + (rb() - 0.5) * 1.4, rb() * 6, C);
      }
    }
  }

  // los faroles del puerto: la calle necesita saber dónde están para iluminarse
  const portLamps = quays.flatMap((q) => Array.from({ length: Math.floor((q.len - 0.3) / 1.45) + 1 }, (_, i) => [...q.on(0.4 + i * 1.45, -0.78), q.ry]));

  /* ---------- el suelo: la Cuenca y la ciudad ---------- */

  const flatland = new THREE.Shape([[-2500, -2500], [2500, -2500], [2500, 2500], [-2500, 2500]].map((p) => new THREE.Vector2(...p)));
  {
    // un solo hueco para la bahía, la ciudad y el río, que se tocan
    const IN = RAD + 6.9, wideOut = ([x, z]) => Math.hypot(x, z) > IN, up = shore.slice(0, shore.findIndex((p) => !wideOut(p))), down = shore.slice(shore.length - [...shore].reverse().findIndex((p) => !wideOut(p)));
    const turn = (p) => Math.atan2(p[1], p[0]), arcTo = (a, b) => Array.from({ length: 41 }, (_, i) => polar(a + ((b - a) * i) / 40, IN));
    const run = eastward.filter(([x, z]) => x > 0 && Math.hypot(x, z) > IN + 0.4), bank = (k) => run.map(([x], i) => {
      const [ax, az] = run[Math.max(0, i - 1)], [bx, bz] = run[Math.min(run.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az);
      return [x - ((bz - az) / l) * 1.08 * k, run[i][1] + ((bx - ax) / l) * 1.08 * k];
    });
    const north3 = bank(-1), south3 = bank(1), a0 = turn(up[up.length - 1]), a3 = turn(down[0]);
    const hole = [...up, ...arcTo(a0, turn(north3[0])), ...north3, ...south3.reverse(), ...arcTo(turn(south3[south3.length - 1]), a3), ...down, ...bayPts.slice(shore.length)];
    flatland.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))));
  }
  const plain = quilt(THREE, new THREE.ShapeGeometry(flatland).rotateX(-Math.PI / 2), (x, z) => Math.max(14, Math.hypot(x, z) * 0.4));
  const green = earth(THREE, 'el-cuenca', '#6f7f4c', '#a3a46c');
  const marks = markings(THREE), land = farmland(THREE, { RAD, avenues: [(-7 * Math.PI) / 8, (5 * Math.PI) / 8], riverZ: (x) => farZ(x), marks });
  const field = land.dress(lam({ map: green, color: look.land }));
  const under = (mesh) => ((mesh.renderOrder = 1), mesh); // el suelo se dibuja al final: lo que tapan los edificios no se pinta
  under(lay(plain, field)).position.y = LEVEL;
  let groundY;
  {
    // lomas suaves alrededor y montañas al fondo; bajan hacia la bahía y el río
    const n = makeNoise3('el-lomas'), rings = LITE ? 34 : 50, spokes = LITE ? 180 : 256, pos = [], uv = [], idx = [];
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= spokes; i++) {
      const d = 52 * Math.pow(26, j / rings), [x, z] = polar(((i % spokes) / spokes) * TAU, d), s = 6 + d * 0.05;
      let open = 0;
      for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [-2, 0], [-1.5, 1.5], [-1.5, -1.5]]) if (inBay(x + a * s, z + b * s)) open++;
      const bank = Math.min(1, Math.max(0, distToLine(x, z, river) - 3) / 24) * Math.max(0, 1 - open / 3) * (d < 330 ? Math.min(1, Math.max(0, Math.min(...rails.map((q) => distToLine(x, z, q))) - 3) / 20) : 1);
      const rise = Math.min(1, (d - 52) / 120), k = fbm(n, x / 46 + 30, z / 46 + 30, 2, 4), far = Math.max(0, d - 420) / 900;
      pos.push(x, -0.3 - 1.4 * Math.min(1, open) + (Math.max(0, k - 0.36) * 17 * rise + Math.max(0, fbm(n, x / 210, z / 210, 7, 4) - 0.3) * 230 * far) * bank, z);
      uv.push(x, z);
      if (i < spokes && j < rings) {
        const p = j * (spokes + 1) + i, q = p + spokes + 1;
        idx.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    under(lay(geo, field));
    /** La altura del terreno: la llanura, o la loma que la tape. */
    const across = rings / Math.log(26), high = (j, i) => pos[(j * (spokes + 1) + i) * 3 + 1];
    groundY = (x, z) => {
      const d = Math.hypot(x, z);
      if (d < 52) return LEVEL;
      const j = Math.min(rings - 1, Math.floor(Math.log(d / 52) * across)), d0 = 52 * Math.exp(j / across), v = (d - d0) / (52 * Math.exp((j + 1) / across) - d0);
      const s = (((Math.atan2(z, x) / TAU + 1) % 1) * spokes), i = Math.floor(s), u = s - i;
      return Math.max(LEVEL, (high(j, i) * (1 - u) + high(j, i + 1) * u) * (1 - v) + (high(j + 1, i) * (1 - u) + high(j + 1, i + 1) * u) * v);
    };
  }
  {
    const plan = {
      RAD, MID, MOAT, ISLE, TURN, END, coast, quays: QUAY, lights: portLamps, street: look.street, canals: CANALS, ends: CANALS.map((a) => !inBay(...polar(a, END))),
      river: riverZ, campo: land,
    };
    const geo = new THREE.CircleGeometry(RAD + 7.4, 160).rotateX(-Math.PI / 2);
    for (let i = 1, p = geo.attributes.position; i < p.count; i++) p.setY(i, -0.004);
    under(lay(geo, streets(THREE, lam({ map: green, color: look.land }), plan))).position.y = -0.002;
  }

  /* ---------- lo que ocupa lugar ---------- */

  const taken = CANALS.map((a) => [...polar(a, TURN), 0.95]); // [x, z, radio]
  const hit = (x, z, pad) => taken.some(([a, b, q]) => Math.hypot(x - a, z - b) < q + pad);
  const onRoad = (x, z, pad) => {
    const d = Math.hypot(x, z), a = Math.atan2(z, x);
    if (Math.abs(d - RAD) < pad + 0.4 || Math.abs(d - MID) < pad + 0.28) return true;
    return AVENUES.some((b) => {
      const k = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
      return k < 1 && Math.sin(k) * d < pad + 0.34;
    });
  };
  const close = rails.map((pts) => pts.filter(([x, z], i) => Math.hypot(x, z) < 80 && i % 2 === 0));
  const onRail = (x, z, pad) => close.some((pts) => within(x, z, pts, pad + 0.3));
  const wetAt = (x, z, pad = 0) => (Math.abs(x) < 40 && Math.abs(z - riverZ(x)) < 1.45 + pad) || nearWater(x * 10 + 500, z * 10 + 320) || (pad && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => nearWater((x + a * pad) * 10 + 500, (z + b * pad) * 10 + 320)));

  const labels = [];
  const mark = (text, x, y, z, sub, kind = 'small') => labels.push({ at: [x, y, z], text, sub, kind });

  /* el Campo del Renacimiento: el mausoleo, los senderos y las flores, que hay todo el año */
  lay(new THREE.CircleGeometry(ISLE, 64).rotateX(-Math.PI / 2).translate(0, 0.04, 0), mats.pasto);
  lay(ribbon(THREE, ringPts(2.9, 80), 0.3, 0.052), mats.losa);
  for (const a of AVENUES) lay(ribbon(THREE, [polar(a, 2.75), polar(a, 3.6), polar(a, ISLE)], 0.28, 0.05), mats.losa);
  lay(ribbon(THREE, [[0, 2.3], [0, 2.6], [0, 2.9]], 0.62, 0.054), mats.losa);
  const tomb = G.memorial();
  solid(tomb, 0, 0);
  G.shade(root, 0, 0, 0, 2.4, 1.2, 2.4);
  mark('Campo del Renacimiento', 0, 3.45, 0.2, 'mausoleo de Vin y Elend', 'major');
  const flowers = [], cypress = [], benches = [], apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const BLOOMS = ['#ffffff', '#e4dcff', '#b9c4ff', '#f6d9ec'];
  const bloom = (a, d) => {
    if (AVENUES.some((b) => d > 2.7 && apart(a, b) * d < 0.24) || apart(a, Math.PI / 2) * d < 0.44 || Math.abs(d - 2.9) < 0.24) return;
    const [x, z] = polar(a, d);
    if (Math.abs(x - 0.3) < 1.35 && z < -2.72) return; // la mansión
    flowers.push({ x, z, y: 0.035, ry: r() * 3, s: 0.052 + r() * 0.03, tint: tint(BLOOMS) });
  };
  for (let i = 0; i < 210; i++) bloom((i / 210) * TAU, 2.26 + (i % 4) * 0.105);
  for (let i = 0; i < 24; i++) { // manchones entre el césped
    const a = r() * TAU, d = 3.3 + r() * 1;
    for (let k = 0; k < 12; k++) bloom(a + (r() - 0.5) * 0.26, Math.min(ISLE - 0.16, d + (r() - 0.5) * 0.6));
  }
  put(G.flowers(), flowers, false);
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * TAU, [x, z] = polar(a, 2.2);
    if (apart(a, Math.PI / 2) > 0.3) cypress.push({ x, z, y: 0.02, ry: i, s: 0.072 + r() * 0.014, tint: new THREE.Color(i % 2 ? '#6d9a5c' : '#7fa865') });
  }
  put(G.tree('cipres'), cypress);
  for (const b of AVENUES) for (const k of [-0.2, 0.2]) {
    const [x, z] = polar(b + k, 3.12);
    if (!(Math.abs(x - 0.3) < 1.3 && z < -2.6)) benches.push({ x, z, y: 0.045, ry: -Math.PI / 2 - (b + k), s: C });
  }
  put(G.bench(), benches, false);

  /* los edificios de los libros */
  const place = (piece, x, z, ry, rad, box, text, y, sub) => {
    solid(piece, x, z, ry);
    taken.push([x, z, rad]);
    G.shade(root, x, 0, z, ...box);
    if (text) mark(text, x, y, z, sub);
  };
  place(G.governor(), 0.3, -3.35, 0, 1.4, [2.6, 2, 1.1], 'Mansión del Gobernador', 3.5);
  const [ux, uz] = spot('Universidad');
  place(G.university(), ux + 0.1, uz - 0.4, 0, 2.1, [3, 1.6, 2.6], 'Universidad', 4.8);
  const [sx, sz] = spot('Casa de los Procedimientos');
  place(G.senate(), sx, sz - 0.35, 0, 1.5, [2.4, 2.1, 1.4], 'Casa de los Procedimientos', 3);
  const [px, pz] = spot('Plaza Lestib');
  lay(new THREE.CircleGeometry(1.15, 40).rotateX(-Math.PI / 2).translate(px, 0.03, pz), mats.losa);
  place(G.obelisk(), px, pz, 0.3, 1.15, [0.4, 1.6, 0.4], 'Plaza Lestib', 2.2);
  const [tx, tz] = spot('Mansión Tekiel');
  place(G.manor(0), tx, tz, 0.35, 2.15, [2.6, 1.6, 1.4], 'Mansión Tekiel', 2.6);
  const [lx, lz] = spot('Mansión Ladrian');
  place(G.manor(1), lx, lz, -0.3, 2.15, [2.6, 1.8, 1.4], 'Mansión Ladrian', 2.8);

  // la estación, donde termina la línea del sudoeste
  const T = railway(THREE, G), props = new G.Pieza(), terminal = {}, waiting = [], glows = []; // lo menudo, la gente que espera y las luces
  {
    const [a, b] = rails[2], ry = Math.atan2(a[0] - b[0], a[1] - b[1]);
    const x = a[0] - Math.sin(ry) * 0.6, z = a[1] - Math.cos(ry) * 0.6, st = T.station();
    terminal.at = (u, v) => [x + Math.cos(ry) * u + Math.sin(ry) * v, z - Math.sin(ry) * u + Math.cos(ry) * v];
    terminal.ry = ry;
    solid(st.piece, x, z, ry);
    props.absorb(st.detail, x, 0, z, ry, C);
    for (const [u, y, v, w] of st.people) waiting.push([...terminal.at(u * C, v * C), y * C, w]);
    for (const [u, y, v] of st.lights) glows.push((([p, q]) => [p, y * C, q])(terminal.at(u * C, v * C)));
    for (const k of [1, -0.3, -1.5, -2.7]) taken.push([...terminal.at(0, k), 1.55]);
    for (const k of [-3.9, -4.9, -5.9, -6.9, -8, -9, -10]) taken.push([...terminal.at(0, k), k < -8.5 ? 0.9 : 1.15]);
    // la cabina del señalero y el tanque de agua, a la salida de los andenes
    solid(T.signalbox(), ...terminal.at(1.62, -5.5), ry - Math.PI / 2);
    taken.push([...terminal.at(1.65, -5.5), 0.5]);
    solid(T.watertower(), ...terminal.at(-1.58, -4.6), ry + Math.PI / 2);
    taken.push([...terminal.at(-1.6, -4.6), 0.45]);
    G.shade(root, x, 0, z, 2.6, 1.5, 2.6);
    G.shade(root, ...(([p, q]) => [p, 0, q])(terminal.at(0, -2.4)), 2.4, 1.4, 2.4);
    mark('Estación', x, 4.3, z, null, 'note');
  }

  // La Aldea: el enclave de los terrisanos, cabañas entre árboles
  const [ax, az] = spot('La Aldea');
  lay(new THREE.CircleGeometry(2.1, 40).rotateX(-Math.PI / 2).translate(ax, 0.03, az), mats.pasto);
  taken.push([ax, az, 2.1]);
  put(G.lodge(), [[0, -0.9, 0], [1, -0.2, 1.2], [-1.1, -0.1, -1], [0.7, 1, 2.4], [-0.6, 1.1, -2.6], [0.1, 0.1, 0.4]].map(([x, z, ry]) => ({ x: ax + x, z: az + z, ry, s: C })));
  mark('La Aldea', ax, 1.4, az, 'enclave terrisano', 'note');

  /* los rascacielos */
  const heads = [];
  for (const [n, [kind, h, deg, d]] of SKYLINE.entries()) {
    const a = (deg * Math.PI) / 180, [x, z] = polar(a, d);
    if (hit(x, z, 1.05) || wetAt(x, z, 0.75)) continue;
    // si pisa una avenida, se corre lo justo
    let [X, Z] = [x, z];
    for (let k = 0; k < 12 && onRoad(X, Z, 1.02); k++) [X, Z] = polar(a + (k % 2 ? 1 : -1) * 0.02 * (k + 1), d);
    solid(G.towers[kind](h, n % 4), X, Z, Math.PI / 2 - a);
    taken.push([X, Z, 1.12]);
    G.shade(root, X, 0, Z, 1.4, h * C, 1.4);
    heads.push([X, h * C, Z]);
  }

  /* ---------- puentes ---------- */

  const spans = [], small = [], moats = [], decks = []; // `decks`: por dónde se sube al cruzarlos
  const over = (list, x, z, ry, len, w, H) => {
    list.push({ x, z, ry, s: C, y: list === moats ? 0.003 : 0 }); // los del foso, apenas más altos: sus pilares se cruzan con los de los canales
    decks.push({ x, z, ry, half: (len / 2) * C, w: (w / 2) * C, y: G.deck(len, H) });
  };
  for (const a of CANALS) for (const d of [MOAT + 0.42, 10.2, MID, 19.8, RAD + 0.05]) if (!hit(...polar(a, d), 0)) over(small, ...polar(a, d), -(a + Math.PI / 2), 18, 7, 3.4);
  for (const a of AVENUES) over(moats, ...polar(a, (ISLE + MOAT) / 2), -a, 14, 7, 3.4);
  for (const d of [MOAT + 0.5, 10, MID, 20, RAD - 0.15]) for (const a of [0, Math.PI]) {
    if (d > 21 && !a) continue; // ahí está Eastbridge
    const [x, z] = polar(a, d), [, nz] = river.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b));
    if (inBay(x, z)) continue;
    over(spans, x, nz, Math.PI / 2, 34, 8, 5.2);
    taken.push([x, nz - 1.5, 0.45], [x, nz + 1.5, 0.45]);
  }
  {
    // el camino que rodea la ciudad cruza el río en el campo
    let lo = 0, hi = 0.7;
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2, [x, z] = land.ring(m);
      if (z < farZ(x)) lo = m;
      else hi = m;
    }
    const [x, z] = land.ring(lo), [ux, uz] = land.ring(lo + 0.01);
    over(spans, x, z, -Math.atan2(uz - z, ux - x), 34, 8, 5.2);
  }
  put(G.bridge(18, 7, 3.4), small);

  put(G.bridge(14, 7, 3.4), moats);
  put(G.bridge(34, 8, 5.2), spans);
  const [ex] = spot('Eastbridge');
  const ez = river.reduce((b, p) => (Math.abs(p[0] - ex) < Math.abs(b[0] - ex) ? p : b))[1];
  solid(G.suspension(46), RAD + 0.05, ez, Math.PI / 2);
  taken.push([RAD, ez - 2.3, 0.9], [RAD, ez + 2.3, 0.9]);
  G.shade(root, RAD, 0, ez, 1, 2.2, 3);
  mark('Eastbridge', RAD, 2.8, ez, null, 'note');

  /* ---------- las vías ---------- */

  for (const pts of [...rails, ...sidings]) {
    // lejos de la ciudad alcanza con menos puntos y rieles chatos; en la bruma, con nada
    const runs = [];
    pts.forEach((p, i) => {
      const d = Math.hypot(...p), far = d > 58, run = runs[runs.length - 1];
      if (d > 210) return;
      if (!run || run.far !== far) runs.push({ far, pts: run ? [run.pts[run.pts.length - 1], p] : [p] });
      else if (!far || i % 4 === 0) run.pts.push(p);
    });
    for (const run of runs) if (run.pts.length > 1) {
      lay(T.bed(run.pts, sidings.includes(pts) ? 0.04 : 0), mats.via);
      for (const geo of T.steel(run.pts, run.far)) lay(geo, mats.riel);
    }
  }

  /* ---------- el puerto ---------- */

  const plumes = [], docks = [], H = port(THREE, G), goods = [], rp0 = rng('el-puerto');
  {
    // muelles: [malecón, a cuánto de la punta, largo, qué barco amarra a cada lado]
    const PIERS = [
      [0, 1.5, 3.4, ['carguero', 'velero']], [0, 4.35, 3.2, ['vapor', 'pesquero']],
      [3, 1.05, 4.1, ['pesquero', 'vapor2']], [3, 3.72, 4.1, ['velero', 'carguero2']], [4, 3.9, 3.4, ['pesquero', 'velero']],
    ];
    for (const [qi, s, len, sides] of PIERS) {
      const q = quays[qi], [x, z] = q.on(s), [ox, oz] = q.on(s, 1), nx = ox - x, nz = oz - z, w = 6.4;
      solid(H.jetty(len / C, w), x, z, q.ry, C, WATER + 0.12);
      sides.forEach((kind, i) => {
        const k = i ? 1 : -1, put1 = (piece, out, off, turn) => {
          const [a, b] = q.on(s + k * off, out);
          solid(piece, a, b, q.ry - Math.PI / 2 + (turn ? Math.PI : 0), C, WATER);
          return [a, b];
        };
        if (kind === 'pesquero') for (const o of [0.75, 2.15]) put1(H.smack(false, rp0() < 0.5 ? 'lonaroja' : 'lona'), o + 0.15, 0.55, rp0() < 0.5);
        else {
          const far = len - 1.75, [a, b] = put1(kind.startsWith('vapor') ? H.liner() : kind.startsWith('carguero') ? H.freighter(i ? 'negro' : 'azulado') : H.clipper(false), Math.max(2.25, far + 0.1), 0.76, (qi + i) % 2);
          if (kind !== 'velero') plumes.push([a, 1.35, b, 0.34]);
        }
      });
      for (let i = 0; i < 4; i++) goods.push(['cargo', ...q.on(s + (rp0() - 0.5) * 0.24, 0.5 + i * (len / 4.4)), rp0() * 6, i % 2, WATER + 0.175]);
      for (const o of [1.2, len - 0.35]) goods.push(['farol', ...q.on(s + 0.26, o), q.ry, 0, WATER + 0.175]);
      // la grúa, donde arranca el muelle
      const [cx, cz] = q.on(s + 0.75, -0.4);
      solid(H.portalCrane((rp0() - 0.5) * 0.9), cx, cz, q.ry);
    }
    // detrás del malecón: depósitos, la aduana y el mercado
    const row = [[0, 1.35, 'deposito'], [0, 3.75, 'deposito'], [3, 1.15, 'aduana'], [3, 3.35, 'deposito'], [4, 1.5, 'mercado'], [4, 3.75, 'deposito']];
    row.forEach(([qi, s, kind], i) => {
      const q = quays[qi], back = kind === 'mercado' ? 1.5 : 1.52, [x, z] = q.on(s, -back);
      if (onRail(x, z, 0.55)) return;
      solid(kind === 'aduana' ? H.customs() : kind === 'mercado' ? H.market() : H.warehouse(i), x, z, q.ry);
      docks.push({ x, z });
      const [ux, uz] = q.on(s - 0.62, -back), [vx, vz] = q.on(s + 0.62, -back);
      taken.push([ux, uz, 0.52], [vx, vz, 0.52], [x, z, 0.62]);
      G.shade(root, x, 0, z, 2, 1, 1.2);
    });
    // el malecón mismo no se edifica
    for (const q of quays) for (let s = 0; s <= q.len; s += 0.5) taken.push([...q.on(s, -0.45), 0.42]);
    for (const [qi, s0, kinds] of [[0, 2.35, ['cerrado', 'carbon', 'cerrado']], [3, 1.7, ['cerrado', 'cerrado']], [4, 0.6, ['carbon', 'cerrado', 'carbon']]]) kinds.forEach((k, i) => {
      const [x, z] = quays[qi].on(s0 + i * 0.7, -0.4);
      solid(H.wagon(k), x, z, quays[qi].ry);
    });
    for (const q of quays) for (let s = 0.25; s < q.len - 0.15; s += 0.36) {
      goods.push(['bollard', ...q.on(s, -0.06), 0, 0, 0.055]);
      if (rp0() < 0.5) goods.push(['cargo', ...q.on(s + 0.1, -0.66 - rp0() * 0.08), rp0() * 6, Math.floor(rp0() * 2), 0]);
    }
  }
  // el rompeolas del sur, con su baliza, y el faro en la punta norte
  const mole = [[-35.1, 15], [-37.2, 13], [-38.8, 10.6], [-39.5, 8], [-39.5, 5.6]];
  solid(H.breakwater(mole.map(([x, z]) => [(x + 37) / C, (z - 10) / C])), -37, 10, 0, C, WATER);
  const LIGHT = [-37.6, -8.5];
  solid(H.lighthouse(), ...LIGHT, 0.5, C * 1.15, WATER);

  // fábricas y gasómetros, cerca del puerto y de las vías
  const works = [];
  for (const [x, z, ry] of [[-19.2, -8.6, 0.4], [-17.4, -12.2, 0.7], [-18.4, 9.4, -0.4], [-14.4, 16.4, -0.8], [-20.6, 5.2, -0.2], [-12.2, -17.6, 0.9], [21.4, -14.4, -0.6], [17.6, 18.6, 0.8], [-20.8, -5.2, 0.2]]) {
    if (hit(x, z, 1.35) || wetAt(x, z, 1) || nearBay(x, z, 1.3) || onRail(x, z, 0.9)) continue;
    works.push({ x, z, ry, s: C });
    taken.push([x, z, 1.55]);
    for (const [cx, cz, h] of G.STACKS) plumes.push([x + (cx * Math.cos(ry) + cz * Math.sin(ry)) * C, h * C, z + (-cx * Math.sin(ry) + cz * Math.cos(ry)) * C, 0.72]);
  }
  put(G.factory(), works);
  const tanks = [];
  for (const [x, z] of [[-22, -7.9], [-15.8, 12.8], [-17.6, 13.8], [-21.2, 8.6]]) if (!hit(x, z, 0.9) && !nearBay(x, z, 1) && !wetAt(x, z, 0.7) && !onRail(x, z, 0.8)) {
    tanks.push({ x, z, s: C });
    taken.push([x, z, 1.05]);
  }
  put(G.gasometer(), tanks);

  /* ---------- las casas: manzanas en anillos ---------- */

  const lists = Object.fromEntries(Object.keys(G.homes).map((k) => [k, []]));
  const picks = Object.fromEntries(Object.entries(MIX).map(([z, of]) => [z, Object.entries(of).flatMap(([k, n]) => Array(Math.round(n * 10)).fill(k))]));
  const trees = [], poplars = [], lawns = [], hearths = [];
  const far = [], copse = [];
  const leaf = (x, z, s = 0.09) => (Math.hypot(x, z) > RAD + 3 ? far : trees).push({ x, z, ry: r() * 6, s: s * (0.75 + r() * 0.5), tint: tint(LEAVES) });
  const rows = []; // [radio, hacia afuera, última hilera]
  for (const [from, to, n] of [[MOAT + 0.75, MID - 0.42, 4], [MID + 0.42, RAD - 0.56, 4], [RAD + 0.6, RAD + 2.5, 1]]) {
    const block = (to - from) / n;
    for (let i = 0; i < n; i++) rows.push([from + block * i + 0.46, false, from > RAD], [from + block * (i + 1) - (i < n - 1 ? 0.4 : 0) - 0.46, true, from > RAD]);
  }
  for (const [d, outward, rim] of rows) for (let a = 0, count = 0; a < TAU; ) {
    const [cx, cz] = polar(a, d), q = zone(cx, cz), kind = pick(picks[rim && q === 'noble' ? 'mixto' : q]), w = G.homes[kind][0] * C, turn = (w + 0.03) / d;
    const mid = a + turn / 2, [x, z] = polar(mid, d), ends = [polar(a + 0.04 / d, d), polar(a + turn - 0.04 / d, d)];
    const bad = [[x, z], ...ends, polar(a + turn * 0.27, d), polar(a + turn * 0.73, d)].some(([X, Z]) => wetAt(X, Z) || onRoad(X, Z, 0.06) || hit(X, Z, 0.42) || onRail(X, Z, 0.4) || nearBay(X, Z, 0.9));
    if (bad || (rim && r() < 0.35)) {
      if (rim && !bad && r() < 0.6) leaf(x, z);
      a += 0.16 / d;
      count = 0;
      continue;
    }
    // en los barrios ricos, la hilera de atrás es jardín
    if (q === 'noble' && !outward && !rim) {
      for (let k = 0; k < 2; k++) if (r() < 0.8) leaf(...polar(a + turn * r(), d + (r() - 0.5) * 0.7), 0.1);
      lawns.push([x, z, Math.PI / 2 - mid, w]);
      a += turn;
      continue;
    }
    const s = C * (0.97 + r() * 0.03);
    lists[kind].push({ x, z, ry: Math.PI / 2 - mid + (outward ? 0 : Math.PI), s: [C, s * (0.86 + r() * 0.3), C], tint: tint(kind === 'tienda' ? AWNINGS.map(() => '#ffffff') : TINTS) });
    if (r() < 0.02) hearths.push([x, 1.5, z, 0.3]);
    a += turn;
    if (++count % (6 + Math.floor(r() * 3)) === 0) {
      a += 0.3 / d; // calle que corta la manzana
      if (r() < 0.5) leaf(...polar(a - 0.15 / d, d), 0.06);
    }
  }

  /* ---------- la orilla y las veredas ---------- */

  const clear = (x, z, pad = 0.05) => !hit(x, z, pad) && !nearBay(x, z, 0.25) && !onRail(x, z, 0.12);
  const spansAt = [];
  for (const line of rails) {
    // dónde cruzan el agua las vías: un tramo por cada orilla que tocan
    let run = [];
    const wide = (x, z) => {
      const d = Math.hypot(x, z);
      return d < END + 1 && (Math.abs(z - riverZ(x)) < 1.05 || CANALS.some((a, i) => (Math.cos(a) * x + Math.sin(a) * z > 0 && Math.abs(z * Math.cos(a) - x * Math.sin(a)) < 0.5)));
    };
    for (let i = 1; i < line.length; i++) for (let k = 0; k < 6; k++) {
      const p = [line[i - 1][0] + ((line[i][0] - line[i - 1][0]) * k) / 6, line[i - 1][1] + ((line[i][1] - line[i - 1][1]) * k) / 6];
      if (wide(...p)) run.push(p);
      else {
        if (run.length > 2) {
          const [u, v] = [run[0], run[run.length - 1]];
          spansAt.push({ x: (u[0] + v[0]) / 2, z: (u[1] + v[1]) / 2, ry: -Math.atan2(v[1] - u[1], v[0] - u[0]), len: Math.hypot(v[0] - u[0], v[1] - u[1]) + 0.15 });
        }
        run = [];
      }
    }
  }
  const along = (a) => (s, c) => [Math.cos(a) * s - Math.sin(a) * c, Math.sin(a) * s + Math.cos(a) * c, -a];
  const shores = CANALS.map((a) => ({ at: along(a), half: 0.36, from: MOAT + 0.72, to: RAD + 1.6, beat: MOAT + 1.35, zone, cuts: [...[MOAT + 0.42, 10.2, MID, 19.8, RAD + 0.05].map((d) => [d, 0.4]), [TURN, 0.95]] }));
  for (const k of [-1, 1]) shores.push({
    at: (s, c) => [k * s, riverZ(k * s) + c, -Math.atan2(riverZ(k * s + 0.3) - riverZ(k * s - 0.3), 0.6)],
    half: 0.9, from: MOAT + 1, to: k > 0 ? RAD + 1.6 : 19.6, beat: MOAT + 1.35, zone, cuts: [MOAT + 0.5, 10, MID, 20, RAD].map((d) => [d, 0.55]),
  });
  const shoreline = waterfront(THREE, G, { lines: shores, clear, avenues: AVENUES.map((a) => ({ at: along(a), from: MOAT + 0.9, to: RAD - 0.7 })), bridges: spansAt, C, WATER });
  for (const [x, z, ry, w] of lawns) fixed.absorb(shoreline.garden((w + 0.1) / C, 10), x, 0, z, ry, C);
  for (let i = 0; i < 10; i++) { // la feria de la plaza
    const a = ((i + 0.5) / 10) * TAU, x = px + Math.cos(a) * 0.95, z = pz + Math.sin(a) * 0.95;
    if (!onRoad(x, z, 0) && !wetAt(x, z)) shoreline.stall(x, z, Math.PI / 2 - a, i % 3);
  }
  // las esquinas que quedaron sin casa son placitas: árboles en cantero y algún banco
  {
    const full = [...Object.values(lists).flat(), ...lawns.map(([x, z]) => ({ x, z })), ...shoreline.trees, ...trees];
    const cells = new Map(), key = (x, z) => `${Math.floor(x / 1.5)},${Math.floor(z / 1.5)}`, add = (o) => cells.set(key(o.x, o.z), [...(cells.get(key(o.x, o.z)) ?? []), o]);
    full.forEach(add);
    const lonely = (x, z, gap) => [-1.5, 0, 1.5].every((a) => [-1.5, 0, 1.5].every((b) => (cells.get(key(x + a, z + b)) ?? []).every((o) => Math.hypot(o.x - x, o.z - z) > gap)));
    const rq = rng('las-placitas');
    for (let i = 0; i < 5000; i++) {
      const a = rq() * TAU, d = MOAT + 1.1 + Math.sqrt(rq()) * (RAD - 0.7 - MOAT - 1.1), [x, z] = polar(a, d);
      if (onRoad(x, z, 0.42) || wetAt(x, z, 0.35) || !clear(x, z, 0.3) || !lonely(x, z, 0.98)) continue;
      add({ x, z });
      shoreline.planter(x, z);
      trees.push({ x, z, ry: rq() * 6, s: 0.066 + rq() * 0.02, tint: tint(LEAVES) });
      if (rq() < 0.6) shoreline.benches.push({ x: x + Math.cos(a) * 0.17, z: z + Math.sin(a) * 0.17, ry: Math.PI / 2 - a });
    }
  }
  put(G.barge(), shoreline.moored.map(([x, z, ry]) => ({ x, z, ry, y: WATER - 0.005, s: C })), false);
  for (const { x, z } of shoreline.trees) trees.push({ x, z, ry: r() * 6, s: 0.05 + r() * 0.014, tint: tint(LEAVES) });


  /* ---------- afuera: huertas, chacras, pueblos y arboledas ---------- */

  const rf = rng('el-campos'), K = rural(THREE, G), yards = [], farLamps = [], shrubs = new G.Pieza();
  const outside = (x, z, pad) => Math.hypot(x, z) > RAD + 3 && !basins.some(([p, q]) => Math.hypot(p - x, q - z) < pad + 1.2) && !nearBay(x, z, pad + 1) && Math.abs(z - farZ(x)) > pad + (x > 0 ? 1.4 : -99) && !onRail(x, z, pad);
  const open = (x, z, pad) => land.toRoad(x, z) > 0.22 + pad && !yards.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + pad) && outside(x, z, pad);
  const build3 = (piece, x, z, ry, s = C) => solid(piece, x, z, ry, s, groundY(x, z) - 0.006);
  const plant = (x, z, s, tones = LEAVES, list = far) => list.push({ x, z, y: groundY(x, z) - 0.01, ry: rf() * 6, s: s * (0.75 + rf() * 0.5), tint: new THREE.Color(tones[Math.floor(rf() * tones.length)]) });
  const facing = (x, z, [tx, tz]) => Math.atan2(tx - x, tz - z);
  let houses3 = 0;
  /** Una casa a la vera del camino, con su fondo de césped. */
  const roadside = (x, z, to) => {
    if (!open(x, z, 0.34)) return false;
    const ry = facing(x, z, to), i = houses3++;
    build3(K.cottage(i), x, z, ry);
    yards.push([x, z, 0.52]);
    marks.spot(x - Math.sin(ry) * 0.35, z - Math.cos(ry) * 0.35, 0.85, 'cesped');
    marks.line([[x, z], to], 'tierra', 0.12, 0.9);
    if (rf() < 0.6) plant(x - Math.sin(ry) * 0.75 + (rf() - 0.5) * 0.6, z - Math.cos(ry) * 0.75 + (rf() - 0.5) * 0.6, 0.085);
    if (rf() < 0.3) build3(K.shed(i), x - Math.sin(ry) * 0.72, z - Math.cos(ry) * 0.72, ry, C * 0.8);
    return true;
  };
  for (const pts of rails) marks.line(pts.filter(([x, z]) => Math.hypot(x, z) > RAD + 2 && Math.hypot(x, z) < 130), 'pasto', 1.5);
  for (const [x, z] of basins) marks.spot(x, z, 2.1, 'cesped');
  // las paradas: un andén junto a la vía, cerca de un pueblo, con su camino hasta la ruta
  const halts = [];
  const roadPts = [...Array.from({ length: 500 }, (_, i) => land.ring(land.FROM + (i / 499) * (land.TO - land.FROM))), ...AVENUES.flatMap((a) => Array.from({ length: 90 }, (_, i) => land.radial(a, RAD + 4 + i * 0.4)))].filter(([x, z]) => land.toRoad(x, z) < 0.3);
  for (const [ti, d0, d1] of [[0, 36, 50], [2, 34, 50]]) {
    const way = track(rails[ti]);
    let best = null;
    for (let s = 2; s < way.total - 2; s += 0.3) {
      const { x, z, ry } = way.at(s), d = Math.hypot(x, z);
      if (d < d0 || d > d1) continue;
      for (const turn of [0, Math.PI]) {
        const a = ry + turn, at = (u, v) => [x + Math.cos(a) * u + Math.sin(a) * v, z - Math.sin(a) * u + Math.cos(a) * v];
        const room = Math.min(...[[-1.9, 0.45], [1.9, 0.45], [0, 0.6], [-0.7, 1.05], [0.7, 1.05]].map(([u, v]) => (([p, q]) => (basins.some(([m, n]) => Math.hypot(m - p, n - q) < 1.8) || Math.abs(q - farZ(p)) < 2 ? 0 : land.toRoad(p, q)))(at(u, v))));
        const bend = Math.abs(Math.sin(way.at(s + 1.7).ry - way.at(s - 1.7).ry)), score = Math.min(room, 0.7) * 3 - Math.min(3, room) * 0.25 - bend * 6;
        if (room > 0.5 && (!best || score > best.score)) best = { score, s, x, z, a, at };
      }
    }
    if (!best) continue;
    const { x, z, a, at, s } = best, h = T.halt();
    halts.push({ ti, s, x, z });
    build3(h.piece, x, z, a);
    props.absorb(h.detail, x, groundY(x, z) - 0.006, z, a, C);
    for (const [u, y, v, w] of h.people) waiting.push([...at(u * C, v * C), y * C - 0.015, w]);
    for (const [u, y, v] of h.lights) glows.push((([p, q]) => [p, y * C, q])(at(u * C, v * C)));
    for (const [u, v, q] of [[-1.5, 0.4, 0.7], [1.5, 0.4, 0.7], [0, 0.5, 0.8], [0, 1.1, 0.75]]) yards.push([...at(u, v), q]);
    // hasta la ruta más cercana, sin cruzar las vías
    const door = at(0, 1.35), far3 = (p) => Math.hypot(p[0] - door[0], p[1] - door[1]);
    const to = roadPts.filter((p) => far3(p) < 14 && !Array.from({ length: 30 }, (_, i) => (i + 1) / 30).some((t) => onRail(door[0] + (p[0] - door[0]) * t, door[1] + (p[1] - door[1]) * t, 0.1))).sort((a, b) => far3(a) - far3(b))[0];
    marks.spot(...at(0, 1.35), 0.85, 'tierra');
    if (to) marks.line([at(0, 1.2), to], 'tierra', 0.26, 0.95);
    for (const [u, v] of [[-1.2, 1.15], [1.25, 1.2], [-1.7, 1], [1.8, 0.95]]) plant(...at(u, v), 0.075);
    farLamps.push(at(0.55, 1.45), at(-0.55, 1.45));
  }
  // pueblos, donde el camino de ronda cruza una avenida
  for (const a of [(-5 * Math.PI) / 8, -Math.PI / 8, (3 * Math.PI) / 8]) {
    let d0 = 45;
    for (let i = 0; i < 12; i++) d0 = land.ringAt(a + land.sway(d0));
    const mid = a + land.sway(d0);
    build3(K.hall(), ...land.radial(a, d0 + 1.25, 1.35), facing(...land.radial(a, d0 + 1.25, 1.35), land.radial(a, d0 + 1.25)));
    yards.push([...land.radial(a, d0 + 1.25, 1.35), 0.95]);
    build3(K.well(), ...land.radial(a, d0 - 0.75, -0.75), 0.4);
    yards.push([...land.radial(a, d0 - 0.75, -0.75), 0.45]);
    marks.spot(...land.radial(a, d0), 1.5, 'tierra');
    marks.spot(...land.radial(a, d0 + 1.2, 1.4), 1.7, 'cesped', 0.8);
    for (const [u, v] of [[0.55, 0.42], [-0.55, -0.42], [2.6, 0.4], [-2.6, -0.4]]) farLamps.push(land.radial(a, d0 + u, v));
    for (let s = -4.6; s <= 4.7; s += 1.12) if (Math.abs(s) > 0.8) for (const k of [-1, 1]) {
      if (rf() < 0.9) roadside(...land.radial(a, d0 + s, k * 0.74), land.radial(a, d0 + s));
      if (rf() < 0.85) roadside(...land.ring(mid + s / d0, k * 0.72), land.ring(mid + s / d0));
    }
    for (let i = 0; i < 26; i++) {
      const t = rf() * TAU, q = 1.6 + rf() * 4, [cx, cz] = land.radial(a, d0), x = cx + Math.cos(t) * q, z = cz + Math.sin(t) * q;
      if (open(x, z, 0.12)) plant(x, z, 0.11);
    }
  }
  // las últimas casas, a lo largo de las avenidas que salen
  for (const a of AVENUES) for (let d = RAD + 3.7; d < RAD + 9.5; d += 1.1) for (const k of [-1, 1]) if (rf() < 0.95 - (d - RAD) * 0.05) roadside(...land.radial(a, d, k * 0.72), land.radial(a, d));
  // huertas: galponcitos, invernaderos y frutales
  for (let row = 0; row < 4; row++) for (let i = 0; i < land.PLOTS; i++) {
    const p = land.plot(i, row), [x, z] = p.at(0.5, 0.5), a = -Math.atan2(z, x);
    if (!p.on || !open(x, z, 0.2)) {
      if (open(x, z, 0.1) && rf() < 0.4) plant(...p.at(rf(), rf()), 0.09);
      continue;
    }
    const w = rf();
    if (w < 0.13) build3(K.shed(i), ...p.at(0.27, 0.22), a + Math.PI / 2, C * 0.85);
    else if (w < 0.19) build3(K.greenhouse(), x, z, a);
    else if (w < 0.33) for (const [u, v] of [[0.25, 0.25], [0.75, 0.3], [0.3, 0.75], [0.75, 0.75]]) plant(...p.at(u, v), 0.045);
  }
  // campo por campo
  const REACH = LITE ? 84 : 112, EDGE = RAD + 8.4, mills = [], done = new Set(), herd = { cow: [], sheep: [] }, stooks = [], cocks = [], within3 = (b, x, z) => ((q) => q.b.cx === b.cx && q.b.cz === b.cz && q)(land.parcel(x, z));
  const chores = land.blocks(REACH + 8);
  for (const b of chores) { // primero lo que ocupa lugar
    const [x, z] = b.seed;
    if (!b.tilled || b.wood || b.d < RAD + 10.5 || b.d > 84) continue;
    const luck = land.hash(b.cx, b.cz, 11);
    if (luck > 0.72 && mills.length < 7 && b.d < 66 && mills.every((m) => Math.hypot(m.x - x, m.z - z) > 16) && open(x, z, 0.9)) {
      mills.push({ x, z, y: groundY(x, z), ry: -Math.PI / 2 + (rf() - 0.5) * 0.5 });
      build3(K.mill(), x, z, mills[mills.length - 1].ry);
      yards.push([x, z, 0.85]);
      marks.spot(x, z, 1.25, 'cesped');
      marks.spot(x, z, 0.75, 'tierra');
    } else if (luck < 0.4 && open(x, z, 1.9)) {
      const ry = b.turn + Math.floor(rf() * 4) * (Math.PI / 2), c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + c * u + s * v, z - s * u + c * v], i = Math.floor(rf() * 12);
      marks.spot(x, z, 2.2, 'cesped');
      marks.spot(...at(0.1, 0.15), 1.05, 'tierra');
      build3(K.farmhouse(i), ...at(-0.55, -0.75), ry);
      build3(K.barn(i), ...at(1.02, -0.25), ry + Math.PI / 2);
      build3(K.well(), ...at(-0.2, 0.15), ry);
      build3(K.shed(i), ...at(-1.35, 0.35), ry + Math.PI / 2);
      build3(K.haystack(), ...at(0.75, 0.98), 0);
      build3(K.haystack(), ...at(1.2, 0.85), 1, C * 0.8);
      const pen = new G.Pieza(), [P0, P1, P2, P3] = [[-13, 7], [3, 7], [3, 17], [-13, 17]];
      for (const [p, q] of [[P0, [-7, 7]], [[-4, 7], P1], [P1, P2], [P2, P3], [P3, P0]]) K.fence(pen, p, q);
      build3(pen, x, z, ry);
      for (let k = 0; k < 4; k++) herd[i % 2 ? 'cow' : 'sheep'].push({ x: at(-1.1 + rf() * 1.2, 0.9 + rf() * 0.6), ry: rf() * 6 });
      yards.push([x, z, 1.75]);
      for (let k = 0; k < 9; k++) if (rf() < 0.75) plant(...at(-1.7 + k * 0.42, -1.55 - rf() * 0.3), 0.12);
      if (rf() < 0.4 && b.d < 70) hearths.push([...((q) => [q[0], groundY(...q) + 1.02, q[1]])(at(-0.99, -0.75)), 0.2]);
      // la huella hasta el camino más cercano
      let best = [15];
      for (const a of AVENUES) for (let d = RAD + 4; d < 90; d += 1.5) ((q) => (([dx, dz]) => { const l = Math.hypot(dx, dz); if (l < best[0]) best = [l, q]; })([q[0] - x, q[1] - z]))(land.radial(a, d));
      for (let a = land.FROM; a < land.TO; a += 0.03) ((q) => (([dx, dz]) => { const l = Math.hypot(dx, dz); if (l < best[0]) best = [l, q]; })([q[0] - x, q[1] - z]))(land.ring(a));
      if (best[1]) {
        const [l, [ex2, ez2]] = best, bend = (rf() - 0.5) * 0.25, path = Array.from({ length: 13 }, (_, k) => k / 12).map((t) => [x + (ex2 - x) * t - (ez2 - z) * bend * Math.sin(t * Math.PI), z + (ez2 - z) * t + (ex2 - x) * bend * Math.sin(t * Math.PI)]);
        if (path.every(([p, q]) => outside(p, q, 0))) {
          marks.line(path, 'tierra', 0.24);
          for (let t = 1.8; t < l; t += 0.6) yards.push([...path[Math.round((t / l) * 12)], 0.12]);
        }
      }
    }
  }
  for (const b of chores) {
    const [x0, z0] = b.seed;
    for (const e of land.edges(b)) {
      const key = [b.cx, b.cz, ...e.next].join(), back = [...e.next, b.cx, b.cz].join(), o = land.block(...e.next);
      if (done.has(back) || done.has(key) || (!b.tilled && !o.tilled)) continue;
      done.add(key);
      const len = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), n = Math.max(2, Math.round(len / 1));
      let run = [];
      const flush = () => {
        if (run.length > 1 && e.kind < 0.75) shrubs.add(e.kind < 0.6 ? 'seto' : 'piedra', hedge(THREE, run, e.kind < 0.45 ? { w: 0.062, h: 0.17 } : e.kind < 0.6 ? { w: 0.045, h: 0.11 } : { w: 0.028, h: 0.09, rough: 0.15 }, rf));
        run = [];
      };
      for (let i = 0; i <= n; i++) {
        const x = e.a[0] + ((e.b[0] - e.a[0]) * i) / n, z = e.a[1] + ((e.b[1] - e.a[1]) * i) / n, d = Math.hypot(x, z);
        if (d < EDGE || d > REACH || !open(x, z, 0.06)) {
          flush();
          continue;
        }
        if (d < 80) run.push([x, groundY(x, z), z]);
        if (rf() < (e.kind < 0.45 ? 0.3 : e.kind > 0.92 ? 0.2 : 0.06)) plant(x + (rf() - 0.5) * 0.1, z + (rf() - 0.5) * 0.1, 0.12);
      }
      flush();
    }
    if (b.d < RAD + 7 || b.d > REACH) continue;
    const trees3 = !b.tilled ? 5 : b.wood ? (b.d < 80 ? 46 : 26) : 0;
    for (let i = 0; i < (LITE ? trees3 / 2 : trees3); i++) {
      const t = rf() * TAU, q = Math.sqrt(rf()) * 6.4, x = x0 + Math.cos(t) * q, z = z0 + Math.sin(t) * q;
      if (Math.hypot(x, z) > EDGE && within3(b, x, z) && open(x, z, 0.15)) plant(x, z, b.d < 80 ? 0.15 : 0.19, b.wood ? ['#5c7a3e', '#6a8a44', '#4f6e3a', '#7d9148'] : LEAVES, b.wood && q < 5.4 ? copse : far);
    }
    if (!b.tilled || b.wood) continue;
    // lo que hay en cada parcela
    const c = Math.cos(b.turn), s = Math.sin(b.turn), spot3 = (qx, v) => [x0 + c * qx - s * v, z0 + s * qx + c * v];
    for (let i = -3; i <= 3; i++) {
      const luck = land.hash(b.cx, b.cz, 80 + i), GAP = { trigo: [0.52, 0.62], heno: [1.1, 1.2], pastura: [0.8, 0.8] };
      const probe = [0, 1.2, -1.2, 2.4, -2.4].map((v) => spot3(i * b.w, v)).map((p) => within3(b, ...p)).find((p) => p && p.i === i), gap = probe && GAP[probe.crop];
      if (!gap || luck < 0.35) continue;
      const orchard = probe.crop === 'pastura' && luck > 0.8, kind = luck > 0.58 ? 'cow' : 'sheep';
      for (let v = -8; v <= 8; v += gap[1]) for (let u = -Math.floor((b.w / 2 - 0.2) / gap[0]); u <= (b.w / 2 - 0.2) / gap[0]; u++) {
        const [x, z] = spot3(i * b.w + u * gap[0], v), d = Math.hypot(x, z);
        if (d < EDGE || d > (orchard ? 90 : LITE ? 48 : 60) || !within3(b, x, z) || !open(x, z, 0.15) || land.edges(b).some((e) => distToLine(x, z, [e.a, e.b]) < 0.25)) continue;
        if (orchard) plant(x, z, 0.07, ['#7f9f4c', '#93ab55']);
        else if (probe.crop === 'trigo') stooks.push({ x, z, y: groundY(x, z), ry: rf() * 6, s: C * 1.1 });
        else if (probe.crop === 'heno') rf() < 0.7 && cocks.push({ x, z, y: groundY(x, z), ry: rf() * 6, s: C * 0.55 });
        else if (rf() < 0.24) herd[kind].push({ x: [x + (rf() - 0.5) * 0.5, z + (rf() - 0.5) * 0.5], ry: rf() * 6 });
      }
    }
  }
  // la ribera: juncos y sauces
  for (let x = RAD + 7.6; x < REACH; x += 0.34) for (const k of [-1, 1]) {
    const z = farZ(x) + k * (1.12 + rf() * 0.14);
    if (land.toRoad(x, z) < 0.6 || onRail(x, z, 0.1)) continue;
    if (rf() < 0.62 && x < 75) for (let i = 0; i < 3; i++) shrubs.add('junco', new THREE.ConeGeometry(0.014, 0.12 + rf() * 0.1, 3, 1, true).rotateX((rf() - 0.5) * 0.5).translate(x + (rf() - 0.5) * 0.2, 0.03, z + (rf() - 0.5) * 0.06));
    if (rf() < 0.2) plant(x, farZ(x) + k * (2 + rf() * 0.5), 0.13, ['#8ba85a', '#9db565', '#7f9f52']);
  }
  scatter(condense(K.stook()), stooks, false, true);
  scatter(condense(K.haystack()), cocks, false, true);
  for (const [k, list] of Object.entries(herd)) scatter(condense(K[k]()), list.map((o) => ({ x: o.x[0], z: o.x[1], y: groundY(...o.x), ry: o.ry, s: C * 1.1 })), false, true);
  // las aspas de los molinos
  const blades = condense(K.sails()).instances(mats, mills.map((m) => ({ x: m.x, z: m.z })));
  for (const o of blades.children) o.castShadow = o.frustumCulled = false;
  root.add(blades);
  const hub = new THREE.Matrix4(), whirl = new THREE.Matrix4();
  const spin = (time) => {
    mills.forEach((m, i) => {
      hub.makeRotationY(m.ry).scale(new THREE.Vector3(C, C, C)).setPosition(m.x + Math.sin(m.ry) * 0.36, m.y + 1.34, m.z + Math.cos(m.ry) * 0.36).multiply(whirl.makeRotationZ(time * (0.5 + (i % 3) * 0.07) + i));
      for (const o of blades.children) o.setMatrixAt(i, hub);
    });
    for (const o of blades.children) o.instanceMatrix.needsUpdate = true;
  };
  spin(0);
  // el telégrafo, al costado de las vías
  {
    const poles = [], wires = [];
    for (const pts of rails) {
      let last = null, left = 0;
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l, x = bx + nx * 0.5, z = bz + nz * 0.5, d = Math.hypot(x, z);
        left -= l;
        if (left > 0) continue;
        if (d < RAD + 3.4 || d > 96 || nearBay(x, z, 0.6) || halts.some((h) => Math.hypot(h.x - x, h.z - z) < 3.1) || basins.some(([p, q]) => Math.hypot(p - x, q - z) < 1.3)) {
          last = null;
          continue;
        }
        left = 2.5;
        const y = groundY(x, z), now = { x, z, y, nx, nz };
        poles.push({ x, z, y, ry: -Math.atan2(bz - az, bx - ax), s: C });
        if (last) for (const k of [-0.085, 0.085]) for (let j = 0; j < 5; j++) for (const t of [j / 5, (j + 1) / 5]) wires.push(last.x + last.nx * k + (x + nx * k - last.x - last.nx * k) * t, last.y + 0.67 + (y - last.y) * t - Math.sin(t * Math.PI) * 0.07, last.z + last.nz * k + (z + nz * k - last.z - last.nz * k) * t);
        last = now;
      }
    }
    put(condense(K.pole()), poles, false, true);
    const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)), new THREE.LineBasicMaterial({ color: '#2c2a2a', transparent: true, opacity: 0.6 }));
    lines.userData.small = true;
    root.add(lines);
  }
  marks.texture.needsUpdate = true;
  condense(shrubs);
  // de lejos alcanza con el cerco pintado en el suelo
  const green3 = shrubs.group(mats, { occludes: false });
  for (const o of green3.children) {
    o.userData.small = true;
    o.castShadow = false;
  }
  root.add(green3);

  // arriba de cada azotea, dos cosas al azar: tanques, claraboyas, huertas, ropa tendida…
  {
    const rt = rng('el-azoteas'), up = Object.fromEntries(Object.keys(G.tops).map((k) => [k, []]));
    const FLAT = ['tanque', 'tanque', 'garita', 'claraboya', 'tubos', 'tubos', 'chimeneas'], POOR = ['soga', 'soga', 'huerta'], TIGHT = ['claraboya', 'chimeneas', 'tubos'];
    for (const [k, { y, at, few }] of Object.entries(G.decks)) for (const o of lists[k]) {
      const from = few ? TIGHT : k === 'oficina' ? FLAT : [...FLAT, ...POOR];
      for (const [px, pz] of at) {
        if (rt() < (few ? 0.55 : 0.12) + (LITE ? 0.3 : 0)) continue;
        const c = Math.cos(o.ry), s = Math.sin(o.ry), X = px * C, Z = pz * C;
        up[from[Math.floor(rt() * from.length)]].push({ x: o.x + X * c + Z * s, z: o.z - X * s + Z * c, y: y * o.s[1], ry: o.ry + Math.floor(rt() * 2) * Math.PI, s: C * (few ? 0.72 : 0.85 + rt() * 0.15) });
      }
    }
    for (const [k, list] of Object.entries(up)) put(G.tops[k](), list);
  }
  for (const [k, list] of Object.entries(lists)) {
    const piece = G.homes[k][1]();
    // los toldos llevan su propio color
    if (k === 'tienda') AWNINGS.forEach((c, i) => {
      const own = new G.Pieza();
      for (const [m, parts] of Object.entries(piece.parts)) if (m === 'tela') own.parts.tela = parts.map((g) => g.clone());
      put(own, list.filter((_, j) => j % AWNINGS.length === i).map((o) => ({ ...o, tint: new THREE.Color(c) })), false);
    });
    if (k === 'tienda') delete piece.parts.tela;
    put(piece, list);
  }

  /* ---------- árboles y faroles ---------- */

  for (let i = 0; i < 130; i++) {
    const a = r() * TAU, d = 2.1 + Math.sqrt(r()) * 2.3, [x, z] = polar(a, d);
    if (d > ISLE - 0.25 || (z > 0 && Math.abs(x) < 0.62) || Math.abs(d - 2.9) < 0.28 || hit(x, z, -0.05) || AVENUES.some((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * d < 0.26)) continue;
    leaf(x, z, 0.085);
  }
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU, d = 0.5 + Math.sqrt(r()) * 1.5, [x, z] = polar(a, d);
    if (d > 0.9 || r() < 0.3) leaf(ax + x, az + z, 0.085);
  }
  const lamps = [];
  const free = (x, z) => !sidings.some((pts) => within(x, z, pts, 0.75)) && !wetAt(x, z) && !hit(x, z, 0.05) && !nearBay(x, z, 0.3) && !onRail(x, z, 0.12);
  for (const a of AVENUES) for (let d = MOAT + 0.9, i = 0; d < RAD - 0.6; d += 0.42, i++) for (const k of [-1, 1]) {
    const [x, z] = along(a)(d, k * (STREETS.avenue + 0.075));
    if (!free(x, z)) continue;
    if (i % 3 === 0) lamps.push({ x, z, ry: Math.PI / 2 - a, s: C * 0.95, two: true });
    else poplars.push({ x, z, ry: r() * 6, s: 0.066 + r() * 0.014, tint: tint(LEAVES) });
  }
  for (const [d, off] of [[RAD + 0.05, STREETS.outer + 0.09], [MID, STREETS.middle + 0.08]]) for (let i = 0, n = Math.round((TAU * d) / 1.15); i < n; i++) {
    const a = (i / n) * TAU, [x, z] = polar(a, d + (i % 2 ? off : -off));
    if (free(x, z)) lamps.push({ x, z, ry: Math.PI / 2 - a, s: C * 0.95 });
  }
  for (const a of AVENUES) for (const d of [2.68, 3.6]) {
    const [x, z] = polar(a + 0.12, d);
    lamps.push({ x, z, ry: -a, s: C * 0.8 });
  }
  for (const l of shoreline.lamps) lamps.push({ ...l, s: C * 0.85 });
  for (const [x, z, ry] of portLamps) lamps.push({ x, z, ry, s: C });
  for (const [x, z] of farLamps) lamps.push({ x, z, ry: 0, s: C });
  for (const [kind, x, z, ry, i, y] of goods) {
    if (kind === 'farol') lamps.push({ x, z, y, ry, s: C * 0.85 });
    else shoreline.thing(kind, x, z, ry, y, i);
  }
  put(G.bench(), shoreline.benches.map((b) => ({ ...b, s: C })), false, true);
  put(G.tree('roble'), trees, true, true);
  // de lejos, los árboles de la ciudad son más simples
  const plainTrees = G.tree('lejos').instances(mats, [...trees.map((o) => ({ ...o, s: o.s * 1.2 })), ...poplars.map((o) => ({ ...o, s: [o.s * 0.85, o.s * 1.3, o.s * 0.85] }))]);
  for (const o of plainTrees.children) o.castShadow = o.visible = false;
  root.add(plainTrees);
  scatter(G.tree('lejos'), far);
  scatter(G.tree('monte'), copse, false);
  put(G.tree('tilo'), poplars, true, true);
  put(G.lamp(), lamps.filter((l) => !l.two), false);
  put(G.lampDouble(), lamps.filter((l) => l.two), false);
  const halo = canvasTexture(THREE, 64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,232,180,0.95)');
    gr.addColorStop(0.22, 'rgba(255,196,110,0.4)');
    gr.addColorStop(1, 'rgba(255,160,70,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  });
  const spots = [...tomb.lights.map(([x, y, z]) => [x * C, y * C, z * C]), ...lamps.map((l) => [l.x, (l.y ?? 0) + (l.two ? 0.54 : 0.45), l.z]), [LIGHT[0], WATER + 26 * C * 1.15, LIGHT[1]], [mole[4][0], WATER + 0.92, mole[4][1]], ...glows, ...heads.map(([x, y, z]) => [x, y + 0.9, z])];
  root.add(new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spots.flat(), 3)),
    new THREE.PointsMaterial({ map: halo, size: night ? 1.25 : 0.8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: look.halo, fog: false }),
  ));
  if (night) {
    const rs = rng('el-estrellas'), pos = [];
    for (let i = 0; i < 900; i++) {
      const a = rs() * TAU, e = 0.12 + rs() * 1.3;
      pos.push(Math.cos(a) * Math.cos(e) * 2200, Math.sin(e) * 2200, Math.sin(a) * Math.cos(e) * 2200);
    }
    const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: '#dfe6ff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.75, fog: false, depthWrite: false }));
    stars.renderOrder = -0.7;
    root.add(stars);
  }

  /* ---------- lo que se mueve: todo da la vuelta por un recorrido cerrado ---------- */

  // cuánto sube el camino en cada punto: los puentes y el cruce de las vías
  const roadY = (x, z) => {
    let y = 0;
    for (const b of decks) {
      const dx = x - b.x, dz = z - b.z, u = Math.abs(dx * Math.cos(b.ry) - dz * Math.sin(b.ry)), v = Math.abs(dx * Math.sin(b.ry) + dz * Math.cos(b.ry));
      if (u < b.half && v < b.w) y = Math.max(y, b.y(u / C) * C);
    }
    if (Math.abs(x - RAD) < 0.6) y = Math.max(y, Math.min(0.55, Math.max(0, 3.2 - Math.abs(z - ez)) * 0.6));
    for (const pts of [...close, ...sidings]) if (within(x, z, pts, 0.7)) y = Math.max(y, 0.01 + 0.112 * Math.min(1, (0.7 - distToLine(x, z, pts)) / 0.4));
    return y;
  };
  // las copias de un mismo vehículo se dibujan de una vez; `moved` las lleva adonde se las puso
  const fleets = [], TINTED = new Set(['pintura', 'ropa', 'toldo']);
  const moving = (piece, n, colors, small = false) => {
    const g = condense(piece, TINTED).instances(mats, Array.from({ length: n }, (_, i) => ({ x: 0, z: 0, tint: colors && new THREE.Color(colors[i % colors.length]) })));
    Object.keys(piece.parts).forEach((m, i) => {
      const o = g.children[i];
      if (o && !TINTED.has(m)) o.instanceColor = null;
    });
    for (const o of g.children) o.castShadow = o.frustumCulled = false;
    root.add(g);
    const cars = Array.from({ length: n }, () => new THREE.Object3D());
    for (const c of cars) {
      c.scale.setScalar(C);
      c.rotation.order = 'YXZ';
    }
    if (small) for (const o of g.children) o.userData.small = true;
    fleets.push([g.children, [...cars]]);
    return cars;
  };
  const moved = () => {
    for (const [meshes, cars] of fleets) {
      if (!meshes[0].visible) continue;
      cars.forEach((c, i) => {
        c.updateMatrix();
        for (const m of meshes) m.setMatrixAt(i, c.matrix);
      });
      for (const m of meshes) m.instanceMatrix.needsUpdate = true;
    }
  };
  const drop = (o, p, y = 0) => {
    o.position.set(p.x, p.y + y, p.z);
    o.rotation.set(0, p.ry, p.tilt);
  };

  // los trenes llevan una locomotora en cada punta: van, paran, y vuelven con la otra adelante.
  // El del norte es el rápido, por el sur va el de carga, y el que llega a la estación es el local
  const LIVERY = { rapido: ['#234a3c', '#5d2226'], carga: ['#2d3034'], local: ['#7b2a25', '#7b2a25'], azul: ['#243f63', '#2d4a6e'] };
  const FREIGHT = { cerrado: ['#7a4030', '#6b5a40', '#53604c'], carbon: ['#4c4a4a', '#5b4334'], tanque: ['#8f8d86', '#3f4347'], troncos: ['#ffffff'], cola: ['#a3392c'] };
  const seats = (n) => Array(n).fill('pasajeros');
  const consists = [
    { line: 0, v: 2.3, from: 22, paint: 'rapido', cars: ['correo', ...seats(LITE ? 4 : 5)] },
    { line: 1, v: 1.9, from: 60, paint: 'carga', cars: ['cerrado', 'carbon', 'carbon', 'tanque', 'cerrado', 'troncos', 'tanque', 'cerrado', 'cola'].slice(LITE ? 3 : 0) },
    { line: 2, v: 1.8, from: 0, paint: 'local', cars: seats(3) },
    // los que esperan turno en las vías de al lado
    { siding: 0, paint: 'azul', cars: seats(3), engine: true },
    { siding: 1, paint: 'rapido', cars: [...seats(2), 'correo'] },
  ];
  const stock = {}, order = (kind, tint) => (stock[kind] ??= []).push(tint);
  consists.forEach((q) => {
    const [loco, paint = loco] = LIVERY[q.paint];
    q.kinds = q.siding === undefined ? ['engine', ...q.cars, 'engine'] : [...(q.engine ? ['engine'] : []), ...q.cars];
    q.at = q.kinds.map((k, i) => [k, order(k, k === 'engine' ? loco : FREIGHT[k] ? FREIGHT[k][i % FREIGHT[k].length] : paint) - 1]);
  });
  const rolling = Object.fromEntries(Object.entries(stock).map(([k, tints]) => [k, moving(k === 'engine' ? T.engine() : FREIGHT[k] ? T.wagon(k) : T.coach(k), tints.length, tints)]));
  const halfOf = (k) => (HALF[k] ?? (FREIGHT[k] ? HALF.freight : HALF.coach)) * C;
  const nEngines = stock.engine.length, wheels = moving(T.driver(), nEngines * 6, null, true), rods = moving(T.rod(), nEngines * 2, null, true);
  /** Las ruedas y las bielas siguen a su locomotora y giran lo que ella avanzó. */
  const roll = (i, run) => {
    const e = rolling.engine[i], c = Math.cos(e.rotation.y), s = Math.sin(e.rotation.y);
    const set = (o, u, y, v, turn) => {
      o.position.set(e.position.x + (c * u + s * v) * C, e.position.y + y * C, e.position.z + (-s * u + c * v) * C);
      o.rotation.set(0, e.rotation.y, turn);
    };
    [-1, 1].forEach((k, side) => {
      const a = -run / (WHEELS.r * C) + (side * Math.PI) / 2;
      WHEELS.at.forEach((u, j) => set(wheels[i * 6 + side * 3 + j], u, WHEELS.r, k * WHEELS.z, a));
      set(rods[i * 2 + side], WHEELS.at[1] + Math.cos(a) * WHEELS.crank, WHEELS.r + Math.sin(a) * WHEELS.crank, k * (WHEELS.z + 0.2), 0);
    });
  };
  const steam = steamTrail(THREE, root, look.smoke);
  const trains = [];
  for (const q of consists) {
    const cars = q.at.map(([k, i]) => rolling[k][i]), off = [0];
    for (let i = 1; i < cars.length; i++) off.push(off[i - 1] + halfOf(q.kinds[i - 1]) + halfOf(q.kinds[i]));
    if (q.siding !== undefined) {
      const way = track(sidings[q.siding]);
      cars.forEach((c, i) => {
        drop(c, way.at(0.2 + halfOf(q.kinds[0]) + off[i]), RAIL * C);
        if (q.kinds[i] === 'engine') {
          c.rotation.y += Math.PI;
          roll(q.at[i][1], 0.3);
        }
      });
      continue;
    }
    const pts = rails[q.line], way = track(pts), long = off[off.length - 1];
    // la punta lejana queda en la bruma, bien afuera de la ciudad
    const near = pts.map(([x, z], i) => (Math.hypot(x, z) < 120 ? way.acc[i] : null)).filter((s) => s !== null), lo = near[0] + 0.8, hi = near[near.length - 1] - long - 0.75;
    trains.push({
      way, cars, off, long, lo, hi, V: q.v, v: q.from ? q.v : 0, s: Math.min(hi, lo + q.from), dir: 1, rest: 0, puff: 0, ends: [q.at[0][1], q.at[q.at.length - 1][1]],
      stops: halts.filter((h) => h.ti === q.line).map((h) => h.s - long / 2), last: null,
    });
  }
  const headlight = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(trains.length * 3), 3));
  {
    const o = new THREE.Points(headlight, new THREE.PointsMaterial({ map: halo, size: night ? 2.1 : 0.9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: look.halo, fog: false }));
    o.frustumCulled = false;
    root.add(o);
  }
  const moveTrain = (tr, dt, n) => {
    // hasta dónde puede seguir: la punta de la línea, o la parada que tenga adelante
    let left = tr.dir > 0 ? tr.hi - tr.s : tr.s - tr.lo, halt = null;
    if (tr.last !== null && Math.abs(tr.s - tr.last) > 1.5) tr.last = null;
    for (const s of tr.stops) if (s !== tr.last && (s - tr.s) * tr.dir > -0.02 && (s - tr.s) * tr.dir < left) {
      left = Math.max(0, (s - tr.s) * tr.dir);
      halt = s;
    }
    if (tr.rest > 0) tr.rest -= dt;
    else if (left < 0.02) {
      if (halt === null) tr.dir *= -1;
      tr.last = halt;
      tr.rest = halt === null ? 8 : 6;
      tr.v = 0;
    } else {
      tr.v = Math.min(tr.V, tr.v + dt * 0.35, Math.sqrt(0.6 * left) + 0.02);
      tr.s += Math.min(left, tr.v * dt) * tr.dir;
    }
    tr.cars.forEach((c, i) => {
      drop(c, tr.way.at(tr.s + tr.off[i]), RAIL * C);
      if (!i) c.rotation.y += Math.PI;
    });
    roll(tr.ends[0], -tr.s);
    roll(tr.ends[1], tr.s);
    const c = tr.cars[tr.dir > 0 ? tr.cars.length - 1 : 0], fx = Math.cos(c.rotation.y), fz = -Math.sin(c.rotation.y);
    headlight.attributes.position.setXYZ(n, c.position.x + fx * 0.62, c.position.y + 0.368, c.position.z + fz * 0.62);
    headlight.attributes.position.needsUpdate = true;
    if ((tr.puff -= dt * (0.35 + tr.v)) < 0) {
      tr.puff = 0.5;
      steam.emit(c.position.x + fx * 0.52, c.position.y + 0.5, c.position.z + fz * 0.52);
    }
  };
  // las señales: el brazo sube cuando viene un tren y vuelve a caer cuando pasó
  const semaphores = [];
  trains.forEach((tr, ti) => {
    const plant = (s, o, up) => {
      const { x, z, ry } = tr.way.at(s), px = x + Math.sin(ry) * o, pz = z + Math.cos(ry) * o;
      if (!nearBay(px, pz, 0.3) && !basins.some(([p, q]) => Math.hypot(p - px, q - pz) < 1.2) && !onRoad(px, pz, 0.05) && land.toRoad(px, pz) > 0.3) semaphores.push({ tr, s, x: px, z: pz, ry: ry + Math.PI / 2, up, a: 0 });
    };
    if (ti === 2) for (const k of [-1, 1]) plant(6.35, k * 1.14);
    tr.way.acc.forEach((s, i) => {
      if (!i) return;
      const d = Math.hypot(...tr.way.pts[i]), b = Math.hypot(...tr.way.pts[i - 1]);
      if ((d > RAD + 5) !== (b > RAD + 5)) plant(s, 0.46);
    });
    for (const h of halts) if (h.ti === consists[ti].line) for (const k of [-1, 1]) plant(h.s + k * 2.6, 0.46);
  });
  put(T.signal(), semaphores.map((o) => ({ ...o, s: C })), true, true);
  const flags = moving(T.arm(), semaphores.length, null, true);
  const moveSignals = (dt) => semaphores.forEach((o, i) => {
    const { tr } = o, a = tr.s - 0.6, b = tr.s + tr.long + 0.6, far2 = o.s > b ? (tr.dir > 0 ? o.s - b : 99) : o.s < a ? (tr.dir < 0 ? a - o.s : 99) : 0;
    o.a += ((tr.rest <= 0 && far2 < 13 ? 0.8 : 0) - o.a) * Math.min(1, dt * 3);
    flags[i].position.set(o.x, 0.62, o.z);
    flags[i].rotation.set(0, o.ry, o.a);
  });
  // los pasos a nivel: quién cruza, con qué ancho, y sus dos barreras
  const crossings = [];
  const crossingAt = (x, z, ry, tr, w) => {
    let c = crossings.find((q) => Math.hypot(q.x - x, q.z - z) < 0.5);
    if (!c) {
      const s = tr.way.acc[tr.way.pts.reduce((b, p, i) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(tr.way.pts[b][0] - x, tr.way.pts[b][1] - z) ? i : b), 0)];
      const half = tr === trains[2] && sidings.some((pts) => within(x, z, pts, 1)) ? SIDE * C : 0, slant = 1 / Math.max(0.4, Math.abs(Math.sin(tr.way.at(s).ry - ry))) - 1;
      // si la calle corta la vía en diagonal, hay que frenar más lejos (`pad`)
      crossings.push((c = { x, z, ry, tr, w, s, half, slant, pad: half + slant * 0.6, busy: false, soon: false, a: 1.4 }));
    }
    return c;
  };
  /** Dónde corta las vías un recorrido: ahí hay que frenar si viene un tren. */
  const railStops = (way, w) => trains.flatMap((tr) => {
    const list = [];
    let best = null; // el punto más cercano al eje de la vía, en cada pasada
    way.pts.forEach(([x, z], i) => {
      const d = Math.hypot(x, z) < 80 && within(x, z, tr.way.pts, 0.12) ? distToLine(x, z, tr.way.pts) : null;
      if (d !== null && (!best || d < best.d)) best = { d, x, z, i };
      if (d === null && best) {
        list.push({ s: way.acc[best.i], x: best.x, z: best.z, gate: crossingAt(best.x, best.z, way.at(way.acc[best.i]).ry, tr, w) });
        best = null;
      }
    });
    return list;
  });
  const ahead = (from, to, all) => (((to - from) % all) + all) % all;
  /** ¿Está llegando a una barrera baja? Los carros, que tardan en cruzar, ni entran si hay un tren en camino. */
  const held = (s, stops, all, slow) => stops?.some((p) => p.gate && (slow ? p.gate.soon : p.gate.busy) && ((g) => g > 0.72 + p.gate.pad && g < 1.1 + p.gate.pad)(ahead(s, p.s, all)));

  // los automóviles: cada octante tiene su vuelta (sale por una avenida, sigue el
  // anillo y vuelve por la otra), y el anillo del medio, una en cada sentido
  const steps = (len, fn) => ((n) => Array.from({ length: n + 1 }, (_, i) => fn(i / n)))(Math.max(1, Math.ceil(Math.abs(len) / 0.12)));
  const arc = (d, a0, a1) => steps((a1 - a0) * d, (t) => polar(a0 + (a1 - a0) * t, d));
  const lane = (a, d0, d1, k) => steps(d1 - d0, (t) => (([x, z]) => [x - Math.sin(a) * k, z + Math.cos(a) * k])(polar(a, d0 + (d1 - d0) * t)));
  const OFF = 0.15, OUT = RAD + 0.05 - OFF, IN = MOAT + 0.42 + 0.12, BEND = 0.3;
  const loops = [];
  for (const a of AVENUES) {
    const b = a + Math.PI / 4, ring = arc(OUT, a + (OFF + BEND) / OUT, b - (OFF + BEND) / OUT).map(([x, z]) => {
      const k = x > 0 ? 1 - THREE.MathUtils.smoothstep(Math.abs(z - ez), 3.2, 4.6) : 0; // Eastbridge es recto
      return [x + (OUT - x) * k, z];
    });
    if (ring.some(([x, z]) => inBay(x - 0.2, z) || (x < 0 && docks.some((q) => Math.hypot(q.x - x, q.z - z) < 0.85)))) continue; // ahí el anillo se corta en el puerto
    loops.push({ ways: [lane(a, IN + BEND, OUT - BEND, OFF), ring, lane(b, OUT - BEND, IN + BEND, -OFF), arc(IN, b - (OFF + BEND) / IN, a + (OFF + BEND) / IN)], n: LITE ? 4 : 8 });
  }
  const feeders = loops.length;
  loops.push({ ways: [arc(MID - 0.14, 0, TAU).slice(1)], n: LITE ? 6 : 12 }, { ways: [arc(MID + 0.14, TAU, 0).slice(1)], n: LITE ? 6 : 12 });
  const total = loops.reduce((s, l) => s + l.n, 0), PAINT = ['#8c2f2a', '#2f4a68', '#3a5a42', '#34343a', '#c9b78c', '#6d4a2e', '#7a1f3a'];
  const pool = [['cerrado', 0.5], ['abierto', 0.28], ['reparto', 0.22]].flatMap(([k, part]) => moving(G.motorcar(k), Math.ceil(total * part) + 1, PAINT));
  const rp = rng('el-autos');
  const drives = loops.map(({ ways, n }, li) => {
    const pts = soften(ways.flat(), 1), way = track(pts, { closed: true, height: roadY });
    // dónde esperar: en los pasos a nivel y, en el anillo, a quien sale por la avenida
    const stops = railStops(way, li < feeders ? 6 : 5);
    if (li >= feeders) for (const a of AVENUES) {
      const [x, z] = polar(a, MID), i = pts.reduce((b, p, j) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(pts[b][0] - x, pts[b][1] - z) ? j : b), 0);
      stops.push({ s: way.acc[i], x, z });
    }
    return { way, stops, cars: Array.from({ length: n }, (_, i) => ({ s: ((i + rp() * 0.5) / n) * way.total, v: 0.5, o: pool.splice(Math.floor(rp() * pool.length), 1)[0] })) };
  });
  for (const o of pool) o.position.y = -50; // los que sobran
  const SPEED = 0.55;
  const moveAutos = (dt) => {
    for (const { stops } of drives) for (const p of stops) if (!p.gate) p.busy = drives.slice(0, feeders).some((d) => d.cars.some(({ o }) => {
        // el que viene llegando, o el que todavía no terminó de pasar
        const dx = p.x - o.position.x, dz = p.z - o.position.z, to = dx * Math.cos(o.rotation.y) - dz * Math.sin(o.rotation.y);
        return dx * dx + dz * dz < 1.7 && to > -0.45;
      }));
    for (const { way, stops, cars } of drives) cars.forEach((c, i) => {
      const next = cars[(i + 1) % cars.length];
      const hold = (cars.length > 1 && ahead(c.s, next.s, way.total) < 0.75) || held(c.s, stops, way.total) || stops.some((p) => p.busy && ((g) => g > 0.47 && g < 0.82)(ahead(c.s, p.s, way.total)));
      c.v = hold ? Math.max(0, c.v - dt * 1.6) : Math.min(SPEED, c.v + dt * 0.5);
      c.s += c.v * dt;
      drop(c.o, way.at(c.s));
    });
  };

  // barcazas por el río y lanchas por los canales, siempre por su mano
  const fleet = [];
  const sail = (pts, boats, v, y, height, road = 0) => {
    const way = track(soften(pts, 1), { closed: true, height }), stops = road ? railStops(way, road) : null;
    boats.forEach((o, i) => fleet.push({ way, o, v, y, stops, s: ((i + 0.35) / boats.length) * way.total }));
  };
  const barges = moving(G.barge(), 7);
  const reach = east.filter(([x, z]) => Math.hypot(x, z) > MOAT + 2.4 && x < 62).sort((a, b) => a[0] - b[0]);
  sail(thereAndBack(reach, () => 0.34), barges.splice(0, 4), 0.32, WATER - 0.005);
  const mouth = west.filter(([x, z]) => Math.hypot(x, z) > MOAT + 2.4).sort((a, b) => b[0] - a[0]), [wx, wz] = mouth[mouth.length - 1];
  const bayRun = [...mouth, ...Array.from({ length: 14 }, (_, i) => [wx - (i + 1) * 0.4, wz])];
  sail(thereAndBack(bayRun, (i) => 0.34 + THREE.MathUtils.smoothstep(i, bayRun.length - 14, bayRun.length - 1) * 0.75), barges, 0.32, WATER - 0.005);
  {
    // las lanchas recorren uno por uno los canales, pasando por el foso
    const order = [...CANALS].sort((a, b) => b - a), k = 0.13, moat = (ISLE + MOAT) / 2, tour = [];
    order.forEach((a, i) => {
      const next = order[(i + 1) % order.length] - (i === order.length - 1 ? TAU : 0);
      tour.push(...lane(a, MOAT + 0.2, TURN - 0.62, k));
      for (let j = 0; j <= 24; j++) {
        const t = 0.35 + (j / 24) * (TAU - 0.7), f = TURN - Math.cos(t) * 0.42, s = Math.sin(t) * 0.42;
        tour.push([Math.cos(a) * f - Math.sin(a) * s, Math.sin(a) * f + Math.cos(a) * s]);
      }
      tour.push(...lane(a, TURN - 0.62, MOAT + 0.2, -k), ...arc(moat, a - 0.09, next + 0.09));
    });
    sail(tour, moving(G.launch(), LITE ? 6 : 11, ['#c9584a', '#e9dfc4', '#4f7f9a', '#d8b25a']), 0.3, WATER - 0.015);
  }
  const loopOf = (cx, cz, a, b) => Array.from({ length: 90 }, (_, i) => [cx + Math.cos((i / 90) * TAU) * a, cz + Math.sin((i / 90) * TAU) * b]);
  // la bahía: un vapor entra y sale, los veleros dan la vuelta, los pesqueros faenan
  const lineAt = Array.from({ length: 60 }, (_, i) => [-42.6 - i, -0.4 - i * 0.12]);
  const steamers = moving(H.liner(true), 2);
  sail(thereAndBack(lineAt, () => 2.7), steamers, 0.42, WATER);
  sail(loopOf(-68, 21, 13, 7.5), moving(H.clipper(true), LITE ? 1 : 2), 0.42, WATER);
  sail(loopOf(-46.5, 12.5, 4.2, 3.2), moving(H.smack(true, 'lonaroja'), 2), 0.24, WATER);
  sail(loopOf(-47, 22, 3.6, 3), moving(H.smack(true, 'lona'), 2).reverse(), 0.22, WATER);
  sail(loopOf(-36.2, 3.1, 2.1, 1.2), moving(H.tug(), 1), 0.26, WATER);
  for (const [cx, cz, a, b, y, n] of [[-29, 5, 3.4, 2.6, 2.1, 5], [-38, 8, 4.4, 3, 1.5, 5], [-35, -6, 4, 2.4, 3.2, 4]]) sail(loopOf(cx, cz, a, b), moving(H.gull(), n, null, true), 0.75, y);
  for (const [x, z] of [[-41.2, 3.6], [-41.2, -5.2], [-50, 4.6], [-50, -6.4]]) solid(H.buoy(), x, z, 0, C, WATER);

  // y la gente, por el sendero del parque
  sail(loopOf(0, 0, 2.86, 2.86), moving(G.walker(false), 13, ['#3a3f52', '#5a4636', '#2f2f35', '#4d5a48']), 0.07, 0.055);
  sail(loopOf(0, 0, 2.95, 2.95).reverse(), moving(G.walker(true), 13, ['#8c4a4a', '#3f5f7a', '#e2d6c0', '#6a4a72']), 0.06, 0.055);
  // por las veredas y las costaneras, ida y vuelta por la derecha
  {
    const rw = rng('el-paseo'), ways = shoreline.walks.map((w) => [w, 0.035]);
    for (const run of [quays.slice(0, 2), quays.slice(2)]) ways.push([run.flatMap((q, i) => cutLine(q.on(i ? 0.12 : 0.2, -0.115), q.on(q.len - 0.12, -0.115), 0.3)), 0.06]);
    for (const a of AVENUES) for (const [d0, d1] of [[MOAT + 0.95, MID - 0.45], [MID + 0.45, RAD - 0.5]]) for (const k of [-1, 1]) {
      const pts = steps(d1 - d0, (t) => along(a)(d0 + (d1 - d0) * t, k * 0.4).slice(0, 2));
      if (pts.every(([x, z]) => clear(x, z, 0.02) && !wetAt(x, z))) ways.push([pts, 0.012], [pts, 0.012]);
    }
    const n = Math.min(ways.length, LITE ? 30 : 100), COATS = ['#3a3f52', '#5a4636', '#2f2f35', '#4d5a48', '#6b5a44'], GOWNS = ['#8c4a4a', '#3f5f7a', '#e2d6c0', '#6a4a72', '#a98a4e'];
    const crowd = [moving(G.walker(false), Math.ceil(n / 2) + 6, COATS, true), moving(G.walker(true), Math.ceil(n / 2) + 6, GOWNS, true)];
    for (let i = 0; i < n; i++) {
      const [pts, off] = ways.splice(Math.floor(rw() * ways.length), 1)[0], way = track(thereAndBack(pts, () => off), { closed: true });
      fleet.push({ way, o: crowd[i % 2].pop(), v: 0.045 + rw() * 0.03, y: 0.003, s: rw() * way.total });
    }
    // y por los andenes de la estación
    crowd.flat().forEach((o, i) => {
      const u = (i % 2 ? 1 : -1) * 0.41, way = track(thereAndBack(cutLine(terminal.at(u, 0.4), terminal.at(u, -4.8), 0.3), () => 0.1 + (i % 3) * 0.04), { closed: true });
      fleet.push({ way, o, v: 0.05 + rw() * 0.03, y: T.PY * C, s: rw() * way.total });
    });
  }
  // por el campo: automóviles en el camino que rodea la ciudad y carros de heno en los que salen de ella
  {
    const around = Array.from({ length: 700 }, (_, i) => land.ring(land.FROM + 0.03 + (i / 699) * (land.TO - land.FROM - 0.06))), up = (x, z) => roadY(x, z) + 0.002;
    sail(thereAndBack(around, () => 0.09), moving(G.motorcar('abierto'), LITE ? 5 : 9, PAINT, true), 0.42, 0, up, 3.6);
    const out = AVENUES.filter((a) => outside(...land.radial(a, 44), 0.3)), carts = moving(K.wain(), out.length, null, true);
    out.forEach((a, i) => sail(thereAndBack(Array.from({ length: 60 }, (_, j) => land.radial(a, RAD + 3.4 + (j / 59) * 19)), () => 0.09), [carts[i]], 0.075 + (i % 3) * 0.012, 0, up, 3));
  }
  const moveBoats = (dt) => {
    for (const b of fleet) {
      if (!b.stops || !held(b.s, b.stops, b.way.total, b.v < 0.2)) b.s += dt * b.v;
      drop(b.o, b.way.at(b.s), b.y);
    }
  };

  // los pasos a nivel, con sus barreras
  {
    const posts = [];
    for (const c of crossings) {
      const { x, z, ry, w, half, pad, slant } = c, fx = Math.cos(ry), fz = -Math.sin(ry);
      fixed.absorb(T.crossing(w, half / C + slant * 2.9, w < 5 ? 'tierra2' : 'calle'), x, 0, z, ry, C);
      // cada barrera, a la derecha del que llega; si ahí pasa la vía, enfrente
      c.arms = [-1, 1].flatMap((k) => [-k, k].map((q) => {
        const e = q * (w / 2 + 0.7) * C;
        return { x: x + fx * k * (0.52 + pad) + Math.sin(ry) * e, z: z + fz * k * (0.52 + pad) + Math.cos(ry) * e, ry: ry + (q * Math.PI) / 2, s: C };
      }).filter((a) => !onRail(a.x, a.z, 0.02) && !hit(a.x, a.z, -0.4)).slice(0, 1));
      posts.push(...c.arms);
    }
    put(T.gatePost(), posts, true, true);
    const arms = moving(T.gate(), posts.length, null, true);
    crossings.forEach((c) => {
      c.arms.forEach((a) => {
        a.o = arms.pop();
        a.o.position.set(a.x, 0.17, a.z);
        a.o.scale.x = (C * (c.w + 0.6)) / 6.6;
      });
    });
  }
  const moveGates = (dt) => {
    for (const c of crossings) {
      const { tr } = c, gap = c.s > tr.s + tr.long ? c.s - tr.s - tr.long : c.s < tr.s ? tr.s - c.s : 0, comes = gap === 0 || c.s > tr.s === tr.dir > 0;
      c.busy = gap < 1 + c.slant * 0.5 || (comes && tr.rest < 3 && gap < 9.5 + c.slant * 4);
      c.soon = c.busy || (comes && gap < 40);
      c.a += ((c.busy ? 0 : 1.4) - c.a) * Math.min(1, dt * 2.4);
      for (const { o, ry } of c.arms) o.rotation.set(0, ry, c.a);
    }
  };
  // la gente que espera el tren, y los taxis frente a la estación
  waiting.forEach(([x, z, y, ry], i) => (waiting[i] = { x, z, y, ry, s: C, tint: new THREE.Color(['#3a3f52', '#8c4a4a', '#5a4636', '#e2d6c0', '#2f2f35', '#3f5f7a', '#6b5a44'][i % 7]) }));
  put(G.walker(false), waiting.filter((_, i) => i % 2), false, true);
  put(G.walker(true), waiting.filter((_, i) => !(i % 2)), false, true);
  {
    const [x, z] = terminal.at(0, 0), a0 = Math.atan2(z, x), taxis = [-0.092, -0.066, -0.04, 0.04, 0.066, 0.092].map((u) => (([p, q]) => ({ x: p, z: q, y: 0.004, ry: -(a0 + u) - Math.PI / 2, s: C, tint: new THREE.Color(u > 0 ? '#2b2b30' : '#5c4a22') }))(polar(a0 + u, MID + 0.5)));
    put(condense(G.motorcar('cerrado'), TINTED), taxis, true, true);
  }
  {
    const g = condense(props, new Set(['nave'])).group(mats, { occludes: false });
    for (const o of g.children) {
      o.castShadow = false;
      o.userData.small = true;
    }
    root.add(g);
  }
  {
    const g = condense(fixed).group(mats, { occludes: false });
    for (const o of g.children) if (o.material === mats.nave) { // el vidrio de la estación no da sombra, y se dibuja al final
      o.castShadow = false;
      o.renderOrder = 2;
    }
    root.add(g);
  }
  trains.forEach((tr, i) => moveTrain(tr, 0, i));
  moveSignals(1);
  moveGates(1);
  moveAutos(0);
  moveBoats(0);
  moved();

  // de noche, el faro barre la bahía con dos haces
  let beam = null;
  if (night) {
    const len = 26, g = new THREE.ConeGeometry(1.35, len, 20, 1, true).translate(0, -len / 2, 0).rotateZ(Math.PI / 2), fade = canvasTexture(THREE, 4, 64, (c) => {
      const s = c.createLinearGradient(0, 0, 0, 64);
      s.addColorStop(0, 'rgba(255,240,205,0.85)');
      s.addColorStop(0.25, 'rgba(255,236,196,0.3)');
      s.addColorStop(1, 'rgba(255,230,180,0)');
      c.fillStyle = s;
      c.fillRect(0, 0, 4, 64);
    });
    beam = new THREE.Group();
    for (const k of [0, Math.PI]) {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: fade, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
      m.rotation.y = k;
      beam.add(m);
    }
    beam.position.set(LIGHT[0], WATER + 26 * C * 1.15, LIGHT[1]);
    root.add(beam);
  }

  const fumes = smoke(THREE, root, [...plumes, ...hearths], { tones: look.smoke, seed: 'el-humo' });

  /* ---------- nombres ---------- */

  ['1.º', '2.º', '3.º', '4.º', '5.º', '6.º', '7.º', '8.º'].forEach((t, i) => {
    const [x, z] = polar(AVENUES[i], 19.4);
    mark(`${t} octante`, x, 1.9, z, null, 'note');
  });
  const [mx, mz] = spot('Muelles Mercantes');
  mark('Muelles Mercantes', mx + 0.4, 1.9, mz - 1.6);
  mark('Bahía Hammondar', -36, 0.5, 5, null, 'note');
  mark('Río Irongate', 33, 0.6, river.reduce((b, p) => (Math.abs(p[0] - 33) < Math.abs(b[0] - 33) ? p : b))[1], null, 'note');
  labels.push({ at: [-3, 15.5, -12], text: 'Elendel', sub: 'Capital de la Cuenca', kind: 'title' });

  fuse(THREE, root);

  const detail = condense(shoreline.detail).group(mats, { occludes: false });
  for (const m of detail.children) m.castShadow = false;
  root.add(detail);

  // lo que de lejos no llega a un punto de pantalla sólo se dibuja de cerca
  const fine = { near: true, list: [] }, CLOSE = 20;
  root.traverse((o) => o.isInstancedMesh && o.count > 1 && [mats.reja, mats.puerta, mats.verde, mats.hierro].includes(o.material) && fine.list.push(o));
  root.traverse((o) => o.userData.small && fine.list.push(o));
  fine.list.push(detail);
  let t = 30;
  return {
    root,
    target: new THREE.Vector3(-1.5, 1.2, 0.6),
    radius: 19,
    view: [0.5, 0.57, 1],
    maxPolar: 1.45,
    stillShadows: true,
    /** Cuánto aire hay entre la cámara y lo más cercano: las torres del centro, los techos o el campo. */
    clearance({ x, y, z }) {
      const d = Math.hypot(x, z), to = (r, h) => Math.hypot(Math.max(0, d - r), Math.max(0, y - h));
      const land = Math.max(...[[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]].map(([a, b]) => groundY(x + a, z + b))) + 2.5;
      return Math.min(to(15, 10.8), to(RAD + 9, 5), Math.max(0, y - land));
    },
    toneMapping: THREE.NeutralToneMapping,
    exposure: look.exposure,
    fog,
    labels,
    update(dt, cam) {
      dt = Math.min(dt, 0.1);
      if (beam) beam.rotation.y = t * 0.5;
      if (cam && t > 31) { // el primer cuadro las necesita: ahí se calculan las sombras
        const { x, y, z } = cam.position, near = Math.hypot(Math.max(0, Math.hypot(x, z) - RAD), y) < CLOSE + (fine.near ? 1.5 : 0); // con margen, para que no vaya y venga justo en el límite
        if (near !== fine.near) {
          for (const o of fine.list) o.visible = near;
          for (const o of plainTrees.children) o.visible = !near;
        }
        fine.near = near;
      }
      t += dt;
      air.time.value = t;
      water.uniforms.uT.value = delta.uniforms.uT.value = still.uniforms.uT.value = t;
      fumes(t);
      steam.update(dt);
      trains.forEach((tr, i) => moveTrain(tr, dt, i));
      moveSignals(dt);
      moveGates(dt);
      moveAutos(dt);
      moveBoats(dt);
      spin(t);
      moved();
    },
  };
}
