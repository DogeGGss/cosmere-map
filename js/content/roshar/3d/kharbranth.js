/**
 * Kharbranth en 3D, vista desde la bahía: la ciudad en terrazas que sube por
 * una grieta de la montaña, la Ralinsa en zigzag de los muelles al Cónclave,
 * los campanarios, el puerto y los cabos que la protegen de las tormentas. La
 * planta está en ../kharbranth-plano.js, las piezas en kharbranth-piezas.js y el
 * puerto entero en kharbranth-puerto.js.
 *
 * `look`: 'dia', la ciudad viva; 'ruina', después de que Odium la destruye.
 */
import { canvasTexture, LITE } from '../../../views/scene3d.js';
import { rng, makeNoise3 } from '../../../art/random.js';
import { fuse } from '../../../art/piezas3d.js';
import { waterMaterial } from '../../../art/agua3d.js';
import { skyAndSun, smoke } from '../../scadrial/3d/aire.js';
import { towerRock } from './urithiru-roca.js';
import { PLANTS, Sprout, leafMaterial } from './llanuras-plantas.js';
import {
  TERRACES, TOP, QUAY, BACK, ROAD, ROAD_W, ROAD_CUT, ROAD_STEP, ROAD_DIR, STAIRS, LIGHTHOUSE, levelOf, halfWidth, limit, front, terraceAt, roadNear, stairX, rockAt, mountain,
} from '../kharbranth-plano.js';
import { carve, shoreRocks, buildSlopes } from './kharbranth-laderas.js';
import { kharbranthKit } from './kharbranth-piezas.js';
import { harborKit, buildHarbor } from './kharbranth-puerto.js';

const { sin, cos, PI, abs, min, max, floor, hypot, atan2 } = Math;
const TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

const LOOKS = {
  dia: {
    sky: ['#2d6cb4', '#7fb2dc', '#dbe6ea'], fog: '#cbdbe3', disc: null,
    sun: 3.3, sunColor: '#ffedc8', hemi: ['#d9ebff', '#94836c', 1.55], fill: ['#ffe9cc', 0.55],
    water: ['#0c4a60', '#c3d8e0', '#6ea8cf', '#fff3d2'], shoal: '#3c9aa0',
    rock: { dark: '#54483e', light: '#c4b196', tones: [[122, 102, 84], [158, 136, 112], [138, 118, 98], [182, 160, 132], [110, 92, 78], [168, 142, 114], [146, 122, 104], [190, 170, 144]], cover: '#86854f', dry: '#a8966a' },
    puffs: ['255,255,255', '226,236,246'], exposure: 1,
  },
  ruina: {
    sky: ['#3a3440', '#7a5a58', '#d08a62'], fog: '#8a6c66', disc: null,
    sun: 2.5, sunColor: '#ffc79c', hemi: ['#c4bcc8', '#5c4c46', 1.7], fill: ['#ffb088', 0.6],
    water: ['#262c38', '#a88478', '#6a5a62', '#ffc08a'], shoal: '#5a5a62',
    rock: { dark: '#3c3432', light: '#94847a', tones: [[96, 84, 78], [120, 104, 94], [106, 90, 84], [134, 118, 106], [88, 76, 72], [124, 106, 94], [110, 94, 86], [140, 124, 112]], cover: '#5c5a42', dry: '#73604c' },
    puffs: ['128,100,98', '74,60,68'], exposure: 1.5,
  },
};
/* Los colores de las casas: rojos y naranjas sobre todo, y cada tanto uno azul, amarillo o verde. */
const PAINT = ['#c0563f', '#cc6a4a', '#b04f42', '#d5814f', '#dc9a5c', '#c97a4c', '#dfb062', '#e6c27c', '#6791ab', '#e2cfa6', '#84a8b8', '#cf8a72', '#ecdfc4', '#567f9c', '#dcb492', '#93a474', '#e9d5b0', '#c98478', '#7fa79e', '#9a84a0'];
const CLOTHES = ['#a8452f', '#3f6a94', '#c99a3c', '#6d8450', '#e6d8b8', '#7a5a86', '#8a5a3c', '#d9b98a', '#4c6f70', '#b06a50'];
const SAILS = ['#f3ead2', '#e8d2a4', '#d98a6a', '#f3ead2', '#c4d2d6', '#e6c070'];
/* Las plantas, más livianas que las de las Llanuras: acá se ven de lejos. Las copas chicas llevan menos hojas. */
const arbor = (tops) => (k) => {
  k.limb([[0, -0.1, 0, 0.11], [0.03, 0.3, 0.02, 0.07], [0, 0.55, 0, 0.055]], 4, '#4e3a2c', '#7c5e46');
  for (const [x, y, z, s] of tops) {
    k.limb([[0, 0.5, 0, 0.05], [x, y, z, 0.02]], 3, '#6c5240', '#7c5e46');
    k.canopy([x, y, z], s, s * 0.5, 9, 0.13, '#4a5a2c', '#a3ab5a');
  }
};
export const GREEN = {
  bud: (k) => k.sheet(19, 4, (u, v) => {
    const a = u * TAU, rib = abs(cos(a * 3)), q = 0.78 + 0.22 * rib;
    return [cos(a) * sin(0.95 + v * 2.18) * q * 1.05, 0.96 * (1 - (1 - v) ** 1.7) * (0.92 + 0.08 * rib), sin(a) * sin(0.95 + v * 2.18) * q * 1.05];
  }, (u, v) => k.mix('#6d5c42', '#a89468', 0.2 + v * 0.7, 0.45 + 0.6 * abs(cos(u * TAU * 3))), [0, 0.3, 0]),
  shalebark: (k) => {
    for (let i = 0; i < 5; i++) {
      const t = (i - 2) * 0.42, w = 0.52 - abs(i - 2) * 0.08, h = 0.72 - abs(i - 2) * 0.13, off = (i - 2) * 0.24;
      k.sheet(7, 3, (u, v) => {
        const a = PI * (1 - u), x = cos(a) * w * (0.5 + v * 0.5), z = off + 0.08 * sin(a * 3 + i) * v;
        return [x * cos(t) - z * sin(t) * 0.3, v * h * sin(a) ** 0.7 * (1 + 0.08 * sin(a * 5 + i)) - 0.03, z * cos(t) + x * sin(t)];
      }, (u, v) => (v > 0.9 ? k.tone('#ffffff', 1.2) : k.mix('#a08c84', '#f4e6de', v * 1.1, 0.85 + 0.1 * (i % 2))), 'cielo');
    }
  },
  bramble: (k) => PLANTS.bramble(k), grass: (k) => PLANTS.grass(k),
  // enredadera que cuelga de un muro: y = 0 es el borde de arriba
  vine: (k) => {
    for (const [x, y, s] of [[-0.8, -0.1, 0.3], [-0.35, -0.2, 0.36], [0.15, -0.12, 0.34], [0.65, -0.22, 0.32], [-0.5, -0.62, 0.27], [0.05, -0.75, 0.3], [0.55, -0.68, 0.23], [0.12, -1.2, 0.2], [-0.42, -1.02, 0.16]]) k.canopy([x, y, 0.02], s, s * 0.8, 9, 0.17, '#44582c', '#97a955');
  },
  budOpen: (k) => {
    for (let i = 0; i < 6; i++) k.sheet(3, 3, (u, v) => {
      const b = (i / 6) * TAU + (u - 0.5) * 0.98 * (1 - v * v * 0.75), rad = 0.82 + sin(v * PI * 0.62) * 0.3 + v * v * 0.28;
      return [cos(b) * rad, v * 0.83, sin(b) * rad];
    }, (u, v) => k.mix('#86684a', '#c9a878', 0.15 + v * 0.85, 1 - abs(u - 0.5) * 0.6), 'cielo');
    k.canopy([0, 0.62, 0], 0.39, 0.34, 8, 0.24, '#3c5228', '#98aa54');
    for (let i = 0; i < 6; i++) k.blade([cos(i) * 0.75, 0.3, sin(i) * 0.75], i * 1.05, 0.9, 0.22, 1.1, '#4f7030', '#9cb458', 2);
  },
  tree: arbor([[0.34, 0.86, 0.06, 0.39], [-0.3, 0.8, 0.22, 0.36], [-0.05, 0.98, -0.26, 0.37]]),
  treeBent: arbor([[-0.34, 0.7, 0.05, 0.37], [-0.74, 0.8, -0.08, 0.34], [-0.5, 0.72, 0.36, 0.3]]),
};
/* [terraza, a qué parte del ancho] */
const BELFRIES = [[2, -0.6], [3, 0.62], [5, -0.2], [7, 0.3], [8, -0.75], [10, 0.7], [12, -0.3], [14, 0.24], [15, -0.72], [17, 0.6], [19, -0.12], [21, 0.68], [23, -0.55], [25, 0.3]];
const HOSPITALS = [[3, 0.2], [6, -0.55], [11, 0.32], [18, -0.5]];

export function build(THREE, { look = 'dia' } = {}) {
  const L = LOOKS[look], ruined = look === 'ruina';
  const root = new THREE.Group(), time = { value: 0 };
  const fog = new THREE.Fog(L.fog, 260, 900);
  const K = kharbranthKit(THREE, { ruined }), { Pieza, mats, spread } = K, H = harborKit(THREE, K, { ruined });
  const r = rng('kharbranth-3d'), n = makeNoise3('kharbranth-3d');
  const pick = (list) => list[floor(r() * list.length)];
  const tint = (hex, k = 0.12) => new THREE.Color(hex).multiplyScalar(1 - k / 2 + r() * k);
  const char = () => new THREE.Color(pick(['#8a7d74', '#6b625c', '#5a5450', '#978474', '#7c5e50', '#a08a70'])).multiplyScalar(0.75 + r() * 0.5);
  const sunAt = [-0.55, 1];
  skyAndSun(THREE, root, { dir: sunAt, span: 84, target: [0, 34, -46], look: L });
  const lay = (geo, mat, { cast = false, order = 0 } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    m.castShadow = cast;
    m.renderOrder = order;
    root.add(m);
    return m;
  };
  /** Malla a partir de triángulos sueltos: posiciones y coordenadas de textura. */
  const mesh = (pos, uv, idx = null) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (idx) g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  /* ---------- nubes ---------- */

  const sky = canvasTexture(THREE, 2048, 512, (g, w, h) => {
    const q = rng('kh-nubes');
    for (let i = 0; i < (ruined ? 80 : 40); i++) {
      const cx = q() * w, cy = h * (ruined ? 0.1 + q() * 0.75 : 0.25 + q() * 0.55), len = 50 + q() * 170;
      for (let k = 0; k < 40; k++) {
        const u = q() * 2 - 1, x = cx + u * len, up = q(), y = cy - up * 46 * (1 - u * u), s = (12 + q() * 30) * (1.1 - abs(u) * 0.8);
        for (const dx of [-w, 0, w]) {
          if (x + dx < -s || x + dx > w + s) continue;
          const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, s), c = L.puffs[up > 0.35 ? 0 : 1];
          gr.addColorStop(0, `rgba(${c},0.34)`);
          gr.addColorStop(1, `rgba(${c},0)`);
          g.fillStyle = gr;
          g.fillRect(x + dx - s, y - s * 0.6, s * 2, s * 1.2);
        }
      }
    }
  }, { repeat: [1, 1] });
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(1900, 1900, 1250, 48, 1, true).translate(0, 600, 0), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, transparent: true, fog: false, depthWrite: false }));
  dome.renderOrder = -0.7;
  root.add(dome);

  /* ---------- la montaña y los cabos ---------- */

  const ticks = (from, to, near, a, b) => { // líneas de la grilla: juntas entre `from` y `to`, cada vez más separadas afuera
    const list = [];
    for (let v = from; v <= to; v += near) list.push(v);
    for (let v = to + near, s = near; v < b; s *= 1.28, v += s) list.push(v);
    for (let v = from - near, s = near; v > a; s *= 1.28, v -= s) list.unshift(v);
    return list;
  };
  const fine = LITE ? 2.4 : 1.45, slopes = { pos: null, idx: null }, shore = shoreRocks();
  let rock;
  {
    const X = ticks(-124, 124, fine, -620, 620), Zs = ticks(-150, 54, fine, -560, 56), pos = [], open = [], idx = [], nz = Zs.length;
    for (const x of X) for (const z of Zs) {
      const { d } = rockAt(x, z), y = mountain(x, z), wild = d > 1.5 && d < 60 ? min(1, (d - 1.5) / 4) : 0;
      // la roca, además, se corre un poco de costado: así los paredones no quedan lisos
      pos.push(x + (n(x / 5, y / 4, z / 5) - 0.5) * 2.6 * wild, y, z + (n(x / 5 + 40, y / 4, z / 5) - 0.5) * 2.6 * wild);
      open.push(d < -1.2);
    }
    for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < nz - 1; j++) {
      const a = i * nz + j, b = a + 1, c = a + nz, d = c + 1;
      if (!(open[a] && open[b] && open[c])) idx.push(a, b, c);
      if (!(open[b] && open[c] && open[d])) idx.push(b, d, c);
    }
    Object.assign(slopes, carve({ pos, idx }, n));
    rock = towerRock(THREE, 'kh-roca', { ...L.rock, bands: 0.24, layer: 24, scale: 0.62, relief: 0.8, snow: -30, mist: L.fog, hold: [0.58, 0.86], reach: 0.9, warp: 7, dry: L.rock.dry });
    lay(mesh(slopes.pos, slopes.pos.flatMap((v, i) => (i % 3 === 1 ? [] : [v])), slopes.idx), rock, { cast: true });
  }
  // bloques invisibles para saber qué nombres tapa la montaña
  const shade = (x, y, z, w, h, d) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), new THREE.MeshBasicMaterial());
    m.visible = false;
    m.userData.occludes = true;
    root.add(m);
  };
  for (const s of [-1, 1]) {
    shade(s * 92, -4, -30, 36, 30, 110);
    shade(s * 62, 20, -78, 46, 42, 60);
  }
  shade(0, 0, -152, 120, 96, 36);

  /* ---------- el mar ---------- */

  const box = [-170, -20, 340, 200], cells = LITE ? 96 : 192;
  const coast = new THREE.DataTexture((() => {
    const data = new Uint8Array(cells * cells * 4);
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
      const x = box[0] + ((i + 0.5) / cells) * box[2], z = box[1] + ((j + 0.5) / cells) * box[3];
      let off = max(rockAt(x, z).d, abs(x) < 66 ? QUAY.front - z : -99);
      if (off < 0 && abs(x) > 66) for (const [a, b, s] of shore) off = max(off, s * 0.9 - hypot(a - x, b - z)); // la espuma rodea también a las piedras
      off = max(-10, min(10, off));
      data.fill(Math.round((0.5 + off / 20) * 255), (j * cells + i) * 4, (j * cells + i) * 4 + 4);
    }
    return data;
  })(), cells, cells);
  coast.magFilter = coast.minFilter = THREE.LinearFilter;
  coast.needsUpdate = true;
  const water = waterMaterial(THREE, L, new THREE.Vector3(sunAt[0], 0.42, sunAt[1]).normalize(), fog, { scale: 0.42, coast: { map: coast, box, reach: 10, shoal: L.shoal, calm: 62 } });
  lay(new THREE.PlaneGeometry(5200, 2700).rotateX(-PI / 2).translate(0, 0, 1330), water);

  /* ---------- las terrazas ---------- */

  const COLS = LITE ? 64 : 112, ROWS = LITE ? [0, 0.5, 1] : [0, 0.33, 0.67, 1];
  {
    const fp = [], fu = [], wp = [], wu = [], kp = [], ku = [];
    /** Un tramo de pretil entre dos puntos del borde, a la altura `y`. */
    const kerb = (x0, z0, x1, z1, y) => {
      const l = hypot(x1 - x0, z1 - z0), nx = (-(z1 - z0) / l) * 0.1, nz = ((x1 - x0) / l) * 0.1, lo = y - 0.05, hi = y + 0.31;
      const P = [[x0 + nx, z0 + nz], [x1 + nx, z1 + nz], [x1 - nx, z1 - nz], [x0 - nx, z0 - nz]];
      P.forEach((a, i) => {
        const b = P[(i + 1) % 4], w = i % 2 ? 0.2 : l;
        kp.push(a[0], lo, a[1], b[0], lo, b[1], a[0], hi, a[1], a[0], hi, a[1], b[0], lo, b[1], b[0], hi, b[1]);
        ku.push(x0, lo, x0 + w, lo, x0, hi, x0, hi, x0 + w, lo, x0 + w, hi);
      });
      const [a, b, c, d] = P;
      kp.push(a[0], hi, a[1], b[0], hi, b[1], d[0], hi, d[1], d[0], hi, d[1], b[0], hi, b[1], c[0], hi, c[1]);
      ku.push(x0, 0.2, x0 + l, 0.2, x0, 0, x0, 0, x0 + l, 0.2, x0 + l, 0);
    };
    const point = (x, z) => ({ x, z, d: roadNear(x, z).d });
    const mix = (a, b, t) => ({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), d: ROAD_CUT });
    /** Un triángulo del piso, sin la parte por donde pasa la Ralinsa. */
    const tile = (y, tri) => {
      const poly = [];
      tri.forEach((a, i) => {
        const b = tri[(i + 1) % 3], ina = a.d >= ROAD_CUT, inb = b.d >= ROAD_CUT;
        if (ina) poly.push(a);
        if (ina !== inb) poly.push(mix(a, b, (ROAD_CUT - a.d) / (b.d - a.d)));
      });
      for (let i = 2; i < poly.length; i++) for (const p of [poly[0], poly[i - 1], poly[i]]) {
        fp.push(p.x, y, p.z);
        fu.push(p.x, p.z);
      }
    };
    for (let k = 0; k <= TOP; k++) {
      const [left, right] = [-1, 1].map((s) => s * ((k === 0 ? 67 : limit(k, s)) + (k === TOP ? 3 : 5))), y = levelOf(k);
      const line = (x) => (k === 0 ? QUAY.front : front(k, x)), back = (x) => (k === TOP ? BACK - 3 : front(k + 1, x) - 0.25);
      const grid = Array.from({ length: COLS + 1 }, (_, i) => {
        const x = lerp(left, right, i / COLS), a = line(x), b = back(x);
        return ROWS.map((t) => point(x, lerp(a, b, t)));
      });
      const wide = (list) => list.every((p) => p.d > 2.6);
      for (let i = 0; i < COLS; i++) if (wide(grid[i]) && wide(grid[i + 1])) {
        const [a, b, c, d] = [grid[i][0], grid[i].at(-1), grid[i + 1][0], grid[i + 1].at(-1)];
        tile(y, [a, c, b]);
        tile(y, [b, c, d]);
      } else for (let j = 0; j < ROWS.length - 1; j++) {
        const a = grid[i][j], b = grid[i][j + 1], c = grid[i + 1][j], d = grid[i + 1][j + 1], near = min(a.d, b.d, c.d, d.d);
        if (near > 2.6 || max(a.d, b.d, c.d, d.d) < ROAD_CUT - 0.8) {
          tile(y, [a, c, b]);
          tile(y, [b, c, d]);
          continue;
        }
        // junto al camino la grilla es más fina, para que el corte siga sus curvas
        const N = LITE ? 6 : 4, sub = (u, v) => point(lerp(lerp(a.x, c.x, u), lerp(b.x, d.x, u), v), lerp(lerp(a.z, c.z, u), lerp(b.z, d.z, u), v));
        const q = Array.from({ length: N + 1 }, (_, u) => Array.from({ length: N + 1 }, (_, v) => sub(u / N, v / N)));
        for (let u = 0; u < N; u++) for (let v = 0; v < N; v++) {
          tile(y, [q[u][v], q[u + 1][v], q[u][v + 1]]);
          tile(y, [q[u][v + 1], q[u + 1][v], q[u + 1][v + 1]]);
        }
      }
      const flightsAt = STAIRS.map((_, i) => stairX(i, k)), ends = [limit(k, -1) + 1, limit(k, 1) + 1];
      // el muro de contención que la sostiene y, encima, su pretil
      for (let i = 0; i < COLS; i++) {
        const A = grid[i][0], B = grid[i + 1][0], N = min(A.d, B.d) > 3 ? 1 : 8;
        const low = (x) => (k === 0 ? -5 : levelOf(k - 1) - (abs(x) > limit(k - 1, x) - 2 ? 9 : 0.5));
        let run = null;
        const close = () => {
          if (run && run[1] - run[0] > 0.8 && !(ruined && r() < 0.5)) {
            const z = (x) => lerp(A.z, B.z, (x - A.x) / (B.x - A.x)) - 0.04;
            kerb(run[0], z(run[0]), run[1], z(run[1]), y);
          }
          run = null;
        };
        const bars = k ? (LITE ? 2 : 8) : 0;
        for (let q = 0; q < N; q++) {
          let a = N === 1 ? A : point(lerp(A.x, B.x, q / N), lerp(A.z, B.z, q / N)), b = N === 1 ? B : point(lerp(A.x, B.x, (q + 1) / N), lerp(A.z, B.z, (q + 1) / N));
          if (a.d < ROAD_CUT && b.d < ROAD_CUT) continue;
          if (a.d < ROAD_CUT) a = mix(a, b, (ROAD_CUT - a.d) / (b.d - a.d));
          else if (b.d < ROAD_CUT) b = mix(a, b, (ROAD_CUT - a.d) / (b.d - a.d));
          const la = low(a.x), lb = low(b.x);
          wp.push(a.x, la, a.z, b.x, lb, b.z, a.x, y, a.z, a.x, y, a.z, b.x, lb, b.z, b.x, y, b.z);
          wu.push(a.x, la, b.x, lb, a.x, y, a.x, y, b.x, lb, b.x, y);
        }
        for (let q = 0; q < bars; q++) {
          const x0 = lerp(A.x, B.x, q / bars), x1 = lerp(A.x, B.x, (q + 1) / bars), x = (x0 + x1) / 2, z = lerp(A.z, B.z, (q + 0.5) / bars);
          const free = abs(x) < ends[x < 0 ? 0 : 1] && flightsAt.every((s) => abs(s - x) > 0.72) && (N === 1 || roadNear(x, z).d > ROAD_CUT + 0.16);
          if (!free) close();
          else run = [run ? run[0] : x0, x1];
        }
        close();
      }
    }
    lay(mesh(fp, fu), mats.calle, { cast: true });
    lay(mesh(wp, wu), mats.muro, { cast: true });
    lay(mesh(kp, ku), mats.claro, { cast: true });
  }

  /* ---------- la Ralinsa ---------- */

  const posts = [], lamps = [], uphillRy = (i) => atan2(-ROAD_DIR[i][1], ROAD_DIR[i][0]);
  const uphill = [], below = []; // los tramos con un muro alto: el de la ladera, que da al camino, y el que lo sostiene, que da a la terraza de abajo
  {
    const w = ROAD_W / 2, out = w + 0.26, bank = { claro: [[], []], muro: [[], []], ralinsa: [[], []] };
    const side = (i, o) => [ROAD[i][0] - ROAD_DIR[i][1] * o, ROAD[i][2] + ROAD_DIR[i][0] * o];
    /** Un paño entre dos lugares: `a` y `b` con sus alturas [abajo, arriba]; `flip` elige la cara. */
    const face = (mat, a, b, [a0, a1], [b0, b1], u0, u1, flip) => {
      const [pos, uv] = bank[mat], A = [a[0], a0, a[1], u0, a0], B = [b[0], b0, b[1], u1, b0], C = [a[0], a1, a[1], u0, a1], D = [b[0], b1, b[1], u1, b1];
      for (const p of flip ? [A, C, B, B, C, D] : [A, B, C, C, B, D]) pos.push(p[0], p[1], p[2]), uv.push(p[3], p[4]);
    };
    const flat = (mat, a, b, c, d, ys, us, flip) => { // a, b: un borde; c, d: el otro
      const [pos, uv] = bank[mat], P = [a, b, c, d].map((p, i) => [p[0], ys[i], p[1], us[i][0], us[i][1]]);
      for (const i of flip ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 2, 1, 3]) pos.push(P[i][0], P[i][1], P[i][2]), uv.push(P[i][3], P[i][4]);
    };
    const last = [null, null], was0 = [null, null];
    for (let i = 0; i < ROAD.length - 1; i++) {
      const y0 = ROAD[i][1], y1 = ROAD[i + 1][1], u0 = i * ROAD_STEP, u1 = u0 + ROAD_STEP;
      const mid = [[ROAD[i][0], ROAD[i][2]], [ROAD[i + 1][0], ROAD[i + 1][2]]];
      for (const s of [-1, 1]) {
        const a = side(i, s * w), b = side(i + 1, s * w), c = side(i, s * out), d = side(i + 1, s * out);
        flat('ralinsa', ...mid, a, b, [y0 + 0.03, y1 + 0.03, y0, y1], [[u0, 0], [u1, 0], [u0, s * w], [u1, s * w]], s > 0);
        const fs = [i, i + 1].map((j) => levelOf(terraceAt(...side(j, s * (out + 0.2))))), hi = max(...fs), lo = min(...fs), y = (y0 + y1) / 2;
        // a la misma altura que la terraza, el muro se abre: ahí la calle sale a la Ralinsa
        const gone = ruined && hi - y < 0.3 && sin(i * 0.21 + s * 2) + sin(i * 0.083 + s) > 0.55; // en la ciudad destruida, tramos sin pretil
        const open = gone || (abs(hi - y) < 0.3 && abs(lo - y) < 0.3);
        const t0 = open ? max(y0, hi) + 0.015 : max(y0 + 0.4, hi + 0.31), t1 = open ? max(y1, hi) + 0.015 : max(y1 + 0.4, hi + 0.31), low = min(lo, y0, y1) - 0.6, cap = open ? 0 : 0.34;
        face('claro', a, b, [t0 - cap, t0], [t1 - cap, t1], u0, u1, s > 0);
        face('muro', a, b, [y0 - 0.1, t0 - cap], [y1 - 0.1, t1 - cap], u0, u1, s > 0);
        face('claro', c, d, [t0 - cap, t0], [t1 - cap, t1], u0, u1, s < 0);
        face('muro', c, d, [low, t0 - cap], [low, t1 - cap], u0, u1, s < 0);
        flat('claro', a, b, c, d, [t0, t1, t0, t1], [[u0, 0], [u1, 0], [u0, 0.26], [u1, 0.26]], s > 0);
        const q = s < 0 ? 0 : 1, was = last[q];
        if (was !== null && abs(was - t0) > 0.02) for (const f of [false, true]) face(abs(was - t0) > 0.6 ? 'muro' : 'claro', a, c, [min(was, t0) - 0.02, max(was, t0)], [min(was, t0) - 0.02, max(was, t0)], 0, 0.26, f);
        last[q] = t1;
        // un pilar en cada punta del pretil y, cada tanto, un farol
        const px = (a[0] + c[0]) / 2, pz = (a[1] + c[1]) / 2;
        if (was0[q] !== null && was0[q] !== open && i > 2 && i < ROAD.length - 6) posts.push({ x: px, y: y0, z: pz, ry: uphillRy(i) });
        else if (i % 26 === (s < 0 ? 4 : 17) && !open) lamps.push({ x: px, y: t0, z: pz });
        was0[q] = open;
        if (hi - y > 1.9 && lo === hi) uphill.push({ i, s, x: a[0], y: min(y0, y1), z: a[1], ry: atan2(ROAD_DIR[i][1] * s, -ROAD_DIR[i][0] * s), h: hi - y });
        const foot = terraceAt(...side(i, s * (out + 0.3))); // sólo donde el pie del muro da a una sola terraza
        if (y - lo > 1 && lo === hi && levelOf(foot) === lo && terraceAt(...side(i, s * (out + 0.9))) === foot) below.push({ i, s, x: c[0], y: lo, z: c[1], ry: atan2(-ROAD_DIR[i][1] * s, ROAD_DIR[i][0] * s), h: min(y0, y1) - lo });
      }
    }
    for (const [mat, [pos, uv]] of Object.entries(bank)) lay(mesh(pos, uv), mats[mat], { cast: true });
  }

  /* ---------- lo que se construye ---------- */

  const fixed = new Pieza(), taken = []; // lugares reservados: { k, x, w }
  const faces = (k, x) => atan2(-(front(k + 1, x + 0.5) - front(k + 1, x - 0.5)), 1); // hacia dónde mira una casa
  const back = (k, x, d) => front(k + 1, x) + d / 2 + 0.12;
  /** Si una casa entra: toda sobre su terraza, sin pisar la Ralinsa, las escalinatas ni la roca. */
  const clear = (k, x, w, d = 2.3) => {
    if (abs(x) + w / 2 > min(limit(k, x), limit(k + 1, x)) - 0.3) return false;
    if (!STAIRS.every((_, i) => abs(stairX(i, k + 1) - x) > w / 2 + 0.75) || !taken.every((t) => t.k !== k || abs(t.x - x) > (t.w + w) / 2 + 0.1)) return false;
    return fits(k, x, back(k, x, d), faces(k, x), w, d);
  };
  /** Lo mismo en cualquier lugar y mirando a cualquier lado; `gap`, cuánto se aparta del camino. */
  const fits = (k, x, z, a, w, d, gap = 0.32) => {
    const c = cos(a), s = sin(a);
    for (const u of [-0.5, -0.17, 0.17, 0.5]) for (const v of [-0.5, 0, 0.56]) {
      const px = x + u * w * c + v * d * s, pz = z - u * w * s + v * d * c;
      if (roadNear(px, pz).d < ROAD_CUT + gap || pz > front(k, px) - 0.3 || used.has(spot(px, pz))) return false;
    }
    return true;
  };
  const used = new Set(), spot = (x, z) => floor(x / 0.45) * 4096 + floor(z / 0.45);
  /** Reserva el lugar de lo que mide `w` × `d`. */
  const claim = (x, z, a, w, d) => {
    const c = cos(a), s = sin(a), nu = ceil2(w * 5) + 1, nv = ceil2(d * 5) + 1;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = (i / nu - 0.5) * (w - 0.1), v = (j / nv - 0.5) * (d - 0.1);
      used.add(spot(x + u * c + v * s, z - u * s + v * c));
    }
  };
  /** El lugar libre más cerca de donde se pide. */
  const seat = (k0, u, w, d) => {
    for (const dk of [0, 1, -1, 2]) for (let j = 0; j < 40; j++) {
      const k = k0 + dk, x = u * halfWidth(k) + (j % 2 ? 1 : -1) * ceil2(j) * 0.8;
      if (k > 0 && clear(k, x, w, d)) {
        taken.push({ k, x, z: back(k, x, d), w });
        return { k, x, z: back(k, x, d), y: levelOf(k), ry: faces(k, x) };
      }
    }
    return null;
  };
  const ceil2 = (j) => Math.ceil(j / 2);
  const towers = BELFRIES.map(([k, u]) => seat(k, u, 1.9, 1.9)).filter(Boolean);
  const wards = HOSPITALS.map(([k, u]) => seat(k, u, 7.8, 2.6)).filter(Boolean);

  const covered = Array.from({ length: TOP + 2 }, () => []); // qué parte de cada muro ya tiene una casa adelante
  for (const { k, x, w } of taken) covered[k].push([x - w / 2, x + w / 2]);
  const yards = []; // rincones bajos junto a la Ralinsa, para puestos
  const homes = K.HOUSES.map(() => []), hulks = ruined ? K.wrecks() : [], broken = hulks.map(() => []), heaps = [[], []];
  /** Un montón de escombros, tan grande como entre apoyado del todo; si no entra, no va. */
  const pile = (list, x, y, z, big = 1) => {
    const k = terraceAt(x, z), s = [1, 0.75, 0.5, 0.3].map((q) => q * big).find((q) => [0, 1, 2, 3, 4, 5, 6, 7].every((i) => {
      const px = x + sin((i / 8) * TAU) * q * 1.6, pz = z + cos((i / 8) * TAU) * q * 1.6;
      return terraceAt(px, pz) === k && roadNear(px, pz).d > ROAD_CUT + 0.1 && abs(px) < limit(k, px);
    }));
    if (s && abs(levelOf(k) - y) < 0.05) list.push({ x, y, z, ry: r() * TAU, s, tint: char() });
  };
  const chimes = [], awnings = [], gardens = [];
  // cuál de las casas quemadas va: nunca igual a la de al lado
  let last = -1;
  const hulk = (w) => { // y de un ancho parecido, así las ventanas no salen estiradas
    const list = hulks.map((_, i) => i).filter((i) => i !== last && w / hulks[i].w > 0.66 && w / hulks[i].w < 1.5);
    return (last = pick(list));
  };
  // primero las que se apoyan contra el muro de la Ralinsa, de espaldas al camino
  for (let j = 0, next = [-9, -9]; j < below.length; j++) {
    const b = below[j], q = b.s < 0 ? 0 : 1, k = terraceAt(b.x + sin(b.ry) * 0.3, b.z + cos(b.ry) * 0.3);
    if (b.i < next[q] || k < 1 || k > TERRACES || abs(levelOf(k) - b.y) > 0.05) continue; // al pie del muro cambia la terraza: ahí no se apoya nada
    const kinds = K.HOUSES.map((_, i) => i).filter((i) => K.HOUSES[i].w < 3 && K.TALL[i] * 0.78 <= b.h + 0.6);
    if (!kinds.length) continue;
    const kind = pick(kinds), sx = 0.9 + r() * 0.14, w = K.HOUSES[kind].w * sx, deep = [2.2, 1.7, 1.35].find((d) => {
      const x = b.x + sin(b.ry) * (d / 2 + 0.06), z = b.z + cos(b.ry) * (d / 2 + 0.06);
      return fits(k, x, z, b.ry, w, d, 0.14) && abs(x) + w / 2 < limit(k, x) - 0.3 && STAIRS.every((_, i) => (abs(stairX(i, k + 1) - x) > w / 2 + 0.9 || z - d > front(k + 1, x) + 2.6) && (abs(stairX(i, k) - x) > w / 2 + 0.9 || z + d < front(k, x) - 0.9)) && taken.every((t) => t.k !== k || hypot(t.x - x, t.z - z) > (t.w + w) / 2 + 0.3);
    });
    if (!deep) continue;
    const x = b.x + sin(b.ry) * (deep / 2 + 0.06), z = b.z + cos(b.ry) * (deep / 2 + 0.06);
    claim(x, z, b.ry, w, deep);
    const o = { x, y: b.y, z, ry: b.ry }, sy = min(0.82 + r() * 0.25, (b.h + 0.6) / K.TALL[kind]);
    if (ruined) {
      const h = hulk(w);
      broken[h].push({ ...o, s: [w / hulks[h].w, 0.7 + r() * 0.3, deep / 2.3], tint: char() });
    } else homes[kind].push({ ...o, s: [sx, sy, deep / 2.3], tint: tint(PAINT[floor(r() ** 1.25 * PAINT.length)], 0.16) });
    next[q] = b.i + Math.ceil((w + 0.1 + (r() < 0.25 ? 1.2 : 0)) / ROAD_STEP);
  }
  for (let k = 1; k <= TERRACES; k++) {
    let x = 0.5 - limit(k, -1) + r() * 0.8;
    while (x < limit(k, 1)) {
      // cuánto puede subir sin tapar la Ralinsa, que pasa por detrás
      let high = 9;
      const z0 = back(k, x + 1.2, 2.2), y = levelOf(k);
      for (let t = 1.4; t < 6; t += 0.7) {
        const road = roadNear(x + 1.2, z0 - t);
        if (road.d < 1.4) high = min(high, road.y + 0.55 - y);
      }
      const fits = K.HOUSES.map((_, i) => i).filter((i) => K.TALL[i] * 0.8 <= high);
      const kind = fits.length ? pick(fits) : 0, { w } = K.HOUSES[kind], sx = 0.88 + r() * 0.2, c = x + (w * sx) / 2;
      // si de fondo no entra entera, prueba con una más angosta
      const deep = clear(k, c, w * sx) ? 2.3 : w < 3 && clear(k, c, w * sx, 1.5) ? 1.5 : 0;
      if (!deep) {
        // lo que queda libre junto a la Ralinsa se planta
        const gz = z0 + (r() - 0.5) * 1.6;
        if (r() < 0.3 && abs(c) < limit(k, c) - 1 && !used.has(spot(c, gz)) && !used.has(spot(c, gz + 0.6)) && !used.has(spot(c, gz - 0.6)) && roadNear(c, gz).d > ROAD_CUT + 0.9 && terraceAt(c, gz + 0.8) === k && STAIRS.every((_, i) => abs(stairX(i, k + 1) - c) > 1.5 && abs(stairX(i, k) - c) > 1.2) && taken.every((t) => t.k !== k || abs(t.x - c) > t.w / 2 + 1)) gardens.push([c, y, gz, r() < 0.3 ? 1 : 0.5]);
        x += 0.35;
        continue;
      }
      const z = back(k, c, deep), ry = faces(k, c);
      if (high < 2 || r() < 0.03) {
        if (high < 2 && r() < 0.6) yards.push({ x: c, y, z: z + 0.1, ry });
        else gardens.push([c, y, z]);
        x += 2.4;
        continue;
      }
      covered[k].push([c - (w * sx) / 2, c + (w * sx) / 2]);
      const sy = min(0.86 + r() * 0.3, high / K.TALL[kind]);
      if (ruined) {
        if (r() < 0.24) pile(heaps[floor(r() * 2)], c, y, z);
        else {
          const q = hulk(w * sx);
          broken[q].push({ x: c, y, z, ry, s: [(w * sx) / hulks[q].w, 0.7 + r() * 0.45, deep / 2.3], tint: char() });
        }
      } else {
        homes[kind].push({ x: c, y, z, ry, s: [sx, sy, deep / 2.3], tint: tint(PAINT[floor(r() ** 1.25 * PAINT.length)], 0.16) });
        const out = (d) => [c + sin(ry) * (d - 1.15 + deep / 2), z + cos(ry) * (d - 1.15 + deep / 2)];
        if (r() < 0.16) chimes.push({ x: c + (r() - 0.5) * 0.8, y: y + 2.55 * sy, z: z + 0.6, ry, s: 0.9, on: kind < 3 ? 1 : 0 });
        if (r() < 0.3 && kind !== 8) {
          const [ax, az] = out(1.12);
          awnings.push({ x: ax, y, z: az, ry, s: 0.95, tint: tint(pick(PAINT), 0.2) });
        }
        if (r() < 0.12) gardens.push([...((p) => [p[0], y, p[1]])(out(1.42)), 0.5]);
      }
      x = c + (w * sx) / 2 + 0.06 + (r() < 0.12 ? 0.5 : 0);
    }
  }
  if (ruined) {
    hulks.forEach((h, i) => spread(root, h.piece, broken[i]));
    heaps.forEach((list, i) => spread(root, K.heap(i), list));
    spread(root, K.fallenBell(), towers.map((t) => ({ ...t, tint: char() })));
    const fallen = [];
    for (const w of wards) for (const d of [-2.6, -0.9, 0.9, 2.6]) pile(fallen, w.x + d * cos(w.ry), w.y, w.z - d * sin(w.ry), 1.2);
    spread(root, K.heap(3), fallen);
  } else {
    K.HOUSES.forEach((h, i) => spread(root, h.piece, homes[i]));
    spread(root, K.chime(), chimes.filter((c) => c.on));
    spread(root, K.awning(), awnings);
    spread(root, K.hospital(), wards.map((w, i) => ({ ...w, tint: new THREE.Color(['#f2ead8', '#efe0c0', '#e9ecec', '#f0e4d0'][i]) })));
    spread(root, K.belfry(), towers.map((t) => ({ ...t, tint: tint(pick(['#f0dcae', '#e9c98a', '#e6b0a0', '#dfe6e6', '#efe0bc']), 0.06) })));
  }

  // los muros que quedaron a la vista: depósitos, tiendas y ventanas cavados en la ladera, fuentes y contrafuertes
  const nooks = K.NOOKS.map(() => []), vines = [];
  const nook = (o) => {
    const q = r(), i = q < 0.26 ? 0 : q < 0.5 ? 1 : q < 0.7 ? 2 : q < 0.92 ? 3 : 4;
    if (ruined && (q < 0.5 || q > 0.92)) return;
    nooks[i].push(o);
    if (i === 1 && !ruined) awnings.push({ x: o.x + sin(o.ry) * 0.1, y: o.y + 0.72, z: o.z + cos(o.ry) * 0.1, ry: o.ry, s: 1.15, tint: tint(pick(PAINT), 0.2) });
  };
  for (let k = 0; k < TOP; k++) {
    let x = 2 - min(limit(k, -1), limit(k + 1, -1));
    while (x < min(limit(k, 1), limit(k + 1, 1)) - 2) {
      const z = front(k + 1, x), ry = faces(k, x), px = x + sin(ry) * 0.5, pz = z + cos(ry) * 0.5;
      const free = covered[k].every(([a, b]) => x + 1.1 < a || x - 1.1 > b) && STAIRS.every((_, i) => abs(stairX(i, k + 1) - x) > 1.9)
        && [-1.1, 0, 1.1].every((d) => roadNear(x + d, z).d > ROAD_CUT + 0.4 && roadNear(px + d, pz + 0.3).d > ROAD_CUT + 0.2) && terraceAt(px, pz + 0.4) === k;
      if (!free) {
        x += 0.4;
        continue;
      }
      if (r() < 0.62) nook({ x, y: levelOf(k), z: z + 0.02, ry });
      else if (!ruined) vines.push([x, levelOf(k + 1) + 0.1, z + 0.06, ry]);
      x += 2.3 + r() * 1.1;
    }
  }
  // el muro que sostiene la Ralinsa, donde no se le apoya una casa
  for (let j = 0, next = -9; j < below.length; j++) {
    const b = below[j], at = (u, v) => [b.x + cos(b.ry) * u + sin(b.ry) * v, b.z - sin(b.ry) * u + cos(b.ry) * v];
    if (b.i < next || b.h < 1.9 || ![-1, 0, 1].every((u) => !used.has(spot(...at(u, 0.4))) && terraceAt(...at(u, 0.9)) === terraceAt(...at(0, 0.3)))) continue;
    if (r() < 0.75) nook({ x: b.x, y: b.y, z: b.z, ry: b.ry, s: [b.h > 2.9 ? 1.2 : 1, min(1.35, b.h / 2.15), 0.8] });
    else if (!ruined) vines.push([b.x + sin(b.ry) * 0.06, b.y + b.h + 0.2, b.z + cos(b.ry) * 0.06, b.ry]);
    next = b.i + 5 + floor(r() * 4);
  }
  // y los de la Ralinsa, del lado de la ladera
  for (let j = 0, next = -9; j < uphill.length; j++) {
    const u = uphill[j];
    if (u.i < next || !uphill.some((v) => v.i === u.i + 2 && v.s === u.s && abs(v.ry - u.ry) < 0.12) || !uphill.some((v) => v.i === u.i - 2 && v.s === u.s && abs(v.ry - u.ry) < 0.12)) continue;
    if (r() < 0.6) nooks[r() < 0.6 ? 0 : 2].push({ x: u.x, y: u.y - 0.12, z: u.z, ry: u.ry, s: [1, min(1, u.h / 2.1), 0.6] });
    else if (!ruined) vines.push([u.x, u.y + u.h + 0.3, u.z, u.ry]);
    next = u.i + 5 + floor(r() * 4);
  }
  spread(root, K.post(), ruined ? posts.filter(() => r() < 0.4) : posts);
  if (ruined) {
    // escombros caídos sobre la Ralinsa y al pie de los muros
    const spill = [[], []];
    for (let i = 14; i < ROAD.length - 14; i += 5 + floor(r() * 12)) {
      const o = (r() - 0.5) * ROAD_W * 0.42, [x, y, z] = ROAD[i];
      spill[i % 2].push({ x: x - ROAD_DIR[i][1] * o, y: y - 0.12, z: z + ROAD_DIR[i][0] * o, ry: r() * TAU, s: 0.26 + r() * 0.24, tint: char() });
    }
    for (const b of below) if (r() < 0.06) pile(spill[b.i % 2], b.x + sin(b.ry) * 0.75, b.y, b.z + cos(b.ry) * 0.75, 0.45);
    spill.forEach((list, i) => spread(root, K.heap(i), list));
  }
  if (!ruined) spread(root, K.lantern(), lamps);
  // la explanada del Cónclave
  const square = levelOf(TOP), rowZ = front(TOP, 0) - 4.4;
  if (!ruined) spread(root, K.basin(), [-9, 9].map((x) => ({ x, y: square, z: rowZ })));
  const beds = [-14.5, -5, 5, 14.5].map((x) => ({ x, y: square, z: rowZ }));
  spread(root, K.planter(), beds);
  K.NOOKS.forEach((p, i) => nooks[i].length && spread(root, p, nooks[i]));
  if (!ruined && yards.length) for (const k of [0, 1, 2]) spread(root, H.stall(k), yards.filter((_, i) => i % 3 === k).map((o) => ({ ...o, tint: tint(pick(PAINT), 0.2) })));

  // las escalinatas
  const flight = K.piece((p) => {
    const steps = LITE ? 6 : 12;
    for (let i = 0; i < steps; i++) p.box('piedra', 1.18, 1 - i / steps, 1 / steps, 0, 0, (i + 0.5) / steps);
    for (const s of [-1, 1]) {
      p.along('muro', [[0, 0], [1, 0], [0, 1]], s * 0.65 - 0.05, s * 0.65 + 0.05);
      p.along('piedra', [[0, 1], [1, 0], [1.05, 0], [1.05, 0.11], [0, 1.12]], s * 0.65 - 0.09, s * 0.65 + 0.09);
    }
  });
  const flights = [];
  for (let k = 1; k <= TOP; k++) for (let i = 0; i < STAIRS.length; i++) {
    const x = stairX(i, k), z = front(k, x), rise = levelOf(k) - levelOf(k - 1);
    if (k === TOP && abs(x) > halfWidth(TOP) - 2) continue;
    if ([0, 1.2, 2.6].some((d) => roadNear(x, z + d).d < ROAD_CUT + 0.8) || terraceAt(x, z + 2.7) !== k - 1) continue;
    flights.push({ x, y: levelOf(k - 1), z: z - 0.02, ry: faces(k - 1, x), s: [1, rise - 0.015, 2.5] });
  }
  spread(root, flight, flights);

  // el Cónclave y el faro
  const crown = [0, levelOf(TOP), BACK + 6.4], beacon = [LIGHTHOUSE.x, 26.6, LIGHTHOUSE.z];
  fixed.absorb(ruined ? K.brokenConclave() : K.conclave(), ...crown);
  fixed.absorb(ruined ? K.brokenLighthouse() : K.lighthouse(), ...beacon, -0.5);

  /* ---------- el puerto ---------- */

  const dress = () => new THREE.Color(pick(CLOTHES)), walkers = [];
  const harbor = buildHarbor(THREE, { K, H, root, fixed, walkers, ruined, tint, dress, time, paint: PAINT, sails: SAILS });
  for (const m of fixed.group(mats, { occludes: false }).children.slice()) root.add(m);

  /* ---------- barcos ---------- */

  const fleet = [];
  if (!ruined) {
    // los que navegan dan vueltas por la bahía, cada uno por su camino: [centro z, ancho, largo, dónde arranca, vueltas]
    const sailing = K.ship({ masts: 3 });
    for (const [cz, a, b, at, dir, s, c] of [[96, 48, 26, 0.1, 1, 1.15, 0], [96, 48, 26, 0.6, 1, 1, 2], [96, 104, 50, 0.32, 1, 1.35, 1], [96, 104, 50, 0.77, 1, 1.2, 5]]) {
      const boat = new THREE.Group();
      spread(boat, sailing, [{ x: 0, z: 0, s, tint: new THREE.Color(SAILS[c]) }], { shadow: false });
      fleet.push({ boat, cz, a, b, at, dir });
      root.add(boat);
    }
  }
  const sail = (t) => fleet.forEach(({ boat, cz, a, b, at, dir }, i) => {
    const w = at * TAU + (dir * t * 1.5) / ((a + b) / 2), x = cos(w) * a, z = cz + sin(w) * b;
    boat.position.set(x, -0.08 + sin(t * 0.8 + i * 2) * 0.1, z);
    boat.rotation.set(sin(t * 0.6 + i) * 0.035, atan2(-cos(w) * b * dir, -sin(w) * a * dir), sin(t * 0.7 + i * 3) * 0.02);
  });
  sail(0);

  /* ---------- plantas ---------- */

  const plants = Object.fromEntries(Object.keys(GREEN).map((k) => [k, []]));
  const green = ruined ? 0.45 : 1;
  const grow = (kind, x, y, z, s) => plants[kind].push({ x, y, z, ry: r() * TAU, s, tint: (kind === 'shalebark' ? tint(pick(['#d98a72', '#c49ac0', '#e2c08c', '#8fb0c8', '#d06a78']), 0.2) : tint(pick(['#ffffff', '#f0ecd0', '#e0f0d0', '#ffe9c0']), 0.25)).multiplyScalar(green) });
  // nada se planta pasado el borde de su terraza ni sobre el camino
  const firm = (x, y, z) => abs(levelOf(terraceAt(x, z)) - y) < 0.1 && roadNear(x, z).d > ROAD_CUT + 0.3 && terraceAt(x, z + 0.25) === terraceAt(x, z);
  for (const b of beds) if (!ruined) grow('tree', b.x, b.y + 0.28, b.z, 2.1);
  for (const [x, y, z, s = 1] of gardens) {
    if (!firm(x, y, z) || (ruined && r() < 0.75)) continue;
    if (s < 1) grow(pick(['budOpen', 'shalebark', 'shalebark']), x, y, z, 0.32 + r() * 0.12);
    else {
      if (!ruined) grow(r() < 0.6 ? 'tree' : 'treeBent', x, y, z, 1.5 + r() * 0.5);
      for (let i = 0; i < 3; i++) {
        const px = x + (r() - 0.5) * 1.6, pz = z + 0.4 + r() * 0.8;
        if (firm(px, y, pz)) grow(pick(['shalebark', 'budOpen', 'bud']), px, y, pz, 0.3 + r() * 0.2);
      }
    }
  }
  for (const [x, y, z, ry] of vines) plants.vine.push({ x, y, z, ry, s: 0.9 + r() * 0.35, tint: tint('#ffffff', 0.25).multiplyScalar(green) });
  // las de la montaña nacen sobre la malla misma, en manchones
  const { spots, walls } = buildSlopes(THREE, { root, slopes, rock, shore, place: K.place, noise: n });
  for (const { x, y, z, flat, thick } of spots) {
    const q = r(), core = thick > 0.56;
    if (flat > 0.9 && q < (core ? 0.15 : 0.04)) grow(r() < 0.55 ? 'tree' : 'treeBent', x, y - 0.12, z, 1.1 + r() * 1.3);
    else if (flat > 0.9 && q < 0.26) grow(r() < 0.45 ? 'budOpen' : 'bramble', x, y - 0.1, z, 0.5 + r() * 0.6);
    else if (q < 0.4) grow('bud', x, y - 0.1, z, 0.35 + r() * 0.75);
    else if (q < 0.5) grow('shalebark', x, y - 0.1, z, 0.45 + r() * 0.8);
    else grow('grass', x, y - 0.04, z, 0.7 + r() * 0.9);
  }
  for (const w of walls) plants.vine.push({ ...w, s: 0.9 + r() * 1.1, tint: tint('#b9ad80', 0.25).multiplyScalar(green) });
  const leaves = [leafMaterial(THREE, time, 0.004), leafMaterial(THREE, time, 0.02)];
  for (const [kind, list] of Object.entries(plants)) {
    if (!list.length) continue;
    const k = new Sprout(THREE, `kh-${kind}`);
    GREEN[kind](k);
    const m = new THREE.InstancedMesh(k.geometry(), leaves[kind === 'bud' || kind === 'shalebark' ? 0 : 1], list.length);
    list.forEach((o, i) => {
      m.setMatrixAt(i, K.place(o.x, o.y, o.z, o.ry, o.s));
      m.setColorAt(i, o.tint);
    });
    m.castShadow = m.receiveShadow = true;
    root.add(m);
  }

  /* ---------- la gente ---------- */

  let stroll = () => {}, ring = () => {};
  if (!ruined) {
    const { folk, crew } = harbor, WHO = ['dama', 'dama', 'senor', 'senor', 'robed', 'cesta', 'sombrilla', 'peon', 'ardiente'];
    const stand = (kind, x, y, z, ry, s = 1.15 + r() * 0.2) => crew[kind].push({ x, y, z, ry, s, tint: dress() });
    /** Uno solo, dos que charlan o una ronda de tres; a veces, con un chico. `free`: si ahí se puede parar alguien. */
    const gather = (x, y, z, free, who = WHO) => {
      const many = r() < 0.3 ? 1 : r() < 0.8 ? 2 : 3, turn = r() * TAU, R = many === 1 ? 0 : 0.2 + many * 0.035;
      for (let i = 0; i < many; i++) {
        const a = turn + (i / many) * TAU, px = x + cos(a) * R, pz = z + sin(a) * R;
        if (!free(px, pz)) continue;
        const kind = pick(who);
        stand(kind, px, y, pz, many === 1 ? r() * TAU : PI - a + (r() - 0.5) * 0.4);
        const qx = px + cos(a + 1.1) * 0.24, qz = pz + sin(a + 1.1) * 0.24;
        if (['dama', 'cesta'].includes(kind) && r() < 0.3 && free(qx, qz)) stand(r() < 0.5 ? 'dama' : 'peon', qx, y, qz, r() * TAU, 0.74 + r() * 0.16);
      }
    };
    for (let i = 0; i < (LITE ? 80 : 230); i++) { // en las veredas de las terrazas
      const k = 1 + floor(r() * TERRACES), x = (r() * 2 - 1) * (halfWidth(k) - 2), z = front(k, x) - 0.4 - r() * 0.8;
      gather(x, levelOf(k) + 0.012, z, (a, b) => terraceAt(a, b - 0.12) === k && terraceAt(a, b + 0.42) === k && roadNear(a, b).d > ROAD_CUT + 0.4 && !used.has(spot(a, b)) && abs(a) < limit(k, a) - 1.5 && STAIRS.every((_, j) => abs(stairX(j, k + 1) - a) > 1));
    }
    for (let i = 0; i < 34; i++) {
      const x = (r() * 2 - 1) * 15, z = front(TOP, 0) - 1 - r() * 7;
      gather(x, square + 0.012, z, (a, c) => [-9, 9].every((o) => hypot(a - o, c - rowZ) > 2.4) && beds.every((b) => hypot(a - b.x, c - b.z) > 1.4), [...WHO, 'ardiente', 'ardiente', 'ardiente']);
    }
    for (const kind of Object.keys(crew)) if (crew[kind].length) spread(root, folk[kind], crew[kind]);
    // los que suben y bajan por la Ralinsa
    const crowd = Array.from({ length: LITE ? 70 : 170 }, () => ({ kind: pick(WHO), at: r() * (ROAD.length - 1), v: (0.55 + r() * 0.5) * (r() < 0.5 ? 1 : -1), lane: 0.65 + r() * 0.4, s: 1.15 + r() * 0.2, step: r() * 6, x: 0, z: 0, tint: dress() }));
    // los carritos van despacio por el medio, uno por mano, y adelante de cada uno va quien lo lleva
    const carts = Array.from({ length: LITE ? 8 : 14 }, (_, i) => ({ at: (i + r() * 0.4) * (ROAD.length / (LITE ? 8 : 14)), v: i % 2 ? 0.5 : -0.5, lane: 0.33, s: 1, step: 0, x: 0, z: 0, tint: tint(pick(PAINT), 0.2) }));
    for (const c of crowd) c.s *= c.kind === 'peon' && r() < 0.4 ? 0.7 : 1; // algún chico
    for (const c of carts) crowd.push({ ...c, kind: 'porteador', ahead: 1.4, s: 1.22, tint: dress() }, { ...c, kind: 'sentada', ahead: -0.14, up: 0.575, s: 1.28, tint: new THREE.Color(pick(['#efe4cc', '#4a3a6a', '#dfe6e2', '#2f4a62'])) });
    // cada clase de persona es una malla; los que caminan mueven las piernas
    const troops = [...new Set(crowd.map((c) => c.kind))].map((kind) => {
      const list = crowd.filter((c) => c.kind === kind), m = folk[kind].instances(mats, list).children[0];
      if (kind !== 'sentada') m.material = mats.paso;
      return { list, m };
    });
    const pose = new THREE.Object3D(), span = ROAD.length - 1;
    const wagons = [...K.cart().instances(mats, carts).children]; // la lista aparte: al sumarlas a la escena salen de su grupo
    for (const m of [...troops.map((q) => q.m), ...wagons]) {
      if (wagons.includes(m) && !['vela', 'revoque'].includes(m.material.name)) m.instanceColor = null;
      m.frustumCulled = false;
      walkers.push(m);
    }
    stroll = (t) => {
      const walk = (c, i, list, cart) => {
        const way = c.v > 0 ? 1 : -1, base = (((c.at + t * c.v * 2) % span) + span) % span, u = max(0, min(span - 0.001, base + (way * (c.ahead ?? 0)) / ROAD_STEP));
        const j = floor(u), f = u - j, a = ROAD[j], b = ROAD[j + 1], dx = lerp(ROAD_DIR[j][0], ROAD_DIR[j + 1][0], f), dz = lerp(ROAD_DIR[j][1], ROAD_DIR[j + 1][1], f), o = c.lane * way;
        pose.position.set(lerp(a[0], b[0], f) - dz * o, lerp(a[1], b[1], f) + 0.03 + (c.up ?? 0) + (cart || c.up ? 0 : abs(sin(t * 5 + c.step)) * 0.03), lerp(a[2], b[2], f) + dx * o);
        pose.rotation.set(0, atan2(-dz * way, dx * way), cart ? Math.atan((way * (b[1] - a[1])) / ROAD_STEP) : 0, 'YXZ');
        pose.scale.setScalar(c.s * min(1, base / 4, (span - base) / 4) + 0.0001); // en las puntas entran y salen de a poco
        pose.updateMatrix();
        for (const m of list) m.setMatrixAt(i, pose.matrix);
      };
      for (const { list, m } of troops) list.forEach((c, i) => walk(c, i, [m], false));
      carts.forEach((c, i) => walk(c, i, wagons, true));
      pose.rotation.set(0, 0, 0);
      for (const m of [...troops.map((q) => q.m), ...wagons]) m.instanceMatrix.needsUpdate = true;
    };
    stroll(0);

    // las campanas: cada tanto se mecen, primero unas y después otras
    const bells = [...towers.map((t) => ({ x: t.x, y: t.y + K.BELL_AT, z: t.z, ry: t.ry, s: 1 })), ...[-16.9, 16.9].map((x) => ({ x: crown[0] + x, y: crown[1] + 16.1, z: crown[2] - 1, ry: 0, s: 2.6 }))];
    const swing = [...K.bell().instances(mats, bells).children];
    for (const m of swing) walkers.push(m);
    ring = (t) => {
      bells.forEach((b, i) => {
        const on = max(0, sin(t * 0.21 - i * 0.55)) ** 2;
        pose.position.set(b.x, b.y, b.z);
        pose.rotation.set(0, b.ry, sin(t * (b.s > 2 ? 2.1 : 3.2) + i) * 0.55 * on, 'YXZ');
        pose.scale.setScalar(b.s);
        pose.updateMatrix();
        for (const m of swing) m.setMatrixAt(i, pose.matrix);
      });
      pose.rotation.set(0, 0, 0);
      for (const m of swing) m.instanceMatrix.needsUpdate = true;
    };
    ring(0);
  }

  /* ---------- humo y brasas ---------- */

  let fume = () => {};
  const embers = [];
  if (ruined) {
    const spots = [];
    for (let i = 0; i < 26; i++) {
      const k = 1 + floor(r() * TERRACES), x = (r() * 2 - 1) * halfWidth(k) * 0.9;
      spots.push([x, levelOf(k) + 1, back(k, x, 2), 2.6 + r() * 2.6]);
    }
    spots.push([-6, crown[1] + 5, crown[2], 5], [LIGHTHOUSE.x, 32, LIGHTHOUSE.z, 3]);
    fume = smoke(THREE, root, spots, { puffs: 18, seed: 'kh-humo', tones: ['0.11, 0.07, 0.075', '0.33, 0.21, 0.22'] });
    const glow = canvasTexture(THREE, 64, 64, (g) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      for (const [k, a] of [[0, 0.9], [0.3, 0.4], [1, 0]]) gr.addColorStop(k, `rgba(255,140,60,${a})`);
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
    });
    const warmth = new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 });
    // se compara un poco más cerca de lo que está: así el piso y los muros no lo cortan en seco
    warmth.onBeforeCompile = (s) => (s.vertexShader = s.vertexShader.replace('#include <logdepthbuf_vertex>', `
      vec4 kbAhead = projectionMatrix * vec4(mvPosition.xy, mvPosition.z + 4.0, 1.0);
      if (kbAhead.w > 1.0) gl_Position.z = kbAhead.z / kbAhead.w * gl_Position.w;
      #include <logdepthbuf_vertex>`));
    for (const [x, y, z, s] of spots) {
      const p = new THREE.Sprite(warmth.clone());
      p.material.onBeforeCompile = warmth.onBeforeCompile;
      p.position.set(x, y - 0.2, z + 1.3);
      p.scale.setScalar(s * 1.5);
      p.renderOrder = 3;
      embers.push(p);
      root.add(p);
    }
  }

  fuse(THREE, root);
  for (const m of walkers) {
    m.castShadow = false; // las sombras se dibujan una sola vez, y ellos se mueven
    root.add(m);
  }

  const at = (k, u, up) => [u * halfWidth(k), levelOf(k) + up, front(k, u * halfWidth(k))];
  const bell = towers[7] ?? { x: 0, y: 40, z: -50 };
  const labels = [
    { at: [0, crown[1] + 45, crown[2]], text: 'Kharbranth', sub: ruined ? 'destruida por Odium' : 'la Ciudad de las Campanas', kind: 'title' },
    { at: [0, crown[1] + 35, crown[2]], text: 'Cónclave', sub: ruined ? 'en ruinas' : 'palacio y biblioteca', kind: 'major' },
    { at: ((p) => [p[0], p[1] + 2.4, p[2]])(ROAD[floor(ROAD.length * 0.19)]), text: 'La Ralinsa', sub: 'del puerto al Cónclave', kind: 'small' },
    { at: [LIGHTHOUSE.x, 50, LIGHTHOUSE.z], text: 'Faro', kind: 'small' },
    { at: [-28, 4.5, 20], text: 'Puerto', kind: 'major' },
    { at: [18, 2, 70], text: 'Mar de Tarat', kind: 'note' },
    ...(ruined ? [] : [
      { at: [bell.x, bell.y + 9.6, bell.z], text: 'Campanarios', kind: 'small' },
      ...(wards[1] ? [{ at: [wards[1].x, wards[1].y + 8, wards[1].z], text: 'Hospital', kind: 'small' }] : []),
    ]),
  ];

  return {
    root,
    target: new THREE.Vector3(2, 43, -46),
    radius: 79,
    view: [-0.2, 0.2, 1],
    maxPolar: 1.5,
    stillShadows: true,
    toneMapping: THREE.NeutralToneMapping,
    exposure: L.exposure,
    fog,
    labels,
    /** Cuánto lugar libre hay alrededor de la cámara. */
    clearance({ x, y, z }) {
      const high = (a, b) => (rockAt(a, b).d > -1 ? mountain(a, b) + 3 : b < QUAY.front ? levelOf(terraceAt(a, b)) + (b < BACK + 16 ? 28 : 9) : 11);
      let free = 24;
      for (; free > 1; free *= 0.62) {
        let top = high(x, z);
        for (let k = 0; k < 8; k++) top = max(top, high(x + cos(k * 0.785) * free, z + sin(k * 0.785) * free));
        if (top < y - free * 0.5 || (top < y && free < 2)) break;
      }
      return free * 0.8;
    },
    update(dt) {
      const t = (time.value += dt);
      water.uniforms.uT.value = t;
      sail(t);
      harbor.update(t);
      stroll(t);
      ring(t);
      fume(t);
      dome.rotation.y = t * 0.0012;
      embers.forEach((p, i) => (p.material.opacity = 0.5 + 0.22 * sin(t * 1.3 + i * 2.1)));
    },
  };
}
