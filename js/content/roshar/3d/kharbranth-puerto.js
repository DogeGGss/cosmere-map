/**
 * El puerto de Kharbranth: muelles, grúas, carga, barcos amarrados, y la gente
 * que trabaja ahí. Todo a escala de una persona, que mide poco más de medio.
 */
import { LITE } from '../../../views/scene3d.js';
import { oct, ngon } from '../../../art/piezas3d.js';
import { rng } from '../../../art/random.js';
import { Kit, kitMaterial } from './llanuras-avios.js';
import { QUAY, ROAD_CUT, STAIRS, roadNear, stairX, terraceAt } from '../kharbranth-plano.js';

const { sin, cos, PI, abs, min, max, floor, hypot, atan2 } = Math;
const TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => ((t = max(0, min(1, t))), t * t * (3 - 2 * t));

/** Dónde están los muelles, y a qué altura queda su piso. */
export const PIERS = [-50, -33, -16, 12, 29, 46];
const DECK = 0.97, CRANES = [-41, -7, 21, 38];
const KHARBRANTH = {
  PIERS, CRANES, STAIRS, stairX, roadNear, terraceAt, seed: 'kh-puerto',
  rada: [[-58, 38, 0.4], [-41.5, 36, 2.8], [-7, 33, 0.9], [2, 39, 3.6], [20.5, 36, 5.6], [38, 37, 2.2], [57, 34, 1]],
};

/* ---------- la gente: miran hacia +x ---------- */

export function harborFolk(THREE, Pieza) {
  const make = (fn) => {
    const k = new Kit(THREE, Pieza);
    fn(k);
    return k.p;
  };
  const turn = (list, n = 7) => new THREE.LatheGeometry(list.map(([a, b]) => new THREE.Vector2(a, b)), n);
  const head = (k, cap) => {
    k.blob('piel', 0.046, 0.012, 0.425, 0, 1, 1.2, 0.92);
    if (cap) k.put('tela', turn([[0.056, 0.435], [0.05, 0.475], [0, 0.492]], 6).translate(-0.004, 0, 0));
    else k.put('pelo', turn([[0.056, 0.42], [0.052, 0.462], [0, 0.488]], 6).translate(-0.01, 0, 0));
  };
  /** Pantalón, camisa y faja; `hands`: adónde llega cada mano. */
  const worker = (k, hands, { sit = false, cap = false } = {}) => {
    for (const s of [-1, 1]) {
      if (sit) k.rod('cuero', [0, 0.2, s * 0.04], [0.15, 0.2, s * 0.06], 0.04, 0.032).rod('cuero', [0.15, 0.2, s * 0.06], [0.16, 0.02, s * 0.06], 0.032, 0.024);
      else k.rod('cuero', [0, 0.225, s * 0.036], [s * 0.03, 0, s * 0.045], 0.042, 0.026).box('pelo', 0.07, 0.025, 0.04, s * 0.03 + 0.012, 0, s * 0.045);
    }
    k.put('tela', turn([[0.07, 0.2], [0.066, 0.25], [0.085, 0.35], [0.03, 0.385]]).scale(0.76, 1, 1)).put('oxido', turn([[0.07, 0.225], [0.072, 0.25]]).scale(0.8, 1, 1.02));
    head(k, cap);
    [-1, 1].forEach((s, i) => {
      const [x, y, z] = hands[i], el = [x * 0.45 - 0.01, lerp(0.35, y, 0.5) - (y > 0.4 ? 0 : 0.03), lerp(s * 0.085, z, 0.5) + s * 0.022];
      k.rod('tela', [0, 0.352, s * 0.078], el, 0.03, 0.024).rod('piel', el, [x, y, z], 0.022, 0.017);
    });
  };
  /** Vestido largo, trenza, y la manga izquierda cerrada sobre la mano; `free`: adónde llega la derecha. */
  const lady = (k, free) => {
    k.put('tela', turn([[0.15, 0], [0.13, 0.08], [0.068, 0.235], [0.078, 0.335], [0.028, 0.388]], 8).scale(0.86, 1, 1)).put('ocre', turn([[0.07, 0.226], [0.072, 0.244]], 8).scale(0.87, 1, 1.02));
    head(k, false);
    k.blob('pelo', 0.034, -0.045, 0.45, 0).rod('pelo', [-0.045, 0.45, 0], [-0.075, 0.27, 0.01], 0.022, 0.01);
    const el = [free[0] * 0.4, 0.285, free[2] * 0.4 + 0.062];
    k.rod('tela', [0, 0.35, 0.075], el, 0.028, 0.026).rod('piel', el, free, 0.018, 0.014);
    k.rod('tela', [0, 0.35, -0.075], [0.045, 0.25, -0.095], 0.03, 0.036).rod('tela', [0.045, 0.25, -0.095], [0.1, 0.17, -0.07], 0.036, 0.046);
  };
  return {
    peon: make((k) => worker(k, [[0.05, 0.2, -0.1], [0.07, 0.21, 0.1]], { cap: true })),
    // con un cajón al hombro
    cargador: make((k) => {
      worker(k, [[0.03, 0.5, -0.12], [0.06, 0.24, 0.1]]);
      k.box('madera', 0.24, 0.15, 0.16, 0, 0.485, -0.115).box('cuero', 0.03, 0.156, 0.166, 0.06, 0.482, -0.115).box('cuero', 0.03, 0.156, 0.166, -0.06, 0.482, -0.115);
    }),
    // con una bolsa a la espalda
    bolsero: make((k) => {
      worker(k, [[0.02, 0.37, -0.07], [0.02, 0.38, 0.07]], { cap: true });
      k.blob('hueso', 0.1, -0.1, 0.39, 0, 0.85, 0.8, 1.25);
    }),
    // vestido largo, con la manga izquierda cerrada sobre la mano
    dama: make((k) => lady(k, [0.09, 0.24, 0.07])),
    // de paseo: saco largo abierto sobre el pantalón, y botas
    senor: make((k) => {
      worker(k, [[0.03, 0.2, -0.105], [0.09, 0.27, 0.06]]);
      k.put('tela', new THREE.CylinderGeometry(0.076, 0.108, 0.17, 8, 1, true, PI * 0.72, PI * 1.56).scale(0.86, 1, 1).translate(-0.004, 0.17, 0));
      k.put('hueso', turn([[0.034, 0.378], [0.046, 0.395]], 6));
    }),
    // de las que llevan sombrilla
    sombrilla: make((k) => {
      lady(k, [0.055, 0.33, 0.075]);
      k.rod('madera', [0.055, 0.3, 0.075], [0.0, 0.66, 0.05], 0.007, 0.007, 4).put('tela', turn([[0.25, 0.575], [0.19, 0.625], [0.09, 0.66], [0, 0.675]], 9).translate(0, 0, 0.05));
      for (let i = 0; i < 9; i++) k.rod('hueso', [cos((i / 9) * TAU) * 0.25, 0.575, sin((i / 9) * TAU) * 0.25 + 0.05], [0, 0.677, 0.05], 0.004, 0.004, 3);
    }),
    // con la canasta de las compras en la cadera
    cesta: make((k) => {
      lady(k, [0.07, 0.24, 0.13]);
      k.pot('madera', [[0.04, 0], [0.075, 0.05], [0.08, 0.062], [0.062, 0.056]], 0.02, 0.19, 0.155, 8);
      for (const [x, z, c] of [[0, 0.14, 'oxido'], [0.045, 0.165, 'hoja'], [-0.005, 0.185, 'ocre']]) k.blob(c, 0.03, x + 0.01, 0.25, z);
    }),
    // un fervoroso: cabeza afeitada, túnica gris y un libro contra el pecho
    ardiente: make((k) => {
      k.put('acero', turn([[0.13, 0], [0.112, 0.08], [0.07, 0.235], [0.082, 0.335], [0.03, 0.385]], 8).scale(0.86, 1, 1)).put('cuero', turn([[0.073, 0.226], [0.076, 0.248]], 8).scale(0.88, 1, 1.02));
      k.blob('piel', 0.049, 0.008, 0.428, 0, 1, 1.18, 0.95).blob('pelo', 0.026, 0.05, 0.398, 0, 0.7, 1.1, 0.8);
      for (const s of [-1, 1]) k.rod('acero', [0, 0.348, s * 0.076], [0.035, 0.265, s * 0.092], 0.03, 0.034, 5).rod('acero', [0.035, 0.265, s * 0.092], [0.085, 0.285, s * 0.03], 0.034, 0.028, 5);
      k.box('oxido', 0.022, 0.095, 0.07, 0.098, 0.255, 0, 0).box('hueso', 0.014, 0.085, 0.072, 0.098, 0.26, 0.003);
    }),
    // el que tira del carrito, con una vara en cada mano
    porteador: make((k) => worker(k, [[-0.02, 0.235, -0.16], [-0.02, 0.235, 0.16]], { cap: true })),
    // la que va sentada en él
    sentada: make((k) => {
      k.rod('tela', [-0.03, 0.225, 0], [0.16, 0.215, 0], 0.076, 0.082, 8).rod('tela', [0.15, 0.235, 0], [0.19, 0.03, 0], 0.08, 0.1, 8).blob('tela', 0.08, 0.158, 0.212, 0, 0.9, 0.8, 1);
      k.put('tela', turn([[0.072, 0.2], [0.066, 0.24], [0.078, 0.335], [0.028, 0.388]], 8).scale(0.86, 1, 1));
      head(k, false);
      k.blob('pelo', 0.034, -0.045, 0.45, 0).rod('piel', [0.02, 0.33, 0.07], [0.1, 0.285, 0.03], 0.02, 0.015).rod('tela', [0.02, 0.33, -0.07], [0.1, 0.285, -0.03], 0.03, 0.036);
    }),
    // sentado en el borde, con la caña
    pescador: make((k) => {
      worker(k, [[0.13, 0.27, -0.04], [0.11, 0.25, 0.05]], { sit: true, cap: true });
      k.rod('madera', [0.04, 0.23, 0.02], [0.75, 0.62, -0.03], 0.011, 0.005, 4).rod('hueso', [0.75, 0.62, -0.03], [0.8, -0.95, -0.03], 0.003, 0.003, 3);
    }),
  };
}

/* ---------- las piezas ---------- */

export function harborKit(THREE, K, { ruined }) {
  const { Pieza, piece } = K, V2 = (a, b) => new THREE.Vector2(a, b);
  /** Un cajón con sus flejes. */
  const crate = (p, x, y, z, s = 0.34, ry = 0) => {
    const q = new Pieza();
    q.box('madera', s, s * 0.8, s);
    for (const k of [-1, 1]) q.box('oscuro', s * 0.1, s * 0.83, s * 1.05, k * s * 0.3, 0, 0);
    return p.absorb(q, x, y, z, ry);
  };
  const STAVES = [[0.1, 0], [0.135, 0.12], [0.135, 0.22], [0.1, 0.34], [0, 0.34]], HOOP = [[0.137, 0.09], [0.146, 0.1], [0.146, 0.13], [0.142, 0.14]];
  const barrel = (p, x, y, z, { lying = false, ry = 0 } = {}) => {
    const q = new Pieza();
    q.lathe('casco', lying ? [[0, 0], ...STAVES] : STAVES, 0, 0, 0, 10);
    for (const up of [0, 0.11]) q.lathe('oscuro', HOOP.map(([a, b]) => [a, b + up]), 0, 0, 0, 10);
    if (lying) for (const list of Object.values(q.parts)) for (const g of list) g.translate(0, -0.17, 0).rotateZ(PI / 2).translate(0, 0.14, 0);
    return p.absorb(q, x, y, z, ry);
  };
  const sack = (p, x, y, z, ry = 0, s = 1) => p.add('vela', new THREE.SphereGeometry(0.17 * s, 8, 6).scale(1.15, 0.62, 0.8).rotateY(ry).translate(x, y + 0.1 * s, z));
  const jar = (p, x, y, z, s = 1) => p.lathe('teja', [[0.05, 0], [0.12, 0.13], [0.125, 0.22], [0.05, 0.32], [0.045, 0.37], [0.065, 0.39], [0, 0.38]].map(([a, b]) => [a * s, b * s]), x, y, z, 9);
  const coil = (p, x, y, z, s = 1) => {
    for (let i = 0; i < 3; i++) p.add('madera', new THREE.TorusGeometry((0.2 - i * 0.012) * s, 0.04 * s, 5, 14).rotateX(PI / 2).translate(x, y + (0.04 + i * 0.068) * s, z));
    return p;
  };
  const basket = (p, x, y, z, fill = 'bronce') => {
    p.lathe('madera', [[0.12, 0], [0.17, 0.15], [0.18, 0.17], [0.15, 0.16]], x, y, z, 10);
    return p.add(fill, new THREE.SphereGeometry(0.15, 8, 4, 0, TAU, 0, PI / 2).scale(1, 0.5, 1).translate(x, y + 0.13, z));
  };
  /** Un pescado: cuerpo y cola. */
  const fish = (p, x, y, z, ry) => p.add('pizarra', new THREE.SphereGeometry(0.09, 7, 5).scale(1.25, 0.32, 0.45).rotateY(ry).translate(x, y + 0.03, z)).add('pizarra', new THREE.ConeGeometry(0.05, 0.08, 4).scale(1, 1, 0.3).rotateX(PI / 2).rotateZ(-PI / 2).rotateY(ry).translate(x + cos(ry) * 0.14, y + 0.03, z - sin(ry) * 0.14));
  const wheel = (p, x, y, z, R, ry = 0) => {
    const q = new Pieza();
    q.add('oscuro', new THREE.TorusGeometry(R, R * 0.1, 5, 16)).add('oscuro', new THREE.CylinderGeometry(R * 0.16, R * 0.16, R * 0.4, 8).rotateX(PI / 2));
    for (let i = 0; i < 4; i++) q.beam('madera', [cos((i / 4) * PI) * R, sin((i / 4) * PI) * R, 0], [-cos((i / 4) * PI) * R, -sin((i / 4) * PI) * R, 0], R * 0.055);
    return p.absorb(q, x, y, z, ry);
  };

  /** Lo que espera en el muelle: cada montón entra en un círculo de radio 1. */
  const CARGO = [
    (p) => { // cajones apilados
      for (const [x, y, z, s, a] of [[-0.55, 0, 0.1, 0.46, 0.1], [-0.05, 0, -0.05, 0.42, -0.08], [0.42, 0, 0.12, 0.38, 0.2], [-0.32, 0.37, 0.03, 0.38, 0.3], [0.05, 0, 0.5, 0.32, 0.5], [0.55, 0, -0.32, 0.34, 0]]) crate(p, x, y, z, s, a);
    },
    (p) => { // barriles, de pie y acostados
      for (const [x, z] of [[-0.62, 0.05], [-0.62, 0.36], [-0.34, 0.2], [-0.36, -0.12]]) barrel(p, x, 0, z);
      for (const [y, z] of [[0, -0.3], [0, 0], [0, 0.3], [0.24, -0.15], [0.24, 0.15]]) barrel(p, 0.35, y, z);
      for (const z of [-0.5, 0.5]) p.box('oscuro', 0.5, 0.09, 0.07, 0.35, 0, z);
    },
    (p) => { // bolsas
      for (const [x, y, z, a] of [[-0.5, 0, 0, 0.2], [-0.15, 0, 0.05, -0.1], [0.2, 0, 0, 0.3], [0.52, 0, 0.1, 0], [-0.3, 0, 0.34, 0.4], [0.1, 0, 0.36, 0], [-0.32, 0.17, 0.08, 0.1], [0.04, 0.17, 0.12, -0.2], [0.36, 0.17, 0.1, 0.2], [-0.12, 0.34, 0.1, 0]]) sack(p, x, y, z, a);
    },
    (p) => { // tinajas entre maderas
      for (let i = 0; i < 4; i++) for (const z of [-0.16, 0.16]) jar(p, -0.48 + i * 0.32, 0.03, z);
      for (const z of [-0.33, 0.33]) p.box('madera', 1.4, 0.07, 0.05, 0, 0.16, z);
      for (const x of [-0.68, 0.68]) for (const z of [-0.33, 0.33]) p.box('madera', 0.07, 0.3, 0.07, x, 0, z);
      jar(p, 0.95, 0, 0.1, 1.15);
    },
    (p) => { // troncos
      for (const x of [-0.6, 0.6]) p.box('oscuro', 0.12, 0.08, 0.95, x, 0, 0);
      for (const [y, z] of [[0.19, -0.33], [0.19, -0.11], [0.19, 0.11], [0.19, 0.33], [0.38, -0.22], [0.38, 0], [0.38, 0.22]]) p.add('casco', new THREE.CylinderGeometry(0.108, 0.108, 1.75 + (z * 7 % 0.2), 9).rotateZ(PI / 2).translate(z * 0.2, y, z));
    },
    (p) => { // redes a secar y canastos de pescado
      for (const x of [-0.75, 0.75]) p.box('oscuro', 0.06, 0.95, 0.06, x, 0, -0.35);
      p.beam('oscuro', [-0.85, 0.92, -0.35], [0.85, 0.92, -0.35], 0.03);
      const at = (u, v) => [lerp(-0.72, 0.72, u), 0.92 - v * 0.72 - sin(u * PI) * 0.09 * (1 - v), -0.35 + v * v * 0.28];
      for (let i = 0; i <= 9; i++) for (let j = 0; j < 3; j++) p.beam('claro', at(i / 9, j / 3), at(i / 9, (j + 1) / 3), 0.008);
      for (let j = 1; j <= 4; j++) for (let i = 0; i < 6; i++) p.beam('claro', at(i / 6, j / 4), at((i + 1) / 6, j / 4), 0.008);
      basket(p, -0.35, 0, 0.35, 'pizarra');
      basket(p, 0.05, 0, 0.42, 'pizarra');
      basket(p, 0.45, 0, 0.3, 'teja');
    },
    (p) => { // cabos y un ancla
      coil(p, -0.4, 0, 0.05, 1.3);
      coil(p, 0.1, 0, 0.32);
      p.beam('oscuro', [0.25, 0.1, -0.25], [0.95, 0.16, -0.1], 0.04).beam('oscuro', [0.8, 0.14, 0.12], [0.94, 0.14, -0.34], 0.03);
      p.add('oscuro', new THREE.TorusGeometry(0.26, 0.045, 6, 12, PI).rotateZ(PI / 2).rotateX(PI / 2).translate(0.44, 0.09, -0.21));
    },
    (p) => { // carretilla cargada
      p.box('madera', 1, 0.07, 0.56, 0, 0.27, 0);
      for (const z of [-0.36, 0.36]) wheel(p, 0.05, 0.23, z, 0.23);
      p.beam('oscuro', [0.05, 0.23, -0.36], [0.05, 0.23, 0.36], 0.03);
      for (const z of [-0.2, 0.2]) p.beam('madera', [0.48, 0.3, z], [0.98, 0.03, z * 0.8], 0.03).beam('oscuro', [-0.42, 0.28, z], [-0.42, 0, z], 0.03);
      crate(p, -0.22, 0.34, 0, 0.4);
      crate(p, 0.22, 0.34, 0.02, 0.32, 0.2);
      sack(p, -0.2, 0.66, 0, 0.3);
    },
    (p) => { // carga tapada con una lona
      const pos = [], N = 10, h = (u, v) => 0.62 * min(1, 2.6 * min(u, 1 - u)) ** 0.5 * min(1, 2.6 * min(v, 1 - v)) ** 0.5 + 0.03 * sin(u * 21 + v * 9);
      const at = (i, j) => [((i / N) - 0.5) * 1.6, max(0.015, h(i / N, j / N)), ((j / N) - 0.5) * 1.05];
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) pos.push(...at(i, j), ...at(i, j + 1), ...at(i + 1, j), ...at(i + 1, j), ...at(i, j + 1), ...at(i + 1, j + 1));
      p.add('vela', new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)));
      for (const x of [-0.35, 0.35]) for (const s of [-1, 1]) p.beam('oscuro', [x, 0.66, 0], [x, 0.6, s * 0.3], 0.014).beam('oscuro', [x, 0.6, s * 0.3], [x, 0.02, s * 0.56], 0.014);
    },
    (p) => { // mesa del pescado
      p.box('madera', 1.4, 0.05, 0.55, 0, 0.27, 0);
      for (const x of [-0.6, 0.6]) for (const z of [-0.2, 0.2]) p.box('oscuro', 0.05, 0.27, 0.05, x, 0, z);
      for (let i = 0; i < 9; i++) fish(p, -0.55 + (i % 5) * 0.25 + (i > 4 ? 0.1 : 0), 0.32, i > 4 ? 0.13 : -0.12, 1.2 + (i % 3) * 0.25);
      basket(p, 0.92, 0, 0.1, 'pizarra');
      barrel(p, -0.9, 0, 0);
    },
  ];

  /** Puestos: toldo del color de cada copia, con su faldón, y tres clases de mercadería. */
  const stall = (kind) => piece((p) => {
    p.box('madera', 1.5, 0.28, 0.42, 0, 0, 0.2).box('oscuro', 1.58, 0.04, 0.5, 0, 0.28, 0.2);
    for (const x of [-0.76, 0.76]) for (const [z, h] of [[-0.5, 1.12], [0.56, 0.92]]) p.box('oscuro', 0.055, h, 0.055, x, 0, z);
    const roof = new THREE.PlaneGeometry(1.8, 1.3, 6, 3).rotateX(-PI / 2 + 0.186), q = roof.attributes.position;
    for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) - 0.05 * cos((q.getX(i) / 0.6) * PI) * 0.5);
    p.add('vela', roof.translate(0, 1.06, 0.03));
    const flap = new THREE.Shape([V2(-0.9, 0.02), V2(-0.9, -0.09)]);
    for (let i = 0; i < 9; i++) flap.lineTo(-0.8 + i * 0.2, -0.17), flap.lineTo(-0.7 + i * 0.2, -0.09);
    flap.lineTo(0.9, 0.02);
    p.add('vela', new THREE.ShapeGeometry(flap).translate(0, 0.93, 0.675));
    if (kind === 0) for (let i = 0; i < 5; i++) { // frutas en cajas
      p.box('madera', 0.26, 0.07, 0.36, -0.6 + i * 0.3, 0.32, 0.2);
      for (let j = 0; j < 7; j++) p.add(['teja', 'bronce', 'casco', 'claro', 'teja'][i], new THREE.IcosahedronGeometry(0.047, 0).translate(-0.67 + i * 0.3 + (j % 3) * 0.07, 0.41 + (j === 6 ? 0.05 : 0), 0.08 + floor(j / 3) * 0.11));
    } else if (kind === 1) { // telas en rollo y colgadas
      for (let i = 0; i < 6; i++) p.add(['vela', 'claro', 'vela', 'teja', 'vela', 'pizarra'][i], new THREE.CylinderGeometry(0.055, 0.055, 0.36, 8).rotateX(PI / 2).translate(-0.6 + i * 0.13, 0.375, 0.2));
      for (let i = 0; i < 3; i++) p.box(['vela', 'claro', 'pizarra'][i], 0.26, 0.06, 0.3, 0.42, 0.32 + i * 0.06, 0.2);
      for (let i = 0; i < 3; i++) p.box(['claro', 'vela', 'teja'][i], 0.36, 0.62, 0.02, -0.46 + i * 0.46, 0.44, -0.5);
      p.beam('oscuro', [-0.76, 1.07, -0.5], [0.76, 1.07, -0.5], 0.018);
    } else { // vasijas
      for (let i = 0; i < 6; i++) jar(p, -0.6 + i * 0.24, 0.32, 0.2 + (i % 2) * 0.1 - 0.05, 0.55 + (i % 3) * 0.14);
      jar(p, -0.95, 0, 0.35, 1.1);
      jar(p, 0.98, 0, 0.2, 0.9);
    }
  });

  /** Un muelle de `l` de largo: pilotes, travesaños, la rampa hasta la ribera y una escalera al agua. Roto: el piso termina antes que los pilotes. */
  const pier = (l) => piece((p) => {
    const planks = Math.round(l / 0.34);
    if (LITE) p.box('madera', 2.6, 0.14, l, 0, DECK - 0.14, l / 2);
    else for (let i = 0; i < planks; i++) p.box('madera', 2.6 + ((i * 7) % 5) * 0.035, 0.09, l / planks - 0.035, ((i * 3) % 4 - 1.5) * 0.012, DECK - 0.09, ((i + 0.5) * l) / planks);
    for (const s of [-1, 1]) p.box('oscuro', 0.16, 0.18, l - 0.1, s * 1.02, DECK - 0.28, l / 2);
    const end = ruined ? l + 9 : l;
    let i = 0;
    for (let z = 1.1; z < end; z += 2.4, i++) {
      if (z < l) p.box('oscuro', 2.7, 0.14, 0.2, 0, DECK - 0.42, z);
      for (const s of [-1, 1]) {
        const high = z < l ? 1.3 : 0.5 + ((i * 5 + s) % 4) * 0.28;
        p.lathe('casco', [[0.14, -2.4], [0.14, high], [0.11, high + 0.04], [0, high + 0.05]], s * 1.4, 0, z, 9);
        if (z < l) p.lathe('claro', [[0.145, 1.06], [0.17, 1.08], [0.17, 1.15], [0.145, 1.17]], s * 1.4, 0, z, 9);
        if (i % 2 && z < l) p.beam('oscuro', [s * 1.32, -0.3, z], [-s * 1.1, DECK - 0.4, z], 0.05);
      }
    }
    // la rampa: el muelle está más abajo que la ribera
    p.along('madera', [[2, DECK + 0.01], [-0.3, 1.63], [-0.85, 1.42], [-0.85, 1.36], [-0.3, 1.5], [2, DECK - 0.06]], -0.95, 0.95);
    for (let k = 0; k < 6; k++) p.box('oscuro', 1.8, 0.035, 0.05, 0, lerp(1.0, 1.6, k / 6) + 0.012, lerp(1.8, -0.2, k / 6));
    if (ruined) return;
    for (const s of [-1, 1]) p.beam('oscuro', [s * 0.2 - 1.1, 1.25, l + 0.05], [s * 0.2 - 1.1, -0.5, l + 0.05], 0.035);
    for (let k = 0; k < 5; k++) p.beam('oscuro', [-1.3, k * 0.24 - 0.1, l + 0.05], [-0.9, k * 0.24 - 0.1, l + 0.05], 0.025);
    // lo que se deja en los bordes, lejos del paso
    for (const [z, s, what] of [[l - 0.7, 1, 0], [l - 1.4, 1, 1], [l - 1, -1, 2], [l * 0.36, -1, 0], [l * 0.36 + 0.36, -1, 1], [l * 0.3, 1, 2], [l - 2.5, 1, 1]]) {
      if (what === 0) crate(p, s * 1.05, DECK, z, 0.32, z);
      else if (what === 1) barrel(p, s * 1.05, DECK, z);
      else coil(p, s * 1, DECK, z, 0.9);
    }
  });

  /** Grúa de rueda: dos hombres caminan adentro y la carga sube. El brazo mira a +z. */
  const crane = () => piece((p) => {
    p.prism('piedra', ngon(1.05, 10), 0, 0.3).prism('claro', ngon(1.15, 10), 0.3, 0.07).prism('madera', ngon(0.85, 10), 0.37, 0.1);
    p.box('madera', 0.26, 3.2, 0.26, 0, 0.47, 0);
    for (const s of [-1, 1]) p.beam('oscuro', [s * 0.6, 0.45, 0], [0, 1.7, 0], 0.055).beam('oscuro', [0, 0.45, s * 0.6], [0, 1.7, 0], 0.055);
    for (const s of [-1, 1]) p.beam('madera', [s * 0.17, 3.25, -1.1], [s * 0.06, 4.15, 3.1], 0.075);
    for (const [y, z] of [[3.36, -0.5], [3.7, 1], [3.97, 2.2]]) p.box('oscuro', 0.36, 0.07, 0.07, 0, y, z);
    p.beam('oscuro', [0, 1.9, 0.1], [0, 3.85, 1.8], 0.07).beam('oscuro', [0, 2.2, -0.1], [0, 3.25, -1], 0.06);
    p.beam('oscuro', [0, 3.66, 0], [0, 4.15, 3.05], 0.016).beam('oscuro', [0, 3.66, 0], [0, 3.28, -1.05], 0.016);
    p.box('piedra', 0.5, 0.42, 0.42, 0, 2.78, -1.1);
    // la rueda
    for (const x of [0.38, 0.86]) {
      p.add('madera', new THREE.TorusGeometry(0.78, 0.045, 5, 22).rotateY(PI / 2).translate(x, 1.42, 0));
      for (let i = 0; i < 4; i++) p.beam('oscuro', [x, 1.42 + sin((i / 4) * PI) * 0.78, cos((i / 4) * PI) * 0.78], [x, 1.42 - sin((i / 4) * PI) * 0.78, -cos((i / 4) * PI) * 0.78], 0.028);
    }
    for (let i = 0; i < 18; i++) p.add('madera', new THREE.BoxGeometry(0.5, 0.03, 0.2).translate(0, 0.78, 0).rotateX((i / 18) * TAU).translate(0.62, 1.42, 0));
    p.add('oscuro', new THREE.CylinderGeometry(0.07, 0.07, 1.2, 8).rotateZ(PI / 2).translate(0.42, 1.42, 0)).box('oscuro', 0.1, 1.05, 0.1, 1.02, 0.37, 0);
    p.beam('oscuro', [0.12, 1.45, 0.1], [0.02, 4.06, 2.95], 0.016);
    // la carga, sobre una tarima
    p.beam('oscuro', [0, 4.1, 3.05], [0, 2.15, 3.05], 0.018).lathe('oscuro', [[0.03, 2.1], [0.07, 2.16], [0.03, 2.24]], 0, 0, 3.05, 6);
    for (const a of [-1, 1]) for (const b of [-1, 1]) p.beam('oscuro', [0, 2.12, 3.05], [a * 0.42, 1.5, 3.05 + b * 0.32], 0.012);
    p.box('madera', 0.95, 0.05, 0.75, 0, 1.45, 3.05);
    crate(p, -0.2, 1.5, 3.05, 0.4, 0.1);
    crate(p, 0.23, 1.5, 3.15, 0.3, 0.3);
    barrel(p, 0.22, 1.5, 2.86);
  });
  /** Barcaza chata, para llevar la carga hasta los barcos grandes. A lo largo de x. */
  const barge = () => piece((p) => {
    p.loft('casco', oct(2.9, 1.1, 0.2), -0.35, oct(3.5, 1.4, 0.25), 0.34, 0, 0, { cap: false }).prism('madera', oct(3.1, 1.2, 0.22), 0.05, 0.05);
    p.rim('oscuro', oct(3.56, 1.46, 0.26), oct(3.36, 1.26, 0.22), 0.3, 0.08);
    crate(p, -0.95, 0.1, -0.2, 0.4, 0.1);
    crate(p, -0.95, 0.1, 0.25, 0.34, 0.4);
    barrel(p, 1, 0.1, 0.2);
    barrel(p, 1.15, 0.1, -0.15);
    coil(p, 0.6, 0.1, -0.35, 0.7);
    p.beam('madera', [-1.5, 0.4, 0.45], [1.6, 0.46, 0.52], 0.03);
  });
  /** Bote con sus remos y una red. */
  const dinghy = () => piece((p) => {
    const ring = (w, l) => [[-l, -w * 0.6], [-l * 0.3, -w], [l * 0.35, -w * 0.85], [l, -0.03], [l, 0.03], [l * 0.35, w * 0.85], [-l * 0.3, w], [-l, w * 0.6]].reverse();
    p.loft('casco', ring(0.26, 0.85), -0.2, ring(0.42, 1.12), 0.25, 0, 0, { cap: false }).prism('madera', ring(0.34, 0.99), 0.06, 0.03);
    p.rim('oscuro', ring(0.44, 1.15), ring(0.39, 1.07), 0.22, 0.06);
    for (const x of [-0.45, 0.2]) p.box('madera', 0.18, 0.04, 0.72, x, 0.14, 0);
    for (const s of [-1, 1]) p.beam('madera', [-0.75, 0.31, s * 0.2], [0.75, 0.31, s * 0.26], 0.02).box('madera', 0.26, 0.02, 0.1, 0.85, 0.3, s * 0.26);
    p.add('claro', new THREE.SphereGeometry(0.2, 7, 4, 0, TAU, 0, PI / 2).scale(1.1, 0.7, 1).translate(-0.74, 0.08, 0));
  });
  /** Pesquero de una vela, para la rada. La proa mira a +x. */
  const smack = () => piece((p) => {
    p.absorb(dinghy(), 0, 0.05, 0, 0, [1.9, 1.5, 1.8]);
    p.beam('oscuro', [0.35, 0.1, 0], [0.35, 2.9, 0], 0.045).beam('oscuro', [1.5, 1.05, 0.05], [-1.15, 3.3, 0.05], 0.032);
    const pos = [], N = 7, at = (i, j) => {
      const u = i / N, v = (j / N) * (1 - u), a = [1.5, 1.05], b = [-1.15, 3.3], c = [-1.6, 0.75];
      return [a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v, 0.06 + 0.42 * sin(min(1, u + v) * PI) * sin(min(1, v * 1.4) * PI * 0.8 + 0.2)];
    };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) pos.push(...at(i, j), ...at(i + 1, j), ...at(i, j + 1), ...at(i + 1, j), ...at(i + 1, j + 1), ...at(i, j + 1));
    p.add('vela', new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)));
  });
  /** Planchada: de la borda (0, `rail`) al muelle (`run`, `low`), y para adentro hasta la cubierta. */
  const plank = (rail, deck, run, low) => piece((p) => {
    p.along('madera', [[-0.34, rail + 0.03], [0.34, rail + 0.03], [0.34, rail - 0.03], [-0.34, rail - 0.03]], 0, 0.001);
    const board = (x0, y0, x1, y1) => {
      const l = hypot(x1 - x0, y1 - y0), a = atan2(y1 - y0, x1 - x0);
      p.add('madera', new THREE.BoxGeometry(l + 0.04, 0.05, 0.68).rotateZ(a).translate((x0 + x1) / 2, (y0 + y1) / 2, 0));
      for (let i = 1; i < l / 0.2; i++) p.add('oscuro', new THREE.BoxGeometry(0.035, 0.03, 0.66).rotateZ(a).translate(lerp(x0, x1, (i * 0.2) / l), lerp(y0, y1, (i * 0.2) / l) + 0.035, 0));
    };
    board(0, rail, run, low);
    board(-0.75, deck + 0.03, 0, rail);
  });
  /** Después: la grúa tumbada, con la rueda en el piso. */
  const fallenCrane = () => piece((p) => {
    p.prism('piedra', ngon(1.05, 10), 0, 0.3).prism('claro', ngon(1.15, 10), 0.3, 0.07);
    p.box('oscuro', 0.26, 0.9, 0.26, 0, 0.37, 0).beam('oscuro', [0.1, 1.15, 0], [2.6, 0.12, -0.7], 0.14).beam('madera', [0.9, 0.1, -1.5], [2.9, 0.16, 0.9], 0.075);
    const q = new Pieza();
    wheel(q, 0, 0, 0, 0.78);
    for (const list of Object.values(q.parts)) for (const g of list) g.rotateX(PI / 2 - 0.3);
    p.absorb(q, -1.75, 0.29, 0.15, 0.4);
  });
  /** Un puesto quemado: los palos que quedaron y el mostrador roto. */
  const burntStall = (r) => piece((p) => {
    for (const x of [-0.76, 0.76]) for (const z of [-0.5, 0.56]) if (r() < 0.75) p.beam('oscuro', [x, 0, z], [x + (r() - 0.5) * 0.35, 0.25 + r() * 0.8, z + (r() - 0.5) * 0.3], 0.032);
    p.box('oscuro', 0.5 + r() * 0.8, 0.2, 0.4, (r() - 0.5) * 0.5, 0, 0.2);
    for (let i = 0; i < 4; i++) p.box(i % 2 ? 'oscuro' : 'madera', 0.6 + r() * 0.8, 0.035, 0.1, (r() - 0.5) * 1.3, 0.004 + i * 0.036, (r() - 0.5) * 1.1, r() * PI);
    if (r() < 0.6) jar(p, (r() - 0.5) * 1.6, 0, 0.85, 0.9);
  });
  /** Carga desparramada: cajones rotos, tablas y toneles. */
  const wreckage = (r) => piece((p) => {
    const k = r();
    if (k < 0.4) barrel(p, 0, 0, 0.1, { lying: true, ry: r() * 3 });
    if (k > 0.3) crate(p, 0.45, 0, -0.25, 0.3 + r() * 0.14, r());
    if (k > 0.7) crate(p, -0.45, 0, 0.35, 0.36, r());
    for (let i = 0; i < 5; i++) p.box(i % 2 ? 'oscuro' : 'madera', 0.4 + r() * 0.5, 0.03, 0.09, (r() - 0.5) * 1.5, 0.004 + i * 0.031, (r() - 0.5) * 1.3, r() * PI);
  });
  return { CARGO, stall, pier, crane, barge, dinghy, smack, plank, fallenCrane, burntStall, wreckage, barrel };
}

/** El material de la gente que camina: las piernas dan pasos y los vestidos se mecen. */
export function walkMaterial(THREE, still, time) {
  const mat = kitMaterial(THREE), base = mat.onBeforeCompile;
  mat.map.dispose();
  mat.map = still.map;
  mat.name = 'paso';
  mat.onBeforeCompile = (s) => {
    base(s);
    s.uniforms.uT = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float low = clamp((0.22 - position.y) / 0.22, 0.0, 1.0), leg = clamp(position.z * 26.0, -1.0, 1.0), go = uT * 8.0 + float(gl_InstanceID) * 1.9;
      transformed.x += low * leg * sin(go) * 0.075;
      transformed.y += low * max(0.0, leg * cos(go)) * 0.03;`);
  };
  mat.customProgramCacheKey = () => 'kh-paso';
  return mat;
}

/* ---------- las anguilas del cielo ---------- */

/**
 * Como morenas con aletas largas y bolsas de aire debajo; miden poco más que una
 * persona. Planean en ronda sobre la bahía y cada tanto se tiran a pescar.
 */
function skyeels(THREE, root, time) {
  const n = LITE ? 16 : 30, pos = [], col = [], len = 2.6, hue = (h) => new THREE.Color(h).toArray();
  const back = hue('#4f7f86'), belly = hue('#d6dcc0'), fin = hue('#e08a5a'), dark = hue('#12100f');
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const wide = (u) => 0.062 * min(1, 0.45 + u * 9) * (1 - u) ** 0.45 + 0.004, X = (u) => (0.5 - u) * len;
  const tri = (list, tones) => list.forEach((p, i) => (pos.push(...p), col.push(...tones[i])));
  const quad = (a, b, c, d, A, B, C, D) => (tri([a, b, c], [A, B, C]), tri([b, d, c], [B, D, C]));
  // el cuerpo, redondo, de lomo oscuro y panza clara
  const ring = (u, k) => [X(u), sin((k / 7) * TAU) * wide(u) * 1.15, cos((k / 7) * TAU) * wide(u)], tone = (k) => mix(belly, back, min(1, max(0, sin((k / 7) * TAU) * 1.4 + 0.6)));
  for (let i = 0; i < n; i++) for (let k = 0; k < 7; k++) quad(ring(i / n, k), ring((i + 1) / n, k), ring(i / n, k + 1), ring((i + 1) / n, k + 1), tone(k), tone(k), tone(k + 1), tone(k + 1));
  for (let k = 0; k < 7; k++) tri([[X(0) + 0.05, -0.012, 0], ring(0, k), ring(0, k + 1)], [back, tone(k), tone(k + 1)]);
  for (const s of [-1, 1]) {
    // las aletas largas, como cintas onduladas, y dos más anchas detrás de la cabeza
    const rim = (u) => wide(u) + 0.12 * sin(min(1, max(0, u - 0.13) * 1.16) * PI) ** 0.5 * (1 + 0.28 * sin(u * 46)), q = 0.13;
    for (let i = 0; i < n * 2; i++) {
      const a = q + (i / n / 2) * (1 - q), b = q + ((i + 1) / n / 2) * (1 - q), at = (u, w) => [X(u), 0.012 * sin(u * 46), s * w];
      quad(at(a, wide(a) * 0.8), at(b, wide(b) * 0.8), at(a, rim(a)), at(b, rim(b)), back, back, fin, fin);
    }
    quad([X(0.06), 0, s * 0.05], [X(0.15), 0, s * 0.05], [X(0.12), 0.05, s * 0.36], [X(0.21), 0.03, s * 0.3], back, back, fin, fin);
    // las bolsas de aire, debajo de las aletas
    const bag = (i, k) => { const a = (i / 4) * PI, b = (k / 6) * TAU; return [X(0.17) - cos(a) * 0.15, -0.05 + sin(a) * sin(b) * 0.05, s * (0.085 + sin(a) * cos(b) * 0.05)]; };
    for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) quad(bag(i, k), bag(i + 1, k), bag(i, k + 1), bag(i + 1, k + 1), belly, belly, belly, belly);
    tri([[X(0.012), 0.035, s * 0.052], [X(0.028), 0.052, s * 0.05], [X(0.034), 0.03, s * 0.064]], [dark, dark, dark]);
  }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float eel = (1.3 - position.x) / 2.6;
      transformed.y += sin(eel * 7.5 - uT * 3.4 + float(gl_InstanceID) * 1.7) * 0.2 * eel;
      transformed.z += sin(eel * 5.0 - uT * 2.6 + float(gl_InstanceID)) * 0.24 * eel;`);
  };
  mat.customProgramCacheKey = () => 'kh-anguilas';
  // centro de la ronda, altura, radio, sentido y desfase
  const list = [[-27, 8, 37, 4.5, 1, 0], [-27, 9.2, 37, 5.6, 1, 0.5], [-26, 7.4, 38, 3.8, 1, 2.9], [10, 8.6, 38, 5, -1, 1], [11, 10, 39, 6.2, -1, 1.7], [10, 7.6, 37, 4.1, -1, 4], [34, 9, 40, 5.4, 1, 3], [35, 8, 40, 4.4, 1, 5]];
  const eels = new THREE.InstancedMesh(geo, mat, list.length), at = new THREE.Object3D();
  eels.frustumCulled = false;
  root.add(eels);
  return (t) => {
    list.forEach(([x, y, z, R, way, from], i) => {
      const a = from + (way * t * 1.1) / R, u = min(1, max(0, (((t * 0.045 + i * 0.37) % 1) - 0.86) / 0.14)); // u: la zambullida, de 0 a 1
      const high = y + sin(t * 0.33 + from) * 0.7;
      at.position.set(x + cos(a) * R, high + (0.16 - high) * sin(u * PI) ** 2, z + sin(a) * R * 0.75);
      at.rotation.set(way * -0.35, atan2(-cos(a) * 0.75 * way, -sin(a) * way), -1.15 * sin(u * TAU), 'YXZ');
      at.scale.setScalar(0.25 + (i % 3) * 0.03);
      at.updateMatrix();
      eels.setMatrixAt(i, at.matrix);
    });
    eels.instanceMatrix.needsUpdate = true;
  };
}

/* ---------- todo en su lugar ---------- */

/**
 * @param K las piezas de la ciudad; `fixed`, lo que va fundido en una sola malla;
 *   `walkers`, las mallas que se mueven (no se funden ni dan sombra).
 *   `plan`: para otra ciudad, sus muelles, sus grúas y por dónde pasan sus caminos (la ribera va siempre en z = 7).
 * @returns `busy(x, z)`: si un punto del muelle está ocupado; `crew`: gente quieta, por clase; `update(t)`.
 */
export function buildHarbor(THREE, { K, H, root, fixed, walkers, time, ruined, tint, paint, sails, dress, plan = {} }) {
  const { PIERS, CRANES, STAIRS, stairX, roadNear, terraceAt, seed, rada } = { ...KHARBRANTH, ...plan };
  const { spread, mats } = K, r = rng(seed), front = QUAY.front;
  const pick = (list) => list[floor(r() * list.length)], taken = [];
  const busy = (x, z, gap = 0.3) => taken.some(([a, b, q]) => hypot(a - x, b - z) < q + gap);
  const folk = { ...harborFolk(THREE, K.Pieza), robed: K.robed() }, crew = Object.fromEntries(Object.keys(folk).map((k) => [k, []]));
  const stand = (kind, x, y, z, ry = r() * TAU) => crew[kind].push({ x, y, z, ry, s: 1.12 + r() * 0.2, tint: dress() });

  mats.paso = walkMaterial(THREE, mats.avios, time);
  PIERS.forEach((x, i) => fixed.absorb(H.pier(ruined ? 4 + (i % 3) * 3.4 : 15 + (i % 3) * 5), x, 0, front - 0.2));
  // la boca de los depósitos, en arcos, bajo la ribera
  for (let x = -62; x <= 62; x += 3.6) if (PIERS.every((p) => abs(p - x) > 1.9)) fixed.arch(x, -0.9, front + 0.01, 0, 1.7, 1.85, { fill: 'hueco', mullion: false, border: 0.2 });
  for (let x = -66; x < 67; x += 2.2) fixed.box('claro', 2.17, 0.15 + r() * 0.025, 0.47 + r() * 0.05, x + 0.017, QUAY.y - 0.06, front - 0.193); // el coronamiento, piedra por piedra
  const bollards = [];
  for (let x = -60.2; x <= 62; x += 3.6) if (PIERS.every((p) => abs(p - x) > 1.3)) bollards.push(x);
  for (const x of bollards) fixed.lathe('oscuro', [[0.12, 0], [0.08, 0.18], [0.14, 0.23], [0.14, 0.29], [0, 0.32]], x, QUAY.y + 0.1, front - 0.22, 9);

  /** Una soga floja entre dos puntos. */
  const rope = (a, b, sag = 0.4, w = 0.022) => {
    const at = (u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sin(u * PI) * sag, lerp(a[2], b[2], u)];
    for (let i = 0; i < 6; i++) fixed.beam('claro', at(i / 6), at((i + 1) / 6), w);
  };

  if (ruined) {
    // dos barcos hundidos contra los muelles: asoman un costado y los palos
    const lost = K.ship({ masts: 2, furled: true, wreck: true });
    for (const [x, y, z, a, b, c] of [[-41.5, -0.75, 15, 0.5, 1.9, 0.12], [20.5, -1, 17, -0.62, 1.2, -0.16], [37.6, -1.5, 15, -0.3, 1.5, 0.36]]) {
      const g = new THREE.Group();
      spread(g, lost, [{ x: 0, z: 0, tint: new THREE.Color('#6a5f58') }]);
      g.position.set(x, y, z);
      g.rotation.set(a, b, c, 'YXZ');
      root.add(g);
    }
    // en la ribera, lo que quedó de los puestos, las grúas y la carga
    for (const x of CRANES) fixed.absorb(H.fallenCrane(), x, QUAY.y, front - 1.9, (r() - 0.5) * 0.7);
    const free = (x, z) => roadNear(x, z).d > ROAD_CUT + 1 && STAIRS.every((_, i) => abs(stairX(i, 1) - x) > 1.9) && CRANES.every((c) => abs(c - x) > 3);
    for (let x = -59; x < 60; x += 2.6 + r() * 2.4) if (free(x, 1.3)) fixed.absorb(H.burntStall(r), x, QUAY.y, 1.1 + r() * 0.6, (r() - 0.5) * 0.5);
    for (let x = -60; x < 61; x += 1.5 + r() * 2.6) if (free(x, 4.4) && PIERS.every((p) => abs(p - x) > 1.6)) fixed.absorb(H.wreckage(r), x, QUAY.y, 3.6 + r() * 1.7, r() * TAU);
    const mounds = [[], []];
    for (let x = -57; x < 58; x += 5 + r() * 6) if (free(x, 0) && free(x + 1, 0) && terraceAt(x, -0.4) === 0) mounds[floor(r() * 2)].push({ x, y: QUAY.y, z: 0.1, ry: r() * TAU, s: 0.6 + r() * 0.35, tint: new THREE.Color('#7a6a5e') });
    mounds.forEach((list, i) => list.length && spread(root, K.heap(i), list));
    // tablas, toneles y vergas a la deriva
    for (let i = 0; i < 46; i++) {
      const x = -58 + r() * 116, z = front + 1.2 + r() * 22, a = r() * TAU;
      if (i % 4) fixed.box('madera', 0.7 + r() * 1.5, 0.07, 0.16 + r() * 0.12, x, -0.01, z, a);
      else H.barrel(fixed, x, -0.15, z, { lying: true, ry: a });
    }
    return { busy, crew, folk, update: () => {} };
  }

  /* los barcos amarrados: planchada, sogas y gente a bordo */
  const docked = [], routes = [];
  PIERS.forEach((px, i) => [1, -1].forEach((s, side) => {
    if ((i * 5 + side * 3) % 7 === 2) return;
    const l = 15 + (i % 3) * 5, S = 0.94 + r() * 0.18, z = front + l * (side ? 0.62 : 0.58), x = px + s * 3.1, rail = 1.05 * S + 0.05, deck = 0.82 * S;
    docked.push({ kind: (i + side) % 3 ? 0 : 1, x, z, ry: PI / 2, s: S, tint: tint(sails[(i + side * 3) % sails.length], 0.05) });
    const edge = x - s * 1.27 * S, run = abs(edge - (px + s * 1.1));
    fixed.absorb(H.plank(rail, deck, run, DECK + 0.03), edge, 0, z, s > 0 ? PI : 0);
    // proa y popa, atadas a los pilotes
    const pile = (d) => front - 0.2 + 1.1 + 2.4 * max(1, Math.round((z + d - front - 0.9) / 2.4));
    rope([px + s * 1.4, 1.12, min(pile(4.6), front - 0.2 + 1.1 + 2.4 * floor((l - 1.2) / 2.4))], [x - s * 0.9 * S, 2.05 * S, z + 4.14 * S], 0.18);
    rope([px + s * 1.4, 1.12, pile(-5)], [x - s * 0.62 * S, 1.36 * S, z - 4.18 * S], 0.18);
    for (const [u, v] of [[1.15, -0.5], [2.36, -0.08], [-1.8, 0.15]]) if (r() < 0.75) stand('peon', x + v * S * s, (0.82 + 0.5 * (u / 4.6) ** 2) * S + 0.02, z - u * S);
    if (r() < 0.7) stand('robed', x + (r() - 0.5) * 0.9, 2.28 * S, z + 3.55 * S);
    routes.push({ px, s, z, x, rail, deck, edge });
  }));
  [K.ship({ masts: 2, furled: true }), K.ship({ masts: 3, furled: true })].forEach((h, k) => spread(root, h, docked.filter((d) => d.kind === k)));

  /* la ribera: lo que ocupa lugar se anota, y la gente lo esquiva */
  const quayFree = (x, z, q) => terraceAt(x, z - q) === 0 && [-q, 0, q].every((d) => roadNear(x + d, z).d > ROAD_CUT + 0.9 && roadNear(x + d, z - q).d > ROAD_CUT + 0.4) && STAIRS.every((_, i) => abs(stairX(i, 1) - x) > q + 0.8 || z - q > 2.4) && !busy(x, z, q);
  for (const x of CRANES) {
    fixed.absorb(H.crane(), x, QUAY.y, front - 1.55);
    taken.push([x, front - 1.55, 1.35]);
    fixed.absorb(H.barge(), x, 0, front + 1.55, 0);
    stand('peon', x - 0.35, 0.12, front + 1.45, -PI / 2);
    stand('peon', x + 0.62, QUAY.y + 0.72, front - 1.55, PI / 2);
    stand('peon', x - 1.35, QUAY.y + 0.01, front - 0.95, -PI / 2 - 0.4);
  }
  const heaps = H.CARGO.map(() => []);
  let last = -1;
  const drop = (x, z, ry) => {
    if (!quayFree(x, z, 1)) return false;
    let k = floor(r() * heaps.length);
    if (k === last) k = (k + 1) % heaps.length;
    heaps[(last = k)].push({ x, y: QUAY.y, z, ry, tint: tint(pick(paint), 0.2).lerp(new THREE.Color('#d8c8a4'), 0.55) });
    taken.push([x, z, 1.02]);
    return true;
  };
  for (const { px, s } of routes) drop(px + s * 2.35, 3.7, (r() - 0.5) * 0.5); // adonde llevan lo que bajan
  for (let x = -60; x < 61; x += 1.1 + r() * 1.5) if (PIERS.every((p) => abs(p - x) > 2.3)) drop(x, front - 1.75, (r() - 0.5) * 0.6);
  H.CARGO.forEach((fn, i) => heaps[i].length && spread(root, K.piece(fn), heaps[i]));

  const stalls = [[], [], []];
  for (let x = -58; x < 60; x += 2.2 + r() * 1.7) {
    const z = 0.9 + r() * 0.5;
    if (!quayFree(x, z, 0.95)) continue;
    stalls[floor(r() * 3)].push({ x, y: QUAY.y, z, ry: (r() - 0.5) * 0.16, tint: tint(pick(paint), 0.2) });
    taken.push([x, z, 0.98]);
    stand(r() < 0.5 ? 'dama' : 'robed', x + (r() - 0.5) * 0.6, QUAY.y + 0.01, z - 0.22, -PI / 2); // quien atiende, del otro lado
    for (let i = 0; i < 2; i++) if (r() < 0.6) stand(pick(['dama', 'cesta', 'senor', 'peon']), x - 0.4 + i * 0.8, QUAY.y + 0.01, z + 1.02, PI / 2 + (r() - 0.5));
  }
  stalls.forEach((list, i) => list.length && spread(root, H.stall(i), list));
  spread(root, K.lantern(), bollards.filter((_, i) => i % 3 === 1).map((x) => ({ x: x + 1.8, y: QUAY.y, z: front - 0.62 })).filter((o) => !busy(o.x, o.z, 0.15) && PIERS.every((p) => abs(p - o.x) > 1.6)));

  // los que van y vienen por la ribera, y los que pescan en la punta de los muelles
  for (let i = 0; i < (LITE ? 110 : 260); i++) {
    const x = (r() * 2 - 1) * 60, z = -0.6 + r() * 6.6;
    if (terraceAt(x, z - 0.5) || busy(x, z, 0.24) || roadNear(x, z).d < ROAD_CUT + 0.4 || PIERS.some((p) => abs(p - x) < 1.5 && z > 2.2) || STAIRS.some((_, k) => abs(stairX(k, 1) - x) < 1.1 && z < 2.6)) continue;
    stand(pick(['robed', 'senor', 'senor', 'dama', 'dama', 'cesta', 'cesta', 'sombrilla', 'peon', 'ardiente']), x, QUAY.y + 0.01, z);
    taken.push([x, z, 0.12]);
  }
  PIERS.forEach((px, i) => {
    const l = 15 + (i % 3) * 5;
    stand('pescador', px + 0.1, DECK - 0.2, front - 0.2 + l - 0.08, -PI / 2);
    if (i % 2) stand('pescador', px + 0.62, DECK - 0.2, front - 0.2 + l - 0.08, -PI / 2 + 0.2);
    stand('peon', px, DECK + 0.01, front + l * 0.42);
    stand(i % 2 ? 'robed' : 'dama', px - 0.55, DECK + 0.01, front + l * 0.8);
  });

  /* botes contra la ribera y pesqueros en la rada */
  const boats = [];
  for (const x of bollards) if (PIERS.every((p) => abs(p - x) > 5.4 || abs(p - x) < 0) && CRANES.every((c) => abs(c - x) > 3.6) && r() < 0.8) {
    boats.push({ x: x + 0.3, y: 0.04, z: front + 0.75, ry: (r() < 0.5 ? 0 : PI) + (r() - 0.5) * 0.12, s: 0.95 + r() * 0.15 });
    rope([x, QUAY.y + 0.3, front - 0.1], [x + 0.9, 0.3, front + 0.62], 0.05, 0.013);
  }
  spread(root, H.dinghy(), boats);

  const smack = [...H.smack().instances(mats, rada.map(([x, z, ry], i) => ({ x, y: 0, z, ry, tint: tint(sails[(i * 2 + 1) % sails.length], 0.1) }))).children];
  for (const m of smack) {
    if (m.material.name !== 'vela') m.instanceColor = null;
    m.frustumCulled = false;
    walkers.push(m);
  }
  const hands = new THREE.Object3D();

  /* los cargadores: del barco a la ribera con el bulto, y de vuelta con las manos vacías */
  const gang = [], per = LITE ? 2 : 5;
  for (const { px, s, z, x, rail, deck, edge } of routes) {
    const lane = px + s * 0.5, path = [[x - s * 0.62, deck + 0.05, z], [edge, rail + 0.05, z], [px + s * 1.05, DECK + 0.07, z], [lane, DECK + 0.02, z - 0.7], [lane, DECK + 0.03, front + 1.8], [lane, 1.66, front - 0.5], [lane, QUAY.y + 0.03, front - 1.1], [px + s * 1.05, QUAY.y + 0.02, 3.8]];
    const far = [0];
    for (let i = 1; i < path.length; i++) far.push(far[i - 1] + hypot(...path[i].map((v, k) => v - path[i - 1][k])));
    for (let i = 0; i < per; i++) gang.push({ path, far, L: far.at(-1), from: ((i + r() * 0.5) / per) * far.at(-1) * 2, v: 0.72, s: 1.18 + r() * 0.14, step: r() * 6, sack: i % 2, tint: dress() });
  }
  const loads = [folk.cargador, folk.bolsero, folk.peon].map((p) => p.instances(mats, gang.map((g) => ({ x: 0, z: 0, tint: g.tint }))).children[0]);
  for (const m of loads) {
    m.material = mats.paso;
    m.frustumCulled = false;
    walkers.push(m);
  }
  const eels = skyeels(THREE, root, time);
  const update = (t) => {
    gang.forEach((g, i) => {
      const u = (g.from + t * g.v) % (2 * g.L), d = g.L - abs(u - g.L), out = u < g.L;
      let j = 0;
      while (j < g.far.length - 2 && g.far[j + 1] < d) j++;
      const f = (d - g.far[j]) / (g.far[j + 1] - g.far[j]), a = g.path[j], b = g.path[j + 1];
      // en cada punta dan la vuelta de a poco, y cambian de mano
      const w = u < 0.3 ? 0.5 - ease(u / 0.3) * 0.5 : u > 2 * g.L - 0.3 ? 1 - ease((u - 2 * g.L + 0.3) / 0.3) * 0.5 : ease((u - g.L + 0.3) / 0.6);
      // el rumbo se ablanda en las esquinas
      const dir = (k) => atan2(-(g.path[k + 1][2] - g.path[k][2]), g.path[k + 1][0] - g.path[k][0]);
      let ry = dir(j);
      const near = 0.35, turn = (k, m) => { let q = dir(k) - ry; q -= Math.round(q / TAU) * TAU; ry += q * m; };
      if (g.far[j + 1] - d < near && j < g.path.length - 2) turn(j + 1, 0.5 - (g.far[j + 1] - d) / near / 2);
      else if (d - g.far[j] < near && j > 0) turn(j - 1, 0.5 - (d - g.far[j]) / near / 2);
      const side = 0.17 * cos(w * PI), dx = cos(ry), dz = -sin(ry);
      hands.position.set(lerp(a[0], b[0], f) - dz * side, lerp(a[1], b[1], f) + abs(sin(t * 5 + g.step)) * 0.025, lerp(a[2], b[2], f) + dx * side);
      hands.rotation.set(0, ry + w * PI, 0);
      const kind = out ? g.sack : 2;
      loads.forEach((m, k) => {
        hands.scale.setScalar(k === kind ? g.s : 0.0001);
        hands.updateMatrix();
        m.setMatrixAt(i, hands.matrix);
      });
    });
    for (const m of loads) m.instanceMatrix.needsUpdate = true;
    rada.forEach(([x, z, ry], i) => {
      hands.position.set(x, -0.02 + sin(t * 0.9 + i * 2) * 0.05, z);
      hands.rotation.set(sin(t * 0.7 + i) * 0.05, ry + sin(t * 0.13 + i) * 0.12, sin(t * 0.8 + i * 3) * 0.03);
      hands.scale.setScalar(1);
      hands.updateMatrix();
      for (const m of smack) m.setMatrixAt(i, hands.matrix);
    });
    for (const m of smack) m.instanceMatrix.needsUpdate = true;
    eels(t);
  };
  update(0);
  return { busy, crew, folk, update };
}
