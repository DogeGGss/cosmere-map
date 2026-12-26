/**
 * Narak, el asentamiento de los oyentes: las ruinas de una ciudad antiquísima,
 * comidas por siglos de crem, que ellos habitan con techos de caparazón,
 * toldos de cuero y cortinas en las puertas. Cada ruina se esculpe una vez y
 * se repite; todo el pueblo termina en tres mallas (piedra, caparazón y
 * avíos). Las casas se arman con la puerta hacia +z y la base en y = 0.
 */
import { LITE } from '../../../views/scene3d.js';
import { makeNoise3 } from '../../../art/random.js';
import { sculpt, smin, smax, egg, limb } from '../../../art/escultura.js';
import { chitin, sheet } from './llanuras-abismoide.js';
import { Kit, hearth, dryingRack, weaponRack, stores, rockbudBed, stakes } from './llanuras-avios.js';

const { sin, cos, abs, max, min, PI, hypot, atan2, sqrt, exp } = Math;
const TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/* ---------- materiales ---------- */

/**
 * Piedra vieja bajo el crem: donde la costra se cayó asoman las hiladas de
 * bloques; por las paredes chorrean vetas y los huecos quedan oscuros (la
 * hondura viene en uv.x, ver `sculpt`).
 */
export function ruinMaterial(THREE, grain, { dark = '#7a6448', light = '#cdb58e', moss = 0.5, bare = 1 } = {}) {
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { nGrain: { value: grain }, nDark: { value: new THREE.Color(dark) }, nLight: { value: new THREE.Color(light) }, nMoss: { value: moss }, nShow: { value: bare } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 nPos, nNor; varying float nHole;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nnPos = (modelMatrix * vec4(position, 1.0)).xyz; nNor = mat3(modelMatrix) * normal; nHole = uv.x;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 nPos, nNor; varying float nHole; uniform sampler2D nGrain; uniform vec3 nDark, nLight; uniform float nMoss, nShow;
        float nTri(vec3 p, vec3 w) { return pow(texture2D(nGrain, p.zy, 2.0).r * w.x + texture2D(nGrain, p.xz, 2.0).r * w.y + texture2D(nGrain, p.xy, 2.0).r * w.z, 0.4545); }`)
      .replace('#include <color_fragment>', `
        vec3 nN = normalize(nNor), nW = pow(abs(nN), vec3(3.0)); nW /= nW.x + nW.y + nW.z;
        float nA = nTri(nPos / 5.3, nW), nB = nTri(nPos / 1.6, nW), nC = nTri(nPos / 0.55, nW);
        float nU = dot(nPos.xz, normalize(vec2(-nN.z, nN.x) + 1e-4)), nWall = 1.0 - smoothstep(0.35, 0.7, abs(nN.y));
        // hiladas: juntas cada tanto, corridas media pieza en cada fila
        float nRow = nPos.y / 0.135, nBrick = nU / 0.3 + 0.5 * mod(floor(nRow), 2.0);
        vec2 nJ = abs(fract(vec2(nBrick, nRow)) - 0.5) * vec2(0.3, 0.135);
        float nBare = nShow * nWall * smoothstep(0.55, 0.66, nB * 0.5 + nA * 0.55);
        float nGap = smoothstep(0.012, 0.028, min(0.15 - nJ.x, 0.0675 - nJ.y));
        float nTone = fract(sin(dot(floor(vec2(nBrick, nRow)), vec2(12.9898, 78.233))) * 437.58);
        float nDrip = nWall * smoothstep(0.42, 0.75, texture2D(nGrain, vec2(nU * 0.9, nPos.y * 0.06)).r);
        vec3 nCrem = mix(nDark, nLight, clamp(nA * 0.45 + nB * 0.45 + nC * 0.25, 0.0, 1.0));
        nCrem = mix(nCrem, nLight * 1.12, max(0.0, nN.y) * 0.45) * (1.0 - nDrip * 0.3);
        vec3 nStone = mix(nDark, nLight, 0.32 + nTone * 0.3 + nC * 0.2) * vec3(0.86, 0.87, 0.9) * mix(0.42, 1.0, nGap);
        vec3 nCol = mix(nCrem, nStone, nBare * 0.85);
        nCol = mix(nCol, vec3(0.2, 0.22, 0.09), nMoss * smoothstep(0.55, 0.8, nA * 0.5 + nC * 0.6) * smoothstep(0.1, 0.8, nN.y) * 0.6);
        diffuseColor.rgb = nCol * mix(0.26, 1.06, smoothstep(0.12, 0.72, nHole));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float hgt = (nB * 0.09 + nC * 0.045 + nBare * (nGap * 0.03 - 0.03)) * (1.0 - smoothstep(35.0, 110.0, length(vViewPosition)));
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2));
        }`);
  };
  mat.customProgramCacheKey = () => 'narak-ruina';
  return mat;
}

/** Caparazones de distintos animales: el borde siempre más claro. */
const SHELLS = [
  [[0, '#120b0c'], [0.35, '#43261f'], [0.62, '#7c4a35'], [0.85, '#b0805c'], [1, '#dcc09a']],
  [[0, '#0d0a10'], [0.35, '#2a2032'], [0.62, '#4c3c56'], [0.85, '#856f7c'], [1, '#c3ab9c']],
  [[0, '#150b08'], [0.35, '#4d1d17'], [0.62, '#87382a'], [0.85, '#b96c4e'], [1, '#e0b48e']],
  [[0, '#15120c'], [0.35, '#4c4230'], [0.62, '#83744f'], [0.85, '#b3a27a'], [1, '#e0d3ae']],
];

/* ---------- ruinas esculpidas ---------- */

const n3 = makeNoise3('narak-crem');
const slab = (x, y, z, a, b, c, r) => {
  const qx = abs(x) - a + r, qy = abs(y) - b + r, qz = abs(z) - c + r;
  return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
};
/** La costra: bultos grandes y chicos, y chorreaduras que bajan por las paredes. */
const crust = (x, y, z, q) => (n3(x * 1.4 + q, y * 0.9 + 7, z * 1.4 + q) - 0.5) * 0.2 + (n3(x * 3.4 + q, y * 1.3 + 3, z * 3.4 + q) - 0.5) * 0.05;
const skirt = (d, x, y, z, a, c) => smin(d, egg(x, y + 0.03, z, a, 0.17, c), 0.2); // crem amontonado al pie

/** Casa: muros gordos que se angostan hacia arriba, con la puerta hundida y una ventana a cada lado. */
const home = (a, h, c, q, door = 0) => (x, y, z) => {
  const k = 1 + y * 0.13, top = h + (n3(x * 1.3 + q, 2, z * 1.3 + q) - 0.5) * 0.34;
  let d = slab(x * k, y - top / 2, z * k, a, top / 2, c, 0.13) * 0.85;
  for (const s of [-1, 1]) d = smin(d, limb(x, y, z, s * a * 0.96, 0, c * 0.9, s * a * 0.84, h * 0.8, c * 0.8, 0.17, 0.09), 0.12); // contrafuertes
  d = skirt(d, x, y, z, a + 0.24, c + 0.24) + crust(x, y, z, q);
  d = smin(d, slab(x - door, y - 0.6, z - c + 0.02, 0.27, 0.05, 0.12, 0.03), 0.05); // el dintel
  d = smax(d, -max(slab(x - door, y - 0.24, z - c, 0.16, 0.31, 0.24, 0.05), -y + 0.01), 0.04);
  return smax(d, -slab(abs(x) - a, y - h * 0.62, z + 0.1, 0.2, 0.1, 0.12, 0.04), 0.04);
};
/** Ruina sin techo: sólo quedan las paredes, rotas a distinta altura. */
const shellOfHouse = (a, h, c, q) => (x, y, z) => {
  const g = atan2(z, x), top = h * (0.42 + 0.75 * n3(cos(g) * 1.6 + q, sin(g) * 1.6 + q, 1));
  let d = slab(x, y - top / 2, z, a, top / 2, c, 0.08);
  d = smax(d, -slab(x, y - 0.9, z, a - 0.2, 0.86, c - 0.2, 0.08), 0.06);
  d = skirt(d, x, y, z, a + 0.18, c + 0.18) + crust(x, y, z, q) * 0.8;
  return smax(d, -slab(x, y - 0.45, z - c, 0.32, 0.5, 0.45, 0.06), 0.06);
};
/** Torre desmochada. */
const tower = (rad, h, q) => (x, y, z) => {
  const g = atan2(z, x), top = h * (0.84 + 0.3 * n3(cos(g) * 1.5 + q, sin(g) * 1.5 + q, 4));
  let d = max(hypot(x, z) - rad * (1.08 - 0.16 * (y / h)), y - top) * 0.9;
  d = smax(d, -max(hypot(x, z) - rad * 0.62, h * 0.72 - y), 0.05);
  d = smin(d, max(abs(hypot(x, z) - rad * 0.98) - 0.07, abs(y - h * 0.6) - 0.05), 0.06); // una moldura gastada
  d = skirt(d, x, y, z, rad + 0.3, rad + 0.3) + crust(x, y, z, q);
  d = smax(d, -max(slab(x, y - 0.24, z - rad, 0.15, 0.31, 0.3, 0.05), -y + 0.01), 0.04);
  return smax(d, -slab(x, y - h * 0.76, z - rad, 0.08, 0.14, 0.3, 0.03), 0.03);
};
/** Un bulto de crem que alguna vez fue un cuarto. */
const hut = (rad, h, q) => (x, y, z) => {
  let d = egg(x, y - h * 0.2, z, rad, h * 0.8, rad * 0.94);
  d = skirt(d, x, y, z, rad + 0.2, rad + 0.2) + crust(x, y, z, q);
  d = smin(d, limb(x, y, z, -0.2, 0.42, rad * 0.86, 0.2, 0.42, rad * 0.86, 0.07), 0.08);
  return smax(d, -max(slab(x, y - 0.18, z - rad, 0.15, 0.24, 0.36, 0.07), -y + 0.01), 0.04);
};
/** El centro: un gran montículo con forma de algo, que nadie sabe qué esconde. */
const mound = (x, y, z) => {
  const d0 = hypot(x, z), g = atan2(z, x);
  let d = smin(egg(x, y + 0.2, z, 2.75, 0.75, 2.75), max(d0 - 0.92, y - 1.5) * 0.9, 0.5);
  d = smin(d, egg(x, y - 1.45, z, 0.86, 0.45, 0.86), 0.3);
  const w = ((g / TAU) * 10 + 20) % 1, a = ((Math.floor((g / TAU) * 10 + 20) + 0.5 - 20) / 10) * TAU; // diez bultos parejos alrededor
  if (w >= 0) d = smin(d, limb(x, y, z, cos(a) * 2.35, 0, sin(a) * 2.35, cos(a) * 2.3, 0.62, sin(a) * 2.3, 0.2, 0.1), 0.25);
  return d + crust(x, y, z, 3) * 1.25;
};
/** Restos: un pilar partido con su arranque de muro, y un arco que todavía aguanta. */
const stump = (x, y, z) => {
  const top = 0.8 + n3(x * 3, 1, z * 3) * 0.4;
  let d = max(hypot(x, z) - 0.2 + y * 0.03, y - top);
  d = smin(d, slab(x - 0.36, y - 0.16, z, 0.36, 0.2 - x * 0.12, 0.1, 0.04), 0.1);
  return skirt(d, x, y, z, 0.42, 0.36) + crust(x, y, z, 11) * 0.7;
};
const archway = (x, y, z) => {
  let d = max(abs(hypot(x, max(0, y - 0.62)) - 0.62) - 0.15, abs(z) - 0.17);
  d = smin(d, egg(abs(x) - 0.62, y, z, 0.36, 0.16, 0.34), 0.15);
  return d + crust(x, y, z, 5) * 0.8;
};

/* ---------- techos de caparazón ---------- */

/** Un caparazón entero puesto de techo, con sus anillos: cada uno monta sobre el que sigue y remata a los costados en una punta. */
function dome(THREE, w, d, rise, band, seed) {
  const B = LITE ? 4 : 6, nA = LITE ? 10 : 16;
  return sheet(THREE, B * 2, nA + 1, (i, j) => {
    const end = i % 2, t = max(-1, min(1, -1 + (2 * ((i >> 1) + end * 1.16)) / (B + 0.1))), s = (j / nA) * 2 - 1, tip = end * smooth(0.86, 1, abs(s)), keel = exp(-((s / 0.13) ** 2));
    const half = sqrt(1 - Math.pow(abs(t), 2.4) * 0.86) * (1 + 0.05 * sin(seed + t * 4)) + tip * 0.07 + end * 0.025;
    const y = rise * (1 - Math.pow(abs(t), 2.2) * 0.72) * Math.pow(max(0, cos(s * 1.42)), 0.72) + end * 0.045 + keel * (0.03 + end * 0.05);
    return {
      p: [(sin(s * 1.42) / 0.9887) * half * w * 0.5, y, t * d * 0.5 + tip * 0.09 + keel * end * 0.07], c: [0, -rise * 0.4, t * d * 0.5],
      u: min(0.98, (end ? 0.86 : 0.24) + keel * 0.12), v: (band + 0.12 + 0.76 * abs((s * 2 + 8) % 2 - 1)) / 4,
    };
  });
}
/** Placa curva de un animal alargado, para techar por tramos: cada una monta sobre la que sigue. */
function plate(THREE, len, d, rise, band) {
  const rows = [[0, 0.95, 0.15], [0.3, 0.99, 0.45], [0.7, 1.01, 0.6], [0.93, 1.045, 0.8], [1, 1.055, 0.98], [1, 1, 0.2], [0.8, 0.95, 0.05]], nA = LITE ? 14 : 22;
  return sheet(THREE, rows.length, nA + 1, (i, j) => {
    const a = (j / nA - 0.5) * 2.9, [s, k, u] = rows[i], mid = exp(-((a / 0.16) ** 2)), side = exp(-(((abs(a) - 0.8) / 0.16) ** 2)), t = s + (mid * 0.34 + side * 0.2) * s * s;
    return {
      p: [(t - 0.5) * len, cos(a) * rise * k + (mid * 0.09 + side * 0.05) * s, sin(a) * d * 0.5 * k], c: [(t - 0.5) * len, -0.1, 0],
      u: min(0.98, u + (mid + side) * 0.2 * s), v: (band + 0.12 + 0.76 * abs((a * 2 + 8) % 2 - 1)) / 4,
    };
  });
}

/* ---------- el pueblo ---------- */

const SIZE = { larga: 1.24, casa: 0.96, casa2: 1.04, abierta: 1.04, torre: 0.68, choza: 0.58 };
const PLANS = {
  oyentes: { from: 3.5, to: 7.6, list: { larga: 4, casa: 7, casa2: 5, abierta: 4, torre: 2, choza: 8 }, beds: 5, racks: 2, dry: 6, stores: 7, fires: 7, remains: 9 },
  guerra: { from: 3.5, to: 7.1, list: { larga: 4, casa: 7, casa2: 5, abierta: 3, torre: 3, choza: 7 }, beds: 1, racks: 5, dry: 3, stores: 7, fires: 6, remains: 6, stakes: 26 },
  // la coalición: las ruinas están, pero nadie las techó con caparazón
  tormenta: { from: 4.3, to: 6.9, bare: true, list: { casa: 2, abierta: 3, torre: 1, choza: 2 }, stores: 3, remains: 5 },
  libre: { from: 4.3, to: 6.9, list: { larga: 2, casa: 3, casa2: 3, abierta: 2, choza: 5 }, beds: 3, racks: 2, dry: 4, stores: 5, fires: 6, remains: 3 },
};

/**
 * @param plan  una de las épocas de PLANS
 * @returns {{ group, fires: [], free: (x, z, r) => boolean }}  `fires`: dónde hay fogones; `free`: si un lugar está libre
 */
export function settlement(THREE, { Pieza, grain, r, plan: name, avios, moss = 0.5, y = 0.35 }) {
  const plan = PLANS[name], cell = LITE ? 0.16 : 0.115, town = new Pieza();
  const mats = {
    avios, ruina: ruinMaterial(THREE, grain, { moss }),
    caparazon: chitin(THREE, grain, { bands: SHELLS, seed: 'techos', dust: '#c3ae8a', scale: 1.3, shininess: 22, specular: '#5a4a44', dusty: 0.9, side: THREE.DoubleSide }),
  };
  const own = { own: true };
  const ruin = (f, lo, hi, c = cell) => new Pieza().add('ruina', sculpt(THREE, f, lo, hi, c), null, own);
  const box = (a, h, c) => [[-a - 0.45, -0.1, -c - 0.45], [a + 0.45, h + 0.35, c + 0.45]];
  const base = {
    casa: () => ruin(home(0.78, 0.86, 0.62, 4), ...box(0.78, 0.86, 0.62)),
    casa2: () => ruin(home(0.9, 0.78, 0.6, 21, 0.3), ...box(0.9, 0.78, 0.6)),
    larga: () => ruin(home(1.2, 0.66, 0.5, 33, -0.4), ...box(1.2, 0.66, 0.5)),
    abierta: () => ruin(shellOfHouse(0.95, 0.95, 0.8, 9), ...box(0.95, 1.05, 0.8)),
    torre: () => ruin(tower(0.55, 1.9, 14), ...box(0.6, 2.2, 0.6)),
    choza: () => ruin(hut(0.55, 0.66, 27), ...box(0.55, 0.66, 0.55)),
  };
  const made = {}, one = (type) => (made[type] ??= base[type]());
  const kit = () => new Kit(THREE, Pieza);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const HIDES = ['cuero', 'ocre', 'oxido', 'cuero'];
  const shell = (geo, x, yy, z, tilt = 0, ry = 0) => roof.add('caparazon', geo, new THREE.Matrix4().compose(new THREE.Vector3(x, yy, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, ry, tilt * 0.6)), new THREE.Vector3(1, 1, 1)), own);
  let roof = null; // la casa que se está armando

  /** Toldo de cuero sostenido por dos palos, delante de la puerta. */
  const awning = (k, x, z, w, h, out) => {
    const lean = (r() - 0.5) * 0.16;
    for (const s of [-1, 1]) k.rod('hueso', [x + s * w, 0, z + out], [x + s * w * 0.94 + lean, h * 0.78, z + out - 0.05], 0.024, 0.016);
    k.cloth(pick(HIDES), [[x - w * 0.9, h, z - 0.04], [x + w * 0.9, h, z - 0.04], [x + w * 0.96 + lean, h * 0.78, z + out - 0.03], [x - w * 0.92 + lean, h * 0.78, z + out - 0.03]], 0.09, { n: 6 });
  };
  const curtain = (k, x, z, side = 0.6) => k.cloth(pick(HIDES), [[x - 0.17, 0.56, z], [x + 0.17, 0.56, z], [x + 0.17 * side, 0.04, z + 0.05], [x - 0.16, 0.05, z + 0.02]], 0, { n: 5, fold: 0.035 });
  const house = {
    casa(k) {
      const h = 0.9, b = Math.floor(r() * 4);
      if (!plan.bare) {
        shell(dome(THREE, 2.05 + r() * 0.2, 1.75 + r() * 0.15, 0.5 + r() * 0.16, b, r() * 6), 0, h - 0.08, 0, (r() - 0.5) * 0.12, (r() - 0.5) * 0.4);
        for (const s of [-1, 1]) for (const t of [-1, 1]) k.rod('hueso', [s * 0.62, 0.5, t * 0.5], [s * 0.86, h + 0.02, t * 0.72], 0.032, 0.02);
      } else k.cloth('ocre', [[-0.86, h + 0.2, -0.66], [0.86, h + 0.12, -0.68], [0.84, h + 0.18, 0.7], [-0.88, h + 0.1, 0.68]], 0.07, { n: 7 });
      curtain(k, 0, 0.6);
      if (r() < 0.55) awning(k, 0, 0.72, 0.42, 0.74, 0.55);
    },
    casa2(k) {
      const h = 0.82, b = Math.floor(r() * 4);
      // dos caparazones, uno montado sobre otro
      shell(dome(THREE, 1.5, 1.7, 0.42, b, r() * 6), 0.42, h - 0.1, 0, -0.05, 0.2);
      shell(dome(THREE, 1.45, 1.65, 0.46, (b + 1) % 4, r() * 6), -0.42, h + 0.04, 0.02, 0.07, -0.3);
      curtain(k, 0.3, 0.58);
      for (const s of [-1, 1]) k.rod('hueso', [s * 0.8, 0.45, 0.5], [s * 0.98, h + 0.1, 0.7], 0.032, 0.02);
      if (r() < 0.6) awning(k, -0.36, 0.72, 0.36, 0.68, 0.5);
    },
    larga(k) {
      const b = Math.floor(r() * 4), N = 5, big = 1 + r() * 0.12;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1) - 0.5, s = 1 - abs(u) * 0.42;
        shell(plate(THREE, 0.74, 1.45 * s * big, 0.56 * s, b), u * 2.25, 0.5, 0);
      }
      for (const s of [-1, 1]) for (const x of [-0.95, 0, 0.95]) k.rod('hueso', [x, 0.3, s * 0.52], [x, 0.66, s * 0.74], 0.03, 0.022);
      curtain(k, -0.4, 0.5);
    },
    abierta(k) {
      // sin techo: cueros tendidos entre palos, y la vida adentro
      const a = pick(HIDES), P = [[-0.85, 1.12, -0.6], [0.8, 0.95, -0.7], [0.85, 0.8, 0.45], [-0.75, 0.9, 0.5]];
      P.forEach(([x, h, z]) => k.rod('hueso', [x * 0.96, 0, z * 0.96], [x, h + 0.08, z], 0.03, 0.018));
      k.cloth(a, P, 0.2, { n: 7, fold: 0.03 });
      if (r() < 0.6) k.cloth(pick(HIDES), [[-0.5, 1.02, -0.72], [0.5, 1.0, -0.74], [0.42, 0.42, -0.98], [-0.46, 0.45, -1.0]], 0.02, { fold: 0.04 });
      k.cloth('oxido', [[-0.5, 0.075, -0.4], [0.35, 0.075, -0.45], [0.4, 0.075, 0.1], [-0.45, 0.075, 0.15]], 0, { n: 3 });
    },
    torre(k) {
      const h = 1.62;
      if (!plan.bare) shell(dome(THREE, 1.24, 1.3, 0.4, 2, r() * 6), 0, h + 0.02, 0, 0.1);
      // la escalera y un paño colgado
      for (const s of [-1, 1]) k.rod('madera', [0.5 + s * 0.08, 0, 0.62], [0.36 + s * 0.08, 1.75, 0.34], 0.016, 0.016, 3);
      for (let i = 0; i < 9; i++) k.rod('madera', [0.42 - i * 0.0145, 0.16 + i * 0.175, 0.594 - i * 0.028], [0.58 - i * 0.0145, 0.16 + i * 0.175, 0.594 - i * 0.028], 0.011, 0.011, 3);
      k.cloth('oxido', [[-0.5, 1.5, 0.36], [-0.16, 1.5, 0.56], [-0.18, 0.75, 0.68], [-0.54, 0.8, 0.46]], 0, { fold: 0.04 });
      curtain(k, 0, 0.56);
    },
    choza(k) {
      if (!plan.bare && r() < 0.65) shell(dome(THREE, 1.12, 1.1, 0.3, Math.floor(r() * 4), r() * 6), 0, 0.42, -0.04, 0.1, (r() - 0.5) * 1.4);
      curtain(k, 0, 0.52, 0.4);
    },
  };

  /* dónde va cada cosa: primero lo grande, y nada encima de nada */
  const taken = [], fires = [];
  const free = (x, z, rad = 0.12) => taken.every((t) => hypot(t.x - x, t.z - z) > t.r + rad);
  const spot = (rad, from = plan.from, to = plan.to, tries = 260) => {
    for (let i = 0; i < tries; i++) {
      const a = r() * TAU, d = sqrt(lerp((from + rad) ** 2, (to - rad * 0.55) ** 2, r())), x = cos(a) * d, z = sin(a) * d;
      // cuatro calles que llegan al centro quedan despejadas
      const lane = abs(((((a - 0.5) / (PI / 2)) % 1) + 1) % 1 - 0.5) * (PI / 2) * d;
      if (rad > 0.6 && lane > (PI / 4) * d - rad - 0.1) continue;
      if (free(x, z, rad)) {
        taken.push({ x, z, r: rad });
        return { x, z, ry: atan2(-x, -z) };
      }
    }
    return null;
  };
  for (const type of ['larga', 'abierta', 'casa2', 'casa', 'torre', 'choza']) for (let i = 0; i < (plan.list[type] ?? 0); i++) {
    const at = spot(SIZE[type]);
    if (!at) continue;
    roof = new Pieza();
    const k = kit(), s = 0.84 + r() * 0.12, ry = at.ry + (r() - 0.5) * 0.7;
    house[type](k);
    town.use(one(type), at.x, y - 0.02, at.z, ry, [s, s * (0.92 + r() * 0.2), s]).absorb(roof, at.x, y - 0.02, at.z, ry, s).absorb(k.p, at.x, y - 0.02, at.z, ry, s);
  }
  const put = (count, rad, fn, from, to) => {
    for (let i = 0; i < (count ?? 0); i++) {
      const at = spot(rad, from, to, 140);
      if (!at) continue;
      const k = kit();
      fn(k, at);
      town.absorb(k.p, at.x, y, at.z, at.ry + (r() - 0.5) * 0.8);
    }
  };
  put(plan.beds, 0.72, (k) => rockbudBed(k, r), plan.from, plan.stakes ? 7.3 : 8);
  put(plan.fires, 0.42, (k, at) => {
    hearth(k, r() < 0.75);
    fires.push({ x: at.x, y, z: at.z });
  }, name === 'libre' ? 4 : 2.9);
  put(plan.racks, 0.46, weaponRack, plan.from, 7.6);
  put(plan.dry, 0.42, (k) => dryingRack(k, pick(HIDES)), plan.from, 7.8);
  put(plan.stores, 0.42, (k) => stores(k, r), plan.from, 7.7);
  if (plan.remains) {
    const old = [ruin(stump, [-0.7, -0.1, -0.6], [1.0, 1.35, 0.6], cell), ruin(archway, [-1.15, -0.1, -0.6], [1.15, 1.6, 0.6], cell)];
    for (let i = 0; i < plan.remains; i++) {
      const at = spot(i % 3 ? 0.4 : 0.7, plan.from - 0.4, 8);
      if (at) town.use(old[i % 3 ? 0 : 1], at.x, y - 0.04, at.z, r() * TAU, 0.8 + r() * 0.4);
    }
  }
  for (let i = 0; i < (plan.stakes ?? 0); i++) {
    const a = ((i + 0.5) / plan.stakes) * TAU, gate = abs(((((a - 0.5) / (PI / 2)) % 1) + 1) % 1 - 0.5);
    if (gate > 0.42) continue; // las salidas
    const k = kit(), d = 8 + (r() - 0.5) * 0.16;
    stakes(k, r);
    town.absorb(k.p, cos(a) * d, y - 0.02, sin(a) * d, -a);
  }
  if (name === 'oyentes' || name === 'guerra') town.absorb(ruin(mound, [-3.1, -0.12, -3.1], [3.1, 2.25, 3.1], LITE ? 0.26 : 0.17), 0, y - 0.05, 0);
  for (const f of fires) f.y = y;
  return { group: town.group(mats, { occludes: false }), fires, free };
}

/* ---------- la crisálida ---------- */

const LEAN = 0.16; // cuánto se ladea hacia +x al subir
const chrys = (x, y, z) => {
  // el capullo: anillado como una pupa, con la envoltura de roca en vueltas
  const X = x - (y - 1.4) * LEAN, turn = y * 2.5 + X * 0.55 + sin(atan2(z, X) * 2) * 0.25;
  let d = egg(X, y - 1.55, z, 1.4, 2.05, 1.28) - 0.13 * Math.pow(abs(sin(turn)), 0.55) + 0.06;
  for (let i = 0; i < 9; i++) { // amarras que lo pegan al suelo
    const a = i * 0.7 + sin(i * 5) * 0.16, c = cos(a), s = sin(a), L = 2.3 + sin(i * 3.3) * 0.4, h = 1.35 + sin(i * 2.3) * 0.6;
    if (X * c + z * s < 0.2) continue;
    d = smin(d, limb(x, y, z, c * 1.2, h, s * 1.1, c * 1.75, h * 0.36, s * 1.65, 0.12, 0.1), 0.16);
    d = smin(d, limb(x, y, z, c * 1.75, h * 0.36, s * 1.65, c * L * 1.1, -0.05, s * L, 0.1, 0.2), 0.1);
  }
  d = smin(d, egg(x, y + 0.05, z, 2.2, 0.26, 2.0), 0.3);
  return d + (n3(x * 1.6 + 3, y * 1.6 + 3, z * 1.6 + 3) - 0.5) * 0.12 + (n3(x * 4 + 3, y * 4, z * 4 + 3) - 0.5) * 0.04;
};

/** El capullo de roca en que se encierra un abismoide: por la espalda asoman las placas del animal. Mira hacia -x. */
export function chrysalis(THREE, { Pieza, grain }) {
  const p = new Pieza(), own = { own: true }, N = 7, nA = LITE ? 14 : 24, ROWS = [[0, 1.0, 0.1], [0.35, 1.05, 0.45], [0.8, 1.1, 0.72], [1, 1.13, 0.98], [1, 1.02, 0.1]];
  p.add('ruina', sculpt(THREE, chrys, [-3.1, -0.3, -3], [3.3, 3.95, 3], LITE ? 0.26 : 0.165), null, own);
  for (let k = 0; k < N; k++) {
    p.add('caparazon', sheet(THREE, ROWS.length, nA + 1, (i, j) => {
      // las placas bajan desde la punta; el borde de cada una cae sobre la siguiente
      const a = (j / nA - 0.5) * 2.3, [s, out, u] = ROWS[i], keel = exp(-((a / 0.14) ** 2)), wing = exp(-(((abs(a) - 0.72) / 0.13) ** 2)), edge = smooth(0.8, 1.15, abs(a));
      const h = 3.42 - (k + s * 1.16 + (keel * 0.42 + wing * 0.24) * s * s - edge * 0.35) * 0.43, ring = sqrt(max(0.02, 1 - ((h - 1.55) / 2.12) ** 2)), rad = (out - edge * 0.12) * ring + (keel * 0.1 + wing * 0.06) * s;
      return {
        p: [-cos(a) * 1.44 * rad + (h - 1.4) * LEAN, h, sin(a) * 1.34 * rad], c: [(h - 1.4) * LEAN, h, 0],
        u: min(0.98, u + (keel + wing) * 0.2 * s), v: (1.1 + 0.8 * abs((a * 2 + k * 0.4 + 8) % 2 - 1)) / 4,
      };
    }), null, own);
  }
  return p.group({
    ruina: ruinMaterial(THREE, grain, { dark: '#4b3f33', light: '#b39c7b', moss: 0.7, bare: 0 }),
    caparazon: chitin(THREE, grain, { bands: [SHELLS[1], SHELLS[1], SHELLS[1], SHELLS[1]], seed: 'capullo', dust: '#b7a384' }),
  }, { occludes: false });
}
