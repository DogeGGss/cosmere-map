/**
 * El aire de Scadrial. En el Imperio Final (LOOK) la ceniza no deja pasar el
 * sol: es un disco rojo y velado, el día parece un anochecer, la bruma se pega
 * al suelo y la ceniza, negra, cae sin parar y se junta sobre los techos.
 * Elendel usa las mismas funciones con otros cielos (`look`).
 *
 * La ceniza y el humo se mueven en la placa de video: aunque sean miles de
 * copos, no le cuestan nada al resto de la página.
 */
import { canvasTexture, skyDome, LITE } from '../../../views/scene3d.js';
import { rng, makeNoise3, fbm } from '../../../art/random.js';
import { earth, scaled } from '../../../art/piezas3d.js';

export const LOOK = {
  // nubes de ceniza: arriba casi negras; hacia el sol, brasa (`ember`)
  clouds: { top: '#16151b', low: '#4a2e2c', ember: '#b03a20', core: '#ee8a46', disc: '#f4532a' },
  fog: '#3d2828',
  haze: '#4b3837',
  ember: '#7d3526',
  ash: '#575356',
  sun: 1.7,
  sunColor: '#ff9468',
  hemi: ['#8d8c9c', '#37302f', 0.95],
  fill: ['#95a0b8', 0.62],
  smoke: ['0.07, 0.055, 0.06', '0.24, 0.14, 0.13'],
  exposure: 1,
};

export const srgb = (THREE, hex) => {
  const c = new THREE.Color(hex).getRGB({}, THREE.SRGBColorSpace);
  return new THREE.Vector3(c.r, c.g, c.b);
};

/**
 * Prepara materiales para este aire. `dress(material, { ash })` les suma la
 * ceniza acumulada en lo que mira hacia arriba y la bruma baja, que tapa los
 * pies de los edificios y deja asomar las torres. `unit` es la escala de la
 * escena (1 = la ciudad). `soft`: de lejos, cuando varios puntos de la textura
 * caen en un solo píxel, la lee más borrosa, así las ventanas y las tejas no chispean.
 */
export function atmosphere(THREE, { unit = 1, height = 1.5, density = 0.62, look = LOOK } = {}) {
  const shared = {
    adTime: { value: 0 },
    adHaze: { value: srgb(THREE, look.haze) },
    adColor: { value: new THREE.Color(look.ash ?? LOOK.ash) },
    adHeight: { value: height * unit },
    adDensity: { value: density },
    adScale: { value: 1 / unit },
    // hacia el sol, lo lejano se pierde en un resplandor de brasa (`toward` lo pone skyAndSun)
    adEmber: { value: srgb(THREE, look.ember ?? look.fog) },
    adToward: { value: new THREE.Vector3(0, 0, 0) },
    adFade: { value: look.clouds ? 1 : 0 }, // la bruma baja se funde en el horizonte: ahí el suelo tiene el color del cielo
  };
  const dress = (mat, { ash = 0.7, soft = false, shift = null } = {}) => {
    const own = { value: ash };
    if (soft) mat.customProgramCacheKey = () => `aire-suave-${shift}`;
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { adAsh: own });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 adPos; varying float adUp, adLit;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec4 adW = vec4(position, 1.0); vec3 adN = normal; adLit = 1.0;
          #ifdef USE_INSTANCING
            // cada casa con más o menos luz adentro, y muchas a oscuras
            adLit = fract(sin(dot(instanceMatrix[3].xz, vec2(12.99, 78.23))) * 437.58);
            adLit = adLit < 0.38 ? 0.0 : 0.55 + 0.6 * adLit;
            adW = instanceMatrix * adW; adN = mat3(instanceMatrix) * adN;
          #endif
          adPos = (modelMatrix * adW).xyz; adUp = normalize(mat3(modelMatrix) * adN).y;`);
      // la textura se corre en cada copia, de a una columna o una fila de las `shift` que tiene: dos casas iguales no muestran las mismas ventanas
      if (shift) s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
          #ifdef USE_INSTANCING
            float adK = fract(sin(dot(instanceMatrix[3].xz, vec2(41.31, 17.73))) * 274.93);
            vec2 adShift = floor(vec2(adK, fract(adK * 31.0)) * vec2(${shift[0]}.0, ${shift[1]}.0)) / vec2(${shift[0]}.0, ${shift[1]}.0);
            vMapUv += adShift;
            vEmissiveMapUv += adShift;
          #endif`);
      if (soft) {
        // apenas: si se pasa, las ventanas de una casa se funden en una sola mancha
        const far = (uv, map, top) => `clamp(log2(max(max(fwidth(${uv}).x * float(textureSize(${map}, 0).x), fwidth(${uv}).y * float(textureSize(${map}, 0).y)), 1.0)) - 1.0, 0.0, ${top})`;
        s.fragmentShader = s.fragmentShader
          .replace('#include <map_fragment>', `#ifdef USE_MAP
            diffuseColor *= texture2D(map, vMapUv, ${far('vMapUv', 'map', '0.7')});
          #endif`)
          .replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
            totalEmissiveRadiance *= texture2D(emissiveMap, vEmissiveMapUv, ${far('vEmissiveMapUv', 'emissiveMap', '0.1')}).rgb * adLit;
          #endif`);
      }
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 adPos; varying float adUp, adLit; uniform float adTime, adFade, adHeight, adDensity, adScale, adAsh; uniform vec3 adHaze, adColor, adEmber, adToward;')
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
              float ember = max(0.0, dot(normalize(adPos.xz - cameraPosition.xz + 1e-4), adToward.xz));
              gl_FragColor.rgb = mix(gl_FragColor.rgb, adEmber, fogFactor * ember * ember * ember * 0.85);
              far *= 1.0 - fogFactor * adFade;
            #endif
            gl_FragColor.rgb = mix(gl_FragColor.rgb, adHaze, clamp(low * adDensity * (0.35 + 0.95 * n) * far, 0.0, 0.92));
          }`);
    };
    return mat;
  };
  return { dress, time: shared.adTime, toward: shared.adToward };
}

/** Manchas que se repiten sin costura, para las nubes: varias capas de ruido, cada una el doble de fina. */
function cloudNoise(THREE, seed, S = 256) {
  const r = rng(seed), sum = new Float32Array(S * S);
  let amp = 0.5, norm = 0;
  for (let n = 4; n <= 64; n *= 2, norm += amp, amp *= 0.52) {
    const v = Float32Array.from({ length: n * n }, r), k = n / S;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const X = Math.floor(x * k), Y = Math.floor(y * k), fx = x * k - X, fy = y * k - Y;
      const u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy), X1 = (X + 1) % n, Y1 = (Y + 1) % n;
      sum[y * S + x] += amp * ((v[Y * n + X] * (1 - u) + v[Y * n + X1] * u) * (1 - w) + (v[Y1 * n + X] * (1 - u) + v[Y1 * n + X1] * u) * w);
    }
  }
  const data = new Uint8Array(S * S * 4);
  sum.forEach((q, i) => data.fill(Math.round((q / norm) * 255), i * 4, i * 4 + 4));
  const t = new THREE.DataTexture(data, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = t.needsUpdate = true;
  return t;
}

/**
 * El cielo tapado del Imperio Final: nubes de ceniza que se arrastran despacio
 * y, detrás, el sol, un disco rojo que apenas las atraviesa.
 */
function ashSky(THREE, { clouds: { top, low, ember, core, disc }, fog, ember: far }, toward, up, time) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: {
      uNoise: { value: cloudNoise(THREE, 'cielo-ceniza') }, uT: time, uSun: { value: new THREE.Vector3(toward.x, up, toward.z).normalize() },
      uTop: { value: srgb(THREE, top) }, uLow: { value: srgb(THREE, low) }, uFog: { value: srgb(THREE, fog) }, uEmber: { value: srgb(THREE, ember) }, uCore: { value: srgb(THREE, core) }, uDisc: { value: srgb(THREE, disc) }, uFar: { value: srgb(THREE, far) },
    },
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D uNoise; uniform float uT; uniform vec3 uSun, uTop, uLow, uFog, uFar, uEmber, uCore, uDisc; varying vec3 vD;
      void main() {
        vec3 d = normalize(vD);
        float e = max(d.y, 0.0);
        vec2 p = d.xz / (e + 0.16); // un techo de nubes que se aplasta hacia el horizonte
        vec2 warp = texture2D(uNoise, p * 0.05 + uT * 0.0004).rg - 0.5;
        float a = texture2D(uNoise, p * vec2(0.085, 0.11) + warp * 0.22 + vec2(uT * 0.0011, uT * 0.0005)).r;
        float b = texture2D(uNoise, p * 0.27 - warp * 0.3 + vec2(uT * 0.002, 0.3)).r;
        float cloud = smoothstep(0.38, 0.62, a * 0.68 + b * 0.32); // 1 = nube cerrada
        float near = max(0.0, dot(normalize(d.xz + 1e-5), normalize(uSun.xz))), round = max(0.0, dot(d, uSun));
        float band = exp(-e * 5.5);                       // la franja encendida, sobre el horizonte
        float glow = pow(near, 2.6) * band * 0.95 + pow(round, 26.0) * 0.55;
        vec3 c = mix(mix(uLow, uTop, smoothstep(0.02, 0.5, e)), uTop * 0.8, cloud * smoothstep(0.02, 0.16, e) * 0.8);
        c += uLow * (1.0 - cloud) * 0.5 * smoothstep(0.04, 0.25, e);   // los huecos, algo más claros
        c = mix(c, uEmber, clamp(glow * (1.1 - cloud * 0.85), 0.0, 1.0));
        c = mix(c, uCore, clamp((pow(round, 90.0) * 0.75 + pow(near, 9.0) * exp(-e * 11.0) * 0.4) * (1.0 - cloud * 0.8), 0.0, 1.0));
        float ring = acos(clamp(dot(d, uSun), -1.0, 1.0));
        c = mix(c, mix(uDisc, uCore, 0.25 * smoothstep(0.085, 0.0, ring)), (1.0 - smoothstep(0.083, 0.087, ring)) * (0.92 - cloud * 0.8));
        // en el horizonte se funde con la bruma del suelo
        vec3 mist = mix(uFog, uFar, pow(near, 3.0) * 0.85);
        c = mix(mist, c, smoothstep(0.0, 0.12, d.y));
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0; // sin escalones en el degradé
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 24), mat);
  m.renderOrder = -1;
  return m;
}

/**
 * El cielo, el sol y las luces. `dir` es hacia dónde se ve el sol, en el plano
 * (x, z); `light`, de dónde viene la luz (algo más de costado, para que las
 * fachadas no queden todas en sombra). `air` hace falta si el cielo es de nubes.
 */
export function skyAndSun(THREE, root, { dir = [0.86, -0.5], light = dir, span = 50, target = [0, 0, 0], look = LOOK, air = null } = {}) {
  const d = new THREE.Vector3(dir[0], 0, dir[1]).normalize();
  if (look.clouds) {
    air.toward.value.copy(d);
    root.add(ashSky(THREE, look, d, 0.125, air.time));
  } else root.add(skyDome(THREE, look.sky, look.fog));
  // el disco y su resplandor (`disc: null`, sin sol a la vista)
  const { r: size, y: up, color: tone, glow, halo: power = 0.7, pure = true } = look.disc ?? {};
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
    // donde no hay loma, queda bien por debajo del llano: así no lo va cortando al ras
    const up = Math.max(0, k - 0.36) * 78 * scale * rise * bank;
    pos.push(x, up - 0.12 - 1.4 * scale * Math.exp(-up / (0.9 * scale)), z);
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
      // los más chicos que dos píxeles se hacen transparentes, no más chicos: si no, titilan
      float px = uSize * (0.45 + rnd.y * rnd.y * 1.3) * uPx / max(d, 0.1);
      gl_PointSize = clamp(px, 2.4, 15.0);
      vA = min(1.0, px * px / 5.76) * smoothstep(uSize * 6.0, uSize * 26.0, d) * (1.0 - smoothstep(uBox.x * 0.55, uBox.x * 0.95, d)) * step(0.0, p.y);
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
      // ceniza negra; alguna, con la luz de costado, se ve gris
      vec3 c = vR.z < 0.66 ? mix(vec3(0.035, 0.03, 0.035), vec3(0.11, 0.09, 0.09), vR.x) : mix(vec3(0.27, 0.22, 0.22), vec3(0.46, 0.38, 0.36), vR.x);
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
export function smoke(THREE, root, sources, { puffs = 12, seed = 'humo', tones = LOOK.smoke } = {}) {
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
