/**
 * Las piezas de Kholinar en 3D, que usan el palacio (palacio-kholinar.js) y la
 * ciudad (kholinar.js). Siguen la lámina de referencia del proyecto, una por
 * una: cuerpo principal, Gran Entrada, salón de baile, Salón del Pueblo,
 * cuartel, Paseo del Sol, Estrado del Monasterio, fuente, canteros, cuchillas
 * de viento, muralla, torre, puerta, casas, cataratas y monumento.
 *
 * Unidades del palacio: una unidad = 10 del plano del palacio. Todas las
 * piezas tienen la base en y = 0 y el frente hacia +z (el sur).
 */
import { toolkit, oct, ngon, kholinarMaterials, soften } from '../../../art/piezas3d.js';
import { canvasTexture } from '../../../views/scene3d.js';
import { rng, makeNoise3 } from '../../../art/random.js';
import { roughen } from '../../../art/svg.js';

const TAU = Math.PI * 2;

/* La planta del complejo, en unidades del palacio (x hacia el este, z hacia el sur). */
const P = (x, y) => [(x - 500) / 10, (y - 300) / 10];
const PLATEAU = [[110, 70], [300, 40], [620, 44], [760, 108], [930, 150], [952, 300], [930, 452], [770, 500], [620, 516], [560, 556], [400, 560], [262, 522], [110, 472], [88, 300]];
export const RIM = roughen(PLATEAU, { seed: 'pal-meseta-3d', depth: 3, amount: 0.04, closed: true }).map(([x, y]) => P(x, y));
export const PH = 6; // alto de la meseta sobre la ciudad
export const DAIS = { x: 33, z: 0, r: 9.6 };
const MAIN = { x: -6, z: 0 };

export function createKit(THREE) {
  const { Pieza, V, place } = toolkit(THREE);
  /** Coordenadas de textura en medidas reales para una geometría suelta y plana. */
  const mapUv = (geo) => {
    const { position: p, uv } = geo.attributes;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), -p.getZ(i));
    return geo;
  };
  const mats = kholinarMaterials(THREE);
  const piece = (fn) => {
    const p = new Pieza();
    fn(p);
    return p;
  };

  /* ---------- 02 · cuerpo principal ---------- */

  /** Torre de esquina: octogonal, con dos cornisas, techo de pizarra y remate de bronce. */
  const cornerTower = (banners) => piece((p) => {
    const s = 5, h = 14.5;
    p.loft('piedra', oct(s + 1.5, s + 1.5, 1.6), 0, oct(s + 1.3, s + 1.3, 1.5), 1.2);
    p.cornice(s + 1.1, s + 1.1, 1.5, 1.1, 0.4, 0.2);
    p.loft('piedra', oct(s + 0.7, s + 0.7, 1.4), 1.4, oct(s, s, 1.3), h - 3.4);
    p.cornice(s, s, 1.3, h - 3.5, 0.55, 0.3);
    p.prism('piedra', oct(s, s, 1.3), h - 3, 2.2);
    p.cornice(s, s, 1.3, h - 0.9, 0.9, 0.6);
    p.roof(s + 0.7, s + 0.7, 1.6, 2, 2, 0.6, h, 2.5, 0, 0, { ribs: 0.07 });
    p.finial(0, h + 2.45, 0, 1.25);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2, sx = Math.sin(a), sz = Math.cos(a);
      p.arches(2, 2, sx * (s / 2), h - 2.5, sz * (s / 2), a, 0.3, 1, { mullion: false, border: 0.09 });
      if (banners.includes(i)) p.banner(sx * (s / 2 + 0.22), h - 3.6, sz * (s / 2 + 0.22), a, 1.7, 4.8);
    }
  });

  const mainBody = () => piece((p) => {
    // primer nivel
    p.loft('piedra', oct(35.4, 15.6, 1.4), 0, oct(34.4, 14.8, 1.3), 1.1);
    p.cornice(34.2, 14.6, 1.2, 0.9, 0.4, 0.18);
    p.prism('piedra', oct(34, 14.4, 1.2), 1, 6.2);
    p.cornice(34, 14.4, 1.2, 4, 0.4, 0.2);
    p.cornice(34, 14.4, 1.2, 7, 0.7, 0.45);
    p.prism('losa', oct(33.4, 13.8, 1.1), 7.68, 0.06);
    p.rim('claro', oct(34.8, 15.2, 1.3), oct(33.9, 14.3, 1.2), 7.7, 0.55);
    for (const s of [-1, 1]) for (const face of [0, Math.PI]) {
      const z = Math.cos(face) * 7.2, x = s * 11;
      p.arches(4, 6.6, x, 4.6, z, face, 0.7, 1.9);
      p.arches(4, 6.6, x, 1.6, z, face, 0.7, 1.9);
      // faldón de pizarra delante y detrás de la terraza
      const prof = [[0, 0], [2.6, 0], [0, 1.5]].map(([a, b]) => [Math.cos(face) * a, b]);
      p.along('pizarra', prof, -4.4, 4.4, x, 7.76, Math.cos(face) * 4.4);
    }
    for (const s of [-1, 1]) p.arches(4, 8.4, s * 17, 4.6, 0, s * Math.PI / 2, 0.7, 1.9), p.arches(4, 8.4, s * 17, 1.6, 0, s * Math.PI / 2, 0.7, 1.9);

    // segundo nivel
    p.prism('piedra', oct(24.6, 10.8, 1.3), 7.7, 1.2);
    p.prism('piedra', oct(24, 10.2, 1.2), 8.8, 3.2);
    p.cornice(24.2, 10.4, 1.2, 8.6, 0.4, 0.25);
    p.cornice(24, 10.2, 1.2, 11.8, 0.8, 0.5);
    p.roof(24.2, 10.4, 1.3, 14, 4.4, 0.6, 12.6, 3.1);
    for (const s of [-1, 1]) for (const face of [0, Math.PI]) p.arches(4, 4.6, s * 8.6, 9.3, Math.cos(face) * 5.1, face, 0.62, 1.9);
    for (const s of [-1, 1]) p.arches(4, 6, s * 12, 9.3, 0, (s * Math.PI) / 2, 0.62, 1.9);

    // tercer nivel: los aposentos reales, que sobresalen al frente y atrás
    const w = 10.4, d = 12.6;
    p.prism('piedra', oct(w + 1.2, d + 1, 0.6), 7.7, 1);
    p.prism('piedra', oct(w, d, 0.5), 8.6, 8.4);
    p.cornice(w, d, 0.5, 13, 0.4, 0.25);
    for (const face of [0, Math.PI]) {
      const c = Math.cos(face), z = c * (d / 2);
      p.arches(3, 3.6, 0, 9.4, z, face, 0.8, 2.8);
      p.arches(3, 3.6, 0, 13.7, z, face, 0.8, 2.5);
      for (const s of [-1, 1]) {
        p.box('piedra', 1.5, 5.2, 1.3, s * 4, 8.6, z + c * 0.3);
        p.box('claro', 1.8, 0.4, 1.6, s * 4, 13.6, z + c * 0.3);
        p.column(s * 4, 14, z + c * 0.45, 3, 0.42, { mat: 'bronce' });
      }
    }
    for (const s of [-1, 1]) p.arches(3, 6, s * (w / 2), 13.7, 0, (s * Math.PI) / 2, 0.8, 2.5);
    p.cornice(w + 0.4, d + 0.6, 0.8, 16.8, 1.3, 1.2);
    p.rim('claro', oct(w + 3, d + 3.2, 1.6), oct(w + 2.2, d + 2.4, 1.4), 18.1, 0.6);
    p.cornice(w - 0.4, d - 0.6, 0.8, 18.1, 0.5, 0.2);
    p.roof(w, d - 0.2, 0.9, 6.6, 7.6, 0.7, 18.6, 2.3, 0, 0, { ribs: 0.14 });
    // la cúpula baja de bronce
    p.lathe('claro', [[3.1, 0], [3.1, 0.55], [2.9, 0.7], [0, 0.7]], 0, 20.8, 0, 32);
    p.dome('bronce', 2.75, 21.45, 0.62, 0, 0, { ribs: 12, ribMat: 'claro' });
    p.finial(0, 23.1, 0, 1.3);

    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.use(cornerTower([sz > 0 ? 0 : 2, sx > 0 ? 1 : 3]), sx * 18.2, 0, sz * 7);
  });

  /* ---------- 03 · Gran Entrada ---------- */

  const entrance = () => piece((p) => {
    // la espalda (z = 0) se apoya en el palacio
    for (const s of [-1, 1]) {
      p.box('piedra', 4, 7, 4.4, s * 4.6, 0, 2.2);
      p.loft('piedra', oct(4.7, 5, 0.3), 0, oct(4.4, 4.7, 0.3), 1.6, s * 4.6, 2.2);
      p.box('claro', 4.6, 0.7, 4.9, s * 4.6, 6.6, 2.25);
      for (const [dx, dz] of [[-1.7, 1.9], [1.7, 1.9], [0, 1.9]]) p.box('claro', 1, 0.7, 0.8, s * 4.6 + dx, 7.3, 2.25 + dz);
      p.banner(s * 5.4, 6.3, 4.45, 0, 1.3, 3.2);
      for (const dx of [1.75, 2.95]) p.column(s * dx, 1.5, 4.9, 4.7, 0.36);
    }
    p.box('piedra', 5.4, 7.4, 3.8, 0, 0, 1.9);
    p.box('losa', 8, 1.5, 2, 0, 0, 4.7);
    p.arch(0, 1.5, 3.82, 0, 2.7, 4.5, { fill: 'madera', frame: 'bronce', border: 0.24 });
    for (const y of [2.4, 3.6, 4.7]) p.box('bronce', 2.5, 0.12, 0.08, 0, y, 4);
    p.box('claro', 7.4, 0.8, 1.9, 0, 6.2, 4.7);
    // frontón curvo sobre la puerta
    p.add('claro', new THREE.CylinderGeometry(3.7, 3.7, 1.9, 20, 1, false, Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.36, 1), place(0, 7, 4.7));
    p.box('claro', 6, 0.6, 4, 0, 7.4, 1.9);
    p.roof(5.6, 3.8, 0.4, 3.4, 1.6, 0.2, 8, 1.3, 0, 1.9, { ribs: 0.08 });
    p.stairs(5.4, 1.5, 3.4, 8, 0, 0, 5.7);
  });

  /* ---------- 04 · salón de baile (los arcos se abren a +z) ---------- */

  const ballroom = () => piece((p) => {
    const L = 12.6, D = 5.4, H = 4.6;
    p.loft('piedra', oct(L + 0.8, D + 0.8), 0, oct(L + 0.5, D + 0.5), 0.7);
    p.box('piedra', L, H, D, 0, 0, 0);
    p.box('claro', L + 0.6, 0.45, D + 0.6, 0, H - 0.4, 0);
    p.vault(L - 0.5, D, H, 2.2, 0, 0, { ribs: 0 });
    p.arches(5, L - 3, 0, 0.7, D / 2, 0, 1.25, 3.1, { frame: 'claro', border: 0.26 });
    for (let i = 0; i < 6; i++) p.column((i / 5 - 0.5) * (L - 0.6), 0.5, D / 2 + 0.3, H - 0.7, 0.26);
    for (const s of [-1, 1]) {
      p.arch(s * (L / 2 + 0.05), 0.7, 0, (s * Math.PI) / 2, 1.9, 4.4, { frame: 'bronce' });
      for (const dz of [-1.9, 1.9]) p.column(s * (L / 2 + 0.2), 0.5, dz, H - 0.7, 0.26);
      p.finial(s * (L / 2 - 0.2), H + 2.5, 0, 0.9);
    }
    for (let i = 0; i < 4; i++) p.box(i % 2 ? 'claro' : 'piedra', L - 1.2, 0.6 - i * 0.15, 0.4, 0, 0, D / 2 + 0.7 + i * 0.4);
  });

  /* ---------- 05 · Salón del Pueblo ---------- */

  const peopleHall = () => piece((p) => {
    const W = 8.6, D = 9.4, H = 4.4;
    p.rim('piedra', oct(W + 0.7, D + 0.7), oct(3.8, 4.6), 0, 0.6);
    p.rim('piedra', oct(W, D), oct(3.8, 4.6), 0.5, H - 0.5);
    p.rim('claro', oct(W + 0.6, D + 0.6), oct(W - 0.8, D - 0.8), H, 0.5);
    // faldón de pizarra que sube hacia el patio
    p.loft('pizarra', oct(W - 0.7, D - 0.7), H + 0.35, oct(5.6, 6.4), H + 1.3, 0, 0, { cap: false });
    p.rim('claro', oct(5.7, 6.5), oct(3.8, 4.6), H + 0.4, 1.5);
    p.box('losa', 3.8, 0.1, 4.6);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      p.box('piedra', 1.7, H + 0.7, 1.7, sx * (W / 2 - 0.5), 0, sz * (D / 2 - 0.5));
      p.box('claro', 2, 0.4, 2, sx * (W / 2 - 0.5), H + 0.6, sz * (D / 2 - 0.5));
      p.box('bronce', 0.7, 0.2, 0.7, sx * (W / 2 - 0.5), H + 1, sz * (D / 2 - 0.5));
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2, half = i % 2 ? W / 2 : D / 2;
      const x = Math.sin(a) * half, z = Math.cos(a) * half;
      p.box('claro', 2.6, H + 0.5, 0.5, x, 0, z, a);
      p.arch(x + Math.sin(a) * 0.25, 0.3, z + Math.cos(a) * 0.25, a, 1.4, 2.9, { fill: 'madera', frame: 'bronce' });
      for (const u of [-2.15, 2.15]) p.arch(x + Math.cos(a) * u, 1.3, z - Math.sin(a) * u, a, 0.55, 1.6);
    }
  });

  /* ---------- 06 · cuartel y huéspedes ---------- */

  const lodge = () => piece((p) => {
    const L = 11, D = 5, H = 4.6;
    p.loft('piedra', oct(L + 0.7, D + 0.7), 0, oct(L + 0.4, D + 0.4), 0.6);
    p.box('piedra', L, H, D);
    p.box('claro', L + 0.3, 0.25, D + 0.3, 0, 2.5, 0);
    p.box('claro', L + 0.5, 0.4, D + 0.5, 0, H - 0.3, 0);
    p.vault(L - 0.4, D, H, 1.5);
    for (const s of [-1, 1]) {
      const ry = s > 0 ? 0 : Math.PI;
      p.arches(6, L - 2.2, 0, 2.95, (s * D) / 2, ry, 0.55, 1.15);
      for (const u of [-1, 1]) p.arches(2, 1.75, u * 3.55, 0.8, (s * D) / 2, ry, 0.55, 1.25);
      p.arches(2, 2.2, (s * L) / 2, 2.95, 0, (s * Math.PI) / 2, 0.5, 1.15);
      p.box('bronce', 0.8, 0.18, 0.8, s * (L / 2 - 0.2), H + 1.8, 0);
    }
    p.arch(0, 0.1, D / 2, 0, 1.35, 2.1, { fill: 'madera', frame: 'claro', border: 0.24 });
  });

  /* ---------- 07 · Paseo del Sol: galería de arcos a lo largo de x ---------- */

  const sunwalk = (len) => piece((p) => {
    const D = 3, H = 2.9, base = 1.8, n = Math.max(3, Math.round(len / 1.9)), step = len / n;
    p.box('piedra', len, base - 0.06, D + 0.5);
    p.box('losa', len - 0.1, 0.18, D, 0, base - 0.06, 0);
    for (const s of [-1, 1]) {
      const wall = new THREE.Shape([new THREE.Vector2(-len / 2, 0), new THREE.Vector2(len / 2, 0), new THREE.Vector2(len / 2, H), new THREE.Vector2(-len / 2, H)]);
      for (let i = 0; i < n; i++) {
        const cx = (i + 0.5 - n / 2) * step, hw = step / 2 - 0.24, hole = new THREE.Path();
        hole.moveTo(cx - hw, 0.02);
        hole.lineTo(cx - hw, H - 0.5 - hw);
        hole.absarc(cx, H - 0.5 - hw, hw, Math.PI, 0, true);
        hole.lineTo(cx + hw, 0.02);
        wall.holes.push(hole);
      }
      p.add('claro', new THREE.ExtrudeGeometry(wall, { depth: 0.36, bevelEnabled: false, curveSegments: 6 }).translate(0, base, s * (D / 2) - 0.18));
      for (let i = 0; i <= n; i++) {
        const x = (i - n / 2) * step;
        p.box('bronce', 0.58, 0.13, 0.52, x, base + H - 0.5 - (step / 2 - 0.24), s * (D / 2));
        p.box('piedra', 0.55, base - 0.06, 0.7, x, 0, s * (D / 2 + 0.2));
      }
    }
    p.box('claro', len, 0.3, D + 0.6, 0, base + H, 0);
    p.vault(len, D + 0.2, base + H + 0.25, 1.15, 0, 0, { ribs: n - 1 });
  });

  /* ---------- 08 · Estrado del Monasterio ---------- */

  const dais = () => piece((p) => {
    const R = DAIS.r, T = 1.8;
    p.loft('piedra', ngon(R + 0.35, 56), 0, ngon(R + 0.1, 56), 0.75, 0, 0, { cap: false });
    p.rim('claro', ngon(R + 0.4, 56), ngon(R - 0.3, 56), 0.7, 0.2);
    p.loft('piedra', ngon(R, 56), 0.9, ngon(R - 0.1, 56), T - 0.2, 0, 0, { cap: false });
    p.prism('claro', ngon(R + 0.15, 56), T - 0.25, 0.25, 0, 0, { capMat: 'losa' });
    // las celdas de los fervorosos, en anillo; quedan libres el oeste (el Paseo del Sol) y el sur (la escalinata)
    const cell = piece((c) => {
      c.box('claro', 2.5, 0.25, 2.1);
      c.box('piedra', 2.2, 1.9, 1.8);
      c.box('claro', 2.6, 0.25, 2.2, 0, 1.8, 0);
      c.roof(2.6, 2.2, 0, 1.1, 0.7, 0, 2.05, 0.85, 0, 0, { ribs: 0.05 });
      c.box('bronce', 0.35, 0.14, 0.35, 0, 2.88, 0);
      c.arch(0, 0.2, 0.9, 0, 0.5, 1.2, { fill: 'madera', frame: 'claro', border: 0.1, mullion: false });
      for (const s of [-1, 1]) c.arch(s * 0.72, 0.65, 0.9, 0, 0.28, 0.8, { border: 0.07, mullion: false }), c.arch(s * 1.1, 0.65, 0, (s * Math.PI) / 2, 0.3, 0.8, { border: 0.07, mullion: false });
    });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      if (i === 7) continue;
      p.use(cell, Math.cos(a) * (R - 2), T, Math.sin(a) * (R - 2), -a - Math.PI / 2);
    }
    // la cámara de control: la rotonda del centro
    p.lathe('claro', [[3.7, 0], [3.7, 0.3], [3.4, 0.3], [3.4, 0.6], [0, 0.6]], 0, T, 0, 40);
    p.loft('piedra', ngon(2.75, 32), T + 0.5, ngon(2.7, 32), T + 4, 0, 0, { cap: false });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU, x = Math.cos(a), z = Math.sin(a), ry = Math.PI / 2 - a;
      const door = i % 2 === 0;
      p.arch(x * 2.68, T + (door ? 0.6 : 1.5), z * 2.68, ry, door ? 1 : 0.65, door ? 2.2 : 1.6, door ? { fill: 'madera', frame: 'bronce' } : {});
      const b = a + Math.PI / 8;
      p.column(Math.cos(b) * 2.9, T + 0.5, Math.sin(b) * 2.9, 3.4, 0.22);
    }
    p.lathe('claro', [[2.75, 0], [3.25, 0.2], [3.25, 0.5], [2.98, 0.55], [2.98, 0.8], [2.7, 0.84]], 0, T + 3.9, 0, 40);
    p.dome('pizarra', 2.9, T + 4.6, 0.82);
    p.finial(0, T + 6.9, 0, 1.1);
  });

  /* ---------- 09 y 10 · fuente y canteros ---------- */

  const fountain = () => piece((p) => {
    p.lathe('claro', [[2.5, 0], [2.5, 0.25], [2.3, 0.3], [2.3, 0.62], [2.45, 0.66], [2.45, 0.8], [2, 0.8], [2, 0.3]], 0, 0, 0, 36);
    p.lathe('agua', [[2.02, 0], [0, 0.001]], 0, 0.62, 0, 36);
    p.lathe('claro', [[0.55, 0], [0.4, 0.5], [0.26, 0.7], [0.26, 1.1], [0.5, 1.2], [1.15, 1.45], [1.2, 1.55], [1.05, 1.55], [0.9, 1.45]], 0, 0.6, 0, 24);
    p.lathe('agua', [[1.05, 0], [0, 0.001]], 0, 2.1, 0, 24);
    p.lathe('claro', [[0.2, 0], [0.16, 0.6], [0.5, 0.85], [0.6, 0.92], [0.5, 0.92]], 0, 2.05, 0, 18);
    p.lathe('agua', [[0.5, 0], [0, 0.001]], 0, 2.9, 0, 18);
  });

  /** Plantas de un mundo de tormentas: corales, abanicos, platos y brotes de piedra. */
  const planter = (seed, w = 5, d = 2.2) => piece((p) => {
    const r = rng(seed);
    p.rim('claro', oct(w, d), oct(w - 0.4, d - 0.4), 0, 0.55);
    p.box('pasto', w - 0.4, 0.42, d - 0.4);
    const coral = (mat, x, z, h) => {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + r(), l = 0.25 + r() * 0.3;
        const mid = [x + Math.cos(a) * l * 0.5, 0.4 + h * 0.5, z + Math.sin(a) * l * 0.5];
        p.beam(mat, [x, 0.4, z], mid, 0.09);
        for (const k of [-0.5, 0.5]) p.beam(mat, mid, [x + Math.cos(a + k) * l * 1.25, 0.4 + h * (0.85 + r() * 0.2), z + Math.sin(a + k) * l * 1.25], 0.065);
      }
    };
    const fan = (x, z, h) => {
      for (let i = 0; i < 3; i++) p.add('hoja', new THREE.CircleGeometry(h * 0.75, 12, 0.15, Math.PI - 0.3).translate(0, h * 0.25, 0), place(x, 0.35, z + (i - 1) * 0.12, (i - 1) * 0.6));
    };
    const plate = (x, z) => {
      for (let i = 0; i < 3; i++) p.lathe('violeta', [[0.05, 0], [0.3, 0.08], [0.62 - i * 0.14, 0.24]], x + (r() - 0.5) * 0.25, 0.4 + i * 0.26, z + (r() - 0.5) * 0.25, 14);
    };
    const kinds = [(x, z) => coral('coral', x, z, 1.15), (x, z) => fan(x, z, 1.2), plate, (x, z) => coral('rosa', x, z, 1), (x, z) => p.add('brote', new THREE.SphereGeometry(0.26 + r() * 0.12, 9, 7), place(x, 0.55, z))];
    const n = Math.round(w * 1.5);
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * (w - 1), z = (r() - 0.5) * (d - 1.1);
      kinds[i % 5](x, z);
      p.add('hoja', new THREE.SphereGeometry(0.2 + r() * 0.14, 7, 5), place(x + (r() - 0.5) * 0.7, 0.45, (r() - 0.5) * (d - 0.8)));
    }
  });

  /* ---------- 11 · cuchillas de viento ---------- */

  /**
   * Una aleta de roca de largo `L`, alto `H` y grosor `T`: sube a lo largo de x en una
   * rampa quebrada hasta una punta que se inclina hacia adelante, a favor del viento.
   */
  function blade(L, H, T, seed) {
    const n = makeNoise3(seed), r = rng(seed);
    const phase = r() * 10, bend = (r() - 0.5) * 0.16;
    const U = 60, W = 16;
    const TOP = 0.72; // dónde está la cumbre, de 0 (la cola) a 1
    const height = (u) => {
      if (u > TOP) return Math.max(0.015, Math.pow(1 - (u - TOP) / (1 - TOP), 1.9));
      const k = u / TOP;
      // la rampa sube a saltos, como roca partida
      const step = Math.floor(k * 7 + n(k * 3, phase, 1)) / 7;
      return Math.max(0.015, Math.pow(k, 1.35) * 0.72 + Math.pow(step, 1.5) * 0.28 + (n(u * 26, phase, 0) - 0.5) * 0.07 * Math.min(1, k * 4));
    };
    const point = (i, j, side) => {
      const u = i / U, v = j / W, h = height(u) * v;
      const lean = 0.3 * Math.pow(h, 1.5);
      const along = Math.pow(Math.sin(Math.PI * Math.min(0.985, 0.03 + u * 0.95)), 0.5);
      const chip = (n(u * 13 + h * 2, h * 8, phase) - 0.5) * 0.34 * (1 - v * 0.6) * along;
      const thick = Math.pow(1 - Math.min(0.985, h * 0.95 + v * v * 0.12), 0.75) * along * (1 - Math.pow(v, 8)) + chip * (v < 1 ? 1 : 0);
      return [(u - 0.5 + lean) * L, h * H, side * Math.max(0, thick) * (T / 2) + (Math.pow(u - 0.5, 2) * 4 - 0.4) * bend * L];
    };
    const pos = [], uv = [], idx = [];
    for (const side of [1, -1]) {
      const base = pos.length / 3;
      for (let i = 0; i <= U; i++) for (let j = 0; j <= W; j++) {
        const [x, y, z] = point(i, j, side);
        pos.push(x, y, z);
        uv.push(x / (L * 1.1) + phase, (y / H) * 0.85 - (x / L) * 0.55 + z / (L * 1.2) + phase);
      }
      for (let i = 0; i < U; i++) for (let j = 0; j < W; j++) {
        const a = base + i * (W + 1) + j, b = a + W + 1;
        if (side > 0) idx.push(a, b, a + 1, b, b + 1, a + 1);
        else idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const p = new Pieza();
    p.add('vetas', geo, null, { own: true });
    return p;
  }

  /* ---------- 12, 13 y 14 · muralla, torre y puerta (en unidades de la ciudad) ---------- */

  const WALL_H = 1.5, WALL_T = 0.7;
  /**
   * La muralla entera a lo largo de una línea de puntos [x, z]. Es de una sola
   * pieza: en cada quiebre los dos tramos comparten el borde, así no se enciman.
   */
  const rampart = (pts) => piece((p) => {
    const T = WALL_T, H = WALL_H, last = pts.length - 1;
    const dir = (i) => {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az);
      return [(bx - ax) / l, (bz - az) / l];
    };
    // hacia dónde se corre cada punto para quedar a una unidad de los dos tramos que junta
    const side = pts.map((_, i) => {
      const [ax, az] = dir(Math.max(0, i - 1)), [bx, bz] = dir(Math.min(last - 1, i)), k = 1 + ax * bx + az * bz;
      return [-(az + bz) / k, (ax + bx) / k];
    });
    const at = (i, [o, y]) => [pts[i][0] + side[i][0] * o, y, pts[i][1] + side[i][1] * o];
    const mesh = (mat, pos) => p.add(mat, new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)));
    // un perfil [lado, alto] llevado a lo largo de la línea; subiendo por el lado positivo, mira hacia afuera
    const run = (mat, prof) => {
      const pos = [];
      for (let i = 0; i < last; i++) for (let j = 1; j < prof.length; j++) {
        const a = at(i, prof[j - 1]), b = at(i + 1, prof[j - 1]), c = at(i + 1, prof[j]), d = at(i, prof[j]);
        pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
      mesh(mat, pos);
    };
    const both = (mat, prof) => {
      run(mat, prof);
      run(mat, prof.map(([o, y]) => [-o, y]).reverse());
    };
    both('piedra', [[T / 2 + 0.12, 0], [T / 2, H]]);
    both('claro', [[T / 2 + 0.02, H * 0.8], [T / 2 + 0.09, H * 0.8], [T / 2 + 0.09, H * 0.8 + 0.09], [T / 2 + 0.01, H * 0.8 + 0.09]]);
    both('claro', [[T / 2 - 0.02, H - 0.03], [T / 2 + 0.03, H - 0.03], [T / 2 + 0.03, H + 0.2], [T / 2 - 0.1, H + 0.2], [T / 2 - 0.1, H + 0.04]]);
    run('losa', [[T / 2 - 0.1, H + 0.04], [0, H + 0.04], [0.1 - T / 2, H + 0.04]]);
    // las puntas, que se ven en la brecha
    for (const [i, flip] of [[0, false], [last, true]]) {
      const [a, b, c, d] = [[T / 2 + 0.12, 0], [T / 2, H + 0.03], [-T / 2, H + 0.03], [-T / 2 - 0.12, 0]].map((q) => at(i, q));
      mesh('piedra', (flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]).flat());
    }
    for (let i = 0; i < last; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax), n = Math.max(1, Math.round(len / 1.5));
      for (let j = 0; j < n; j++) p.box('piedra', 0.22, H + 0.24, T + 0.32, ax + ((bx - ax) * (j + 0.5)) / n, 0, az + ((bz - az) * (j + 0.5)) / n, ry);
    }
  });

  const crown = (p, s, y) => {
    for (const a of [0, 1, 2, 3]) {
      const ry = (a * Math.PI) / 2;
      for (const u of [-0.42, 0, 0.42]) p.box('claro', s * 0.24, s * 0.16, s * 0.12, Math.sin(ry) * s * 0.5 + Math.cos(ry) * u * s, y, Math.cos(ry) * s * 0.5 - Math.sin(ry) * u * s, ry);
    }
  };
  const wallTower = (s = 1.15, h = 2.4) => piece((p) => {
    p.loft('piedra', oct(s * 1.25, s * 1.25, s * 0.2), 0, oct(s, s, s * 0.17), h * 0.92);
    p.cornice(s, s, s * 0.17, h * 0.55, 0.12, 0.05);
    p.cornice(s, s, s * 0.17, h * 0.9, 0.22, 0.12);
    crown(p, s * 1.08, h * 0.9 + 0.22);
    for (let i = 0; i < 4; i++) p.arch((Math.sin((i * Math.PI) / 2) * s) / 2, h * 0.62, (Math.cos((i * Math.PI) / 2) * s) / 2, (i * Math.PI) / 2, 0.13, 0.36, { mullion: false, border: 0.05 });
  });

  const gate = () => piece((p) => {
    const T = wallTower(1.5, 3);
    for (const s of [-1, 1]) {
      p.use(T, s * 1.75, 0, 0);
      for (const f of [0, Math.PI]) p.banner(s * 1.75, 2.3, Math.cos(f) * 0.82, f, 0.46, 0.9);
    }
    p.box('piedra', 2.4, 2.3, 1.05);
    p.box('claro', 2.5, 0.14, 1.2, 0, 2.2, 0);
    for (const u of [-0.8, -0.27, 0.27, 0.8]) for (const s of [-1, 1]) p.box('claro', 0.28, 0.2, 0.14, u, 2.34, s * 0.52);
    for (const f of [0, Math.PI]) {
      const c = Math.cos(f);
      p.arch(0, 0, c * 0.53, f, 1.5, 1.85, { fill: 'madera', frame: 'claro', border: 0.16 });
      for (const y of [0.4, 0.95]) p.box('bronce', 1.4, 0.1, 0.06, 0, y, c * 0.7);
    }
  });

  /* ---------- 15 a 18 · casas ---------- */

  /** Fachadas pintadas: a la izquierda el frente, a la derecha un costado. */
  function facade(base, trim, seed, draw) {
    const r = rng(seed);
    const map = canvasTexture(THREE, 256, 128, (g) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = `rgba(${r() < 0.5 ? '255,240,215' : '60,30,15'},${r() * 0.1})`;
        g.fillRect(r() * 256, r() * 128, 3 + r() * 14, 1.5 + r() * 4);
      }
      g.fillStyle = 'rgba(40,24,14,0.28)';
      g.fillRect(0, 116, 256, 12);
      const win = (x, y, w, h, arched = false) => {
        for (const [pad, c] of [[3, trim], [0, '#33281f']]) {
          g.fillStyle = c;
          g.beginPath();
          if (arched) g.arc(x + w / 2, y + w / 2, w / 2 + pad, Math.PI, 0);
          else g.rect(x - pad, y - pad, w + pad * 2, 4);
          g.rect(x - pad, y + (arched ? w / 2 : -pad), w + pad * 2, h - (arched ? w / 2 : -pad) + pad);
          g.fill();
        }
        g.fillStyle = 'rgba(240,190,110,0.3)';
        g.fillRect(x + w / 2 - 0.8, y + 2, 1.6, h - 2);
      };
      const door = (x, y, w, h) => {
        win(x, y, w, h, true);
        g.fillStyle = '#6b4326';
        g.beginPath();
        g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
        g.rect(x, y + w / 2, w, h - w / 2);
        g.fill();
      };
      draw(win, door, g);
    });
    return soften(new THREE.MeshStandardMaterial({ map, roughness: 0.92 }));
  }
  /** Un bloque con el frente en +z y los costados repartidos en la fachada pintada. */
  function walls(p, mat, w, h, d) {
    const geo = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
    const uv = geo.attributes.uv;
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) uv.setX(f * 4 + k, uv.getX(f * 4 + k) * 0.5 + (f === 4 ? 0 : 0.5));
    p.add(mat, geo, null, { own: true });
  }

  /** Los cuatro tipos de casa: `{ piece, w, d }`, en unidades de la ciudad. */
  function houseKinds() {
    Object.assign(mats, {
      comun: facade('#c98a5c', '#e3b98c', 'casa-comun', (win, door) => {
        win(14, 22, 20, 26);
        win(76, 22, 20, 26);
        door(50, 72, 24, 46);
        win(18, 74, 18, 24);
        win(154, 24, 18, 24);
        win(208, 24, 18, 24);
      }),
      acomodada: facade('#d8c19a', '#f0dfbd', 'casa-rica', (win, door) => {
        for (const x of [14, 55, 96]) win(x, 10, 15, 24, true), win(x, 46, 15, 24, true);
        door(50, 82, 26, 36);
        for (const x of [150, 188, 226]) win(x, 12, 13, 22, true), win(x, 50, 13, 22, true);
      }),
      negocio: facade('#c79a6c', '#e8c79c', 'casa-negocio', (win, door, g) => {
        for (const x of [14, 54, 94]) win(x, 16, 18, 24);
        g.fillStyle = '#3a2718';
        g.fillRect(14, 66, 100, 52);
        g.fillStyle = '#a8703a';
        for (const x of [18, 50, 82]) g.fillRect(x, 96, 26, 14);
        win(160, 20, 16, 22);
        win(206, 20, 16, 22);
      }),
      deposito: facade('#c4ae8a', '#e2cfaa', 'casa-deposito', (win, door) => {
        door(14, 34, 42, 84);
        door(72, 34, 42, 84);
        win(184, 40, 12, 22);
      }),
      toldo: new THREE.MeshStandardMaterial({ color: '#a84a3a', roughness: 0.9, side: THREE.DoubleSide }),
    });
    const shed = (p, w, h, d, rise, roof, wall) => {
      // techo inclinado: bajo del lado de donde vienen las tormentas
      p.along(wall, [[d / 2, h], [-d / 2, h], [-d / 2, h + rise]], -w / 2, w / 2);
      const o = 0.06, k = rise / d;
      p.along(roof, [[d / 2 + o, h - o * k], [d / 2 + o, h - o * k + 0.07], [-d / 2 - o, h + rise + o * k + 0.07], [-d / 2 - o, h + rise + o * k]], -w / 2 - o, w / 2 + o);
    };
    return [
      { w: 0.8, d: 0.66, piece: piece((p) => {
        walls(p, 'comun', 0.8, 0.78, 0.66);
        shed(p, 0.8, 0.78, 0.66, 0.26, 'teja', 'piedra');
      }) },
      { w: 0.86, d: 0.7, piece: piece((p) => {
        walls(p, 'acomodada', 0.86, 1.15, 0.7);
        p.box('claro', 0.94, 0.05, 0.78, 0, 1.12, 0);
        p.along('claro', [[0.35, 0], [-0.35, 0], [0, 0.32]], -0.43, 0.43, 0, 1.16, 0);
        for (const s of [-1, 1]) p.along('tejado', [[s * 0.42, -0.05], [s * 0.42, 0.01], [0, 0.4], [0, 0.33]], -0.48, 0.48, 0, 1.16, 0);
      }) },
      { w: 0.84, d: 0.68, piece: piece((p) => {
        walls(p, 'negocio', 0.84, 0.82, 0.68);
        shed(p, 0.84, 0.82, 0.68, 0.2, 'tejado', 'claro');
        p.along('toldo', [[0.34, 0.5], [0.56, 0.36], [0.56, 0.32], [0.34, 0.46]], -0.36, 0.36);
      }) },
      { w: 1, d: 0.66, piece: piece((p) => {
        walls(p, 'deposito', 1, 0.56, 0.66);
        const arc = (e) => Array.from({ length: 7 }, (_, i) => [Math.cos((i / 6) * Math.PI) * (0.35 + e), Math.sin((i / 6) * Math.PI) * (0.24 + e)]);
        p.along('tejado', arc(0), -0.46, 0.46, 0, 0.55, 0);
        for (const s of [-1, 1]) p.along('claro', arc(0.035), s * 0.47 - 0.04, s * 0.47 + 0.04, 0, 0.55, 0);
      }) },
    ];
  }

  /* ---------- 19 y 20 · Cataratas Imposibles y Monumento Lanacin ---------- */

  const falls = () => piece((p) => {
    const tiers = [[2.6, 0.5], [2, 1.15], [1.4, 1.85], [0.8, 2.6]];
    tiers.forEach(([r, y], i) => {
      p.lathe('piedra', [[r + 0.08, 0], [r, y]], 0, 0, 0, 30);
      p.lathe('claro', [[r, y - 0.05], [r + 0.08, y], [r + 0.08, y + 0.16], [r - 0.12, y + 0.16], [r - 0.12, y]], 0, 0, 0, 30);
      p.lathe('agua', [[r - 0.1, 0], [0, 0.001]], 0, y + 0.08, 0, 30);
      const drop = y - (i ? tiers[i - 1][1] : 0.1);
      for (let k = 0; k < 4 && i; k++) {
        const a = (k / 4) * TAU + i * 0.75;
        p.add('cascada', new THREE.CylinderGeometry(r + 0.13, r + 0.24, drop + 0.08, 8, 1, true, a - 0.3, 0.6), place(0, y - drop / 2 + 0.1, 0));
        p.box('claro', 0.12, 0.34, 0.24, Math.sin(a - 0.34) * r, y - 0.05, Math.cos(a - 0.34) * r, a - 0.34);
        p.box('claro', 0.12, 0.34, 0.24, Math.sin(a + 0.34) * r, y - 0.05, Math.cos(a + 0.34) * r, a + 0.34);
      }
    });
  });

  const monument = () => piece((p) => {
    p.lathe('claro', [[1.5, 0], [1.5, 0.25], [1.2, 0.25], [1.2, 0.5], [0.92, 0.5], [0.92, 0.8], [0, 0.8]], 0, 0, 0, 28);
    const y = 0.8;
    // piernas y torso, la capa que cae por detrás, los brazos hacia la espada
    for (const s of [-1, 1]) p.beam('claro', [s * 0.16, y, 0], [s * 0.13, y + 0.95, 0], 0.13);
    p.lathe('claro', [[0.26, 0], [0.3, 0.15], [0.24, 0.3], [0.36, 0.78], [0.3, 0.92], [0.12, 0.98]], 0, y + 0.8, 0, 12);
    p.add('claro', new THREE.CylinderGeometry(0.4, 0.78, 1.75, 18, 1, false, Math.PI * 0.45, Math.PI * 1.1).translate(0, 0.875, -0.04), place(0, y, 0));
    p.add('claro', new THREE.SphereGeometry(0.17, 12, 10).scale(1, 1.2, 1), place(0, y + 1.98, 0.02));
    for (const s of [-1, 1]) {
      p.add('claro', new THREE.SphereGeometry(0.17, 10, 8), place(s * 0.36, y + 1.6, 0));
      p.beam('claro', [s * 0.38, y + 1.58, 0], [s * 0.36, y + 1.2, 0.16], 0.09);
      p.beam('claro', [s * 0.36, y + 1.2, 0.16], [0, y + 1.2, 0.42], 0.08);
    }
    p.box('claro', 0.16, 1.1, 0.05, 0, y, 0.42);
    p.box('claro', 0.46, 0.08, 0.1, 0, y + 1.08, 0.42);
    p.beam('claro', [0, y + 1.1, 0.42], [0, y + 1.4, 0.42], 0.05);
  });

  /* ---------- el complejo del palacio, sobre su meseta ---------- */

  /** La meseta: paredes de roca despareja, más anchas abajo, y la cima plana. */
  function plateau() {
    const n = makeNoise3('pal-meseta');
    const pts = [];
    RIM.forEach(([x, z], i) => {
      const [bx, bz] = RIM[(i + 1) % RIM.length], cuts = Math.max(1, Math.round(Math.hypot(bx - x, bz - z) / 1.4));
      for (let k = 0; k < cuts; k++) pts.push([x + ((bx - x) * k) / cuts, z + ((bz - z) * k) / cuts]);
    });
    // `oct` y `loft` recorren las plantas en este sentido
    const area = pts.reduce((a, [x, z], i) => a + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * z, 0);
    if (area < 0) pts.reverse();
    const ring = (h) => pts.map(([x, z]) => {
      const d = Math.hypot(x, z), a = Math.atan2(z, x);
      const out = (1 - h) * 4.2 + (h < 1 ? (n(x / 3.2 + 40, h * 4, z / 3.2 + 40) - 0.35) * 2.6 : 0);
      return [x + Math.cos(a) * out * (d ? 1 : 0), z + Math.sin(a) * out];
    });
    return piece((p) => {
      const levels = [-0.1, 0.16, 0.36, 0.56, 0.76, 0.93, 1];
      for (let i = 1; i < levels.length; i++) p.loft('roca', ring(levels[i - 1]), levels[i - 1] * PH, ring(levels[i]), levels[i] * PH, 0, 0, { cap: false });
      const top = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, PH, 0);
      p.add('tierra', top);
    });
  }

  /**
   * Todo el complejo: `{ meseta, edificios }` en unidades del palacio, con los
   * edificios apoyados en y = PH. `lite` deja afuera los canteros.
   */
  function complex({ lite = false } = {}) {
    const p = new Pieza();
    const y = PH + 0.02;
    p.use(mainBody(), MAIN.x, y, MAIN.z);
    p.use(entrance(), MAIN.x, y, 7);
    for (const x of [-15.4, 3.4]) p.use(ballroom(), x, y, -12.3, Math.PI);
    p.use(peopleHall(), -33, y, 0.4);
    for (const x of [-20.2, 8.2]) p.use(lodge(), x, y, 14.6);
    const walkEnd = DAIS.x - DAIS.r + 0.5, walkStart = 10.8;
    p.use(sunwalk(walkEnd - walkStart), (walkStart + walkEnd) / 2, y, 0);
    p.use(dais(), DAIS.x, y, DAIS.z);
    // explanada, patios y caminos de losa
    p.box('losa', 13, 0.12, 9, MAIN.x, y - 0.02, 15.6);
    p.box('losa', 46, 0.09, 3.4, -6, y - 0.02, 9.9);
    p.box('losa', 6, 0.08, 4, -26.5, y - 0.02, 0.4);
    // el jardín norte
    p.box('pasto', 41, 0.1, 7.4, MAIN.x, y - 0.02, -20.2);
    p.box('losa', 40.9, 0.14, 1.1, MAIN.x, y - 0.02, -20.2);
    for (const x of [-20.5, -6, 8.5]) p.box('losa', 1.28, 0.14, 7.3, x, y - 0.02, -20.2);
    p.use(fountain(), MAIN.x, y + 0.1, -20.2, 0, 1.15);
    if (!lite) {
      const beds = ['uno', 'dos', 'tres'].map((s) => planter(`cantero-${s}`));
      [-23.4, -16.6, -11.6, -0.4, 4.6, 11.6].forEach((x, i) => {
        p.use(beds[i % 3], x, y + 0.08, -22.3, 0, 0.82);
        p.use(beds[(i + 1) % 3], x, y + 0.08, -18.1, Math.PI, 0.82);
      });
    }
    return { meseta: plateau(), edificios: p };
  }

  /** Cinta sobre el suelo a lo largo de una línea (calles, río). */
  function ribbon(pts, width, y) {
    const pos = [], idx = [], uv = [];
    let run = 0;
    pts.forEach(([x, z], i) => {
      const [px, pz] = pts[Math.max(0, i - 1)], [nx, nz] = pts[Math.min(pts.length - 1, i + 1)];
      const dx = nx - px, dz = nz - pz, len = Math.hypot(dx, dz) || 1;
      if (i) run += Math.hypot(x - px, z - pz);
      const ox = (-dz / len) * (width / 2), oz = (dx / len) * (width / 2);
      pos.push(x + ox, y, z + oz, x - ox, y, z - oz);
      uv.push(run, 0, run, width);
      if (i) idx.push((i - 1) * 2, i * 2, (i - 1) * 2 + 1, (i - 1) * 2 + 1, i * 2, i * 2 + 1);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  return { mats, Pieza, V, place, mapUv, piece, complex, blade, rampart, wallTower, gate, houseKinds, falls, monument, fountain, planter, ribbon, WALL_H };
}

/** ¿Está (x, z) dentro de la línea cerrada `pts`? */
export function within(x, z, pts) {
  let ins = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}

/** Luz, cielo y niebla de cada época. */
export const LOOKS = {
  peace: { sky: ['#2a5a93', '#7fa8d2', '#dfe6ea'], fog: '#cfd9e2', sun: 2.6, sunColor: '#ffeccd', hemi: ['#dfeaff', '#9a8562', 1.25], exposure: 0.95 },
  occupied: { sky: ['#160f29', '#45305f', '#8a6c8a'], fog: '#6a5878', sun: 1.5, sunColor: '#e6bfc4', hemi: ['#a99fce', '#443a4c', 1.15], exposure: 0.95, void: true },
};
