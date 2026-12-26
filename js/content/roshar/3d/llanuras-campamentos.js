/**
 * Los diez campamentos de guerra. Cada cráter tiene su trazado: una calle de
 * portón a portón, el salón del alto príncipe, un patio de armas, cuarteles
 * moldeados, establos, fogones y carpas. Todo ocupa lugar en una grilla, así
 * que nada se encima y siempre queda por dónde pasar.
 *
 * En cada campamento, `u` va de Narak hacia afuera y `v` cruza la calle.
 */
import { canvasTexture, LITE } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';
import { ngon, oct } from '../../../art/piezas3d.js';
import { Kit, hearth, weaponRack, stores, tentPiece } from './llanuras-avios.js';

const { sin, cos, PI, hypot, floor, min, max, abs, atan2 } = Math;
const TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

/** Cómo es cada uno. Del libro: el orden de Kholin, las cuadrillas de puentes de Sadeas, los arqueros de Roion y el campamento de Sebarial, que parece una ciudad. */
const PLANS = {
  Vamah: { loose: true }, Ruthar: { market: 4 }, Sadeas: { lumber: true, tents: 1 }, Kholin: { stables: 2 }, Aladar: {},
  Roion: { loose: true, archers: true }, Thanadal: { loose: true, stables: 2 }, Hatham: { market: 3 }, Bethab: { loose: true }, Sebarial: { market: 8, city: true },
};

/* ---------- el material ---------- */

/** Piedra moldeada: lisa, sin juntas, con chorreaduras de crem, polvo al pie y el lomo gastado por las tormentas. */
export function castStone(THREE, grain, { dark = '#83705a', light = '#d9c5a0' } = {}) {
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { cGrain: { value: grain }, cDark: { value: new THREE.Color(dark) }, cLight: { value: new THREE.Color(light) } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 cPos, cNor; varying float cUp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 cAt = vec4(position, 1.0); vec3 cTo = normal;
        #ifdef USE_INSTANCING
          cAt = instanceMatrix * cAt; cTo = mat3(instanceMatrix) * cTo;
        #endif
        cPos = (modelMatrix * cAt).xyz; cNor = mat3(modelMatrix) * cTo; cUp = position.y;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 cPos, cNor; varying float cUp; uniform sampler2D cGrain; uniform vec3 cDark, cLight;
        float cTri(vec3 p, vec3 w) { return pow(texture2D(cGrain, p.zy).r * w.x + texture2D(cGrain, p.xz).r * w.y + texture2D(cGrain, p.xy).r * w.z, 0.4545); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 cN = normalize(cNor), cW = pow(abs(cN), vec3(3.0)); cW /= cW.x + cW.y + cW.z;
        float cA = cTri(cPos / 3.1, cW), cB = cTri(cPos / 0.8, cW), cWall = 1.0 - smoothstep(0.3, 0.75, abs(cN.y));
        float cSide = cW.x / max(0.001, cW.x + cW.z), cRun = pow(mix(texture2D(cGrain, vec2(cPos.x * 0.55, cUp * 0.05)).r, texture2D(cGrain, vec2(cPos.z * 0.55, cUp * 0.05)).r, cSide), 0.4545);
        vec3 cCol = mix(cDark, cLight, clamp(0.5 + (cA - 0.5) * 0.55 + (cB - 0.5) * 0.24, 0.0, 1.0));
        cCol = mix(cCol, cLight * 1.12, smoothstep(0.45, 0.95, cN.y) * 0.5);
        cCol = mix(cCol, cLight * 1.08, cWall * smoothstep(0.52, 0.72, cRun) * 0.5) * (1.0 - cWall * smoothstep(0.52, 0.36, cRun) * 0.22);
        diffuseColor.rgb *= cCol * mix(0.62, 1.0, smoothstep(-0.02, 0.24, cUp + (cB - 0.5) * 0.1));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float hgt = (cA * 0.018 + cB * 0.005) * (1.0 - smoothstep(25.0, 80.0, length(vViewPosition)));
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2));
        }`);
  };
  mat.customProgramCacheKey = () => 'llanuras-moldeado';
  return mat;
}

/* ---------- las piezas ---------- */

/** Cuartel hecho por moldeado de almas: una sola pieza de piedra, de lomo curvo, con contrafuertes. El toldo de la puerta lleva el color de la casa. */
export function barrackPiece(THREE, Pieza) {
  const p = new Pieza(), M = LITE ? 14 : 22;
  // el cuerpo: anillos de esquinas redondeadas que se van cerrando hacia el lomo, con las normales compartidas
  const rows = [[0.79, 0.5, 0], [0.76, 0.475, 0.2], [0.745, 0.455, 0.36], [0.72, 0.4, 0.47], [0.67, 0.3, 0.57], [0.6, 0.17, 0.635], [0.52, 0, 0.66]];
  const pos = [], idx = [], round = (q, k) => Math.sign(q) * abs(q) ** k;
  for (const [a, b, y] of rows) for (let i = 0; i < M; i++) {
    const t = ((i + 0.5) / M) * TAU;
    pos.push(round(cos(t), 0.42) * a, y, round(sin(t), 0.42) * b);
  }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < M; i++) {
    const q = j * M + i, w = j * M + ((i + 1) % M);
    idx.push(q, q + M, w, w, q + M, w + M);
  }
  const body = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.setIndex(idx);
  body.computeVertexNormals();
  p.add('moldeado', body);
  for (const s of [-1, 1]) {
    for (const x of [-0.52, 0, 0.52]) p.loft('moldeado', [[-0.05, -0.09], [-0.05, 0.09], [0.05, 0.09], [0.05, -0.09]], 0, [[-0.035, -0.03], [-0.035, 0.03], [0.035, 0.03], [0.035, -0.03]], 0.42, x, s * 0.47);
    // ventanitas con postigos, entre los contrafuertes
    for (const x of [-0.26, 0.26]) p.box('hueco', 0.13, 0.12, 0.02, x, 0.18, s * 0.475).box('madera', 0.06, 0.14, 0.015, x - 0.1, 0.17, s * 0.487).box('madera', 0.06, 0.14, 0.015, x + 0.1, 0.17, s * 0.487);
    // la puerta, con su marco y un escalón
    p.box('moldeado', 0.09, 0.47, 0.34, s * 0.77, 0, 0).box('madera', 0.02, 0.4, 0.21, s * 0.82, 0.02, 0).box('moldeado', 0.16, 0.04, 0.36, s * 0.88, 0, 0);
    p.add('tela', new THREE.PlaneGeometry(0.4, 0.2).rotateX(-PI / 2 + 0.5).rotateY((s * PI) / 2).translate(s * 0.9, 0.5, 0));
    for (const z of [-0.18, 0.18]) p.box('madera', 0.018, 0.45, 0.018, s * 0.98, 0, z);
  }
  // la chimenea del brasero
  p.loft('moldeado', ngon(0.06, 6), 0.58, ngon(0.05, 6), 0.8, 0.34, 0, { capMat: 'hueco' });
  return p;
}

const kit = (THREE, Pieza, fn) => {
  const k = new Kit(THREE, Pieza);
  fn(k);
  return k.p;
};
const tri = (k, sample, pts) => k.put(sample, new k.THREE.BufferGeometry().setAttribute('position', new k.THREE.Float32BufferAttribute(pts.flat(), 3)));
/** Un cuarto de tela con sus cuatro puntas. */
const quad = (k, sample, a, b, c, d) => tri(k, sample, [a, b, c, a, c, d]);

/** Pabellón de oficial: redondo, a gajos del color de la casa, con faldón y banderín. */
const pavilion = (THREE, Pieza) => kit(THREE, Pieza, (k) => {
  const N = 12, at = (i, rad, y) => [cos((i / N) * TAU) * rad, y, sin((i / N) * TAU) * rad];
  for (let i = 0; i < N; i++) {
    const cloth = i % 2 ? 'hueso' : 'tela', open = i === 0 || i === N - 1;
    if (!open) quad(k, cloth, at(i, 0.62, 0), at(i, 0.58, 0.46), at(i + 1, 0.58, 0.46), at(i + 1, 0.62, 0));
    quad(k, cloth, at(i, 0.68, 0.43), at(i, 0.34, 0.72), at(i + 1, 0.34, 0.72), at(i + 1, 0.68, 0.43));
    quad(k, cloth, at(i, 0.34, 0.72), at(i, 0.03, 1.14), at(i + 1, 0.03, 1.14), at(i + 1, 0.34, 0.72));
    tri(k, cloth, [at(i, 0.68, 0.43), at(i + 1, 0.68, 0.43), at(i + 0.5, 0.69, 0.33)]);
  }
  k.put('brasa', new THREE.CylinderGeometry(0.5, 0.5, 0.44, 8, 1, true).translate(0, 0.22, 0));
  k.rod('madera', [0, 1.08, 0], [0, 1.44, 0], 0.014, 0.01, 3);
  tri(k, 'tela', [[0, 1.42, 0], [0, 1.27, 0], [0.3, 1.33, 0.05]]);
});

/** Caballo ensillado, mirando hacia +x. */
const horse = (THREE, Pieza) => kit(THREE, Pieza, (k) => {
  k.put('cuero', new THREE.CapsuleGeometry(0.105, 0.26, 2, 7).rotateZ(PI / 2).scale(1, 1.08, 0.92).translate(0, 0.4, 0));
  for (const [x, z] of [[0.17, 0.06], [0.17, -0.06], [-0.18, 0.06], [-0.18, -0.06]]) k.rod('cuero', [x, 0.36, z], [x + 0.01, 0.16, z], 0.04, 0.02, 4).rod('pelo', [x + 0.01, 0.17, z], [x, 0, z], 0.02, 0.024, 4);
  k.rod('cuero', [0.18, 0.43, 0], [0.33, 0.66, 0], 0.078, 0.045, 5).rod('cuero', [0.29, 0.69, 0], [0.47, 0.57, 0], 0.05, 0.03, 5);
  for (const s of [-1, 1]) k.put('cuero', new THREE.ConeGeometry(0.016, 0.06, 3).translate(0.3, 0.74, s * 0.025));
  quad(k, 'pelo', [0.13, 0.52, 0], [0.27, 0.74, 0], [0.32, 0.71, 0], [0.22, 0.5, 0]);
  k.rod('pelo', [-0.24, 0.45, 0], [-0.33, 0.2, 0], 0.03, 0.012, 4);
  k.put('tela', new THREE.CylinderGeometry(0.122, 0.122, 0.2, 7, 1, true, -PI * 0.62, PI * 1.24).rotateY(PI / 2).rotateZ(PI / 2).rotateX(PI / 2).translate(0, 0.405, 0));
  k.blob('ocre', 0.07, 0, 0.53, 0, 1.1, 0.4, 0.8);
});

/** Establo: un cobertizo abierto con pesebres, paja y techo de tablas. */
const stable = (THREE, Pieza) => kit(THREE, Pieza, (k) => {
  for (const x of [-0.85, -0.28, 0.28, 0.85]) {
    k.rod('madera', [x, 0, 0.36], [x, 0.78, 0.36], 0.026, 0.022).rod('madera', [x, 0, -0.42], [x, 0.98, -0.42], 0.026, 0.022);
    if (abs(x) < 0.5) k.box('madera', 0.03, 0.34, 0.72, x, 0.04, -0.04);
  }
  k.box('madera', 1.76, 0.9, 0.03, 0, 0, -0.44).box('madera', 1.7, 0.03, 0.03, 0, 0.76, 0.36);
  for (let i = 0; i < 9; i++) quad(k, i % 3 ? 'madera' : 'cuero', [-0.98 + i * 0.218, 0.75, 0.52], [-0.98 + i * 0.218, 1.0, -0.52], [-0.77 + i * 0.218, 1.0, -0.52], [-0.77 + i * 0.218, 0.75, 0.52]);
  for (const x of [-0.56, 0, 0.56]) k.box('madera', 0.42, 0.14, 0.14, x, 0.12, -0.34).blob('ocre', 0.12, x, 0.26, -0.33, 1.4, 0.5, 0.6);
  k.blob('ocre', 0.16, 0.72, 0.06, 0.5, 1.2, 0.6, 1).blob('ocre', 0.12, 0.9, 0.05, 0.34, 1, 0.6, 1);
});

/** Puesto de mercado: toldo rayado, mostrador y mercadería. */
const stall = (THREE, Pieza) => kit(THREE, Pieza, (k) => {
  const r = rng('puesto');
  for (const x of [-0.42, 0.42]) k.rod('madera', [x, 0, 0.24], [x, 0.6, 0.24], 0.016, 0.014, 3).rod('madera', [x, 0, -0.24], [x, 0.76, -0.24], 0.016, 0.014, 3);
  for (let i = 0; i < 7; i++) {
    const x0 = -0.49 + i * 0.14, x1 = x0 + 0.14, c = i % 2 ? 'hueso' : 'tela';
    quad(k, c, [x0, 0.58, 0.34], [x0, 0.79, -0.28], [x1, 0.79, -0.28], [x1, 0.58, 0.34]);
    tri(k, c, [[x0, 0.58, 0.34], [x1, 0.58, 0.34], [(x0 + x1) / 2, 0.49, 0.35]]);
  }
  k.box('madera', 0.86, 0.03, 0.2, 0, 0.24, 0.12).box('cuero', 0.84, 0.24, 0.02, 0, 0, 0.21);
  for (let i = 0; i < 7; i++) k.blob(['ocre', 'hoja', 'oxido', 'barro'][i % 4], 0.032 + r() * 0.02, -0.36 + i * 0.12, 0.3, 0.12 + (r() - 0.5) * 0.08);
  k.pot('barro', [[0.05, 0], [0.09, 0.08], [0.05, 0.2], [0.065, 0.22]], -0.32, 0, -0.18).box('madera', 0.2, 0.16, 0.18, 0.26, 0, -0.16);
});

/** Lo del patio de armas: cerco de postes y sogas, muñecos de práctica y un armero. Con arqueros, blancos en vez de muñecos. */
const yard = (THREE, Pieza, archers) => kit(THREE, Pieza, (k) => {
  const W = 1.68, D = 1.0, posts = [];
  for (let i = 0; i <= 6; i++) posts.push([-W + (i / 6) * W * 2, -D]);
  for (let i = 1; i <= 3; i++) posts.push([W, -D + (i / 4) * D * 2]);
  for (let i = 0; i <= 6; i++) posts.push([W - (i / 6) * W * 2, D]);
  for (let i = 1; i <= 3; i++) posts.push([-W, D - (i / 4) * D * 2]);
  posts.forEach(([x, z], i) => {
    k.rod('madera', [x, 0, z], [x, 0.3, z], 0.022, 0.018);
    const [a, b] = posts[(i + 1) % posts.length];
    if (i !== 2 && i !== 3) k.rod('ocre', [x, 0.26, z], [(x + a) / 2, 0.21, (z + b) / 2], 0.008, 0.008, 3).rod('ocre', [(x + a) / 2, 0.21, (z + b) / 2], [a, 0.26, b], 0.008, 0.008, 3);
  });
  for (let i = 0; i < 4; i++) {
    const x = -1.2 + i * 0.5, z = 0.72;
    if (archers) {
      k.rod('madera', [x - 0.1, 0, z + 0.1], [x, 0.5, z], 0.014, 0.012, 3).rod('madera', [x + 0.1, 0, z + 0.1], [x, 0.5, z], 0.014, 0.012, 3);
      [['hueso', 0.17], ['tela', 0.115], ['hueso', 0.055]].forEach(([c, rad], j) => k.put(c, new THREE.CircleGeometry(rad, 10).rotateX(0.12).rotateY(PI).translate(x, 0.32, z - 0.03 - j * 0.006)));
    } else {
      k.rod('madera', [x, 0, z], [x, 0.5, z], 0.018, 0.014).rod('madera', [x - 0.16, 0.33, z], [x + 0.16, 0.33, z], 0.012, 0.012, 3);
      k.pot('ocre', [[0.05, 0], [0.085, 0.08], [0.07, 0.2], [0.01, 0.24]], x, 0.17, z, 6).blob('ocre', 0.05, x, 0.46, z);
    }
  }
});

/** Carpintería de puentes: tablones apilados, caballetes, y puentes de carga esperando a su cuadrilla. */
const lumber = (THREE, Pieza) => kit(THREE, Pieza, (k) => {
  const r = rng('tablones');
  const bridge = (y, z, lean = 0) => {
    for (let i = 0; i < 14; i++) k.box(i % 5 ? 'madera' : 'cuero', 0.14, 0.03, 0.62, -0.98 + i * 0.15, y, z);
    for (const s of [-1, 1]) k.box('madera', 2.12, 0.07, 0.05, 0, y + 0.03, z + s * 0.29);
  };
  bridge(0.24, 0.62);
  bridge(0.36, 0.62);
  for (const x of [-0.7, 0.7]) k.box('madera', 0.08, 0.24, 0.6, x, 0, 0.62);
  bridge(0.24, -0.32);
  for (const x of [-0.7, 0.7]) for (const s of [-1, 1]) k.rod('madera', [x - 0.1, 0, -0.32 + s * 0.22], [x, 0.25, -0.32 + s * 0.2], 0.018, 0.018, 3).rod('madera', [x + 0.1, 0, -0.32 + s * 0.22], [x, 0.25, -0.32 + s * 0.2], 0.018, 0.018, 3);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) k.rod(i % 2 ? 'cuero' : 'madera', [-0.95, 0.07 + j * 0.115, -1.0 + (i + j / 2) * 0.13], [0.25 + r() * 0.1, 0.07 + j * 0.115, -1.0 + (i + j / 2) * 0.13], 0.066, 0.066, 6);
  for (let j = 0; j < 5; j++) k.box(j % 2 ? 'madera' : 'ocre', 0.5 + r() * 0.1, 0.035, 0.34, 0.78, j * 0.038, -0.86, (r() - 0.5) * 0.12);
});

/** Torre de guardia de madera, con techo de tela. */
const tower = (THREE, Pieza) => kit(THREE, Pieza, (k) => {
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.rod('madera', [x * 0.34, -0.1, z * 0.34], [x * 0.25, 2.3, z * 0.25], 0.036, 0.026);
  for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
    k.rod('madera', [a[0] * 0.33, 0.15, a[1] * 0.33], [b[0] * 0.28, 1.4, b[1] * 0.28], 0.016, 0.016, 3);
    k.rod('madera', [a[0] * 0.27, 1.82, a[1] * 0.27], [b[0] * 0.27, 1.82, b[1] * 0.27], 0.016, 0.016, 3);
    tri(k, 'tela', [[a[0] * 0.36, 2.2, a[1] * 0.36], [b[0] * 0.36, 2.2, b[1] * 0.36], [0, 2.62, 0]]);
  }
  k.box('madera', 0.72, 0.05, 0.72, 0, 1.5, 0);
  for (const s of [-1, 1]) k.rod('madera', [0.5, 0, s * 0.08], [0.32, 1.55, s * 0.08], 0.014, 0.014, 3);
  for (let i = 1; i < 9; i++) k.rod('madera', [0.5 - i * 0.02, i * 0.17, -0.08], [0.5 - i * 0.02, i * 0.17, 0.08], 0.009, 0.009, 3);
});

/** Chull: caparazón como un peñasco, seis patas, pinzas chicas y ojos en tallos. Mira hacia +x. */
const chull = (THREE, Pieza) => kit(THREE, Pieza, (k) => {
  k.pot('piedra', [[0.36, 0], [0.4, 0.07], [0.35, 0.2], [0.22, 0.31], [0.08, 0.36], [0, 0.365]], 0, 0.2, 0, 9).pot('concha', [[0.2, 0], [0.34, 0.03], [0.39, 0.09]], 0, 0.13, 0, 9);
  for (let i = 0; i < 6; i++) k.blob('piedra', 0.08, cos(i * 2.4) * 0.2, 0.45 + (i % 2) * 0.03, sin(i * 2.4) * 0.2, 1.2, 0.7, 1);
  for (const s of [-1, 1]) {
    for (const x of [-0.24, 0, 0.22]) k.rod('concha', [x, 0.2, s * 0.24], [x + 0.03, 0.24, s * 0.44], 0.05, 0.04).rod('concha', [x + 0.03, 0.24, s * 0.44], [x + 0.05, 0, s * 0.48], 0.04, 0.018);
    k.rod('concha', [0.3, 0.2, s * 0.12], [0.5, 0.16, s * 0.2], 0.045, 0.03).blob('concha', 0.06, 0.54, 0.15, s * 0.19, 1.5, 0.7, 0.9);
    k.rod('concha', [0.44, 0.28, s * 0.05], [0.5, 0.4, s * 0.07], 0.014, 0.01, 3).blob('negra', 0.022, 0.5, 0.41, s * 0.07);
  }
  k.blob('concha', 0.12, 0.4, 0.23, 0, 1.2, 0.8, 1);
});

/** Carreta cargada; la vara va hacia +x. */
const cart = (THREE, Pieza) => kit(THREE, Pieza, (k) => {
  k.box('madera', 0.8, 0.05, 0.46, 0, 0.24, 0);
  for (const s of [-1, 1]) {
    k.box('madera', 0.8, 0.14, 0.025, 0, 0.28, s * 0.22);
    k.rod('madera', [0.38, 0.27, s * 0.12], [0.78, 0.3, s * 0.12], 0.018, 0.014, 3);
    for (const x of [-0.24, 0.24]) k.put('madera', new THREE.TorusGeometry(0.145, 0.02, 4, 10).translate(x, 0.16, s * 0.27)).box('cuero', 0.27, 0.025, 0.02, x, 0.148, s * 0.27).box('cuero', 0.025, 0.27, 0.02, x, 0.025, s * 0.27);
  }
  k.cloth('tela', [[-0.38, 0.43, -0.2], [0.2, 0.43, -0.2], [0.2, 0.43, 0.2], [-0.38, 0.43, 0.2]], -0.16, { n: 5, fold: 0.01 });
  k.blob('ocre', 0.09, 0.29, 0.35, -0.08).blob('cuero', 0.09, 0.28, 0.35, 0.1);
});

/** Farol de esferas: el poste; la luz va aparte, en `cristal`. */
const lampPost = (THREE, Pieza) => {
  const p = kit(THREE, Pieza, (k) => {
    k.rod('madera', [0, 0, 0], [0, 0.78, 0], 0.02, 0.014).rod('madera', [0, 0.76, 0], [0.13, 0.8, 0], 0.01, 0.008, 3).rod('acero', [0.12, 0.8, 0], [0.12, 0.73, 0], 0.004, 0.004, 3);
    k.put('acero', new THREE.ConeGeometry(0.045, 0.03, 5).translate(0.12, 0.735, 0));
  });
  return p.add('cristal', new THREE.OctahedronGeometry(0.036).scale(1, 1.3, 1).translate(0.12, 0.68, 0));
};

/** Aljibe donde se junta el agua de las tormentas. */
const cistern = (Pieza) => {
  const p = new Pieza();
  p.rim('moldeado', ngon(0.5, 14), ngon(0.4, 14), 0, 0.22).prism('agua', ngon(0.42, 14), 0.02, 0.13);
  for (const s of [-1, 1]) p.box('madera', 0.035, 0.62, 0.035, 0, 0, s * 0.45);
  return p.box('madera', 0.035, 0.035, 1, 0, 0.6, 0).box('madera', 0.012, 0.2, 0.012, 0, 0.4, 0).lathe('madera', [[0.05, 0], [0.065, 0.1]], 0, 0.3, 0, 7);
};

/** Portón: dos pilones moldeados, un travesaño y el paño de la casa colgando. */
const gateway = (THREE, Pieza) => {
  const p = new Pieza();
  for (const s of [-1, 1]) {
    p.loft('moldeado', oct(0.5, 0.5, 0.09), -0.2, oct(0.36, 0.36, 0.07), 1.75, 0, s * 1.08).loft('moldeado', oct(0.38, 0.38, 0.07), 1.75, oct(0.48, 0.48, 0.09), 1.85, 0, s * 1.08).loft('moldeado', oct(0.48, 0.48, 0.09), 1.85, oct(0.1, 0.1, 0.02), 2.12, 0, s * 1.08);
  }
  p.box('madera', 0.12, 0.13, 2.3, 0, 1.5, 0);
  for (const s of [-1, 0, 1]) {
    const w = s ? 0.2 : 0.27, h = s ? 0.34 : 0.5, z = s * 0.56, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.5, z - w, 0, 1.5 - h, z - w, 0, 1.5 - h, z + w, 0, 1.5, z - w, 0, 1.5 - h, z + w, 0, 1.5, z + w, 0, 1.5 - h, z - w, 0, 1.36 - h, z, 0, 1.5 - h, z + w], 3));
    g.computeVertexNormals();
    p.add('tela', g.translate(0.07, 0, 0));
  }
  return p;
};

/* ---------- el estandarte y el salón ---------- */

/** Estandarte: el paño ondea y termina en dos puntas. */
export function flagPiece(THREE, Pieza) {
  const p = new Pieza();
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
  return p;
}

/** El complejo del alto príncipe, de piedra moldeada: el salón, una torre, dos alas y su patio con toldos. */
export function hallPiece(THREE, Pieza) {
  const p = new Pieza();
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
  return p;
}

/* ---------- el trazado ---------- */

const HALF = 7.2, CELL = 0.12, N = floor((HALF * 2) / CELL), STREET = 0.68, TALL = 0.78; // la gente, a la medida de las puertas

/** La grilla de un cráter: qué lugar está tomado y dónde empieza la ladera. */
class Plot {
  constructor(camp) {
    Object.assign(this, { camp, taken: new Uint8Array(N * N), prints: [] });
  }

  /** ¿Está en el piso del cráter, a `gap` de la ladera? */
  within(u, v, gap = 0) {
    const n = this.camp.toe.length, k = ((((atan2(v, u) + this.camp.a) / TAU) % 1) + 1) % 1 * n, i = floor(k) % n;
    return hypot(u, v) < min(this.camp.toe[i], this.camp.toe[(i + 1) % n]) - gap;
  }

  /** Recorre las celdas de un rectángulo girado; corta si `fn` devuelve false. */
  cells(u, v, hw, hd, rot, fn) {
    const c = cos(rot), s = sin(rot), R = hypot(hw, hd), at = (q) => floor((q + HALF) / CELL);
    for (let j = max(0, at(v - R)); j <= min(N - 1, at(v + R)); j++) for (let i = max(0, at(u - R)); i <= min(N - 1, at(u + R)); i++) {
      const du = (i + 0.5) * CELL - HALF - u, dv = (j + 0.5) * CELL - HALF - v;
      if (abs(du * c - dv * s) <= hw && abs(du * s + dv * c) <= hd && fn(i + j * N) === false) return false;
    }
    return true;
  }

  fits(u, v, hw, hd, rot = 0, gap = 0.06) {
    const c = cos(rot), s = sin(rot);
    for (const a of [-1, 1]) for (const b of [-1, 1]) if (!this.within(u + a * hw * c + b * hd * s, v - a * hw * s + b * hd * c, 0.05)) return false;
    return this.cells(u, v, hw + gap, hd + gap, rot, (q) => !this.taken[q]);
  }

  take(u, v, hw, hd, rot = 0, kind = null) {
    this.cells(u, v, hw, hd, rot, (q) => { this.taken[q] = 1; });
    if (kind) this.prints.push({ u, v, hw, hd, rot, kind });
  }

  claim(u, v, hw, hd, rot = 0, kind = 'casa', gap = 0.06) {
    if (!this.fits(u, v, hw, hd, rot, gap)) return false;
    this.take(u, v, hw, hd, rot, kind);
    return true;
  }

  /** Del trazado al mundo. */
  put(u, v, rot = 0, o = {}) {
    const { x, z, a } = this.camp, c = cos(a), s = sin(a);
    return { x: x + c * u - s * v, y: 0.02, z: z + s * u + c * v, ry: rot - a, ...o };
  }
}

/** La vuelta que dan las patrullas y las carretas: van por un lado de la calle, giran frente al portón y vuelven por el otro. */
const LOOP = (() => {
  const pts = [], lane = 0.34, end = 5.35, R = 0.74;
  for (let k = 0; k <= 40; k++) pts.push([lerp(-4.4, 4.4, k / 40), lane]);
  const turn = (s) => {
    for (let k = 1; k < 8; k++) pts.push([s * lerp(4.4, end, k / 8), s * lerp(lane, R, (1 - cos((k / 8) * PI)) / 2)]);
    for (let k = 0; k <= 14; k++) pts.push([s * (end + sin((k / 14) * PI) * R), s * cos((k / 14) * PI) * R]);
    for (let k = 7; k > 0; k--) pts.push([s * lerp(4.4, end, k / 8), -s * lerp(lane, R, (1 - cos((k / 8) * PI)) / 2)]);
  };
  turn(1);
  for (let k = 0; k <= 40; k++) pts.push([lerp(4.4, -4.4, k / 40), -lane]);
  turn(-1);
  const at = [0];
  pts.forEach((p, i) => at.push(at[i] + hypot(pts[(i + 1) % pts.length][0] - p[0], pts[(i + 1) % pts.length][1] - p[1])));
  return { pts, at, length: at[pts.length] };
})();

/** El piso de los diez cráteres: tierra pisada en las calles, arena, ceniza, y la sombra al pie de cada cosa. */
function floors(THREE, plots) {
  const T = LITE ? 128 : 256, COLS = 5, k = T / (HALF * 2);
  const map = canvasTexture(THREE, T * COLS, T * 2, (g) => {
    const r = rng('pisos');
    plots.forEach((plot, i) => {
      const alive = plot.alive;
      g.save();
      g.beginPath();
      g.rect((i % COLS) * T, floor(i / COLS) * T, T, T);
      g.clip();
      g.translate((i % COLS) * T + T / 2, floor(i / COLS) * T + T / 2);
      g.scale(k, k);
      const soft = (color, blur, fn) => {
        // la sombra del canvas da el borde difuso: se dibuja afuera y cae acá
        g.save();
        g.shadowColor = color;
        g.shadowBlur = blur * k;
        g.shadowOffsetX = T * 20;
        g.translate(-T * 20 / k, 0);
        g.fillStyle = '#000';
        fn();
        g.restore();
      };
      const box = ({ u, v, hw, hd, rot }, m = 0) => {
        g.save();
        g.translate(u, v);
        g.rotate(-rot);
        g.fillRect(-hw - m, -hd - m, (hw + m) * 2, (hd + m) * 2);
        g.restore();
      };
      // calles pisadas
      const mud = alive ? 'rgba(112,86,56,0.55)' : 'rgba(104,78,50,0.25)';
      soft(mud, 0.3, () => { // de un solo trazo: si no, donde se cruzan queda más oscuro
        g.beginPath();
        g.rect(-6.4, -0.52, 12.8, 1.04);
        for (const s of [-1, 1]) {
          g.moveTo(s * 5.35 + 0.85, 0);
          g.arc(s * 5.35, 0, 0.85, 0, TAU);
        }
        for (const [u, v, w, h] of plot.lanes) g.rect(u, v, w, h);
        g.fill('nonzero');
      });
      // huellas de ruedas y pisadas
      for (let q = 0; q < (alive ? 260 : 60); q++) {
        g.fillStyle = r() < 0.5 ? 'rgba(66,46,28,0.3)' : 'rgba(222,200,160,0.28)';
        const u = (r() - 0.5) * 12, v = (r() - 0.5) * 1.1;
        g.fillRect(u, v, 0.1 + r() * 0.7, 0.03);
      }
      for (const f of plot.prints) if (f.kind === 'arena') {
        soft('rgba(222,188,132,0.95)', 0.12, () => box(f, 0.02));
        g.save();
        g.translate(f.u, f.v);
        g.strokeStyle = 'rgba(150,112,70,0.35)';
        g.lineWidth = 0.05;
        for (let q = 1; q < 4; q++) {
          g.beginPath();
          g.ellipse(0, 0, f.hw * q * 0.24, f.hd * q * 0.24, 0, 0, TAU);
          g.stroke();
        }
        g.restore();
      }
      // la sombra pegada al pie
      for (const f of plot.prints) {
        if (f.kind === 'casa') soft('rgba(48,34,22,0.72)', 0.26, () => box(f, 0.04));
        if (f.kind === 'carpa') soft('rgba(60,44,28,0.5)', 0.2, () => box(f, -0.02));
        if (f.kind === 'fuego') soft('rgba(40,30,24,0.7)', 0.3, () => {
          g.beginPath();
          g.arc(f.u, f.v, 0.3, 0, TAU);
          g.fill();
        });
      }
      g.restore();
    });
  });
  const pos = [], uv = [], nor = [];
  plots.forEach((plot, i) => {
    const e = 0.004, corner = (a, b) => {
      const { x, z } = plot.put(a * HALF, b * HALF);
      pos.push(x, 0.05, z);
      nor.push(0, 1, 0);
      uv.push(((i % COLS) + lerp(e, 1 - e, (a + 1) / 2)) / COLS, 1 - (floor(i / COLS) + lerp(e, 1 - e, (b + 1) / 2)) / 2);
    };
    for (const [a, b] of [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]]) corner(a, b);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  mesh.receiveShadow = true;
  mesh.userData.occludes = false;
  return mesh;
}

/* ---------- los campamentos ---------- */

/**
 * @param camps cada cráter: `{ name, i, a, x, z, toe, crest, ground }`; `ground(x, z)` da la altura.
 * @param stateOf 'guerra', 'vivo' o 'vacio', para cada uno.
 * @returns {{ group, fires, update }} `fires`: los fogones, para el humo.
 */
export function warcamps(THREE, { Pieza, mats, camps, stateOf, colors, sand, folk, flag, hall, onlyCloth }) {
  const group = new THREE.Group(), r = rng('campamentos'), pick = (list) => list[floor(r() * list.length)];
  const at = { barracks: [], tents: [], pavilions: [], halls: [], flags: [], stables: [], horses: [], stalls: [], yards: [], ranges: [], lumbers: [], towers: [], carts: [], lamps: [], cisterns: [], gates: [], hearths: [], racks: [], stores: [] };
  const soldiers = [], archers = [], people = [], sitters = [], fires = [], plots = [], movers = { soldier: [], camper: [], chull: [], cart: [] };
  const coats = ['#8a5a3a', '#4a382c', '#b08a5c', '#6c4a34'].map((c) => new THREE.Color(c)), pale = Array.from({ length: 5 }, (_, i) => new THREE.Color().setScalar(0.9 + i * 0.045));

  for (const camp of camps) {
    const state = stateOf(camp), plan = PLANS[camp.name] ?? {}, color = new THREE.Color(colors[camp.i]), side = camp.i % 2 ? 1 : -1;
    const plot = Object.assign(new Plot(camp), { alive: state !== 'vacio', lanes: [] }), war = state === 'guerra';
    plots.push(plot);
    const put = (u, v, rot, o) => plot.put(u, v, rot, o), onGround = (o) => Object.assign(o, { y: camp.ground(o.x, o.z) });
    const faces = (v) => (v > 0 ? PI / 2 : -PI / 2); // el frente hacia la calle
    const cloth = () => (r() < 0.42 ? color : pick(sand));
    plot.take(0, 0, HALF, STREET);
    for (const s of [-1, 1]) plot.take(s * 5.6, 0, 1.3, 1.1);

    const build = () => {
      // los cuarteles: en filas que dan a la calle, o siguiendo la curva de la ladera
      const spots = [];
      if (plan.loose) {
        for (const [d, n] of [[4.85, 15], [3.45, 8]]) for (let k = 0; k < n; k++) {
          const b = ((k + 0.5) / n) * TAU;
          spots.push([cos(b) * d, sin(b) * d, PI / 2 - b + (r() - 0.5) * 0.16]);
        }
      } else {
        for (const s of [-1, 1]) for (const v of [1.76, 3.5]) for (const u of [-5.0, -3.86, -2.72, 2.72, 3.86, 5.0]) spots.push([u, s * v, s > 0 ? PI / 2 : -PI / 2]);
        for (const v of [4.74 * side, -3.68 * side, -4.8 * side]) for (const u of [-0.95, 0.95]) spots.push([u, v, 0]);
      }
      for (const [u, v, rot] of spots) {
        if (!plot.fits(u, v, 0.86, 0.47, rot, 0.05)) continue;
        if (r() < (plot.alive ? 0.12 : 0.4)) continue;
        plot.take(u, v, 0.74, 0.46, rot, 'casa');
        plot.take(u, v, 0.98, 0.26, rot); // el paso frente a las puertas
        at.barracks.push(put(u, v, rot, { s: [0.92, 0.94 + r() * 0.14, 0.92], tint: plot.alive ? color : pick(sand) }));
      }
    };
    if (plot.alive) {
      // el salón de un lado y el patio de armas del otro
      plot.claim(0, side * 2.92, 1.98, 1.2, 0, 'casa', 0);
      at.halls.push(put(0, side * 2.92, faces(side), { tint: color }));
      plot.lanes.push([-0.6, min(0, side * 1.8), 1.2, 1.8]);
      plot.take(0, side * 1.2, 1.9, 0.5); // el frente del salón queda despejado
      const yv = -side * 2.0;
      plot.claim(0, yv, 1.72, 1.04, 0, 'arena', 0);
      (plan.archers ? at.ranges : at.yards).push(put(0, yv, side > 0 ? PI : 0, { tint: color }));
      if (war) for (let k = 0; k < 4; k++) {
        const u = -1.15 + k * 0.75, v = yv + side * 0.28;
        if (plan.archers) archers.push(put(u, v + side * 0.3, faces(side), { tint: color }));
        else for (const s of [-1, 1]) soldiers.push(put(u + s * 0.15, v + (r() - 0.5) * 0.2, s > 0 ? PI : 0, { tint: s > 0 ? color : pick(sand) }));
      }
      // lo propio de cada uno, antes que los cuarteles: en los rincones contra la ladera
      const corner = (hw, hd, kind, fn, { tries = 70, far = 2.4, gap = 0.1 } = {}) => {
        for (let k = 0; k < tries; k++) {
          const b = r() * TAU, d = lerp(far, 5.6, r()), u = cos(b) * d, v = sin(b) * d, rot = hw > 0.6 ? (r() < 0.5 ? 0 : PI / 2) : floor(r() * 4) * (PI / 2);
          if (abs(v) < STREET + 0.3 || !plot.claim(u, v, hw, hd, rot, kind, gap)) continue;
          fn(u, v, rot);
          return true;
        }
        return false;
      };
      if (plan.lumber) for (const u of [-3.35, 3.35]) if (plot.claim(u, -side * 2.2, 1.15, 1.14, 0, 'casa', 0.02)) at.lumbers.push(put(u, -side * 2.2, side > 0 ? 0 : PI));
      for (let k = 0; k < (plan.market ?? 0); k++) {
        const u = (k % 4 < 2 ? 1 : -1) * (2.75 + (k % 2) * 1.12), v = (k < 4 ? -side : side) * 1.06;
        if (plot.claim(u, v, 0.5, 0.36, 0, 'carpa', 0)) {
          at.stalls.push(put(u, v, v > 0 ? PI : 0, { tint: k % 3 ? pick(sand) : color }));
          people.push(put(u + (r() - 0.5) * 0.5, v * 0.62, faces(-v) + (r() - 0.5), { tint: cloth() }));
        }
      }
      build();
      for (let k = 0; k < (plan.stables ?? 1); k++) corner(1.0, 0.66, 'casa', (u, v, rot) => {
        // el lado abierto, hacia el centro
        const front = rot ? (u > 0 ? -PI / 2 : PI / 2) : v > 0 ? PI : 0;
        at.stables.push(put(u, v, front));
        for (let q = 0; q < 3; q++) {
          const x = -0.56 + q * 0.56, z = 0.08, c = cos(front), s = sin(front);
          if (r() < 0.8) at.horses.push(put(u + x * c + z * s, v - x * s + z * c, front + PI / 2, { tint: color, s: 0.84 }));
        }
      });
      for (let k = 0; k < (LITE ? 2 : 3); k++) corner(0.62, 0.62, 'fuego', (u, v) => {
        at.hearths.push(put(u, v, r() * 6));
        fires.push(put(u, v, 0, { y: 0.07, s: 0.62 }));
        for (let q = 0, n = 4 + floor(r() * 3), b0 = r() * 6; q < n; q++) {
          const b = b0 + (q / n) * TAU;
          sitters.push(put(u + cos(b) * 0.47, v + sin(b) * 0.47, PI - b, { tint: cloth() }));
        }
      }, { far: 1.6 });
      corner(0.52, 0.52, 'casa', (u, v) => at.cisterns.push(put(u, v, r() * 3)), { far: 1.6 });
      for (let k = 0; k < 3; k++) corner(0.45, 0.4, 'carpa', (u, v, rot) => at.stores.push(put(u, v, rot)));
      corner(0.5, 0.25, 'carpa', (u, v, rot) => at.racks.push(put(u, v, rot)), { far: 1.8 });
      for (let k = 0; k < (plan.city ? 5 : 3); k++) corner(0.66, 0.66, 'carpa', (u, v) => at.pavilions.push(put(u, v, atan2(v, -u), { tint: color, s: 0.95 })), { far: 2 });
    }

    if (!plot.alive) {
      build();
      continue;
    }

    // carpas en todo lo que queda, en hileras o en ronda
    const s = 0.52, rows = [];
    if (plan.loose) {
      for (const d of [5.2, 4.3, 3.4, 2.5]) for (let k = 0, n = floor((d * TAU) / 0.95); k < n; k++) {
        const b = (k / n) * TAU + d;
        rows.push([cos(b) * d, sin(b) * d, PI - b + (r() - 0.5) * 0.4]);
      }
    } else for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) {
      const v = (j - 5.5) * 0.84, u = (i - 5.5) * 1.0;
      rows.push([u, v, u > 0 ? PI : 0]);
    }
    // y en los huecos que queden, mirando hacia el centro
    for (let k = 0; k < (plan.loose ? 240 : 90) * (war ? 1 : 0.3); k++) {
      const b = r() * TAU, d = 5.6 * Math.sqrt(r());
      rows.push([cos(b) * d, sin(b) * d, PI - b]);
    }
    for (const [u, v, rot] of rows) if (r() < (war ? 0.92 : 0.6) && plot.claim(u, v, 0.45, 0.35, rot, 'carpa', 0.04)) at.tents.push(put(u, v, rot, { s: s * (0.94 + r() * 0.12), tint: cloth() }));

    // faroles a los dos lados de la calle
    for (const u of [-4.2, -2.1, 2.1, 4.2]) for (const q of [-1, 1]) at.lamps.push(put(u, q * (STREET + 0.08), q > 0 ? PI / 2 : -PI / 2));
    // portones, torres y estandartes en el borde del cráter
    for (const q of [-1, 1]) {
      at.gates.push(onGround(put(q * 7.0, 0, q > 0 ? 0 : PI, { tint: color })));
      const w = onGround(put(q * 7.75, q * 2.15, q > 0 ? 0 : PI, { tint: color }));
      at.towers.push({ ...w, y: w.y - 0.1 });
      if (war) soldiers.push({ ...w, y: w.y + 1.45, tint: color });
      at.flags.push(onGround(put(q * 9.1, -q * 2.6, 0, { ry: 0.7, s: 1.1, tint: color })));
      if (war) for (const e of [-1, 1]) soldiers.push(onGround(put(q * 7.35, e * 0.92, q > 0 ? 0 : PI, { tint: color })));
    }
    // en la cresta, estandartes y centinelas
    const M = camp.crest.length;
    for (let k = 0; k < 8; k++) {
      const [x, y, z] = camp.crest[floor(((k + 0.5) / 8 + camp.a / TAU + 1) * M) % M];
      if (y < 0.9) continue;
      if (k % 2) at.flags.push({ x, y: y - 0.15, z, ry: 0.5 + r() * 0.4, s: 0.85, tint: color });
      else if (war) soldiers.push({ x, y: y - 0.03, z, ry: -atan2(z - camp.z, x - camp.x), tint: color });
    }
    // gente suelta, de a dos o tres, donde quede lugar
    for (let k = 0; k < (LITE ? 5 : 11) * (war ? 1 : 0.6); k++) {
      const u = (r() - 0.5) * 10.4, v = (r() < 0.45 ? (r() < 0.5 ? -1 : 1) * (0.78 + r() * 0.2) : (r() - 0.5) * 10), n = 2 + floor(r() * 2);
      for (let q = 0; q < n; q++) {
        const b = (q / n) * TAU + k, pu = u + cos(b) * 0.16, pv = v + sin(b) * 0.16;
        if (plot.fits(pu, pv, 0.08, 0.08, 0, 0.02)) (war && r() < 0.35 ? soldiers : people).push(put(pu, pv, PI - b, { tint: cloth() }));
      }
    }
    // los que se mueven: una patrulla, una carreta tirada por un chull y gente que va y viene
    const y = LOOP.pts.map(([u, v]) => {
      const o = put(u, v);
      return max(0.03, camp.ground(o.x, o.z));
    });
    const go = (kind, s0, off, o) => movers[kind].push({ camp, y, s0, off, ...o });
    if (war) for (let i = 0; i < (LITE ? 3 : 5); i++) for (const q of [-1, 1]) go('soldier', 14 + i * 0.25, q * 0.085, { tint: color, s: TALL });
    if (camp.i % 2 === 0 || plan.city) {
      go('chull', 4.6, 0, { s: 0.86 });
      go('cart', 3.72, 0, { s: 0.86, tint: cloth() });
    }
    for (let i = 0; i < (LITE ? 4 : 9); i++) {
      const s0 = r() * LOOP.length;
      if ((s0 > 2.8 && s0 < 5.7) || (s0 > 13.4 && s0 < 15.6)) continue;
      go('camper', s0, (r() - 0.5) * 0.3, { tint: cloth(), s: TALL });
    }
  }

  /* ---- a la escena ---- */
  const still = (g) => { // la gente no hace sombra: es muy chica
    g.traverse((o) => { o.castShadow = false; });
    return g;
  };
  const add = (piece, list, shade = true) => {
    if (!list.length) return null;
    const g = piece.instances(mats, list);
    group.add(shade ? g : still(g));
    return g;
  };
  const small = (fn) => kit(THREE, Pieza, fn);
  group.add(floors(THREE, plots));
  if (at.barracks.length) group.add(onlyCloth(barrackPiece(THREE, Pieza).instances(mats, at.barracks)));
  if (at.halls.length) group.add(onlyCloth(hall.instances(mats, at.halls)), onlyCloth(gateway(THREE, Pieza).instances(mats, at.gates)), onlyCloth(flag.instances(mats, at.flags)));
  add(tentPiece(THREE, Pieza), at.tents);
  if (at.pavilions.length) {
    add(pavilion(THREE, Pieza), at.pavilions);
    add(stable(THREE, Pieza), at.stables);
    add(horse(THREE, Pieza), at.horses, false);
    add(stall(THREE, Pieza), at.stalls);
    add(yard(THREE, Pieza, false), at.yards, false);
    add(yard(THREE, Pieza, true), at.ranges, false);
    add(lumber(THREE, Pieza), at.lumbers);
    add(tower(THREE, Pieza), at.towers);
    add(lampPost(THREE, Pieza), at.lamps, false);
    add(cistern(Pieza), at.cisterns);
    add(small((k) => hearth(k)), at.hearths, false);
    add(small((k) => weaponRack(k)), at.racks, false);
    const goods = rng('depositos');
    add(small((k) => stores(k, goods)), at.stores, false);
  }
  const sized = (list) => list.map((o) => ({ ...o, s: TALL }));
  add(folk.soldier, sized(soldiers), false);
  add(folk.archer, sized(archers), false);
  add(folk.camper, sized(people), false);
  add(folk.seated, sized(sitters), false);

  const walk = [['soldier', folk.soldier], ['camper', folk.camper], ['chull', () => chull(THREE, Pieza)], ['cart', () => cart(THREE, Pieza)]].filter(([kind]) => movers[kind].length).map(([kind, piece]) => {
    const list = movers[kind], g = add(typeof piece === 'function' ? piece() : piece, list.map((m) => ({ x: m.camp.x, z: m.camp.z, tint: m.tint ?? coats[0] })), false);
    return { list, meshes: g.children, sway: kind === 'soldier' || kind === 'camper' ? 0.014 : 0 };
  });
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const update = (t) => {
    for (const { list, meshes, sway } of walk) {
      list.forEach((m, i) => {
        const d = (m.s0 + t * 0.4) % LOOP.length;
        let lo = 0, hi = LOOP.pts.length;
        while (hi - lo > 1) {
          const mid = (lo + hi) >> 1;
          if (LOOP.at[mid] <= d) lo = mid;
          else hi = mid;
        }
        const n = LOOP.pts.length, a = LOOP.pts[lo], b = LOOP.pts[(lo + 1) % n], len = LOOP.at[lo + 1] - LOOP.at[lo] || 1, k = (d - LOOP.at[lo]) / len, du = (b[0] - a[0]) / len, dv = (b[1] - a[1]) / len;
        const u = lerp(a[0], b[0], k) - dv * m.off, v = lerp(a[1], b[1], k) + du * m.off, { x, z, a: turn } = m.camp, c = cos(turn), s = sin(turn);
        P.set(x + c * u - s * v, lerp(m.y[lo], m.y[(lo + 1) % n], k) + abs(sin(t * 5 + i * 2.1)) * sway, z + s * u + c * v);
        M.compose(P, Q.setFromAxisAngle(UP, atan2(-dv, du) - turn), Z.setScalar(m.s));
        for (const mesh of meshes) mesh.setMatrixAt(i, M);
      });
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    }
  };
  update(0);
  for (const { meshes } of walk) for (const mesh of meshes) mesh.frustumCulled = false;
  return { group, fires, update, plots };
}
