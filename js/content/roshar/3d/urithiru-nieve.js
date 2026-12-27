/**
 * El invierno de Urithiru. Las montañas de Ur tienen nieve todo el año: acá
 * están los copos que caen, la nieve que se junta en cornisas y terrazas, la
 * que el viento arranca de las cumbres y el resplandor de las gemas.
 *
 * Todo se mueve en la placa de video. Un copo que de lejos mediría menos de
 * un píxel no se achica más: se vuelve transparente, así no titila.
 */
import { LITE } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';
import { points } from '../../scadrial/3d/aire.js';
import { rockReliefs } from './llanuras-roca.js';

const attribute = (THREE, geo, name, list, n) => geo.setAttribute(name, new THREE.Float32BufferAttribute(list, n));

/**
 * Los copos: una caja que acompaña a la cámara, así siempre hay cerca y lejos.
 * @param dry radio alrededor de la torre donde no llega a nevar.
 */
export function snowfall(THREE, root, { count, size = 0.24, wind, color, alpha = 0.9, dry = 0 }) {
  const r = rng('ur-copos'), box = [170, 105, 170], look = new THREE.Vector3(), geo = new THREE.BufferGeometry();
  if (LITE) count = Math.round(count * 0.45);
  attribute(THREE, geo, 'position', Array.from({ length: count * 3 }, r), 3);
  attribute(THREE, geo, 'rnd', Array.from({ length: count * 3 }, r), 3);
  const pts = points(THREE, geo, {
    uBox: { value: new THREE.Vector3(...box) }, uWind: { value: new THREE.Vector3(...wind) }, uCenter: { value: new THREE.Vector3() }, uSize: { value: size },
    uColor: { value: new THREE.Color(color) }, uAlpha: { value: alpha }, uDry: { value: dry },
  }, `
    uniform vec3 uBox, uWind, uCenter; uniform float uT, uSize, uPx, uDry;
    attribute vec3 rnd; varying float vA, vSoft;
    void main() {
      vec3 p = position * uBox + uWind * uT * vec3(0.7 + 0.6 * rnd.x, 0.6 + 0.7 * rnd.y, 0.7 + 0.6 * rnd.z);
      // rachas que llevan a todos juntos, y el vaivén de cada copo
      p.xz += vec2(5.0, 2.4) * sin(uT * 0.23 + position.y * 2.0) + vec2(sin(uT * (0.6 + rnd.y) + rnd.z * 40.0), cos(uT * (0.5 + rnd.x) + rnd.y * 40.0)) * uSize * 3.0;
      p = mod(p - uCenter + uBox * 0.5, uBox) - uBox * 0.5 + uCenter;
      vec4 mv = viewMatrix * vec4(p, 1.0);
      float d = -mv.z, px = uSize * (0.5 + rnd.y * rnd.y * 1.2) * uPx / max(d, 0.1);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(px, 2.2, 13.0);
      vA = min(1.0, px * px / 4.84) * smoothstep(5.0, 18.0, d) * (1.0 - smoothstep(uBox.x * 0.55, uBox.x * 0.9, d)) * smoothstep(-40.0, -14.0, p.y);
      if (uDry > 0.0) vA *= smoothstep(uDry - 3.0, uDry + 5.0, length(p.xz));
      vSoft = smoothstep(9.0, 3.0, gl_PointSize);
    }`, `
    uniform vec3 uColor; uniform float uAlpha; varying float vA, vSoft;
    void main() {
      float k = 1.0 - smoothstep(0.12 + 0.1 * vSoft, 0.5, length(gl_PointCoord - 0.5));
      gl_FragColor = vec4(uColor, k * vA * uAlpha);
      #include <colorspace_fragment>
      if (gl_FragColor.a < 0.01) discard;
    }`, (camera, u) => {
    camera.getWorldDirection(look);
    u.uCenter.value.copy(camera.position).addScaledVector(look, box[0] * 0.42);
  });
  pts.renderOrder = 6;
  root.add(pts);
  return (t) => (pts.material.uniforms.uT.value = t);
}

/** La nieve que el viento levanta de los filos: velos que nacen en cada punto de `crests` y se deshacen a sotavento. */
export function spindrift(THREE, root, crests, { wind, color, alpha = 0.2 }) {
  const r = rng('ur-ventisca'), puffs = LITE ? 8 : 16, pos = [], rnd = [], geo = new THREE.BufferGeometry();
  for (const [x, y, z, s] of crests) for (let k = 0; k < puffs; k++) {
    pos.push(x, y, z);
    rnd.push((k + r() * 0.6) / puffs, r(), s);
  }
  attribute(THREE, geo, 'position', pos, 3);
  attribute(THREE, geo, 'rnd', rnd, 3);
  const pts = points(THREE, geo, { uWind: { value: new THREE.Vector3(wind[0], 0, wind[2]).normalize() }, uColor: { value: new THREE.Color(color) }, uAlpha: { value: alpha } }, `
    uniform float uT, uPx; uniform vec3 uWind; attribute vec3 rnd; varying float vL;
    void main() {
      float life = fract(uT * 0.06 + rnd.x), s = rnd.z;
      vec3 p = position + uWind * (30.0 * s * life - 1.5) + vec3(0.0, (0.6 + 2.2 * sin(life * 3.0) - 6.0 * life * life) * s, 0.0);
      p.y += sin(rnd.y * 30.0 + life * 7.0) * 1.4 * life * s;
      p.z += cos(rnd.y * 50.0 + life * 5.0) * 2.2 * life * s;
      vec4 mv = viewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = min((3.0 + 14.0 * life) * s * uPx / max(-mv.z, 0.1), 190.0);
      vL = life;
    }`, `
    uniform vec3 uColor; uniform float uAlpha; varying float vL;
    void main() {
      float k = 1.0 - smoothstep(0.0, 0.5, length(gl_PointCoord - 0.5));
      gl_FragColor = vec4(uColor, k * smoothstep(0.0, 0.1, vL) * (1.0 - vL) * uAlpha);
      #include <colorspace_fragment>
    }`);
  pts.renderOrder = 4;
  root.add(pts);
  return (t) => (pts.material.uniforms.uT.value = t);
}

/** El halo de las gemas encendidas: `[x, y, z, radio]`. */
export function halos(THREE, root, gems, { color, alpha }) {
  const geo = new THREE.BufferGeometry();
  attribute(THREE, geo, 'position', gems.flatMap((g) => g.slice(0, 3)), 3);
  attribute(THREE, geo, 'rad', gems.map((g) => g[3]), 1);
  const pts = points(THREE, geo, { uColor: { value: new THREE.Color(color) }, uAlpha: { value: alpha } }, `
    uniform float uT, uPx; attribute float rad; varying float vK;
    void main() {
      vec4 mv = viewMatrix * vec4(position, 1.0);
      mv.xyz -= normalize(mv.xyz) * 0.6; // delante de su gema, para que no la corte
      gl_Position = projectionMatrix * mv;
      gl_PointSize = min(2.0 * rad * uPx / max(-mv.z, 0.1), 130.0);
      vK = 0.88 + 0.12 * sin(uT * 1.3 + position.x * 3.0 + position.z);
    }`, `
    uniform vec3 uColor; uniform float uAlpha; varying float vK;
    void main() {
      float k = max(0.0, 1.0 - 2.0 * length(gl_PointCoord - 0.5));
      gl_FragColor = vec4(uColor, k * k * uAlpha * vK);
      #include <colorspace_fragment>
    }`);
  pts.material.blending = THREE.AdditiveBlending;
  pts.renderOrder = 3;
  root.add(pts);
  return (t) => (pts.material.uniforms.uT.value = t);
}

/** Suma a un material la nieve que se junta en lo que mira hacia arriba. `amount`: 0, nada; 1, todo tapado. */
export function frost(THREE, mat, amount) {
  if (!amount) return mat;
  const { top } = rockReliefs(THREE), before = mat.onBeforeCompile, key = Object.hasOwn(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey() : '';
  mat.addEventListener('dispose', () => top.dispose());
  mat.onBeforeCompile = (s, renderer) => {
    before.call(mat, s, renderer);
    s.uniforms.nvTop = { value: top };
    s.uniforms.nvAmount = { value: amount };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 nvPos, nvNor;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 nvAt = vec4(position, 1.0); vec3 nvTo = normal;
        #ifdef USE_INSTANCING
          nvAt = instanceMatrix * nvAt; nvTo = mat3(instanceMatrix) * nvTo;
        #endif
        nvPos = (modelMatrix * nvAt).xyz; nvNor = mat3(modelMatrix) * nvTo;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 nvPos, nvNor; uniform sampler2D nvTop; uniform float nvAmount;')
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
        float nvA = texture2D(nvTop, nvPos.xz / 23.0).b, nvB = texture2D(nvTop, nvPos.zx / 5.7 + 0.3).b;
        float nvK = smoothstep(0.45, 0.85, normalize(nvNor).y) * smoothstep(1.0 - nvAmount, 1.28 - nvAmount, nvA * 0.6 + nvB * 0.4);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.905, 0.965) * (0.9 + 0.18 * nvB), nvK);`);
  };
  mat.customProgramCacheKey = () => `${key}urithiru-escarcha`;
  return mat;
}
