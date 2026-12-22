/**
 * Elendel en 3D, con la misma planta que el plano (../elendel.js): la gran
 * rueda partida en ocho octantes por los canales y el río Irongate, las
 * manzanas en anillos, los primeros rascacielos cerca del centro, el puerto
 * sobre la bahía Hammondar, los ferrocarriles y, en el medio, el Campo del
 * Renacimiento con las estatuas de Kelsier y Vin. Las piezas están en era2.js.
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
import { E, es, R, BAY, RIVER, CANALS, SPOTS, RAILS, nearWater } from '../elendel.js';
import { atmosphere, skyAndSun, smoke, srgb } from './aire.js';
import { industrial } from './era2.js';

const P = ([x, y]) => [(x - 500) / 10, (y - 320) / 10];
const at = (x, y) => P(E(x, y)); // del marco del plano oficial a la escena
const spot = (name) => at(...SPOTS.find((s) => s[0] === name).slice(1, 3));
const C = 0.1;
const RAD = R / 10, MID = 15;
const ISLE = 4.6, MOAT = 5.3; // el parque del centro es una isla: los canales nacen en su foso
const TAU = Math.PI * 2;
const AVENUES = Array.from({ length: 8 }, (_, i) => -Math.PI / 2 + Math.PI / 8 + (i * Math.PI) / 4);
const polar = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];

const LOOKS = {
  atardecer: {
    sky: ['#4d78b4', '#a9b6cf', '#ffd9a4'], fog: '#e3c7a6', haze: '#dcc8b4',
    sun: 3.3, sunColor: '#ffd2a0', hemi: ['#d3e0f4', '#7a7258', 1.9], fill: ['#b9c9ec', 0.9], exposure: 1,
    disc: { r: 80, y: 235, color: '#fff3d2', pure: false, halo: 0.34, glow: ['255,225,170', '255,190,120', '255,170,100'] },
    lit: 0.24, glow: 0.45, street: 0, halo: 0.3, density: 0.34, height: 0.7,
    water: ['#1f5068', '#ffd6a2', '#7f9fc4', '#ffc98a'], smoke: ['0.36, 0.33, 0.33', '0.86, 0.77, 0.69'], land: '#ffffff',
  },
  noche: {
    sky: ['#0b1229', '#1d2b52', '#5b5d88'], fog: '#3b4870', haze: '#6f7fae',
    sun: 1.25, sunColor: '#9db4ee', hemi: ['#7d93cc', '#30324a', 1.35], fill: ['#c79a7a', 0.35], exposure: 1.08,
    disc: null,
    lit: 0.52, glow: 1.25, street: 0.17, halo: 0.95, density: 0.5, height: 1.05,
    water: ['#0a1a30', '#4a5684', '#131f42', '#4a5080'], smoke: ['0.16, 0.17, 0.24', '0.38, 0.42, 0.56'], land: '#b4bce0',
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

/** Recorrido por una línea: dónde está y hacia dónde mira a cierta distancia. */
function track(pts) {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = acc[acc.length - 1];
  return {
    total,
    at(s) {
      s = Math.max(0, Math.min(total, s));
      let lo = 1, hi = acc.length - 1;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (acc[m] < s) lo = m + 1;
        else hi = m;
      }
      const t = (s - acc[lo - 1]) / (acc[lo] - acc[lo - 1] || 1), [ax, az] = pts[lo - 1], [bx, bz] = pts[lo];
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, ry: -Math.atan2(bz - az, bx - ax) };
    },
  };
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
    const row = lanes.map(([k, yy]) => {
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

const ringPts = (d, n = 160) => Array.from({ length: n + 1 }, (_, i) => polar((i / n) * TAU, d));

/** Agua: refleja el cielo, más cuanto más de costado se la mira, y brilla hacia el sol. */
function waterMaterial(THREE, look, sun, fog) {
  const [deep, low, high, glint] = look.water.map((c) => new THREE.Color(c));
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uT: { value: 0 }, uSun: { value: sun }, uDeep: { value: deep }, uLow: { value: low }, uHigh: { value: high }, uGlint: { value: glint },
      uFog: { value: srgb(THREE, look.fog) }, uNear: { value: fog.near }, uFar: { value: fog.far },
    },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform float uT, uNear, uFar; uniform vec3 uSun, uDeep, uLow, uHigh, uGlint, uFog; varying vec3 vW;
      void main() {
        vec3 toEye = cameraPosition - vW; float d = length(toEye); vec3 V = toEye / d;
        vec2 q = vW.xz; float calm = 1.0 / (1.0 + d * d * 0.0012);
        vec2 s = vec2(0.0);
        s += vec2(1.0, 0.4) * cos(dot(q, vec2(2.1, 0.8)) + uT * 0.9 + sin(q.y * 0.7) * 1.4);
        s += vec2(-0.5, 1.0) * cos(dot(q, vec2(-1.7, 3.3)) + uT * 1.1 + sin(q.x * 0.9) * 1.2);
        s += vec2(0.8, 0.9) * cos(dot(q, vec2(6.1, 7.3)) - uT * 1.7) * 0.6;
        s += vec2(-0.9, 0.5) * cos(dot(q, vec2(-11.0, 5.0)) - uT * 2.1) * 0.5;
        vec3 N = normalize(vec3(s.x * 0.05 * calm, 1.0, s.y * 0.05 * calm));
        vec3 Rf = reflect(-V, N); Rf.y = abs(Rf.y);
        float F = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
        vec3 col = mix(uDeep, mix(uLow, uHigh, smoothstep(0.02, 0.55, Rf.y)), clamp(F * 0.9 + 0.1, 0.0, 1.0));
        float g = max(dot(Rf, uSun), 0.0);
        col += uGlint * (pow(g, 260.0) * 2.2 + pow(g, 14.0) * 0.18);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, smoothstep(uNear, uFar, d));
      }`,
  });
}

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
  const put = (piece, list, shadow = true) => {
    const g = piece.instances(mats, list);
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
  const wet = (geo) => root.add(new THREE.Mesh(geo, water));
  wet(new THREE.ShapeGeometry(new THREE.Shape(bayPts.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, 0.03, 0));
  const river = smooth(THREE, [[300, 34], [170, 12], [100, 5], ...roughen(RIVER, { seed: 'irongate', depth: 2, amount: 0.03, closed: false }).map(P)], 0.8);
  const east = river.filter(([x, z]) => x > 0 && Math.hypot(x, z) > MOAT - 0.5), west = river.filter(([x, z]) => x < 0 && Math.hypot(x, z) > MOAT - 0.5);
  const quay = lam({ map: mats.claro.map });
  const banks = (pts, w) => {
    wet(ribbon(THREE, pts, w, 0.035));
    const town = pts.filter(([x, z]) => Math.hypot(x, z) < RAD + 3 && Math.hypot(x, z) > MOAT - 0.1 && !inBay(x, z));
    for (const k of [-1, 1]) lay(ribbon(THREE, town, 0.14, 0, k * (w / 2 + 0.06), 0.15), quay);
  };
  banks(east, 1.8);
  banks(west, 1.8);
  const basins = [];
  for (const a of CANALS) {
    // cada canal termina afuera de la ciudad, en una dársena redonda
    const [x, z] = polar(a, RAD + 5.4);
    if (!inBay(x, z)) {
      basins.push([x, z]);
      wet(new THREE.CircleGeometry(1.05, 36).rotateX(-Math.PI / 2).translate(x, 0.037, z));
      lay(ribbon(THREE, Array.from({ length: 41 }, (_, i) => (([p, q]) => [x + p, z + q])(polar(a + Math.PI + 0.4 + (i / 40) * (TAU - 0.8), 1.1))), 0.14, 0, 0, 0.15), quay);
    }
    banks(Array.from({ length: 40 }, (_, i) => polar(a, MOAT - 0.4 + (i / 39) * (RAD + 5.1 - MOAT))), 0.72);
  }
  wet(ribbon(THREE, ringPts((ISLE + MOAT) / 2, 90), MOAT - ISLE, 0.036));
  lay(ribbon(THREE, ringPts(ISLE, 90), 0.14, 0, 0, 0.15), quay);
  // el borde de afuera del foso se abre donde sale cada canal
  const mouths = [...CANALS.map((a) => [a, 0.42]), [0, 0.95], [Math.PI, 0.95]];
  const gap = (a, d) => mouths.some(([m, w]) => Math.abs(Math.atan2(Math.sin(a - m), Math.cos(a - m))) * d < w);
  for (let i = 0, run = []; i <= 360; i++) {
    const a = (i / 360) * TAU;
    if (!gap(a, MOAT) && i < 360) run.push(polar(a, MOAT + 0.05));
    else {
      if (run.length > 1) lay(ribbon(THREE, run, 0.14, 0, 0, 0.15), quay);
      run = [];
    }
  }
  // el malecón del puerto
  lay(ribbon(THREE, shore.filter(([x, z]) => Math.hypot(x, z) < 31), 0.36, 0, 0, 0.17), quay);

  /* ---------- el suelo: la Cuenca y la ciudad ---------- */

  const plain = new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2);
  plain.attributes.uv.array.forEach((v, i, a) => (a[i] = v * 5000));
  const green = earth(THREE, 'el-cuenca', '#6f7f4c', '#a3a46c');
  lay(plain, lam({ map: scaled(green, 24), color: look.land })).position.y = -0.06;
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
  const town = lay(new THREE.CircleGeometry(RAD + 3.4, 120).rotateX(-Math.PI / 2), lam({ map: scaled(earth(THREE, 'el-suelo', '#8d8472', '#aba189'), 0.18) }));
  town.position.y = -0.02;

  const rails = [
    [...es([...RAILS[0]].reverse().slice(1)).map(P), [48, -17], [70, -26], [130, -44], [320, -90]],
    [[320, 60], [130, 34], [70, 26], ...es(RAILS[1]).map(P), [-12, 44], [-6, 70], [20, 130], [60, 300]],
    [...es(RAILS[2].slice(1)).map(P), [-25.6, 27], [-20, 38], [-11.6, 46]],
  ].map((pts) => smooth(THREE, pts, 0.6));

  const road = mats.calle, dirt = lam({ color: '#a89a7c' });
  for (const a of AVENUES) {
    const pts = Array.from({ length: 30 }, (_, i) => polar(a, 2.6 + (i / 29) * (RAD + 0.4)));
    lay(ribbon(THREE, pts, 0.7, 0.02), road);
    const out = Array.from({ length: 40 }, (_, i) => polar(a + Math.sin(i * 0.22) * 0.03, RAD + 2 + i * 1.6)).filter(([x, z]) => !inBay(x, z));
    if (out.length > 3) lay(ribbon(THREE, out, 0.42, 0.0), dirt);
  }
  for (const [d, w] of [[RAD + 0.05, 0.86], [MID, 0.62], [MOAT + 0.42, 0.5]]) lay(ribbon(THREE, ringPts(d), w, 0.022), road);

  /* ---------- lo que ocupa lugar ---------- */

  const taken = []; // [x, z, radio]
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
  const wetAt = (x, z, pad = 0) => nearWater(x * 10 + 500, z * 10 + 320) || (pad && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => nearWater((x + a * pad) * 10 + 500, (z + b * pad) * 10 + 320)));

  const labels = [];
  const mark = (text, x, y, z, sub, kind = 'small') => labels.push({ at: [x, y, z], text, sub, kind });

  /* el Campo del Renacimiento */
  lay(new THREE.CircleGeometry(ISLE, 64).rotateX(-Math.PI / 2).translate(0, 0.04, 0), mats.pasto);
  lay(new THREE.CircleGeometry(1.5, 48).rotateX(-Math.PI / 2).translate(0, 0.055, 0), mats.losa);
  lay(ribbon(THREE, ringPts(2.9, 80), 0.3, 0.052), mats.losa);
  for (const a of AVENUES) lay(ribbon(THREE, [polar(a, 1.4), polar(a, 2.2), polar(a, ISLE)], 0.28, 0.05), mats.losa);
  solid(G.statue(true), -0.62, 0, 0.12, 0.115);
  solid(G.statue(false), 0.62, 0, -0.12, 0.108);
  G.shade(root, 0, 0, 0, 2, 2, 0.9);
  mark('Campo del Renacimiento', 0, 2.7, 0.4, 'estatuas de Kelsier y Vin', 'major');
  // canteros de flores alrededor de las estatuas
  const beds = new G.Pieza().add('hoja', new THREE.IcosahedronGeometry(1, 0).scale(1, 0.7, 1).translate(0, 0.4, 0));
  const flowers = [];
  for (let i = 0; i < 150; i++) {
    const a = (i / 150) * TAU, d = 1.75 + (i % 3) * 0.13;
    if (AVENUES.some((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * d < 0.2)) continue;
    const [x, z] = polar(a, d);
    flowers.push({ x, z, y: 0.03, s: 0.055 + r() * 0.03, tint: new THREE.Color(['#f2f0f6', '#c9b7e8', '#e88f9a'][i % 3]) });
  }
  put(beds, flowers, false);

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
    for (const k of [-1.4, 0.9]) taken.push([x + Math.sin(ry) * k, z + Math.cos(ry) * k, 1.55]);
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
  for (const [kind, h, deg, d] of SKYLINE) {
    const a = (deg * Math.PI) / 180, [x, z] = polar(a, d);
    if (hit(x, z, 1.05) || wetAt(x, z, 0.75)) continue;
    // si pisa una avenida, se corre lo justo
    let [X, Z] = [x, z];
    for (let k = 0; k < 12 && onRoad(X, Z, 1.02); k++) [X, Z] = polar(a + (k % 2 ? 1 : -1) * 0.02 * (k + 1), d);
    solid(G.towers[kind](h), X, Z, Math.PI / 2 - a);
    taken.push([X, Z, 1.12]);
    G.shade(root, X, 0, Z, 1.4, h * C, 1.4);
    heads.push([X, h * C, Z]);
  }

  /* ---------- puentes ---------- */

  const spans = [], small = [];
  const across = (a, d, list) => {
    const [x, z] = polar(a, d);
    list.push({ x, z, ry: -(a + Math.PI / 2), s: C });
  };
  for (const a of CANALS) for (const d of [MOAT + 0.42, 10.2, MID, 19.8, RAD + 0.05]) if (!hit(...polar(a, d), 0)) across(a, d, small);
  for (const a of AVENUES) {
    const [x, z] = polar(a, (ISLE + MOAT) / 2);
    small.push({ x, z, ry: -a, s: C });
  }
  for (const d of [MOAT + 0.5, 10, MID, 20]) for (const a of [0, Math.PI]) {
    const [x, z] = polar(a, d), near = river.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b));
    if (!inBay(x, z)) spans.push({ x, z: near[1], ry: Math.PI / 2, s: C });
  }
  put(G.bridge(15), small);
  put(G.bridge(29, 8), spans);
  const [ex] = spot('Eastbridge');
  const ez = river.reduce((b, p) => (Math.abs(p[0] - ex) < Math.abs(b[0] - ex) ? p : b))[1];
  solid(G.suspension(46), RAD + 0.05, ez, Math.PI / 2);
  taken.push([RAD, ez - 2.3, 0.9], [RAD, ez + 2.3, 0.9]);
  G.shade(root, RAD, 0, ez, 1, 2.2, 3);
  mark('Eastbridge', RAD, 2.8, ez, null, 'note');

  /* ---------- las vías ---------- */

  const ballast = lam({ color: '#7d7468' }), steel = lam({ color: '#4a4846' });
  for (const pts of rails) {
    lay(ribbon(THREE, pts, 0.52, -0.04, 0, 0.14), ballast);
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
  for (const [k, x, z, ry] of [['steamer', -37, -3.4, 0.25], ['clipper', -44, 6, -0.5], ['clipper', -52, -1.5, 2.7], ['steamer', -47, 15, 0.7], ['clipper', -38, 14, 2.2]]) ships.push([k, x, z, ry]);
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
  const leaf = (x, z, s = 0.09) => trees.push({ x, z, ry: r() * 6, s: s * (0.75 + r() * 0.5), tint: tint(LEAVES) });
  const rows = []; // [radio, hacia afuera, última hilera]
  for (const [from, to, n] of [[MOAT + 0.75, MID - 0.42, 4], [MID + 0.42, RAD - 0.56, 4], [RAD + 0.6, RAD + 2.5, 1]]) {
    const block = (to - from) / n;
    for (let i = 0; i < n; i++) rows.push([from + block * i + 0.46, false, from > RAD], [from + block * (i + 1) - (i < n - 1 ? 0.4 : 0) - 0.46, true, from > RAD]);
  }
  for (const [d, outward, rim] of rows) for (let a = 0, count = 0; a < TAU; ) {
    const [cx, cz] = polar(a, d), q = zone(cx, cz), kind = pick(picks[rim && q === 'noble' ? 'mixto' : q]), w = G.homes[kind][0] * C, turn = (w + 0.03) / d;
    const mid = a + turn / 2, [x, z] = polar(mid, d), ends = [polar(a + 0.04 / d, d), polar(a + turn - 0.04 / d, d)];
    const bad = [[x, z], ...ends].some(([X, Z]) => wetAt(X, Z) || onRoad(X, Z, 0.06) || hit(X, Z, 0.42) || onRail(X, Z, 0.4) || nearBay(X, Z, 0.9));
    if (bad || (rim && r() < 0.35)) {
      if (rim && !bad && r() < 0.6) leaf(x, z);
      a += 0.16 / d;
      count = 0;
      continue;
    }
    // en los barrios ricos, la hilera de atrás es jardín
    if (q === 'noble' && !outward && !rim) {
      for (let k = 0; k < 2; k++) if (r() < 0.8) leaf(...polar(a + turn * r(), d + (r() - 0.5) * 0.7), 0.1);
      lawns.push({ x, z, y: 0.012, ry: Math.PI / 2 - mid, s: [w + 0.16, 1, 1.1] });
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

  put(new G.Pieza().add('pasto', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), lawns, false);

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
  put(new G.Pieza().add('cultivo', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), strips.map((s) => ({ ...s, y: -0.035 })), false);
  for (let i = 0; i < (LITE ? 60 : 130); i++) {
    const [cx, cz] = polar(rf() * TAU, RAD + 6 + rf() * 60);
    if (!outside(cx, cz, 1) || farms.some(([p, q]) => Math.hypot(p - cx, q - cz) < 2.6)) continue;
    for (let k = 0; k < 7; k++) {
      const x = cx + (rf() - 0.5) * 2.6, z = cz + (rf() - 0.5) * 2.6;
      if (outside(x, z, 0.3)) leaf(x, z, 0.13);
    }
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
    if (d > ISLE - 0.25 || Math.abs(d - 2.9) < 0.28 || hit(x, z, -0.05) || AVENUES.some((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * d < 0.26)) continue;
    leaf(x, z, 0.085);
  }
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU, d = 0.5 + Math.sqrt(r()) * 1.5, [x, z] = polar(a, d);
    if (d > 0.9 || r() < 0.3) leaf(ax + x, az + z, 0.085);
  }
  const lamps = [];
  const free = (x, z) => !wetAt(x, z) && !hit(x, z, 0.05) && !nearBay(x, z, 0.3) && !onRail(x, z, 0.12);
  for (const a of AVENUES) for (let d = MOAT + 0.9, i = 0; d < RAD - 0.6; d += 0.42, i++) for (const k of [-1, 1]) {
    const [x, z] = [Math.cos(a) * d - Math.sin(a) * k * 0.4, Math.sin(a) * d + Math.cos(a) * k * 0.4];
    if (!free(x, z)) continue;
    if (i % 3 === 0) lamps.push({ x, z, ry: Math.PI / 2 - a, s: C * 0.95 });
    else poplars.push({ x, z, s: 0.062 + r() * 0.014, tint: tint(LEAVES) });
  }
  for (const [d, off] of [[RAD + 0.05, 0.5], [MID, 0.37]]) for (let i = 0, n = Math.round((TAU * d) / 1.15); i < n; i++) {
    const a = (i / n) * TAU, [x, z] = polar(a, d + (i % 2 ? off : -off));
    if (free(x, z)) lamps.push({ x, z, ry: Math.PI / 2 - a, s: C * 0.95 });
  }
  for (const a of AVENUES) for (const d of [1.6, 3.4]) {
    const [x, z] = polar(a + 0.12, d);
    lamps.push({ x, z, ry: -a, s: C * 0.8 });
  }
  put(G.tree(), trees);
  put(G.tree(true), poplars);
  put(G.lamp(), lamps, false);
  const halo = canvasTexture(THREE, 64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,232,180,0.95)');
    gr.addColorStop(0.22, 'rgba(255,196,110,0.4)');
    gr.addColorStop(1, 'rgba(255,160,70,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  });
  const spots = [...lamps.map((l) => [l.x, 0.5, l.z]), ...heads.map(([x, y, z]) => [x, y + 0.9, z])];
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

  /* ---------- lo que se mueve: trenes, automóviles y barcazas ---------- */

  root.add(fixed.group(mats, { occludes: false }));

  // las copias de un mismo vehículo se dibujan de una vez; `moved` las lleva adonde se las puso
  const fleets = [];
  const moving = (piece, n) => {
    const g = piece.instances(mats, Array.from({ length: n }, () => ({ x: 0, z: 0 })));
    g.traverse((o) => {
      o.castShadow = o.frustumCulled = false;
    });
    root.add(g);
    const cars = Array.from({ length: n }, () => new THREE.Object3D());
    for (const c of cars) c.scale.setScalar(C);
    fleets.push([g.children, [...cars]]);
    return cars;
  };
  const moved = () => {
    for (const [meshes, cars] of fleets) {
      cars.forEach((c, i) => {
        c.updateMatrix();
        for (const m of meshes) m.setMatrixAt(i, c.matrix);
      });
      for (const m of meshes) m.instanceMatrix.needsUpdate = true;
    }
  };
  // cada tren va y vuelve por su línea; `from`: hasta dónde llega sin salirse de la ciudad
  const engines = moving(G.engine(), 3), coaches = moving(G.coach(), 14);
  const trains = [[rails[0], 5, 2.3, 60], [rails[1], 6, 2.6, 190], [rails[2], 3, 1.5, 0]].map(([pts, n, v, s]) => {
    const way = track(pts), cars = [engines.pop(), ...coaches.splice(0, n)];
    return { way, cars, v, s, len: n * 1.02 };
  });
  const moveTrain = (tr, dt) => {
    tr.s += dt * tr.v;
    const lap = tr.way.total - tr.len, u = tr.s % (lap * 2), back = u > lap, head = tr.len + (back ? lap * 2 - u : u);
    tr.cars.forEach((c, i) => {
      const p = tr.way.at(head - i * 1.02);
      c.position.set(p.x, 0.11, p.z);
      c.rotation.y = p.ry;
    });
  };

  const autos = [];
  const auto = G.motorcar().merged();
  const n = LITE ? 40 : 90;
  const PAINT = ['#8c2f2a', '#2f4a68', '#3a5a42', '#2c2c30', '#c9b78c'];
  for (let i = 0; i < n; i++) autos.push({ line: i % 11, s: r() * 100, v: (0.5 + r() * 0.35) * (i % 2 ? 1 : -1) });
  const fleet = Object.entries(auto.parts).map(([m, [geo]]) => {
    const mesh = new THREE.InstancedMesh(geo, mats[m], n);
    if (m === 'tela') autos.forEach((_, i) => mesh.setColorAt(i, new THREE.Color(PAINT[i % PAINT.length])));
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V3 = new THREE.Vector3(), S3 = new THREE.Vector3(C, C, C), NONE = new THREE.Vector3(0, 0, 0);
  const moveAutos = (dt) => {
    autos.forEach((o, i) => {
      o.s += dt * o.v;
      const side = o.v > 0 ? 1 : -1;
      let x, z, dir;
      if (o.line < 8) {
        const a = AVENUES[o.line], span = RAD - MOAT - 1, d = MOAT + 0.7 + (((o.s % span) + span) % span);
        dir = side > 0 ? a : a + Math.PI;
        [x, z] = [Math.cos(a) * d - Math.sin(a) * side * 0.17, Math.sin(a) * d + Math.cos(a) * side * 0.17];
      } else {
        const d = (o.line === 8 ? MID : RAD + 0.05) + side * 0.17, a = o.s / d + i;
        [x, z] = polar(a, d);
        dir = a + (side * Math.PI) / 2;
      }
      // sobre los puentes, a la altura del tablero
      const hump = o.line < 8 ? 0 : Math.min(1, Math.max(0, 1.15 - Math.min(...[...CANALS, 0, Math.PI].map((b) => Math.abs(Math.sin(Math.atan2(z, x) - b)) * 15 + (Math.cos(Math.atan2(z, x) - b) < 0 ? 9 : 0)))) * 1.4);
      M.compose(V3.set(x, 0.03 + hump * 0.4, z), Q.setFromAxisAngle(UP, -dir), x < -20 && inBay(x - 0.5, z) ? NONE : S3); // el anillo se corta en el puerto
      for (const m of fleet) m.setMatrixAt(i, M);
    });
    for (const m of fleet) m.instanceMatrix.needsUpdate = true;
  };

  const barges = moving(G.barge(), 4);
  const boats = [[east, 6, 1], [east, 26, 1], [west, 4, 1], [west, 12, 1]].map(([pts, s], i) => ({ way: track(pts), s, mesh: barges[i] }));
  const moveBoats = (dt) => {
    for (const b of boats) {
      b.s += dt * 0.32;
      const span = Math.min(b.way.total, 62), off = b.way.total - span, p = b.way.at(off + (b.s % span));
      b.mesh.position.set(p.x, 0.05, p.z);
      b.mesh.rotation.y = p.ry;
    }
  };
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
    update(dt) {
      dt = Math.min(dt, 0.1);
      t += dt;
      air.time.value = t;
      water.uniforms.uT.value = t;
      fumes(t);
      for (const tr of trains) moveTrain(tr, dt);
      moveAutos(dt);
      moveBoats(dt);
      moved();
    },
  };
}
