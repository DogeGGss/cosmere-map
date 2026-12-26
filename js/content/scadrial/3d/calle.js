/**
 * Lo que da vida a las calles de Elendel: árboles, flores, faroles, gente,
 * automóviles, trenes y barcos de río. Mide en metros; los vehículos miran a
 * +x. Lo que se tiñe de a uno (hojas, carrocerías, ropa) usa materiales
 * blancos.
 */
import { LITE, canvasTexture } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';

const TAU = Math.PI * 2;

export function street(THREE, { Pieza, place, mats, lam, hull }) {
  /* ---------- follaje: manojos de hojas recortadas ---------- */

  const sprig = (seed, draw) => canvasTexture(THREE, 128, 128, (g) => {
    const r = rng(seed);
    g.clearRect(0, 0, 128, 128);
    draw(g, r);
  });
  const leafy = sprig('e2-hojas', (g, r) => {
    for (let i = 0; i < 250; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 50, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d * 0.9;
      const v = Math.round(105 + (i / 250) * 105 + r() * 45);
      g.fillStyle = `rgb(${v},${v},${Math.round(v * 0.9)})`;
      g.save();
      g.translate(x, y);
      g.rotate(a + (r() - 0.5) * 1.6);
      g.beginPath();
      g.ellipse(0, 0, 8.5, 4.2, 0, 0, TAU);
      g.fill();
      g.restore();
    }
  });
  const bloom = sprig('e2-flores', (g, r) => {
    for (let i = 0; i < 90; i++) {
      const x = 8 + r() * 112;
      g.strokeStyle = `rgb(${60 + r() * 40},${115 + r() * 45},${50 + r() * 25})`;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(x, 128);
      g.quadraticCurveTo(x + (r() - 0.5) * 12, 92, x + (r() - 0.5) * 26, 40 + r() * 50);
      g.stroke();
    }
    for (let i = 0; i < 46; i++) {
      const x = 12 + r() * 104, y = 14 + r() * 62, s = 4.4 + r() * 3, c = ['#ffffff', '#f3f0ff', '#dfe4ff', '#cdd3ff'][Math.floor(r() * 4)];
      for (let k = 0; k < 5; k++) {
        g.fillStyle = c;
        g.beginPath();
        g.ellipse(x + Math.cos((k * TAU) / 5) * s * 0.75, y + Math.sin((k * TAU) / 5) * s * 0.75, s * 0.66, s * 0.5, (k * TAU) / 5, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#f2c45a';
      g.beginPath();
      g.arc(x, y, s * 0.34, 0, TAU);
      g.fill();
    }
  });
  /** Las dos caras de cada hoja toman la misma luz, la de la copa entera. */
  const foliage = (map) => {
    const m = lam({ map, side: THREE.DoubleSide, alphaTest: 0.42 }), base = m.onBeforeCompile;
    m.onBeforeCompile = (s) => {
      base(s);
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    return m;
  };
  mats.fronda = foliage(leafy);
  mats.verde = foliage(leafy); // la misma hoja, ya teñida: para las huertas de las azoteas
  mats.verde.color.set('#86a552');
  mats.flores = foliage(bloom);
  mats.pintura = new THREE.MeshPhongMaterial({ color: '#ffffff', specular: '#8c8c8c', shininess: 60 });
  mats.goma = lam({ color: '#1f1e20' });
  mats.locomotora = new THREE.MeshPhongMaterial({ color: '#2f3b3a', specular: '#9aa6a4', shininess: 40 });
  mats.vagon = lam({ color: '#7d2b26' });
  mats.crema = lam({ color: '#ead9b4' });

  const own = { own: true };
  /**
   * Una copa: por dentro un cuerpo oscuro, por fuera manojos de hojas. Las
   * normales salen del centro, así la luz la recorre como a un volumen.
   */
  function crown(p, seed, blobs, n, size, up = 0) {
    const r = rng(seed), pos = [], nor = [], uv = [], v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const total = blobs.reduce((s, b) => s + b[3] * b[4], 0);
    for (const [bx, by, bz, br, bh] of blobs) {
      const count = Math.round((n * br * bh) / total);
      for (let i = 0; i < count; i++) {
        const u = 1 - (2 * (i + 0.5)) / count, a = i * 2.39996 + r(), s = Math.sqrt(1 - u * u);
        const nx = Math.cos(a) * s, ny = u, nz = Math.sin(a) * s, cx = bx + nx * br * 0.8, cy = by + ny * bh * 0.8, cz = bz + nz * br * 0.8, k = size * (0.8 + r() * 0.45);
        q.setFromEuler(e.set((r() - 0.5) * 1.1, Math.atan2(nx, nz) + (r() - 0.5) * 1.5, r() * TAU));
        for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
          v.set(x * k, y * k * (1 + up), 0).applyQuaternion(q);
          pos.push(cx + v.x, cy + v.y, cz + v.z);
          v.set(nx + v.x * 0.16, ny * 0.8 + 0.28 + v.y * 0.16, nz + v.z * 0.16).normalize();
          nor.push(v.x, v.y, v.z);
          uv.push((x + 1) / 2, (y + 1) / 2);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    p.add('fronda', g, null, own);
    // el cuerpo lleva la misma textura, tomada de su centro, que es opaco
    for (const [bx, by, bz, br, bh] of blobs) {
      const b = new THREE.IcosahedronGeometry(1, 0), t = b.attributes.uv;
      for (let i = 0; i < t.count; i++) t.setXY(i, 0.45 + (i % 3) * 0.05, 0.47 + (i % 2) * 0.05);
      p.add('fronda', b.scale(br * 0.74, bh * 0.74, br * 0.74).translate(bx, by, bz), null, own);
    }
    return p;
  }
  const trunk = (p, h, r) => p.add('tronco', new THREE.CylinderGeometry(r * 0.6, r, h, 5, 1, true).translate(0, h / 2, 0));
  /** `kind`: 'roble' de copa ancha, 'tilo' para las veredas, 'cipres', o 'lejos', liviano, para los campos. */
  function tree(kind = 'roble') {
    const p = new Pieza();
    if (kind === 'cipres') return crown(trunk(p, 1.4, 0.3), 'cipres', [[0, 2.6, 0, 1.25, 2], [0, 5.2, 0, 1.12, 2.4], [0, 8.2, 0, 0.62, 2.2]], LITE ? 26 : 48, 0.72, 0.5);
    if (kind === 'tilo') return crown(trunk(p, 3.2, 0.24), 'tilo', [[0, 4.6, 0, 1.75, 1.7], [0.2, 6.2, 0.1, 1.3, 1.5]], LITE ? 15 : 26, 1.0);
    if (kind === 'lejos') return crown(trunk(p, 2.2, 0.3), 'lejos', [[0, 4, 0, 2.3, 2]], 9, 1.6);
    if (kind === 'monte') return crown(new Pieza(), 'lejos', [[0, 3.4, 0, 2.5, 2.3]], 3, 1.7); // en el bosque, el tronco no se ve
    trunk(p, 3, 0.36).beam('tronco', [0, 2.2, 0], [1.2, 4, 0.5], 0.14).beam('tronco', [0, 2.2, 0], [-1.1, 4, -0.5], 0.14);
    return crown(p, 'roble', [[0, 5.3, 0, 2.1, 1.8], [1.5, 4.3, 0.7, 1.5, 1.3], [-1.4, 4.4, -0.6, 1.6, 1.35], [0.2, 4.2, -1.5, 1.35, 1.2], [-0.3, 4.1, 1.5, 1.35, 1.2]], LITE ? 26 : 46, 1.05);
  }
  /** Mata de flores: tres planos cruzados. */
  function flowers() {
    const p = new Pieza();
    for (let i = 0; i < 3; i++) {
      const g = new THREE.PlaneGeometry(2.4, 1.5).translate(0, 0.7, 0), k = g.attributes.normal;
      for (let j = 0; j < k.count; j++) k.setXYZ(j, 0, 1, 0);
      p.add('flores', g, place(0, 0, 0, (i * Math.PI) / 3), own);
    }
    return p;
  }
  const bush = () => crown(new Pieza(), 'mata', [[0, 0.7, 0, 1.1, 0.8]], 9, 0.75);

  /* ---------- faroles, bancos y gente ---------- */

  const N = LITE ? 4 : 6;
  /** El farol en sí: vidrio, armazón y sombrerete. */
  const lantern = (p, x, y, z, s = 1) => {
    p.lathe('hierro', [[0.08, 0], [0.24, 0.14]].map(([a, b]) => [a * s, b * s]), x, y, z, 6);
    p.lathe('luz', [[0.21, 0.14], [0.36, 0.8]].map(([a, b]) => [a * s, b * s]), x, y, z, 6);
    return p.lathe('hierro', [[0.46, 0.78], [0.17, 1.08], [0.05, 1.22], [0, 1.52]].map(([a, b]) => [a * s, b * s]), x, y, z, 6);
  };
  const post = (p, h) => p.lathe('hierro', [[0.42, 0], [0.34, 0.3], [0.25, 0.95], [0.12, 1.25], [0.085, h - 0.35], [0.16, h - 0.22], [0.09, h]], 0, 0, 0, N);
  const lamp = () => lantern(post(new Pieza(), 4.2), 0, 4.2, 0, 1.15);
  /** De avenida: dos brazos curvos. */
  function lampDouble() {
    const p = post(new Pieza(), 5.3);
    p.lathe('hierro', [[0.09, 5.3], [0.16, 5.5], [0, 5.9]], 0, 0, 0, 6);
    for (const k of [-1, 1]) {
      const pts = [[0, 4.5], [0.7, 4.72], [1.12, 5.38]];
      for (let i = 1; i < pts.length; i++) p.beam('hierro', [k * pts[i - 1][0], pts[i - 1][1], 0], [k * pts[i][0], pts[i][1], 0], 0.055);
      p.beam('hierro', [0, 5.05, 0], [k * 0.85, 4.95, 0], 0.035);
      lantern(p, k * 1.12, 5.36, 0, 0.85);
    }
    return p;
  }
  function bench() {
    const p = new Pieza();
    for (const y of [0, 0.17, 0.34]) p.box('madera', 2.2, 0.07, 0.14, 0, 0.55, y - 0.1);
    for (const y of [0.78, 0.98]) p.box('madera', 2.2, 0.14, 0.06, 0, y, -0.24);
    for (const x of [-0.95, 0.95]) p.box('hierro', 0.09, 0.55, 0.5, x, 0, 0.05).box('hierro', 0.09, 0.65, 0.08, x, 0.5, -0.28);
    return p;
  }
  /** Peatón de galera o con vestido, según `skirt`; el abrigo se tiñe. */
  function walker(skirt) {
    const p = new Pieza();
    p.lathe('ropa', skirt ? [[0.36, 0.06], [0.2, 0.95], [0.25, 1.35], [0.09, 1.5]] : [[0.2, 0.5], [0.23, 0.95], [0.27, 1.35], [0.09, 1.52]], 0, 0, 0, 7);
    if (!skirt) for (const z of [-0.1, 0.1]) p.beam('goma', [0, 0, z], [0, 0.6, z], 0.09);
    p.add('piel', new THREE.IcosahedronGeometry(0.15, 0), place(0, 1.65, 0));
    p.lathe('goma', skirt ? [[0.27, 1.72], [0.17, 1.76], [0.14, 1.88], [0, 1.9]] : [[0.23, 1.73], [0.15, 1.75], [0.15, 1.98], [0, 1.99]], 0, 0, 0, 8);
    return p;
  }
  mats.ropa = lam({ color: '#ffffff' });
  mats.piel = lam({ color: '#c99673' });

  /* ---------- automóviles ---------- */

  const wheel = (p, x, z, r = 0.42) => {
    const k = Math.sign(z);
    p.add('goma', new THREE.CylinderGeometry(r, r, 0.17, LITE ? 9 : 14).rotateX(Math.PI / 2), place(x, r, z));
    p.add('crema', new THREE.CylinderGeometry(r * 0.66, r * 0.66, 0.03, LITE ? 7 : 10).rotateX(Math.PI / 2), place(x, r, z + k * 0.085));
    return p.add('dorado', new THREE.CylinderGeometry(r * 0.18, r * 0.24, 0.08, 6).rotateX(Math.PI / 2), place(x, r, z + k * 0.12));
  };
  /** Perfil de costado `[x, y]` extendido a lo ancho. */
  const slab = (p, mat, pts, w, z = 0) => p.add(mat, new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: w, bevelEnabled: false }).translate(0, 0, z - w / 2));
  /** `kind`: 'cerrado', 'abierto' o 'reparto'. */
  function motorcar(kind = 'cerrado') {
    const p = new Pieza();
    for (const x of [-1.32, 1.35]) for (const z of [-0.78, 0.78]) wheel(p, x, z);
    p.box('goma', 3.7, 0.16, 0.9, 0, 0.42);
    // capó, radiador y faros
    slab(p, 'pintura', [[0.62, 0.55], [1.85, 0.55], [1.85, 1.12], [1.7, 1.2], [0.62, 1.3]], 0.96);
    p.box('dorado', 0.09, 0.66, 0.84, 1.89, 0.55).box('goma', 0.05, 0.52, 0.68, 1.93, 0.61);
    for (const z of [-0.46, 0.46]) p.add('dorado', new THREE.CylinderGeometry(0.16, 0.09, 0.2, 8).rotateZ(-Math.PI / 2), place(1.98, 1.02, z)).add('luz', new THREE.CircleGeometry(0.13, 8).rotateY(Math.PI / 2), place(2.09, 1.02, z));
    p.box('dorado', 0.07, 0.1, 1.75, 2.16, 0.5).box('dorado', 0.07, 0.1, 1.75, -2.16, 0.5);
    // guardabarros curvos y estribo
    for (const z of [-0.8, 0.8]) for (const x of [-1.32, 1.35]) {
      const arc = Array.from({ length: 6 }, (_, i) => (i / 5) * Math.PI * 0.94 + 0.1);
      slab(p, 'goma', [...arc.map((a) => [x + Math.cos(a) * 0.6, 0.4 + Math.sin(a) * 0.56]), ...arc.reverse().map((a) => [x + Math.cos(a) * 0.53, 0.4 + Math.sin(a) * 0.49])], 0.32, z);
    }
    for (const z of [-0.82, 0.82]) p.box('goma', 1.7, 0.06, 0.3, 0, 0.4, z);
    if (kind === 'reparto') {
      slab(p, 'pintura', [[-2.05, 0.55], [0.62, 0.55], [0.62, 1.3], [0.45, 2.15], [-2.05, 2.15]], 1.5);
      p.box('crema', 2.7, 0.09, 1.62, -0.78, 2.15).box('vidrioauto', 0.6, 0.55, 1.52, 0.12, 1.4).box('crema', 1.5, 0.5, 1.53, -1.15, 1.25);
      return slab(p, 'vidrioauto', [[0.6, 1.36], [0.64, 1.36], [0.49, 2.05], [0.45, 2.05]], 1.2);
    }
    slab(p, 'pintura', [[-1.95, 0.6], [0.62, 0.55], [0.62, 1.28], [-1.5, 1.28], [-1.98, 1.05]], 1.36);
    if (kind === 'abierto') {
      for (const x of [-0.15, -1.15]) p.box('cuero', 0.6, 0.26, 1.16, x, 1.2).box('cuero', 0.2, 0.62, 1.2, x - 0.36, 1.2);
      slab(p, 'vidrioauto', [[0.6, 1.28], [0.63, 1.28], [0.45, 1.8], [0.42, 1.8]], 1.24);
      slab(p, 'goma', [[-1.9, 1.24], [-1.55, 1.24], [-1.6, 1.5], [-1.95, 1.46]], 1.36); // la capota plegada
      return p.add('goma', new THREE.TorusGeometry(0.19, 0.03, 4, 9).rotateY(Math.PI / 2 - 0.3), place(0.28, 1.5, 0.32));
    }
    slab(p, 'vidrioauto', [[-1.62, 1.28], [0.6, 1.28], [0.38, 1.88], [-1.5, 1.88]], 1.26);
    for (const x of [-1.52, -0.5, 0.45]) p.box('pintura', 0.11, 0.62, 1.32, x, 1.27);
    slab(p, 'goma', [[-1.72, 1.86], [0.56, 1.86], [0.46, 1.97], [-0.5, 2.03], [-1.6, 1.97]], 1.44);
    return p.add('goma', new THREE.TorusGeometry(0.3, 0.09, 5, 10).rotateY(Math.PI / 2), place(-2.08, 0.98, 0));
  }
  mats.cuero = lam({ color: '#6e3f2a' });
  mats.vidrioauto = new THREE.MeshPhongMaterial({ color: '#33424c', specular: '#dfeaf0', shininess: 90 });

  /* ---------- el tren ---------- */

  const roller = (p, mat, x, y, r, l, n = 14, r2 = r) => p.add(mat, new THREE.CylinderGeometry(r2, r, l, n).rotateZ(-Math.PI / 2), place(x, y, 0));
  const disc = (p, x, z, r, rim = 'vagon') => {
    p.add('hierro', new THREE.CylinderGeometry(r, r, 0.16, 14).rotateX(Math.PI / 2), place(x, r + 0.12, z));
    return p.add(rim, new THREE.TorusGeometry(r * 0.8, r * 0.09, 4, 14), place(x, r + 0.12, z + Math.sign(z) * 0.09));
  };
  /** Locomotora a vapor con su ténder; 13 m en total. */
  function engine() {
    const p = new Pieza();
    p.box('hierro', 12.6, 0.4, 2.3, 0, 1.15);
    // caldera, caja de humo, aros y puerta
    roller(p, 'locomotora', 2.4, 2.75, 1.12, 5.2);
    roller(p, 'hierro', 5.4, 2.75, 1.18, 0.9);
    roller(p, 'hierro', 5.95, 2.75, 1.0, 0.25, 14, 0.7);
    roller(p, 'dorado', 6.1, 2.75, 0.16, 0.12, 8);
    for (const x of [0.6, 2, 3.4, 4.9]) roller(p, 'dorado', x, 2.75, 1.15, 0.1);
    p.lathe('hierro', [[0.5, 0], [0.34, 0.25], [0.34, 1.1], [0.52, 1.35], [0.52, 1.5], [0.36, 1.5]], 5.4, 3.75, 0, 12);
    for (const [x, m] of [[3.9, 'locomotora'], [2.3, 'dorado']]) p.lathe(m, [[0.52, 0], [0.44, 0.15], [0.44, 0.55], [0.28, 0.8], [0, 0.88]], x, 3.72, 0, 10);
    p.box('hierro', 0.5, 0.55, 0.5, 5.75, 3.85).add('luz', new THREE.CircleGeometry(0.22, 10).rotateY(Math.PI / 2), place(6.02, 4.13, 0));
    // cabina
    p.box('locomotora', 2.2, 1.5, 2.7, -1.2, 1.5).box('locomotora', 0.14, 1.5, 2.7, -0.17, 3).box('locomotora', 0.14, 1.5, 2.7, -2.2, 3);
    for (const x of [-0.2, -1.2, -2.2]) for (const z of [-1.28, 1.28]) p.box('locomotora', 0.16, 1.5, 0.12, x, 3, z);
    p.box('luz', 1.9, 0.8, 0.8, -1.2, 3.1);
    p.along('hierro', [[1.6, 0], [0.9, 0.38], [0, 0.5], [-0.9, 0.38], [-1.6, 0], [-1.6, 0.1], [-0.9, 0.5], [0, 0.63], [0.9, 0.5], [1.6, 0.1]], -1.5, 1.35, -1.2, 4.42);
    p.box('vagon', 2.26, 0.1, 2.76, -1.2, 1.62).box('dorado', 2.26, 0.07, 2.77, -1.2, 2.85);
    // ruedas, bielas y cilindros
    for (const z of [-1.05, 1.05]) {
      for (const x of [0.1, 1.8, 3.5]) disc(p, x, z, 0.78);
      for (const x of [4.9, 5.9]) disc(p, x, z, 0.42);
      p.box('dorado', 3.7, 0.15, 0.1, 1.8, 0.72, z * 1.2).box('dorado', 1.5, 0.1, 0.1, 4.2, 0.9, z * 1.24);
      p.add('locomotora', new THREE.CylinderGeometry(0.36, 0.36, 1.1, 10).rotateZ(Math.PI / 2), place(5.3, 1.15, z * 1.12));
      p.box('vagon', 6.3, 0.14, 0.4, 2.8, 1.75, z * 1.1);
    }
    // el rastrillo de adelante
    p.box('vagon', 0.25, 0.5, 2.5, 6.35, 0.95);
    for (let i = -3; i <= 3; i++) p.beam('vagon', [6.4, 1, i * 0.16], [7.1, 0.2, i * 0.34], 0.055);
    // ténder con carbón
    p.box('locomotora', 3.5, 1.75, 2.5, -4.45, 1.5).box('dorado', 3.52, 0.07, 2.52, -4.45, 3.0).box('vagon', 3.52, 0.1, 2.52, -4.45, 1.62);
    const r = rng('carbon');
    for (let i = 0; i < 16; i++) p.add('goma', new THREE.IcosahedronGeometry(0.3 + r() * 0.2, 0), place(-5.8 + r() * 2.7, 3.2 + r() * 0.15, (r() - 0.5) * 1.8));
    for (const z of [-1.02, 1.02]) for (const x of [-5.6, -3.4]) disc(p, x, z, 0.46);
    return p;
  }
  /** Vagón de pasajeros; `last`, con la baranda y el farol de cola. */
  function coach() {
    const p = new Pieza().box('hierro', 11.2, 0.3, 2.5, 0, 0.95);
    p.box('vagon', 10, 1.05, 2.8, 0, 1.25).box('crema', 10, 1.2, 2.74, 0, 2.3).box('dorado', 10.02, 0.07, 2.84, 0, 2.27).box('dorado', 10.02, 0.05, 2.83, 0, 1.42);
    for (let i = 0; i < 7; i++) for (const z of [-1, 1]) p.box('luz', 0.86, 0.78, 0.05, -4.2 + i * 1.4, 2.48, z * 1.38).box('vagon', 0.94, 0.07, 0.09, -4.2 + i * 1.4, 2.42, z * 1.4);
    // techo curvo con linternón
    p.along('hierro', [[1.55, 0], [1.2, 0.3], [0.7, 0.42], [-0.7, 0.42], [-1.2, 0.3], [-1.55, 0]], -5.5, 5.5, 0, 3.48);
    p.box('crema', 8.6, 0.26, 1.2, 0, 3.86).box('hierro', 9, 0.1, 1.45, 0, 4.12);
    for (const x of [-5.45, 5.45]) for (const z of [-1.15, 1.15]) p.box('hierro', 0.07, 2.4, 0.07, x, 1.2, z).box('hierro', 0.07, 0.07, 1.1, x, 2.05, z * 0.55);
    for (const x of [-4.1, -3, 3, 4.1]) for (const z of [-1, 1]) p.add('goma', new THREE.CylinderGeometry(0.4, 0.4, 0.16, 9).rotateX(Math.PI / 2), place(x, 0.52, z));
    for (const x of [-3.55, 3.55]) p.box('goma', 2.3, 0.25, 2.2, x, 0.52);
    return p;
  }

  /* ---------- barcos de río: bajos, para pasar por los puentes ---------- */

  function barge() {
    const p = hull(new Pieza(), 15, 3.4, 1, 'madera');
    p.box('crema', 3, 1.1, 2.3, -4.9, 1).box('vidriera', 2.2, 0.4, 2.36, -4.9, 1.4).box('vagon', 3.4, 0.12, 2.7, -4.9, 2.1);
    const r = rng('carga');
    for (let i = 0; i < 4; i++) for (const z of [-0.6, 0.6]) {
      if (i % 2) p.box('madera', 1.2 + r() * 0.3, 0.7 + r() * 0.35, 1.05, -1.9 + i * 1.75, 1, z);
      else for (const x of [-0.42, 0.42]) p.lathe('tronco', [[0.3, 0], [0.38, 0.4], [0.3, 0.8], [0, 0.81]], -1.9 + i * 1.75 + x, 1, z, 7);
    }
    for (const z of [-1.45, 1.45]) p.box('crema', 9, 0.1, 0.1, 0.4, 1.35, z);
    return p.lathe('goma', [[0.16, 0], [0.16, 0.45], [0, 0.46]], 6.4, 1, 0, 7).add('luz', new THREE.IcosahedronGeometry(0.16, 0), place(6.4, 1.6, 0));
  }
  /** Lancha de paseo, con toldo. */
  function launch() {
    const p = hull(new Pieza(), 6.8, 1.9, 0.75, 'crema');
    for (const x of [-2.2, -0.9, 0.4]) p.box('madera', 0.5, 0.35, 1.5, x, 0.7);
    for (const x of [-2.7, -0.6, 1.4]) for (const z of [-0.8, 0.8]) p.box('dorado', 0.06, 0.95, 0.06, x, 0.75, z);
    p.along('toldo', [[1.02, 0], [0.5, 0.2], [0, 0.26], [-0.5, 0.2], [-1.02, 0], [-1.02, 0.05], [0, 0.32], [1.02, 0.05]], -3, 1.7, 0, 1.66);
    return p.box('madera', 1, 0.3, 1, 2.1, 0.72);
  }
  mats.toldo = lam({ color: '#ffffff', side: THREE.DoubleSide });

  return { tree, flowers, bush, lamp, lampDouble, bench, walker, motorcar, engine, coach, barge, launch };
}
