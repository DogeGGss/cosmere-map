/**
 * Kholinar en 3D, con la misma planta que el plano (../kholinar.js): el
 * triángulo de puntas redondeadas con sus tres barrios circulares, la muralla
 * que incorpora las cuchillas de viento, una puerta en el medio de cada lado
 * y, en el norte, el palacio sobre su meseta. Las piezas están en
 * kholinar-piezas.js; el palacio es el mismo modelo, a otra escala.
 *
 * Unidades: una unidad = 10 del plano; x crece hacia el este y z hacia el
 * sur. El centro de la ciudad es el origen.
 */
import { skyTexture, LITE } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';
import { quilt } from '../../../art/piezas3d.js';
import { PLAN } from '../kholinar.js';
import { createKit, LOOKS, RIM, PH, DAIS, within } from './kholinar-piezas.js';
import { boulder } from './llanuras-roca.js';

const { C, WALL, GATES, WARDS, AVENUES, BLADES, PALACE, PARK, FALLS, LANACIN, BREACH, RIVER, FIELDS, townSpots } = PLAN;
const U = ([x, y]) => [(x - C.x) / 10, (y - C.y) / 10];
const PS = 0.19; // escala del palacio dentro de la ciudad

export function build(THREE, { look: lookName = 'peace' } = {}) {
  const look = LOOKS[lookName];
  const root = new THREE.Group();
  const r = rng('kholinar-3d');
  const kit = createKit(THREE, { unit: PS, mist: look.fog });
  const { mats } = kit;
  const add = (geo, mat, y = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  /* luz de la tarde, desde el sudoeste */
  root.add(new THREE.HemisphereLight(...look.hemi));
  const sun = new THREE.DirectionalLight(look.sunColor, look.sun);
  sun.position.set(-48, 46, 44);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 34, bottom: -34, near: 5, far: 170 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  root.add(sun, sun.target);

  /* el terreno: pasto y roca, cultivos junto al río, y la ciudad empedrada */
  const flat = (pts) => kit.mapUv(new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2));
  const floor = (geo, most) => quilt(THREE, geo, most); // en triángulos chicos: en uno enorme, lo pintado salta
  add(floor(new THREE.CircleGeometry(320, 64).rotateX(-Math.PI / 2), (x, z) => Math.max(8, Math.hypot(x, z) * 0.3)), mats.campo, -0.16);
  for (const f of FIELDS) add(flat(f.map(U)), mats.cultivo, -0.11);
  const wall = WALL.map(U);
  add(floor(flat(wall), () => 5), mats.tierra);
  /**
   * Todo lo empedrado va a la misma altura, con las lajas ubicadas por su lugar
   * en el mundo: donde una calle cruza a otra o a una plaza, las dos dibujan
   * exactamente lo mismo.
   */
  const pave = (geo) => {
    const { position: p, uv } = geo.attributes;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 1.7, -p.getZ(i) * 1.7);
    return add(geo, mats.losa, 0.04);
  };
  const smooth = (pts, n) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))).getPoints(n).map((p) => [p.x, p.z]);
  const water = mats.agua.clone();
  if (look.void) water.color.set('#5a6484');
  add(kit.ribbon(smooth([[1900, 420], [1300, 250], ...RIVER, [700, -160], [560, -700]].map(U), 90), 1.6, 0), water, -0.04);

  // peñascos y matas de plantas de roca, desperdigados por el campo
  const rocks = [[0, 0, 0.62, 0.8], [1.9, 0.6, 0.85, 0.7], [0.8, 2.2, 0.45, 1], [2.6, 1.1, 1.1, 0.85]].map(([ax, az, h, d]) =>
    kit.piece((p) => p.add('roca', boulder(THREE, 1).rotateX(ax).rotateZ(az).scale(1, h, d))));
  const scatter = (list) => rocks.forEach((p, i) => root.add(p.instances(mats, list.filter((_, k) => k % rocks.length === i))));
  const bush = kit.piece((p) => p.add('hoja', new THREE.IcosahedronGeometry(0.4, 1).scale(1, 0.6, 1)));
  const wild = (count, s0, s1) => Array.from({ length: count }, () => {
    const a = r() * 6.3, d = 33 + Math.pow(r(), 1.5) * 90;
    return { x: Math.cos(a) * d, y: -0.18, z: Math.sin(a) * d, ry: r() * 6, s: s0 + r() * r() * s1 };
  });
  scatter(wild(190, 0.12, 1.5));
  root.add(bush.instances(mats, wild(260, 0.5, 1.4)));

  /* calles, y los caminos que salen de las puertas */
  for (const a of AVENUES) pave(kit.ribbon(a.map(U), 0.62, 0));
  for (const { a, p } of GATES) {
    const [x, z] = U(p);
    add(kit.ribbon(smooth([[x, z], [x + Math.cos(a) * 14, z + Math.sin(a) * 14], [x + Math.cos(a + 0.25) * 60, z + Math.sin(a + 0.25) * 60]], 20), 0.9, 0), mats.tierra, -0.07);
  }
  const disc = (x, z, rad) => new THREE.CircleGeometry(rad, 40).rotateX(-Math.PI / 2).translate(x, 0, z);

  /* la muralla: tramos entre puertas (y la brecha, si la ciudad cayó) */
  const gates = GATES.map(({ a, p, plaza }) => ({ a, p: U(p), plaza: U(plaza) }));
  const fine = [];
  let breach = null;
  WALL.forEach((_, i) => {
    const [ax, az] = wall[i], [bx, bz] = wall[(i + 1) % wall.length], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2);
    const broken = look.void && i >= BREACH[0] && i < BREACH[1];
    if (broken && !breach) breach = [(ax + bx) / 2, (az + bz) / 2];
    for (let k = 0; k < n; k++) {
      const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
      fine.push(broken || gates.some(({ p }) => Math.hypot(p[0] - x, p[1] - z) < 2.2) ? null : [x, z]);
    }
  });
  const first = fine.indexOf(null);
  const runs = [[]];
  for (const p of [...fine.slice(first), ...fine.slice(0, first)]) p ? runs.at(-1).push(p) : runs.at(-1).length && runs.push([]);
  const walls = new kit.Pieza();
  for (const run of runs) {
    if (run.length < 4) continue;
    const step = Math.round(1.7 / 0.2);
    walls.use(kit.rampart(run.filter((_, i) => i % step === 0 || i === run.length - 1)), 0, 0, 0);
  }
  root.add(walls.group(mats, { occludes: false }));
  const towers = wall.map(([x, z], i) => ({ x, z, i, ry: -Math.atan2(z, x) })).filter(({ x, z, i }) => i % 5 === 3 && !gates.some(({ p }) => Math.hypot(p[0] - x, p[1] - z) < 3.4) && !(look.void && i >= BREACH[0] && i <= BREACH[1]));
  root.add(kit.wallTower().instances(mats, towers));
  root.add(kit.gate().instances(mats, gates.map(({ a, p }) => ({ x: p[0], z: p[1], ry: Math.PI / 2 - a }))));
  if (breach) {
    const rubble = kit.piece((p) => p.add('piedra', new THREE.DodecahedronGeometry(0.4)));
    root.add(rubble.instances(mats, Array.from({ length: 70 }, () => ({ x: breach[0] + (r() - 0.5) * 7, y: r() * 0.25, z: breach[1] + (r() - 0.5) * 4.5, ry: r() * 6, s: 0.4 + r() * 1.3 }))));
  }

  /*
   * Las cuchillas de viento: la punta mira al oeste, a favor de las tormentas.
   * No hay dos iguales: cambian la forma, el alto, el grosor y las capas. A
   * algunas les creció al lado una más chica, y al pie tienen lo que se les cayó.
   * Arriba de las más anchas vive gente.
   */
  const rb = rng('kh-cuchillas-3d'), fallen = [], aloft = [];
  const stand = (piece, x, z, ry) => {
    const b = piece.group(mats);
    b.position.set(x, -0.2, z);
    b.rotation.y = ry;
    root.add(b);
    const s = Math.sin(ry), c = Math.cos(ry);
    return ([u, v, w]) => [x + u * c + w * s, v - 0.2, z - u * s + w * c];
  };
  const OUTER = ['aleta', 'lomo', 'gemela', 'rota', 'vela', 'sierra', 'lomo', 'aleta', 'rota', 'gemela', 'sierra', 'vela'], INNER = ['vela', 'sierra', 'aleta', 'rota', 'gemela'];
  BLADES.forEach(([x, y, l, w, a], i) => {
    const inner = i - (BLADES.length - INNER.length), out = inner < 0;
    const L = (l / 10) * (0.96 + rb() * 0.16), H = L * (out ? 0.46 + rb() * 0.2 : 0.4 + rb() * 0.14), T = (w / 10) * (1.6 + rb() * 0.45);
    const [bx, bz] = U([x, y]), ry = -a + (Math.cos(a) > 0 ? Math.PI : 0);
    const piece = kit.blade(L, H, T, `kh-cuchilla${i}`, out ? OUTER[i % OUTER.length] : INNER[inner]);
    const local = stand(piece, bx, bz, ry);
    for (const p of piece.perches) if (rb() < 0.8) aloft.push([...local(p), ry]);
    const d = Math.hypot(bx, bz), nx = bx / d, nz = bz / d;
    if (out && rb() < 0.62) {
      const k = 0.26 + rb() * 0.2, along = (rb() - 0.5) * L * 0.7, off = T * 0.5 + 0.5 + rb() * 0.9;
      stand(kit.blade(L * k, H * k * (0.9 + rb() * 0.5), T * k * 1.5, `kh-hija${i}`, OUTER[(i * 5 + 3) % OUTER.length]), bx + nx * off + Math.cos(a) * along, bz + nz * off + Math.sin(a) * along, ry + (rb() - 0.5) * 0.5);
    }
    if (out) for (let q = 0; q < 9; q++) {
      const along = (rb() - 0.5) * L * 1.05, off = T * 0.5 + 0.15 + rb() * rb() * 2.2;
      fallen.push({ x: bx + nx * off + Math.cos(a) * along, y: -0.14, z: bz + nz * off + Math.sin(a) * along, ry: rb() * 6, s: 0.08 + rb() * rb() * 0.5 });
    }
  });
  scatter(fallen);

  /* el palacio y el Estrado del Monasterio, sobre la meseta */
  const [px, pz] = U([PALACE.x, PALACE.y]);
  const palace = new THREE.Group();
  const { meseta, edificios } = kit.complex({ lite: true });
  palace.add(meseta.group(mats, { occludes: false }), edificios.group(mats));
  palace.scale.setScalar(PS);
  palace.position.set(px + 6 * PS, 0, pz);
  root.add(palace);
  const onPlateau = (x, z) => within(((x - palace.position.x) / PS) * 0.87, ((z - pz) / PS) * 0.84, RIM);
  pave(kit.ribbon([[px, pz + 4.6], [px, pz + 9]], 0.8, 0));

  /* parque, plazas, cataratas y monumento */
  const park = [U([PARK.x, PARK.y])[0] - 2.2, U([PARK.x, PARK.y])[1]], PR = PARK.r / 10;
  pave(disc(...park, PR + 0.16));
  add(kit.mapUv(disc(...park, PR)), mats.pasto, 0.07);
  pave(disc(0, 0, 1.75));
  const spot = (piece, [x, z], s, ry = 0) => {
    const g = piece.group(mats);
    g.position.set(x, 0.05, z);
    g.rotation.y = ry;
    g.scale.setScalar(s);
    root.add(g);
  };
  spot(kit.fountain(), [0, 0], 0.42);
  const falls = U([FALLS.x, FALLS.y]), lanacin = U([LANACIN.x, LANACIN.y]);
  pave(disc(...falls, 1.95));
  spot(kit.falls(), falls, 0.58);
  pave(disc(...lanacin, 1.2));
  spot(kit.monument(), lanacin, 0.62, -0.5);
  // las plazas de las puertas, con sus puestos de mercado
  const stalls = [];
  for (const { plaza: [x, z] } of gates) {
    pave(disc(x, z, 1.95));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      stalls.push({ x: x + Math.cos(a) * 1.35, y: 0.05, z: z + Math.sin(a) * 1.35, ry: -a + Math.PI / 2, tint: new THREE.Color(['#ffffff', '#f2d9a0', '#a9c4e0'][i % 3]) });
    }
  }
  kit.houseKinds(); // deja listos los materiales de fachada
  const stall = kit.piece((p) => {
    p.box('madera', 0.34, 0.16, 0.2);
    p.along('toldo', [[0.2, 0.3], [0.2, 0.33], [-0.18, 0.42], [-0.18, 0.39]], -0.22, 0.22);
    for (const s of [-1, 1]) p.box('madera', 0.03, 0.34, 0.03, s * 0.19, 0, 0.15);
  });
  root.add(stall.instances(mats, stalls));

  /* las casas y los árboles, en los mismos lugares que en el plano */
  const { spots, trees } = townSpots();
  const kinds = kit.houseKinds();
  const lists = kinds.map(() => []);
  const clear = (x, z) => !onPlateau(x, z) && Math.hypot(x - park[0], z - park[1]) > PR + 0.6 && Math.hypot(x - px, z - pz - 7) > 1;
  spots.forEach(([sx, sy, w, , a], i) => {
    const [x, z] = U([sx, sy]);
    if (!clear(x, z) || (LITE && i % 2)) return;
    // casas ricas cerca del palacio, depósitos junto a las puertas, negocios sobre todo en los barrios
    const rich = Math.max(0, 1 - Math.hypot(x - px, z - pz) / 15), dock = gates.some(({ p }) => Math.hypot(p[0] - x, p[1] - z) < 6);
    const pick = r();
    const t = pick < 0.14 + rich * 0.6 ? 1 : pick < 0.3 + rich * 0.6 ? 2 : pick > (dock ? 0.72 : 0.95) ? 3 : 0;
    lists[t].push({ x, y: 0.02, z, ry: -a + (r() < 0.5 ? Math.PI : 0), s: [w / 8, (w / 8) * (0.85 + r() * 0.4), w / 8.6], tint: new THREE.Color().setHSL(0.08, 0.16, 0.8 + r() * 0.2) });
  });
  aloft.forEach(([x, y, z, ry], i) => lists[i % 3 ? 0 : 1].push({ x, y, z, ry, s: 0.72, tint: new THREE.Color().setHSL(0.08, 0.16, 0.92) }));
  kinds.forEach((h, i) => root.add(h.piece.instances(mats, lists[i])));
  const tree = kit.piece((p) => {
    p.box('madera', 0.07, 0.22, 0.07);
    p.add('hoja', new THREE.IcosahedronGeometry(0.26, 1).scale(1, 1.15, 1), kit.place(0, 0.42, 0));
  });
  const woods = trees.map((t) => U(t)).filter(([x, z]) => clear(x, z));
  for (let i = 0; i < 46; i++) {
    const a = r() * 6.3, d = Math.sqrt(r()) * (PR - 0.2);
    if (Math.abs(Math.sin(a)) * d > 0.18) woods.push([park[0] + Math.cos(a) * d, park[1] + Math.sin(a) * d]);
  }
  root.add(tree.instances(mats, woods.map(([x, z]) => ({ x, z, ry: r() * 6, s: 0.8 + r() * 0.6 }))));

  /* la ocupación: sombras violetas sobre el palacio y un barrio */
  const glows = [];
  if (look.void) {
    for (const [x, y, z, power, rad] of [[px + 1, 6.5, pz + 2, 70, 7], [...U(WARDS[2]).slice(0, 1), 4, U(WARDS[2])[1], 40, 6]]) {
      const light = new THREE.PointLight('#a35cff', power, 22, 1.6);
      light.position.set(x, y, z);
      const haze = new THREE.Mesh(new THREE.SphereGeometry(rad, 32, 16), new THREE.MeshBasicMaterial({ color: '#4a1f7a', transparent: true, opacity: 0.16, depthWrite: false }));
      haze.scale.set(1.2, 0.6, 1);
      haze.position.set(x, 1, z);
      root.add(light, haze);
      glows.push([light, haze, power]);
    }
  }

  const west = gates.reduce((a, b) => (b.p[0] < a.p[0] ? b : a));
  const labels = [
    { at: [0, 12, -24], text: 'Kholinar', sub: look.void ? 'ocupada por los cantores y los Fusionados' : 'una ciudad del alba', kind: 'title' },
    { at: [px, 7.4, pz - 1], text: 'Palacio de Kholinar', place: 'palacio-kholinar', tip: 'La residencia de los reyes, sobre la meseta' },
    { at: [palace.position.x + DAIS.x * PS, PH * PS + 2.6, pz], text: 'Estrado del Monasterio', sub: 'la Puerta Juramentada', kind: 'small' },
    { at: [park[0], 1.8, park[1]], text: 'Parque del Hacedor de Soles', kind: 'small' },
    { at: [falls[0], 2.6, falls[1]], text: 'Cataratas Imposibles', kind: 'small' },
    { at: [lanacin[0], 2.9, lanacin[1]], text: 'Monumento Lanacin', kind: 'small' },
    { at: [west.p[0], 4, west.p[1]], text: 'Puerta de la muralla', sub: 'una en cada lado', kind: 'note' },
    { at: [U(WARDS[1])[0] + 11.5, 6.5, U(WARDS[1])[1] + 3], text: 'Cuchillas de viento', sub: 'protegen a la ciudad de las tormentas', kind: 'small' },
    { at: [U(RIVER[2])[0], 0.8, U(RIVER[2])[1]], text: 'Río Corredor del Viento', kind: 'note' },
    ...(breach ? [{ at: [breach[0], 2.4, breach[1]], text: 'La brecha', sub: 'la abrió un truenoclasto', kind: 'small' }] : []),
  ];

  let t = 0;
  const reach = Math.max(...wall.map(([x, z]) => Math.hypot(x, z))) + 3, high = Math.max(...BLADES.map(([, , l]) => l)) * 0.092;
  return {
    root,
    target: new THREE.Vector3(0, 0.5, -1),
    radius: 25,
    view: [-0.32, 0.6, 1],
    maxPolar: 1.4,
    sky: skyTexture(THREE, ...look.sky),
    fog: new THREE.Fog(look.fog, 95, 300),
    exposure: look.exposure,
    toneMapping: THREE.NeutralToneMapping,
    stillShadows: true,
    labels,
    /** Cuánto lugar libre hay alrededor de la cámara: cuanto más, mejor distingue lo que está casi en el mismo plano. */
    clearance: ({ x, y, z }) => 0.9 * Math.min(Math.hypot(Math.max(0, Math.hypot(x, z) - reach), Math.max(0, y - high)), Math.max(0, y - 1.4)),
    update(dt) {
      t += dt;
      glows.forEach(([light, haze, power], i) => {
        light.intensity = power * (1 + Math.sin(t * 1.1 + i) * 0.25);
        haze.material.opacity = 0.15 + Math.sin(t * 0.7 + i) * 0.04;
      });
    },
  };
}
