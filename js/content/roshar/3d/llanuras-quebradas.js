/**
 * Las Llanuras Quebradas en 3D. Las mesetas son las mismas del mapa plano
 * (../llanuras-plano.js), levantadas sobre abismos oscuros. Al oeste, el
 * borde firme con los diez cráteres; al este el terreno se abre, la roca está
 * gastada por las tormentas y sólo quedan pilares. x crece hacia el este y z
 * hacia el sur; el origen es Narak.
 */
import { canvasTexture, skyDome, LITE } from '../../../views/scene3d.js';
import { rng, makeNoise3, fbm } from '../../../art/random.js';
import { roughen, circlePts } from '../../../art/svg.js';
import { toolkit, ngon, earth, blocks, flagstones, scaled, rockMaterial } from '../../../art/piezas3d.js';
import { C, PLATEAUS, isPillar, TORRE, CRATERS } from '../llanuras-plano.js';

const S = 0.32; // unidades por punto del mapa plano
const DEPTH = 11.5; // hondura de los abismos
const NARAK_R = 8.7;
const CAMP = { r: 108, size: 8.2 }; // a qué distancia de Narak están los cráteres, y su radio
const TAU = Math.PI * 2;
const ROCK = [[146, 122, 100], [182, 158, 130], [160, 134, 110], [206, 186, 160], [130, 106, 88], [190, 166, 138], [168, 142, 118], [216, 198, 174]];

/** Las épocas: mañana clara de los oyentes, guerra con una alta tormenta en el este, y la Tormenta Eterna, que llega del oeste. */
const LOOKS = {
  oyentes: {
    sky: ['#2c6aa6', '#86b4d0', '#e3e2d2'], fog: '#d3d6cb', sun: 3.1, sunColor: '#fff0d2', from: [-0.75, 0.75, 0.5], hemi: ['#dcebf7', '#857457', 1.25],
    crem: '#dcd2b8', green: 1, exposure: 0.95, view: [-1, 0.66, 0.45],
  },
  guerra: {
    sky: ['#38597f', '#8c9fac', '#e0caa2'], fog: '#cdb998', sun: 3.6, sunColor: '#ffe6c2', from: [-0.95, 0.62, 0.45], hemi: ['#d3e2f5', '#7f7568', 1.35],
    crem: '#dccbad', green: 0.8, exposure: 1.06, view: [-1, 0.6, 0.36],
    storm: { at: 0, dark: '#22262d', light: '#838b92', bolt: '#d8ecff', rim: '#cdb998' },
  },
  tormenta: {
    sky: ['#17131f', '#43313f', '#94605a'], fog: '#6b4e50', sun: 2.3, sunColor: '#ffb795', from: [0.85, 0.62, 0.55], hemi: ['#b3a9c6', '#54464a', 1.6],
    crem: '#bcaaa0', green: 0.45, exposure: 1.15, view: [1, 0.58, 0.42],
    storm: { at: Math.PI, dark: '#120a12', light: '#5a3436', bolt: '#ff5a3c', rim: '#6b4e50' },
  },
  // la nación de los oyentes, bajo una Tormenta Eterna que ya no se va
  libre: {
    sky: ['#17131f', '#43313f', '#94605a'], fog: '#6b4e50', sun: 2.5, sunColor: '#ffbf98', from: [0.85, 0.62, 0.55], hemi: ['#b9aec8', '#5a4a48', 1.7],
    crem: '#c2ad9c', green: 0.4, exposure: 1.15, view: [1, 0.58, 0.42],
    storm: { at: Math.PI, dark: '#120a12', light: '#5a3436', bolt: '#ff5a3c', rim: '#6b4e50' },
  },
};

/** Colores de cada casa. Del libro son el azul de Kholin, el verde de Sadeas y el dorado de Sebarial; los otros sólo las distinguen. */
const COLORS = ['#b0603a', '#8c3b3b', '#2f6b43', '#2f55a0', '#e4e0cf', '#7f9fb4', '#6d4a86', '#c98a3a', '#5a7f78', '#c9a227'];

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const here = ([x, y]) => [(x - C.x) * S, (y - C.y) * S];
const area = (pts) => pts.reduce((s, [x, z], i) => s + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * z, 0) / 2;
/** El mismo contorno, siempre en el sentido que deja las paredes mirando hacia afuera. */
const turn = (pts) => (area(pts) > 0 ? pts : [...pts].reverse());

/* ---------- roca ---------- */

/**
 * Junta paredes y tapas en una sola malla. Un contorno se baja por filas:
 * cada fila es [hondura de 0 a 1, cuánto se corre hacia afuera].
 */
function rockBuilder(THREE) {
  const pos = [], tones = [];
  const n = makeNoise3('llanuras-paredes');
  let tone = 0; // cada meseta es un poco más clara o más oscura
  const tri = (a, b, c) => {
    pos.push(...a, ...b, ...c);
    tones.push(tone, tone, tone);
  };
  /** Hacia afuera, en cada vértice. */
  const normals = (pts) => pts.map((_, i) => {
    const [ax, az] = pts[(i + pts.length - 1) % pts.length], [bx, bz] = pts[(i + 1) % pts.length], l = Math.hypot(bx - ax, bz - az) || 1;
    return [(bz - az) / l, -(bx - ax) / l];
  });
  return {
    /** @param top altura, o función (x, z) → altura. @param rows filas de la pared. */
    mesa(pts, top, { rows = [[0, -0.16], [0.012, 0], [0.2, 0.12], [0.5, -0.1], [0.8, 0.2], [1, 0.75]], rough = 0.55, bottom = -DEPTH, inward = false, cap = true, inset = 0, shade = 0 } = {}) {
      tone = shade;
      const h = typeof top === 'function' ? top : () => top;
      const nor = normals(pts), sign = inward ? -1 : 1;
      const rings = rows.map(([t, out]) => pts.map(([x, z], i) => {
        const y0 = h(x, z), y = lerp(y0, bottom, t);
        const o = sign * (out - inset + (t > 0.05 ? (n(x * 0.55 + 40, y * 0.35 + 40, z * 0.55 + 40) - 0.5) * 2 * rough : 0));
        return [x + nor[i][0] * o, y, z + nor[i][1] * o];
      }));
      for (let k = 0; k < rings.length - 1; k++) {
        const A = rings[k], B = rings[k + 1];
        for (let i = 0; i < pts.length; i++) {
          const j = (i + 1) % pts.length;
          if (inward) {
            tri(A[i], B[i], A[j]);
            tri(A[j], B[i], B[j]);
          } else {
            tri(A[i], A[j], B[i]);
            tri(A[j], B[j], B[i]);
          }
        }
      }
      if (!cap) return null;
      const lid = rings[0];
      const faces = THREE.ShapeUtils.triangulateShape(lid.map(([x, , z]) => new THREE.Vector2(x, z)), []);
      for (const [a, b, c] of faces) tri(lid[a], lid[c], lid[b]);
      return faces.map((f) => f.map((i) => lid[i])); // para sembrar cosas arriba
    },
    /** Un pilar gastado: cintura angosta y cabeza ancha. */
    pillar(x, z, r, y, seed) {
      const wobble = ngon(1, 9).map(([a, b], i) => {
        const k = r * (0.8 + n(seed + i * 0.7, 3.3, 9.1) * 0.45);
        return [x + a * k, z + b * k];
      });
      this.mesa(wobble, y, { rows: [[0, -r * 0.3], [0.03, 0], [0.2, -r * 0.08], [0.42, -r * 0.34], [0.7, -r * 0.12], [1, r * 0.75]], rough: r * 0.22 });
    },
    mesh(mat) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('llTone', new THREE.Float32BufferAttribute(tones, 1));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = m.receiveShadow = true;
      return m;
    },
  };
}

/**
 * La piedra de las Llanuras: crem pálido arriba, vetas en las paredes, y cada
 * vez menos luz hacia el fondo de los abismos (al este el terreno se abre y el
 * fondo se ve). Del río para allá, además, crece algo de hierba.
 */
function plainsMaterial(THREE, look, seed) {
  const mat = rockMaterial(THREE, seed, { dark: '#75644f', light: '#cbb596', tones: ROCK, bands: 0.5, layer: 13, relief: 0.07 });
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (s) => {
    base(s);
    Object.assign(s.uniforms, { llCrem: { value: new THREE.Color(look.crem) }, llGreen: { value: look.green }, llDepth: { value: DEPTH } });
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float llTone; varying float vTone;\nvoid main() {\nvTone = llTone;');
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', 'uniform vec3 llCrem; uniform float llGreen, llDepth; varying float vTone;\nvoid main() {')
      .replace('float hgt = (', 'float hgt = (1.0 - smoothstep(50.0, 330.0, length(vViewPosition))) * (') // de lejos, el relieve fino sería ruido
      .replace('diffuseColor.rgb = mix(rock, vec3(0.88, 0.92, 0.97), snowy);', `
        float llUp = smoothstep(0.72, 0.96, rkN.y);
        vec3 llTop = mix(llCrem, llCrem.ggg * vec3(0.98, 0.96, 0.94), smoothstep(-10.0, 90.0, rkPos.x) * 0.6);
        rock = mix(rock * vec3(0.78, 0.72, 0.7), llTop * (0.5 + rkA * 0.45 + rkB * 0.4), llUp * 0.86) * (1.0 + vTone * 0.2);
        float llG = llGreen * llUp * (1.0 - smoothstep(-150.0, -96.0, rkPos.x + (rkA - 0.5) * 70.0)) * smoothstep(0.02, 0.24, rkB * 0.6 + rkA * 0.5);
        rock = mix(rock, vec3(0.17, 0.2, 0.075) * (0.7 + rkC * 0.9), llG * 0.68);
        float llLow = smoothstep(-llDepth * 0.72, -0.1, rkPos.y);
        float llOpen = max(smoothstep(58.0, 104.0, rkPos.x + (rkA - 0.5) * 18.0), smoothstep(94.0, 106.0, length(rkPos.xz)));
        diffuseColor.rgb = rock * mix(mix(vec3(0.035, 0.04, 0.05), vec3(1.0), llLow * llLow * 0.55 + llLow * 0.45), vec3(1.0), llOpen);`);
  };
  mat.customProgramCacheKey = () => 'llanuras';
  return mat;
}

/* ---------- el terreno de afuera ---------- */

/** El borde de las Llanuras: el mismo contorno que en el mapa plano. */
const EDGE = turn(roughen(circlePts(C.x, C.y, 296, 294, 24), { seed: 'abismo', depth: 3, amount: 0.05 }).map(here));
const RIVER = roughen([[90, -2000], [150, -1100], [130, -500], [180, -10], [200, 120], [186, 250], [206, 380], [190, 520], [210, 650], [150, 1200], [180, 1800], [90, 2700]].map(here), { seed: 'vandonas', depth: 4, amount: 0.09, closed: false });
const riverX = (z) => {
  for (let i = 0; i < RIVER.length - 1; i++) {
    const [ax, az] = RIVER[i], [bx, bz] = RIVER[i + 1];
    if (z >= az && z < bz) return lerp(ax, bx, (z - az) / (bz - az));
  }
  return RIVER[z < 0 ? 0 : RIVER.length - 1][0];
};

function outside(THREE) {
  const n = makeNoise3('llanuras-lomas');
  const height = (x, z) => {
    const r = Math.hypot(x, z), a = Math.abs(Math.atan2(z, x)) + (n(x / 26 + 9, 1, z / 26 + 9) - 0.5) * 0.4;
    const east = 1 - smooth(0.82, 1.12, a);
    const bank = Math.abs(x - riverX(z)), far = smooth(26, 190, r - 95);
    const hill = Math.max(0, fbm(n, x / 90 + 20, z / 90 + 20, 4, 4) - 0.34) * 62 * far * smooth(6, 60, bank);
    const bumps = (fbm(n, x / 13 + 5, z / 13 + 5, 7, 3) - 0.5) * 1.5 * smooth(18, 40, r - 95);
    return -DEPTH * east + hill * (1 - east * 0.75) + bumps - 1.5 * (1 - smooth(3, 9, bank)) * (1 - east);
  };
  // anillos cada vez más separados que salen del borde
  const N = EDGE.length, J = LITE ? 34 : 52, pos = [], idx = [];
  for (let j = 0; j <= J; j++) for (let i = 0; i <= N; i++) {
    const [ex, ez] = EDGE[i % N], r0 = Math.hypot(ex, ez), r = lerp(r0, 760, Math.pow(j / J, 2.3)), x = (ex / r0) * r, z = (ez / r0) * r;
    pos.push(x, j ? height(x, z) : height(ex, ez), z);
    if (i < N && j < J) {
      const p = j * (N + 1) + i, q = p + N + 1;
      idx.push(p, p + 1, q, p + 1, q + 1, q);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return { geo, height };
}

/* ---------- tormentas ---------- */

/** El muro de una tormenta en el horizonte, con nubes que ruedan y relámpagos. Devuelve cómo animarlo. */
function stormWall(THREE, root, { at, dark, light, bolt, rim }) {
  const r = rng(`tormenta-${at}`);
  const wide = 2.7, R = 345, H = 170;
  const uniforms = {
    uT: { value: 0 }, uFlash: { value: new THREE.Vector4() }, uNoise: { value: earth(THREE, 'llanuras-nubes', '#000000', '#ffffff') },
    uDark: { value: new THREE.Color(dark) }, uLight: { value: new THREE.Color(light) }, uBolt: { value: new THREE.Color(bolt) }, uRim: { value: new THREE.Color(rim) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.BackSide, // desde afuera no se ve: la cámara puede pasar por detrás
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uT; uniform vec4 uFlash; uniform sampler2D uNoise; uniform vec3 uDark, uLight, uBolt, uRim; varying vec2 vUv;
      float tex(vec2 p) { return pow(texture2D(uNoise, p).r, 0.4545); }
      float clouds(vec2 p) {
        return tex(p * 0.55 + vec2(uT * 0.002, -uT * 0.004)) * 0.55 + tex(p * 1.3 + vec2(-uT * 0.003, -uT * 0.007)) * 0.3 + tex(p * 3.1 + vec2(uT * 0.006, -uT * 0.012)) * 0.15;
      }
      void main() {
        vec2 p = vec2(vUv.x * 3.2, vUv.y * 0.62);
        float n = clouds(p);
        float relief = n - clouds(p + vec2(0.02, 0.035)); // la cara de cada nube que da a la luz
        float side = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x));
        float top = 0.45 + 0.4 * side + (n - 0.55) * 0.5;
        float alpha = (1.0 - smoothstep(top - 0.1, top + 0.02, vUv.y)) * side;
        float puff = clamp(0.36 + relief * 3.4 + (n - 0.55) * 0.5, 0.0, 1.0);
        vec3 c = mix(uDark, uLight, puff * (0.3 + 0.7 * smoothstep(0.05, 0.7, vUv.y)));
        c = mix(uRim, c, smoothstep(0.03, 0.2, vUv.y + (n - 0.55) * 0.16)); // el polvo que levanta al frente
        c += uBolt * uFlash.w * exp(-pow((vUv.x - uFlash.x) * 13.0, 2.0) - pow((vUv.y - uFlash.y) * 4.0, 2.0)) * (0.3 + puff);
        gl_FragColor = vec4(c, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.02, R, H, 64, 1, true, Math.PI / 2 - at - wide / 2, wide).translate(0, H / 2 - DEPTH - 3, 0), mat);
  wall.renderOrder = -0.5;
  root.add(wall);
  // relámpagos: cintas quebradas que bajan de las nubes
  const bolts = Array.from({ length: 6 }, (_, k) => {
    const u = 0.2 + (k / 5) * 0.6, a = at + (u - 0.5) * wide, pos = [];
    const side = [-Math.sin(a), Math.cos(a)];
    const strand = (x, y, stop, w) => {
      while (y > stop) {
        const x2 = x + (r() - 0.5) * 13, y2 = y - 5 - r() * 8;
        const at3 = (d, h) => [Math.cos(a) * (R - 6) + side[0] * d, h, Math.sin(a) * (R - 6) + side[1] * d];
        pos.push(...at3(x - w, y), ...at3(x + w, y), ...at3(x2 - w, y2), ...at3(x + w, y), ...at3(x2 + w, y2), ...at3(x2 - w, y2));
        if (w > 0.4 && r() < 0.3) strand(x2, y2, y2 - 24, 0.22);
        [x, y] = [x2, y2];
      }
    };
    strand(0, 84 + r() * 24, -DEPTH, 0.5);
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: bolt, transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false, toneMapped: false }));
    m.visible = false;
    root.add(m);
    return { m, u };
  });
  let next = 1.2, left = 0, now = null;
  return (dt, t) => {
    uniforms.uT.value = t;
    next -= dt;
    if (next < 0) {
      if (now) now.m.visible = false;
      now = bolts[Math.floor(Math.random() * bolts.length)];
      left = 0.55;
      next = 1.4 + Math.random() * 3.4;
    }
    if (!now) return;
    left -= dt;
    const k = Math.max(0, left / 0.55), flick = k * (0.6 + 0.4 * Math.sin(left * 70));
    uniforms.uFlash.value.set(now.u, 0.4, 0, flick * 2.2);
    now.m.visible = k > 0;
    now.m.material.opacity = Math.min(1, flick * 1.4);
  };
}

/* ---------- la escena ---------- */

export function build(THREE, { look: lookName = 'guerra', links = [] } = {}) {
  const look = LOOKS[lookName];
  const war = lookName === 'guerra', nation = lookName === 'libre', after = lookName === 'tormenta' || nation;
  const root = new THREE.Group();
  const r = rng('llanuras-3d');
  const { Pieza } = toolkit(THREE);
  const piece = (fn) => {
    const p = new Pieza();
    fn(p);
    return p;
  };
  const std = (o) => new THREE.MeshLambertMaterial(o);
  const rock = plainsMaterial(THREE, look, 'll-roca');
  const mats = {
    crem: std({ map: scaled(earth(THREE, 'll-crem', '#8d7759', '#c9ae87'), 5) }),
    piedra: std({ map: scaled(blocks(THREE, '#b3a187', 'll-piedra', { size: 192 }), 1.6) }),
    claro: std({ color: '#cbbba0' }),
    losa: std({ map: scaled(flagstones(THREE, '#b9a688', 'll-losa', 8), 5) }),
    madera: std({ color: '#7b5735' }),
    tela: std({ color: '#ffffff', side: THREE.DoubleSide }),
    gente: std({ color: '#ffffff' }),
    concha: std({ color: '#5b3438' }),
    caparazon: std({ color: '#4a3a40' }),
    borde: std({ color: '#8f7468' }),
    ojo: new THREE.MeshBasicMaterial({ color: '#8dffb0' }),
    crisalida: std({ map: scaled(earth(THREE, 'll-crisalida', '#2f3a2c', '#7a7f56', { layers: 6 }), 3), emissive: '#1d3a20', emissiveIntensity: 0.5 }),
    fuego: new THREE.MeshBasicMaterial({ color: '#ffb052' }),
    bulbo: std({ color: '#ffffff' }),
    hoja: std({ color: '#ffffff', side: THREE.DoubleSide }),
    agua: std({ color: after ? '#5d5a68' : '#7f9c9c' }),
    cristal: std({ color: '#c8f4ff', emissive: '#6fdcff', emissiveIntensity: 1.2 }),
  };
  const tints = (list) => list.map((c) => new THREE.Color(c));
  const pick = (list) => list[Math.floor(r() * list.length)];

  root.add(new THREE.HemisphereLight(...look.hemi));
  const sun = new THREE.DirectionalLight(look.sunColor, look.sun);
  sun.position.set(...look.from).normalize().multiplyScalar(260);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(LITE ? 1024 : 4096);
  Object.assign(sun.shadow.camera, { left: -132, right: 132, top: 108, bottom: -108, near: 60, far: 460 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.2;
  root.add(sun, sun.target, skyDome(THREE, look.sky, look.fog));

  /* ---- mesetas, pilares y borde ---- */
  const stone = rockBuilder(THREE);
  const { geo, height } = outside(THREE);
  const ground = new THREE.Mesh(geo, rock);
  ground.receiveShadow = true;
  root.add(ground);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(112, 48).rotateX(-Math.PI / 2).translate(0, -DEPTH - 0.1, 0), rock);
  root.add(bottom);
  stone.mesa(EDGE, height, { inward: true, cap: false, rows: [[0, 0], [0.2, 0.3], [0.5, 0], [0.8, 0.5], [1, 1.3]], rough: 0.9 });

  const torre = turn(roughen(TORRE.pts, { seed: 'torre', depth: 2, amount: 0.1 }).map(here));
  // La Torre es una cuña: sube hacia el sudeste
  const torreTop = (x, z) => 0.5 + smooth(40, 60, x + z * 0.25) * 4.6;
  const inTorre = (x, z) => {
    const px = x / S + C.x, py = z / S + C.y, a = Math.atan2(py - C.y, px - C.x), d = Math.hypot(px - C.x, py - C.y);
    return d > 126 && d < 184 && a > -0.235 && a < 0.195;
  };
  const mesas = [];
  for (const p of PLATEAUS) {
    const east = 1 - smooth(0.7, 1.5, Math.abs(p.angle));
    if (isPillar(p)) {
      const [x, z] = here([p.cx, p.cy]);
      stone.pillar(x, z, 1 + r() * 1.5, (r() - 0.62) * 5, r() * 90);
      continue;
    }
    if (p.k === 0) continue; // ahí está Narak, que en 3D es más grande
    const pts = turn(roughen(p.pts, { seed: p.seed, depth: 2, amount: 0.2 }).map(here));
    if (pts.some(([x, z]) => inTorre(x, z))) continue;
    const h = (r() - 0.5) * (0.5 + east * 2.2);
    mesas.push({ pts, h, k: p.k, angle: p.angle, x: (p.cx - C.x) * S, z: (p.cy - C.y) * S, faces: stone.mesa(pts, h, { inset: 0.12 + Math.min(0.34, p.k * 0.05) + east * 0.3, shade: r() * 2 - 1 }), size: Math.abs(area(pts)) });
  }
  const torreFaces = stone.mesa(torre, torreTop);
  const narak = turn(roughen(ngon(NARAK_R, 14), { seed: 'narak', depth: 2, amount: 0.12 }));
  const narakFaces = stone.mesa(narak, 0.35);
  // más pilares sueltos, que se van raleando hacia el este
  for (let i = 0; i < 150; i++) {
    const a = (r() - 0.5) * 1.9, d = 80 + r() * r() * 110 + r() * 14;
    const x = Math.cos(a) * d, z = Math.sin(a) * d, big = 1 - smooth(85, 190, d);
    if (mesas.some((m) => Math.hypot(m.x - x, m.z - z) < 5.5)) continue;
    stone.pillar(x, z, 0.8 + r() * 1.7, lerp(-10, -1, r() * 0.4 + big * 0.6) + r() * 2, r() * 90);
  }

  /* ---- los diez cráteres ---- */
  const camps = CRATERS.map(({ name, x, y }, i) => {
    const a = Math.atan2(y - C.y, x - C.x);
    return { name, i, a, x: Math.cos(a) * CAMP.r, z: Math.sin(a) * CAMP.r };
  });
  const rough = makeNoise3('crateres');
  const rimPos = [];
  for (const { x, z, a, i } of camps) {
    const N = 56, prof = [[1.62, -0.3], [1.4, 0.35], [1.2, 1.5], [1.04, 2.5], [0.95, 2.4], [0.88, 1.1], [0.8, 0.05]];
    const ring = prof.map(([q, y]) => Array.from({ length: N }, (_, k) => {
      const b = (k / N) * TAU, c = Math.cos(b), s = Math.sin(b);
      // se entra por el este y por el oeste
      const door = Math.abs(Math.cos(b - a)), gap = 1 - 0.92 * smooth(0.955, 0.985, door);
      const v = rough(c * 1.9 + i * 7 + 4, y * 0.4, s * 1.9 + 4), w = rough(c * 5 + i * 3 + 9, y, s * 5 + 9);
      const d = q * CAMP.size * (0.93 + v * 0.14) + (w - 0.5) * 0.7;
      return [x + c * d, y <= 0.05 ? y : y * gap * (0.5 + v * 0.75 + w * 0.3), z + s * d];
    }));
    for (let j = 0; j < ring.length - 1; j++) for (let k = 0; k < N; k++) {
      const m = (k + 1) % N;
      rimPos.push(...ring[j][k], ...ring[j + 1][k], ...ring[j][m], ...ring[j][m], ...ring[j + 1][k], ...ring[j + 1][m]);
    }
  }
  const rimGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rimPos, 3));
  rimGeo.computeVertexNormals();
  const rims = new THREE.Mesh(rimGeo, rock);
  rims.castShadow = rims.receiveShadow = true;
  root.add(stone.mesh(rock), rims);

  /* el río Vandonas */
  const rv = [];
  for (let i = 0; i < RIVER.length - 1; i++) {
    const [ax, az] = RIVER[i], [bx, bz] = RIVER[i + 1];
    // lejos, donde el terreno es más tosco, el agua va apenas por encima
    const ay = lerp(-0.55, 1, smooth(110, 260, Math.abs(az))), by = lerp(-0.55, 1, smooth(110, 260, Math.abs(bz)));
    rv.push(ax - 2.6, ay, az, bx - 2.6, by, bz, ax + 2.6, ay, az, ax + 2.6, ay, az, bx - 2.6, by, bz, bx + 2.6, by, bz);
  }
  const riverGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rv, 3));
  riverGeo.computeVertexNormals();
  root.add(new THREE.Mesh(riverGeo, mats.agua));

  /* ---- lo que crece: rocabrotes, hierba y piedras sueltas ---- */
  /** Un punto al azar sobre una lista de triángulos, parejo aunque unos sean mucho más grandes que otros. */
  const sums = new Map();
  const inFaces = (faces) => {
    if (!sums.has(faces)) {
      let sum = 0;
      sums.set(faces, faces.map(([a, b, c]) => (sum += Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])))));
    }
    const list = sums.get(faces), at = r() * list.at(-1);
    return inFace(faces[Math.max(0, list.findIndex((s) => s >= at))]);
  };
  const inFace = ([a, b, c]) => {
    let u = r(), v = r();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * u + (c[k] - a[k]) * v);
  };
  const onMesa = (list) => inFaces(pick(list).faces);
  const wild = LITE ? 0.4 : 1;
  const buds = [], grass = [], stones = [], trees = [];
  const budTints = tints(['#8a7a55', '#7c8450', '#a08a5c', '#6f7d4a', '#9c6d4c', '#8f8f58']), grassTints = tints(['#7d8a46', '#94984f', '#6b7c40', '#a39a58']);
  const rockTints = tints(['#a48c6c', '#bba27d', '#8f7a60', '#c7ae88']);
  const big = mesas.filter((m) => m.size > 14), west = big.filter((m) => Math.abs(m.angle) > 1.3);
  for (let i = 0; i < 1500 * wild * (0.5 + look.green * 0.5); i++) {
    const [x, y, z] = onMesa(i % 3 ? west : big);
    buds.push({ x, y: y - 0.04, z, ry: r() * 6, s: 0.16 + r() * r() * 0.42, tint: pick(budTints) });
  }
  for (let i = 0; i < 1000 * wild * look.green; i++) {
    const [x, y, z] = onMesa(west);
    grass.push({ x, y, z, ry: r() * 6, s: 0.3 + r() * 0.4, tint: pick(grassTints) });
  }
  for (let i = 0; i < 700 * wild; i++) {
    const [x, y, z] = onMesa(big);
    stones.push({ x, y: y - 0.05, z, ry: r() * 6, s: [0.1 + r() * 0.4, 0.1 + r() * 0.35, 0.1 + r() * 0.4], tint: pick(rockTints) });
  }
  const free = (x, z) => camps.every((c) => Math.hypot(c.x - x, c.z - z) > CAMP.size * 1.6);
  for (let i = 0; i < 900 * wild; i++) {
    const z = (r() - 0.5) * 300, x = i % 2 ? riverX(z) + (r() < 0.5 ? -1 : 1) * (3.4 + r() * r() * 22) : -100 - r() * 90;
    if (Math.hypot(x, z) < 101 || !free(x, z) || Math.abs(x - riverX(z)) < 3.2) continue;
    const y = height(x, z);
    if (r() < 0.3) trees.push({ x, y, z, ry: r() * 6, s: 0.7 + r() * 0.9, tint: pick(grassTints) });
    else (r() < 0.5 ? grass : buds).push({ x, y, z, ry: r() * 6, s: 0.4 + r() * 0.6, tint: pick(r() < 0.5 ? grassTints : budTints) });
  }
  const noShadow = (g) => {
    g.traverse((o) => (o.castShadow = false));
    return g;
  };
  root.add(
    piece((p) => p.add('bulbo', new THREE.SphereGeometry(1, 7, 4, 0, TAU, 0, Math.PI * 0.55).scale(1, 0.95, 1))).instances(mats, buds),
    noShadow(piece((p) => {
      for (let k = 0; k < 5; k++) p.add('hoja', new THREE.ConeGeometry(0.16, 1.1, 3, 1, true).translate(0, 0.5, 0).rotateX((k % 2 ? 1 : -1) * 0.3).rotateZ((k - 2) * 0.25).translate((k - 2) * 0.2, 0, (k % 3) * 0.22 - 0.2));
    }).instances(mats, grass)),
    piece((p) => p.add('bulbo', new THREE.DodecahedronGeometry(1, 0))).instances(mats, stones),
    // árboles bajos de copa chata, como los que aguantan las tormentas
    piece((p) => {
      p.box('madera', 0.16, 1, 0.16);
      for (const [x, y, z, s] of [[0, 1.05, 0, 0.8], [0.45, 0.85, 0.2, 0.5], [-0.4, 0.9, -0.25, 0.55]]) p.add('bulbo', new THREE.IcosahedronGeometry(s, 0).scale(1, 0.5, 1).translate(x, y, z));
    }).instances(mats, trees),
  );

  /* ---- gente ---- */
  const person = (spear) => piece((p) => {
    p.loft('gente', ngon(0.13, 5), 0, ngon(0.09, 5), 0.36);
    p.add('gente', new THREE.IcosahedronGeometry(0.075, 0).translate(0, 0.43, 0));
    if (spear) p.box('gente', 0.02, 0.8, 0.02, 0.14, 0);
  });
  const alezi = tints(['#2f55a0', '#3a63b4', '#28478a', '#2f6b43', '#6d7f8e']);
  const singers = tints(['#8a2f2c', '#a4483a', '#3a2226', '#6e2a2e', '#d0b7a4']);
  const crowd = [], soldiers = [];

  /* ---- los campamentos ---- */
  const barracks = [], tents = [], halls = [], flags = [], fires = [];
  const sand = tints(['#d6c49e', '#c9b48c', '#e0d2b2', '#bfa982']);
  for (const c of camps) {
    const color = new THREE.Color(COLORS[c.i]), ry = -c.a;
    const at = (u, v, o = {}) => ({ x: c.x + Math.cos(c.a) * u - Math.sin(c.a) * v, y: 0.02, z: c.z + Math.sin(c.a) * u + Math.cos(c.a) * v, ry, ...o });
    if (lookName === 'oyentes') {
      // vacíos: sólo rocabrotes y piedras
      for (let k = 0; k < 10; k++) {
        const b = r() * TAU, d = r() * 5.6;
        buds.push(at(Math.cos(b) * d, Math.sin(b) * d));
      }
      continue;
    }
    // después de la guerra siguen vivos sólo unos pocos
    const alive = war || (!nation && (c.name === 'Sebarial' || c.name === 'Kholin' || c.name === 'Aladar'));
    for (const u of [-3.6, -1.9, 1.9, 3.6]) for (const v of [-3.3, -1.1, 1.1, 3.3]) {
      if (Math.hypot(u, v) > 5.2 || (!alive && r() < 0.45)) continue;
      barracks.push(at(u, v, { s: [1, 0.9 + r() * 0.2, 1] }));
    }
    if (!alive) continue;
    halls.push(at(0, 0, { tint: color }));
    for (let k = 0; k < (war ? 46 : 16); k++) {
      const b = r() * TAU, d = 4.6 + r() * 1.5, u = Math.cos(b) * d, v = Math.sin(b) * d;
      if (Math.abs(v) < 0.7) continue;
      tents.push(at(u, v, { ry: b + (r() - 0.5), s: 0.5 + r() * 0.35, tint: r() < 0.4 ? color : pick(sand) }));
    }
    for (let k = 0; k < 6; k++) {
      const b = (k / 6) * TAU + 0.5;
      flags.push(at(Math.cos(b) * 5.9, Math.sin(b) * 5.9, { ry: 0.5 + r() * 0.5, tint: color }));
    }
    for (const s of [-1, 1]) flags.push(at(-CAMP.size * 1.15, s * 2.2, { ry: 0.7, s: 1.25, tint: color }), at(CAMP.size * 1.15, s * 2.2, { ry: 0.7, s: 1.25, tint: color }));
    for (let k = 0; k < (war ? 34 : 10); k++) {
      const u = (r() - 0.5) * 11, v = (r() - 0.5) * 11;
      if (Math.hypot(u, v) < 5.8) crowd.push(at(u, v, { ry: r() * 6, tint: r() < 0.5 ? color : pick(sand) }));
    }
    for (let k = 0; k < 3; k++) fires.push(at((r() - 0.5) * 7, (r() < 0.5 ? -1 : 1) * 2.2));
  }
  const barrack = piece((p) => {
    // cuarteles hechos por moldeado de almas: de una sola pieza, con el techo curvo
    p.along('claro', [[0.42, 0], [0.42, 0.38], [0.3, 0.58], [0, 0.68], [-0.3, 0.58], [-0.55, 0.38], [-0.55, 0]], -0.72, 0.72);
    p.box('madera', 0.02, 0.36, 0.22, 0.73, 0, 0);
    p.box('madera', 0.02, 0.36, 0.22, -0.73, 0, 0);
    for (const s of [-1, 1]) for (const x of [-0.4, 0, 0.4]) p.box('madera', 0.14, 0.12, 0.02, x, 0.2, s * 0.425);
  });
  const tent = piece((p) => p.along('tela', [[0.62, 0], [0.4, 0.55], [0, 0.95], [-0.4, 0.55], [-0.62, 0]], -0.7, 0.7));
  const flag = piece((p) => {
    p.box('madera', 0.05, 2.3, 0.05);
    p.box('tela', 0.85, 0.5, 0.02, 0.45, 1.72);
  });
  root.add(
    barrack.instances(mats, barracks),
    tent.instances(mats, tents),
    flag.instances(mats, flags),
    // el complejo del alto príncipe
    piece((p) => {
      p.box('claro', 1.7, 0.7, 1.3);
      p.along('tela', [[0.78, 0.68], [0.4, 1.02], [0, 1.18], [-0.4, 1.02], [-0.78, 0.68]], -0.95, 0.95);
      p.prism('claro', ngon(0.42, 10), 0, 1.35, 0.95, 0.75);
      p.lathe('tela', [[0.55, 1.35], [0.3, 1.62], [0.01, 2.05]], 0.95, 0, 0.75, 10);
      p.box('madera', 0.36, 0.5, 0.02, 0, 0, 0.66);
    }).instances(mats, halls),
  );

  /* ---- puentes fijos, del borde hacia adentro ---- */
  const spans = [], routes = [];
  if (lookName !== 'oyentes') {
    const nodes = mesas.filter((m) => Math.abs(m.angle) > 2.05 && m.k >= 5).map((m) => ({ ...m, cost: Infinity, from: null, link: null }));
    const shore = { pts: EDGE.filter(([x]) => x < -40), h: 0, k: 99 };
    const gap = (a, b) => {
      let best = [Infinity];
      for (const p of a.pts) for (const q of b.pts) {
        const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
        if (d < best[0]) best = [d, p, q];
      }
      return [Math.sqrt(best[0]), best[1], best[2]];
    };
    // desde el borde se tiende siempre el puente más corto que falta
    const relax = (a, open) => {
      for (const b of open) {
        if (a !== shore && (Math.abs(a.k - b.k) > 1 || Math.hypot(a.x - b.x, a.z - b.z) > 24)) continue;
        if (a === shore && b.k < 9) continue;
        const g = gap(a, b);
        if (g[0] < b.cost) Object.assign(b, { cost: g[0], from: a, link: g });
      }
    };
    let open = [...nodes];
    relax(shore, open);
    while (open.length) {
      const b = open.reduce((x, y) => (y.cost < x.cost ? y : x));
      if (b.cost > 5) break;
      open = open.filter((o) => o !== b);
      b.built = true;
      const [d, p, q] = b.link;
      const len = d + 1.5, y = (b.from.h + b.h) / 2 + 0.02;
      spans.push({ x: (p[0] + q[0]) / 2, y, z: (p[1] + q[1]) / 2, ry: -Math.atan2(q[1] - p[1], q[0] - p[0]), s: [len, 1, 1] });
      relax(b, open);
    }
    root.add(piece((p) => {
      p.box('madera', 1, 0.1, 0.85);
      for (const s of [-1, 1]) {
        p.box('madera', 1, 0.05, 0.05, 0, 0.36, s * 0.4);
        for (const x of [-0.45, -0.15, 0.15, 0.45]) p.box('madera', 0.03, 0.4, 0.06, x, 0, s * 0.4);
      }
    }).instances(mats, spans));
    // caminos para las cuadrillas: de una meseta lejana hasta el borde
    if (war) {
      const deep = nodes.filter((o) => o.built).sort((a, b) => a.k - b.k);
      for (const want of [2.55, -2.9, -2.35]) {
        let o = deep.slice(0, 40).reduce((x, y) => (Math.abs(y.angle - want) < Math.abs(x.angle - want) ? y : x));
        const path = [];
        while (o && o !== shore) {
          // encaran el puente derecho: se alinean un poco antes y siguen de largo un poco después
          const [d, p, q] = o.link, ux = ((q[0] - p[0]) / d) * 1.3, uz = ((q[1] - p[1]) / d) * 1.3;
          path.push([o.x, o.h, o.z], [q[0] + ux, o.h, q[1] + uz], [p[0] - ux, o.from.h, p[1] - uz]);
          o = o.from;
        }
        if (path.length > 3) routes.push(path.reverse());
      }
    }
  }

  /* ---- la guerra: cuadrillas, La Torre y la crisálida ---- */
  const crews = routes.map((path, i) => {
    const g = piece((p) => {
      p.box('madera', 2.1, 0.08, 0.66, 0, 0.5);
      for (const s of [-1, 1]) p.box('madera', 2.1, 0.08, 0.06, 0, 0.58, s * 0.3);
      for (let k = 0; k < 6; k++) for (const s of [-1, 1]) p.use(person(false), -0.9 + k * 0.36, 0, s * 0.27);
    }).group({ ...mats, gente: std({ color: '#b8a184' }) }, { occludes: false });
    root.add(noShadow(g));
    const cum = [0];
    for (let k = 1; k < path.length; k++) cum.push(cum[k - 1] + Math.hypot(path[k][0] - path[k - 1][0], path[k][2] - path[k - 1][2]));
    return { g, path, cum, at: i * 23, yaw: null };
  });
  const walk = (c, dt) => {
    c.at += dt * 2.6;
    const L = c.cum.at(-1), back = Math.floor(c.at / L) % 2, d = back ? L - (c.at % L) : c.at % L;
    let k = 1;
    while (k < c.cum.length - 1 && c.cum[k] < d) k++;
    const a = c.path[k - 1], b = c.path[k], t = (d - c.cum[k - 1]) / (c.cum[k] - c.cum[k - 1] || 1);
    const yaw = -Math.atan2(b[2] - a[2], b[0] - a[0]) + (back ? Math.PI : 0);
    c.yaw ??= yaw;
    c.yaw += Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw)) * Math.min(1, dt * 9);
    c.g.position.set(lerp(a[0], b[0], t), lerp(a[1], b[1], t) + 0.1 + Math.abs(Math.sin(c.at * 5)) * 0.05, lerp(a[2], b[2], t));
    c.g.rotation.y = c.yaw;
  };
  if (war) {
    // los alezi suben desde el oeste, en bloques; los parshendi, en parejas
    for (let i = 0; i < 620; i++) {
      const [x, , z] = inFaces(torreFaces);
      const front = 49 + Math.sin(z * 0.9) * 1.6, mine = x < front;
      if (Math.hypot(x - 53.4, z + 1.5) < 2.4) continue;
      const near = Math.abs(x - front) < 2;
      const gx = mine && !near ? Math.round(x / 0.42) * 0.42 : x, gz = mine && !near ? Math.round(z / 0.42) * 0.42 : z;
      soldiers.push({ x: gx, y: torreTop(gx, gz) - 0.02, z: gz, ry: r() * 0.6 + (mine ? 0 : Math.PI), s: 0.95 + r() * 0.2, tint: pick(mine === (near ? r() < 0.75 : true) ? alezi : singers) });
    }
    // la crisálida, con su corazón gema adentro
    const shell = piece((p) => {
      p.add('crisalida', new THREE.SphereGeometry(1, 12, 9).scale(1.7, 1.9, 1.35).translate(0, 1.4, 0));
      for (let k = 0; k < 7; k++) p.beam('caparazon', [Math.cos(k * 0.9) * 2.5, 0, Math.sin(k * 0.9) * 2.1], [Math.cos(k * 0.9) * 0.9, 2.2, Math.sin(k * 0.9) * 0.7], 0.12);
    });
    root.add(shell.instances(mats, [{ x: 53.4, y: torreTop(53.4, -1.5) - 0.2, z: -1.5 }]));
    // puentes portátiles tendidos hacia La Torre
    const portable = piece((p) => {
      p.box('madera', 1, 0.12, 0.95);
      for (const s of [-1, 1]) p.box('madera', 1, 0.1, 0.08, 0, 0.12, s * 0.43);
    });
    const crossings = [];
    for (const want of [-5.5, 0, 5]) {
      let best = [Infinity];
      for (const m of mesas) if (m.x < 44 && m.x > 24 && Math.abs(m.z - want) < 9) for (const p of m.pts) for (const q of torre) {
        const d = Math.hypot(p[0] - q[0], p[1] - q[1]) + Math.abs(q[1] - want) * 0.7;
        if (d < best[0]) best = [d, p, q, m];
      }
      const [, p, q, m] = best;
      if (!m || Math.hypot(p[0] - q[0], p[1] - q[1]) > 6) continue;
      crossings.push({ x: (p[0] + q[0]) / 2, y: (m.h + 0.5) / 2 + 0.04, z: (p[1] + q[1]) / 2, ry: -Math.atan2(q[1] - p[1], q[0] - p[0]), s: [Math.hypot(p[0] - q[0], p[1] - q[1]) + 1.6, 1, 1.2] });
      for (let k = 0; k < 40; k++) {
        const [x, y, z] = inFaces(m.faces);
        soldiers.push({ x, y, z, ry: r() * 0.5, s: 1, tint: pick(alezi) });
      }
    }
    root.add(portable.instances(mats, crossings));
  }

  /* ---- Narak ---- */
  const onNarak = (d0, d1) => {
    const a = r() * TAU, d = lerp(d0, d1, Math.sqrt(r()));
    return { x: Math.cos(a) * d, y: 0.35, z: Math.sin(a) * d, ry: r() * 6 };
  };
  const ruins = [], shells = [], spikes = [];
  for (const [d, n] of [[3.3, 9], [5.2, 14], [7, 19]]) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + d;
      if (r() < 0.2 || (after && d < 4)) continue;
      const o = { x: Math.cos(a) * d, y: 0.3, z: Math.sin(a) * d, ry: -a, s: [0.7 + r() * 0.5, 0.6 + r() * 0.9, 0.7 + r() * 0.4] };
      if (after ? r() < 0.4 : true) ruins.push(o);
      if (!after && r() < 0.6) shells.push({ ...o, y: 0.3 + o.s[1] * 0.92, s: [o.s[0] * 1.05, 0.8, o.s[2] * 1.05] });
    }
  }
  root.add(
    // edificios de una ciudad antiquísima, redondeados por siglos de crem
    piece((p) => {
      p.loft('crem', ngon(0.86, 9), 0, ngon(0.74, 9), 0.62, 0, 0, { cap: false });
      p.loft('crem', ngon(0.74, 9), 0.62, ngon(0.4, 9), 0.95);
      p.box('madera', 0.3, 0.4, 0.05, 0, 0, 0.8);
    }).instances(mats, ruins),
    // techos de caparazón
    piece((p) => p.add('concha', new THREE.SphereGeometry(0.85, 9, 4, 0, TAU, 0, Math.PI / 2).scale(1, 0.55, 1))).instances(mats, shells),
  );
  if (!after) {
    for (let k = 0; k < (war ? 200 : 90); k++) (war ? soldiers : crowd).push({ ...onNarak(0.6, 8), s: 1, tint: pick(singers) });
    for (let k = 0; k < 6; k++) fires.push({ ...onNarak(1.5, 6.5) });
    // el centro: un montículo cubierto de crem que nadie sabe qué esconde
    root.add(piece((p) => {
      p.loft('crem', ngon(2.5, 20), 0.3, ngon(2.1, 20), 0.75);
      p.loft('crem', ngon(0.95, 12), 0.75, ngon(0.6, 12), 1.7);
    }).group(mats, { occludes: false }));
    if (war) {
      for (let k = 0; k < 64; k++) {
        const a = (k / 64) * TAU;
        if (k % 16 < 2) continue;
        spikes.push({ x: Math.cos(a) * 8.1, y: 0.3, z: Math.sin(a) * 8.1, ry: -a, s: 0.8 + r() * 0.5 });
      }
      root.add(piece((p) => p.add('concha', new THREE.ConeGeometry(0.16, 1.5, 5).translate(0, 0.65, 0).rotateZ(-0.45))).instances(mats, spikes));
    }
  }
  let halo = null;
  if (after) {
    const wall = piece((p) => {
      p.rim('piedra', ngon(8.1, 40), ngon(7.65, 40), 0.3, 1.05);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU + 0.2, x = Math.cos(a) * 7.9, z = Math.sin(a) * 7.9;
        p.prism('piedra', ngon(0.62, 10), 0.3, 1.9, x, z);
        p.prism('claro', ngon(0.78, 10), 2.2, 0.25, x, z);
      }
      // la Puerta Juramentada
      p.prism('claro', ngon(3.2, 36), 0.3, 0.55);
      p.rim('claro', ngon(3.35, 36), ngon(3.1, 36), 0.8, 0.16);
      p.prism('claro', ngon(0.95, 14), 0.85, 0.16);
      p.prism('piedra', ngon(0.72, 14), 1, 0.95);
      p.prism('claro', ngon(0.9, 14), 1.95, 0.16);
      p.dome('claro', 0.76, 2.1, 0.7, 0, 0, { ribs: 0 });
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * TAU;
        p.lathe('cristal', [[0.02, 0], [0.13, 0.22], [0.02, 0.5]], Math.cos(a) * 3.2, 0.98, Math.sin(a) * 3.2, 5);
      }
    });
    root.add(wall.group(mats, { occludes: false }));
    halo = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 3.4, 48, 1, true).translate(0, 2.5, 0), new THREE.MeshBasicMaterial({ color: '#a8ecff', transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
    if (!nation) root.add(halo); // sin luz tormentosa, la Puerta está apagada
    const blue = tints(nation ? ['#b8552f', '#d9b98a', '#c79a62', '#7d2f2a', '#e0a63a'] : ['#2f55a0', '#d9cba8', '#c7b58e', '#8c2f3a', '#e0c04a']);
    const base = [], quarters = [];
    for (let k = 0; k < 34; k++) base.push({ ...onNarak(4, 7.1), s: 0.42 + r() * 0.2, tint: pick(blue) });
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU + 0.3;
      quarters.push({ x: Math.cos(a) * 5.5, y: 0.33, z: Math.sin(a) * 5.5, ry: -a + Math.PI / 2, s: 0.95 });
    }
    root.add(tent.instances(mats, base), barrack.instances(mats, quarters));
    for (let k = 0; k < (nation ? 170 : 90); k++) crowd.push({ ...onNarak(3.6, 7.4), s: 1, tint: pick(nation ? singers : alezi) });
    if (nation) for (let k = 0; k < 7; k++) fires.push(onNarak(4, 7));
    for (let k = 0; k < 10; k++) root.add(flag.instances(mats, [{ x: Math.cos(k * 0.628) * 7.9, y: 1.2, z: Math.sin(k * 0.628) * 7.9, ry: 0.6, s: 0.8, tint: blue[k % 2 ? 0 : 3] }]));
  }

  root.add(
    noShadow(person(true).instances(mats, soldiers)),
    noShadow(person(false).instances(mats, crowd)),
    noShadow(piece((p) => {
      p.add('fuego', new THREE.ConeGeometry(0.12, 0.42, 5).translate(0, 0.24, 0));
      p.box('madera', 0.36, 0.07, 0.08);
      p.box('madera', 0.08, 0.07, 0.36);
    }).instances(mats, fires)),
  );

  /* ---- un demonio del abismo, trepando a una meseta ---- */
  const beast = piece((p) => {
    // el cuerpo sigue una curva que sale del abismo y se arquea sobre el borde
    const spine = (t) => [lerp(-1.2, 4.4, smooth(0.35, 1, t)), lerp(-9, 0, t) + Math.sin(t * Math.PI * 0.72) * 6.6, 0];
    const M = 17;
    for (let k = 0; k < M; k++) {
      const t = k / (M - 1), [x, y] = spine(t), [x2, y2] = spine(t + 0.02), tilt = Math.atan2(y2 - y, x2 - x);
      const w = 0.75 + Math.sin(Math.min(1, t * 1.1) * Math.PI * 0.82) * 1.05;
      const plate = (mat, g, dx, dy) => p.add(mat, g.translate(dx, dy, 0).rotateZ(tilt).translate(x, y, 0));
      // placas que se montan unas sobre otras, más claras en el borde
      plate('caparazon', new THREE.SphereGeometry(1, 10, 6).scale(0.95, w * 0.6, w), 0, 0);
      plate('borde', new THREE.SphereGeometry(1, 10, 3, 0, TAU, 0, Math.PI * 0.42).scale(0.62, w * 0.62, w * 0.98).rotateZ(0.34), -0.12, w * 0.07);
      if (k % 2) plate('borde', new THREE.ConeGeometry(0.17, 0.8, 4).rotateZ(0.5), -0.2, w * 0.8);
      if (k > 3 && k < M - 2) for (const s of [-1, 1]) {
        const knee = [x + 0.35, y + 0.1, s * (w + 0.8)], foot = [x + 0.7 + (k % 2) * 0.4, y - 1.5, s * (w + 1)];
        p.beam('caparazon', [x, y - 0.1, s * w * 0.8], knee, 0.12);
        p.beam('caparazon', knee, foot, 0.07);
      }
    }
    const [hx, hy] = spine(1);
    p.add('caparazon', new THREE.ConeGeometry(1.15, 2.7, 8).scale(1, 1, 1.1).rotateZ(-Math.PI / 2 - 0.45).translate(hx + 1, hy - 0.2, 0));
    p.add('borde', new THREE.ConeGeometry(0.8, 2, 6).scale(1, 1, 1.2).rotateZ(-Math.PI / 2 - 0.4).translate(hx + 0.7, hy + 0.35, 0));
    for (const s of [-1, 1]) {
      p.add('ojo', new THREE.SphereGeometry(0.2, 6, 5).translate(hx + 1, hy + 0.3, s * 0.72));
      p.beam('borde', [hx + 1.6, hy - 0.7, s * 0.35], [hx + 2.4, hy - 1.7, s * 0.12], 0.12);
      // las pinzas
      const el = [hx - 0.1, hy + 0.3, s * 3], hand = [hx + 2.2, hy - 0.9, s * 2.7];
      p.beam('caparazon', [hx - 1.4, hy + 0.3, s * 1.1], el, 0.34);
      p.beam('caparazon', el, hand, 0.4);
      p.add('borde', new THREE.SphereGeometry(0.55, 7, 5).translate(...el));
      p.add('caparazon', new THREE.SphereGeometry(0.75, 8, 6).scale(1.2, 0.8, 0.7).translate(...hand));
      for (const q of [-1, 1]) p.add(q > 0 ? 'borde' : 'caparazon', new THREE.ConeGeometry(0.36, 2, 6).rotateZ(-Math.PI / 2 - 0.35 + q * 0.24).translate(hand[0] + 1.3, hand[1] - 0.45 + q * 0.33, hand[2]));
    }
  });
  // sale por uno de los abismos radiales del noroeste
  const lair = mesas.filter((m) => m.k === 6 || m.k === 7).reduce((a, b) => (Math.hypot(b.x + 38, b.z + 34) < Math.hypot(a.x + 38, a.z + 34) ? b : a));
  const edgePt = lair.pts.reduce((a, b) => (b[0] * 0.5 - b[1] < a[0] * 0.5 - a[1] ? b : a));
  const heading = Math.atan2(lair.z - edgePt[1], lair.x - edgePt[0]);
  const den = { x: edgePt[0] - Math.cos(heading) * 1.4, y: lair.h, z: edgePt[1] - Math.sin(heading) * 1.4, ry: -heading, s: 0.95 };
  if (!after || nation) root.add(beast.instances(mats, [den]));

  /* ---- vidaspren: motas verdes que flotan sobre lo que vive ---- */
  const dots = [];
  for (let i = 0; i < 260 * wild; i++) {
    const [x, y, z] = i % 4 ? onMesa(west) : [(r() - 0.5) * 150, -4 - r() * 8, (r() - 0.5) * 150];
    dots.push(x, y + 0.4 + r() * 1.6, z);
  }
  const spren = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(dots, 3)),
    new THREE.PointsMaterial({
      color: '#9dff9a', size: 0.85, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6,
      map: canvasTexture(THREE, 32, 32, (g) => {
        const k = g.createRadialGradient(16, 16, 0, 16, 16, 16);
        k.addColorStop(0, '#ffffff');
        k.addColorStop(0.3, 'rgba(255,255,255,0.4)');
        k.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = k;
        g.fillRect(0, 0, 32, 32);
      }),
    }),
  );
  root.add(spren);

  const storm = look.storm ? stormWall(THREE, root, look.storm) : null;

  const gate = links.find((l) => l.place === 'urithiru');
  const labels = [
    { at: [0, after ? 22 : 13, 0], text: 'Narak', sub: { oyentes: 'ciudad de los oyentes', guerra: 'bastión de los parshendi', tormenta: 'avanzada de la coalición', libre: 'nación de los oyentes' }[lookName], kind: 'title' },
    { at: [51, 9, 0], text: 'La Torre', sub: war ? 'la meseta más grande del este' : 'una meseta enorme, en cuña', kind: 'major' },
    { at: [104, 3, 26], text: 'Pilares de roca', sub: 'lo que dejaron las tormentas', kind: 'small' },
    { at: [riverX(after ? 24 : -62), 1, after ? 24 : -62], text: 'Río Vandonas', kind: 'note' },
    ...(gate ? [{ at: [0, 4.6, 0], text: gate.label, place: gate.place, tip: 'La Puerta Juramentada de Narak lleva a Urithiru.' }] : []),
    ...(lookName === 'oyentes'
      ? [{ at: [-CAMP.r - 2, 5, 0], text: 'Cráteres vacíos', sub: 'los ejércitos alezi todavía no llegaron', kind: 'major' }]
      : camps.map((c) => ({ at: [c.x, 4, c.z], text: c.name, kind: war ? 'small' : 'note' }))),
    ...(war ? [
      { at: [-123, 1, 8], text: 'Campamentos de guerra', sub: 'uno por alto príncipe', kind: 'major' },
      { at: [53.4, torreTop(53.4, -1.5) + 2.6, -1.5], text: 'Crisálida', sub: 'guarda un corazón gema', kind: 'note' },
      { at: [265, 16, -50], text: 'Alta tormenta', sub: 'llega desde el Origen', kind: 'note' },
      { at: [-74, 2.4, 34], text: 'Puentes fijos', kind: 'note' },
    ] : []),
    ...(after ? [
      { at: [-CAMP.r - 16, 7, -14], text: 'Antiguos campamentos', sub: nation ? 'abandonados' : 'casi todos abandonados', kind: 'small' },
      { at: [-235, 34, 40], text: 'Tormenta Eterna', sub: nation ? 'ya no se va' : 'sopla al revés, desde el oeste', kind: 'small' },
    ] : []),
    ...(!after || nation ? [{ at: [den.x, den.y + 7.5, den.z], text: 'Demonio del abismo', sub: nation ? 'aliado de los oyentes' : undefined, kind: 'small' }] : []),
  ];

  let t = 0;
  crews.forEach((c) => walk(c, 0));
  return {
    root,
    target: new THREE.Vector3(after ? -4 : -16, -4, 0),
    radius: 90,
    view: look.view,
    fog: new THREE.Fog(look.fog, 260, 720),
    exposure: look.exposure,
    toneMapping: THREE.NeutralToneMapping,
    stillShadows: true,
    maxPolar: 1.38,
    labels,
    update(dt) {
      t += dt;
      crews.forEach((c) => walk(c, dt));
      storm?.(dt, t);
      spren.position.y = Math.sin(t * 0.6) * 0.35;
      spren.material.opacity = 0.5 + Math.sin(t * 1.1) * 0.18;
      if (halo) halo.material.opacity = 0.22 + Math.sin(t * 1.6) * 0.09;
    },
  };
}
