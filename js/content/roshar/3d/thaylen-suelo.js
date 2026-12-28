/**
 * El suelo de Ciudad Thaylen: las terrazas en arco con sus muros, las rampas,
 * la escalinata mayor, el Distrito Antiguo en alto, el paso a la Puerta
 * Juramentada y la muralla. Las calles van pintadas en el piso, así que no hay
 * dos superficies encimadas.
 */
import { LITE } from '../../../views/scene3d.js';
import { rng, makeNoise3 } from '../../../art/random.js';
import { flagstones, scaled } from '../../../art/piezas3d.js';
import { SHORE, BACK, WALL, AXIS, RINGS, LEVELS, TOP, ANCIENT, GATE, GRAND, RAMP, onArc, limit, roadGap, starGap } from '../thaylen-plano.js';

const { sin, cos, PI, abs, min, max, hypot, atan2 } = Math;
const TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));

/** Dónde se abrió la muralla en la tormenta, y dónde empieza y termina cada puerta. */
export const BREACH = [33, 43];
export const GATES = WALL.gates.map((x) => ({ x, open: x ? 1.6 : 2.4 }));
const BOX = [-68, -166, 136, 216];

/** El piso: empedrado, calles de losas, lo abierto del Distrito Antiguo y el pasto del campo, según un plano pintado. */
function groundMaterial(THREE, { razed }) {
  const w = LITE ? 340 : 544, h = LITE ? 540 : 864, data = new Uint8Array(w * h * 4), n = makeNoise3('thaylen-suelo');
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = BOX[0] + ((i + 0.5) / w) * BOX[2], z = BOX[1] + ((j + 0.5) / h) * BOX[3], r = hypot(x - ANCIENT.x, z - ANCIENT.z), q = (j * w + i) * 4;
    const field = clamp((z - WALL.z(x) - 1.5) / 2) * clamp((SHORE - 6.4 - z) / 1.6);
    data[q] = clamp(0.5 + (r < ANCIENT.r ? 1.5 : roadGap(x, z)) / 3) * 255;
    data[q + 1] = field * clamp(0.62 + (n(x / 7, 0, z / 7) - 0.5) * 2.4 + (n(x / 2.2, 4, z / 2.2) - 0.5) * 1.1) * 255;
    data[q + 2] = clamp(0.5 + (r < ANCIENT.r ? starGap(x, z) : 1.5) / 3) * 255;
    data[q + 3] = 255;
  }
  const mask = new THREE.DataTexture(data, w, h);
  mask.magFilter = THREE.LinearFilter;
  mask.minFilter = THREE.LinearMipmapLinearFilter;
  mask.generateMipmaps = true;
  mask.needsUpdate = true;
  const base = scaled(flagstones(THREE, '#a39d90', 'th-empedrado', 11), 4), road = flagstones(THREE, '#cfc6b2', 'th-calle', 9);
  const mat = new THREE.MeshLambertMaterial({ map: base });
  mat.addEventListener('dispose', () => [mask, base, road].forEach((t) => t.dispose()));
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { thMask: { value: mask }, thRoad: { value: road } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 thAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nthAt = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 thAt; uniform sampler2D thMask, thRoad;').replace('#include <map_fragment>', `
      vec2 thStep = fwidth(vMapUv) * vec2(textureSize(map, 0));
      float thFar = clamp(log2(max(max(thStep.x, thStep.y), 1.0)) * 0.85, 0.0, 1.45);
      vec4 thM = texture2D(thMask, (thAt - vec2(${BOX[0]}.0, ${BOX[1]}.0)) / vec2(${BOX[2]}.0, ${BOX[3]}.0));
      vec3 thStone = texture2D(map, vMapUv, thFar).rgb, thPave = texture2D(thRoad, thAt / 3.4, thFar).rgb, thRound = texture2D(thRoad, thAt.yx / 2.3 + 0.37, thFar).rgb;
      vec3 thEarth = mix(vec3(${razed ? '0.17, 0.13, 0.09' : '0.23, 0.19, 0.11'}), vec3(${razed ? '0.17, 0.15, 0.09' : '0.19, 0.2, 0.09'}), smoothstep(0.45, 1.05, thM.g + thStone.r * 0.5)) * (0.45 + thStone.g * 1.3) * (0.8 + 0.4 * thM.g);
      vec3 thGround = mix(thStone, thEarth, smoothstep(0.12, 0.42, thM.g));
      float thW = max(fwidth(thM.r), 0.012), thV = max(fwidth(thM.b), 0.012);
      float thEdge = 1.0 - 0.34 * (1.0 - smoothstep(0.0, 0.05 + thW, abs(thM.r - 0.5))) - 0.34 * (1.0 - smoothstep(0.0, 0.05 + thV, abs(thM.b - 0.5)));
      thGround = mix(thGround, thPave, 1.0 - smoothstep(0.5 - thW, 0.5 + thW, thM.r));
      thGround = mix(thGround, thRound * vec3(1.12, 1.03, 0.9), 1.0 - smoothstep(0.5 - thV, 0.5 + thV, thM.b));
      diffuseColor.rgb *= thGround * thEdge;`);
  };
  mat.customProgramCacheKey = () => `thaylen-suelo-${razed}`;
  return mat;
}

/** Hasta qué `u` llega cada arco, de cada lado, antes de meterse en la roca. */
export const reach = (rho, s) => {
  let u = 20;
  while (u < 90) {
    const [x, z] = onArc(rho, s * u);
    if (abs(x) > limit(z, s) + 2.4) break;
    u += 0.5;
  }
  return u;
};
/** La altura de una rampa, según cuánto se avanzó por el arco. */
const rampAt = (i, u) => lerp(LEVELS[i], LEVELS[i + 1], clamp((u - RAMP.from) / (RAMP.to - RAMP.from)));

export function buildGround(THREE, { K, lay, fixed, spread, root, razed }) {
  const { mats, piece } = K, r = rng('thaylen-suelo');
  mats.suelo = groundMaterial(THREE, { razed });
  mats.suelo.name = 'suelo';
  const bank = {};
  /** Un cuadrilátero a, b, c, d en ronda; cada punto, `[x, y, z, u, v]`. */
  const quad = (mat, a, b, c, d) => {
    const [pos, uv] = (bank[mat] ??= [[], []]);
    for (const p of [a, b, c, a, c, d]) pos.push(p[0], p[1], p[2]), uv.push(p[3], p[4]);
  };
  const floor = (a, b, c, d, y) => quad('suelo', ...[a, b, c, d].map(([x, z]) => [x, y, z, x, z]));
  /** Una tira que sigue un arco: `profile`, puntos `[rho, y]`; en cada paso, de `u0` a `u1`. */
  const sweep = (mat, u0, u1, profile, step = 1.2) => {
    const n = max(1, Math.round(abs(u1 - u0) / step));
    for (let i = 0; i < n; i++) {
      const ua = lerp(u0, u1, i / n), ub = lerp(u0, u1, (i + 1) / n), A = profile(ua), B = profile(ub);
      let v = 0;
      for (let k = 0; k < A.length - 1; k++) {
        const at = (P, u, m, w) => {
          const [x, z] = onArc(P[m][0], (u / A[0][0]) * P[m][0]);
          return [x, P[m][1], z, u, w];
        };
        const l = hypot(A[k + 1][0] - A[k][0], A[k + 1][1] - A[k][1]), up = abs(A[k + 1][1] - A[k][1]) > abs(A[k + 1][0] - A[k][0]);
        const va = up ? A[k][1] : v, vb = up ? A[k + 1][1] : v + l;
        quad(mat, at(A, ua, k, va), at(B, ub, k, va), at(B, ub, k + 1, vb), at(A, ua, k + 1, vb));
        v += l;
      }
    }
  };
  /** El corte de una tira, para cerrarla en una punta. */
  const lid = (mat, u, profile, flip) => {
    const P = profile(u), at = ([rho, y]) => [...onArc(rho, (u / P[0][0]) * rho)].reduce((a, v, i) => (i ? [a[0], y, v] : [v]), []);
    const pts = P.map((p) => [...at(p), p[0], p[1]]);
    for (let i = 1; i < pts.length - 1; i++) quad(mat, ...(flip ? [pts[0], pts[i + 1], pts[i], pts[0]] : [pts[0], pts[i], pts[i + 1], pts[0]]));
  };

  /* ---------- los pisos ---------- */

  const y0 = LEVELS[0];
  const E = 67.2, S = SHORE - 0.05;
  floor([-E, S], [E, S], [E, -82], [-E, -82], y0);
  quad('bloque', [-E, -5, S, -E, -5], [E, -5, S, E, -5], [E, y0, S, E, y0], [-E, y0, S, -E, y0]); // la ribera
  quad('bloque', [E, -5, S, 0, -5], [E, -5, S - 24, 24, -5], [E, y0, S - 24, 24, y0], [E, y0, S, 0, y0]);
  quad('bloque', [-E, -5, S - 24, 24, -5], [-E, -5, S, 0, -5], [-E, y0, S, 0, y0], [-E, y0, S - 24, 24, y0]);
  for (let k = 1; k <= TOP; k++) {
    const R = RINGS[k - 1], uL = -reach(R, -1) - 1, uR = reach(R, 1) + 1, n = 48;
    for (let i = 0; i < n; i++) {
      const a = lerp(uL, uR, i / n), b = lerp(uL, uR, (i + 1) / n), A = onArc(R, a), B = onArc(R, b);
      if (k < TOP) {
        const q = RINGS[k] + 0.3, C = onArc(q, (b / R) * q), D = onArc(q, (a / R) * q);
        floor(A, B, C, D, LEVELS[k]);
      } else floor(A, B, [B[0], BACK - 3], [A[0], BACK - 3], LEVELS[k]);
    }
  }

  /* ---------- los muros de las terrazas ---------- */

  const posts = [], arcades = [], piers = [];
  RINGS.forEach((R, i) => {
    const s = RAMP.side(i), lo = LEVELS[i], hi = LEVELS[i + 1], uL = -reach(R, -1), uR = reach(R, 1);
    sweep('bloque', uL, uR, () => [[R, lo - 0.6], [R, hi]]);
    // el pretil, con lugar para la escalinata y para el rellano de la rampa
    const gap = [[-GRAND - 0.35, GRAND + 0.35], s > 0 ? [RAMP.to - 0.4, RAMP.end - 0.1] : [-RAMP.end + 0.1, -RAMP.to + 0.4]].sort((a, b) => a[0] - b[0]);
    const cuts = [uL, ...gap.flat(), uR], rail = () => [[R - 0.12, hi - 0.24], [R - 0.12, hi + 0.62], [R + 0.26, hi + 0.62], [R + 0.26, hi - 0.02]];
    for (let q = 0; q < cuts.length; q += 2) {
      sweep('claro', cuts[q], cuts[q + 1], rail);
      lid('claro', cuts[q], rail, false);
      lid('claro', cuts[q + 1], rail, true);
      for (const [u, d] of [[cuts[q], 0.25], [cuts[q + 1], -0.25]]) if (abs(u) < 50) {
        const [x, z] = onArc(R + 0.07, u + d);
        posts.push({ x, y: hi + 0.05, z, ry: -u / R, s: 1.15 });
      }
      for (let u = cuts[q] + 4; u < cuts[q + 1] - 2.5; u += 4.4) {
        const [x, z] = onArc(R + 0.07, u);
        posts.push({ x, y: hi - 0.1, z, ry: -u / R });
      }
    }
    sweep('claro', uL, uR, () => [[R - 0.02, hi - 1.02], [R - 0.14, hi - 0.98], [R - 0.14, hi - 0.84], [R - 0.02, hi - 0.8]]);

    // la rampa, apoyada contra el muro
    const inner = R - 0.01, out = R - RAMP.w, dir = s > 0 ? [RAMP.from, RAMP.end] : [-RAMP.end, -RAMP.from];
    sweep('ralinsa', dir[0], dir[1], (u) => [[out + 0.02, rampAt(i, abs(u))], [inner, rampAt(i, abs(u))]], 0.9);
    sweep('bloque', dir[0], dir[1], (u) => [[out, lo - 0.4], [out, rampAt(i, abs(u)) + 0.12]], 0.9);
    const side = (u) => [[out - 0.1, rampAt(i, abs(u)) + 0.1], [out - 0.1, rampAt(i, abs(u)) + 0.62], [out + 0.22, rampAt(i, abs(u)) + 0.62], [out + 0.22, rampAt(i, abs(u)) - 0.05]];
    sweep('claro', dir[0], dir[1], side, 0.9);
    for (const [q, u] of dir.entries()) lid('claro', u, side, !!q);
    // la punta del rellano
    const end = s * RAMP.end, tip = (flip) => {
      const [ax, az] = onArc(out - 0.1, (end / R) * out), [bx, bz] = onArc(R, end), P = [[ax, lo - 0.4, az, 0, lo], [bx, lo - 0.4, bz, RAMP.w, lo], [bx, hi, bz, RAMP.w, hi], [ax, hi, az, 0, hi]];
      quad('bloque', ...(flip ? P : P.reverse()));
    };
    tip(s > 0);
    const [ex, ez] = onArc(R - RAMP.w / 2, end * (1 - RAMP.w / 2 / R) - s * 0.12);
    fixed.box('claro', 0.3, 0.62, RAMP.w - 0.1, ex, hi, ez, -end / R);
    // arcos ciegos debajo, cada vez más altos
    for (let u = RAMP.from + 9; u < RAMP.end - 1; u += 2.7) {
      const h = rampAt(i, u) - lo - 0.75, [x, z] = onArc(out, s * u * (out / R));
      if (h > 1) arcades.push({ x, y: lo, z, ry: -(s * u) / R, s: [1, h / 2, 1] });
    }
    // la escalinata mayor: baja al medio de la terraza de abajo
    fixed.absorb(K.flight(GRAND * 2 - 0.3, hi - lo, 5.4), 0, lo, AXIS - R + 0.05);
    for (const q of [-1, 1]) piers.push({ x: q * (GRAND + 0.18), y: lo, z: AXIS - R + 5.95 });
  });
  spread(root, piece((p) => p.arch(0, 0, -0.06, 0, 1.5, 2, { fill: 'hueco', mullion: false, border: 0.16 })), arcades);
  spread(root, K.post(), posts);

  /* ---------- el Distrito Antiguo, un poco en alto ---------- */

  {
    const { x, z, r: R, y } = ANCIENT, n = 64, at = (a, q) => [x + sin(a) * q, z + cos(a) * q];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, mid = (a + b) / 2, open = abs(((mid / (PI / 2) + 0.5) % 1) - 0.5) * (PI / 2) * R < 1.7;
      const [A, B] = [at(a, R), at(b, R)], ua = a * R, ub = b * R;
      quad('suelo', [x, y, z, x, z], [A[0], y, A[1], A[0], A[1]], [B[0], y, B[1], B[0], B[1]], [x, y, z, x, z]);
      quad('bloque', [A[0], y0 - 0.3, A[1], ua, 0], [B[0], y0 - 0.3, B[1], ub, 0], [B[0], y, B[1], ub, y - y0], [A[0], y, A[1], ua, y - y0]);
      if (open) continue;
      const [cx, cz] = at(mid, R - 0.08);
      fixed.box('claro', (TAU / n) * R + 0.02, 0.78, 0.34, cx, y - 0.2, cz, mid);
      if (i % 4 === 2) fixed.box('claro', 0.46, 0.98, 0.46, cx, y - 0.2, cz, mid).box('claro', 0.56, 0.1, 0.56, cx, y + 0.78, cz, mid);
    }
    for (let k = 0; k < 4; k++) fixed.stairs(2.9, y - y0 - 0.03, 1.7, 5, ...((p) => [p[0], y0, p[1]])(at((k * PI) / 2, R - 0.04)), (k * PI) / 2, { sides: false });
  }

  /* ---------- el paso a la Puerta Juramentada ---------- */

  {
    const z = GATE.z, top = LEVELS[TOP], deck = GATE.y + 1, from = -41.5, land = from - 6, end = GATE.x + GATE.r - 0.35;
    fixed.absorb(K.flight(2.6, deck - top, 6), land, top, z, PI / 2);
    fixed.box('bloque', 6.6, 4.95, 3.3, land + 3.2, 25.2, z);
    const len = land - end, cx = (land + end) / 2;
    fixed.box('bloque', len, deck - 25.2 - 0.12, 3, cx, 25.2, z).box('ralinsa', len, 0.12, 2.4, cx, deck - 0.12, z);
    for (const s of [-1, 1]) {
      fixed.box('claro', len, 0.7, 0.3, cx, deck - 0.12, z + s * 1.36);
      for (let i = 0; i <= 2; i++) fixed.box('claro', 0.5, 1.05, 0.5, lerp(land - 0.25, end + 0.4, i / 2), deck - 0.12, z + s * 1.36);
      for (let i = 0; i < 2; i++) fixed.arch(lerp(land, end, 0.27 + i * 0.46), deck - 5.4, z + s * 1.46, s > 0 ? 0 : PI, 1.9, 4.2, { fill: 'hueco', mullion: false, border: 0.18 });
    }
  }

  /* ---------- la muralla ---------- */

  const merlons = [], ribs = [], yw = LEVELS[0], H = WALL.h, w = WALL.half;
  const runs = [];
  {
    const cut = [...GATES.map((g) => [g.x - g.open - 0.7, g.x + g.open + 0.7]), ...(razed ? [BREACH] : [])].sort((a, b) => a[0] - b[0]);
    let from = -66;
    for (const [a, b] of [...cut, [66, 66]]) runs.push([from, a]), (from = b);
  }
  const normal = (x) => {
    const d = (WALL.z(x + 0.1) - WALL.z(x - 0.1)) / 0.2, l = hypot(1, d);
    return [-d / l, 1 / l];
  };
  const PROFILE = [[w + 0.32, -1.2], [w, H], [w, H + 0.72], [w - 0.36, H + 0.72], [w - 0.36, H], [-w + 0.3, H], [-w + 0.3, H + 0.5], [-w, H + 0.5], [-w, H], [-w - 0.2, -1.2]];
  const TONE = ['bloque', 'bloque', 'claro', 'bloque', 'ralinsa', 'bloque', 'claro', 'bloque', 'bloque'];
  for (const [a, b] of runs) {
    const n = Math.ceil((b - a) / 1.1), at = (i, [o, y]) => {
      const x = lerp(a, b, i / n), [nx, nz] = normal(x);
      return [x + nx * o, yw + y, WALL.z(x) + nz * o];
    };
    for (let i = 0; i < n; i++) PROFILE.slice(1).forEach((q, k) => {
      const p = PROFILE[k], flat = abs(p[1] - q[1]) < 0.01, u0 = lerp(a, b, i / n), u1 = lerp(a, b, (i + 1) / n), v = flat ? [p[0], q[0]] : [p[1], q[1]];
      quad(TONE[k], [...at(i, p), u0, v[0]], [...at(i + 1, p), u1, v[0]], [...at(i + 1, q), u1, v[1]], [...at(i, q), u0, v[1]]);
    });
    for (const [i, flip] of [[0, false], [n, true]]) {
      const P = [PROFILE[0], PROFILE[1], PROFILE[8], PROFILE[9]].map((p) => [...at(i, p), p[0], p[1]]);
      quad('bloque', ...(flip ? P.reverse() : P));
    }
    for (let x = a + 0.8; x < b - 0.6; x += 1.35) {
      const [nx, nz] = normal(x);
      merlons.push({ x: x + nx * (w - 0.18), y: yw + H + 0.7, z: WALL.z(x) + nz * (w - 0.18), ry: atan2(nx, nz) });
    }
    for (let x = a + 3.4; x < b - 3; x += 7.3) {
      if (GATES.some((g) => abs(abs(x - g.x) - g.open - 2.5) < 2.9)) continue; // ahí ya hay un torreón
      const [nx, nz] = normal(x);
      ribs.push({ x: x + nx * w, y: yw, z: WALL.z(x) + nz * w, ry: atan2(nx, nz) });
    }
  }
  spread(root, piece((p) => p.box('bloque', 0.78, 0.55, 0.38).box('claro', 0.86, 0.08, 0.46, 0, 0.55)), merlons);
  spread(root, piece((p) => p.along('bloque', [[-0.1, -0.5], [1.15, -0.5], [0.95, 1.1], [0.42, H - 0.7], [-0.1, H - 0.3]], -0.6, 0.6).along('claro', [[0.36, H - 0.76], [0.46, H - 0.7], [-0.05, H - 0.2], [-0.1, H - 0.3]], -0.66, 0.66)), ribs);
  // las puertas: un cuerpo con el arco abierto de lado a lado, entre dos torres
  for (const { x, open } of GATES) {
    const half = open + 1, top = x ? 5.7 : 6.8, spring = x ? 1.9 : 2.2, z = WALL.z(x), shape = new THREE.Shape();
    shape.moveTo(-half, -0.6);
    shape.lineTo(-open, -0.6);
    shape.lineTo(-open, spring);
    shape.absarc(0, spring, open, PI, 0, true);
    shape.lineTo(open, -0.6);
    shape.lineTo(half, -0.6);
    shape.lineTo(half, top);
    shape.lineTo(-half, top);
    const body = (d, s = shape) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -d / 2);
    fixed.add('bloque', body(4.6), new THREE.Matrix4().makeTranslation(x, yw, z));
    // la arquivolta, de los dos lados
    const ring = new THREE.Shape();
    ring.moveTo(-open - 0.42, 0);
    ring.lineTo(-open + 0.02, 0);
    ring.lineTo(-open + 0.02, spring);
    ring.absarc(0, spring, open - 0.02, PI, 0, true);
    ring.lineTo(open - 0.02, 0);
    ring.lineTo(open + 0.42, 0);
    ring.lineTo(open + 0.42, spring);
    ring.absarc(0, spring, open + 0.42, 0, PI, false);
    for (const s of [-1, 1]) fixed.add('claro', body(0.3, ring), new THREE.Matrix4().makeTranslation(x, yw, z + s * 2.34));
    fixed.box('claro', half * 2 + 0.2, 0.2, 4.9, x, yw + top, z);
    for (const s of [-1, 1]) for (let q = -half + 0.5; q <= half - 0.4; q += (half * 2 - 1) / 3) fixed.box('bloque', 0.62, 0.55, 0.38, x + q, yw + top + 0.2, z + s * 2.2);
    for (const s of [-1, 1]) fixed.absorb(K.bastion(x ? 5.8 : 7.2), x + s * (half + 1.5), yw - 0.1, WALL.z(x + s * (half + 1.5)) + 0.75, 0, x ? 1 : 1.12);
  }
  if (razed) {
    // el tramo que se llevó la tormenta: los bordes rotos y las piedras adentro y afuera
    for (const [q, x] of BREACH.entries()) {
      const s = q ? -1 : 1;
      for (let i = 0; i < 9; i++) {
        const h = (H - 0.3) * (1 - i / 9) ** 1.2 * (0.8 + r() * 0.4), cx = x + s * (0.4 + i * 0.42);
        for (const o of [-1.15, 0, 1.15]) fixed.box('bloque', 0.62, max(0.3, h * (0.75 + r() * 0.5)) + 0.4, 1.2, cx, yw - 0.4, WALL.z(cx) + o, (r() - 0.5) * 0.16);
      }
    }
    for (let i = 0; i < 150; i++) {
      const x = lerp(...BREACH, 0.1 + r() * 0.8), z = WALL.z(x) - 2.5 + (r() + r()) * 4.4, s = 0.25 + r() ** 2 * 0.8;
      fixed.add(r() < 0.8 ? 'bloque' : 'claro', new THREE.BoxGeometry(s * 1.5, s, s * 1.1).rotateZ((r() - 0.5) * 0.9).rotateY(r() * TAU).translate(x, yw + s * 0.32, z));
    }
  }

  for (const [mat, [pos, uv]] of Object.entries(bank)) {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    lay(g, mats[mat], { cast: true });
  }
  return { piers };
}
