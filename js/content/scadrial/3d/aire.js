/**
 * El aire de Scadrial. En el Imperio Final (LOOK): el sol rojo y enorme, la
 * bruma pegada al suelo, la ceniza que cae sin parar y la que se junta sobre
 * los techos. Elendel usa las mismas funciones con otros cielos (`look`).
 *
 * La ceniza y el humo se mueven en la placa de video: aunque sean miles de
 * copos, no le cuestan nada al resto de la página.
 */
import { canvasTexture, skyDome, LITE } from '../../../views/scene3d.js';
import { rng, makeNoise3, fbm } from '../../../art/random.js';
import { earth, scaled } from '../../../art/piezas3d.js';

export const LOOK = {
  sky: ['#33202a', '#8f3f3c', '#e8925e'],
  fog: '#b9654c',
  haze: '#a8695e',
  ash: '#a89c98',
  sun: 3.6,
  sunColor: '#ffa468',
  hemi: ['#ecc4c0', '#6a4c50', 2.3],
  fill: ['#c9b4d2', 1.7],
  exposure: 1.05,
};

export const srgb = (THREE, hex) => {
  const c = new THREE.Color(hex).getRGB({}, THREE.SRGBColorSpace);
  return new THREE.Vector3(c.r, c.g, c.b);
};

/**
 * Prepara materiales para este aire. `dress(material, { ash })` les suma la
 * ceniza acumulada en lo que mira hacia arriba y la bruma baja, que tapa los
 * pies de los edificios y deja asomar las torres. `unit` es la escala de la
 * escena (1 = la ciudad).
 */
export function atmosphere(THREE, { unit = 1, height = 1.5, density = 0.62, look = LOOK } = {}) {
  const shared = {
    adTime: { value: 0 },
    adHaze: { value: srgb(THREE, look.haze) },
    adColor: { value: new THREE.Color(look.ash ?? LOOK.ash) },
    adHeight: { value: height * unit },
    adDensity: { value: density },
    adScale: { value: 1 / unit },
  };
  const dress = (mat, { ash = 0.7 } = {}) => {
    const own = { value: ash };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { adAsh: own });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 adPos; varying float adUp;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec4 adW = vec4(position, 1.0); vec3 adN = normal;
          #ifdef USE_INSTANCING
            adW = instanceMatrix * adW; adN = mat3(instanceMatrix) * adN;
          #endif
          adPos = (modelMatrix * adW).xyz; adUp = normalize(mat3(modelMatrix) * adN).y;`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 adPos; varying float adUp; uniform float adTime, adHeight, adDensity, adScale, adAsh; uniform vec3 adHaze, adColor;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 adQ = adPos * adScale;
          float adS = sin(adQ.x * 5.1 + adQ.z * 2.7) * 0.5 + sin(adQ.z * 7.3 - adQ.x * 3.2 + adQ.y * 6.0) * 0.5;
          diffuseColor.rgb = mix(diffuseColor.rgb, adColor, smoothstep(0.4, 1.0, adUp + adS * 0.14) * adAsh);`)
        .replace('#include <fog_fragment>', `#include <fog_fragment>
          {
            vec3 q = adPos * adScale;
            float wide = smoothstep(45.0, 160.0, length(q.xz)); // lejos, una bruma pareja
            float n = 0.5 + 0.28 * sin(q.x * 0.31 + adTime * 0.16 + 1.8 * sin(q.z * 0.23 - adTime * 0.05)) + 0.22 * sin(q.z * 0.52 - adTime * 0.12 + q.x * 0.17);
            n = mix(n, 0.55, wide);
            float low = exp(-max(adPos.y, 0.0) / (adHeight * (0.55 + 0.9 * n)));
            float far = 1.0;
            #ifdef USE_FOG
              far = smoothstep(4.0, 60.0, vFogDepth * adScale);
            #endif
            gl_FragColor.rgb = mix(gl_FragColor.rgb, adHaze, clamp(low * adDensity * (0.35 + 0.95 * n) * far, 0.0, 0.92));
          }`);
    };
    return mat;
  };
  return { dress, time: shared.adTime };
}

/**
 * El cielo, el sol y las luces. `dir` es hacia dónde se ve el sol, en el plano
 * (x, z); `light`, de dónde viene la luz (algo más de costado, para que las
 * fachadas no queden todas en sombra).
 */
export function skyAndSun(THREE, root, { dir = [0.86, -0.5], light = dir, span = 50, target = [0, 0, 0], look = LOOK } = {}) {
  const d = new THREE.Vector3(dir[0], 0, dir[1]).normalize();
  root.add(skyDome(THREE, look.sky, look.fog));
  // el disco y su resplandor (`disc: null`, sin sol a la vista)
  const { r: size, y: up, color: tone, glow, halo: power = 0.7, pure = true } = look.disc === undefined ? { r: 215, y: 300, color: '#ff5a30', glow: ['255,170,100', '255,120,70', '255,90,60'] } : look.disc ?? {};
  const at = d.clone().multiplyScalar(2000).setY(up ?? 0);
  if (size) {
    const halo = canvasTexture(THREE, 256, 256, (g) => {
      const gr = g.createRadialGradient(128, 128, 20, 128, 128, 128);
      gr.addColorStop(0, `rgba(${glow[0]},0.85)`);
      gr.addColorStop(0.35, `rgba(${glow[1]},0.32)`);
      gr.addColorStop(1, `rgba(${glow[2]},0)`);
      g.fillStyle = gr;
      g.fillRect(0, 0, 256, 256);
    });
    const face = (geo, mat, order) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(at);
      m.lookAt(0, 0, 0);
      m.renderOrder = order;
      root.add(m);
    };
    const common = { fog: false, depthWrite: false, transparent: true };
    face(new THREE.PlaneGeometry(2100, 2100), new THREE.MeshBasicMaterial({ map: halo, blending: THREE.AdditiveBlending, opacity: power, ...common }), -0.9);
    face(new THREE.CircleGeometry(size, 64), new THREE.MeshBasicMaterial({ color: tone, opacity: 0.95, toneMapped: pure, ...common }), -0.8);
  }

  root.add(new THREE.HemisphereLight(...look.hemi));
  const sun = new THREE.DirectionalLight(look.sunColor, look.sun);
  sun.position.set(target[0], target[1], target[2]).addScaledVector(new THREE.Vector3(light[0], 0, light[1]).normalize(), span * 1.5);
  sun.position.y += span * 0.85;
  sun.target.position.set(...target);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(LITE ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span * 0.8, bottom: -span * 0.8, near: 1, far: span * 4 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = span * 0.0012;
  // una luz suave del lado del que mira, para que las fachadas en sombra se lean
  const fill = new THREE.DirectionalLight(...look.fill);
  fill.position.set(-d.x, 0.8, -d.z);
  root.add(sun, sun.target, fill);
}

/**
 * Lomas cubiertas de ceniza que rodean la escena desde la distancia `from`.
 * `valley(x, z)`: distancia a una línea que tiene que quedar baja (un río).
 */
export function ashHills(THREE, root, air, { from = 66, scale = 1, valley = null } = {}) {
  const n = makeNoise3('lu-lomas'), rings = 26, spokes = 150, pos = [], uv = [], idx = [];
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= spokes; i++) {
    const a = ((i % spokes) / spokes) * Math.PI * 2, d = from * Math.pow(12, j / rings), x = Math.cos(a) * d * 1.15, z = Math.sin(a) * d;
    const rise = Math.min(1, (d - from) / (from * 2.6)), bank = valley ? Math.min(1, Math.max(0, valley(x, z)) / 30) : 1;
    const k = fbm(n, x / (60 * scale) + 40, z / (60 * scale) + 40, 2, 4);
    pos.push(x, -0.12 + Math.max(0, k - 0.36) * 78 * scale * rise * bank, z);
    uv.push(x, z);
    if (i < spokes && j < rings) {
      const p = j * (spokes + 1) + i, q = p + spokes + 1;
      idx.push(p, p + 1, q, p + 1, q + 1, q);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, air.dress(new THREE.MeshLambertMaterial({ map: scaled(earth(THREE, 'lu-lomas', '#54444a', '#8b7a76', { layers: 2 }), 40 * scale) }), { ash: 0.45 }));
  m.receiveShadow = true;
  root.add(m);
}

/** Puntos que se dibujan con un programa propio; `px` es el tamaño en pantalla de una unidad a distancia 1. */
export function points(THREE, geo, uniforms, vertex, fragment, before) {
  const mat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uPx: { value: 600 }, ...uniforms }, vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  const size = new THREE.Vector2();
  pts.onBeforeRender = (renderer, scene, camera) => {
    renderer.getDrawingBufferSize(size);
    mat.uniforms.uPx.value = size.y * 0.5 * camera.projectionMatrix.elements[5];
    before?.(camera, mat.uniforms);
  };
  return pts;
}

/**
 * Ceniza que cae por todos lados: una caja de copos que acompaña a la cámara,
 * así siempre hay ceniza cerca y lejos, se mire desde donde se mire.
 */
export function ashfall(THREE, root, { box = [150, 80, 150], count = 13000, size = 0.2, wind = [2.4, -3, 1.2], seed = 'ceniza' } = {}) {
  const r = rng(seed);
  if (LITE) count = Math.round(count * 0.45);
  const pos = new Float32Array(count * 3), rnd = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i++) {
    pos[i] = r();
    rnd[i] = r();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('rnd', new THREE.BufferAttribute(rnd, 3));
  const look = new THREE.Vector3();
  const pts = points(THREE, geo, {
    uBox: { value: new THREE.Vector3(...box) }, uWind: { value: new THREE.Vector3(...wind) }, uCenter: { value: new THREE.Vector3() }, uSize: { value: size },
  }, `
    uniform vec3 uBox, uWind, uCenter; uniform float uT, uSize, uPx;
    attribute vec3 rnd; varying vec3 vR; varying float vA;
    void main() {
      vec3 p = position * uBox + uWind * uT * vec3(0.5 + rnd.x, 0.6 + 0.7 * rnd.y, 0.5 + rnd.z);
      // cada copo se hamaca a su manera
      p.x += sin(uT * (0.7 + rnd.y) + rnd.z * 40.0) * uSize * 3.5;
      p.z += cos(uT * (0.5 + rnd.x) + rnd.y * 40.0) * uSize * 3.5;
      p = mod(p - uCenter + uBox * 0.5, uBox) - uBox * 0.5 + uCenter;
      vec4 mv = viewMatrix * vec4(p, 1.0);
      float d = -mv.z;
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(uSize * (0.45 + rnd.y * rnd.y * 1.3) * uPx / max(d, 0.1), 1.0, 15.0);
      vA = smoothstep(uSize * 6.0, uSize * 26.0, d) * (1.0 - smoothstep(uBox.x * 0.55, uBox.x * 0.95, d)) * step(0.0, p.y);
      vR = rnd;
    }`, `
    uniform float uT; varying vec3 vR; varying float vA;
    void main() {
      float a = uT * (vR.x - 0.5) * 3.0 + vR.z * 6.28;
      vec2 q = gl_PointCoord - 0.5;
      q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
      q.y *= 1.2 + vR.x * 1.4 + 0.5 * sin(uT * 1.7 + vR.y * 30.0); // gira en el aire
      float w = atan(q.y, q.x), edge = 0.36 + 0.07 * sin(w * 3.0 + vR.x * 20.0) + 0.04 * sin(w * 7.0 + vR.y * 20.0);
      float k = 1.0 - smoothstep(edge - 0.1, edge, length(q));
      vec3 c = vR.z < 0.62 ? mix(vec3(0.13, 0.10, 0.10), vec3(0.25, 0.20, 0.19), vR.x) : mix(vec3(0.62, 0.55, 0.52), vec3(0.86, 0.78, 0.73), vR.x);
      float al = 0.85;
      if (vR.y > 0.988) { c = vec3(1.0, 0.45, 0.16); al = 0.6 + 0.4 * sin(uT * 5.0 + vR.x * 30.0); } // alguna brasa
      gl_FragColor = vec4(c, k * vA * al);
      if (gl_FragColor.a < 0.01) discard;
    }`, (camera, u) => {
    camera.getWorldDirection(look);
    u.uCenter.value.copy(camera.position).addScaledVector(look, box[0] * 0.42);
  });
  pts.renderOrder = 5;
  root.add(pts);
  return (t) => (pts.material.uniforms.uT.value = t);
}

/** Humo de chimeneas: `sources` es una lista de [x, y, z, escala]; `tones`, el color al salir y al deshacerse. */
export function smoke(THREE, root, sources, { puffs = 12, seed = 'humo', tones = ['0.19, 0.14, 0.14', '0.56, 0.36, 0.31'] } = {}) {
  const r = rng(seed), n = sources.length * puffs;
  const pos = new Float32Array(n * 3), rnd = new Float32Array(n * 3);
  sources.forEach(([x, y, z, s], i) => {
    for (let k = 0; k < puffs; k++) {
      pos.set([x, y, z], (i * puffs + k) * 3);
      rnd.set([(k + r() * 0.5) / puffs, r(), s], (i * puffs + k) * 3);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('rnd', new THREE.BufferAttribute(rnd, 3));
  const pts = points(THREE, geo, {}, `
    uniform float uT, uPx; attribute vec3 rnd; varying float vL; varying float vS;
    void main() {
      float life = fract(uT * 0.045 + rnd.x), s = rnd.z;
      vec3 p = position + vec3(4.6 * life * life + 0.8 * life, 5.2 * life - 1.6 * life * life, 2.0 * life * life) * s;
      p.x += sin(rnd.y * 30.0 + life * 7.0) * 0.45 * life * s;
      p.z += cos(rnd.y * 50.0 + life * 6.0) * 0.45 * life * s;
      vec4 mv = viewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = min((0.35 + 2.5 * life) * s * uPx / max(-mv.z, 0.1), 110.0);
      vL = life; vS = rnd.y;
    }`, `
    varying float vL; varying float vS;
    void main() {
      float k = 1.0 - smoothstep(0.1, 0.5, length(gl_PointCoord - 0.5));
      vec3 c = mix(vec3(${tones[0]}), vec3(${tones[1]}), vL);
      gl_FragColor = vec4(c, k * smoothstep(0.0, 0.1, vL) * (1.0 - vL) * 0.5);
    }`);
  pts.renderOrder = 4;
  root.add(pts);
  return (t) => (pts.material.uniforms.uT.value = t);
}

/** Vapor de lo que se mueve: `emit` suelta una bocanada y queda flotando donde salió. */
export function steamTrail(THREE, root, tones, n = 90) {
  const pos = new Float32Array(n * 3), born = new Float32Array(n).fill(-100), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('born', new THREE.BufferAttribute(born, 1));
  const pts = points(THREE, geo, {}, `
    uniform float uT, uPx; attribute float born; varying float vL;
    void main() {
      float life = clamp((uT - born) / 5.0, 0.0, 1.0);
      vec4 mv = viewMatrix * vec4(position + vec3(0.5 * life, 0.75 * sqrt(life), 0.2 * life), 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = min((0.14 + 0.62 * life) * uPx / max(-mv.z, 0.1), 90.0);
      vL = life;
    }`, `
    varying float vL;
    void main() {
      float k = 1.0 - smoothstep(0.08, 0.5, length(gl_PointCoord - 0.5));
      gl_FragColor = vec4(mix(vec3(${tones[1]}), vec3(${tones[0]}), 0.25 * (1.0 - vL)), k * (1.0 - vL) * 0.55);
    }`);
  pts.renderOrder = 4;
  root.add(pts);
  let t = 0, i = 0;
  return {
    emit(x, y, z) {
      pos.set([x, y, z], i * 3);
      born[i] = t;
      i = (i + 1) % n;
      geo.attributes.position.needsUpdate = geo.attributes.born.needsUpdate = true;
    },
    update: (dt) => (pts.material.uniforms.uT.value = t += dt),
  };
}
