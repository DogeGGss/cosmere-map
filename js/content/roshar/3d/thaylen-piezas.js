/**
 * Las piezas de Ciudad Thaylen: casas de piedra con techos empinados, cada una
 * del color de su dueño; los diez templos, el palacio con su cúpula de cobre,
 * la reserva de gemas, los depósitos del campo, la muralla y la Puerta
 * Juramentada. Lo que comparte con el otro puerto (barcos, faroles, carritos,
 * columnas, ventanas) sale de kharbranth-piezas.js.
 */
import { canvasTexture, LITE } from '../../../views/scene3d.js';
import { oct, ngon, blocks, scaled } from '../../../art/piezas3d.js';
import { rng } from '../../../art/random.js';
import { kharbranthKit, STOREY } from './kharbranth-piezas.js';

const { sin, cos, PI, max, floor } = Math;
const TAU = PI * 2;
const COLS = 8, ROWS = 4, S = 128;

/* ---------- las fachadas ---------- */

/**
 * Sillares en gris, que toman el color de cada casa; postigos, puertas y
 * vidrios tienen el suyo. Abajo, puertas y vidrieras; arriba, tres pisos.
 */
function facades(THREE) {
  const t = canvasTexture(THREE, COLS * S, ROWS * S, (g, w, h) => {
    const r = rng('th-fachadas'), grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`, box = (c, x, y, a, b) => ((g.fillStyle = c), g.fillRect(x, y, a, b));
    box(grey(232), 0, 0, w, h);
    // las hiladas de sillares
    for (let j = 0; j < h / 16; j++) for (let i = -1; i < w / 32; i++) {
      const v = 214 + r() * 36, x = i * 32 + (j % 2) * 16;
      box(grey(v | 0), x + 1, j * 16 + 1, 30, 14);
      box(grey(255, 0.35), x + 1, j * 16 + 1, 30, 1.5);
    }
    for (let i = 0; i < 260; i++) box(grey(r() < 0.4 ? 255 : 130, 0.04 + r() * 0.05), r() * w, r() * h, 10 + r() * 50, 8 + r() * 50);
    const TRIM = '#e4dfd2', PAINT = ['#2f5a66', '#7b3530', '#34486e', '#8a6a2c', '#48603a', '#5c3f5a'], WOOD = ['#5a3a26', '#6b4a30', '#2f4a52', '#6a2f2a', '#3a3f5c'];
    const glass = (x, y, a, b, arch) => {
      const path = (k) => {
        g.beginPath();
        if (arch) g.arc(x + a / 2, y + a / 2, a / 2 + k, PI, 0);
        else g.rect(x - k, y - k, a + 2 * k, b + 2 * k);
        g.lineTo(x + a + k, y + b + k);
        g.lineTo(x - k, y + b + k);
        g.closePath();
      };
      g.fillStyle = TRIM;
      path(6);
      g.fill();
      const gr = g.createLinearGradient(0, y, 0, y + b);
      for (const [k, c] of [[0, '#18222c'], [0.6, '#2c3d4a'], [1, '#557080']]) gr.addColorStop(k, c);
      g.fillStyle = gr;
      path(0);
      g.fill();
      for (let k = 1; k < 3; k++) box(TRIM, x + (a * k) / 3 - 1, y + (arch ? 3 : 0), 2, b - (arch ? 3 : 0));
      for (let k = arch ? 1 : 1; k < 4; k++) box(TRIM, x, y + (b * k) / 4 - 1, a, 2);
      box(TRIM, x - 10, y + b + 5, a + 20, 6); // el alféizar
      box('rgba(20,20,24,0.3)', x - 9, y + b + 11, a + 18, 4);
    };
    const shutters = (x, y, a, b, c) => {
      for (const s of [-1, 1]) {
        const q = s < 0 ? x - 6 - a / 2 : x + a + 6;
        box(c, q, y - 2, a / 2, b + 4);
        for (let k = 0; k < 6; k++) box('rgba(255,255,255,0.16)', q + 2, y + 3 + (k * b) / 6, a / 2 - 4, 2);
        box('rgba(0,0,0,0.25)', q + (s < 0 ? a / 2 - 1.5 : 0), y - 2, 1.5, b + 4);
      }
    };
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const x = i * S, y = (ROWS - 1 - j) * S, c = PAINT[(i * 5 + j * 2) % PAINT.length], wood = WOOD[(i * 3 + j) % WOOD.length];
      if (j) {
        box(grey(250), x, y + 114, S, 9); // la imposta entre pisos, con sus ménsulas
        box('rgba(30,30,34,0.35)', x, y + 123, S, 4);
        for (let k = 0; k < 8; k++) box(grey(196), x + k * 16 + 5, y + 122, 6, 6);
        const kind = (i * 3 + j) % 5;
        if (kind === 0) glass(x + 46, y + 28, 36, 58), shutters(x + 46, y + 28, 36, 58, c);
        else if (kind === 1) glass(x + 20, y + 30, 28, 54), glass(x + 80, y + 30, 28, 54);
        else if (kind === 2) {
          glass(x + 44, y + 22, 40, 66, true);
          box('#d8d2c2', x + 58, y + 8, 12, 14); // la clave
        } else if (kind === 3) {
          // mirador de madera pintada
          box(c, x + 22, y + 14, 84, 86);
          box('rgba(255,255,255,0.18)', x + 22, y + 14, 84, 5);
          for (const k of [30, 56, 82]) glass(x + k, y + 28, 16, 46);
          box(c, x + 18, y + 90, 92, 12);
          box('rgba(0,0,0,0.3)', x + 18, y + 102, 92, 4);
        } else {
          glass(x + 22, y + 34, 26, 44), glass(x + 80, y + 34, 26, 44);
          box(c, x + 57, y + 18, 14, 72); // un estandarte entre las dos
          box('#e6d9b0', x + 61, y + 30, 6, 6), box('#e6d9b0', x + 61, y + 44, 6, 6);
        }
      } else {
        box(grey(150, 0.55), x, y + 100, S, 28); // el zócalo
        box(grey(255, 0.5), x, y + 98, S, 3);
        const kind = i % 4;
        if (kind === 0 || kind === 2) {
          const px = kind ? x + 76 : x + 16;
          box(TRIM, px - 6, y + 20, 48, 108);
          box(wood, px, y + 44, 36, 84);
          for (const [a, b] of [[4, 50], [20, 50], [4, 88], [20, 88]]) box('rgba(0,0,0,0.24)', px + a, y + b, 12, 30);
          box('#33454f', px, y + 26, 36, 14); // la luz de arriba de la puerta
          box('#d9a64a', px + 29, y + 84, 4, 4);
          box('#cfc9ba', px - 10, y + 14, 56, 7);
          glass(kind ? x + 18 : x + 82, y + 38, 26, 42);
        } else if (kind === 1) {
          // vidriera de comercio, con su cartel y su toldo
          box(wood, x + 8, y + 22, 112, 106);
          box(c, x + 8, y + 22, 112, 15);
          box('#e6d9b0', x + 30, y + 27, 68, 4);
          for (const k of [14, 48]) glass(x + k + 4, y + 52, 24, 46);
          box('rgba(0,0,0,0.35)', x + 86, y + 48, 26, 80);
          for (let k = 0; k < 8; k++) box(k % 2 ? '#ece4d0' : c, x + 4 + k * 15, y + 37, 15, 11);
        } else glass(x + 18, y + 38, 32, 44), glass(x + 78, y + 38, 32, 44);
      }
    }
  }, { repeat: [1, 1] });
  t.repeat.set(1 / (COLS * STOREY), 1 / (ROWS * STOREY));
  return t;
}

/* Los techos: pizarra, teja y cobre viejo. Cada casa toma uno según su lugar. */
const ROOFS = ['#8d99a4', '#77848f', '#b98a70', '#97a69c', '#a07868', '#868f9a', '#c49a78'];
function roofing(THREE) {
  const t = scaled(blocks(THREE, '#d8d8d8', 'th-techo', { rows: 8, cols: 8, vary: 0.16, slate: true, size: 256 }), 1.5);
  const mat = new THREE.MeshLambertMaterial({ map: t }), tones = ROOFS.map((c) => new THREE.Color(c));
  mat.onBeforeCompile = (s) => {
    s.uniforms.thTones = { value: tones };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec3 thTones[${ROOFS.length}]; varying vec3 thTone;`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vec2 thAt = vec2(0.0);
      #ifdef USE_INSTANCING
        thAt = instanceMatrix[3].xz;
      #endif
      float thDie = fract(sin(dot(thAt, vec2(27.17, 61.73))) * 431.31);
      thTone = thTones[int(floor(thDie * ${ROOFS.length}.0))] * (0.86 + 0.28 * fract(thDie * 37.0));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 thTone;')
      .replace('#include <map_fragment>', `
        vec2 thStep = fwidth(vMapUv) * vec2(textureSize(map, 0));
        diffuseColor *= texture2D(map, vMapUv, clamp(log2(max(max(thStep.x, thStep.y), 1.0)) * 0.85, 0.0, 1.45));`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= thTone;');
  };
  mat.customProgramCacheKey = () => 'thaylen-techo';
  return mat;
}

export function thaylenKit(THREE) {
  const K = kharbranthKit(THREE), { mats, piece, pillar, row, railing, stud, window, statue, painted } = K;
  const std = (o) => new THREE.MeshStandardMaterial(o), lam = (o) => new THREE.MeshLambertMaterial(o);
  mats.fachada.map.dispose();
  Object.assign(mats, {
    pared: painted(THREE, facades(THREE), { shift: COLS, fade: 0.12 }),
    techo: roofing(THREE),
    bloque: painted(THREE, scaled(blocks(THREE, '#a9a294', 'th-bloque', { rows: 8, cols: 5, vary: 0.1, gap: 3, size: 320 }), 4.2)), // la muralla y los muros de las terrazas
    sillar: painted(THREE, scaled(blocks(THREE, '#cfc7b4', 'th-sillar', { rows: 8, cols: 5, vary: 0.06, gap: 2, size: 256 }), 3.4)),
    cobre: std({ color: '#cf8748', roughness: 0.42, metalness: 0.35, emissive: '#4a2208', emissiveIntensity: 0.45 }),
    verdin: lam({ color: '#6fa093' }),
    gema: lam({ color: '#c9f4ff', emissive: '#5fd6ff', emissiveIntensity: 0.9 }),
    cesped: lam({ color: '#6f7f45' }),
  });
  for (const k of ['pared', 'techo', 'bloque', 'sillar', 'cobre', 'verdin', 'gema', 'cesped']) mats[k].name = k;
  const UNTINTED = new Set(['claro', 'piedra', 'muro', 'bronce', 'vidrio', 'madera', 'oscuro', 'casco', 'teja', 'pizarra', 'calle', 'agua', 'hueco', 'techo', 'bloque', 'sillar', 'cobre', 'verdin', 'gema', 'cesped', 'faro']);
  /** Muchas copias de una pieza: el color de cada una sólo va a las paredes y las telas. */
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

  const walls = (p, w, h, d, x = 0, y = 0, z = 0) => p.prism('pared', oct(w, d), y, h, x, z, { cap: false });
  /**
   * Techo a dos aguas sobre un cuerpo de `w` × `d`, con la cumbrera a lo largo
   * de x (o de z, si `front`). El hastial lo cierra el mismo muro.
   */
  const gable = (p, w, d, y, rise, { x = 0, z = 0, front = false, over = 0.16, end = 'revoque' } = {}) => {
    const [len, half] = front ? [d, w / 2] : [w, d / 2], k = rise / half, lip = over * k, ry = front ? PI / 2 : 0;
    p.along(end, [[-half + 0.02, -0.15], [half - 0.02, -0.15], [half - 0.02, 0.02 * k], [0, rise], [-half + 0.02, 0.02 * k]], -len / 2 + 0.03, len / 2 - 0.03, x, y, z, ry); // entra un poco en el muro: sin rendija
    p.along('techo', [[-half - over, -lip], [0, rise], [half + over, -lip], [half + over, -lip + 0.11], [0, rise + 0.13], [-half - over, -lip + 0.11]], -len / 2 - over, len / 2 + over, x, y + 0.015, z, ry);
    return p;
  };
  /** Ventanas del altillo en los dos hastiales de una casa puesta de costado. */
  const attic = (p, w, y, z = 0, s = 1) => [-1, 1].forEach((k) => p.arch(k * (w / 2 - 0.02), y, z, (k * PI) / 2, 0.36 * s, 0.6 * s, { mullion: false, border: 0.08 }));
  const chimney = (p, x, y, z, h = 0.9) => p.box('piedra', 0.34, h, 0.34, x, y, z).box('claro', 0.44, 0.08, 0.44, x, y + h, z).box('oscuro', 0.14, 0.12, 0.14, x, y + h + 0.08, z);
  /** Buhardilla con su ventana, saliendo de un techo que mira a +z. */
  const dormer = (p, x, y, z) => {
    p.box('revoque', 0.62, 0.56, 0.8, x, y, z).arch(x, y + 0.08, z + 0.32, 0, 0.3, 0.4, { mullion: false, border: 0.06 });
    return gable(p, 0.62, 0.8, y + 0.56, 0.32, { x, z, front: true, over: 0.08 });
  };
  const HOUSES = [
    { w: 2.5, tall: 4.3, make: (p) => { // de frente: el hastial a la calle
      gable(walls(p, 2.5, 2.5, 2.3), 2.5, 2.3, 2.5, 1.75, { front: true });
      p.arch(0, 2.75, 1.13, 0, 0.42, 0.72, { mullion: false, border: 0.09 });
      chimney(p, 0.72, 2.9, -0.5, 1.1);
    } },
    { w: 3.75, tall: 4.1, make: (p) => { // de costado, con buhardillas
      gable(walls(p, 3.75, 2.5, 2.3), 3.75, 2.3, 2.5, 1.5);
      attic(p, 3.75, 2.75);
      for (const x of [-0.95, 0.95]) dormer(p, x, 2.62, 0.5);
      chimney(p, 0, 3.6, -0.3, 0.75);
    } },
    { w: 2.5, tall: 5.6, make: (p) => { // alta y angosta, con techo de cuatro aguas
      walls(p, 2.5, 3.75, 2.3);
      p.loft('claro', oct(2.5, 2.3), 3.7, oct(2.76, 2.56), 3.82, 0, 0, { cap: false }).loft('techo', oct(2.76, 2.56), 3.82, oct(0.5, 0.3), 5.3).box('claro', 0.56, 0.1, 0.36, 0, 5.28, 0);
      p.lathe('bronce', [[0.05, 0], [0.09, 0.14], [0.02, 0.24], [0, 0.55]], 0, 5.36, 0, 6);
    } },
    { w: 3.75, tall: 4, make: (p) => { // mansarda
      walls(p, 3.75, 2.5, 2.3);
      p.loft('claro', oct(3.75, 2.3), 2.46, oct(3.98, 2.54), 2.58, 0, 0, { cap: false }).loft('techo', oct(3.98, 2.54), 2.58, oct(3.3, 1.8), 3.62).loft('techo', oct(3.34, 1.84), 3.62, oct(2.4, 0.4), 3.98);
      for (const x of [-1.15, 0, 1.15]) dormer(p, x, 2.62, 0.72);
      chimney(p, 1.45, 3.2, -0.4, 1);
    } },
    { w: 5, tall: 4.7, make: (p) => { // casa de mercader: el cuerpo del medio avanza
      gable(walls(p, 5, 2.5, 2), 5, 2, 2.5, 1.25, { z: -0.15 });
      attic(p, 5, 2.68, -0.15, 0.85);
      gable(walls(p, 2.5, 3.75, 2.3), 2.5, 2.3, 3.75, 1.3, { front: true });
      p.arch(0, 3.95, 1.13, 0, 0.36, 0.55, { mullion: false, border: 0.08 });
      for (const x of [-1.9, 1.9]) chimney(p, x, 3.3, -0.5, 0.9);
    } },
    { w: 2.5, tall: 5, make: (p) => { // hastial escalonado
      gable(walls(p, 2.5, 3.75, 2.3), 2.5, 2.1, 3.75, 1.1, { front: true, over: 0.02, z: -0.1 });
      for (let i = 0; i < 4; i++) p.box('sillar', 2.45 - i * 0.62, 0.36, 0.26, 0, 3.72 + i * 0.36, 1.06).box('claro', 2.6 - i * 0.62, 0.07, 0.32, 0, 4.06 + i * 0.36, 1.06);
      p.arch(0, 3.9, 1.15, 0, 0.34, 0.56, { mullion: false, border: 0.07 });
    } },
    { w: 3.75, tall: 5.4, make: (p) => { // con torrecita en la esquina
      gable(walls(p, 3.75, 2.5, 2.2), 3.75, 2.2, 2.5, 1.35);
      attic(p, 3.75, 2.7, 0, 0.9);
      p.lathe('revoque', [[0.62, 0], [0.62, 3.7]], -1.35, 0, 0.8, 12).lathe('claro', [[0.62, 2.42], [0.7, 2.48], [0.7, 2.56], [0.62, 2.6]], -1.35, 0, 0.8, 12);
      for (const y of [0.55, 1.75, 2.8]) for (const a of [-0.8, 0, 0.8]) p.arch(-1.35 + sin(a) * 0.58, y, 0.8 + cos(a) * 0.58, a, 0.24, 0.5, { mullion: false, border: 0.05 });
      p.lathe('techo', [[0.8, 3.6], [0.5, 4.15], [0, 5.1]], -1.35, 0, 0.8, 12).lathe('bronce', [[0.05, 5.02], [0.07, 5.14], [0, 5.4]], -1.35, 0, 0.8, 5);
      chimney(p, 1.2, 3.2, -0.4, 0.9);
    } },
    { w: 2.5, tall: 3.2, make: (p) => { // baja, con galería de madera
      walls(p, 2.5, 1.25, 2.1, 0, 0, -0.1);
      p.along('techo', [[-1.3, 2.3], [1.35, 1.2], [1.35, 1.3], [-1.3, 2.42]], -1.38, 1.38);
      for (const s of [-1, 1]) p.along('revoque', [[-1.12, 1.24], [0.94, 1.24], [0.94, 1.32], [-1.12, 2.2]], s * 1.2 - 0.05, s * 1.2 + 0.05);
      p.box('revoque', 2.4, 1, 0.06, 0, 1.24, -1.13);
      for (const x of [-1.1, 0, 1.1]) p.box('madera', 0.08, 1.24, 0.08, x, 0, 1.2);
      chimney(p, -0.7, 1.7, -0.6, 0.9);
    } },
  ].map(({ w, tall, make }) => ({ w, tall, piece: piece(make) }));

  /** Depósito del campo: larga nave con portones. */
  const warehouse = (k) => piece((p) => {
    const w = [5.2, 7][k], d = 3.4;
    p.prism('bloque', oct(w, d), 0, 2.3, 0, 0, { cap: false });
    gable(p, w, d, 2.3, 1.3, { over: 0.24, end: 'madera' });
    for (let i = 0; i <= k + 1; i++) {
      const x = (i / (k + 1) - 0.5) * (w - 2);
      p.box('claro', 1.46, 1.76, 0.1, x, 0, d / 2 + 0.02).box('madera', 1.16, 1.6, 0.12, x, 0, d / 2 + 0.05);
      for (const s of [-1, 1]) p.beam('oscuro', [x - s * 0.55, 0.12, d / 2 + 0.13], [x + s * 0.55, 1.5, d / 2 + 0.13], 0.035);
      p.box('oscuro', 0.5, 0.1, 0.9, x, 2.55, d / 2 + 0.2).beam('oscuro', [x, 2.52, d / 2 + 0.58], [x, 1.9, d / 2 + 0.58], 0.015); // la viga con la polea
    }
  });

  /* ---------- los templos ---------- */

  /** Diez, uno para cada Heraldo: la misma idea, y ninguno igual a otro. */
  const temple = (i, broken = false) => piece((p) => {
    const w = [5, 4.6, 5.2, 4.8, 5][i % 5], d = 5, h = [3.3, 3.9, 3.1, 3.6, 3.4][(i * 2) % 5], n = [4, 6, 4, 5, 6][(i * 3) % 5], y = 0.75;
    p.box('claro', w + 0.9, 0.25, d + 0.9).box('claro', w + 0.5, 0.25, d + 0.5, 0, 0.25).box('claro', w + 0.1, 0.25, d + 0.1, 0, 0.5);
    if (broken) { // lo que dejó la tormenta: muros mordidos, columnas quebradas y el techo en el piso
      const r = rng(`th-templo-${i}`), o = { mat: 'sillar', t: 0.4, step: 0.4, jag: 0.35, y };
      K.shard(p, r, w - 0.7, (u) => h * (0.95 - u * 0.5), { ...o, z: d / 2 - 1.6, holes: [[0, 0, 1.05, h * 0.42, true]] });
      K.shard(p, r, w - 0.7, (u) => h * (0.55 + u * 0.6), { ...o, z: -d / 2 + 0.3 });
      for (const s of [-1, 1]) K.shard(p, r, d - 2.1, (u) => h * (s < 0 ? 0.95 - u * 0.4 : 0.4 + u * 0.3), { ...o, x: s * (w / 2 - 0.56), z: -0.65, ry: PI / 2 });
      for (let j = 0; j < n; j++) pillar(p, (j / (n - 1) - 0.5) * (w - 0.5), y, d / 2 - 0.35, j < 2 ? h : h * (0.2 + r() * 0.5), 0.2, LITE ? 5 : 8);
      p.box('claro', (w - 0.5) / (n - 1) + 0.6, 0.34, 0.6, (0.5 / (n - 1) - 0.5) * (w - 0.5), y + h, d / 2 - 0.35);
      const q = new K.Pieza();
      K.rubble(q, r, 16, w - 1.6, d - 2.4);
      (q.parts.sillar ??= []).push(...(q.parts.azotea ?? []));
      delete q.parts.azotea;
      for (let j = 0; j < 9; j++) q.add(j % 3 ? 'claro' : 'techo', new THREE.BoxGeometry(0.5 + r() * 0.7, 0.28, 0.4 + r() * 0.4).rotateZ((r() - 0.5) * 0.6).rotateY(r() * 3).translate((r() - 0.5) * (w - 1.8), 0.2 + r() * 0.2, (r() - 0.5) * (d - 2.6)));
      p.absorb(q, 0, y, -0.6);
      for (let j = 0; j < 3; j++) p.add('claro', new THREE.CylinderGeometry(0.18, 0.18, 0.7 + r(), 8).rotateZ(PI / 2).rotateY(r() * 3).translate((r() - 0.5) * w, 0.18, d / 2 + 0.95 + r() * 0.5));
      return;
    }
    p.box('sillar', w - 0.7, h, d - 1.5, 0, y, -0.65);
    for (let j = 0; j < n; j++) pillar(p, (j / (n - 1) - 0.5) * (w - 0.5), y, d / 2 - 0.35, h, 0.2, LITE ? 5 : 8);
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) p.box('claro', 0.12, h, 0.4, s * (w / 2 - 0.32), y, 0.2 - j * 1.15).box('vidrio', 0.05, h * 0.55, 0.34, s * (w / 2 - 0.34), y + h * 0.25, -0.38 - j * 1.15);
    p.arch(0, y, 0.12, 0, 1.05, h * 0.72, { fill: 'oscuro', mullion: false, border: 0.16 });
    p.box('claro', w + 0.1, 0.34, d, 0, y + h, 0).box('claro', w + 0.36, 0.14, d + 0.26, 0, y + h + 0.34, 0);
    const top = y + h + 0.48, kind = i % 5;
    if (kind === 0) { // frontón
      gable(p, w + 0.1, d, top, 1.35, { front: true, over: 0.14, end: 'claro' });
      p.lathe('bronce', [[0, 0], [0.36, 0.02], [0.36, 0.08], [0, 0.12]], 0, 0, 0, 14).parts.bronce.at(-1).rotateX(PI / 2).translate(0, top + 0.5, d / 2);
    } else if (kind === 1) { // cúpula de verdín sobre tambor
      p.lathe('claro', [[1.62, top], [1.62, top + 0.7], [1.76, top + 0.78], [1.7, top + 0.9]], 0, 0, -0.4, 20).dome('verdin', 1.62, top + 0.88, 0.95, 0, -0.4, { ribs: 8, ribMat: 'claro' }).finial(0, top + 2.4, -0.4, 0.42);
      for (let k = 0; k < 8; k++) p.arch(sin((k / 8) * TAU) * 1.56, top + 0.1, -0.4 + cos((k / 8) * TAU) * 1.56, (k / 8) * TAU, 0.3, 0.52, { mullion: false, border: 0.05 });
    } else if (kind === 2) { // pirámide de gradas, con un fuego arriba
      for (let k = 0; k < 5; k++) p.box('sillar', w - 0.2 - k * 0.86, 0.33, d - 0.2 - k * 0.86, 0, top + k * 0.36, 0).box('claro', w - 0.12 - k * 0.86, 0.06, d - 0.12 - k * 0.86, 0, top + 0.3 + k * 0.36, 0);
      p.lathe('bronce', [[0.12, 0], [0.1, 0.2], [0.42, 0.42], [0.42, 0.5], [0, 0.46]], 0, top + 1.8, 0, 10).lathe('faro', [[0.22, 0], [0.26, 0.2], [0.1, 0.5], [0, 0.72]], 0, top + 2.22, 0, 6);
    } else if (kind === 3) { // bóveda y dos torrecitas
      p.along('verdin', Array.from({ length: 11 }, (_, k) => [cos((k / 10) * PI) * (w / 2 - 0.3), sin((k / 10) * PI) * 1.5]), -d / 2, d / 2 - 0.3, 0, top, 0, PI / 2);
      p.along('claro', Array.from({ length: 11 }, (_, k) => [cos((k / 10) * PI) * (w / 2 - 0.16), sin((k / 10) * PI) * 1.66]), d / 2 - 0.42, d / 2 - 0.14, 0, top, 0, -PI / 2);
      for (const s of [-1, 1]) p.box('sillar', 0.8, 1.9, 0.8, s * (w / 2 - 0.3), top, d / 2 - 0.5).loft('techo', oct(1, 1), top + 1.9, oct(0.05, 0.05), top + 3, s * (w / 2 - 0.3), d / 2 - 0.5);
    } else { // patio de columnas y aguja
      p.prism('sillar', ngon(1.5, 8), top, 1.1, 0, -0.3).loft('claro', ngon(1.5, 8), top + 1.1, ngon(1.72, 8), top + 1.24, 0, -0.3).loft('techo', ngon(1.72, 8), top + 1.24, ngon(0.06, 8), top + 4, 0, -0.3);
      p.finial(0, top + 3.9, -0.3, 0.36);
      for (let k = 0; k < 8; k++) p.arch(sin(((k + 0.5) / 8) * TAU) * 1.36, top + 0.16, -0.3 + cos(((k + 0.5) / 8) * TAU) * 1.36, ((k + 0.5) / 8) * TAU, 0.42, 0.74, { mullion: false, border: 0.07 });
    }
    if (!LITE) for (const s of [-1, 1]) statue(p, s * (w / 2 + 0.05), 0.02, d / 2 + 1.05, 0.72, s);
  });

  /* ---------- el palacio ---------- */

  /** Cuerpo central con pórtico y cúpula de cobre, dos alas que abrazan el patio y cuatro torres. */
  const palace = () => piece((p) => {
    p.box('bloque', 31, 1.5, 15, 0, 0, -1.5).box('claro', 31.3, 0.2, 15.3, 0, 1.5, -1.5);
    p.absorb(flight(7, 1.68, 3.4), 0, 0, 6.155);
    const y = 1.7, wing = (x, z, w, d, floors, front) => {
      const h = floors * 2.5 + 0.4;
      p.box('sillar', w, h, d, x, y, z).box('claro', w + 0.16, 0.5, d + 0.16, x, y, z);
      for (let f = 1; f <= floors; f++) p.box('claro', w + 0.14, 0.16, d + 0.14, x, y + f * 2.5 + (f === floors ? 0.1 : 0), z);
      const n = max(2, Math.round((w - 0.8) / 1.55));
      for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) window(p, x + (i / (n - 1) - 0.5) * (w - 1.7), y + 0.72 + f * 2.5, z + d / 2 - 0.02, 0.62, 1.45, { key: f === 0, bars: 1 });
      if (front) for (let i = 0; i <= n; i++) p.box('claro', 0.2, h - 0.5, 0.14, x + (i / n - 0.5) * (w - 0.3), y + 0.5, z + d / 2 + 0.04);
      p.cornice(w, d, 0, y + h, 0.4, 0.24, x, z);
      return y + h + 0.4;
    };
    // las alas del patio y el cuerpo de atrás
    const yb = wing(0, -5.4, 29, 6.2, 3, true);
    p.loft('techo', oct(29.3, 6.5), yb, oct(26.4, 2.4), yb + 2).box('claro', 26.5, 0.14, 2.5, 0, yb + 1.94, -5.4).parts.techo.at(-1).translate(0, 0, -5.4);
    p.parts.techo.at(-2)?.translate(0, 0, -5.4);
    for (const s of [-1, 1]) {
      const ya = wing(s * 12.4, 1.4, 4.6, 7.6, 2, false);
      gable(p, 4.8, 7.8, ya, 1.7, { x: s * 12.4, z: 1.4, front: true, end: 'claro' });
      for (let i = 0; i < 3; i++) p.arch(s * 10.12, y + 0.7, -0.7 + i * 2.1, -s * PI / 2, 0.7, 1.5, { border: 0.1 }).arch(s * 10.12, y + 3.2, -0.7 + i * 2.1, -s * PI / 2, 0.7, 1.4, { border: 0.1 });
      // torres: una en la punta de cada ala y otra en cada esquina de atrás
      for (const [x, z, h, w] of [[s * 15.2, 5.4, 9.4, 2.3], [s * 14.9, -7.6, 13, 2.7]]) {
        p.prism('sillar', ngon(w * 0.62, 8), 0, h, x, z).prism('claro', ngon(w * 0.68, 8), 0, 1.7, x, z);
        for (const k of [0.45, 0.72]) p.prism('claro', ngon(w * 0.66, 8), h * k, 0.18, x, z);
        for (const k of [0.3, 0.52, 0.79]) for (const a of [0, PI / 4, -PI / 4]) p.arch(x + sin(a) * w * 0.53, h * k, z + cos(a) * w * 0.53, a, 0.36, 0.95, { mullion: false, border: 0.08 });
        p.loft('claro', ngon(w * 0.62, 8), h, ngon(w * 0.8, 8), h + 0.35, x, z).loft('techo', ngon(w * 0.8, 8), h + 0.35, ngon(0.06, 8), h + 3.4, x, z).finial(x, h + 3.3, z, 0.5);
      }
    }
    // el pórtico
    p.box('claro', 10.6, 0.24, 4.4, 0, y, 0.4);
    for (let i = 0; i < 8; i++) pillar(p, (i / 7 - 0.5) * 9.4, y + 0.24, 2.1, 6.4, 0.36);
    p.box('sillar', 10, 7.1, 3.4, 0, y, -1.2).arch(0, y + 0.24, 0.46, 0, 2, 4.6, { fill: 'oscuro', mullion: false, border: 0.26 });
    for (const x of [-3.7, -2.2, 2.2, 3.7]) window(p, x, y + 0.9, 0.46, 0.7, 1.9).arch(x, y + 4.1, 0.46, 0, 0.7, 1.5, { border: 0.1 });
    p.box('claro', 10.5, 0.7, 5.6, 0, y + 6.64, -0.2).box('claro', 10.9, 0.18, 6, 0, y + 7.34, -0.2);
    row(p, 'claro', LITE ? 13 : 27, 10, 0.16, 0.2, 0.3, 0, y + 7.12, 2.7);
    p.along('claro', [[-5.45, 0], [5.45, 0], [0, 2.3]], -2.7, 2.6, 0, y + 7.52, 0, PI / 2);
    p.lathe('cobre', [[0, 0], [0.75, 0.02], [0.75, 0.12], [0.55, 0.16], [0, 0.2]], 0, 0, 0, 20).parts.cobre.at(-1).rotateX(PI / 2).translate(0, y + 8.36, 2.7);
    // la cúpula
    const c = -4.6, base = yb + 0.5;
    p.prism('sillar', ngon(5.3, 8), yb - 0.5, 2.6, 0, c).prism('claro', ngon(5.5, 8), base + 2.1, 0.3, 0, c);
    p.lathe('sillar', [[4.2, 0], [4.2, 3.2]], 0, base + 2.4, c, 32);
    for (let i = 0; i < 16; i++) {
      const a = ((i + 0.5) / 16) * TAU, b = (i / 16) * TAU;
      pillar(p, sin(a) * 4.5, base + 2.4, c + cos(a) * 4.5, 3.1, 0.17, 5);
      p.arch(sin(b) * 4.12, base + 2.9, c + cos(b) * 4.12, b, 0.66, 2, { border: 0.1, mullion: false });
    }
    p.lathe('claro', [[4.2, 0], [4.95, 0.1], [4.95, 0.38], [4.5, 0.5], [4.3, 0.9]], 0, base + 5.45, c, 32);
    p.dome('cobre', 4.35, base + 6.3, 1.02, 0, c, { ribs: 16, ribMat: 'bronce' });
    p.lathe('claro', [[0.9, 0], [0.9, 0.2], [0.62, 0.26], [0.62, 1.4], [0.85, 1.5], [0.8, 1.6]], 0, base + 10.55, c, 12).dome('cobre', 0.72, base + 12.1, 1.1, 0, c, { ribs: 0 }).finial(0, base + 12.8, c, 0.85);
    for (const s of [-1, 1]) railing(p, [s * 3.9, 5.75], [s * 9.9, 5.75], y), stud(p, s * 3.85, y, 5.75), stud(p, s * 9.95, y, 5.75), statue(p, s * 4.6, 0, 9.4, 1.5, s);
  });

  /** La reserva de gemas: un cubo de piedra sin una sola ventana. */
  const reserve = () => piece((p) => {
    p.loft('bloque', oct(8.4, 6.4, 0.8), 0, oct(7.6, 5.6, 0.7), 4.6).loft('claro', oct(7.6, 5.6, 0.7), 4.6, oct(8.1, 6.1, 0.8), 4.85);
    p.rim('bloque', oct(8.1, 6.1, 0.8), oct(7.2, 5.2, 0.7), 4.85, 0.55);
    for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) p.lathe('bloque', [[1.15, 0], [0.95, 1.2], [0.92, 5], [1.12, 5.2], [1.12, 5.9], [0.86, 5.9], [0.86, 5.4], [0, 5.4]], x * 3.9, 0, z * 2.9, 12);
    for (const x of [-2.2, 2.2]) p.along('bloque', [[2.6, 0], [3.7, 0], [3.5, 1], [2.9, 3.9], [2.6, 4]], x - 0.35, x + 0.35);
    p.prism('bloque', oct(4.4, 3), 4.6, 1.7, 0, -0.4).loft('pizarra', oct(4.8, 3.4), 6.3, oct(2.6, 0.7), 7.4, 0, -0.4);
    p.box('claro', 2.6, 3, 0.5, 0, 0, 3).box('oscuro', 1.7, 2.5, 0.12, 0, 0, 3.24);
    for (const y of [0.4, 1.2, 2]) p.box('bronce', 1.7, 0.1, 0.05, 0, y, 3.32);
    p.lathe('gema', [[0, -0.3], [0.2, 0], [0, 0.34]], 0, 2.74, 3.3, 6);
  });

  /** La torre de una puerta de la muralla: baja y maciza. */
  const bastion = (h = 6.6) => piece((p) => {
    p.lathe('bloque', [[2.25, 0], [1.95, 1.6], [1.85, h - 0.7], [2.2, h - 0.3], [2.2, h]], 0, 0, 0, 14).lathe('claro', [[2.2, h], [2.28, h + 0.02], [2.28, h + 0.14], [1.7, h + 0.14]], 0, 0, 0, 14);
    p.lathe('techo', [[2.5, h + 0.9], [1.4, h + 2], [0, h + 3.1]], 0, 0, 0, 14).lathe('oscuro', [[0, h + 0.94], [2.46, h + 0.88]], 0, 0, 0, 14);
    for (let i = 0; i < 7; i++) p.box('madera', 0.16, 0.86, 0.16, sin((i / 7) * TAU) * 1.95, h + 0.1, cos((i / 7) * TAU) * 1.95);
    for (const a of [-0.6, 0.6, PI]) p.box('hueco', 0.16, 0.9, 0.1, sin(a) * 1.88, h * 0.5, cos(a) * 1.88, a);
    p.finial(0, h + 3, 0, 0.4);
  });

  /* ---------- la Puerta Juramentada ---------- */

  /** La plataforma. Mientras nadie sabe usarla es un jardín con estatuas; `open`: despejada. */
  const oathgate = (R, open) => piece((p) => {
    p.lathe('sillar', [[R + 0.1, -4], [R + 0.1, 0.9]], 0, 0, 0, 40).lathe('claro', [[R + 0.1, 0.9], [R + 0.34, 0.94], [R + 0.34, 1.2], [R - 0.3, 1.2], [R - 0.3, 1]], 0, 0, 0, 40);
    p.lathe('ralinsa', [[R - 0.28, 1], [0, 1]], 0, 0, 0, 40);
    for (const q of [R * 0.52, R * 0.8]) p.lathe('bronce', [[q + 0.09, 1.02], [q - 0.09, 1.02]], 0, 0, 0, 40);
    // el edificio de control
    p.prism('claro', ngon(1.9, 20), 1, 0.3).prism('sillar', ngon(1.4, 20), 1.3, 2).prism('claro', ngon(1.75, 20), 3.3, 0.3).dome('cobre', 1.45, 3.6, 0.72, 0, 0, { ribs: 10 });
    p.arch(0.99, 1.3, 0.99, PI / 4, 0.7, 1.5, { fill: 'oscuro', mullion: false, border: 0.1 });
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU + 0.31;
      pillar(p, sin(a) * 1.55, 1.3, cos(a) * 1.55, 2, 0.1, 5);
      p.box('claro', 0.5, 0.4, 0.5, sin(a) * (R - 0.55), 1, cos(a) * (R - 0.55), a).lathe('gema', [[0.02, 0], [0.17, 0.3], [0.02, 0.66]], sin(a) * (R - 0.55), 1.42, cos(a) * (R - 0.55), 6);
    }
    if (open) return;
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * TAU, x = sin(a) * R * 0.66, z = cos(a) * R * 0.66;
      if (k % 2) statue(p, x, 1.02, z, 1.05, k % 4 === 1 ? 1 : -1);
      else p.rim('claro', oct(1.7, 1.7), oct(1.4, 1.4), 1, 0.36, x, z).box('oscuro', 1.42, 0.26, 1.42, x, 1, z);
    }
  });
  /** Dónde están los canteros de la plataforma. */
  const GARDEN = (R) => [0, 2, 4, 6].map((k) => [sin(((k + 0.5) / 8) * TAU) * R * 0.66, cos(((k + 0.5) / 8) * TAU) * R * 0.66]);
  /** Escalinata de piedra, con escalones de una persona: baja `rise` a lo largo de `run`, hacia +z. */
  const flight = (w, rise, run) => piece((p) => {
    const n = LITE ? Math.round(rise / 0.38) : Math.round(rise / 0.22);
    for (let i = 0; i < n; i++) p.box('sillar', w, rise * (1 - i / n), run / n, 0, 0, (run / n) * (i + 0.5));
    for (const s of [-1, 1]) p.along('claro', [[0, 0], [run + 0.2, 0], [run + 0.2, 0.35], [run - 0.4, 0.45], [0.3, rise + 0.5], [0, rise + 0.5]], -0.27, 0.27, s * (w / 2 + 0.27));
  });

  return { ...K, spread, HOUSES, warehouse, temple, palace, reserve, bastion, oathgate, GARDEN, flight, gable, walls };
}
