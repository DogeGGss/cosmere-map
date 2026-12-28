/**
 * Las piezas de Azimir en 3D: las casas, el Palacio de Bronce, la cúpula del
 * Gran Mercado, los árboles (de los que crecen y de bronce), la gente y lo que
 * deja el asedio. Unidades: una unidad = 5 del plano. Todas tienen la base en
 * y = 0 y el frente hacia +z. Las láminas están en azimir-laminas.js.
 */
import { toolkit, oct, ngon, scaled, soften, earth } from '../../../art/piezas3d.js';
import { rng, makeNoise3 } from '../../../art/random.js';
import { facadeSheet, bayUv, clothSheet, clothUv, CLOTH_COUNT, pavingSheet, roofSheet, plateSheet, reflections, hallSheet, domeSheet } from './azimir-laminas.js';

const TAU = Math.PI * 2;
export const FLOOR = 0.66; // alto de un piso de las casas

export function azimirKit(THREE, look) {
  const { Pieza, V, place } = toolkit(THREE);
  const piece = (fn) => {
    const p = new Pieza();
    fn(p);
    return p;
  };

  /* ---------- materiales ---------- */

  const mirror = reflections(THREE, look.mirror);
  const std = (o) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.92, ...o });
    return o.map ? soften(m) : m;
  };
  const metal = (o) => std({ metalness: 0.78, roughness: 0.36, envMap: mirror, envMapIntensity: look.shine, ...o });
  const soot = look.siege ? 0.62 : 1;
  const facade = facadeSheet(THREE);
  const mats = {
    muro: std({ map: facade }),
    quemado: std({ map: facade, color: '#b8a594' }),
    carbon: std({ color: '#574a42', roughness: 1 }),
    azotea: std({ map: scaled(roofSheet(THREE), 1.6) }),
    claro: std({ color: '#e6d5b0' }),
    revoque: std({ color: '#d8c49c' }),
    piedra: std({ color: '#c4a577' }),
    bronce: metal({ color: '#b8874f' }),
    patina: metal({ color: '#7f9a80', metalness: 0.45, roughness: 0.6 }), // bronce viejo
    plancha: metal({ map: scaled(plateSheet(THREE), 1.5), color: '#d3c3b2', metalness: 0.6, roughness: 0.42 }),
    oro: metal({ color: '#dcb673', roughness: 0.28 }),
    rojizo: metal({ map: domeSheet(THREE), color: new THREE.Color('#b56f48').multiplyScalar(soot), roughness: look.siege ? 0.55 : 0.34 }),
    hueco: new THREE.MeshBasicMaterial({ map: scaled(hallSheet(THREE, look.hall, look.hallPower), 4.4) }), // el mercado por dentro
    sombra: new THREE.MeshBasicMaterial({ map: scaled(hallSheet(THREE, ['#6a4420', '#ffc46a'], 0.6), 4.4) }), // los demás salones
    vidrio: std({ color: '#3a2817', roughness: 0.3, emissive: '#a86a28', emissiveIntensity: look.windows }),
    luz: new THREE.MeshBasicMaterial({ color: look.gate ?? '#241710' }),
    losa: std({ map: scaled(pavingSheet(THREE), 4.8) }),
    bordillo: std({ color: '#a98a5c' }),
    agua: std({ color: '#3f9cae', roughness: 0.08, metalness: 0.2, envMap: mirror, envMapIntensity: 0.8 }),
    tela: std({ map: clothSheet(THREE), side: THREE.DoubleSide }),
    ropa: std({ color: '#ffffff' }),
    piel: std({ color: '#5a3823' }),
    madera: std({ color: '#76502f' }),
    hoja: std({ map: scaled(earth(THREE, 'azimir-hoja', '#40602c', '#86a04a'), 0.9) }),
    pasto: std({ map: scaled(earth(THREE, 'azimir-pasto', '#66773a', '#94994f'), 5) }),
    caparazon: std({ map: scaled(earth(THREE, 'azimir-chull', '#6a5540', '#a48a66'), 0.8) }),
  };

  /* ---------- formas ---------- */

  /** Una tanda de cuadriláteros con su lugar en la lámina: [a, b, c, d] en sentido antihorario vistos de frente. */
  class Quads {
    constructor() {
      this.pos = [];
      this.uv = [];
    }
    push([a, b, c, d], [u0, v0, u1, v1]) {
      this.pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      this.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    }
    into(p, mat, m = null) {
      if (!this.pos.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
      p.add(mat, g, m, { own: true });
    }
  }
  /** Los cuatro lados de un rectángulo, de izquierda a derecha vistos desde afuera: sur, este, norte, oeste. */
  const sides = (w, d, x = 0, z = 0) => {
    const [l, r, b, f] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
    return { s: [[l, f], [r, f]], e: [[r, f], [r, b]], n: [[r, b], [l, b]], o: [[l, b], [l, f]] };
  };

  /**
   * Paredes de una casa. `plan`: por piso, qué paños lleva cada lado:
   * [{ s: 'puerta ventana', e: '…', n: '…', o: '…' }, …].
   */
  function walls(p, w, d, plan, style, { x = 0, z = 0, y = 0, high = FLOOR, inward = false } = {}) {
    const q = new Quads();
    const four = sides(w, d, x, z);
    plan.forEach((level, k) => {
      const y0 = y + k * high, y1 = y0 + high;
      for (const [side, kinds] of Object.entries(level)) {
        let [a, b] = four[side];
        if (inward) [a, b] = [b, a];
        const list = kinds.split(' '), at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        list.forEach((kind, i) => {
          const [ax, az] = at(i / list.length), [bx, bz] = at((i + 1) / list.length);
          q.push([[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]], bayUv(kind, style));
        });
      }
    });
    q.into(p, 'muro');
  }
  const same = (kinds) => ({ s: kinds, e: kinds, n: kinds, o: kinds });

  /** Azotea con su pretil, del mismo tono que el piso: más claro, de lejos titila. Las almenas van aparte (`crest`), que sólo se dibujan de cerca. */
  function terrace(p, w, d, y, { x = 0, z = 0, h = 0.17, t = 0.13 } = {}) {
    p.add('azotea', new THREE.PlaneGeometry(w - t, d - t).rotateX(-Math.PI / 2), place(x, y + 0.03, z));
    p.rim('revoque', oct(w + 0.05, d + 0.05), oct(w - t * 2, d - t * 2), y - 0.03, h + 0.03, x, z);
  }
  /** Almenas escalonadas sobre el pretil. */
  function crest(p, w, d, y, { x = 0, z = 0, step = 0.26 } = {}) {
    for (const [[ax, az], [bx, bz]] of Object.values(sides(w - 0.04, d - 0.04, x, z))) {
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(len / step)), ry = Math.atan2(-(bz - az), bx - ax);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, cx = ax + (bx - ax) * u, cz = az + (bz - az) * u;
        p.box('revoque', 0.15, 0.06, 0.07, cx, y, cz, ry);
        p.box('revoque', 0.075, 0.06, 0.07, cx, y + 0.06, cz, ry);
      }
    }
  }

  const ONION = [[0.9, 0], [0.99, 0.16], [1, 0.32], [0.93, 0.54], [0.78, 0.76], [0.56, 0.95], [0.33, 1.1], [0.14, 1.24], [0.04, 1.4]];
  const ROUND = [[1, 0], [0.985, 0.17], [0.93, 0.36], [0.83, 0.54], [0.69, 0.7], [0.5, 0.84], [0.28, 0.94], [0.05, 0.99]];
  /** Cúpula, lisa o gallonada (`lobes` gajos). `shape`: ONION o ROUND. */
  function dome(p, mat, r, y, { x = 0, z = 0, tall = 1, shape = ROUND, lobes = 0, deep = 0.06, seg = 20, rows = 9 } = {}) {
    const curve = new THREE.CatmullRomCurve3(shape.map(([a, b]) => V(a, b, 0)));
    const prof = curve.getPoints(rows), n = lobes ? lobes * 4 : seg, pos = [], idx = [], uv = [];
    for (const [j, { x: a, y: b }] of prof.entries()) for (let i = 0; i <= n; i++) {
      uv.push(i / n, j / rows);
      const t = (i / n) * TAU, k = lobes ? 1 - deep + deep * 2 * Math.abs(Math.sin((t * lobes) / 2)) : 1;
      pos.push(Math.cos(t) * a * r * k, b * r * tall, Math.sin(t) * a * r * k);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i, b = a + n + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    // la primera y la última columna son la misma: sin esto se ve la costura
    const N = g.attributes.normal;
    for (let j = 0; j <= rows; j++) {
      const a = j * (n + 1), b = a + n, s = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
      N.setXYZ(a, s.x, s.y, s.z);
      N.setXYZ(b, s.x, s.y, s.z);
    }
    p.add(mat, g, place(x, y, z), { own: mat === 'rojizo' });
    return y + prof.at(-1).y * r * tall;
  }
  /** Remate: una aguja con dos bolas. */
  const needle = (p, x, y, z, s, mat = 'oro') => p.lathe(mat, [[0.2, -0.12], [0.14, 0.05], [0.07, 0.12], [0.2, 0.3], [0.2, 0.42], [0.06, 0.58], [0.11, 0.7], [0.1, 0.8], [0.035, 0.92], [0, 1.9]].map(([a, b]) => [a * s, b * s]), x, y, z, 8);
  /** Tambor y cúpula, para una azotea. */
  function cupola(p, r, y, { x = 0, z = 0, drum = 0.24, mat = 'bronce', onion = false, seg = 16 } = {}) {
    p.prism(r < 0.8 && mat !== 'oro' ? 'revoque' : 'claro', ngon(r * 1.14, 8), y, drum, x, z);
    const top = dome(p, mat, r, y + drum, { x, z, shape: onion ? ONION : ROUND, seg, rows: 7, tall: onion ? 1 : 0.92 });
    needle(p, x, top - 0.02, z, r * 0.42, mat === 'revoque' ? 'claro' : 'oro');
  }

  /** Portal con arco apuntado, más alto que la casa: la entrada de los edificios grandes. */
  function iwan(p, w, h, d, { x = 0, y = 0, z = 0, ry = 0, wall = 'claro', fill = 'sombra', trim = 'oro' } = {}) {
    const m = place(x, y, z, ry), hw = w / 2, o = w * 0.31, spring = h * 0.5, tip = h * 0.8;
    // `f` = -1 lo recorre al revés: el contorno y el hueco tienen que girar distinto para que se vea el espesor
    const arch = (s, k, f = 1) => {
      const e = o * k * f, y1 = spring + (tip - spring) * 0.66;
      s.moveTo(-e, 0);
      s.lineTo(-e, spring);
      s.quadraticCurveTo(-e, y1, 0, tip + (k - 1) * o);
      s.quadraticCurveTo(e, y1, e, spring);
      s.lineTo(e, 0);
      return s;
    };
    const front = new THREE.Shape([[-hw, 0], [hw, 0], [hw, h], [-hw, h]].map(([a, b]) => new THREE.Vector2(a, b)));
    front.holes.push(arch(new THREE.Path(), 1));
    p.add(wall, new THREE.ExtrudeGeometry(front, { depth: d, bevelEnabled: false, curveSegments: 7 }).translate(0, 0, -d), m);
    p.add(fill, new THREE.ShapeGeometry(arch(new THREE.Shape(), 1.02), 7).translate(0, 0, -d * 0.72), m);
    const band = arch(new THREE.Shape(), 1.16, -1);
    band.holes.push(arch(new THREE.Path(), 1));
    p.add(trim, new THREE.ExtrudeGeometry(band, { depth: 0.05, bevelEnabled: false, curveSegments: 7 }), m);
    p.add('claro', new THREE.BoxGeometry(w + 0.12, h * 0.05, d + 0.14).translate(0, h * 1.02, -d / 2), m);
  }

  /** Toldo de tela sobre cuatro palos. */
  function awning(p, w, d, y, h, cloth, { x = 0, z = 0, ry = 0, drop = 0.1 } = {}) {
    const q = new Quads(), a = w / 2, b = d / 2;
    q.push([[-a, h - drop, b], [a, h - drop, b], [a, h, -b], [-a, h, -b]], clothUv(cloth));
    q.into(p, 'tela', place(x, y, z, ry));
    const c = Math.cos(ry), s = Math.sin(ry);
    for (const [px, pz] of [[-a, b], [a, b], [a, -b], [-a, -b]]) p.box('madera', 0.035, pz > 0 ? h - drop : h, 0.035, x + px * c + pz * s, y, z - px * s + pz * c);
  }
  const rug = (p, w, d, y, cloth, x, z, ry = 0) => {
    const q = new Quads(), a = w / 2, b = d / 2;
    q.push([[-a, 0, b], [a, 0, b], [a, 0, -b], [-a, 0, -b]], clothUv(cloth));
    q.into(p, 'tela', place(x, y, z, ry));
  };

  /** Copa: varias bolas de follaje con las normales de una sola, así no se les ven los triángulos. */
  function crown(p, mat, r, y, x = 0, z = 0, seed = 'copa', flat = 0.82) {
    const rr = rng(seed);
    for (let i = 0; i < 5; i++) {
      const a = (i / 4) * TAU + rr(), out = i === 4 ? 0 : r * 0.46, s = i === 4 ? r * 0.78 : r * (0.52 + rr() * 0.14);
      const g = new THREE.IcosahedronGeometry(s, 1), c = V(Math.cos(a) * out, (i === 4 ? 0.26 : rr() * 0.12) * r, Math.sin(a) * out);
      g.translate(c.x, c.y * flat, c.z);
      const P = g.attributes.position, N = g.attributes.normal, v = V();
      for (let k = 0; k < P.count; k++) {
        v.fromBufferAttribute(P, k).multiplyScalar(0.55).add(V(P.getX(k) - c.x, P.getY(k) - c.y * flat, P.getZ(k) - c.z)).normalize();
        N.setXYZ(k, v.x, v.y, v.z);
      }
      p.add(mat, g, place(x, y, z));
    }
  }
  const trunk = (p, mat, r, h, x = 0, z = 0) => p.add(mat, new THREE.CylinderGeometry(r * 0.7, r, h, 6, 1, true).translate(0, h / 2, 0), place(x, 0, z));
  const trees = {
    redondo: () => piece((p) => { trunk(p, 'madera', 0.07, 0.62); crown(p, 'hoja', 0.52, 0.86, 0, 0, 'az-redondo'); }),
    ancho: () => piece((p) => { trunk(p, 'madera', 0.08, 0.95); crown(p, 'hoja', 0.78, 1.06, 0, 0, 'az-ancho', 0.42); }),
    alto: () => piece((p) => {
      trunk(p, 'madera', 0.05, 0.3);
      p.lathe('hoja', [[0.04, 0.2], [0.24, 0.42], [0.28, 0.78], [0.2, 1.3], [0.08, 1.8], [0, 2]], 0, 0, 0, 10);
    }),
    /** De bronce: ramas en candelabro y hojas como discos. */
    bronce: () => piece((p) => {
      trunk(p, 'bronce', 0.09, 0.8);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU, up = 1.12 + (i % 2) * 0.32, out = 0.5 - (i % 2) * 0.16;
        p.beam('bronce', [0, 0.72, 0], [Math.cos(a) * out, up, Math.sin(a) * out], 0.03);
        p.add('oro', new THREE.SphereGeometry(0.23, 8, 6).scale(1, 0.5, 1), place(Math.cos(a) * out, up, Math.sin(a) * out));
      }
      p.beam('bronce', [0, 0.72, 0], [0, 1.6, 0], 0.035);
      p.add('oro', new THREE.SphereGeometry(0.26, 8, 6).scale(1, 0.6, 1), place(0, 1.66, 0));
    }),
    mata: () => piece((p) => crown(p, 'hoja', 0.3, 0.12, 0, 0, 'az-mata', 0.7)),
  };

  /* ---------- las casas ---------- */

  const W = 2.12, D = 2.04; // la casa común; la larga y las grandes ocupan dos y cuatro
  const hut = (p, y, x, z, style) => {
    walls(p, 0.62, 0.62, [{ s: 'liso', e: 'liso', n: 'liso', o: 'liso' }], style, { x, z, y, high: 0.42 });
    p.box('revoque', 0.7, 0.05, 0.7, x, y + 0.42, z);
  };
  /**
   * Cada casa: `body` (se dibuja siempre) y `trims` (almenas, macetas, toldos: sólo de cerca).
   * `size` es lo que ocupa en el suelo.
   */
  const HOUSES = {
    /** Dos pisos y azotea. */
    cubo: (s) => ({
      size: [W, D],
      body(p) {
        walls(p, W, D, [{ s: 'ventana puerta', e: 'ciego ventana', n: 'liso ciego', o: 'ventana ciego' }, { s: 'celosia gemelas', e: 'ventana ventana', n: 'gemelas liso', o: 'ventana ventana' }], s);
        terrace(p, W, D, FLOOR * 2);
        hut(p, FLOOR * 2, -0.6, -0.56, s);
        rug(p, 0.8, 0.56, FLOOR * 2 + 0.05, s * 2, 0.4, 0.5);
      },
      trims(p) {
        crest(p, W, D, FLOOR * 2 + 0.17);
        awning(p, 1, 0.8, FLOOR * 2 + 0.03, 0.5, s * 2 + 1, { x: 0.38, z: -0.42 });
        for (const x of [-0.8, -0.5]) p.lathe('piedra', [[0.05, 0], [0.09, 0.08], [0.06, 0.18]], x, FLOOR * 2 + 0.03, 0.75, 7);
      },
    }),
    /** Con su cúpula de bronce. */
    cupula: (s) => ({
      size: [W, D],
      body(p) {
        walls(p, W, D, [{ s: 'pano puerta pano', e: 'ventana ventana', n: 'liso liso', o: 'ventana ventana' }, { s: 'gemelas celosia gemelas', e: 'gemelas gemelas', n: 'ventana ventana', o: 'gemelas gemelas' }], s);
        terrace(p, W, D, FLOOR * 2);
        cupola(p, 0.7, FLOOR * 2 + 0.03, { drum: 0.3, onion: s % 2 === 1, mat: s === 1 ? 'patina' : 'bronce' });
      },
      trims(p) {
        crest(p, W, D, FLOOR * 2 + 0.17);
        for (const a of [-1, 1]) for (const b of [-1, 1]) needle(p, a * 0.94, FLOOR * 2 + 0.26, b * 0.9, 0.17);
      },
    }),
    /** Una casa baja con una torre en la esquina. */
    torre: (s) => ({
      size: [W, D],
      body(p) {
        walls(p, W, D, [{ s: 'ventana puerta', e: 'ciego ventana', n: 'liso liso', o: 'gemelas liso' }], s);
        terrace(p, W, D, FLOOR);
        const o = { x: -0.44, z: -0.4 };
        walls(p, 1.12, 1.12, [same('ventana'), same('gemelas'), same('pano')], s, { ...o, y: FLOOR });
        terrace(p, 1.12, 1.12, FLOOR * 4, o);
        for (const a of [-1, 1]) for (const b of [-1, 1]) p.add('claro', new THREE.ConeGeometry(0.11, 0.42, 4), place(o.x + a * 0.5, FLOOR * 4 + 0.34, o.z + b * 0.5, Math.PI / 4));
        cupola(p, 0.34, FLOOR * 4 + 0.03, { ...o, drum: 0.16 });
      },
      trims(p) {
        crest(p, W, D, FLOOR + 0.17);
        awning(p, 0.9, 1.2, FLOOR + 0.03, 0.5, s + 4, { x: 0.55, z: 0.1 });
      },
    }),
    /** Escalonada: el piso de arriba deja una terraza con galería. */
    escalonada: (s) => ({
      size: [W, D],
      body(p) {
        walls(p, W, D, [{ s: 'tienda tienda', e: 'liso ventana', n: 'liso puerta', o: 'ventana liso' }], s);
        terrace(p, W, D, FLOOR);
        const o = { z: -0.44 };
        walls(p, W - 0.12, 1.06, [{ s: 'gemelas puerta gemelas', e: 'ventana', n: 'ventana ventana', o: 'ventana' }, { s: 'celosia celosia', e: 'gemelas', n: 'liso ventana', o: 'gemelas' }], s, { ...o, y: FLOOR });
        // bóveda de punta a punta
        const arc = Array.from({ length: 9 }, (_, i) => [Math.cos((i / 8) * Math.PI) * 0.5, Math.sin((i / 8) * Math.PI) * 0.36]);
        p.box('claro', W, 0.07, 1.16, 0, FLOOR * 3, o.z);
        p.along('azotea', arc, -W / 2 + 0.12, W / 2 - 0.12, 0, FLOOR * 3 + 0.07, o.z);
      },
      trims(p) {
        crest(p, W, D, FLOOR + 0.17);
        awning(p, 1.7, 0.6, FLOOR + 0.03, 0.46, s * 2 + 2, { z: 0.44 });
      },
    }),
    /** Casa de patio, con un árbol adentro. */
    patio: (s) => ({
      size: [W, D],
      body(p) {
        const c = 0.94;
        walls(p, W, D, [{ s: 'liso puerta liso', e: 'ciego liso', n: 'liso ventana', o: 'liso ciego' }, { s: 'ventana celosia ventana', e: 'ventana ventana', n: 'ventana liso', o: 'ventana ventana' }], s);
        walls(p, c, c, [same('tienda'), same('gemelas')], s, { inward: true });
        const y = FLOOR * 2;
        p.rim('azotea', oct(W, D), oct(c, c), y - 0.02, 0.05);
        p.rim('revoque', oct(W + 0.05, D + 0.05), oct(W - 0.26, D - 0.26), y - 0.03, 0.2);
        p.rim('revoque', oct(c + 0.2, c + 0.2), oct(c - 0.02, c - 0.02), y, 0.14);
        p.box('losa', c, 0.05, c);
        trunk(p, 'madera', 0.045, 1.1);
        crown(p, 'hoja', 0.42, 1.24, 0, 0, `az-patio${s}`);
      },
      trims(p) {
        crest(p, W, D, FLOOR * 2 + 0.17);
      },
    }),
    /** Hilera de tiendas con tres cúpulas o tres bóvedas. */
    larga: (s) => ({
      size: [4.6, D],
      body(p) {
        walls(p, 4.6, D, [{ s: 'tienda tienda puerta tienda tienda', e: 'liso ventana', n: 'liso puerta liso puerta liso', o: 'ventana liso' }, { s: 'ventana gemelas celosia gemelas ventana', e: 'gemelas gemelas', n: 'ventana ventana ventana ventana', o: 'gemelas gemelas' }], s);
        terrace(p, 4.6, D, FLOOR * 2);
        for (const x of [-1.5, 0, 1.5]) {
          if (s % 2) cupola(p, x ? 0.48 : 0.62, FLOOR * 2 + 0.03, { x, drum: 0.18, mat: x ? 'revoque' : 'bronce' });
          else {
            const arc = Array.from({ length: 9 }, (_, i) => [Math.cos((i / 8) * Math.PI) * 0.56, Math.sin((i / 8) * Math.PI) * 0.4]);
            p.along('azotea', arc, -0.76, 0.76, x, FLOOR * 2 + 0.03, 0, Math.PI / 2);
          }
        }
      },
      trims(p) {
        crest(p, 4.6, D, FLOOR * 2 + 0.17);
        for (const [i, x] of [-1.84, -0.92, 0.92, 1.84].entries()) {
          const q = new Quads();
          q.push([[x - 0.4, 0.42, D / 2 + 0.34], [x + 0.4, 0.42, D / 2 + 0.34], [x + 0.4, 0.56, D / 2 + 0.01], [x - 0.4, 0.56, D / 2 + 0.01]], clothUv((s * 2 + i) % CLOTH_COUNT));
          q.into(p, 'tela');
        }
      },
    }),
    /** Posada de caravanas: patio grande, galerías y portal. */
    posada: (s) => ({
      size: [4.6, 4.2],
      body(p) {
        const w = 4.6, d = 4.2, cw = 2.3, cd = 1.9, y = FLOOR * 2;
        walls(p, w, d, [{ s: 'liso ventana liso ventana liso', e: 'ciego ventana ventana ciego', n: 'liso ciego puerta ciego liso', o: 'ciego ventana ventana ciego' }, same('ventana gemelas gemelas ventana')], s);
        walls(p, cw, cd, [same('tienda tienda'), same('celosia celosia')], s, { inward: true });
        p.rim('azotea', oct(w, d), oct(cw, cd), y - 0.02, 0.05);
        p.rim('revoque', oct(w + 0.05, d + 0.05), oct(w - 0.26, d - 0.26), y - 0.03, 0.2);
        p.rim('revoque', oct(cw + 0.22, cd + 0.22), oct(cw - 0.02, cd - 0.02), y, 0.14);
        p.box('losa', cw, 0.05, cd);
        p.prism('claro', ngon(0.36, 8), 0.05, 0.14);
        p.prism('agua', ngon(0.29, 8), 0.12, 0.08);
        iwan(p, 1.4, 1.9, 0.3, { z: d / 2 + 0.16 });
        for (const a of [-1, 1]) for (const b of [-1, 1]) cupola(p, 0.4, y + 0.03, { x: a * 1.72, z: b * 1.55, drum: 0.2 });
      },
      trims(p) {
        crest(p, 4.6, 4.2, FLOOR * 2 + 0.17);
        for (const x of [-0.7, 0.7]) awning(p, 0.7, 0.5, 0.05, 0.5, (s + 3 + (x > 0 ? 2 : 0)) % CLOTH_COUNT, { x, z: -0.55 });
      },
    }),
    /** Ministerio: en Azir todo pasa por un escribano. Tres cuerpos escalonados y una gran cúpula. */
    ministerio: (s) => ({
      size: [4.6, 4.2],
      body(p) {
        walls(p, 4.6, 4.2, [{ s: 'pano ventana pano ventana pano', e: 'ventana pano ventana', n: 'liso puerta liso', o: 'ventana pano ventana' }, same('gemelas gemelas gemelas gemelas')], s);
        terrace(p, 4.6, 4.2, FLOOR * 2);
        walls(p, 3.1, 2.8, [same('gemelas celosia gemelas'), same('pano pano pano')], s, { y: FLOOR * 2 });
        terrace(p, 3.1, 2.8, FLOOR * 4);
        p.prism('claro', ngon(1.2, 16), FLOOR * 4, 0.42);
        p.prism('oro', ngon(1.26, 16), FLOOR * 4 + 0.36, 0.08);
        const top = dome(p, 'bronce', 1.12, FLOOR * 4 + 0.44, { shape: ONION, lobes: 12, deep: 0.03, rows: 10 });
        needle(p, 0, top - 0.04, 0, 0.5);
        iwan(p, 1.6, 2.3, 0.3, { z: 2.1 + 0.16 });
        for (const a of [-1, 1]) for (const b of [-1, 1]) cupola(p, 0.32, FLOOR * 2 + 0.03, { x: a * 1.94, z: b * 1.76, drum: 0.3 });
      },
      trims(p) {
        crest(p, 4.6, 4.2, FLOOR * 2 + 0.17);
        crest(p, 3.1, 2.8, FLOOR * 4 + 0.17);
      },
    }),
    /** Baños: un salón bajo cubierto de cúpulas chicas. */
    banos: (s) => ({
      size: [4.6, 4.2],
      body(p) {
        walls(p, 4.6, 4.2, [{ s: 'pano ventana puerta ventana pano', e: 'ventana pano pano ventana', n: 'liso puerta puerta liso', o: 'ventana pano pano ventana' }], s, { high: 0.9 });
        terrace(p, 4.6, 4.2, 0.9);
        for (const x of [-1.46, 0, 1.46]) for (const z of [-1.32, 0, 1.32]) cupola(p, x || z ? 0.52 : 0.72, 0.93, { x, z, drum: x || z ? 0.12 : 0.4, mat: (x && z) ? 'revoque' : 'patina' });
      },
      trims(p) {
        crest(p, 4.6, 4.2, 1.07);
      },
    }),
    /** Las que dan a las avenidas: angostas, de tres pisos y con tiendas abajo. */
    frente: (s) => ({
      size: [1.94, 1.6],
      body(p) {
        const w = 1.94, d = 1.6;
        walls(p, w, d, [{ s: 'tienda tienda', e: 'liso ventana', n: 'liso puerta', o: 'ventana liso' }, { s: 'celosia celosia', e: 'ventana ventana', n: 'ventana ventana', o: 'ventana ventana' }, { s: 'gemelas gemelas', e: 'liso liso', n: 'ventana liso', o: 'liso liso' }], s);
        p.box('claro', w + 0.08, 0.06, d + 0.1, 0, FLOOR - 0.03, 0.02);
        terrace(p, w, d, FLOOR * 3);
        if (s === 0) cupola(p, 0.56, FLOOR * 3 + 0.03, { drum: 0.22, onion: true });
        else if (s === 2) for (const x of [-0.48, 0.48]) cupola(p, 0.36, FLOOR * 3 + 0.03, { x, drum: 0.14, mat: 'revoque' });
        else hut(p, FLOOR * 3, 0.5, -0.38, s), rug(p, 0.8, 0.6, FLOOR * 3 + 0.05, s * 2, -0.36, 0.2);
      },
      trims(p) {
        crest(p, 1.94, 1.6, FLOOR * 3 + 0.17);
        for (const x of [-0.48, 0.48]) {
          const q = new Quads();
          q.push([[x - 0.4, 0.42, 1.14], [x + 0.4, 0.42, 1.14], [x + 0.4, 0.56, 0.82], [x - 0.4, 0.56, 0.82]], clothUv((s * 2 + (x > 0 ? 3 : 0)) % CLOTH_COUNT));
          q.into(p, 'tela');
        }
        if (s % 2) awning(p, 0.9, 0.7, FLOOR * 3 + 0.03, 0.46, s + 3, { x: -0.38, z: 0.18 });
      },
    }),
    /** Las que rellenan los rincones. */
    chica: (s) => ({
      size: [1.16, 1.1],
      body(p) {
        walls(p, 1.16, 1.1, [{ s: 'puerta', e: 'ventana', n: 'liso', o: 'ventana' }], s);
        terrace(p, 1.16, 1.1, FLOOR);
      },
      trims(p) {
        crest(p, 1.16, 1.1, FLOOR + 0.17);
      },
    }),
  };
  /** Qué estilos hay de cada una. */
  const STYLES = { cubo: [0, 1, 2, 3], cupula: [0, 1, 3], torre: [1, 2], escalonada: [0, 2, 3], patio: [0, 1], larga: [0, 1, 3], posada: [1], ministerio: [3], banos: [2], frente: [0, 1, 2, 3], chica: [0, 1] };
  const house = (kind, style) => {
    const { size, body, trims } = HOUSES[kind](style);
    return { size, body: piece(body), trims: piece(trims) };
  };

  /** Lo que queda de una casa quemada: paredes rotas, vigas y escombros. */
  const ruin = (w, d, style, seed) => piece((p) => {
    const r = rng(seed), q = new Quads(), tops = new Quads(), t = 0.12, blank = [0, 0, 1, 1];
    for (const [side, [a, b]] of Object.entries(sides(w, d))) {
      const n = Math.max(2, Math.round((side === 's' || side === 'n' ? w : d) / 0.5));
      const dx = (b[0] - a[0]) / n, dz = (b[1] - a[1]) / n, len = Math.hypot(dx, dz), ix = (-dz / len) * -t, iz = (dx / len) * -t;
      let h0 = 0.5 + r() * 0.8;
      for (let i = 0; i < n; i++) {
        const h1 = i === n - 1 ? 0.6 + r() * 0.5 : Math.max(0.12, r() < 0.2 ? 0.14 : 0.3 + r() * 1.1);
        const A = [a[0] + dx * i, a[1] + dz * i], B = [A[0] + dx, A[1] + dz], uv = bayUv(['liso', 'ventana', 'ciego'][Math.floor(r() * 3)], style);
        const cut = (h) => uv[1] + (uv[3] - uv[1]) * Math.min(1, h / 1.4);
        q.push([[A[0], 0, A[1]], [B[0], 0, B[1]], [B[0], h1, B[1]], [A[0], h0, A[1]]], [uv[0], uv[1], uv[2], cut(Math.max(h0, h1))]);
        const C = [A[0] + ix, A[1] + iz], E = [B[0] + ix, B[1] + iz];
        tops.push([[E[0], 0, E[1]], [C[0], 0, C[1]], [C[0], h0, C[1]], [E[0], h1, E[1]]], blank);
        tops.push([[A[0], h0, A[1]], [B[0], h1, B[1]], [E[0], h1, E[1]], [C[0], h0, C[1]]], blank);
        h0 = h1;
      }
    }
    q.into(p, 'quemado');
    tops.into(p, 'carbon');
    p.box('carbon', w - 0.1, 0.06, d - 0.1);
    for (let i = 0; i < w * 3; i++) p.add(i % 2 ? 'piedra' : 'carbon', new THREE.DodecahedronGeometry(0.1 + r() * 0.14).scale(1, 0.6, 1), place((r() - 0.5) * (w - 0.5), 0.09, (r() - 0.5) * (d - 0.5), r() * 6));
    for (let i = 0; i < w; i++) { // vigas caídas: un extremo en el piso y el otro contra la pared
      const x = (r() - 0.5) * (w - 0.6);
      p.beam('carbon', [x, 0.06, d * 0.22], [x + (r() - 0.5) * 0.5, 0.3 + r() * 0.3, -d / 2 + t], 0.04);
    }
  });

  /* ---------- el Palacio de Bronce ---------- */

  /** La planta del plano: un rombo de lados hundidos (88 × 100 en el plano). */
  const star = (k, [cx, cz] = [99, 99], n = 10) => { // `cx`, `cz`: hasta dónde llegan las puntas, si van cortadas
    const T = [[8.8, 0], [0, 10], [-8.8, 0], [0, -10]], out = [];
    for (let q = 0; q < 4; q++) {
      const a = T[q], b = T[(q + 1) % 4], c = [Math.sign(a[0] + b[0]) * 2.8, Math.sign(a[1] + b[1]) * 3.6];
      for (let i = 0; i < n; i++) {
        const t = i / n, u = 1 - t;
        out.push([(u * u * a[0] + 2 * u * t * c[0] + t * t * b[0]) * k, (u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]) * k]);
      }
    }
    return out.map(([x, z]) => [Math.max(-cx, Math.min(cx, x)), Math.max(-cz, Math.min(cz, z))]);
  };
  /** Ventanas altas a lo largo de una planta curva. */
  function windowsAlong(p, pts, y, w, h, gap) {
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < w + gap) return;
      const nx = (b[1] - a[1]) / len, nz = -(b[0] - a[0]) / len;
      p.arch((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, Math.atan2(nx, nz), w, h, { frame: 'oro', border: 0.07, mullion: false });
    });
  }
  function tier(p, k, y, h, { win = 0, wide = 0.46, cut } = {}) {
    const at = (q) => star(k * q, cut?.map((c) => c * q)), foot = at(1);
    p.prism('plancha', foot, y, h, 0, 0, { capMat: 'azotea' });
    p.loft('oro', at(1.004), y + h * 0.9, at(1.035), y + h, 0, 0, { cap: false });
    p.rim('oro', at(1.035), at(0.975), y + h, 0.28);
    p.loft('oro', at(1.03), y, at(1.006), y + 0.22, 0, 0, { cap: false });
    if (win) windowsAlong(p, foot, y + h * 0.2, wide, win, 0.14);
  }
  /** Torre redonda con su cúpula de cebolla. */
  const tower = (r, h, { lobes = 10, rings = 3 } = {}) => piece((p) => {
    p.lathe('plancha', [[r * 1.16, 0], [r * 1.16, 0.3], [r, 0.5], [r * 0.94, h]], 0, 0, 0, 20);
    for (let i = 1; i <= rings; i++) {
      const y = (h * i) / (rings + 0.2);
      p.lathe('oro', [[r * 0.96, y - 0.1], [r * 1.08, y], [r * 1.08, y + 0.1], [r * 0.95, y + 0.2]], 0, 0, 0, 20);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + TAU / 16;
      p.arch(Math.sin(a) * r * 0.93, h * 0.74, Math.cos(a) * r * 0.93, a, r * 0.34, h * 0.17, { frame: 'oro', border: 0.05, mullion: false });
    }
    p.lathe('oro', [[r * 0.94, h - 0.12], [r * 1.26, h + 0.1], [r * 1.26, h + 0.24], [r * 0.9, h + 0.32], [0, h + 0.32]], 0, 0, 0, 20);
    const top = dome(p, 'bronce', r * 1.08, h + 0.3, { shape: ONION, lobes, deep: 0.05, rows: 12 });
    needle(p, 0, top - 0.05, 0, r * 0.9);
  });
  /** Minarete: fino, con dos balcones. */
  const spire = (h) => piece((p) => {
    p.lathe('bronce', [[0.62, 0], [0.62, 0.4], [0.44, 0.7], [0.4, h * 0.5]], 0, 0, 0, 14);
    p.lathe('oro', [[0.4, h * 0.5 - 0.3], [0.68, h * 0.5], [0.68, h * 0.5 + 0.22], [0.36, h * 0.5 + 0.24]], 0, 0, 0, 14);
    p.lathe('bronce', [[0.34, h * 0.5 + 0.2], [0.29, h * 0.84]], 0, 0, 0, 14);
    p.lathe('oro', [[0.29, h * 0.84 - 0.24], [0.5, h * 0.84], [0.5, h * 0.84 + 0.18], [0.24, h * 0.84 + 0.2]], 0, 0, 0, 14);
    p.lathe('bronce', [[0.24, h * 0.84 + 0.1], [0.22, h * 0.94]], 0, 0, 0, 12);
    const top = dome(p, 'oro', 0.34, h * 0.94, { shape: ONION, rows: 8, seg: 14 });
    needle(p, 0, top - 0.04, 0, 0.62);
  });
  const palace = () => piece((p) => {
    // tres gradas de piedra y, sobre ellas, los tres cuerpos de bronce
    [[1.1, 0, 0.28], [1.065, 0.28, 0.28], [1.03, 0.56, 0.3]].forEach(([k, y, h]) => p.prism('claro', star(k), y, h));
    const Y = 0.86;
    tier(p, 0.94, Y, 4.2, { win: 2.1, wide: 0.5 });
    tier(p, 0.7, Y + 4.2, 3.4, { win: 1.8, wide: 0.42, cut: [4.75, 5.75] });
    const y2 = Y + 7.6;
    // el tambor y la gran cúpula
    p.prism('plancha', ngon(3.7, 32), y2, 0.6);
    p.prism('claro', ngon(3.4, 32), y2 + 0.6, 2.1);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      p.arch(Math.sin(a) * 3.36, y2 + 0.8, Math.cos(a) * 3.36, a, 0.62, 1.6, { frame: 'oro', border: 0.08, mullion: false });
      const b = a + TAU / 32;
      p.column(Math.sin(b) * 3.52, y2 + 0.6, Math.cos(b) * 3.52, 2.1, 0.12, { mat: 'oro', cap: 'oro' });
    }
    p.lathe('oro', [[3.4, 2.66], [3.86, 2.86], [3.86, 3.08], [3.3, 3.2], [0, 3.2]], 0, y2, 0, 40);
    const top = dome(p, 'bronce', 3.62, y2 + 3.16, { shape: ONION, lobes: 20, deep: 0.045, rows: 20 });
    needle(p, 0, top - 0.12, 0, 2.1);
    // cuatro cúpulas sobre los brazos y cuatro minaretes entre ellos, como en el plano
    for (const [x, z] of [[0, -6.9], [-5.9, 0], [5.9, 0], [0, 6.9]]) p.use(tower(1.02, 2.3, { rings: 1, lobes: 10 }), x, Y + 4.2, z);
    for (const a of [-1, 1]) for (const b of [-1, 1]) p.use(spire(13), a * 2.85, Y + 4.18, b * 3.45);
    // las puntas: torres al este y al oeste, portales al norte y al sur
    for (const s of [-1, 1]) {
      p.use(tower(1.25, 6.4), s * 8.5, 0, 0);
      const ry = s > 0 ? 0 : Math.PI;
      iwan(p, 3.5, 6.6, 1.7, { y: Y, z: s * 11.2, ry, wall: 'plancha' });
      p.box('plancha', 3.3, 4.5, 3.2, 0, Y, s * 8.1); // el salón que une el portal con el palacio
      p.box('oro', 3.5, 0.24, 3.3, 0, Y + 4.4, s * 8.1);
      p.box('claro', 4, Y, 3.4, 0, 0, s * 9.8);
      for (const x of [-1, 1]) p.use(spire(9.2), x * 2.1, 0, s * 10.4);
      p.stairs(2.6, Y, 1.5, 6, 0, 0, s * 11.48, ry);
    }
  });

  /** Tramo de muro del parque, de largo 1 en x. */
  const fence = () => piece((p) => {
    p.box('claro', 1.04, 0.16, 0.24);
    p.box('piedra', 1.02, 0.66, 0.14, 0, 0.16);
    p.box('oro', 1.04, 0.07, 0.2, 0, 0.8);
    p.lathe('oro', [[0.07, 0], [0.04, 0.05], [0.09, 0.15], [0, 0.36]], 0, 0.87, 0, 6);
  });
  /** Puerta del parque. */
  const parkGate = () => piece((p) => {
    iwan(p, 2.8, 2.5, 0.5, { z: 0.25 });
    delete p.parts.sombra; // se pasa caminando
    for (const x of [-1, 1]) p.use(tower(0.36, 2.5, { rings: 1, lobes: 8 }), x * 1.72, 0, 0);
  });

  /* ---------- el Gran Mercado ---------- */

  const MR = 6.9;
  /** La cúpula, sobre la plataforma redonda de la Puerta Juramentada. */
  const market = () => piece((p) => {
    p.prism('claro', ngon(MR + 1.5, 48), 0, 0.2);
    p.prism('piedra', ngon(MR + 1.15, 48), 0.2, 0.2);
    const Y = 0.4, H = 2.7, half = 0.235, gap = (TAU / 4 - half * 2) / 4;
    p.prism('hueco', ngon(MR - 0.45, 40), Y, H - 0.1);
    // cuatro portales, y entre uno y otro, cuatro arcos con sus columnas
    for (let q = 0; q < 4; q++) {
      const A = (q * TAU) / 4;
      iwan(p, 2.9, 4.1, 1.15, { x: Math.sin(A) * (MR + 0.6), y: Y, z: Math.cos(A) * (MR + 0.6), ry: A, fill: 'hueco' });
      for (let i = 0; i < 5; i++) {
        const b = A + half + gap * i, X = Math.sin(b) * (MR + 0.06), Z = Math.cos(b) * (MR + 0.06);
        p.lathe('claro', [[0.25, 0], [0.25, 0.2], [0.18, 0.32], [0.16, H + 0.2], [0.28, H + 0.4], [0, H + 0.4]], X, Y, Z, 10);
        cupola(p, 0.24, Y + H + 0.4, { x: X, z: Z, drum: 0.08, mat: 'oro', seg: 10 });
        if (i === 4) continue;
        const a = b + gap / 2;
        iwan(p, gap * MR, H, 0.5, { x: Math.sin(a) * (MR - 0.07), y: Y, z: Math.cos(a) * (MR - 0.07), ry: a, fill: look.siege && i % 2 ? 'bronce' : 'hueco', wall: 'piedra', trim: 'claro' });
      }
    }
    const y = Y + H;
    p.lathe('claro', [[MR + 0.04, 0], [MR + 0.24, 0.12], [MR + 0.24, 0.34], [MR - 0.3, 0.4], [MR - 0.4, 1.05], [MR - 0.2, 1.15], [MR - 0.5, 1.28]], 0, y - 0.04, 0, 64);
    const R = MR - 0.42, y1 = y + 1.16;
    dome(p, 'rojizo', R, y1, { tall: 0.86, seg: 64, rows: 18 });
    // nervaduras y aros
    const prof = new THREE.CatmullRomCurve3(ROUND.map(([a, b]) => V(a, b, 0))).getPoints(14).slice(0, 13);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      for (let k = 0; k < prof.length - 1; k++) {
        const at = ({ x: q, y: h }) => [Math.cos(a) * q * R, y1 + h * R * 0.86, Math.sin(a) * q * R];
        p.beam('bronce', at(prof[k]), at(prof[k + 1]), 0.085 - k * 0.003);
      }
    }
    for (const k of [4, 8]) p.add('bronce', new THREE.TorusGeometry(prof[k].x * R, 0.09, 6, 72).rotateX(Math.PI / 2), place(0, y1 + prof[k].y * R * 0.86, 0));
    // la linterna
    const t = y1 + R * 0.86 * 0.93;
    p.prism('claro', ngon(1.35, 16), t - 0.25, 0.5);
    p.prism('luz', ngon(0.92, 12), t + 0.25, 1);
    for (let i = 0; i < 10; i++) p.column(Math.cos((i / 10) * TAU) * 1.1, t + 0.25, Math.sin((i / 10) * TAU) * 1.1, 1, 0.09, { cap: 'oro' });
    p.prism('oro', ngon(1.32, 20), t + 1.25, 0.14);
    const e = dome(p, 'rojizo', 1.16, t + 1.38, { shape: ONION, lobes: 12, deep: 0.04, rows: 10 });
    needle(p, 0, e - 0.05, 0, 0.8);
  });

  /* ---------- calles y plazas ---------- */

  const fountain = () => piece((p) => {
    p.prism('claro', ngon(1.7, 8), 0, 0.12);
    p.rim('claro', ngon(1.45, 8), ngon(1.24, 8), 0.12, 0.3);
    p.prism('agua', ngon(1.25, 8), 0.12, 0.2);
    p.lathe('bronce', [[0.34, 0], [0.28, 0.4], [0.16, 0.6], [0.2, 0.9], [0.78, 1.12], [0.82, 1.22], [0.7, 1.2], [0, 1.16]], 0, 0.2, 0, 20);
    p.lathe('oro', [[0.12, 0], [0.1, 0.5], [0.3, 0.68], [0.28, 0.76], [0.08, 0.8], [0.24, 1.05], [0, 1.4]], 0, 1.34, 0, 12);
  });
  const lamp = () => piece((p) => {
    p.lathe('bronce', [[0.1, 0], [0.06, 0.1], [0.028, 0.2], [0.028, 0.98], [0.09, 1.02]], 0, 0, 0, 7);
    p.add('vidrio', new THREE.SphereGeometry(0.085, 8, 6), place(0, 1.1, 0));
    p.lathe('oro', [[0.1, 0], [0, 0.16]], 0, 1.16, 0, 7);
  });
  const stall = (i) => piece((p) => {
    p.box('madera', 0.8, 0.26, 0.42);
    awning(p, 1, 0.74, 0, 0.68, i, { drop: 0.14 });
    for (let k = 0; k < 5; k++) p.add(['tela', 'piedra', 'hoja', 'oro', 'claro'][(k + i) % 5], new THREE.SphereGeometry(0.07, 6, 5), place(-0.3 + k * 0.15, 0.3, (k % 2) * 0.12 - 0.06));
  });
  const inlay = () => piece((p) => p.prism('bordillo', [[0.36, 0], [0, 0.62], [-0.36, 0], [0, -0.62]], 0, 0.015).prism('oro', [[0.17, 0], [0, 0.3], [-0.17, 0], [0, -0.3]], 0.02, 0.015));

  /* ---------- la gente ---------- */

  const person = (kind) => piece((p) => {
    p.lathe('ropa', [[0.075, 0], [0.062, 0.12], [0.044, 0.22], [0.058, 0.27], [0.02, 0.3]], 0, 0, 0, 8);
    p.add('piel', new THREE.SphereGeometry(0.032, 7, 5), place(0, 0.325, 0));
    if (kind === 'escriba') p.lathe('ropa', [[0.036, 0], [0.05, 0.05], [0.044, 0.07], [0, 0.072]], 0, 0.335, 0, 8);
    if (kind === 'carga') p.lathe('piedra', [[0.03, 0], [0.07, 0.05], [0.04, 0.12], [0, 0.12]], 0, 0.355, 0, 8);
    if (kind === 'guardia') {
      p.lathe('oro', [[0.04, 0], [0.034, 0.03], [0, 0.07]], 0, 0.335, 0, 8);
      p.box('madera', 0.012, 0.56, 0.012, 0.085, 0, 0.03);
      p.add('oro', new THREE.ConeGeometry(0.02, 0.07, 4), place(0.085, 0.59, 0.03));
      p.add('bronce', new THREE.CylinderGeometry(0.06, 0.06, 0.014, 10).rotateX(Math.PI / 2), place(-0.05, 0.18, 0.066));
    }
  });
  /** Un chull con su carro: el frente va hacia +z. */
  const chull = () => piece((p) => {
    p.add('caparazon', new THREE.SphereGeometry(0.4, 14, 8, 0, TAU, 0, Math.PI / 2).scale(0.92, 0.86, 1.1), place(0, 0.17, 0.45));
    for (const [x, z, s] of [[0.1, 0.6, 0.12], [-0.14, 0.36, 0.14], [0.02, 0.2, 0.1]]) p.add('caparazon', new THREE.ConeGeometry(s, s * 1.5, 6), place(x, 0.5, z));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) p.beam('caparazon', [s * 0.24, 0.2, 0.2 + i * 0.24], [s * 0.44, 0, 0.18 + i * 0.27], 0.035);
      p.beam('madera', [s * 0.3, 0.26, 0.5], [s * 0.26, 0.26, -0.5], 0.018);
      p.add('madera', new THREE.CylinderGeometry(0.19, 0.19, 0.05, 14).rotateZ(Math.PI / 2), place(s * 0.36, 0.19, -0.86));
    }
    p.add('caparazon', new THREE.SphereGeometry(0.13, 8, 6), place(0, 0.2, 0.95));
    p.box('madera', 0.62, 0.09, 1, 0, 0.24, -0.86);
    p.along('ropa', Array.from({ length: 9 }, (_, i) => [Math.cos((i / 8) * Math.PI) * 0.3, Math.sin((i / 8) * Math.PI) * 0.36]), -0.46, 0.46, 0, 0.33, -0.86, Math.PI / 2);
  });

  /* ---------- el asedio ---------- */

  /** Tramo de barricada de largo 1.1: tablones, sacos y estacas hacia el mercado (-z). */
  const barricade = (seed) => piece((p) => {
    const r = rng(seed);
    p.box('madera', 1.12, 0.34, 0.16);
    p.box('piedra', 1.1, 0.16, 0.34, 0, 0, 0.12);
    for (let i = 0; i < 5; i++) {
      const x = -0.46 + i * 0.23;
      p.box('madera', 0.17, 0.5 + r() * 0.22, 0.06, x, 0, -0.1);
      p.beam('madera', [x, 0.02, 0.05], [x + (r() - 0.5) * 0.1, 0.52, -0.62], 0.026);
    }
  });
  const tent = (cloth) => piece((p) => {
    const q = new Quads(), [w, h, d] = [0.55, 0.72, 0.8], uv = clothUv(cloth);
    q.push([[-w, 0, d], [-w, 0, -d], [0, h, -d], [0, h, d]].reverse(), uv);
    q.push([[w, 0, d], [w, 0, -d], [0, h, -d], [0, h, d]], uv);
    q.push([[-w, 0, -d], [w, 0, -d], [0, h, -d], [0, h, -d]], uv);
    q.into(p, 'tela');
    p.box('madera', 0.04, h, 0.04, 0, 0, d - 0.02);
  });
  const farm = () => piece((p) => {
    walls(p, 1.5, 1.2, [{ s: 'puerta ventana', e: 'ciego', n: 'liso ciego', o: 'ventana' }], 1);
    terrace(p, 1.5, 1.2, FLOOR);
    p.lathe('piedra', [[0.42, 0], [0.4, 0.7], [0.28, 1], [0, 1.16]], 1.35, 0, 0.1, 12); // el granero
  });

  return { Pieza, V, place, mats, piece, house, STYLES, ruin, trees, palace, fence, parkGate, market, MR, fountain, lamp, stall, inlay, person, chull, barricade, tent, farm, noise: makeNoise3 };
}
