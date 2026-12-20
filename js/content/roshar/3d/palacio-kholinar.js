/**
 * El palacio de Kholinar en 3D. Sigue el plano (js/content/roshar/palacio-kholinar.js):
 * el complejo sobre una meseta, al norte de la ciudad; el cuerpo principal
 * escalonado con sus torres de esquina; los dos salones de baile que dan al
 * jardín norte; la Gran Entrada con el cuartel y las habitaciones de
 * huéspedes; el Salón del Pueblo aparte, al oeste; y al este, por la Galería
 * Este y el Paseo del Sol, el Estrado del Monasterio, que es la Puerta
 * Juramentada. Alrededor, la ciudad y las cuchillas de viento.
 *
 * Unidades: una unidad = 10 del plano; x crece hacia el este y z hacia el sur.
 */
import { canvasTexture, skyTexture } from '../../../views/scene3d.js';
import { rng, makeNoise3 } from '../../../art/random.js';
import { roughen } from '../../../art/svg.js';

const P = (x, y) => [(x - 500) / 10, (y - 300) / 10];
const PLATEAU = [[110, 70], [300, 40], [620, 44], [760, 108], [930, 150], [952, 300], [930, 452], [770, 500], [620, 516], [560, 556], [400, 560], [262, 522], [110, 472], [88, 300]];
const PH = 6; // alto de la meseta sobre la ciudad
const DAIS = { x: 33, z: 0, r: 9.6 };

const LOOKS = {
  peace: { sky: ['#2a5a93', '#7fa8d2', '#d8e2ea'], fog: '#cfd9e2', sun: 3, sunColor: '#fff0d6', hemi: ['#e6eeff', '#6a5f4c', 1.0] },
  occupied: { sky: ['#160f29', '#45305f', '#8a6c8a'], fog: '#6a5878', sun: 1.4, sunColor: '#ffb69a', hemi: ['#a796c8', '#2e2433', 0.85], void: true },
};

/** Piedra: un tono con manchas y, si se pide, filas de ventanas (las alezi miran al oeste). */
function stoneTexture(THREE, color, seed, { windows = false } = {}) {
  const r = rng(seed);
  return canvasTexture(THREE, 256, 256, (g, w, h) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,250,235' : '30,22,15'},${r() * 0.07})`;
      g.fillRect(r() * w, r() * h, 2 + r() * 10, 1 + r() * 4);
    }
    // hiladas de piedra
    for (let y = 0; y < h; y += 16) {
      g.fillStyle = 'rgba(30,22,15,0.14)';
      g.fillRect(0, y, w, 1.5);
    }
    if (windows) {
      for (let y = 20; y < h - 10; y += 64) for (let x = 12; x < w; x += 32) {
        g.fillStyle = '#2a231d';
        g.fillRect(x, y, 9, 18);
      }
    }
  }, { repeat: [1, 1] });
}

export function build(THREE, { look: lookName = 'peace' } = {}) {
  const look = LOOKS[lookName];
  const root = new THREE.Group();
  const r = rng('palacio-3d');
  const n = makeNoise3('palacio-3d');

  /* luz */
  root.add(new THREE.HemisphereLight(look.hemi[0], look.hemi[1], look.hemi[2]));
  const sun = new THREE.DirectionalLight(look.sunColor, look.sun);
  sun.position.set(-60, 80, 45);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 260 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.3;
  root.add(sun, sun.target);

  /* materiales */
  const mats = {
    keep: new THREE.MeshStandardMaterial({ map: stoneTexture(THREE, '#b7a78c', 'pal-keep', { windows: true }), roughness: 0.85 }),
    keepTop: new THREE.MeshStandardMaterial({ color: '#9c8d74', roughness: 0.9 }),
    wing: new THREE.MeshStandardMaterial({ map: stoneTexture(THREE, '#a89878', 'pal-wing', { windows: true }), roughness: 0.88 }),
    roof: new THREE.MeshStandardMaterial({ color: '#5f6b74', roughness: 0.7, metalness: 0.15 }),
    court: new THREE.MeshStandardMaterial({ color: '#c8bba2', roughness: 0.95 }),
    plain: new THREE.MeshStandardMaterial({ map: stoneTexture(THREE, '#9e8f76', 'pal-plain', { windows: true }), roughness: 0.9 }),
    monastery: new THREE.MeshStandardMaterial({ map: stoneTexture(THREE, '#a9a091', 'pal-monast'), roughness: 0.9 }),
    garden: new THREE.MeshStandardMaterial({ color: '#4f6e37', roughness: 1 }),
    shrub: new THREE.MeshStandardMaterial({ color: '#3d5a2c', roughness: 1 }),
    water: new THREE.MeshStandardMaterial({ color: '#4c9fb8', roughness: 0.15, metalness: 0.3 }),
  };
  const occluders = [];
  const add = (mesh, occ = true) => {
    mesh.castShadow = mesh.receiveShadow = true;
    if (occ) mesh.userData.occludes = true;
    root.add(mesh);
    occluders.push(mesh);
    return mesh;
  };
  /** Bloque del plano (x, y, ancho, alto en coordenadas del plano) apoyado a la altura `y0`. */
  const block = (x, y, w, h, height, y0, mat, topMat = mat) => {
    const [cx, cz] = P(x + w / 2, y + h / 2);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w / 10, height, h / 10), [mat, mat, topMat, mat, mat, mat]);
    mesh.position.set(cx, y0 + height / 2, cz);
    return add(mesh);
  };
  /** Techo a dos aguas sobre un bloque, con la cumbrera a lo largo de x. */
  const gable = (x, y, w, h, y0, rise = 1.6) => {
    const shape = new THREE.Shape([new THREE.Vector2(-h / 20, 0), new THREE.Vector2(h / 20, 0), new THREE.Vector2(0, rise)]);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: w / 10, bevelEnabled: false });
    geo.rotateY(Math.PI / 2);
    const [cx, cz] = P(x, y + h / 2);
    geo.translate(cx, y0, cz);
    return add(new THREE.Mesh(geo, mats.roof));
  };
  const turret = (x, y, s = 2.6, height = 10) => {
    const [cx, cz] = P(x, y);
    const body = new THREE.Mesh(new THREE.BoxGeometry(s, height, s), mats.wing);
    body.position.set(cx, PH + height / 2, cz);
    add(body);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(s * 0.82, 2.6, 4), mats.roof);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(cx, PH + height + 1.3, cz);
    add(cap);
  };

  /* la ciudad, abajo */
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(420, 420, 1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: canvasTexture(THREE, 512, 512, (g, w, h) => {
      g.fillStyle = '#6f6656';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 3000; i++) {
        g.fillStyle = `rgba(${r() < 0.5 ? '255,245,225' : '25,20,15'},${r() * 0.08})`;
        g.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 4);
      }
    }, { repeat: [12, 12] }), roughness: 1 }),
  );
  ground.receiveShadow = true;
  root.add(ground);

  // la meseta, con los bordes irregulares
  const rim = roughen(PLATEAU, { seed: 'pal-meseta-3d', depth: 3, amount: 0.04, closed: true }).map(([x, y]) => P(x, y));
  const plateauShape = new THREE.Shape(rim.map(([x, z]) => new THREE.Vector2(x, -z)));
  const plateauGeo = new THREE.ExtrudeGeometry(plateauShape, { depth: PH, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1.6, bevelSegments: 2, curveSegments: 4 });
  plateauGeo.rotateX(-Math.PI / 2);
  const plateau = new THREE.Mesh(plateauGeo, [
    new THREE.MeshStandardMaterial({ map: stoneTexture(THREE, '#8e826d', 'pal-meseta-top'), roughness: 0.95 }),
    new THREE.MeshStandardMaterial({ map: stoneTexture(THREE, '#6f6555', 'pal-meseta-lado'), roughness: 1 }),
  ]);
  plateau.position.y = -1.2;
  plateau.castShadow = plateau.receiveShadow = true;
  root.add(plateau);

  const inside = (x, z) => {
    let ins = false;
    for (let i = 0, j = rim.length - 1; i < rim.length; j = i++) {
      const [xi, zi] = rim[i], [xj, zj] = rim[j];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
    }
    return ins;
  };
  // casas: bloques bajos de techo inclinado hacia el este (de espaldas a las tormentas)
  const houseGeo = new THREE.BoxGeometry(1, 1, 1);
  houseGeo.translate(0, 0.5, 0);
  const houses = new THREE.InstancedMesh(houseGeo, new THREE.MeshStandardMaterial({ roughness: 0.95 }), 900);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  let k = 0;
  for (let tries = 0; k < 900 && tries < 6000; tries++) {
    const x = (r() - 0.5) * 190, z = (r() - 0.5) * 150;
    if (inside(x, z) || Math.hypot(x / 1.25, z) < 48 || Math.hypot(x, z) > 100) continue;
    if (n(x / 14, 0.5, z / 14) < 0.36) continue; // calles y plazas
    const hgt = 0.8 + r() * 1.8;
    s.set(1.2 + r() * 1.8, hgt, 1 + r() * 1.6);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (r() - 0.5) * 0.5);
    p.set(x, 0, z);
    m.compose(p, q, s);
    houses.setMatrixAt(k, m);
    houses.setColorAt(k, c.set(['#a79a82', '#94876f', '#b5a68b', '#857a66'][Math.floor(r() * 4)]));
    k++;
  }
  houses.count = k;
  houses.castShadow = houses.receiveShadow = true;
  root.add(houses);

  // cuchillas de viento: las formaciones de piedra curvas que rodean Kholinar
  const strata = ['#8a5c46', '#b3a083', '#9a6a4a', '#c2b296', '#7e5240', '#a88a6a'];
  for (let i = 0; i < 6; i++) {
    const a = -0.4 + i * 1.05 + r() * 0.3, d = 118 + r() * 30;
    const len = 42 + r() * 20, rise = 22 + r() * 12;
    // una aleta apoyada en el suelo: sube en curva hasta una punta que se inclina hacia el oeste, a favor del viento
    const shape = new THREE.Shape();
    shape.moveTo(-len / 2, 0);
    shape.lineTo(len / 2, 0);
    shape.quadraticCurveTo(len * 0.5, rise * 0.55, len * 0.18, rise);
    shape.quadraticCurveTo(-len * 0.05, rise * 0.45, -len / 2, 0);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 2.4, bevelEnabled: true, bevelSize: 0.6, bevelThickness: 0.6, bevelSegments: 2, curveSegments: 18 });
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    for (let v = 0; v < pos.count; v++) {
      c.set(strata[Math.floor((pos.getY(v) / 3.4 + Math.sin(pos.getX(v) / 9) * 0.6 + 10) % strata.length)]);
      cols.set([c.r, c.g, c.b], v * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const blade = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    blade.position.set(Math.cos(a) * d, 0, Math.sin(a) * d * 0.9);
    blade.rotation.y = -a + Math.PI / 2 + (r() - 0.5) * 0.5;
    blade.castShadow = blade.receiveShadow = true;
    root.add(blade);
  }

  /* el jardín norte */
  const gardenPts = [[236, 74], [640, 66], [660, 142], [230, 146]].map(([x, y]) => P(x, y));
  const gardenGeo = new THREE.ShapeGeometry(new THREE.Shape(gardenPts.map(([x, z]) => new THREE.Vector2(x, -z))));
  gardenGeo.rotateX(-Math.PI / 2);
  const garden = new THREE.Mesh(gardenGeo, mats.garden);
  garden.position.y = PH + 0.06;
  garden.receiveShadow = true;
  root.add(garden);
  for (const [x, y] of [[290, 90], [290, 128], [390, 88], [390, 128], [490, 88], [490, 128], [600, 90], [600, 128], [340, 110], [540, 110]]) {
    const [cx, cz] = P(x, y);
    const shrub = new THREE.Mesh(new THREE.SphereGeometry(0.75 + r() * 0.4, 10, 8), mats.shrub);
    shrub.scale.y = 0.75;
    shrub.position.set(cx, PH + 0.5, cz);
    shrub.castShadow = true;
    root.add(shrub);
  }
  {
    const [cx, cz] = P(440, 108);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.4, 0.5, 24), mats.court);
    basin.position.set(cx, PH + 0.25, cz);
    const water = new THREE.Mesh(new THREE.CircleGeometry(1.1, 24).rotateX(-Math.PI / 2), mats.water);
    water.position.set(cx, PH + 0.52, cz);
    root.add(basin, water);
  }

  /* los edificios */
  // el cuerpo principal, escalonado: cada piso más chico que el de abajo
  block(300, 214, 280, 168, 4.2, PH, mats.keep, mats.keepTop);
  block(334, 244, 212, 108, 3.8, PH + 4.2, mats.keep, mats.keepTop);
  block(380, 276, 120, 44, 3.4, PH + 8, mats.keep, mats.keepTop);
  gable(380, 276, 120, 44, PH + 11.4, 1.6);
  // alas y torres de esquina
  block(240, 220, 60, 170, 5, PH, mats.wing, mats.keepTop);
  block(580, 220, 60, 170, 5, PH, mats.wing, mats.keepTop);
  for (const [x, y] of [[240, 220], [640, 220], [240, 390], [640, 390]]) turret(x, y);
  // salones de baile, frente al jardín
  for (const x0 of [282, 466]) {
    block(x0, 150, 132, 64, 3.4, PH, mats.wing);
    gable(x0, 150, 132, 64, PH + 3.4, 2);
  }
  // Gran Entrada, explanada, cuartel y huéspedes
  block(400, 382, 80, 26, 5.4, PH, mats.keep, mats.keepTop);
  block(380, 418, 120, 52, 0.12, PH, mats.court);
  block(250, 410, 112, 58, 3, PH, mats.plain);
  gable(250, 410, 112, 58, PH + 3, 1.4);
  block(518, 410, 112, 58, 3, PH, mats.plain);
  gable(518, 410, 112, 58, PH + 3, 1.4);
  // Salón del Pueblo, aparte
  block(130, 250, 86, 100, 4.4, PH, mats.plain);
  gable(130, 250, 86, 100, PH + 4.4, 2.2);
  // Galería Este y Paseo del Sol
  block(640, 286, 52, 28, 3.2, PH, mats.wing, mats.keepTop);
  const walk = new THREE.Mesh(new THREE.BoxGeometry((DAIS.x - DAIS.r) - 19.2 + 0.4, 0.5, 1.6), mats.court);
  walk.position.set((19.2 + DAIS.x - DAIS.r) / 2, PH + 1.6, 0);
  add(walk, false);
  for (let x = 20; x < DAIS.x - DAIS.r; x += 2.4) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.6, 0.3), mats.monastery);
    post.position.set(x, PH + 0.8, 0.7);
    add(post, false);
  }

  // el Estrado del Monasterio: la plataforma de la Puerta, cubierta por los edificios de los fervorosos
  const daisTop = new THREE.MeshStandardMaterial({
    map: canvasTexture(THREE, 256, 256, (g, w) => {
      g.fillStyle = '#a49b8c';
      g.fillRect(0, 0, w, w);
      g.strokeStyle = look.void ? '#3c2156' : '#6f675b';
      g.lineWidth = 4;
      for (const rad of [120, 100, 40]) {
        g.beginPath();
        g.arc(128, 128, rad, 0, Math.PI * 2);
        g.stroke();
      }
    }),
    roughness: 0.9,
  });
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(DAIS.r, DAIS.r + 0.4, 1.8, 48), [mats.monastery, daisTop, mats.monastery]);
  dais.position.set(DAIS.x, PH + 0.9, DAIS.z);
  add(dais);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const cell = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 1.2), mats.monastery);
    cell.position.set(DAIS.x + Math.cos(a) * (DAIS.r - 3), PH + 1.8 + 0.8, DAIS.z + Math.sin(a) * (DAIS.r - 3));
    cell.rotation.y = -a;
    add(cell);
  }
  // la cámara de control, que parece un salón del trono
  const hall = new THREE.Mesh(new THREE.BoxGeometry(4, 2.8, 2.8), mats.keep);
  hall.position.set(DAIS.x, PH + 1.8 + 1.4, DAIS.z);
  add(hall);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mats.roof);
  dome.position.set(DAIS.x, PH + 4.6, DAIS.z);
  add(dome);

  /* la ocupación: la sombra violeta del Deshecho sobre el palacio */
  let glow = null, haze = null;
  if (look.void) {
    glow = new THREE.PointLight('#a35cff', 1400, 70, 1.6);
    glow.position.set(-6, PH + 10, 2);
    root.add(glow);
    haze = new THREE.Mesh(
      new THREE.SphereGeometry(30, 40, 20),
      new THREE.MeshBasicMaterial({ color: '#4a1f7a', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    );
    haze.scale.set(1, 0.42, 0.8);
    haze.position.set(-6, PH, 2);
    root.add(haze);
  }

  const labels = [
    { at: [-6, PH + 15.5, 0], text: 'Palacio de Kholinar', sub: look.void ? 'En manos de los Fusionados' : 'aposentos reales en lo alto', kind: 'title' },
    { at: [-6, PH + 2, -21], text: 'Jardín', kind: 'small' },
    { at: [-6, PH + 6, -15.5], text: 'Salones de baile', sub: 'se abren al jardín', kind: 'small' },
    { at: [-6, PH + 7, 11], text: 'Gran Entrada', kind: 'small' },
    { at: [-19, PH + 4.5, 14], text: 'Cuartel', kind: 'small' },
    { at: [7.5, PH + 4.5, 14], text: 'Huéspedes', kind: 'small' },
    { at: [-32.7, PH + 8, 0], text: 'Salón del Pueblo', kind: 'small' },
    { at: [16.6, PH + 4.5, 0], text: 'Galería Este', kind: 'note' },
    { at: [21.5, PH + 2.6, 2.2], text: 'Paseo del Sol', kind: 'note' },
    { at: [DAIS.x, PH + 7, DAIS.z], text: 'Estrado del Monasterio', sub: 'es la Puerta Juramentada', kind: 'major' },
    { at: [0, 1, 30], text: 'La ciudad', sub: 'bajo la meseta', kind: 'note' },
  ];

  let t = 0;
  return {
    root,
    target: new THREE.Vector3(0, 6, 1),
    radius: 40,
    view: [-0.5, 0.72, 1],
    maxPolar: 1.36,
    sky: skyTexture(THREE, ...look.sky),
    fog: new THREE.Fog(look.fog, 190, 620),
    exposure: look.void ? 1.12 : 1,
    labels,
    update(dt) {
      t += dt;
      if (glow) glow.intensity = 1200 + Math.sin(t * 1.1) * 350;
      if (haze) haze.material.opacity = 0.14 + Math.sin(t * 0.7) * 0.04;
    },
  };
}
