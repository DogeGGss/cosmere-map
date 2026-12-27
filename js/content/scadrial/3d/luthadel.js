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
import { earth, flagstones, scaled, fuse, quilt } from '../../../art/piezas3d.js';
import { L, ls, WALL, RIVER, KREDIK, FOUNTAIN, GATES, AVENUES, inside, nearRiver } from '../luthadel.js';
import { HILL } from '../kredik-layout.js';
import { gothic } from './gotico.js';
import { nearby, laneMaterial, fadeEnds, streetLife } from './luthadel-calles.js';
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
  skaa: { size: 0.9, of: { pobre: 5, choza: 2, vivienda: 3, angosta: 1.6 } },
  mixto: { size: 1, of: { pobre: 3.4, vivienda: 3, angosta: 1.8, comerciante: 2, tienda: 1.4 } },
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
  skyAndSun(THREE, root, { dir: [0.62, -0.78], light: [0.97, -0.12], span: 52, target: [0, 0, -1], air });

  const lam = (o, ash) => air.dress(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...o }), { ash });
  const lay = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  /* ---------- el suelo, el río y las calles ---------- */

  // en triángulos chicos: en uno enorme, lo pintado salta
  const plain = quilt(THREE, new THREE.PlaneGeometry(4800, 4800).rotateX(-Math.PI / 2), (x, z) => Math.max(12, Math.hypot(x, z) * 0.35));
  lay(plain, lam({ color: '#857b7f', map: scaled(earth(THREE, 'lu-llano', '#5d5050', '#94857e'), 26) }, 0.35)).position.y = -0.07;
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
    for (let k = 0; k < n; k++) strips.push({ x: x + Math.cos(turn) * (k - n / 2) * w, y: (farms.length % 4) * 0.008, z: z - Math.sin(turn) * (k - n / 2) * w, ry: turn, s: [w * 0.9, 1, len], tint: new THREE.Color(['#4a3631', '#5c4a41', '#3a2c2f', '#675448', '#4b3d3a'][Math.floor(rf() * 5)]) });
  }
  const strip = new G.Pieza().add('campo', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  mats.campo = lam({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, 0.3);
  const fields = strip.instances(mats, strips);
  fields.traverse((o) => (o.castShadow = false));
  fields.position.y = -0.03;
  root.add(fields);

  const wallPts = roughen(WALL, { seed: 'luth-muro-3d', depth: 1, amount: 0.04, closed: true }).map(P);
  const inner = new THREE.ShapeGeometry(new THREE.Shape(wallPts.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2);
  lay(quilt(THREE, inner, () => 6), lam({ map: scaled(earth(THREE, 'lu-barro', '#4c4246', '#7d6e6c'), 7) }, 0.2));

  const riverPts = roughen(RIVER, { seed: 'channerel-3d', depth: 3, amount: 0.04, closed: false }).map(P);
  lay(ribbon(THREE, riverPts, 2.4, 0.03), mats.agua);
  const quay = lam({ map: mats.claro.map }, 0.6);
  const town = riverPts.filter(([x, z]) => inside(x * 10 + 500, z * 10 + 320));
  for (const k of [-1, 1]) lay(ribbon(THREE, town, 0.26, 0, k * 1.32, 0.24), quay);

  const avenues = [...AVENUES.map((a) => ls(a)), ls([[470, 220], [530, 243], [600, 243], [660, 250]])].map((a) => a.map(P));
  const cobble = lam({ map: scaled(flagstones(THREE, '#756a69', 'lu-adoquin', 9), 1.5) }, 0.15);
  /** Los tramos de una línea que cumplen `ok`, en pasos de `step`; `off` la corre hacia un costado. */
  const pieces = (a, step, ok, off = 0) => {
    const runs = [[]];
    for (let i = 0; i < a.length - 1; i++) {
      const [ax, az] = a[i], [bx, bz] = a[i + 1], len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / step);
      for (let k = 0; k < n + (i === a.length - 2 ? 1 : 0); k++) {
        const c = [ax + ((bx - ax) * k) / n + ((bz - az) / len) * off, az + ((bz - az) * k) / n - ((bx - ax) / len) * off];
        if (ok(...c)) runs.at(-1).push(c);
        else if (runs.at(-1).length) runs.push([]);
      }
    }
    return runs.filter((run) => run.length > 1);
  };
  const [fx, fz] = P(FOUNTAIN);
  const atPalace = (x, z, pad = 0) => Math.hypot((x - PALACE[0]) / (HILL.rx * KS * 1.13 + pad), (z - PALACE[1]) / (HILL.rz * KS * 1.13 + pad)) < 1;
  // Donde dos calles se cruzan dibujan lo mismo: las lajas van según su lugar en
  // el mundo. En el río se cortan: de una orilla a la otra se pasa por el puente.
  const rut = laneMaterial(THREE, air, 'huellas', 0.86, 4.2);
  const rides = []; // por dónde andan los carruajes y la gente de las avenidas
  for (const a of avenues) {
    for (const line of pieces(a, 0.4, (x, z) => distToLine(x, z, riverPts) > 1.45)) {
      const geo = ribbon(THREE, line, 0.95, 0.05), { position: p, uv } = geo.attributes;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i));
      lay(geo, cobble);
      lay(fadeEnds(THREE, ribbon(THREE, line, 0.86, 0.068)), rut);
      rides.push(...pieces(line, 0.4, (x, z) => !atPalace(x, z, 0.3) && Math.hypot(x - fx, z - fz) > 1));
    }
    // el cordón y la vereda, que se abren en cada cruce
    const others = avenues.filter((b) => b !== a);
    for (const k of [-1, 1]) for (const line of pieces(a, 0.2, (x, z) => distToLine(x, z, riverPts) > 1.5 && Math.hypot(x - fx, z - fz) > 2.25 && !atPalace(x, z, 0.2) && others.every((b) => distToLine(x, z, b) > 0.6), k * 0.56)) lay(ribbon(THREE, line, 0.2, 0.03, 0, 0.05), quay);
  }

  /* ---------- lo que ocupa lugar ---------- */

  const taken = []; // [x, z, radio]
  const free = (x, z, pad = 0.45) => {
    const X = x * 10 + 500, Y = z * 10 + 320;
    if (!inside(X, Y) || nearRiver(X, Y)) return false;
    if (atPalace(x, z, pad)) return false;
    if (taken.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + pad)) return false;
    return !avenues.some((a) => distToLine(x, z, a) < pad + 0.42);
  };
  const put = (piece, list) => root.add(piece.instances(mats, list));
  const fixed = new G.Pieza(); // los edificios sueltos, todos juntos: una malla por material
  const solid = (piece, x, z, s, ry, y = 0) => fixed.absorb(piece, x, y, z, ry, s);

  const names = [], tall = [[...PALACE, HILL.rx * KS * 1.13, 85 * KS]]; // [x, z, radio, alto]
  for (const [kind, px, py, s, ry, name, h] of LANDMARKS) {
    const [x, z] = at(px, py), size = { keepNave: 27, keepTiers: 24, keepSpire: 19, religious: 20, inquisition: 14, office: 21, domed: 17 }[kind];
    solid(G[kind](), x, z, s * C, ry);
    taken.push([x, z, size * s * C]);
    const w = size * s * C;
    tall.push([x, z, w * 1.1, { keepNave: 50, keepTiers: 60, keepSpire: 82, religious: 54, inquisition: 72, office: 40, domed: 48 }[kind] * s * C]);
    G.shade(root, x, 0, z, w, kind.startsWith('keep') ? w * 1.5 : w, w);
    if (name) names.push({ at: [x, h * s * C + 0.8, z], text: name, kind: 'small' });
  }

  // la Plaza de la Fuente
  lay(new THREE.CircleGeometry(2.1, 40).rotateX(-Math.PI / 2).translate(fx, 0.075, fz), air.dress(new THREE.MeshLambertMaterial({ map: scaled(flagstones(THREE, '#84787a', 'lu-plaza', 8), 0.3) }), { ash: 0.15 }));
  solid(G.fountain(), fx, fz, C, 0.3, 0.05);
  taken.push([fx, fz, 2.1]);
  // y el mercado skaa, en un claro de barro
  const market = [...at(431, 666), 1.5];
  taken.push(market);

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
  // la vuelta entera, cortada en cada puerta para que el arco quede abierto
  const runs = [[]];
  wallPts.forEach((_, i) => {
    const [[ax, az], [bx, bz]] = seg(i), len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
    const on = (u) => [ax + ux * u, az + uz * u];
    const holes = gates.map((g) => [(g.x - ax) * ux + (g.z - az) * uz, Math.abs((g.x - ax) * uz - (g.z - az) * ux)]).filter(([u, off]) => off < 0.8 && u > -1 && u < len + 1).sort((p, q) => p[0] - q[0]);
    if (!holes.some(([u]) => u < 1)) runs.at(-1).push([ax, az]);
    for (const [u] of holes) {
      if (u - 1 > 0) runs.at(-1).push(on(u - 1));
      runs.push([]);
      if (u + 1 < len) runs.at(-1).push(on(u + 1));
    }
  });
  runs[0].unshift(...runs.pop()); // la vuelta se cierra
  for (const run of runs) {
    const line = run.filter(([x, z], i) => !i || Math.hypot(x - run[i - 1][0], z - run[i - 1][1]) > 0.05);
    if (line.length > 1) solid(G.wallLine(line.map(([x, z]) => [x / C, z / C])), 0, 0, C, 0);
  }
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
      const u = i * stepU + (r() - 0.5) * 0.08, v = row * period + side * back + (r() - 0.5) * 0.03 + (i % 2 ? 0.035 : -0.035); // una sí y una no, más adelante: los frentes no quedan en el mismo plano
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
  const near = nearby(THREE, root), reach = LITE ? 0.7 : 1;
  for (const [k, list] of Object.entries(lists)) {
    // de adelante para atrás, vistas desde donde arranca la cámara: así casi no se pinta lo que otra casa tapa
    list.sort((a, b) => b.z - b.x * 0.62 - (a.z - a.x * 0.62));
    put(G.homes[k](), list);
    near.add(G.trims[k](), mats, list, { radius: 15 * reach });
  }

  /* ---------- las calles de barrio, entre manzana y manzana ---------- */

  const houseNear = (x, z, d) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [p, q] of grid.get(`${cell(x) + a},${cell(z) + b}`) ?? []) if (Math.hypot(p - x, q - z) < d) return true;
    return false;
  };
  const lanes = [], floor = { barro: laneMaterial(THREE, air, 'barro', 0.62, 3.4), piedra: laneMaterial(THREE, air, 'piedra', 0.62, 3.4) };
  for (const q of QUARTERS) {
    const { size } = MIX[q.kind], cos = Math.cos(q.turn), sin = Math.sin(q.turn), back = 0.82 * size, period = back * 2 + (q.kind === 'skaa' ? 0.5 : 0.72);
    for (let row = -14; row <= 14; row++) {
      const v = row * period + back + (period - back) / 2, on = (u) => [q.at[0] + u * cos + v * sin, q.at[1] - u * sin + v * cos];
      const good = (x, z) => {
        const X = x * 10 + 500, Z = z * 10 + 320, own = Math.hypot(q.at[0] - x, q.at[1] - z);
        return inside(X, Z) && wallPts.every(([a, b]) => Math.hypot(a - x, b - z) > 0.8) && !nearRiver(X, Z) && !atPalace(x, z, 0.4) && !houseNear(x, z, 0.44)
          && houseNear(x, z, 0.95) && taken.every(([a, b, w]) => Math.hypot(a - x, b - z) > w + 0.1) && QUARTERS.every((o) => o === q || Math.hypot(o.at[0] - x, o.at[1] - z) > own + 0.35);
      };
      for (const line of pieces([on(-27), on(27)], 0.3, good)) {
        if (line.length < 5) continue;
        lay(fadeEnds(THREE, ribbon(THREE, line, 0.62, 0.026)), floor[q.kind === 'skaa' ? 'barro' : 'piedra']);
        lanes.push({ line, kind: q.kind });
      }
    }
  }

  /* ---------- la gente y las cosas de la calle ---------- */

  const life = streetLife(THREE, air, G), rs = rng('lu-gente');
  const pickOf = (list) => list[Math.floor(rs() * list.length)];
  const color = Object.fromEntries(Object.entries({
    skaa: ['#5d5250', '#6b5a4c', '#4a4448', '#75675d', '#54443c', '#625f63'], noble: ['#3a2c44', '#5a2329', '#28343f', '#4a3a28', '#6a4a52', '#2e2a30'], gris: ['#8d8a90'], guardia: ['#5a2a26'],
    lona: ['#7a2c2a', '#8b7a66', '#5d4a3e', '#76695f'], pelo: ['#4a3324', '#2f2523', '#6a5140', '#5c5654'], ceniza: ['#ffffff', '#d2c8c8', '#b2a9ab'],
  }).map(([k, list]) => [k, list.map((c) => new THREE.Color(c))]));
  /** Una línea medida, para recorrerla. */
  const track = (line) => {
    const run = [0];
    for (let i = 1; i < line.length; i++) run.push(run[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    return { line, run, len: run.at(-1) };
  };
  const along = ({ line, run }, u, off, o) => {
    let i = 1;
    while (i < run.length - 1 && run[i] < u) i++;
    const [ax, az] = line[i - 1], [bx, bz] = line[i], len = run[i] - run[i - 1] || 1, k = (u - run[i - 1]) / len, dx = (bx - ax) / len, dz = (bz - az) / len;
    o.x = ax + (bx - ax) * k + dz * off;
    o.z = az + (bz - az) * k - dx * off;
    return Math.atan2(dx, dz);
  };
  /** Van y vuelven por su calle, siempre por su mano. */
  const stroll = (o, t) => {
    const span = o.path.len - o.end * 2, w = (o.from + t * o.speed) % (span * 2), back = w > span;
    // la vuelta se da en la punta, girando sobre sí mismos
    const turn = Math.min(1, Math.min(w > span ? w - span : w, 9) / o.end);
    o.ry = along(o.path, o.end + (back ? span * 2 - w : w), o.off * (back ? -1 : 1) * (2 * turn - 1), o) + (back ? Math.PI : 0) + (1 - turn) * Math.PI;
    if (o.step) o.y = o.y0 + Math.abs(Math.sin(t * 7 + o.from * 9)) * 0.004;
  };
  const crowd = {}, stuff = {};
  const into = (set, kind, o) => (set[kind] ??= []).push(o);
  const walker = (path, kind, tint, off, y0 = 0.03) => into(crowd, kind, { path, from: rs() * path.len * 2, end: 0.12, off, speed: 0.05 + rs() * 0.05, step: true, y0, y: y0, x: path.line[0][0], z: path.line[0][1], s: C * (0.95 + rs() * 0.15), tint: pickOf(color[tint]) });
  const heap = (x, z, k = 1) => into(stuff, 'ceniza', { x, z, y: 0.02, ry: rs() * 6, s: [C * k * (0.7 + rs() * 0.7), C * k * (0.7 + rs() * 0.6), C * k * (0.6 + rs() * 0.5)], tint: pickOf(color.ceniza) });
  for (const { line, kind } of lanes) {
    const path = track(line), poor = kind === 'skaa' || (kind === 'mixto' && rs() < 0.6);
    for (let i = 0; i < path.len * (LITE ? 0.2 : 0.42); i++) {
      const who = poor ? pickOf(['obrero', 'obrero', 'mujer', 'mujer', 'carga']) : pickOf(['noble', 'dama', 'noble', 'obrero', 'mujer', 'obligador']);
      walker(path, who, who === 'obligador' ? 'gris' : who === 'noble' || who === 'dama' ? 'noble' : 'skaa', 0.05 + rs() * 0.07);
    }
    for (let u = 0.3; u < path.len; u += 0.42 + rs() * 0.5) {
      const o = {}, side = rs() < 0.5 ? 1 : -1, dir = along(path, u, side * 0.235, o), wall = dir - (side * Math.PI) / 2, k = rs();
      if (houseNear(o.x, o.z, 0.3)) continue;
      if (k < 0.66) {
        heap(o.x, o.z, 0.9);
        if (k < 0.05) into(crowd, 'barrendero', { x: o.x - Math.sin(wall + Math.PI) * -0.1, z: o.z - Math.cos(wall + Math.PI) * -0.1, y: 0.03, s: C, base: wall + Math.PI, from: rs() * 9, tint: pickOf(color.skaa) });
      } else into(stuff, k < 0.76 ? 'barriles' : k < 0.86 ? 'cajas' : k < 0.95 ? 'carro' : 'bomba', { x: o.x, z: o.z, y: 0.02, ry: k > 0.86 && k < 0.95 ? dir : wall, s: C * 0.9 });
    }
    if (poor) for (let u = 0.6 + rs(); u < path.len - 0.4; u += 1.6 + rs() * 2.4) {
      const o = {};
      const dir = along(path, u, 0, o);
      into(stuff, 'soga', { ...o, ry: dir + Math.PI / 2, s: C, tint: pickOf(color.lona) });
    }
  }
  for (const line of rides) {
    const path = track(line);
    if (path.len < 3) continue;
    for (let i = 0; i < path.len * (LITE ? 0.35 : 0.8); i++) {
      const who = pickOf(['obrero', 'obrero', 'mujer', 'noble', 'dama', 'carga', 'obligador']);
      walker(path, who, who === 'obligador' ? 'gris' : who === 'noble' || who === 'dama' ? 'noble' : 'skaa', 0.31 + rs() * 0.1, 0.06);
    }
    for (let i = 0; i < Math.max(1, path.len / 6); i++) into(crowd, rs() < 0.55 ? 'carruaje' : 'carreta', { path, from: rs() * path.len * 2, end: 0.4, off: 0.15, speed: 0.16 + rs() * 0.06, y: 0.055, x: line[0][0], z: line[0][1], s: C, tint: pickOf(color.noble) });
    for (let u = 0.4; u < path.len; u += 0.5 + rs() * 0.7) {
      const o = {};
      along(path, u, (rs() < 0.5 ? 1 : -1) * 0.44, o);
      heap(o.x, o.z, 0.6);
    }
  }
  // el mercado: los puestos en ronda, y otros pocos en la Plaza de la Fuente
  const roadside = (x, z, d) => avenues.some((a) => distToLine(x, z, a) < d);
  for (const [cx, cz, rad, n, y] of [[market[0], market[1], 1.25, 13, 0], [market[0], market[1], 0.62, 6, 0], [fx, fz, 1.7, 16, 0.078]]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.2, x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
      if (!roadside(x, z, 0.75)) into(stuff, 'puesto', { x, z, y, ry: Math.atan2(cx - x, cz - z) + (rad < 1 ? Math.PI : 0), s: C, tint: pickOf(color.lona) });
    }
    const ring = track(Array.from({ length: 25 }, (_, i) => [cx + Math.cos((i / 24) * Math.PI * 2) * rad * 0.74, cz + Math.sin((i / 24) * Math.PI * 2) * rad * 0.74]));
    for (let i = 0; i < n * 1.6; i++) walker(ring, pickOf(['obrero', 'mujer', 'mujer', 'carga']), 'skaa', rs() * 0.12, y + 0.004);
  }
  // guardias en las puertas
  for (const g of gates) for (const k of [-1, 1]) for (const f of [-1, 1]) into(crowd, 'guardia', { x: g.x + Math.cos(g.ry) * k * 0.5 + Math.sin(g.ry) * f * 0.9, z: g.z - Math.sin(g.ry) * k * 0.5 + Math.cos(g.ry) * f * 0.9, y: 0.05, ry: g.ry + (f > 0 ? 0 : Math.PI), s: C * 1.05, tint: color.guardia[0] });

  const dye = ['ropa', 'lona', 'pelo', 'monton'];
  const sweep = (o, t) => (o.ry = o.base + Math.sin(t * 2.2 + o.from) * 0.32);
  for (const [k, list] of Object.entries(crowd)) {
    const big = k.startsWith('carr');
    near.add((life.folk[k] ?? life.things[k])(), life.mats, list, { radius: (big ? 46 : 30) * reach, bulk: big ? 0.6 : 0.2, walk: k === 'barrendero' ? sweep : k === 'guardia' ? null : stroll, dye });
  }
  for (const [k, list] of Object.entries(stuff)) near.add(life.things[k](), life.mats, list, { radius: (k === 'puesto' ? 34 : k === 'ceniza' ? 20 : 24) * reach, bulk: 0.7, dye });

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
        if (Math.hypot((x - PALACE[0]) / 7.6, (z - PALACE[1]) / 5.3) < 1 || Math.hypot(x - fx, z - fz) < 1.2 || nearRiver(x * 10 + 500, z * 10 + 320) || lamps.some((l) => Math.hypot(l.x - x, l.z - z) < 0.9)) continue;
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
  // y el charco de luz que dejan sobre las lajas
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.5, 2.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.34, fog: false }), lamps.length);
  lamps.forEach((l, i) => pool.setMatrixAt(i, new THREE.Matrix4().makeTranslation(l.x, 0.085, l.z)));
  root.add(pool);

  /* ---------- Kredik Shaw y los montes de ceniza en el horizonte ---------- */

  solid(G.palace(), PALACE[0], PALACE[1], KS, 0);
  G.palaceShades(root, PALACE[0], PALACE[1], KS);

  // se pierden en la bruma hacia el pie
  const mount = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, fog: false, toneMapped: false });
  const peak = new THREE.Color('#1d1417'), fire = new THREE.Color('#d2481c');
  for (const [x, z, w, h] of [[-560, -1700, 420, 130], [330, -1850, 460, 165], [1700, 420, 460, 150], [-1700, 500, 520, 160]]) {
    const prof = [[w, 0], [w * 0.6, h * 0.2], [w * 0.32, h * 0.52], [w * 0.13, h * 0.93], [w * 0.09, h]].map(([a, b]) => new THREE.Vector2(a, b));
    const geo = new THREE.LatheGeometry(prof, 40), ys = geo.attributes.position;
    geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: ys.count }, (_, i) => {
      const k = ys.getY(i) / h;
      return [...peak.clone().lerp(fire, k > 0.98 ? 0.7 : 0).toArray(), Math.min(0.92, Math.max(0, k - 0.12) * 1.5)];
    }).flat(), 4));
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
    view: [-0.62, 0.19, 1],
    maxPolar: 1.45,
    // de cerca se baja a las calles, sin salir de la muralla ni meterse en el palacio
    streets: {
      min: 6, from: 38, to: 13, y: 0.4, polar: 1.06, start: [fx, fz],
      clamp(p) {
        const k = Math.hypot(p.x / 44, p.z / 30);
        if (k > 1) p.set(p.x / k, p.y, p.z / k);
        const dx = p.x - PALACE[0], dz = p.z - PALACE[1], near = Math.hypot(dx / 10, dz / 8);
        if (near < 1) p.set(PALACE[0] + (near ? dx / near : 0), p.y, PALACE[1] + (near ? dz / near : 8));
      },
    },
    stillShadows: true,
    toneMapping: THREE.LinearToneMapping,
    exposure: LOOK.exposure,
    fog: new THREE.Fog(LOOK.fog, 95, 420),
    labels,
    /** Cuánto lugar libre hay alrededor de la cámara: cuanto más, mejor distingue lo que está casi en el mismo plano. */
    clearance({ x, y, z }) {
      const town = Math.hypot(Math.max(0, Math.abs(x) - 52), Math.max(0, y - 6), Math.max(0, Math.abs(z) - 36));
      return 0.9 * tall.reduce((free, [a, b, w, h]) => Math.min(free, Math.hypot(Math.max(0, Math.hypot(x - a, z - b) - w), Math.max(0, y - h))), Math.min(town, Math.max(0, y - 1.5)));
    },
    update(dt, camera) {
      t += dt;
      if (camera) near.update(camera, t);
      air.time.value = t;
      mats.agua.map.offset.x = -(t * 0.02) % 1; // la corriente
      ash(t);
      fumes(t);
    },
  };
}
