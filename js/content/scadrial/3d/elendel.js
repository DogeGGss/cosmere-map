/**
 * Elendel en 3D, con la misma planta que el plano (../elendel.js): el gran
 * círculo partido en ocho octantes por los canales y el río Irongate, la
 * bahía Hammondar al oeste con sus muelles, el anillo de avenidas, los
 * ferrocarriles y, en el centro, el Campo del Renacimiento con las estatuas
 * de Kelsier y Vin. Atardecer: se prenden las luces de la calle y suben las
 * brumas.
 *
 * Unidades: una unidad = 10 del plano; x crece hacia el este y z hacia el sur.
 * El centro del círculo es el origen.
 */
import { canvasTexture, skyTexture } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';
import { roughen } from '../../../art/svg.js';
import { E, es, R, HUB, BAY, RIVER, CANALS, SPOTS, RAILS, nearWater, inBay } from '../elendel.js';

const P = ([x, y]) => [(x - 500) / 10, (y - 320) / 10];
const RAD = R / 10, HUBR = HUB / 10;

/** Una cinta sobre el suelo a lo largo de una línea (río, canales, vías). */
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

function groundTexture(THREE, color, seed, repeat, speck = '20,18,16') {
  const r = rng(seed);
  return canvasTexture(THREE, 256, 256, (g, w, h) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = `rgba(${r() < 0.6 ? speck : '220,215,200'},${r() * 0.1})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
    }
  }, { repeat: [repeat, repeat] });
}

/** Fachada de ladrillo o piedra con ventanas; las encendidas, en el mapa de brillo. */
function facade(THREE, base, seed) {
  const r = rng(seed);
  const wins = [];
  for (let y = 10; y < 118; y += 22) for (let x = 6; x < 128; x += 16) wins.push([x, y, r() < 0.32]);
  const map = canvasTexture(THREE, 128, 128, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,240,220' : '20,10,5'},${r() * 0.08})`;
      g.fillRect(r() * w, r() * h, 2 + r() * 6, 1 + r() * 2);
    }
    for (const [x, y] of wins) {
      g.fillStyle = '#1f2026';
      g.fillRect(x, y, 7, 11);
    }
  }, { repeat: [1, 1] });
  const emissive = canvasTexture(THREE, 128, 128, (g, w, h) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffcf8a';
    for (const [x, y, lit] of wins) if (lit) g.fillRect(x, y, 7, 11);
  }, { repeat: [1, 1] });
  return new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: emissive, emissiveIntensity: 0.9, roughness: 0.9 });
}

/** Recorrido a lo largo de una polilínea: punto y dirección a una distancia dada. */
function path(pts) {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = acc[acc.length - 1];
  return {
    total,
    at(s) {
      s = ((s % total) + total) % total;
      let i = 1;
      while (i < acc.length - 1 && acc[i] < s) i++;
      const t = (s - acc[i - 1]) / (acc[i] - acc[i - 1] || 1);
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, angle: Math.atan2(bz - az, bx - ax) };
    },
  };
}

/** Bancos de bruma bajos que se mueven despacio. */
function mists(THREE, root, { w = 140, d = 100, y = 1.5, count = 7, seed = 'brumas', opacity = 0.3 } = {}) {
  const r = rng(seed);
  const tex = canvasTexture(THREE, 256, 256, (g) => {
    for (let i = 0; i < 26; i++) {
      const x = 40 + r() * 176, yy = 40 + r() * 176, rad = 30 + r() * 60;
      const gr = g.createRadialGradient(x, yy, 0, x, yy, rad);
      gr.addColorStop(0, 'rgba(225,230,245,0.22)');
      gr.addColorStop(1, 'rgba(225,230,245,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 256, 256);
    }
  });
  const list = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(50 + r() * 40, 50 + r() * 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false, fog: true }));
    m.position.set((r() - 0.5) * w, y + r() * 3, (r() - 0.5) * d);
    m.userData.v = 0.4 + r() * 0.6;
    root.add(m);
    list.push(m);
  }
  return (dt) => {
    for (const m of list) {
      m.position.x += dt * m.userData.v;
      if (m.position.x > w / 2 + 30) m.position.x = -w / 2 - 30;
    }
  };
}

export function build(THREE) {
  const root = new THREE.Group();
  const r = rng('elendel-3d');

  /* luz: atardecer */
  root.add(new THREE.HemisphereLight('#b9c6e6', '#3a3026', 0.85));
  const sun = new THREE.DirectionalLight('#ffbf8a', 2.2);
  sun.position.set(-60, 32, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 5, far: 200 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.2;
  root.add(sun, sun.target);

  /* suelo: campos de la Cuenca afuera, adoquines adentro */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: groundTexture(THREE, '#3f4d38', 'el-campo', 50, '25,35,20'), roughness: 1 }));
  ground.receiveShadow = true;
  root.add(ground);
  const paved = new THREE.Mesh(new THREE.CircleGeometry(RAD + 2.2, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: groundTexture(THREE, '#5b5650', 'el-adoquin', 10), roughness: 1 }));
  paved.position.y = 0.02;
  paved.receiveShadow = true;
  root.add(paved);

  /* agua: la bahía, el río y los canales */
  const water = new THREE.MeshStandardMaterial({ color: '#2b5873', roughness: 0.15, metalness: 0.45 });
  const bayPts = roughen(BAY, { seed: 'bahia', depth: 3, amount: 0.1, closed: true }).map(P);
  const bay = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(bayPts.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), water);
  bay.position.y = 0.05;
  root.add(bay);
  const riverPts = roughen(RIVER, { seed: 'irongate', depth: 2, amount: 0.03, closed: false }).map(P);
  root.add(new THREE.Mesh(ribbon(THREE, riverPts, 1.7, 0.06), water));
  for (const a of CANALS) {
    const pts = [HUBR, RAD + 2.5].map((d) => [Math.cos(a) * d, Math.sin(a) * d]);
    root.add(new THREE.Mesh(ribbon(THREE, pts, 0.75, 0.06), water));
  }

  /* calles: las ocho avenidas y los dos anillos */
  const road = new THREE.MeshStandardMaterial({ color: '#6e675d', roughness: 1 });
  const avenues = [];
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + Math.PI / 8 + (i * Math.PI) / 4;
    avenues.push(a);
    const pts = [HUBR, RAD + 4].map((d) => [Math.cos(a) * d, Math.sin(a) * d]);
    root.add(new THREE.Mesh(ribbon(THREE, pts, 0.7, 0.045), road));
  }
  for (const [rad, w] of [[RAD, 0.9], [15, 0.55]]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(rad - w / 2, rad + w / 2, 128).rotateX(-Math.PI / 2), road);
    ring.position.y = 0.045;
    root.add(ring);
  }

  /* las vías del tren, y un tren que va y viene */
  const railMat = new THREE.MeshStandardMaterial({ color: '#2b2826', roughness: 0.8, metalness: 0.3 });
  const rails = RAILS.map((pts) => es(pts).map(P));
  for (const pts of rails) root.add(new THREE.Mesh(ribbon(THREE, pts, 0.38, 0.07), railMat));
  const trainPath = path(rails[0]);
  const cars = [];
  const carMat = [new THREE.MeshStandardMaterial({ color: '#1d1c1e', roughness: 0.5, metalness: 0.5 }), new THREE.MeshStandardMaterial({ color: '#6b2f25', roughness: 0.7 })];
  for (let i = 0; i < 6; i++) {
    const car = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.42, 0.34), carMat[i ? 1 : 0]);
    car.castShadow = true;
    root.add(car);
    cars.push(car);
  }

  /* el Campo del Renacimiento: un parque redondo con las estatuas de Kelsier y Vin */
  const park = new THREE.Mesh(new THREE.CircleGeometry(HUBR - 1, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: groundTexture(THREE, '#4f7040', 'el-parque', 3, '20,40,15'), roughness: 1 }));
  park.position.y = 0.06;
  park.receiveShadow = true;
  root.add(park);
  const bronze = new THREE.MeshStandardMaterial({ color: '#7a6040', roughness: 0.45, metalness: 0.7 });
  const plinth = new THREE.MeshStandardMaterial({ color: '#b6ae9f', roughness: 0.85 });
  for (const sx of [-0.9, 0.9]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.55), plinth);
    base.position.set(sx, 0.31, 0);
    const fig = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.75, 10), bronze);
    fig.position.set(sx, 0.94, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), bronze);
    head.position.set(sx, 1.4, 0);
    for (const m of [base, fig, head]) {
      m.castShadow = true;
      m.userData.occludes = true;
      root.add(m);
    }
  }
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2, d = HUBR - 1.6;
    const tree = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), new THREE.MeshStandardMaterial({ color: '#3d5f33', roughness: 1 }));
    tree.position.set(Math.cos(a) * d, 0.45, Math.sin(a) * d);
    tree.castShadow = true;
    root.add(tree);
  }

  /* edificios notables */
  const stone = new THREE.MeshStandardMaterial({ color: '#b3aa98', roughness: 0.8 });
  const roofDark = new THREE.MeshStandardMaterial({ color: '#3c4550', roughness: 0.6, metalness: 0.3 });
  const copper = new THREE.MeshStandardMaterial({ color: '#5e9a85', roughness: 0.5, metalness: 0.4 });
  const landmark = (name) => P(E(...SPOTS.find((s) => s[0] === name).slice(1, 3)));
  const addOcc = (m) => {
    m.castShadow = m.receiveShadow = true;
    m.userData.occludes = true;
    root.add(m);
    return m;
  };
  const marks = [];
  {
    // Mansión del Gobernador: un palacio con cúpula de cobre
    const [x, z] = landmark('Mansión del Gobernador');
    const body = addOcc(new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 1.6), stone));
    body.position.set(x, 0.8, z);
    const dome = addOcc(new THREE.Mesh(new THREE.SphereGeometry(0.7, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), copper));
    dome.position.set(x, 1.6, z);
    marks.push(['Mansión del Gobernador', x, 2.9, z]);
  }
  {
    // Universidad: patios y una torre de reloj
    const [x, z] = landmark('Universidad');
    for (const [dx, dz, w, d] of [[0, -0.7, 2.6, 0.6], [0, 0.7, 2.6, 0.6], [-1, 0, 0.6, 2], [1, 0, 0.6, 2]]) {
      const b = addOcc(new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, d), stone));
      b.position.set(x + dx, 0.55, z + dz);
    }
    const tower = addOcc(new THREE.Mesh(new THREE.BoxGeometry(0.5, 3, 0.5), stone));
    tower.position.set(x + 1, 1.5, z - 0.7);
    const cap = addOcc(new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.8, 4), roofDark));
    cap.rotation.y = Math.PI / 4;
    cap.position.set(x + 1, 3.4, z - 0.7);
    marks.push(['Universidad', x, 4.1, z]);
  }
  for (const name of ['Mansión Tekiel', 'Mansión Ladrian']) {
    // mansiones de las casas nobles: un cuerpo con alas y jardín
    const [x, z] = landmark(name);
    const lawn = new THREE.Mesh(new THREE.CircleGeometry(1.3, 24).rotateX(-Math.PI / 2), park.material);
    lawn.position.set(x, 0.07, z);
    root.add(lawn);
    const b = addOcc(new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.2, 0.8), stone));
    b.position.set(x, 0.6, z);
    const roof = addOcc(new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.6, 4), roofDark));
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1, 1, 0.5);
    roof.position.set(x, 1.5, z);
    marks.push([name, x, 2.4, z]);
  }

  /* muelles y barcos en la bahía */
  const dock = new THREE.MeshStandardMaterial({ color: '#5a4a3a', roughness: 1 });
  for (let i = 0; i < 7; i++) {
    const z = -6 + i * 2.2;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(3, 0.18, 0.45), dock);
    pier.position.set(-RAD - 1.2, 0.12, z);
    root.add(pier);
    if (r() < 0.75) {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.35, 0.6), carMat[0]);
      hull.position.set(-RAD - 1.6, 0.2, z + 0.65);
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.7, 8), carMat[1]);
      stack.position.set(-RAD - 1.3, 0.7, z + 0.65);
      for (const m of [hull, stack]) {
        m.castShadow = true;
        root.add(m);
      }
    }
  }

  /* las casas: ladrillo y piedra, más altas hacia el centro, con techos a dos aguas */
  const free = (x, z) => {
    const px = x * 10 + 500, py = z * 10 + 320;
    const d = Math.hypot(x, z);
    if (d < HUBR + 0.9 || d > RAD - 0.6 || inBay(px, py) || nearWater(px, py)) return false;
    if (Math.abs(d - RAD) < 0.9 || Math.abs(d - 15) < 0.6) return false;
    const a = Math.atan2(z, x);
    for (const b of avenues) {
      let diff = Math.abs(a - b) % (Math.PI * 2);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < Math.PI / 2 && diff * d < 0.6) return false;
    }
    if (rails.some((pts) => pts.some(([rx, rz], i) => {
      if (!i) return false;
      const [ax, az] = pts[i - 1];
      const t = Math.max(0, Math.min(1, ((x - ax) * (rx - ax) + (z - az) * (rz - az)) / ((rx - ax) ** 2 + (rz - az) ** 2 || 1)));
      return Math.hypot(x - (ax + t * (rx - ax)), z - (az + t * (rz - az))) < 0.45;
    }))) return false;
    return !marks.some(([, mx, , mz]) => Math.hypot(x - mx, z - mz) < 1.8);
  };
  const N = 4200;
  const mats = [facade(THREE, '#7c4a3a', 'el-ladrillo'), facade(THREE, '#8e5c45', 'el-ladrillo2'), facade(THREE, '#9a9080', 'el-piedra'), facade(THREE, '#6e6a66', 'el-gris')];
  const box = new THREE.BoxGeometry(1, 1, 1);
  box.translate(0, 0.5, 0);
  const prism = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]), { depth: 1, bevelEnabled: false });
  prism.translate(0, 0, -0.5);
  const lists = mats.map(() => []);
  for (let tries = 0, k = 0; k < N && tries < 30000; tries++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * RAD;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!free(x, z)) continue;
    const centre = 1 - d / RAD;
    const h = 0.35 + r() * 0.5 + centre * centre * (0.6 + r() * 1.6);
    lists[Math.floor(r() * mats.length)].push({ x, z, w: 0.45 + r() * 0.45, d: 0.4 + r() * 0.4, h, rot: a + (r() - 0.5) * 0.3 });
    k++;
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), yAxis = new THREE.Vector3(0, 1, 0);
  const roofs = new THREE.InstancedMesh(prism, roofDark, N);
  let rk = 0;
  lists.forEach((list, mi) => {
    const inst = new THREE.InstancedMesh(box, mats[mi], list.length);
    list.forEach((b, i) => {
      q.setFromAxisAngle(yAxis, -b.rot);
      m4.compose(p.set(b.x, 0.04, b.z), q, s.set(b.w, b.h, b.d));
      inst.setMatrixAt(i, m4);
      m4.compose(p.set(b.x, 0.04 + b.h, b.z), q, s.set(b.w, 0.28, b.d));
      roofs.setMatrixAt(rk++, m4);
    });
    inst.castShadow = inst.receiveShadow = true;
    root.add(inst);
  });
  roofs.count = rk;
  roofs.castShadow = true;
  root.add(roofs);

  /* faroles: luces eléctricas a lo largo de las avenidas y los anillos */
  const lamps = [];
  for (const a of avenues) for (let d = HUBR + 0.8; d < RAD + 3; d += 1.1) for (const side of [-1, 1]) lamps.push([Math.cos(a) * d - Math.sin(a) * side * 0.45, Math.sin(a) * d + Math.cos(a) * side * 0.45]);
  for (const rad of [RAD + 0.55, 15.4]) for (let t = 0; t < Math.PI * 2; t += 1.1 / rad) lamps.push([Math.cos(t) * rad, Math.sin(t) * rad]);
  const glowTex = canvasTexture(THREE, 32, 32, (g) => {
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,230,170,1)');
    gr.addColorStop(0.35, 'rgba(255,200,120,0.5)');
    gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 32, 32);
  });
  const lampGeo = new THREE.BufferGeometry();
  lampGeo.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap(([x, z]) => [x, 0.45, z]), 3));
  root.add(new THREE.Points(lampGeo, new THREE.PointsMaterial({ map: glowTex, size: 0.55, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffffff' })));

  /* chimeneas de las fábricas, junto a los muelles, con humo */
  const smokeTex = canvasTexture(THREE, 64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(120,115,110,0.7)');
    gr.addColorStop(1, 'rgba(120,115,110,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  });
  const puffs = [];
  const brick = carMat[1];
  for (const [x, z] of [[-20, -8], [-21.5, 6], [-18, 11], [-16, -13], [19, 12], [21, -6]]) {
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3, 10), brick);
    ch.position.set(x, 1.5, z);
    ch.castShadow = true;
    root.add(ch);
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false }));
      sp.userData = { x, z, t: i / 10 };
      root.add(sp);
      puffs.push(sp);
    }
  }

  const mist = mists(THREE, root, { w: 80, d: 70, y: 0.5, count: 6, seed: 'el-brumas', opacity: 0.22 });

  /* nombres */
  const octants = ['1.º', '2.º', '3.º', '4.º', '5.º', '6.º', '7.º', '8.º'].map((n, i) => {
    const a = -Math.PI / 2 + Math.PI / 8 + (i * Math.PI) / 4;
    return { at: [Math.cos(a) * 20, 1.5, Math.sin(a) * 20], text: `${n} octante`, kind: 'note' };
  });
  const [ebx, ebz] = landmark('Eastbridge');
  const [mmx, mmz] = landmark('Muelles Mercantes');
  const labels = [
    { at: [0, 9, -6], text: 'Elendel', sub: 'Capital de la Cuenca', kind: 'title' },
    { at: [0, 2.2, 0], text: 'Campo del Renacimiento', sub: 'estatuas de Kelsier y Vin', kind: 'major' },
    ...marks.map(([text, x, y, z]) => ({ at: [x, y, z], text, kind: 'small' })),
    { at: [-31, 0.6, 6], text: 'Bahía Hammondar', kind: 'note' },
    { at: [mmx - 1, 1.6, mmz], text: 'Muelles Mercantes', kind: 'small' },
    { at: [ebx, 1, ebz], text: 'Eastbridge', kind: 'note' },
    { at: [28, 0.8, 1], text: 'Río Irongate', kind: 'note' },
    ...octants,
  ];

  let t = 0, trainS = 0;
  return {
    root,
    target: new THREE.Vector3(0, 0, 1),
    radius: 22,
    view: [-0.35, 0.5, 1],
    maxPolar: 1.38,
    sky: skyTexture(THREE, '#152339', '#4a5d80', '#e0a070'),
    fog: new THREE.Fog('#6f7690', 90, 300),
    exposure: 1.1,
    labels,
    update(dt) {
      t += dt;
      mist(dt);
      // el tren
      trainS += dt * 2.4;
      cars.forEach((car, i) => {
        const at = trainPath.at(trainS - i * 0.95);
        car.position.set(at.x, 0.29, at.z);
        car.rotation.y = -at.angle;
      });
      // el humo sube, se agranda y se deshace
      for (const sp of puffs) {
        const u = (sp.userData.t + t * 0.12) % 1;
        sp.position.set(sp.userData.x + u * 2.2, 3 + u * 3.5, sp.userData.z - u * 0.8);
        sp.scale.setScalar(0.5 + u * 2.4);
        sp.material.opacity = 0.65 * (1 - u);
      }
    },
  };
}
