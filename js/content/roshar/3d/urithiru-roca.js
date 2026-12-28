/**
 * La roca de Urithiru: las montañas, la meseta y las columnas de las Puertas.
 * El relieve sale de texturas que guardan hacia dónde se inclina la piedra en
 * cada punto (las mismas de las Llanuras Quebradas): de lejos se promedian
 * solas, así que nada titila cuando se mueve la cámara. Abajo, la piedra se
 * va perdiendo en la niebla hasta tomar el color del mar de nubes.
 */
import { LITE } from '../../../views/scene3d.js';
import { strata } from '../../../art/piezas3d.js';
import { rockReliefs } from './llanuras-roca.js';

/** Alturas entre las que la roca se pierde en las nubes. */
const MIST = [-40, -16];

/**
 * @param scale cuánto miden las capas: 1, una montaña; 0.35, una columna.
 * @param bands cuánto se notan las vetas de color, y `layer` cada cuánto se repiten.
 * @param relief cuánto sobresalen las capas.
 * @param snow altura desde la que se junta nieve (o null).
 * @param mist color del mar de nubes.
 * @param cover color de lo que se junta en las cornisas, si no es nieve: musgo, pasto.
 * @param dry el otro tono de `cover`, donde está más seco: la cubierta queda rala, a manchas.
 * @param peak desde qué altura `cover` se va perdiendo y empieza la nieve: pasto abajo y nieve arriba en la misma roca.
 * @param warp cuánto se corre el dibujo de una zona a otra, para que no se note que se repite; en piedras chicas, menos.
 * @param reach hasta dónde se ve lo chico: 1, una montaña; en una ciudad, menos.
 * @param beds las capas no son horizontales: las trae cada malla en su `uv` (v cruza las capas; u, de a diez, elige el tono).
 */
export function towerRock(THREE, seed, { dark, light, tones, bands, layer, scale = 1, relief = 1, snow = null, mist, cover = null, beds = false, warp = 26, reach = 1, hold = null, dry = null, peak = null }) {
  const mat = new THREE.MeshLambertMaterial();
  const { top, wall } = rockReliefs(THREE), veins = strata(THREE, `${seed}-vetas`, tones);
  mat.addEventListener('dispose', () => [top, wall, veins].forEach((t) => t.dispose()));
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      rkTop: { value: top }, rkWall: { value: wall }, rkVeins: { value: veins }, rkDark: { value: new THREE.Color(dark) }, rkLight: { value: new THREE.Color(light) },
      rkBands: { value: bands }, rkLayer: { value: layer }, rkScale: { value: scale }, rkRelief: { value: relief }, rkWarp: { value: warp }, rkReach: { value: reach }, rkSnow: { value: snow ?? 1e6 }, rkMist: { value: new THREE.Color(mist) },
      ...(dry ? { rkDry: { value: new THREE.Color(dry) } } : {}),
      rkCover: { value: cover ? new THREE.Color(cover) : new THREE.Color(0.86, 0.905, 0.965) },
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 rkPos, rkNor; varying vec2 rkBed;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        mat4 rkM = modelMatrix;
        #ifdef USE_INSTANCING
          rkM = modelMatrix * instanceMatrix;
        #endif
        rkPos = (rkM * vec4(position, 1.0)).xyz; rkNor = mat3(rkM) * normal; rkBed = uv;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 rkPos, rkNor; varying vec2 rkBed;
        ${dry ? 'uniform vec3 rkDry;' : ''}
        uniform sampler2D rkTop, rkWall, rkVeins; uniform vec3 rkDark, rkLight, rkMist, rkCover; uniform float rkBands, rkLayer, rkScale, rkSnow, rkRelief, rkWarp, rkReach;
        vec4 rkRead(sampler2D t, vec2 p, vec2 x, vec2 y, float s) { return textureGrad(t, p / s, x / s, y / s) - 0.5; }`)
      .replace('#include <color_fragment>', `
        vec3 rkN = normalize(rkNor), rkW = pow(abs(rkN), vec3(5.0)); rkW /= rkW.x + rkW.y + rkW.z;
        float rkSide = max(0.0001, rkW.x + rkW.z), rkA = smoothstep(0.15, 0.85, rkW.x / rkSide), rkFar = length(vViewPosition) / rkReach;
        // las pendientes de pantalla se sacan antes: cada punto lee sólo las texturas que le tocan
        // y de lejos se leen un poco borrosas, así no chispean
        vec3 rkX = dFdx(rkPos), rkY = dFdy(rkPos);
        ${reach === 1 ? '' : 'rkX *= 1.0 + smoothstep(50.0, 180.0, rkFar); rkY *= 1.0 + smoothstep(50.0, 180.0, rkFar);'}
        vec4 mancha = texture2D(rkTop, rkPos.zx / 210.0 + 0.31, 4.0) - 0.5, gA = vec4(0.0), gB = gA, pA = gA, pB = gA, pC = gA;
        if (rkN.y > 0.3) {
          gA = rkRead(rkTop, rkPos.xz, rkX.xz, rkY.xz, 31.0 * rkScale);
          gB = rkRead(rkTop, rkPos.zx, rkX.zx, rkY.zx, 8.3 * rkScale); gB.xy = gB.yx;
        }
        if (rkN.y < 0.94) {
          vec2 off = mancha.ba * rkWarp;
          if (rkA < 1.0) {
            float k = 1.0 - rkA;
            pA += rkRead(rkWall, rkPos.xy + off, rkX.xy, rkY.xy, 94.0 * rkScale) * k;
            pB += rkRead(rkWall, rkPos.xy + off * 0.4, rkX.xy, rkY.xy, 29.0 * rkScale) * k;
            ${LITE ? '' : 'pC += rkRead(rkWall, rkPos.xy, rkX.xy, rkY.xy, 6.7 * rkScale) * k;'}
          }
          if (rkA > 0.0) {
            pA += rkRead(rkWall, rkPos.zy + off + 9.0, rkX.zy, rkY.zy, 94.0 * rkScale) * rkA;
            pB += rkRead(rkWall, rkPos.zy + off * 0.4 + 3.0, rkX.zy, rkY.zy, 29.0 * rkScale) * rkA;
            ${LITE ? '' : 'pC += rkRead(rkWall, rkPos.zy + 1.0, rkX.zy, rkY.zy, 6.7 * rkScale) * rkA;'}
          }
        }
        // de lejos se apaga primero lo chico y después lo mediano
        float rkNear = 1.0 - smoothstep(70.0, 230.0, rkFar), rkMid = 1.0 - 0.7 * smoothstep(130.0, 480.0, rkFar);
        pB *= rkMid;
        vec2 sW = pA.xy * 1.25 + pB.xy * 0.95 + pC.xy * 0.6 * rkNear, sT = gA.xy * 0.5 + gB.xy * 0.4 * rkNear;
        vec3 rkSlope = vec3(sT.x, 0.0, sT.y) * rkW.y + vec3(sW.x * (1.0 - rkA), sW.y, sW.x * rkA) * rkSide;
        rkSlope *= rkRelief;
        vec3 rkTilt = normalize(rkN - (rkSlope - rkN * dot(rkN, rkSlope)));

        float hueco = 0.62 + pA.a * 0.55 + pB.a * 0.6 + (pC.a * 0.5 + gB.a * 0.5) * rkNear + gA.a * 0.6;
        float tono = clamp(0.46 + pA.b * 0.5 + pB.b * 0.42 + mancha.b * 0.5 + (gA.b * 0.7 + gB.b * 0.3) * rkW.y, 0.0, 1.0);
        vec3 rock = mix(rkDark, rkLight, tono);
        // en las paredes las vetas van a lo largo; arriba dibujan ondas anchas, pulidas por las tormentas
        vec2 vetaP = mix(vec2((rkPos.x * 0.8 + rkPos.z) / (rkLayer * 3.0), rkPos.y / rkLayer + mancha.b * 0.3), vec2(rkPos.x / (rkLayer * 2.4), (rkPos.z + mancha.a * 30.0) / (rkLayer * 0.8) + gA.b * 0.22), step(0.7, rkN.y));
        ${beds ? `vetaP = vec2(rkBed.x, rkBed.y + mancha.b * 0.1 + pB.b * 0.035);
        float rkTone = floor(rkBed.x / 10.0 + 0.5);` : ''}
        vec3 vein = texture2D(rkVeins, vetaP${beds ? ', 1.3 * smoothstep(40.0, 160.0, rkFar)' : ''}).rgb;
        ${beds ? 'vein *= mix(vec3(1.06, 0.93, 0.86), vec3(0.99, 1.02, 1.02), fract(rkTone * 0.37)) * (0.9 + 0.2 * fract(rkTone * 0.61));' : ''}
        rock = mix(rock, vein * (0.7 + tono * 0.55), rkBands * (1.0 - 0.35 * rkW.y)) * clamp(0.42 + hueco, 0.45, 1.2);
        // la nieve se apoya en las cornisas y en lo que no es tan empinado
        float snowy = smoothstep(rkSnow - 14.0, rkSnow + 26.0, rkPos.y + mancha.b * 46.0 + (gA.b * 46.0 + gB.b * 16.0) * rkW.y) * smoothstep(${hold ? hold.map((v) => v.toFixed(2)).join(', ') : '0.27, 0.56'}, rkTilt.y * 0.42 + rkN.y * 0.58 + mancha.b * 0.6 + gA.b * 0.25);
        ${dry ? `snowy *= 0.3 + 0.62 * smoothstep(-0.16, 0.2, gA.b * 0.9 + gB.b * 0.8 + mancha.b * 0.9 + (rkN.y - 0.84));
        vec3 rkTurf = mix(rkCover, rkDry, smoothstep(-0.2, 0.24, gB.b * 0.8 + mancha.a * 0.9 + gA.a * 0.5)) * (0.9 + gA.a * 0.9 + gB.a * 0.9);` : 'vec3 rkTurf = rkCover * (1.0 + pB.a * 0.25 + gA.a * 0.3);'}
        ${peak ? `float rkHigh = rkPos.y + mancha.b * 46.0 + (gA.b * 46.0 + gB.b * 16.0) * rkW.y;
        snowy *= 1.0 - smoothstep(${(peak * 0.42).toFixed(1)}, ${(peak * 0.85).toFixed(1)}, rkHigh);
        float rkWhite = smoothstep(${(peak - 14).toFixed(1)}, ${(peak + 26).toFixed(1)}, rkHigh) * smoothstep(0.27, 0.56, rkTilt.y * 0.42 + rkN.y * 0.58 + mancha.b * 0.6 + gA.b * 0.25);
        rkTurf = mix(rkTurf, vec3(0.86, 0.905, 0.965), rkWhite / max(0.001, rkWhite + snowy)); snowy = max(snowy, rkWhite);` : ''}
        diffuseColor.rgb = mix(rock, rkTurf, snowy);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize((viewMatrix * vec4(normalize(mix(rkTilt, rkN, snowy * 0.55)), 0.0)).xyz);`)
      .replace('#include <tonemapping_fragment>', `
        gl_FragColor.rgb = mix(rkMist, gl_FragColor.rgb, smoothstep(${MIST[0].toFixed(1)}, ${MIST[1].toFixed(1)}, rkPos.y + mancha.b * 22.0 - 2.0));
        #include <tonemapping_fragment>`);
  };
  mat.customProgramCacheKey = () => `urithiru-roca${beds ? '-capas' : ''}${reach === 1 ? '' : '-chica'}${hold ? `-${hold.join('-')}` : ''}${dry ? '-pasto' : ''}${peak ? `-${peak}` : ''}`;
  return mat;
}
