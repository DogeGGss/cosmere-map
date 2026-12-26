/**
 * El Campo del Renacimiento: el mausoleo de Vin y Elend, con sus dos estatuas
 * de bronce encima. Es un diseño propio, a partir de lo que cuentan los
 * libros. Mide en metros, con la puerta hacia +z.
 */
import { LITE, canvasTexture } from '../../../views/scene3d.js';
import { smin, smax, ball, egg, limb, sculpt } from '../../../art/escultura.js';
import { rng } from '../../../art/random.js';

const { sin, cos, abs, max, min, hypot, atan2, floor, PI } = Math;
const TAU = PI * 2;
const hash = (n) => {
  const s = sin(n * 127.1 + 11.7) * 43758.5453;
  return s - floor(s);
};

/* ---------- las figuras: una unidad = el alto de la cabeza ---------- */

/** Cabeza con el centro en el origen, mirando a +z. */
function face(x, y, z, thin) {
  const a = abs(x), w = thin ? 0.92 : 1;
  let d = egg(x, y - 0.13, z + 0.05, 0.36 * w, 0.4, 0.42);
  d = smin(d, egg(x, y + 0.17, z - 0.07, 0.265 * w, 0.32, 0.28), 0.16);
  d = smin(d, ball(x, y + 0.42, z - 0.21, thin ? 0.075 : 0.1), 0.12);
  d = smin(d, ball(a - 0.19 * w, y + 0.07, z - 0.24, 0.1), 0.12);
  d = smin(d, limb(a, y, z, 0.05, 0.1, 0.36, 0.24 * w, 0.09, 0.28, 0.042), 0.07);
  d = smax(d, -ball(a - 0.15 * w, y - 0.005, z - 0.445, 0.095), 0.06);
  d = smin(d, egg(a - 0.145 * w, y - 0.005, z - 0.315, 0.075, 0.05, 0.055), 0.02);
  d = smin(d, limb(x, y, z, 0, 0.08, 0.36, 0, -0.1, 0.46, 0.03, thin ? 0.048 : 0.058), 0.05);
  d = smin(d, egg(x, y + 0.215, z - 0.345, 0.1, 0.022, 0.045), 0.025);
  d = smin(d, egg(x, y + 0.262, z - 0.34, 0.085, 0.026, 0.045), 0.025);
  d = smin(d, egg(a - 0.365 * w, y + 0.01, z + 0.03, 0.035, 0.1, 0.065), 0.03);
  return smin(d, limb(x, y, z, 0, -0.25, -0.09, 0, -0.95, -0.14, thin ? 0.155 : 0.205, thin ? 0.19 : 0.25), 0.12);
}
/** Vin: pelo corto y liso, a la altura de la mandíbula. */
function vinHead(x, y, z) {
  const t = atan2(x, -z - 0.05), lock = 0.022 * sin(t * 15 + y * 5) + 0.014 * sin(t * 27 - y * 9);
  let hair = egg(x, y - 0.1, z + 0.09, 0.43, 0.46, 0.47);
  hair = smin(hair, max(hypot(x, (z + 0.12) * 0.95) - 0.43 - (0.1 - y) * 0.06, abs(y + 0.12) - 0.3), 0.12) + lock;
  // el flequillo cae hacia un lado y deja libre la cara
  hair = smax(hair, -egg(x - 0.03, y + 0.2 - x * 0.25, z - 0.52, 0.33, 0.44, 0.42), 0.05);
  return smin(face(x, y, z, true), hair, 0.025);
}
/** Elend: pelo corto ondulado y barba al ras. */
function elendHead(x, y, z) {
  const t = atan2(x, z), curl = 0.024 * sin(x * 26 + sin(y * 15) * 1.4) * cos(z * 22 + y * 8);
  let hair = egg(x, y - 0.19, z + 0.08, 0.405, 0.415, 0.45) + curl;
  hair = smax(hair, -egg(x, y + 0.13, z - 0.5, 0.36, 0.42, 0.36), 0.05);
  let beard = egg(x, y + 0.25, z - 0.085, 0.29, 0.29, 0.3) + 0.012 * sin(t * 24) + 0.01 * sin(y * 44 + t * 9);
  beard = smax(beard, -egg(x, y + 0.06, z - 0.42, 0.2, 0.2, 0.22), 0.04);
  return smin(smin(face(x, y, z, false), beard, 0.02), hair, 0.025);
}

/** Tela que cae por la espalda: distancia a una lámina con pliegues. */
function drape(x, y, z, { top, r0, r1, wrap, folds, seed, strips = 0, wind = [0, 0] }) {
  const t = max(0, min(1, (top - y) / top)), X = x - wind[0] * t * t, Z = z + 0.12 + wind[1] * t * t, th = atan2(X, -Z), sq = 1.6 - 0.45 * t;
  let r = r0 + (r1 - r0) * t ** 0.9 + (0.03 + t * 0.17) * (sin(th * folds + seed + 0.9 * sin(y * 0.7)) * 0.65 + sin(th * folds * 1.9 + seed * 2 + y * 0.35) * 0.35);
  let cut = -1, end = 0.06;
  if (strips) {
    // la capa de bruma: de la cintura para abajo, son tiras sueltas
    const s = ((th + wrap) / (wrap * 2)) * strips + sin(y * 0.55 + seed) * t * 0.7, i = floor(s), k = max(0, t - 0.2);
    r += (hash(i + seed) - 0.5) * k * 1.05;
    end = 0.1 + hash(i * 3.1 + seed) * 1.25;
    cut = (abs(s - i - 0.5) - (0.5 - min(0.2, k * 0.34))) * ((wrap * 2 * r) / strips) * 0.8;
    if (k <= 0) cut = -1;
  }
  r -= 0.42 * max(0, 1 - t * 9) ** 2; // arriba se cierra sobre los hombros
  const q = hypot(X, Z * sq), d = abs(q - r) - 0.13;
  return smax(smax(d * 0.72, max((abs(th) - wrap) * q * 0.7, y - top, end - y), 0.09), cut, 0.09);
}

function elendBody(x, y, z) {
  const a = abs(x), th = atan2(x, z);
  let legs = limb(a, y, z, 0.38, 3.9, 0, 0.45, 2.15, 0.1, 0.44, 0.32) + 0.018 * sin(y * 7 + x * 5);
  legs = smin(legs, limb(a, y, z, 0.45, 2.15, 0.1, 0.52, 0.5, -0.05, 0.3, 0.21), 0.14);
  legs = smin(legs, limb(a, y, z, 0.52, 0.25, -0.12, 0.68, 0.17, 0.5, 0.21, 0.16), 0.12);
  if (abs(y - 1.75) < 0.14) legs -= 0.055 * (1 - abs(y - 1.75) / 0.14); // caña de las botas
  let coat = smin(egg(x, y - 5.42, z - 0.02, 0.88, 1.02, 0.54), egg(x, y - 4.5, z, 0.7, 0.8, 0.48), 0.35);
  let skirt = hypot(x, z * 1.42) - (1.03 - (y - 3) * 0.17) - 0.06 * sin(th * 9 + 1) * max(0, 4.8 - y);
  skirt = smax(skirt * 0.8, max(3.0 - y, y - 4.75), 0.1);
  if (z > 0) skirt = max(skirt, 0.045 + max(0, 4.4 - y) * 0.09 - a);
  coat = smin(coat, skirt, 0.12);
  coat += 0.03 * sin(y * 8 - a * 7) * max(0, 1 - abs(y - 5) * 1.1);
  if (abs(y - 4.62) < 0.1) coat -= 0.05; // el cinturón
  coat = smin(coat, ball(a - 0.84, y - 5.95, z, 0.36), 0.28);
  coat = min(coat, max(hypot(x, z + 0.06) - 0.31, abs(y - 6.44) - 0.2)); // cuello alto
  coat = min(coat, egg(a - 0.95, y - 6.29, z, 0.42, 0.085, 0.33)); // charreteras
  let arm = limb(a, y, z, 0.93, 5.92, 0, 1.36, 4.86, 0.24, 0.31, 0.25) + 0.026 * sin(y * 10 + a * 6 + z * 5);
  arm = smin(arm, limb(a, y, z, 1.36, 4.86, 0.24, 0.32, 4.7, 1.02, 0.25, 0.17), 0.1);
  arm = min(arm, limb(a, y, z, 0.66, 4.75, 0.77, 0.44, 4.72, 0.93, 0.225));
  let d = smin(min(legs, coat), arm, 0.05);
  d = smin(d, egg(x, y - 6.12, z + 0.18, 1.08, 0.2, 0.46), 0.12); // la capa, sobre los hombros
  return smin(d, drape(x, y, z, { top: 6.15, r0: 1.1, r1: 1.95, wrap: 1.72, folds: 7, seed: 1.7, wind: [0.25, 0.25] }), 0.06);
}

function vinBody(x, y, z) {
  const a = abs(x);
  // el peso sobre una pierna, la otra un paso adelante
  let legs = min(
    smin(limb(x, y, z, -0.27, 3.75, 0, -0.32, 2.05, 0.02, 0.36, 0.25), limb(x, y, z, -0.32, 2.05, 0.02, -0.36, 0.45, -0.12, 0.23, 0.15), 0.12),
    smin(limb(x, y, z, 0.27, 3.75, 0, 0.42, 2.1, 0.36, 0.36, 0.25), limb(x, y, z, 0.42, 2.1, 0.36, 0.48, 0.45, 0.3, 0.23, 0.15), 0.12),
  ) + 0.014 * sin(y * 8 + x * 6);
  legs = smin(legs, limb(x, y, z, -0.36, 0.22, -0.18, -0.46, 0.14, 0.32, 0.16, 0.12), 0.12);
  legs = smin(legs, limb(x, y, z, 0.48, 0.22, 0.24, 0.6, 0.14, 0.74, 0.16, 0.12), 0.12);
  let top = smin(egg(x, y - 5.3, z, 0.62, 0.85, 0.42), egg(x, y - 4.1, z, 0.58, 0.6, 0.42), 0.42);
  top = smin(top, egg(a - 0.24, y - 5.28, z - 0.27, 0.23, 0.24, 0.2), 0.12);
  top += 0.022 * sin(y * 10 + x * 7) * max(0, 1 - abs(y - 4.8) * 1.2);
  const hem = smax((hypot(x, z * 1.35) - (0.66 + (4.2 - y) * 0.2) - 0.05 * sin(atan2(x, z) * 8) * (4.4 - y)) * 0.8, max(3.35 - y, y - 4.35), 0.1);
  top = smin(top, hem, 0.08);
  if (abs(y - 4.45 + x * 0.12) < 0.085) top -= 0.05;
  top = smin(top, ball(a - 0.6, y - 5.72, z, 0.26), 0.22);
  // un brazo abajo con la daga; el otro adelante, con la mano abierta
  let arm = smin(limb(x, y, z, -0.66, 5.7, 0, -1.08, 4.72, -0.02, 0.23, 0.18), limb(x, y, z, -1.08, 4.72, -0.02, -1.22, 3.92, 0.5, 0.18, 0.11), 0.08);
  arm = min(arm, smin(limb(x, y, z, 0.66, 5.7, 0, 1.12, 4.95, 0.3, 0.23, 0.18), limb(x, y, z, 1.12, 4.95, 0.3, 1.12, 5.2, 1.18, 0.18, 0.11), 0.08));
  let d = smin(min(legs, top), arm, 0.05);
  // capucha caída y capa de tiras
  d = smin(d, hypot(hypot(x, (z + 0.12) * 1.1) - 0.44 - 0.03 * sin(atan2(x, z) * 7), (y - 5.98 + max(0, z) * 0.45) * 0.8) - 0.15, 0.12);
  d = smin(d, egg(x, y - 5.74, z + 0.18, 0.86, 0.3, 0.42), 0.16);
  return smin(d, drape(x, y, z, { top: 5.95, r0: 0.9, r1: 1.85, wrap: 2.0, folds: 6, seed: 4.2, strips: 15, wind: [-0.75, 0.5] }), 0.04);
}

/** Puño cerrado sobre un eje vertical en el origen. */
function fist(x, y, z) {
  let d = egg(x, y, z - 0.07, 0.17, 0.2, 0.13);
  for (let i = 0; i < 4; i++) {
    const h = 0.14 - i * 0.093;
    d = smin(d, limb(x, y, z, -0.13, h, 0.16, 0.1, h - 0.01, 0.19, 0.052), 0.02);
  }
  return smin(d, limb(x, y, z, 0.12, 0.02, 0.05, 0.02, 0.2, 0.15, 0.055, 0.045), 0.03);
}
/** Mano abierta: la muñeca en el origen, los dedos hacia +z, la palma hacia abajo. */
function palm(x, y, z) {
  let d = egg(x, y, z - 0.2, 0.16, 0.06, 0.2);
  for (let i = 0; i < 4; i++) {
    const u = (i - 1.5) * 0.085, l = [0.24, 0.29, 0.27, 0.2][i];
    d = smin(d, limb(x, y, z, u, 0.01, 0.34, u * 1.55, 0.05, 0.36 + l, 0.045, 0.034), 0.03);
  }
  return smin(smin(d, limb(x, y, z, -0.1, -0.01, 0.14, -0.27, -0.03, 0.33, 0.05, 0.036), 0.05), limb(x, y, z, 0, 0, -0.12, 0, 0, 0.08, 0.1), 0.06);
}

/* ---------- el monumento ---------- */

export function memorial(THREE, { Pieza, place, mats, lam, air, glow = 0.5 }) {
  // el bronce: oscuro en los pliegues, dorado donde sobresale, con algo de verdín
  const patina = canvasTexture(THREE, 128, 64, (g, w, h) => {
    const warm = g.createLinearGradient(0, 0, w, 0);
    for (const [t, c] of [[0, '#150b06'], [0.34, '#3a2212'], [0.6, '#5e3a1c'], [0.82, '#83552a'], [1, '#b58546']]) warm.addColorStop(t, c);
    g.fillStyle = warm;
    g.fillRect(0, 0, w, h);
    const r = rng('verdin');
    for (let y = 0; y < h; y++) {
      const k = max(0, 1 - y / h - 0.42) * 1.6;
      g.fillStyle = `rgba(104,150,124,${min(0.6, k * (0.7 + r() * 0.3))})`;
      g.fillRect(0, y, w * 0.8, 1);
    }
  });
  mats.estatua = air.dress(new THREE.MeshPhongMaterial({ map: patina, specular: '#a87c48', shininess: 26, emissive: '#1c120a', emissiveIntensity: 0.3 }), { ash: 0 });
  mats.sillar = lam({ map: mats.claro.map, color: '#b9bcae' });
  const glass = canvasTexture(THREE, 128, 128, (g) => {
    const r = rng('vitral'), tones = ['#e8a040', '#d98a34', '#f3c878', '#c86f30', '#f0b858', '#a9a878'];
    for (let j = -1; j < 9; j++) for (let i = -1; i < 9; i++) {
      g.fillStyle = tones[floor(r() * tones.length)];
      g.beginPath();
      for (const [a, b] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) g.lineTo((i + (j % 2) / 2) * 16 + a * 9, j * 16 + b * 16);
      g.closePath();
      g.fill();
      g.strokeStyle = '#2a1a12';
      g.lineWidth = 2;
      g.stroke();
    }
  }, { repeat: [0.55, 0.55] });
  mats.vitral = lam({ map: glass, emissiveMap: glass, emissive: '#ffffff', emissiveIntensity: 0.55 + glow * 0.5 });

  const p = new Pieza(), K = 2.32, TOP = 12.2, coarse = LITE ? 0.15 : 0.115, fine = LITE ? 0.065 : 0.045;
  const own = { own: true };
  /** Suma una parte esculpida a la figura que está en [fx, fz], girada `ry`. */
  const figure = (fx, fz, ry, s) => {
    const base = place(fx, TOP, fz, ry, s);
    return (f, lo, hi, cell, at = null) => {
      const geo = sculpt(THREE, f, lo, hi, cell);
      if (at) geo.applyMatrix4(at);
      p.add('estatua', geo, base, own);
    };
  };
  const pose = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
  const solidUv = (geo, u = 0.85) => {
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: geo.attributes.position.count }, () => [u, 0.4]).flat(), 2));
    return geo;
  };
  const HEAD = [[-0.6, -0.9, -0.74], [0.52, 0.66, 0.56]];

  const elend = figure(2.75, -0.2, -0.1, K);
  elend(elendBody, [-2.5, -0.05, -2.3], [2.6, 6.75, 1.45], coarse);
  elend(elendHead, ...HEAD, fine, pose(0, 7.08, 0.02, -0.03, 0.16));
  elend(fist, [-0.3, -0.3, -0.15], [0.3, 0.32, 0.33], fine, pose(0.03, 4.62, 1.1, 0, 0.5));
  elend(fist, [-0.3, -0.3, -0.15], [0.3, 0.32, 0.33], fine, pose(-0.03, 4.86, 1.1, 0, -0.5));
  const vin = figure(-2.75, 0.5, 0.14, K * 0.93);
  vin(vinBody, [-3.1, -0.05, -2.6], [2.5, 6.45, 1.6], coarse);
  vin(vinHead, ...HEAD, fine, pose(0, 6.72, 0.02, -0.14, 0.28));
  vin(palm, [-0.4, -0.2, -0.24], [0.4, 0.2, 0.75], fine, pose(1.12, 5.22, 1.26, -0.45, -0.1));
  vin(fist, [-0.3, -0.3, -0.15], [0.3, 0.32, 0.33], fine, pose(-1.23, 3.84, 0.56, 1.15, 0.2));

  // la espada de Elend, los botones del uniforme y la daga de Vin
  const add = (at, geo, m) => p.add('estatua', solidUv(geo.index ? geo.toNonIndexed() : geo).applyMatrix4(m), at, own);
  const E = place(2.75, TOP, -0.2, -0.1, K), W = place(-2.75, TOP, 0.5, 0.14, K * 0.93);
  add(E, new THREE.CylinderGeometry(0.15, 0.1, 4.1, 4).scale(1, 1, 0.35), pose(0, 2.1, 1.14));
  add(E, new THREE.BoxGeometry(1.15, 0.13, 0.2), pose(0, 4.2, 1.14));
  add(E, new THREE.CylinderGeometry(0.07, 0.07, 0.95, 8), pose(0, 4.65, 1.13));
  add(E, new THREE.SphereGeometry(0.14, 10, 8), pose(0, 5.14, 1.13));
  for (let i = 0; i < 6; i++) for (const k of [-1, 1]) {
    const y = 4.95 + i * 0.23, x = k * (0.2 + i * 0.045);
    let z = 1;
    for (let n = 0; n < 24; n++) z -= max(0.004, elendBody(x, y, z) * 0.7);
    if (z > 0.2) add(E, new THREE.SphereGeometry(0.075, 7, 5), pose(x, y, z));
  }
  add(W, new THREE.CylinderGeometry(0.004, 0.1, 1.15, 4).scale(1, 1, 0.4), pose(-1.32, 3.6, 1.3, 1.25, 0.2));

  /* el mausoleo: ocho lados, vitrales, y la escalinata a la puerta */
  const ring = (r) => Array.from({ length: 8 }, (_, i) => [cos(PI / 8 + (i * PI) / 4) * r, sin(PI / 8 + (i * PI) / 4) * r]);
  const R = 12.4, Y = 2.4, F = 3.5, H = 9.6, AP = R * cos(PI / 8), SIDE = 2 * R * sin(PI / 8);
  p.lathe('pasto', [[21, -0.1], [18.6, 0.75], [16, 1.95], [14, Y], [0, Y]], 0, 0, 0, 40, own);
  p.prism('claro', ring(R + 1.1), Y - 0.6, 1).prism('claro', ring(R + 0.6), Y + 0.4, F - Y - 0.4);
  p.prism('sillar', ring(R), F, H - F);
  p.rim('claro', ring(R + 0.45), ring(R - 0.6), H - 1.5, 0.35).rim('claro', ring(R + 0.5), ring(R - 0.6), H - 0.2, 0.5).prism('claro', ring(R + 1), H + 0.3, 0.45);
  p.rim('claro', ring(R + 0.7), ring(R + 0.2), H + 1.6, 0.25);
  p.prism('sillar', ring(9.6), H + 0.7, 1.2).prism('claro', ring(10), H + 1.9, 0.35).prism('sillar', ring(9.2), H + 2.2, 0.4);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4, s = sin(a), c = cos(a), at = (u, o = 0) => [s * (AP + o) + c * u, c * (AP + o) - s * u];
    for (let k = 0; k < 11; k++) { // la baranda de arriba
      const [x, z] = at((k / 10 - 0.5) * SIDE * 0.96, 0.45);
      p.box('claro', 0.24, 0.9, 0.24, x, H + 0.75, z, a);
    }
    for (let k = 0; k < 9; k++) { // friso de rombos
      const [x, z] = at((k / 8 - 0.5) * SIDE * 0.86, 0.02);
      p.box('dorado', 0.42, 0.42, 0.1, x, H - 0.93, z, a);
    }
    if (i) {
      for (const u of [-0.24, 0.24]) {
        const [x, z] = at(u * SIDE);
        p.arch(x, F + 0.7, z, a, 1.7, 3.6, { fill: 'vitral', border: 0.34 });
      }
      const [x, z] = at(0, 0.1);
      p.box('claro', 0.7, H - F - 1.6, 0.5, x, F, z, a);
    }
    // contrafuertes en las esquinas, con su farol
    const b = a + PI / 8, x = sin(b) * (R + 0.15), z = cos(b) * (R + 0.15);
    p.box('claro', 1.7, H - Y + 0.3, 1.7, x, Y, z, b).box('claro', 2.1, 0.5, 2.1, x, H + 0.55, z, b).box('claro', 1.3, 1.1, 1.3, x, H + 1.05, z, b);
    p.box('hierro', 0.18, 0.7, 0.18, x, H + 2.1, z).lathe('luz', [[0.24, 0], [0.42, 0.75]], x, H + 2.8, z, 6).lathe('hierro', [[0.52, 0], [0.12, 0.4], [0, 0.75]], x, H + 3.55, z, 6);
  }
  // la puerta de bronce
  p.box('claro', 6.4, 5.4, 1.4, 0, F, AP + 0.2).box('claro', 7, 0.45, 1.8, 0, F + 5.4, AP + 0.25);
  p.arch(0, F, AP + 0.92, 0, 2.9, 4.5, { fill: 'bronce', frame: 'sillar', border: 0.5, mullion: false });
  for (const k of [-1, 1]) {
    for (let j = 0; j < 3; j++) p.box('dorado', 1.0, 0.95, 0.08, k * 0.66, F + 0.3 + j * 1.15, AP + 1.08);
    p.lathe('claro', [[0.5, 0], [0.42, 0.4], [0.34, 0.5], [0.3, 4.4], [0.5, 4.8]], k * 2.5, F, AP + 1.35, 10);
  }
  // escalinata
  const RISE = F, RUN = 9.5, N = 14, Z0 = AP + 1.1;
  p.box('claro', 6.4, F, 1.6, 0, 0, Z0 + 0.4);
  for (let i = 0; i < N; i++) p.box(i % 2 ? 'claro' : 'sillar', 5, RISE * (1 - i / N), RUN / N, 0, 0, Z0 + 1.2 + (RUN / N) * (i + 0.5));
  for (const k of [-1, 1]) {
    p.along('claro', [[1.2, 0], [RUN + 1.6, 0], [RUN + 1.6, 0.9], [1.6, RISE + 0.9], [1.2, RISE + 0.9]], -0.4, 0.4, k * 2.9, 0, Z0);
    p.box('claro', 1.3, 1.9, 1.3, k * 2.9, 0, Z0 + RUN + 1.8).box('claro', 1.6, 0.3, 1.6, k * 2.9, 1.9, Z0 + RUN + 1.8);
    p.box('hierro', 0.16, 1.5, 0.16, k * 2.9, 2.2, Z0 + RUN + 1.8).lathe('luz', [[0.22, 0], [0.4, 0.75]], k * 2.9, 3.7, Z0 + RUN + 1.8, 6).lathe('hierro', [[0.5, 0], [0.12, 0.4], [0, 0.7]], k * 2.9, 4.45, Z0 + RUN + 1.8, 6);
  }
  // las luces, para el resplandor
  p.lights = [[-2.9, 4.1, Z0 + RUN + 1.8], [2.9, 4.1, Z0 + RUN + 1.8], ...Array.from({ length: 8 }, (_, i) => [sin((i * PI) / 4 + PI / 8) * R, H + 3.1, cos((i * PI) / 4 + PI / 8) * R])];
  return p;
}
