/**
 * Kharbranth en 3D, vista desde la bahía: la ciudad en terrazas que sube por
 * una grieta de la montaña, la Ralinsa en zigzag de los muelles al Cónclave,
 * los campanarios, el puerto y los cabos que la protegen de las tormentas. La
 * planta está en ../kharbranth-plano.js y las piezas en kharbranth-piezas.js.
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
  TERRACES, TOP, QUAY, BACK, ROAD, ROAD_W, STAIRS, LIGHTHOUSE, levelOf, halfWidth, limit, front, terraceAt, floorAt, roadNear, stairX, rockAt, mountain,
} from '../kharbranth-plano.js';
import { kharbranthKit } from './kharbranth-piezas.js';

const { sin, cos, PI, abs, min, max, floor, hypot, atan2 } = Math;
const TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

const LOOKS = {
  dia: {
    sky: ['#2d6cb4', '#7fb2dc', '#dbe6ea'], fog: '#cbdbe3', disc: null,
    sun: 3.3, sunColor: '#ffedc8', hemi: ['#d9ebff', '#94836c', 1.55], fill: ['#ffe9cc', 0.55],
    water: ['#0c4a60', '#c3d8e0', '#6ea8cf', '#fff3d2'], shoal: '#3c9aa0',
    rock: { dark: '#54483e', light: '#c4b196', tones: [[122, 102, 84], [158, 136, 112], [138, 118, 98], [182, 160, 132], [110, 92, 78], [168, 142, 114], [146, 122, 104], [190, 170, 144]], cover: '#86854f' },
    puffs: ['255,255,255', '226,236,246'], exposure: 1,
  },
  ruina: {
    sky: ['#3a3440', '#7a5a58', '#d08a62'], fog: '#8a6c66', disc: null,
    sun: 2.5, sunColor: '#ffc79c', hemi: ['#c4bcc8', '#5c4c46', 1.7], fill: ['#ffb088', 0.6],
    water: ['#262c38', '#a88478', '#6a5a62', '#ffc08a'], shoal: '#5a5a62',
    rock: { dark: '#3c3432', light: '#94847a', tones: [[96, 84, 78], [120, 104, 94], [106, 90, 84], [134, 118, 106], [88, 76, 72], [124, 106, 94], [110, 94, 86], [140, 124, 112]], cover: '#5c5848' },
    puffs: ['128,100,98', '74,60,68'], exposure: 1.15,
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
const GREEN = {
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
  const K = kharbranthKit(THREE, { ruined }), { Pieza, mats, spread } = K;
  const r = rng('kharbranth-3d'), n = makeNoise3('kharbranth-3d');
  const pick = (list) => list[floor(r() * list.length)];
  const tint = (hex, k = 0.12) => new THREE.Color(hex).multiplyScalar(1 - k / 2 + r() * k);
  const char = () => new THREE.Color(pick(['#6a5a50', '#574943', '#4b4144', '#7a6558', '#5d4238'])).multiplyScalar(0.75 + r() * 0.5);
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
  const fine = LITE ? 2.4 : 1.45;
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
    const rock = towerRock(THREE, 'kh-roca', { ...L.rock, bands: 0.24, layer: 24, scale: 0.62, relief: 0.8, snow: -30, mist: L.fog, hold: [0.58, 0.86], reach: 0.9 });
    lay(mesh(pos, pos.flatMap((v, i) => (i % 3 === 1 ? [] : [v])), idx), rock, { cast: true });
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
      const off = max(-10, min(10, max(rockAt(x, z).d, abs(x) < 66 ? QUAY.front - z : -99)));
      data.fill(Math.round((0.5 + off / 20) * 255), (j * cells + i) * 4, (j * cells + i) * 4 + 4);
    }
    return data;
  })(), cells, cells);
  coast.magFilter = coast.minFilter = THREE.LinearFilter;
  coast.needsUpdate = true;
  const water = waterMaterial(THREE, L, new THREE.Vector3(sunAt[0], 0.42, sunAt[1]).normalize(), fog, { scale: 0.42, coast: { map: coast, box, reach: 10, shoal: L.shoal, calm: 62 } });
  lay(new THREE.PlaneGeometry(5200, 2700).rotateX(-PI / 2).translate(0, 0, 1330), water);

  /* ---------- las terrazas ---------- */

  const COLS = LITE ? 64 : 112, ROWS = LITE ? [0, 0.35, 0.7, 1] : [0, 0.2, 0.4, 0.6, 0.8, 1];
  {
    const fp = [], fu = [], fi = [], wp = [], wu = [], kerb = new Pieza();
    const rail = [];
    for (let k = 0; k <= TOP; k++) {
      const [left, right] = [-1, 1].map((s) => s * ((k === 0 ? 67 : limit(k, s)) + (k === TOP ? 3 : 5))), at = (i) => lerp(left, right, i / COLS), first = fp.length / 3, back = (x) => (k === TOP ? BACK - 3 : front(k + 1, x) - 0.25);
      const line = (x) => (k === 0 ? QUAY.front : front(k, x));
      for (let i = 0; i <= COLS; i++) {
        const x = at(i), a = line(x), b = back(x);
        for (const t of ROWS) {
          const z = lerp(a, b, t);
          fp.push(x, floorAt(x, z, k), z);
          fu.push(x, z);
        }
      }
      const m = ROWS.length;
      for (let i = 0; i < COLS; i++) for (let j = 0; j < m - 1; j++) {
        const a = first + i * m + j, b = a + 1, c = a + m, d = c + 1, h = [a, b, c, d].map((q) => fp[q * 3 + 1]);
        // donde la Ralinsa corta la terraza queda un talud: va con la piedra de los muros
        if (max(...h) - min(...h) > 0.4) for (const q of [a, c, b, b, c, d]) {
          wp.push(fp[q * 3], fp[q * 3 + 1], fp[q * 3 + 2]);
          wu.push(fp[q * 3], fp[q * 3 + 1] - fp[q * 3 + 2] * 0.6);
        }
        else fi.push(a, c, b, b, c, d);
      }
      // el muro de contención que la sostiene
      for (let i = 0; i < COLS; i++) {
        const p = [i, i + 1].map((q) => {
          const x = at(q), z = line(x), y = floorAt(x, z, k), low = k === 0 ? -5 : min(y, floorAt(x, z + 0.3, k - 1)) - 0.6;
          return { x, z, y, low };
        });
        const [a, b] = p;
        wp.push(a.x, a.low, a.z, b.x, b.low, b.z, a.x, a.y, a.z, a.x, a.y, a.z, b.x, b.low, b.z, b.x, b.y, b.z);
        wu.push(a.x, a.low, b.x, b.low, a.x, a.y, a.x, a.y, b.x, b.low, b.x, b.y);
        if (k && k < TOP && (LITE ? i % 2 === 0 : true)) rail.push({ a, b, k });
      }
    }
    lay(mesh(fp, fu, fi), mats.calle, { cast: true });
    lay(mesh(wp, wu), mats.muro, { cast: true });
    // el pretil de cada terraza, salvo donde pasa la Ralinsa o llega una escalinata
    for (const { a, b, k } of rail) {
      const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
      if (roadNear(x, z).d < ROAD_W / 2 + 1.5 || abs(x) > limit(k, x) + 0.5 || STAIRS.some((_, i) => abs(stairX(i, k) - x) < 1.1)) continue;
      kerb.box('claro', hypot(b.x - a.x, b.z - a.z) + 0.04, 0.36, 0.22, x, a.y - 0.05, z - 0.04, -atan2(b.z - a.z, b.x - a.x));
    }
    for (const m of kerb.group(mats, { occludes: false }).children.slice()) root.add(m);
  }

  /* ---------- la Ralinsa ---------- */

  const roadDir = ROAD.map((p, i) => {
    const a = ROAD[max(0, i - 2)], b = ROAD[min(ROAD.length - 1, i + 2)], d = hypot(b[0] - a[0], b[2] - a[2]) || 1;
    return [(b[0] - a[0]) / d, (b[2] - a[2]) / d];
  });
  {
    const strip = (offs, mat) => { // `offs`: el corte del camino, de lado a lado: [al costado, alto]
      const pos = [], uv = [], idx = [], m = offs.length;
      let len = 0;
      ROAD.forEach((p, i) => {
        if (i) len += hypot(p[0] - ROAD[i - 1][0], p[2] - ROAD[i - 1][2]);
        const [dx, dz] = roadDir[i];
        for (const [o, h] of offs) {
          pos.push(p[0] - dz * o, p[1] + h, p[2] + dx * o);
          uv.push(len, o + h);
        }
        if (i) for (let j = 0; j < m - 1; j++) {
          const a = (i - 1) * m + j, b = a + 1, c = a + m, d = c + 1;
          idx.push(a, b, c, b, d, c);
        }
      });
      const g = mesh(pos, uv, idx).toNonIndexed();
      g.computeVertexNormals();
      return lay(g, mat, { cast: true });
    };
    const w = ROAD_W / 2;
    strip([[-w, 0], [0, 0.03], [w, 0]], mats.ralinsa);
    for (const s of [-1, 1]) {
      const wall = [[s * (w - 0.02), 0], [s * (w - 0.02), 0.42], [s * (w + 0.24), 0.42], [s * (w + 0.24), -1.6]];
      strip(s < 0 ? wall.reverse() : wall, mats.claro);
    }
  }

  /* ---------- lo que se construye ---------- */

  const fixed = new Pieza(), taken = []; // lugares reservados: { k, x, w }
  const faces = (k, x) => atan2(-(front(k + 1, x + 0.5) - front(k + 1, x - 0.5)), 1); // hacia dónde mira una casa
  const back = (k, x, d) => front(k + 1, x) + d / 2 + 0.12;
  const clear = (k, x, w, d = 2.3) => {
    const z = back(k, x, d);
    for (const u of [-0.5, 0, 0.5]) for (const v of [-0.5, 0.5]) if (roadNear(x + u * w, z + v * d).d < ROAD_W / 2 + 0.5) return false;
    return abs(x) + w / 2 < min(limit(k, x), limit(k + 1, x)) - 0.3 && STAIRS.every((_, i) => abs(stairX(i, k + 1) - x) > w / 2 + 0.75) && taken.every((t) => t.k !== k || abs(t.x - x) > (t.w + w) / 2 + 0.1);
  };
  /** El lugar libre más cerca de donde se pide. */
  const seat = (k0, u, w, d) => {
    for (const dk of [0, 1, -1, 2]) for (let j = 0; j < 40; j++) {
      const k = k0 + dk, x = u * halfWidth(k) + (j % 2 ? 1 : -1) * ceil2(j) * 0.8;
      if (k > 0 && clear(k, x, w, d)) {
        taken.push({ k, x, w });
        return { k, x, z: back(k, x, d), y: levelOf(k), ry: faces(k, x) };
      }
    }
    return null;
  };
  const ceil2 = (j) => Math.ceil(j / 2);
  const towers = BELFRIES.map(([k, u]) => seat(k, u, 1.9, 1.9)).filter(Boolean);
  const wards = HOSPITALS.map(([k, u]) => seat(k, u, 7.8, 2.6)).filter(Boolean);

  const homes = K.HOUSES.map(() => []), hulks = ruined ? K.wrecks() : [], broken = hulks.map(() => []), heaps = [[], []];
  const chimes = [], awnings = [], gardens = [];
  for (let k = 1; k <= TERRACES; k++) {
    let x = 0.5 - limit(k, -1) + r() * 0.8;
    while (x < limit(k, 1)) {
      // cuánto puede subir sin tapar la Ralinsa, que pasa por detrás
      let high = 9;
      const z0 = back(k, x + 1.2, 2.2), y = levelOf(k);
      for (let t = 1.4; t < 6; t += 0.7) {
        const road = roadNear(x + 1.2, z0 - t);
        if (road.d < 1.4) high = min(high, road.y + 0.7 - y);
      }
      const fits = K.HOUSES.map((_, i) => i).filter((i) => K.TALL[i] * 0.8 <= high);
      const kind = fits.length ? pick(fits) : 0, { w } = K.HOUSES[kind], sx = 0.88 + r() * 0.2, c = x + (w * sx) / 2;
      if (!clear(k, c, w * sx)) {
        // lo que queda libre junto a la Ralinsa se planta
        const gz = z0 + (r() - 0.5) * 1.6;
        if (r() < 0.3 && abs(c) < limit(k, c) - 1 && roadNear(c, gz).d > ROAD_W / 2 + 1.5 && STAIRS.every((_, i) => abs(stairX(i, k + 1) - c) > 1.5 && abs(stairX(i, k) - c) > 1.2) && taken.every((t) => t.k !== k || abs(t.x - c) > t.w / 2 + 1)) gardens.push([c, y, gz, r() < 0.3 ? 1 : 0.5]);
        x += 0.35;
        continue;
      }
      const z = back(k, c, 2.3), ry = faces(k, c);
      if (high < 1.9 || r() < 0.035) {
        gardens.push([c, y, z]);
        x += 1.6;
        continue;
      }
      const sy = min(0.86 + r() * 0.3, high / K.TALL[kind]);
      if (ruined) {
        if (r() < 0.24) heaps[floor(r() * 2)].push({ x: c, y, z, ry: r() * TAU, tint: char() });
        else {
          const q = floor(r() * hulks.length);
          broken[q].push({ x: c, y, z, ry, s: [(w * sx) / hulks[q].w, 0.7 + r() * 0.45, 1], tint: char() });
        }
      } else {
        homes[kind].push({ x: c, y, z, ry, s: [sx, sy, 1], tint: tint(PAINT[floor(r() ** 1.25 * PAINT.length)], 0.16) });
        const out = (d) => [c + sin(ry) * d, z + cos(ry) * d];
        if (r() < 0.16) chimes.push({ x: c + (r() - 0.5) * 0.8, y: y + 2.55 * sy, z: z + 0.6, ry, s: 0.9, on: kind < 3 ? 1 : 0 });
        if (r() < 0.3) {
          const [ax, az] = out(1.16);
          awnings.push({ x: ax, y, z: az, ry, s: 0.95, tint: tint(pick(PAINT), 0.2) });
        }
        if (r() < 0.12) gardens.push([...((p) => [p[0], y, p[1]])(out(1.5)), 0.5]);
      }
      x = c + (w * sx) / 2 + 0.06 + (r() < 0.12 ? 0.5 : 0);
    }
  }
  if (ruined) {
    hulks.forEach((h, i) => spread(root, h.piece, broken[i]));
    heaps.forEach((list, i) => spread(root, K.heap(i), list));
    spread(root, K.fallenBell(), towers.map((t) => ({ ...t, tint: char() })));
    spread(root, K.heap(3), wards.flatMap((w) => [-2.4, 0, 2.4].map((d) => ({ ...w, x: w.x + d, s: 1.3, tint: char() }))));
  } else {
    K.HOUSES.forEach((h, i) => spread(root, h.piece, homes[i]));
    spread(root, K.chime(), chimes.filter((c) => c.on));
    spread(root, K.awning(), awnings);
    spread(root, K.hospital(), wards.map((w, i) => ({ ...w, tint: new THREE.Color(['#f2ead8', '#efe0c0', '#e9ecec', '#f0e4d0'][i]) })));
    spread(root, K.belfry(), towers.map((t) => ({ ...t, tint: tint(pick(['#f0dcae', '#e9c98a', '#e6b0a0', '#dfe6e6', '#efe0bc']), 0.06) })));
  }

  // las escalinatas
  const flight = K.piece((p) => {
    const steps = LITE ? 5 : 8;
    for (let i = 0; i < steps; i++) p.box('piedra', 1.2, 1 - i / steps, 1 / steps, 0, 0, (i + 0.5) / steps);
    for (const s of [-1, 1]) p.along('claro', [[0, 0], [1.02, 0], [1.02, 0.12], [0, 1.1]], s * 0.69 - 0.09, s * 0.69 + 0.09);
  });
  const flights = [];
  for (let k = 1; k <= TOP; k++) for (let i = 0; i < STAIRS.length; i++) {
    const x = stairX(i, k), z = front(k, x), rise = levelOf(k) - levelOf(k - 1);
    if (k === TOP && abs(x) > halfWidth(TOP) - 2) continue;
    if ([0, 1.2, 2.6].some((d) => roadNear(x, z + d).d < ROAD_W / 2 + 0.9)) continue;
    flights.push({ x, y: levelOf(k - 1), z: z - 0.02, ry: faces(k - 1, x), s: [1, rise, 2.5] });
  }
  spread(root, flight, flights);

  // el Cónclave y el faro
  const crown = [0, levelOf(TOP), BACK + 6.4], beacon = [LIGHTHOUSE.x, 26.6, LIGHTHOUSE.z];
  fixed.absorb(ruined ? K.brokenConclave() : K.conclave(), ...crown);
  fixed.absorb(ruined ? K.brokenLighthouse() : K.lighthouse(), ...beacon, -0.5);

  /* ---------- el puerto ---------- */

  const piers = [-50, -33, -16, 12, 29, 46], berths = [];
  piers.forEach((x, i) => {
    const l = ruined ? 4 + (i % 3) * 3.4 : 15 + (i % 3) * 5;
    fixed.absorb(K.pier(l), x, 0, QUAY.front - 0.2);
    berths.push([x + 3.1, QUAY.front + l * 0.58, i], [x - 3.1, QUAY.front + l * 0.62, i + 3]);
  });
  // la boca de los depósitos, en arcos, bajo el muelle
  for (let x = -62; x <= 62; x += 3.6) if (piers.every((p) => abs(p - x) > 1.9)) fixed.arch(x, -0.9, QUAY.front + 0.01, 0, 1.7, 1.85, { fill: 'vidrio', mullion: false, border: 0.2 });
  fixed.box('claro', 134, 0.24, 0.5, 0, QUAY.y - 0.06, QUAY.front - 0.2);
  for (let x = -62; x <= 62; x += 3.6) fixed.lathe('oscuro', [[0.16, 0], [0.13, 0.3], [0.2, 0.36], [0.2, 0.46], [0, 0.5]], x + 1.8, QUAY.y + 0.18, QUAY.front - 0.3, 8);
  if (!ruined) {
    for (const x of [-41, -7, 21, 38]) fixed.absorb(K.crane(), x, QUAY.y, QUAY.front - 2, 0.2);
    for (let i = 0; i < 15; i++) fixed.absorb(K.crates(`kh-cajas-${i}`), -60 + i * 8.5 + r() * 2, QUAY.y, QUAY.front - 1.7 - r() * 0.6, (r() - 0.5) * 0.5);
    const stalls = [];
    for (let x = -58; x < 60; x += 3.1 + r() * 2.6) if (roadNear(x, 2).d > 3.2 && roadNear(x - 1, 0).d > 2.6 && roadNear(x + 1, 0).d > 2.6) stalls.push({ x, y: QUAY.y, z: 1.2 + r() * 1.4, ry: (r() - 0.5) * 0.3, tint: tint(pick(PAINT), 0.2) });
    spread(root, K.stall(), stalls);
  }
  for (const m of fixed.group(mats, { occludes: false }).children.slice()) root.add(m);

  /* ---------- barcos ---------- */

  const fleet = [], docked = [];
  if (!ruined) {
    const hulls = [K.ship({ masts: 2, furled: true }), K.ship({ masts: 3, furled: true })];
    berths.forEach(([x, z, i], j) => {
      if ((j * 5) % 7 === 2) return;
      docked.push({ kind: j % 3 ? 0 : 1, x, z, ry: PI / 2 + (r() - 0.5) * 0.06, s: 0.92 + r() * 0.22, tint: tint(SAILS[i % SAILS.length], 0.05) });
    });
    hulls.forEach((h, k) => docked.some((d) => d.kind === k) && spread(root, h, docked.filter((d) => d.kind === k)));
    spread(root, K.dinghy(), Array.from({ length: 16 }, (_, i) => ({ x: piers[i % 6] + (r() < 0.5 ? 1.75 : -1.75), y: 0.06, z: QUAY.front + 1.6 + r() * 2.2, ry: PI / 2 + (r() - 0.5) * 0.5, s: 0.9 })));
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
  for (const [x, y, z, s = 1] of gardens) {
    if (s < 1) grow(pick(['budOpen', 'shalebark', 'shalebark']), x, y, z, 0.32 + r() * 0.12);
    else {
      if (!ruined) grow(r() < 0.6 ? 'tree' : 'treeBent', x, y, z, 1.5 + r() * 0.5);
      for (let i = 0; i < 3; i++) grow(pick(['shalebark', 'budOpen', 'bud']), x + (r() - 0.5) * 1.6, y, z + 0.4 + r() * 0.8, 0.3 + r() * 0.2);
    }
  }
  for (let i = 0; i < (LITE ? 1500 : 4200); i++) {
    const x = (r() * 2 - 1) * 150, z = 52 - r() * 210, { d } = rockAt(x, z);
    if (d < 1.5 || d > 60 || hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z) < 9) continue;
    const y = mountain(x, z), tilt = max(abs(mountain(x + 1, z) - y), abs(mountain(x, z + 1) - y));
    if (tilt > 0.9 || y < 2) continue;
    const q = r();
    grow(q < 0.27 ? 'bud' : q < 0.42 ? 'budOpen' : q < 0.58 ? 'shalebark' : q < 0.66 ? 'bramble' : q < 0.84 ? 'grass' : q < 0.94 ? 'treeBent' : 'tree', x, y - 0.12, z, (0.6 + r() * 0.8) * (q < 0.84 ? 1 : 2));
  }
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

  const walkers = [], person = K.robed();
  let stroll = () => {}, ring = () => {};
  if (!ruined) {
    const folk = [], dress = () => new THREE.Color(pick(CLOTHES));
    const stand = (x, y, z, ry = r() * TAU) => folk.push({ x, y, z, ry, s: 1.15 + r() * 0.2, tint: dress() });
    for (let i = 0; i < (LITE ? 90 : 230); i++) stand((r() * 2 - 1) * 60, QUAY.y + 0.02, 2.9 + r() * 1.9);
    for (let i = 0; i < (LITE ? 130 : 380); i++) { // en las veredas de las terrazas
      const k = 1 + floor(r() * TERRACES), x = (r() * 2 - 1) * (halfWidth(k) - 2), z = front(k, x) - 0.35 - r() * 0.8;
      if (roadNear(x, z).d > ROAD_W / 2 + 0.9) stand(x, floorAt(x, z, k) + 0.02, z);
    }
    for (let i = 0; i < 46; i++) stand((r() * 2 - 1) * 15, levelOf(TOP) + 0.02, front(TOP, 0) - 1.5 - r() * 5);
    spread(root, person, folk);
    // los que suben y bajan por la Ralinsa
    const crowd = Array.from({ length: LITE ? 70 : 170 }, () => ({ at: r() * (ROAD.length - 1), v: (0.55 + r() * 0.5) * (r() < 0.5 ? 1 : -1), lane: 0.3 + r() * 0.7, s: 1.15 + r() * 0.2, step: r() * 6, x: 0, z: 0, tint: dress() }));
    const own = person.instances(mats, crowd).children[0], pose = new THREE.Object3D(), span = ROAD.length - 1;
    own.frustumCulled = false;
    walkers.push(own);
    stroll = (t) => {
      crowd.forEach((c, i) => {
        const u = (((c.at + t * c.v * 1.25) % span) + span) % span, j = min(span - 1, floor(u)), f = u - j, a = ROAD[j], b = ROAD[j + 1], [dx, dz] = roadDir[j], way = c.v > 0 ? 1 : -1, o = c.lane * way;
        pose.position.set(lerp(a[0], b[0], f) - dz * o, lerp(a[1], b[1], f) + 0.05 + abs(sin(t * 5 + c.step)) * 0.03, lerp(a[2], b[2], f) + dx * o);
        pose.rotation.y = atan2(-dz * way, dx * way);
        pose.scale.setScalar(c.s * min(1, u / 2, (span - u) / 2) + 0.0001); // en las puntas entran y salen de a poco
        pose.updateMatrix();
        own.setMatrixAt(i, pose.matrix);
      });
      own.instanceMatrix.needsUpdate = true;
    };
    stroll(0);

    // las campanas: cada tanto se mecen, primero unas y después otras
    const bells = [...towers.map((t) => ({ x: t.x, y: t.y + K.BELL_AT, z: t.z, ry: t.ry, s: 1 })), ...[-16.9, 16.9].map((x) => ({ x: crown[0] + x, y: crown[1] + 16.1, z: crown[2] - 1, ry: 0, s: 2.6 }))];
    const swing = K.bell().instances(mats, bells);
    for (const m of swing.children) walkers.push(m);
    ring = (t) => {
      bells.forEach((b, i) => {
        const on = max(0, sin(t * 0.21 - i * 0.55)) ** 2;
        pose.position.set(b.x, b.y, b.z);
        pose.rotation.set(0, b.ry, sin(t * (b.s > 2 ? 2.1 : 3.2) + i) * 0.55 * on, 'YXZ');
        pose.scale.setScalar(b.s);
        pose.updateMatrix();
        for (const m of swing.children) m.setMatrixAt(i, pose.matrix);
      });
      pose.rotation.set(0, 0, 0);
      for (const m of swing.children) m.instanceMatrix.needsUpdate = true;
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
    for (const [x, y, z, s] of spots) {
      const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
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
    { at: [0, crown[1] + 48.5, crown[2]], text: 'Kharbranth', sub: ruined ? 'destruida por Odium' : 'la Ciudad de las Campanas', kind: 'title' },
    { at: [0, crown[1] + 38, crown[2]], text: 'Cónclave', sub: ruined ? 'en ruinas' : 'palacio y biblioteca', kind: 'major' },
    { at: at(9, 0.12, 5.5), text: 'La Ralinsa', sub: 'del puerto al Cónclave', kind: 'small' },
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
    target: new THREE.Vector3(2, 40, -46),
    radius: 74,
    view: [-0.2, 0.07, 1],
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
      stroll(t);
      ring(t);
      fume(t);
      dome.rotation.y = t * 0.0012;
      embers.forEach((p, i) => (p.material.opacity = 0.5 + 0.22 * sin(t * 1.3 + i * 2.1)));
    },
  };
}
