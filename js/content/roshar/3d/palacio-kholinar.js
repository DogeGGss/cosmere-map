/**
 * El palacio de Kholinar en 3D. Sigue el plano (js/content/roshar/palacio-kholinar.js):
 * el complejo sobre una meseta, al norte de la ciudad; el cuerpo principal
 * escalonado con sus torres de esquina; los dos salones de baile que dan al
 * jardín norte; la Gran Entrada con el cuartel y las habitaciones de
 * huéspedes; el Salón del Pueblo aparte, al oeste; y al este, por el Paseo del
 * Sol, el Estrado del Monasterio, que es la Puerta Juramentada. Alrededor, la
 * ciudad y las cuchillas de viento. Las piezas están en kholinar-piezas.js.
 *
 * Unidades: una unidad = 10 del plano; x crece hacia el este y z hacia el sur.
 */
import { skyTexture, LITE } from '../../../views/scene3d.js';
import { rng, makeNoise3 } from '../../../art/random.js';
import { quilt } from '../../../art/piezas3d.js';
import { createKit, LOOKS, RIM, PH, DAIS, within } from './kholinar-piezas.js';

export function build(THREE, { look: lookName = 'peace' } = {}) {
  const look = LOOKS[lookName];
  const root = new THREE.Group();
  const r = rng('palacio-3d');
  const n = makeNoise3('palacio-3d');
  const kit = createKit(THREE, { mist: look.fog });
  const { mats } = kit;

  /* luz: el sol baja por el sudoeste, así el frente queda iluminado y en relieve */
  root.add(new THREE.HemisphereLight(...look.hemi));
  const sun = new THREE.DirectionalLight(look.sunColor, look.sun);
  sun.position.set(-62, 70, 62);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 56, bottom: -56, near: 10, far: 260 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.12;
  root.add(sun, sun.target);

  /* la meseta y los edificios */
  const { meseta, edificios } = kit.complex({ lite: LITE });
  root.add(meseta.group(mats, { occludes: false }), edificios.group(mats));

  /* la ciudad, abajo */
  const circle = (rad) => quilt(THREE, new THREE.CircleGeometry(rad, 64).rotateX(-Math.PI / 2), (x, z) => Math.max(14, Math.hypot(x, z) * 0.3));
  const ground = new THREE.Mesh(circle(520), mats.campo);
  ground.position.y = -0.2;
  const streets = new THREE.Mesh(circle(118), mats.tierra);
  ground.receiveShadow = streets.receiveShadow = true;
  root.add(ground, streets);

  const kinds = kit.houseKinds();
  const lists = kinds.map(() => []);
  const count = LITE ? 900 : 2200;
  for (let k = 0, tries = 0; k < count && tries < 24000; tries++) {
    const x = (r() - 0.5) * 230, z = (r() - 0.5) * 190;
    if (Math.hypot(x, z) > 112 || within(x * 0.93, z * 0.9, RIM)) continue;
    if (Math.abs(x + 6 - Math.max(0, z - 26) * 0.12) < 3 && z > 0) continue; // la calle que sube a la entrada
    // manzanas: hileras de casas separadas por calles
    const gx = Math.round(x / 2.7) * 2.7, gz = Math.round(z / 2.4) * 2.4;
    if (Math.round(x / 2.7) % 5 === 0 || Math.round(z / 2.4) % 4 === 0 || n(gx / 13, 0.5, gz / 13) < 0.34) continue;
    const key = `${gx},${gz}`;
    if (lists.used?.has(key)) continue;
    (lists.used ??= new Set()).add(key);
    const pick = r(), t = pick < 0.52 ? 0 : pick < 0.74 ? 1 : pick < 0.9 ? 2 : 3;
    lists[t].push({ x: gx + (r() - 0.5) * 0.5, z: gz + (r() - 0.5) * 0.4, ry: Math.floor(r() * 4) * (Math.PI / 2) + (r() - 0.5) * 0.1, s: 2.2 + r() * 0.5, tint: new THREE.Color().setHSL(0.08, 0.15, 0.8 + r() * 0.2) });
    k++;
  }
  kinds.forEach((h, i) => root.add(h.piece.instances(mats, lists[i])));

  /* cuchillas de viento alrededor */
  const fins = [];
  for (let i = 0; i < 6; i++) {
    const a = -0.4 + i * 1.05 + r() * 0.3, d = 128 + r() * 24;
    const b = kit.blade(70 + r() * 20, 36 + r() * 12, 20, `pal-cuchilla${i}`, ['gemela', 'aleta', 'rota', 'vela', 'aleta', 'gemela'][i]).group(mats, { occludes: false });
    b.position.set(Math.cos(a) * d, -1, Math.sin(a) * d * 0.9);
    b.rotation.y = -a + Math.PI / 2 + (r() - 0.5) * 0.5;
    root.add(b);
    fins.push([b.position.x, b.position.z]);
  }

  /* la ocupación: la sombra violeta del Deshecho sobre el palacio */
  let glow = null, haze = null;
  if (look.void) {
    glow = new THREE.PointLight('#a35cff', 420, 70, 1.6);
    glow.position.set(-6, PH + 16, 12);
    haze = new THREE.Mesh(
      new THREE.SphereGeometry(30, 40, 20),
      new THREE.MeshBasicMaterial({ color: '#4a1f7a', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    );
    haze.scale.set(1, 0.62, 0.8);
    haze.position.set(-6, PH, 2);
    root.add(glow, haze);
  }

  const labels = [
    { at: [-6, PH + 30, 0], text: 'Palacio de Kholinar', sub: look.void ? 'En manos de los Fusionados' : 'aposentos reales en lo alto', kind: 'title' },
    { at: [-6, PH + 3.5, -21], text: 'Jardín', kind: 'small' },
    { at: [3.4, PH + 8.5, -12.5], text: 'Salones de baile', sub: 'se abren al jardín', kind: 'small' },
    { at: [-6, PH + 1.5, 19], text: 'Gran Entrada', kind: 'small' },
    { at: [-20.2, PH + 0.6, 18.6], text: 'Cuartel', kind: 'small' },
    { at: [8.2, PH + 0.6, 18.6], text: 'Huéspedes', kind: 'small' },
    { at: [-33, PH + 7.6, 2], text: 'Salón del Pueblo', kind: 'small' },
    { at: [17.5, PH + 7.2, 1], text: 'Paseo del Sol', kind: 'small' },
    { at: [DAIS.x, PH + 12, DAIS.z], text: 'Estrado del Monasterio', sub: 'es la Puerta Juramentada', kind: 'major' },
    { at: [2, 3, 40], text: 'La ciudad', sub: 'bajo la meseta', kind: 'note' },
  ];

  let t = 0;
  return {
    root,
    target: new THREE.Vector3(0, 9, 1),
    radius: 35,
    view: [-0.5, 0.5, 1],
    maxPolar: 1.38,
    sky: skyTexture(THREE, ...look.sky),
    fog: new THREE.Fog(look.fog, 170, 480),
    toneMapping: THREE.NeutralToneMapping,
    stillShadows: true,
    exposure: look.exposure,
    labels,
    /** Cuánto lugar libre hay alrededor de la cámara: cuanto más, mejor distingue lo que está casi en el mismo plano. */
    clearance({ x, y, z }) {
      const d = Math.hypot(x, z);
      const free = Math.min(Math.hypot(Math.max(0, d - 47), Math.max(0, y - PH - 28)), Math.hypot(Math.max(0, d - 116), Math.max(0, y - 6)), Math.max(0, y));
      return 0.8 * fins.reduce((f, [bx, bz]) => Math.min(f, Math.hypot(Math.max(0, Math.hypot(x - bx, z - bz) - 62), Math.max(0, y - 50))), free);
    },
    update(dt) {
      t += dt;
      if (glow) glow.intensity = 400 + Math.sin(t * 1.1) * 120;
      if (haze) haze.material.opacity = 0.14 + Math.sin(t * 0.7) * 0.04;
    },
  };
}
