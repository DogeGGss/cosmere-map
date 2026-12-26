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
    water: ['#1f5068', '#ffd6a2', '#7f9fc4', '#ffc98a'], canal: ['#1d4a50', '#b08e6c', '#7d97ac', '#ffc98a'], smoke: ['0.36, 0.33, 0.33', '0.86, 0.77, 0.69'], land: '#ffffff',
  },
  noche: {
    sky: ['#0b1229', '#1d2b52', '#5b5d88'], fog: '#3b4870', haze: '#6f7fae',
    sun: 1.25, sunColor: '#9db4ee', hemi: ['#7d93cc', '#30324a', 1.35], fill: ['#c79a7a', 0.35], exposure: 1.08,
    disc: null,
    lit: 0.52, glow: 1.25, street: 0.17, halo: 0.95, density: 0.5, height: 1.05,
    water: ['#0a1a30', '#4a5684', '#131f42', '#4a5080'], canal: ['#0c1c2c', '#6a5a5c', '#18264a', '#8a6a50'], smoke: ['0.16, 0.17, 0.24', '0.38, 0.42, 0.56'], land: '#b4bce0',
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
  const fixed = new G.Pieza(); // los edificios sueltos, todos juntos: una malla por material
  const solid = (piece, x, z, ry = 0, s = C, y = 0) => fixed.absorb(piece, x, y, z, ry, s);
  const r = rng('elendel-3d'), pick = (list) => list[Math.floor(r() * list.length)];
  const tint = (list) => new THREE.Color(pick(list));

  /* ---------- la bahía, el río y los canales ---------- */

  // la costa del plano sigue hacia el oeste hasta perderse en la bruma
  const shore = smooth(THREE, roughen(BAY.slice(0, 11), { seed: 'bahia-3d', depth: 2, amount: 0.07, closed: false }).map(P), 0.7);
  const bayPts = [...shore, [-62, 70], [-120, 160], [-300, 420], [-1500, 900], [-1500, -520], [-420, -150], [-150, -48], [-80, -20]];
  const inBay = (x, z) => inPoly(x, z, bayPts);
  const nearBay = (x, z, pad) => x < -14 && (inBay(x, z) || inBay(x - pad, z) || inBay(x - pad * 0.7, z + pad * 0.7) || inBay(x - pad * 0.7, z - pad * 0.7));

  const water = waterMaterial(THREE, look, sunDir, fog);
  // la de los canales es más oscura y casi quieta
  const still = waterMaterial(THREE, { ...look, water: look.canal }, sunDir, fog, { scale: 2.4 });
  const wet = (geo, mat = still) => root.add(new THREE.Mesh(geo, mat));
  /** Cuánto sube el agua del río: hacia el campo y hacia la bahía queda al ras. */
  const rise = (x, z) => (0.035 - WATER) * (x > 0 ? THREE.MathUtils.smoothstep(Math.hypot(x, z), RAD + 3, RAD + 6.8) : THREE.MathUtils.smoothstep(-x, 20.5, 24.5));
  wet(new THREE.ShapeGeometry(new THREE.Shape(bayPts.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, 0.03, 0), water);
  const river = smooth(THREE, [[300, 34], [170, 12], [100, 5], ...roughen(RIVER, { seed: 'irongate', depth: 2, amount: 0.03, closed: false }).map(P), [-28, -0.85]], 0.8);
  const east = river.filter(([x, z]) => x > 0 && Math.hypot(x, z) > MOAT - 0.5), west = river.filter(([x, z]) => x < 0 && Math.hypot(x, z) > MOAT - 0.5);
  const byX = river.filter(([x]) => Math.abs(x) < 40).sort((a, b) => a[0] - b[0]);
  const riverZ = (x) => {
    const i = Math.max(1, byX.findIndex((p) => p[0] >= x)), [ax, az] = byX[i - 1], [bx, bz] = byX[i];
    return az + (bz - az) * Math.max(0, Math.min(1, (x - ax) / (bx - ax || 1)));
  };
  const quay = lam({ map: quayTexture(THREE) });
  /** Muro de contención a lo largo de `pts`: `k` dice de qué lado queda el agua. */
  const wall = (pts, k, off = 0) => pts.length > 1 && lay(quayWall(THREE, pts, k, off), quay);
  const rails = [
    [...es([...RAILS[0]].reverse().slice(1)).map(P), [48, -17], [70, -26], [130, -44], [320, -90]],
    [[320, 60], [130, 34], [70, 26], ...es(RAILS[1]).map(P), [-12, 44], [-6, 70], [20, 130], [60, 300]],
    [...es(RAILS[2].slice(1)).map(P), [-25.6, 27], [-21, 37], [-14.4, 44.5], [-6.75, 70.3], [19.3, 130.4], [59.2, 300.3]],
  ].map((pts) => smooth(THREE, pts, 0.6));
  rails[2].splice(0, rails[2].findIndex(([x, z]) => Math.hypot(x, z) > MID + 1.7)); // la estación, del lado de afuera del anillo
  const banks = (pts, w, open = false) => {
    wet(ribbon(THREE, pts, w + 0.04, open ? () => WATER : (x, z) => WATER + rise(x, z)));
    const town = pts.filter(([x, z]) => Math.hypot(x, z) < (open ? END - 0.98 : RAD + 7) && Math.hypot(x, z) > MOAT - 0.1 && !inBay(x, z));
    // el borde se corta en la dársena y donde pasan las vías
    const parts = [[]];
    for (const p of town) {
      if (open && Math.abs(Math.hypot(...p) - TURN) < 0.69) parts.push([]);
      else parts[parts.length - 1].push(p);
    }
    for (const run of parts) for (const k of [-1, 1]) wall(run, k, k * (w / 2));
  };
  banks(east, 1.8);
  banks(west, 1.8);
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
  // el malecón del puerto, abierto en la boca del río
  {
    const runs = [[]], pier = lam({ map: mats.claro.map });
    for (const p of shore) {
      if (Math.hypot(...p) > 31) continue;
      if (within(...p, west, 1.05)) runs.push([]);
      else runs[runs.length - 1].push(p);
    }
    for (const run of runs) if (run.length > 1) lay(ribbon(THREE, run, 0.36, 0, 0, 0.17), pier);
  }

  /* ---------- el suelo: la Cuenca y la ciudad ---------- */

  const plain = new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2);
  plain.attributes.uv.array.forEach((v, i, a) => (a[i] = v * 5000));
  const green = earth(THREE, 'el-cuenca', '#6f7f4c', '#a3a46c');
  const field = lam({ map: scaled(green, 30), color: look.land }), under = field.onBeforeCompile;
  field.onBeforeCompile = (s) => { // debajo de la ciudad no hay campo: por ahí pasa el agua
    under(s);
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `if (dot(adPos.xz, adPos.xz) < ${((RAD + 7.3) ** 2).toFixed(1)}) discard;\n#include <map_fragment>`);
  };
  field.customProgramCacheKey = () => 'campo-elendel';
  lay(plain, field).position.y = -0.06;
  {
    // lomas suaves alrededor y montañas al fondo; bajan hacia la bahía y el río
    const n = makeNoise3('el-lomas'), rings = 30, spokes = 180, pos = [], uv = [], idx = [];
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= spokes; i++) {
      const d = 52 * Math.pow(26, j / rings), [x, z] = polar(((i % spokes) / spokes) * TAU, d), s = 6 + d * 0.05;
      let open = 0;
      for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [-2, 0], [-1.5, 1.5], [-1.5, -1.5]]) if (inBay(x + a * s, z + b * s)) open++;
      const bank = Math.min(1, Math.max(0, distToLine(x, z, river) - 3) / 24) * Math.max(0, 1 - open / 3);
      const rise = Math.min(1, (d - 52) / 120), k = fbm(n, x / 46 + 30, z / 46 + 30, 2, 4), far = Math.max(0, d - 420) / 900;
      pos.push(x, -0.12 + (Math.max(0, k - 0.36) * 17 * rise + Math.max(0, fbm(n, x / 210, z / 210, 7, 4) - 0.3) * 230 * far) * bank, z);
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
    lay(geo, lam({ map: scaled(green, 30), color: look.land }));
  }
  {
    const plan = {
      RAD, MID, MOAT, ISLE, TURN, END, street: look.street, canals: CANALS, ends: CANALS.map((a) => !inBay(...polar(a, END))),
      river: riverZ,
    };
    const geo = new THREE.CircleGeometry(RAD + 7.4, 160).rotateX(-Math.PI / 2);
    for (let i = 1, p = geo.attributes.position; i < p.count; i++) p.setY(i, -0.004);
    lay(geo, streets(THREE, lam({ map: green, color: look.land }), plan)).position.y = -0.002;
  }

  const dirt = lam({ color: '#a89a7c' });
  for (const a of AVENUES) {
    const out = Array.from({ length: 40 }, (_, i) => polar(a + Math.sin(i * 0.22) * 0.03, RAD + 2 + i * 1.6)).filter(([x, z]) => !inBay(x, z));
    if (out.length > 3) lay(ribbon(THREE, out, 0.42, 0.006), dirt);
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
  {
    const [a, b] = rails[2], ry = Math.atan2(a[0] - b[0], a[1] - b[1]);
    const x = a[0] - Math.sin(ry) * 0.6, z = a[1] - Math.cos(ry) * 0.6;
    solid(G.station(), x, z, ry);
    for (const k of [-2.5, -1.2, 0.5]) taken.push([x + Math.sin(ry) * k, z + Math.cos(ry) * k, 1.55]);
    G.shade(root, x, 0, z, 2.4, 1.5, 2.4);
    mark('Estación', x, 2.7, z, null, 'note');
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
    list.push({ x, z, ry, s: C });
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

  const ballast = lam({ color: '#7d7468' }), steel = lam({ color: '#4a4846' });
  for (const pts of rails) {
    lay(ribbon(THREE, pts, 0.42, -0.04, 0, 0.14), ballast);
    for (const k of [-0.09, 0.09]) lay(ribbon(THREE, pts, 0.035, 0.115, k), steel);
  }

  /* ---------- el puerto ---------- */

  const plumes = [], docks = [], cranes = [], ships = [];
  const coastAt = (z) => shore.filter((p) => Math.abs(p[1] - z) < 0.6).reduce((b, p) => (p[0] > b ? p[0] : b), -Infinity);
  for (let i = 0; i < 9; i++) {
    const z = -8.4 + i * 2.35;
    if (Math.abs(z) < 1.6) continue; // la boca del río
    const x = coastAt(z);
    if (x < -40) continue;
    const len = 2.6 + (i % 3) * 0.7;
    const pier = new G.Pieza().box('madera', len * 10, 1.5, 4.6);
    for (let k = 0; k < 5; k++) for (const s of [-1, 1]) pier.box('madera', 0.5, 2.4, 0.5, (k / 4 - 0.5) * len * 9.4, 0, s * 2.4);
    solid(pier, x - len / 2 + 0.2, z);
    cranes.push({ x: x - 0.1, z: z + 0.1, ry: -Math.PI / 2 + 0.5, s: C, y: 0.14 });
    ships.push([i % 3 === 1 ? 'clipper' : 'steamer', x - len / 2 - 0.4, z + 0.68, i % 2 ? 0 : Math.PI]);
    docks.push({ x: x + 1.15, z, ry: -Math.PI / 2, s: C });
  }
  for (const d of docks) taken.push([d.x, d.z, 0.95]);
  put(G.warehouse(), docks);
  put(G.crane(), cranes);
  for (const [k, x, z, ry] of [['steamer', -37, -3.4, 0.25], ['clipper', -44, 6, -0.5], ['steamer', -47, 15, 0.7], ['clipper', -38, 14, 2.2]]) ships.push([k, x, z, ry]);
  for (const kind of ['steamer', 'clipper']) put(G[kind](), ships.filter((s) => s[0] === kind).map(([, x, z, ry]) => ({ x, z, ry, y: 0.05, s: C })));
  for (const [k, x, z] of ships) if (k === 'steamer') plumes.push([x, 1.4, z, 0.42]);
  {
    const [x, z] = [-36.6, -8.9]; // el faro, en la punta norte
    const zz = Array.from({ length: 30 }, (_, i) => z - i * 0.3).find((v) => !nearBay(x, v, 0.7)) ?? z - 4;
    solid(G.lighthouse(), x, zz, 0, 0.12);
  }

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
  const far = [];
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


  /* ---------- afuera: campos, quintas y arboledas ---------- */

  const rf = rng('el-campos'), farms = [], strips = [];
  const outside = (x, z, pad) => Math.hypot(x, z) > RAD + 3.6 && !basins.some(([p, q]) => Math.hypot(p - x, q - z) < pad + 1.6) && !nearBay(x, z, pad + 1) && !within(x, z, river, pad + 1.4) && !onRail(x, z, pad);
  for (let i = 0; i < 3600 && farms.length < 430; i++) {
    const a = rf() * TAU, d = RAD + 5 + Math.pow(rf(), 0.8) * 46, [x, z] = polar(a, d);
    if (!outside(x, z, 1.8) || farms.some(([p, q]) => Math.hypot(p - x, q - z) < 3.5)) continue;
    farms.push([x, z]);
    const turn = Math.floor(rf() * 3) * 0.5 + 0.2, w = 2.3 + rf() * 1.2, l = 2.4 + rf() * 1.2;
    const c = new THREE.Color(['#7f9c48', '#d6bd68', '#6a8f45', '#b8ad55', '#8c7450', '#dfca86', '#94a84c'][Math.floor(rf() * 6)]);
    const n = 5 + Math.floor(rf() * 4);
    for (let k = 0; k < n; k++) {
      const u = ((k + 0.5) / n - 0.5) * w;
      strips.push({ x: x + Math.cos(turn) * u, z: z - Math.sin(turn) * u, ry: turn, s: [(w / n) * 0.96, 1, l], tint: c.clone().multiplyScalar(k % 2 ? 1 : 0.88) });
    }
    for (let k = 0; k < 4; k++) if (rf() < 0.6) leaf(x + Math.cos(turn) * (w / 2 + 0.25) - Math.sin(-turn) * (k - 1.5) * 0.7, z - Math.sin(turn) * (w / 2 + 0.25) + Math.cos(turn) * (k - 1.5) * 0.7, 0.11);
    if (rf() < 0.3) lists.quinta.push({ x: x - Math.cos(turn) * (w / 2 + 0.7), z: z + Math.sin(turn) * (w / 2 + 0.7), ry: rf() * 6, s: C, tint: tint(TINTS) });
  }
  mats.cultivo = lam({ color: night ? '#8a92b8' : '#ffffff', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  put(new G.Pieza().add('cultivo', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), strips.map((s) => ({ ...s, y: 0.004 })), false);
  for (let i = 0; i < (LITE ? 60 : 130); i++) {
    const [cx, cz] = polar(rf() * TAU, RAD + 6 + rf() * 60);
    if (!outside(cx, cz, 1) || farms.some(([p, q]) => Math.hypot(p - cx, q - cz) < 2.6)) continue;
    for (let k = 0; k < 7; k++) {
      const x = cx + (rf() - 0.5) * 2.6, z = cz + (rf() - 0.5) * 2.6;
      if (outside(x, z, 0.3)) leaf(x, z, 0.13);
    }
  }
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
  const free = (x, z) => !wetAt(x, z) && !hit(x, z, 0.05) && !nearBay(x, z, 0.3) && !onRail(x, z, 0.12);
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
  put(G.bench(), shoreline.benches.map((b) => ({ ...b, s: C })), false, true);
  put(G.tree('roble'), trees);
  put(G.tree('lejos'), far);
  put(G.tree('tilo'), poplars);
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
  const spots = [...tomb.lights.map(([x, y, z]) => [x * C, y * C, z * C]), ...lamps.map((l) => [l.x, l.two ? 0.54 : 0.45, l.z]), ...heads.map(([x, y, z]) => [x, y + 0.9, z])];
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
    for (const pts of close) if (within(x, z, pts, 0.5)) y = Math.max(y, 0.03 + 0.095 * Math.min(1, (0.5 - distToLine(x, z, pts)) / 0.2));
    return y;
  };
  // las copias de un mismo vehículo se dibujan de una vez; `moved` las lleva adonde se las puso
  const fleets = [], TINTED = new Set(['pintura', 'ropa', 'toldo']);
  const moving = (piece, n, colors, small = false) => {
    const g = piece.instances(mats, Array.from({ length: n }, (_, i) => ({ x: 0, z: 0, tint: colors && new THREE.Color(colors[i % colors.length]) })));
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

  // los trenes llevan una locomotora en cada punta: van, paran, y vuelven con la otra adelante
  const engines = moving(G.engine(), 6), coaches = moving(G.coach(), 13);
  const steam = steamTrail(THREE, root, look.smoke);
  const trains = [[rails[0], 4, 2.2, 22], [rails[1], 5, 2.5, 60], [rails[2], 4, 1.8, 0]].map(([pts, n, v, s]) => {
    const way = track(pts), cars = [engines.pop(), ...coaches.splice(0, n), engines.pop()], off = [0];
    for (let i = 1; i < cars.length; i++) off.push(off[i - 1] + (i === 1 || i === cars.length - 1 ? 1.22 : 1.14));
    // la punta lejana queda en la bruma, bien afuera de la ciudad
    const near = pts.map(([x, z], i) => (Math.hypot(x, z) < 120 ? way.acc[i] : null)).filter((q) => q !== null), lo = near[0] + 0.75, hi = near[near.length - 1] - off[off.length - 1] - 0.75;
    return { way, cars, off, V: v, v: s ? v : 0, lo, hi, s: Math.min(hi, lo + s), dir: 1, rest: 0, puff: 0 };
  });
  const moveTrain = (tr, dt) => {
    const left = tr.dir > 0 ? tr.hi - tr.s : tr.s - tr.lo;
    if (tr.rest > 0) tr.rest -= dt;
    else if (left < 0.02) {
      tr.dir *= -1;
      tr.rest = 5;
      tr.v = 0;
    } else {
      tr.v = Math.min(tr.V, tr.v + dt * 0.4, Math.sqrt(0.7 * left) + 0.02);
      tr.s += Math.min(left, tr.v * dt) * tr.dir;
    }
    tr.cars.forEach((c, i) => {
      drop(c, tr.way.at(tr.s + tr.off[i]), 0.125);
      if (!i) c.rotation.y += Math.PI;
    });
    if ((tr.puff -= dt * (0.5 + tr.v)) < 0) {
      tr.puff = 0.55;
      const c = tr.cars[tr.dir > 0 ? tr.cars.length - 1 : 0];
      steam.emit(c.position.x + Math.cos(c.rotation.y) * 0.54, 0.67, c.position.z - Math.sin(c.rotation.y) * 0.54);
    }
  };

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
  const rp = rng('el-autos'), crossings = [];
  const drives = loops.map(({ ways, n }, li) => {
    const pts = soften(ways.flat(), 1), way = track(pts, { closed: true, height: roadY }), stops = [];
    // dónde esperar: en los pasos a nivel y, en el anillo, a quien sale por la avenida
    rails.forEach((line, ti) => {
      let was = false;
      pts.forEach(([x, z], i) => {
        const now = within(x, z, line, 0.12);
        if (now && !was) {
          stops.push({ s: way.acc[i], x, z, tr: trains[ti] });
          if (!crossings.some((c) => Math.hypot(c[0] - x, c[1] - z) < 0.2)) crossings.push([x, z, way.at(way.acc[i]).ry]);
        }
        was = now;
      });
    });
    if (li >= feeders) for (const a of AVENUES) {
      const [x, z] = polar(a, MID), i = pts.reduce((b, p, j) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(pts[b][0] - x, pts[b][1] - z) ? j : b), 0);
      stops.push({ s: way.acc[i], x, z });
    }
    return { way, stops, cars: Array.from({ length: n }, (_, i) => ({ s: ((i + rp() * 0.5) / n) * way.total, v: 0.5, o: pool.splice(Math.floor(rp() * pool.length), 1)[0] })) };
  });
  for (const o of pool) o.position.y = -50; // los que sobran
  for (const [x, z, ry] of crossings) fixed.absorb(new G.Pieza().box('madera', 9, 0.22, 3.2, 0, 1), x, 0, z, ry, C);
  const SPEED = 0.55, ahead = (from, to, all) => (((to - from) % all) + all) % all;
  const moveAutos = (dt) => {
    for (const { stops } of drives) for (const p of stops) p.busy = p.tr
      ? p.tr.cars.some((c) => Math.hypot(c.position.x - p.x, c.position.z - p.z) < 1.5)
      : drives.slice(0, feeders).some((d) => d.cars.some(({ o }) => {
        // el que viene llegando, o el que todavía no terminó de pasar
        const dx = p.x - o.position.x, dz = p.z - o.position.z, to = dx * Math.cos(o.rotation.y) - dz * Math.sin(o.rotation.y);
        return dx * dx + dz * dz < 1.7 && to > -0.45;
      }));
    for (const { way, stops, cars } of drives) cars.forEach((c, i) => {
      const next = cars[(i + 1) % cars.length];
      const hold = (cars.length > 1 && ahead(c.s, next.s, way.total) < 0.75) || stops.some((p) => p.busy && (([g, m]) => g > m - 0.15 && g < m + 0.2)([ahead(c.s, p.s, way.total), p.tr ? 0.75 : 0.62]));
      c.v = hold ? Math.max(0, c.v - dt * 1.6) : Math.min(SPEED, c.v + dt * 0.5);
      c.s += c.v * dt;
      drop(c.o, way.at(c.s));
    });
  };

  // barcazas por el río y lanchas por los canales, siempre por su mano
  const fleet = [];
  const sail = (pts, boats, v, y, height) => {
    const way = track(soften(pts, 1), { closed: true, height });
    boats.forEach((o, i) => fleet.push({ way, o, v, y, s: ((i + 0.35) / boats.length) * way.total }));
  };
  const barges = moving(G.barge(), 7);
  const reach = east.filter(([x, z]) => Math.hypot(x, z) > MOAT + 2.4 && x < 62).sort((a, b) => a[0] - b[0]);
  sail(thereAndBack(reach, () => 0.34), barges.splice(0, 4), 0.32, WATER - 0.005, rise);
  const mouth = west.filter(([x, z]) => Math.hypot(x, z) > MOAT + 2.4).sort((a, b) => b[0] - a[0]), [wx, wz] = mouth[mouth.length - 1];
  const bayRun = [...mouth, ...Array.from({ length: 16 }, (_, i) => [wx - (i + 1) * 0.4, wz])];
  sail(thereAndBack(bayRun, (i) => 0.34 + THREE.MathUtils.smoothstep(i, bayRun.length - 14, bayRun.length - 1) * 0.75), barges, 0.32, WATER - 0.005, rise);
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
  sail(loopOf(-56, 3, 10, 7), moving(G.clipper(), 2), 0.4, 0.05);
  // y la gente, por el sendero del parque
  sail(loopOf(0, 0, 2.86, 2.86), moving(G.walker(false), 13, ['#3a3f52', '#5a4636', '#2f2f35', '#4d5a48']), 0.07, 0.055);
  sail(loopOf(0, 0, 2.95, 2.95).reverse(), moving(G.walker(true), 13, ['#8c4a4a', '#3f5f7a', '#e2d6c0', '#6a4a72']), 0.06, 0.055);
  // por las veredas y las costaneras, ida y vuelta por la derecha
  {
    const rw = rng('el-paseo'), ways = shoreline.walks.map((w) => [w, 0.035]);
    for (const a of AVENUES) for (const [d0, d1] of [[MOAT + 0.95, MID - 0.45], [MID + 0.45, RAD - 0.5]]) for (const k of [-1, 1]) {
      const pts = steps(d1 - d0, (t) => along(a)(d0 + (d1 - d0) * t, k * 0.4).slice(0, 2));
      if (pts.every(([x, z]) => clear(x, z, 0.02) && !wetAt(x, z))) ways.push([pts, 0.012], [pts, 0.012]);
    }
    const n = Math.min(ways.length, LITE ? 30 : 100), COATS = ['#3a3f52', '#5a4636', '#2f2f35', '#4d5a48', '#6b5a44'], GOWNS = ['#8c4a4a', '#3f5f7a', '#e2d6c0', '#6a4a72', '#a98a4e'];
    const crowd = [moving(G.walker(false), Math.ceil(n / 2), COATS, true), moving(G.walker(true), Math.ceil(n / 2), GOWNS, true)];
    for (let i = 0; i < n; i++) {
      const [pts, off] = ways.splice(Math.floor(rw() * ways.length), 1)[0], way = track(thereAndBack(pts, () => off), { closed: true });
      fleet.push({ way, o: crowd[i % 2][i >> 1], v: 0.045 + rw() * 0.03, y: 0.003, s: rw() * way.total });
    }
  }
  const moveBoats = (dt) => {
    for (const b of fleet) {
      b.s += dt * b.v;
      drop(b.o, b.way.at(b.s), b.y);
    }
  };

  root.add(fixed.group(mats, { occludes: false }));
  for (const tr of trains) moveTrain(tr, 0);
  moveAutos(0);
  moveBoats(0);
  moved();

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

  const detail = shoreline.detail.group(mats, { occludes: false });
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
    toneMapping: THREE.NeutralToneMapping,
    exposure: look.exposure,
    fog,
    labels,
    update(dt, cam) {
      dt = Math.min(dt, 0.1);
      if (cam && t > 31) { // el primer cuadro las necesita: ahí se calculan las sombras
        const { x, y, z } = cam.position, near = Math.hypot(Math.max(0, Math.hypot(x, z) - RAD), y) < CLOSE;
        if (near !== fine.near) for (const o of fine.list) o.visible = near;
        fine.near = near;
      }
      t += dt;
      air.time.value = t;
      water.uniforms.uT.value = still.uniforms.uT.value = t;
      fumes(t);
      steam.update(dt);
      for (const tr of trains) moveTrain(tr, dt);
      moveAutos(dt);
      moveBoats(dt);
      moved();
    },
  };
}
