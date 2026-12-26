/**
 * El abismoide de las Llanuras Quebradas: un crustáceo enorme, largo y
 * acorazado. El lomo son placas que se montan unas sobre otras a lo largo de
 * una curva, con hileras de púas en el borde; la cabeza y los pies están
 * esculpidos (art/escultura.js).
 *
 * Medidas locales: parado sobre y = 0, con el origen bajo el pecho. Mira hacia +x.
 */
import { canvasTexture, LITE } from '../../../views/scene3d.js';
import { rng, makeNoise3 } from '../../../art/random.js';
import { sculpt, smin, smax, egg, limb } from '../../../art/escultura.js';

const { sin, cos, abs, max, min, PI, hypot, exp } = Math;
const TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Valor de una lista de [t, valor] en t, con transiciones suaves. */
const track = (keys, t) => {
  let k = 0;
  while (k < keys.length - 2 && keys[k + 1][0] < t) k++;
  return lerp(keys[k][1], keys[k + 1][1], smooth(keys[k][0], keys[k + 1][0], t));
};

/* ---------- caparazón: el material ---------- */

/**
 * Quitina. En la textura, u va de los pliegues (oscuro) a los cantos gastados
 * (claro); v tiene cuatro franjas de colores, `bands`, de abajo hacia arriba.
 * Encima, el sombreador suma poros y manchas según el lugar, y el polvo de
 * crem que se junta en lo que mira hacia arriba.
 */
export function chitin(THREE, grain, { bands, dust, seed = 'quitina', lines = 0.13, scale = 2.6, shininess = 30, specular = '#4a4256', dusty = 1, sway = null, side = THREE.FrontSide }) {
  const map = canvasTexture(THREE, 256, 128, (g, w, h) => {
    const r = rng(seed);
    bands.forEach((stops, i) => {
      const k = g.createLinearGradient(0, 0, w, 0);
      stops.forEach(([t, c]) => k.addColorStop(t, c));
      g.fillStyle = k;
      g.fillRect(0, h * (0.75 - i * 0.25), w, h * 0.25);
    });
    // líneas de crecimiento
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,226,236' : '8,2,14'},${r() * lines})`;
      g.fillRect(r() * w, r() * h, 6 + r() * 60, 1);
    }
  });
  const mat = new THREE.MeshPhongMaterial({ map, shininess, specular, side });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { qDust: { value: new THREE.Color(dust) }, qScale: { value: scale }, qDusty: { value: dusty }, qTime: sway || { value: 0 } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 qPos, qNor, qUp; uniform float qTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        qPos = position; qNor = normal; qUp = mat3(modelMatrix) * normal;
        ${sway ? 'transformed.z += sin(qTime * 0.7 + position.x * 0.28) * 0.035 * pow(max(0.0, -position.x - 5.0), 1.6);' : ''} // la cola se mece
        #ifdef USE_INSTANCING
          qPos += instanceMatrix[3].xyz * 0.37; qUp = mat3(modelMatrix) * mat3(instanceMatrix) * normal;
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 qPos, qNor, qUp; uniform vec3 qDust; uniform float qScale, qDusty;
        // ruido por cuenta, no de una textura: de muy cerca no se le ven los cuadraditos
        float qHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
        float qCell(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
          return mix(mix(mix(qHash(i), qHash(i + vec3(1, 0, 0)), f.x), mix(qHash(i + vec3(0, 1, 0)), qHash(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(qHash(i + vec3(0, 0, 1)), qHash(i + vec3(1, 0, 1)), f.x), mix(qHash(i + vec3(0, 1, 1)), qHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 qP = qPos * 7.0 / qScale + 40.0;
        float qA = qCell(qP) * 0.62 + qCell(qP * 2.13) * 0.38, qB = qCell(qP * 4.3) * 0.65 + qCell(qP * 9.1) * 0.35;
        diffuseColor.rgb *= 0.5 + qA * 0.85 + (qB - 0.5) * 0.35;
        float qD = qDusty * smoothstep(0.3, 1.1, normalize(qUp).y + (qA - 0.5) * 0.9) * smoothstep(0.4, 0.8, qB * 0.5 + qA * 0.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, qDust * (0.6 + qB * 0.6), qD * 0.34);`)
      .replace('#include <specularmap_fragment>', 'float specularStrength = (0.35 + qB) * (1.0 - min(1.0, qD) * 0.8);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float hgt = (qA * 0.14 + qB * 0.05) * qScale * 0.4 * (1.0 - smoothstep(60.0, 170.0, length(vViewPosition)));
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2));
        }`);
  };
  mat.customProgramCacheKey = () => 'quitina' + !!sway;
  return mat;
}

/* ---------- mallas ---------- */

/**
 * Una superficie de nu × nv puntos. `f(i, j)` devuelve el punto, las dos
 * coordenadas de textura y un punto de adentro, que dice para qué lado mira.
 */
export function sheet(THREE, nu, nv, f) {
  const pos = [], uv = [], mid = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const { p, u, v, c } = f(i, j);
    pos.push(...p);
    uv.push(u, v);
    mid.push(c);
  }
  const build = (flip) => {
    const idx = [];
    for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) {
      const a = i * nv + j, b = a + 1, c = a + nv, d = c + 1;
      flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  };
  const geo = build(false), n = geo.attributes.normal;
  let way = 0;
  for (let i = 0; i < mid.length; i++) way += n.getX(i) * (pos[i * 3] - mid[i][0]) + n.getY(i) * (pos[i * 3 + 1] - mid[i][1]) + n.getZ(i) * (pos[i * 3 + 2] - mid[i][2]);
  return way < 0 ? build(true) : geo;
}

/** Tubo que sigue una lista de puntos `[x, y, z, radio, claridad]`: antenas, palpos, púas, uñas. */
export function whip(THREE, pts, { sides = 6, steps = 14, v = 0.7 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3();
  return sheet(THREE, steps + 1, sides + 1, (i, j) => {
    const t = i / steps, f = t * (pts.length - 1), k = min(pts.length - 2, Math.floor(f)), at = (q) => lerp(pts[k][q], pts[k + 1][q], f - k);
    curve.getPoint(t, P);
    curve.getTangent(t, T);
    N.set(0.31, 0.17, 0.93).cross(T).normalize();
    B.crossVectors(T, N);
    const a = (j / sides) * TAU, rad = max(0.002, at(3));
    return {
      p: ['x', 'y', 'z'].map((q) => P[q] + (N[q] * cos(a) + B[q] * sin(a)) * rad),
      u: min(0.97, max(0.05, at(4))), v, c: [P.x, P.y, P.z],
    };
  });
}

/** Placas de una pata: angostas arriba, con el borde de abajo abierto sobre la pieza que sigue y un filo del lado de afuera. */
const GREAVE = [[0, 0.5, 0.15], [0.05, 0.9, 0.4], [0.16, 1.08, 0.66], [0.36, 0.86, 0.5], [0.62, 0.86, 0.56], [0.82, 1.0, 0.66], [0.94, 1.16, 0.85], [1.01, 1.2, 1], [1.0, 0.98, 0.25], [0.93, 0.6, 0.03]];
function greave(THREE, a, b, r0, r1, { sides = 12, out = [0, 0, 1], blade = 0.5 } = {}) {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), up = new THREE.Vector3(...out);
  up.addScaledVector(dir, -up.dot(dir)).normalize();
  const side = new THREE.Vector3().crossVectors(dir, up);
  return sheet(THREE, GREAVE.length, sides + 1, (i, j) => {
    const [t, k, u] = GREAVE[i], w = (j / sides) * TAU, edge = Math.pow(max(0, cos(w)), 7), low = smooth(0.6, 1, t);
    const rad = lerp(r0, r1, t) * k * (1 + blade * edge * (0.55 + low * 0.7)), run = t + edge * low * 0.07, c = [0, 1, 2].map((q) => lerp(a[q], b[q], run));
    return { p: ['x', 'y', 'z'].map((q, n) => c[n] + (side[q] * sin(w) * 0.86 + up[q] * cos(w)) * rad), u: min(0.96, u + 0.3 * edge), v: 0.36 + 0.58 * abs(((j / sides) * 2) % 2 - 1), c };
  });
}

/** Una púa en forma de hoja, curva: nace en `at`, apunta a `dir` y se dobla hacia `bend`. */
function thorn(THREE, at, dir, wide, bend, len, w, thick) {
  const D = new THREE.Vector3(...dir).normalize(), W = new THREE.Vector3(...wide);
  W.addScaledVector(D, -W.dot(D)).normalize();
  const K = new THREE.Vector3().crossVectors(D, W), B = new THREE.Vector3(...bend), n = LITE ? 3 : 5;
  return sheet(THREE, n + 1, 7, (i, j) => {
    const t = i / n, a = (j / 6) * TAU, s = Math.pow(1 - t, 0.8) + 0.01, reach = len * t - 0.12 * len * (1 - t);
    const c = ['x', 'y', 'z'].map((q, m) => at[m] + D[q] * reach + B[q] * len * t * t);
    return { p: ['x', 'y', 'z'].map((q, m) => c[m] + (W[q] * cos(a) * w + K[q] * sin(a) * thick) * s), u: 0.42 + 0.54 * Math.pow(t, 0.8), v: 0.4 + 0.5 * abs(cos(a)), c };
  });
}

/* ---------- las partes esculpidas ---------- */

const grit = makeNoise3('caparazon');

/** La cabeza: una cuña de caparazón, con la frente ancha y volada hacia atrás. x hacia el hocico. */
function head(x, y, z) {
  const s = abs(z);
  let d = limb(x, y, z, 2.15, -0.34, 0, -0.9, 0.42, 0, 0.13, 0.46);
  d = smin(d, limb(x, y, s, 2.0, -0.36, 0.1, -0.9, 0.12, 1.16, 0.1, 0.15), 0.3); // los filos de la cuña
  d = smin(d, limb(x, y, s, 1.1, -0.2, 0.3, -0.9, 0.2, 0.55, 0.16, 0.34), 0.3);
  d = smin(d, limb(x, y, z, 1.7, -0.06, 0, -1.2, 0.98, 0, 0.03, 0.07), 0.1); // la quilla
  d = smin(d, limb(x, y, s, 0.95, 0.06, 0.4, -0.35, 0.52, 0.86, 0.07, 0.17), 0.1); // las cejas
  // la capucha: cinco puntas hacia atrás
  d = smin(d, limb(x, y, z, -0.8, 0.72, 0, -2.0, 1.42, 0, 0.3, 0.03), 0.2);
  d = smin(d, limb(x, y, s, -0.75, 0.42, 0.6, -1.95, 0.9, 0.98, 0.28, 0.03), 0.18);
  d = smin(d, limb(x, y, s, -0.7, 0.1, 1.12, -1.75, 0.22, 1.86, 0.25, 0.03), 0.18);
  d = smin(d, limb(x, y, s, -0.3, -0.12, 1.12, -0.8, -0.72, 1.62, 0.17, 0.03), 0.14);
  // las mejillas, de donde salen las mandíbulas
  d = smin(d, limb(x, y, s, 0.35, -0.42, 0.66, -0.75, -0.5, 0.8, 0.17, 0.32), 0.18);
  d = smax(d, -egg(x - 0.5, y - 0.04, s - 0.82, 0.3, 0.13, 0.24), 0.07); // el hueco del ojo
  d = smax(d, -egg(x - 0.55, y + 0.72, z, 1.35, 0.42, 0.6), 0.1); // la boca, por debajo
  const top = smooth(-0.3, 0.2, y);
  return d + (grit(x * 3 + 9, y * 3 + 9, s * 3 + 9) - 0.5) * 0.045 + 0.014 * sin(x * 15 - s * 7) * top;
}

/** La mandíbula de abajo: una V con el piso hundido. */
function jaw(x, y, z) {
  const s = abs(z);
  let d = limb(x, y, s, -0.7, 0, 0.7, 0.75, -0.16, 0.42, 0.22, 0.17);
  d = smin(d, limb(x, y, s, 0.75, -0.16, 0.42, 1.45, 0.02, 0.06, 0.17, 0.12), 0.12);
  d = smin(d, egg(x - 0.2, y + 0.16, z, 1.05, 0.12, 0.5), 0.14);
  d = smin(d, limb(x, y, z, 1.2, -0.1, 0, 1.75, 0.28, 0, 0.14, 0.02), 0.08); // el espolón
  for (let i = 0; i < 3; i++) d = smin(d, limb(x, y, s, -0.3 + i * 0.5, -0.12, 0.62 - i * 0.09, -0.62 + i * 0.5, -0.42, 0.86 - i * 0.1, 0.11, 0.015), 0.08);
  return d + (grit(x * 3 + 2, y * 3 + 7, s * 3 + 4) - 0.5) * 0.05;
}

/** Un pie: la palma y los nudillos, tres adelante y uno atrás; las garras van aparte. El tobillo, en el origen; el piso, en y = -1. */
const CLAWS = [[0, 1], [0.72, 0.9], [-0.72, 0.9], [2.75, 0.62]];
function foot(x, y, z) {
  let d = egg(x - 0.16, y + 0.42, z, 0.5, 0.34, 0.46);
  d = smin(d, limb(x, y, z, -0.06, 0.05, 0, 0.1, -0.4, 0, 0.36, 0.42), 0.2);
  for (const [a, k] of CLAWS) {
    const c = cos(a), s = sin(a), at = (q) => 0.16 + q * k;
    d = smin(d, limb(x, y, z, at(0.2) * c, -0.4, at(0.2) * s, at(0.72) * c, -0.34, at(0.72) * s, 0.22, 0.2), 0.1);
    d = smin(d, limb(x, y, z, at(0.62) * c, -0.2, at(0.62) * s, at(0.98) * c, -0.36, at(0.98) * s, 0.13, 0.19), 0.04); // la placa del nudillo
  }
  return d + (grit(x * 3 + 5, y * 3 + 5, z * 3 + 5) - 0.5) * 0.05;
}

/* ---------- el animal ---------- */

const HARD = [[0, '#0a0710'], [0.28, '#231a30'], [0.55, '#43324e'], [0.78, '#6d5264'], [0.92, '#aa8c7e'], [1, '#e2cfae']];
const DARK = [[0, '#08060c'], [0.3, '#1b1428'], [0.58, '#352a44'], [0.8, '#5d485c'], [0.93, '#a78479'], [1, '#dcc4a2']];
const SOFT = [[0, '#1d1310'], [0.45, '#574130'], [0.8, '#94784f'], [1, '#c2a878']];

/** @returns {{ group, update }} el animal, y cómo moverle la cabeza y la cola. */
export function chasmfiend(THREE, { Pieza, grain }) {
  const clock = { value: 0 };
  const mats = {
    placa: chitin(THREE, grain, { bands: [SOFT, HARD, DARK, HARD], dust: '#b7a384', lines: 0.05, specular: '#332c3c', sway: clock }),
    boca: new THREE.MeshPhongMaterial({ color: '#3c1149', specular: '#c79ad8', shininess: 60, side: THREE.DoubleSide }),
    ojo: new THREE.MeshPhongMaterial({ color: '#1d5a33', emissive: '#2f9a58', specular: '#ffffff', shininess: 90 }),
  };
  const p = new Pieza(), own = { own: true };
  const add = (geo, m = null, to = p) => {
    if (m) {
      geo.applyMatrix4(m);
      if (m.determinant() < 0) { // espejado: hay que dar vuelta las caras
        const i = geo.index.array;
        for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]];
      }
    }
    to.add('placa', geo, null, own);
  };
  /** Lo esculpido usa sólo la parte de arriba de la textura. */
  const carve = (f, lo, hi, cell) => {
    const geo = sculpt(THREE, f, lo, hi, cell), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, Math.pow(uv.getX(i), 1.8) * 0.88, 0.34 + uv.getY(i) * 0.62);
    return geo;
  };

  /* el cuerpo sigue una curva, de la punta de la cola al cuello */
  const SPINE = [[-10.9, 7.5, 2.3], [-10.0, 6.9, 1.9], [-9.1, 5.2, 1.2], [-8.1, 3.2, 0.3], [-6.3, 2.15, -0.45], [-4.2, 2.4, -0.6], [-1.9, 3.25, -0.3], [0.5, 3.95, 0.1], [2.6, 3.95, 0.3], [4.2, 3.3, 0.25]];
  const curve = new THREE.CatmullRomCurve3(SPINE.map((q) => new THREE.Vector3(...q)));
  const WIDE = [[0, 0.12], [0.11, 0.34], [0.22, 0.5], [0.33, 0.66], [0.44, 0.86], [0.56, 1.2], [0.67, 1.65], [0.78, 2.0], [0.89, 1.75], [1, 1.05]];
  const P = new THREE.Vector3(), T = new THREE.Vector3();
  const frame = (t) => {
    curve.getPoint(min(1, max(0, t)), P);
    curve.getTangent(min(1, max(0, t)), T);
    const l = hypot(T.x, T.y) || 1, m = hypot(T.x, T.z) || 1, w = track(WIDE, t), flat = abs(T.x) / l;
    // de costado: horizontal, y a la vez perpendicular al cuerpo
    return { x: P.x, y: P.y, z: P.z, nx: -T.y / l, ny: T.x / l, sx: (-T.z / m) * flat, sz: lerp(1, T.x / m, flat), tx: T.x, ty: T.y, tz: T.z, w, h: w * 0.8 };
  };
  const around = (f, a, k, extra = 0) => {
    const c = cos(a), s = sin(a), up = c > 0 ? f.h * k * Math.pow(c, 0.85) : f.h * 0.72 * k * c, out = up + extra * max(0, c), wide = s * f.w * k + extra * 0.7 * s;
    return [f.x + f.nx * out + f.sx * wide, f.y + f.ny * out, f.z + f.sz * wide];
  };

  // el vientre, blando y anillado
  const rings = LITE ? 44 : 86;
  add(sheet(THREE, rings, 17, (i, j) => {
    const t = i / (rings - 1), a = (j / 16) * TAU, f = frame(t), fold = abs(sin(t * 17 * PI));
    return { p: around(f, a, 0.82 + 0.1 * Math.pow(fold, 0.5)), u: 0.12 + 0.72 * Math.pow(fold, 0.7) * (0.75 + 0.25 * cos(a * 6)), v: 0.05 + 0.15 * abs(cos(a * 2)), c: [f.x, f.y, f.z] };
  }));

  // las placas, montadas unas sobre otras, y las hileras de púas que nacen de su borde
  const N = 21, COLS = LITE ? 21 : 35, SPAN = 1.72;
  const ridge = (a, at, w) => exp(-(((a - at) / w) ** 2));
  const ROWS = [[0, 0.93, 0.1], [0.2, 1.01, 0.32], [0.5, 1.07, 0.48], [0.78, 1.13, 0.6], [0.93, 1.19, 0.82], [1, 1.21, 1], [1, 1.1, 0.25], [0.8, 0.98, 0.03]];
  const SPINES = [[0.3, 1, 0.3], [0.78, 0.86, 0.3], [1.2, 0.66, 0.27], [1.6, 0.5, 0.22]];
  for (let k = 0; k < N; k++) {
    const t0 = k / N, len = 1 / N, front = t0 + len * 1.14, big = track([[0, 0.18], [0.25, 0.42], [0.5, 0.7], [0.78, 1.2], [1, 0.85]], t0);
    add(sheet(THREE, ROWS.length, COLS, (i, j) => {
      const a = (j / (COLS - 1) - 0.5) * 2 * SPAN, [s, rad, u] = ROWS[i];
      let edge = ridge(a, 0, 0.1) * 0.4;
      for (const [at, q] of SPINES) edge += ridge(abs(a), at, 0.13) * q;
      const f = frame(front - len * (1.18 * s + edge * 0.3 * s * s - ridge(abs(a), SPAN, 0.2) * 0.25 * s));
      return {
        p: around(f, a, rad, edge * 0.14 * big * s + 0.02 * sin(a * 31 + k) * s), c: [f.x, f.y, f.z],
        u: min(0.97, u + edge * 0.24 * s), v: 0.36 + 0.6 * abs((((a + 9) * 1.3 + k * 0.37) % 2) - 1),
      };
    }));
    if (k === N - 1) continue;
    for (const [at, q, w] of SPINES) for (const s of [-1, 1]) {
      if (LITE && at > 1.5) continue;
      const f = frame(front - len * 1.12), a = at * s, base = around(f, a, 1.14), c = [f.x, f.y, f.z], o = base.map((v, n) => v - c[n]), l = hypot(...o) || 1, m = hypot(f.tx, f.ty, f.tz);
      const back = [-f.tx / m, -f.ty / m, -f.tz / m], jig = 1 + sin(k * 3.7 + at * 9 + s) * 0.14;
      add(thorn(THREE, base, o.map((v, n) => (v / l) * 0.95 + back[n] * 0.75), back, back.map((v) => v * 0.34), big * q * 1.25 * jig, w * (0.35 + big * 0.62), 0.1 * (0.4 + big * 0.6)));
    }
  }
  // la punta de la cola, en tijera
  const tip = frame(0.01);
  for (const s of [-1, 1]) add(whip(THREE, [[tip.x + 0.1, tip.y, tip.z, 0.13, 0.4], [tip.x - 0.55, tip.y + 0.12, tip.z + 0.12 + s * 0.42, 0.11, 0.7], [tip.x - 1.35, tip.y - 0.12, tip.z + 0.3 + s * 0.34, 0.07, 0.85], [tip.x - 1.95, tip.y - 0.62, tip.z + 0.42 + s * 0.08, 0.008, 0.97]], { sides: 6, steps: 9 }));

  /* las patas */
  const [paw, small] = [LITE ? 0.15 : 0.1, LITE ? 0.22 : 0.17].map((c) => carve(foot, [-1.15, -1.1, -1.25], [1.5, 0.5, 1.25], c));
  const stand = (x, y, z, turn, tilt, size, flip) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, tilt, 'YZX')), new THREE.Vector3(size, size, flip ? -size : size));
    add((size > 1 ? paw : small).clone(), m);
    for (const [a, k] of CLAWS) { // las garras, en dos curvas y con filo
      const c = cos(a), q = sin(a), at = (d) => 0.16 + d * k;
      add(sheet(THREE, 8, 7, (i, j) => {
        const t = i / 7, w = (j / 6) * TAU, d = at(0.86 + t * 0.98), y = -0.36 + 0.16 * sin(t * 2.6) - 0.62 * t * t, thin = Math.pow(1 - t, 0.75);
        const wide = sin(w) * 0.13 * thin * k, tall = cos(w) * (cos(w) > 0 ? 0.2 : 0.13) * thin * k;
        return { p: [d * c - q * wide, y + tall, d * q + c * wide], u: 0.3 + 0.64 * t, v: 0.62 + 0.1 * abs(cos(w)), c: [d * c, y, d * q] };
      }), m.clone());
    }
  };
  const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  /** Púas en hilera sobre el filo de un tramo. */
  const comb = (a, b, r, out, n, size) => {
    for (let i = 0; i < n; i++) {
      const t = 0.28 + (i / max(1, n - 1)) * 0.6, at = mix(a, b, t).map((v, q) => v + out[q] * r * 1.05), d = b.map((v, q) => (v - a[q]) * 0.16 + out[q]);
      add(thorn(THREE, at, d, b.map((v, q) => v - a[q]), [0, 0.12, 0], size * (0.7 + t * 0.5), size * 0.34, size * 0.14));
    }
  };
  /** Una de las cuatro patas grandes: hombro, codo en alto, antebrazo y pie. */
  const arm = (t, s, elbow, ankle, { r, turn = 0, tilt = 0, size = 1 }) => {
    const f = frame(t), hip = around(f, s * 1.75, 0.72), out = [-0.25, 0.75, s * 0.6];
    add(greave(THREE, hip, elbow, r * 1.12, r * 0.92, { out, sides: 14 }));
    add(greave(THREE, elbow, ankle, r * 0.95, r * 0.74, { out: [-0.7, 0.25, s * 0.65], sides: 14, blade: 0.75 }));
    comb(hip, elbow, r, [-0.3, 0.85, s * 0.42], 3, r * 1.15);
    comb(elbow, ankle, r * 0.84, [-0.75, 0.2, s * 0.62], LITE ? 2 : 4, r * 0.95);
    // la hombrera y la codera
    const top = around(f, s * 1.32, 1.12);
    for (let i = 0; i < 3; i++) add(thorn(THREE, [top[0] - 0.35 + i * 0.5, top[1] + 0.1 - i * 0.08, top[2]], [-0.35, 0.72, s * 0.75], [1, 0, 0], [-0.3, 0.05, 0], r * (2.1 - i * 0.35), r * 0.8, r * 0.3));
    add(thorn(THREE, [elbow[0] - 0.1, elbow[1], elbow[2]], [-0.45, 0.95, s * 0.35], [0.8, 0.3, 0], [-0.35, 0, 0], r * 2.3, r * 0.85, r * 0.5));
    stand(...ankle, turn, tilt, size, s < 0);
  };
  arm(0.91, 1, [3.6, 4.45, 3.1], [5.5, 1.24, 2.5], { r: 0.62, turn: 0.1, size: 1.3 });
  arm(0.91, -1, [2.9, 5.7, -4.1], [5.3, 6.9, -5.0], { r: 0.62, turn: 0.25, tilt: 0.15, size: 1.3 });
  arm(0.76, 1, [0.1, 4.6, 3.5], [1.3, 1.28, 3.5], { r: 0.66, turn: -0.15, size: 1.35 });
  arm(0.76, -1, [0.8, 4.5, -3.4], [2.2, 1.28, -3.4], { r: 0.66, turn: 0.2, size: 1.35 });
  // cinco pares más, cada vez más chicas
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
    const t = 0.665 - k * 0.058, f = frame(t), step = sin(k * 1.9 + s * 1.2) * 0.42, r = 0.4 - k * 0.045, size = 0.78 - k * 0.09, hip = around(f, s * 1.85, 0.72);
    const knee = [f.x + 0.25 + step * 0.4, f.y + 0.75 - k * 0.1, f.z + s * (f.w + 0.85)], ankle = [f.x - 0.1 + step, size - 0.05, f.z + s * (f.w + 1.2)];
    add(greave(THREE, hip, knee, r, r * 0.86, { out: [0, 0.9, s * 0.4], sides: 10 }));
    add(greave(THREE, knee, ankle, r * 0.88, r * 0.66, { out: [-0.5, 0.2, s * 0.8], sides: 10, blade: 0.7 }));
    add(thorn(THREE, knee, [-0.4, 0.95, s * 0.4], [1, 0.2, 0], [-0.3, 0, 0], r * 2.2, r * 0.75, r * 0.4));
    if (!LITE) comb(knee, ankle, r * 0.76, [-0.6, 0.2, s * 0.75], 2, r * 0.9);
    stand(...ankle, -s * 0.35 + step * 0.3, 0, size, s < 0);
  }
  // los ganchos de la cola
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
    const f = frame(0.36 - k * 0.062), L = 1.15 - k * 0.13, hip = around(f, s * 1.75, 0.8), y = (a, b) => hip[1] + f.ny * a + b;
    add(whip(THREE, [[...hip, 0.17 * L, 0.45], [hip[0] - 0.25 * L, y(-0.35, 0), hip[2] + s * 0.75 * L, 0.15 * L, 0.75], [hip[0] + 0.1 + f.nx * 0.4, y(0.25, 0.2), hip[2] + s * 1.25 * L, 0.11 * L, 0.8], [hip[0] + 0.55 * L + f.nx * 0.5, y(0.6, 0.45), hip[2] + s * 1.0 * L, 0.01, 0.97]], { sides: 6, steps: 10 }));
  }
  // los brazos chicos que lleva plegados bajo el pecho
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
    const f = frame(0.965 - k * 0.05), a = around(f, s * 2.45, 0.8), L = 1.05 - k * 0.08, b = [a[0] + 0.15, a[1] - 0.75 * L, a[2] + s * 0.5], c = [a[0] + 0.85 * L, a[1] - 1.15 * L, a[2] + s * 0.15];
    add(greave(THREE, a, b, 0.16, 0.13, { sides: 7 }));
    add(greave(THREE, b, c, 0.13, 0.11, { sides: 7 }));
    for (const q of [-1, 1]) add(whip(THREE, [[...c, 0.1, 0.5], [c[0] + 0.32, c[1] - 0.12, c[2] + q * 0.17, 0.075, 0.8], [c[0] + 0.55, c[1] - 0.42, c[2] + q * 0.03, 0.006, 0.97]], { sides: 5, steps: 5 }));
  }

  const group = new THREE.Group();
  group.add(p.group(mats, { occludes: false }));

  /* la cabeza, aparte: gira sobre el cuello */
  const q = new Pieza(), cell = LITE ? 0.12 : 0.085;
  add(carve(head, [-2.2, -1.1, -2.1], [2.4, 1.6, 2.1], cell), null, q);
  add(carve(jaw, [-1.1, -0.7, -1.2], [1.95, 0.5, 1.2], cell), new THREE.Matrix4().makeRotationZ(-0.42).setPosition(-0.05, -1.12, 0), q);
  // el paladar y la garganta, con una corona de dientes
  q.add('boca', new THREE.SphereGeometry(1, 18, 10).scale(1.0, 0.42, 0.56).rotateZ(-0.24).translate(0.12, -0.82, 0));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU, y = -0.92 + cos(a) * 0.3, z = sin(a) * 0.4;
    add(whip(THREE, [[0.72, y, z, 0.05, 0.9], [1.06, y * 0.5 - 0.47, z * 0.5, 0.004, 0.97]], { sides: 4, steps: 2, v: 0.9 }), null, q);
  }
  // púas de la cabeza: la quilla, el filo de la cuña y las puntas de la capucha
  const horn = (at, dir, wide, len, w) => add(thorn(THREE, at, dir, wide, [-0.12 * len, 0.05 * len, 0], len, w, w * 0.4), null, q);
  for (let k = 0; k < 5; k++) horn([1.5 - k * 0.55, 0.02 + k * 0.23, 0], [-0.8, 0.75, 0], [1, 0.4, 0], 0.26 + k * 0.1, 0.13 + k * 0.03);
  horn([2.02, -0.3, 0], [0.8, -0.75, 0], [0, 0, 1], 0.62, 0.17); // el pico
  horn([-1.45, 1.12, 0], [-1, 0.5, 0], [0.4, 1, 0], 1.15, 0.26);
  for (const s of [-1, 1]) {
    horn([-1.35, 0.66, s * 0.8], [-1, 0.42, s * 0.3], [0.4, 1, 0], 1.0, 0.23);
    horn([-1.2, 0.16, s * 1.5], [-1, 0.12, s * 0.62], [0, 0.2, s], 1.0, 0.23);
    horn([-0.55, -0.5, s * 1.4], [-0.6, -0.7, s * 0.6], [1, 0, 0], 0.6, 0.15);
    for (let k = 0; k < 4; k++) horn([1.15 - k * 0.52, -0.22 + k * 0.1, s * (0.44 + k * 0.23)], [-0.5, 0.1, s], [1, -0.1, 0], 0.26 + k * 0.08, 0.14 + k * 0.02);
    for (let k = 0; k < 3; k++) horn([0.55 - k * 0.42, 0.3 + k * 0.16, s * (0.56 + k * 0.14)], [-0.6, 0.9, s * 0.25], [1, 0.3, 0], 0.24 + k * 0.1, 0.12 + k * 0.02);
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 7; k++) { // los dientes, arriba y abajo
      const t = k / 6, x = 1.75 - t * 1.7, L = 0.34 + 0.16 * sin(k * 2.3 + s) + (k === 1 ? 0.16 : 0);
      add(whip(THREE, [[x, -0.42 - t * 0.02, s * (0.12 + t * 0.62), 0.065, 0.9], [x + 0.1, -0.44 - L, s * (0.1 + t * 0.6), 0.005, 0.97]], { sides: 4, steps: 2, v: 0.9 }), null, q);
      const jx = 1.2 - t * 1.4;
      add(whip(THREE, [[jx, -1.55 + t * 0.42, s * (0.1 + t * 0.46), 0.055, 0.9], [jx + 0.12, -1.24 + t * 0.4, s * (0.1 + t * 0.42), 0.005, 0.97]], { sides: 4, steps: 2, v: 0.9 }), null, q);
    }
    // mandíbulas con púas, en dos pares
    for (let k = 0; k < 2; k++) {
      const x = 0.3 - k * 0.55, z = s * (0.8 + k * 0.1), L = 1 - k * 0.24;
      add(whip(THREE, [[x, -0.5, z, 0.2, 0.45], [x + 0.6 * L, -0.92, z + s * 0.42, 0.17, 0.7], [x + 1.35 * L, -1.35 * L, z + s * 0.2, 0.11, 0.85], [x + 1.75 * L, -1.62 * L, z - s * 0.32, 0.01, 0.97]], { sides: 7, steps: 11 }), null, q);
      for (let i = 0; i < 2; i++) add(thorn(THREE, [x + (0.75 + i * 0.42) * L, -1.0 * L - i * 0.2, z + s * (0.36 - i * 0.1)], [0.35, 0.1, -s], [1, -0.5, 0], [0.2, 0, 0], 0.32, 0.09, 0.05), null, q);
    }
    // antenas, tiradas hacia atrás
    add(whip(THREE, [[0.9, 0.12, s * 0.42, 0.085, 0.5], [0.95, 0.95, s * 0.95, 0.06, 0.7], [0.0, 1.85, s * 1.65, 0.042, 0.8], [-1.6, 2.15, s * 2.2, 0.028, 0.9], [-3.3, 1.75, s * 2.35, 0.01, 0.97]], { sides: 5, steps: LITE ? 12 : 22 }), null, q);
    q.add('ojo', new THREE.SphereGeometry(0.11, 10, 7).scale(1.3, 0.62, 0.8).rotateY(s * 0.4).translate(0.52, 0.0, s * 0.78));
    q.add('ojo', new THREE.SphereGeometry(0.055, 7, 5).translate(0.95, -0.06, s * 0.56));
  }
  const face = q.group(mats, { occludes: false }), REST = -0.3;
  face.position.set(5.0, 3.15, frame(1).z);
  face.rotation.order = 'YZX';
  face.rotation.z = REST;
  face.scale.setScalar(1.3);
  group.add(face);
  return {
    group,
    update(t) {
      clock.value = t;
      face.rotation.y = sin(t * 0.33) * 0.2 + sin(t * 0.81) * 0.05;
      face.rotation.z = REST + sin(t * 0.47) * 0.06;
    },
  };
}
