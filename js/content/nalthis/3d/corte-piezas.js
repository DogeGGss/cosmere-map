/**
 * Las piezas de la Corte de los Dioses: palacios de piedra clara y revoque
 * coral con cúpulas de gajos, columnas rojas con hojas verdes, celosías de
 * círculos, telas al viento y el palacio negro del Rey-Dios. Siguen una
 * lámina de referencia hecha para el proyecto.
 *
 * Los colores planos (cúpulas, telas, toldos) salen de una sola textura, la
 * paleta: así catorce palacios de colores distintos comparten un material.
 */
import { toolkit, oct, ngon, blocks, flagstones, earth, scaled } from '../../../art/piezas3d.js';
import { canvasTexture } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';
import { GODS } from '../corte-plano.js';

const TAU = Math.PI * 2;
/* La paleta: tres tonos por Retornado y algunos sueltos. */
const EXTRA = { blanco: '#ffffff', oro: '#e2ab45', crema: '#f3e2bd', rojo: '#c3352f', hoja: '#3f9447', noche: '#1b1920' };
const CELLS = [...GODS.flat(), ...Object.values(EXTRA)];
export const tone = (god, k = 0) => god * 3 + k;
export const X = Object.fromEntries(Object.keys(EXTRA).map((k, i) => [k, GODS.length * 3 + i]));

export function courtKit(THREE, air, time) {
  const { Pieza: Base, V, place } = toolkit(THREE);

  /* ---------- materiales ---------- */

  const lam = (o) => air.dress(new THREE.MeshLambertMaterial(o), { ash: 0 });
  const std = (o) => air.dress(new THREE.MeshStandardMaterial(o), { ash: 0 });
  const palette = canvasTexture(THREE, CELLS.length, 1, (g) => CELLS.forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect(i, 0, 1, 1);
  }));
  palette.magFilter = palette.minFilter = THREE.NearestFilter;
  palette.generateMipmaps = false;

  /** Guarda de círculos entrelazados, en oro sobre coral. */
  const frieze = canvasTexture(THREE, 128, 128, (g) => {
    g.fillStyle = '#c96a4c';
    g.fillRect(0, 0, 128, 128);
    for (const [w, c] of [[17, '#8a5a24'], [11, '#e6b456']]) {
      g.strokeStyle = c;
      g.lineWidth = w;
      for (const x of [0, 64, 128]) {
        g.beginPath();
        g.arc(x, 64, 43, 0, TAU);
        g.stroke();
      }
    }
    g.fillStyle = '#ecd6aa';
    g.fillRect(0, 0, 128, 9);
    g.fillRect(0, 119, 128, 9);
  }, { repeat: [1, 1] });
  /** Celosía calada: círculos claros con el fondo oscuro. */
  const lattice = canvasTexture(THREE, 128, 128, (g) => {
    g.fillStyle = '#3a2620';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#ecd8b2';
    g.lineWidth = 9;
    for (const x of [0, 64, 128]) for (const y of [0, 64, 128]) {
      g.beginPath();
      g.arc(x, y, 38, 0, TAU);
      g.stroke();
      g.beginPath();
      g.arc(x + 32, y + 32, 13, 0, TAU);
      g.stroke();
    }
  }, { repeat: [1, 1] });
  /** Follaje: pinceladas claras y oscuras; el color lo pone cada planta. */
  const leaves = (seed, spots) => canvasTexture(THREE, 128, 128, (g) => {
    const r = rng(seed);
    g.fillStyle = '#b4b4b4';
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 620; i++) {
      const v = Math.round(130 + (i / 620) * 125 * (0.5 + r() * 0.5)), x = r() * 128, y = r() * 128, s = 2 + r() * 5, a = r() * TAU;
      g.fillStyle = spots && r() < 0.42 ? `rgb(${spots})` : `rgb(${v},${v},${v})`;
      for (const dx of [0, -128, 128]) for (const dy of [0, -128, 128]) {
        g.beginPath();
        g.ellipse(x + dx, y + dy, s, s * 0.5, a, 0, TAU);
        g.fill();
      }
    }
  }, { repeat: [1, 1] });
  /** Fachada de las casas de la ciudad: revoque con una ventana de arco. */
  const facade = canvasTexture(THREE, 64, 64, (g) => {
    g.fillStyle = '#f0dfbd';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(120,80,50,0.25)';
    g.fillRect(0, 60, 64, 4);
    g.fillStyle = '#5a3a30';
    g.beginPath();
    g.arc(32, 26, 9, Math.PI, 0);
    g.lineTo(41, 48);
    g.lineTo(23, 48);
    g.fill();
  }, { repeat: [1, 1] });

  const cloth = lam({ map: palette, side: THREE.DoubleSide });
  {
    // las telas se mueven: poco arriba, más en la punta (la altura va en la coordenada v)
    const base = cloth.onBeforeCompile;
    cloth.onBeforeCompile = (s) => {
      base(s);
      s.uniforms.uWind = time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace('#include <project_vertex>', `
        vec3 wQ = position;
        #ifdef USE_INSTANCING
          wQ += instanceMatrix[3].xyz;
        #endif
        float wA = 1.0 - uv.y, wP = uWind * 1.9 + wQ.x * 0.55 + wQ.z * 0.7 - wA * 3.4;
        transformed += normal * (sin(wP) * 0.6 + sin(wP * 2.3 + 1.0) * 0.25) * wA * wA * 0.75;
        #include <project_vertex>`);
    };
  }

  const mats = {
    piedra: lam({ map: scaled(blocks(THREE, '#dcbf94', 'co-piedra', { size: 256 }), 3.2) }),
    claro: lam({ map: scaled(blocks(THREE, '#f0dcb6', 'co-claro', { rows: 3, cols: 2, vary: 0.03, gap: 2, size: 256 }), 3.6) }),
    coral: lam({ map: scaled(blocks(THREE, '#dc7f5f', 'co-coral', { rows: 4, cols: 2, vary: 0.05, gap: 2, size: 256 }), 3.4) }),
    bronce: std({ color: '#e4ae48', roughness: 0.34, metalness: 0.45, emissive: '#6a3c08', emissiveIntensity: 0.55 }),
    vidrio: lam({ color: '#5a3426', emissive: '#c26a22', emissiveIntensity: 0.32 }),
    paleta: lam({ map: palette, side: THREE.DoubleSide }),
    tela: cloth,
    friso: lam({ map: frieze }),
    celosia: lam({ map: scaled(lattice, 1.5) }),
    madera: lam({ color: '#8a6040' }),
    tronco: lam({ color: '#a58466' }),
    follaje: lam({ map: scaled(leaves('co-hojas'), 1.7) }),
    flor: lam({ map: scaled(leaves('co-flores', '46,120,52'), 1.5) }),
    palma: lam({ color: '#ffffff', side: THREE.DoubleSide }),
    losa: lam({ map: scaled(flagstones(THREE, '#ecd6ac', 'co-losa', 8), 5) }),
    calle: lam({ map: scaled(flagstones(THREE, '#d2b288', 'co-calle', 8), 9) }),
    pasto: lam({ map: scaled(earth(THREE, 'co-pasto', '#4f8f35', '#86bd4b'), 13) }),
    selva: lam({ map: scaled(earth(THREE, 'co-selva', '#3a6a45', '#6f9a5c'), 70) }),
    arena: lam({ map: scaled(earth(THREE, 'co-arena', '#dcb67c', '#f3dca8'), 11) }),
    agua: lam({ color: '#3fc3cf', emissive: '#0c5f6c', emissiveIntensity: 0.4 }),
    negro: std({ map: scaled(blocks(THREE, '#3a3742', 'co-negro', { rows: 5, cols: 3, vary: 0.12, gap: 2, size: 256 }), 4.4), roughness: 0.52, metalness: 0.15 }),
    negroBorde: std({ color: '#565162', roughness: 0.4, metalness: 0.25 }),
    brasa: lam({ color: '#ffcf7a', emissive: '#ff9a35', emissiveIntensity: 1.1 }),
    fachada: lam({ map: scaled(facade, 1.25) }),
    techo: lam({ map: scaled(blocks(THREE, '#ffffff', 'co-techo', { rows: 7, cols: 6, vary: 0.1, slate: true, size: 192 }), 1.3), side: THREE.DoubleSide }),
  };

  /* ---------- formas ---------- */

  /** Superficie `fn(u, v) → [x, y, z]`, con u y v entre 0 y 1. */
  const sheet = (fn, nu, nv, uv = (u, v) => [u, v]) => {
    const pos = [], tex = [];
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) {
      const u = (i + a) / nu, v = (j + b) / nv;
      pos.push(...fn(u, v));
      tex.push(...uv(u, v));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
    return g;
  };
  const dye = (geo, cell, v = () => 1) => {
    const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) uv.set([(cell + 0.5) / CELLS.length, v(p.getX(i), p.getY(i), p.getZ(i))], i * 2);
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return geo;
  };

  class Pieza extends Base {
    /** Geometría de un color de la paleta. */
    tint(cell, geo, m = null, mat = 'paleta', v) {
      return this.add(mat, dye(geo, cell, v), m, { own: true });
    }

    /** Lo que dibuje `fn` con el material 'paleta' queda de ese color. */
    dyed(cell, fn) {
      const from = this.parts.paleta?.length ?? 0;
      fn(this);
      for (const g of (this.parts.paleta ?? []).slice(from)) dye(g, cell);
      return this;
    }

    use(o, x, y, z, ry = 0, s = 1) {
      this.carry(o, x, y, z, ry, s);
      return super.use(o, x, y, z, ry, s);
    }

    absorb(o, x, y, z, ry = 0, s = 1) {
      this.carry(o, x, y, z, ry, s);
      return super.absorb(o, x, y, z, ry, s);
    }

    /** Las plantas de cada pieza viajan con ella: después se dibujan todas juntas. */
    plant(kind, x, y, z, s = 1, ry = 0) {
      (this.plants ??= []).push({ kind, x, y, z, s, ry });
      return this;
    }

    carry(o, x, y, z, ry, s) {
      const c = Math.cos(ry), n = Math.sin(ry);
      for (const p of o.plants ?? []) this.plant(p.kind, x + (p.x * c + p.z * n) * s, y + p.y * s, z + (p.z * c - p.x * n) * s, p.s * s, p.ry + ry);
    }

    /** Estandarte de dos puntas con borde de oro. `ry`: hacia dónde mira. */
    flag(cell, x, y, z, ry, w = 0.9, h = 3) {
      const shape = (hw, hh) => new THREE.ShapeGeometry(new THREE.Shape([V(-hw, 0), V(-hw, -hh), V(0, -hh + hw * 0.9), V(hw, -hh), V(hw, 0)]));
      const m = place(x, y, z, ry), fall = (_, py) => 1 + py / h;
      this.tint(X.oro, shape(w / 2, h).translate(0, 0, 0.12), m, 'tela', fall);
      this.tint(cell, shape(w / 2 - w * 0.11, h - w * 0.2).translate(0, 0, 0.16), m, 'tela', fall);
      return this.box('bronce', w + 0.25, 0.1, 0.16, x + Math.sin(ry) * 0.12, y - 0.03, z + Math.cos(ry) * 0.12, ry);
    }

    /** Banderín triangular en su mástil. */
    pennant(cell, x, y, z, h = 1.6) {
      this.add('bronce', new THREE.CylinderGeometry(0.045, 0.06, h, 5, 1, true).translate(0, h / 2, 0), place(x, y, z));
      return this.tint(cell, sheet((u, v) => [u * 1.15, -0.3 + (v - 0.5) * 0.62 * (1 - u), 0], 4, 1, (u) => [0, 1 - u]), place(x, y + h, z), 'tela', (px) => 1 - (px / 1.15) * 0.7);
    }

    /** Aguja de oro. */
    needle(x, y, z, s = 1) {
      return this.lathe('bronce', [[0.42, 0], [0.44, 0.12], [0.22, 0.24], [0.14, 0.5], [0.3, 0.74], [0.14, 0.98], [0.1, 1.2], [0.17, 1.36], [0.07, 1.55], [0, 3.1]].map(([r, h]) => [r * s, h * s]), x, y, z, 8);
    }

    /** Cúpula de gajos con aro, pétalos de oro y aguja, sobre un tambor con arcos. */
    cupola(god, r, y, x = 0, z = 0, { drum = r * 0.55, arcs = 8, petals = r > 1.7, fine = true } = {}) {
      if (drum) {
        this.lathe('claro', [[r * 0.98, 0], [r * 0.94, drum]], x, y, z, 20);
        for (let i = 0; i < arcs; i++) {
          const a = (i / arcs) * TAU;
          this.arch(x + Math.sin(a) * r * 0.94, y + drum * 0.12, z + Math.cos(a) * r * 0.94, a, (r * 3.1) / arcs, drum * 0.74, { mullion: false, border: 0.06 });
        }
      }
      const y0 = y + drum;
      this.lathe('bronce', [[r * 0.94, 0], [r * 1.1, 0.03 * r], [r * 1.12, 0.1 * r], [r * 1.02, 0.15 * r]], x, y0, z, 24);
      const n = fine ? 10 : 7, prof = Array.from({ length: n + 1 }, (_, i) => {
        const a = (i / n) * (Math.PI / 2);
        return [Math.max(0.001, Math.cos(a) ** 0.86 * r), Math.sin(a) * r * 0.98];
      });
      this.tint(tone(god), new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), fine ? 30 : 18), place(x, y0 + r * 0.1, z));
      const ribs = fine ? 10 : 6, step = fine ? 2 : 1;
      for (let i = 0; i < ribs; i++) {
        const a = (i / ribs) * TAU, at = (j) => [x + Math.cos(a) * (prof[j][0] + 0.01), y0 + r * 0.1 + prof[j][1], z + Math.sin(a) * (prof[j][0] + 0.01)];
        for (let k = 0; k < n; k += step) this.beam('bronce', at(k), at(Math.min(n, k + step)), r * 0.032);
        if (petals) {
          const b = a + Math.PI / ribs, w = r * 0.27;
          const petal = new THREE.ShapeGeometry(new THREE.Shape([V(-w, 0), V(w, 0), V(w * 0.72, w * 0.85), V(0, w * 1.7), V(-w * 0.72, w * 0.85)])).rotateX(-0.22).translate(0, r * 0.1, r * 1.045);
          this.add('bronce', petal, place(x, y0, z, b));
        }
      }
      return this.needle(x, y0 + r * 1.06, z, 0.32 + r * 0.24);
    }

    /** Columna roja con hojas verdes en la base y el capitel. */
    redColumn(x, y, z, h, r = 0.2) {
      this.box('claro', r * 3, h * 0.06, r * 3, x, y, z);
      this.lathe('paleta', [[r, h * 0.06], [r * 0.9, h * 0.94]], x, y, z, 8, { own: true });
      dye(this.parts.paleta.at(-1), X.rojo);
      for (const prof of [[[r * 1.2, h * 0.06], [r * 1.65, h * 0.14], [r * 1.02, h * 0.2]], [[r * 0.95, h * 0.78], [r * 1.85, h * 0.92], [r * 1.2, h * 0.94]]]) this.tint(X.hoja, new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 6), place(x, y, z));
      return this.box('claro', r * 3.5, h * 0.06, r * 3.5, x, y + h * 0.94, z);
    }

    /** Pared con `n` arcos abiertos de lado a lado. */
    arcade(mat, w, h, n, aw, ah, d, x, y, z, ry = 0) {
      const s = new THREE.Shape([V(-w / 2, 0), V(w / 2, 0), V(w / 2, h), V(-w / 2, h)]);
      for (let i = 0; i < n; i++) {
        const cx = ((i + 0.5) / n - 0.5) * w, hole = new THREE.Path();
        hole.moveTo(cx - aw / 2, 0.001);
        hole.lineTo(cx - aw / 2, ah - aw / 2);
        hole.absarc(cx, ah - aw / 2, aw / 2, Math.PI, 0, true);
        hole.lineTo(cx + aw / 2, 0.001);
        s.holes.push(hole);
      }
      return this.add(mat, new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -d / 2), place(x, y, z, ry));
    }

    /** Franja con dibujo propio (la guarda o la celosía) apoyada en una pared. */
    band(mat, w, h, x, y, z, ry = 0, tile = h) {
      const g = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0.04);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * w) / tile);
      return this.add(mat, g, place(x, y, z, ry), { own: true });
    }

    /** Cuerpo de edificio: paredes, zócalo, cornisa y baranda. */
    body(mat, w, h, d, x, y, z, { c = 0.2, rail = 0.45, lid = null, frieze: f = 0 } = {}) {
      this.prism(mat, oct(w, d, c), y, h, x, z);
      this.cornice(w, d, c, y + h - 0.2, 0.4, 0.2, x, z);
      if (rail) this.rim('claro', oct(w + 0.3, d + 0.3, c), oct(w - 0.2, d - 0.2, c), y + h + 0.2, rail, x, z);
      if (lid != null) this.dyed(lid, (p) => p.prism('paleta', oct(w - 0.4, d - 0.4, c), y + h + 0.12, 0.12, x, z));
      if (f) for (const [k, len, off] of [[0, w, d], [Math.PI, w, d], [Math.PI / 2, d, w], [-Math.PI / 2, d, w]]) this.band('friso', len - c * 2, f, x + (Math.sin(k) * off) / 2, y + h - 0.24 - f, z + (Math.cos(k) * off) / 2, k);
      return this;
    }

    /** Toldo a rayas, más bajo adelante y un poco combado. */
    awning(cells, w, d, y, rise, x = 0, z = 0, ry = 0) {
      const n = 8, m = place(x, y, z, ry);
      for (let i = 0; i < n; i++) this.tint(cells[i % cells.length], sheet((u, v) => [((i + u) / n - 0.5) * w, rise * (1 - v) - Math.sin(v * Math.PI) * 0.28, (v - 0.5) * d], 1, 4), m);
      for (let i = 0; i < n; i++) this.tint(cells[(i + 1) % cells.length], sheet((u, v) => [((i + u) / n - 0.5) * w, -v * (0.42 - Math.abs(u - 0.5) * 0.4), d / 2], 2, 1), m);
      return this;
    }

    /** Tela colgada entre dos columnas. */
    swag(cell, w, drop, x, y, z, ry = 0) {
      return this.tint(cell, sheet((u, v) => [(u - 0.5) * w, -Math.sin(u * Math.PI) * drop * (0.55 + v * 0.75) - v * 0.12, Math.sin(v * 3 + u * 5) * 0.06], 6, 2), place(x, y, z, ry));
    }

    steps(w, rise, run, n, x, y, z, ry = 0) {
      const s = new Pieza();
      for (let i = 0; i < n; i++) s.box('claro', w, rise * (1 - i / n), run / n, 0, 0, (run / n) * (i + 0.5));
      for (const k of [-1, 1]) s.along('claro', [[0, 0], [run, 0], [run, 0.3], [0.3, rise + 0.32], [0, rise + 0.32]], -0.16, 0.16, k * (w / 2 + 0.14));
      return this.use(s, x, y, z, ry);
    }

    /** Torre redonda con cornisa. */
    drum(mat, r0, r1, h, x, y, z, n = 18) {
      this.lathe(mat, [[r0 * 1.12, 0], [r0 * 1.12, 0.5], [r0, 0.6], [r1, h - 0.7]], x, y, z, n);
      this.lathe('claro', [[r1, h - 0.75], [r1 * 1.16, h - 0.4], [r1 * 1.16, h - 0.1], [r1 * 1.02, h], [0, h + 0.001]], x, y, z, n);
      return this.lathe('bronce', [[r1 * 1.03, h - 0.98], [r1 * 1.07, h - 0.88], [r1 * 1.03, h - 0.78]], x, y, z, n);
    }
  }

  /* ---------- los palacios de los Retornados ---------- */

  const windows = (p, n, span, x, y, z, ry, w = 0.75, h = 1.7) => p.arches(n, span, x, y, z, ry, w, h, { mullion: false, border: 0.11 });
  const around = (p, n, r, x, y, z, w, h) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      p.arch(x + Math.sin(a) * r, y, z + Math.cos(a) * r, a, w, h, { mullion: false, border: 0.09 });
    }
  };
  /** La base de cada palacio, con macetas y canteros. */
  const podium = (w = 12, d = 9, h = 0.8) => {
    const p = new Pieza().prism('piedra', oct(w, d, 0.7), 0, h).prism('claro', oct(w + 0.3, d + 0.3, 0.8), h - 0.14, 0.14);
    p.plant('palma', -w / 2 + 0.2, 0, d / 2 + 0.9, 0.85).plant('palma', w / 2 - 0.1, 0, -d / 2 - 0.9, 1);
    for (const [x, z] of [[-w * 0.3, d / 2 + 0.7], [w * 0.32, d / 2 + 0.7], [-w / 2 - 0.7, 0], [w / 2 + 0.7, 1], [0.6, -d / 2 - 0.8], [-w * 0.35, -d / 2 - 0.7]]) p.plant('mata', x, 0, z, 1.1);
    return p;
  };

  const PALACE = {
    /** 1. Torre redonda con gran cúpula. */
    torre(g) {
      const p = podium();
      p.body('coral', 7.8, 4.4, 6.4, -1.9, 0.8, -0.4, { lid: tone(g, 2), frieze: 0.55 });
      windows(p, 3, 4.6, -1.9, 1.1, 2.8, 0, 1.1, 2.3);
      windows(p, 4, 5.6, -1.9, 1.1, -3.6, Math.PI, 0.8, 2.1);
      windows(p, 3, 4, -5.8, 1.1, -0.4, -Math.PI / 2, 0.8, 2.1);
      p.body('claro', 4.4, 2.6, 3.6, -1.6, 5.4, -1.2, { rail: 0.3 });
      windows(p, 3, 2.8, -1.6, 5.7, 0.6, 0, 0.6, 1.4);
      windows(p, 3, 2.8, -1.6, 5.7, -3, Math.PI, 0.6, 1.4);
      p.dyed(tone(g), (q) => q.loft('paleta', oct(4, 3.2, 0.2), 8.3, oct(0.9, 0.7, 0.1), 9.6, -1.6, -1.2)).needle(-1.6, 9.55, -1.2, 0.6);
      p.drum('claro', 2.35, 2.2, 8, 3.7, 0.8, -0.6);
      around(p, 7, 2.33, 3.7, 1.5, -0.6, 0.7, 1.8);
      around(p, 9, 2.26, 3.7, 5.2, -0.6, 0.5, 1.3);
      p.cupola(g, 2.45, 8.8, 3.7, -0.6, { drum: 1.1, arcs: 10 });
      p.drum('claro', 1.15, 1.05, 6.4, -5.2, 0.8, 2.2, 12).cupola(g, 1.15, 7.2, -5.2, 2.2, { drum: 0.7, arcs: 6, fine: false });
      p.steps(2.6, 0.8, 1.4, 5, -1.9, 0, 4.5);
      p.flag(tone(g), 3.7, 6.6, 1.75, 0, 1, 3.6).flag(tone(g), -4.2, 4.3, 2.85, 0, 0.7, 2.4).flag(tone(g), 0.5, 4.3, 2.85, 0, 0.7, 2.4).flag(tone(g), 3.7, 6.6, -2.95, Math.PI, 1, 3.6);
      return p.plant('enredadera', -5.7, 5, -2.4, 1, -Math.PI / 2).plant('enredadera', 0.4, 5, -3.6, 1.1, Math.PI);
    },

    /** 2. Terrazas escalonadas con escalera al frente. */
    terrazas(g) {
      const p = podium(12, 8.6, 0.5);
      p.body('claro', 11.4, 2.7, 7.8, 0, 0.5, -0.2, { rail: 0.4, frieze: 0.45 });
      windows(p, 6, 9.4, 0, 0.7, -4.1, Math.PI, 0.9, 1.7);
      for (const s of [-1, 1]) {
        windows(p, 2, 2, s * 3.9, 0.7, 3.7, 0, 0.9, 1.7);
        windows(p, 4, 5.4, s * 5.7, 0.7, -0.2, (s * Math.PI) / 2, 0.8, 1.6);
        // pabellones de las esquinas
        for (const [a, b] of [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]]) p.redColumn(s * 4.5 + a, 3.4, 2.4 + b, 1.7, 0.11);
        p.box('claro', 1.8, 0.2, 1.8, s * 4.5, 5.1, 2.4).cupola(g, 0.85, 5.3, s * 4.5, 2.4, { drum: 0, fine: false });
        p.flag(tone(g), s * 5.75, 3, 1.9, (s * Math.PI) / 2, 0.9, 2.3).flag(tone(g), s * 2.1, 3, 3.75, 0, 0.7, 2);
      }
      p.steps(2.5, 3, 2.7, 11, 0, 0.2, 3.6);
      p.body('coral', 8, 2.6, 5, 0, 3.5, -1.3, { rail: 0.4, lid: tone(g, 1), frieze: 0.45 });
      p.arcade('claro', 7.4, 2.4, 5, 1.05, 1.9, 0.4, 0, 3.6, 1.5);
      windows(p, 5, 6, 0, 3.7, -3.8, Math.PI, 0.8, 1.6);
      p.body('claro', 5, 2.2, 3.6, 0, 6.3, -1.6, { rail: 0.3 });
      windows(p, 3, 3.2, 0, 6.5, 0.2, 0, 0.7, 1.4);
      windows(p, 3, 3.2, 0, 6.5, -3.4, Math.PI, 0.7, 1.4);
      p.cupola(g, 1.95, 8.5, 0, -1.6, { drum: 1, arcs: 9 });
      return p.plant('palma', -3.2, 3.4, 2.5, 0.55).plant('palma', 3.2, 3.4, 2.5, 0.55).plant('mata', -2.4, 6.2, 0.7, 0.7).plant('mata', 2.4, 6.2, 0.7, 0.7).plant('enredadera', 3, 3.5, -4.1, 1, Math.PI);
    },

    /** 3. Dos torres unidas por un puente. */
    gemelas(g) {
      const p = podium(12, 8, 0.6);
      for (const s of [-1, 1]) {
        p.prism('piedra', oct(4.6, 4.6, 1), 0.6, 1.8, s * 3.9, 0.4).prism('claro', oct(4.8, 4.8, 1), 2.3, 0.16, s * 3.9, 0.4);
        p.drum('claro', 1.75, 1.6, 8.8, s * 3.9, 0.6, 0.4);
        around(p, 6, 1.72, s * 3.9, 3, 0.4, 0.55, 1.4);
        around(p, 8, 1.66, s * 3.9, 7.2, 0.4, 0.42, 1.1);
        p.cupola(g, 1.75, 9.4, s * 3.9, 0.4, { drum: 0.9, arcs: 8 });
        p.flag(tone(g), s * 3.9, 7, 2.1, 0, 0.75, 3.4).flag(tone(g), s * 3.9, 7, -1.3, Math.PI, 0.75, 3.4);
        p.plant('enredadera', s * 2.5, 6.9, 1.4, 1.2).plant('enredadera', s * 5, 2.4, 2.6, 0.8);
      }
      p.arcade('claro', 5.4, 6.6, 1, 4, 5.2, 2, 0, 0.6, 0.2);
      p.band('friso', 5.2, 0.6, 0, 6.3, 1.2).band('friso', 5.2, 0.6, 0, 6.3, -0.8, Math.PI);
      p.rim('claro', oct(5.4, 2.3), oct(5, 1.9), 7.2, 0.55, 0, 0.2);
      p.body('coral', 7.4, 4, 2.8, 0, 0.6, -2.9, { lid: tone(g), frieze: 0.5 });
      windows(p, 5, 5.8, 0, 0.9, -4.3, Math.PI, 0.8, 2.1);
      p.arch(0, 0.6, -1.5, 0, 1.6, 3);
      p.steps(3.4, 0.6, 1, 4, 0, 0, 4);
      return p.plant('mata', 0, 5.2, -2.9, 0.9).plant('palma', -2.2, 5, -3, 0.5).plant('palma', 2.2, 5, -3, 0.5);
    },

    /** 4. Patio con galería de columnas y tres cúpulas. */
    patio(g) {
      const p = podium(12.4, 9.4, 0.7);
      p.body('claro', 11.8, 4.2, 3, 0, 0.7, -2.9, { lid: tone(g), frieze: 0.5 });
      windows(p, 7, 9.6, 0, 1, -4.4, Math.PI, 0.8, 2.1);
      for (const s of [-1, 1]) {
        p.body('coral', 2.8, 4.2, 5.4, s * 4.5, 0.7, 1.3, { lid: tone(g), frieze: 0.5 });
        windows(p, 4, 4.2, s * 5.9, 1, 1.3, (s * Math.PI) / 2, 0.75, 2.1);
        windows(p, 1, 0, s * 4.5, 1, 4, 0, 1, 2.3);
        windows(p, 3, 3, s * 3.1, 1, 1.4, (-s * Math.PI) / 2, 0.8, 2);
        p.cupola(g, 1.35, 5.3, s * 4.5, 2.4, { drum: 0.9, arcs: 8 });
        p.flag(tone(g), s * 5.95, 3.9, 1.3, (s * Math.PI) / 2, 0.8, 2.5);
      }
      // la galería, con telas entre las columnas
      p.arcade('claro', 6.1, 1.2, 5, 0.9, 0.62, 0.4, 0, 3.2, 0.1).box('claro', 6.3, 0.3, 1.7, 0, 4.4, -0.6);
      for (let i = 0; i < 6; i++) p.redColumn(-2.95 + i * 1.18, 0.7, 0.1, 2.5, 0.13);
      for (let i = 0; i < 5; i++) p.swag(tone(g, i % 2), 1.1, 0.5, -2.36 + i * 1.18, 3.15, 0.34);
      windows(p, 5, 4.8, 0, 0.8, -1.4, 0, 0.7, 2);
      p.body('claro', 3.6, 2, 3, 0, 5.1, -2.9, { rail: 0 }).cupola(g, 1.75, 7.3, 0, -2.9, { drum: 0.9, arcs: 9 });
      p.prism('agua', ngon(1, 12), 0.7, 0.14, 0, 2.2).rim('claro', ngon(1.25, 12), ngon(1, 12), 0.7, 0.3, 0, 2.2);
      p.rim('claro', oct(6, 0.4), oct(5.9, 0.3), 0.7, 0.01, 0, 4.4);
      for (const s of [-1, 1]) p.box('claro', 1.9, 0.7, 0.35, s * 2.1, 0.7, 4.3);
      return p.plant('palma', -2.2, 0.7, 2.9, 0.7).plant('palma', 2.2, 0.7, 2.9, 0.7).plant('mata', -2.2, 0.7, 1.7, 0.8).plant('mata', 2.2, 0.7, 1.7, 0.8).plant('enredadera', -3, 5.1, -4.4, 1.2, Math.PI);
    },

    /** Salón de gran cúpula con cuatro alminares. */
    cupula(g) {
      const p = podium(11.6, 9.4, 0.8);
      p.body('claro', 9, 4.2, 7.2, 0, 0.8, -0.5, { lid: tone(g, 1), frieze: 0.55, c: 0.5 });
      windows(p, 5, 6.8, 0, 1.1, -4.1, Math.PI, 0.9, 2.2);
      for (const s of [-1, 1]) {
        windows(p, 4, 5, s * 4.5, 1.1, -0.5, (s * Math.PI) / 2, 0.9, 2.2);
        for (const z of [-3.9, 2.9]) {
          p.drum('claro', 0.62, 0.52, 8, s * 4.6, 0.8, z, 10).cupola(g, 0.62, 8.8, s * 4.6, z, { drum: 0.55, arcs: 5, fine: false });
        }
        p.cupola(g, 1.2, 5, s * 3, 1.6, { drum: 0.5, arcs: 7, fine: false }).cupola(g, 1.2, 5, s * 3, -2.6, { drum: 0.5, arcs: 7, fine: false });
        p.flag(tone(g), s * 3.4, 4.2, 3.15, 0, 0.75, 2.5);
      }
      p.prism('claro', ngon(3.3, 12), 5, 0.7, 0, -0.5).cupola(g, 3, 5.7, 0, -0.5, { drum: 1.4, arcs: 12 });
      // pórtico
      p.arcade('coral', 5.4, 3.7, 3, 1.3, 2.8, 0.5, 0, 0.8, 4).box('claro', 5.8, 0.35, 1.6, 0, 4.5, 3.5).band('friso', 5.2, 0.5, 0, 3.92, 4.26);
      for (let i = 0; i < 4; i++) p.redColumn(-2.6 + i * 1.733, 0.8, 4.42, 2.6, 0.14);
      p.steps(4, 0.8, 1.2, 5, 0, 0, 4.7);
      return p.plant('enredadera', 2, 5, -4.1, 1.1, Math.PI).plant('mata', -3.6, 5, -0.4, 0.7);
    },

    /** 8. Pabellón abierto, con toldo a rayas y torre. */
    pabellon(g) {
      const p = podium(12, 9.2, 1.3);
      p.body('coral', 10.4, 4.2, 3.2, 0, 1.3, -2.7, { lid: tone(g, 2), frieze: 0.55 });
      windows(p, 6, 8.4, 0, 1.6, -4.3, Math.PI, 0.85, 2.1);
      windows(p, 5, 7, 0, 1.6, -1.1, 0, 0.9, 2.3);
      p.band('celosia', 1.4, 2, 4.5, 1.7, -1.1).band('celosia', 1.4, 2, -4.5, 1.7, -1.1);
      for (const x of [-4.6, -1.55, 1.55, 4.6]) p.redColumn(x, 1.3, 3.6, 3.1, 0.18).needle(x, 4.4, 3.6, 0.5);
      p.awning([tone(g), X.crema], 9.9, 4.9, 4.3, 1.2, 0, 1.4);
      for (const x of [-3.07, 0, 3.07]) p.swag(tone(g, 1), 2.9, 0.75, x, 4.2, 3.75);
      p.rim('claro', oct(11.4, 5.2), oct(11.1, 4.9), 1.3, 0.5, 0, 1.5);
      for (const s of [-1, 1]) p.drum('claro', 1.15, 1.05, 7.4, s * 4.7, 1.3, -2.7, 12).cupola(g, 1.2, 8.7, s * 4.7, -2.7, { drum: 0.75, arcs: 7 }), around(p, 5, 1.12, s * 4.7, 6.2, -2.7, 0.4, 1.1);
      p.body('claro', 3.4, 1.8, 2.6, 0, 5.6, -2.7, { rail: 0 }).cupola(g, 1.45, 7.5, 0, -2.7, { drum: 0.6, arcs: 8 });
      p.steps(2.8, 1.3, 1.9, 7, 0, 0, 4.5);
      p.flag(tone(g), -4.7, 6, -3.95, Math.PI, 0.7, 2.6).flag(tone(g), 4.7, 6, -3.95, Math.PI, 0.7, 2.6);
      return p.plant('palma', -5.2, 1.3, 2.4, 0.5).plant('palma', 5.2, 1.3, 2.4, 0.5);
    },
  };

  /* ---------- 5 y 6. el palacio del Rey-Dios ---------- */

  function blackPalace() {
    const p = new Pieza(), r = rng('co-negro');
    const spire = (x, y, z, w, h) => p.loft('negro', oct(w, w), y, oct(w * 0.8, w * 0.8), y + h * 0.36, x, z).prism('negroBorde', oct(w * 1.15, w * 1.15), y + h * 0.36, 0.22, x, z).loft('negroBorde', oct(w * 0.8, w * 0.8), y + h * 0.36 + 0.22, oct(0.05, 0.05), y + h, x, z);
    const tiers = [[28, 27, 0, 5.4, 0], [22.5, 21.5, 5.4, 5.2, -0.8], [17, 16, 10.6, 5, -1.6], [11.5, 11, 15.6, 5.2, -2.2], [6.6, 6.6, 20.8, 5.4, -2.6]];
    tiers.forEach(([w, d, y, h, z], i) => {
      p.loft('negro', oct(w, d, 1), y, oct(w - 0.9, d - 0.9, 1), y + h, 0, z);
      p.prism('negroBorde', oct(w + 0.25, d + 0.25, 1), y + h - 0.35, 0.35, 0, z).rim('negro', oct(w - 0.3, d - 0.3, 1), oct(w - 1.2, d - 1.2, 1), y + h, 0.7, 0, z);
      // contrafuertes y ventanas angostas
      for (const [ry, len, off] of [[0, w, d], [Math.PI, w, d], [Math.PI / 2, d, w], [-Math.PI / 2, d, w]]) {
        const n = Math.round(len / 2.3), c = Math.cos(ry), s = Math.sin(ry);
        for (let k = 0; k < n; k++) {
          const u = ((k + 0.5) / n - 0.5) * (len - 2.4), at = (v, o) => [v * c + s * (off / 2 + o), z - v * s + c * (off / 2 + o)];
          if (ry === 0 && Math.abs(u) < (i < 2 ? 4.6 : 1.5)) continue;
          const [bx, bz] = at(u, -0.15);
          p.box('negro', 0.55, h * 0.9, 0.9, bx, y, bz, ry).box('negroBorde', 0.7, 0.24, 1.05, bx, y + h * 0.9, bz, ry);
          if (k < n - 1) {
            const [wx, wz] = at(u + (len - 2.4) / n / 2, -0.34);
            p.arch(wx, y + h * 0.2, wz, ry, 0.5, h * 0.52, { fill: r() < 0.5 ? 'brasa' : 'negro', frame: 'negroBorde', border: 0.1, mullion: false });
          }
        }
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) spire(sx * (w / 2 - 1), y + h, z + sz * (d / 2 - 1), 1.5 - i * 0.14, 6.6 - i * 0.5);
      if (i < 3) for (const k of [-0.42, 0.42]) for (const sz of [-1, 1]) spire(k * w * 0.62, y + h, z + sz * (d / 2 - 0.8), 0.95, 4.2);
    });
    // la torre del centro
    p.loft('negro', oct(4, 4, 0.5), 26.2, oct(3.2, 3.2, 0.5), 30.5, 0, -2.6).prism('negroBorde', oct(4, 4, 0.6), 30.5, 0.4, 0, -2.6);
    p.loft('negroBorde', oct(3, 3, 0.5), 30.9, oct(0.1, 0.1, 0.02), 40, 0, -2.6);
    for (const [x, z] of [[-2.2, 0], [2.2, 0], [0, -2.2], [0, 2.2]]) spire(x, 26.2, z - 2.6, 0.8, 7);
    p.arch(0, 26.8, -0.6, 0, 0.9, 2.9, { fill: 'brasa', frame: 'negroBorde', mullion: false });
    // escalinata y portal
    const st = new Pieza();
    for (let i = 0; i < 26; i++) st.box(i % 2 ? 'negroBorde' : 'negro', 6.4, 10.6 * (1 - i / 26), 12 / 26, 0, 0, (12 / 26) * (i + 0.5));
    for (const k of [-1, 1]) {
      st.along('negro', [[0, 0], [12.3, 0], [12.3, 0.8], [0.6, 11.4], [0, 11.4]], -0.55, 0.55, k * 3.75);
      st.box('negro', 1.9, 2.4, 1.9, k * 3.75, 0, 12.4).lathe('bronce', [[0.2, 0], [0.7, 0.5], [0.75, 0.7], [0, 0.71]], k * 3.75, 2.4, 12.4, 10).lathe('brasa', [[0.55, 0], [0.4, 0.5], [0, 1.1]], k * 3.75, 3.05, 12.4, 7);
    }
    p.use(st, 0, 0, 9.4);
    p.box('negro', 8, 6.6, 2.4, 0, 10.6, 6.4).prism('negroBorde', oct(8.5, 2.9), 17.2, 0.4, 0, 6.4);
    p.loft('negro', oct(8, 2.4), 17.6, oct(1.6, 0.6), 21.4, 0, 6.4);
    p.arch(0, 10.6, 7.6, 0, 3, 5.6, { fill: 'brasa', frame: 'negroBorde', border: 0.6, mullion: false });
    for (let i = -2; i <= 2; i++) p.box('negro', 0.12, 5, 0.12, i * 0.55, 10.6, 7.82);
    for (const k of [-1, 1]) spire(k * 4.1, 10.6, 6.9, 1.5, 12);
    return p;
  }

  /* ---------- 7. el anfiteatro ---------- */

  function arena(R) {
    const p = new Pieza(), H = 4.6, ring = (rad, n = 48) => ngon(rad, n);
    p.rim('coral', ring(R), ring(R - 0.7), 0, H);
    p.rim('claro', ring(R + 0.35), ring(R - 0.8), 0, 0.5).rim('claro', ring(R + 0.3), ring(R - 0.8), 2.3, 0.28).rim('claro', ring(R + 0.35), ring(R - 0.9), H, 0.45);
    const n = 26;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * TAU, x = Math.sin(a), z = Math.cos(a);
      p.arch(x * R, 0.4, z * R, a, 1.35, 1.8, { mullion: false, border: 0.16 }).arch(x * R, 2.7, z * R, a, 1.05, 1.55, { mullion: false, border: 0.14 });
      const b = (i / n) * TAU;
      p.box('claro', 0.34, H, 0.4, Math.sin(b) * (R + 0.1), 0, Math.cos(b) * (R + 0.1), b);
      if (i % 2) p.needle(Math.sin(b) * (R - 0.2), H + 0.45, Math.cos(b) * (R - 0.2), 0.34);
    }
    // gradas
    const rows = 8, r0 = R - 0.75, r1 = R * 0.46;
    for (let i = 0; i < rows; i++) {
      const a = r0 + ((r1 - r0) * i) / rows, b = r0 + ((r1 - r0) * (i + 1)) / rows, y = H - 0.5 - (i * (H - 1.3)) / rows;
      p.rim(i % 2 ? 'piedra' : 'claro', ring(a), ring(b), 0, y);
    }
    p.lathe('arena', [[r1, 0], [0, 0.001]], 0, 0.12, 0, 40);
    // los palcos de los dioses
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.24 + i * 0.253), g = (i * 5 + 2) % GODS.length, m = new Pieza();
      m.box('claro', 2.5, 0.9, 1.9, 0, 3.4, 0);
      for (const [x, z] of [[-1.1, 0.8], [1.1, 0.8], [-1.1, -0.8], [1.1, -0.8]]) m.redColumn(x, 4.3, z, 1.6, 0.09);
      m.awning([tone(g), X.crema], 2.7, 2.2, 5.9, 0.5);
      p.use(m, Math.sin(a) * (R - 1.5), 0, Math.cos(a) * (R - 1.5), a + Math.PI);
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.12;
      p.pennant(tone((i * 3) % 14), Math.sin(a) * (R - 0.1), H + 0.4, Math.cos(a) * (R - 0.1), 2.1);
    }
    return p;
  }

  /* ---------- 9, 10 y 11. la muralla ---------- */

  /** Un tramo de muralla de largo `L`; el lado de afuera mira a +z. */
  function wallRun(L) {
    const p = new Pieza();
    p.box('piedra', L + 0.1, 5, 1.3).box('claro', L + 0.1, 0.55, 1.7).box('claro', L + 0.1, 0.24, 1.65, 0, 3.05).box('claro', L + 0.1, 0.26, 1.75, 0, 4.2);
    for (const k of [0, Math.PI]) p.band('friso', L, 0.9, 0, 3.3, k ? -0.66 : 0.66, k);
    p.band('coral', L - 1, 2.2, 0, 0.7, 0.66, 0, 3);
    for (let i = 0; i < 3; i++) p.box('claro', L / 3 - 0.55, 0.85, 0.45, ((i + 0.5) / 3 - 0.5) * L, 5, 0.45);
    p.box('claro', 0.7, 4.7, 2.1, -L / 2, 0, 0).box('claro', 0.9, 0.9, 2.6, -L / 2, 0, 0);
    return p;
  }

  function wallTower() {
    const p = new Pieza().lathe('piedra', [[2.5, -1.4], [2.35, 0.8], [2.1, 1], [1.95, 6]], 0, 0, 0, 18);
    p.lathe('bronce', [[1.98, 6], [2.12, 6.1], [1.98, 6.2]], 0, 0, 0, 18).lathe('claro', [[1.95, 6.2], [2.5, 7], [2.5, 7.8], [2.1, 7.8], [2.1, 7.2], [0, 7.2]], 0, 0, 0, 18);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      p.box('claro', 0.8, 0.8, 0.42, Math.sin(a) * 2.28, 7.8, Math.cos(a) * 2.28, a);
      if (i % 3 === 0) p.box('claro', 0.8, 2.4, 0.9, Math.sin(a + 0.35) * 2.2, -1, Math.cos(a + 0.35) * 2.2, a + 0.35);
    }
    for (const a of [0, 2.1, -2.1]) p.arch(Math.sin(a) * 1.98, 3.2, Math.cos(a) * 1.98, a, 0.42, 1.3, { mullion: false, border: 0.1 });
    return p;
  }

  /** La puerta de la Corte: el frente mira a +z. */
  function gate(w) {
    const p = new Pieza(), red = 0;
    p.arcade('claro', w + 1.4, 8.4, 1, w * 0.62, 6.4, 3, 0, 0, 0);
    p.band('friso', w + 1.2, 0.8, 0, 7, 1.5).band('friso', w + 1.2, 0.8, 0, 7, -1.5, Math.PI);
    p.cornice(w + 1.4, 3, 0, 8.2, 0.5, 0.3).rim('claro', oct(w + 1.6, 3.2), oct(w + 1, 2.6), 8.7, 0.6);
    p.arch(0, 0, 1.5, 0, w * 0.62, 6.4, { fill: 'noche', frame: 'coral', border: 0.55, mullion: false });
    for (let i = -3; i <= 3; i++) p.box('bronce', 0.09, 6 - Math.abs(i) * 0.42, 0.09, i * 0.56, 0, 1.75);
    for (const y of [1.4, 2.8, 4.2]) p.box('bronce', w * 0.6, 0.09, 0.09, 0, y, 1.75);
    p.prism('claro', ngon(2, 12), 8.7, 0.8).cupola(red, 1.85, 9.5, 0, 0, { drum: 1, arcs: 9 });
    for (const s of [-1, 1]) {
      const x = s * (w / 2 + 2.2);
      p.drum('coral', 1.7, 1.6, 9, x, 0, 0.3, 14).cupola(red, 1.6, 9, x, 0.3, { drum: 0.9, arcs: 8 });
      around(p, 6, 1.68, x, 5.6, 0.3, 0.45, 1.3);
      p.flag(tone(red), x, 5, 2.02, 0, 1, 3.4).flag(tone(red), x, 5, -1.42, Math.PI, 1, 3.4);
      p.plant('enredadera', s * (w / 2 + 0.6), 8.4, 1.5, 1.5).plant('palma', s * (w / 2 + 3.6), 0, -2.4, 1);
    }
    return p;
  }

  /* ---------- 13, 17, 18 y 20. lo que hay en el césped ---------- */

  function fountain() {
    const p = new Pieza();
    p.rim('piedra', ngon(3.4, 8), ngon(3, 8), 0, 0.8).rim('claro', ngon(3.5, 8), ngon(2.9, 8), 0.8, 0.14).prism('agua', ngon(3, 8), 0, 0.62);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      p.box('claro', 0.62, 1.2, 0.62, Math.cos(a) * 3.3, 0, Math.sin(a) * 3.3, -a).needle(Math.cos(a) * 3.3, 1.2, Math.sin(a) * 3.3, 0.26);
      if (i % 2) p.plant('mata', Math.cos(a) * 4.1, 0, Math.sin(a) * 4.1, 0.9);
    }
    for (const [r, y] of [[1.7, 1.5], [1.05, 2.6], [0.55, 3.5]]) {
      p.lathe('claro', [[0.24, y - 1], [0.3, y - 0.3], [r, y], [r, y + 0.14], [r * 0.86, y + 0.14], [r * 0.8, y + 0.02]], 0, 0, 0, 14).lathe('agua', [[r * 0.86, y + 0.09], [0, y + 0.091]], 0, 0, 0, 14);
      p.lathe('chorro', [[r * 0.99, y + 0.1], [r * 1.12, y - 0.2], [r * 1.18, Math.max(0.62, y - 1)]], 0, 0, 0, 14);
    }
    return p.needle(0, 3.6, 0, 0.45);
  }

  /** D'Denir: guerrero de piedra con lanza y escudo, sin rasgos. */
  function warrior() {
    const p = new Pieza().box('piedra', 1.5, 0.3, 1.5).box('piedra', 1.15, 0.9, 1.15, 0, 0.3).box('claro', 1.35, 0.16, 1.35, 0, 1.2);
    p.lathe('piedra', [[0.42, 1.36], [0.3, 2.2], [0.34, 2.75], [0.44, 3.05], [0.2, 3.3], [0.12, 3.36]], 0, 0, 0, 9);
    p.add('piedra', new THREE.SphereGeometry(0.22, 8, 6), place(0, 3.55, 0));
    p.box('piedra', 0.18, 0.9, 0.2, -0.48, 2.2, 0.1).box('piedra', 0.18, 0.8, 0.2, 0.46, 2.3, 0.12);
    p.beam('piedra', [-0.56, 1.36, 0.26], [-0.56, 4.1, 0.26], 0.04).loft('piedra', oct(0.16, 0.05), 4.1, oct(0.01, 0.01), 4.5, -0.56, 0.26);
    return p.loft('claro', oct(0.6, 0.12, 0.05), 2, oct(0.66, 0.12, 0.05), 2.9, 0.52, 0.36);
  }

  /** Galería abierta de arcos, columnas y telas. */
  function gallery(n = 6) {
    const w = n * 1.9, p = new Pieza().box('claro', w + 0.8, 0.3, 2.6);
    for (const z of [-0.9, 0.9]) {
      p.arcade('claro', w, 1.7, n, 1.45, 0.85, 0.4, 0, 2.5, z).band('friso', w, 0.55, 0, 3.55, z + Math.sign(z) * 0.2, z > 0 ? 0 : Math.PI);
      for (let i = 0; i <= n; i++) p.redColumn(-w / 2 + i * 1.9, 0.3, z, 2.2, 0.17);
      for (let i = 0; i < n; i++) p.swag([X.rojo, X.oro, tone(6)][i % 3], 1.8, 0.7, -w / 2 + (i + 0.5) * 1.9, 2.75, z + Math.sign(z) * 0.28);
    }
    p.box('claro', w + 0.7, 0.26, 2.7, 0, 4.2);
    for (let i = 0; i < n; i += 2) p.plant('mata', -w / 2 + i * 1.9 + 0.8, 4.4, 0.5, 0.75).plant('enredadera', -w / 2 + i * 1.9 + 1.4, 4.4, 1.3, 0.7);
    return p;
  }

  /* ---------- 19. las plantas ---------- */

  const jitter = (seed, detail, k) => {
    const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, seen = new Map(), r = rng(seed);
    for (let i = 0; i < p.count; i++) {
      const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
      if (!seen.has(key)) seen.set(key, 1 - k / 2 + r() * k);
      const s = seen.get(key);
      p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
    }
    g.deleteAttribute('normal');
    return g;
  };
  const piece = (fn) => {
    const p = new Pieza();
    fn(p);
    return p;
  };
  const PLANTS = {
    palma: () => piece((p) => {
      const bend = (t) => [t * t * 0.5, t * 4.2];
      for (let i = 0; i < 4; i++) {
        const [ax, ay] = bend(i / 4), [bx, by] = bend((i + 1) / 4);
        p.beam('tronco', [ax, ay, 0], [bx, by, 0], 0.15 - i * 0.015);
      }
      for (let i = 0; i < 10; i++) {
        const up = i % 2 ? 0.9 : 0.35, len = 2 + (i % 3) * 0.22;
        p.add('palma', sheet((u, v) => {
          const w = Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.06)) * 0.36, s = v * 2 - 1;
          return [s * w, up * u * 1.5 - u * u * 2.3 - Math.abs(s) * 0.17 * (1 - u * 0.4), u * len];
        }, 5, 2), place(0.5, 4.15, 0, (i / 10) * TAU + 0.2));
      }
    }),
    arbol: () => piece((p) => {
      p.beam('tronco', [0, 0, 0], [0.1, 1.5, 0], 0.16).beam('tronco', [0.1, 1.3, 0], [0.8, 2.2, 0.2], 0.09).beam('tronco', [0.1, 1.3, 0], [-0.6, 2.3, -0.3], 0.09);
      for (const [x, y, z, s] of [[0, 2.8, 0, 1.15], [1, 2.4, 0.3, 0.85], [-0.9, 2.5, -0.35, 0.9], [0.2, 2.35, -0.9, 0.8], [-0.2, 2.35, 0.95, 0.8]]) p.add('flor', jitter(`co-copa${x}`, 1, 0.3).scale(s, s * 0.75, s), place(x, y, z));
    }),
    cipres: () => piece((p) => p.lathe('follaje', [[0.05, 0], [0.5, 0.5], [0.55, 1.3], [0.34, 2.9], [0, 4.4]], 0, 0, 0, 7)),
    mata: () => piece((p) => {
      for (const [x, z, s] of [[0, 0, 0.62], [0.55, 0.2, 0.42], [-0.45, 0.32, 0.46], [0.05, -0.5, 0.4]]) p.add('flor', jitter(`co-mata${x}`, 0, 0.4).scale(s, s * 0.8, s), place(x, s * 0.55, z));
    }),
    enredadera: () => piece((p) => {
      const r = rng('co-enredadera');
      for (let i = 0; i < 13; i++) {
        const x = (r() - 0.5) * 1.9, s = 0.2 + r() * 0.16;
        p.add('flor', jitter(`co-gajo${i}`, 0, 0.5).scale(s * 1.2, s * 1.3, s * 0.7), place(x, 0.12 - r() * r() * (2.4 - Math.abs(x) * 1.2), 0.14));
      }
    }),
    /* la misma mata, más simple, para la selva lejana */
    monte: () => piece((p) => {
      for (const [x, y, z, s] of [[0, 1.5, 0, 1.6], [1.4, 1.1, 0.6, 1.25], [-1.2, 1.2, -0.6, 1.35]]) p.add('follaje', jitter(`co-monte${x}`, 0, 0.3).scale(s, s * 0.85, s), place(x, y, z));
    }),
    selva: () => piece((p) => {
      for (const [x, y, z, s] of [[0, 1.5, 0, 1.5], [1.4, 1.1, 0.6, 1.15], [-1.2, 1.2, -0.6, 1.25]]) p.add('follaje', jitter(`co-selva${x}`, 1, 0.34).scale(s, s * 0.85, s), place(x, y, z));
    }),
  };

  /* ---------- la ciudad y el puerto ---------- */

  /** Casas de T'Telir: [paredes, techo]; el color del techo lo pone cada una. */
  const HOMES = [
    [(p) => p.box('fachada', 2.5, 2, 2.1), (p) => p.loft('techo', oct(2.8, 2.4), 2, oct(1.2, 0.25), 2.85)],
    [(p) => p.box('fachada', 2.3, 3, 2.2).box('fachada', 1.2, 0.7, 1.1, 0.4, 3, -0.3), (p) => p.rim('techo', oct(2.5, 2.4), oct(2, 1.9), 3, 0.32).prism('techo', oct(1.4, 1.3), 3.7, 0.16, 0.4, -0.3)],
    [(p) => p.box('fachada', 2.6, 2, 2.6).lathe('fachada', [[0.95, 2], [0.95, 2.6]], 0, 0, 0, 12), (p) => p.lathe('techo', [[1.05, 2.55], [0.95, 3], [0.6, 3.4], [0.001, 3.6]], 0, 0, 0, 14).rim('techo', oct(2.7, 2.7), oct(2.4, 2.4), 2, 0.2)],
  ].map((list) => list.map(piece));

  function pier(l) {
    const p = new Pieza().box('madera', 1.9, 0.2, l, 0, 0.5, l / 2);
    for (let z = 1; z < l; z += 2.6) for (const s of [-1, 1]) p.box('tronco', 0.24, 2, 0.24, s * 0.85, -1, z);
    return p;
  }
  /** Barco con velas de color; la proa mira a +x. */
  function ship(cell) {
    const plan = (k, lift = 0) => [[3.4 * k + lift, 0], [2 * k, 0.85 * k], [-1.6 * k, 0.95 * k], [-2.8 * k, 0.6 * k], [-2.8 * k, -0.6 * k], [-1.6 * k, -0.95 * k], [2 * k, -0.85 * k]];
    const p = new Pieza().loft('madera', plan(0.72), -0.3, plan(1, 0.4), 1);
    p.dyed(X.oro, (q) => q.loft('paleta', plan(1.03, 0.4), 0.72, plan(1.04, 0.4), 0.9, 0, 0, { cap: false }));
    p.box('madera', 1.4, 0.7, 1.5, -2, 1).beam('tronco', [0.7, 1, 0], [0.7, 6, 0], 0.09).beam('tronco', [-1.2, 1, 0], [-1.2, 5, 0], 0.08);
    for (const [x, h, w] of [[0.7, 5.6, 3], [-1.2, 4.7, 2.3]]) p.tint(cell, sheet((u, v) => [x + Math.sin(v * Math.PI) * 0.75 * (1 - Math.abs(u - 0.5)), h - v * (h - 1.7), (u - 0.5) * w * (0.68 + v * 0.32)], 4, 4), null);
    return p.pennant(cell, 0.7, 6, 0, 0.8);
  }

  mats.noche = lam({ color: '#2a1a18' });
  mats.chorro = lam({ color: '#c9f3f6', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, emissive: '#5fb9c4', emissiveIntensity: 0.3 });

  return { Pieza, V, place, mats, sheet, piece, PALACE, blackPalace, arena, wallRun, wallTower, gate, fountain, warrior, gallery, PLANTS, HOMES, pier, ship };
}
