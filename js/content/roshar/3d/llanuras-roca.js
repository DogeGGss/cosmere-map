/**
 * La roca de las Llanuras Quebradas: cómo se levanta cada meseta y con qué se
 * pinta. Arriba, el crem que dejan las tormentas, con ondas y grietas; en las
 * paredes, capas duras que asoman, juntas verticales y chorreaduras de crem.
 *
 * El relieve fino no son triángulos: sale de dos texturas que guardan hacia
 * dónde se inclina la piedra en cada punto. Así de cerca no se ve pixelado.
 */
import { LITE } from '../../../views/scene3d.js';
import { rng, makeNoise3 } from '../../../art/random.js';
import { roughen } from '../../../art/svg.js';
import { ngon, strata } from '../../../art/piezas3d.js';

const { min, max, abs, floor, hypot, sqrt } = Math;
const lerp = (a, b, t) => a + (b - a) * t;
const TONES = [[146, 122, 100], [182, 158, 130], [160, 134, 110], [206, 186, 160], [130, 106, 88], [190, 166, 138], [168, 142, 118], [216, 198, 174]];

/* ---------- las texturas de relieve ---------- */

const SIZE = LITE ? 256 : 512, MASK = SIZE - 1;
/** Un campo de ruido de SIZE × SIZE que se repite sin costura, en [0, 1]: `px` × `py` celdas, y varias octavas de lo mismo. */
function field(seed, px, py, octaves = 1) {
  const out = new Float32Array(SIZE * SIZE), norm = 2 - 2 ** (1 - octaves);
  for (let o = 0; o < octaves; o++) {
    const w = px << o, h = py << o, r = rng(`${seed}${o}`), v = Float32Array.from({ length: w * h }, r), amp = 1 / (1 << o) / norm;
    const axis = (n) => {
      const at = new Int32Array(SIZE), to = new Int32Array(SIZE), k = new Float32Array(SIZE);
      for (let i = 0; i < SIZE; i++) {
        const f = (i / SIZE) * n, t = f - floor(f);
        at[i] = floor(f);
        to[i] = (at[i] + 1) % n;
        k[i] = t * t * t * (t * (t * 6 - 15) + 10);
      }
      return [at, to, k];
    };
    const [xa, xb, xk] = axis(w), [ya, yb, yk] = axis(h);
    for (let j = 0, q = 0; j < SIZE; j++) {
      const a = ya[j] * w, b = yb[j] * w, t = yk[j];
      for (let i = 0; i < SIZE; i++, q++) {
        const p = v[a + xa[i]], s = v[b + xa[i]], up = p + (v[a + xb[i]] - p) * xk[i];
        out[q] += (up + (s + (v[b + xb[i]] - s) * xk[i] - up) * t) * amp;
      }
    }
  }
  return out;
}
const step = (a, b, x) => {
  const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a);
  return t * t * (3 - 2 * t);
};
const wrap = (v) => v - floor(v);

/** Guarda una altura como textura: en rojo y verde la pendiente, en azul la altura, en alfa cuánto se hunde. */
function relief(strength, height) {
  const h = new Float32Array(SIZE * SIZE), data = new Uint8Array(SIZE * SIZE * 4);
  let lo = Infinity, hi = -Infinity;
  for (let j = 0, q = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++, q++) {
    const v = h[q] = height(i, j, q);
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const byte = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0), k = (SIZE * strength) / 2, far = SIZE >> 6;
  for (let j = 0, q = 0; j < SIZE; j++) {
    const row = j * SIZE, up = ((j + SIZE - 1) & MASK) * SIZE, down = ((j + 1) & MASK) * SIZE, up2 = ((j + SIZE - far) & MASK) * SIZE, down2 = ((j + far) & MASK) * SIZE;
    for (let i = 0; i < SIZE; i++, q += 4) {
      const v = h[row + i], around = (h[row + ((i + SIZE - far) & MASK)] + h[row + ((i + far) & MASK)] + h[up2 + i] + h[down2 + i]) / 4;
      data[q] = byte(0.5 + (h[row + ((i + 1) & MASK)] - h[row + ((i + SIZE - 1) & MASK)]) * k);
      data[q + 1] = byte(0.5 + (h[down + i] - h[up + i]) * k);
      data[q + 2] = byte((v - lo) / (hi - lo));
      data[q + 3] = byte(0.5 + (v - around) * 3.2);
    }
  }
  return data;
}

/** El crem de arriba: ondas que dejó el viento, grietas de barro seco y hoyitos. */
function cremRelief() {
  const soft = field('crem-lomas', 4, 4, 5), waves = field('crem-ondas', 18, 5, 2), warp = field('crem-tuerce', 5, 5, 3), other = field('crem-tuerce-b', 5, 5, 3), patchy = field('crem-donde', 4, 4), pits = field('crem-hoyos', 46, 46);
  const r = rng('crem-grietas'), G = 6, seeds = Float32Array.from({ length: G * G * 2 }, r);
  /** Distancia al borde entre dos baldosas de barro. */
  const seam = (x, y) => {
    let a = 81, b = 81;
    const i = floor(x), j = floor(y);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const s = (((i + di + G) % G) + ((j + dj + G) % G) * G) * 2, u = i + di + seeds[s] - x, w = j + dj + seeds[s + 1] - y, d = u * u + w * w;
      if (d < a) {
        b = a;
        a = d;
      } else if (d < b) b = d;
    }
    return sqrt(b) - sqrt(a);
  };
  return relief(0.62, (i, j, q) => {
    const t = warp[q], dry = step(0.42, 0.62, patchy[q]);
    const crack = dry && (1 - step(0.012, 0.075, seam(wrap(i / SIZE + (t - 0.5) * 0.12) * G, wrap(j / SIZE + (other[q] - 0.5) * 0.12) * G))) * dry;
    const pit = pits[q] > 0.8 ? step(0.8, 0.95, pits[q]) * step(0.4, 0.7, 1 - patchy[q]) : 0;
    return soft[q] * 0.62 + waves[j * SIZE + ((i + floor(t * 0.08 * SIZE)) & MASK)] * 0.24 - crack * 0.17 - pit * 0.05;
  });
}

/** La pared: capas duras y blandas, partidas por juntas en bloques que asoman más o menos. */
function wallRelief() {
  const r = rng('pared-capas'), rough = field('pared-grano', 7, 7, 5), warp = field('pared-tuerce', 3, 4, 3), other = field('pared-tuerce-b', 4, 3, 3), wide = field('pared-panzas', 3, 3);
  /** Cortes al azar en [0, 1): en qué tramo cae cada valor y qué tan cerca está de sus dos bordes. */
  const cuts = (n) => {
    const list = Array.from({ length: n }, (_, i) => (i + 0.15 + r() * 0.7) / n);
    return { list, find: (v) => {
      let i = 0;
      while (i < n && list[i] <= v) i++;
      return i % n;
    } };
  };
  const near = ({ list }, i, v) => {
    const low = wrap(v - list[(i + list.length - 1) % list.length]), high = wrap(list[i] - v);
    return [low, high];
  };
  const beds = cuts(11), hard = Array.from({ length: 11 }, (_, i) => (i % 2 ? 0.55 + r() * 0.45 : r() * 0.45));
  const joints = Array.from({ length: 11 }, () => cuts(3 + floor(r() * 4))), push = Array.from({ length: 11 * 8 }, r);
  return relief(0.5, (i, j, q) => {
    const v = wrap(j / SIZE + (warp[q] - 0.5) * 0.11), bed = beds.find(v), [low, high] = near(beds, bed, v);
    const u = wrap(i / SIZE + (other[q] - 0.5) * 0.09), block = joints[bed].find(u), [left, right] = near(joints[bed], block, u);
    // cada bloque, con el canto de arriba comido y la sombra del de encima
    const edge = min(step(0, 0.016, low), step(0, 0.03, high)), split = min(step(0, 0.014, left), step(0, 0.014, right));
    const bulk = hard[bed] * 0.42 + (push[bed * 8 + block] - 0.5) * 0.2;
    return bulk * (0.35 + 0.65 * edge) * (0.55 + 0.45 * split) + rough[q] * 0.34 + wide[q] * 0.12;
  });
}

// se calculan una sola vez, aunque se cambie de época
const kept = {};
function reliefTexture(THREE, name, make) {
  const t = new THREE.DataTexture((kept[name] ??= make()), SIZE, SIZE);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Las dos texturas de relieve, para quien quiera pintar otra roca con ellas: `top`, el suelo; `wall`, las paredes. */
export const rockReliefs = (THREE) => ({ top: reliefTexture(THREE, 'crem', cremRelief), wall: reliefTexture(THREE, 'pared', wallRelief) });

/* ---------- el material ---------- */

/**
 * @param look colores de la época: `crem` y `green`.
 * @param depth hondura de los abismos: hacia el fondo llega cada vez menos luz.
 */
export function plainsMaterial(THREE, look, depth) {
  const mat = new THREE.MeshLambertMaterial();
  const top = reliefTexture(THREE, 'crem', cremRelief), wall = reliefTexture(THREE, 'pared', wallRelief), veins = strata(THREE, 'll-roca-vetas', TONES);
  mat.addEventListener('dispose', () => [top, wall, veins].forEach((t) => t.dispose()));
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      llTopo: { value: top }, llWall: { value: wall }, llVeins: { value: veins }, llCrem: { value: new THREE.Color(look.crem) }, llGreen: { value: look.green }, llDepth: { value: depth },
    });
    // llRock: el tono de cada meseta, y cuánto baja cada punto desde el borde, más uno (cero: no es una pared)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 llRock; varying vec2 vRock; varying vec3 rkPos, rkNor;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 rkAt = vec4(position, 1.0); vec3 rkTo = normal;
        #ifdef USE_INSTANCING
          rkAt = instanceMatrix * rkAt; rkTo = mat3(instanceMatrix) * rkTo;
        #endif
        rkPos = (modelMatrix * rkAt).xyz; rkNor = mat3(modelMatrix) * rkTo; vRock = llRock;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vRock; varying vec3 rkPos, rkNor;
        uniform sampler2D llTopo, llWall, llVeins; uniform vec3 llCrem; uniform float llGreen, llDepth;`)
      .replace('#include <color_fragment>', `
        vec3 rkN = normalize(rkNor), rkW = pow(abs(rkN), vec3(5.0)); rkW /= rkW.x + rkW.y + rkW.z;
        float llSide = max(0.0001, rkW.x + rkW.z), llA = smoothstep(0.15, 0.85, rkW.x / llSide), llFar = length(vViewPosition);
        // cada punto lee sólo las texturas que le tocan; por eso las pendientes de pantalla se sacan antes
        vec3 llX = dFdx(rkPos), llY = dFdy(rkPos);
        vec4 cM = texture2D(llTopo, rkPos.zx / 74.0 + 0.31), cA = vec4(0.5), cB = cA, cW = cA, wA = cA, wB = cA;
        if (rkN.y > 0.36) { // arriba: dos escalas, giradas entre sí para que no se note que se repite
          mat2 turn = mat2(0.8, -0.6, 0.6, 0.8);
          cA = textureGrad(llTopo, rkPos.xz / 9.0, llX.xz / 9.0, llY.xz / 9.0);
          cB = textureGrad(llTopo, turn * rkPos.xz / 2.3, turn * llX.xz / 2.3, turn * llY.xz / 2.3);
          cW = textureGrad(llTopo, (rkPos.xz + (cM.ba - 0.5) * 9.0) / 31.0, llX.xz / 31.0, llY.xz / 31.0);
        }
        if (rkN.y < 0.94) { // paredes: lo mismo, visto desde el este o desde el sur
          if (llA < 1.0) {
            wA += (textureGrad(llWall, rkPos.xy / 7.0, llX.xy / 7.0, llY.xy / 7.0) - 0.5) * (1.0 - llA);
            wB += (textureGrad(llWall, rkPos.xy / 1.9, llX.xy / 1.9, llY.xy / 1.9) - 0.5) * (1.0 - llA);
          }
          if (llA > 0.0) {
            wA += (textureGrad(llWall, (rkPos.zy + vec2(3.0, 0.0)) / 7.0, llX.zy / 7.0, llY.zy / 7.0) - 0.5) * llA;
            wB += (textureGrad(llWall, (rkPos.zy + vec2(1.0, 0.0)) / 1.9, llX.zy / 1.9, llY.zy / 1.9) - 0.5) * llA;
          }
        }
        vec2 sA = cA.xy - 0.5, sB = cB.xy - 0.5; sB = vec2(sB.x * 0.8 - sB.y * 0.6, sB.x * 0.6 + sB.y * 0.8);
        float llNear = 1.0 - smoothstep(45.0, 190.0, llFar); // de lejos, el dibujo chico se apaga: si no, se nota que se repite
        vec2 sT = (sA * 0.4 + sB * 0.34) * (0.25 + 0.75 * llNear), sW = (wA.xy - 0.5) * 1.7 + (wB.xy - 0.5) * 0.8;
        vec3 llSlope = vec3(sT.x, 0.0, sT.y) * rkW.y + vec3(sW.x * (1.0 - llA), sW.y, sW.x * llA) * llSide;

        // la pared: vetas, más claras en lo que asoma y oscuras en las juntas
        float llU = mix(rkPos.x, rkPos.z, llA);
        vec3 vein = texture2D(llVeins, vec2((rkPos.x * 0.8 + rkPos.z) / 39.0, rkPos.y / 13.0 + cM.b * 0.22)).rgb;
        vein = mix(vein, dot(vein, vec3(0.3, 0.55, 0.15)) * vec3(1.16, 0.98, 0.8), 0.45); // menos verde, más tierra
        vec3 cliff = vein * vec3(0.86, 0.79, 0.74) * (0.5 + wA.b * 0.5 + wB.b * 0.28) * (0.45 + min(wA.a, 0.62) * 0.8 + wB.a * 0.24);
        // arriba: crem pálido, gris hacia el este, con polvo claro en lo alto y barro en lo hondo
        vec3 llTop = mix(llCrem, llCrem.ggg * vec3(0.98, 0.96, 0.94), smoothstep(-10.0, 90.0, rkPos.x) * 0.6);
        vec3 crem = llTop * (0.5 + (cW.b - 0.5) * 0.34 + cM.b * 0.34 + ((cA.b - 0.5) * 0.2 + (cB.b - 0.5) * 0.12) * llNear) * (1.0 + (min(cA.a, 0.56) - 0.5) * 0.7 * llNear + (cB.a - 0.5) * 0.3 * llNear);
        float llMoss = smoothstep(0.56, 0.74, cM.a * 0.5 + cA.b * 0.36 + cB.b * 0.2) * llGreen;
        crem = mix(crem, crem * vec3(0.78, 0.84, 0.5), llMoss * 0.6);
        // lo que chorrea desde el borde, en lenguas de distinto largo
        float drop = vRock.y - 1.0, llRun = texture2D(llTopo, vec2(llU / 5.3, 0.37)).b;
        float llLong = 0.1 + 2.6 * smoothstep(0.34, 0.86, llRun), drip = vRock.y > 0.0 ? 1.0 - smoothstep(llLong * 0.45, llLong, drop + (wB.b - 0.5) * 0.5) : 0.0;
        cliff = mix(cliff, llTop * (0.5 + wB.b * 0.32 + cM.b * 0.1), drip * 0.72);
        cliff *= vRock.y > 0.0 ? 0.74 + 0.26 * smoothstep(0.5, 1.5, drop) + 0.26 * (1.0 - smoothstep(0.1, 0.34, drop)) : 1.0; // la sombra bajo la cornisa
        llSlope *= 1.0 - drip * llSide * 0.45;

        float llUp = smoothstep(0.5, 0.86, rkN.y + (cA.b - 0.5) * 0.16);
        vec3 rock = mix(cliff, crem, llUp) * (1.0 + vRock.x * 0.16);
        // del río para allá, algo de hierba
        float llG = llGreen * llUp * (1.0 - smoothstep(-150.0, -96.0, rkPos.x + (cM.b - 0.5) * 70.0)) * smoothstep(0.3, 0.62, cM.b * 0.5 + cA.b * 0.5);
        rock = mix(rock, vec3(0.17, 0.2, 0.075) * (0.6 + cB.b * 0.9), llG * 0.68);
        float llLow = smoothstep(-llDepth * 0.72, -0.1, rkPos.y);
        float llOpen = max(smoothstep(58.0, 104.0, rkPos.x + (cM.b - 0.5) * 18.0), smoothstep(94.0, 106.0, length(rkPos.xz)));
        diffuseColor.rgb = rock * mix(mix(vec3(0.035, 0.04, 0.05), vec3(1.0), llLow * llLow * 0.55 + llLow * 0.45), vec3(1.0), llOpen);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 lean = llSlope * (1.0 - smoothstep(60.0, 330.0, llFar) * 0.75);
          normal = normalize((viewMatrix * vec4(normalize(rkN - (lean - rkN * dot(rkN, lean))), 0.0)).xyz);
        }`);
  };
  mat.customProgramCacheKey = () => 'llanuras-roca';
  return mat;
}

/* ---------- las formas ---------- */

/** El perfil de una pared, fila por fila: [hondura de 0 a 1, cuánto se corre hacia afuera]. Las primeras son el borde, redondeado y comido por debajo. */
const LIP = [[0, -0.28], [0.007, -0.1], [0.022, 0.03], [0.058, -0.13]];
export const WALLS = LITE ? {
  open: [[0, -0.2], [0.016, 0], [0.2, 0.12], [0.5, -0.1], [0.8, 0.2], [1, 0.75]],
  dim: [[0, -0.2], [0.016, 0], [0.2, 0.12], [0.5, -0.1], [1, 0.75]],
  deep: [[0, -0.2], [0.016, 0], [0.32, 0.06], [1, 0.6]],
} : {
  open: [...LIP, [0.13, 0.12], [0.23, -0.06], [0.38, 0.14], [0.56, -0.1], [0.78, 0.2], [1, 0.75]],
  dim: [...LIP, [0.14, 0.1], [0.27, -0.08], [0.5, 0.08], [1, 0.7]],
  // donde el abismo es angosto el fondo no se ve: lleva menos filas
  deep: [[0, -0.24], [0.012, 0], [0.05, -0.1], [0.17, 0.08], [0.42, 0], [1, 0.6]],
};

/** ¿Se cruza consigo mismo este contorno cerrado? */
const knotted = (p) => {
  const N = p.length, turn = (a, b, q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
  for (let i = 0; i < N - 2; i++) for (let j = i + 2; j < N - (i ? 0 : 1); j++) {
    const a = p[i], b = p[i + 1], c = p[j], d = p[(j + 1) % N];
    if (turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0) return true;
  }
  return false;
};
/** Gasta las esquinas: cada punto se acerca un poco al medio de sus vecinos. */
const worn = (pts, k) => pts.map(([x, z], i) => {
  const [ax, az] = pts[(i + pts.length - 1) % pts.length], [bx, bz] = pts[(i + 1) % pts.length];
  return [lerp(x, (ax + bx) / 2, k), lerp(z, (az + bz) / 2, k)];
});
/** Cuánto lugar hay adentro de un contorno: chico si es chico, y también si es largo y angosto. */
export const room = (pts) => {
  let size = 0, girth = 0;
  pts.forEach(([x, z], i) => {
    const [a, b] = pts[(i + 1) % pts.length];
    size += (x * b - a * z) / 2;
    girth += hypot(a - x, b - z);
  });
  return abs(size) / girth;
};
/**
 * El borde de una meseta a partir de su forma simple, metida `inset` hacia
 * adentro. Primero se corre cada lado entero, después se biselan las esquinas y
 * recién al final se quiebra: al revés, los puntos de las esquinas se pasan de
 * largo y la roca se dobla sobre sí misma.
 */
export function outline(shape, { inset = 0, seed, amount = 0.2 }) {
  const far = min(inset, room(shape) * 0.45), N = shape.length;
  const way = shape.map(([x, z], i) => {
    const [a, b] = shape[(i + 1) % N], l = hypot(a - x, b - z) || 1;
    return [(a - x) / l, (b - z) / l, l];
  });
  const cut = shape.flatMap(([x, z], i) => {
    const [ax, az, al] = way[(i + N - 1) % N], [bx, bz, bl] = way[i], c = ax * bx + az * bz, k = far / max(0.35, 1 + c), px = x - (az + bz) * k, pz = z + (ax + bx) * k;
    if (c > 0.6) return [[px, pz]];
    const q = min(0.45, al * 0.2), w = min(0.45, bl * 0.2);
    return [[px - ax * q, pz - az * q], [px + bx * w, pz + bz * w]];
  });
  let p = roughen(cut, { seed, depth: 1, amount });
  // la tapa va todavía un poco más adentro que la pared: tampoco ahí se puede cruzar
  const lip = (q) => {
    const out = outward(q), k = 0.28 * slim(q);
    return q.map(([x, z], i) => [x - out[i][0] * k, z - out[i][1] * k]);
  };
  for (let k = 0; k < 12 && (knotted(p) || knotted(lip(p))); k++) p = worn(p, 0.25);
  return p;
}
/** En las mesetas angostas, las panzas y el alero van más chicos. */
const slim = (pts) => min(1, room(pts) / 0.7);
/** Hacia afuera, en cada vértice. */
const outward = (pts) => pts.map((_, i) => {
  const [ax, az] = pts[(i + pts.length - 1) % pts.length], [bx, bz] = pts[(i + 1) % pts.length], l = hypot(bx - ax, bz - az) || 1;
  return [(bz - az) / l, -(bx - ax) / l];
});

/**
 * Junta paredes y tapas en una sola malla. Un contorno se baja por filas:
 * cada fila es [hondura de 0 a 1, cuánto se corre hacia afuera].
 */
export function rockBuilder(THREE, depth) {
  // se va agrandando sola: con listas comunes armar todo tarda bastante más
  let size = 60000, used = 0, pos = new Float32Array(size * 3), nor = new Float32Array(size * 3), info = new Float32Array(size * 2);
  const grow = (old, n) => {
    const more = new Float32Array(n);
    more.set(old);
    return more;
  };
  const n = makeNoise3('llanuras-paredes');
  /** Suma una meseta. Las caras que casi no doblan comparten la normal: cantos redondeados, pero esquinas vivas. */
  const push = (verts, drops, faces, tone) => {
    const F = faces.length, flat = new Float32Array(F * 3), head = new Int32Array(verts.length).fill(-1), next = new Int32Array(F * 3);
    for (let f = 0; f < F; f++) {
      const [a, b, c] = faces[f], A = verts[a], B = verts[b], C = verts[c];
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      flat[f * 3] = uy * vz - uz * vy;
      flat[f * 3 + 1] = uz * vx - ux * vz;
      flat[f * 3 + 2] = ux * vy - uy * vx;
      for (let k = 0; k < 3; k++) {
        next[f * 3 + k] = head[faces[f][k]];
        head[faces[f][k]] = f * 3 + k;
      }
    }
    if (used + F * 3 > size) {
      size = (used + F * 3) * 2;
      pos = grow(pos, size * 3);
      nor = grow(nor, size * 3);
      info = grow(info, size * 2);
    }
    for (let f = 0; f < F; f++) {
      const p = flat[f * 3], q = flat[f * 3 + 1], r = flat[f * 3 + 2], own = p * p + q * q + r * r;
      for (let k = 0; k < 3; k++) {
        const v = faces[f][k], V = verts[v];
        let x = 0, y = 0, z = 0;
        for (let e = head[v]; e >= 0; e = next[e]) {
          const g = floor(e / 3) * 3, a = flat[g], b = flat[g + 1], c = flat[g + 2], dot = p * a + q * b + r * c;
          if (dot < 0 || dot * dot < 0.384 * own * (a * a + b * b + c * c)) continue;
          x += a;
          y += b;
          z += c;
        }
        const l = sqrt(x * x + y * y + z * z) || 1, at = used * 3;
        pos[at] = V[0];
        pos[at + 1] = V[1];
        pos[at + 2] = V[2];
        nor[at] = x / l;
        nor[at + 1] = y / l;
        nor[at + 2] = z / l;
        info[used * 2] = tone;
        info[used * 2 + 1] = drops[v] + 1;
        used++;
      }
    }
  };
  return {
    /** @param top altura, o función (x, z) → altura. @param rows filas de la pared. */
    mesa(pts, top, { rows = WALLS.open, rough = 0.55, bottom = -depth, inward = false, cap = true, shade = 0 } = {}) {
      const h = typeof top === 'function' ? top : () => top;
      const out = outward(pts), sign = (inward ? -1 : 1) * (cap ? slim(pts) : 1), N = pts.length, verts = [], drops = [], faces = [];
      rows.forEach(([t, push]) => pts.forEach(([x, z], i) => {
        const y0 = h(x, z), y = lerp(y0, bottom, t);
        // panzas anchas y, encima, bloques más chicos que asoman; cerca del borde, menos, para no salirse de la tapa
        const wild = t > 0.05 ? min(1, t * 6) * ((n(x * 0.55 + 40, y * 0.35 + 40, z * 0.55 + 40) - 0.5) * 2 * rough + (n(x * 1.5 + 70, y * 0.8 + 70, z * 1.5 + 70) - 0.5) * rough * 0.6) : 0;
        const o = sign * (push + wild);
        verts.push([x + out[i][0] * o, y, z + out[i][1] * o]);
        drops.push(y0 - y);
      }));
      for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < N; i++) {
        const j = (i + 1) % N, a = k * N + i, b = k * N + j, c = a + N, d = b + N;
        inward ? faces.push([a, c, b], [b, c, d]) : faces.push([a, b, c], [b, d, c]);
      }
      const lid = verts.slice(0, N), tops = cap ? THREE.ShapeUtils.triangulateShape(lid.map(([x, , z]) => new THREE.Vector2(x, z)), []) : [];
      for (const [a, b, c] of tops) faces.push([a, c, b]);
      push(verts, drops, faces, shade);
      // para sembrar cosas arriba, y el contorno de lo que de verdad se pisa
      return cap ? Object.assign(tops.map((f) => f.map((i) => lid[i])), { lid: lid.map(([x, , z]) => [x, z]) }) : null;
    },
    /** Un pilar gastado: cintura angosta y cabeza ancha. */
    pillar(x, z, r, y, seed) {
      const wobble = ngon(1, LITE ? 9 : 12).map(([a, b], i) => {
        const k = r * (0.8 + n(seed + i * (LITE ? 0.7 : 0.52), 3.3, 9.1) * 0.45);
        return [x + a * k, z + b * k];
      });
      this.mesa(wobble, y, { rows: [[0, -r * 0.4], [0.012, -r * 0.14], [0.035, 0], [0.09, -r * 0.1], [0.2, -r * 0.04], [0.42, -r * 0.34], [0.7, -r * 0.12], [1, r * 0.75]], rough: r * 0.22 });
    },
    mesh(mat) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, used * 3), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor.slice(0, used * 3), 3));
      geo.setAttribute('llRock', new THREE.BufferAttribute(info.slice(0, used * 2), 2));
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = m.receiveShadow = true;
      return m;
    },
  };
}

/** Una piedra suelta de radio 1: una bola abollada a la que unos cuantos planos le cortan caras, con los cantos gastados. */
export function boulder(THREE, detail = LITE ? 1 : 2) {
  const geo = new THREE.IcosahedronGeometry(1, detail), p = geo.attributes.position, n = makeNoise3('piedra-suelta'), v = new THREE.Vector3(), sums = new Map(), key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((q) => Math.round(q * 500)).join();
  const cuts = [[0.2, 1, 0.1, 0.62], [0.9, 0.35, 0.3, 0.74], [-0.7, 0.5, 0.5, 0.7], [-0.4, 0.3, -0.9, 0.72], [0.5, 0.2, -0.8, 0.8], [0.2, -0.1, 1, 0.78], [-1, -0.2, -0.1, 0.84]].map(([x, y, z, d]) => [new THREE.Vector3(x, y, z).normalize(), d]);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(0.84 + n(v.x * 1.7 + 9, v.y * 1.7 + 9, v.z * 1.7 + 9) * 0.36);
    for (const [dir, d] of cuts) v.addScaledVector(dir, -Math.max(0, v.dot(dir) - d) * 0.92);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const nor = geo.attributes.normal, keys = Array.from({ length: p.count }, (_, i) => key(i));
  keys.forEach((k, i) => {
    if (!sums.has(k)) sums.set(k, new THREE.Vector3());
    sums.get(k).add(v.fromBufferAttribute(nor, i));
  });
  keys.forEach((k, i) => {
    v.fromBufferAttribute(nor, i).multiplyScalar(0.35).addScaledVector(sums.get(k), 0.2).normalize();
    nor.setXYZ(i, v.x, v.y, v.z);
  });
  return geo;
}
