/**
 * Las plantas de las Llanuras Quebradas. En Roshar todo lo que crece aguanta
 * tormentas: rocabrotes que se cierran como piedras y sueltan enredaderas al
 * abrirse, cortezaesquisto en láminas de colores, pasto que se mece, matas
 * retorcidas y árboles bajos de copa chata.
 *
 * Cada planta es una sola geometría con su color en los vértices; el tinte de
 * cada copia sólo la varía un poco.
 */
import { LITE } from '../../../views/scene3d.js';
import { rng, makeNoise3 } from '../../../art/random.js';
import { onFaces } from './llanuras-puentes.js';

const { sin, cos, PI, abs, min, max, floor, hypot, sqrt } = Math;
const TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

/** Va juntando triángulos con su normal y su color. */
export class Sprout {
  constructor(THREE, seed) {
    Object.assign(this, { THREE, r: rng(seed), pos: [], nor: [], col: [] });
    this.hex = {};
  }

  tone(hex, k = 1) {
    const c = (this.hex[hex] ??= new this.THREE.Color(hex));
    return [c.r * k, c.g * k, c.b * k];
  }

  mix(a, b, t, k = 1) {
    const x = this.tone(a), y = this.tone(b);
    return x.map((v, i) => lerp(v, y[i], t) * k);
  }

  /** `v`: tres veces [x, y, z]; `n` y `c`, una normal y un color para cada una, o una sola para las tres. */
  tri(v, n, c) {
    for (let i = 0; i < 3; i++) {
      this.pos.push(...v[i]);
      this.nor.push(...(Array.isArray(n[0]) ? n[i] : n));
      this.col.push(...(Array.isArray(c[0]) ? c[i] : c));
    }
  }

  quad(a, b, c, d, n, col) {
    const pick = (list, i) => (Array.isArray(list[0]) ? i.map((q) => list[q]) : list);
    this.tri([a, b, c], pick(n, [0, 1, 2]), pick(col, [0, 1, 2]));
    this.tri([a, c, d], pick(n, [0, 2, 3]), pick(col, [0, 2, 3]));
  }

  /** Superficie de `nu` × `nv` puntos: `fn(u, v)` → [x, y, z]; las normales salen de la propia forma, hacia afuera de `up`. Con 'cielo' miran siempre un poco arriba, para láminas que se ven de los dos lados. */
  sheet(nu, nv, fn, color, up = null) {
    const P = [], e = 0.01;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const u = i / (nu - 1), v = j / (nv - 1), p = fn(u, v), a = fn(min(1, u + e), v), b = fn(max(0, u - e), v), c = fn(u, min(1, v + e)), d = fn(u, max(0, v - e));
      const s = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], t = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      let n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]];
      const l = hypot(...n) || 1;
      n = n.map((q) => q / l);
      if (up === 'cielo') {
        const q = [n[0] * 0.55, abs(n[1]) * 0.5 + 0.75, n[2] * 0.55], w = hypot(...q);
        n = q.map((v) => v / w);
      } else if (up && n[0] * (p[0] - up[0]) + n[1] * (p[1] - up[1]) + n[2] * (p[2] - up[2]) < 0) n = n.map((q) => -q);
      P.push([p, n, color(u, v, p)]);
    }
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
      const [a, b, c, d] = [P[i + j * nu], P[i + 1 + j * nu], P[i + 1 + (j + 1) * nu], P[i + (j + 1) * nu]];
      this.quad(a[0], b[0], c[0], d[0], [a[1], b[1], c[1], d[1]], [a[2], b[2], c[2], d[2]]);
    }
  }

  /** Hoja larga que sale de `base` hacia el rumbo `a`, se levanta y se dobla. */
  blade(base, a, len, wide, lean, c0, c1, segs = 3) {
    const [x, y, z] = base, px = -sin(a) * wide, pz = cos(a) * wide;
    let prev = null;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, d = lean * len * t * t, h = len * (t - lean * 0.35 * t * t), w = (1 - t * t) * 0.5 + 0.02;
      const q = [[x + cos(a) * d + px * w, y + h, z + sin(a) * d + pz * w], [x + cos(a) * d - px * w, y + h, z + sin(a) * d - pz * w]], c = this.mix(c0, c1, t, 0.7 + t * 0.4);
      const n = [cos(a) * 0.35, 0.88, sin(a) * 0.35];
      if (prev) this.quad(prev.q[0], prev.q[1], q[1], q[0], n, [prev.c, prev.c, c, c]);
      prev = { q, c };
    }
  }

  /** Rama de `sides` caras por una lista de puntos [x, y, z, radio]. */
  limb(path, sides, c0, c1) {
    const rings = path.map(([x, y, z, rad], i) => {
      const a = path[max(0, i - 1)], b = path[min(path.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...d) || 1, [dx, dy, dz] = d.map((v) => v / l);
      const ref = abs(dy) > 0.9 ? [1, 0, 0] : [0, 1, 0], s = [dy * ref[2] - dz * ref[1], dz * ref[0] - dx * ref[2], dx * ref[1] - dy * ref[0]], sl = hypot(...s), S = s.map((v) => v / sl), T = [dy * S[2] - dz * S[1], dz * S[0] - dx * S[2], dx * S[1] - dy * S[0]];
      return Array.from({ length: sides }, (_, k) => {
        const n = [0, 1, 2].map((q) => S[q] * cos((k / sides) * TAU) + T[q] * sin((k / sides) * TAU));
        return { n, p: [x + n[0] * rad, y + n[1] * rad, z + n[2] * rad], c: this.mix(c0, c1, i / (path.length - 1), 0.85 + 0.3 * ((k * 7) % 3) / 2) };
      });
    });
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sides; k++) {
      const a = rings[i][k], b = rings[i][(k + 1) % sides], c = rings[i + 1][(k + 1) % sides], d = rings[i + 1][k];
      this.quad(a.p, b.p, c.p, d.p, [a.n, b.n, c.n, d.n], [a.c, b.c, c.c, d.c]);
    }
  }

  /** Mata de hojas: un corazón oscuro y hojitas sueltas alrededor, iluminadas como si fuera una sola copa. */
  canopy([x, y, z], rx, ry, count, size, dark, light) {
    // el corazón: abollado y moteado, para que se lea como follaje y no como un globo
    if (this.smooth) [count, size] = [count * 3, size * 0.72]; // más hojas, más chicas, y el corazón manchado de a poco: de cerca no se ven caras
    const core = new this.THREE.IcosahedronGeometry(1, rx > 0.4 && !LITE ? 2 : rx > 0.3 ? 1 : 0).attributes.position, q = this.r() * 9;
    const at = (i) => {
      const a = core.getX(i), b = core.getY(i), c = core.getZ(i), k = 0.88 + 0.09 * sin(a * 7 + q) * cos(c * 6 - q) + 0.05 * sin(b * 9 + a * 4 + q);
      return [a * k, b * k, c * k];
    };
    for (let i = 0; i < core.count; i += 3) {
      const v = [at(i), at(i + 1), at(i + 2)], spot = 0.74 + this.r() * 0.34, t = this.r() * 0.35;
      const shade = this.smooth
        ? ([a, b, c]) => { const m = sin(a * 5 + q) * cos(c * 6 + q * 2) * 0.5 + 0.5; return this.mix(dark, light, max(0, b) * 0.45 + m * 0.3, (0.66 + m * 0.2) * (0.86 + b * 0.24)); }
        : ([, b]) => this.mix(dark, light, max(0, b) * 0.55 + t, spot * (0.8 + b * 0.22));
      this.tri(v.map(([a, b, c]) => [x + a * rx, y + b * ry * (b < 0 ? 0.6 : 0.92), z + c * rx]), v.map(([a, b, c]) => [a * 0.8, b * 0.8 + 0.35, c * 0.8]), v.map(shade));
    }
    for (let i = 0; i < count; i++) {
      // repartidas parejo por la copa, menos por abajo
      const b = lerp(-0.42, 1, (i + 0.5) / count), a = i * 2.39996 + this.r() * 0.5, h = sqrt(max(0, 1 - b * b)), n = [cos(a) * h, b, sin(a) * h], k = 0.9 + this.r() * 0.2;
      const c = [x + n[0] * rx * k, y + n[1] * ry * k, z + n[2] * rx * k], g = this.r() * TAU, s = size * (0.7 + this.r() * 0.6);
      const u = [-sin(a) * cos(g), sin(g) * 0.5, cos(a) * cos(g)], w = [cos(a) * 0.72 + sin(a) * sin(g) * 0.5, -0.42 + this.r() * 0.3, sin(a) * 0.72 - cos(a) * sin(g) * 0.5];
      const P = (p, q) => [0, 1, 2].map((j) => c[j] + (u[j] * p + w[j] * q) * s), tone = this.mix(dark, light, 0.25 + max(0, b) * 0.6 + this.r() * 0.2, 0.78 + (b + 0.42) * 0.24);
      this.quad(P(0, -0.6), P(0.42, 0), P(0, 0.8), P(-0.42, 0), [n[0] * 0.8, n[1] * 0.8 + 0.35, n[2] * 0.8], tone);
    }
  }

  geometry() {
    const T = this.THREE, g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    return g;
  }
}

/* ---------- cada planta ---------- */

/** El caparazón de un rocabrote: gajos marcados, con la costura oscura y el pie enterrado. `open`: cuánto se abre. */
function shell(k, { lobes = 6, open = 0, base = '#6d5c42', skin = '#a89468' }) {
  if (!open) {
    const M = lobes * (LITE ? 2 : 4), rib = (a) => abs(cos((a * lobes) / 2));
    const prof = [[0.84, 0], [1.02, 0.3], [0.86, 0.66], [0.42, 0.93], [0.02, 0.96]];
    k.sheet(M + 1, prof.length, (u, v) => {
      const f = v * (prof.length - 1), i = min(prof.length - 2, floor(f)), t = f - i, rad = lerp(prof[i][0], prof[i + 1][0], t), h = lerp(prof[i][1], prof[i + 1][1], t), a = u * TAU, q = 1 - 0.24 * (1 - rib(a)) ** 1.4 * (0.45 + v * 0.8);
      return [cos(a) * rad * q, h * (0.94 + 0.06 * q), sin(a) * rad * q];
    }, (u, v) => k.mix(base, skin, 0.12 + v * 0.75 + 0.2 * rib(u * TAU), lerp(0.3, 1.08, min(1, rib(u * TAU) * 1.35)) * lerp(0.6, 1, min(1, v * 2.4))), [0, 0.3, 0]);
    return;
  }
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * TAU, w = (PI / lobes) * 0.92;
    k.sheet(LITE ? 3 : 4, LITE ? 3 : 4, (u, v) => {
      const b = a + (u - 0.5) * 2 * w * (1 - v * v * 0.75), rad = 0.82 + sin(v * PI * 0.62) * 0.3 + open * v * v * 0.55, h = v * (0.92 - open * 0.18);
      return [cos(b) * rad, h, sin(b) * rad];
    }, (u, v) => k.mix(base, skin, 0.15 + v * 0.85, lerp(0.6, 1.1, 1 - abs(u - 0.5) * 1.3) * lerp(0.6, 1.1, v)), 'cielo');
  }
}

export const PLANTS = {
  bud: (k) => shell(k, {}),
  budWide: (k) => shell(k, { lobes: 5, base: '#5c5236', skin: '#8f9860' }),
  /** Abierto: las valvas separadas, la mata adentro y las enredaderas que salen por el suelo. */
  budOpen: (k) => {
    shell(k, { open: 0.5, base: '#86684a', skin: '#c9a878' });
    k.canopy([0, 0.62, 0], 0.66, 0.36, LITE ? 8 : 18, 0.26, '#3c5228', '#98aa54');
    for (let i = 0; i < 5; i++) {
      const a = (floor(i * 1.2) + 0.5) * (TAU / 6) + (k.r() - 0.5) * 0.12, L = 1.1 + k.r() * 1.2, path = [];
      for (let q = 0; q <= 5; q++) {
        const t = q / 5, b = a + sin(t * 5 + i) * 0.36 * t, d = 0.55 + t * L;
        path.push([cos(b) * d, q === 0 ? 0.62 : q === 1 ? 0.4 : q === 2 ? 0.16 : 0.12, sin(b) * d, 0.05 * (1 - t * 0.7)]);
      }
      k.limb(path, 3, '#5c7a34', '#8aa04c');
      for (let q = 1; q < 6; q++) for (const s of [-1, 1]) {
        const [x, y, z] = path[q], g = a + s * 1.2;
        k.blade([x, y, z], g, 0.3, 0.24, 1.2, '#4f7030', '#9cb458', 1);
      }
      const [x, y, z] = path[5];
      for (let q = 0; q < 5; q++) k.blade([x, y, z], q * 1.257, 0.17, 0.12, 1, '#a8323a', '#e8785c', 1);
    }
  },
  /** Cortezaesquisto: láminas paradas, una detrás de otra, con el canto encendido. */
  shalebark: (k) => {
    for (let i = 0; i < 9; i++) {
      const turn = (i - 4) * 0.3 + k.r() * 0.2, off = (i - 4) * 0.17, side = (k.r() - 0.5) * 0.5, W = 0.56 - abs(i - 4) * 0.07 + k.r() * 0.12, H = 0.66 - abs(i - 3.6) * 0.09 + k.r() * 0.2, q = k.r() * 9;
      k.sheet(LITE ? 5 : 9, 3, (u, v) => {
        const a = PI * (1 - u), wave = 1 + 0.07 * sin(a * 4 + q), x = side + cos(a) * W * (0.45 + v * 0.55) * wave, y = v * H * sin(a) ** 0.75 * wave - 0.03, z = off + 0.1 * sin(a * 3 + q) * v + v * v * 0.1 * (i - 4);
        return [x * cos(turn) - z * sin(turn) * 0.3, y, z * cos(turn) + x * sin(turn)];
      }, (u, v) => (v > 0.9 ? k.tone('#ffffff', 1.25) : k.mix('#a08c84', '#f4e6de', v * 1.1, 0.8 + 0.12 * (i % 2))), 'cielo');
    }
  },
  grass: (k) => {
    for (let i = 0, n = LITE ? 6 : 9; i < n; i++) {
      const a = i * 2.4 + k.r(), d = sqrt(k.r()) * 0.34;
      k.blade([cos(a) * d, -0.03, sin(a) * d], a + (k.r() - 0.5), 0.55 + k.r() * 0.55, 0.075, 0.25 + k.r() * 0.5, '#626a34', '#bdb670', 2);
    }
  },
  /** Cañas de la orilla, con su espiga. */
  reeds: (k) => {
    for (let i = 0, n = LITE ? 5 : 9; i < n; i++) {
      const a = i * 2.4 + k.r(), d = sqrt(k.r()) * 0.4, x = cos(a) * d, z = sin(a) * d, h = 1.1 + k.r() * 0.8, tilt = 0.12 + k.r() * 0.12;
      k.blade([x, -0.1, z], a, h * 0.8, 0.07, 0.35, '#55682f', '#a8b060', 2);
      if (i % 2) continue;
      k.limb([[x, -0.1, z, 0.014], [x + cos(a) * tilt, h, z + sin(a) * tilt, 0.01]], 3, '#66753a', '#a39a58');
      k.limb([[x + cos(a) * tilt, h, z + sin(a) * tilt, 0.012], [x + cos(a) * tilt * 1.06, h + 0.1, z + sin(a) * tilt * 1.06, 0.036], [x + cos(a) * tilt * 1.15, h + 0.28, z + sin(a) * tilt * 1.15, 0.008]], 4, '#6f4a2c', '#9a6c40');
    }
  },
  /** Mata retorcida: ramas que se enroscan pegadas al suelo, con pocas hojas. */
  bramble: (k) => {
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + k.r() * 0.4, path = [], L = 0.7 + k.r() * 0.35;
      for (let q = 0; q <= 4; q++) {
        const t = q / 4, b = a + sin(t * 5 + i) * 0.5;
        path.push([cos(b) * t * L, sin(t * PI * 0.72) * (0.5 + (i % 3) * 0.1), sin(b) * t * L, 0.05 * (1 - t * 0.75)]);
      }
      k.limb(path, 3, '#5a4434', '#8a6a4c');
      const [x, y, z] = path[3], [x2, y2, z2] = path[4];
      k.canopy([(x + x2) / 2, (y + y2) / 2 + 0.05, (z + z2) / 2], 0.22, 0.15, LITE ? 4 : 9, 0.19, '#4c5a2a', '#a0a458');
    }
  },
  tree: (k) => arbor(k, [[0.62, 1.5, 0.12, 0.74], [-0.52, 1.36, 0.42, 0.66], [0.04, 1.74, -0.1, 0.72], [-0.24, 1.42, -0.62, 0.58]], '#4a5a2c', '#a3ab5a'),
  /** El otro, inclinado por el viento de las tormentas, que siempre llega del este. */
  treeBent: (k) => arbor(k, [[-0.5, 1.18, 0.08, 0.66], [-1.12, 1.36, -0.12, 0.62], [-0.82, 1.14, 0.56, 0.5], [-1.5, 1.12, 0.26, 0.42]], '#545a30', '#b3aa60'),
};

/** Tronco con raíces a la vista, una rama por copa y copas chatas. */
function arbor(k, tops, dark, light) {
  const mid = tops.reduce((s, t) => [s[0] + t[0] / tops.length, s[1] + t[2] / tops.length], [0, 0]), knee = [mid[0] * 0.45, 0.62, mid[1] * 0.45];
  k.limb([[0, -0.15, 0, 0.17], [0.02 + knee[0] * 0.1, 0.12, 0, 0.12], [knee[0] * 0.5 - 0.03, 0.38, knee[2] * 0.5 + 0.03, 0.095], [...knee, 0.085]], LITE ? 4 : 6, '#4e3a2c', '#7c5e46');
  for (let i = 0; i < 5; i++) k.limb([[cos(i * 1.257) * 0.06, 0.16, sin(i * 1.257) * 0.06, 0.06], [cos(i * 1.257 + 0.2) * 0.3, -0.05, sin(i * 1.257 + 0.2) * 0.3, 0.02]], 3, '#5c4534', '#4e3a2c');
  for (const [x, y, z, s] of tops) {
    k.limb([[...knee, 0.07], [lerp(knee[0], x, 0.45), lerp(knee[1], y, 0.6), lerp(knee[2], z, 0.35), 0.045], [x, y, z, 0.02]], LITE ? 3 : 4, '#6c5240', '#7c5e46');
    k.canopy([x, y, z], s, s * 0.42, LITE ? 16 : 40, 0.17, dark, light);
  }
}

/** Color en los vértices, sin que se apague el revés de las hojas; `sway`: cuánto se mece con el viento; `leaves`: textura de hojas en grises, que se pinta sólo en lo verde. */
export function leafMaterial(THREE, clock, sway, leaves = null) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 lfAt = instanceMatrix[3].xz;
        float lfUp = max(0.0, transformed.y), lfGust = sin(uTime * 1.7 + lfAt.x * 0.45 + lfAt.y * 0.3) + 0.45 * sin(uTime * 3.9 + lfAt.x * 1.9 + position.x * 3.0);
        transformed.xz += vec2(0.8, 0.45) * lfGust * lfUp * lfUp * ${sway.toFixed(3)};
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
    if (!leaves) return;
    s.uniforms.uLeaves = { value: leaves };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLfP, vLfN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLfP = position; vLfN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLfP, vLfN; uniform sampler2D uLeaves;').replace('#include <color_fragment>', `#include <color_fragment>
      vec3 lfW = pow(abs(normalize(vLfN)), vec3(4.0)); lfW /= lfW.x + lfW.y + lfW.z;
      float lfT = texture2D(uLeaves, vLfP.zy * 0.9).r * lfW.x + texture2D(uLeaves, vLfP.xz * 0.9).r * lfW.y + texture2D(uLeaves, vLfP.xy * 0.9).r * lfW.z;
      diffuseColor.rgb *= mix(1.0, lfT * 2.1, smoothstep(0.66, 0.8, vColor.g / max(vColor.r, 0.001)));`);
  };
  mat.customProgramCacheKey = () => `llanuras-hojas-${sway}${leaves ? '-pintadas' : ''}`;
  return mat;
}

/* ---------- dónde crecen ---------- */

/**
 * @param west,big mesetas donde se siembra: las del oeste y todas las grandes. `inFaces`: un punto al azar sobre su techo.
 * @param height altura del terreno de afuera. @param bank distancia al medio del río.
 * @param free ¿se puede plantar acá? @param craters centros de los cráteres vacíos, si los hay.
 */
export function flora(THREE, { west, big, inFaces, height, bank, riverX, free, offPath, craters = [], green = 1, dusk = false }) {
  const r = rng('llanuras-flora'), patch = makeNoise3('llanuras-manchones'), pick = (list) => list[floor(r() * list.length)], clock = { value: 0 }, wild = LITE ? 0.42 : 1;
  const at = Object.fromEntries(Object.keys(PLANTS).map((name) => [name, []]));
  const tint = (...hex) => hex.map((h) => {
    const c = new THREE.Color(h);
    return dusk ? c.lerp(new THREE.Color('#9a8078'), 0.35).multiplyScalar(0.85) : c;
  });
  const tints = {
    bud: tint('#ffffff', '#e8d8c0', '#d8c8b8', '#f0c8a8', '#c8c0a8'), leaf: tint('#ffffff', '#f0ecd0', '#e0f0d0', '#fff0c8'), grass: tint('#ffffff', '#f4e8b8', '#d8e8b8', '#ffe8b0'),
    shale: tint('#dba48c', '#c4a2b8', '#e2c08c', '#a9bcc8', '#d49890'), tree: tint('#ffffff', '#e4f0c4', '#fff0bc', '#d4e4c8', '#ffdca4'),
  };
  const kind = { bud: 'bud', budWide: 'bud', budOpen: 'leaf', shalebark: 'shale', grass: 'grass', reeds: 'grass', bramble: 'leaf', tree: 'tree', treeBent: 'tree' };
  // ninguna planta crece adentro de otra
  const cells = new Map(), key = (x, z) => floor(x) * 4096 + floor(z);
  const clear = (x, z, rad) => {
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const [a, b, c] of cells.get(key(x + i, z + j)) ?? []) if (hypot(a - x, b - z) < rad + c) return false;
    return true;
  };
  const plant = (name, x, y, z, s, rad, extra = {}) => {
    if (!clear(x, z, rad)) return;
    const k = key(x, z);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push([x, z, rad]);
    at[name].push({ x, y, z, ry: r() * TAU, s, tint: pick(tints[kind[name]]), ...extra });
  };
  const bud = (x, y, z, s) => {
    const q = r();
    if (q < 0.2 * green) plant('budOpen', x, y - s * 0.08, z, s * 0.85, s * 1.25);
    else plant(q < 0.62 ? 'bud' : 'budWide', x, y - s * 0.12, z, s, s * 1.0);
  };
  // sobre las mesetas, en manchones: un rocabrote grande con los chicos alrededor, y pasto entre ellos
  for (let i = 0; i < 640 * wild * (0.5 + green * 0.5); i++) {
    const m = pick(i % 3 ? west : big), [x, y, z] = inFaces(m.faces), ground = onFaces(m.faces, () => null), s = 0.2 + r() * r() * 0.3;
    // nada cuelga del borde
    const firm = (px, pz, e) => m.inside(px, pz) && m.lid.every((a, i) => {
      const b = m.lid[(i + 1) % m.lid.length], ux = b[0] - a[0], uz = b[1] - a[1], t = max(0, min(1, ((px - a[0]) * ux + (pz - a[1]) * uz) / (ux * ux + uz * uz || 1)));
      return hypot(px - a[0] - ux * t, pz - a[1] - uz * t) > e;
    });
    if (!firm(x, z, 0.6)) continue;
    if (r() < 0.14) plant('shalebark', x, y - 0.03, z, 0.3 + r() * 0.34, 0.4);
    else bud(x, y, z, s);
    for (let k = 0, n = 2 + floor(r() * 5); k < n; k++) {
      const a = r() * TAU, d = s + 0.2 + r() * 0.9, px = x + cos(a) * d, pz = z + sin(a) * d, py = firm(px, pz, 0.32) ? ground(px, pz) : null;
      if (py === null) continue;
      if (r() < 0.45 * green) plant('grass', px, py, pz, 0.28 + r() * 0.24, 0.13);
      else bud(px, py, pz, 0.08 + r() * 0.13);
    }
  }
  for (const [x, z] of craters) for (let k = 0; k < 12; k++) {
    const a = r() * TAU, d = r() * 5.4, px = x + cos(a) * d, pz = z + sin(a) * d;
    if (k % 3) bud(px, 0.02, pz, 0.12 + r() * 0.3);
    else plant('grass', px, 0.02, pz, 0.3 + r() * 0.25, 0.15);
  }
  // afuera: monte bajo que se cierra cerca del río y se ralea hacia las lomas
  const spot = (x, z) => hypot(x, z) > 101 && free(x, z);
  for (let i = 0; i < 5200 * wild; i++) {
    const z = (r() - 0.5) * 310, near = i % 4 > 0, x = near ? riverX(z) + (r() < 0.5 ? -1 : 1) * (3.6 + r() * r() * 24) : -98 - r() * 95, d = bank(x, z), y = height(x, z);
    if (d < 3 || y < -0.42 || !spot(x, z)) continue;
    const lush = patch(x / 11 + 40, 3, z / 11 + 40) * 0.75 + max(0, 1 - d / 26) * 0.5, q = r();
    if (r() > lush * 1.25) continue;
    if (q < 0.11 && d > 5) plant(r() < 0.55 ? 'tree' : 'treeBent', x, y, z, 0.62 + r() * 0.6, 0.85, { ry: (r() - 0.5) * 1.1 });
    else if (q < 0.18) plant('bramble', x, y, z, 0.45 + r() * 0.45, 0.42);
    else if (q < 0.215) plant('shalebark', x, y - 0.04, z, 0.4 + r() * 0.5, 0.5);
    else if (q < 0.36) bud(x, y, z, 0.12 + r() * r() * 0.42);
    else for (let k = 0, m = 2 + floor(lush * 5 * r()); k < m; k++) {
      // el pasto, de a varias matas juntas
      const a = r() * TAU, e = k ? 0.25 + r() * 0.75 : 0, px = x + cos(a) * e, pz = z + sin(a) * e;
      if (bank(px, pz) > 3.2) plant('grass', px, height(px, pz), pz, 0.26 + r() * 0.34, 0.12);
    }
  }
  for (let i = 0; i < 900 * wild; i++) {
    const z = (r() - 0.5) * 300, side = r() < 0.5 ? -1 : 1, x = riverX(z) + side * (2.6 + r() * 2.4), y = height(x, z);
    if (y > -0.34 || y < -0.78 || patch(x / 5 + 9, 7, z / 5 + 9) < 0.5) continue;
    plant('reeds', x, y, z, 0.42 + r() * 0.26, 0.2);
  }

  const group = new THREE.Group(), stiff = leafMaterial(THREE, clock, 0), leafy = leafMaterial(THREE, clock, 0.022), airy = leafMaterial(THREE, clock, 0.09);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Z = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  for (const [name, all] of Object.entries(at)) {
    const list = offPath(all);
    if (!list.length) continue;
    const k = new Sprout(THREE, `planta-${name}`);
    PLANTS[name](k);
    const soft = name === 'grass' || name === 'reeds', mesh = new THREE.InstancedMesh(k.geometry(), soft ? airy : name.startsWith('tree') || name === 'bramble' ? leafy : stiff, list.length);
    list.forEach((o, i) => {
      mesh.setMatrixAt(i, M.compose(P.set(o.x, o.y, o.z), Q.setFromAxisAngle(UP, o.ry), Z.setScalar(o.s)));
      mesh.setColorAt(i, o.tint);
    });
    mesh.castShadow = !soft;
    mesh.receiveShadow = true;
    mesh.userData.occludes = false;
    group.add(mesh);
  }
  return { group, counts: Object.fromEntries(Object.entries(at).map(([k, v]) => [k, v.length])), update: (t) => { clock.value = t; } };
}
