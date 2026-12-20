/**
 * Luthadel en 3D, con la misma planta que el plano (../luthadel.js): la
 * muralla de contorno irregular con sus ocho puertas, el río Channerel, las
 * avenidas, los barrios skaa apretados y oscuros, las fortalezas de las
 * grandes casas con sus vitrales y, al este del río, Kredik Shaw. Cae ceniza
 * y las brumas se juntan a ras del suelo.
 *
 * Unidades: una unidad = 10 del plano; x crece hacia el este y z hacia el sur.
 */
import { canvasTexture, skyTexture } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';
import { roughen } from '../../../art/svg.js';
import { L, ls, WALL, RIVER, KREDIK, FOUNTAIN, GATES, AVENUES, SPOTS, inside, nearRiver } from '../luthadel.js';
import { kredikShaw, lights, ashfall, mists, ASH_LOOK } from './kredik-shaw.js';

const P = ([x, y]) => [(x - 500) / 10, (y - 320) / 10];
const KS = 0.27; // escala de Kredik Shaw dentro de la ciudad

/** Distancia de un punto a una polilínea (en unidades del plano). */
function distToLine(x, y, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
    best = Math.min(best, Math.hypot(x - (ax + t * (bx - ax)), y - (ay + t * (by - ay))));
  }
  return best;
}

/** Una cinta sobre el suelo a lo largo de una línea (calles, el río). */
function ribbon(THREE, pts, width, y) {
  const pos = [], idx = [];
  pts.forEach(([x, z], i) => {
    const [px, pz] = pts[Math.max(0, i - 1)], [nx, nz] = pts[Math.min(pts.length - 1, i + 1)];
    const dx = nx - px, dz = nz - pz, len = Math.hypot(dx, dz) || 1;
    const ox = (-dz / len) * (width / 2), oz = (dx / len) * (width / 2);
    pos.push(x + ox, y, z + oz, x - ox, y, z - oz);
    if (i) idx.push((i - 1) * 2, i * 2, (i - 1) * 2 + 1, (i - 1) * 2 + 1, i * 2, i * 2 + 1);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function ashGround(THREE, color, seed, repeat) {
  const r = rng(seed);
  return canvasTexture(THREE, 256, 256, (g, w, h) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = `rgba(${r() < 0.6 ? '15,12,10' : '160,145,135'},${r() * 0.12})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
    }
  }, { repeat: [repeat, repeat] });
}

/** Fortaleza de una gran casa: patio amurallado, torre central con vitrales y cuatro torres de esquina. */
function keep(THREE, [x, z], size, mats) {
  const g = new THREE.Group();
  const add = (m) => {
    m.castShadow = m.receiveShadow = true;
    m.userData.occludes = true;
    g.add(m);
    return m;
  };
  const wall = new THREE.Mesh(new THREE.BoxGeometry(size * 2.4, 0.9, size * 2.4), mats.stone);
  wall.position.y = 0.45;
  add(wall);
  const court = new THREE.Mesh(new THREE.BoxGeometry(size * 2.1, 0.06, size * 2.1), mats.court);
  court.position.y = 0.92;
  g.add(court);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(size, size * 4.2, size), [mats.glass, mats.glass, mats.stone, mats.stone, mats.glass, mats.glass]);
  tower.position.y = size * 2.1;
  add(tower);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(size * 0.78, size * 1.6, 4), mats.roof);
  cap.rotation.y = Math.PI / 4;
  cap.position.y = size * 4.2 + size * 0.8;
  add(cap);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.28, size * 0.3, size * 2.6, 8), mats.stone);
    t.position.set(sx * size * 1.1, size * 1.3, sz * size * 1.1);
    add(t);
    const c = new THREE.Mesh(new THREE.ConeGeometry(size * 0.34, size * 0.9, 8), mats.roof);
    c.position.set(sx * size * 1.1, size * 2.6 + size * 0.45, sz * size * 1.1);
    add(c);
  }
  g.position.set(x, 0, z);
  return g;
}

export function build(THREE) {
  const root = new THREE.Group();
  lights(THREE, root, { span: 60 });

  const mats = {
    stone: new THREE.MeshStandardMaterial({ color: '#4a403b', roughness: 0.85 }),
    court: new THREE.MeshStandardMaterial({ color: '#6a5c52', roughness: 1 }),
    roof: new THREE.MeshStandardMaterial({ color: '#2a2524', roughness: 0.55, metalness: 0.3 }),
    glass: new THREE.MeshStandardMaterial({
      map: canvasTexture(THREE, 64, 256, (g, w, h) => {
        g.fillStyle = '#3e3532';
        g.fillRect(0, 0, w, h);
        const cols = ['#c83c32', '#2f6ad0', '#e2b03a', '#3da06a', '#9a4cc8'];
        for (let y = 30; y < h - 30; y += 60) for (let x = 10; x < w - 10; x += 22) {
          g.fillStyle = cols[(x + y) % cols.length];
          g.fillRect(x, y, 10, 34);
        }
      }),
      roughness: 0.6,
      emissive: '#ffffff',
      emissiveIntensity: 0.55,
    }),
  };
  mats.glass.emissiveMap = mats.glass.map;

  // el suelo: ceniza afuera, adoquines ennegrecidos adentro
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ashGround(THREE, '#3a302b', 'lu-suelo', 60), roughness: 1 }));
  ground.receiveShadow = true;
  root.add(ground);
  const wallPts = roughen(WALL, { seed: 'luth-muro-3d', depth: 2, amount: 0.04, closed: true }).map(P);
  const inner = new THREE.Mesh(
    new THREE.ShapeGeometry(new THREE.Shape(wallPts.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: ashGround(THREE, '#4a3f39', 'lu-adentro', 0.6), roughness: 1 }),
  );
  inner.position.y = 0.02;
  inner.receiveShadow = true;
  root.add(inner);

  // el río y las avenidas
  const riverPts = roughen(RIVER, { seed: 'channerel-3d', depth: 3, amount: 0.04, closed: false }).map(P);
  const river = new THREE.Mesh(ribbon(THREE, riverPts, 2.4, 0.05), new THREE.MeshStandardMaterial({ color: '#40342f', roughness: 0.2, metalness: 0.55 }));
  river.receiveShadow = true;
  root.add(river);
  const avenues = AVENUES.map((a) => ls(a));
  const roadMat = new THREE.MeshStandardMaterial({ color: '#5d5048', roughness: 1 });
  for (const a of avenues) {
    const m = new THREE.Mesh(ribbon(THREE, a.map(P), 0.85, 0.04), roadMat);
    m.receiveShadow = true;
    root.add(m);
  }

  // la muralla, con torres en las esquinas y las ocho puertas
  for (let i = 0; i < wallPts.length; i++) {
    const [ax, az] = wallPts[i], [bx, bz] = wallPts[(i + 1) % wallPts.length];
    const len = Math.hypot(bx - ax, bz - az);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(len + 0.3, 2.2, 0.55), mats.stone);
    seg.position.set((ax + bx) / 2, 1.1, (az + bz) / 2);
    seg.rotation.y = -Math.atan2(bz - az, bx - ax);
    seg.castShadow = seg.receiveShadow = true;
    root.add(seg);
  }
  for (const pt of WALL) {
    const [x, z] = P(pt);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 3, 8), mats.stone);
    t.position.set(x, 1.5, z);
    t.castShadow = true;
    root.add(t);
  }
  const gates = GATES.map(([name, gx, gy]) => {
    const [x, z] = P(L(gx, gy));
    const h = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.4, 1.7), mats.stone);
    h.position.set(x, 1.7, z);
    h.castShadow = true;
    root.add(h);
    const c = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.2, 4), mats.roof);
    c.rotation.y = Math.PI / 4;
    c.position.set(x, 4, z);
    root.add(c);
    return { name, x, z };
  });

  // las fortalezas de las grandes casas
  const keeps = [['Fortaleza Venture', 1.15], ['Fortaleza Lekal', 0.95], ['Fortaleza Erikeller', 0.9]].map(([name, size]) => {
    const [, sx, sy] = SPOTS.find((s) => s[0] === name);
    const pos = P(L(sx, sy));
    root.add(keep(THREE, pos, size, mats));
    return { name, pos, size };
  });

  // la Plaza de la Fuente
  const [fx, fz] = P(FOUNTAIN);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(1.9, 32).rotateX(-Math.PI / 2), mats.court);
  plaza.position.set(fx, 0.05, fz);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.7, 0.3, 20), mats.stone);
  basin.position.set(fx, 0.15, fz);
  root.add(plaza, basin);

  // Kredik Shaw, a escala
  const [kx, kz] = P(KREDIK);
  const ks = kredikShaw(THREE, { simple: true });
  ks.scale.setScalar(KS);
  ks.position.set(kx, 0, kz);
  root.add(ks);

  // las casas: un mar de techos oscuros, más apretados en los barrios skaa
  const r = rng('lu-casas-3d');
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const N = 3600;
  const houses = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.95 }), N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  const yAxis = new THREE.Vector3(0, 1, 0);
  let k = 0;
  for (let tries = 0; k < N && tries < 40000; tries++) {
    const x = 60 + r() * 880, y = 90 + r() * 510;
    if (!inside(x, y) || nearRiver(x, y)) continue;
    if (Math.hypot((x - KREDIK[0]) / 1.3, y - KREDIK[1]) < 66 || Math.hypot(x - FOUNTAIN[0], y - FOUNTAIN[1]) < 22) continue;
    if (keeps.some(({ pos, size }) => Math.hypot((x - 500) / 10 - pos[0], (y - 320) / 10 - pos[1]) < size * 1.6 + 0.5)) continue;
    if (avenues.some((a) => distToLine(x, y, a) < 7)) continue;
    // cerca de la muralla, casas más chicas y pegadas; hacia el centro, más altas
    const big = r() < 0.12;
    s.set(0.55 + r() * (big ? 1.3 : 0.7), 0.45 + r() * (big ? 1.4 : 0.6), 0.55 + r() * (big ? 1.1 : 0.6));
    q.setFromAxisAngle(yAxis, (r() - 0.5) * 0.5);
    const [hx, hz] = P([x, y]);
    m.compose(p.set(hx, 0.02, hz), q, s);
    houses.setMatrixAt(k, m);
    houses.setColorAt(k, c.set(['#3b3330', '#463c37', '#2f2826', '#524741', '#3f3532'][Math.floor(r() * 5)]));
    k++;
  }
  houses.count = k;
  houses.castShadow = houses.receiveShadow = true;
  root.add(houses);

  const ash = ashfall(THREE, root, { w: 120, h: 30, d: 80, count: 3500 });
  const mist = mists(THREE, root, { w: 120, d: 80, y: 0.6 });

  /** Punto del plano oficial (antes de L) a una altura dada. */
  const at = (x, y, h) => { const [px, pz] = P(L(x, y)); return [px, h, pz]; };
  const labels = [
    { at: [-8, 17, -10], text: 'Luthadel', sub: 'Capital del Imperio Final', kind: 'title' },
    { at: [kx, 16, kz], text: 'Kredik Shaw', place: 'kredik-shaw', tip: 'El palacio del Lord Legislador, la colina de las mil agujas.' },
    ...keeps.map(({ name, pos, size }) => ({ at: [pos[0], size * 6.6, pos[1]], text: name, kind: 'small' })),
    { at: [fx, 1.4, fz], text: 'Plaza de la Fuente', kind: 'small' },
    { at: at(560, 330, 0.8), text: 'Río Channerel', kind: 'note' },
    ...gates.map(({ name, x, z }) => ({ at: [x, 5.3, z], text: name, kind: 'note' })),
    { at: at(150, 205, 1.6), text: 'Madrigueras de Ceniza', sub: 'barrio skaa', kind: 'note' },
    { at: at(810, 470, 1.6), text: 'Distrito Industrial', kind: 'note' },
  ];

  let t = 0;
  return {
    root,
    target: new THREE.Vector3(2, 0, -3),
    radius: 38,
    view: [-0.3, 0.62, 1],
    maxPolar: 1.38,
    sky: skyTexture(THREE, ...ASH_LOOK.sky),
    fog: new THREE.Fog(ASH_LOOK.fog, 100, 340),
    exposure: 1.15,
    labels,
    update(dt) {
      t += dt;
      ash(dt, t);
      mist(dt);
    },
  };
}
