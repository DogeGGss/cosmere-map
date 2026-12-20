/**
 * Kredik Shaw en 3D: la colina de las mil agujas. La planta está en
 * ../kredik-layout.js (la comparte con el plano). También exporta las piezas
 * que usa Luthadel: el palacio entero, a escala, y el aire del Imperio Final
 * (ceniza que cae, brumas, cielo rojizo).
 */
import { canvasTexture, skyTexture } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';
import { HILL, THRONE, SANCTUM, ENTRY, SPIRES, HALLS } from '../kredik-layout.js';

/* ---------- el aire del Imperio Final ---------- */

export const ASH_LOOK = { sky: ['#1d1310', '#5a3122', '#9c5c40'], fog: '#5a3c30', sun: 2.1, sunColor: '#ffae7a', hemi: ['#d9a58a', '#241c19', 0.9] };

export function lights(THREE, root, { span = 70 } = {}) {
  root.add(new THREE.HemisphereLight(ASH_LOOK.hemi[0], ASH_LOOK.hemi[1], ASH_LOOK.hemi[2]));
  // el sol rojo, bajo, entre la ceniza
  const sun = new THREE.DirectionalLight(ASH_LOOK.sunColor, ASH_LOOK.sun);
  sun.position.set(-span, span * 0.75, span * 0.55);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 5, far: span * 4 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.25;
  root.add(sun, sun.target);
}

/** Ceniza que cae sin parar sobre una caja de `w` × `h` × `d`. Devuelve la función que la anima. */
export function ashfall(THREE, root, { w = 120, h = 50, d = 90, count = 4000, seed = 'ceniza' } = {}) {
  const r = rng(seed);
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) pos.set([(r() - 0.5) * w, r() * h, (r() - 0.5) * d], i * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const flake = canvasTexture(THREE, 32, 32, (g) => {
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 32, 32);
  });
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#3a3330', size: 0.32, map: flake, transparent: true, opacity: 0.85, depthWrite: false }));
  root.add(pts);
  const a = geo.attributes.position;
  return (dt, t) => {
    for (let i = 0; i < count; i++) {
      let y = a.getY(i) - dt * (1.2 + (i % 7) * 0.15);
      let x = a.getX(i) + dt * (0.8 + Math.sin(t * 0.5 + i) * 0.4);
      if (y < 0) y += h;
      if (x > w / 2) x -= w;
      a.setXY(i, x, y);
    }
    a.needsUpdate = true;
  };
}

/** Bancos de bruma bajos que se mueven despacio. */
export function mists(THREE, root, { w = 140, d = 100, y = 1.5, count = 7, seed = 'brumas', opacity = 0.3 } = {}) {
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

/** Piedra oscura con hiladas y ventanas angostas. */
function darkStone(THREE, color, seed, windows) {
  const r = rng(seed);
  return canvasTexture(THREE, 128, 256, (g, w, h) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,235,220' : '0,0,0'},${r() * 0.07})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 6, 1 + r() * 3);
    }
    for (let y = 0; y < h; y += 12) {
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(0, y, w, 1);
    }
    if (windows) {
      for (let y = 18; y < h - 20; y += 46) for (let x = 14; x < w; x += 34) {
        g.fillStyle = '#0d0a0a';
        g.fillRect(x, y, 6, 22);
        g.beginPath();
        g.arc(x + 3, y, 3, Math.PI, 0);
        g.fill();
      }
    }
  }, { repeat: [1, 1] });
}

/** Vitrales: ventanas altas en punta, de vidrios de colores, que brillan. */
function stainedGlass(THREE, seed) {
  const r = rng(seed);
  const colors = ['#c83c32', '#2f6ad0', '#e2b03a', '#3da06a', '#9a4cc8', '#e0763a'];
  // los paños de cada ventana, sorteados una vez: el color y el brillo coinciden
  const panes = [];
  for (let x = 16; x < 512 - 24; x += 48) for (let py = 40; py < 256 - 30; py += 14) for (let px = 0; px < 24; px += 8) panes.push([x + px, py, colors[Math.floor(r() * colors.length)]]);
  const draw = (lit) => (g, w, h) => {
    g.fillStyle = lit ? '#000' : '#1d1918';
    g.fillRect(0, 0, w, h);
    g.globalAlpha = lit ? 0.9 : 0.75;
    for (const [x, y, c] of panes) {
      g.fillStyle = c;
      g.fillRect(x, y, 7, 13);
    }
    g.globalAlpha = 1;
    // la punta de cada ventana
    for (let x = 16; x < w - 24; x += 48) {
      g.fillStyle = lit ? '#000' : '#1d1918';
      g.beginPath();
      g.moveTo(x - 1, 40);
      g.lineTo(x + 12, 14);
      g.lineTo(x + 25, 40);
      g.lineTo(x + 25, 30);
      g.lineTo(x + 12, 6);
      g.lineTo(x - 1, 30);
      g.fill();
    }
  };
  return { map: canvasTexture(THREE, 512, 256, draw(false), { repeat: [1, 1] }), emissive: canvasTexture(THREE, 512, 256, draw(true), { repeat: [1, 1] }) };
}

/**
 * El palacio entero, con la colina en el origen. `simple` deja afuera lo que
 * no se ve de lejos (para Luthadel).
 */
export function kredikShaw(THREE, { simple = false } = {}) {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ map: darkStone(THREE, '#3a3332', 'ks-piedra', true), roughness: 0.75, metalness: 0.1 });
  const plain = new THREE.MeshStandardMaterial({ map: darkStone(THREE, '#332d2c', 'ks-liso', false), roughness: 0.85 });
  const spireMat = new THREE.MeshStandardMaterial({ color: '#4a4241', roughness: 0.45, metalness: 0.3 });
  const hillMat = new THREE.MeshStandardMaterial({ map: darkStone(THREE, '#4a403b', 'ks-colina', false), roughness: 0.95 });
  const occ = (m) => {
    m.castShadow = m.receiveShadow = true;
    m.userData.occludes = true;
    g.add(m);
    return m;
  };

  // la colina, en dos terrazas con muros de contención
  const terrace = (rx, rz, h, y0) => {
    const geo = new THREE.CylinderGeometry(1, 1.06, h, 64);
    const m = new THREE.Mesh(geo, hillMat);
    m.scale.set(rx, 1, rz);
    m.position.y = y0 + h / 2;
    return occ(m);
  };
  terrace(HILL.rx, HILL.rz, 2.2, 0);
  terrace(HILL.rx - 3, HILL.rz - 2.4, 1.6, 2.2);
  const top = 3.8;

  // escalinata de la entrada, desde el oeste
  for (let i = 0; i < 8; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, (i + 1) * (top / 8), 6), plain);
    step.position.set(ENTRY.x - 4 + i * 1.1, ((i + 1) * (top / 8)) / 2, ENTRY.z);
    occ(step);
  }
  // el portal
  const gate = new THREE.Mesh(new THREE.BoxGeometry(3, 7, 8), stone);
  gate.position.set(ENTRY.x + 6.5, top + 3.5, ENTRY.z);
  occ(gate);

  // salones bajos: la masa negra del palacio
  for (const h of HALLS) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(h.w, h.h, h.d), stone);
    m.position.set(h.x, top + h.h / 2, h.z);
    m.rotation.y = h.rot;
    occ(m);
  }

  // la sala del trono: una nave alta con vitrales a los costados y un techo afilado
  const { map, emissive } = stainedGlass(THREE, 'ks-vitrales');
  const glassMat = new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: emissive, emissiveIntensity: 1.1, roughness: 0.5 });
  const tw = THRONE.x1 - THRONE.x0, td = THRONE.z1 - THRONE.z0;
  const throne = new THREE.Mesh(new THREE.BoxGeometry(tw, THRONE.h, td), [plain, plain, plain, plain, glassMat, glassMat]);
  throne.position.set((THRONE.x0 + THRONE.x1) / 2, top + THRONE.h / 2, (THRONE.z0 + THRONE.z1) / 2);
  occ(throne);
  const roofShape = new THREE.Shape([new THREE.Vector2(-td / 2 - 0.3, 0), new THREE.Vector2(td / 2 + 0.3, 0), new THREE.Vector2(0, 7)]);
  const roof = new THREE.ExtrudeGeometry(roofShape, { depth: tw, bevelEnabled: false });
  roof.rotateY(Math.PI / 2);
  roof.translate(THRONE.x0, top + THRONE.h, (THRONE.z0 + THRONE.z1) / 2);
  occ(new THREE.Mesh(roof, spireMat));
  // un rosetón en la cabecera
  const rose = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32), glassMat);
  rose.rotation.y = -Math.PI / 2;
  rose.position.set(THRONE.x0 - 0.02, top + THRONE.h * 0.7, 0);
  g.add(rose);

  // el santuario: un bloque cerrado, sin ventanas, con una cúpula baja
  const sanct = new THREE.Mesh(new THREE.BoxGeometry(SANCTUM.w, SANCTUM.h, SANCTUM.d), plain);
  sanct.position.set(SANCTUM.x, top + SANCTUM.h / 2, SANCTUM.z);
  occ(sanct);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(SANCTUM.w * 0.42, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), spireMat);
  dome.position.set(SANCTUM.x, top + SANCTUM.h, SANCTUM.z);
  occ(dome);

  // las agujas: torres de cuatro u ocho caras con una punta muy alta
  const bodies = { 4: [], 8: [] };
  for (const s of SPIRES) bodies[s.sides].push(s);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  for (const sides of [4, 8]) {
    const list = bodies[sides];
    const body = new THREE.CylinderGeometry(0.86, 1, 1, sides);
    body.translate(0, 0.5, 0);
    if (sides === 4) body.rotateY(Math.PI / 4);
    const cap = new THREE.ConeGeometry(1, 1, sides);
    cap.translate(0, 0.5, 0);
    if (sides === 4) cap.rotateY(Math.PI / 4);
    const iBody = new THREE.InstancedMesh(body, stone, list.length);
    const iCap = new THREE.InstancedMesh(cap, spireMat, list.length);
    list.forEach((s, i) => {
      q.setFromEuler(e.set(s.lean, 0, s.lean * 0.7));
      m4.compose(p.set(s.x, top, s.z), q, sc.set(s.w, s.h, s.w));
      iBody.setMatrixAt(i, m4);
      const up = new THREE.Vector3(0, s.h, 0).applyQuaternion(q);
      m4.compose(p.set(s.x + up.x, top + up.y, s.z + up.z), q, sc.set(s.w * 0.92, s.cap, s.w * 0.92));
      iCap.setMatrixAt(i, m4);
    });
    for (const m of [iBody, iCap]) occ(m);
  }

  // ventanas encendidas, aquí y allá en las torres
  if (!simple) {
    const r = rng('ks-ventanas');
    const win = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 1, 0.22), new THREE.MeshBasicMaterial({ color: '#ffb36a' }), 160);
    const c = new THREE.Color();
    let k = 0;
    for (const s of SPIRES) {
      const n = Math.floor(r() * 4);
      for (let j = 0; j < n && k < 160; j++) {
        const a = Math.floor(r() * 4) * (Math.PI / 2) + Math.PI / 4;
        const y = top + 2 + r() * (s.h - 3);
        m4.compose(p.set(s.x + Math.cos(a) * s.w * 0.72, y, s.z + Math.sin(a) * s.w * 0.72), q.identity(), sc.set(1, 1, 1));
        win.setMatrixAt(k, m4);
        win.setColorAt(k, c.set(r() < 0.75 ? '#ffb36a' : ['#ff5a4a', '#6f9bff', '#ffd75a'][Math.floor(r() * 3)]));
        k++;
      }
    }
    win.count = k;
    g.add(win);
  }
  g.userData.top = top;
  return g;
}

/* ---------- la escena ---------- */

/** Casas de la ciudad alrededor de la colina. */
function city(THREE, root) {
  const r = rng('ks-ciudad');
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.95 }), 1400);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  let k = 0;
  for (let tries = 0; k < 1400 && tries < 8000; tries++) {
    const x = (r() - 0.5) * 200, z = (r() - 0.5) * 160;
    if (Math.hypot(x / (HILL.rx + 6), z / (HILL.rz + 6)) < 1 || Math.hypot(x, z) > 95) continue;
    if (Math.abs(z) < 2.5 && x < 0) continue; // la avenida que llega a la entrada
    if (Math.abs(Math.sin(x * 0.21) + Math.cos(z * 0.27)) < 0.18) continue; // calles
    s.set(1.2 + r() * 2.2, 0.8 + r() * 1.8, 1.2 + r() * 2);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (r() - 0.5) * 0.4);
    m.compose(p.set(x, 0, z), q, s);
    inst.setMatrixAt(k, m);
    inst.setColorAt(k, c.set(['#3b3330', '#463c37', '#2f2826', '#524741'][Math.floor(r() * 4)]));
    k++;
  }
  inst.count = k;
  inst.castShadow = inst.receiveShadow = true;
  root.add(inst);
}

export function build(THREE) {
  const root = new THREE.Group();
  lights(THREE, root);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(500, 500).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: darkStone(THREE, '#3d332e', 'ks-suelo', false), roughness: 1 }),
  );
  ground.material.map.repeat.set(40, 40);
  ground.receiveShadow = true;
  root.add(ground);
  city(THREE, root);
  root.add(kredikShaw(THREE));
  const ash = ashfall(THREE, root, { w: 130, h: 55, d: 100 });
  const mist = mists(THREE, root, { w: 160, d: 120, y: 2 });
  const top = 3.8;

  const labels = [
    { at: [-2, 48, 0], text: 'Kredik Shaw', sub: 'la colina de las mil agujas', kind: 'title' },
    { at: [(THRONE.x0 + THRONE.x1) / 2, top + THRONE.h + 8.5, 0], text: 'Sala del trono', sub: 'vitrales a los dos lados', kind: 'major' },
    { at: [SANCTUM.x, top + SANCTUM.h + 4, SANCTUM.z], text: 'Santuario del Lord Legislador', sub: 'guarda una choza de piedra', kind: 'small' },
    { at: [ENTRY.x - 1, top + 2, ENTRY.z + 4.6], text: 'Escalinata y portal', kind: 'small' },
    { at: [-6, 30, -13], text: 'Agujas de piedra negra', sub: 'de alturas distintas, sin simetría', kind: 'note' },
    { at: [-46, 2, 18], text: 'Luthadel', sub: 'la ciudad, bajo la ceniza', kind: 'note' },
  ];

  let t = 0;
  return {
    root,
    target: new THREE.Vector3(-2, 14, 0),
    radius: 40,
    view: [-0.55, 0.55, 1],
    maxPolar: 1.38,
    sky: skyTexture(THREE, ...ASH_LOOK.sky),
    fog: new THREE.Fog(ASH_LOOK.fog, 110, 380),
    exposure: 1.15,
    labels,
    update(dt) {
      t += dt;
      ash(dt, t);
      mist(dt);
    },
  };
}
