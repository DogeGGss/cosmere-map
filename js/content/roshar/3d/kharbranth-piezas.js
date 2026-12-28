/**
 * Las piezas de Kharbranth: casas cuadradas de techo plano, revocadas y
 * pintadas de colores vivos, campanarios, el Cónclave tallado en la roca, el
 * faro, los muelles y los barcos. También cómo queda todo eso destruido.
 */
import { canvasTexture, LITE } from '../../../views/scene3d.js';
import { toolkit, oct, ngon, blocks, flagstones, scaled } from '../../../art/piezas3d.js';
import { rng } from '../../../art/random.js';
import { kitMaterial, Kit } from './llanuras-avios.js';

const { sin, cos, PI, abs, min, max, floor } = Math;
const TAU = PI * 2;
/** Lo que mide un piso, y también el ancho de cada ventana pintada en las fachadas. */
export const STOREY = 1.25;

/* ---------- las fachadas ---------- */

const COLS = 8, ROWS = 4, S = 128;
/**
 * El revoque va en gris: lo tiñe el color de cada casa. Lo que tiene color
 * (marcos, postigos, puertas, vidrios) queda como está. Abajo, las puertas;
 * arriba, tres pisos de ventanas.
 */
function facades(THREE) {
  const t = canvasTexture(THREE, COLS * S, ROWS * S, (g, w, h) => {
    const r = rng('kh-fachadas'), grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
    g.fillStyle = grey(236);
    g.fillRect(0, 0, w, h);
    // manchas del revoque y chorreaduras de crem
    for (let i = 0; i < 900; i++) {
      const x = r() * w, y = r() * h, a = 14 + r() * 80, b = 6 + r() * 40;
      g.fillStyle = grey(r() < 0.45 ? 255 : 176, 0.05 + r() * 0.07);
      for (const dx of [0, -w]) for (const dy of [0, -h]) g.fillRect(x + dx, y + dy, a, b);
    }
    const FRAME = '#e9d9b4', DARK = '#26333f', WOOD = ['#6d4428', '#805634', '#4f6b70', '#7a3a2c', '#5d6b3c'];
    const pane = (x, y, a, b, arch) => {
      const path = (k) => {
        g.beginPath();
        if (arch) g.arc(x + a / 2, y + a / 2, a / 2 + k, PI, 0);
        else g.rect(x - k, y - k, a + 2 * k, b + 2 * k);
        g.lineTo(x + a + k, y + b + k);
        g.lineTo(x - k, y + b + k);
        g.closePath();
      };
      g.fillStyle = FRAME;
      path(6);
      g.fill();
      const gr = g.createLinearGradient(0, y, 0, y + b);
      gr.addColorStop(0, '#141c26');
      gr.addColorStop(0.75, DARK);
      gr.addColorStop(1, '#42586a');
      g.fillStyle = gr;
      path(0);
      g.fill();
      g.fillStyle = FRAME;
      g.fillRect(x + a / 2 - 1.5, y + 2, 3, b - 2);
      if (!arch) g.fillRect(x, y + b * 0.45, a, 3);
      g.fillStyle = 'rgba(20,20,20,0.28)'; // la sombra bajo el alféizar
      g.fillRect(x - 6, y + b + 6, a + 12, 5);
    };
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const x = i * S, y = (ROWS - 1 - j) * S, wood = WOOD[floor(r() * WOOD.length)];
      if (j) {
        // la línea del piso
        g.fillStyle = grey(255, 0.55);
        g.fillRect(x, y + 118, S, 5);
        g.fillStyle = grey(110, 0.4);
        g.fillRect(x, y + 123, S, 5);
        const kind = (i * 3 + j * 5) % 6;
        if (kind === 0) pane(x + 18, y + 34, 32, 44), pane(x + 78, y + 34, 32, 44);
        else if (kind === 1) {
          pane(x + 42, y + 26, 44, 60);
          for (const [a, f] of [[14, 1], [92, 0]]) {
            g.fillStyle = wood;
            g.fillRect(x + a, y + 26, 22, 60);
            g.fillStyle = 'rgba(255,240,210,0.2)';
            for (let k = 0; k < 7; k++) g.fillRect(x + a + 2, y + 30 + k * 8, 18, 3);
          }
        } else if (kind === 2) pane(x + 44, y + 24, 40, 62, true);
        else if (kind === 3) {
          // guarda pintada: rombos claros
          pane(x + 46, y + 40, 36, 42);
          g.fillStyle = FRAME;
          for (let k = 0; k < 8; k++) {
            g.beginPath();
            g.moveTo(x + k * 16, y + 14);
            g.lineTo(x + k * 16 + 8, y + 6);
            g.lineTo(x + k * 16 + 16, y + 14);
            g.lineTo(x + k * 16 + 8, y + 22);
            g.fill();
          }
        } else if (kind === 4) for (const k of [12, 50, 88]) pane(x + k, y + 32, 28, 50, true);
        else {
          pane(x + 36, y + 22, 56, 70);
          // balcón de madera
          g.fillStyle = wood;
          g.fillRect(x + 22, y + 74, 84, 7);
          for (let k = 0; k < 11; k++) g.fillRect(x + 24 + k * 7.7, y + 74, 3, 30);
          g.fillRect(x + 20, y + 102, 88, 8);
        }
      } else {
        g.fillStyle = grey(120, 0.35); // el zócalo, gastado por las lluvias
        g.fillRect(x, y + 104, S, 24);
        const kind = i % 4;
        if (kind === 0 || kind === 3) {
          const arch = kind === 0;
          g.fillStyle = FRAME;
          g.beginPath();
          if (arch) g.arc(x + 44, y + 52, 26, PI, 0);
          else g.moveTo(x + 18, y + 26), g.lineTo(x + 70, y + 26);
          g.lineTo(x + 70, y + S);
          g.lineTo(x + 18, y + S);
          g.fill();
          g.fillStyle = wood;
          g.beginPath();
          if (arch) g.arc(x + 44, y + 52, 19, PI, 0);
          else g.moveTo(x + 25, y + 34), g.lineTo(x + 63, y + 34);
          g.lineTo(x + 63, y + S);
          g.lineTo(x + 25, y + S);
          g.fill();
          g.fillStyle = 'rgba(20,12,6,0.4)';
          for (const k of [36, 44, 52]) g.fillRect(x + k, y + 40, 2, 88);
          pane(x + 90, y + 44, 24, 34);
        } else if (kind === 1) {
          // una tienda abierta a la calle, con toldo a rayas
          g.fillStyle = '#1d1a1c';
          g.fillRect(x + 10, y + 44, 108, 84);
          g.fillStyle = '#8a6238';
          g.fillRect(x + 10, y + 92, 74, 36);
          for (let k = 0; k < 9; k++) {
            g.fillStyle = ['#d8a23c', '#b8452f', '#7f9a4a', '#e6d3a4'][floor(r() * 4)];
            g.beginPath();
            g.arc(x + 16 + k * 7.8, y + 90, 5, 0, TAU);
            g.fill();
          }
          for (let k = 0; k < 8; k++) {
            g.fillStyle = k % 2 ? FRAME : wood;
            g.fillRect(x + 4 + k * 15, y + 26, 15, 26);
          }
        } else {
          pane(x + 14, y + 40, 40, 44);
          pane(x + 74, y + 40, 40, 44);
        }
      }
    }
  }, { repeat: [1, 1] });
  t.repeat.set(1 / (COLS * STOREY), 1 / (ROWS * STOREY));
  return t;
}

/**
 * El material de lo pintado: el color de cada copia tiñe sólo el gris; de
 * lejos la textura se lee un poco más borrosa, para que las ventanas no
 * chispeen; y cada casa corre sus ventanas unas columnas.
 */
function painted(THREE, map, { shift = 0, fade = 0, soot = false, extra = {} } = {}) {
  const mat = new THREE.MeshLambertMaterial({ map, ...extra });
  mat.onBeforeCompile = (s) => {
    if (shift) s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_INSTANCING
        vMapUv.x += floor(fract(sin(dot(instanceMatrix[3].xz, vec2(41.31, 17.73))) * 274.93) * ${shift}.0) / ${shift}.0;
      #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <map_fragment>', `
        vec2 kbStep = fwidth(vMapUv) * vec2(textureSize(map, 0));
        vec4 kbTex = texture2D(map, vMapUv, clamp(log2(max(max(kbStep.x, kbStep.y), 1.0)) * 0.85, 0.0, 1.45));
        diffuseColor *= kbTex;`)
      .replace('#include <color_fragment>', `
        #ifdef USE_COLOR
          float kbHue = abs(kbTex.r - kbTex.b) / (max(kbTex.r, kbTex.b) + 0.02);
          vec3 kbTint = ${fade ? `mix(vColor, vec3(0.7, 0.58, 0.42) * (0.45 + 0.8 * dot(vColor, vec3(0.3, 0.6, 0.1))), ${fade.toFixed(2)})` : 'vColor'};
          diffuseColor.rgb *= mix(kbTint, vec3(1.0), smoothstep(0.06, 0.2, kbHue))${soot ? ' * 0.62' : ''};
        #endif`);
  };
  mat.customProgramCacheKey = () => `kharbranth-${shift}-${fade}-${soot}`;
  return mat;
}

export function kharbranthKit(THREE, { ruined = false } = {}) {
  const { Pieza, V, place } = toolkit(THREE);
  const lam = (o) => new THREE.MeshLambertMaterial(o);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const stone = (color, seed, size, o) => painted(THREE, scaled(blocks(THREE, color, seed, { size: 256, ...o }), size));
  const soot = (hex, k = 0.62) => (ruined ? `#${new THREE.Color(hex).lerp(new THREE.Color('#8f8a8c'), 0.45).multiplyScalar(k).getHexString()}` : hex);

  /** Tela de velas y toldos: paños cosidos, en gris para teñirlos. */
  const sail = canvasTexture(THREE, 128, 128, (g) => {
    const r = rng('kh-vela');
    g.fillStyle = '#ececec';
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '150,150,150'},${0.05 + r() * 0.08})`;
      g.fillRect(r() * 128, r() * 128, 4 + r() * 40, 2 + r() * 10);
    }
    g.fillStyle = 'rgba(110,110,110,0.45)';
    for (let x = 0; x < 128; x += 32) g.fillRect(x, 0, 2, 128);
  }, { repeat: [1, 1] });

  /** Revoque liso, en gris: el murete de cada azotea va del color de su casa. */
  const plaster = canvasTexture(THREE, 128, 128, (g) => {
    const r = rng('kh-revoque');
    g.fillStyle = '#e6e6e6';
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '150,150,150'},${0.05 + r() * 0.08})`;
      g.fillRect(r() * 128, r() * 128, 6 + r() * 30, 3 + r() * 16);
    }
  }, { repeat: [1, 1] });

  const mats = {
    fachada: painted(THREE, facades(THREE), { shift: COLS, fade: ruined ? 0 : 0.2, soot: ruined }),
    azotea: painted(THREE, scaled(blocks(THREE, '#e2e2e2', 'kh-azotea', { rows: 9, cols: 9, vary: 0.07, gap: 2, size: 256 }), 2.6), { fade: ruined ? 0 : 0.62 }),
    piedra: stone(soot('#b9a583'), 'kb-piedra', 3.2, { vary: 0.09 }),
    claro: stone(soot('#eadfc3', 0.68), 'kb-claro', 3.4, { rows: 3, cols: 2, vary: 0.04, gap: 2 }),
    muro: stone(soot('#a39177'), 'kb-muro', 3, { rows: 10, cols: 6, vary: 0.085, size: 320 }),
    calle: painted(THREE, scaled(flagstones(THREE, soot('#bda98a'), 'kb-calle', 11), 4)),
    ralinsa: painted(THREE, scaled(flagstones(THREE, soot('#e0d0ab', 0.68), 'kb-ralinsa', 10), 3.6)),
    revoque: painted(THREE, scaled(plaster, 3), { fade: ruined ? 0 : 0.2 }),
    agua: lam({ color: soot('#6b9296') }),
    teja: stone(soot('#a96046'), 'kb-teja', 1.1, { rows: 6, cols: 6, vary: 0.12, slate: true, size: 192 }),
    pizarra: stone(soot('#6f7f8c'), 'kb-pizarra', 2, { rows: 6, cols: 6, vary: 0.1, slate: true, size: 192 }),
    bronce: std({ color: soot('#d9a64a'), roughness: 0.36, metalness: 0.4, emissive: '#5a3208', emissiveIntensity: ruined ? 0 : 0.5 }),
    vidrio: lam({ color: ruined ? '#0f0b0d' : '#3b4046' }),
    hueco: lam({ color: ruined ? '#0d0a0b' : '#241c18' }),
    madera: painted(THREE, scaled(blocks(THREE, soot('#a98a63', 0.55), 'kb-madera', { rows: 10, cols: 1, vary: 0.13, gap: 1, size: 192 }), 2.2)),
    oscuro: lam({ color: soot('#4a3424', 0.68) }),
    casco: painted(THREE, (() => {
      const t = blocks(THREE, '#8a5f3c', 'kb-casco', { rows: 12, cols: 2, vary: 0.12, gap: 2, size: 256 });
      return scaled(t, 2.6);
    })(), { extra: { side: THREE.DoubleSide } }),
    vela: painted(THREE, scaled(sail, 1.6), { extra: { side: THREE.DoubleSide } }),
    faro: lam({ color: ruined ? '#1a1416' : '#fff0b8', emissive: ruined ? '#000000' : '#ffca5a', emissiveIntensity: 1.1 }),
    avios: kitMaterial(THREE),
  };
  for (const [name, m] of Object.entries(mats)) m.name = name;
  const UNTINTED = new Set(['claro', 'piedra', 'muro', 'bronce', 'vidrio', 'madera', 'oscuro', 'casco', 'teja', 'pizarra', 'calle', 'agua', 'hueco']);

  const piece = (fn) => {
    const p = new Pieza();
    fn(p);
    return p;
  };
  /** Muchas copias de una pieza: el color de cada una sólo va a lo que se pinta. */
  const spread = (root, p, list, { shadow = true } = {}) => {
    const g = p.instances(mats, list);
    for (const m of [...g.children]) {
      if (UNTINTED.has(m.material.name)) m.instanceColor = null;
      if (!shadow) m.castShadow = false;
      root.add(m);
    }
    return g;
  };

  /* ---------- las casas: el frente mira a +z ---------- */

  const walls = (p, w, h, d, x = 0, y = 0, z = 0) => p.prism('fachada', oct(w, d), y, h, x, z, { cap: false });
  /** Techo plano con su murete, un poco salido. */
  const deck = (p, w, d, x, y, z, lip = 0.24) => {
    p.box('claro', w - 0.05, 0.1, d + 0.12, x, y - 0.3, z); // la moldura
    p.prism('azotea', oct(w - 0.03, d + 0.05), y - 0.05, 0.07, x, z);
    p.rim('revoque', oct(w - 0.03, d + 0.05), oct(w - 0.2, d - 0.16), y + 0.02, lip, x, z);
    return LITE ? p : p.rim('claro', oct(w - 0.01, d + 0.12), oct(w - 0.24, d - 0.2), y + 0.02 + lip, 0.06, x, z);
  };
  /** Pérgola de azotea: cuatro palos y un cañizo. */
  const pergola = (p, w, d, x, y, z) => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) p.box('madera', 0.07, 0.95, 0.07, x + a * (w / 2 - 0.06), y, z + b * (d / 2 - 0.06));
    for (let i = 0; i < 6; i++) p.box('madera', 0.08, 0.05, d + 0.2, x + (i / 5 - 0.5) * w, y + 0.97, z);
  };
  const jars = (p, list) => list.forEach(([x, y, z, s]) => p.lathe('casco', [[0.1 * s, 0], [0.19 * s, 0.16 * s], [0.16 * s, 0.32 * s], [0.09 * s, 0.4 * s], [0.12 * s, 0.45 * s], [0, 0.42 * s]], x, y, z, 7));
  const HOUSES = [
    { w: 2.5, make: (p) => {
      deck(walls(p, 2.5, 2.5, 2.2), 2.5, 2.2, 0, 2.5, 0);
      p.box('revoque', 0.75, 0.5, 0.7, -0.68, 2.5, -0.55).box('madera', 0.85, 0.07, 0.8, -0.68, 3, -0.55); // la salida de la escalera
      jars(p, [[0.75, 2.52, 0.55, 1.1], [0.42, 2.52, 0.68, 0.8]]);
    } },
    { w: 3.75, make: (p) => {
      deck(walls(p, 3.75, 2.5, 2.3), 3.75, 2.3, 0, 2.5, 0);
      deck(walls(p, 1.25, 1.25, 1.4, 1.1, 2.52, -0.3), 1.25, 1.4, 1.1, 3.77, -0.3, 0.14);
    } },
    { w: 2.5, make: (p) => {
      deck(walls(p, 2.5, 3.75, 2.2), 2.5, 2.2, 0, 3.75, 0);
      pergola(p, 1.5, 1.2, 0.2, 3.77, -0.2);
    } },
    { w: 2.5, make: (p) => { // techo a un agua, para que corra la lluvia de las tormentas
      walls(p, 2.5, 2.5, 2.2);
      p.along('teja', [[-1.25, 3.25], [1.3, 2.42], [1.3, 2.56], [-1.25, 3.4]], -1.4, 1.4);
      for (const s of [-1, 1]) p.along('azotea', [[-1.08, 2.45], [1.08, 2.45], [1.08, 2.5], [-1.08, 3.2]], s * 1.18 - 0.05, s * 1.18 + 0.05);
    } },
    { w: 2.5, make: (p) => { // con cúpula
      deck(walls(p, 2.5, 2.5, 2.3), 2.5, 2.3, 0, 2.5, 0, 0.12);
      p.lathe('azotea', [[0.86, 2.5], [0.88, 2.85], [0.8, 3.2], [0.55, 3.52], [0.2, 3.68], [0, 3.72]], 0, 0, -0.05, 14).lathe('bronce', [[0.07, 3.68], [0.12, 3.82], [0.03, 3.95], [0, 4.2]], 0, 0, -0.05, 6);
    } },
    { w: 3.75, make: (p) => { // dos cuerpos: el de atrás más alto
      deck(walls(p, 3.75, 2.5, 2.3), 3.75, 2.3, 0, 2.5, 0);
      deck(walls(p, 2.5, 1.25, 1.5, -0.55, 2.52, -0.36), 2.5, 1.5, -0.55, 3.77, -0.36, 0.16);
      jars(p, [[1.35, 2.52, -0.55, 1.2], [1.5, 2.52, -0.15, 0.9], [-1.55, 2.52, 0.6, 1]]);
    } },
    { w: 2.5, make: (p) => { // bóveda
      walls(p, 2.5, 2.5, 2.2);
      const arc = (e) => Array.from({ length: 9 }, (_, i) => [cos((i / 8) * PI) * (1.25 + e), 2.5 + sin((i / 8) * PI) * (0.72 + e)]);
      p.add('revoque', new THREE.ExtrudeGeometry(new THREE.Shape(arc(-0.02).map(([a, b]) => new THREE.Vector2(a, b))), { depth: 2.22, bevelEnabled: false }).translate(0, 0, -1.11));
      p.add('azotea', new THREE.ExtrudeGeometry(new THREE.Shape([...arc(0.09), ...arc(0).reverse()].map(([a, b]) => new THREE.Vector2(a, b))), { depth: 2.4, bevelEnabled: false }).translate(0, 0, -1.2));
    } },
    { w: 2.5, make: (p) => { // tres pisos y techo de tejas a cuatro aguas
      walls(p, 2.5, 3.75, 2.2);
      p.box('claro', 2.45, 0.1, 2.32, 0, 3.45, 0).loft('teja', oct(2.48, 2.7), 3.7, oct(1.1, 0.12), 4.55).loft('claro', oct(2.3, 2.3), 3.62, oct(2.48, 2.7), 3.7, 0, 0, { cap: false });
      p.box('revoque', 0.3, 0.8, 0.3, 0.75, 3.95, -0.45).box('claro', 0.4, 0.08, 0.4, 0.75, 4.75, -0.45); // la chimenea
    } },
    { w: 5, make: (p) => { // casa de comerciante: recova abajo y terraza con pérgola
      deck(walls(p, 5, 2.5, 2.2), 5, 2.2, 0, 2.5, 0);
      p.arches(5, 0.94, 0, 0.02, 1.1, 0, 0.6, 0.98, { fill: 'hueco', mullion: false, border: 0.1 });
      deck(walls(p, 2.5, 1.25, 1.5, -1.2, 2.52, -0.3), 2.5, 1.5, -1.2, 3.77, -0.3, 0.16);
      pergola(p, 1.9, 1.4, 1.35, 2.52, -0.1);
      jars(p, [[-2.1, 2.52, 0.72, 1.1], [0.35, 2.52, 0.7, 0.9]]);
    } },
  ].map(({ w, make }) => ({ w, piece: piece(make) }));
  /** Cuánto suben, para saber qué tapan. */
  const TALL = [2.8, 4, 4, 3.4, 4.1, 4, 3.3, 4.5, 4];

  /* ---------- lo que tapa los muros: miran a +z y apoyan contra la pared ---------- */

  const NOOKS = [
    // un depósito con portón de madera
    (p) => p.arch(0, 0, -0.03, 0, 0.95, 1.55, { fill: 'madera', mullion: false, border: 0.17 }).box('claro', 1.5, 0.12, 0.5, 0, 0, 0.22),
    // una tienda metida en la ladera
    (p) => {
      p.arch(0, 0, -0.03, 0, 1.7, 1.75, { fill: 'hueco', mullion: false, border: 0.17 }).box('madera', 1.5, 0.55, 0.42, 0, 0, 0.36);
      for (let i = 0; i < 5; i++) p.lathe(i % 2 ? 'teja' : 'bronce', [[0, 0], [0.13, 0.03], [0.11, 0.13], [0, 0.16]], -0.56 + i * 0.28, 0.55, 0.36, 6);
    },
    // dos ventanas altas de una casa cavada
    (p) => [-0.62, 0.62].forEach((x) => p.arch(x, 0.75, -0.03, 0, 0.5, 0.85, { border: 0.1 }).box('claro', 0.8, 0.08, 0.26, x, 0.62, 0.1)),
    // contrafuertes
    (p) => [-0.8, 0.8].forEach((x) => p.along('piedra', [[-0.1, 0], [0.62, 0], [0.5, 0.5], [0.2, 2], [-0.1, 2.2]], x - 0.22, x + 0.22)),
    // una fuente de pared
    (p) => {
      p.arch(0, 0.1, -0.03, 0, 0.9, 1.5, { fill: 'claro', mullion: false, border: 0.16 }).lathe('bronce', [[0, 0], [0.11, 0.05], [0.08, 0.16], [0, 0.18]], 0, 0.92, 0.2, 7);
      p.lathe('claro', [[0.85, 0], [0.85, 0.42], [0.72, 0.42], [0.72, 0.3], [0, 0.3]], 0, 0, 0.35, 16).lathe('agua', [[0.72, 0.36], [0, 0.36]], 0, 0, 0.35, 14);
    },
  ].map(piece);
  /** Pilar donde el muro del camino se abre a una calle, y farol de esfera para el pretil. */
  const post = () => piece((p) => p.box('claro', 0.4, 0.78, 0.4, 0, -0.1, 0).box('claro', 0.5, 0.09, 0.5, 0, 0.68, 0));
  const lantern = () => piece((p) => {
    p.lathe('oscuro', [[0.09, 0], [0.04, 0.1], [0.035, 0.85], [0.1, 0.9], [0.1, 0.95]], 0, 0, 0, 6).lathe('faro', [[0.08, 0.95], [0.15, 1.05], [0.15, 1.15], [0.07, 1.25], [0, 1.27]], 0, 0, 0, 8);
  });
  /** Fuente redonda de la explanada, y cantero con un árbol. */
  const basin = () => piece((p) => {
    p.lathe('claro', [[2.1, 0], [2.1, 0.5], [1.85, 0.5], [1.85, 0.3], [0, 0.3]], 0, 0, 0, 24).lathe('agua', [[1.85, 0.4], [0, 0.4]], 0, 0, 0, 20);
    p.lathe('claro', [[0.3, 0.3], [0.2, 0.6], [0.2, 1.1], [0.9, 1.35], [0.9, 1.45], [0.16, 1.42], [0.14, 1.9], [0.4, 2.05], [0.38, 2.12], [0, 2.1]], 0, 0, 0, 16);
    p.finial(0, 2.1, 0, 0.35);
  });
  const planter = () => piece((p) => p.rim('claro', oct(1.7, 1.7), oct(1.35, 1.35), 0, 0.42).box('oscuro', 1.4, 0.3, 1.4, 0, 0, 0));
  /** Carrito de dos ruedas, de los que llevan gente cuesta arriba. Avanza hacia +x. */
  const cart = () => piece((p) => {
    for (const z of [-1, 1]) {
      p.add('oscuro', new THREE.TorusGeometry(0.34, 0.045, 5, 14).translate(-0.1, 0.36, z * 0.4));
      for (let i = 0; i < 3; i++) p.beam('oscuro', [-0.1 + cos(i * 1.047) * 0.33, 0.36 + sin(i * 1.047) * 0.33, z * 0.4], [-0.1 - cos(i * 1.047) * 0.33, 0.36 - sin(i * 1.047) * 0.33, z * 0.4], 0.018);
      p.beam('madera', [0.2, 0.45, z * 0.26], [1.35, 0.62, z * 0.22], 0.03);
    }
    p.box('madera', 0.8, 0.09, 0.66, -0.1, 0.42, 0).box('revoque', 0.26, 0.24, 0.6, -0.22, 0.51, 0).box('madera', 0.08, 0.62, 0.66, -0.46, 0.45, 0);
    p.add('vela', new THREE.CylinderGeometry(0.52, 0.52, 0.72, 8, 1, true, 0, PI * 0.8).rotateX(PI / 2).rotateZ(PI * 0.62).translate(-0.1, 0.98, 0));
  });

  /** Hospital: una casa grande y clara, de tres cuerpos, con cúpula y campana. */
  const hospital = () => piece((p) => {
    const w = 7.5;
    p.prism('claro', oct(w, 2.4), 0, 0.3, 0, 0);
    p.prism('fachada', oct(w, 2.3), 0.3, 2.5, 0, 0, { cap: false });
    deck(p, w, 2.3, 0, 2.8, 0, 0.2);
    walls(p, 2.5, 3.75, 2.7, 0, 0.3, 0.12);
    deck(p, 2.5, 2.7, 0, 4.05, 0.12, 0.16);
    p.lathe('claro', [[0.95, 4.05], [0.95, 4.6]], 0, 0, 0, 16).dome('teja', 0.98, 4.6, 0.9, 0, 0, { ribs: 8, ribMat: 'claro' }).finial(0, 5.45, 0, 0.45);
    p.stairs(1.6, 0.3, 0.6, 2, 0, 0, 1.45, 0, { sides: false });
  });

  /* ---------- campanas ---------- */

  const BELL = [[0, 0.62], [0.1, 0.6], [0.2, 0.5], [0.24, 0.3], [0.3, 0.12], [0.4, 0], [0.36, 0]];
  /** Una campana colgada: el eje está en y = 0. */
  const bell = (s = 1) => piece((p) => p.lathe('bronce', BELL.map(([a, b]) => [a * s, (b - 0.7) * s]), 0, 0, 0, 12).lathe('oscuro', [[0, -0.85 * s], [0.07 * s, -0.78 * s], [0.03 * s, -0.66 * s], [0.02 * s, -0.3 * s]], 0, 0, 0, 6));
  /** Campanario: torre fina, con la campana a la vista. Devuelve dónde cuelga. */
  const BELL_AT = 5.72;
  const belfry = () => piece((p) => {
    p.prism('claro', oct(1.75, 1.75), 0, 0.35);
    p.prism('fachada', oct(1.4, 1.4), 0.35, 3.75, 0, 0, { cap: false });
    p.cornice(1.4, 1.4, 0, 4.1, 0.3, 0.16);
    for (const x of [-1, 1]) for (const z of [-1, 1]) p.box('claro', 0.26, 1.7, 0.26, x * 0.56, 4.4, z * 0.56);
    p.box('oscuro', 1.1, 0.1, 0.1, 0, 5.72, 0);
    p.cornice(1.36, 1.36, 0, 6.1, 0.24, 0.18);
    p.loft('teja', oct(1.62, 1.62), 6.34, oct(0.08, 0.08), 7.9);
    p.finial(0, 7.8, 0, 0.36);
  });
  /** Campanita de azotea, de las que tiene casi toda casa. */
  const chime = () => piece((p) => {
    for (const x of [-0.26, 0.26]) p.box('oscuro', 0.05, 0.7, 0.05, x, 0, 0);
    p.box('oscuro', 0.62, 0.05, 0.07, 0, 0.7, 0);
    p.lathe('bronce', BELL.map(([a, b]) => [a * 0.5, 0.36 + b * 0.5]), 0, 0, 0, 7);
  });

  /* ---------- el Cónclave ---------- */

  /** Una fila de columnas con su techo, delante de una pared oscura. */
  const colonnade = (p, n, w, h, x, y, z, r = 0.3) => {
    for (let i = 0; i < n; i++) p.column(x + (i / (n - 1) - 0.5) * w, y, z, h, r, { cap: 'claro' });
    return p.box('claro', w + r * 4, h * 0.13, r * 4, x, y + h, z);
  };
  /** Tallado contra la roca: cuerpo central con frontón y cúpula dorada, dos alas y dos torres con campanas. */
  const conclave = () => piece((p) => {
    // la explanada y la escalinata del centro
    p.box('claro', 33, 1.2, 9, 0, 0, 0);
    p.stairs(8, 1.2, 2.6, 8, 0, 0, 4.5);
    // las alas: dos pisos de galerías
    for (const s of [-1, 1]) {
      const x = s * 10.4;
      p.box('piedra', 9.4, 9.2, 5, x, 1.2, -1.6);
      for (const y of [1.2, 5.3]) {
        colonnade(p, 7, 8.6, 3.3, x, y, 1.7, 0.24);
        p.arches(6, 7.2, x, y + 0.05, 0.92, 0, 0.8, 2.5, { mullion: false, border: 0.12 });
        p.box('claro', 9.8, 0.22, 3, x, y + 3.72, 0.9);
      }
      p.cornice(9.6, 5.2, 0, 10.4, 0.5, 0.3, x, -1.6);
      p.rim('claro', oct(9.8, 5.6), oct(9.3, 5.1), 10.9, 0.5, x, -1.6);
      // la torre de la punta
      const t = s * 16.9;
      p.box('piedra', 3.4, 13, 3.4, t, 0, -1).cornice(3.4, 3.4, 0, 13, 0.5, 0.25, t, -1);
      for (const y of [3, 6.4, 9.8]) p.arch(t, y, 0.7, 0, 0.8, 2, { mullion: false });
      for (const a of [-1, 1]) for (const b of [-1, 1]) p.box('claro', 0.55, 3, 0.55, t + a * 1.3, 13.5, -1 + b * 1.3);
      p.box('oscuro', 2.5, 0.18, 0.18, t, 16.1, -1).cornice(3.2, 3.2, 0, 16.5, 0.45, 0.25, t, -1);
      p.dome('teja', 1.55, 16.95, 1.1, t, -1, { ribs: 8, ribMat: 'bronce' }).finial(t, 18.55, -1, 0.7);
    }
    // el cuerpo central: tres pisos que se van achicando
    p.box('piedra', 13, 11.4, 7, 0, 1.2, -0.8);
    for (const x of [-5.2, 5.2]) p.arch(x, 1.2, 2.72, 0, 1.3, 4.2, { mullion: false }).arch(x, 6.8, 2.72, 0, 1.1, 3, { mullion: false });
    p.arch(0, 1.2, 2.72, 0, 2.8, 6.6, { fill: 'oscuro', border: 0.35 });
    for (const x of [-3, 3]) p.arch(x, 1.2, 2.72, 0, 1.3, 4.6, { mullion: false });
    colonnade(p, 8, 12, 9.2, 0, 1.2, 4, 0.46);
    // la terraza sobre el pórtico, con su baranda y sus fuegos
    p.box('claro', 14.2, 0.6, 9, 0, 11.6, 0.6).rim('claro', oct(14.2, 9), oct(13.7, 8.5), 12.2, 0.55, 0, 0.6);
    for (const x of [-6.7, -2.3, 2.3, 6.7]) p.lathe('bronce', [[0.12, 12.7], [0.2, 12.9], [0.5, 13.3], [0.56, 13.5], [0, 13.45]], x, 0, 4.7, 10);
    // segundo piso, una galería de arcos
    p.prism('piedra', oct(12, 6.4, 1.1), 12.2, 5, 0, -1.8).cornice(12, 6.4, 1.1, 17.2, 0.55, 0.35, 0, -1.8);
    p.arches(7, 9.2, 0, 12.7, 1.42, 0, 0.95, 3.2, { mullion: false, border: 0.14 });
    for (let i = 0; i <= 7; i++) p.column((i / 7 - 0.5) * 9.3, 12.2, 1.72, 4.5, 0.17, { cap: 'claro' });
    p.rim('claro', oct(12.4, 6.8, 1.2), oct(11.9, 6.3, 1.1), 17.75, 0.45, 0, -1.8);
    for (const x of [-4.9, 4.9]) p.dome('teja', 1.05, 17.8, 1.05, x, -1.6, { ribs: 6, ribMat: 'bronce' }).finial(x, 18.8, -1.6, 0.5);
    // y arriba, el templete de la campana mayor
    p.prism('claro', ngon(3.7, 8), 17.75, 0.7, 0, -1.8);
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * TAU;
      p.column(sin(a) * 2.95, 18.4, -1.8 + cos(a) * 2.95, 3.6, 0.26, { cap: 'claro' });
    }
    p.lathe('claro', [[3.5, 22], [3.7, 22.2], [3.7, 22.8], [3.1, 22.8]], 0, 0, -1.8, 24).lathe('claro', [[0, 22], [3.5, 22]], 0, 0, -1.8, 24);
    p.dome('teja', 3.15, 22.8, 1.1, 0, -1.8, { ribs: 8, ribMat: 'bronce' });
    p.lathe('bronce', [[0.5, 26.1], [0.62, 26.4], [0.2, 26.9], [0.08, 28.2], [0, 28.6]], 0, 0, -1.8, 12);
  });

  /* ---------- el faro ---------- */

  const lighthouse = () => piece((p) => {
    p.prism('piedra', ngon(3.6, 20), 0, 1).prism('claro', ngon(3.2, 20), 1, 0.3);
    p.lathe('claro', [[2.5, 1.3], [2.1, 6], [1.75, 11], [1.55, 14.6]], 0, 0, 0, 24);
    for (const [y, a] of [[4, 0], [7.5, 0.5], [11, 0]]) p.arch(sin(a) * (2.38 - y * 0.055), y, cos(a) * (2.38 - y * 0.055), a, 0.5, 1.2, { mullion: false, border: 0.1 });
    p.lathe('piedra', [[1.55, 14.6], [2.3, 15.1], [2.3, 15.4], [1.2, 15.4]], 0, 0, 0, 24).rim('bronce', ngon(2.24, 20), ngon(2.14, 20), 15.4, 0.6);
    p.lathe('faro', [[1.05, 15.4], [1.05, 17.6]], 0, 0, 0, 12);
    for (let i = 0; i < 8; i++) p.box('oscuro', 0.12, 2.2, 0.12, sin((i / 8) * TAU) * 1.12, 15.4, cos((i / 8) * TAU) * 1.12);
    p.lathe('teja', [[1.6, 17.6], [1.1, 18.4], [0.3, 19.6], [0, 19.8]], 0, 0, 0, 16).finial(0, 19.6, 0, 0.6);
    p.box('fachada', 3.75, 2.5, 2.4, 4.6, 0, 0).prism('azotea', oct(3.95, 2.6), 2.5, 0.16, 4.6, 0);
  });

  /* ---------- el puerto ---------- */

  const pier = (l) => piece((p) => {
    p.box('madera', 2.6, 0.22, l, 0, 0.75, l / 2);
    for (let z = 1.2; z < l; z += 2.6) {
      p.box('oscuro', 2.9, 0.18, 0.3, 0, 0.55, z);
      for (const s of [-1, 1]) p.box('oscuro', 0.3, 3.6, 0.3, s * 1.28, -2.2, z);
    }
  });
  /** Grúa de madera, con su carga colgando. */
  const crane = () => piece((p) => {
    p.prism('madera', oct(1.5, 1.5), 0, 0.3).box('madera', 0.34, 3.6, 0.34, 0, 0.3, 0);
    p.beam('madera', [0, 3.5, -1.1], [0, 4.7, 3.2], 0.13).beam('oscuro', [0, 1.4, 0], [0, 4, 1.4], 0.09).beam('oscuro', [0, 4.62, 3.05], [0, 2.1, 3.05], 0.03);
    p.box('madera', 0.75, 0.55, 0.75, 0, 1.6, 3.05).lathe('oscuro', [[0.42, 1.1], [0.42, 1.2]], 0.25, 0, 0, 10);
  });
  const crates = (seed) => piece((p) => {
    const r = rng(seed);
    for (let i = 0; i < 6; i++) p.box('madera', 0.45 + r() * 0.25, 0.4 + r() * 0.2, 0.45 + r() * 0.2, (r() - 0.5) * 1.9, i > 3 ? 0.52 : 0.02 * i, (r() - 0.5) * 1.2, r() * 0.5);
    for (let i = 0; i < 4; i++) p.lathe('casco', [[0.18, 0], [0.24, 0.2], [0.24, 0.35], [0.18, 0.55], [0, 0.55]], 1 + (i % 2) * 0.5, 0, (i >> 1) * 0.5 - 0.3, 9);
  });
  /** Puesto de mercado con toldo del color de cada copia. */
  const stall = () => piece((p) => {
    p.box('madera', 1.9, 0.6, 0.7, 0, 0, 0.25);
    for (const x of [-0.95, 0.95]) for (const [z, h] of [[-0.6, 1.7], [0.75, 1.4]]) p.box('oscuro', 0.07, h, 0.07, x, 0, z);
    p.add('vela', new THREE.PlaneGeometry(2.3, 1.75, 4, 1).rotateX(-PI / 2 + 0.21).translate(0, 1.58, 0.12));
    for (let i = 0; i < 7; i++) p.lathe(i % 2 ? 'teja' : 'bronce', [[0, 0], [0.12, 0.03], [0.1, 0.12], [0, 0.15]], -0.75 + i * 0.25, 0.6, 0.25, 6);
  });
  /** Toldo sobre una puerta. */
  const awning = () => piece((p) => {
    p.add('vela', new THREE.PlaneGeometry(1.7, 0.95, 4, 1).rotateX(-PI / 2 + 0.45).translate(0, 1.12, 0.45));
    for (const x of [-0.8, 0.8]) p.beam('oscuro', [x, 1.3, 0.02], [x, 0.93, 0.86], 0.025);
  });

  /** Barco de mercaderes: casco redondo, castillo a popa, `masts` palos con velas cuadradas. La proa mira a +x y la línea de agua está en y = 0. */
  function ship({ masts = 2, furled = false, color = '#ffffff' } = {}) {
    const p = new Pieza(), L = 4.6, half = (u) => 1.25 * (1 - abs(u * 1.02) ** 2.6 * (u > 0 ? 0.98 : 0.34)), top = (u) => 1.05 + 0.55 * u * u + (u < -0.45 ? 0.62 : 0);
    const grid = (nu, nv, fn) => {
      const pos = [], idx = [];
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        pos.push(...fn(i / nu, j / nv));
        if (i < nu && j < nv) {
          const a = i * (nv + 1) + j, b = a + nv + 1;
          idx.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };
    const nu = LITE ? 12 : 20, hull = (k, y0, y1, out) => grid(nu, k, (a, b) => {
      const u = a * 2 - 1, v = b * 2 - 1, w = half(u), y = lerp(y0(u), y1(u), abs(v) ** 0.7);
      return [u * L + 0.55 * max(0, u) * (y + 0.4), y, w * Math.sign(v) * abs(v) ** 0.55 * out];
    });
    p.add('casco', hull(10, () => -0.7, top, 1));
    const strip = (y, h, mat) => [-1, 1].forEach((s) => p.add(mat, grid(nu, 1, (a, b) => {
      const u = a * 2 - 1, q = top(u) + y + b * h, wide = min(1, (q + 0.7) / (top(u) + 0.7)) ** (0.55 / 0.7);
      return [u * L + 0.55 * max(0, u) * (q + 0.4), q, s * (half(u) * wide + 0.04)];
    })));
    strip(-0.12, 0.2, 'oscuro');
    strip(-0.42, 0.1, 'bronce');
    // el espejo de popa, que cierra el casco
    p.add('casco', grid(1, 10, (a, b) => {
      const v = b * 2 - 1, y = lerp(-0.7, top(-1), abs(v) ** 0.7);
      return [-L + a * 0.01, y, half(-1) * Math.sign(v) * abs(v) ** 0.55 * (1 - a)];
    }));
    // cubierta, castillo y popa
    p.add('madera', grid(nu, 1, (a, b) => {
      const u = a * 2 - 1, y = 0.82 + 0.5 * u * u, wide = min(1, (y + 0.7) / (top(u) + 0.7)) ** (0.55 / 0.7);
      return [u * L + 0.55 * max(0, u) * (y + 0.4), y, half(u) * wide * 0.99 * (1 - b * 2)];
    }));
    p.box('casco', 1.9, 1.35, 1.9, -3.4, 0.8, 0).box('madera', 2.1, 0.12, 2.1, -3.4, 2.15, 0).arches(3, 1.25, -4.62, 1.2, 0, -PI / 2, 0.3, 0.6, { mullion: false, border: 0.06 });
    for (const z of [-1, 1]) p.box('oscuro', 2.1, 0.06, 0.06, -3.4, 2.6, z);
    for (let i = 0; i < 5; i++) for (const z of [-1, 1]) p.box('oscuro', 0.05, 0.4, 0.05, -4.4 + i * 0.5, 2.25, z);
    p.beam('oscuro', [4.4, 1.5, 0], [6.9, 2.7, 0], 0.08);
    const at = masts === 3 ? [[1.9, 6.6], [-0.4, 7.8], [-2.9, 6.2]] : [[1.5, 6.4], [-1.3, 7.2]], cloth = [];
    for (const [x, h] of at) {
      p.beam('oscuro', [x, 0.8, 0], [x, h + 0.9, 0], 0.1);
      for (const [a, b, w] of [[0.24, 0.62, 1.95], [0.66, 0.95, 1.45]]) {
        const y0 = h * a + 0.5, y1 = h * b + 0.5;
        p.beam('oscuro', [x + 0.1, y1, -w], [x + 0.1, y1, w], 0.055);
        if (furled) p.beam('vela', [x + 0.2, y1 - 0.13, -w * 0.92], [x + 0.2, y1 - 0.13, w * 0.92], 0.13);
        else cloth.push(grid(5, 5, (u, v) => [x + 0.14 + sin(v * PI * 0.85 + 0.3) * 0.62 * (1 - (u * 2 - 1) ** 2 * 0.7), lerp(y1, y0, v), (u * 2 - 1) * w * (0.92 + 0.14 * v)]));
      }
      for (const z of [-1, 1]) for (const dx of [-0.35, 0.25]) p.beam('oscuro', [x + dx, 1.05, z * 1.15], [x, h * 0.93, 0], 0.018); // obenques
    }
    if (!furled) cloth.push(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([6.7, 2.7, 0, at[0][0] + 0.3, at[0][1] * 0.9, 0.05, 2.6, 2, 0.4], 3)));
    for (const g of cloth) p.add('vela', g);
    p.add('vela', new THREE.PlaneGeometry(1.1, 0.4, 3, 1).translate(-0.55, 0, 0).translate(at.at(-1)[0], at.at(-1)[1] + 0.75, 0));
    p.color = new THREE.Color(color);
    return p;
  }
  const lerp = (a, b, t) => a + (b - a) * t;
  /** Bote de remos. */
  const dinghy = () => piece((p) => {
    p.loft('casco', oct(1.5, 0.45, 0.2), -0.12, oct(2.1, 0.8, 0.36), 0.3, 0, 0, { capMat: 'oscuro' });
    for (const x of [-0.4, 0.3]) p.box('madera', 0.16, 0.05, 0.7, x, 0.31, 0);
  });

  /* ---------- lo que queda después ---------- */

  /** Una pared rota: el borde de arriba, quebrado. Con huecos donde estaban las ventanas. */
  const brokenWall = (p, r, w, h, x, z, ry, mat = 'fachada') => {
    const n = 6, s = new THREE.Shape([new THREE.Vector2(w / 2, 0)]);
    for (let i = 0; i <= n; i++) s.lineTo(w / 2 - (w * i) / n, h * (0.45 + r() * 0.55));
    s.lineTo(-w / 2, 0);
    p.add(mat, new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: false }).translate(0, 0, -0.09), place(x, 0, z, ry));
  };
  const rubble = (p, r, n, w, d) => {
    for (let i = 0; i < n; i++) {
      const s = 0.14 + r() * 0.34;
      p.box(r() < 0.6 ? 'piedra' : 'azotea', s * 2, s * 1.2, s * 1.5, (r() - 0.5) * w, -0.08, (r() - 0.5) * d, r() * 3);
    }
  };
  const wrecks = () => [[2.5, 2.9], [2.5, 1.7], [3.75, 3.4], [3.75, 1.9], [2.5, 3.8]].map(([w, h], i) => ({ w, piece: piece((p) => {
    const r = rng(`kh-ruina-${i}`);
    brokenWall(p, r, w, h, 0, 1.05, 0);
    brokenWall(p, r, w, h * 1.1, 0, -1.05, PI);
    brokenWall(p, r, 2.1, h, w / 2 - 0.09, 0, PI / 2);
    brokenWall(p, r, 2.1, h, 0.09 - w / 2, 0, -PI / 2);
    rubble(p, r, 11, w * 0.9, 2);
    rubble(p, r, 5, w * 1.15, 3);
    if (i % 2) p.beam('oscuro', [-w * 0.35, 0.1, 0.6], [w * 0.3, h * 0.85, -0.6], 0.08).beam('oscuro', [w * 0.1, 0.1, 0.7], [w * 0.32, h * 0.7, -0.8], 0.07);
  }) }));
  const heap = (i) => piece((p) => rubble(p, rng(`kh-monton-${i}`), 14, 2.6, 2));
  /** Lo que queda de un campanario: el tocón de la torre y la campana en el piso. */
  const fallenBell = () => piece((p) => {
    const r = rng('kh-campana-caida');
    for (const [x, z, a] of [[0, 0.6, 0], [0, -0.6, PI], [0.6, 0, PI / 2], [-0.6, 0, -PI / 2]]) brokenWall(p, r, 1.38, 1.9, x, z, a);
    rubble(p, r, 16, 2.4, 2.6);
    p.add('bronce', new THREE.LatheGeometry(BELL.map(([a, b]) => new THREE.Vector2(a * 1.1, b * 1.1)), 12).rotateZ(1.75).translate(0.75, 0.36, 1.15));
  });
  /** El Cónclave partido: queda la pared del fondo, columnas quebradas y medio frontón en el piso. */
  const brokenConclave = () => piece((p) => {
    const r = rng('kh-conclave-roto');
    p.box('claro', 33, 1.2, 9, 0, 0, 0).stairs(8, 1.2, 2.6, 6, 0, 0, 4.5);
    const wall = (w, h, x, z, ry = 0) => {
      const q = new Pieza();
      brokenWall(q, r, w, h, 0, 0, 0, 'piedra');
      p.absorb(q, x, 1.2, z, ry, [1, 1, 5]);
    };
    // las paredes de los costados, que le dan cuerpo
    for (const [x, h, w] of [[-6.1, 10, 6], [6.1, 7, 6], [-15.2, 9, 4], [-18.6, 11, 3.4], [15.2, 4, 4], [18.6, 5, 3.4]]) wall(w, h, x, -0.4 - w / 2 + 1.6, PI / 2);
    for (const x of [-12.6, -10.6, -8.6]) p.arch(x, 2, -0.1, 0, 1, 2.6, { mullion: false, border: 0.14 });
    for (const x of [8.4, 12.4]) p.arch(x, 1.6, -0.1, 0, 1, 1.5, { mullion: false, border: 0.14 });
    wall(12.6, 12, 0, 0.2);
    wall(9, 8, -10.6, -0.6);
    wall(9, 5.5, 10.6, -0.6);
    wall(3.4, 13, -16.9, -1);
    wall(3.4, 6, 16.9, -1);
    p.arch(0, 1.2, 0.68, 0, 2.8, 5.2, { fill: 'oscuro', border: 0.35 });
    for (let i = 0; i < 8; i++) {
      const h = 1.6 + r() * r() * 8, x = (i / 7 - 0.5) * 12;
      p.add('claro', new THREE.CylinderGeometry(0.42, 0.46, h, 12).translate(x, 1.2 + h / 2, 4)).box('claro', 1.24, 0.5, 1.24, x, 1.2, 4);
    }
    for (let i = 0; i < 7; i++) p.add('claro', new THREE.CylinderGeometry(0.42, 0.46, 1.4 + r() * 2.4, 12).rotateZ(PI / 2).rotateY(r() * 3).translate((r() - 0.5) * 24, 1.65, 1.5 + r() * 2.6));
    for (let i = 0; i < 90; i++) {
      const s = 0.25 + r() * 0.8;
      p.box(r() < 0.6 ? 'piedra' : 'claro', s * 1.7, s, s * 1.2, (r() - 0.5) * 33, r() < 0.7 ? 1.1 : -0.1, r() < 0.7 ? (r() - 0.35) * 6 : 5 + r() * 6, r() * 3);
    }
    // un gajo de la cúpula, caído
    p.add('bronce', new THREE.SphereGeometry(4.4, 14, 6, 0.4, 2, 0.5, 0.9).rotateX(0.9).translate(-3, -0.6, -1.5));
  });
  const brokenLighthouse = () => piece((p) => {
    const r = rng('kh-faro-roto');
    p.prism('piedra', ngon(3.6, 20), 0, 1).prism('claro', ngon(3.2, 20), 1, 0.3);
    const n = 24, pos = [];
    const ring = Array.from({ length: n + 1 }, (_, i) => 5 + 2.6 * sin((i / n) * TAU) + r() * 1.3);
    ring[n] = ring[0];
    for (const [out, s] of [[0, 1], [-0.4, -1]]) for (let i = 0; i < n; i++) {
      const at = (k, y) => {
        const a = (k / n) * TAU, q = 2.5 - y * 0.075 + out;
        return [sin(a) * q, 1.3 + y, cos(a) * q];
      }, q = [at(i, 0), at(i + 1, 0), at(i + 1, ring[i + 1]), at(i, ring[i])];
      for (const k of s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) pos.push(...q[k]);
    }
    p.add('claro', new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)));
    for (let i = 0; i < 22; i++) p.box('claro', 0.6 + r(), 0.5 + r() * 0.6, 0.6 + r() * 0.6, 3 + r() * 7, -0.2, (r() - 0.5) * 6, r() * 3);
  });

  /** Alguien del pueblo, con túnica: la tela toma el color de cada copia. Mira a +x. */
  const robed = () => {
    const k = new Kit(THREE, Pieza), turn = (list, n = 6) => new THREE.LatheGeometry(list.map(([a, b]) => new THREE.Vector2(a, b)), n);
    k.put('tela', turn([[0.115, 0], [0.07, 0.24], [0.08, 0.33], [0.03, 0.385]]).scale(0.85, 1, 1)).put('cuero', turn([[0.072, 0.225], [0.076, 0.25]]).scale(0.88, 1, 1.02));
    k.blob('piel', 0.046, 0.012, 0.425, 0, 1, 1.2, 0.92).put('pelo', turn([[0.056, 0.42], [0.05, 0.465], [0, 0.486]], 5).translate(-0.01, 0, 0));
    for (const s of [-1, 1]) k.rod('tela', [0, 0.345, s * 0.075], [0.06, 0.2, s * 0.08], 0.026, 0.032, 4);
    return k.p;
  };

  return {
    Pieza, V, place, mats, piece, spread, HOUSES, TALL, NOOKS, cart, post, lantern, basin, planter, hospital, bell, belfry, BELL_AT, chime, conclave, lighthouse, pier, crane, crates, stall, awning, ship, dinghy, robed,
    wrecks, heap, fallenBell, brokenConclave, brokenLighthouse,
  };
}
