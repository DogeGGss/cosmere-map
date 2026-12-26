/**
 * El río Vandonas. Tiene su propio lecho, más fino que el terreno de afuera:
 * el agua se corta sola donde asoma la orilla. Cada punto del agua sabe qué
 * hondura tiene debajo, y de ahí salen el color, la espuma y la transparencia.
 */
import { LITE } from '../../../views/scene3d.js';
import { makeNoise3, fbm } from '../../../art/random.js';

const { abs, min, max, hypot } = Math;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const REACH = 190, WIDE = 10.5; // hasta dónde llega el lecho fino, a lo largo y a lo ancho

/** Altura del agua. Lejos, donde el terreno es más tosco, va apenas más arriba. */
const level = (z) => lerp(-0.55, 1, smooth(130, 270, abs(z)));

/**
 * @param line los puntos del río, [x, z], de norte a sur. @param height la altura del terreno de afuera; `surface`, la de su malla, que es más tosca.
 * @returns {{ group, x, bank, height, update }} `height`: la altura que se pisa, con la orilla incluida.
 */
export function river(THREE, { line, height, surface, rock, grain, sun, colors }) {
  // el curso, suavizado y con un punto cada dos unidades
  const course = [], n = makeNoise3('vandonas-orilla');
  const at = (i) => line[max(0, min(line.length - 1, i))];
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], len = hypot(c[0] - b[0], c[1] - b[1]), far = min(abs(b[1]), abs(c[1])) > REACH;
    for (let k = 0, m = max(1, Math.round(len / (far ? 24 : LITE ? 3.2 : 1.9))); k < m; k++) {
      const t = k / m, cr = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
      course.push([cr(0), cr(1)]);
    }
  }
  /** Dónde está el medio del río a esa altura del mapa, y a cuánto queda un punto. */
  const x = (z) => {
    let lo = 0, hi = course.length - 1;
    if (z <= course[0][1]) return course[0][0];
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (course[m][1] <= z) lo = m;
      else hi = m;
    }
    const [ax, az] = course[lo], [bx, bz] = course[hi];
    return lerp(ax, bx, min(1, max(0, (z - az) / (bz - az || 1))));
  };
  const bank = (px, pz) => abs(px - x(pz)) * 0.97;
  // el terreno grueso se hunde ancho y suave; el lecho lo rellena y cava uno más angosto, con playas y barrancas
  const bed = (px, pz, d) => {
    const v = n(px / 9 + 30, 2, pz / 9 + 30), shore = 3.9 + (v - 0.5) * 2.6, crag = fbm(n, px / 2.6 + 7, 5, pz / 2.6 + 7, 3) - 0.5;
    const own = height(px, pz) + 1.5 * (1 - smooth(3, 9, d)) - 1.75 * (1 - smooth(shore - 2.6, shore + 1.1, d)) + crag * 0.42 * (1 - smooth(6.5, 9, d));
    if (d < 4.2) return own;
    // hacia afuera se va apoyando en la malla gruesa, siempre un pelo por encima
    const base = surface(px, pz);
    return max(lerp(own, base, smooth(5.4, 8.6, d)), base + 0.05 * (1 - smooth(8, 9, d)));
  };
  const ground = (px, pz) => {
    const d = bank(px, pz);
    return abs(pz) < REACH && d < 9 ? bed(px, pz, d) : surface(px, pz);
  };

  /** Una malla que sigue el curso: `cols` posiciones a lo ancho; `fn(x, z, corrido, i)` da la altura y lo que se guarda. */
  const strip = (cols, list, fn) => {
    const pos = [], extra = [], idx = [];
    let along = 0;
    list.forEach(([px, pz], i) => {
      const [ax, az] = list[max(0, i - 1)], [bx, bz] = list[min(list.length - 1, i + 1)], l = hypot(bx - ax, bz - az) || 1, sx = -(bz - az) / l, sz = (bx - ax) / l;
      if (i) along += hypot(px - ax, pz - az);
      for (const c of cols) {
        const qx = px + sx * c, qz = pz + sz * c, [y, e] = fn(qx, qz, c, along);
        pos.push(qx, y, qz);
        extra.push(c, along, e);
      }
      if (!i) return;
      const a = (i - 1) * cols.length, b = i * cols.length;
      for (let k = 0; k < cols.length - 1; k++) idx.push(a + k, a + k + 1, b + k, a + k + 1, b + k + 1, b + k);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('rvFlow', new THREE.Float32BufferAttribute(extra, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    if (geo.attributes.normal.getY(0) < 0) {
      for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
      geo.setIndex(idx);
      geo.computeVertexNormals();
    }
    return geo;
  };

  const group = new THREE.Group(), near = course.filter(([, z]) => abs(z) < REACH);
  const spread = LITE ? [1, 2.2, 3.2, 4.2, 5.4, 7, 9] : [0.8, 1.6, 2.3, 2.9, 3.5, 4.1, 4.8, 5.6, 6.6, 7.8, 9];
  const cols = [-WIDE, ...[...spread].reverse().map((v) => -v), 0, ...spread, WIDE];
  // el borde se mete bajo el terreno, para que no quede un escalón
  const shore = new THREE.Mesh(strip(cols, near, (px, pz, c) => [abs(c) >= WIDE ? surface(px, pz) - 0.5 : bed(px, pz, abs(c)), 0]), rock);
  shore.receiveShadow = true;

  const clock = { value: 0 };
  const mat = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { rvTime: clock, rvGrain: { value: grain }, rvDeep: { value: new THREE.Color(colors.deep) }, rvPale: { value: new THREE.Color(colors.pale) }, rvSky: { value: new THREE.Color(colors.sky) }, rvSun: { value: new THREE.Vector3(...sun).normalize() }, rvGlow: { value: new THREE.Color(colors.glint) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rvFlow; varying vec3 vFlow, rvPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = rvFlow; rvPos = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vFlow, rvPos; uniform float rvTime; uniform sampler2D rvGrain; uniform vec3 rvDeep, rvPale, rvSky, rvSun, rvGlow;
        float rvWave(vec2 p) { return texture2D(rvGrain, p).r; }`)
      .replace('#include <color_fragment>', `
        // el agua corre más rápido por el medio: dos capas que se van relevando, para que el dibujo no se estire
        float mid = 1.0 - smoothstep(0.0, 4.5, abs(vFlow.x)), run = 0.35 + mid * 0.75, wA = fract(rvTime * 0.09), wB = fract(rvTime * 0.09 + 0.5), mixW = abs(wA * 2.0 - 1.0);
        vec2 q = vec2(vFlow.x * 0.21, vFlow.y * 0.075), slide = vec2(0.0, run * 0.75);
        float hA = mix(rvWave(q - slide * wA), rvWave(q + 0.37 - slide * wB), mixW), hB = mix(rvWave(q * 3.1 - slide * wA * 3.1), rvWave(q * 3.1 + 0.61 - slide * wB * 3.1), mixW);
        float wave = hA * 0.6 + hB * 0.4, depth = vFlow.z + (hB - 0.5) * 0.12, far = smoothstep(9.0, 75.0, length(vViewPosition));
        vec3 water = mix(rvPale, rvDeep, smoothstep(0.02, 0.75, depth)) * mix(0.86 + wave * 0.34, 0.94 + hA * 0.16, far);
        // espuma en la orilla, y estelas largas donde corre
        float foam = (1.0 - smoothstep(0.0, 0.085, abs(depth - 0.055))) * smoothstep(0.35, 0.6, hB) * 0.75 + smoothstep(0.69, 0.8, hA) * mid * 0.4;
        diffuseColor.rgb = mix(water, vec3(0.82, 0.85, 0.82), foam * (1.0 - far * 0.75));
        diffuseColor.a = smoothstep(-0.015, 0.04, depth) * mix(0.62, 0.96, smoothstep(0.0, 0.5, depth));`)
      .replace('#include <opaque_fragment>', `
        {
          vec3 toEye = normalize(cameraPosition - rvPos);
          float e = 0.02, lift = 0.75 * (1.0 - far * 0.85);
          vec2 s1 = q * 3.1 - slide * wA * 3.1, s2 = q * 1.3 + 0.2 - slide * wB * 1.3;
          vec2 slope = (vec2(rvWave(s1 + vec2(e, 0.0)), rvWave(s1 + vec2(0.0, e))) - rvWave(s1)) * 0.9 + (vec2(rvWave(s2 + vec2(e, 0.0)), rvWave(s2 + vec2(0.0, e))) - rvWave(s2)) * 0.9;
          vec3 up = normalize(vec3(-slope.x * lift, 1.0, -slope.y * lift));
          float skim = pow(1.0 - max(0.0, dot(up, toEye)), 3.0);
          outgoingLight = mix(outgoingLight, rvSky, clamp(0.1 + skim * 0.75, 0.0, 0.7) * smoothstep(0.0, 0.3, depth));
          outgoingLight += rvGlow * pow(max(0.0, dot(up, normalize(rvSun + toEye))), 140.0) * (0.7 - far * 0.45);
        }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'llanuras-rio';
  const across = LITE ? [-6.4, -5, -4, -3, -1.6, 0, 1.6, 3, 4, 5, 6.4] : [-6.6, -5.6, -4.8, -4.1, -3.5, -2.9, -2.3, -1.2, 0, 1.2, 2.3, 2.9, 3.5, 4.1, 4.8, 5.6, 6.6];
  const water = new THREE.Mesh(strip(across, course, (px, pz, c) => {
    const y = level(pz), wild = smooth(REACH - 40, REACH - 5, abs(pz));
    return [y, lerp(abs(pz) < REACH ? y - bed(px, pz, abs(c)) : 0, (1 - smooth(1.6, 3.6, abs(c))) * 0.95 - 0.08, wild)];
  }), mat);
  water.receiveShadow = true;
  water.renderOrder = 1;
  group.add(shore, water);
  return { group, x, bank, height: ground, update: (t) => { clock.value = t; } };
}
