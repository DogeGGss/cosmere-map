/**
 * Azimir en 3D, con la misma planta que el plano (../azimir.js): la cuadrícula
 * de manzanas, las avenidas que se abren en diagonal desde el palacio, las
 * plazas, el Palacio de Bronce en su parque y la cúpula del Gran Mercado sobre
 * la Puerta Juramentada. Las piezas están en azimir-piezas.js.
 *
 * La ciudad es simétrica de este a oeste: se arma la mitad este y se refleja.
 * Lo único que rompe la simetría es el Gran Mercado, que ya estaba antes.
 *
 * Unidades: una unidad = 5 del plano; x crece hacia el este y z hacia el sur.
 */
import { skyDome, LITE } from '../../../views/scene3d.js';
import { rng, makeNoise3, fbm } from '../../../art/random.js';
import { quilt, fuse, earth, scaled, soften } from '../../../art/piezas3d.js';
import { nearby } from '../../scadrial/3d/luthadel-calles.js';
import { PLAN } from '../azimir.js';
import { azimirKit } from './azimir-piezas.js';

const TAU = Math.PI * 2, S = 5;
const { PALACE, PARK, MARKET, STEP, HALF, PLAZAS, ROADS, edge, trim } = PLAN;
const U = ([x, y]) => [(x - 500) / S, (y - 338) / S];
const back = (x, z) => [x * S + 500, z * S + 338];
const rim = (x, z) => edge(...back(x, z)); // menos de 1: adentro de la ciudad

const LOOKS = {
  dia: {
    sky: ['#2f74b5', '#86b9dc', '#dbe2da'], fog: '#d9ddd0', sunColor: '#fff0d6', sun: 3.2, hemi: ['#cfe2f6', '#a08a68', 1.2], exposure: 1.02,
    mirror: { top: '#5f97cc', low: '#f3f2e6', ground: '#8a6a48', sun: '#fffdf2' }, shine: 1.1, windows: 0.12, hall: ['#8a5a2a', '#ffc46a'], hallPower: 0.75,
  },
};
LOOKS.puerta = { ...LOOKS.dia, gate: '#c9f1ff', hall: ['#c4efff', '#e8fbff'], hallPower: 0.95 };
LOOKS.asedio = {
  siege: true, sky: ['#4a4a60', '#84808f', '#b9a89c'], fog: '#b3a69c', sunColor: '#ffd9b4', sun: 2.7, hemi: ['#cfcddc', '#8a7462', 1.35], exposure: 1.02,
  mirror: { top: '#666b86', low: '#ecd6c0', ground: '#6b4c38', sun: '#ffe6c4' }, shine: 1, windows: 0.4, gate: '#ff9a45', hall: ['#ff8a35', '#ffd08a'], hallPower: 0.9,
};

/* ---------- rectángulos girados ---------- */

const rect = (x, z, w, d, ry = 0) => ({ x, z, w, d, ry, c: Math.cos(ry), s: Math.sin(ry), reach: Math.hypot(w, d) / 2 });
/** ¿Se pisan dos rectángulos? `gap` es el aire que tiene que quedar entre ellos. */
function hits(a, b, gap = 0) {
  const dx = b.x - a.x, dz = b.z - a.z;
  if (Math.hypot(dx, dz) > a.reach + b.reach + gap) return false;
  for (const [ux, uz] of [[a.c, -a.s], [a.s, a.c], [b.c, -b.s], [b.s, b.c]]) {
    const half = (o) => (Math.abs(ux * o.c - uz * o.s) * o.w + Math.abs(ux * o.s + uz * o.c) * o.d) / 2;
    if (Math.abs(dx * ux + dz * uz) >= half(a) + half(b) + gap) return false;
  }
  return true;
}

/* ---------- la traza ---------- */

const ROAD = 1.3; // media avenida
const FRONT = [1.94, 1.6], P = U([PALACE.x, PALACE.y]), M = U([MARKET.x, MARKET.y]), PR = [PARK.rx / S + 1.6, PARK.ry / S + 1.6];
const SQUARES = [...new Map(PLAZAS.flatMap(([x, y]) => [[x, y], [1000 - x, y]]).map((p) => [p.join(), U(p)])).values()];
const SQ = 3.5, MARKET_FREE = 11.6;
const inPark = (x, z, k = 0) => Math.hypot((x - P[0]) / (PR[0] + 1.3 + k), (z - P[1]) / (PR[1] + 1.3 + k)) < 1;

function layout() {
  const avenues = HALF.flatMap((pts) => (pts.every(([x]) => x === 0) ? [1] : [1, -1]).map((s) => {
    const [a, b] = pts.map(([x, y]) => [PALACE.x + x * s, PALACE.y + y]);
    return [U(trim(a, b)), U(trim(b, a))];
  }));
  const strips = avenues.map(([[ax, az], [bx, bz]]) => ({ ...rect((ax + bx) / 2, (az + bz) / 2, Math.hypot(bx - ax, bz - az), ROAD * 2, -Math.atan2(bz - az, bx - ax)), a: [ax, az], b: [bx, bz] }));
  const homes = [], greens = [], grid = new Map(), key = (x, z) => `${Math.floor(x / 5)},${Math.floor(z / 5)}`;
  const close = (o) => {
    const out = [], i = Math.floor(o.x / 5), j = Math.floor(o.z / 5);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) out.push(...(grid.get(`${i + a},${j + b}`) ?? []));
    return out;
  };
  const corners = (o) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [o.x + (a * o.w * o.c + b * o.d * o.s) / 2, o.z + (-a * o.w * o.s + b * o.d * o.c) / 2]);
  const fits = (o, gap) =>
    !corners(o).some(([x, z]) => inPark(x, z) || Math.hypot(x - M[0], z - M[1]) < MARKET_FREE || SQUARES.some(([a, b]) => Math.hypot(x - a, z - b) < SQ))
    && !strips.some((s) => hits(o, s, 0.05)) && !close(o).some((h) => hits(o, h, gap));
  const put = (o, info) => {
    const h = Object.assign(o, info);
    homes.push(h);
    if (!grid.has(key(o.x, o.z))) grid.set(key(o.x, o.z), []);
    grid.get(key(o.x, o.z)).push(h);
  };
  /** Pone una casa y su reflejo (salvo que el mercado ocupe el lugar de alguna). */
  const pair = (x, z, w, d, ry, info, gap = 0.08) => {
    let done = false;
    for (const s of Math.abs(x) < 0.01 ? [1] : [1, -1]) {
      const o = rect(x * s, z, w, d, ry * s);
      if (!fits(o, gap)) continue;
      put(o, info);
      done = true;
    }
    return done;
  };

  /* primero, los frentes corridos de las avenidas */
  const r = rng('azimir-frentes');
  strips.forEach((s) => {
    if (s.x < -0.01) return; // la mitad oeste sale del reflejo
    const ux = (s.b[0] - s.a[0]) / s.w, uz = (s.b[1] - s.a[1]) / s.w, n = Math.floor(s.w / (FRONT[0] + 0.05)), off = ROAD + 0.1 + FRONT[1] / 2;
    for (const side of [1, -1]) for (let i = 0; i < n; i++) {
      const u = (i + 0.5 - n / 2) * (FRONT[0] + 0.05), nx = -uz * side, nz = ux * side, x = s.x + ux * u + nx * off, z = s.z + uz * u + nz * off;
      const style = Math.floor(r() * 4), tone = r(), tall = 0.92 + r() * 0.2;
      if (x < -0.01 || rim(x, z) > 0.92) continue;
      pair(x, z, FRONT[0], FRONT[1], Math.atan2(-nx, -nz), { kind: 'frente', style, tone, tall }, 0.02);
    }
  });

  /* después, las manzanas de la cuadrícula */
  const q = rng('azimir-manzanas-3d'), step = STEP / S, pick = (list) => list[Math.floor(q() * list.length)];
  const small = () => {
    const k = q();
    return k < 0.27 ? 'cubo' : k < 0.5 ? 'cupula' : k < 0.62 ? 'torre' : k < 0.82 ? 'escalonada' : 'patio';
  };
  const STY = { cubo: [0, 1, 2, 3], cupula: [0, 1, 3], torre: [1, 2], escalonada: [0, 2, 3], patio: [0, 1], larga: [0, 1, 3] };
  const info = (kind, style) => ({ kind, style, tone: q(), tall: 0.9 + q() * 0.22 });
  for (let i = 0; i <= 14; i++) for (let j = -10; j <= 10; j++) {
    const cx = P[0] + i * step, cz = P[1] + j * step, out = rim(cx, cz);
    if (out > 0.74 + q() * 0.42) continue;
    const k = q(), heart = Math.hypot(cx - P[0], (cz - P[1]) * 1.2) < 34;
    if (k < (heart ? 0.2 : 0.1)) {
      const kind = heart ? pick(['ministerio', 'ministerio', 'posada', 'banos']) : pick(['posada', 'banos', 'posada']);
      if (pair(cx, cz, 4.6, 4.2, 0, info(kind, { ministerio: 3, posada: 1, banos: 2 }[kind]), 0.1)) continue;
    } else if (k < 0.34) {
      const a = pair(cx, cz - 1.22, 4.6, 2.04, Math.PI, info('larga', pick(STY.larga)), 0.1), b = pair(cx, cz + 1.22, 4.6, 2.04, 0, info('larga', pick(STY.larga)), 0.1);
      if (a && b) continue;
    }
    for (const [dx, dz] of [[1.2, -1.14], [1.2, 1.14], [-1.2, -1.14], [-1.2, 1.14]]) {
      if (i === 0 && dx < 0) continue;
      const x = cx + dx, z = cz + dz, kind = small(), inf = info(kind, pick(STY[kind]));
      // la puerta da a la calle: al sur, al norte o al costado de la manzana
      const ry = q() < 0.6 ? (dz > 0 ? 0 : Math.PI) : (dx > 0 ? Math.PI / 2 : -Math.PI / 2);
      if (pair(x, z, 2.12, 2.12, ry, inf, 0.04)) continue;
      // si no entra, una casita en el rincón que quede, y si no, árboles
      const nook = [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]];
      if (!nook.some(([a, b]) => pair(x + a, z + b, 1.16, 1.1, ry, info('chica', q() < 0.5 ? 0 : 1), 0.06))) greens.push([x, z], [x + 0.6, z + 0.55], [x - 0.55, z - 0.6]);
    }
  }
  const clear = (x, z, pad) => {
    const o = rect(x, z, pad * 2, pad * 2);
    return !close(o).some((h) => hits(o, h));
  };
  return { avenues, strips, homes, greens, clear };
}

const pickTree = (k) => (k < 0.5 ? 'redondo' : k < 0.7 ? 'ancho' : k < 0.82 ? 'alto' : 'mata');

export function build(THREE, { look: lookName = 'dia' } = {}) {
  const look = LOOKS[lookName], siege = !!look.siege;
  const root = new THREE.Group(), r = rng('azimir-3d'), K = azimirKit(THREE, look), { mats } = K;
  const { strips, homes, greens, clear } = layout();
  const near = nearby(THREE, root), reach = LITE ? 0.65 : 1;
  const solid = (piece, x, z, { y = 0, ry = 0, s = 1, occludes = true } = {}) => {
    const g = piece.group(mats, { occludes });
    g.position.set(x, y, z);
    g.rotation.y = ry;
    g.scale.setScalar(s);
    root.add(g);
    return g;
  };
  const many = (piece, list) => root.add(piece.instances(mats, list));

  /* ---------- luz ---------- */

  root.add(new THREE.HemisphereLight(...look.hemi));
  const sun = new THREE.DirectionalLight(look.sunColor, look.sun);
  sun.position.set(-96, 92, 88);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -86, right: 86, top: 66, bottom: -66, near: 10, far: 330 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.07;
  root.add(sun, sun.target);
  root.add(skyDome(THREE, look.sky, look.fog));

  /* ---------- el suelo ---------- */

  const n3 = makeNoise3('azimir-lomas');
  /** La ciudad está en un llano; las lomas empiezan lejos. */
  const heightAt = (x, z) => {
    const d = Math.hypot(x / 1.25, z), k = Math.min(1, Math.max(0, (d - 105) / 240));
    return k * k * (3 - 2 * k) * (fbm(n3, x / 150, 1.5, z / 150, 4) - 0.36) * 95;
  };
  const roads = ROADS.map(([a, b]) => {
    const [ax, az] = U(a), [bx, bz] = U(b), len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
    return Array.from({ length: 31 }, (_, i) => {
      const u = -5 + i * 7, bend = Math.sin(i * 0.33) * i * 0.16;
      return [ax + ux * u - uz * bend, az + uz * u + ux * bend];
    });
  });
  const toRoad = (x, z) => roads.reduce((m, line) => line.reduce((q, [a, b], i) => {
    if (!i) return q;
    const [c, d] = line[i - 1], ex = a - c, ez = b - d, t = Math.max(0, Math.min(1, ((x - c) * ex + (z - d) * ez) / (ex * ex + ez * ez)));
    return Math.min(q, Math.hypot(x - c - ex * t, z - d - ez * t));
  }, m), Infinity);
  const paint = (geo, fn) => {
    const p = geo.attributes.position, colors = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) fn(c, p.getX(i), p.getZ(i)).toArray(colors, i * 3);
    return geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  };
  const land = quilt(THREE, new THREE.CircleGeometry(900, 72).rotateX(-Math.PI / 2), (x, z) => Math.max(LITE ? 11 : 7, Math.hypot(x, z) * 0.075));
  {
    const p = land.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
    land.computeVertexNormals();
  }
  const dry = new THREE.Color('#bfa878'), grass = new THREE.Color('#8b9458'), earthy = new THREE.Color('#b59a6c');
  const field = soften(new THREE.MeshStandardMaterial({ map: scaled(earth(THREE, 'azimir-campo', '#e2dcc8', '#ffffff'), 13), vertexColors: true, roughness: 1 }));
  const meadow = new THREE.Mesh(paint(land, (c, x, z) => c.copy(dry).lerp(grass, Math.min(1, Math.max(0, fbm(n3, x / 60, 7, z / 60, 3) * 3.2 - 1.05))).lerp(earthy, Math.min(1, Math.max(0, (1.7 - rim(x, z)) / 0.7)))), field);
  meadow.position.y = -0.12;
  meadow.receiveShadow = true;
  root.add(meadow);

  /** Piso plano: las losas van ubicadas por su lugar en el mundo, así donde dos se cruzan dibujan lo mismo. */
  const slab = (geo, mat, y) => {
    const { position: p, uv } = geo.attributes;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), -p.getZ(i));
    const m = new THREE.Mesh(geo, mats[mat]);
    m.position.y = y;
    m.receiveShadow = true;
    root.add(m);
  };
  const ribbon = (line, half, at = () => 0) => {
    const pos = [], idx = [];
    line.forEach(([x, z], i) => {
      const [ax, az] = line[Math.max(0, i - 1)], [bx, bz] = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l;
      for (const s of [-1, 1]) pos.push(x + nx * s * half, at(x + nx * s * half, z + nz * s * half), z + nz * s * half);
      if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  // el contorno de la ciudad, empedrado
  mats.calle = soften(new THREE.MeshStandardMaterial({ map: scaled(earth(THREE, 'azimir-calle', '#b0905f', '#d3b98a'), 9), roughness: 1 }));
  mats.camino = soften(new THREE.MeshStandardMaterial({ map: scaled(earth(THREE, 'azimir-camino', '#c0a06c', '#dcc394'), 7), roughness: 1 }));
  const bound = Array.from({ length: 120 }, (_, i) => {
    const a = (i / 120) * TAU, c = Math.cos(a), s = Math.sin(a);
    let d = 20;
    while (rim(c * d, s * d) < 1.06) d += 0.25;
    return new THREE.Vector2(c * d, -s * d);
  });
  slab(quilt(THREE, new THREE.ShapeGeometry(new THREE.Shape(bound)).rotateX(-Math.PI / 2), () => 9), 'calle', 0);
  for (const line of roads) slab(ribbon(line, 0.95, (x, z) => heightAt(x, z) + 0.02), 'camino', 0);
  const disc = (x, z, a, b = a, seg = 56) => new THREE.CircleGeometry(1, seg).scale(a, b, 1).rotateX(-Math.PI / 2).translate(x, 0, z);
  const strip = (s, half) => {
    const n = Math.ceil(s.w / 6);
    return ribbon(Array.from({ length: n + 1 }, (_, i) => [s.a[0] + ((s.b[0] - s.a[0]) * i) / n, s.a[1] + ((s.b[1] - s.a[1]) * i) / n]), half);
  };
  for (const s of strips) slab(strip(s, ROAD + 0.08), 'bordillo', 0.05), slab(strip(s, ROAD - 0.06), 'losa', 0.1);
  for (const [x, z] of SQUARES) slab(disc(x, z, SQ - 0.1), 'bordillo', 0.05), slab(disc(x, z, SQ - 0.26), 'losa', 0.1);
  slab(disc(...M, MARKET_FREE - 0.2), 'bordillo', 0.05);
  slab(disc(...M, MARKET_FREE - 0.42), 'losa', 0.1);

  /* ---------- las casas ---------- */

  const TONES = ['#ffffff', '#f6e8d2', '#ffeedd', '#ead9c0', '#fff6e6', '#efdcc6'].map((c) => new THREE.Color(c));
  const MK = [MARKET.x, MARKET.y], lots = {}, ruins = {}, fires = [];
  const rb = rng('azimir-asedio');
  for (const h of homes) {
    const [x, y] = back(h.x, h.z), d = Math.min(Math.hypot(x - MK[0], y - MK[1]), Math.hypot(x - (PALACE.x + 62), y - (PALACE.y + 66)) + 16);
    if (siege && rb() < 0.95 - (d - 48) / 80) {
      const kind = h.w > 3 ? (h.d > 3 ? 'grande' : 'larga') : h.w < 1.5 ? 'chica' : h.kind === 'frente' ? 'frente' : 'casa';
      (ruins[`${kind}:${Math.floor(rb() * 3)}`] ??= []).push({ x: h.x, z: h.z, y: 0.02, ry: h.ry });
      if (rb() < 0.13) fires.push([h.x, 0.5, h.z]);
      continue;
    }
    (lots[`${h.kind}:${h.style}`] ??= []).push({ x: h.x, z: h.z, ry: h.ry, s: [1, h.tall, 1], tint: TONES[Math.floor(h.tone * TONES.length)] });
  }
  for (const [k, list] of Object.entries(lots)) {
    const [kind, style] = k.split(':'), { body, trims } = K.house(kind, +style);
    many(body, list);
    near.add(trims, mats, list, { radius: 62 * reach, bulk: 3.4 });
  }
  const RUIN = { grande: [4.6, 4.2], larga: [4.6, 2.04], chica: [1.16, 1.1], frente: [1.94, 1.6], casa: [2.12, 2.04] };
  for (const [k, list] of Object.entries(ruins)) {
    const [kind, v] = k.split(':');
    many(K.ruin(...RUIN[kind], +v, `az-ruina-${k}`), list);
  }

  /* ---------- el palacio y su parque ---------- */

  const [px, pz] = P, seats = [], ax = PARK.rx / S, az = PARK.ry / S;
  slab(disc(px, pz, PR[0] + 1.05, PR[1] + 1.05, 96), 'bordillo', 0.12);
  slab(disc(px, pz, PR[0] + 0.9, PR[1] + 0.9, 96), 'losa', 0.17);
  slab(disc(px, pz, ax, az, 96), 'pasto', 0.21);
  // los cuatro caminos, y a lo largo de cada uno, estanques
  for (const [dx, dz, len] of [[0, 1, az], [0, -1, az], [1, 0, ax], [-1, 0, ax]]) {
    slab(ribbon([[px + dx * 3, pz + dz * 3], [px + dx * (len + 0.3), pz + dz * (len + 0.3)]], 1.25), 'losa', 0.25);
  }
  solid(K.palace(), px, pz, { y: 0.2 });
  {
    const n = 92, ring = Array.from({ length: n }, (_, i) => {
      const a = ((i + 0.5) / n) * TAU;
      return [Math.cos(a) * (ax + 0.35), Math.sin(a) * (az + 0.35)];
    });
    const posts = [];
    ring.forEach(([x, z], i) => {
      const [bx, bz] = ring[(i + 1) % n], mx = (x + bx) / 2, mz = (z + bz) / 2;
      if (Math.abs(mx) < 1.9 || Math.abs(mz) < 1.9) return; // las cuatro puertas
      posts.push({ x: px + mx, z: pz + mz, y: 0.2, ry: -Math.atan2(bz - z, bx - x), s: [Math.hypot(bx - x, bz - z), 1, 1] });
    });
    many(K.fence(), posts);
    many(K.parkGate(), [[0, az + 0.35, 0], [0, -az - 0.35, Math.PI], [ax + 0.35, 0, Math.PI / 2], [-ax - 0.35, 0, -Math.PI / 2]].map(([x, z, ry]) => ({ x: px + x, z: pz + z, y: 0.2, ry })));
    // cuatro estanques, uno por jardín
    const pool = K.piece((p) => {
      p.rim('claro', [[1, 0.5], [0.5, 1], [-0.5, 1], [-1, 0.5], [-1, -0.5], [-0.5, -1], [0.5, -1], [1, -0.5]], [[0.86, 0.42], [0.42, 0.86], [-0.42, 0.86], [-0.86, 0.42], [-0.86, -0.42], [-0.42, -0.86], [0.42, -0.86], [0.86, -0.42]], 0, 0.14);
      p.prism('agua', [[0.88, 0.43], [0.43, 0.88], [-0.43, 0.88], [-0.88, 0.43], [-0.88, -0.43], [-0.43, -0.88], [0.43, -0.88], [0.88, -0.43]], 0, 0.08);
    });
    const pools = [1, -1].flatMap((a) => [1, -1].map((b) => ({ x: px + a * 5.6, z: pz + b * 9.1, y: 0.2 })));
    many(pool, pools);
    // los árboles, en filas que siguen el muro; uno de cada tres es de bronce
    const wood = { bronce: [], redondo: [], alto: [], mata: [] }, rp = rng('azimir-parque-3d');
    for (const [k, count, kinds] of [[0.92, 30, ['redondo', 'bronce', 'redondo']], [0.8, 24, ['bronce', 'alto', 'alto']], [0.71, 22, ['mata', 'mata', 'bronce']]]) {
      for (let i = 0; i < count / 2; i++) {
        const a = -Math.PI / 2 + ((i + 0.5) / (count / 2)) * Math.PI, x = Math.cos(a) * ax * k, z = Math.sin(a) * az * k, s = 0.85 + rp() * 0.3;
        if (Math.abs(x) < 2.4 || Math.abs(z) < 2.6 || pools.some((q) => Math.hypot(q.x - px - x, q.z - pz - z) < 1.7)) continue;
        // que no pisen el palacio: su planta son dos parábolas por cuadrante
        if (Math.sqrt(Math.abs(x) / 9.8) + Math.sqrt(Math.abs(z) / 11.2) < 1.26) continue;
        for (const m of [1, -1]) wood[kinds[i % 3]].push({ x: px + x * m, z: pz + z, y: 0.2, ry: i, s });
      }
    }
    for (const [k, list] of Object.entries(wood)) many(K.trees[k](), list);
  }

  /* ---------- el Gran Mercado ---------- */

  solid(K.market(), ...M, { y: 0.09 });
  const stalls = [];
  if (!siege) for (const [rad, count] of [[9.35, 34], [10.4, 38]]) for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + rad;
    if ([0, 1, 2, 3].some((k) => Math.abs(Math.atan2(Math.sin(a - (k * TAU) / 4), Math.cos(a - (k * TAU) / 4))) < 0.17)) continue; // frente a los portales
    stalls.push({ x: M[0] + Math.sin(a) * rad, z: M[1] + Math.cos(a) * rad, y: 0.1, ry: rad < 10 ? a : a + Math.PI });
  }
  if (!siege) for (const [x, z] of SQUARES) for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU, sx = x + Math.cos(a) * 2.7, sz = z + Math.sin(a) * 2.7;
    if (!strips.some((s) => hits(rect(sx, sz, 1, 1), s, -0.3))) stalls.push({ x: sx, z: sz, y: 0.1, ry: -a - Math.PI / 2 });
  }
  for (let i = 0; i < 8; i++) many(K.stall(i), stalls.filter((_, k) => k % 8 === i));

  /* ---------- plazas, árboles y faroles ---------- */

  many(K.fountain(), SQUARES.map(([x, z]) => ({ x, z, y: 0.1, s: 0.86 })));
  const shade = { redondo: [], ancho: [], alto: [], mata: [] }, lamps = [], tiles = [];
  strips.forEach((s, k) => {
    const ux = (s.b[0] - s.a[0]) / s.w, uz = (s.b[1] - s.a[1]) / s.w;
    const free = (x, z, pad) => !inPark(x, z, -0.2) && Math.hypot(x - M[0], z - M[1]) > MARKET_FREE && SQUARES.every(([a, b]) => Math.hypot(x - a, z - b) > SQ) && !strips.some((o) => o !== s && hits(rect(x, z, pad, pad), o, 0.05));
    for (let u = 1; u < s.w - 0.6; u += 1.3) {
      const cx = s.a[0] + ux * u, cz = s.a[1] + uz * u, i = Math.round((u - 1) / 1.3);
      if (free(cx, cz, 1.2)) tiles.push({ x: cx, z: cz, y: 0.1, ry: Math.atan2(ux, uz) });
      for (const side of [1, -1]) {
        const x = cx - uz * side * (ROAD - 0.24), z = cz + ux * side * (ROAD - 0.24);
        if (!free(x, z, 0.5) || !clear(x, z, 0.12)) continue;
        if (i % 3 === 1) lamps.push({ x, z, y: 0.1 });
        else if (i % 3 === 2 && (k % 3 || i % 2)) shade.alto.push({ x, z, y: 0.1, s: 0.62 + r() * 0.12, ry: r() * 6 });
      }
    }
  });
  many(K.inlay(), tiles);
  many(K.lamp(), lamps);
  for (const [x, z] of greens) for (const m of [1, -1]) {
    const gx = x * m;
    if (inPark(gx, z, 0.3) || Math.hypot(gx - M[0], z - M[1]) < MARKET_FREE + 0.4 || SQUARES.some(([a, b]) => Math.hypot(gx - a, z - b) < SQ + 0.4) || strips.some((s) => hits(rect(gx, z, 0.5, 0.5), s)) || !clear(gx, z, 0.42)) continue;
    shade[r() < 0.7 ? 'redondo' : 'mata'].push({ x: gx, z, s: 0.75 + r() * 0.35, ry: r() * 6 });
  }

  // en los baldíos y los patios de atrás, árboles
  for (let i = 0; i < 1500; i++) {
    const x = r() * 78, z = (r() - 0.5) * 100, s = 0.8 + r() * 0.4, kind = pickTree(r());
    for (const m of [1, -1]) {
      const gx = x * m;
      if (rim(gx, z) > 0.95 || inPark(gx, z, 0.4) || Math.hypot(gx - M[0], z - M[1]) < MARKET_FREE + 0.5 || SQUARES.some(([a, b]) => Math.hypot(gx - a, z - b) < SQ + 0.5) || strips.some((q) => hits(rect(gx, z, 0.9, 0.9), q)) || !clear(gx, z, 0.78)) continue;
      if (Object.values(shade).some((list) => list.some((o) => Math.hypot(o.x - gx, o.z - z) < 1.15))) continue;
      shade[kind].push({ x: gx, z, s, ry: i });
    }
  }

  /* ---------- el campo ---------- */

  const rf = rng('azimir-campo-3d'), plots = [], farms = [], tones = ['#c4ab62', '#94a052', '#d2c07c', '#7d9150', '#b3965c', '#a5ae62'].map((c) => new THREE.Color(c));
  const cw = 11.5, cd = 7.6;
  for (let i = -17; i <= 17; i++) for (let j = -16; j <= 16; j++) {
    const x = i * cw + (j % 2) * 2.4, z = j * cd, w = cw - 0.9 - rf() * 1.4, d = cd - 0.8 - rf() * 1.2, far = Math.hypot(x / 1.35, z), k = rf(), tone = tones[Math.floor(rf() * tones.length)], vary = rf();
    const out = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]].map(([a, b]) => [x + (a * w) / 2, z + (b * d) / 2]);
    if (far > 122 || k > 1.45 - far / 130 || fbm(n3, x / 40, 3, z / 40, 2) < 0.3 || out.some(([a, b]) => rim(a, b) < 1.35 || toRoad(a, b) < 1.9)) continue;
    if (vary < 0.16) {
      farms.push({ x, z, y: heightAt(x, z) - 0.12, ry: Math.floor(rf() * 4) * (Math.PI / 2) });
      for (let q = 0; q < 4; q++) shade[q % 2 ? 'redondo' : 'ancho'].push({ x: x + (q % 2 ? 1 : -1) * (2.6 + rf()), z: z + (q > 1 ? 1 : -1) * (1.7 + rf()), s: 1 + rf() * 0.4, ry: rf() * 6, field: true });
    } else plots.push({ x, z, w, d, color: tone.clone().multiplyScalar(0.9 + vary * 0.2) });
  }
  {
    // cada parcela sigue el terreno; los surcos van todos en la misma textura
    const pos = [], uv = [], col = [], idx = [];
    for (const { x, z, w, d, color } of plots) {
      const base = pos.length / 3, turn = (Math.round(x * 3) & 1) === 1;
      for (let j = 0; j <= 3; j++) for (let i = 0; i <= 4; i++) {
        const X = x + (i / 4 - 0.5) * w, Z = z + (j / 3 - 0.5) * d;
        pos.push(X, heightAt(X, Z) - 0.03, Z);
        uv.push(turn ? Z : X, turn ? X : Z);
        col.push(color.r, color.g, color.b);
        if (i < 4 && j < 3) {
          const a = base + j * 5 + i;
          idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x2 = c.getContext('2d');
    for (let i = 0; i < 64; i++) {
      const v = Math.round(214 + 41 * Math.sin((i / 64) * TAU * 2));
      x2.fillStyle = `rgb(${v},${v},${v})`;
      x2.fillRect(0, i, 64, 1);
    }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    const m = new THREE.Mesh(g, soften(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 1 })));
    m.receiveShadow = true;
    root.add(m);
  }
  many(K.farm(), farms);
  for (let i = 0; i < (LITE ? 260 : 620); i++) {
    const a = rf() * TAU, d = 1.02 + Math.pow(rf(), 1.3) * 1.5, x = Math.cos(a) * 90 * d, z = Math.sin(a) * 62 * d;
    if (rim(x, z) < 1.45 || toRoad(x, z) < 1.7 || plots.some((p) => Math.abs(p.x - x) < p.w / 2 + 0.5 && Math.abs(p.z - z) < p.d / 2 + 0.5) || farms.some((f) => Math.hypot(f.x - x, f.z - z) < 2.2)) continue;
    shade[rf() < 0.45 ? 'ancho' : rf() < 0.6 ? 'mata' : 'redondo'].push({ x, z, s: 0.8 + rf() * 0.8, ry: rf() * 6, field: true });
  }
  for (const [k, list] of Object.entries(shade)) many(K.trees[k](), list.map((o) => (o.field ? { ...o, y: heightAt(o.x, o.z) - 0.15 } : o)));

  /* ---------- la gente y los chulls ---------- */

  const rg = rng('azimir-gente'), pick = (list) => list[Math.floor(rg() * list.length)];
  const DYES = ['#a83c2c', '#d79a35', '#24607a', '#efe2c4', '#6b2f58', '#3f7a55', '#c4623a', '#2c3f6e', '#d8c18c'].map((c) => new THREE.Color(c));
  /** Van y vienen por su avenida, siempre por su mano; en las puntas giran sobre sí mismos. */
  const stroll = (o, t) => {
    const s = o.path, span = s.w - 2.4, w = (o.from + t * o.speed) % (span * 2), home = w > span, u = 1.2 + (home ? span * 2 - w : w);
    const turn = Math.min(1, Math.min(home ? w - span : w, span - (home ? w - span : w)) / 0.5), side = o.off * (home ? -1 : 1) * (0.2 + 0.8 * turn);
    const ux = (s.b[0] - s.a[0]) / s.w, uz = (s.b[1] - s.a[1]) / s.w;
    o.x = s.a[0] + ux * u - uz * side;
    o.z = s.a[1] + uz * u + ux * side;
    o.ry = Math.atan2(ux, uz) + (home ? Math.PI : 0);
    o.y = 0.1 + (o.bob ? Math.abs(Math.sin(t * 6 + o.from * 9)) * 0.012 : 0);
  };
  const crowd = { comun: [], escriba: [], carga: [], guardia: [] }, carts = [];
  // por donde pasa el parque, el mercado o una fuente no se puede caminar derecho: se usa cada tramo libre
  const paths = strips.flatMap((s) => {
    const out = [], n = Math.ceil(s.w / 0.5);
    let from = null;
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * s.w, x = s.a[0] + ((s.b[0] - s.a[0]) * i) / n, z = s.a[1] + ((s.b[1] - s.a[1]) * i) / n;
      const ok = i < n && !inPark(x, z, -1.2) && Math.hypot(x - M[0], z - M[1]) > MARKET_FREE - 0.8 && SQUARES.every(([a, b]) => Math.hypot(x - a, z - b) > 2.4);
      if (ok && from === null) from = { u, p: [x, z] };
      if (!ok && from) {
        if (u - from.u > 7) out.push({ a: from.p, b: [x, z], w: u - from.u });
        from = null;
      }
    }
    return out;
  });
  if (!siege) {
    for (const s of paths) {
      for (let i = 0; i < s.w * (LITE ? 0.5 : 1.3); i++) crowd[pick(['comun', 'comun', 'comun', 'escriba', 'carga'])].push({ s, from: rg() * s.w * 2, speed: 0.16 + rg() * 0.12, off: 0.5 + rg() * 0.42, bob: true, x: s.a[0], z: s.a[1], tint: pick(DYES) });
      for (let i = 0; i < Math.floor(s.w / 16); i++) carts.push({ s, from: rg() * s.w * 2, speed: 0.2, off: 0.42, x: s.a[0], z: s.a[1], tint: pick(DYES) });
    }
    // alrededor de los puestos, mirando
    for (const q of stalls) if (rg() < 0.75) crowd[pick(['comun', 'carga', 'comun', 'escriba'])].push({ x: q.x + Math.sin(q.ry) * 0.62 + (rg() - 0.5) * 0.6, z: q.z + Math.cos(q.ry) * 0.62, y: 0.1, ry: q.ry + Math.PI + (rg() - 0.5), still: true, tint: pick(DYES) });
  }
  const watch = new THREE.Color('#d8b25c');
  const guard = (x, z, y, ry) => crowd.guardia.push({ x, z, y, ry, still: true, tint: watch });
  for (const [dx, dz, len, ry] of [[0, 1, az, 0], [0, -1, az, Math.PI], [1, 0, ax, Math.PI / 2], [-1, 0, ax, -Math.PI / 2]]) for (const k of [-1, 1]) {
    guard(px + dx * (len + 1.1) + dz * k * 0.9, pz + dz * (len + 1.1) + dx * k * 0.9, 0.17, ry);
    if (dz) guard(px + k * 1, pz + dz * 13.5, 0.27, ry);
  }

  /* ---------- el asedio ---------- */

  const smokes = [];
  if (siege) {
    const works = [[], [], []], rad = MARKET_FREE - 1.1, n = 60;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      if (i % 15 === 0) continue; // las bocacalles, frente a los portales
      works[i % 3].push({ x: M[0] + Math.sin(a) * rad, z: M[1] + Math.cos(a) * rad, y: 0.1, ry: a });
      if (i % 2) guard(M[0] + Math.sin(a) * (rad + 0.62), M[1] + Math.cos(a) * (rad + 0.62), 0.1, a + Math.PI);
    }
    works.forEach((list, i) => many(K.barricade(`az-barricada${i}`), list));
    // las tropas acampan en las plazas del palacio
    const camp = [];
    for (const [x, z] of SQUARES) for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * TAU, tx = x + Math.cos(a) * 2.55, tz = z + Math.sin(a) * 2.55;
      if (!strips.some((s) => hits(rect(tx, tz, 1.2, 1.2), s, -0.5))) camp.push({ x: tx, z: tz, y: 0.1, ry: Math.atan2(x - tx, z - tz), s: 0.8 });
    }
    many(K.tent(7), camp);
    for (const s of paths) for (let i = 0; i < s.w * 0.22; i++) crowd.guardia.push({ s, from: rg() * s.w * 2, speed: 0.3, off: 0.4 + rg() * 0.4, bob: true, x: s.a[0], z: s.a[1], tint: watch });
    smokes.push([M[0], 13.4, M[1], 5.2], ...fires.map(([x, y, z]) => [x, y, z, 1.7 + rb() * 1.6]));
    for (const [x, , z] of fires.slice(0, 4)) {
      const l = new THREE.PointLight('#ff7a2c', 7, 7, 1.7);
      l.position.set(x, 1.3, z);
      root.add(l);
    }
  }
  for (const [k, list] of Object.entries(crowd)) near.add(K.person(k), mats, list.map((o) => ({ ...o, path: o.s, s: 1.15 })), { radius: 70 * reach, bulk: 0.4, walk: (o, t) => o.path && stroll(o, t), dye: ['ropa'] });
  near.add(K.chull(), mats, carts.map((o) => ({ ...o, path: o.s, s: 1 })), { radius: 95 * reach, bulk: 1.4, walk: stroll, dye: ['ropa'] });
  const puffs = smokes.length ? smoke(THREE, root, smokes, look) : null;

  /* ---------- la Puerta Juramentada, abierta ---------- */

  let halo = null;
  if (look.gate && !siege) {
    halo = new THREE.PointLight('#8fdcff', 60, 26, 1.6);
    halo.position.set(M[0], 13, M[1]);
    root.add(halo);
  }
  fuse(THREE, root);

  const [sx, sz] = [...SQUARES].sort((a, b) => b[0] - a[0] || a[1] - b[1])[0];
  const labels = [
    { at: [px, 38, pz], text: 'Azimir', sub: siege ? 'los diez días de asedio' : 'capital de Azir', kind: 'title' },
    { at: [px, 27.5, pz], text: 'Palacio de Bronce', sub: 'la corte del Primer Aqasix', kind: 'major' },
    { at: [M[0], 17.6, M[1]], text: 'Gran Mercado', sub: siege ? 'la cúpula sitiada' : look.gate ? 'y la Puerta Juramentada' : 'bajo la cúpula de bronce', kind: 'major' },
    ...(look.gate && !siege ? [{ at: [M[0], 9.4, M[1] + 5], text: 'Puerta a Urithiru', place: 'urithiru', tip: 'La Puerta Juramentada que cubría la cúpula del mercado' }] : []),
    { at: [px + 5.6, 2.8, pz + 11.6], text: 'Parque', sub: 'con árboles de bronce', kind: 'small' },
    { at: [sx, 3.2, sz], text: 'Las plazas', sub: 'todas llevan al palacio', kind: 'note' },
    ...(siege
      ? [{ at: [M[0] + 13, 3.6, M[1] + 9], text: 'Los barrios quemados', kind: 'small' }, { at: [M[0] - 8, 1.8, M[1] + 8], text: 'Barricadas', kind: 'note' }]
      : []),
  ];

  let t = 30;
  const TALL = [[px, pz, 13, 24], [M[0], M[1], 9, 14]];
  return {
    root,
    target: new THREE.Vector3(2, 3, 3),
    radius: 41,
    view: [0.34, 0.5, 1],
    maxPolar: 1.42,
    // al acercarse se baja a las avenidas, sin meterse en el palacio ni en la cúpula
    streets: {
      min: 11, from: 105, to: 42, y: 1, polar: 1.16, start: [px, pz + PR[1] + 4],
      clamp(p) {
        const k = Math.hypot(p.x / 72, p.z / 46);
        if (k > 1) p.set(p.x / k, p.y, p.z / k);
        for (const [x, z, w] of TALL) {
          const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1;
          if (d < w) p.set(x + (dx / d) * w, p.y, z + (dz / d) * w);
        }
      },
    },
    fog: new THREE.Fog(look.fog, 190, 640),
    exposure: look.exposure,
    toneMapping: THREE.NeutralToneMapping,
    stillShadows: true,
    labels,
    /** Cuánto lugar libre hay alrededor de la cámara: cuanto más, mejor distingue lo que está casi en el mismo plano. */
    clearance({ x, y, z }) {
      const town = Math.hypot(Math.max(0, Math.abs(x) - 82), Math.max(0, y - 5), Math.max(0, Math.abs(z) - 54));
      return 0.9 * TALL.reduce((m, [a, b, w, h]) => Math.min(m, Math.hypot(Math.max(0, Math.hypot(x - a, z - b) - w), Math.max(0, y - h))), Math.min(town, Math.max(0, y - 1.5)));
    },
    update(dt, camera) {
      t += dt;
      if (camera) near.update(camera, t);
      puffs?.(t);
      if (halo) halo.intensity = 60 + Math.sin(t * 0.9) * 16;
    },
  };
}

/** Columnas de humo: `[[x, y, z, tamaño], …]`. Las bocanadas suben, crecen y se deshacen; todo lo calcula la placa de video. */
function smoke(THREE, root, list, look) {
  const N = LITE ? 9 : 16, geo = new THREE.PlaneGeometry(1, 1), mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uT: { value: 0 }, uLow: { value: new THREE.Color('#2a2220') }, uHigh: { value: new THREE.Color(look.fog) } },
    vertexShader: `
      attribute vec4 at; attribute vec2 seed; uniform float uT; varying vec2 vP; varying float vK;
      void main() {
        float k = fract(uT * 0.035 + seed.x); vK = k; vP = position.xy * 2.0;
        vec3 c = at.xyz + vec3(k * k * 2.6 + sin(seed.y * 9.0 + k * 5.0) * 0.12, k * 2.9, -k * k * 0.8) * at.w;
        vec4 v = viewMatrix * vec4(c, 1.0);
        float a = seed.y * 6.0 + k * 1.4, s = at.w * (0.4 + k * 1.7);
        v.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * s;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      uniform vec3 uLow, uHigh; varying vec2 vP; varying float vK;
      void main() {
        float d = length(vP) + 0.13 * sin(vP.x * 7.0 + vK * 6.0) * sin(vP.y * 6.0);
        float a = smoothstep(1.0, 0.15, d) * smoothstep(0.0, 0.08, vK) * (1.0 - smoothstep(0.35, 1.0, vK)) * 0.62;
        gl_FragColor = vec4(mix(uLow, uHigh, vK * 0.75), a);
        #include <colorspace_fragment>
      }`,
  });
  const inst = new THREE.InstancedBufferGeometry();
  inst.index = geo.index;
  inst.setAttribute('position', geo.attributes.position);
  const r = rng('azimir-humo'), at = [], seed = [];
  for (const q of list) for (let i = 0; i < N; i++) at.push(...q), seed.push(i / N + r() * 0.04, r());
  inst.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  inst.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 2));
  inst.instanceCount = list.length * N;
  const m = new THREE.Mesh(inst, mat);
  m.frustumCulled = false;
  m.renderOrder = 2;
  root.add(m);
  return (t) => (mat.uniforms.uT.value = t);
}
