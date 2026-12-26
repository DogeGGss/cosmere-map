/**
 * Lo chico de las Llanuras Quebradas: la gente, las armas, los cueros, los
 * fogones, las vasijas. Todo usa un solo material, pintado en una lámina de
 * dieciséis muestras (tela, cuero, madera, piel veteada…): así un pueblo
 * entero con sus cosas se dibuja de un solo trazo.
 */
import { canvasTexture } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';
import { sheet } from './llanuras-abismoide.js';

const { sin, cos, PI, floor } = Math;
const TAU = PI * 2;

/** Las muestras de la lámina, en filas de cuatro. `tela` toma el color de cada copia. */
const SAMPLES = {
  tela: ['#ffffff', '#d8d2c6'], cuero: ['#8a6242', '#5f4029'], ocre: ['#c08a45', '#94632c'], oxido: ['#93402c', '#672819'],
  negra: ['#1c1518', '#8e2420'], blanca: ['#d9cdbf', '#a2332a'], concha: ['#5e3026', '#a37652'], hueso: ['#d9cba9', '#b39f78'],
  madera: ['#7b5735', '#543a22'], acero: ['#8f979c', '#c6cdd0'], piel: ['#a9764f', '#8f5f3e'], pelo: ['#17120f', '#2c2320'],
  piedra: ['#8d7c66', '#6b5d4c'], barro: ['#a5603c', '#7c4329'], hoja: ['#7f8b45', '#5c6a30'], brasa: ['#1a1310', '#3a2a22'],
};
const NAMES = Object.keys(SAMPLES);

export function kitMaterial(THREE) {
  const map = canvasTexture(THREE, 256, 256, (g) => {
    const r = rng('avios');
    NAMES.forEach((name, i) => {
      const x = (i % 4) * 64, y = floor(i / 4) * 64, [base, vein] = SAMPLES[name];
      g.save();
      g.beginPath();
      g.rect(x, y, 64, 64);
      g.clip();
      g.fillStyle = base;
      g.fillRect(x, y, 64, 64);
      g.strokeStyle = g.fillStyle = vein;
      if (name === 'negra' || name === 'blanca') {
        // piel veteada: remolinos rojos sobre negro o sobre blanco
        for (let k = 0; k < 9; k++) {
          g.lineWidth = 2 + r() * 5;
          g.beginPath();
          const a = y + r() * 64;
          g.moveTo(x, a);
          g.bezierCurveTo(x + 20, a + (r() - 0.5) * 70, x + 44, a + (r() - 0.5) * 70, x + 64, a + (r() - 0.5) * 20);
          g.stroke();
        }
      } else {
        for (let k = 0; k < 70; k++) {
          g.globalAlpha = 0.12 + r() * 0.3;
          name === 'tela' || name === 'madera' ? g.fillRect(x + r() * 64, y, 1 + r() * 2, 64) : g.fillRect(x + r() * 60, y + r() * 62, 2 + r() * 12, 1 + r() * 3);
        }
      }
      g.restore();
    });
  });
  map.flipY = false;
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  const mat = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    // el color de cada copia tiñe sólo la tela
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `
      #ifdef USE_COLOR
        if (vMapUv.x < 0.25 && vMapUv.y < 0.25) diffuseColor.rgb *= vColor;
      #endif`);
  };
  mat.customProgramCacheKey = () => 'llanuras-avios';
  return mat;
}

/** Saca los triángulos sin superficie que dejan las puntas de los conos y los perfiles. */
export function lean(THREE, geo) {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position.array, keep = [];
  for (let i = 0; i < p.length; i += 9) {
    const [ax, ay, az, bx, by, bz] = [3, 4, 5, 6, 7, 8].map((q) => p[i + q] - p[i + (q % 3)]);
    if (Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) > 1e-7) keep.push(i / 9);
  }
  const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) {
    const a = g.attributes[k];
    if (!a) continue;
    const n = a.itemSize * 3, arr = new Float32Array(keep.length * n);
    keep.forEach((t, i) => arr.set(a.array.subarray(t * n, t * n + n), i * n));
    out.setAttribute(k, new THREE.BufferAttribute(arr, a.itemSize));
  }
  return out;
}

/** Arma cosas chicas con la lámina de muestras; al final, `kit.p` es una Pieza con el material `avios`. */
export class Kit {
  constructor(THREE, Pieza) {
    Object.assign(this, { THREE, p: new Pieza(), n: 0 });
  }

  put(sample, raw, matrix = null) {
    const geo = lean(this.THREE, raw), at = NAMES.indexOf(sample), pos = geo.attributes.position, uv = new Float32Array(pos.count * 2), q = this.n++ * 1.7;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      uv[i * 2] = ((at % 4) + 0.5 + 0.42 * sin(x * 13 + z * 9 + q)) / 4;
      uv[i * 2 + 1] = (floor(at / 4) + 0.5 + 0.42 * sin(y * 15 + z * 4 - x * 3 + q)) / 4;
    }
    geo.setAttribute('uv', new this.THREE.BufferAttribute(uv, 2));
    this.p.add('avios', geo, matrix, { own: true });
    return this;
  }

  rod(sample, a, b, r0, r1 = r0, sides = 4) {
    const T = this.THREE, A = new T.Vector3(...a), B = new T.Vector3(...b), dir = B.clone().sub(A), len = dir.length();
    const geo = new T.CylinderGeometry(r1, r0, len, sides, 1, true).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()));
    return this.put(sample, geo.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2));
  }

  blob(sample, r, x, y, z, sx = 1, sy = 1, sz = 1, detail = 0) {
    return this.put(sample, new this.THREE.IcosahedronGeometry(r, detail).scale(sx, sy, sz).translate(x, y, z));
  }

  box(sample, w, h, d, x, y, z, ry = 0) {
    return this.put(sample, new this.THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y + h / 2, z));
  }

  /** Perfil de revolución `[[radio, altura], …]`. */
  pot(sample, profile, x, y, z, n = 7) {
    return this.put(sample, new this.THREE.LatheGeometry(profile.map(([r, h]) => new this.THREE.Vector2(r, h)), n).translate(x, y, z));
  }

  /** Un paño sostenido por sus cuatro puntas, que se comba `sag` en el medio y ondula `fold` en los bordes. */
  cloth(sample, [a, b, c, d], sag = 0.1, { n = 5, fold = 0.02 } = {}) {
    return this.put(sample, sheet(this.THREE, n, n, (i, j) => {
      const u = i / (n - 1), v = j / (n - 1), at = (k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v;
      const belly = 4 * sag * (u * (1 - u) + v * (1 - v)) * 0.5, wave = fold * sin(u * 11 + v * 3) * (0.3 + v);
      const p = [at(0) + wave * 0.6, at(1) - belly, at(2) + wave];
      return { p, u: 0, v: 0, c: [p[0], p[1] - 1, p[2]] };
    }));
  }
}

/* ---------- la gente: miran hacia +x, con los pies en y = 0 ---------- */

/** Piernas, torso, brazos y cabeza. `hands`: adónde va cada mano. */
function body(k, { skin, shirt, legs, hands, sit = false }) {
  const hip = sit ? 0.07 : 0.2;
  for (const s of [-1, 1]) {
    if (sit) k.rod(legs, [0, hip, s * 0.04], [0.15, 0.06, s * 0.1], 0.04, 0.025, 3);
    else k.rod(legs, [0.0, hip + 0.02, s * 0.035], [s * 0.025, 0, s * 0.05], 0.042, 0.026, 3);
  }
  const up = hip - 0.2;
  k.put(shirt, new k.THREE.CylinderGeometry(0.082, 0.066, 0.18, 5, 1, true).scale(0.72, 1, 1).translate(0, 0.27 + up, 0)).put(shirt, new k.THREE.ConeGeometry(0.082, 0.03, 5, 1, true).scale(0.72, 1, 1).translate(0, 0.375 + up, 0));
  k.blob(skin, 0.046, 0.012, 0.425 + up, 0, 1, 1.2, 0.92);
  for (const s of [-1, 1]) k.rod(shirt === 'tela' ? shirt : skin, [0, 0.35 + up, s * 0.08], [hands[s < 0 ? 0 : 1][0], hands[s < 0 ? 0 : 1][1] + up, hands[s < 0 ? 0 : 1][2]], 0.03, 0.02, 3);
  return up;
}

const HANDS = [[0.05, 0.19, -0.11], [0.05, 0.19, 0.11]], HOLD = [[0.09, 0.24, -0.1], [0.1, 0.27, 0.12]];

export function people(THREE, Pieza) {
  const make = (fn) => {
    const k = new Kit(THREE, Pieza);
    fn(k);
    return k.p;
  };
  /** El caparazón de los oyentes: placas en la cabeza y, los guerreros, en hombros y pecho. */
  const shellOn = (k, up, war) => {
    k.put('concha', new THREE.ConeGeometry(0.056, 0.075, 5, 1, true).rotateZ(0.35).translate(-0.012, 0.485 + up, 0));
    if (!war) return;
    for (const s of [-1, 1]) k.put('concha', new THREE.ConeGeometry(0.055, 0.1, 4, 1, true).rotateX(s * 1.1).translate(0, 0.37 + up, s * 0.105));
    k.put('concha', new THREE.CylinderGeometry(0.088, 0.06, 0.13, 5, 1, true).scale(0.8, 1, 1).translate(0.006, 0.3 + up, 0));
  };
  return {
    /** Alezi con lanza, casco y escudo; el uniforme toma el color de su casa. */
    soldier: make((k) => {
      body(k, { skin: 'piel', shirt: 'tela', legs: 'cuero', hands: HOLD });
      k.put('acero', new THREE.ConeGeometry(0.06, 0.07, 6, 1, true).translate(0.004, 0.475, 0));
      k.rod('madera', [0.1, 0, 0.13], [0.1, 0.78, 0.13], 0.009, 0.009, 3).rod('acero', [0.1, 0.78, 0.13], [0.1, 0.9, 0.13], 0.02, 0.001, 3);
      k.put('tela', new THREE.CircleGeometry(0.095, 6).scale(0.8, 1.25, 1).rotateY(PI / 2).translate(0.12, 0.25, -0.1));
    }),
    /** Gente de los campamentos. */
    camper: make((k) => {
      body(k, { skin: 'piel', shirt: 'tela', legs: 'cuero', hands: HANDS });
      k.put('pelo', new THREE.LatheGeometry([[0.056, 0], [0.05, 0.045], [0, 0.066]].map(([a, b]) => new THREE.Vector2(a, b)), 5).translate(-0.01, 0.42, 0));
    }),
    /** Arquero, con el arco tendido hacia adelante y el carcaj a la espalda. */
    archer: make((k) => {
      body(k, { skin: 'piel', shirt: 'tela', legs: 'cuero', hands: [[0.03, 0.36, -0.13], [0.2, 0.37, 0.05]] });
      k.put('pelo', new THREE.LatheGeometry([[0.056, 0], [0.05, 0.045], [0, 0.066]].map(([a, b]) => new THREE.Vector2(a, b)), 5).translate(-0.01, 0.42, 0));
      k.put('madera', new THREE.TorusGeometry(0.25, 0.01, 3, 8, 1.9).rotateZ(-0.95).translate(-0.04, 0.37, 0.05));
      for (const s of [-1, 1]) k.rod('hueso', [0.105, 0.37 + s * 0.203, 0.05], [0.04, 0.37, 0.0], 0.003, 0.003, 3);
      k.rod('hueso', [0.03, 0.37, 0.0], [0.26, 0.372, 0.05], 0.005, 0.005, 3);
      k.rod('cuero', [-0.07, 0.2, -0.03], [-0.1, 0.42, 0.05], 0.028, 0.032, 5);
    }),
    /** Lo mismo, sentados junto al fogón. */
    seated: make((k) => {
      const up = body(k, { skin: 'piel', shirt: 'tela', legs: 'cuero', hands: [[0.13, 0.24, -0.06], [0.13, 0.24, 0.06]], sit: true });
      k.put('pelo', new THREE.LatheGeometry([[0.056, 0], [0.05, 0.045], [0, 0.066]].map(([a, b]) => new THREE.Vector2(a, b)), 5).translate(-0.01, 0.42 + up, 0));
    }),
    /** De las cuadrillas de puentes: los brazos en alto, cargando. */
    bridgeman: make((k) => {
      body(k, { skin: 'piel', shirt: 'cuero', legs: 'barro', hands: [[0.03, 0.5, -0.09], [0.03, 0.5, 0.09]] });
      k.put('pelo', new THREE.LatheGeometry([[0.056, 0], [0.05, 0.045], [0, 0.066]].map(([a, b]) => new THREE.Vector2(a, b)), 5).translate(-0.01, 0.42, 0));
    }),
    /** Oyentes de piel negra veteada de rojo, de pie. */
    singer: make((k) => {
      const up = body(k, { skin: 'negra', shirt: 'negra', legs: 'negra', hands: HANDS });
      shellOn(k, up, false);
      k.put('tela', new THREE.CylinderGeometry(0.075, 0.1, 0.15, 6, 1, true).scale(0.8, 1, 1).translate(0, 0.17, 0)).rod('tela', [0.05, 0.36, 0.07], [0.02, 0.22, -0.08], 0.022, 0.022, 3);
    }),
    /** Sentados alrededor del fuego. */
    sitter: make((k) => {
      const up = body(k, { skin: 'blanca', shirt: 'blanca', legs: 'tela', hands: [[0.12, 0.26, -0.06], [0.12, 0.25, 0.06]], sit: true });
      shellOn(k, up, false);
      k.put('tela', new THREE.CylinderGeometry(0.07, 0.11, 0.12, 6, 1, true).scale(0.85, 1, 1).translate(0, 0.07, 0));
    }),
    /** En forma de guerra: más caparazón, y un hacha al hombro. */
    warrior: make((k) => {
      const up = body(k, { skin: 'negra', shirt: 'negra', legs: 'negra', hands: HOLD });
      shellOn(k, up, true);
      k.put('tela', new THREE.CylinderGeometry(0.075, 0.095, 0.11, 5, 1, true).scale(0.8, 1, 1).translate(0, 0.18, 0));
      k.rod('madera', [0.12, 0.08, 0.13], [0.02, 0.62, 0.14], 0.011, 0.011, 3);
      k.put('acero', new THREE.CircleGeometry(0.1, 5, -1.1, 2.2).rotateZ(0.18).translate(0.02, 0.56, 0.14));
    }),
  };
}

/* ---------- cosas de un pueblo ---------- */

/** Carpa: dos aguas que se comban entre los palos, el frente abierto y vientos a los costados. */
export function tentPiece(THREE, Pieza) {
  const k = new Kit(THREE, Pieza);
  for (const s of [-1, 1]) {
    k.cloth('tela', [[-0.72, 0.95, 0], [0.72, 0.98, 0], [0.8, 0.02, s * 0.66], [-0.8, 0.02, s * 0.66]], 0.09, { n: 3, fold: 0.02 });
    k.cloth('tela', [[0.72, 0.96, 0], [0.72, 0.96, 0], [0.98, 0.02, s * 0.5], [0.78, 0.02, s * 0.66]], 0, { n: 2, fold: 0 }); // la solapa abierta
    k.rod('madera', [s * 0.74, 0, 0], [s * 0.74, 1.08, 0], 0.022, 0.018, 3);
  }
  const flat = (sample, pts) => k.put(sample, new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)));
  flat('tela', [[-0.72, 0.93, 0], [-0.79, 0, -0.64], [-0.79, 0, 0.64]]);
  flat('brasa', [[0.56, 0.9, 0], [0.56, 0, 0.56], [0.56, 0, -0.56]]);
  return k.p;
}


/** Fogón: ruedo de piedras, leños cruzados y una olla colgada. */
export function hearth(k, pot = true) {
  for (let i = 0; i < 8; i++) k.blob('piedra', 0.07, cos((i / 8) * TAU) * 0.24, 0.03, sin((i / 8) * TAU) * 0.24, 1.2, 0.8, 1);
  for (let i = 0; i < 3; i++) k.rod('brasa', [cos(i * 2.1) * 0.2, 0.03, sin(i * 2.1) * 0.2], [-cos(i * 2.1) * 0.08, 0.13, -sin(i * 2.1) * 0.08], 0.028, 0.02);
  if (!pot) return;
  for (let i = 0; i < 3; i++) k.rod('hueso', [cos(i * 2.1 + 1) * 0.34, 0, sin(i * 2.1 + 1) * 0.34], [-cos(i * 2.1 + 1) * 0.03, 0.62, -sin(i * 2.1 + 1) * 0.03], 0.017, 0.012, 3);
  k.rod('cuero', [0, 0.58, 0], [0, 0.42, 0], 0.006, 0.006, 3).pot('barro', [[0.02, 0], [0.1, 0.05], [0.11, 0.12], [0.075, 0.17], [0.09, 0.19]], 0, 0.26, 0);
}

/** Bastidor con un cuero estirado a secar. */
export function dryingRack(k, sample = 'cuero') {
  for (const s of [-1, 1]) k.rod('madera', [s * 0.36, 0, 0.08], [s * 0.3, 0.68, 0], 0.022, 0.016).rod('madera', [s * 0.36, 0, -0.16], [s * 0.3, 0.66, 0], 0.018, 0.014, 3);
  k.rod('madera', [-0.42, 0.65, 0], [0.42, 0.65, 0], 0.018, 0.018);
  k.cloth(sample, [[-0.27, 0.63, 0.01], [0.27, 0.63, 0.01], [0.2, 0.12, 0.05], [-0.23, 0.15, 0.05]], 0.03, { fold: 0.03 });
}

/** Armero: lanzas y hachas apoyadas en un travesaño. */
export function weaponRack(k) {
  for (const s of [-1, 1]) k.rod('hueso', [s * 0.45, 0, 0], [s * 0.42, 0.5, 0], 0.026, 0.018);
  k.rod('hueso', [-0.48, 0.44, 0], [0.48, 0.44, 0], 0.016, 0.016);
  for (let i = 0; i < 6; i++) {
    const x = -0.34 + i * 0.136, top = 0.72 + (i % 3) * 0.06;
    k.rod('madera', [x, 0, 0.16], [x + 0.02, top, -0.05], 0.015, 0.013, 3);
    if (i % 2) k.put('acero', new k.THREE.CircleGeometry(0.1, 5, -1.1, 2.2).translate(x + 0.02, top - 0.07, -0.04));
    else k.rod('acero', [x + 0.02, top, -0.05], [x + 0.023, top + 0.13, -0.085], 0.024, 0.001);
  }
}

/** Vasijas, fardos y una pila de placas de caparazón. */
export function stores(k, r) {
  const jar = [[0.04, 0], [0.095, 0.06], [0.1, 0.14], [0.05, 0.2], [0.065, 0.23]];
  for (let i = 0; i < 4; i++) k.pot(i % 2 ? 'barro' : 'hueso', jar.map(([a, b]) => [a * (0.8 + r() * 0.5), b * (0.8 + r() * 0.6)]), -0.3 + i * 0.17, 0, (r() - 0.5) * 0.2);
  for (let i = 0; i < 2; i++) k.blob(i ? 'ocre' : 'cuero', 0.13, -0.15 + i * 0.27, 0.08, 0.25 + r() * 0.06, 1.3, 0.75, 0.9);
  for (let i = 0; i < 3; i++) k.put('concha', new k.THREE.ConeGeometry(0.24 - i * 0.03, 0.07, 7).rotateY(i).translate(0.42, 0.03 + i * 0.055, 0.12 + i * 0.02));
}

/** Cantero de rocabrotes: un murete bajo, tierra de crem y las hileras. */
export function rockbudBed(k, r, w = 1.3, d = 0.8) {
  for (const s of [-1, 1]) k.box('piedra', w, 0.09, 0.07, 0, 0, (s * d) / 2).box('piedra', 0.07, 0.09, d, (s * w) / 2, 0, 0);
  k.box('barro', w - 0.06, 0.05, d - 0.06, 0, 0, 0);
  const nx = Math.round(w / 0.24), nz = Math.round(d / 0.24);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    if (r() < 0.12) continue;
    const x = ((i + 0.5) / nx - 0.5) * (w - 0.12) + (r() - 0.5) * 0.04, z = ((j + 0.5) / nz - 0.5) * (d - 0.12) + (r() - 0.5) * 0.04, s = 0.06 + r() * 0.035;
    k.pot(r() < 0.6 ? 'cuero' : 'piedra', [[s * 0.8, 0], [s * 1.05, s * 0.7], [s * 0.5, s * 1.6], [0.001, s * 1.7]], x, 0.04, z, 5);
    if (r() < 0.6) k.put('hoja', new k.THREE.ConeGeometry(s * 1.3, s * 1.5, 4, 1, true).rotateX(PI).rotateY(r() * 3).translate(x, 0.05 + s * 2.1, z));
  }
}

/** Estacas de caparazón clavadas hacia afuera, atadas a un travesaño. */
export function stakes(k, r) {
  for (let i = 0; i < 3; i++) {
    const z = -0.26 + i * 0.26, h = 0.85 + r() * 0.45, tip = [0.62 + r() * 0.2, h, z + (r() - 0.5) * 0.12];
    k.rod('concha', [-0.04, -0.05, z], [0.1, h * 0.42, z], 0.075, 0.062, 5).rod('concha', [0.1, h * 0.42, z], [0.3, h * 0.74, z], 0.062, 0.042, 5).rod('hueso', [0.3, h * 0.74, z], tip, 0.042, 0.003, 5);
  }
  k.rod('madera', [0.14, 0.33, -0.42], [0.14, 0.33, 0.42], 0.024, 0.024);
}
