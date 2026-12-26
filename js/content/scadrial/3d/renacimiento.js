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

/** Cabeza con el centro en el origen, mirando a +z. `thin`: rasgos más finos. */
function face(x, y, z, thin) {
  const a = abs(x), w = thin ? 0.92 : 1, e = 0.148 * w;
  let d = egg(x, y - 0.12, z + 0.05, 0.36 * w, 0.4, 0.43);
  d = smin(d, egg(x, y + 0.16, z - 0.05, (thin ? 0.25 : 0.275) * w, 0.33, 0.29), 0.14);
  d = smin(d, ball(x, y + 0.42, z - 0.2, thin ? 0.07 : 0.095), 0.12);
  d = smin(d, ball(a - 0.2 * w, y + 0.07, z - 0.235, thin ? 0.085 : 0.09), 0.1); // pómulos
  d = smin(d, limb(a, y, z, 0.04, 0.085, 0.365, 0.25 * w, 0.085, 0.27, thin ? 0.03 : 0.042), 0.06); // cejas
  d = smax(d, -ball(a - e, y + 0.005, z - 0.44, 0.115), 0.04);
  d = min(d, ball(a - e, y + 0.005, z - 0.278, 0.072));
  // los párpados dejan ver el ojo
  d = min(d, smax(ball(a - e, y + 0.002, z - 0.28, 0.096), 0.02 - y - (a - e) * 0.1, 0.01));
  d = min(d, smax(ball(a - e, y + 0.005, z - 0.278, 0.09), y + 0.044, 0.01));
  d = smin(d, limb(x, y, z, 0, 0.06, 0.36, 0, -0.1, 0.455, 0.027, thin ? 0.04 : 0.05), 0.045);
  d = smin(d, ball(a - 0.046, y + 0.112, z - 0.395, thin ? 0.027 : 0.034), 0.025);
  d = smin(d, limb(a, y, z, 0, -0.225, 0.366, thin ? 0.078 : 0.1, -0.24, 0.325, 0.02, 0.01), 0.014);
  d = smin(d, limb(a, y, z, 0, -0.27, 0.352, thin ? 0.062 : 0.085, -0.258, 0.32, 0.025, 0.01), 0.014);
  d = smin(d, smax(egg(a - 0.36 * w, y + 0.01, z + 0.03, 0.035, 0.105, 0.065), -egg(a - 0.39 * w, y, z + 0.01, 0.02, 0.06, 0.035), 0.02), 0.02);
  return smin(d, limb(x, y, z, 0, -0.25, -0.09, 0, -0.7, -0.17, thin ? 0.15 : 0.2, thin ? 0.17 : 0.23), 0.1);
}
/** Mechones que caen desde la raya: 0 en el surco, 1 en el lomo. */
const locks = (u) => 1 - abs(sin(u)) ** 0.7;

/** Vin: melena corta y despareja, que el viento le vuela hacia un lado. */
function vinHead(x, y, z) {
  const low = max(0, 0.12 - y), X = x - low * low * 0.55, Z = z + 0.08 + low * low * 0.3, t = atan2(X, -Z);
  const lock = 0.045 * locks(t * 5.5 + y * 2.2 + sin(y * 6) * 0.35) + 0.02 * locks(t * 13 - y * 4 + 1);
  let hair = egg(X, y - 0.11, Z, 0.41, 0.44, 0.46);
  const end = 0.44 + 0.13 * hash(floor((t * 5.5 + y * 2.2) / PI) + 3);
  hair = smin(hair, smax(hypot(X, Z * 0.94) - 0.415 - low * 0.16, max(y - 0.15, -end - y), 0.12), 0.1) + lock - 0.02;
  hair = smax(hair, -egg(x + 0.02, y + 0.16 + x * 0.42, z - 0.5, 0.31, 0.46, 0.44), 0.04); // la cara, libre bajo el flequillo
  return smin(face(x, y, z, true), hair, 0.018);
}
/** Elend: rulos cortos y barba. */
function elendHead(x, y, z) {
  const curl = 0.05 * sin(x * 13 + 1.7 * sin(y * 11 + z * 5)) * sin(z * 12 + 1.7 * sin(x * 10) + y * 5) + 0.018 * sin(y * 31 + x * 24) * sin(z * 29);
  let hair = egg(x, y - 0.2, z + 0.07, 0.415, 0.42, 0.45) + curl;
  hair = smin(hair, egg(x, y + 0.12, z + 0.2, 0.3, 0.34, 0.27) + curl, 0.08);
  hair = smax(hair, -egg(x, y + 0.14, z - 0.52, 0.37, 0.44, 0.36), 0.04);
  let beard = egg(x, y + 0.27, z - 0.09, 0.29, 0.27, 0.3) + 0.016 * sin(x * 42 + 2 * sin(y * 19)) * sin(y * 34 + z * 20);
  beard = smax(beard, -egg(x, y + 0.03, z - 0.42, 0.21, 0.19, 0.24), 0.03);
  beard = smax(beard, -egg(x, y + 0.245, z - 0.43, 0.085, 0.036, 0.1), 0.02);
  return smin(smin(face(x, y, z, false), beard, 0.018), hair, 0.02);
}

/** El cuello del abrigo, parado y abierto en ve. */
function collar(x, y, z) {
  const r = hypot(x, (z + 0.06) * 0.95), up = y - 6.2 + z * 0.12;
  let d = max(abs(r - 0.36 - up * 0.2) - 0.05, abs(up - 0.14) - 0.42);
  if (z > 0) d = smax(d, 0.03 + max(0, up) * 0.42 - abs(x - 0.03), 0.03);
  return smin(d * 0.9, hypot(r - 0.37 - 0.11, up - 0.55) - 0.045 + (z > 0 && abs(x - 0.03) < 0.26 ? 1 : 0), 0.03); // el ribete
}

/** Elend: abrigo de cuello alto, una mano en la solapa y la otra al costado. */
function elendBody(x, y, z) {
  const a = abs(x), th = atan2(x, z), back = (1 - cos(th)) / 2;
  // el peso sobre una pierna; la otra, un poco abierta
  const crease = (0.012 + 0.026 * max(0, 1 - y * 0.8)) * sin(y * 11 + x * 6 + z * 4) + 0.03 * max(0, 1 - abs(a - 0.42 - (x > 0 ? 0.1 : 0)) * 9) * (z > 0 ? -1 : 0);
  let legs = min(
    smin(limb(x, y, z, -0.34, 3.9, 0, -0.38, 2.1, 0.06, 0.43, 0.31), limb(x, y, z, -0.38, 2.1, 0.06, -0.42, 0.4, -0.06, 0.3, 0.25), 0.14),
    smin(limb(x, y, z, 0.34, 3.9, 0, 0.52, 2.1, 0.2, 0.43, 0.31), limb(x, y, z, 0.52, 2.1, 0.2, 0.66, 0.4, 0.06, 0.3, 0.25), 0.14),
  ) + crease;
  legs = min(legs, smax(limb(x, y, z, -0.42, 0.2, -0.1, -0.5, 0.15, 0.56, 0.22, 0.17), -y, 0.03));
  legs = min(legs, smax(limb(x, y, z, 0.66, 0.2, 0.04, 0.92, 0.15, 0.62, 0.22, 0.17), -y, 0.03));
  // el torso y los faldones, más largos atrás y abiertos adelante
  let coat = smin(egg(x, y - 5.42, z - 0.02, 0.9, 1.0, 0.56), egg(x, y - 4.5, z, 0.74, 0.8, 0.52), 0.35);
  const hem = 3.15 - 1.05 * back ** 0.6, q = hypot(x, z * 1.36);
  let skirt = q - (0.76 + max(0, 5 - y) * 0.17) - 0.05 * sin(th * 7 + 0.6) * max(0, min(1, 4.4 - y));
  if (y < 3.9) skirt = max(skirt, 0.74 - q + max(0, 3.9 - y) * 0.1);
  skirt = smax(skirt * 0.8, max(hem - y, y - 5.2), 0.06);
  if (z > 0) skirt = smax(skirt, 0.03 + max(0, 4.3 - y) * 0.2 - abs(x - 0.08), 0.05);
  coat = smin(coat, skirt, 0.22);
  // arrugas del talle, costura y tajo de la espalda, costura de los hombros
  coat += 0.028 * sin(y * 8 - x * 9 + sin(x * 5)) * max(0, 1 - abs(y - 4.75) * 0.8) + 0.018 * sin(y * 5 + x * 11) * max(0, 1 - abs(y - 5.5));
  if (z < 0) coat += 0.035 * max(0, 1 - abs(x) * 9);
  coat = smin(coat, ball(a - 0.8, y - 5.88, z, 0.33), 0.26) + 0.03 * max(0, 1 - abs(a - 0.8 + (y - 5.6) * 0.12) * 14) * (y > 5.2 ? 1 : 0);
  if (z > 0) {
    const edge = 0.12 - (y - 4) * 0.02; // la abotonadura: un paño monta sobre el otro
    if (x < edge && y > 3.3) coat -= 0.04 * min(1, (edge - x) * 30);
    coat += 0.035 * max(0, 1 - abs(hypot(x - 1.25, y - 5.1) - 0.95) * 18) * (y > 4.6 ? 1 : 0); // la solapa
  }
  coat = smin(coat, max(abs(a - 0.62) - 0.24, abs(y - 3.98 + (a - 0.6) * 0.1) - 0.1, q - 1.06, 0.3 - z), 0.06); // carteras de los bolsillos
  coat = min(coat, limb(x, y, z, 0, 6.1, -0.08, 0, 6.8, 0.02, 0.24, 0.2));
  const sleeve = 0.03 * sin(y * 9 + x * 5 + z * 6) + 0.014 * sin(y * 19 - z * 9);
  const right = smin(limb(x, y, z, -0.9, 5.84, 0, -1.14, 4.75, -0.06, 0.32, 0.25), limb(x, y, z, -1.14, 4.75, -0.06, -1.08, 3.78, 0.2, 0.25, 0.2), 0.1) + sleeve;
  const left = smin(limb(x, y, z, 0.9, 5.84, 0, 1.36, 4.82, 0.22, 0.32, 0.26), limb(x, y, z, 1.36, 4.82, 0.22, 0.52, 5.08, 0.86, 0.26, 0.18), 0.1) + sleeve;
  let d = smin(min(legs, coat), min(right, left), 0.05);
  // la mano que cuelga, con los dedos apenas cerrados
  let hand = egg(x + 1.07, y - 3.5, z - 0.27, 0.1, 0.19, 0.15);
  for (let i = 0; i < 4; i++) hand = smin(hand, limb(x, y, z, -1.06, 3.4, 0.18 + i * 0.062, -1.0, 3.13 + abs(i - 1.6) * 0.03, 0.2 + i * 0.06, 0.042, 0.034), 0.02);
  return min(d, smin(hand, limb(x, y, z, -1.0, 3.58, 0.38, -0.96, 3.3, 0.42, 0.046, 0.036), 0.03));
}

/** Vin, envuelta en la capa: los pliegues bajan girando hasta el piso. */
function vinBody(x, y, z) {
  const th = atan2(x, z), t = max(0, min(1, (5.6 - y) / 5.6));
  const turn = th + (5.6 - y) * 0.34 + 0.12 * sin(y * 1.1); // la vuelta de la tela
  const R = 0.78 + 0.1 * cos(th * 2 + PI) - 0.16 * sin(PI * min(1, t * 2.1)) * (1 - t) + 0.78 * t ** 1.5;
  // paños que se montan unos sobre otros, y arrugas finas
  const u = (turn / TAU) * 7, s = u - floor(u), n = floor(u) - 7 * floor(floor(u) / 7);
  const deep = 0.09 + 0.26 * t, saw = s < 0.78 ? s / 0.78 : (1 - s) / 0.22;
  const fold = deep * (saw * (0.8 + hash(n) * 0.6) - 0.55) + (0.018 + t * 0.05) * sin(turn * 14 + 1.5 * sin(y * 0.9));
  let cloak = (hypot(x, z * 1.12) - R - fold) * 0.62;
  cloak = smax(cloak, max(0.05 + hash(n + 2) * 0.12 + 0.07 * (1 + sin(turn * 9)) - y, y - 5.75), 0.05);
  // los hombros y la capucha caída, en vueltas de tela
  let d = smin(cloak, egg(x, y - 5.55, z + 0.02, 0.92, 0.5, 0.6) - 0.035 * sin(hypot(x + 0.25, y - 6, z - 0.5) * 17), 0.18);
  const tilt = y - 5.98 + z * 0.34 - x * 0.06, ring = hypot(x, (z + 0.06) * 1.08);
  d = smin(d, hypot(ring - 0.5, tilt * 1.15) - 0.17 - 0.035 * sin(atan2(tilt, ring - 0.5) * 3 + th * 2), 0.05);
  d = smin(d, hypot(ring - 0.62, tilt + 0.2) - 0.16 - 0.03 * sin(atan2(tilt, ring - 0.6) * 3 - th * 2), 0.05);
  d = smin(d, egg(x, y - 5.85, z + 0.62, 0.42, 0.34, 0.24), 0.16); // la punta de la capucha
  d = min(d, limb(x, y, z, 0, 5.8, -0.06, 0, 6.5, 0.02, 0.19, 0.16));
  // el brazo que asoma para cerrarla
  d = smin(d, limb(x, y, z, 0.82, 4.5, 0.42, 0.3, 5.08, 0.94, 0.2, 0.13) + 0.018 * sin(y * 14 + x * 11), 0.09);
  return smin(d, egg(x + 0.2, y - 5.52, z - 0.72, 0.11, 0.11, 0.075), 0.015); // el broche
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

/**
 * Una tira de la capa que vuela alrededor del cuerpo. `path`: puntos
 * [ángulo, alto, radio, ancho]; el borde va rasgado.
 */
function streamer(THREE, path, seed, n = 64) {
  const curve = new THREE.CatmullRomCurve3(path.map(([a, y, r]) => new THREE.Vector3(sin(a) * r, y, cos(a) * r)));
  const flip = path[path.length - 1][0] > path[0][0], tri = (a, b, c) => (flip ? idx.push(a, c, b) : idx.push(a, b, c));
  const pos = [], uv = [], idx = [], M = 8, up = new THREE.Vector3(), out = new THREE.Vector3(), tan = new THREE.Vector3(), P = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n, f = t * (path.length - 1), j = min(path.length - 2, floor(f)), w = path[j][3] + (path[j + 1][3] - path[j][3]) * (f - j);
    curve.getPoint(t, P);
    curve.getTangent(t, tan);
    out.set(P.x, 0, P.z).normalize();
    up.crossVectors(tan, out).normalize();
    if (up.y < 0) up.negate();
    out.crossVectors(up, tan).normalize();
    if (out.x * P.x + out.z * P.z < 0) out.negate();
    const torn = [0.12 * hash(floor(t * 13) + seed) * (t > 0.2 ? 1 : 0), 0.05 * sin(t * 21 + seed)];
    for (let k = 0; k < M; k++) { // la sección: una hoja combada, de canto grueso
      const side = k < M / 2, v = side ? k / (M / 2 - 1) : 1 - (k - M / 2) / (M / 2 - 1), h = (v - 0.5) * w * (1 - (v < 0.5 ? torn[0] * 2 : torn[1]));
      const o = (side ? 0.045 : -0.045) + (v - 0.5) ** 2 * 0.5 * w + 0.03 * sin(t * 15 + v * 5);
      pos.push(P.x + up.x * h + out.x * o, P.y + up.y * h + out.y * o, P.z + up.z * h + out.z * o);
      uv.push(side ? 0.5 + 0.42 * abs(v - 0.5) * 2 : 0.22, 0.6);
      if (i < n) {
        const a = i * M + k, b = i * M + ((k + 1) % M);
        tri(a, b, a + M);
        tri(b, b + M, a + M);
      }
    }
  }
  for (const [o, f] of [[0, 1], [n * M, 0]]) for (let k = 1; k < M - 1; k++) f ? tri(o, o + k + 1, o + k) : tri(o, o + k, o + k + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ---------- el monumento ---------- */

export function memorial(THREE, { Pieza, place, mats, lam, air, glow = 0.5 }) {
  // el bronce: oscuro en los pliegues, dorado donde sobresale, con algo de verdín
  const patina = canvasTexture(THREE, 128, 64, (g, w, h) => {
    const warm = g.createLinearGradient(0, 0, w, 0);
    for (const [t, c] of [[0, '#120b07'], [0.34, '#33221a'], [0.6, '#563a24'], [0.82, '#7d5a34'], [1, '#b8904f']]) warm.addColorStop(t, c);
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

  const p = new Pieza(), K = 2.32, TOP = 12.2, coarse = LITE ? 0.13 : 0.09, fine = LITE ? 0.05 : 0.027;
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
  // espalda contra hombro, los dos miran a lo alto: ella hacia un lado, él hacia el otro
  const HEAD = [[-0.62, -0.8, -0.86], [0.92, 0.7, 0.58]];
  const elend = figure(2.25, -0.25, 0.22, K);
  elend(elendBody, [-1.6, -0.05, -1.3], [1.8, 6.95, 1.35], coarse);
  elend(collar, [-0.7, 5.7, -0.75], [0.7, 6.95, 0.66], fine * 1.6);
  elend(elendHead, ...HEAD, fine, pose(0.03, 7.12, 0.04, -0.2, 0.36));
  elend(fist, [-0.3, -0.3, -0.15], [0.3, 0.32, 0.33], fine * 1.4, pose(0.42, 5.14, 0.86, 0.1, -0.35, 0.5));
  const vin = figure(-2.35, 0.35, -0.2, K * 0.93);
  vin(vinBody, [-2.0, -0.05, -1.95], [2.0, 6.6, 1.95], coarse);
  vin(vinHead, ...HEAD, fine, pose(-0.02, 6.86, 0.04, -0.3, -0.16, 0.08));
  vin(fist, [-0.3, -0.3, -0.15], [0.3, 0.32, 0.33], fine * 1.3, new THREE.Matrix4().makeScale(0.82, 0.82, 0.82).premultiply(pose(0.2, 5.16, 0.9, -0.1, -0.2, 0.7)));

  const add = (at, geo, m = null) => {
    const g = geo.index && geo.type !== 'BufferGeometry' ? solidUv(geo.toNonIndexed()) : geo;
    p.add('estatua', m ? g.applyMatrix4(m) : g, at, own);
  };
  const E = place(2.25, TOP, -0.25, 0.22, K), W = place(-2.35, TOP, 0.35, -0.2, K * 0.93);
  // dos tiras de la capa bajan de un mismo hombro, una por delante y otra por detrás
  add(W, streamer(THREE, [[-1.9, 5.5, 0.72, 0.5], [-1.75, 4.6, 1.2, 0.62], [-1.45, 3.4, 1.62, 0.66], [-0.95, 2.35, 1.72, 0.7], [-0.2, 1.5, 1.6, 0.72], [0.55, 0.85, 1.56, 0.6], [1.15, 0.35, 1.6, 0.3]], 4));
  add(W, streamer(THREE, [[-2.0, 5.4, 0.74, 0.5], [-2.5, 4.5, 1.12, 0.66], [-3.1, 3.4, 1.34, 0.7], [-3.8, 2.3, 1.5, 0.7], [-4.5, 1.3, 1.62, 0.55], [-5.0, 0.6, 1.66, 0.25]], 9));
  // los botones del abrigo, apoyados en la tela
  for (let i = 0; i < 6; i++) {
    const y = 5.95 - i * 0.44, x = -0.02 + i * 0.006;
    let z = 1.1;
    for (let n = 0, d = 1; n < 60 && d > 0.004; n++) z -= (d = elendBody(x, y, z)) * 0.6;
    if (z > 0.2) add(E, new THREE.SphereGeometry(0.075, 8, 6).scale(1, 1, 0.55), pose(x, y, z + 0.01));
  }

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
