/**
 * La Corte de los Dioses en 3D, al amanecer: la meseta amurallada sobre
 * T'Telir, los palacios de los Retornados alrededor del césped, el anfiteatro
 * y, al fondo, el palacio negro del Rey-Dios, con la bahía detrás. La planta
 * está en ../corte-plano.js (la comparte con el plano) y las piezas en
 * corte-piezas.js.
 */
import { canvasTexture, LITE } from '../../../views/scene3d.js';
import { rng, makeNoise3, fbm } from '../../../art/random.js';
import { rockMaterial, fuse } from '../../../art/piezas3d.js';
import { waterMaterial } from '../../../art/agua3d.js';
import { inside } from '../../../art/svg.js';
import { atmosphere, skyAndSun } from '../../scadrial/3d/aire.js';
import { RX, RZ, PH, ARENA, KING, GATE, RING, FOUNTAINS, STATUES, GALLERIES, GODS, PALACES, SHORE } from '../corte-plano.js';
import { courtKit, tone } from './corte-piezas.js';

const TAU = Math.PI * 2;
const LOOK = {
  sky: ['#5b6fb4', '#e79bb0', '#ffd29a'],
  fog: '#f0bda8',
  haze: '#f2c3ae',
  sun: 3.1,
  sunColor: '#ffd9a8',
  hemi: ['#ffe9ea', '#8d7a6a', 2.1],
  fill: ['#ffc9b0', 1.35],
  disc: { r: 95, y: 250, color: '#fff2c8', glow: ['255,226,160', '255,176,120', '255,130,130'], halo: 0.8, pure: false },
  water: ['#0f7f94', '#ffc3a6', '#8fb4da', '#ffd89a'],
};
/* Familias de colores de los techos: cada manzana tiene la suya. */
const ROOFS = [['#d2503f', '#e07a52', '#b8403f'], ['#e6ac40', '#efc66c', '#d69034'], ['#3f98a0', '#62b0ae', '#33808e'], ['#5480bd', '#7299cc', '#4369a4'], ['#9660aa', '#ad7cbc', '#7f4a94'], ['#c65a7e', '#d97c98', '#ab486c'], ['#639c58', '#83b46c', '#50864e'], ['#e8d3a6', '#d9bd8a', '#c98d62']];
const BLOOMS = ['#ff6fb5', '#ff9ccb', '#f0504a', '#ffc23d', '#ff8a3c', '#b57ce8', '#ffffff'];

export function build(THREE) {
  const root = new THREE.Group();
  const time = { value: 0 };
  const fog = new THREE.Fog(LOOK.fog, 170, 980);
  const air = atmosphere(THREE, { unit: 3, height: 1.5, density: 0.34, look: LOOK });
  const K = courtKit(THREE, air, time), { Pieza, mats } = K;
  const r = rng('corte-3d'), n = makeNoise3('corte-3d');
  const pick = (list) => list[Math.floor(r() * list.length)];
  const tint = (hex, k = 0.12) => new THREE.Color(hex).multiplyScalar(1 - k / 2 + r() * k);
  const sunAt = [1, -0.42];
  skyAndSun(THREE, root, { dir: sunAt, light: [0.12, -1], span: 88, target: [0, PH, 0], look: LOOK });

  const lay = (geo, mat, y = 0, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.receiveShadow = shadow;
    root.add(m);
    return m;
  };
  const flat = (pts, holes = []) => {
    const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
    const g = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, p.getX(i), p.getZ(i));
    return g;
  };
  const oval = (rx, rz, k = 96) => Array.from({ length: k }, (_, i) => [Math.cos((i / k) * TAU) * rx, Math.sin((i / k) * TAU) * rz]);
  const path = (a, b, w) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = ((b[1] - a[1]) / d) * (w / 2), nz = (-(b[0] - a[0]) / d) * (w / 2);
    return flat([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]]);
  };

  /* ---------- el cielo: nubes rosadas ---------- */

  const clouds = canvasTexture(THREE, 2048, 512, (g, w, h) => {
    const q = rng('corte-nubes');
    for (let i = 0; i < 46; i++) {
      const cx = q() * w, cy = h * (0.2 + q() * 0.62), len = 60 + q() * 190, low = cy / h;
      for (let k = 0; k < 34; k++) {
        const u = q() * 2 - 1, x = cx + u * len, y = cy + (q() - 0.6) * 24 * (1 - u * u), s = (10 + q() * 26) * (1.1 - Math.abs(u) * 0.8);
        const gold = q() < 0.35 + low * 0.3;
        for (const dx of [-w, 0, w]) {
          if (x + dx < -s || x + dx > w + s) continue;
          const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, s);
          const c = k % 3 ? (gold ? '255,214,170' : '250,170,180') : '170,130,180';
          gr.addColorStop(0, `rgba(${c},0.3)`);
          gr.addColorStop(1, `rgba(${c},0)`);
          g.fillStyle = gr;
          g.fillRect(x + dx - s, y - s * 0.55, s * 2, s * 1.1);
        }
      }
    }
  }, { repeat: [1, 1] });
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(1900, 1900, 1150, 48, 1, true).translate(0, 575, 0), new THREE.MeshBasicMaterial({ map: clouds, side: THREE.BackSide, transparent: true, fog: false, depthWrite: false, toneMapped: false }));
  dome.renderOrder = -0.7;
  root.add(dome);

  /* ---------- la bahía y la tierra ---------- */

  const water = waterMaterial(THREE, LOOK, new THREE.Vector3(sunAt[0], 0.13, sunAt[1]).normalize(), fog, { scale: 0.42 });
  lay(new THREE.PlaneGeometry(5200, 5200).rotateX(-Math.PI / 2), water, -0.7, false);
  const shore = new THREE.CatmullRomCurve3(SHORE.map(([x, z]) => new THREE.Vector3(x, 0, z))).getPoints(150).map((p) => [p.x, p.z]);
  const landPts = [...shore, [900, 340], [2400, 700], [2400, 2400], [-2400, 2400], [-2400, -2400], [900, -2400], [600, -800]];
  const onLand = (x, z) => inside(x, z, landPts);
  const shoreAt = (x, z) => {
    let best = 1e9;
    for (let i = 0; i < shore.length; i += 3) best = Math.min(best, Math.hypot(shore[i][0] - x, shore[i][1] - z));
    return best;
  };
  lay(flat(landPts), mats.selva);
  // el malecón
  const quay = new Pieza();
  const town = shore.filter(([x, z]) => z > -215 && x < 175);
  for (let i = 1; i < town.length; i++) {
    const [ax, az] = town[i - 1], [bx, bz] = town[i], d = Math.hypot(bx - ax, bz - az);
    quay.box('claro', d + 0.6, 2.2, 2.6, (ax + bx) / 2, -1.6, (az + bz) / 2, -Math.atan2(bz - az, bx - ax));
  }
  const boats = [];
  for (let i = 5; i < town.length - 4; i += 5) {
    const [ax, az] = town[i - 1], [bx, bz] = town[i + 1], a = -Math.atan2(bz - az, bx - ax), l = 9 + r() * 7;
    const side = onLand(town[i][0] + Math.sin(a) * 4, town[i][1] + Math.cos(a) * 4) ? a + Math.PI : a;
    quay.absorb(K.pier(l), town[i][0], 0, town[i][1], side);
    if (r() < 0.8) boats.push([town[i][0] + Math.sin(side) * l * 0.8 + Math.cos(side) * 2.3, town[i][1] + Math.cos(side) * l * 0.8 - Math.sin(side) * 2.3, side + Math.PI / 2, 0.75 + r() * 0.35]);
  }

  // la ciudad empedrada llega hasta el agua
  const reach = (a, max) => {
    for (let d = 40; d < max; d += 3) if (!onLand(Math.cos(a) * d, Math.sin(a) * d)) return d - 3;
    return max;
  };
  lay(flat(Array.from({ length: 180 }, (_, i) => {
    const a = (i / 180) * TAU, d = reach(a, 158 + Math.sin(a * 5) * 6);
    return [Math.cos(a) * d, Math.sin(a) * d];
  })), mats.calle, 0.05);

  /* las lomas de la selva, tierra adentro */
  {
    const rings = 24, spokes = 132, pos = [], idx = [];
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= spokes; i++) {
      const a = ((i % spokes) / spokes) * TAU, d = 172 * Math.pow(9.5, j / rings), x = Math.cos(a) * d, z = Math.sin(a) * d;
      const dry = onLand(x, z) ? Math.min(1, shoreAt(x, z) / 70) : -0.2, rise = Math.min(1, (d - 172) / 330);
      const k = fbm(n, x / 210 + 40, z / 210 + 40, 2, 4);
      pos.push(x, dry < 0 ? -9 : -0.6 + Math.max(0, k - 0.33) * 430 * rise * dry, z);
      if (i < spokes && j < rings) {
        const p = j * (spokes + 1) + i, q = p + spokes + 1;
        idx.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((v, i) => (i % 3 === 1 ? [] : [v])), 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    lay(g, mats.selva);
  }

  /* ---------- la meseta ---------- */

  const rock = rockMaterial(THREE, 'co-roca', { dark: '#8a6c58', light: '#dcbc98', bands: 0, layer: 14, relief: 0.1 });
  {
    const N = LITE ? 150 : 220, M = 12, pos = [], idx = [];
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
      const a = ((i % N) / N) * TAU, c = Math.cos(a), s = Math.sin(a), t = j / M;
      const crag = (fbm(n, c * 9 + 20, t * 1.6, s * 9 + 20, 4) - 0.45) * 9 + (n(c * 34 + 60, t * 0.7, s * 34 + 60) - 0.5) * 2.6;
      const ledge = Math.floor(t * 3.2 + n(c * 7, 1, s * 7) * 1.4) * 1.5;
      const out = 1.7 + (j ? Math.max(-0.4, t * 3 + ledge + crag * Math.min(1, t * 3)) : 0);
      pos.push(c * (RX + out), PH * (1 - t) - (j === M ? 0.6 : 0), s * (RZ + out));
      if (i < N && j < M) {
        const p = j * (N + 1) + i, q = p + N + 1;
        idx.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const f = g.toNonIndexed();
    f.computeVertexNormals();
    const m = lay(f, rock);
    m.castShadow = true;
  }
  lay(flat(oval(RX + 1.75, RZ + 1.75, 220)), mats.pasto, PH);
  const top = PH + 0.06;
  // senderos: el eje, el paseo ovalado y un ramal a cada palacio
  lay(path([GATE.x, 0], [KING.x - 24, 0], 5.4), mats.losa, top);
  lay(flat(oval(RING.rx + 1.5, RING.rz + 1.5), [oval(RING.rx - 1.5, RING.rz - 1.5)]), mats.losa, top + 0.01);
  lay(flat(oval(ARENA.r + 3, ARENA.r + 3, 48)).translate(ARENA.x, 0, ARENA.z), mats.losa, top + 0.02);
  lay(flat([[KING.x - 26, -12], [KING.x + 15, -16], [KING.x + 15, 16], [KING.x - 26, 12]]), mats.losa, top + 0.03);
  for (const p of PALACES) {
    const nx = Math.sin(p.ry), nz = Math.cos(p.ry);
    lay(path([p.x, p.z], [p.x + nx * 11, p.z + nz * 11], 2.4), mats.losa, top + 0.02);
  }
  for (const [x, z] of FOUNTAINS) {
    lay(flat(oval(5.4, 5.4, 32)).translate(x, 0, z), mats.losa, top + 0.02);
    lay(path([x, 0], [x, z * 1.8], 2), mats.losa, top + 0.015);
  }

  /* ---------- los edificios ---------- */

  const fixed = new Pieza();
  const shade = (x, y, z, w, h, d) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), new THREE.MeshBasicMaterial());
    m.visible = false;
    m.userData.occludes = true;
    root.add(m);
  };
  for (const p of PALACES) {
    fixed.absorb(K.PALACE[p.type](p.god), p.x, PH, p.z, p.ry, p.s);
    shade(p.x, PH, p.z, 7.5, 9, 7.5);
  }
  fixed.absorb(K.blackPalace(), KING.x, PH, KING.z, -Math.PI / 2);
  shade(KING.x, PH, 0, 22, 16, 22);
  shade(KING.x + 2, PH + 16, 0, 8, 12, 8);
  fixed.absorb(K.arena(ARENA.r), ARENA.x, PH, ARENA.z, -Math.PI / 2);
  shade(ARENA.x, PH, 0, 18, 4, 18);
  for (const [x, z] of FOUNTAINS) fixed.absorb(K.fountain(), x, PH, z, 0.39, 0.95);
  for (const [x, z] of GALLERIES) fixed.absorb(K.gallery(6), x, PH, z, Math.PI / 2);

  // la puerta y la escalinata que sube desde la ciudad
  fixed.absorb(K.gate(GATE.w), GATE.x - 0.4, PH, 0, -Math.PI / 2);
  const ramp = new Pieza(), S = 30;
  for (let i = 0; i < S; i++) ramp.box(i % 2 ? 'claro' : 'piedra', GATE.w, PH * (1 - i / S), GATE.run / S, 0, 0, (i + 0.5) * (GATE.run / S));
  for (const k of [-1, 1]) {
    ramp.along('piedra', [[0, 0], [GATE.run + 1.4, 0], [GATE.run + 1.4, 1.2], [1.6, PH + 0.9], [0, PH + 0.9]], -0.6, 0.6, k * (GATE.w / 2 + 0.6));
    for (let i = 0; i < 6; i++) {
      const z = 1.4 + i * 6, y = PH * (1 - z / (GATE.run + 1.4)) + 1.2;
      ramp.box('claro', 1.5, y + 1.1, 1.5, k * (GATE.w / 2 + 0.6), 0, z).lathe('bronce', [[0.22, 0], [0.6, 0.5], [0.62, 0.75], [0, 0.76]], k * (GATE.w / 2 + 0.6), y + 1.1, z, 9);
      ramp.plant('mata', k * (GATE.w / 2 + 0.6), y + 1.75, z, 0.85);
    }
  }
  fixed.absorb(ramp, GATE.x - 1.6, 0, 0, -Math.PI / 2);

  // la muralla: tramos iguales, con torres y estandartes
  const runs = 68, fine = [];
  let len = 0;
  for (let i = 0; i <= 2000; i++) {
    const a = Math.PI + (i / 2000) * TAU, p = [Math.cos(a) * RX, Math.sin(a) * RZ];
    if (i) len += Math.hypot(p[0] - fine[i - 1].p[0], p[1] - fine[i - 1].p[1]);
    fine.push({ p, len });
  }
  const mark = (d) => fine.find((f) => f.len >= d)?.p ?? fine.at(-1).p;
  const open = GATE.w / 2 + 3.2, L = (len - open * 2) / runs, walls = [], towers = [], flags = [], vines = [];
  for (let i = 0; i < runs; i++) {
    const [ax, az] = mark(open + i * L), [bx, bz] = mark(open + (i + 1) * L), x = (ax + bx) / 2, z = (az + bz) / 2;
    const out = Math.atan2(x / RX ** 2, z / RZ ** 2), o = (d) => [x + Math.sin(out) * d, z + Math.cos(out) * d];
    walls.push({ x, y: PH, z, ry: out, s: [Math.hypot(bx - ax, bz - az) / L, 1, 1] });
    if (i && i % 4 === 0) towers.push({ x: ax, y: PH, z: az, ry: out });
    else if (i % 4 === 2) {
      const [fx, fz] = o(0.72);
      flags.push({ x: fx, y: PH + 4.5, z: fz, ry: out, tint: new THREE.Color(GODS[(i * 5) % 14][0]) });
    }
    if (r() < 0.6) {
      const [vx, vz] = o(0.75);
      vines.push({ x: vx + (r() - 0.5) * 2, y: PH + 4.6, z: vz, ry: out, s: 1.1 + r() * 0.8 });
    }
  }
  root.add(K.wallRun(L).instances(mats, walls), K.wallTower().instances(mats, towers));
  const banner = K.piece((p) => p.flag(GODS.length * 3, 0, 0, 0, 0, 1.3, 4.6)); // blanco: lo tiñe cada uno
  root.add(banner.instances(mats, flags));
  const poles = K.piece((p) => p.pennant(GODS.length * 3, 0, 7.2, 0, 2.6));
  root.add(poles.instances(mats, towers.map((t, i) => ({ ...t, ry: 0.5, tint: new THREE.Color(GODS[(i * 3) % 14][0]) }))));

  /* ---------- plantas ---------- */

  const plants = Object.fromEntries(Object.keys(K.PLANTS).map((k) => [k, []]));
  const grow = (kind, x, y, z, s = 1, color = null, ry = r() * TAU) => plants[kind].push({ x, y, z, ry, s, tint: color ?? tint(kind === 'palma' ? '#5f9f3e' : '#4f8f3c', 0.35) });
  for (const p of fixed.plants ?? []) grow(p.kind, p.x, p.y, p.z, p.s, p.kind === 'mata' || p.kind === 'enredadera' ? tint(p.kind === 'mata' ? pick(BLOOMS) : pick(['#7fbf55', '#ff78ba', '#8fc95c', '#c98af0'])) : null, p.kind === 'enredadera' ? p.ry : undefined);
  for (const v of vines) plants.enredadera.push({ ...v, tint: tint(pick(['#6fae4a', '#7fbf55', '#ff6fb5', '#6fae4a'])) });
  const busy = (x, z, pad) => Math.abs(z) < 3.4 + pad || Math.hypot(x - ARENA.x, z) < ARENA.r + 3 + pad || (Math.abs(z) < 16.5 + pad && x > KING.x - 27 - pad) ||
    PALACES.some((p) => {
      const c = Math.cos(p.ry), s = Math.sin(p.ry), dx = x - p.x, dz = z - p.z, u = dx * c - dz * s, v = dx * s + dz * c;
      return (Math.abs(u) < 6.6 + pad && Math.abs(v) < 5.2 + pad) || (Math.abs(u) < 1.4 + pad && v > 0 && v < 11);
    }) || FOUNTAINS.some(([a, b]) => Math.hypot(a - x, b - z) < 5.5 + pad) || (Math.abs(Math.hypot(x / RING.rx, z / RING.rz) - 1) * 30 < 1.8 + pad) || (x < -39 && Math.abs(z) < 7 + pad) || GALLERIES.some(([a, b]) => Math.abs(a - x) < 2.4 + pad && Math.abs(b - z) < 6.4 + pad);
  for (let i = 0; i < (LITE ? 900 : 1700); i++) {
    const a = r() * TAU, d = Math.sqrt(r()), x = Math.cos(a) * d * (RX - 2.4), z = Math.sin(a) * d * (RZ - 2.4), edge = d > 0.86, pad = edge ? 0.2 : 0.9;
    if (busy(x, z, pad)) continue;
    const q = r();
    if (edge) q < 0.3 ? grow('palma', x, PH, z, 0.9 + r() * 0.5) : q < 0.62 ? grow('arbol', x, PH, z, 0.9 + r() * 0.5, tint(pick(BLOOMS))) : grow('mata', x, PH, z, 0.9 + r(), tint(pick(BLOOMS)));
    else if (q < 0.1) grow('arbol', x, PH, z, 0.8 + r() * 0.4, tint(pick(BLOOMS)));
    else if (q < 0.2) grow('cipres', x, PH, z, 0.8 + r() * 0.4, tint('#3f7a3c', 0.3));
    else if (q < 0.28) grow('mata', x, PH, z, 0.7 + r() * 0.5, tint(pick(BLOOMS)));
  }
  // cipreses en fila junto al eje y alrededor del anfiteatro
  for (let x = -1; x < KING.x - 27; x += 3) for (const k of [-1, 1]) grow('cipres', x, PH, k * 4.2, 0.85, tint('#3f7a3c', 0.2));
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU, x = ARENA.x + Math.cos(a) * (ARENA.r + 3.7), z = Math.sin(a) * (ARENA.r + 3.7);
    if (Math.abs(z) > 4) i % 2 ? grow('cipres', x, PH, z, 0.8, tint('#3f7a3c', 0.2)) : grow('mata', x, PH, z, 1, tint(pick(BLOOMS)));
  }
  // el acantilado, con matas en las cornisas y palmeras al pie
  for (let i = 0; i < (LITE ? 150 : 340); i++) {
    const a = r() * TAU, t = 0.12 + r() * 0.88, out = 2.4 + t * 8, x = Math.cos(a) * (RX + out), z = Math.sin(a) * (RZ + out);
    if (x < -RX && Math.abs(z) < 7) continue;
    if (t > 0.86 && r() < 0.6) grow('palma', x + Math.cos(a) * 3, 0, z + Math.sin(a) * 3, 1 + r() * 0.6);
    else plants.selva.push({ x, y: PH * (1 - t) - 0.9, z, ry: r() * TAU, s: 0.4 + r() * 0.55, tint: tint(pick(['#4f8f3c', '#6aa548', '#3f7f3a']), 0.3) });
  }

  /* ---------- T'Telir, al pie de la meseta ---------- */

  const homes = K.HOMES.map(() => []);
  const wards = Array.from({ length: 60 }, () => [(r() - 0.5) * 330, (r() - 0.5) * 330, Math.floor(r() * ROOFS.length)]);
  const step = LITE ? 4.4 : 3.5;
  for (let gx = -48; gx <= 48; gx++) for (let gz = -48; gz <= 48; gz++) {
    if (gx % 6 === 0 || gz % 5 === 0) continue; // calles
    const u = gx * step, v = gz * step, ta = 0.16, x = u * Math.cos(ta) - v * Math.sin(ta) + (r() - 0.5) * 0.4, z = u * Math.sin(ta) + v * Math.cos(ta) + (r() - 0.5) * 0.4, d = Math.hypot(x, z);
    if (d > 156 || Math.hypot(x / (RX + 14.5), z / (RZ + 14.5)) < 1 || (x < -RX && Math.abs(z) < 7.5)) continue;
    if (!onLand(x, z) || (z < 60 && x > -40 && shoreAt(x, z) < 5)) continue;
    if (r() < 0.05) {
      r() < 0.5 ? grow('palma', x, 0, z, 0.9 + r() * 0.4) : grow('arbol', x, 0, z, 0.9 + r() * 0.4, tint(pick(BLOOMS)));
      continue;
    }
    let best = 1e9, fam = 0;
    for (const [wx, wz, k] of wards) {
      const q = Math.hypot(wx - x, wz - z) + r() * 7;
      if (q < best) [best, fam] = [q, k];
    }
    const s = 0.95 + r() * 0.28;
    homes[r() < 0.56 ? 0 : r() < 0.7 ? 1 : 2].push({ x, z, ry: -ta + Math.floor(r() * 4) * (Math.PI / 2), s: [s, s * (0.8 + r() * 0.6), s], tint: tint(pick(r() < 0.22 ? ROOFS[7] : ROOFS[fam]), 0.16) });
  }
  K.HOMES.forEach(([walls2, roof], i) => root.add(walls2.instances(mats, homes[i].map(({ tint: _, ...o }) => o)), roof.instances(mats, homes[i])));
  // la selva alrededor de la ciudad
  for (let i = 0; i < (LITE ? 500 : 1300); i++) {
    const a = r() * TAU, d = 160 + r() ** 1.6 * 120, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (onLand(x, z) && shoreAt(x, z) > 4) plants.monte.push({ x, y: -0.6, z, ry: r() * TAU, s: 1 + r() * 1.6, tint: tint(pick(['#3f7f3a', '#4f8f3c', '#5f9a40', '#356f38']), 0.3) });
  }
  // islas en la bahía
  for (const [x, z, s] of [[330, -190, 26], [430, -60, 18], [240, -250, 12], [560, -210, 34], [290, -40, 9]]) {
    const g = new THREE.SphereGeometry(s, 36, 20), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 0.7 + n(p.getX(i) / s * 2 + x, p.getY(i) / s * 2, p.getZ(i) / s * 2 + 30) * 0.7;
      p.setXYZ(i, p.getX(i) * k * 1.5, p.getY(i) * k * 0.55, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    lay(g.translate(x, -1.5, z), mats.selva);
  }

  root.add(fixed.group(mats, { occludes: false }), quay.group(mats, { occludes: false }));
  const guards = STATUES.map(([x, z]) => ({ x, y: PH, z, ry: z > 0 ? Math.PI : 0 }));
  root.add(K.warrior().instances(mats, guards));
  for (const [kind, list] of Object.entries(plants)) root.add(K.PLANTS[kind]().instances(mats, list));

  /* ---------- barcos ---------- */

  const moored = new Pieza();
  for (const [x, z, ry, s] of boats) moored.absorb(K.ship(tone(Math.floor(r() * 14))), x, -0.5, z, ry, s);
  root.add(moored.group(mats, { occludes: false }));
  const fleet = [[30, -118, 1.5, 0, 0.4], [95, -110, 1.9, 7, 2.6], [20, -165, 1.3, 2, -0.5], [150, -70, 1.6, 6, 0.9], [170, -160, 2.1, 10, 2.2]].map(([x, z, s, god, a]) => {
    const g = K.ship(tone(god)).group(mats, { occludes: false });
    g.scale.setScalar(s);
    root.add(g);
    return { g, x, z, a, k: 0.5 + r() * 0.5 };
  });

  /* ---------- cascadas ---------- */

  const foam = canvasTexture(THREE, 64, 256, (g, w, h) => {
    const q = rng('corte-cascada');
    for (let i = 0; i < 240; i++) {
      const x = q() * w, y = q() * h, l = 14 + q() * 60, k = Math.sin((x / w) * Math.PI);
      g.fillStyle = `rgba(${q() < 0.6 ? '240,252,255' : '150,220,232'},${0.5 * k})`;
      for (const dy of [0, -h]) g.fillRect(x, y + dy, 1 + q() * 2, l);
    }
  }, { repeat: [1, 1] });
  const spray = new THREE.MeshBasicMaterial({ map: foam, transparent: true, side: THREE.DoubleSide, depthWrite: false, color: '#ffeee6' });
  for (const a of [Math.PI * 1.27, Math.PI * 1.55, Math.PI * 0.78]) {
    const x = Math.cos(a), z = Math.sin(a), ry = Math.atan2(x / RX, z / RZ);
    const g = K.sheet((u, v) => [(u - 0.5) * (2.6 + v * 1.4), PH * (1 - v) - 0.2, 0.2 + Math.sqrt(v) * 10.5 + Math.sin(u * Math.PI) * 0.5], 4, 10, (u, v) => [u, 1 - v]);
    const m = new THREE.Mesh(g, spray);
    m.position.set(x * (RX + 0.8), 0, z * (RZ + 0.8));
    m.rotation.y = ry;
    m.renderOrder = 3;
    const pool = lay(flat(oval(4.6, 3.6, 28)), mats.agua, 0.14);
    pool.position.x = x * (RX + 13);
    pool.position.z = z * (RZ + 13);
    root.add(m);
  }

  /* ---------- el Aliento del Rey-Dios: la luz se abre en colores ---------- */

  const aura = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24, 0, TAU, 0, Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { uT: time },
    vertexShader: 'varying vec3 vN, vV, vP; void main() { vP = position; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
    fragmentShader: `
      uniform float uT; varying vec3 vN, vV, vP;
      void main() {
        float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float ring = smoothstep(0.3, 0.9, f) * (1.0 - smoothstep(0.88, 1.0, f));
        float h = f * 2.4 + uT * 0.05 + vP.y * 0.35;
        vec3 c = 0.55 + 0.45 * cos(6.2832 * (h + vec3(0.0, 0.33, 0.67)));
        gl_FragColor = vec4(c, ring * 0.2 * smoothstep(0.0, 0.18, vP.y) * (0.85 + 0.15 * sin(uT * 0.8)));
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  aura.scale.set(25, 46, 24);
  aura.position.set(KING.x + 2, PH, 0);
  aura.renderOrder = 4;
  root.add(aura);

  /* ---------- pétalos en el aire ---------- */

  const petals = (() => {
    const count = LITE ? 260 : 700, pos = new Float32Array(count * 3), col = new Float32Array(count * 3), c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      pos.set([r(), r(), r()], i * 3);
      c.set(pick(BLOOMS)).toArray(col, i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('tone', new THREE.BufferAttribute(col, 3));
    const m = new THREE.ShaderMaterial({
      uniforms: { uT: time, uPx: { value: 900 } },
      vertexShader: `uniform float uT, uPx; attribute vec3 tone; varying vec3 vC; varying float vS;
        void main() {
          vec3 p = fract(position + vec3(uT * 0.008, -uT * 0.012 * (0.6 + position.x), uT * 0.005)) * vec3(130.0, 26.0, 92.0) + vec3(-65.0, ${PH.toFixed(1)}, -46.0);
          p.x += sin(uT * 0.8 + position.y * 40.0) * 1.2; p.z += cos(uT * 0.6 + position.x * 40.0) * 1.2;
          vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(0.34 * uPx / -mv.z, 1.0, 9.0); vC = tone; vS = sin(uT * 2.0 + position.z * 60.0);
        }`,
      fragmentShader: `varying vec3 vC; varying float vS;
        void main() { vec2 q = gl_PointCoord - 0.5; q.y *= 1.4 + vS * 0.9; if (length(q) > 0.45) discard; gl_FragColor = vec4(vC, 0.9); 
        #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false,
    });
    const pts = new THREE.Points(g, m), size = new THREE.Vector2();
    pts.frustumCulled = false;
    pts.onBeforeRender = (renderer, _, camera) => (m.uniforms.uPx.value = renderer.getDrawingBufferSize(size).y * 0.5 * camera.projectionMatrix.elements[5]);
    pts.renderOrder = 5;
    return pts;
  })();
  root.add(petals);
  fuse(THREE, root);

  const labels = [
    { at: [28, PH + 58, 0], text: 'La Corte de los Dioses', sub: 'donde viven los Retornados', kind: 'title' },
    { at: [KING.x, PH + 43, 0], text: 'Palacio del Rey-Dios', sub: 'negro, el único sin color', kind: 'major' },
    { at: [ARENA.x, PH + 9, 0], text: 'Anfiteatro', sub: 'donde se reúnen los dioses', kind: 'major' },
    { at: [PALACES[9].x, PH + 13, PALACES[9].z], text: 'Palacios de los Retornados', kind: 'small' },
    { at: [GATE.x, PH + 14.5, 0], text: 'Puerta de la Corte', kind: 'small' },
    { at: [STATUES[4][0], PH + 7, -4.4], text: 'D’Denir', sub: 'guerreros de piedra', kind: 'small' },
    { at: [FOUNTAINS[0][0], PH + 6, FOUNTAINS[0][1]], text: 'Jardines', kind: 'small' },
    { at: [-108, 6, 26], text: 'T’Telir', sub: 'la ciudad, al pie de la meseta', kind: 'note' },
    { at: [70, 3, -120], text: 'Mar Brillante', kind: 'note' },
  ];

  return {
    root,
    target: new THREE.Vector3(2, PH + 6, 0),
    radius: 62,
    view: [-1, 0.42, -0.42],
    maxPolar: 1.46,
    stillShadows: true,
    toneMapping: THREE.NeutralToneMapping,
    exposure: 0.96,
    fog,
    labels,
    update(dt) {
      const t = (time.value += dt);
      air.time.value = t;
      water.uniforms.uT.value = t;
      foam.offset.y = t * 0.55;
      dome.rotation.y = t * 0.0012;
      for (const f of fleet) {
        const s = Math.sin(t * 0.03 * f.k) * 16;
        f.g.position.set(f.x + Math.cos(f.a) * s, -0.6 + Math.sin(t * 0.9 + f.x) * 0.14, f.z - Math.sin(f.a) * s);
        f.g.rotation.set(Math.sin(t * 0.7 + f.z) * 0.03, f.a, Math.sin(t * 0.8 + f.x) * 0.025);
      }
    },
  };
}
