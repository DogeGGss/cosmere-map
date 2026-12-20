/**
 * Urithiru en 3D. Sigue el plano (js/content/roshar/urithiru.js): diez niveles
 * en media luna, cada uno más chico que el de abajo, con el lado plano mirando
 * al este, hacia el Origen de las tormentas. La pared este cae a pico sobre un
 * mar de nubes; del lado oeste está la meseta con las diez Puertas
 * Juramentadas. Alrededor, las montañas nevadas de Ur.
 *
 * Unidades: una unidad = 10 del plano. El origen es el centro de la pared
 * este; x crece hacia el este, z hacia el sur e y hacia arriba.
 */
import { canvasTexture, skyTexture } from '../../../views/scene3d.js';
import { rng, makeNoise3 } from '../../../art/random.js';

const TIERS = [250, 226, 203, 181, 160, 140, 121, 103, 86, 70].map((r) => r / 10);
const TIER_H = 8; // cada nivel tiene 18 pisos
const FLOORS = 18;
const STRATA = ['#8c6a58', '#a39482', '#93705a', '#b2a592', '#8f6650', '#a8988a', '#966f58', '#b6aa98', '#8e6c5c', '#ada08e'];
// la meseta va un poco más grande y más lejos que en el plano, para que las Puertas se lean junto a la torre
const PLAZA = { x: -47, z: 0, r: 17 };
const GATES = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
  return { x: PLAZA.x + Math.cos(a) * PLAZA.r, z: Math.sin(a) * PLAZA.r * 0.92 };
});

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Momentos: abandonada (frío y nublado), habitada (día claro) u ocupada (crepúsculo violeta). */
const LOOKS = {
  abandoned: { sky: ['#3d5878', '#8a9fb6', '#c3ccd6'], fog: '#bcc6d1', sun: 2.2, sunColor: '#f2f4ff', hemi: ['#dfe8f5', '#5a5248', 1.1], windows: 0, field: 'dead' },
  inhabited: { sky: ['#1f4a82', '#6f9cc9', '#cfdcea'], fog: '#c6d4e3', sun: 3, sunColor: '#fff1d8', hemi: ['#e8f0ff', '#5e5446', 1.05], windows: 0.3, windowColor: '#ffc977', field: 'green' },
  occupied: { sky: ['#140f26', '#3e2f5c', '#7a6488'], fog: '#5d4d70', sun: 1.3, sunColor: '#ffb9a0', hemi: ['#a796c8', '#2e2433', 0.8], windows: 0.12, windowColor: '#c48cff', field: 'dead', void: true },
};

/* ---------- texturas ---------- */

/** Pared de un nivel: vetas de piedra, la línea de cada piso y filas de ventanas. Devuelve el color y el brillo de las ventanas. */
function wallMaps(THREE, color, seed, look) {
  const r = rng(seed);
  const W = 1024, H = 256;
  const windows = [];
  for (let f = 0; f < FLOORS; f++) {
    for (let c = 0; c < 64; c++) {
      if (r() < 0.82) windows.push([c * 16 + 5, (f + 0.3) * (H / FLOORS), r() < look.windows]);
    }
  }
  const map = canvasTexture(THREE, W, H, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, W, H);
    // vetas: bandas onduladas, como las cuchillas de viento
    for (let b = 0; b < 7; b++) {
      g.fillStyle = r() < 0.5 ? `rgba(255,236,210,${0.05 + r() * 0.07})` : `rgba(60,30,20,${0.05 + r() * 0.08})`;
      const y0 = r() * H, th = 6 + r() * 22, ph = r() * 6;
      g.beginPath();
      g.moveTo(0, y0);
      for (let x = 0; x <= W; x += 32) g.lineTo(x, y0 + Math.sin(x / 90 + ph) * 5);
      for (let x = W; x >= 0; x -= 32) g.lineTo(x, y0 + th + Math.sin(x / 90 + ph) * 5);
      g.fill();
    }
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.05})`;
      g.fillRect(r() * W, r() * H, 1 + r() * 4, 1 + r() * 10);
    }
    for (let f = 1; f < FLOORS; f++) {
      g.fillStyle = 'rgba(30,20,15,0.22)';
      g.fillRect(0, f * (H / FLOORS) - 1, W, 1.6);
    }
    for (const [x, y] of windows) {
      g.fillStyle = '#231d1b';
      g.fillRect(x, y, 6, 7);
    }
  }, { repeat: [1, 1] });
  const emissive = look.windows
    ? canvasTexture(THREE, W, H, (g) => {
        g.fillStyle = '#000';
        g.fillRect(0, 0, W, H);
        g.fillStyle = look.windowColor;
        for (const [x, y, lit] of windows) if (lit) g.fillRect(x, y, 6, 7);
      }, { repeat: [1, 1] })
    : null;
  return { map, emissive };
}

/** Cornisa de un nivel: campos de cultivo (habitada) o piedra helada. */
function ledgeTexture(THREE, kind, seed) {
  const r = rng(seed);
  return canvasTexture(THREE, 512, 512, (g, w, h) => {
    g.fillStyle = kind === 'green' ? '#5e7a3c' : '#8d877e';
    g.fillRect(0, 0, w, h);
    if (kind === 'green') {
      // surcos en arcos alrededor del centro de la torre (que queda en el borde derecho de la textura)
      for (let rad = 8; rad < 720; rad += 9) {
        g.strokeStyle = r() < 0.3 ? 'rgba(120,96,52,0.55)' : r() < 0.5 ? 'rgba(40,70,30,0.45)' : 'rgba(150,170,90,0.35)';
        g.lineWidth = 3 + r() * 4;
        g.beginPath();
        g.arc(w / 2, h / 2, rad, 0, Math.PI * 2);
        g.stroke();
      }
    } else {
      for (let i = 0; i < 1400; i++) {
        g.fillStyle = r() < 0.6 ? `rgba(240,245,250,${0.2 + r() * 0.5})` : `rgba(60,55,50,${r() * 0.25})`;
        g.fillRect(r() * w, r() * h, 2 + r() * 6, 2 + r() * 6);
      }
    }
  });
}

/** Nubes: manchas blancas suaves y transparentes. */
function cloudTexture(THREE, seed, tint) {
  const n = makeNoise3(seed);
  return canvasTexture(THREE, 512, 512, (g, w, h) => {
    const img = g.createImageData(w, h);
    const [cr, cg, cb] = tint;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let v = 0, a = 0.5, f = 1 / 40;
        for (let o = 0; o < 5; o++) {
          v += a * n(x * f, y * f, 0.3);
          a *= 0.5;
          f *= 2.1;
        }
        const dx = x / w - 0.5, dy = y / h - 0.5;
        const edge = 1 - smooth(0.36, 0.5, Math.hypot(dx, dy));
        const al = smooth(0.42, 0.7, v) * edge;
        const i = (y * w + x) * 4;
        img.data[i] = cr;
        img.data[i + 1] = cg;
        img.data[i + 2] = cb;
        img.data[i + 3] = al * 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
}

/** Grabado de la plataforma de una Puerta: anillos y la flor de diez pétalos. */
function glyphTexture(THREE, active) {
  return canvasTexture(THREE, 256, 256, (g, w) => {
    g.fillStyle = '#857c70';
    g.fillRect(0, 0, w, w);
    g.strokeStyle = active ? '#bdf3ff' : '#5d564d';
    g.lineWidth = 4;
    for (const rad of [118, 96, 60]) {
      g.beginPath();
      g.arc(128, 128, rad, 0, Math.PI * 2);
      g.stroke();
    }
    g.lineWidth = 3;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      g.beginPath();
      g.moveTo(128 + Math.cos(a) * 60, 128 + Math.sin(a) * 60);
      g.quadraticCurveTo(128 + Math.cos(a + 0.3) * 108, 128 + Math.sin(a + 0.3) * 108, 128 + Math.cos(a + 0.62) * 60, 128 + Math.sin(a + 0.62) * 60);
      g.stroke();
    }
  });
}

/* ---------- el terreno ---------- */

/** Distancia a la zona llana: la base de la torre (hasta su pared este), la meseta de las Puertas y el camino entre las dos. */
function flatDistance(x, z) {
  const tower = Math.hypot(Math.max(0, x - 2.5), Math.max(0, Math.hypot(Math.min(x, 2.5), z) - 31));
  const plaza = Math.max(0, Math.hypot(x - PLAZA.x, z) - 26);
  const road = Math.hypot(Math.max(0, PLAZA.x - x, x - 2), Math.max(0, Math.abs(z) - 12));
  return Math.min(tower, plaza, road);
}

function heightAt(n, x, z) {
  const d = flatDistance(x, z);
  let ridged = 0, a = 0.5, f = 1 / 42, norm = 0;
  for (let o = 0; o < 5; o++) {
    const v = 1 - Math.abs(n(x * f, 0.37, z * f) * 2 - 1);
    ridged += a * v * v;
    norm += a;
    a *= 0.5;
    f *= 2.07;
  }
  ridged /= norm;
  // la meseta queda en un hombro de la montaña: al norte, al sur y al oeste suben los picos
  let h = Math.pow(smooth(14, 140, d), 1.3) * (26 + 70 * ridged) + smooth(0, 14, d) * 3 * ridged;
  // al este de la torre, el precipicio sobre las nubes, que se abre hacia el este
  const cliff = smooth(2.5, 8, x) * (1 - smooth(30, 95, Math.abs(z) - Math.max(0, x - 6) * 1.7));
  h = h * (1 - cliff) - 95 * cliff;
  return h;
}

function terrain(THREE, look) {
  const n = makeNoise3('urithiru-montes');
  const geo = new THREE.PlaneGeometry(760, 760, 280, 280);
  geo.rotateX(-Math.PI / 2);
  geo.translate(-40, 0, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(n, pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const nor = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const rock = new THREE.Color('#6d655c'), rock2 = new THREE.Color('#8c8277'), snow = new THREE.Color('#eef2f6'), stone = new THREE.Color('#a29a8e'), deep = new THREE.Color('#4a4a52');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ny = nor.getY(i);
    const v = n(x / 9, 3.1, z / 9);
    c.copy(rock).lerp(rock2, v);
    if (flatDistance(x, z) < 0.5 && y > -1) c.copy(stone).lerp(rock2, v * 0.4);
    // nieve: en lo alto y donde la pendiente la deja quedarse
    const snowy = smooth(8 + v * 14, 20 + v * 14, y) * smooth(0.45, 0.75, ny);
    const patch = look.field === 'dead' ? 0.35 : 0.12;
    c.lerp(snow, Math.max(snowy, y > 0.5 || flatDistance(x, z) > 2 ? 0 : patch * smooth(0.55, 0.8, v)));
    if (y < -20) c.lerp(deep, smooth(-20, -70, y));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0 }));
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

/* ---------- la torre ---------- */

function tower(THREE, look) {
  const g = new THREE.Group();
  const add = (mesh, occludes = true) => {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.occludes = occludes;
    g.add(mesh);
    return mesh;
  };
  const faceMat = new THREE.MeshStandardMaterial({ color: '#a2968a', roughness: 0.88 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#6e6258', roughness: 0.9 });
  const fieldMat = new THREE.MeshStandardMaterial({ map: ledgeTexture(THREE, look.field, 'ur-campos'), roughness: 1 });

  TIERS.forEach((rad, i) => {
    const y0 = i * TIER_H;
    const { map, emissive } = wallMaps(THREE, STRATA[i], `ur-nivel${i}`, look);
    map.repeat.set((Math.PI * rad) / 70, 1);
    if (emissive) emissive.repeat.copy(map.repeat);
    const wallMat = new THREE.MeshStandardMaterial({ map, roughness: 0.86, emissive: emissive ? '#ffffff' : '#000000', emissiveMap: emissive, emissiveIntensity: emissive ? 1.4 : 0 });
    // pared curva (la mitad oeste de un cilindro) y pretil
    const wall = new THREE.CylinderGeometry(rad, rad, TIER_H, 64, 1, true, Math.PI, Math.PI);
    wall.translate(0, y0 + TIER_H / 2, 0);
    add(new THREE.Mesh(wall, wallMat));
    const lip = new THREE.CylinderGeometry(rad + 0.45, rad + 0.45, 0.5, 64, 1, true, Math.PI, Math.PI);
    lip.translate(0, y0 + TIER_H - 0.25, 0);
    add(new THREE.Mesh(lip, trimMat), false).material.side = THREE.DoubleSide;
    // pared este, lisa
    const face = new THREE.PlaneGeometry(rad * 2, TIER_H);
    face.rotateY(Math.PI / 2);
    face.translate(0, y0 + TIER_H / 2, 0);
    add(new THREE.Mesh(face, faceMat));
    // cornisa: el anillo de este nivel que queda al aire, o el techo del último
    const inner = TIERS[i + 1] ?? 0;
    const cap = new THREE.RingGeometry(inner, rad + 0.45, 64, 1, Math.PI / 2, Math.PI);
    cap.rotateX(-Math.PI / 2);
    cap.translate(0, y0 + TIER_H, 0);
    // la textura de los campos: centrada en el eje de la torre
    const uv = cap.attributes.uv, p = cap.attributes.position;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, 0.5 + p.getX(k) / 60, 0.5 + p.getZ(k) / 60);
    add(new THREE.Mesh(cap, inner ? fieldMat : trimMat));
  });

  // contrafuertes en la base, como raíces de piedra
  for (let k = 0; k < 13; k++) {
    const a = Math.PI + ((k + 0.5) / 13) * Math.PI;
    const rib = new THREE.BoxGeometry(1.1, TIER_H * 2.2, 2.2);
    rib.translate(0, TIER_H * 1.1, 0);
    rib.rotateY(a + Math.PI / 2);
    rib.translate(Math.sin(a) * (TIERS[0] + 0.6), 0, Math.cos(a) * (TIERS[0] + 0.6));
    add(new THREE.Mesh(rib, trimMat), false);
  }

  // el atrio: una columna de vidrio en el centro de la pared este, con la columna de cristal adentro
  const glass = new THREE.MeshStandardMaterial({
    color: look.void ? '#7c5a9e' : '#a9dcea', roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.8,
    emissive: look.windows ? (look.void ? '#6b2fb0' : '#5fbfe8') : '#0b1a22', emissiveIntensity: look.windows ? 0.7 : 0.3,
  });
  const atrium = new THREE.BoxGeometry(0.8, TIER_H * 8.6, 6.5);
  atrium.translate(0.25, TIER_H * 4.3 + 0.3, 0);
  add(new THREE.Mesh(atrium, glass));
  for (let k = 1; k < 9; k++) {
    const bar = new THREE.BoxGeometry(1, 0.35, 7);
    bar.translate(0.3, k * TIER_H, 0);
    add(new THREE.Mesh(bar, trimMat), false);
  }
  return g;
}

/* ---------- la meseta de las Puertas ---------- */

function oathgates(THREE, look, active) {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: '#958b7f', roughness: 0.92 });
  const dark = new THREE.MeshStandardMaterial({ color: '#6c6258', roughness: 0.9 });
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(PLAZA.r - 3.2, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#a69d90', roughness: 1 }));
  plaza.position.set(PLAZA.x, 0.05, 0);
  plaza.receiveShadow = true;
  g.add(plaza);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(-PLAZA.x - PLAZA.r - TIERS[0] + 4 + PLAZA.r, 4.5).rotateX(-Math.PI / 2), plaza.material);
  road.position.set((PLAZA.x + PLAZA.r - TIERS[0]) / 2 - 1, 0.06, 0);
  road.receiveShadow = true;
  g.add(road);

  GATES.forEach((p, i) => {
    const on = active.has(i) || (look.windows && !look.void && i % 3 === 0);
    const top = new THREE.MeshStandardMaterial({ map: glyphTexture(THREE, on), roughness: 0.9, emissive: on ? '#5fd6ff' : '#000', emissiveIntensity: on ? 0.25 : 0 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 3, 1.2, 40), [stone, top, stone]);
    base.position.set(p.x, 0.6, p.z);
    // la tapa del cilindro usa el grupo 1 (arriba)
    base.geometry.groups.forEach((gr, k) => (gr.materialIndex = k === 1 ? 1 : 0));
    base.castShadow = base.receiveShadow = true;
    g.add(base);
    // el edificio de control, en el centro
    const hut = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1, 1.3, 20), dark);
    hut.position.set(p.x, 1.85, p.z);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), stone);
    dome.position.set(p.x, 2.5, p.z);
    for (const m of [hut, dome]) {
      m.castShadow = true;
      g.add(m);
    }
  });

  if (look.windows && !look.void) {
    // el campamento de la coalición en la meseta
    const r = rng('ur-campamento');
    const tent = new THREE.MeshStandardMaterial({ color: '#cbbfa6', roughness: 1 });
    const geo = new THREE.ConeGeometry(0.7, 0.9, 4);
    const inst = new THREE.InstancedMesh(geo, tent, 60);
    const m = new THREE.Matrix4();
    for (let k = 0; k < 60; k++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * (PLAZA.r - 5);
      m.makeRotationY(r() * Math.PI);
      m.setPosition(PLAZA.x + Math.cos(a) * d, 0.45, Math.sin(a) * d * 0.92);
      inst.setMatrixAt(k, m);
    }
    inst.castShadow = true;
    g.add(inst);
  }
  return g;
}

/* ---------- la escena ---------- */

export function build(THREE, { look: lookName = 'abandoned', links = [] } = {}) {
  const look = LOOKS[lookName];
  const root = new THREE.Group();

  const hemi = new THREE.HemisphereLight(look.hemi[0], look.hemi[1], look.hemi[2]);
  root.add(hemi);
  const sun = new THREE.DirectionalLight(look.sunColor, look.sun);
  sun.position.set(-70, 95, 60);
  sun.target.position.set(-12, 20, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 10, far: 320 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.4;
  root.add(sun, sun.target);

  root.add(terrain(THREE, look));
  root.add(tower(THREE, look));
  const active = new Set(links.map((l) => l.i));
  root.add(oathgates(THREE, look, active));

  // mar de nubes, abajo y a lo lejos
  const tint = look.void ? [150, 130, 175] : [244, 246, 250];
  const clouds = [];
  // el piso de nubes: no deja ver la roca de abajo
  const floor = new THREE.Mesh(new THREE.CircleGeometry(900, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: look.void ? '#6f5f86' : '#dde4ec' }));
  floor.position.set(60, -44, 0);
  root.add(floor);
  for (const [y, size, seed, op] of [[-36, 900, 'ur-nubes-a', 1], [-20, 640, 'ur-nubes-b', 0.75]]) {
    const mat = new THREE.MeshBasicMaterial({ map: cloudTexture(THREE, seed, tint), transparent: true, opacity: op, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(size / 2, 64).rotateX(-Math.PI / 2), mat);
    mesh.position.set(60, y, 0);
    root.add(mesh);
    clouds.push(mesh);
  }

  let voidLight = null;
  if (look.void) {
    voidLight = new THREE.PointLight('#a05cff', 900, 90, 1.6);
    voidLight.position.set(-6, 18, 0);
    root.add(voidLight);
  }

  const labels = [
    { at: [-4, TIER_H * 10 + 7, 0], text: 'Urithiru', sub: lookName === 'occupied' ? 'Ocupada por los Fusionados' : lookName === 'inhabited' ? 'Sede de los Caballeros Radiantes' : 'Abandonada desde hace milenios', kind: 'title' },
    { at: [-9, TIER_H * 4.5, 19], text: 'Diez niveles en media luna', sub: '18 pisos cada uno', kind: 'small' },
    { at: [1, TIER_H * 6.5, -8], text: 'Pared este', sub: 'lisa, mira al Origen', kind: 'small' },
    { at: [1.5, TIER_H * 2.4, 0], text: 'Columna de cristal', sub: 'el atrio, abierto al este', kind: 'small' },
    { at: [-17, TIER_H + 1, -10], text: lookName === 'inhabited' ? 'Campos en las cornisas' : 'Cornisas de cultivo', sub: lookName === 'inhabited' ? 'vuelven a sembrarse' : 'heladas y vacías', kind: 'note' },
    { at: [PLAZA.x, 6, 0], text: 'Meseta de las Puertas Juramentadas', sub: active.size ? 'algunas vuelven a abrirse' : 'diez plataformas en círculo', kind: 'major' },
    { at: [42, -16, 0], text: 'Mar de nubes', sub: 'las tormentas pasan por debajo', kind: 'note' },
    ...links.map((l) => ({ at: [GATES[l.i].x, 4.2, GATES[l.i].z], text: l.label, place: l.place, tip: `La Puerta Juramentada lleva a ${l.label}.` })),
  ];

  let t = 0;
  return {
    root,
    target: new THREE.Vector3(-20, 34, 2),
    radius: 56,
    view: [0.62, 0.52, 1.1],
    sky: skyTexture(THREE, ...look.sky),
    fog: new THREE.Fog(look.fog, 160, 720),
    exposure: look.void ? 1.15 : 1,
    labels,
    update(dt) {
      t += dt;
      clouds[0].rotation.y += dt * 0.004;
      clouds[1].rotation.y -= dt * 0.006;
      if (voidLight) voidLight.intensity = 800 + Math.sin(t * 1.3) * 250;
    },
  };
}
