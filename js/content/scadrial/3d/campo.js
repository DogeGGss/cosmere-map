/**
 * El campo de la Cuenca, alrededor de Elendel. Las parcelas no son mallas: la
 * placa de video las pinta en el suelo (`glsl`), con sus surcos, cercos y
 * caminos, así siguen el relieve y no se cortan nunca. El mismo plano está acá
 * en JavaScript (`parcel`, `block`), para plantar cada cosa en su lugar: los
 * cercos en los bordes, las gavillas en el trigo, las ovejas en la pastura.
 * Las piezas miden en metros y tienen el frente hacia +z.
 */
import { LITE, canvasTexture } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';

const TAU = Math.PI * 2, G = 9.5, PLOTS = 168;
const f = (v) => Number(v).toFixed(5);

/* ---------- el plano: igual acá y en la placa de video ---------- */

const hash = (x, z, k) => {
  let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(k, -2048144777)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) & 65535) / 65535;
};
/** Lo mismo en 256 pasos: entra justo en un byte de la textura que lee la placa. */
const byte = (x, z, k) => Math.floor(hash(x, z, k) * 255);
const seedOf = (x, z) => [(x + 0.2 + (0.6 / 255) * byte(x, z, 1)) * G, (z + 0.2 + (0.6 / 255) * byte(x, z, 2)) * G];
const step = (a, b, x) => ((t) => t * t * (3 - 2 * t))(Math.max(0, Math.min(1, (x - a) / (b - a))));
const CROPS = [['trigo', 0.2], ['cebada', 0.33], ['verde', 0.48], ['arado', 0.59], ['pastura', 0.74], ['hortaliza', 0.86], ['heno', 1.01]];

/** `RAD`: radio de la ciudad; `turns`: ángulos de sus avenidas; `riverZ(x)`: por dónde corre el río hacia el este. */
export function farmland(THREE, { RAD, avenues, riverZ, marks }) {
  const R0 = RAD + 2, FROM = avenues[0], TO = avenues[1];
  const sway = (d) => 0.05 * Math.sin((d - R0) * 0.11);
  const ringAt = (a) => 45 + 2 * Math.sin(3 * a + 0.6) + 1.2 * Math.sin(5 * a + 2);
  /** Un punto del camino que sale por la avenida `a`, a `d` del centro y corrido `off`. */
  const radial = (a, d, off = 0) => {
    const t = a + sway(d);
    return [Math.cos(t) * d - Math.sin(t) * off, Math.sin(t) * d + Math.cos(t) * off];
  };
  const ring = (a, off = 0) => [Math.cos(a) * (ringAt(a) + off), Math.sin(a) * (ringAt(a) + off)];
  /** Distancia al eje del camino más cercano. */
  const toRoad = (x, z) => {
    const d = Math.hypot(x, z), a = Math.atan2(z, x);
    let best = Infinity;
    for (let i = 0; i < 8; i++) {
      const k = a - sway(d) - Math.PI / 8 - (i * Math.PI) / 4, q = Math.atan2(Math.sin(k), Math.cos(k));
      if (Math.abs(q) < 1) best = Math.min(best, Math.abs(d * Math.sin(q)));
    }
    if (a > FROM + sway(d) && a < TO + sway(d)) best = Math.min(best, Math.abs(d - ringAt(a)));
    return best;
  };
  const block = (cx, cz) => {
    const seed = seedOf(cx, cz), d = Math.hypot(...seed);
    const tilled = hash(cx, cz, 3) <= (1 - 0.7 * step(60, 150, d)) * (1 - step(230, 330, d));
    return { cx, cz, seed, d, tilled, wood: hash(cx, cz, 4) < 0.09 + 0.24 * step(55, 120, d), turn: (byte(cx, cz, 5) / 255) * Math.PI, w: 2.6 + (2.4 / 255) * byte(cx, cz, 6) };
  };
  /** Qué hay sembrado en un punto: `{ b, i, u, v, crop }`, con `u` a lo ancho de la parcela y `v` a lo largo del surco. */
  const parcel = (x, z) => {
    const X = Math.floor(x / G), Z = Math.floor(z / G);
    let near = Infinity, b;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const [sx, sz] = seedOf(X + i, Z + j), q = (sx - x) ** 2 + (sz - z) ** 2;
      if (q < near) [near, b] = [q, [X + i, Z + j]];
    }
    b = block(...b);
    const px = x - b.seed[0], pz = z - b.seed[1], c = Math.cos(b.turn), s = Math.sin(b.turn), qx = c * px + s * pz, v = c * pz - s * px, i = Math.floor(qx / b.w + 0.5), h = hash(b.cx, b.cz, 28 + i);
    return { b, i, u: qx - i * b.w, v, crop: !b.tilled ? 'baldio' : b.wood ? 'bosque' : CROPS.find(([, t]) => h < t)[0] };
  };
  /** Los bordes de un campo: `[punto, punto, clase]`; la clase es la misma vista desde los dos lados. */
  const edges = (b) => {
    let poly = [[-30, -30], [30, -30], [30, 30], [-30, 30]].map(([x, z]) => [x + b.seed[0], z + b.seed[1], null]);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (i || j) {
      const o = seedOf(b.cx + i, b.cz + j), mx = (o[0] + b.seed[0]) / 2, mz = (o[1] + b.seed[1]) / 2, nx = o[0] - b.seed[0], nz = o[1] - b.seed[1];
      const side = (p) => (p[0] - mx) * nx + (p[1] - mz) * nz, out = [];
      poly.forEach((p, k) => {
        const q = poly[(k + 1) % poly.length], sp = side(p), sq = side(q);
        if (sp <= 0) out.push(p);
        if (sp <= 0 !== sq <= 0) {
          const t = sp / (sp - sq), at = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
          out.push([...at, sp <= 0 ? [b.cx + i, b.cz + j] : p[2]]);
        }
      });
      poly = out;
    }
    return poly.map((p, k) => {
      const q = poly[(k + 1) % poly.length], n = p[2];
      return { a: [p[0], p[1]], b: [q[0], q[1]], next: n, kind: n && ((byte(b.cx, b.cz, 7) + byte(n[0], n[1], 7)) / 255) % 1 };
    }).filter((e) => e.next && Math.hypot(e.a[0] - e.b[0], e.a[1] - e.b[1]) > 0.4);
  };
  const blocks = (reach) => {
    const n = Math.ceil(reach / G), out = [];
    for (let z = -n; z <= n; z++) for (let x = -n; x <= n; x++) {
      const b = block(x, z);
      if (b.d < reach) out.push(b);
    }
    return out;
  };
  /** Las huertas pegadas a la ciudad: cuatro vueltas de lotes. */
  const plot = (i, row) => ({ on: hash(Math.floor(i / 6), row >> 1, 60) > 0.28 && hash(i, row, 61) > 0.12, kind: hash(i, row, 62), at: (u, v) => [((i + u) / PLOTS - 0.5) * TAU, RAD + 3.1 + (row + v) * 1.25].reduce((a, d) => [Math.cos(a) * d, Math.sin(a) * d]) });

  /* ---------- lo mismo, para la placa de video ---------- */

  const W = 1024, FAR = 300, line = new Float32Array(W);
  for (let i = 0; i < W; i++) line[i] = riverZ(((i + 0.5) / W) * FAR);
  const rio = new THREE.DataTexture(line, W, 1, THREE.RedFormat, THREE.FloatType);
  rio.needsUpdate = true;
  // cada campo ya calculado, en dos renglones de una textura: centro, labrado y bosque; giro, ancho y clase de borde
  const HALF = 40, SIDE = HALF * 2, cells = new Uint8Array(SIDE * SIDE * 8);
  for (let z = 0; z < SIDE; z++) for (let x = 0; x < SIDE; x++) {
    const b = block(x - HALF, z - HALF), i = (z * SIDE + x) * 4;
    cells.set([byte(b.cx, b.cz, 1), byte(b.cx, b.cz, 2), b.tilled ? 255 : 0, b.wood ? 255 : 0], i);
    cells.set([5, 6, 7, 7].map((k) => byte(b.cx, b.cz, k)), i + SIDE * SIDE * 4);
  }
  const campos = new THREE.DataTexture(cells, SIDE, SIDE * 2, THREE.RGBAFormat);
  campos.needsUpdate = true;
  const uniforms = { cCampos: { value: campos }, cRio: { value: rio }, cMarca: { value: marks.texture } };
  const lin = (hex) => ((c) => `vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`)(new THREE.Color(hex));
  const glsl = `
    uniform highp sampler2D cRio; uniform sampler2D cCampos, cMarca;
    float cR(ivec2 c, int k) {
      uint h = uint(c.x) * 374761393u + uint(c.y) * 668265263u + uint(k) * 2246822519u;
      h = (h ^ (h >> 13u)) * 1274126177u;
      return float((h ^ (h >> 16u)) & 65535u) / 65535.0;
    }
    vec4 cC(ivec2 c, int renglon) { return texelFetch(cCampos, clamp(c + ${HALF}, ivec2(0), ivec2(${SIDE - 1})) + ivec2(0, renglon * ${SIDE}), 0); }
    // distancia al río (hacia el este)
    float cAgua(vec2 p) {
      if (p.x < 0.0) return 99.0;
      float k = p.x / ${f(FAR)} * ${f(W)} - 0.5, i = clamp(floor(k), 0.0, ${f(W - 2)});
      float a = texelFetch(cRio, ivec2(i, 0), 0).r, b = texelFetch(cRio, ivec2(i + 1.0, 0), 0).r, m = (b - a) * ${f(W / FAR)};
      return abs(p.y - mix(a, b, clamp(k - i, 0.0, 1.0))) / sqrt(1.0 + m * m);
    }
    float cOnda(float x, float per, float px) { return cos(6.2831853 * x / per) * (1.0 - smoothstep(0.22, 0.55, px / per)); }
    float cLinea(float x, float w, float px) { return 1.0 - smoothstep(w - px * 0.5, w + px * 0.7, x); }
    vec3 cSembrado(float h, vec2 q, vec3 pasto, float grano, float px) {
      vec3 c;
      float huella = cLinea(abs(mod(q.x + 0.65, 1.3) - 0.65), 0.035, px) * (1.0 - smoothstep(0.08, 0.25, px));
      if (h < 0.2) c = ${lin('#c4a255')} * (1.0 + 0.13 * cOnda(q.x, 0.13, px)) * (1.0 - 0.22 * huella);
      else if (h < 0.33) c = ${lin('#d3bd7e')} * (1.0 + 0.1 * cOnda(q.x, 0.13, px)) * (1.0 - 0.18 * huella);
      else if (h < 0.48) c = ${lin('#7e9a48')} * (1.0 + 0.16 * cOnda(q.x, 0.13, px)) * (1.0 - 0.2 * huella);
      else if (h < 0.59) c = ${lin('#86684a')} * (1.0 + 0.3 * cOnda(q.x, 0.2, px)) * (0.94 + 0.06 * cOnda(q.x, 1.6, px));
      else if (h < 0.74) c = mix(pasto, ${lin('#86a050')}, 0.5);
      else if (h < 0.86) c = mix(${lin('#7d6446')}, ${lin('#5f8c40')}, 0.56 + 0.44 * cOnda(q.x, 0.24, px)) * (1.0 + 0.12 * cOnda(q.y, 0.17, px));
      else c = ${lin('#a7ad5c')} * (1.0 + 0.09 * cOnda(q.x, 0.9, px));
      return c * mix(1.0, grano, 0.75);
    }
    vec3 campoDe(sampler2D m, vec2 p, vec2 dx, vec2 dy) {
      float d = length(p), a = atan(p.y, p.x), px = max(length(dx), length(dy)), talle = float(textureSize(m, 0).x);
      vec3 pasto = textureGrad(m, p / 30.0, dx / 30.0, dy / 30.0).rgb;
      vec3 lejos = textureLod(m, p.yx / 131.0, log2(max(px * talle / 131.0, 1.0))).rgb;
      float grano = clamp(textureLod(m, p / 3.7 + 0.3, log2(max(px * talle / 3.7, 1.0))).g / 0.29, 0.6, 1.4) * clamp(lejos.g / 0.29, 0.8, 1.25);
      pasto *= clamp(lejos.g / 0.29, 0.75, 1.3);
      // el campo donde cae el punto, y a cuánto queda el de al lado
      vec3 col = mix(pasto, ${lin('#8d8f55')} * grano, 0.35);
      if (d < 340.0) {
      ivec2 c0 = ivec2(floor(p / ${f(G)})), c1 = c0; vec2 r1 = vec2(0.0); vec4 k1 = vec4(0.0), k2 = vec4(0.0); ivec2 c2 = c0; float b = 1e9, e = 1e9;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        ivec2 c = c0 + ivec2(i, j); vec4 k = cC(c, 0); vec2 r = (vec2(c) + 0.2 + 0.6 * k.xy) * ${f(G)} - p; float q = dot(r, r);
        if (q < b) { b = q; c1 = c; r1 = r; k1 = k; }
      }
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) if (i != 0 || j != 0) {
        ivec2 c = c1 + ivec2(i, j); vec4 k = cC(c, 0); vec2 r = (vec2(c) + 0.2 + 0.6 * k.xy) * ${f(G)} - p; float q = dot(0.5 * (r + r1), normalize(r - r1));
        if (q < e) { e = q; c2 = c; k2 = k; }
      }
      bool lab = k1.z > 0.5, lab2 = k2.z > 0.5;
      vec4 m1 = cC(c1, 1);
      if (lab) {
        if (k1.w > 0.5) col = ${lin('#4d6334')} * grano;
        else {
          float w = 2.6 + 2.4 * m1.y, co = cos(m1.x * 3.14159265), si = sin(m1.x * 3.14159265);
          vec2 q = vec2(co * -r1.x + si * -r1.y, co * -r1.y + si * r1.x);
          float i = floor(q.x / w + 0.5), u = q.x - i * w, di = w * 0.5 - abs(u);
          int k = int(i);
          col = cSembrado(cR(c1, 28 + k), vec2(u, q.y), pasto, grano, px) * (0.9 + 0.2 * cR(c1, 48 + k));
          col = mix(col, pasto * 0.92, cLinea(min(di, e - 0.16), 0.055, px));
        }
      }
      if (lab || lab2) {
        float t = fract(m1.w + cC(c2, 1).w);
        if (t < 0.6) col = mix(col, ${lin('#4a6030')} * grano, cLinea(e, t < 0.45 ? 0.11 : 0.06, px) * 0.9);
        else if (t < 0.75) col = mix(col, ${lin('#8f8672')}, cLinea(e, 0.05, px));
        else if (t < 0.92) col = mix(col, ${lin('#a48f6c')} * grano, cLinea(abs(e - 0.09), 0.045, px) * 0.85);
      }
      }
      // las huertas al borde de la ciudad
      float fila = (d - ${f(RAD + 3.1)}) / 1.25;
      if (fila > 0.0 && fila < 4.0) {
        float u = (a / 6.2831853 + 0.5) * ${f(PLOTS)};
        ivec2 id = ivec2(floor(u), floor(fila));
        vec2 q = vec2(fract(u), fract(fila)), lado = q * vec2(d * 6.2831853 / ${f(PLOTS)}, 1.25), en = min(lado, vec2(d * 6.2831853 / ${f(PLOTS)}, 1.25) - lado);
        if (cR(ivec2(id.x / 6, id.y / 2), 60) > 0.28 && cR(id, 61) > 0.12) {
          float h = cR(id, 62); vec2 s = h * 10.0 - floor(h * 10.0) < 0.5 ? lado : lado.yx;
          vec3 c = h < 0.3 ? mix(${lin('#705a40')}, ${lin('#5b8a3e')}, 0.5 + 0.5 * cOnda(s.x, 0.17, px)) : h < 0.5 ? ${lin('#7b6045')} * (1.0 + 0.25 * cOnda(s.x, 0.12, px)) : h < 0.68 ? mix(${lin('#6f8f42')}, ${lin('#c9a53f')}, 0.5 + 0.5 * cOnda(s.x, 0.3, px)) : h < 0.82 ? mix(pasto, ${lin('#7fa04c')}, 0.6) : mix(${lin('#7a6447')}, ${lin('#8aa552')}, 0.5 + 0.5 * cOnda(s.x, 0.21, px) * cOnda(s.y, 0.21, px));
          col = mix(c * mix(1.0, grano, 0.6), ${lin('#a5936f')} * grano, cLinea(min(en.x, en.y), 0.045, px));
        } else col = pasto;
      }
      // pasto junto a las vías, patios de tierra, césped
      if (max(abs(p.x), abs(p.y)) < 100.0) {
        vec4 marca = textureLod(cMarca, vec2(p.x, -p.y) / 200.0 + 0.5, log2(max(px * ${f(marks.size / 200)}, 1.0)));
        col = mix(col, pasto, marca.r);
        col = mix(col, mix(pasto, ${lin('#87994f')} * grano, 0.4), marca.b);
        col = mix(col, ${lin('#a08a66')} * grano, smoothstep(0.25, 0.75, marca.g + (grano - 1.0) * 0.35));
      }
      // la ribera: barro, camino de sirga y pasto alto
      float w = cAgua(p);
      if (w < 2.4) {
        col = mix(col, pasto * 0.9, 1.0 - smoothstep(1.9, 2.3, w + (grano - 1.0) * 0.5));
        col = mix(col, ${lin('#a8946f')} * grano, cLinea(abs(w - 1.62), 0.1, px + 0.03) * 0.85);
        col = mix(col, ${lin('#6f6a45')}, 1.0 - smoothstep(1.08, 1.3, w));
      }
      // los caminos: huellas claras y un lomo de pasto en el medio
      float s = 0.05 * sin((d - ${f(R0)}) * 0.11), aa = mod(a - s, 0.785398) - 0.392699;
      float eje = abs(d * sin(aa)), ancho = 0.2;
      if (a > ${f(FROM)} + s - 0.004 && a < ${f(TO)} + s + 0.004) {
        float v = abs(d - 45.0 - 2.0 * sin(3.0 * a + 0.6) - 1.2 * sin(5.0 * a + 2.0));
        if (v < eje) { eje = v; ancho = 0.17; }
      }
      if (d > ${f(R0)} && d < 260.0) {
        float borde = eje + (grano - 1.0) * 0.06;
        col = mix(col, pasto, 0.85 * (1.0 - smoothstep(ancho + 0.08, ancho + 0.2, borde)));
        vec3 tierra = ${lin('#b7a37e')} * mix(1.0, grano, 0.8) * (1.0 - 0.2 * cLinea(abs(eje - 0.095), 0.03, px));
        tierra = mix(tierra, pasto, 0.45 * cLinea(eje, 0.028, px));
        col = mix(col, tierra, cLinea(borde, ancho, max(px, 0.03)));
      }
      return col;
    }`;
  /** Viste `mat` con el campo. */
  const dress = (mat) => {
    const base = mat.onBeforeCompile;
    mat.onBeforeCompile = (s) => {
      base(s);
      Object.assign(s.uniforms, uniforms);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${glsl}`).replace('#include <map_fragment>', `
        vec2 cP = adPos.xz;
        diffuseColor.rgb *= campoDe(map, cP, dFdx(cP), dFdy(cP));`);
    };
    mat.customProgramCacheKey = () => 'campo-elendel';
    return mat;
  };
  return { G, sway, ringAt, radial, ring, toRoad, block, blocks, parcel, edges, plot, PLOTS, glsl, uniforms, dress, FROM, TO, hash };
}

/** La lámina de marcas (200 × 200 unidades): rojo = pasto, verde = tierra pisada, azul = césped. Se dibuja mientras se arma la ciudad. */
export function markings(THREE) {
  const N = LITE ? 512 : 1024, c = document.createElement('canvas'), K = N / 200;
  c.width = c.height = N;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, N, N);
  g.globalCompositeOperation = 'lighter';
  g.lineCap = g.lineJoin = 'round';
  const texture = new THREE.CanvasTexture(c), at = ([x, z]) => [(x + 100) * K, (z + 100) * K], TONE = { pasto: '255,0,0', tierra: '0,255,0', cesped: '0,0,255' };
  return {
    texture, size: N,
    line(pts, kind, w, alpha = 1) {
      g.strokeStyle = `rgba(${TONE[kind]},${alpha})`;
      g.lineWidth = w * K;
      g.beginPath();
      pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(p)));
      g.stroke();
    },
    spot(x, z, rad, kind, alpha = 1) {
      const [X, Z] = at([x, z]), s = g.createRadialGradient(X, Z, 0, X, Z, rad * K);
      s.addColorStop(0, `rgba(${TONE[kind]},${alpha})`);
      s.addColorStop(0.62, `rgba(${TONE[kind]},${alpha * 0.9})`);
      s.addColorStop(1, `rgba(${TONE[kind]},0)`);
      g.fillStyle = s;
      g.beginPath();
      g.arc(X, Z, rad * K, 0, TAU);
      g.fill();
    },
  };
}

/* ---------- las piezas ---------- */

export function rural(THREE, { Pieza, place, mats, lam }) {
  const DS = THREE.DoubleSide;
  const boards = (seed, [a, b, c]) => canvasTexture(THREE, 128, 128, (g) => {
    const r = rng(seed);
    for (let i = 0; i < 10; i++) {
      const k = 0.82 + r() * 0.34;
      g.fillStyle = `rgb(${a * k},${b * k},${c * k})`;
      g.fillRect(i * 12.8, 0, 12.8, 128);
      g.fillStyle = 'rgba(20,10,6,0.55)';
      g.fillRect(i * 12.8, 0, 1.2, 128);
      for (let j = 0; j < 8; j++) {
        g.fillStyle = `rgba(${r() < 0.6 ? '30,14,8' : '255,225,190'},${r() * 0.18})`;
        g.fillRect(i * 12.8 + 1 + r() * 11, r() * 128, 1, 14 + r() * 40);
      }
    }
  }, { repeat: [1 / 3, 1 / 3] });
  const straw = canvasTexture(THREE, 128, 128, (g) => {
    const r = rng('la-paja');
    g.fillStyle = '#9a8353';
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '84,60,22' : '250,226,150'},${r() * 0.4})`;
      g.fillRect(r() * 128, r() * 128, 1.2, 5 + r() * 12);
    }
    for (let j = 0; j < 4; j++) {
      g.fillStyle = 'rgba(70,48,18,0.22)';
      g.fillRect(0, j * 32, 128, 3);
    }
  }, { repeat: [1 / 2.4, 1 / 2.4] });
  // el cerco vivo: manojos de hojas, claros arriba de otros oscuros
  const leaves = canvasTexture(THREE, 128, 128, (g) => {
    const r = rng('el-seto');
    g.fillStyle = '#35502a';
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i++) {
      const x = r() * 128, y = r() * 128, k = i / 900, s = 3 + r() * 4;
      g.fillStyle = `rgb(${46 + k * 62 + r() * 18},${72 + k * 66 + r() * 20},${34 + k * 26})`;
      for (const [a, b] of [[0, 0], [128, 0], [-128, 0], [0, 128], [0, -128]]) {
        g.beginPath();
        g.ellipse(x + a, y + b, s, s * 0.55, r() * 3, 0, 6.3);
        g.fill();
      }
    }
  }, { repeat: [1 / 0.42, 1 / 0.42] });
  Object.assign(mats, {
    seto: lam({ map: leaves, side: DS }),
    granero: lam({ map: boards('el-granero', [150, 58, 44]), side: DS }),
    tablas: lam({ map: boards('las-tablas', [142, 116, 86]), side: DS }),
    paja: lam({ map: straw, side: DS }),
    junco: lam({ color: '#6f8240', side: DS }),
    lana: lam({ color: '#e6dcc6' }), pardo: lam({ color: '#8a5a3a' }), oscuro: lam({ color: '#3a2c26' }),
  });

  /** Techo a dos aguas y sus hastiales, sobre un muro de `w` × `d` que termina en `y`. */
  const roof = (p, mat, wall, w, d, y, h, x = 0, z = 0, over = 0.45) => {
    p.along(mat, [[d / 2 + over, -over * (h / (d / 2))], [0, h], [-d / 2 - over, -over * (h / (d / 2))], [-d / 2 - over, 0.22 - over * (h / (d / 2))], [0, h + 0.26], [d / 2 + over, 0.22 - over * (h / (d / 2))]], x - w / 2 - over, x + w / 2 + over, 0, y, z);
    return p.along(wall, [[d / 2, 0], [0, h - 0.04], [-d / 2, 0]], x - w / 2, x + w / 2, 0, y, z);
  };
  /** Una ventana con su marco, dos planos apenas despegados del muro; `side` la pone en el costado este. */
  const pane = (p, x, y, z, w = 0.9, h = 1.15, side = false) => {
    const ry = side ? Math.PI / 2 : z < 0 ? Math.PI : 0, nx = side ? 1 : 0, nz = side ? 0 : Math.sign(z);
    const flat = (mat, W, H, up, o) => p.add(mat, new THREE.PlaneGeometry(W, H).translate(0, H / 2, 0), place(x + nx * o, y + up, z + nz * o, ry));
    flat('claro', w + 0.26, h + 0.26, -0.13, 0.05);
    return flat('vidriera', w, h, 0, 0.09);
  };
  const stack = (p, x, y, z, h) => p.box('liso', 0.8, h, 0.8, x, y, z).box('claro', 1, 0.2, 1, x, y + h, z);
  const fence = (p, a, b) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 2.6)), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (let i = 0; i <= n; i++) p.box('madera', 0.16, 1.15, 0.16, a[0] + ((b[0] - a[0]) * i) / n, 0, a[1] + ((b[1] - a[1]) * i) / n);
    for (const y of [0.45, 0.88]) p.box('madera', len, 0.11, 0.07, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, ry);
    return p;
  };

  /** Casa de pueblo. */
  function cottage(i = 0) {
    const W = 8.4 + (i % 3) * 0.8, D = 6, H = i % 4 === 3 ? 5.4 : 3.2, wall = ['blanco', 'liso', 'piedra'][i % 3], p = new Pieza().box('piedra', W + 0.2, 0.5, D + 0.2).box(wall, W, H, D);
    roof(p, ['paja', 'teja', 'pizarra', 'teja'][i % 4], wall, W, D, H, 3);
    for (const s of [-1, 1]) for (const x of [-W / 3.1, W / 3.1]) for (let y = 1.1; y < H - 1; y += 2.5) pane(p, x, y, (s * D) / 2);
    p.box('claro', 1.4, 2.4, 0.26, 0, 0.1, D / 2).box(['rojo', 'azulado', 'verdura'][i % 3], 1.05, 2.1, 0.34, 0, 0.1, D / 2).box('piedra', 1.8, 0.25, 0.9, 0, 0, D / 2 + 0.5);
    return stack(p, W / 2 - 1.1, H + 0.6, 0, 3.3);
  }
  /** Casa de chacra: dos pisos, ala baja y galería. */
  function farmhouse(i = 0) {
    const wall = i % 2 ? 'blanco' : 'liso', top = i % 2 ? 'teja' : 'pizarra', p = new Pieza().box('piedra', 11.4, 0.6, 7.4).box(wall, 11, 5.6, 7).box(wall, 6, 3, 5.4, -8, 0, -0.6);
    roof(p, top, wall, 11, 7, 5.6, 3.4);
    roof(p, top, wall, 6, 5.4, 3, 2.3, -8, -0.6);
    for (const s of [-1, 1]) for (const x of [-3.7, 0, 3.7]) for (const y of [1.2, 3.8]) if (x || y > 2 || s < 0) pane(p, x, y, s * 3.5, 1, 1.3);
    for (const y of [1.2, 3.8]) pane(p, 5.5, y, 0, 1, 1.3, true);
    pane(p, -8, 1.1, 2.1);
    p.box('tronco', 1.2, 2.3, 0.2, 0, 0.3, 3.5).box('tablas', 8, 0.35, 2.2, 0, 0, 4.6);
    p.along(top, [[5.9, 2.5], [3.5, 3.3], [3.5, 3.5], [5.9, 2.7]], -4.2, 4.2, 0, 0);
    for (const x of [-3.84, -1.4, 1.4, 3.84]) p.box('claro', 0.2, 2.4, 0.2, x, 0.3, 5.54);
    return stack(stack(p, -4.4, 6.4, 0, 3.6), 4.4, 6.4, 0, 3.6);
  }
  /** Granero de techo quebrado, con el silo al lado. */
  function barn(i = 0) {
    const mat = i % 3 === 2 ? 'tablas' : 'granero', W = 14, D = 9, H = 4.4, cut = [[4.9, -0.3], [3.3, 2.7], [0, 4.4], [-3.3, 2.7], [-4.9, -0.3]], p = new Pieza().box('piedra', W + 0.2, 0.6, D + 0.2).box(mat, W, H, D);
    p.along(mat, cut.map(([a, b]) => [a * 0.92, b * 0.97]), -W / 2, W / 2, 0, H);
    p.along(i % 2 ? 'pizarra' : 'chapa', [...cut, ...cut.map(([a, b]) => [a, b + 0.24]).reverse()], -W / 2 - 0.5, W / 2 + 0.5, 0, H);
    for (const s of [-1, 1]) {
      const x = (s * W) / 2;
      p.box('claro', 0.16, 3.7, 3.9, x, 0, 0).box(mat, 0.24, 3.4, 3.5, x, 0.1, 0).box('claro', 0.3, 3.4, 0.14, x, 0.1, 0);
      for (const k of [-1, 1]) p.beam('claro', [x + s * 0.13, 0.2, k * 0.1], [x + s * 0.13, 3.4, k * 1.7], 0.07);
      p.box('claro', 0.16, 1.7, 1.6, x, H + 0.7, 0).box('oscuro', 0.24, 1.4, 1.3, x, H + 0.85, 0);
    }
    for (const x of [-4.4, 0, 4.4]) for (const s of [-1, 1]) p.box('claro', 1.3, 1.1, 0.12, x, 2, (s * D) / 2).box('oscuro', 1, 0.8, 0.18, x, 2.15, (s * D) / 2);
    if (i % 2 === 0) p.lathe('tablas', [[2, 0], [2, 8.4]], W / 2 - 1.5, 0, -D / 2 - 2.5, 14).lathe('chapa', [[2.2, 8.4], [1.2, 9.7], [0, 10.3]], W / 2 - 1.5, 0, -D / 2 - 2.5, 14);
    return p;
  }
  const shed = (i = 0) => roof(new Pieza().box(i % 2 ? 'tablas' : 'granero', 3, 2.1, 2.4).box('oscuro', 0.9, 1.7, 0.1, 0.4, 0, 1.2), i % 3 ? 'chapa' : 'teja', i % 2 ? 'tablas' : 'granero', 3, 2.4, 2.1, 0.9, 0, 0, 0.25);
  function greenhouse() {
    const p = new Pieza().box('liso', 7, 0.7, 3.4).box('cristal', 6.9, 1.4, 3.3, 0, 0.7);
    p.along('cristal', [[1.7, 0], [0, 1.3], [-1.7, 0]], -3.5, 3.5, 0, 2.1);
    for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) p.box('blanco', 0.1, 1.5, 0.1, -3.45 + i * 1.38, 0.7, s * 1.68).beam('blanco', [-3.45 + i * 1.38, 2.15, s * 1.7], [-3.45 + i * 1.38, 3.45, 0], 0.05);
    return p.box('blanco', 7.1, 0.12, 0.14, 0, 3.4);
  }
  const haystack = () => new Pieza().lathe('paja', [[1.85, 0], [1.9, 0.7], [1.5, 1.7], [0.7, 2.6], [0, 2.95]], 0, 0, 0, 9);
  /** Gavilla: un atado de espigas parado. */
  const stook = () => new Pieza().lathe('paja', [[0.75, 0], [0.32, 1.1], [0.6, 1.85]], 0, 0, 0, 5);
  function cow() {
    const p = new Pieza().box('pardo', 2, 0.95, 0.85, 0, 0.75).box('lana', 0.6, 1.01, 0.91, -0.25, 0.72).beam('pardo', [0.9, 1.4, 0], [1.4, 1.75, 0], 0.24).box('pardo', 0.75, 0.42, 0.4, 1.65, 1.5).box('lana', 0.2, 0.3, 0.36, 2, 1.52);
    for (const x of [-0.75, 0.75]) for (const z of [-0.28, 0.28]) p.box('oscuro', 0.2, 0.8, 0.2, x, 0, z);
    return p.beam('lana', [1.55, 1.9, -0.18], [1.65, 2.15, -0.38], 0.05).beam('lana', [1.55, 1.9, 0.18], [1.65, 2.15, 0.38], 0.05);
  }
  function sheep() {
    const p = new Pieza().add('lana', new THREE.IcosahedronGeometry(0.72, 1).scale(1.15, 0.8, 0.8), place(0, 0.95, 0)).box('oscuro', 0.5, 0.36, 0.3, 0.98, 1.05);
    for (const x of [-0.4, 0.4]) for (const z of [-0.22, 0.22]) p.box('oscuro', 0.13, 0.55, 0.13, x, 0, z);
    return p;
  }
  /** Carro de heno con su caballo; avanza hacia +x. */
  function wain() {
    const p = new Pieza().box('madera', 3.6, 0.22, 1.7, -1.6, 0.95);
    for (const s of [-1, 1]) {
      p.box('madera', 3.6, 0.6, 0.1, -1.6, 1.15, s * 0.85).beam('madera', [0.2, 1, s * 0.45], [2.9, 1.15, s * 0.42], 0.06);
      for (const x of [-2.6, -0.5]) p.add('oscuro', new THREE.TorusGeometry(0.58, 0.09, 4, 10), place(x, 0.66, s * 1)).box('madera', 1.1, 0.09, 0.06, x, 0.62, s).box('madera', 0.09, 1.1, 0.06, x, 0.1, s);
    }
    p.add('paja', new THREE.IcosahedronGeometry(1, 1).scale(1.75, 0.95, 0.95), place(-1.6, 1.75, 0));
    p.box('pardo', 1.7, 0.75, 0.62, 2.6, 1.05).beam('pardo', [3.3, 1.6, 0], [3.8, 2.3, 0], 0.22).box('pardo', 0.66, 0.32, 0.28, 4.05, 2.2).beam('oscuro', [3.15, 1.85, 0], [3.62, 2.5, 0], 0.09).beam('oscuro', [1.75, 1.7, 0], [1.5, 0.9, 0], 0.09);
    for (const x of [1.95, 3.25]) for (const z of [-0.2, 0.2]) p.box('oscuro', 0.17, 1.1, 0.17, x, 0, z);
    return p.box('azulado', 0.45, 0.8, 0.5, 0, 1.4).add('lana', new THREE.IcosahedronGeometry(0.2, 0), place(0, 2.4, 0)).box('madera', 0.55, 0.08, 0.55, 0, 2.55);
  }
  /** Molino de viento, sin las aspas: van en (0, 13.4, 3.6) y giran aparte. */
  function mill() {
    const p = new Pieza().lathe('piedra', [[4.4, 0], [4.1, 2.6]], 0, 0, 0, 14).lathe('blanco', [[4, 2.6], [2.7, 11.8]], 0, 0, 0, 14).lathe('tablas', [[5, 3.4], [5, 3.65], [3.6, 3.65]], 0, 0, 0, 14);
    for (let i = 0; i < 14; i++) p.box('madera', 0.12, 0.9, 0.12, Math.cos((i / 14) * TAU) * 4.85, 3.6, Math.sin((i / 14) * TAU) * 4.85);
    p.lathe('madera', [[4.92, 4.4], [4.92, 4.52], [4.8, 4.52]], 0, 0, 0, 14).lathe('pizarra', [[3.05, 11.7], [3, 12.3], [2.3, 14.2], [0.9, 15.6], [0, 15.9]], 0, 0, 0, 14);
    for (const [y, a] of [[6, 0.7], [9, -0.6], [6.4, 3.4], [9.2, 2.2]]) p.box('luz', 0.7, 1, 0.24, Math.sin(a) * (4.42 - y * 0.141), y, Math.cos(a) * (4.42 - y * 0.141), a);
    p.box('tronco', 1.4, 2.4, 0.4, 0, 0, 4.2);
    return p.beam('tronco', [0, 13.4, 1], [0, 13.4, 3.8], 0.28);
  }
  /** Las aspas, en el plano xy. */
  function sails() {
    const p = new Pieza();
    for (let i = 0; i < 4; i++) {
      const w = new Pieza().box('tronco', 0.26, 9.6, 0.2, 0, 0, 0).add('lonas', new THREE.PlaneGeometry(1.75, 7.4).translate(0.95, 5.7, 0.02));
      for (let k = 0; k < 6; k++) w.box('madera', 1.9, 0.09, 0.09, 0.95, 2 + k * 1.47, 0.02);
      w.box('madera', 0.09, 7.5, 0.09, 1.85, 1.95, 0.02);
      for (const g of Object.values(w.parts).flat()) g.applyMatrix4(new THREE.Matrix4().makeRotationZ((i * Math.PI) / 2));
      p.absorb(w, 0, 0, 0);
    }
    return p;
  }
  /** El salón del pueblo, con su campanario. */
  function hall() {
    const p = new Pieza().box('piedra', 14, 0.7, 8).box('caliza', 13.4, 5, 7.4, 0, 0.4);
    roof(p, 'pizarra', 'caliza', 13.4, 7.4, 5.4, 4.2);
    for (const s of [-1, 1]) for (const x of [-4.4, -1.4, 1.6, 4.6]) pane(p, x, 1.8, s * 3.7, 1.1, 2.4);
    p.box('caliza', 3.8, 11, 3.8, -8, 0).box('claro', 4.3, 0.4, 4.3, -8, 11).box('caliza', 3.2, 2.6, 3.2, -8, 11.4).box('oscuro', 3.3, 1.6, 1.4, -8, 11.8).box('oscuro', 1.4, 1.6, 3.3, -8, 11.8);
    return p.lathe('cobre', [[2.7, 14], [1.7, 16], [0.5, 19.5], [0, 21.5]], -8, 0, 0, 4).box('tronco', 1.6, 2.8, 0.3, -8, 0.4, 1.9);
  }
  function well() {
    const p = new Pieza().lathe('piedra', [[1.1, 0], [1.1, 1], [0.8, 1], [0.8, 0.5], [0, 0.5]], 0, 0, 0, 10);
    for (const x of [-0.94, 0.94]) p.box('madera', 0.12, 1.65, 0.12, x, 0.95);
    return p.along('teja', [[0.9, 0], [0, 0.7], [-0.9, 0], [-0.9, 0.12], [0, 0.85], [0.9, 0.12]], -1.3, 1.3, 0, 2.5);
  }
  /** Poste de telégrafo; los cables salen de los extremos de la cruceta, a 6,6 m. */
  const pole = () => new Pieza().box('tronco', 0.22, 7.2, 0.22).box('tronco', 0.14, 0.16, 2, 0, 6.4).box('blanco', 0.12, 0.2, 0.12, 0, 6.55, -0.85).box('blanco', 0.12, 0.2, 0.12, 0, 6.55, 0.85);

  return { cottage, farmhouse, barn, shed, greenhouse, haystack, stook, cow, sheep, wain, mill, sails, hall, well, pole, fence };
}

/**
 * Un cerco vivo o una pirca que sigue `pts` ([x, y, z] del mundo): dos caras y
 * el lomo, con el alto y el ancho desparejos.
 */
export function hedge(THREE, pts, { w = 0.055, h = 0.14, rough = 0.35 }, r) {
  const pos = [];
  let prev = null;
  pts.forEach(([x, y, z], i) => {
    const [ax, , az] = pts[Math.max(0, i - 1)], [bx, , bz] = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l;
    const W = w * (1 + (r() - 0.5) * rough), H = h * (1 + (r() - 0.5) * rough), end = i === 0 || i === pts.length - 1 ? 0.35 : 1;
    const row = [[1.15, -0.03], [0.7, H * end], [-0.7, H * end], [-1.15, -0.03]].map(([k, up]) => [x + nx * k * W, y + up, z + nz * k * W]);
    if (prev) for (let j = 0; j < 3; j++) pos.push(...prev[j], ...prev[j + 1], ...row[j], ...row[j], ...prev[j + 1], ...row[j + 1]);
    prev = row;
  });
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), tone = new Float32Array(pos.length / 3), top = pts[0][1] + h * 0.5;
  for (let i = 0; i < tone.length; i++) {
    const s = Math.sin(pos[i * 3] * 91.7 + pos[i * 3 + 2] * 57.3) * 4371.3;
    tone[i] = (0.78 + (s - Math.floor(s)) * 0.4) * (pos[i * 3 + 1] > top ? 1.12 : 0.8);
  }
  geo.userData.tone = tone;
  return geo;
}

