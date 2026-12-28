/**
 * Ciudad Thaylen en 3D, vista desde el estrecho: los muelles y el campo, la
 * muralla baja y ancha, el Distrito Bajo alrededor del Antiguo, las terrazas en
 * arco como las gradas de un anfiteatro y, arriba de todo, el palacio con los
 * diez templos. La Puerta Juramentada queda aparte, sobre los acantilados.
 * La planta está en ../thaylen-plano.js, el suelo y los muros en
 * thaylen-suelo.js y los edificios en thaylen-piezas.js.
 *
 * `look`: 'dia', antes de la Tormenta Eterna; 'tormenta', después: los muelles
 * y el campo arrasados, la muralla abierta y algunos templos rotos.
 * `gate`: si la Puerta Juramentada ya está en uso.
 */
import { canvasTexture, LITE } from '../../../views/scene3d.js';
import { rng, makeNoise3 } from '../../../art/random.js';
import { fuse } from '../../../art/piezas3d.js';
import { waterMaterial } from '../../../art/agua3d.js';
import { skyAndSun, smoke } from '../../scadrial/3d/aire.js';
import { towerRock } from './urithiru-roca.js';
import { Sprout, leafMaterial } from './llanuras-plantas.js';
import {
  SHORE, BACK, WALL, AXIS, RINGS, LEVELS, TOP, ANCIENT, GATE, PALACE, GRAND, LANES, ROUNDS, ROUTES, STEP, onArc, limit, streetAt, onRamp, roadGap, rockAt, mountain, areaAt, gapAt, heightOf, terraceAt,
} from '../thaylen-plano.js';
import { GREEN } from './kharbranth.js';
import { carve, buildSlopes } from './kharbranth-laderas.js';
import { harborKit, harborFolk, buildHarbor, walkMaterial } from './kharbranth-puerto.js';
import { thaylenKit } from './thaylen-piezas.js';
import { buildGround, BREACH, GATES } from './thaylen-suelo.js';

const { sin, cos, PI, abs, min, max, floor, hypot, atan2 } = Math;
const TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

const LOOKS = {
  dia: {
    sky: ['#3f78b6', '#93bcd9', '#e2e8e6'], fog: '#cfdbe1', disc: null,
    sun: 3.2, sunColor: '#fff0d2', hemi: ['#dbe9f8', '#857c70', 1.5], fill: ['#ffe9d0', 0.5],
    water: ['#174a5c', '#bfd2dc', '#6c9fc4', '#fff0d0'], shoal: '#3f8f98',
    rock: { dark: '#4b4a4b', light: '#aba69d', tones: [[104, 102, 102], [134, 130, 126], [118, 115, 113], [156, 151, 144], [96, 95, 97], [142, 137, 130], [124, 121, 120], [164, 158, 150]] }, grass: ['#76804c', '#9a9464'],
    puffs: ['255,255,255', '222,232,242'], cloudy: 46, exposure: 1,
  },
  tormenta: {
    sky: ['#47596f', '#8c9aa6', '#d6d0c2'], fog: '#b3b9bb', disc: null,
    sun: 2.6, sunColor: '#ffe6c4', hemi: ['#cdd6e0', '#6f675e', 1.6], fill: ['#ffe2c4', 0.5],
    water: ['#1c3743', '#a9b4b6', '#66808e', '#ffe6bc'], shoal: '#5c7f7c',
    rock: { dark: '#444344', light: '#9b968e', tones: [[98, 96, 96], [126, 122, 118], [110, 107, 105], [146, 141, 134], [90, 89, 91], [132, 127, 121], [116, 113, 111], [152, 147, 139]] }, grass: ['#666a45', '#83795a'],
    puffs: ['206,208,210', '132,138,148'], cloudy: 90, exposure: 1.08,
  },
};
/* Los colores de las casas: piedra clara, azules, ocres, blancos. */
const PAINT = ['#e9dfca', '#dccfb4', '#c9d6dc', '#9db8c8', '#e8cf9c', '#d9b482', '#cfa07c', '#b7c6a6', '#ece7dc', '#86a4b8', '#d29c84', '#e2dccd', '#c4b7c8', '#e6d2a8', '#a9bfc0'];
const CLOTH = ['#2f6f86', '#c2603f', '#d9a23c', '#4f6fa0', '#7f9a4c', '#a84a58', '#e2d2a4', '#6d568c'];
const CLOTHES = ['#8a3f34', '#3a5f8c', '#c49a44', '#5f7a4e', '#e4dac0', '#6c5684', '#4d6f7c', '#caa27c', '#2f4a5c', '#a9654a'];
const SAILS = ['#f1ead6', '#d9e2e4', '#c8d8dc', '#f1ead6', '#e8cf9c', '#b9cdd6'];
const PIERS = [-52, -38, -14, 12, 38, 52];

export function build(THREE, { look = 'dia', gate = look !== 'dia' } = {}) {
  const L = LOOKS[look], razed = look !== 'dia';
  const root = new THREE.Group(), time = { value: 0 }, fog = new THREE.Fog(L.fog, 300, 1050);
  const K = thaylenKit(THREE), { Pieza, mats, spread, piece } = K, H = harborKit(THREE, K, { ruined: razed });
  const r = rng('thaylen-3d'), n = makeNoise3('thaylen-3d');
  const pick = (list) => list[floor(r() * list.length)];
  const tint = (hex, k = 0.12) => new THREE.Color(hex).multiplyScalar(1 - k / 2 + r() * k);
  const dress = () => new THREE.Color(pick(CLOTHES));
  const sunAt = [-0.62, 1];
  skyAndSun(THREE, root, { dir: sunAt, span: 116, target: [0, 10, -58], look: L });
  const lay = (geo, mat, { cast = false } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    m.castShadow = cast;
    root.add(m);
    return m;
  };

  /* ---------- nubes ---------- */

  const sky = canvasTexture(THREE, 2048, 512, (g, w, h) => {
    const q = rng('th-nubes');
    for (let i = 0; i < L.cloudy; i++) {
      const cx = q() * w, cy = h * (razed ? 0.12 + q() * 0.7 : 0.3 + q() * 0.5), len = 50 + q() * 180;
      for (let k = 0; k < 40; k++) {
        const u = q() * 2 - 1, x = cx + u * len, up = q(), y = cy - up * 44 * (1 - u * u), s = (12 + q() * 30) * (1.1 - abs(u) * 0.8);
        for (const dx of [-w, 0, w]) {
          if (x + dx < -s || x + dx > w + s) continue;
          const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, s), c = L.puffs[up > 0.35 ? 0 : 1];
          gr.addColorStop(0, `rgba(${c},0.32)`);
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

  /* ---------- la montaña y la costa ---------- */

  const ticks = (from, to, near, a, b) => {
    const list = [];
    for (let v = from; v <= to; v += near) list.push(v);
    for (let v = to + near, s = near; v < b; s = min(14, s * 1.16), v += s) list.push(v);
    for (let v = from - near, s = near; v > a; s = min(14, s * 1.16), v -= s) list.unshift(v);
    return list;
  };
  const fine = LITE ? 2.6 : 1.6, slopes = { pos: null, idx: null };
  let rock, ground;
  {
    const X = ticks(-146, 170, fine, -240, 620), Z = ticks(-205, 96, fine, -580, 150), pos = [], open = [], idx = [], nz = Z.length;
    const at = [], high = [], loose = [], ease = (a, b, v) => ((v = min(1, max(0, (v - a) / (b - a)))), v * v * (3 - 2 * v));
    for (const x of X) for (const z of Z) {
      const q = rockAt(x, z);
      at.push(q);
      high.push(mountain(x, z));
      loose.push(q.sea > -4 ? ease(3, 8, q.city) * (1 - ease(9, 20, q.sea)) * ease(GATE.r + 2, GATE.r + 7, hypot(x - GATE.x, z - GATE.z)) : 0);
    }
    // el acantilado va en diagonal a la grilla: promediar con los vecinos le saca los dientes
    for (let pass = 0; pass < 3; pass++) {
      const old = high.slice();
      for (let k = nz + 1; k < old.length - nz - 1; k++) if (loose[k]) {
        const mean = (old[k - 1] + old[k + 1] + old[k - nz] + old[k + nz]) / 6 + (old[k - nz - 1] + old[k - nz + 1] + old[k + nz - 1] + old[k + nz + 1]) / 12;
        high[k] = lerp(old[k], mean, loose[k]);
      }
    }
    for (let k = 0; k < high.length; k++) if (loose[k] && high[k] < 0.8 && high[k] > -4) high[k] = high[k] * 3 - 1.6; // y que corte el agua en pendiente, no a ras
    const cell = (list, v) => {
      let a = 0, b = list.length - 2;
      while (a < b) { const m = (a + b + 1) >> 1; if (list[m] <= v) a = m; else b = m - 1; }
      return a;
    };
    ground = (x, z) => {
      const i = cell(X, x), j = cell(Z, z), u = min(1, max(0, (x - X[i]) / (X[i + 1] - X[i]))), v = min(1, max(0, (z - Z[j]) / (Z[j + 1] - Z[j]))), k = i * nz + j;
      return lerp(lerp(high[k], high[k + 1], v), lerp(high[k + nz], high[k + nz + 1], v), u);
    };
    let q = 0;
    for (const x of X) for (const z of Z) {
      const { d, city } = at[q], y = high[q++], wild = d > 1.5 && d < 60 && hypot(x - GATE.x, z - GATE.z) > GATE.r + 3 ? min(1, (d - 1.5) / 4) : 0;
      pos.push(x + (n(x / 5, y / 4, z / 5) - 0.5) * 2.6 * wild, y, z + (n(x / 5 + 40, y / 4, z / 5) - 0.5) * 2.6 * wild);
      open.push(d < -1.2 && (city < -1 || y < -1.2));
    }
    for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < nz - 1; j++) {
      const a = i * nz + j, b = a + 1, c = a + nz, d = c + 1;
      if (!(open[a] && open[b] && open[c])) idx.push(a, b, c);
      if (!(open[b] && open[c] && open[d])) idx.push(b, d, c);
    }
    const near = (x, z) => ({ d: hypot(x - GATE.x, z - GATE.z) < GATE.r + 2.5 || (x > GATE.x && x < -38 && abs(z - GATE.z) < 4) ? 0 : rockAt(x, z).d });
    Object.assign(slopes, carve({ pos, idx }, n, { rockAt: near, box: [-146, 170, -205, 1e6] }));
    // abajo, pasto ralo; arriba, nieve
    const [cover, dry] = L.grass, p = slopes.pos;
    rock = towerRock(THREE, 'th-roca', { ...L.rock, bands: 0.22, layer: 24, scale: 0.62, relief: 0.8, snow: -30, cover, dry, peak: 82, hold: [0.58, 0.86], mist: L.fog, reach: 0.9, warp: 7 });
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(p.flatMap((v, i) => (i % 3 === 1 ? [] : [v])), 2));
    g.setIndex(slopes.idx);
    g.computeVertexNormals();
    lay(g, rock, { cast: true });
  }
  const shade = (x, y, z, w, h, d) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), new THREE.MeshBasicMaterial());
    m.visible = false;
    m.userData.occludes = true;
    root.add(m);
  };
  shade(0, 0, -196, 150, 74, 40);
  shade(98, -4, -75, 36, 30, 140);

  /* ---------- el mar ---------- */

  const box = [-220, -270, 500, 430], cells = LITE ? 144 : 272;
  const coast = new THREE.DataTexture((() => {
    // cuánto falta para la tierra que de verdad asoma: se mide de celda en celda, de ida y de vuelta
    const data = new Uint8Array(cells * cells * 4), far = new Float32Array(cells * cells), step = box[2] / cells, deep = box[3] / cells;
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
      const x = box[0] + (i + 0.5) * step, z = box[1] + (j + 0.5) * deep;
      const y = abs(x) < 66 && z > -150 ? SHORE - z : ground(x, z);
      far[j * cells + i] = y > 0 ? -min(1, y * 0.5) : 99;
    }
    const pull = (i, j, di, dj) => {
      const a = i + di, b = j + dj;
      if (a >= 0 && b >= 0 && a < cells && b < cells) far[j * cells + i] = min(far[j * cells + i], max(0, far[b * cells + a]) + hypot(di * step, dj * deep));
    };
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) for (const [a, b] of [[-1, 0], [0, -1], [-1, -1], [1, -1]]) pull(i, j, a, b);
    for (let j = cells - 1; j >= 0; j--) for (let i = cells - 1; i >= 0; i--) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) pull(i, j, a, b);
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
      let sum = 0;
      for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) sum += min(10, far[min(cells - 1, max(0, j + b)) * cells + min(cells - 1, max(0, i + a))]);
      data.fill(Math.round((0.5 - (sum / 9 - 0.6) / 20) * 255), (j * cells + i) * 4, (j * cells + i) * 4 + 4);
    }
    return data;
  })(), cells, cells);
  coast.magFilter = coast.minFilter = THREE.LinearFilter;
  coast.needsUpdate = true;
  const water = waterMaterial(THREE, L, new THREE.Vector3(sunAt[0], 0.42, sunAt[1]).normalize(), fog, { scale: 0.42, coast: { map: coast, box, reach: 10, shoal: L.shoal, calm: 58 } });
  lay(new THREE.PlaneGeometry(5200, 5200).rotateX(-PI / 2), water);

  /* ---------- el suelo y los muros ---------- */

  const fixed = new Pieza();
  const { piers } = buildGround(THREE, { K, lay, fixed, spread, root, razed });

  /* ---------- dónde va cada cosa ---------- */

  const used = new Set(), spot = (x, z) => floor(x / 0.45) * 4096 + floor(z / 0.45);
  const corners = (x, z, a, w, d, nu, nv) => {
    const c = cos(a), s = sin(a), list = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = (i / nu - 0.5) * w, v = (j / nv - 0.5) * d;
      list.push([x + u * c + v * s, z - u * s + v * c]);
    }
    return list;
  };
  const claim = (x, z, a, w, d) => corners(x, z, a, w - 0.1, d - 0.1, Math.ceil(w * 2.6), Math.ceil(d * 2.6)).forEach(([px, pz]) => used.add(spot(px, pz)));
  /** El lugar para algo de `w` × `d`: entero en la misma terraza, sin pisar una calle, una rampa ni otra casa. */
  const fits = (x, z, a, w, d, gap = 0.12) => {
    const area = areaAt(x, z);
    return area !== null && corners(x, z, a, w, d, 4, 4).every(([px, pz]) => areaAt(px, pz) === area && gapAt(px, pz) > gap && !used.has(spot(px, pz)) && !(typeof area === 'number' || area === 'bajo' ? onRamp(px, pz, 0.35) : false)) ? area : null;
  };
  const homes = K.HOUSES.map(() => []), doors = [], roofs = [];
  let lastKind = -1;
  /** Una casa, si entra; si no, prueba con otra más angosta. Devuelve su ancho, o 0. */
  const house = (x, z, a, { kinds = null, tones = PAINT, big = 1, deep = 2.35, tall = 9, only = null } = {}) => {
    if (only && areaAt(x, z) !== only) return 0;
    const list = (kinds ?? K.HOUSES.map((_, i) => i)).filter((i) => i !== lastKind && K.HOUSES[i].tall * 0.85 <= tall);
    list.sort(() => r() - 0.5);
    for (const i of list.slice(0, 4)) {
      const { w, tall: t } = K.HOUSES[i], sx = big * (0.9 + r() * 0.16), W = w * sx, area = fits(x, z, a, W + 0.06, deep * big);
      if (area === null) continue;
      claim(x, z, a, W, deep * big);
      const y = heightOf(area), sy = big * min(0.86 + r() * 0.3, tall / t);
      homes[(lastKind = i)].push({ x, y, z, ry: a, s: [sx, sy, big * (deep / 2.35)], tint: tint(pick(tones), 0.14) });
      doors.push({ x: x + sin(a) * (deep * big * 0.5 + 0.35), y, z: z + cos(a) * (deep * big * 0.5 + 0.35), a, area, w: W });
      if (r() < 0.05) roofs.push([x, y + t * sy + 0.3, z, 0.5 + r() * 0.3]);
      return W;
    }
    return 0;
  };
  /** Una hilera a lo largo de un arco. `at(u)`: [x, z, hacia dónde mira]. */
  const terraceRow = (from, to, at, opts = {}) => {
    for (let u = from; u < to;) {
      const guess = 1.45, [x, z, a] = at(u + guess), w = house(x, z, a, opts);
      u += w ? w / 2 + guess + (r() < 0.1 ? 0.8 : 0.05) - (guess - w / 2) * 0 : 0.4;
    }
  };

  /* ---------- lo grande primero ---------- */

  const keep = (p, x, z, a, w, d) => {
    claim(x, z, a, w, d);
    const area = areaAt(x, z);
    fixed.absorb(p, x, heightOf(area), z, a);
    return [x, heightOf(area), z];
  };
  keep(K.palace(), PALACE.x, PALACE.z, 0, 34, 22);
  const temples = [];
  for (const [j, u] of [-38, -31, -24, -17, -10, 10, 17, 24, 31, 38].entries()) {
    const R = 107.6, [x, z] = onArc(R, (u / 100) * R), a = -u / 100;
    temples.push({ x, y: LEVELS[TOP], z, a });
    claim(x, z, a, 6, 6.6);
    fixed.absorb(K.temple(j, razed && (j === 2 || j === 7)), x, LEVELS[TOP], z, a);
  }
  const vault = keep(K.reserve(), 11.5, -8.2, 0, 9, 7.6); // contra la muralla, afuera del Distrito Antiguo
  fixed.absorb(K.oathgate(GATE.r, razed), GATE.x, GATE.y, GATE.z);

  /* ---------- el Distrito Antiguo ---------- */

  const OLD = ['#e6d9bc', '#d8c8a6', '#e9e1cd', '#cdbd9c', '#dccbb0'];
  /** Rellena con casas lo que queda libre, mirando siempre a la calle más cercana. */
  const fill = (x0, x1, z0, z1, step, opts, area) => {
    const seeds = [];
    for (let x = x0; x < x1; x += step) for (let z = z0; z < z1; z += step) if (areaAt(x, z) === area) {
      const g = gapAt(x, z);
      if (g > 1.25 && g < 4.4) seeds.push([g + r() * 0.35, x, z]);
    }
    for (const [, x, z] of seeds.sort((a, b) => a[0] - b[0])) {
      if (used.has(spot(x, z))) continue;
      const gx = gapAt(x + 0.3, z) - gapAt(x - 0.3, z), gz = gapAt(x, z + 0.3) - gapAt(x, z - 0.3);
      if (hypot(gx, gz) > 0.1) house(x, z, atan2(-gx, -gz), opts);
    }
  };
  fill(-19, 19, ANCIENT.z - 19, ANCIENT.z + 19, 0.6, { tones: OLD }, 'antiguo');

  /* ---------- el Distrito Bajo, en anillos ---------- */

  LANES.forEach((R, i) => {
    const w = i ? 0.95 : 1.35;
    for (const [q, face] of [[R + w + 1.4, PI], ...(i ? [[R - w - 1.4, 0]] : [])]) {
      terraceRow(-PI * q, PI * q, (u) => [ANCIENT.x + sin(u / q) * q, ANCIENT.z + cos(u / q) * q, u / q + face], { only: 'bajo' });
    }
  });
  fill(-60, 60, -78, 5, 0.9, {}, 'bajo');

  /* ---------- las terrazas y el Distrito Real ---------- */

  const HIGH = [...PAINT.slice(0, 5), '#ece7dc', '#e2dccd', '#d9e0e2'];
  for (let k = 1; k < TOP; k++) {
    const front = RINGS[k - 1] + 2.4, back = RINGS[k] - 1.42, opts = { tones: k > 2 ? HIGH : PAINT };
    for (const q of [front, back]) terraceRow(-52, 52, (u) => [...onArc(q, u), -u / q], { ...opts, tall: q === front ? 5.2 : 6.4 });
  }
  const NOBLE = ['#ece7dc', '#e9dfca', '#d9e0e2', '#e6d8b4', '#d5dccb'];
  for (const s of [-1, 1]) for (const [x, z, a] of [[25, -139, 0], [33.5, -137.5, -0.1], [24.5, -147.5, 0], [33, -146.5, 0], [25, -155.5, 0], [33.5, -155, 0], [39.6, -128.5, -0.35], [39.5, -147, -0.3]]) if (s > 0 || abs(z - GATE.z) > 6) house(s * x, z, s * a, { big: 1.5, kinds: [1, 3, 4, 6], tones: NOBLE });

  /* ---------- el campo, afuera de la muralla ---------- */

  const hulls = [[], []];
  if (!razed) {
    for (const [z, a] of [[22.9, 0], [30.2, PI], [36.2, 0], [16, 0]]) for (let x = -56; x < 57; x += 0.6) {
      const k = r() < 0.5 ? 0 : 1, w = [5.4, 7.2][k];
      if (z < 18 && r() < 0.8) continue;
      if (r() < 0.75) {
        if (fits(x, z, a, w, 4, 0.2) === null) continue;
        claim(x, z, a, w, 3.8);
        hulls[k].push({ x, y: LEVELS[0], z, ry: a });
        x += w / 2;
      } else x += house(x, z, a) / 2;
    }
  }
  hulls.forEach((list, k) => list.length && spread(root, K.warehouse(k), list));
  K.HOUSES.forEach((h, i) => homes[i].length && spread(root, h.piece, homes[i]));

  /* ---------- plazas, faroles y muros a la vista ---------- */

  const plants = Object.fromEntries(Object.keys(GREEN).map((k) => [k, []]));
  const grow = (kind, x, y, z, s) => plants[kind].push({ x, y, z, ry: r() * TAU, s, tint: kind === 'shalebark' ? tint(pick(['#d98a72', '#c49ac0', '#e2c08c', '#8fb0c8', '#d06a78']), 0.2) : tint(pick(['#ffffff', '#f0ecd0', '#e0f0d0', '#ffe9c0']), 0.25) });
  const free = (x, z, gap = 0.3) => !used.has(spot(x, z)) && !used.has(spot(x + gap, z)) && !used.has(spot(x - gap, z)) && !used.has(spot(x, z + gap)) && !used.has(spot(x, z - gap));
  const basins = [[ANCIENT.x, ANCIENT.y, ANCIENT.z, 1.15], [0, LEVELS[TOP], -130.4, 1]], beds = [];
  for (const [i, [x, z]] of ROUNDS.entries()) {
    if (i % 2) basins.push([x, ANCIENT.y, z, 0.7]);
    else beds.push({ x, y: ANCIENT.y, z });
  }
  for (const x of [-4.7, 4.7]) for (const z of [-133, -126.4]) beds.push({ x, y: LEVELS[TOP], z });
  spread(root, K.basin(), basins.map(([x, y, z, s]) => ({ x, y, z, s })));
  // el agua que cae de taza en taza
  const pour = canvasTexture(THREE, 128, 64, (g) => {
    const q = rng('th-chorro');
    g.fillStyle = '#3a3a3a';
    g.fillRect(0, 0, 128, 64);
    for (let i = 0; i < 150; i++) {
      const y = q() * 64, h = 8 + q() * 30;
      g.fillStyle = `rgba(255,255,255,${0.15 + q() * 0.4})`;
      const x = q() * 127;
      for (const d of [-64, 0]) g.fillRect(x, y + d, 1 + q() * 1.6, h);
    }
  }, { repeat: [5, 1], color: false });
  {
    const veil = (r0, y0, r1, y1) => new THREE.LatheGeometry(Array.from({ length: 7 }, (_, i) => new THREE.Vector2(lerp(r0, r1, i / 6), lerp(y0, y1, (i / 6) ** 2))), 28);
    const mat = new THREE.MeshLambertMaterial({ color: '#eaf6fa', emissive: '#6f8e98', alphaMap: pour, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
    for (const geo of [veil(0.41, 2.09, 0.66, 1.44), veil(0.91, 1.42, 1.3, 0.41)]) {
      const m = new THREE.InstancedMesh(geo, mat, basins.length);
      basins.forEach(([x, y, z, s = 1], i) => m.setMatrixAt(i, K.place(x, y, z, 0, s)));
      m.userData.occludes = false;
      root.add(m);
    }
  }
  spread(root, K.planter(), beds);
  for (const b of beds) grow('tree', b.x, b.y + 0.28, b.z, 2.1), claim(b.x, b.z, 0, b.y > 9 ? 3.6 : 1.8, b.y > 9 ? 3.6 : 1.8);
  for (const [x, , z, s] of basins) claim(x, z, 0, 4.2 * s, 4.2 * s);
  spread(root, piece((p) => p.box('claro', 0.62, 0.9, 0.62).box('claro', 0.76, 0.12, 0.76, 0, 0.9).lathe('bronce', [[0.12, 1.02], [0.08, 1.14], [0.3, 1.36], [0.32, 1.44], [0, 1.4]], 0, 0, 0, 10).lathe('faro', [[0.2, 1.42], [0.24, 1.6], [0.1, 1.86], [0, 2.02]], 0, 0, 0, 7)), piers);

  const lamps = [], awnings = [], pots = [];
  for (const [j, d] of doors.entries()) {
    const at = (u, v) => [d.x + cos(d.a) * u + sin(d.a) * v, d.z - sin(d.a) * u + cos(d.a) * v];
    if (d.area === 'campo') continue;
    const [lx, lz] = at(d.w / 2, 0.02);
    if (j % 6 === 0 && areaAt(lx, lz) === d.area && free(lx, lz, 0.1)) lamps.push({ x: lx, y: d.y, z: lz });
    else if (r() < 0.16) awnings.push({ x: d.x - sin(d.a) * 0.3, y: d.y, z: d.z - cos(d.a) * 0.3, ry: d.a, s: 0.95, tint: tint(pick(CLOTH), 0.2) });
    else if (r() < 0.2 && areaAt(...at(0.7, 0.05)) === d.area && free(...at(0.7, 0.05), 0.1)) pots.push([...at(0.7, 0.02), d.y]);
  }
  spread(root, K.lantern(), lamps);
  spread(root, K.awning(), awnings);
  for (const [x, z, y] of pots) grow(pick(['budOpen', 'shalebark']), x, y, z, 0.26 + r() * 0.1);
  // lo que quedó libre entre las casas se planta
  for (let i = 0; i < 2600; i++) {
    const x = (r() * 2 - 1) * 58, z = 4 - r() * 160, area = areaAt(x, z);
    if (area === null || area === 'campo' || gapAt(x, z) < 0.7 || !free(x, z, 0.75) || onRamp(x, z, 0.9) || areaAt(x, z + 0.8) !== area || areaAt(x + 0.8, z) !== area || areaAt(x - 0.8, z) !== area || areaAt(x, z - 0.8) !== area) continue;
    claim(x, z, 0, area === TOP ? 3.4 : 1.5, area === TOP ? 3.4 : 1.5);
    const y = heightOf(area), q = r();
    if (q < 0.55) grow('tree', x, y, z, 1.4 + r() * 0.7);
    else grow(pick(['budOpen', 'shalebark', 'bud']), x, y, z, 0.3 + r() * 0.25);
  }
  // los canteros de la Puerta: rocabrotes en el medio y corteza de colores alrededor
  if (!razed) for (const [x, z] of K.GARDEN(GATE.r)) for (let i = 0; i < 16; i++) {
    const a = i * 2.4, q = 0.17 * Math.sqrt(i);
    grow(i < 3 ? 'budOpen' : pick(['shalebark', 'shalebark', 'bud', 'grass']), GATE.x + x + cos(a) * q, GATE.y + 1.26, GATE.z + z + sin(a) * q, (i < 3 ? 0.34 : 0.2) + r() * 0.1);
  }
  // los muros que ninguna casa tapa
  const nooks = K.NOOKS.map(() => []);
  RINGS.forEach((R, i) => {
    for (let u = -50; u < 50; u += 2.9) {
      const [x, z] = onArc(R, u), [px, pz] = onArc(R - 0.7, u);
      if (abs(u) < GRAND + 1.8 || onRamp(px, pz, 1.5) || areaAt(px, pz) === null || ![-1, 0, 1].every((d) => free(...onArc(R - 0.8, u + d), 0.2)) || !free(px, pz, 0.3)) continue;
      const q = r();
      nooks[q < 0.3 ? 0 : q < 0.4 ? 1 : q < 0.92 ? 3 : 4].push({ x, y: LEVELS[i], z, ry: -u / R, s: q >= 0.4 && q < 0.92 ? [1.2, 2.1, 1] : 1.25 });
    }
  });
  K.NOOKS.forEach((p, i) => nooks[i].length && spread(root, p, nooks[i]));

  /* ---------- lo que se llevó la tormenta ---------- */

  const mounds = [[], []];
  const pile = (x, y, z, s) => mounds[floor(r() * 2)].push({ x, y, z, ry: r() * TAU, s, tint: new THREE.Color(pick(['#a89c8a', '#958a7a', '#b3a692'])) });
  if (razed) {
    // de los depósitos quedan los cimientos
    for (const z of [15.5, 22.6, 30.4, 36]) for (let x = -54; x < 55; x += 1.1) {
      const w = 5 + r() * 2;
      if (r() < 0.72 || fits(x, z, 0, w, 3.6, 0.1) === null) continue;
      claim(x, z, 0, w, 3.6);
      const p = new Pieza(), low = (a) => (u) => a * (0.35 + 0.65 * abs(sin(u * 5 + x))) + 0.15;
      K.shard(p, r, w, low(0.8), { mat: 'bloque', t: 0.3, z: 1.6 });
      K.shard(p, r, w, low(1.5), { mat: 'bloque', t: 0.3, z: -1.6 });
      K.shard(p, r, 3, low(1.1), { mat: 'bloque', t: 0.3, x: w / 2 - 0.2, ry: PI / 2 });
      K.shard(p, r, 3, low(0.7), { mat: 'bloque', t: 0.3, x: -w / 2 + 0.2, ry: PI / 2 });
      K.rubble(p, r, 12, w - 1, 2.4);
      p.parts.bloque.push(...(p.parts.azotea ?? []));
      delete p.parts.azotea;
      for (let i = 0; i < 3; i++) p.beam('oscuro', [(r() - 0.5) * w * 0.7, 0.1, -1], [(r() - 0.5) * w * 0.7, 0.5 + r() * 0.8, 1], 0.07);
      fixed.absorb(p, x, LEVELS[0], z, (r() - 0.5) * 0.08);
    }
    for (let i = 0; i < 130; i++) {
      const x = (r() * 2 - 1) * 56, z = 12 + r() * 25;
      if (fits(x, z, 0, 1.8, 1.8, 0) === null) continue;
      claim(x, z, 0, 1.6, 1.6);
      if (r() < 0.6) fixed.absorb(H.wreckage(r), x, LEVELS[0], z, r() * TAU);
      else pile(x, LEVELS[0], z, 0.35 + r() * 0.5);
    }
    // las casas más cercanas a la brecha y dos templos, golpeados: andamios y escombros
    for (const j of [2, 7]) {
      const { x, y, z, a } = temples[j];
      for (let i = 0; i < 3; i++) pile(x + sin(a) * 4.1 + cos(a) * (i - 1) * 1.7, y, z + cos(a) * 4.1 - sin(a) * (i - 1) * 1.7, 0.45 + r() * 0.25);
      fixed.absorb(piece((p) => {
        for (const q of [-1, 1]) {
          for (const v of [-2.6, -0.6, 1.4]) p.beam('madera', [q * 3.2, 0, v], [q * 3.2, 5.4, v], 0.06);
          for (const h of [1.7, 3.4, 5.1]) p.box('madera', 0.7, 0.06, 4.6, q * 3.2, h, -0.6).beam('madera', [q * 3.2, h - 1.6, -2.6], [q * 3.2, h, 1.4], 0.045);
        }
      }), x, y, z, a);
    }
  }
  mounds.forEach((list, i) => list.length && spread(root, K.heap(i), list));

  /* ---------- el puerto ---------- */

  const walkers = [], port = new THREE.Group(), docks = new Pieza(), dockers = [];
  port.position.z = SHORE - 7;
  const harbor = buildHarbor(THREE, {
    K, H, root: port, fixed: docks, walkers: dockers, ruined: razed, tint, dress, time, paint: CLOTH, sails: SAILS,
    plan: {
      PIERS, CRANES: [-45, -20, 19, 45], STAIRS: [], stairX: () => 0, terraceAt: () => 0, seed: 'th-puerto',
      roadNear: (x, z) => ({ d: roadGap(x, z + SHORE - 7) + 1.6 }),
      rada: [[-58, 36, 0.4], [-45, 37, 2.8], [-6, 34, 0.9], [2, 41, 3.6], [25, 36, 5.6], [45, 33, 2.2], [57, 24, 1]],
    },
  });
  for (const m of docks.group(mats, { occludes: false }).children.slice()) port.add(m);
  mats.paso ??= walkMaterial(THREE, mats.avios, time);

  /* ---------- barcos ---------- */

  const fleet = [], sailing = K.ship({ masts: 3 });
  for (const [cz, a, b, at, dir, s, c] of [[140, 50, 26, 0.1, 1, 1.15, 0], [140, 50, 26, 0.6, 1, 1, 2], [146, 118, 50, 0.32, 1, 1.35, 1], [146, 118, 50, 0.77, 1, 1.2, 4]].slice(razed ? 2 : 0)) {
    const boat = new THREE.Group();
    spread(boat, sailing, [{ x: 0, z: 0, s, tint: new THREE.Color(SAILS[c]) }], { shadow: false });
    fleet.push({ boat, cz, a, b, at, dir });
    root.add(boat);
  }
  const sail = (t) => fleet.forEach(({ boat, cz, a, b, at, dir }, i) => {
    const w = at * TAU + (dir * t * 1.5) / ((a + b) / 2), x = cos(w) * a, z = cz + sin(w) * b;
    boat.position.set(x, -0.08 + sin(t * 0.8 + i * 2) * 0.1, z);
    boat.rotation.set(sin(t * 0.6 + i) * 0.035, atan2(-cos(w) * b * dir, -sin(w) * a * dir), sin(t * 0.7 + i * 3) * 0.02);
  });
  sail(0);

  /* ---------- plantas de la montaña ---------- */

  const { spots, walls } = buildSlopes(THREE, {
    root, slopes, rock, shore: [], place: K.place, noise: n,
    land: { rockAt, mountain, more: 1.5, edge: 2.8, within: (x, y, z) => x > -150 && x < 172 && z > -210 && y > 1.5 && y < 60 && hypot(x - GATE.x, z - GATE.z) > GATE.r + 2.5 && !(x > GATE.x && x < -38 && abs(z - GATE.z) < 5) },
  });
  for (const { x, y, z, flat, thick } of spots) {
    if (y > 52) continue;
    const q = r(), core = thick > 0.56;
    if (flat > 0.9 && q < (core ? 0.12 : 0.03)) grow(r() < 0.4 ? 'tree' : 'treeBent', x, y - 0.12, z, 1.1 + r() * 1.2);
    else if (flat > 0.9 && q < 0.22) grow(r() < 0.4 ? 'budOpen' : 'bramble', x, y - 0.1, z, 0.5 + r() * 0.6);
    else if (q < 0.4) grow('bud', x, y - 0.1, z, 0.35 + r() * 0.75);
    else if (q < 0.47) grow('shalebark', x, y - 0.1, z, 0.45 + r() * 0.8);
    else grow('grass', x, y - 0.04, z, 0.7 + r() * 0.9);
  }
  for (const w of walls) plants.vine.push({ ...w, s: 0.9 + r() * 1.1, tint: tint('#b9ad80', 0.25) });
  if (!razed) for (let i = 0; i < 700; i++) { // el pasto del campo
    const x = (r() * 2 - 1) * 59, z = 10.5 + r() * 27;
    if (areaAt(x, z) === 'campo' && roadGap(x, z) > 0.5 && free(x, z, 0.4) && n(x / 7, 0, z / 7) > 0.44) grow(r() < 0.86 ? 'grass' : pick(['bud', 'budOpen']), x, LEVELS[0], z, 0.4 + r() * 0.4);
  }
  // hojitas encimadas, de las de abajo (oscuras) a las que tocan el sol
  const crowns = canvasTexture(THREE, 256, 256, (g) => {
    const q = rng('th-hojas');
    g.fillStyle = 'rgb(58,58,58)';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1500; i++) {
      const x = q() * 256, y = q() * 256, s = 5 + q() * 5, a = q() * TAU, v = Math.round(72 + (i / 1500) * 92 + q() * 36);
      g.fillStyle = `rgb(${v},${v},${v})`;
      for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) {
        if (x + dx < -s || x + dx > 256 + s || y + dy < -s || y + dy > 256 + s) continue;
        g.beginPath();
        g.ellipse(x + dx, y + dy, s, s * 0.46, a, 0, TAU);
        g.fill();
      }
    }
  }, { repeat: [1, 1], color: false });
  const leaves = [leafMaterial(THREE, time, 0.004), leafMaterial(THREE, time, 0.02), leafMaterial(THREE, time, 0.02, crowns)];
  for (const [kind, list] of Object.entries(plants)) {
    if (!list.length) continue;
    const k = new Sprout(THREE, `kh-${kind}`);
    k.smooth = true;
    GREEN[kind](k);
    const m = new THREE.InstancedMesh(k.geometry(), leaves[kind === 'bud' || kind === 'shalebark' ? 0 : /tree|vine/.test(kind) ? 2 : 1], list.length);
    list.forEach((o, i) => {
      m.setMatrixAt(i, K.place(o.x, o.y, o.z, o.ry, o.s));
      m.setColorAt(i, o.tint);
    });
    m.castShadow = m.receiveShadow = true;
    root.add(m);
  }

  /* ---------- la gente ---------- */

  const folk = harbor.folk, WHO = ['dama', 'dama', 'senor', 'senor', 'senor', 'robed', 'cesta', 'sombrilla', 'peon', 'ardiente'];
  const crew = Object.fromEntries(Object.keys(folk).map((k) => [k, []]));
  const stand = (kind, x, y, z, ry, s = 1.15 + r() * 0.2) => crew[kind].push({ x, y, z, ry, s, tint: dress() });
  const clearAt = (x, z, area) => areaAt(x, z) === area && !used.has(spot(x, z)) && !onRamp(x, z, 0.25) && !(abs(x) < GRAND + 0.7 && z < ANCIENT.z - 30);
  /** Uno solo, dos que charlan o una ronda de tres; a veces, con un chico. */
  const gather = (x, z, who = WHO) => {
    const area = areaAt(x, z);
    if (area === null) return;
    const many = r() < 0.3 ? 1 : r() < 0.8 ? 2 : 3, turn = r() * TAU, R = many === 1 ? 0 : 0.2 + many * 0.035, y = heightOf(area) + 0.012;
    for (let i = 0; i < many; i++) {
      const a = turn + (i / many) * TAU, px = x + cos(a) * R, pz = z + sin(a) * R;
      if (!clearAt(px, pz, area)) continue;
      const kind = pick(who);
      stand(kind, px, y, pz, many === 1 ? r() * TAU : PI - a + (r() - 0.5) * 0.4);
      const qx = px + cos(a + 1.1) * 0.24, qz = pz + sin(a + 1.1) * 0.24;
      if (['dama', 'cesta'].includes(kind) && r() < 0.3 && clearAt(qx, qz, area)) stand(r() < 0.5 ? 'dama' : 'peon', qx, y, qz, r() * TAU, 0.74 + r() * 0.16);
    }
  };
  for (let i = 0, m = LITE ? 700 : 2100; i < m; i++) { // junto a las calles, que quede lugar para pasar
    const x = (r() * 2 - 1) * 57, z = 38 - r() * 194, g = gapAt(x, z);
    if (g > -0.45 && g < 0.4) gather(x, z);
  }
  for (let i = 0; i < 40; i++) gather((r() * 2 - 1) * 34, -119.5 - r() * 12, [...WHO, 'ardiente', 'ardiente', 'ardiente']);
  for (let i = 0; i < 40; i++) {
    const a = r() * TAU, q = 2.9 + r() * 3.4;
    gather(ANCIENT.x + sin(a) * q, ANCIENT.z + cos(a) * q);
  }
  if (gate) for (let i = 0; i < 14; i++) {
    const a = r() * TAU, q = 3 + r() * 4.4;
    stand(pick(['senor', 'peon', 'robed', 'dama']), GATE.x + sin(a) * q, GATE.y + 1.03, GATE.z + cos(a) * q, r() * TAU);
  }
  for (const kind of Object.keys(crew)) if (crew[kind].length) spread(root, folk[kind], crew[kind]);
  for (const kind of Object.keys(harbor.crew)) if (harbor.crew[kind].length) spread(port, folk[kind], harbor.crew[kind]);

  // los que caminan, cada uno por su recorrido, y los carritos con quien los lleva
  const lines = ROUTES, share = lines.map((l) => l.length), total = share.reduce((a, b) => a + b, 0);
  const crowd = lines.flatMap((path, route) => Array.from({ length: Math.round(((LITE ? 120 : 330) * share[route]) / total) }, () => ({ route, kind: pick(WHO), at: r() * (path.length - 1), v: (0.5 + r() * 0.5) * (r() < 0.5 ? 1 : -1), lane: 0.35 + r() * 0.4, s: (1.15 + r() * 0.2) * (r() < 0.06 ? 0.7 : 1), step: r() * 6, x: 0, z: 0, tint: dress() })));
  const carts = [0, 0, 0, 0, 0, 6, 7, 7, 8, 9].slice(0, LITE ? 6 : 10).map((route, i) => ({ route, at: ((i + r() * 0.5) / 5) * lines[route].length, v: i % 2 ? 0.5 : -0.5, lane: 0.42, s: 1, step: 0, x: 0, z: 0, tint: tint(pick(CLOTH), 0.2) }));
  for (const c of carts) crowd.push({ ...c, kind: 'porteador', ahead: 1.4, s: 1.22, tint: dress() }, { ...c, kind: 'sentada', ahead: -0.14, up: 0.575, s: 1.28, tint: new THREE.Color(pick(['#efe4cc', '#4a3a6a', '#dfe6e2', '#2f4a62'])) });
  const troops = [...new Set(crowd.map((c) => c.kind))].map((kind) => {
    const list = crowd.filter((c) => c.kind === kind), m = folk[kind].instances(mats, list).children[0];
    if (kind !== 'sentada') m.material = mats.paso;
    return { list, m };
  });
  const wagons = [...K.cart().instances(mats, carts).children], pose = new THREE.Object3D(), moving = [...troops.map((q) => q.m), ...wagons];
  for (const m of moving) {
    if (wagons.includes(m) && !['vela', 'revoque'].includes(m.material.name)) m.instanceColor = null;
    m.frustumCulled = false;
    walkers.push(m);
  }
  const stroll = (t) => {
    const walk = (c, i, list, cart) => {
      const path = lines[c.route], span = path.length - 1, way = c.v > 0 ? 1 : -1, base = (((c.at + t * c.v * 2) % span) + span) % span, u = max(0, min(span - 0.001, base + (way * (c.ahead ?? 0)) / STEP));
      const j = floor(u), f = u - j, a = path[j], b = path[j + 1], p = path[max(0, j - 2)], q = path[min(span, j + 3)], l = hypot(q[0] - p[0], q[2] - p[2]) || 1, dx = (q[0] - p[0]) / l, dz = (q[2] - p[2]) / l, o = c.lane * way;
      pose.position.set(lerp(a[0], b[0], f) - dz * o, lerp(a[1], b[1], f) + 0.02 + (c.up ?? 0) + (cart || c.up ? 0 : abs(sin(t * 5 + c.step)) * 0.03), lerp(a[2], b[2], f) + dx * o);
      pose.rotation.set(0, atan2(-dz * way, dx * way), cart ? Math.atan((way * (q[1] - p[1])) / l) : 0, 'YXZ');
      pose.scale.setScalar(c.s * min(1, base / 4, (span - base) / 4) + 0.0001);
      pose.updateMatrix();
      for (const m of list) m.setMatrixAt(i, pose.matrix);
    };
    for (const { list, m } of troops) list.forEach((c, i) => walk(c, i, [m], false));
    carts.forEach((c, i) => walk(c, i, wagons, true));
    pose.rotation.set(0, 0, 0);
    for (const m of moving) m.instanceMatrix.needsUpdate = true;
  };
  stroll(0);

  /* ---------- humo de las chimeneas y luz de la Puerta ---------- */

  const fume = smoke(THREE, root, roofs.slice(0, LITE ? 10 : 22), { puffs: 10, seed: 'th-humo', tones: ['0.62, 0.63, 0.66', '0.78, 0.81, 0.85'] });
  let halo = null;
  if (gate) {
    halo = new THREE.Mesh(new THREE.CylinderGeometry(GATE.r - 0.4, GATE.r - 0.4, 7, 48, 1, true).translate(GATE.x, GATE.y + 4.5, GATE.z), new THREE.MeshBasicMaterial({
      map: canvasTexture(THREE, 8, 128, (g) => {
        const gr = g.createLinearGradient(0, 128, 0, 0);
        for (const [k, a] of [[0, 0.75], [0.25, 0.3], [1, 0]]) gr.addColorStop(k, `rgba(170,232,255,${a})`);
        g.fillStyle = gr;
        g.fillRect(0, 0, 8, 128);
      }), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    }));
    halo.renderOrder = 3;
  }

  for (const m of fixed.group(mats, { occludes: false }).children.slice()) root.add(m);
  fuse(THREE, root);
  fuse(THREE, port);
  root.add(port);
  if (halo) root.add(halo);
  for (const [list, home] of [[walkers, root], [dockers, port]]) for (const m of list) {
    m.castShadow = false;
    home.add(m);
  }

  const crown = LEVELS[TOP];
  const labels = [
    { at: [0, crown + 52, PALACE.z], text: 'Ciudad Thaylen', sub: 'capital de Thaylenah', kind: 'title' },
    { at: [0, crown + 39, PALACE.z], text: 'Distrito Real', sub: 'palacio y diez templos', kind: 'major' },
    { at: [GATE.x, GATE.y + 11, GATE.z], ...(gate ? { text: 'Puerta a Urithiru', place: 'urithiru' } : { text: 'Puerta Juramentada', kind: 'small' }) },
    { at: [ANCIENT.x, ANCIENT.y + 9, ANCIENT.z], text: 'Distrito Antiguo', kind: 'major' },
    { at: [-36, LEVELS[0] + 8, -22], text: 'Distrito Bajo', kind: 'small' },
    { at: [44, LEVELS[3] + 10, -92], text: 'Terrazas', kind: 'small' },
    { at: [vault[0], vault[1] + 9.5, vault[2]], text: 'Reserva de Gemas', kind: 'small' },
    { at: [-46, LEVELS[0] + 8, WALL.z(-46)], text: 'Muralla', kind: 'small' },
    razed ? { at: [-18, LEVELS[0] + 5, 27], text: 'Campo de Thaylen', sub: 'arrasado por la Tormenta Eterna', kind: 'major' } : { at: [-28, LEVELS[0] + 7, 34], text: 'Muelles y depósitos', kind: 'major' },
    { at: [16, 2, 112], text: 'Estrecho', kind: 'note' },
  ];

  return {
    root,
    target: new THREE.Vector3(-2, 14, -52),
    radius: 92,
    view: [-0.26, 0.37, 1],
    maxPolar: 1.5,
    stillShadows: true,
    toneMapping: THREE.NeutralToneMapping,
    exposure: L.exposure,
    fog,
    labels,
    /** Cuánto lugar libre hay alrededor de la cámara. */
    clearance({ x, y, z }) {
      const high = (a, b) => (rockAt(a, b).d > -1 ? mountain(a, b) + (hypot(a - GATE.x, b - GATE.z) < 11 ? 8 : 3) : b < SHORE ? LEVELS[terraceAt(a, b)] + (b < -132 ? 26 : 9) : 11);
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
      pour.offset.y = (t * 0.9) % 1;
      sail(t);
      harbor.update(t);
      stroll(t);
      fume(t);
      dome.rotation.y = t * 0.0012;
      if (halo) halo.material.opacity = 0.62 + 0.18 * sin(t * 0.9);
    },
  };
}
