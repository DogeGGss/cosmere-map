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
import { toolkit, ngon, oct, earth, blocks, flagstones, scaled, rockMaterial } from '../../../art/piezas3d.js';
import { THICK, aside, ledge, onFaces, crossing, bridges, network, circuit, walker } from './llanuras-puentes.js';
import { chasmfiend } from './llanuras-abismoide.js';
import { kitMaterial, people, tentPiece, lean } from './llanuras-avios.js';
import { settlement, chrysalis } from './llanuras-narak.js';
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
      // para sembrar cosas arriba, y el contorno de lo que de verdad se pisa
      return Object.assign(faces.map((f) => f.map((i) => lid[i])), { lid: lid.map(([x, , z]) => [x, z]) });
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
  const N = EDGE.length, J = LITE ? 34 : 46, pos = [], idx = [];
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

/** Tablas viejas, atravesadas al largo del puente. */
const planks = (THREE) => canvasTexture(THREE, 128, 128, (g, w, h) => {
  const r = rng('tablas');
  for (let i = 0; i < 4; i++) {
    const k = 0.82 + r() * 0.36;
    g.fillStyle = `rgb(${[122, 92, 62].map((c) => Math.round(c * k))})`;
    g.fillRect(i * 32, 0, 32, h);
    for (let j = 0; j < 26; j++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '34,22,12' : '196,164,120'},${r() * 0.2})`;
      g.fillRect(i * 32 + r() * 30, r() * h, 1 + r() * 2, 20 + r() * 70);
    }
    g.fillStyle = 'rgba(26,16,9,0.75)';
    g.fillRect(i * 32, 0, 2.5, h);
  }
}, { repeat: [1, 1] });
/** La piel de los rocabrotes: costillas de arriba abajo, el pie oscuro y la punta clara. Tiñe cada planta con su color. */
const budSkin = (THREE) => canvasTexture(THREE, 128, 64, (g, w, h) => {
  const r = rng('rocabrotes');
  g.fillStyle = '#d8d8d8';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 7; i++) {
    const x = (i / 7) * w, k = g.createLinearGradient(x, 0, x + w / 7, 0);
    [[0, '#4c4c4c'], [0.16, '#b9b9b9'], [0.5, '#ffffff'], [0.84, '#b0b0b0'], [1, '#4c4c4c']].forEach(([t, c]) => k.addColorStop(t, c));
    g.fillStyle = k;
    g.fillRect(x, 0, w / 7 + 1, h);
  }
  const foot = g.createLinearGradient(0, 0, 0, h);
  [[0, 'rgba(255,240,215,0.45)'], [0.35, 'rgba(255,240,215,0)'], [0.7, 'rgba(30,20,14,0)'], [1, 'rgba(30,20,14,0.7)']].forEach(([t, c]) => foot.addColorStop(t, c));
  g.fillStyle = foot;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? '255,250,235' : '30,22,14'},${r() * 0.16})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 5, 1);
  }
});
/** Deja una forma de un solo tono (el del medio de una costilla). */
const plain = (geo) => {
  geo.attributes.uv.array.fill(0.5);
  return geo;
};

/** Una mota redonda y difusa, para vidaspren y humo. */
const glowDot = (THREE) => canvasTexture(THREE, 32, 32, (g) => {
  const k = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  k.addColorStop(0, '#ffffff');
  k.addColorStop(0.3, 'rgba(255,255,255,0.4)');
  k.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = k;
  g.fillRect(0, 0, 32, 32);
});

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
  const rock = plainsMaterial(THREE, look, 'll-roca'), grain = earth(THREE, 'll-grano', '#000000', '#ffffff');
  const mats = {
    piedra: std({ map: scaled(blocks(THREE, '#b3a187', 'll-piedra', { size: 192 }), 1.6) }),
    claro: std({ map: scaled(earth(THREE, 'll-claro', '#a6957a', '#dfd1b5'), 2.6) }),
    losa: std({ map: scaled(flagstones(THREE, '#b9a688', 'll-losa', 8), 5) }),
    madera: std({ map: scaled(planks(THREE), 0.3) }),
    tela: std({ color: '#ffffff', side: THREE.DoubleSide }),
    avios: kitMaterial(THREE),
    fuego: new THREE.MeshBasicMaterial({ color: '#ffb052' }),
    bulbo: std({ map: budSkin(THREE) }),
    hoja: std({ color: '#ffffff', side: THREE.DoubleSide }),
    agua: std({ color: after ? '#5d5a68' : '#7f9c9c' }),
    cristal: nation ? std({ color: '#8fa3a8' }) : std({ color: '#c8f4ff', emissive: '#6fdcff', emissiveIntensity: 1.2 }),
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
  // donde el abismo es angosto el fondo no se ve: la pared lleva menos filas
  const DEEP = [[0, -0.16], [0.012, 0], [0.32, 0.06], [1, 0.6]], DIM = [[0, -0.16], [0.012, 0], [0.2, 0.12], [0.5, -0.1], [1, 0.75]];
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
    mesas.push({ pts, h, k: p.k, angle: p.angle, x: (p.cx - C.x) * S, z: (p.cy - C.y) * S, faces: stone.mesa(pts, h, { rows: p.k < 8 && Math.abs(p.angle) > 0.95 || p.k < 5 ? DEEP : Math.abs(p.angle) > 0.95 ? DIM : undefined, inset: 0.12 + Math.min(0.34, p.k * 0.05) + east * 0.3, shade: r() * 2 - 1 }), size: Math.abs(area(pts)) });
  }
  const torreFaces = stone.mesa(torre, torreTop), torreAt = onFaces(torreFaces, torreTop);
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
  const rimPos = [], rimIdx = [];
  for (const camp of camps) {
    const { x, z, a, i } = camp;
    const N = 56, prof = [[1.62, -0.3], [1.4, 0.35], [1.2, 1.5], [1.04, 2.5], [0.95, 2.4], [0.88, 1.1], [0.8, 0.05]];
    const ring = prof.map(([q, y]) => Array.from({ length: N }, (_, k) => {
      const b = (k / N) * TAU, c = Math.cos(b), s = Math.sin(b);
      // se entra por el este y por el oeste
      const door = Math.abs(Math.cos(b - a)), gap = 1 - 0.92 * smooth(0.955, 0.985, door);
      const v = rough(c * 1.9 + i * 7 + 4, y * 0.4, s * 1.9 + 4), w = rough(c * 5 + i * 3 + 9, y, s * 5 + 9);
      const d = q * CAMP.size * (0.93 + v * 0.14) + (w - 0.5) * 0.7;
      return [x + c * d, y <= 0.05 ? y : y * gap * (0.5 + v * 0.75 + w * 0.3), z + s * d];
    }));
    camp.slope = ring.slice(1).flatMap((low, j) => low.flatMap((p, k) => [[ring[j][k], p, ring[j][(k + 1) % N]], [ring[j][(k + 1) % N], p, low[(k + 1) % N]]]));
    // vértices compartidos: la loma queda lisa, sin caras marcadas
    const v0 = rimPos.length / 3;
    for (const p of ring.flat()) rimPos.push(...p);
    for (let j = 0; j < ring.length - 1; j++) for (let k = 0; k < N; k++) {
      const p = v0 + j * N + k, q = v0 + j * N + ((k + 1) % N);
      rimIdx.push(p, p + N, q, q, p + N, q + N);
    }
  }
  const rimGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rimPos, 3));
  rimGeo.setIndex(rimIdx);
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

  /* ---- dónde está parado el abismoide: ahí no hay puentes ---- */
  // una de las grandes del oeste, cerca de los campamentos; el rumbo y el lugar justo son para que le entren todas las patas
  const lair = mesas.reduce((a, b) => (Math.hypot(b.x + 75.4, b.z + 39) < Math.hypot(a.x + 75.4, a.z + 39) ? b : a));

  /* ---- puentes fijos, del borde hacia adentro ---- */
  for (const m of mesas) Object.assign(m, ledge(m.faces.lid, m.h));
  const spans = [], routes = [], trodden = [];
  if (lookName !== 'oyentes') {
    // la orilla se pisa entre las lomas de los campamentos, o por sus entradas, que miran a las mesetas
    const gate = (x, z, side, u0 = -15, u1 = -8) => camps.find((c) => {
      const dx = x - c.x, dz = z - c.z, u = dx * Math.cos(c.a) + dz * Math.sin(c.a), v = dz * Math.cos(c.a) - dx * Math.sin(c.a);
      return u > u0 && u < u1 && Math.abs(v) < side;
    });
    const open = (x, z, gap = 0) => camps.every((c) => Math.hypot(c.x - x, c.z - z) > CAMP.size * 1.68 + gap);
    const bank = ledge(EDGE, 0), shore = {
      ...bank, k: 99, inside: (x, z) => !bank.inside(x, z),
      hub: (x, z) => {
        const c = gate(x, z, 1.6);
        return c ? [c.x - Math.cos(c.a) * 10.5, c.z - Math.sin(c.a) * 10.5] : open(x, z, 1.8) ? [x, z] : null;
      },
      top: (x, z) => {
        const c = camps.find((o) => Math.hypot(o.x - x, o.z - z) < CAMP.size * 1.8);
        return Math.max(0, c ? onFaces(c.slope, () => 0)(x, z) : 0);
      },
      pts: bank.pts.filter(([x, z]) => x < -40 && (open(x * 1.03, z * 1.03, 2) || gate(x, z, 0.8))),
    };
    const doors = camps.map((c) => ({ ...shore, pts: shore.pts.filter(([x, z]) => gate(x, z, 0.8) === c) }));
    const nodes = mesas.filter((m) => Math.abs(m.angle) > 2.05 && m.k >= 5 && m !== lair);
    spans.push(...network(shore, nodes, { doors }));
    root.add(piece((p) => bridges(THREE, p, spans)).group(mats));
    for (const { a, b } of spans) trodden.push([a[0], a[2]], [b[0], b[2]]);
    // las cuadrillas: cada una por mesetas distintas, y lo más adentro que se pueda llegar
    if (war) {
      const busy = new Set(), ways = nodes.filter((m) => m.link).sort((a, b) => a.k - b.k);
      for (const last of ways) {
        if (routes.length >= (LITE ? 3 : 5)) break;
        const mine = [];
        for (let m = last; m !== shore; m = m.from) mine.push(m);
        if (mine.length < 2 || mine.some((m) => busy.has(m))) continue;
        const path = circuit(shore, last);
        if (!path) continue;
        mine.forEach((m) => busy.add(m));
        routes.push(path);
        for (let i = 1; i < path.length; i++) for (let t = 0; t < 1; t += 0.5) trodden.push([lerp(path[i - 1][0], path[i][0], t), lerp(path[i - 1][2], path[i][2], t)]);
      }
    }
  }
  /** Saca de una lista lo que quedaría en medio del paso. */
  const offPath = (list) => list.filter((o) => !trodden.some(([x, z]) => Math.abs(x - o.x) < 0.8 && Math.abs(z - o.z) < 0.8));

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
  for (let i = 0; i < 520 * wild; i++) {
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
  const own = { own: true };
  root.add(
    // rocabrotes: valvas cerradas, con el pie más oscuro
    piece((p) => p.add('bulbo', lean(THREE, new THREE.LatheGeometry([[0.78, 0], [1.04, 0.4], [0.66, 0.86], [0, 0.98]].map(([a, b]) => new THREE.Vector2(a, b)), LITE ? 5 : 6)), null, own)).instances(mats, offPath(buds)),
    noShadow(piece((p) => {
      for (let k = 0; k < 5; k++) p.add('hoja', new THREE.ConeGeometry(0.16, 1.1, 3, 1, true).translate(0, 0.5, 0).rotateX((k % 2 ? 1 : -1) * 0.3).rotateZ((k - 2) * 0.25).translate((k - 2) * 0.2, 0, (k % 3) * 0.22 - 0.2));
    }).instances(mats, offPath(grass))),
    piece((p) => p.add('bulbo', plain(new THREE.IcosahedronGeometry(1, 0)), null, own)).instances(mats, offPath(stones)),
    // árboles bajos de copa chata, como los que aguantan las tormentas
    piece((p) => {
      p.box('madera', 0.16, 1, 0.16);
      for (const [x, y, z, s] of [[0, 1.05, 0, 0.8], [0.45, 0.85, 0.2, 0.5], [-0.4, 0.9, -0.25, 0.55]]) p.add('bulbo', plain(new THREE.IcosahedronGeometry(s, 0).scale(1, 0.5, 1).translate(x, y, z)), null, own);
    }).instances(mats, trees),
  );

  /* ---- gente ---- */
  const folk = people(THREE, Pieza);
  const alezi = tints(['#2f55a0', '#3a63b4', '#28478a', '#2f6b43', '#6d7f8e']);
  const hides = tints(['#c9a06a', '#a8583a', '#7d5a44', '#d8c6a0', '#8f3f34', '#b98a4a']); // la ropa de los oyentes
  const crowd = [], soldiers = [], warriors = [], singers = [], sitters = [];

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
    for (const s of [-1, 1]) for (const x of [-0.4, 0, 0.4]) p.add('madera', new THREE.PlaneGeometry(0.14, 0.12).rotateY(s > 0 ? 0 : Math.PI).translate(x, 0.26, s * 0.425));
  });
  const tent = tentPiece(THREE, Pieza);
  // estandarte: el paño ondea y termina en dos puntas
  const flag = piece((p) => {
    p.lathe('madera', [[0.07, 0], [0.04, 0.1], [0.028, 2.45]], 0, 0, 0, 6).lathe('claro', [[0.03, 2.42], [0.075, 2.5], [0.03, 2.6], [0, 2.74]], 0, 0, 0, 6);
    const wave = (x, y) => Math.sin(x * 6.4 + y * 1.6) * 0.085 * Math.min(1, x * 2.2), n = 7;
    const strip = (mat, y0, y1, x1, tail = 0) => {
      const pos = [], at = (i, y) => {
        const k = (y - 1.98) / 0.36, x = 0.03 + (i / n) * (x1 - tail * (1 - Math.abs(k)));
        return [x, y - x * 0.07, wave(x, y)];
      };
      for (let i = 0; i < n; i++) pos.push(...at(i, y0), ...at(i + 1, y0), ...at(i + 1, y1), ...at(i, y0), ...at(i + 1, y1), ...at(i, y1));
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      p.add(mat, g);
    };
    strip('tela', 1.98, 2.34, 1.12, 0.34);
    strip('tela', 1.62, 1.98, 1.12, 0.34);
    for (const [a, b] of [[2.34, 2.385], [1.575, 1.62]]) strip('claro', a, b, 1.12);
  });
  /** El complejo del alto príncipe, de piedra moldeada: el salón, una torre, dos alas y su patio con toldos. */
  const hall = piece((p) => {
    const door = (x, y, z, ry, w, h) => p.arch(x, y, z, ry, w, h, { fill: 'madera', border: 0.035, mullion: false });
    const slits = (n, span, x, y, z, ry) => p.arches(n, span, x, y, z, ry, 0.1, 0.22, { fill: 'madera', border: 0.025, mullion: false });
    // el salón, de dos pisos, con contrafuertes y techo a cuatro aguas
    p.box('losa', 2.3, 0.06, 3.9);
    p.loft('piedra', oct(1.34, 1.9, 0.1), 0.04, oct(1.24, 1.8, 0.1), 1.06, -0.36, 0).prism('claro', oct(1.42, 1.98, 0.12), 1.04, 0.07, -0.36, 0).prism('claro', oct(1.34, 1.9, 0.1), 0.52, 0.04, -0.36, 0);
    p.loft('tela', oct(1.4, 1.96, 0.1), 1.1, oct(0.5, 1.1, 0.04), 1.52, -0.36, 0).loft('claro', oct(0.56, 1.16, 0.05), 1.5, oct(0.4, 1, 0.04), 1.6, -0.36, 0);
    for (const z of [-0.94, -0.32, 0.32, 0.94]) for (const s of [-1, 1]) p.loft('claro', ngon(0.1, 4), 0, ngon(0.05, 4), 1.0, -0.36 + s * 0.68, z);
    door(0.31, 0.06, 0, Math.PI / 2, 0.3, 0.46);
    slits(2, 1.24, 0.31, 0.16, 0, Math.PI / 2);
    slits(3, 1.24, 0.29, 0.66, 0, Math.PI / 2);
    slits(3, 1.24, -1.01, 0.66, 0, -Math.PI / 2);
    for (const s of [-1, 1]) slits(2, 0.56, -0.36, 0.66, s * 0.93, s > 0 ? 0 : Math.PI);
    // la torre redonda, almenada, con su capuchón
    p.lathe('piedra', [[0.46, 0], [0.4, 0.3], [0.38, 1.72], [0.47, 1.82], [0.47, 1.98], [0.36, 1.98], [0.36, 1.86], [0, 1.86]], -0.62, 0, 1.3, 14);
    for (let i = 0; i < 8; i++) p.box('piedra', 0.17, 0.13, 0.1, -0.62 + Math.sin((i / 8) * TAU) * 0.42, 1.97, 1.3 + Math.cos((i / 8) * TAU) * 0.42, (i / 8) * TAU);
    p.lathe('tela', [[0.4, 2.06], [0.26, 2.3], [0.1, 2.62], [0, 2.86]], -0.62, 0, 1.3, 12).lathe('claro', [[0.03, 2.8], [0.06, 2.9], [0, 3.05]], -0.62, 0, 1.3, 6);
    for (const [a, y] of [[0.4, 0.9], [1.9, 1.35], [-0.8, 1.35], [2.9, 0.8]]) p.arch(-0.62 + Math.sin(a) * 0.38, y, 1.3 + Math.cos(a) * 0.38, a, 0.09, 0.24, { fill: 'madera', border: 0.025, mullion: false });
    // las alas, de un piso, con el techo curvo del moldeado de almas
    for (const s of [-1, 1]) {
      p.along('claro', [[0.3, 0], [0.3, 0.42], [0.2, 0.6], [0, 0.67], [-0.2, 0.6], [-0.3, 0.42], [-0.3, 0]], -0.5, 0.62, 0.42, 0.04, s * 1.62);
      slits(3, 0.72, 0.48, 0.2, s * 1.32, s > 0 ? Math.PI : 0);
      door(1.04, 0.06, s * 1.62, Math.PI / 2, 0.2, 0.36);
    }
    // el muro del patio y su portón
    for (const s of [-1, 1]) {
      p.box('piedra', 0.1, 0.36, 0.92, 1.05, 0.04, s * 0.84).box('claro', 0.14, 0.05, 0.96, 1.05, 0.4, s * 0.84);
      p.box('claro', 0.17, 0.62, 0.17, 1.05, 0, s * 0.34).lathe('claro', [[0.05, 0.6], [0.09, 0.68], [0, 0.8]], 1.05, 0, s * 0.34, 6);
    }
    // toldos sobre el patio
    for (const s of [-1, 1]) {
      const pos = [], at = (i, j) => [0.32 + (j / 3) * 0.44, 0.66 - (j / 3) * 0.16 - Math.sin((j / 3) * Math.PI) * 0.05, s * (0.3 + (i / 4) * 0.66)];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) pos.push(...at(i, j), ...at(i, j + 1), ...at(i + 1, j + 1), ...at(i, j), ...at(i + 1, j + 1), ...at(i + 1, j));
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      p.add('tela', g);
      for (const z of [0.3, 0.96]) p.box('madera', 0.03, 0.5, 0.03, 0.76, 0, s * z);
    }
  });
  /** El color de cada casa va sólo en las telas: la piedra y la madera quedan como son. */
  const onlyCloth = (g) => {
    for (const o of g.children) if (o.material !== mats.tela) o.instanceColor = null;
    return g;
  };
  root.add(onlyCloth(hall.instances(mats, halls)));

  /* ---- la guerra: cuadrillas, La Torre y la crisálida ---- */
  const crews = routes.map((path, i) => {
    const g = piece((p) => {
      p.box('madera', 2.1, 0.08, 0.66, 0, 0.5);
      for (const s of [-1, 1]) p.box('madera', 2.1, 0.08, 0.06, 0, 0.58, s * 0.3);
      for (let k = 0; k < 6; k++) for (const s of [-1, 1]) p.use(folk.bridgeman, -0.9 + k * 0.36, 0, s * 0.27);
    }).group(mats, { occludes: false });
    root.add(noShadow(g));
    const w = walker(path, { start: (i * 0.37) % 1 });
    return (dt) => w.step(g, dt);
  });
  if (war) {
    // los alezi suben desde el oeste, en bloques; los parshendi, en parejas
    const ranks = new Set();
    for (let i = 0; i < 520; i++) {
      const [x, , z] = inFaces(torreFaces);
      const front = 49 + Math.sin(z * 0.9) * 1.6, mine = x < front;
      if (Math.hypot(x - 53.4, z + 1.5) < 2.9) continue;
      const near = Math.abs(x - front) < 2;
      const gx = mine && !near ? Math.round(x / 0.42) * 0.42 : x, gz = mine && !near ? Math.round(z / 0.42) * 0.42 : z;
      if (ranks.has(`${gx},${gz}`)) continue;
      ranks.add(`${gx},${gz}`);
      const ours = mine === (near ? r() < 0.75 : true);
      (ours ? soldiers : warriors).push({ x: gx, y: torreAt(gx, gz), z: gz, ry: r() * 0.6 + (mine ? 0 : Math.PI), s: 0.95 + r() * 0.2, tint: pick(ours ? alezi : hides) });
    }
    // la crisálida, con su corazón gema adentro
    const cocoon = chrysalis(THREE, { Pieza, grain });
    cocoon.position.set(53.4, torreAt(53.4, -1.5) - 0.12, -1.5);
    root.add(cocoon);
    // puentes portátiles tendidos hacia La Torre
    const keep = ledge(torreFaces.lid, torreAt), laid = [];
    for (const want of [-5.5, 0, 5]) {
      let best = null;
      for (const m of mesas) if (m.x < 44 && m.x > 24 && Math.abs(m.z - want) < 9) {
        const link = crossing(m, keep, { wide: 1.15, reach: 8, avoid: laid, others: mesas, under: best?.cost, cost: (p, q) => Math.abs(q[1] - want) * 0.7 });
        if (link) best = Object.assign(link, { m });
      }
      if (!best) continue;
      laid.push(best);
      for (let k = 0; k < 40; k++) {
        const [x, y, z] = inFaces(best.m.faces);
        soldiers.push({ x, y, z, ry: r() * 0.5, s: 1, tint: pick(alezi) });
      }
    }
    // nadie parado debajo de las tablas; arriba, una fila que cruza
    for (const list of [soldiers, warriors]) {
      const ok = list.filter((o) => !laid.some(({ a, b }) => aside([o.x, o.z], a, b) < 0.75));
      list.splice(0, list.length, ...ok);
    }
    for (const { a, b, len } of laid) for (let d = 0.3; d < len - 0.2; d += 0.42) for (const s of [-0.24, 0.24]) {
      const t = (d + r() * 0.16) / len, ux = (b[0] - a[0]) / len, uz = (b[2] - a[2]) / len;
      soldiers.push({ x: lerp(a[0], b[0], t) - uz * s, y: lerp(a[1], b[1], t) + THICK, z: lerp(a[2], b[2], t) + ux * s, ry: -Math.atan2(uz, ux), s: 1, tint: pick(alezi) });
    }
    root.add(piece((p) => bridges(THREE, p, laid, { wide: 1.15, rail: false, sink: 0.45 })).group(mats));
  }

  /* ---- Narak ---- */
  const town = settlement(THREE, { Pieza, grain, r, plan: lookName, avios: mats.avios, moss: look.green });
  root.add(town.group);
  /** Un lugar libre en Narak, entre dos distancias del centro. */
  const onNarak = (d0, d1, room = 0.14) => {
    for (let k = 0; ; k++) {
      const a = r() * TAU, d = lerp(d0, d1, Math.sqrt(r())), x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (k > 30 || town.free(x, z, room)) return { x, y: 0.35, z, ry: r() * 6 };
    }
  };
  // alrededor de cada fogón, una ronda sentada
  for (const f of town.fires) {
    fires.push({ ...f, y: f.y + 0.06, s: 0.8 });
    for (let k = 0, n = 3 + Math.floor(r() * 4), a = r() * 6; k < n; k++) {
      const b = a + (k / n) * TAU;
      sitters.push({ x: f.x + Math.cos(b) * 0.55, y: 0.35, z: f.z + Math.sin(b) * 0.55, ry: Math.PI - b, s: 1.1, tint: pick(hides) });
    }
  }
  const settle = (list, n, d0, d1) => {
    for (let k = 0; k < n; k++) list.push({ ...onNarak(d0, d1), s: 1.05 + r() * 0.15, tint: pick(hides) });
  };
  if (!after) {
    settle(singers, war ? 60 : 80, 2.9, 7.8);
    if (war) {
      settle(warriors, 60, 2.9, 7.8);
      // y tres cuadros formados en las calles, listos para salir
      for (const a of [0.5, 0.5 + Math.PI / 2, 0.5 - Math.PI / 2]) for (let i = 0; i < 6; i++) for (let j = -1; j <= 1; j++) {
        const d = 5.1 + i * 0.4, x = Math.cos(a) * d - Math.sin(a) * j * 0.3, z = Math.sin(a) * d + Math.cos(a) * j * 0.3;
        if (town.free(x, z, 0.08)) warriors.push({ x, y: 0.35, z, ry: -a, s: 1.12, tint: hides[1] });
      }
    }
  }
  let halo = null;
  if (after) {
    const wall = piece((p) => {
      p.rim('piedra', ngon(8.1, 40), ngon(7.65, 40), 0.3, 1.05);
      for (let k = 0; k < 80; k++) { // almenas
        const a = ((k + 0.5) / 80) * TAU;
        if (k % 2) p.box('piedra', 0.4, 0.22, 0.16, Math.cos(a) * 7.99, 1.35, Math.sin(a) * 7.99, Math.PI / 2 - a);
      }
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU + 0.2, x = Math.cos(a) * 7.9, z = Math.sin(a) * 7.9;
        p.loft('piedra', ngon(0.7, 12), 0.3, ngon(0.58, 12), 2.1, x, z, { cap: false });
        p.loft('claro', ngon(0.6, 12), 2.05, ngon(0.76, 12), 2.25, x, z);
        p.rim('piedra', ngon(0.76, 12), ngon(0.6, 12), 2.25, 0.2, x, z);
      }
      // la Puerta Juramentada
      p.prism('losa', ngon(3.2, 36), 0.3, 0.55);
      p.rim('claro', ngon(3.35, 36), ngon(3.1, 36), 0.8, 0.16);
      p.prism('claro', ngon(0.95, 14), 0.85, 0.16);
      p.prism('piedra', ngon(0.72, 14), 1, 0.95);
      p.prism('claro', ngon(0.9, 14), 1.95, 0.16);
      p.dome('claro', 0.76, 2.1, 0.7, 0, 0, { ribs: 0 });
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * TAU;
        p.prism('claro', ngon(0.17, 6), 0.9, 0.12, Math.cos(a) * 3.2, Math.sin(a) * 3.2);
        p.lathe('cristal', [[0.02, 0], [0.13, 0.22], [0.02, 0.5]], Math.cos(a) * 3.2, 1.02, Math.sin(a) * 3.2, 5);
      }
    });
    root.add(wall.group(mats, { occludes: false }));
    if (!nation) { // sin luz tormentosa, la Puerta está apagada
      halo = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 3.4, 48, 1, true).translate(0, 2.5, 0), new THREE.MeshBasicMaterial({ color: '#a8ecff', transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
      root.add(halo);
    }
    const blue = tints(nation ? ['#b8552f', '#d9b98a', '#c79a62', '#7d2f2a', '#e0a63a'] : ['#2f55a0', '#d9cba8', '#c7b58e', '#8c2f3a', '#e0c04a']);
    // lo que dejó, o tiene, la coalición: cuarteles y carpas entre las ruinas
    const apart = (list, o, d) => list.every((b) => Math.hypot(b.x - o.x, b.z - o.z) > d);
    for (let k = 0; k < (nation ? 3 : 14); k++) {
      const o = onNarak(4.9, 6.5, 0.8);
      if (town.free(o.x, o.z, 0.75) && apart(barracks, o, 1.75)) barracks.push({ ...o, ry: -Math.atan2(o.z, o.x) + Math.PI / 2, y: 0.33, s: 0.95 });
    }
    const clear = (o) => apart(barracks, o, 1.05);
    for (let k = 0; k < (nation ? 6 : 34); k++) {
      const o = onNarak(4.2, 7.1, 0.3);
      if (clear(o) && apart(tents, o, 0.8)) tents.push({ ...o, s: 0.42 + r() * 0.2, tint: pick(blue) });
    }
    for (let k = 0; k < (nation ? 120 : 110); k++) {
      const o = { ...onNarak(3.6, 7.4), s: 1, tint: nation ? pick(hides) : pick(alezi) };
      if (clear(o)) (nation ? (k % 5 ? singers : warriors) : k % 3 ? soldiers : crowd).push(o);
    }
    for (let k = 0; k < 8; k++) flags.push({ x: Math.cos((k / 8) * TAU + 0.2) * 7.9, y: 2.2, z: Math.sin((k / 8) * TAU + 0.2) * 7.9, ry: 0.6, s: 0.8, tint: blue[k % 2 ? 0 : 3] });
  }

  root.add(
    barrack.instances(mats, barracks),
    tent.instances(mats, tents),
    onlyCloth(flag.instances(mats, flags)),
    noShadow(folk.soldier.instances(mats, soldiers)),
    noShadow(folk.camper.instances(mats, crowd)),
    noShadow(folk.warrior.instances(mats, warriors)),
    noShadow(folk.singer.instances(mats, singers)),
    noShadow(folk.sitter.instances(mats, sitters)),
    noShadow(piece((p) => {
      p.lathe('fuego', [[0.09, 0], [0.13, 0.1], [0.08, 0.24], [0.001, 0.46]], 0, 0.05, 0, 6);
      p.box('madera', 0.36, 0.07, 0.08);
      p.box('madera', 0.08, 0.07, 0.36);
    }).instances(mats, fires)),
  );

  /* ---- humo de los fogones de Narak ---- */
  const PUFFS = LITE ? 5 : 9, smoke = town.fires.length ? new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(town.fires.length * PUFFS * 3), 3)),
    new THREE.PointsMaterial({ color: after ? '#a08c8c' : '#c9c2b4', size: 1.15, transparent: true, opacity: 0.16, depthWrite: false, map: glowDot(THREE) }),
  ) : null;
  const drift = (t) => {
    const p = smoke.geometry.attributes.position;
    town.fires.forEach((f, i) => {
      for (let k = 0; k < PUFFS; k++) {
        const h = ((k + t * 0.55 + i * 0.37) % PUFFS) / PUFFS;
        p.setXYZ(i * PUFFS + k, f.x + (look.from[0] > 0 ? 1 : -1) * h * h * 1.6 + Math.sin(h * 9 + i) * 0.12, f.y + 0.6 + h * 3.4, f.z + Math.sin(h * 7 + i * 2) * 0.16);
      }
    });
    p.needsUpdate = true;
  };
  if (smoke) {
    smoke.frustumCulled = false;
    root.add(smoke);
  }

  /* ---- un abismoide, parado sobre una meseta ---- */
  const heading = 3.93, den = { x: lair.x - 0.5, y: lair.h, z: lair.z - 0.5 };
  const beast = !after || nation ? chasmfiend(THREE, { Pieza, grain }) : null;
  if (beast) {
    beast.group.position.set(den.x, den.y, den.z);
    beast.group.rotation.y = -heading;
    beast.group.scale.setScalar(0.82);
    root.add(beast.group);
  }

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
      map: glowDot(THREE),
    }),
  );
  root.add(spren);

  const storm = look.storm ? stormWall(THREE, root, look.storm) : null;

  const gate = links.find((l) => l.place === 'urithiru');
  // el cartel de los puentes, sobre uno de verdad
  const [sign] = spans.map(({ a, b }) => [(a[0] + b[0]) / 2, a[1] + 2, (a[2] + b[2]) / 2]).sort((p, q) => Math.hypot(p[0] + 74, p[2] - 34) - Math.hypot(q[0] + 74, q[2] - 34));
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
      { at: [53.4, torreTop(53.4, -1.5) + 2.6, -1.5], text: 'Crisálida', sub: 'guarda una gema corazón', kind: 'note' },
      { at: [265, 16, -50], text: 'Alta tormenta', sub: 'llega desde el Origen', kind: 'note' },
      { at: sign, text: 'Puentes fijos', kind: 'note' },
    ] : []),
    ...(after ? [
      { at: [-CAMP.r - 16, 7, -14], text: 'Antiguos campamentos', sub: nation ? 'abandonados' : 'casi todos abandonados', kind: 'small' },
      { at: [-235, 34, 40], text: 'Tormenta Eterna', sub: nation ? 'ya no se va' : 'sopla al revés, desde el oeste', kind: 'small' },
    ] : []),
    ...(beast ? [{ at: [den.x, den.y + 9.5, den.z], text: 'Abismoide', sub: nation ? 'aliado de los oyentes' : 'crustáceo gigante de los abismos', kind: 'small' }] : []),
  ];

  let t = 0;
  if (smoke) drift(0);
  crews.forEach((go) => go(0));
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
      crews.forEach((go) => go(dt));
      storm?.(dt, t);
      beast?.update(t);
      if (smoke) drift(t);
      spren.position.y = Math.sin(t * 0.6) * 0.35;
      spren.material.opacity = 0.5 + Math.sin(t * 1.1) * 0.18;
      if (halo) halo.material.opacity = 0.22 + Math.sin(t * 1.6) * 0.09;
    },
  };
}
