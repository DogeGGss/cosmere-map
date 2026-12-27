/**
 * Herramientas para construir edificios en 3D por piezas. Una `Pieza` junta
 * geometría agrupada por material: al final cada material es una sola malla,
 * así un edificio con cientos de detalles se dibuja en pocos trazos.
 *
 * Las piezas se arman con la base en y = 0 y el frente hacia +z.
 */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture } from '../views/scene3d.js';
import { rng } from './random.js';
import { paintPixels } from './pixeles.js';

/* ---------- plantas ---------- */

/** Rectángulo con las esquinas cortadas (c), en el sentido que esperan `loft` y `rim`. */
export const oct = (w, d, c = 0) => {
  const x = w / 2, z = d / 2;
  if (!c) return [[x, z], [-x, z], [-x, -z], [x, -z]];
  return [[x, z - c], [x - c, z], [c - x, z], [-x, z - c], [-x, c - z], [c - x, -z], [x - c, -z], [x, c - z]];
};
export const ngon = (r, n = 24) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r]);

/** Junta en una sola malla las que están sueltas en `root`, quietas y con el mismo material (calles, muelles, vías). */
export function fuse(THREE, root) {
  const by = new Map();
  for (const o of root.children) {
    if (!o.isMesh || o.isInstancedMesh || !o.visible || o.children.length) continue;
    const key = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, !!o.geometry.index, Object.keys(o.geometry.attributes).sort()].join();
    by.set(key, [...(by.get(key) ?? []), o]);
  }
  for (const list of by.values()) {
    if (list.length < 2) continue;
    const [first] = list;
    const mesh = new THREE.Mesh(mergeGeometries(list.map((o) => {
      o.updateMatrix();
      return o.geometry.applyMatrix4(o.matrix);
    })), first.material);
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    mesh.renderOrder = first.renderOrder;
    root.remove(...list);
    root.add(mesh);
  }
}

/* ---------- la pieza ---------- */

export function toolkit(THREE) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const place = (x = 0, y = 0, z = 0, ry = 0, s = 1) =>
    new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), typeof s === 'number' ? V(s, s, s) : V(...s));

  /** Coordenadas de textura en medidas reales: las hiladas de piedra quedan parejas en cualquier pared. */
  function mapUv(geo) {
    const p = geo.attributes.position;
    const uv = new Float32Array(p.count * 2);
    const a = V(), b = V(), c = V(), n = V(), t = V(), s = V();
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i);
      b.fromBufferAttribute(p, i + 1);
      c.fromBufferAttribute(p, i + 2);
      n.crossVectors(t.subVectors(b, a), s.subVectors(c, a)).normalize();
      if (Math.abs(n.y) > 0.97) t.set(1, 0, 0);
      else t.set(n.z, 0, -n.x).normalize();
      s.crossVectors(n, t);
      [a, b, c].forEach((v, k) => {
        uv[(i + k) * 2] = v.dot(t);
        uv[(i + k) * 2 + 1] = v.dot(s);
      });
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }

  class Pieza {
    constructor() {
      this.parts = {};
    }

    /** Suma una geometría con ese material. `own`: conserva sus propias coordenadas de textura. */
    add(mat, geo, matrix = null, { own = false } = {}) {
      let g = geo.index ? geo.toNonIndexed() : geo;
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      g.clearGroups();
      if (!g.attributes.normal) g.computeVertexNormals();
      if (matrix) g.applyMatrix4(matrix);
      if (!own || !g.attributes.uv) mapUv(g);
      (this.parts[mat] ??= []).push(g);
      return this;
    }

    /** Suma otra pieza entera en un lugar. */
    use(other, x, y, z, ry = 0, s = 1) {
      const m = place(x, y, z, ry, s);
      for (const [mat, list] of Object.entries(other.parts)) for (const g of list) (this.parts[mat] ??= []).push(g.clone().applyMatrix4(m));
      return this;
    }

    /** Como `use`, pero la otra pieza se gasta: no se copia nada. Para juntar muchos edificios en una sola malla por material. */
    absorb(other, x, y, z, ry = 0, s = 1) {
      const m = place(x, y, z, ry, s);
      for (const [mat, list] of Object.entries(other.parts)) for (const g of list) (this.parts[mat] ??= []).push(g.applyMatrix4(m));
      return this;
    }

    merged() {
      for (const [mat, list] of Object.entries(this.parts)) if (list.length > 1) this.parts[mat] = [mergeGeometries(list)];
      return this;
    }

    /** Las mallas, una por material. */
    group(mats, { occludes = true } = {}) {
      this.merged();
      const g = new THREE.Group();
      for (const [mat, [geo]] of Object.entries(this.parts)) {
        const mesh = new THREE.Mesh(geo, mats[mat]);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData.occludes = occludes;
        g.add(mesh);
      }
      return g;
    }

    /** La misma pieza repetida: `[{ x, y, z, ry, s, tint }]`. */
    instances(mats, list) {
      this.merged();
      const g = new THREE.Group();
      if (!list.length) return g;
      for (const [mat, [geo]] of Object.entries(this.parts)) {
        const mesh = new THREE.InstancedMesh(geo, mats[mat], list.length);
        list.forEach((o, i) => {
          mesh.setMatrixAt(i, place(o.x, o.y ?? 0, o.z, o.ry ?? 0, o.s ?? 1));
          if (o.tint) mesh.setColorAt(i, o.tint);
        });
        mesh.castShadow = mesh.receiveShadow = true;
        g.add(mesh);
      }
      return g;
    }

    /* ---------- formas ---------- */

    box(mat, w, h, d, x = 0, y = 0, z = 0, ry = 0) {
      return this.add(mat, new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), place(x, y, z, ry));
    }

    /** Une dos plantas de igual cantidad de puntos a distinta altura. */
    loft(mat, bottom, y0, top, y1, x = 0, z = 0, { cap = true, capMat = mat } = {}) {
      const side = [], lid = [], n = bottom.length;
      for (let i = 0; i < n; i++) {
        const [ax, az] = bottom[i], [bx, bz] = bottom[(i + 1) % n], [cx, cz] = top[i], [dx, dz] = top[(i + 1) % n];
        side.push(ax, y0, az, cx, y1, cz, bx, y0, bz, bx, y0, bz, cx, y1, cz, dx, y1, dz);
        if (cap && i > 0 && i < n - 1) lid.push(top[0][0], y1, top[0][1], dx, y1, dz, cx, y1, cz);
      }
      const geo = (arr) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      const m = place(x, 0, z);
      this.add(mat, geo(side), m);
      if (lid.length) this.add(capMat, geo(lid), m);
      return this;
    }

    prism(mat, pts, y, h, x = 0, z = 0, opts) {
      return this.loft(mat, pts, y, pts, y + h, x, z, opts);
    }

    /** Baranda: un murete que sigue la planta. */
    rim(mat, outer, inner, y, h, x = 0, z = 0) {
      this.loft(mat, outer, y, outer, y + h, x, z, { cap: false });
      this.loft(mat, outer, y + h, inner, y + h + 0.001, x, z, { cap: false });
      const rev = (p) => [...p].reverse();
      return this.loft(mat, rev(inner), y, rev(inner), y + h, x, z, { cap: false });
    }

    /** Perfil en (z, y) estirado a lo largo de x. */
    along(mat, profile, x0, x1, x = 0, y = 0, z = 0, ry = 0) {
      const shape = new THREE.Shape(profile.map(([pz, py]) => new THREE.Vector2(-pz, py)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x0, 0, 0);
      return this.add(mat, geo, place(x, y, z, ry));
    }

    beam(mat, a, b, r = 0.09) {
      const A = V(...a), B = V(...b), dir = B.clone().sub(A), len = dir.length();
      const geo = new THREE.CylinderGeometry(r, r, len, 5, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.normalize()));
      return this.add(mat, geo.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2));
    }

    /** Perfil de revolución `[[radio, altura], …]`. */
    lathe(mat, profile, x = 0, y = 0, z = 0, n = 16, opts) {
      return this.add(mat, new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), n), place(x, y, z), opts);
    }

    /** Techo de pizarra que se angosta hacia arriba, con las aristas de bronce. */
    roof(w, d, c, tw, td, tc, y, rise, x = 0, z = 0, { ribs = 0.1 } = {}) {
      const a = oct(w, d, c), b = oct(tw, td, tc);
      this.loft('pizarra', a, y, b, y + rise, x, z);
      if (ribs) a.forEach(([ax, az], i) => this.beam('bronce', [x + ax, y, z + az], [x + b[i][0], y + rise, z + b[i][1]], ribs));
      return this;
    }

    /** Cornisa clara que sobresale. */
    cornice(w, d, c, y, h = 0.5, out = 0.35, x = 0, z = 0) {
      this.loft('claro', oct(w, d, c), y, oct(w + out * 2, d + out * 2, c + out * 0.4), y + h * 0.45, x, z, { cap: false });
      return this.prism('claro', oct(w + out * 2, d + out * 2, c + out * 0.4), y + h * 0.45, h * 0.55, x, z);
    }

    finial(x, y, z, s = 1) {
      return this.lathe('bronce', [[0.55, 0], [0.55, 0.14], [0.34, 0.2], [0.18, 0.42], [0.3, 0.66], [0.2, 0.86], [0.08, 1], [0.05, 1.3], [0, 1.75]].map(([r, h]) => [r * s, h * s]), x, y, z, 10);
    }

    /** Columna con basa y capitel. */
    column(x, y, z, h, r = 0.35, { mat = 'claro', cap = 'bronce' } = {}) {
      this.add(mat, new THREE.CylinderGeometry(r * 0.9, r, h * 0.86, 12, 1, true).translate(0, h * 0.5, 0), place(x, y, z));
      this.box('claro', r * 2.7, h * 0.08, r * 2.7, x, y, z);
      this.add(cap, new THREE.CylinderGeometry(r * 1.3, r * 0.9, h * 0.07, 12), place(x, y + h * 0.9, z));
      return this.box('claro', r * 2.7, h * 0.07, r * 2.7, x, y + h * 0.93, z);
    }

    /** Ventana o puerta con arco, apoyada en una pared que mira hacia `ry`. */
    arch(x, y, z, ry, w, h, { fill = 'vidrio', frame = 'claro', border = 0.16, mullion = true } = {}) {
      const shape = (hw, hh) => {
        const s = new THREE.Shape();
        s.moveTo(-hw, 0);
        s.lineTo(hw, 0);
        s.lineTo(hw, hh - hw);
        s.absarc(0, hh - hw, hw, 0, Math.PI, false);
        return s;
      };
      const m = place(x, y, z, ry);
      this.add(frame, new THREE.ExtrudeGeometry(shape(w / 2 + border, h + border), { depth: 0.14, bevelEnabled: false, curveSegments: 6 }), m);
      this.add(fill, new THREE.ShapeGeometry(shape(w / 2, h), 6).translate(0, 0.02, 0.17), m); // a tres centímetros del marco: más pegado, titila de lejos
      if (mullion) this.add('bronce', new THREE.BoxGeometry(Math.max(0.05, w * 0.08), h - 0.05, 0.05).translate(0, h / 2, 0.16), m);
      return this;
    }

    /** Fila de `n` arcos repartidos en `span`, centrada en (x, z). */
    arches(n, span, x, y, z, ry, w, h, opts) {
      for (let i = 0; i < n; i++) {
        const u = n > 1 ? (i / (n - 1) - 0.5) * span : 0;
        this.arch(x + u * Math.cos(ry), y, z - u * Math.sin(ry), ry, w, h, opts);
      }
      return this;
    }

    /** Estandarte azul con borde de bronce, colgado de y hacia abajo. */
    banner(x, y, z, ry, w = 1.3, h = 4) {
      const flag = (hw, hh) => new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-hw, 0), new THREE.Vector2(-hw, -hh), new THREE.Vector2(0, -hh - hw), new THREE.Vector2(hw, -hh), new THREE.Vector2(hw, 0)]));
      const m = place(x, y, z, ry);
      this.add('bronce', flag(w / 2, h).translate(0, 0, 0.16), m);
      this.add('tela', flag(w / 2 - 0.12, h - 0.06).translate(0, -0.1, 0.19), m);
      return this.box('bronce', w + 0.3, 0.14, 0.2, x + Math.sin(ry) * 0.16, y - 0.06, z + Math.cos(ry) * 0.16, ry);
    }

    /** Escalinata: `steps` escalones que bajan hacia +z desde (x, z), de alto `rise` y largo `run`. */
    stairs(w, rise, run, steps, x, y, z, ry = 0, { sides = true } = {}) {
      const s = new Pieza();
      for (let i = 0; i < steps; i++) s.box(i % 2 ? 'claro' : 'piedra', w, rise * (1 - i / steps), run / steps, 0, 0, (run / steps) * (i + 0.5));
      if (sides) for (const k of [-1, 1]) s.along('claro', [[0, 0], [run + 0.2, 0], [run + 0.2, 0.35], [run - 0.5, 0.45], [0.4, rise + 0.35], [0, rise + 0.35]], -0.3, 0.3, k * (w / 2 + 0.3));
      return this.use(s, x, y, z, ry);
    }

    /** Techo de bóveda a lo largo de x, con frentes de piedra curvos. */
    vault(len, d, y, rise, x = 0, z = 0, { ends = true, ribs = 0 } = {}) {
      const arc = (extra) => Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * Math.PI;
        return [Math.cos(a) * (d / 2 + extra), Math.pow(Math.sin(a), 0.85) * (rise + extra)];
      });
      this.along('pizarra', arc(0), -len / 2, len / 2, x, y, z);
      if (ends) for (const k of [-1, 1]) this.along('claro', [[d / 2 + 0.35, -0.35], ...arc(0.35), [-d / 2 - 0.35, -0.35]], k * (len / 2) - 0.35, k * (len / 2) + 0.35, x, y, z);
      for (let i = 0; i < ribs; i++) this.along('claro', arc(0.09), -0.09, 0.09, x + ((i + 1) / (ribs + 1) - 0.5) * len, y, z);
      return this;
    }

    /** Cúpula con nervaduras. */
    dome(mat, r, y, squash = 1, x = 0, z = 0, { ribs = 8, ribMat = 'bronce' } = {}) {
      const prof = Array.from({ length: 11 }, (_, i) => [Math.max(0.001, Math.cos((i / 10) * (Math.PI / 2)) * r), Math.sin((i / 10) * (Math.PI / 2)) * r * squash]);
      this.lathe(mat, prof, x, y, z, 32);
      for (let i = 0; i < ribs; i++) {
        const a = (i / ribs) * Math.PI * 2;
        for (let k = 0; k < 9; k++) {
          const p = (j) => [x + Math.cos(a) * prof[j][0], y + prof[j][1], z + Math.sin(a) * prof[j][0]];
          this.beam(ribMat, p(k), p(k + 1), r * 0.028);
        }
      }
      return this;
    }
  }
  return { Pieza, V, place, mapUv };
}

/* ---------- materiales pintados ---------- */

const mix = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[16, 8, 0].map((s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k)))).join(',')})`;
};

/** Hiladas de bloques con el canto de arriba iluminado; se repite sin costuras. */
export function blocks(THREE, color, seed, { rows = 6, cols = 4, vary = 0.1, gap = 3, size = 384, slate = false } = {}) {
  const r = rng(seed);
  return canvasTexture(THREE, size, size, (g) => {
    g.fillStyle = mix(color, slate ? 0.6 : 0.76);
    g.fillRect(0, 0, size, size);
    const h = size / rows;
    for (let j = 0; j < rows; j++) {
      const cuts = Array.from({ length: cols }, (_, i) => ((i + (j % 2 ? 0.5 : 0) + (r() - 0.5) * (slate ? 0.16 : 0.34)) / cols) * size);
      cuts.forEach((x0, i) => {
        const x1 = i < cols - 1 ? cuts[i + 1] : cuts[0] + size;
        const k = 1 + (r() - 0.5) * 2 * vary;
        const drop = slate ? r() * h * 0.07 : 0;
        for (const off of [0, -size]) {
          const x = x0 + off + gap / 2, y = j * h + gap / 2, w = x1 - x0 - gap, hh = h - gap - drop;
          g.fillStyle = mix(color, k);
          g.fillRect(x, y, w, hh);
          g.fillStyle = `rgba(255,246,225,${slate ? 0.12 : 0.2})`;
          g.fillRect(x, y, w, 2.5);
          g.fillRect(x, y, 2, hh);
          g.fillStyle = `rgba(20,14,10,${slate ? 0.26 : 0.12})`;
          g.fillRect(x, y + hh - (slate ? 5 : 3), w, slate ? 5 : 3);
        }
      });
    }
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,248,230' : '40,28,18'},${r() * 0.08})`;
      g.fillRect(r() * size, r() * size, 1 + r() * 7, 1 + r() * 2);
    }
  }, { repeat: [1, 1] });
}

/** Textura chica pintada punto por punto (ver pixeles.js, que dice cómo es cada una). */
const pixels = (THREE, size, fn, ...args) => canvasTexture(THREE, size, size, (g) => paintPixels(g, size, fn, ...args), { repeat: [1, 1] });

/** Losas irregulares. */
export const flagstones = (THREE, color, seed, cells = 6) => pixels(THREE, 256, 'flagstones', color, seed, cells);
/** Suelo o roca sin forma definida. */
export const earth = (THREE, seed, dark, light, { layers = 0, size = 256 } = {}) => pixels(THREE, size, 'earth', seed, dark, light, layers);
/** Surcos de un campo sembrado. */
const furrows = (THREE) => pixels(THREE, 128, 'furrows');
/** Vetas onduladas, como las de las cuchillas de viento. */
export const strata = (THREE, seed, tones) => pixels(THREE, 512, 'strata', seed, tones);

/** Ajusta una textura para que mida `k` unidades. */
export const scaled = (t, k) => {
  t.repeat.set(1 / k, 1 / k);
  return t;
};

/**
 * De lejos, cuando varios puntos de la textura caen en un solo píxel, la lee
 * un nivel más borrosa: las juntas y las ventanas chicas no chispean. De cerca no cambia nada.
 */
export function soften(mat) {
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
      vec2 sfStep = fwidth(vMapUv) * vec2(textureSize(map, 0));
      diffuseColor *= texture2D(map, vMapUv, clamp(log2(max(max(sfStep.x, sfStep.y), 1.0)), 0.0, 1.1));`);
  };
  mat.customProgramCacheKey = () => 'suave';
  return mat;
}

/** Los materiales de Kholinar: la piedra clara, la pizarra azul y el bronce de la lámina de referencia. */
export function kholinarMaterials(THREE) {
  const std = (o) => {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.88, ...o });
    return o.map ? soften(mat) : mat;
  };
  return {
    piedra: std({ map: scaled(blocks(THREE, '#ccb28c', 'kh-piedra'), 3.6) }),
    claro: std({ map: scaled(blocks(THREE, '#e2cfac', 'kh-claro', { rows: 3, cols: 2, vary: 0.03, gap: 2, size: 256 }), 4) }),
    pizarra: std({ map: scaled(blocks(THREE, '#6e7d8e', 'kh-pizarra', { rows: 8, cols: 6, vary: 0.1, slate: true }), 3.4), roughness: 0.75, side: THREE.DoubleSide }),
    bronce: std({ color: '#c4914f', roughness: 0.4, metalness: 0.35, emissive: '#3a2008', emissiveIntensity: 0.4 }),
    vidrio: std({ color: '#4a4032', roughness: 0.25, metalness: 0.2, emissive: '#6a4a1c', emissiveIntensity: 0.35 }),
    madera: std({ color: '#75502f', roughness: 0.8 }),
    tela: std({ color: '#2f5078', roughness: 0.95, side: THREE.DoubleSide }),
    losa: std({ map: scaled(flagstones(THREE, '#d3c2a1', 'kh-losa', 8), 6) }),
    agua: std({ color: '#6fb0bf', roughness: 0.12, metalness: 0.1 }),
    cascada: std({ color: '#b5e4ec', roughness: 0.3, emissive: '#2f8aa5', emissiveIntensity: 0.2 }),
    pasto: std({ map: scaled(earth(THREE, 'kh-pasto', '#5f7340', '#8b9a5a'), 9), roughness: 1 }),
    hoja: std({ color: '#7a9a4e', roughness: 0.9, side: THREE.DoubleSide }),
    coral: std({ color: '#d67a55', roughness: 0.75 }),
    rosa: std({ color: '#c05a70', roughness: 0.75 }),
    violeta: std({ color: '#8d68a8', roughness: 0.7, side: THREE.DoubleSide }),
    brote: std({ color: '#a09c84', roughness: 0.9 }),
    vetas: std({ map: strata(THREE, 'kh-vetas'), roughness: 0.85 }),
    roca: std({ map: scaled(earth(THREE, 'kh-roca', '#7f705b', '#b3a286', { layers: 5 }), 14), roughness: 1 }),
    tierra: std({ map: scaled(earth(THREE, 'kh-tierra', '#a08f72', '#c9b996'), 26), roughness: 1 }),
    campo: std({ map: scaled(earth(THREE, 'kh-campo', '#77794f', '#a39c70'), 60), roughness: 1 }),
    cultivo: std({ map: scaled(furrows(THREE), 3), roughness: 1 }),
    // para las casas, que son mucho más chicas que el palacio
    tejado: std({ map: scaled(blocks(THREE, '#7b8a9b', 'kh-tejado', { rows: 6, cols: 5, vary: 0.1, slate: true, size: 192 }), 0.8), side: THREE.DoubleSide }),
    teja: std({ map: scaled(blocks(THREE, '#bd7a58', 'kh-teja', { rows: 6, cols: 6, vary: 0.12, slate: true, size: 192 }), 0.8) }),
  };
}

/**
 * Roca pintada píxel por píxel según su lugar en el mundo: no se estira en
 * las paredes verticales. `bands`: cuánto se notan las vetas; `snow`: altura
 * desde la que se junta nieve (o null).
 */
export function rockMaterial(THREE, seed, { dark, light, tones, bands = 0.5, layer = 40, snow = null, relief = 1 }) {
  const mat = new THREE.MeshLambertMaterial();
  const grain = earth(THREE, `${seed}-grano`, '#000000', '#ffffff', { size: 256 });
  const veins = strata(THREE, `${seed}-vetas`, tones);
  mat.addEventListener('dispose', () => [grain, veins].forEach((t) => t.dispose()));
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      rkGrain: { value: grain }, rkVeins: { value: veins }, rkDark: { value: new THREE.Color(dark) }, rkLight: { value: new THREE.Color(light) },
      rkBands: { value: bands }, rkLayer: { value: layer }, rkSnow: { value: snow ?? 1e6 }, rkRelief: { value: relief },
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 rkPos; varying vec3 rkNor;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nrkPos = (modelMatrix * vec4(position, 1.0)).xyz; rkNor = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 rkPos; varying vec3 rkNor;
        uniform sampler2D rkGrain, rkVeins; uniform vec3 rkDark, rkLight; uniform float rkBands, rkLayer, rkSnow, rkRelief;
        float rkTri(vec3 p, vec3 w) { return texture2D(rkGrain, p.zy).r * w.x + texture2D(rkGrain, p.xz).r * w.y + texture2D(rkGrain, p.xy).r * w.z; }`)
      .replace('#include <color_fragment>', `
        vec3 rkN = normalize(rkNor), rkW = pow(abs(rkN), vec3(4.0)); rkW /= rkW.x + rkW.y + rkW.z;
        float rkA = rkTri(rkPos / 47.0, rkW), rkB = rkTri(rkPos * vec3(1.0, 1.6, 1.0) / 13.0, rkW), rkC = texture2D(rkGrain, (rkW.y > 0.6 ? rkPos.xz : rkW.x > rkW.z ? rkPos.zy : rkPos.xy) / 3.7).r;
        float rkK = rkA * 0.4 + rkB * 0.4 + rkC * 0.2;
        vec3 rock = mix(rkDark, rkLight, rkK);
        vec3 vein = texture2D(rkVeins, vec2((rkPos.x * 0.8 + rkPos.z) / (rkLayer * 3.0), rkPos.y / rkLayer + rkA * 0.16)).rgb;
        rock = mix(rock, vein * (0.72 + rkK * 0.5), rkBands);
        float snowy = smoothstep(rkSnow - 14.0, rkSnow + 26.0, rkPos.y + (rkA - 0.5) * 40.0) * smoothstep(0.2, 0.36, rkN.y + (rkB - 0.5) * 0.45 + (rkC - 0.5) * 0.12);
        diffuseColor.rgb = mix(rock, vec3(0.88, 0.92, 0.97), snowy);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float hgt = (rkB * 2.4 + rkC * 0.3) * rkRelief * (1.0 - snowy * 0.6);
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2));
        }`);
  };
  return mat;
}

/**
 * Parte los triángulos de un piso hasta que ningún lado pase de `most(x, z)`.
 * En uno de miles de metros la placa de video calcula mal en qué punto está, y
 * lo pintado encima salta cuando se mueve la cámara. Cada lado se corta siempre
 * por el medio, igual para los dos triángulos que lo comparten: no quedan rendijas.
 */
export function quilt(THREE, geo, most) {
  const pos = [...geo.attributes.position.array], idx = [], halves = new Map(), todo = [];
  const over = (a, b) => {
    const ax = pos[a * 3], az = pos[a * 3 + 2], bx = pos[b * 3], bz = pos[b * 3 + 2], l = Math.hypot(ax - bx, az - bz);
    return l > most((ax + bx) / 2, (az + bz) / 2) ? l : 0;
  };
  const half = (a, b) => {
    const key = a < b ? a * 1e6 + b : b * 1e6 + a;
    if (!halves.has(key)) {
      halves.set(key, pos.length / 3);
      for (let i = 0; i < 3; i++) pos.push((pos[a * 3 + i] + pos[b * 3 + i]) / 2);
    }
    return halves.get(key);
  };
  for (let i = 0; i < geo.index.count; i += 3) todo.push([0, 1, 2].map((k) => geo.index.getX(i + k)));
  while (todo.length) {
    const [a, b, c] = todo.pop(), l = [over(a, b), over(b, c), over(c, a)], m = Math.max(...l);
    if (!m) idx.push(a, b, c);
    else {
      const [p, q, s] = m === l[0] ? [a, b, c] : m === l[1] ? [b, c, a] : [c, a, b], h = half(p, q);
      todo.push([p, h, s], [h, q, s]);
    }
  }
  const out = new THREE.BufferGeometry(), n = pos.length / 3;
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: n * 2 }, (_, i) => pos[(i >> 1) * 3 + (i % 2) * 2]), 2));
  out.setIndex(idx);
  geo.dispose();
  return out;
}
