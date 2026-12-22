/**
 * Luthadel en 3D, con la misma planta que el plano (../luthadel.js): la
 * muralla de contorno irregular con sus ocho puertas, el río Channerel con sus
 * puentes y depósitos, las avenidas con faroles, las casas ordenadas en
 * manzanas por barrio, las fundiciones, las fortalezas de las grandes casas,
 * los cantones del Ministerio y, al este del río, Kredik Shaw. Las piezas
 * están en gotico.js y el sol, la bruma y la ceniza, en aire.js.
 *
 * Unidades: una unidad = 10 del plano; x crece hacia el este y z hacia el sur.
 * Las piezas de la ciudad miden en metros y entran a escala C.
 */
import { LITE, canvasTexture } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';
import { roughen } from '../../../art/svg.js';
import { earth, flagstones, scaled, fuse } from '../../../art/piezas3d.js';
import { L, ls, WALL, RIVER, KREDIK, FOUNTAIN, GATES, AVENUES, inside, nearRiver } from '../luthadel.js';
import { HILL } from '../kredik-layout.js';
import { gothic } from './gotico.js';
import { LOOK, atmosphere, skyAndSun, ashHills, ashfall, smoke } from './aire.js';

const P = ([x, y]) => [(x - 500) / 10, (y - 320) / 10];
const at = (x, y) => P(L(x, y)); // del marco del plano oficial a la escena
const C = 0.1; // escala de las piezas de la ciudad
const KS = 0.2; // escala de Kredik Shaw
// el palacio va un poco al este de su centro en el plano, para no pisar el río
const PALACE = [P(KREDIK)[0] + 3, P(KREDIK)[1]];

/** Barrios: centro en el marco oficial, giro de sus calles y qué se construye. */
const QUARTERS = [
  [150, 200, -0.28, 'skaa'], [225, 290, 0.5, 'skaa'], [130, 350, 0.1, 'mixto'], [300, 452, -0.35, 'mixto'], [380, 585, 0.28, 'comercio'],
  [737, 195, 0.05, 'skaa'], [880, 320, 0.45, 'noble'], [840, 470, -0.1, 'skaa'], [770, 600, 0.6, 'mixto'], [860, 640, 0.15, 'skaa'],
  [620, 230, 0.1, 'noble'], [560, 480, -0.25, 'noble'], [440, 350, 0.35, 'comercio'], [500, 640, -0.1, 'skaa'], [110, 520, -0.12, 'skaa'],
  [230, 610, 0.32, 'skaa'], [350, 210, -0.2, 'mixto'], [490, 190, 0.42, 'mixto'], [700, 460, 0.3, 'noble'], [640, 620, 0.12, 'skaa'],
].map(([x, y, turn, kind]) => ({ at: at(x, y), turn, kind }));

/** Qué casas tiene cada tipo de barrio, y cuánto miden. */
const MIX = {
  skaa: { size: 0.9, of: { pobre: 5, choza: 3, vivienda: 3 } },
  mixto: { size: 1, of: { pobre: 4, vivienda: 3, comerciante: 2, tienda: 1.4 } },
  comercio: { size: 1.02, of: { tienda: 4, comerciante: 4, vivienda: 2, casona: 1 } },
  noble: { size: 1.08, of: { comerciante: 4, casona: 4, torre: 0.5, tienda: 0.6 } },
};
const TINTS = ['#ffffff', '#e6d8d2', '#cfc3c4', '#f2dfcd', '#b9adae', '#dcc6ba'];

/** Los edificios que se ven desde lejos: [pieza, x, y, escala, giro, nombre, alto del nombre]. */
const LANDMARKS = [
  ['keepNave', 600, 290, 1.12, 0.15, 'Fortaleza Venture', 48],
  ['keepTiers', 780, 330, 1.05, -0.35, 'Fortaleza Lekal', 58],
  ['keepSpire', 545, 540, 1.05, 0.3, 'Fortaleza Erikeller', 80],
  ['religious', 722, 296, 1, 0.1, 'Cantón de la Ortodoxia', 52],
  ['inquisition', 552, 458, 1, 0.2, 'Cantón de la Inquisición', 70],
  ['office', 790, 508, 1, -0.45, 'Cantón de los Recursos', 34],
  ['domed', 396, 436, 1.15, 0.5, 'Cantón de las Finanzas', 45],
  // otras casas nobles, sin nombre
  ['keepSpire', 885, 300, 0.78, 0.6], ['keepTiers', 484, 516, 0.72, -0.2], ['keepNave', 478, 288, 0.7, -0.5], ['office', 340, 330, 0.75, 1.2], ['domed', 838, 590, 0.6, 0],
];
const FOUNDRIES = [[832, 470], [874, 482], [910, 462], [846, 528], [892, 540], [856, 384], [902, 392], [690, 208], [742, 236]];

/** Distancia de un punto a una polilínea. */
function distToLine(x, y, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
    best = Math.min(best, Math.hypot(x - (ax + t * (bx - ax)), y - (ay + t * (by - ay))));
  }
  return best;
}

/** Dónde se cortan dos tramos, o null. */
function cross([a, b], [c, d]) {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], k = rx * sy - ry * sx;
  if (!k) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / k;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + rx * t, a[1] + ry * t] : null;
}

/** Una cinta a lo largo de una línea. `off` la corre hacia un costado; `h` le da altura (muelles). */
function ribbon(THREE, pts, width, y, off = 0, h = 0) {
  const pos = [], idx = [], uv = [];
  let run = 0;
  const lanes = h ? [[-1, y], [-1, y + h], [1, y + h], [1, y]] : [[-1, y], [1, y]];
  const n = lanes.length;
  pts.forEach(([x, z], i) => {
    const [px, pz] = pts[Math.max(0, i - 1)], [nx, nz] = pts[Math.min(pts.length - 1, i + 1)];
    const dx = nx - px, dz = nz - pz, len = Math.hypot(dx, dz) || 1;
    if (i) run += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
    for (const [k, yy] of lanes) {
      const o = off + (k * width) / 2;
      pos.push(x + (dz / len) * o, yy, z - (dx / len) * o);
      uv.push(run, o + (h ? yy : 0));
    }
    if (i) for (let j = 0; j < n - 1; j++) {
      const a = (i - 1) * n + j, b = i * n + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const flat = geo.toNonIndexed(); // los cantos quedan marcados
  flat.computeVertexNormals();
  return flat;
}

export function build(THREE) {
  const root = new THREE.Group();
  const air = atmosphere(THREE, { unit: 1, height: 1.35, density: 0.62 });
  const G = gothic(THREE, air), { mats } = G;
  skyAndSun(THREE, root, { dir: [0.62, -0.78], light: [0.97, -0.12], span: 52, target: [0, 0, -1] });

  const lam = (o, ash) => air.dress(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...o }), { ash });
  const lay = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  /* ---------- el suelo, el río y las calles ---------- */

  const plain = new THREE.PlaneGeometry(4800, 4800).rotateX(-Math.PI / 2);
  plain.attributes.uv.array.forEach((v, i, a) => (a[i] = v * 4800));
  lay(plain, lam({ map: scaled(earth(THREE, 'lu-llano', '#5d5050', '#94857e'), 26) }, 0.35)).position.y = -0.05;
  // lomas de ceniza alrededor, que dejan pasar el río
  ashHills(THREE, root, air, { valley: (x, z) => Math.abs(x - 6 - z * 0.33) - 5 });

  // plantaciones cubiertas de ceniza: fajas de cultivo alrededor de la ciudad
  const rf = rng('lu-campos');
  const strips = [];
  const farms = [];
  for (let i = 0; i < 900 && farms.length < 170; i++) {
    const a = rf() * Math.PI * 2, d = 1.2 + rf() * 0.75, x = Math.cos(a) * 47 * d, z = Math.sin(a) * 33 * d, turn = Math.floor(rf() * 4) * 0.4 + a * 0.2;
    if (Math.abs(x - 6 - z * 0.33) < 9) continue; // el río
    if (farms.some(([p, q]) => Math.hypot(p - x, q - z) < 5.4)) continue;
    farms.push([x, z]);
    const n = 4 + Math.floor(rf() * 4), w = 0.45 + rf() * 0.3, len = 2.6 + rf() * 2.2;
    for (let k = 0; k < n; k++) strips.push({ x: x + Math.cos(turn) * (k - n / 2) * w, y: 0, z: z - Math.sin(turn) * (k - n / 2) * w, ry: turn, s: [w * 0.9, 1, len], tint: new THREE.Color(['#6a4e48', '#8c7468', '#574246', '#a38a7a', '#75605a'][Math.floor(rf() * 5)]) });
  }
  const strip = new G.Pieza().add('campo', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  mats.campo = lam({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, 0.3);
  const fields = strip.instances(mats, strips);
  fields.traverse((o) => (o.castShadow = false));
  fields.position.y = -0.03;
  root.add(fields);

  const wallPts = roughen(WALL, { seed: 'luth-muro-3d', depth: 1, amount: 0.04, closed: true }).map(P);
  const inner = new THREE.ShapeGeometry(new THREE.Shape(wallPts.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2);
  lay(inner, lam({ map: scaled(earth(THREE, 'lu-barro', '#4c4246', '#7d6e6c'), 7) }, 0.2));

  const riverPts = roughen(RIVER, { seed: 'channerel-3d', depth: 3, amount: 0.04, closed: false }).map(P);
  lay(ribbon(THREE, riverPts, 2.4, 0.03), mats.agua);
  const quay = lam({ map: mats.claro.map }, 0.6);
  const town = riverPts.filter(([x, z]) => inside(x * 10 + 500, z * 10 + 320));
  for (const k of [-1, 1]) lay(ribbon(THREE, town, 0.26, 0, k * 1.32, 0.24), quay);

  const avenues = [...AVENUES.map((a) => ls(a)), ls([[470, 220], [530, 243], [600, 243], [660, 250]])].map((a) => a.map(P));
  const cobble = lam({ map: scaled(flagstones(THREE, '#756a69', 'lu-adoquin', 9), 1.5) }, 0.15);
  for (const a of avenues) lay(ribbon(THREE, a, 0.95, 0.045), cobble);

  /* ---------- lo que ocupa lugar ---------- */

  const taken = []; // [x, z, radio]
  const free = (x, z, pad = 0.45) => {
    const X = x * 10 + 500, Y = z * 10 + 320;
    if (!inside(X, Y) || nearRiver(X, Y)) return false;
    if (Math.hypot((x - PALACE[0]) / (HILL.rx * KS * 1.13 + pad), (z - PALACE[1]) / (HILL.rz * KS * 1.13 + pad)) < 1) return false;
    if (taken.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + pad)) return false;
    return !avenues.some((a) => distToLine(x, z, a) < pad + 0.42);
  };
  const put = (piece, list) => root.add(piece.instances(mats, list));
  const fixed = new G.Pieza(); // los edificios sueltos, todos juntos: una malla por material
  const solid = (piece, x, z, s, ry) => fixed.absorb(piece, x, 0, z, ry, s);

  const names = [];
  for (const [kind, px, py, s, ry, name, h] of LANDMARKS) {
    const [x, z] = at(px, py), size = { keepNave: 27, keepTiers: 24, keepSpire: 19, religious: 20, inquisition: 14, office: 21, domed: 17 }[kind];
    solid(G[kind](), x, z, s * C, ry);
    taken.push([x, z, size * s * C]);
    const w = size * s * C;
    G.shade(root, x, 0, z, w, kind.startsWith('keep') ? w * 1.5 : w, w);
    if (name) names.push({ at: [x, h * s * C + 0.8, z], text: name, kind: 'small' });
  }

  // la Plaza de la Fuente
  const [fx, fz] = P(FOUNTAIN);
  lay(new THREE.CircleGeometry(2.1, 40).rotateX(-Math.PI / 2).translate(fx, 0.06, fz), air.dress(new THREE.MeshLambertMaterial({ map: scaled(flagstones(THREE, '#84787a', 'lu-plaza', 8), 0.3) }), { ash: 0.15 }));
  solid(G.fountain(), fx, fz, C, 0.3);
  taken.push([fx, fz, 2.1]);

  // las fundiciones, con humo en cada chimenea
  const works = FOUNDRIES.map(([x, y], i) => ({ at: at(x, y), ry: ((i * 0.37) % 0.6) - 0.3 }));
  const plumes = [];
  put(G.foundry(), works.map(({ at: [x, z], ry }) => {
    taken.push([x, z, 1.5]);
    for (const [cx, cz, h] of G.STACKS) plumes.push([x + (cx * Math.cos(ry) + (cz - 1) * Math.sin(ry)) * C, (h + 9.4) * C, z + (-cx * Math.sin(ry) + (cz - 1) * Math.cos(ry)) * C, 1]);
    return { x, z, ry, s: C };
  }));

  /* ---------- los puentes y los depósitos del río ---------- */

  const spans = [];
  for (const a of avenues) for (let i = 0; i < a.length - 1; i++) for (let j = 0; j < riverPts.length - 1; j++) {
    const c = cross([a[i], a[i + 1]], [riverPts[j], riverPts[j + 1]]);
    if (c && !spans.some((s) => Math.hypot(s.x - c[0], s.z - c[1]) < 3)) spans.push({ x: c[0], z: c[1], ry: -Math.atan2(a[i + 1][1] - a[i][1], a[i + 1][0] - a[i][0]), s: C });
  }
  put(G.bridge(38, 9), spans);

  const docks = [];
  for (let i = 3; i < riverPts.length - 3; i++) for (const k of [-1, 1]) {
    const [x, z] = riverPts[i], [nx, nz] = riverPts[i + 1], len = Math.hypot(nx - x, nz - z);
    const ox = ((nz - z) / len) * k, oz = (-(nx - x) / len) * k;
    const cx = x + ox * 2.35, cz = z + oz * 2.35;
    if (!inside(cx * 10 + 500, cz * 10 + 320) || !inside(x * 10 + 500, z * 10 + 320 + 25)) continue;
    if (docks.some((d) => Math.hypot(d.x - cx, d.z - cz) < 3.1) || spans.some((s) => Math.hypot(s.x - cx, s.z - cz) < 3.4)) continue;
    if (Math.hypot((cx - PALACE[0]) / 9, (cz - PALACE[1]) / 6.6) < 1 || taken.some(([a, b, r]) => Math.hypot(cx - a, cz - b) < r + 1.1)) continue;
    docks.push({ x: cx, z: cz, ry: Math.atan2(-ox, -oz), s: C });
  }
  for (const d of docks) taken.push([d.x, d.z, 1.15]);
  put(G.warehouse(), docks);

  /* ---------- la muralla ---------- */

  const seg = (i) => [wallPts[i], wallPts[(i + 1) % wallPts.length]];
  const gates = GATES.map(([name, gx, gy]) => {
    const [x, z] = at(gx, gy);
    let best = null;
    wallPts.forEach((_, i) => {
      const [[ax, az], [bx, bz]] = seg(i);
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
      const c = [ax + t * (bx - ax), az + t * (bz - az)], d = Math.hypot(c[0] - x, c[1] - z);
      if (!best || d < best.d) best = { d, x: c[0], z: c[1], ry: -Math.atan2(bz - az, bx - ax) };
    });
    return { name, ...best, s: C };
  });
  put(G.gate(), gates);
  for (const g of gates) taken.push([g.x, g.z, 2.2]);
  const RUN = 30;
  const runs = [];
  wallPts.forEach((_, i) => {
    const [[ax, az], [bx, bz]] = seg(i), len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
    const add = (from, to) => to - from > 0.05 && runs.push({ x: ax + (ux * (from + to)) / 2, z: az + (uz * (from + to)) / 2, ry: -Math.atan2(uz, ux), s: [(to - from) / RUN, C, C] });
    // el muro se corta en cada puerta, para que el arco quede abierto
    let from = -0.1;
    const holes = gates.map((g) => [(g.x - ax) * ux + (g.z - az) * uz, Math.abs((g.x - ax) * uz - (g.z - az) * ux)]).filter(([u, off]) => off < 0.8 && u > -1 && u < len + 1).sort((p, q) => p[0] - q[0]);
    for (const [u] of holes) {
      add(from, u - 1);
      from = u + 1;
    }
    add(from, len + 0.1);
  });
  put(G.wallRun(RUN), runs);
  put(G.wallTower(), wallPts.filter(([x, z], i) => i % 2 === 0 && gates.every((g) => Math.hypot(g.x - x, g.z - z) > 2.6)).map(([x, z], i) => ({ x, z, s: C, ry: i })));

  /* ---------- las casas: manzanas de dos hileras, giradas según el barrio ---------- */

  const r = rng('lu-casas-3d');
  const lists = Object.fromEntries(Object.keys(G.homes).map((k) => [k, []]));
  const picks = Object.fromEntries(Object.entries(MIX).map(([k, { of }]) => [k, Object.entries(of).flatMap(([h, n]) => Array(Math.round(n * 10)).fill(h))]));
  const grid = new Map(), cell = (v) => Math.round(v / 0.8);
  const clear = (x, z) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [p, q] of grid.get(`${cell(x) + a},${cell(z) + b}`) ?? []) if (Math.hypot(p - x, q - z) < 0.74) return false;
    return true;
  };
  const smokes = [];
  for (const q of QUARTERS) {
    const { size, of: _ } = MIX[q.kind], cos = Math.cos(q.turn), sin = Math.sin(q.turn);
    const stepU = 0.9 * size, back = 0.82 * size, period = back * 2 + (q.kind === 'skaa' ? 0.5 : 0.72);
    for (let row = -14; row <= 14; row++) for (const side of [0, 1]) for (let i = -30; i <= 30; i++) {
      if ((i + 300 + row) % 9 === 0) continue; // callejones
      const u = i * stepU + (r() - 0.5) * 0.08, v = row * period + side * back + (r() - 0.5) * 0.06;
      const x = q.at[0] + u * cos + v * sin, z = q.at[1] - u * sin + v * cos;
      let near = null, best = Infinity;
      for (const o of QUARTERS) {
        const d = Math.hypot(o.at[0] - x, o.at[1] - z);
        if (d < best) [best, near] = [d, o];
      }
      if (near !== q || !free(x, z) || !clear(x, z) || (LITE && r() < 0.25)) continue;
      const list = picks[q.kind], kind = list[Math.floor(r() * list.length)];
      const s = size * C * (0.9 + r() * 0.2);
      lists[kind].push({ x, z, ry: q.turn + (side ? 0 : Math.PI) + (r() - 0.5) * 0.12, s: [s, s * (0.88 + r() * 0.34), s], tint: new THREE.Color(TINTS[Math.floor(r() * TINTS.length)]) });
      const key = `${cell(x)},${cell(z)}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push([x, z]);
      if (r() < 0.014) smokes.push([x, 1.4, z, 0.42]);
    }
  }
  // afuera, granjas sueltas entre los campos
  for (let i = 0; i < 130; i++) {
    const a = r() * Math.PI * 2, d = 1.12 + r() * 0.8, x = Math.cos(a) * 47 * d, z = Math.sin(a) * 31 * d;
    if (inside(x * 10 + 500, z * 10 + 320) || wallPts.some(([p, q]) => Math.hypot(p - x, q - z) < 2)) continue;
    lists[r() < 0.6 ? 'pobre' : 'choza'].push({ x, z, ry: r() * 6, s: C, tint: new THREE.Color(TINTS[4]) });
  }
  for (const [k, list] of Object.entries(lists)) put(G.homes[k](), list);

  /* ---------- faroles, con su halo en la bruma ---------- */

  const lamps = [];
  for (const a of avenues) {
    let carry = 0.8, side = 1;
    for (let i = 0; i < a.length - 1; i++) {
      const [ax, az] = a[i], [bx, bz] = a[i + 1], len = Math.hypot(bx - ax, bz - az);
      for (; carry < len; carry += 1.7) {
        side = -side;
        const ux = (bx - ax) / len, uz = (bz - az) / len;
        const x = ax + ux * carry - uz * 0.56 * side, z = az + uz * carry + ux * 0.56 * side;
        if (Math.hypot((x - PALACE[0]) / 7.6, (z - PALACE[1]) / 5.3) < 1 || nearRiver(x * 10 + 500, z * 10 + 320) || lamps.some((l) => Math.hypot(l.x - x, l.z - z) < 0.9)) continue;
        lamps.push({ x, z, ry: Math.atan2(-uz, ux) + (side > 0 ? 1 : -1) * (Math.PI / 2), s: C * 1.15 });
      }
      carry -= len;
    }
  }
  put(G.lamp(), lamps);
  const halo = canvasTexture(THREE, 64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,190,110,0.9)');
    gr.addColorStop(0.25, 'rgba(255,150,70,0.35)');
    gr.addColorStop(1, 'rgba(255,120,50,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  });
  const glow = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap((l) => [l.x, 0.62, l.z]), 3)),
    new THREE.PointsMaterial({ map: halo, size: 1.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.75, fog: false }),
  );
  root.add(glow);

  /* ---------- Kredik Shaw y los montes de ceniza en el horizonte ---------- */

  solid(G.palace(), PALACE[0], PALACE[1], KS, 0);
  G.palaceShades(root, PALACE[0], PALACE[1], KS);

  // se pierden en la bruma hacia el pie
  const mount = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const foot = new THREE.Color(LOOK.fog), peak = new THREE.Color('#9a4e44');
  for (const [x, z, w, h] of [[-560, -1700, 420, 130], [330, -1850, 460, 165], [1700, 420, 460, 150], [-1700, 500, 520, 160]]) {
    const prof = [[w, 0], [w * 0.6, h * 0.2], [w * 0.32, h * 0.52], [w * 0.13, h * 0.93], [w * 0.09, h]].map(([a, b]) => new THREE.Vector2(a, b));
    const geo = new THREE.LatheGeometry(prof, 40), ys = geo.attributes.position;
    geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: ys.count }, (_, i) => foot.clone().lerp(peak, Math.min(1, (ys.getY(i) / h) * 1.3)).toArray()).flat(), 3));
    const m = new THREE.Mesh(geo, mount);
    m.position.set(x, -20, z);
    m.renderOrder = -0.5;
    root.add(m);
    plumes.push([x, h - 24, z, 62]);
  }

  const ash = ashfall(THREE, root, { count: 16000, size: 0.24 });
  const fumes = smoke(THREE, root, [...plumes, ...smokes]);

  const label = (x, y, h) => { const [a, b] = at(x, y); return [a, h, b]; };
  const labels = [
    { at: [-8, 13.5, -14], text: 'Luthadel', sub: 'Capital del Imperio Final', kind: 'title' },
    { at: [PALACE[0] - 1, 17.6, PALACE[1] - 1.7], text: 'Kredik Shaw', place: 'kredik-shaw', tip: 'El palacio del Lord Legislador, la colina de las mil agujas.' },
    ...names,
    { at: [fx, 2.6, fz], text: 'Plaza de la Fuente', kind: 'small' },
    { at: label(700, 640, 0.6), text: 'Río Channerel', kind: 'note' },
    ...gates.map(({ name, x, z }) => ({ at: [x, 6.4, z], text: name, kind: 'note' })),
    { at: label(150, 210, 2), text: 'Madrigueras de Ceniza', sub: 'barrio skaa', kind: 'note' },
    { at: label(225, 300, 2), text: 'Los Retorcidos', kind: 'note' },
    { at: label(380, 585, 2), text: 'Distrito Comercial', kind: 'note' },
    { at: label(870, 490, 4.6), text: 'Distrito Industrial', sub: 'las fundiciones', kind: 'note' },
  ];

  let t = 40;
  root.add(fixed.group(mats, { occludes: false }));
  fuse(THREE, root);

  return {
    root,
    target: new THREE.Vector3(8, 6.6, 1),
    radius: 20,
    view: [-0.62, 0.27, 1],
    maxPolar: 1.45,
    stillShadows: true,
    toneMapping: THREE.NeutralToneMapping,
    exposure: LOOK.exposure,
    fog: new THREE.Fog(LOOK.fog, 95, 420),
    labels,
    update(dt) {
      t += dt;
      air.time.value = t;
      ash(t);
      fumes(t);
    },
  };
}
