/**
 * Las calles de Luthadel: el empedrado y el barro, y lo que hay encima (gente,
 * carruajes, carros de mano, puestos, bombas de agua y la ceniza barrida contra
 * las paredes). Todo mide en metros, con el frente hacia +z.
 *
 * Lo chico se dibuja sólo cerca de la cámara: ver `nearby`.
 */
import { canvasTexture } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';

/* ---------- lo que sólo existe cerca de la cámara ---------- */

/**
 * Copias de una pieza que se dibujan únicamente a la vista y a menos de `radius`
 * de la cámara. En el último tramo crecen desde su base, así no aparecen de golpe.
 * `walk(o, t)` mueve a las que caminan; `dye` son los materiales que se tiñen (si falta, todos).
 */
export function nearby(THREE, root) {
  const sets = [], frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere(), last = new Float32Array(16);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3();
  return {
    add(piece, mats, list, { radius = 14, bulk = 1, walk = null, dye = null } = {}) {
      if (!list.length) return;
      piece.merged();
      const meshes = Object.entries(piece.parts).map(([mat, [geo]]) => {
        const mesh = new THREE.InstancedMesh(geo, mats[mat], list.length);
        mesh.count = 0;
        mesh.frustumCulled = false;
        mesh.receiveShadow = true;
        mesh.userData.occludes = false;
        if (list[0].tint && (!dye || dye.includes(mat))) mesh.setColorAt(0, list[0].tint);
        root.add(mesh);
        return mesh;
      });
      sets.push({ meshes, list, radius, bulk, walk });
    },
    update(camera, t) {
      camera.updateMatrixWorld();
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const still = pv.elements.every((v, i) => Math.abs(v - last[i]) < 1e-5);
      last.set(pv.elements);
      frustum.setFromProjectionMatrix(pv);
      const c = camera.position;
      for (const { meshes, list, radius, bulk, walk } of sets) {
        if (still && !walk) continue;
        let n = 0;
        for (const o of list) {
          if ((o.x - c.x) ** 2 + (o.z - c.z) ** 2 + c.y ** 2 > (radius + 2) ** 2) continue;
          if (walk) walk(o, t);
          const d = Math.hypot(o.x - c.x, (o.y ?? 0) - c.y, o.z - c.z);
          if (d > radius) continue;
          ball.set(at.set(o.x, o.y ?? 0, o.z), bulk);
          if (!frustum.intersectsSphere(ball)) continue;
          const k = Math.min(1, (radius - d) / (radius * 0.14));
          if (typeof o.s === 'number') size.setScalar(o.s * k);
          else size.set(o.s[0] * k, o.s[1] * k, o.s[2] * k);
          m.compose(at, q.setFromAxisAngle(up, o.ry ?? 0), size);
          for (const mesh of meshes) {
            mesh.setMatrixAt(n, m);
            if (mesh.instanceColor) mesh.setColorAt(n, o.tint);
          }
          n++;
        }
        for (const mesh of meshes) {
          mesh.count = n;
          mesh.visible = n > 0;
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }
      }
    },
  };
}

/* ---------- el suelo de las calles ---------- */

/**
 * Textura de una calle a lo largo de x, con los bordes comidos por el barro.
 * `kind`: 'barro' (huellas, charcos y tablas), 'piedra' (adoquines gastados) o
 * 'huellas' (sólo lo que ensucia una avenida ya empedrada).
 */
function lane(THREE, seed, kind) {
  const r = rng(seed), W = 512, H = 128;
  return canvasTexture(THREE, W, H, (g) => {
    g.clearRect(0, 0, W, H);
    const wrap = (fn) => [0, -W].forEach(fn);
    const blot = (x, y, rx, ry, fill) => wrap((o) => {
      g.fillStyle = fill;
      g.beginPath();
      g.ellipse(x + o, y, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    });
    if (kind === 'barro') {
      g.fillStyle = '#4d413f';
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 900; i++) blot(r() * W, r() * H, 2 + r() * 12, 1 + r() * 3, r() < 0.55 ? 'rgba(20,14,14,0.16)' : 'rgba(190,168,156,0.08)');
      for (let i = 0; i < 90; i++) blot(r() * W, r() * H, 1.5 + r() * 3, 1.2 + r() * 2, ['#7a6d69', '#665a58', '#867975'][Math.floor(r() * 3)]);
    }
    if (kind === 'piedra') {
      g.fillStyle = '#2c2628';
      g.fillRect(0, 0, W, H);
      const rows = 13, h = H / rows;
      for (let j = 0; j < rows; j++) {
        const n = 44, w = W / n;
        for (let i = 0; i < n; i++) {
          const k = 0.72 + r() * 0.42, x = (i + (j % 2) / 2) * w;
          wrap((o) => {
            g.fillStyle = `rgb(${Math.round(112 * k)},${Math.round(101 * k)},${Math.round(101 * k)})`;
            g.beginPath();
            g.roundRect(x + o + 0.8, j * h + 0.8, w - 1.6, h - 1.6, 2.6);
            g.fill();
            g.fillStyle = 'rgba(255,225,205,0.14)';
            g.fillRect(x + o + 2.4, j * h + 1.6, w - 4.8, 1.4);
          });
        }
      }
      for (let i = 0; i < 60; i++) blot(r() * W, r() * H, 5 + r() * 26, 2 + r() * 6, 'rgba(48,40,40,0.3)');
    }
    // las huellas de los carros
    for (const y of [0.27, 0.41, 0.6, 0.74]) for (let i = 0; i < W; i += 2) {
      const a = (i / W) * Math.PI * 2, dy = Math.sin(a * 2 + y * 9) * 3 + Math.sin(a * 5 + y * 30) * 1.2, k = 0.6 + 0.4 * Math.sin(a * 3 + y * 17);
      g.fillStyle = `rgba(14,9,10,${(kind === 'barro' ? 0.42 : 0.24) * k})`;
      g.fillRect(i, y * H + dy, 2, 3.4);
      g.fillStyle = `rgba(14,9,10,${(kind === 'barro' ? 0.2 : 0.12) * k})`;
      g.fillRect(i, y * H + dy - 2.5, 2, 8.4);
    }
    // charcos que reflejan el cielo rojizo
    for (let i = 0; i < (kind === 'barro' ? 8 : 4); i++) {
      const x = r() * W, y = H * [0.27, 0.41, 0.6, 0.74][i % 4], w = 8 + r() * 13;
      const lobes = Array.from({ length: 6 }, () => [(r() - 0.5) * w * 2.6, (r() - 0.5) * w * 0.42, w * (0.35 + r() * 0.5), w * (0.14 + r() * 0.14)]);
      for (const [grow, fill] of kind === 'huellas' ? [[2, 'rgba(24,16,17,0.16)'], [0, 'rgba(54,37,42,0.3)'], [-1.6, 'rgba(84,56,54,0.3)']] : [[3, 'rgba(18,12,13,0.22)'], [1.2, 'rgba(24,16,17,0.5)'], [0, '#36252a'], [-1.6, '#4d3033']]) for (const [a, b, u, v] of lobes) if (v + grow > 0.4) blot(x + a, y + b, u + grow, v + grow, fill);
      for (const [a, b, u, v] of lobes.slice(0, 2)) blot(x + a, y + b - v * 0.2, u * 0.6, v * 0.22, 'rgba(176,104,80,0.55)');
    }
    if (kind === 'barro') for (let i = 0; i < 5; i++) { // tablas para no embarrarse
      const x = r() * W * 0.9, y = 24 + r() * 76;
      for (let q = 0; q < 3; q++) {
        g.fillStyle = ['#5c4637', '#4c392d', '#6a5241'][q];
        g.fillRect(x, y + q * 5, 34 + r() * 14, 4);
      }
    }
    // ceniza amontonada en las orillas
    for (let i = 0; i < 420; i++) {
      const side = r() < 0.5 ? r() * 0.2 : 1 - r() * 0.2;
      blot(r() * W, side * H, 3 + r() * 13, 1.5 + r() * 4, `rgba(${r() < 0.5 ? '58,53,56' : '84,77,79'},${kind === 'huellas' ? 0.3 : 0.4})`);
    }
    // y el borde se deshace
    g.globalCompositeOperation = 'destination-out';
    for (const y of [0, H]) for (let i = 0; i < 260; i++) blot(r() * W, y, 4 + r() * 12, 3 + r() * r() * 16, 'rgba(0,0,0,0.5)');
    for (const y of [0, H]) blot(W / 2, y, W, 4, '#000');
    g.globalCompositeOperation = 'source-over';
  }, { repeat: [1, 1] });
}

/** Materiales de calle. `width` es el ancho de la cinta: la textura la cruza justo. */
export function laneMaterial(THREE, air, kind, width, long) {
  const map = lane(THREE, `lu-${kind}`, kind);
  map.repeat.set(1 / long, 1 / width);
  map.offset.set(0, 0.5);
  map.anisotropy = 8;
  return air.dress(new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide }), { ash: 0 });
}

/** Las dos puntas de una cinta se desvanecen en el suelo. */
export function fadeEnds(THREE, geo) {
  const at = geo.attributes.position, uv = geo.attributes.uv, color = new Float32Array(at.count * 4).fill(1);
  let far = 0;
  for (let i = 0; i < at.count; i++) far = Math.max(far, uv.getX(i));
  const long = Math.min(0.5, far / 3);
  for (let i = 0; i < at.count; i++) color[i * 4 + 3] = Math.min(1, uv.getX(i) / long, (far - uv.getX(i)) / long);
  geo.setAttribute('color', new THREE.BufferAttribute(color, 4));
  return geo;
}

/* ---------- la gente y las cosas ---------- */

export function streetLife(THREE, air, { Pieza, place, mats, barrel, crate, logs }) {
  // sin las variaciones de las casas: a alguien que camina, el color no le puede cambiar
  const plain = (o) => air.dress(new THREE.MeshLambertMaterial(o), { ash: 0.12 });
  const skin = plain({ color: '#a87c66' });
  const M = {
    ...mats, piel: skin, ropa: plain({ color: '#ffffff' }), oscuro: plain({ color: '#2b2427' }), palo: plain({ color: '#6a4f3c' }), saco: plain({ color: '#85735f' }),
    pelo: plain({ color: '#ffffff' }), farolito: new THREE.MeshBasicMaterial({ color: '#ffb457' }),
    monton: air.dress(new THREE.MeshLambertMaterial({ color: '#5a5457' }), { ash: 0 }),
    lona: air.dress(new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), { ash: 0.25 }),
  };
  const head = (p, y = 1.55, z = 0) => p.add('piel', new THREE.IcosahedronGeometry(0.15, 0), place(0, y, z));
  const legs = (p) => {
    for (const k of [-1, 1]) p.box('oscuro', 0.15, 0.75, 0.18, k * 0.11, 0, k * 0.1);
    return p;
  };
  const arms = (p, y = 0.78, z = 0.12) => {
    for (const k of [-1, 1]) p.beam('ropa', [k * 0.25, 1.28, 0], [k * 0.27, y, z], 0.07);
    return p;
  };
  const body = (p, prof) => p.lathe('ropa', prof, 0, 0, 0, 6);

  const folk = {
    /** Trabajador skaa: blusón y gorra, un poco encorvado. */
    obrero: () => head(arms(body(legs(new Pieza()), [[0.24, 0.6], [0.22, 0.95], [0.27, 1.25], [0.08, 1.45]])), 1.55, 0.07).lathe('oscuro', [[0.18, 0], [0.14, 0.12], [0, 0.14]], 0, 1.6, 0.07, 6),
    /** Mujer skaa, con pañuelo y canasto. */
    mujer: () => {
      const p = head(arms(body(new Pieza(), [[0.36, 0.05], [0.2, 0.9], [0.24, 1.2], [0.07, 1.42]]), 0.95, 0.24), 1.5, 0.05);
      return p.lathe('saco', [[0.19, 0], [0.13, 0.15], [0, 0.18]], 0, 1.48, 0.02, 6).lathe('palo', [[0.13, 0], [0.2, 0.2]], 0, 0.85, 0.3, 6);
    },
    /** Con una bolsa al hombro. */
    carga: () => head(arms(body(legs(new Pieza()), [[0.24, 0.6], [0.22, 0.95], [0.26, 1.2], [0.08, 1.36]]), 1.1, 0.2), 1.4, 0.16).add('saco', new THREE.IcosahedronGeometry(0.34, 0).scale(1, 1.25, 0.8), place(0.06, 1.3, -0.26)),
    /** Noble de levita y galera. */
    noble: () => head(arms(body(legs(new Pieza()), [[0.3, 0.42], [0.2, 0.95], [0.27, 1.3], [0.08, 1.5]])), 1.63).lathe('oscuro', [[0.25, 0], [0.15, 0.02], [0.16, 0.26], [0, 0.27]], 0, 1.7, 0, 7),
    /** Dama de vestido ancho, con sombrilla para la ceniza. */
    dama: () => {
      const p = head(arms(body(new Pieza(), [[0.55, 0.04], [0.4, 0.5], [0.16, 1], [0.21, 1.25], [0.06, 1.42]]), 1.1, 0.2), 1.52);
      return p.beam('oscuro', [0.27, 1.05, 0.2], [0.18, 2.15, 0.05], 0.025).lathe('ropa', [[0.62, 0], [0.36, 0.2], [0, 0.3]], 0.18, 1.98, 0.05, 8);
    },
    /** Obligador del Ministerio, de túnica gris hasta el suelo. */
    obligador: () => head(body(new Pieza(), [[0.34, 0.03], [0.24, 0.9], [0.27, 1.32], [0.1, 1.52]]), 1.62).box('ropa', 0.62, 0.22, 0.26, 0, 1, 0.16),
    /** Skaa que barre la ceniza. */
    barrendero: () => head(arms(body(legs(new Pieza()), [[0.24, 0.6], [0.22, 0.95], [0.27, 1.22], [0.08, 1.4]]), 0.95, 0.32), 1.48, 0.1)
      .beam('palo', [0.06, 1.4, 0.2], [0, 0.12, 0.72], 0.03).lathe('saco', [[0.2, 0], [0.06, 0.32]], 0, 0.01, 0.74, 5).lathe('oscuro', [[0.18, 0], [0.13, 0.12], [0, 0.14]], 0, 1.53, 0.1, 6),
    /** Guardia con lanza y escudo. */
    guardia: () => head(arms(body(legs(new Pieza()), [[0.28, 0.5], [0.23, 0.95], [0.3, 1.32], [0.1, 1.5]])), 1.62).lathe('hierro', [[0.19, 0], [0.15, 0.16], [0, 0.24]], 0, 1.66, 0, 7)
      .beam('palo', [0.36, 0, 0.12], [0.36, 2.5, 0.12], 0.03).lathe('hierro', [[0.07, 0], [0, 0.34]], 0.36, 2.5, 0.12, 4).box('palo', 0.5, 0.8, 0.06, -0.34, 0.55, 0.22),
  };

  const wheel = (p, x, z, r) => {
    p.add('oscuro', new THREE.CylinderGeometry(r, r, 0.12, 10).rotateZ(Math.PI / 2), place(x, r, z));
    return p.add('palo', new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.16, 8).rotateZ(Math.PI / 2), place(x, r, z));
  };
  /** Caballo de tiro. */
  function horse(p, x, z) {
    p.add('pelo', new THREE.CylinderGeometry(0.34, 0.38, 1.6, 7).rotateX(Math.PI / 2), place(x, 1.25, z));
    p.beam('pelo', [x, 1.35, z + 0.65], [x, 2.05, z + 1.12], 0.2).beam('pelo', [x, 2.1, z + 1.02], [x, 1.78, z + 1.55], 0.14);
    for (const [a, b] of [[-0.2, 0.6], [0.2, 0.68], [-0.2, -0.66], [0.2, -0.58]]) p.beam('pelo', [x + a, 0, z + b * 1.08], [x + a, 1.1, z + b], 0.09);
    p.beam('oscuro', [x, 1.45, z - 0.78], [x, 0.7, z - 1], 0.08).beam('oscuro', [x, 1.62, z + 0.62], [x, 2.24, z + 0.98], 0.08);
    return p.lathe('oscuro', [[0.42, 0], [0.42, 0.12]], x, 1.2, z + 0.5, 7);
  }

  const things = {
    /** Carruaje cerrado de las casas nobles. */
    carruaje: () => {
      const p = new Pieza();
      for (const k of [-1, 1]) wheel(wheel(p, k * 0.85, -1.9, 0.62), k * 0.8, 0.5, 0.46);
      p.loft('ropa', [[0.7, 0.35], [-0.7, 0.35], [-0.7, -1.75], [0.7, -1.75]], 0.7, [[0.82, 0.5], [-0.82, 0.5], [-0.82, -1.95], [0.82, -1.95]], 1.4);
      p.box('ropa', 1.64, 0.9, 2.45, 0, 1.4, -0.72).box('oscuro', 1.86, 0.14, 2.7, 0, 2.3, -0.72).box('oscuro', 1.2, 0.12, 1.8, 0, 2.44, -0.72);
      for (const z of [-1.3, -0.2]) p.box('farolito', 1.68, 0.44, 0.5, 0, 1.62, z);
      p.box('oscuro', 1.3, 0.5, 0.6, 0, 1, 0.85).box('oscuro', 1.3, 0.1, 0.7, 0, 0.65, 1.2);
      for (const k of [-1, 1]) p.box('farolito', 0.18, 0.3, 0.18, k * 0.92, 1.6, 0.6).beam('palo', [k * 0.16, 0.9, 1.1], [k * 0.16, 1.05, 3.9], 0.05);
      p.use(folk.noble(), 0, 1, 0.9, 0, 0.85);
      return horse(horse(p, -0.5, 2.9), 0.5, 2.9);
    },
    /** Carro de carga, con carbón y bolsas. */
    carreta: () => {
      const p = new Pieza();
      for (const k of [-1, 1]) wheel(wheel(p, k * 0.95, -1.7, 0.62), k * 0.95, 0.1, 0.55);
      p.box('palo', 1.7, 0.14, 3.2, 0, 0.8, -0.7).box('oscuro', 1.5, 0.3, 2.9, 0, 0.94, -0.7);
      for (const k of [-1, 1]) p.box('palo', 0.1, 0.55, 3.2, k * 0.85, 0.9, -0.7);
      p.box('palo', 1.7, 0.55, 0.1, 0, 0.9, -2.28).box('palo', 1.7, 0.7, 0.1, 0, 0.9, 0.9);
      for (const [x, z, s] of [[-0.35, -1.6, 0.5], [0.35, -1.2, 0.55], [-0.2, -0.5, 0.52], [0.4, 0.1, 0.45]]) p.add('saco', new THREE.IcosahedronGeometry(s, 0).scale(1, 0.75, 1.1), place(x, 1.4, z, x * 3));
      for (const k of [-1, 1]) p.beam('palo', [k * 0.45, 0.85, 0.9], [k * 0.45, 1.1, 3.4], 0.05);
      return horse(p, 0, 2.3).use(folk.obrero(), 0.1, 1, 0.55, 0, 0.9);
    },
    /** Carro de mano, apoyado. */
    carro: () => {
      const p = new Pieza();
      for (const k of [-1, 1]) wheel(p, k * 0.62, 0, 0.42);
      p.box('palo', 1.05, 0.1, 1.7, 0, 0.55, 0);
      for (const k of [-1, 1]) p.box('palo', 0.08, 0.36, 1.7, k * 0.5, 0.6, 0).beam('palo', [k * 0.4, 0.6, 0.8], [k * 0.36, 0.32, 1.9], 0.04);
      return p.add('monton', new THREE.IcosahedronGeometry(0.55, 0).scale(0.85, 0.55, 1.35), place(0, 0.78, 0));
    },
    /** Puesto de mercado, con su lona. */
    puesto: () => {
      const p = new Pieza();
      for (const a of [-1, 1]) for (const b of [-1, 1]) p.box('palo', 0.12, b > 0 ? 2.2 : 2.7, 0.12, a * 1.45, 0, b * 0.95);
      p.along('lona', [[1.35, 2.05], [1.35, 2.13], [-1.15, 2.86], [-1.15, 2.78]], -1.7, 1.7);
      p.box('palo', 2.9, 0.12, 1.1, 0, 0.85, 0.5).box('saco', 2.8, 0.7, 0.06, 0, 0.15, 1.04);
      const r = rng('puesto');
      for (let i = 0; i < 6; i++) p.add(['saco', 'ladrillo', 'monton', 'claro'][i % 4], new THREE.IcosahedronGeometry(0.2 + r() * 0.08, 0).scale(1, 0.8, 1), place(-1.15 + i * 0.46, 1.08, 0.35 + (i % 2) * 0.35));
      p.box('farolito', 0.18, 0.26, 0.18, 1.2, 1.85, 1.05);
      const seller = folk.mujer();
      seller.parts.palo.push(...seller.parts.ropa); // no va del color de la lona
      delete seller.parts.ropa;
      return crate(barrel(p, -1.9, 0.4), 1.95, 0.2, 0.7, 0.3).use(seller, 0.2, 0, -0.45);
    },
    /** Bomba de agua con su pileta. */
    bomba: () => new Pieza().box('piedra', 1.7, 0.6, 1, 0, 0, 0.55).box('agua', 1.4, 0.03, 0.7, 0, 0.6, 0.55).box('claro', 0.55, 1.1, 0.55, 0, 0, -0.3)
      .lathe('hierro', [[0.15, 1.1], [0.13, 1.75], [0.2, 1.8], [0, 2]], 0, 0, -0.3, 7).beam('hierro', [0, 1.5, -0.3], [0, 1.4, 0.3], 0.05).beam('hierro', [0, 1.85, -0.3], [0.75, 1.3, -0.35], 0.04),
    barriles: () => logs(crate(barrel(barrel(barrel(new Pieza(), 0, 0), 0.75, 0.12, 0.9), 0.36, 0.62, 0.8), -0.85, 0.1, 0.8, 0.35), 1.4, 0.1, 4),
    cajas: () => crate(crate(crate(barrel(new Pieza(), 1, 0.1), 0, 0, 0.95, 0.15), 0, 0, 0.66, 0.7, 0.76), -0.85, 0.2, 0.7, -0.4),
    /** Montón de ceniza barrida. */
    ceniza: () => new Pieza().lathe('monton', [[1, -0.02], [0.72, 0.16], [0.36, 0.32], [0, 0.4]], 0, 0, 0, 7),
    /** Ropa tendida de vereda a vereda. */
    soga: () => {
      const p = new Pieza();
      const y = (u) => 5.3 + u * u * 0.09;
      for (let i = 0; i < 4; i++) p.beam('oscuro', [-3 + i * 1.5, y(-3 + i * 1.5), 0], [-1.5 + i * 1.5, y(-1.5 + i * 1.5), 0], 0.025);
      for (let i = 0; i < 6; i++) p.box('lona', 0.55 + (i % 3) * 0.12, 0.7 + (i % 2) * 0.35, 0.03, -2.1 + i * 0.84, y(-2.1 + i * 0.84) - 0.72 - (i % 2) * 0.35, 0);
      return p;
    },
  };
  return { folk, things, mats: M };
}
