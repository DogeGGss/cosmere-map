/**
 * Kredik Shaw en 3D: la colina de las mil agujas. La planta está en
 * ../kredik-layout.js (la comparte con el plano), el palacio y las casas en
 * gotico.js y el sol, la bruma y la ceniza en aire.js.
 */
import { LITE } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';
import { earth, scaled, quilt } from '../../../art/piezas3d.js';
import { HILL, THRONE, SANCTUM, ENTRY } from '../kredik-layout.js';
import { gothic } from './gotico.js';
import { nearby } from './luthadel-calles.js';
import { LOOK, atmosphere, skyAndSun, ashHills, ashfall, smoke } from './aire.js';

const C = 0.42; // escala de las casas junto al palacio

export function build(THREE) {
  const root = new THREE.Group();
  const air = atmosphere(THREE, { unit: 4.5, height: 1.2, density: 0.66 });
  const G = gothic(THREE, air), { mats } = G;
  skyAndSun(THREE, root, { dir: [0.5, -0.86], light: [0.97, -0.25], span: 74, air });

  // en triángulos chicos: en uno enorme, lo pintado salta
  const plain = quilt(THREE, new THREE.PlaneGeometry(4800, 4800).rotateX(-Math.PI / 2), (x, z) => Math.max(20, Math.hypot(x, z) * 0.35));
  const ground = new THREE.Mesh(plain, air.dress(new THREE.MeshLambertMaterial({ color: '#9a9094', map: scaled(earth(THREE, 'ks-barro', '#4c4246', '#7d6e6c'), 30) }), { ash: 0.25 }));
  ground.receiveShadow = true;
  root.add(ground, G.palace().group(mats, { occludes: false }));
  G.palaceShades(root);

  ashHills(THREE, root, air, { from: 190, scale: 3 });

  // la ciudad alrededor: manzanas de dos hileras, con la avenida que llega a la entrada
  const r = rng('ks-ciudad');
  const lists = Object.fromEntries(Object.keys(G.homes).map((k) => [k, []]));
  const pick = ['comerciante', 'comerciante', 'comerciante', 'casona', 'casona', 'casona', 'vivienda', 'tienda', 'pobre', 'comerciante', 'comerciante', 'casona', 'tienda', 'torre'];
  const smokes = [];
  for (let row = -22; row <= 26; row++) for (const side of [0, 1]) for (let i = -48; i <= 48; i++) {
    if ((i + 480 + row * 2) % 8 === 0) continue;
    // una sí y una no, un poco más adelante: los frentes de dos vecinas nunca quedan en el mismo plano
    const u = i * 4.05, v = row * 10.4 + side * 3.7 + (i % 2 ? 0.17 : -0.17), turn = 0.16;
    const x = u * Math.cos(turn) + v * Math.sin(turn), z = -u * Math.sin(turn) + v * Math.cos(turn);
    const hill = Math.hypot(x / (HILL.rx * 1.13 + 3), z / (HILL.rz * 1.13 + 3));
    if (hill < 1 || Math.hypot(x, z - 22) > 158 || (Math.abs(z) < 5 && x < 0)) continue;
    const s = C * (0.92 + r() * 0.2);
    lists[pick[Math.floor(r() * pick.length)]].push({ x, z, ry: turn + (side ? 0 : Math.PI) + (r() - 0.5) * 0.1, s: [s, s * (0.88 + r() * 0.3), s], tint: new THREE.Color(['#ffffff', '#d9cccb', '#bfb3b6', '#f0ddcf'][Math.floor(r() * 4)]) });
    if (r() < 0.012) smokes.push([x, 7, z, 1.9]);
  }
  const near = nearby(THREE, root);
  for (const [k, list] of Object.entries(lists)) {
    list.sort((a, b) => b.z - b.x * 0.62 - (a.z - a.x * 0.62)); // de adelante para atrás: no se pinta lo que otra casa tapa
    const far = (o) => Math.hypot(o.x, o.z) > (LITE ? 60 : 80);
    root.add(G.homes[k]().instances(mats, list.filter((o) => !far(o))), G.plain[k]().instances(mats, list.filter(far)));
    near.add(G.trims[k](), mats, list, { radius: LITE ? 42 : 62, bulk: 4 });
  }
  const lamps = [];
  for (let x = -38; x > -130; x -= 8) for (const k of [-1, 1]) lamps.push({ x, z: k * 3.4, ry: (k * Math.PI) / 2, s: C * 1.1 });
  root.add(G.lamp().instances(mats, lamps));

  const ash = ashfall(THREE, root, { box: [230, 130, 230], size: 0.34, wind: [3.6, -5, 1.8] });
  const fumes = smoke(THREE, root, smokes, { puffs: 9 });
  const top = 3.8;

  const labels = [
    { at: [0, 80, -8], text: 'Kredik Shaw', sub: 'la colina de las mil agujas', kind: 'title' },
    { at: [(THRONE.x0 + THRONE.x1) / 2, top + THRONE.h + 9, 1], text: 'Sala del trono', sub: 'vitrales a los dos lados', kind: 'major' },
    { at: [SANCTUM.x, top + SANCTUM.h + 11, SANCTUM.z], text: 'Santuario del Lord Legislador', sub: 'guarda una choza de piedra', kind: 'small' },
    { at: [ENTRY.x - 1, top + 2, ENTRY.z + 4.6], text: 'Escalinata y portal', kind: 'small' },
    { at: [-13, 48, 5], text: 'Agujas de piedra negra', sub: 'de alturas distintas, sin simetría', kind: 'note' },
    { at: [-52, 6, 22], text: 'Luthadel', sub: 'la ciudad, bajo la ceniza', kind: 'note' },
  ];

  let t = 40;
  return {
    root,
    target: new THREE.Vector3(-1, 34, 0),
    radius: 56,
    view: [-0.62, 0.19, 1],
    maxPolar: 1.5,
    stillShadows: true,
    toneMapping: THREE.LinearToneMapping,
    exposure: LOOK.exposure,
    fog: new THREE.Fog(LOOK.fog, 130, 620),
    labels,
    /** Cuánto lugar libre hay alrededor de la cámara: cuanto más, mejor distingue lo que está casi en el mismo plano. */
    clearance({ x, y, z }) {
      const d = Math.hypot(x, z);
      return 0.9 * Math.min(Math.max(0, y), Math.hypot(Math.max(0, d - 35), Math.max(0, y - 80)), Math.hypot(Math.max(0, d - 162), Math.max(0, y - 21)));
    },
    update(dt, camera) {
      t += dt;
      if (camera) near.update(camera, t);
      air.time.value = t;
      ash(t);
      fumes(t);
    },
  };
}
