/**
 * El ferrocarril de Elendel: la vía, las locomotoras y sus coches, los vagones
 * de carga, la estación terminal, las paradas del campo y todo lo que hay al
 * costado (señales, barreras, tanque de agua, cabina del señalero).
 *
 * Mide en metros. Los vehículos miran a +x y apoyan en y = 0, que es la cara
 * de arriba del riel; `RAIL` es a qué altura queda sobre la calle. Lo que se
 * tiñe de a uno (la librea de cada tren) usa `pintura`.
 */
import { LITE, canvasTexture } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';
import { oct } from '../../../art/piezas3d.js';

const TAU = Math.PI * 2;
export const RAIL = 1.25;
/** Medio largo de cada vehículo, con su enganche. */
export const HALF = { engine: 6.45, coach: 5.75, freight: 4 };
/** Las ruedas motrices de la locomotora: dónde van, su radio y cuánto se aparta la biela del centro. */
export const WHEELS = { at: [0.1, 1.8, 3.5], z: 1.02, r: 0.76, crank: 0.36 };
/** Los rieles que no son el principal, en la estación: a qué distancia van. */
export const SIDE = 8.2;

export function railway(THREE, { Pieza, place, mats, lam, lantern, bench }) {
  const DS = THREE.DoubleSide;

  /* ---------- materiales ---------- */

  // un tramo de vía de 4,8 m visto de arriba: piedra partida y ocho durmientes
  const track = canvasTexture(THREE, 512, 256, (g) => {
    const r = rng('la-via');
    g.fillStyle = '#857b6d';
    g.fillRect(0, 0, 512, 256);
    const stones = (n) => {
      for (let i = 0; i < n; i++) {
        const v = 88 + r() * 92, s = 2 + r() * 4, x = r() * 512, y = r() * 256;
        g.fillStyle = `rgb(${v + 6},${v - 2},${v - 14})`;
        g.beginPath();
        g.ellipse(x, y, s, s * (0.55 + r() * 0.4), r() * 3, 0, TAU);
        g.fill();
        g.fillStyle = 'rgba(30,24,20,0.28)';
        g.fillRect(x - s * 0.5, y + s * 0.55, s, 1.5);
      }
    };
    stones(2600);
    for (let i = 0; i < 8; i++) {
      const x = i * 64 + 19, k = 66 + r() * 26;
      g.fillStyle = 'rgba(28,20,14,0.5)';
      g.fillRect(x - 3, 70, 33, 122);
      g.fillStyle = `rgb(${k + 20},${k + 2},${k - 16})`;
      g.fillRect(x, 72, 26, 114);
      for (let j = 0; j < 9; j++) {
        g.fillStyle = `rgba(${r() < 0.5 ? '20,12,8' : '190,160,126'},${0.1 + r() * 0.2})`;
        g.fillRect(x + r() * 24, 72, 1.6, 114);
      }
      for (const y of [92, 164]) { // la placa y los clavos
        g.fillStyle = '#4b413a';
        g.fillRect(x + 3, y - 9, 20, 18);
      }
    }
    // la grasa entre los rieles
    const oil = g.createLinearGradient(0, 96, 0, 160);
    oil.addColorStop(0, 'rgba(30,24,20,0)');
    oil.addColorStop(0.5, 'rgba(30,24,20,0.34)');
    oil.addColorStop(1, 'rgba(30,24,20,0)');
    g.fillStyle = oil;
    g.fillRect(0, 96, 512, 64);
    stones(90);
  }, { repeat: [1, 1] });
  track.anisotropy = 8;
  // vidrio de la nave: se ve a través, entre los perfiles de hierro
  const panes = canvasTexture(THREE, 256, 256, (g) => {
    const r = rng('la-nave');
    g.clearRect(0, 0, 256, 256);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const v = 190 + r() * 60;
      g.fillStyle = `rgba(${v - 20},${v},${v + 4},${0.16 + r() * 0.2})`;
      g.fillRect(i * 64, j * 64, 64, 64);
      g.fillStyle = `rgba(255,255,255,${r() * 0.16})`;
      g.beginPath();
      g.moveTo(i * 64 + 8, j * 64 + 64);
      g.lineTo(i * 64 + 34, j * 64);
      g.lineTo(i * 64 + 48, j * 64);
      g.lineTo(i * 64 + 22, j * 64 + 64);
      g.fill();
    }
    g.fillStyle = 'rgba(52,66,66,0.95)';
    for (let i = 0; i < 4; i++) {
      g.fillRect(i * 64, 0, 5, 256);
      g.fillRect(0, i * 64, 256, 5);
    }
  }, { repeat: [1 / 5, 1 / 5] });
  Object.assign(mats, {
    via: lam({ map: track, side: DS }),
    riel: new THREE.MeshPhongMaterial({ color: '#77736e', specular: '#ffe2b8', shininess: 70, side: DS }),
    nave: lam({ map: panes, side: DS, transparent: true, depthWrite: false }),
    celosia: lam({ color: '#3f5a55' }), // el hierro pintado de la estación
    techo: lam({ color: '#4a4d50' }),
    carbon: lam({ color: '#242225' }),
    blanco2: lam({ color: '#efe7d6' }),
    carmin: lam({ color: '#a5342a' }),
    tierra2: lam({ color: '#a08a66' }),
    bulto: lam({ color: '#8a5f3c' }),
  });

  /* ---------- la vía ---------- */

  /** Estira un perfil `[[hacia el costado, alto, v], …]` a lo largo de `pts` (en unidades de la escena). */
  function sweep(pts, cut, off = 0) {
    const pos = [], uv = [];
    let run = 0, prev = null;
    pts.forEach(([x, z], i) => {
      const [px, pz] = pts[Math.max(0, i - 1)], [nx, nz] = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(nx - px, nz - pz) || 1, ux = (nz - pz) / l, uz = -(nx - px) / l;
      if (i) run += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      const row = cut.map(([o, y, v = 0]) => [x + ux * (off + o), y, z + uz * (off + o), run / 0.48, v]);
      if (prev) for (let j = 0; j < cut.length - 1; j++) for (const v of [prev[j], row[j], prev[j + 1], row[j], row[j + 1], prev[j + 1]]) {
        pos.push(v[0], v[1], v[2]);
        uv.push(v[3], v[4]);
      }
      prev = row;
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    return geo;
  }
  /** El terraplén de piedra con sus durmientes; `drop` lo baja apenas, donde dos vías se juntan. */
  const bed = (pts, drop = 0) => sweep(pts, [[-0.33, -0.05, -0.24], [-0.205, 0.1 - drop, 0.16], [0.205, 0.1 - drop, 0.84], [0.33, -0.05, 1.24]]);
  const HEAD = [[-0.0075, 0.1], [-0.0065, 0.124], [0.0065, 0.124], [0.0075, 0.1]];
  /** Los dos rieles. */
  const steel = (pts, flat = false) => [-0.09, 0.09].map((k) => sweep(pts, flat ? HEAD.slice(1, 3) : HEAD, k));

  /* ---------- la locomotora ---------- */

  const roller = (p, mat, x, y, r, l, n = 16, r2 = r) => p.add(mat, new THREE.CylinderGeometry(r2, r, l, n).rotateZ(-Math.PI / 2), place(x, y, 0));
  const small = (p, x, z, r, rim = 'carmin') => {
    p.add('hierro', new THREE.CylinderGeometry(r, r, 0.14, 12).rotateX(Math.PI / 2), place(x, r, z));
    return p.add(rim, new THREE.TorusGeometry(r * 0.72, r * 0.1, 3, 12), place(x, r, z + Math.sign(z) * 0.08));
  };
  const buffers = (p, x) => {
    const k = Math.sign(x);
    p.box('carmin', 0.2, 0.42, 2.5, x - k * 0.3, 0.72);
    for (const z of [-0.8, 0.8]) p.add('hierro', new THREE.CylinderGeometry(0.2, 0.09, 0.32, 8).rotateZ((-k * Math.PI) / 2), place(x - k * 0.08, 0.93, z));
    return p;
  };
  /** Locomotora a vapor con su ténder. Las ruedas grandes y las bielas van aparte, para que giren. */
  function engine() {
    const p = new Pieza();
    p.box('hierro', 7.6, 0.34, 1.5, 2.1, 0.86).box('hierro', 4, 0.3, 2.1, -4.3, 0.72);
    // la caldera: cuerpo, hogar, aros de bronce, caja de humo con su puerta
    roller(p, 'pintura', 2.25, 2.42, 1.06, 4.7, 20);
    p.box('pintura', 1.9, 1.75, 2.1, 0.15, 1.05);
    roller(p, 'carbon', 5.15, 2.42, 1.1, 1.25, 20);
    roller(p, 'carbon', 5.86, 2.42, 1.02, 0.18, 20, 0.86);
    roller(p, 'hierro', 6.0, 2.42, 0.74, 0.12, 16, 0.5);
    roller(p, 'dorado', 6.1, 2.42, 0.12, 0.16, 8);
    p.beam('dorado', [6.12, 2.42, -0.34], [6.12, 2.42, 0.34], 0.035);
    for (const z of [-0.62, 0.62]) p.box('hierro', 0.06, 0.14, 0.4, 5.98, 2.35, z);
    for (const x of [1.2, 2.45, 3.7, 4.5]) roller(p, 'dorado', x, 2.42, 1.085, 0.08, 20);
    // arriba: chimenea, arenero, domo de vapor, silbato y válvulas
    p.lathe('carbon', [[0.56, 0], [0.36, 0.22], [0.33, 1], [0.36, 1.16]], 5.2, 3.35, 0, 14).lathe('dorado', [[0.36, 1.12], [0.52, 1.26], [0.5, 1.4], [0.36, 1.42]], 5.2, 3.35, 0, 14);
    p.lathe('pintura', [[0.5, 0], [0.42, 0.16], [0.42, 0.48], [0.26, 0.68], [0, 0.72]], 3.95, 3.36, 0, 12);
    p.lathe('dorado', [[0.58, 0], [0.47, 0.14], [0.47, 0.62], [0.3, 0.86], [0, 0.94]], 2.3, 3.34, 0, 14);
    for (const z of [-0.2, 0.2]) p.lathe('dorado', [[0.1, 0], [0.1, 0.42], [0.16, 0.5], [0, 0.62]], 0.75, 3.2, z, 7);
    // pasamanos y cañerías
    for (const z of [-1, 1]) {
      p.beam('dorado', [0.9, 2.86, z * 1.06], [5.7, 2.86, z * 1.06], 0.035);
      for (const x of [1.5, 3.1, 4.7]) p.beam('dorado', [x, 2.7, z * 0.98], [x, 2.86, z * 1.06], 0.03);
      p.beam('hierro', [1.2, 1.78, z * 1.02], [5, 1.62, z * 1.05], 0.06);
      // pasarela, cilindro y su vástago
      p.box('carmin', 6.6, 0.12, 0.5, 2.85, 1.62, z * 1.06).box('hierro', 6.66, 0.07, 0.56, 2.85, 1.73, z * 1.06);
      p.add('pintura', new THREE.CylinderGeometry(0.4, 0.4, 1.15, 12).rotateZ(Math.PI / 2), place(5.15, 0.86, z * 1.08));
      for (const x of [4.54, 5.76]) p.add('dorado', new THREE.CylinderGeometry(0.42, 0.42, 0.07, 12).rotateZ(Math.PI / 2), place(x, 0.86, z * 1.08));
      p.beam('riel', [3.5, 0.86, z * 1.16], [4.55, 0.86, z * 1.16], 0.055);
      for (const x of [4.7, 5.6]) small(p, x, z * 0.92, 0.42);
      p.box('hierro', 0.5, 0.08, 0.36, 5.95, 0.52, z * 1.16).box('hierro', 0.5, 0.08, 0.36, -0.7, 0.42, z * 1.2);
      // guardabarros de cada rueda motriz
      for (const x of WHEELS.at) p.add('pintura', new THREE.TorusGeometry(0.88, 0.07, 3, 10, Math.PI).scale(1, 1, 2.6), place(x, 0.78, z * 1.06));
    }
    // farol, faroles chicos y rastrillo
    p.box('carbon', 0.42, 0.5, 0.52, 5.72, 3.42).add('dorado', new THREE.CylinderGeometry(0.27, 0.27, 0.1, 12).rotateZ(Math.PI / 2), place(5.96, 3.68, 0)).add('luz', new THREE.CircleGeometry(0.22, 12).rotateY(Math.PI / 2), place(6.035, 3.68, 0));
    buffers(p, 6.4);
    for (const z of [-0.85, 0.85]) p.box('luz', 0.12, 0.2, 0.2, 6.2, 1.2, z);
    for (let i = -4; i <= 4; i++) p.beam('carmin', [6.2, 0.74, i * 0.24], [6.2 + 0.62 - Math.abs(i) * 0.07, 0.1, i * 0.27], 0.05);
    // cabina, abierta atrás: ventanas de verdad y techo curvo
    p.box('pintura', 2.1, 1.35, 2.6, -1.5, 0.95).box('pintura', 0.12, 1.25, 2.6, -0.5, 2.3);
    for (const z of [-1.25, 1.25]) {
      for (const x of [-0.52, -1.5, -2.48]) p.box('pintura', 0.16, 1.25, 0.1, x, 2.3, z);
      p.box('dorado', 2.1, 0.06, 0.05, -1.5, 2.26, z * 1.045).box('dorado', 2.1, 0.05, 0.05, -1.5, 1.08, z * 1.045);
      for (const x of [-0.6, -2.4]) p.box('dorado', 0.05, 1.2, 0.05, x, 1.08, z * 1.045);
      p.box('hierro', 0.5, 0.07, 0.34, -2.3, 0.36, z * 0.98).beam('dorado', [-2.62, 0.8, z], [-2.62, 2.2, z], 0.03);
    }
    for (const z of [-0.7, 0.7]) p.add('luz', new THREE.CircleGeometry(0.3, 12).rotateY(Math.PI / 2), place(-0.415, 2.95, z));
    p.box('luz', 0.1, 0.4, 0.7, -0.62, 1.5);
    const vault = Array.from({ length: 9 }, (_, i) => [Math.cos((i / 8) * Math.PI) * 1.5, Math.sin((i / 8) * Math.PI) * 0.5]);
    p.along('techo', [...vault, ...vault.map(([a, b]) => [a * 1.03, b + 0.1]).reverse()], -1.35, 1.35, -1.55, 3.5).box('techo', 0.9, 0.12, 0.8, -1.5, 4.05);
    // ténder
    p.box('pintura', 3.5, 1.55, 2.4, -4.4, 1.0).box('dorado', 3.54, 0.06, 2.44, -4.4, 2.42).box('dorado', 3.54, 0.05, 2.44, -4.4, 1.12);
    for (const z of [-1.18, 1.18]) p.box('pintura', 3.5, 0.34, 0.08, -4.4, 2.55, z);
    p.box('pintura', 0.08, 0.34, 2.4, -6.12, 2.55);
    const r = rng('carbon');
    for (let i = 0; i < 15; i++) p.add('carbon', new THREE.IcosahedronGeometry(0.34 + r() * 0.22, 0), place(-5.6 + r() * 2.5, 2.6 + r() * 0.24, (r() - 0.5) * 1.5, r() * 6));
    for (const z of [-0.92, 0.92]) for (const x of [-5.6, -4.4, -3.2]) small(p, x, z, 0.42);
    p.beam('hierro', [-6.4, 0.9, 0], [-6.1, 0.9, 0], 0.1);
    return p;
  }
  /** Rueda motriz, con sus rayos y el contrapeso; gira alrededor de su centro. */
  function driver() {
    const p = new Pieza(), R = WHEELS.r;
    p.add('riel', new THREE.TorusGeometry(R - 0.05, 0.07, 4, 18).scale(1, 1, 1.5));
    p.add('carmin', new THREE.TorusGeometry(R - 0.14, 0.05, 3, 18));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      p.beam('carmin', [Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0], [Math.cos(a) * (R - 0.12), Math.sin(a) * (R - 0.12), 0], 0.042);
    }
    p.add('carmin', new THREE.CylinderGeometry(0.17, 0.17, 0.2, 10).rotateX(Math.PI / 2));
    p.add('dorado', new THREE.CylinderGeometry(0.08, 0.08, 0.26, 8).rotateX(Math.PI / 2));
    const s = new THREE.Shape(); // el contrapeso, frente al muñón de la biela
    s.absarc(0, 0, R - 0.12, Math.PI - 0.62, Math.PI + 0.62, false);
    return p.add('carmin', new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -0.04));
  }
  /** La biela que une las tres ruedas. */
  function rod() {
    const p = new Pieza().box('riel', 3.4, 0.12, 0.07, 0, -0.06);
    for (const x of [-1.7, 0, 1.7]) p.add('dorado', new THREE.CylinderGeometry(0.13, 0.13, 0.13, 8).rotateX(Math.PI / 2), place(x, 0, 0));
    return p;
  }

  /* ---------- los coches ---------- */

  const bogie = (p, x) => {
    p.box('hierro', 2.3, 0.3, 1.6, x, 0.36);
    for (const dx of [-0.75, 0.75]) for (const z of [-0.9, 0.9]) small(p, x + dx, z, 0.4, 'hierro');
    for (const z of [-1.02, 1.02]) p.box('hierro', 2.4, 0.16, 0.1, x, 0.42, z).box('hierro', 0.5, 0.36, 0.12, x, 0.3, z);
    return p;
  };
  /** Techo curvo con linternón y sus ventiladores. */
  const coachRoof = (p, L, y) => {
    const prof = [[1.5, 0], [1.34, 0.2], [0.95, 0.36], [0.62, 0.42], [-0.62, 0.42], [-0.95, 0.36], [-1.34, 0.2], [-1.5, 0], [-1.5, -0.08], [1.5, -0.08]];
    p.along('techo', prof, -L / 2, L / 2, 0, y);
    p.box('blanco2', L - 1.4, 0.3, 1.1, 0, y + 0.4).box('techo', L - 1.1, 0.08, 1.4, 0, y + 0.7);
    for (const z of [-0.565, 0.565]) p.box('luz', L - 2, 0.16, 0.02, 0, y + 0.48, z);
    for (let i = 0; i < 4; i++) p.lathe('hierro', [[0.12, 0], [0.12, 0.16], [0.2, 0.2], [0, 0.32]], (i / 3 - 0.5) * (L - 3), y + 0.76, 0, 6);
    return p;
  };
  /** Coche de pasajeros; con `kind` 'correo', la mitad es furgón. */
  function coach(kind = 'pasajeros') {
    const p = new Pieza().box('hierro', 11, 0.24, 2.3, 0, 0.72), L = 9.6;
    bogie(p, -3.4);
    bogie(p, 3.4);
    for (const z of [-0.8, 0.8]) p.beam('hierro', [-2.1, 0.72, z], [-1, 0.36, z], 0.05).beam('hierro', [-1, 0.36, z], [1, 0.36, z], 0.05).beam('hierro', [1, 0.36, z], [2.1, 0.72, z], 0.05);
    p.box('hierro', 1.5, 0.4, 0.7, 0, 0.34, 0.5);
    p.box('pintura', L, 1.05, 2.6, 0, 0.96).box('blanco2', L - 0.06, 1.12, 2.54, 0, 2.0).box('pintura', L, 0.2, 2.6, 0, 3.02);
    for (const [y, h] of [[1.1, 0.04], [1.96, 0.06], [3.0, 0.04]]) p.box('dorado', L + 0.06, h, 2.66, 0, y);
    const from = kind === 'correo' ? 4 : 0, n = 8;
    for (const z of [-1, 1]) {
      for (let i = from; i < n; i++) {
        const x = (i - (n - 1) / 2) * 1.14;
        p.box('pintura', 0.84, 0.94, 0.06, x, 2.05, z * 1.265).box('luz', 0.68, 0.74, 0.05, x, 2.14, z * 1.285).box('pintura', 0.68, 0.05, 0.07, x, 2.62, z * 1.29);
      }
      if (from) {
        p.box('bulto', 1.7, 1.9, 0.12, -2.5, 1.02, z * 1.3).box('dorado', 2.1, 0.07, 0.08, -2.5, 2.96, z * 1.35);
        for (const x of [-2.92, -2.08]) p.box('luz', 0.4, 0.3, 0.1, x, 2.35, z * 1.34);
      }
      for (const x of [-1, 1]) { // plataformas de las puntas, con baranda y estribos
        for (const u of [4.95, 5.42]) p.box('hierro', 0.06, 2.3, 0.06, x * u, 0.9, z * 1.18);
        p.box('dorado', 0.5, 0.05, 0.05, x * 5.18, 1.95, z * 1.18).box('hierro', 0.5, 0.06, 0.34, x * 5.18, 0.4, z * 1.15).box('hierro', 0.05, 0.9, 0.9, x * 5.44, 0.95, z * 0.72);
      }
    }
    for (const x of [-1, 1]) p.box('bulto', 0.05, 1.85, 0.75, x * (L / 2 + 0.02), 0.96).box('luz', 0.06, 0.55, 0.5, x * (L / 2 + 0.03), 2.1).box('luz', 0.1, 0.18, 0.18, x * 5.2, 3.0, 0);
    return coachRoof(p, 11.2, 3.24);
  }

  /* ---------- los vagones de carga ---------- */

  const flat = () => {
    const p = new Pieza().box('hierro', 7.5, 0.28, 2.1, 0, 0.72);
    for (const x of [-2.4, 2.4]) {
      p.box('hierro', 1.7, 0.24, 1.5, x, 0.4);
      for (const dx of [-0.55, 0.55]) for (const z of [-0.9, 0.9]) small(p, x + dx, z, 0.38, 'hierro');
    }
    return p.box('hierro', 0.3, 0.16, 0.2, 3.85, 0.78).box('hierro', 0.3, 0.16, 0.2, -3.85, 0.78);
  };
  /** `kind`: 'cerrado', 'carbon', 'tanque', 'troncos' o 'cola' (el furgón del guarda). */
  function wagon(kind) {
    const p = flat(), r = rng(`vagon-${kind}`);
    if (kind === 'carbon') {
      p.loft('pintura', oct(6, 1.7), 1, oct(7.3, 2.6), 2.5, 0, 0, { cap: false }).box('carbon', 6.9, 0.1, 2.3, 0, 2.2);
      for (const z of [-1, 1]) for (let i = 0; i < 6; i++) p.beam('hierro', [(i - 2.5) * 1.15, 1, z * 0.9], [(i - 2.5) * 1.32, 2.5, z * 1.33], 0.06);
      for (let i = 0; i < 16; i++) p.add('carbon', new THREE.IcosahedronGeometry(0.5 + r() * 0.3, 0), place(-3 + (i % 8) * 0.85, 2.35 + r() * 0.2, (i < 8 ? -0.5 : 0.5) + (r() - 0.5) * 0.4, r() * 6));
      return p;
    }
    if (kind === 'tanque') {
      p.add('pintura', new THREE.CylinderGeometry(1.08, 1.08, 6.4, 16).rotateZ(Math.PI / 2), place(0, 2.15, 0));
      for (const x of [-3.2, 3.2]) p.add('pintura', new THREE.SphereGeometry(1.08, 12, 6).scale(0.32, 1, 1), place(x, 2.15, 0));
      for (const x of [-2, 0, 2]) p.add('hierro', new THREE.CylinderGeometry(1.11, 1.11, 0.12, 16).rotateZ(Math.PI / 2), place(x, 2.15, 0)).box('hierro', 0.3, 0.5, 1.8, x, 0.95);
      return p.lathe('hierro', [[0.5, 0], [0.5, 0.42], [0.36, 0.55], [0, 0.6]], 0, 3.1, 0, 10).beam('hierro', [0.5, 1, 1.12], [0.3, 3.3, 0.85], 0.04).beam('hierro', [0.8, 1, 1.12], [0.6, 3.3, 0.85], 0.04);
    }
    if (kind === 'troncos') {
      for (const x of [-2.6, 0, 2.6]) for (const z of [-1.05, 1.05]) p.box('hierro', 0.12, 1.5, 0.12, x, 1, z);
      for (const [n, y] of [[4, 1.24], [3, 1.67], [2, 2.1]]) for (let i = 0; i < n; i++) p.add('tronco', new THREE.CylinderGeometry(0.24, 0.27, 6.8 + r() * 0.5, 8).rotateZ(Math.PI / 2), place((r() - 0.5) * 0.3, y, (i - (n - 1) / 2) * 0.5));
      return p;
    }
    const L = kind === 'cola' ? 5.2 : 7.1;
    p.box('pintura', L, 2.05, 2.4, 0, 1);
    for (const z of [-1, 1]) {
      for (let i = 0; i <= 6; i++) p.box('hierro', 0.09, 2.05, 0.05, (i / 6 - 0.5) * (L - 0.16), 1, z * 1.215);
      if (kind === 'cola') for (const x of [-1.3, 1.3]) p.box('luz', 0.7, 0.6, 0.05, x, 1.95, z * 1.24);
      else p.box('bulto', 1.7, 1.9, 0.1, 0, 1.05, z * 1.23).box('hierro', 3.4, 0.08, 0.1, 0.8, 2.98, z * 1.25);
    }
    p.along('techo', [[1.34, 0], [0.8, 0.28], [0, 0.38], [-0.8, 0.28], [-1.34, 0], [-1.34, -0.08], [1.34, -0.08]], -L / 2 - 0.15, L / 2 + 0.15, 0, 3.08);
    if (kind !== 'cola') return p.box('bulto', L, 0.05, 0.5, 0, 3.46);
    p.box('pintura', 1.9, 0.75, 1.8, 0, 3.35).box('luz', 1.94, 0.35, 1.4, 0, 3.6).box('techo', 2.3, 0.1, 2.1, 0, 4.1);
    for (const x of [-1, 1]) for (const z of [-1, 1]) p.box('hierro', 0.06, 1, 0.06, x * 3.5, 1, z * 1.05).box('hierro', 0.05, 0.05, 1, x * 3.5, 1.95, z * 0.55);
    return p.lathe('hierro', [[0.1, 0], [0.1, 1], [0.18, 1.05], [0, 1.2]], 1.9, 3.3, 0.6, 7);
  }

  /* ---------- al costado de la vía ---------- */

  /** Tope de fin de línea. */
  function stop() {
    const p = new Pieza();
    for (const x of [-0.9, 0.9]) p.beam('hierro', [x, 0, 0], [x, 1.5, 0], 0.12).beam('hierro', [x, 0, 1.6], [x, 1.3, 0], 0.1);
    p.box('carmin', 2.7, 0.5, 0.35, 0, 0.72, -0.1);
    for (const x of [-0.8, 0.8]) p.add('hierro', new THREE.CylinderGeometry(0.24, 0.12, 0.4, 8).rotateX(-Math.PI / 2), place(x, 0.97, -0.45));
    return p.box('luz', 0.24, 0.24, 0.2, 0, 1.3, -0.1);
  }
  /** Mástil de señales; el brazo va aparte (`arm`), a 6,2 m de alto. */
  function signal() {
    const p = new Pieza().box('claro', 0.9, 0.5, 0.9);
    p.lathe('blanco2', [[0.17, 0.4], [0.1, 7.2]], 0, 0, 0, 7).lathe('carmin', [[0.19, 0.5], [0.17, 1.6]], 0, 0, 0, 7).lathe('hierro', [[0.16, 7.2], [0.08, 7.4], [0.16, 7.6], [0, 8]], 0, 0, 0, 7);
    for (let i = 0; i < 11; i++) p.box('hierro', 0.34, 0.04, 0.04, 0, 1.4 + i * 0.5, -0.2);
    return p.box('hierro', 1, 0.08, 0.7, 0, 5.4, -0.3).box('luz', 0.22, 0.22, 0.24, -0.26, 6.05, 0);
  }
  const arm = () => new Pieza().box('carmin', 1.7, 0.32, 0.07, 1, -0.16).box('blanco2', 0.22, 0.37, 0.11, 1.45, -0.185).add('hierro', new THREE.CylinderGeometry(0.16, 0.16, 0.14, 8).rotateX(Math.PI / 2));
  /** Pie de una barrera de paso a nivel; el brazo (`gate`) gira a 1,1 m de alto. */
  function gatePost() {
    const p = new Pieza().box('claro', 0.8, 0.3, 0.8).box('blanco2', 0.4, 1.3, 0.4, 0, 0.2).box('carmin', 0.44, 0.25, 0.44, 0, 0.9);
    p.lathe('blanco2', [[0.07, 0], [0.07, 3]], 0, 0, -0.4, 6).box('carmin', 0.16, 0.16, 0.12, 0, 2.6, -0.3).box('luz', 0.1, 0.1, 0.12, 0, 2.63, -0.24);
    for (const a of [0.8, -0.8]) p.add('blanco2', new THREE.BoxGeometry(1.3, 0.2, 0.06).rotateZ(a), place(0, 3.2, -0.4)); // el aspa de aviso
    return p;
  }
  function gate(L = 6.6) {
    const p = new Pieza().box('hierro', 0.9, 0.4, 0.4, -0.75, -0.2), n = 7;
    for (let i = 0; i < n; i++) p.box(i % 2 ? 'blanco2' : 'carmin', L / n, 0.18 - i * 0.008, 0.12, (i + 0.5) * (L / n), -0.08);
    return p.box('luz', 0.16, 0.2, 0.18, L * 0.55, 0.1);
  }
  /** Paso a nivel: rampas de tierra y un entablado entre rieles. `half`: cuánto abarca a cada lado del eje. */
  function crossing(w, half = 0, mat = 'calle') {
    const p = new Pieza(), h = half + 2.9, run = 4;
    for (const k of [-1, 1]) p.add(mat, new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [run, 0], [0, RAIL - 0.06]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2), place(k * h, 0, 0, k > 0 ? 0 : Math.PI));
    const n = Math.round((h * 2) / 0.95);
    for (let i = 0; i < n; i++) p.box('madera', 0.86, 0.12, w, -h + ((i + 0.5) / n) * h * 2, RAIL - 0.16);
    return p;
  }
  /** Tanque de agua, con la manga que llega a la locomotora hacia +z. */
  function watertower() {
    const p = new Pieza();
    p.prism('liso', oct(3.6, 3.6, 0.8), 0, 5.2).prism('claro', oct(4.1, 4.1, 0.9), 5.2, 0.35).arch(0, 0, 1.8, 0, 1.1, 2.4, { fill: 'madera' });
    p.lathe('duelas', [[2.3, 5.55], [2.2, 8.6]], 0, 0, 0, 16);
    for (const y of [5.9, 6.9, 8]) p.lathe('hierro', [[2.34, y], [2.32, y + 0.14]], 0, 0, 0, 16);
    p.lathe('techo', [[2.6, 8.5], [1.2, 9.6], [0, 10.1]], 0, 0, 0, 16).finial(0, 10, 0, 0.6);
    return p.beam('hierro', [0, 6, 2.2], [0, 6, 3.4], 0.16).beam('hierro', [0, 6, 3.4], [0, 4.9, 4.4], 0.14).beam('hierro', [0, 8, 2.3], [0, 6, 3.4], 0.04);
  }
  /** Cabina del señalero: ladrillo abajo, y arriba todo vidrio para ver la playa de vías. */
  function signalbox() {
    const p = new Pieza().box('liso', 6.4, 3.4, 3.4).box('claro', 6.7, 0.3, 3.7, 0, 3.4);
    for (const x of [-1.9, 0, 1.9]) p.arch(x, 0.5, 1.7, 0, 1, 2, { fill: 'vidriera' });
    p.box('celosia', 6.4, 0.9, 3.4, 0, 3.7).box('luz', 6.2, 1.1, 3.2, 0, 4.6).box('celosia', 6.4, 0.25, 3.4, 0, 5.7);
    for (let i = 0; i <= 6; i++) for (const z of [-1.66, 1.66]) p.box('blanco2', 0.13, 1.1, 0.13, (i / 6 - 0.5) * 6.3, 4.6, z);
    for (let i = 1; i < 3; i++) for (const x of [-3.15, 3.15]) p.box('blanco2', 0.13, 1.1, 0.13, x, 4.6, (i / 3 - 0.5) * 3.2);
    p.loft('pizarra', oct(7.6, 4.6), 5.95, oct(3.6, 0.5), 7.7).box('liso', 0.7, 1.7, 0.7, -2.2, 6.4, -0.6);
    for (let i = 0; i < 9; i++) p.box('madera', 0.42, 0.1, 1, 3.4 + i * 0.36, 3.5 - i * 0.4, -1);
    return p.beam('madera', [3.3, 4.5, -0.5], [6.5, 1, -0.5], 0.05);
  }

  /* ---------- la estación ---------- */

  /** Andén de `w` × `len` metros con el borde claro; tapa a `PY` metros de la calle. */
  const PY = 2.15;
  const slab = (p, w, len, x, z) => {
    p.box('liso', w - 0.3, PY - 0.2, len - 0.3, x, 0, z).box('claro', w, 0.2, len, x, PY - 0.2, z).box('anden', w - 0.9, 0.03, len - 0.5, x, PY, z);
    return p;
  };
  mats.anden = lam({ map: mats.losa.map, color: '#d9cdb8' });
  const globe = (d, x, z, y = PY) => {
    d.lathe('celosia', [[0.2, 0], [0.09, 0.5], [0.06, 3.1], [0.15, 3.2]], x, y, z, 6);
    return d.lathe('luz', [[0.1, 3.2], [0.26, 3.45], [0.1, 3.72], [0, 3.74]], x, y, z, 7);
  };
  const trolley = (d, x, z, r) => {
    const m = new Pieza().box('madera', 2.2, 0.12, 1.1, 0, 0.5).beam('hierro', [1.1, 0.55, 0], [1.7, 1.2, 0], 0.04);
    for (const a of [-0.7, 0.7]) for (const b of [-0.5, 0.5]) m.add('hierro', new THREE.CylinderGeometry(0.24, 0.24, 0.08, 8).rotateX(Math.PI / 2), place(a, 0.24, b));
    for (let i = 0; i < 5; i++) m.box(['bulto', 'cuero', 'verdura2', 'carmin'][i % 4], 0.5 + r() * 0.3, 0.35 + r() * 0.3, 0.45, -0.7 + (i % 3) * 0.65, i < 3 ? 0.62 : 1.05, (r() - 0.5) * 0.4, r() * 0.4);
    return d.use(m, x, PY, z, r() * 6);
  };
  mats.verdura2 = lam({ color: '#4d6550' });
  /** Marquesina de andén: columnas al medio y dos aleros de vidrio. */
  const canopy = (p, x, z0, z1) => {
    const n = Math.round((z1 - z0) / 5.6), len = z1 - z0, m = new Pieza();
    for (let i = 0; i <= n; i++) {
      const u = -len / 2 + 0.6 + (i / n) * (len - 1.2);
      m.lathe('celosia', [[0.26, 0], [0.16, 0.5], [0.12, 3.6], [0.22, 3.9]], u, PY, 0, 8);
      for (const k of [-1, 1]) m.beam('celosia', [u, PY + 2.9, 0], [u, PY + 4.35, k * 1.9], 0.07).beam('celosia', [u, PY + 3.9, 0], [u, PY + 4.45, k * 2.5], 0.08);
    }
    for (const k of [-1, 1]) {
      m.along('nave', [[0, 3.95], [k * 2.6, 4.5], [k * 2.6, 4.53], [0, 3.98]], -len / 2, len / 2, 0, PY);
      m.box('celosia', len + 0.08, 0.34, 0.09, 0, PY + 4.25, k * 2.6);
      for (let i = 0; i < len / 0.7; i++) m.box('blanco2', 0.3, 0.2, 0.06, -len / 2 + 0.35 + i * 0.7, PY + 4.08, k * 2.6);
    }
    m.box('celosia', len - 0.1, 0.24, 0.3, 0, PY + 3.8);
    return p.use(m, x, 0, (z0 + z1) / 2, Math.PI / 2);
  };
  /**
   * La terminal: un frente con el gran arco de vidrio y la torre del reloj y,
   * detrás, la nave de hierro con tres vías. El frente mira a +z; la vía
   * principal corre por x = 0 y termina en z = 5,6; las otras, a `SIDE`.
   * Devuelve la pieza, lo menudo (`detail`), la gente que espera y las luces.
   */
  function station() {
    const p = new Pieza(), d = new Pieza(), r = rng('la-estacion'), people = [], lights = [];
    const BACK = -32, FAR = -51, HW = 13, Y1 = 7.4, RISE = 8.4;
    const curve = (k = 0, n = LITE ? 14 : 20) => Array.from({ length: n + 1 }, (_, i) => [Math.cos((i / n) * Math.PI) * (HW + k), Math.sin((i / n) * Math.PI) * (RISE + k)]);

    /* andenes */
    slab(p, 26, 2.7, 0, 7.3);
    for (const k of [-1, 1]) {
      slab(p, 4.6, 5.9 - FAR, k * 4.1, (5.9 + FAR) / 2);
      slab(p, 2.5, 5.9 - BACK, k * 11.4, (5.9 + BACK) / 2);
      canopy(p, k * 4.1, FAR + 1, BACK - 1.4);
      p.stairs(3.6, PY, 3, 7, k * 4.1, 0, FAR, Math.PI, { sides: false });
      for (let z = 3; z > FAR; z -= 7.4) {
        globe(d, k * 4.1, z);
        lights.push([k * 4.1, PY + 3.45, z]);
        if (r() < 0.75 && z > FAR + 8) d.use(bench(), k * 4.1, PY, z - 3, k * Math.PI / 2);
        if (r() < 0.5 && z - 6.8 > FAR) trolley(d, k * (4.1 + (r() - 0.5) * 1.6), z - 5.4, r); // pasando el banco
      }
      // un cartel, sin letras, y el reloj de andén
      d.box('celosia', 0.1, 1.9, 0.1, k * 4.1, PY, -17).box('blanco2', 0.16, 0.7, 3, k * 4.1, PY + 1.6, -17).box('celosia', 0.22, 0.1, 3.1, k * 4.1, PY + 2.3, -17);
      for (const s of [0, Math.PI]) d.add('reloj', new THREE.CircleGeometry(0.62, 16), place(k * 4.1, PY + 4.1, 2 + (s ? -0.13 : 0.13), s), { own: true });
      d.add('celosia', new THREE.CylinderGeometry(0.72, 0.72, 0.22, 16).rotateX(Math.PI / 2), place(k * 4.1, PY + 4.1, 2)).box('celosia', 0.12, 3.6, 0.12, k * 4.1, PY, 2);
      const n = LITE ? 9 : 20;
      for (let i = 0; i < n; i++) people.push([k * (4.1 + (r() - 0.5) * 3), PY, 4.5 - Math.pow(r(), 1.2) * 48, r() * 6]);
    }
    for (let i = 0; i < (LITE ? 5 : 12); i++) people.push([(r() - 0.5) * 22, PY, 6.4 + r() * 1.6, r() * 6]);
    for (const x of [-SIDE, 0, SIDE]) p.use(stop(), x, RAIL, 5.4);
    d.box('celosia', 3, 2.3, 1.6, 9.4, PY, 7.2).box('luz', 2.6, 0.9, 1.64, 9.4, PY + 1, 7.2).box('carmin', 3.4, 0.16, 2.2, 9.4, PY + 2.3, 7.2); // el puesto de diarios

    /* la nave: paredes con arcos, costillas de hierro, vidrio y linternón */
    for (const k of [-1, 1]) {
      const X = k * (HW + 0.25), len = 8.6 - BACK;
      p.box('liso', 0.7, Y1, len, X, 0, (8.6 + BACK) / 2).box('claro', 1.1, 0.4, len + 0.4, X, Y1 - 0.2, (8.6 + BACK) / 2).box('claro', 0.9, 0.9, len + 0.2, X, 0, (8.6 + BACK) / 2);
      for (let i = 0; i < 8; i++) {
        const z = 8.6 - 2.54 - i * 5.07;
        for (const s of [-1, 1]) p.arch(X + s * 0.3, 1.9, z, (s * Math.PI) / 2, 3.1, 4.7, { fill: 'cristal', border: 0.28, mullion: false });
        p.box('claro', 1.2, Y1 + 0.3, 0.8, X, 0, z - 2.53);
      }
    }
    const hall = new Pieza(), H0 = BACK, H1 = 8.4, mid = (H0 + H1) / 2, half = (H1 - H0) / 2;
    hall.along('nave', [...curve(0), ...curve(0.04).reverse()], -half, half);
    for (let i = 0; i <= 8; i++) {
      const u = -half + 0.2 + (i / 8) * (half * 2 - 0.4);
      hall.along('celosia', [...curve(-0.28), ...curve(0.16).reverse()], u - 0.16, u + 0.16);
      if (i % 2) continue;
      hall.beam('celosia', [u, 1.4, -HW + 0.4], [u, 1.4, HW - 0.4], 0.05);
      for (const q of [-0.45, 0, 0.45]) hall.beam('celosia', [u, 1.4, q * HW], [u, Math.sqrt(1 - q * q) * RISE - 0.2, q * HW], 0.045);
    }
    for (const a of [0.18, 0.34, 0.66, 0.82]) hall.beam('celosia', [-half, Math.sin(a * Math.PI) * (RISE + 0.12), Math.cos(a * Math.PI) * (HW + 0.12)], [half, Math.sin(a * Math.PI) * (RISE + 0.12), Math.cos(a * Math.PI) * (HW + 0.12)], 0.09);
    // el linternón que deja salir el humo
    for (const k of [-1, 1]) hall.box('cristal', half * 2 - 2.1, 1.3, 0.1, 0, RISE - 0.15, k * 1.9).box('celosia', half * 2 - 1.8, 0.16, 0.2, 0, RISE + 1.1, k * 1.95);
    hall.along('techo', [[2.3, 0], [0, 0.95], [-2.3, 0], [-2.3, 0.14], [0, 1.1], [2.3, 0.14]], -half + 0.8, half - 0.8, 0, RISE + 1.15);
    for (const e of [-1, 1]) hall.along('celosia', [[1.92, 0], [0, 0.95], [-1.92, 0], [-1.92, -1.4], [1.92, -1.4]], e * (half - 1.05) - 0.05, e * (half - 1.05) + 0.05, 0, RISE + 1.15);
    p.use(hall, 0, Y1, mid, Math.PI / 2);
    // el abanico de vidrio que cierra la boca, por encima de los trenes
    const fan = curve(-0.1), low = 0.9, inner = fan.filter(([, y]) => y > low);
    const glass = new THREE.Shape([[Math.sqrt(1 - (low / RISE) ** 2) * HW, low], ...inner, [-Math.sqrt(1 - (low / RISE) ** 2) * HW, low]].map(([a, b]) => new THREE.Vector2(a, b)));
    p.add('nave', new THREE.ShapeGeometry(glass), place(0, Y1, BACK));
    p.box('celosia', HW * 2 - 0.4, 0.45, 0.4, 0, Y1 + low - 0.3, BACK);
    for (let i = 1; i < 10; i++) {
      const a = (i / 10) * Math.PI, end = [Math.cos(a) * HW, Math.sin(a) * RISE];
      p.beam('celosia', [Math.cos(a) * 3, Y1 + low + Math.sin(a) * 2.2, BACK], [end[0], Y1 + end[1], BACK], 0.08);
    }
    for (const q of [3 / HW, 0.62]) for (let i = 0; i < 12; i++) {
      const at = (j) => [Math.cos((j / 12) * Math.PI) * HW * q, Y1 + low + Math.sin((j / 12) * Math.PI) * (RISE - low) * q, BACK];
      p.beam('celosia', at(i), at(i + 1), 0.07);
    }

    /* el frente */
    const F = 15.2; // la cara
    p.box('piedra', 15.4, 12.4, 6.4, 0, 0, 11.8);
    const barrel = Array.from({ length: 15 }, (_, i) => [Math.cos((i / 14) * Math.PI) * 7.4, Math.sin((i / 14) * Math.PI) * 5.2]), roof = new Pieza().along('cobre', barrel, -3.3, 3);
    for (const u of [-3.2, -1.6, 0, 1.6]) roof.along('claro', barrel.map(([a, b]) => [a * 1.015, b * 1.02]), u - 0.08, u + 0.08);
    p.use(roof, 0, 12.4, 11.9, -Math.PI / 2);
    // la pared del gran arco: el contorno repite la curva de la nave
    const face = new THREE.Shape();
    face.moveTo(-8, 0);
    face.lineTo(8, 0);
    face.lineTo(8, 12.6);
    face.absellipse(0, 12.6, 8, 5.9, 0, Math.PI, false);
    const W = 5.3, SP = 8.6, hole = new THREE.Path();
    hole.moveTo(-W, 1.2);
    hole.lineTo(-W, SP);
    hole.absarc(0, SP, W, Math.PI, 0, true);
    hole.lineTo(W, 1.2);
    face.holes.push(hole);
    p.add('liso', new THREE.ExtrudeGeometry(face, { depth: 0.9, bevelEnabled: false, curveSegments: 14 }), place(0, 0, F - 0.1));
    p.box('claro', 16.1, 1.23, 0.3, 0, 0, F + 0.75);
    for (let i = 0; i < 18; i++) { // la cornisa curva de arriba
      const q = (j) => [Math.cos((j / 18) * Math.PI) * 8, 12.6 + Math.sin((j / 18) * Math.PI) * 5.9], [a, b] = [q(i), q(i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      p.add('claro', new THREE.BoxGeometry(l * 1.06, 0.6, 1.5), new THREE.Matrix4().makeRotationZ(Math.atan2(b[1] - a[1], b[0] - a[0])).setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, F + 0.45));
    }
    for (const k of [-1, 1]) for (const [y, h] of [[6.2, 0.45], [9.6, 0.45]]) p.box('claro', 2.2, h, 0.2, k * 6.6, y, F + 0.8);
    // moldura del arco, con sus dovelas
    for (let i = 0; i < 15; i++) {
      const a = ((i + 0.5) / 15) * Math.PI, big = i === 7;
      p.add('claro', new THREE.BoxGeometry(big ? 1.3 : 0.95, big ? 1.7 : 1.05, 0.4), new THREE.Matrix4().makeRotationZ(a - Math.PI / 2).setPosition(Math.cos(a) * (W + (big ? 0.7 : 0.5)), SP + Math.sin(a) * (W + (big ? 0.7 : 0.5)), F + 0.9));
    }
    const pane = new THREE.Shape();
    pane.moveTo(-W, 1.2);
    pane.lineTo(W, 1.2);
    pane.lineTo(W, SP);
    pane.absarc(0, SP, W, 0, Math.PI, false);
    p.add('cristal', new THREE.ShapeGeometry(pane, 14), place(0, 0, F + 0.12));
    for (let i = 1; i < 8; i++) p.beam('celosia', [Math.cos((i / 8) * Math.PI) * 1.7, SP + Math.sin((i / 8) * Math.PI) * 1.7, F + 0.2], [Math.cos((i / 8) * Math.PI) * W, SP + Math.sin((i / 8) * Math.PI) * W, F + 0.2], 0.09);
    for (const q of [1.7, 3.5]) for (let i = 0; i < 12; i++) p.beam('celosia', [Math.cos((i / 12) * Math.PI) * q, SP + Math.sin((i / 12) * Math.PI) * q, F + 0.2], [Math.cos(((i + 1) / 12) * Math.PI) * q, SP + Math.sin(((i + 1) / 12) * Math.PI) * q, F + 0.2], 0.08);
    p.box('claro', W * 2, 0.6, 0.5, 0, SP - 0.4, F + 0.25).box('claro', W * 2, 0.35, 0.5, 0, 6.2, F + 0.25);
    for (const x of [-1.77, 1.77]) p.box('claro', 0.55, SP - 1.6, 0.5, x, 1.2, F + 0.25);
    for (const x of [-3.54, 0, 3.54]) { // las tres puertas
      p.box('madera', 2.5, 3.4, 0.2, x, 1.2, F + 0.15).box('vidriera', 2.1, 2.5, 0.24, x, 1.95, F + 0.16).box('dorado', 0.1, 3.3, 0.3, x, 1.2, F + 0.17);
    }
    // cornisa, reloj y remate
    p.box('piedra', 16.6, 0.5, 1.5, 0, 0, F + 0.3);
    for (const k of [-1, 1]) p.box('piedra', 1.1, 12.8, 0.5, k * 7.2, 0, F + 0.95).box('claro', 1.72, 0.6, 1, k * 7.2, 12.4, F + 0.9).lathe('claro', [[0.5, 0], [0.62, 0.3], [0.3, 0.6], [0.62, 1.2], [0.5, 1.7], [0, 2.1]], k * 7.2, 13, F + 0.7, 10);
    p.add('claro', new THREE.CylinderGeometry(1.45, 1.45, 0.5, 24).rotateX(Math.PI / 2), place(0, 16.3, F + 0.9)).add('reloj', new THREE.CircleGeometry(1.2, 24), place(0, 16.3, F + 1.17), { own: true });
    p.box('claro', 3.4, 0.9, 1.3, 0, 18.1, F + 0.4).lathe('bronce', [[0.5, 0], [0.7, 0.5], [0.35, 1.1], [0.5, 1.6], [0.16, 2.2], [0.1, 3], [0, 3.6]], 0, 18.9, F + 0.4, 10);
    // la marquesina de vidrio y la escalinata
    p.stairs(12.6, 1.2, 1.9, 5, 0, 0, F + 1.05, 0, { sides: false });
    p.along('nave', [[0, 5.4], [3.2, 6], [3.2, 6.05], [0, 5.45]], -6.4, 6.4, 0, 0, F + 0.8).box('celosia', 12.8, 0.4, 0.12, 0, 5.75, F + 4);
    for (let i = 0; i < 18; i++) p.box('blanco2', 0.34, 0.24, 0.08, -6.05 + i * 0.712, 5.54, F + 4);
    for (const x of [-6.3, -2.1, 2.1, 6.3]) p.beam('celosia', [x, 9.4, F + 0.9], [x, 6.1, F + 3.9], 0.05).beam('celosia', [x, 5.3, F + 0.8], [x, 5.95, F + 4], 0.08).box('luz', 0.3, 0.3, 0.3, x, 5.2, F + 2.6);
    for (const x of [-4.2, 0, 4.2]) lights.push([x, 5, F + 2.6]);

    /* las dos torres: a la izquierda la baja, a la derecha la del reloj */
    const tower = (x, h, clock) => {
      const w = 5.6;
      p.box('ladrillo', w, h, 7, x, 0, 11.9).box('claro', w + 0.5, 1.2, 7.5, x, 0, 11.9).box('claro', w + 0.4, 0.5, 7.4, x, 6, 11.9);
      for (const a of [-1, 1]) for (const b of [-1, 1]) p.box('claro', 0.9, h, 0.9, x + a * (w / 2 - 0.2), 0, 11.9 + b * 3.3);
      p.cornice(w, 7, 0, h, 0.9, 0.55, x, 11.9);
      if (!clock) {
        p.loft('pizarra', oct(w, 7), h + 0.9, oct(w - 2.4, 3.6), h + 4.6, x, 11.9, { capMat: 'azotea' });
        for (const b of [-1, 1]) p.arch(x, h + 1.1, 11.9 + b * 3, b > 0 ? 0 : Math.PI, 1.3, 2.1, { fill: 'vidriera', border: 0.25 });
        return p.beam('dorado', [x, h + 4.6, 11.9], [x, h + 7.4, 11.9], 0.08);
      }
      // el cuerpo del reloj, el campanario y la aguja de cobre
      const q = 5.4, y = h + 0.9;
      p.box('claro', q + 0.4, 0.6, q + 0.4, x, y, 11.9).box('ladrillo', q, 6, q, x, y + 0.6, 11.9);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2, s = Math.sin(a), c = Math.cos(a);
        p.box('claro', 4.5, 4.5, 0.36, x + s * (q / 2 + 0.05), y + 1.3, 11.9 + c * (q / 2 + 0.05), a);
        p.add('reloj', new THREE.CircleGeometry(1.85, 28), place(x + s * (q / 2 + 0.26), y + 3.55, 11.9 + c * (q / 2 + 0.26), a), { own: true });
        p.arches(3, 2.9, x + s * (q / 2 - 0.42), y + 7.7, 11.9 + c * (q / 2 - 0.42), a, 0.95, 2.7, { fill: 'carbon', border: 0.16, mullion: false });
        p.box('claro', 0.8, 1.6, 0.8, x + (i < 2 ? 1 : -1) * 2.5, y + 11.5, 11.9 + (i % 2 ? 1 : -1) * 2.5).lathe('cobre', [[0.5, 0], [0, 1.5]], x + (i < 2 ? 1 : -1) * 2.5, y + 13.1, 11.9 + (i % 2 ? 1 : -1) * 2.5, 8);
      }
      p.cornice(q, q, 0, y + 6.6, 0.8, 0.5, x, 11.9).box('claro', q - 0.9, 3.6, q - 0.9, x, y + 7.4, 11.9).cornice(q - 0.7, q - 0.7, 0, y + 10.7, 0.8, 0.5, x, 11.9);
      p.loft('cobre', oct(q - 0.4, q - 0.4), y + 11.5, oct(2.4, 2.4), y + 14.4, x, 11.9).loft('cobre', oct(2.4, 2.4), y + 14.4, oct(1.7, 1.7), y + 19.4, x, 11.9);
      p.lathe('dorado', [[0.9, 0], [0.4, 0.5], [0.62, 1.1], [0.14, 1.7], [0.08, 3.4], [0, 3.5]], x, y + 19.4, 11.9, 10);
      lights.push([x, y + 9.3, 11.9]);
      return p;
    };
    tower(-10.7, 13.5, false);
    tower(10.7, 18, true);
    return { piece: p, detail: d, people, lights, PY };
  }

  /** Parada de campo: el andén, a lo largo de x, con su edificio de ladrillo; la vía pasa por z = 0. */
  function halt() {
    const p = new Pieza(), d = new Pieza(), r = rng('la-parada'), people = [], lights = [], L = 34;
    const m = new Pieza();
    slab(m, 4.4, L, 0, 0);
    p.use(m, 0, 0, 4, Math.PI / 2);
    for (const k of [-1, 1]) p.stairs(3.4, PY, 3, 6, (k * L) / 2, 0, 4, (k * Math.PI) / 2, { sides: false });
    // el edificio, con el alero volado sobre el andén
    p.box('liso', 12, PY + 3.4, 4.4, 0, 0, 8.4).box('claro', 12.2, 0.3, 4.58, 0, PY + 1, 8.4).box('claro', 12.4, 0.4, 4.8, 0, PY - 0.2, 8.4);
    for (const [x, door] of [[-4.4, 0], [-1.6, 1], [1.6, 1], [4.4, 0]]) for (const k of [-1, 1]) p.arch(x, PY + (door ? 0 : 0.9), 8.4 + k * 2.2, k > 0 ? 0 : Math.PI, 1.3, door ? 2.6 : 1.7, { fill: door ? 'madera' : 'vidriera', border: 0.22, mullion: !door });
    p.loft('teja', oct(14, 6.4), PY + 3.4, oct(8, 0.3), PY + 6, 0, 8.4);
    for (const x of [-3, 3.4]) p.box('liso', 0.8, 2.4, 0.8, x, PY + 4.6, 8.6).box('claro', 1.05, 0.22, 1.05, x, PY + 7, 8.6);
    p.along('techo', [[-2.4, 3.2], [2.2, 4], [2.2, 4.12], [-2.4, 3.32]], -7, 7, 0, PY, 4.2).box('celosia', 14.1, 0.3, 0.12, 0, PY + 3.05, 1.8);
    for (let i = 0; i < 20; i++) p.box('blanco2', 0.3, 0.2, 0.06, -6.65 + i * 0.7, PY + 2.9, 1.8);
    for (let i = 0; i < 4; i++) p.lathe('celosia', [[0.2, 0], [0.12, 0.5], [0.1, 3.2]], -6 + i * 4, PY, 2.6, 7);
    for (const k of [-1, 1]) {
      for (let x = 8; x < L / 2; x += 1.4) p.box('blanco2', 0.1, 1.1, 0.1, k * x, PY, 5.9);
      for (const y of [0.45, 0.85]) p.box('blanco2', 9, 0.1, 0.06, k * 12.4, PY + y, 5.9);
      globe(d, k * 10, 4.8);
      lights.push([k * 10, PY + 3.45, 4.8]);
      d.box('celosia', 0.1, 2.2, 0.1, k * 13.8, PY, 5.3).box('celosia', 0.1, 2.2, 0.1, k * 11.4, PY, 5.3).box('blanco2', 2.62, 0.6, 0.16, k * 12.6, PY + 1.5, 5.3);
      d.use(bench(), k * 8.4, PY, 5.2, Math.PI);
    }
    trolley(d, 6.4, 3.4, r);
    for (let i = 0; i < 9; i++) people.push([(r() - 0.5) * 24, PY, 2.8 + r() * 2, r() * 6]);
    lights.push([0, PY + 2.8, 3.4]);
    return { piece: p, detail: d, people, lights };
  }

  return { bed, steel, engine, driver, rod, coach, wagon, stop, signal, arm, gatePost, gate, crossing, watertower, signalbox, station, halt, PY };
}
