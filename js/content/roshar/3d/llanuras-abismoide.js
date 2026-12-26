/**
 * El abismoide de las Llanuras Quebradas: un crustáceo enorme que sale de un
 * abismo y se alza sobre el borde de una meseta. El lomo son placas que se
 * montan unas sobre otras a lo largo de una curva; la cabeza y las pinzas
 * están esculpidas (art/escultura.js).
 *
 * Medidas locales: x hacia adentro de la meseta, y hacia arriba y el origen
 * sobre el abismo, a un paso del borde. Mira hacia +x.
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
export function chitin(THREE, grain, { bands, dust, seed = 'quitina', scale = 2.6, shininess = 30, specular = '#4a4256', dusty = 1, side = THREE.FrontSide }) {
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
      g.fillStyle = `rgba(${r() < 0.5 ? '255,226,236' : '8,2,14'},${r() * 0.13})`;
      g.fillRect(r() * w, r() * h, 6 + r() * 60, 1);
    }
  });
  const mat = new THREE.MeshPhongMaterial({ map, shininess, specular, side });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { qGrain: { value: grain }, qDust: { value: new THREE.Color(dust) }, qScale: { value: scale }, qDusty: { value: dusty } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 qPos, qNor, qUp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        qPos = position; qNor = normal; qUp = mat3(modelMatrix) * normal;
        #ifdef USE_INSTANCING
          qPos += instanceMatrix[3].xyz * 0.37; qUp = mat3(modelMatrix) * mat3(instanceMatrix) * normal;
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 qPos, qNor, qUp; uniform sampler2D qGrain; uniform vec3 qDust; uniform float qScale, qDusty;
        float qTri(vec3 p, vec3 w) { return pow(texture2D(qGrain, p.zy, 2.2).r * w.x + texture2D(qGrain, p.xz, 2.2).r * w.y + texture2D(qGrain, p.xy, 2.2).r * w.z, 0.4545); } // algo borrosa: el grano fino sería sal y pimienta`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 qW = pow(abs(normalize(qNor)), vec3(3.0)); qW /= qW.x + qW.y + qW.z;
        float qA = qTri(qPos / qScale, qW), qB = qTri(qPos * 2.3 / qScale, qW);
        diffuseColor.rgb *= 0.5 + qA * 0.85 + (qB - 0.5) * 0.35;
        float qD = qDusty * smoothstep(0.3, 1.1, normalize(qUp).y + (qA - 0.5) * 0.9) * smoothstep(0.4, 0.8, qB * 0.5 + qA * 0.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, qDust * (0.6 + qB * 0.6), qD * 0.34);`)
      .replace('#include <specularmap_fragment>', 'float specularStrength = (0.35 + qB) * (1.0 - min(1.0, qD) * 0.8);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float hgt = (qA * 0.14 + qB * 0.04) * qScale * 0.4 * (1.0 - smoothstep(60.0, 170.0, length(vViewPosition)));
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2));
        }`);
  };
  mat.customProgramCacheKey = () => 'quitina';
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

/** Tramo de una pata: se ensancha en las coyunturas y se afina en el medio. */
const JOINT = [[0, 0.55, 0.2], [0.06, 0.95, 0.5], [0.16, 1.04, 0.72], [0.3, 0.86, 0.5], [0.62, 0.82, 0.55], [0.84, 0.98, 0.7], [0.94, 1.14, 0.95], [1, 0.6, 0.3]];
function shank(THREE, a, b, r0, r1, sides = 8) {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  const side = new THREE.Vector3(0, 0, 1).cross(dir);
  if (side.length() < 0.2) side.set(1, 0, 0).cross(dir);
  side.normalize();
  const up = dir.clone().cross(side);
  return sheet(THREE, JOINT.length, sides + 1, (i, j) => {
    const [t, k, u] = JOINT[i], w = (j / sides) * TAU, rad = lerp(r0, r1, t) * k * (1 + 0.16 * max(0, cos(w))), c = [0, 1, 2].map((q) => lerp(a[q], b[q], t));
    return { p: ['x', 'y', 'z'].map((q, n) => c[n] + (side[q] * cos(w) + up[q] * sin(w) * 0.82) * rad), u: min(0.95, u + 0.12 * max(0, cos(w))), v: 0.35 + 0.6 * abs(((j / sides) * 2) % 2 - 1), c };
  });
}

/* ---------- las partes esculpidas ---------- */

const grit = makeNoise3('caparazon');

/** La cabeza, en punta de flecha: x hacia el hocico. */
function head(x, y, z) {
  const s = abs(z);
  let d = egg(x - 0.05, y, z, 1.25, 0.42, 0.55);
  d = smin(d, limb(x, y, s, 1.55, -0.1, 0.05, -0.95, 0.22, 1.12, 0.1, 0.3), 0.34); // los costados de la flecha
  d = smin(d, limb(x, y, s, -0.95, 0.22, 1.1, -1.5, 0.42, 1.36, 0.24, 0.05), 0.16); // y sus puntas, hacia atrás
  d = smin(d, limb(x, y, s, 1.3, 0.12, 0.08, -1.25, 0.86, 0.3, 0.05, 0.13), 0.2); // dos crestas
  d = smin(d, limb(x, y, s, 0.72, 0.14, 0.42, -0.5, 0.52, 0.86, 0.08, 0.15), 0.1); // las cejas
  d = smin(d, limb(x, y, s, 0.55, -0.32, 0.3, -0.85, -0.3, 0.7, 0.13, 0.24), 0.14); // la quijada
  d = smax(d, -egg(x - 0.24, y - 0.09, s - 0.75, 0.24, 0.13, 0.2), 0.07); // el hueco del ojo
  d = smax(d, -egg(x - 0.95, y + 0.36, z, 0.75, 0.2, 0.34), 0.08); // la boca
  return d + (grit(x * 3 + 9, y * 3 + 9, s * 3 + 9) - 0.5) * 0.07 + 0.014 * sin(x * 21 + s * 9) * smooth(0.1, 0.4, y);
}

/** Una pinza abierta: la muñeca en el origen, los dedos hacia +x. */
function claw(x, y, z) {
  let d = egg(x - 0.85, y, z, 0.95, 0.56, 0.4);
  d = smin(d, limb(x, y, z, 0, 0, 0, 0.5, 0, 0, 0.24, 0.34), 0.2);
  // el dedo fijo, abajo, y el que se mueve, arriba: curvos, en dos tramos
  d = smin(d, limb(x, y, z, 1.3, -0.26, 0, 2.15, -0.52, 0, 0.32, 0.2), 0.16);
  d = smin(d, limb(x, y, z, 2.15, -0.52, 0, 2.95, -0.24, 0.02, 0.2, 0.035), 0.1);
  d = smin(d, limb(x, y, z, 1.2, 0.36, 0, 2.05, 0.82, 0, 0.27, 0.19), 0.07);
  d = smin(d, limb(x, y, z, 2.05, 0.82, 0, 2.95, 0.42, -0.02, 0.19, 0.035), 0.1);
  // dientes, cresta y espinas del lomo
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    d = smin(d, limb(x, y, z, 1.62 + t * 0.95, -0.3 + t * 0.02, 0, 1.68 + t * 0.95, -0.08 - t * 0.06, 0, 0.1, 0.02), 0.05);
    d = smin(d, limb(x, y, z, 1.66 + t * 0.95, 0.56 + (t - 0.4) * 0.05, 0, 1.7 + t * 0.95, 0.34 + t * 0.06, 0, 0.09, 0.02), 0.05);
    if (i < 3) d = smin(d, limb(x, y, z, 0.35 + i * 0.42, 0.36 + sin(i + 0.6) * 0.12, 0, 0.2 + i * 0.42, 0.74 + (i === 1 ? 0.14 : 0), 0, 0.13, 0.02), 0.08);
  }
  d = smin(d, limb(x, y, abs(z), 0.2, 0.05, 0.3, 1.5, -0.12, 0.34, 0.05, 0.09), 0.1);
  return d + (grit(x * 3 + 5, y * 3 + 5, z * 3 + 5) - 0.5) * 0.06;
}

/* ---------- el animal ---------- */

const HARD = [[0, '#08070a'], [0.28, '#1f1a26'], [0.55, '#3d3347'], [0.78, '#66566c'], [0.92, '#9d8c94'], [1, '#d6c4b4']];
const SOFT = [[0, '#1b1119'], [0.45, '#54404a'], [0.8, '#8a6f6d'], [1, '#b79a8a']];

/** @returns {{ group, update }} el animal, y cómo moverle la cabeza. */
export function chasmfiend(THREE, { Pieza, grain }) {
  const mats = {
    placa: chitin(THREE, grain, { bands: [SOFT, HARD, HARD, HARD], dust: '#b7a384' }),
    ojo: new THREE.MeshBasicMaterial({ color: '#86ffa6' }),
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
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.86, 0.34 + uv.getY(i) * 0.62);
    return geo;
  };

  /* el lomo: una curva que sube pegada a la pared y se arquea sobre el borde */
  const SPINE = [[-0.6, -11.2], [-1.0, -8], [-1.35, -4.8], [-1.3, -1.8], [-0.75, 0.9], [0.05, 3.1], [1.2, 4.8], [2.75, 5.5]];
  const curve = new THREE.CatmullRomCurve3(SPINE.map(([x, y], i) => new THREE.Vector3(x, y, sin(i * 0.9) * 0.22)));
  const WIDE = [[0, 0.55], [0.3, 1.2], [0.55, 1.5], [0.78, 2.05], [0.9, 1.6], [1, 0.95]];
  const P = new THREE.Vector3(), T = new THREE.Vector3();
  const frame = (t) => {
    curve.getPoint(min(1, max(0, t)), P);
    curve.getTangent(min(1, max(0, t)), T);
    const l = hypot(T.x, T.y) || 1, w = track(WIDE, t);
    return { x: P.x, y: P.y, z: P.z, nx: -T.y / l, ny: T.x / l, w, h: w * 0.66 };
  };
  const around = (f, a, k, extra = 0) => {
    // más alto en el medio del lomo que en la panza
    const c = cos(a), s = sin(a), up = c > 0 ? f.h * k * Math.pow(c, 0.85) : f.h * 0.72 * k * c, out = up + extra * max(0, c);
    return [f.x + f.nx * out, f.y + f.ny * out, f.z + s * f.w * k + extra * 0.7 * s];
  };

  // el vientre, blando y anillado
  const rings = LITE ? 40 : 76;
  add(sheet(THREE, rings, 17, (i, j) => {
    const t = i / (rings - 1), a = (j / 16) * TAU, f = frame(t), fold = abs(sin(t * 15 * PI));
    return { p: around(f, a, 0.8 + 0.09 * Math.pow(fold, 0.5)), u: 0.12 + 0.62 * Math.pow(fold, 0.7) * (0.75 + 0.25 * cos(a * 6)), v: 0.05 + 0.15 * abs(cos(a * 2)), c: [f.x, f.y, f.z] };
  }));
  // las placas: cada una tapa el comienzo de la que sigue y termina en púas
  const N = 15, COLS = LITE ? 25 : 41, SPAN = 1.98;
  const ridge = (a, at, w) => exp(-(((a - at) / w) ** 2));
  const ROWS = [[0, 0.93, 0.12], [0.18, 1.0, 0.34], [0.45, 1.05, 0.5], [0.72, 1.09, 0.6], [0.9, 1.14, 0.78], [1, 1.17, 0.97], [1, 1.09, 0.3], [0.8, 1.0, 0.04]];
  for (let k = 0; k < N; k++) {
    const t0 = k / N, len = 1 / N, front = t0 + len * 1.12, big = track([[0, 0.6], [0.5, 0.9], [0.8, 1.25], [1, 0.6]], t0);
    add(sheet(THREE, ROWS.length, COLS, (i, j) => {
      const a = (j / (COLS - 1) - 0.5) * 2 * SPAN, [s, rad, u] = ROWS[i];
      const keel = ridge(a, 0, 0.13), flank = ridge(abs(a), 0.78, 0.13), hem = ridge(abs(a), 1.52, 0.17), low = ridge(abs(a), SPAN, 0.2);
      const thorn = (keel + flank * 0.75 + hem * 0.95) * big;
      const f = frame(front - len * (1.2 * s + thorn * 0.62 * s * s + low * 0.25 * s));
      const lift = (keel * 0.3 + flank * 0.17 + hem * 0.24) * big * s + 0.02 * sin(a * 31 + k) * s;
      return {
        p: around(f, a, rad, lift), c: [f.x, f.y, f.z],
        u: min(0.97, u + (keel + flank + hem) * 0.24 * s), v: 0.36 + 0.6 * abs((((a + 9) * 1.3 + k * 0.37) % 2) - 1),
      };
    }));
  }

  /* las patas: siete pares, de a tres tramos, el último en punta */
  const leg = (a, b, c, d, r) => {
    add(shank(THREE, a, b, r, r * 0.86));
    add(shank(THREE, b, c, r * 0.8, r * 0.62));
    const mid = [0, 1, 2].map((q) => lerp(c[q], d[q], 0.5));
    add(whip(THREE, [[...c, r * 0.62, 0.7], [mid[0] - 0.1, mid[1] + 0.14, mid[2] + (c[2] > 0 ? 0.08 : -0.08), r * 0.44, 0.5], [...d, 0.01, 0.95]], { sides: 6, steps: 5 }));
  };
  for (let k = 0; k < 7; k++) for (const s of [-1, 1]) {
    const t = 0.2 + k * 0.066, f = frame(t), jig = sin(k * 2.1 + s) * 0.22, r = 0.24 + k * 0.022;
    const hip = [f.x - f.nx * f.h * 0.35, f.y - f.ny * f.h * 0.35, f.z + s * f.w * 0.72];
    if (f.y < -1.6) { // se agarra de la pared del abismo
      leg(hip, [f.x + 0.25, f.y + 0.75, s * (f.w + 0.85)], [f.x + 1.5, f.y + 0.5 + jig, s * (f.w + 1.15)], [1.62, f.y - 0.55 + jig, s * (f.w + 0.75)], r);
    } else { // ya pisa la meseta
      const out = k - 4.4;
      leg(hip, [f.x + 0.9, f.y + 0.9, s * (f.w + 1.15 + out * 0.15)], [2.35 + out * 0.5, 1.15, s * (f.w + 1.75 + out * 0.2)], [2.75 + out * 0.75 + jig, -0.12, s * (f.w + 1.85 + out * 0.3)], r);
    }
  }

  /* cuatro pinzas: dos apoyadas sobre la roca y dos en alto */
  const pinch = carve(claw, [-0.35, -0.95, -0.6], [3.15, 1.2, 0.6], LITE ? 0.14 : 0.095);
  const M4 = (x, y, z, ry, rz, rx, s) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YZX')), new THREE.Vector3(s, s, s));
  const arm = (t, side, elbow, wrist, turn, r, size) => {
    const f = frame(t), a = [f.x - f.nx * f.h * 0.15, f.y - f.ny * f.h * 0.15, f.z + side * f.w * 0.78], [ex, ey, ez] = elbow;
    add(shank(THREE, a, elbow, r, r * 0.95, 10));
    add(shank(THREE, elbow, wrist, r * 0.92, r * 0.72, 10));
    // la codera, con su púa
    add(whip(THREE, [[ex, ey - 0.1, ez, r * 1.15, 0.5], [ex - 0.12, ey + 0.35, ez + side * 0.25, r * 0.62, 0.7], [ex - 0.5, ey + 0.95, ez + side * 0.55, 0.02, 0.97]], { sides: 7, steps: 6 }));
    const m = M4(...wrist, ...turn, size);
    if (side < 0) m.multiply(new THREE.Matrix4().makeScale(1, 1, -1));
    add(pinch.clone(), m);
  };
  arm(0.7, 1, [1.7, 2.7, 3.5], [3.2, 1.35, 3.2], [0.2, -0.35, 0.5], 0.46, 1.0);
  arm(0.7, -1, [1.5, 2.9, -3.4], [3.0, 1.65, -3.5], [-0.05, -0.42, -0.45], 0.46, 1.0);
  arm(0.8, 1, [1.7, 5.5, 3.3], [3.1, 6.3, 3.15], [0.4, 0.42, 0.25], 0.52, 1.18);
  arm(0.8, -1, [1.5, 5.1, -3.6], [3.0, 5.2, -3.7], [-0.35, 0.12, -0.3], 0.52, 1.18);

  const group = new THREE.Group();
  group.add(p.group(mats, { occludes: false }));

  /* la cabeza, aparte: gira sobre el cuello */
  const q = new Pieza();
  add(carve(head, [-1.75, -0.8, -1.65], [1.85, 1.15, 1.65], LITE ? 0.12 : 0.08), null, q);
  for (const s of [-1, 1]) {
    // mandíbulas con púas, en tres pares
    for (let k = 0; k < 3; k++) {
      const x = 1.15 - k * 0.42, z = s * (0.24 + k * 0.17), L = 1 - k * 0.16;
      add(whip(THREE, [[x, -0.2, z, 0.15, 0.4], [x + 0.35 * L, -0.55, z + s * 0.3, 0.13, 0.7], [x + 0.62 * L, -0.98 * L, z + s * 0.12, 0.08, 0.85], [x + 0.55 * L, -1.32 * L, z - s * 0.16, 0.012, 0.97]], { sides: 6, steps: 9 }), null, q);
      add(whip(THREE, [[x + 0.42 * L, -0.66, z + s * 0.25, 0.06, 0.7], [x + 0.5 * L, -0.86, z - s * 0.02, 0.008, 0.97]], { sides: 4, steps: 2 }), null, q);
    }
    // antenas largas y palpos
    add(whip(THREE, [[0.75, 0.3, s * 0.3, 0.085, 0.5], [1.5, 1.15, s * 0.75, 0.06, 0.7], [1.5, 2.2, s * 1.5, 0.042, 0.8], [0.5, 3.1, s * 2.35, 0.028, 0.9], [-1.2, 3.4, s * 2.9, 0.01, 0.97]], { sides: 5, steps: LITE ? 12 : 22 }), null, q);
    add(whip(THREE, [[1.35, -0.1, s * 0.15, 0.06, 0.5], [1.95, 0.05, s * 0.42, 0.045, 0.7], [2.35, -0.35, s * 0.5, 0.01, 0.95]], { sides: 5, steps: 7 }), null, q);
    q.add('ojo', new THREE.SphereGeometry(0.135, 10, 7).scale(1.25, 0.75, 0.7).translate(0.27, 0.07, s * 0.75));
    q.add('ojo', new THREE.SphereGeometry(0.06, 7, 5).translate(0.68, 0.06, s * 0.5));
  }
  const face = q.group(mats, { occludes: false });
  const REST = -0.42;
  face.position.set(3.35, 5.45, frame(1).z);
  face.rotation.order = 'YZX';
  face.rotation.z = REST;
  face.scale.setScalar(1.22);
  group.add(face);
  return {
    group,
    update(t) {
      face.rotation.y = sin(t * 0.33) * 0.2 + sin(t * 0.81) * 0.06;
      face.rotation.z = REST + sin(t * 0.47) * 0.06;
    },
  };
}
