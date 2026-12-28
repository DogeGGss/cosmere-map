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
function facades(THREE, ruined) {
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
    const FRAME = ruined ? '#a8977a' : '#e9d9b4', DARK = ruined ? '#0b0706' : '#26333f', WOOD = ruined ? ['#2e1f16', '#3a281b', '#241812'] : ['#6d4428', '#805634', '#4f6b70', '#7a3a2c', '#5d6b3c'];
    if (ruined) for (let i = 0; i < 26; i++) bricks(g, r, r() * w, r() * h, 30 + r() * 60);
    const pane = (x, y, a, b, arch) => {
      if (ruined) plume(g, x + a / 2, y + 6, a * 0.75, 40 + r() * 46);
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
      gr.addColorStop(0, ruined ? '#080504' : '#141c26');
      gr.addColorStop(0.75, DARK);
      gr.addColorStop(1, ruined ? '#2a1610' : '#42586a');
      g.fillStyle = gr;
      path(0);
      g.fill();
      if (ruined) return;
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
          if (ruined) plume(g, x + 64, y + 46, 60, 44);
          g.fillStyle = ruined ? '#0b0706' : '#1d1a1c';
          g.fillRect(x + 10, y + 44, 108, 84);
          if (ruined) {
            g.fillStyle = '#33231a';
            g.fillRect(x + 6, y + 40, 116, 7);
            g.save();
            g.translate(x + 20, y + 50);
            g.rotate(0.62);
            g.fillRect(0, 0, 96, 6);
            g.restore();
            continue;
          }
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

/** Humo pegado a la pared, por encima de un vano. */
function plume(g, x, y, half, tall) {
  for (let k = 0; k < 5; k++) {
    const gr = g.createLinearGradient(0, y, 0, y - tall * (1 - k * 0.13));
    gr.addColorStop(0, 'rgba(22,20,20,0.34)');
    gr.addColorStop(1, 'rgba(22,20,20,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x - half * (1 - k * 0.16), y);
    g.quadraticCurveTo(x - half * (1.25 - k * 0.2), y - tall * 0.5, x - half * 0.5, y - tall);
    g.lineTo(x + half * 0.6, y - tall);
    g.quadraticCurveTo(x + half * (1.2 - k * 0.2), y - tall * 0.5, x + half * (1 - k * 0.16), y);
    g.fill();
  }
}
/** Revoque caído: asoman las hiladas de piedra. */
function bricks(g, r, x, y, s) {
  for (let j = 0; j < s / 9; j++) for (let i = 0; i < s / 16; i++) {
    const u = (i * 16) / s - 0.5, v = (j * 9) / s - 0.5;
    if (u * u + v * v > 0.16 + r() * 0.09) continue;
    const q = 92 + r() * 40;
    g.fillStyle = `rgb(${q | 0},${(q * 0.8) | 0},${(q * 0.64) | 0})`;
    g.fillRect(x + i * 16 + (j % 2) * 8, y + j * 9, 15, 8);
  }
}
/** Pared vaciada por el fuego: en cada paño, el hollín que salió por el vano del medio. */
function charred(THREE) {
  const N = 4, t = canvasTexture(THREE, N * S, N * S, (g, w, h) => {
    const r = rng('kh-quemada');
    g.fillStyle = '#dedede';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      const q = r() < 0.4 ? 250 : 120;
      g.fillStyle = `rgba(${q},${q},${q},${0.05 + r() * 0.1})`;
      g.fillRect(r() * w, r() * h, 10 + r() * 60, 5 + r() * 36);
    }
    for (let i = 0; i < 20; i++) bricks(g, r, r() * w, r() * h, 36 + r() * 60);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5) * S, y = (N - j) * S;
      if (r() < 0.8) plume(g, x, y - 80, 30 + r() * 14, 46 + r() * 50);
      g.fillStyle = 'rgba(90,84,80,0.4)'; // la línea del piso
      g.fillRect(i * S, y - 4, S, 4);
    }
  }, { repeat: [1, 1] });
  t.repeat.set(1 / (N * STOREY), 1 / (N * STOREY));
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
    fachada: painted(THREE, facades(THREE, ruined), { shift: COLS, fade: ruined ? 0 : 0.2, soot: ruined }),
    ...(ruined ? {
      quemada: painted(THREE, charred(THREE), { shift: 4, soot: true }),
      ahumada: painted(THREE, (() => { // la piedra del Cónclave, con hollín
        const t = blocks(THREE, soot('#b9a583'), 'kb-ahumada', { rows: 16, cols: 8, vary: 0.12, size: 512 }), c = t.image.getContext('2d'), q = rng('kb-hollin');
        c.globalAlpha = 0.45;
        for (let i = 0; i < 16; i++) for (const [x, y, s] of [[q() * 512, q() * 512, 24 + q() * 60]]) for (const dx of [-512, 0, 512]) for (const dy of [0, 512]) plume(c, x + dx, y + dy, s, s * (1.6 + q()));
        t.needsUpdate = true;
        return scaled(t, 8);
      })()),
    } : {}),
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
      const t = blocks(THREE, soot('#8a5f3c', 0.6), 'kb-casco', { rows: 12, cols: 2, vary: 0.12, gap: 2, size: 256 });
      return scaled(t, 2.6);
    })(), { extra: { side: THREE.DoubleSide } }),
    vela: painted(THREE, scaled(sail, 1.6), { extra: { side: THREE.DoubleSide } }),
    faro: lam({ color: ruined ? '#1a1416' : '#fff0b8', emissive: ruined ? '#000000' : '#ffca5a', emissiveIntensity: 1.1 }),
    avios: kitMaterial(THREE),
  };
  for (const [name, m] of Object.entries(mats)) m.name = name;
  const UNTINTED = new Set(['ahumada', 'claro', 'piedra', 'muro', 'bronce', 'vidrio', 'madera', 'oscuro', 'casco', 'teja', 'pizarra', 'calle', 'agua', 'hueco']);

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
      p.beam('madera', [0.2, 0.44, z * 0.3], [0.6, 0.4, z * 0.24], 0.028).beam('madera', [0.6, 0.4, z * 0.24], [1.42, 0.27, z * 0.2], 0.026);
      p.box('madera', 0.42, 0.05, 0.05, -0.24, 0.86, z * 0.33).box('oscuro', 0.04, 0.38, 0.04, -0.05, 0.49, z * 0.33); // el apoyabrazos
    }
    p.box('madera', 0.8, 0.09, 0.66, -0.1, 0.42, 0).box('revoque', 0.26, 0.24, 0.6, -0.22, 0.51, 0).box('madera', 0.08, 0.6, 0.66, -0.46, 0.45, 0).box('revoque', 0.05, 0.34, 0.56, -0.4, 0.72, 0);
    // la capota: tres varillas que salen del respaldo y la tela tendida encima
    const hood = (a, z) => [-0.2 + cos(a) * 0.52, 0.98 + sin(a) * 0.5, z], turnAt = (i) => PI * (1.04 - (i / 8) * 0.74), pos = [];
    for (let i = 0; i < 8; i++) {
      const [a, b] = [turnAt(i), turnAt(i + 1)];
      pos.push(...hood(a, -0.36), ...hood(a, 0.36), ...hood(b, -0.36), ...hood(b, -0.36), ...hood(a, 0.36), ...hood(b, 0.36));
      for (const z of [-0.35, 0.35]) p.beam('oscuro', hood(a, z), hood(b, z), 0.014);
    }
    p.add('vela', new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)));
    for (const z of [-0.35, 0.35]) for (const i of [0, 4, 8]) p.beam('oscuro', [-0.4, 0.88, z], hood(turnAt(i), z), 0.013);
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

  const BELL = [[0.4, 0], [0.3, 0.12], [0.24, 0.3], [0.2, 0.5], [0.1, 0.6], [0, 0.62]], HOLLOW = [[0, 0.56], [0.17, 0.48], [0.21, 0.28], [0.27, 0.12], [0.36, 0], [0.4, 0]];
  /** Una campana colgada: el eje está en y = 0. */
  const bell = (s = 1) => piece((p) => p.lathe('bronce', BELL.map(([a, b]) => [a * s, (b - 0.7) * s]), 0, 0, 0, 12).lathe('bronce', HOLLOW.map(([a, b]) => [a * s, (b - 0.7) * s]), 0, 0, 0, 12).lathe('oscuro', [[0, -0.85 * s], [0.07 * s, -0.78 * s], [0.03 * s, -0.66 * s], [0.02 * s, -0.3 * s]], 0, 0, 0, 6));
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

  /** Columna acanalada, con basa redonda y capitel. */
  const pillar = (p, x, y, z, h, r, flutes = LITE ? 8 : 12) => {
    const shaft = new THREE.CylinderGeometry(r * 0.84, r, h * 0.84, flutes * 2, 1, true).translate(0, h * 0.5, 0), q = shaft.attributes.position;
    for (let i = 0; i < q.count; i++) if ((i % (flutes * 2 + 1)) % 2) q.setXYZ(i, q.getX(i) * 0.88, q.getY(i), q.getZ(i) * 0.88);
    shaft.deleteAttribute('normal');
    p.add('claro', shaft, place(x, y, z));
    p.box('claro', r * 2.6, h * 0.035, r * 2.6, x, y, z);
    p.lathe('claro', [[1.24, 0.035], [1.28, 0.05], [1.1, 0.068], [1.02, 0.085]].map(([a, b]) => [a * r, b * h]), x, y, z, 16);
    p.lathe('claro', [[0.84, 0.915], [0.96, 0.925], [0.88, 0.935], [1.2, 0.962]].map(([a, b]) => [a * r, b * h]), x, y, z, 16);
    return p.box('claro', r * 2.7, h * 0.04, r * 2.7, x, y + h * 0.96, z);
  };
  /** Piezas iguales en fila, sobre una pared que mira a +z. */
  const row = (p, mat, n, span, w, h, d, x, y, z) => {
    for (let i = 0; i < n; i++) p.box(mat, w, h, d, x + (i / (n - 1) - 0.5) * span, y, z);
    return p;
  };
  /** Balaustrada de (ax, az) a (bx, bz). */
  const railing = (p, [ax, az], [bx, bz], y, h = 0.72) => {
    const len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(az - bz, bx - ax), cx = (ax + bx) / 2, cz = (az + bz) / 2, n = max(2, Math.round(len / (LITE ? 0.8 : 0.42)));
    p.box('claro', len - 0.3, 0.12, 0.26, cx, y, cz, ry).box('claro', len - 0.3, 0.12, 0.3, cx, y + h - 0.12, cz, ry);
    for (let i = 1; i < n; i++) p.lathe('claro', [[0.05, 0.12], [0.1, 0.24], [0.045, h - 0.24], [0.08, h - 0.12]], ax + ((bx - ax) * i) / n, y, az + ((bz - az) * i) / n, LITE ? 4 : 6);
    return p;
  };
  /** El pilar de la esquina de una baranda. */
  const stud = (p, x, y, z, h = 0.95) => p.box('claro', 0.4, h - 0.12, 0.4, x, y, z).box('claro', 0.52, 0.13, 0.52, x, y + h - 0.12, z);
  /** Ventana con alféizar, clave y una reja de bronce. */
  const window = (p, x, y, z, w, h, { key = true, bars = LITE ? 1 : 2 } = {}) => {
    p.arch(x, y, z, 0, w, h, { mullion: true, border: 0.13 });
    for (let i = 1; i <= bars; i++) p.box('bronce', w, 0.05, 0.05, x, y + ((h - w / 2) * i) / bars - 0.025, z + 0.18);
    p.box('claro', w + 0.5, 0.13, 0.3, x, y - 0.13, z + 0.15);
    return key ? p.box('claro', 0.2, 0.36, 0.24, x, y + h - 0.02, z + 0.12) : p;
  };
  /** Alguien de piedra, envuelto en su túnica, sobre un pedestal. */
  const statue = (p, x, y, z, s = 1, arm = 1) => {
    const q = new Pieza();
    q.box('claro', 0.62, 0.34, 0.62).box('claro', 0.74, 0.09, 0.74, 0, 0.34);
    q.add('claro', new THREE.LatheGeometry([[0.27, 0.43], [0.23, 0.8], [0.17, 1.18], [0.23, 1.5], [0.2, 1.62], [0.07, 1.7], [0.065, 1.76]].map(([a, b]) => new THREE.Vector2(a, b)), 9).scale(1, 1, 0.78));
    q.add('claro', new THREE.SphereGeometry(0.125, 9, 7).scale(0.9, 1.15, 1).translate(0, 1.87, 0.01));
    q.beam('claro', [arm * 0.2, 1.56, 0], [arm * 0.3, 1.24, 0.12], 0.062).beam('claro', [arm * 0.3, 1.24, 0.12], [arm * 0.12, 1.34, 0.28], 0.052);
    q.beam('claro', [arm * -0.2, 1.56, 0], [arm * -0.27, 1.08, 0.06], 0.06).box('claro', 0.22, 0.28, 0.07, arm * 0.06, 1.24, 0.31);
    return p.absorb(q, x, y, z, 0, s);
  };
  /** Tallado contra la roca: cuerpo central con frontón y cúpula, dos alas de galerías y dos torres con campanas. */
  const conclave = () => piece((p) => {
    // la explanada y la escalinata del centro
    p.box('claro', 33, 1.02, 9, 0, 0, 0).box('claro', 33.3, 0.18, 9.3, 0, 1.02, 0);
    p.box('piedra', 33.24, 0.24, 9.24, 0, 0, 0);
    p.stairs(8, 1.2, 2.6, 8, 0, 0, 4.65);
    for (const s of [-1, 1]) for (const x of [5.6, 16.1]) statue(p, s * x, 1.2, 4.05, 1.25, s);
    // las alas: dos pisos de galerías, cada uno con su friso
    for (const s of [-1, 1]) {
      const x = s * 10.4;
      p.box('piedra', 9.4, 9.2, 5, x, 1.2, -1.6);
      p.box('claro', 9.44, 0.5, 5.08, x, 1.2, -1.6); // el zócalo
      for (const y of [1.2, 5.3]) {
        for (let i = 0; i < 7; i++) pillar(p, x + (i / 6 - 0.5) * 8.5, y, 1.75, 3.3, 0.23, LITE ? 5 : 8);
        p.box('claro', 9.3, 0.3, 0.78, x, y + 3.3, 1.75).box('claro', 9.6, 0.2, 3.3, x, y + 3.78, 0.85);
        row(p, 'claro', LITE ? 13 : 31, 9, 0.13, 0.18, 0.66, x, y + 3.6, 1.75);
        for (let i = 0; i < 6; i++) window(p, x + (i / 5 - 0.5) * 7.1, y + (y < 2 ? 0.62 : 0.2), 0.9, 0.82, y < 2 ? 2.1 : 2.3, { key: false });
      }
      // baranda de la galería de arriba
      for (let i = 0; i < 6; i++) railing(p, [x + (i / 6 - 0.5) * 8.5 + 0.2, 1.95], [x + ((i + 1) / 6 - 0.5) * 8.5 - 0.2, 1.95], 5.3, 0.62);
      row(p, 'claro', 7, 8.5, 0.5, 0.95, 0.12, x, 9.36, 0.96); // pilastras del ático
      p.cornice(9.6, 5.2, 0, 10.4, 0.5, 0.3, x, -1.6);
      const [x0, x1] = [x - 4.7, x + 4.7];
      for (let i = 0; i < 3; i++) railing(p, [lerp(x0, x1, i / 3), 0.95], [lerp(x0, x1, (i + 1) / 3), 0.95], 10.9);
      for (let i = 0; i <= 3; i++) stud(p, lerp(x0, x1, i / 3), 10.9, 0.95);
      for (const i of [1, 2]) statue(p, lerp(x0, x1, i / 3), 11.85, 0.95, 0.72, i === 1 ? 1 : -1);
      // la torre de la punta, con esquinas de sillares y un balcón
      const t = s * 16.9;
      p.box('piedra', 3.4, 13, 3.4, t, 0, -1).box('claro', 3.6, 1.5, 3.6, t, 0, -1);
      for (const y of [4.9, 8.9]) p.box('claro', 3.62, 0.24, 3.62, t, y, -1);
      for (let i = 0; i < (LITE ? 0 : 14); i++) for (const a of [-1, 1]) p.box('claro', i % 2 ? 0.62 : 0.42, 0.5, 0.1, t + a * (i % 2 ? 1.41 : 1.51), 1.75 + i * 0.8, 0.74);
      for (const [y, h] of [[2, 2.2], [5.9, 2.3], [9.8, 2.2]]) window(p, t, y, 0.7, 0.95, h);
      p.box('claro', 2.1, 0.18, 0.85, t, 5.5, 1.1);
      for (const a of [-0.7, 0.7]) p.along('claro', [[0, 0], [0.7, 0], [0, -0.55]], a - 0.1, a + 0.1, t, 5.5, 0.7);
      railing(p, [t - 0.95, 1.42], [t + 0.95, 1.42], 5.68, 0.55);
      row(p, 'claro', 9, 3.2, 0.16, 0.22, 0.2, t, 12.75, 0.78);
      p.cornice(3.4, 3.4, 0, 13, 0.5, 0.25, t, -1);
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        p.box('claro', 0.55, 3, 0.55, t + a * 1.3, 13.5, -1 + b * 1.3).box('claro', 0.7, 0.16, 0.7, t + a * 1.3, 15.5, -1 + b * 1.3);
        p.finial(t + a * 1.6, 16.95, -1 + b * 1.6, 0.3);
      }
      for (const b of [-1, 1]) p.box('claro', 2.05, 0.4, 0.42, t, 16.1, -1 + b * 1.3).box('claro', 0.42, 0.4, 2.05, t + b * 1.3, 16.1, -1);
      p.box('oscuro', 2.5, 0.18, 0.18, t, 16.14, -1).cornice(3.2, 3.2, 0, 16.5, 0.45, 0.25, t, -1);
      p.dome('teja', 1.55, 16.95, 1.1, t, -1, { ribs: 8, ribMat: 'bronce' }).finial(t, 18.55, -1, 0.7);
    }
    // el cuerpo central y su pórtico
    p.box('piedra', 13, 10.4, 7, 0, 1.2, -0.8).box('claro', 13.1, 0.7, 7.1, 0, 1.2, -0.8);
    for (const x of [-5.1, 5.1]) window(p, x, 2.4, 2.72, 1.15, 3.1), window(p, x, 6.9, 2.72, 1.05, 2.8);
    for (const x of [-3.1, 3.1]) window(p, x, 2.4, 2.72, 1.05, 3.4), window(p, x, 7.1, 2.72, 0.9, 2.4);
    // el portón: dos hojas con tableros y clavos
    p.arch(0, 1.2, 2.72, 0, 2.9, 6.7, { fill: 'oscuro', border: 0.36, mullion: false }).box('claro', 0.5, 0.7, 0.32, 0, 7.8, 2.86);
    p.box('hueco', 0.08, 5.1, 0.03, 0, 1.22, 2.9);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) p.box('madera', 0.98, 0.96, 0.06, s * 0.72, 1.45 + i * 1.2, 2.89).box('bronce', 1.3, 0.08, 0.05, s * 0.72, 2.47 + i * 1.2, 2.9);
      p.lathe('bronce', [[0.12, 0], [0.16, 0.05], [0.12, 0.1]], s * 0.2, 3.5, 3, 8);
    }
    for (let i = 0; i < 8; i++) pillar(p, (i / 7 - 0.5) * 12, 1.2, 3.8, 9.2, 0.46);
    // arquitrabe, friso y cornisa
    p.box('claro', 13.2, 0.55, 1.3, 0, 10.4, 3.8).box('piedra', 13.1, 0.6, 1.2, 0, 10.95, 3.8);
    row(p, 'claro', 15, 12.6, 0.36, 0.6, 0.16, 0, 10.95, 4.42);
    if (!LITE) row(p, 'claro', 45, 13, 0.14, 0.2, 0.3, 0, 11.55, 4.5);
    p.box('claro', 13.3, 0.2, 6.6, 0, 11.55, 1).box('claro', 14.2, 0.45, 9, 0, 11.75, 0.6);
    // el frontón, con su escudo y dos figuras recostadas
    p.along('piedra', [[4.7, 0], [4.7, 0.001], [2.9, 0.001], [2.9, 0]], -6.6, 6.6, 0, 12.2);
    const gable = (mat, hw, h, d, z, y = 12.2) => p.add(mat, new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-hw, 0), new THREE.Vector2(hw, 0), new THREE.Vector2(0, h)]), { depth: d, bevelEnabled: false }).translate(0, y, z));
    gable('piedra', 6.5, 2.35, 1.7, 2.95);
    for (const s of [-1, 1]) {
      const a = Math.atan2(2.45, 6.9), len = Math.hypot(6.9, 2.45);
      p.add('claro', new THREE.BoxGeometry(len, 0.3, 2.3).rotateZ(-s * a).translate(s * 3.45, 13.5, 3.85));
      for (let i = 1; i < (LITE ? 0 : 15); i++) p.add('claro', new THREE.BoxGeometry(0.16, 0.18, 0.22).rotateZ(-s * a).translate(s * 6.9 * (1 - i / 15), 12 + 2.45 * (i / 15) + 0.02, 4.78));
      // campanas talladas, cada vez más chicas hacia la punta
      for (const [x, k] of [[1.5, 1.5], [2.65, 1.1], [3.55, 0.75]]) p.add('claro', new THREE.LatheGeometry(BELL.map(([u, v]) => new THREE.Vector2(u * k, v * k)), 12).scale(1, 1, 0.45).translate(s * x, 12.42, 4.66));
    }
    p.add('oscuro', new THREE.CylinderGeometry(0.72, 0.72, 0.1, 24).rotateX(PI / 2).translate(0, 13.15, 4.67)).add('claro', new THREE.TorusGeometry(0.76, 0.1, 6, 24).translate(0, 13.15, 4.7));
    p.add('bronce', new THREE.LatheGeometry(BELL.map(([u, v]) => new THREE.Vector2(u * 1.5, v * 1.5)), 14).scale(1, 1, 0.45).translate(0, 12.72, 4.74));
    statue(p, 0, 14.72, 3.9, 0.85);
    // la terraza de atrás, con su baranda y sus fuegos
    for (const s of [-1, 1]) {
      railing(p, [s * 6.95, 4.6], [s * 6.95, 0.6], 12.2).box('claro', 0.3, 0.72, 4.2, s * 6.95, 12.2, -1.7);
      stud(p, s * 6.95, 12.2, 4.8).box('claro', 0.42, 0.85, 0.42, s * 6.95, 12.2, 0.4);
      p.lathe('bronce', [[0.12, 13.15], [0.2, 13.3], [0.46, 13.65], [0.52, 13.85], [0, 13.8]], s * 6.95, 0, 4.8, 10);
    }
    // segundo piso, una galería de arcos
    p.prism('piedra', oct(12, 6.4, 1.1), 12.2, 5, 0, -1.8);
    row(p, 'claro', LITE ? 15 : 33, 9.6, 0.15, 0.22, 0.24, 0, 16.98, 1.46);
    p.cornice(12, 6.4, 1.1, 17.2, 0.55, 0.35, 0, -1.8);
    for (let i = 0; i < 7; i++) window(p, (i / 6 - 0.5) * 8, 13, 1.42, 0.86, 2.9);
    for (let i = 0; i <= 7; i++) pillar(p, (i / 7 - 0.5) * 9.3, 12.2, 1.72, 4.6, 0.17, 6);
    p.box('claro', 9.8, 0.2, 0.55, 0, 16.8, 1.7);
    for (let i = 0; i < 4; i++) railing(p, [(i / 4 - 0.5) * 10, 1.35], [((i + 1) / 4 - 0.5) * 10, 1.35], 17.75, 0.6);
    for (let i = 0; i <= 4; i++) stud(p, (i / 4 - 0.5) * 10, 17.75, 1.35, 0.8);
    for (const s of [-1, 1]) {
      p.prism('claro', ngon(1.2, 8), 17.75, 0.5, s * 4.9, -1.9).dome('teja', 1.08, 18.25, 1.05, s * 4.9, -1.9, { ribs: 6, ribMat: 'bronce' }).finial(s * 4.9, 19.3, -1.9, 0.5);
    }
    // y arriba, el templete de la campana mayor
    p.prism('claro', ngon(3.7, 8), 17.75, 0.7, 0, -1.8);
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * TAU;
      pillar(p, sin(a) * 2.95, 18.45, -1.8 + cos(a) * 2.95, 3.55, 0.27, 8);
    }
    p.lathe('claro', [[3.5, 22], [3.55, 22.35], [3.85, 22.55], [3.85, 22.8], [3.1, 22.8]], 0, 0, -1.8, 32).lathe('claro', [[0, 22], [3.5, 22]], 0, 0, -1.8, 24);
    for (let i = 0; i < (LITE ? 0 : 32); i++) p.box('claro', 0.18, 0.2, 0.2, sin((i / 32) * TAU) * 3.62, 22.34, -1.8 + cos((i / 32) * TAU) * 3.62, (i / 32) * TAU);
    p.dome('teja', 3.15, 22.8, 1.1, 0, -1.8, { ribs: 12, ribMat: 'bronce' });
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

  /** Toldo sobre una puerta. */
  const awning = () => piece((p) => {
    p.add('vela', new THREE.PlaneGeometry(1.7, 0.95, 4, 1).rotateX(-PI / 2 + 0.45).translate(0, 1.12, 0.45));
    for (const x of [-0.8, 0.8]) p.beam('oscuro', [x, 1.3, 0.02], [x, 0.93, 0.86], 0.025);
  });

  /** Barco de mercaderes: casco redondo, castillo a popa, `masts` palos con velas cuadradas. La proa mira a +x y la línea de agua está en y = 0. */
  function ship({ masts = 2, furled = false, wreck = false, color = '#ffffff' } = {}) {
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
    p.box('casco', 1.9, 1.35, 1.9, -3.4, 0.8, 0).box('madera', 2.1, 0.12, 2.1, -3.4, 2.15, 0);
    // el espejo: tres ventanas con marco dorado, balcón y farol
    for (let i = -1; i < 2; i++) {
      p.box('bronce', 0.08, 0.6, 0.4, -4.62, 1.25, i * 0.46).box('vidrio', 0.1, 0.48, 0.3, -4.63, 1.31, i * 0.46);
      p.box('bronce', 0.12, 0.44, 0.03, -4.63, 1.33, i * 0.46).box('bronce', 0.12, 0.03, 0.28, -4.63, 1.54, i * 0.46);
    }
    p.box('bronce', 0.14, 0.07, 1.56, -4.62, 1.96, 0).box('oscuro', 0.2, 0.07, 1.5, -4.64, 1.1, 0);
    p.beam('oscuro', [-4.58, 2.1, 0], [-4.72, 2.75, 0], 0.03).lathe('faro', [[0, 0], [0.09, 0.05], [0.11, 0.2], [0.05, 0.28], [0, 0.34]], -4.72, 2.73, 0, 8);
    // en cubierta: escotilla con su enrejado, cabrestante, timón y carga amarrada
    if (!wreck) {
      const lie = (x) => 0.82 + 0.5 * (x / L) ** 2;
      p.box('oscuro', 1.1, 0.16, 0.9, 0.15, lie(0.15), 0).box('madera', 0.96, 0.03, 0.76, 0.15, lie(0.15) + 0.15, 0);
      for (let i = 0; i < 5; i++) p.box('oscuro', 0.04, 0.04, 0.78, -0.23 + i * 0.19, lie(0) + 0.16, 0);
      p.lathe('oscuro', [[0.2, 0], [0.12, 0.1], [0.12, 0.32], [0.2, 0.36], [0.2, 0.44], [0, 0.46]], 2.75, lie(2.75) - 0.02, 0, 8);
      for (const a of [0, PI / 2]) p.beam('madera', [2.75 - cos(a) * 0.45, lie(2.75) + 0.38, -sin(a) * 0.45], [2.75 + cos(a) * 0.45, lie(2.75) + 0.38, sin(a) * 0.45], 0.022);
      p.add('oscuro', new THREE.TorusGeometry(0.24, 0.025, 5, 14).rotateY(PI / 2).translate(-2.95, 2.62, 0)).box('oscuro', 0.1, 0.36, 0.1, -3.03, 2.25, 0);
      for (let i = 0; i < 3; i++) p.beam('madera', [-2.95, 2.62 - cos((i / 3) * PI) * 0.31, -sin((i / 3) * PI) * 0.31], [-2.95, 2.62 + cos((i / 3) * PI) * 0.31, sin((i / 3) * PI) * 0.31], 0.014);
      for (const [x, z, s] of [[-0.75, 0.62, 0.34], [-0.75, -0.65, 0.3], [2.1, -0.6, 0.32]]) p.box('madera', s, s * 0.8, s, x, lie(x) - 0.01, z, x).box('oscuro', s * 0.12, s * 0.84, s * 1.04, x, lie(x) - 0.01, z, x);
      for (const [x, z] of [[0.88, 0.76], [2.15, 0.55]]) p.lathe('casco', [[0.1, 0], [0.135, 0.12], [0.135, 0.22], [0.1, 0.34], [0, 0.34]], x, lie(x) - 0.01, z, 9);
      p.beam('oscuro', [-2.42, 0.86, 0.6], [-2.12, 0.86, 0.6], 0.02); // el primer peldaño de la toldilla
      for (let i = 0; i < 5; i++) p.box('madera', 0.16, 0.05, 0.42, -1.95 - i * 0.1, 0.98 + i * 0.25, 0.62);
    }
    for (const z of [-1, 1]) p.box('oscuro', 2.1, 0.06, 0.06, -3.4, 2.6, z);
    for (let i = 0; i < 5; i++) for (const z of [-1, 1]) p.box('oscuro', 0.05, 0.4, 0.05, -4.4 + i * 0.5, 2.25, z);
    if (!wreck) p.beam('oscuro', [4.4, 1.5, 0], [6.9, 2.7, 0], 0.08);
    const at = masts === 3 ? [[1.9, 6.6], [-0.4, 7.8], [-2.9, 6.2]] : [[1.5, 6.4], [-1.3, 7.2]], cloth = [];
    if (wreck) at.forEach((m, i) => (m[1] *= i ? 0.42 : 0.72));
    for (const [x, h] of at) {
      p.beam('oscuro', [x, 0.8, 0], [x, h + 0.9, 0], 0.1);
      if (wreck) {
        p.beam('oscuro', [x, h * 0.8, -1.5], [x + 0.25, h * 0.62, 1.1], 0.05); // la verga, caída
        continue;
      }
      for (const [a, b, w] of [[0.24, 0.62, 1.95], [0.66, 0.95, 1.45]]) {
        const y0 = h * a + 0.5, y1 = h * b + 0.5;
        p.beam('oscuro', [x + 0.1, y1, -w], [x + 0.1, y1, w], 0.055);
        if (furled) p.beam('vela', [x + 0.2, y1 - 0.13, -w * 0.92], [x + 0.2, y1 - 0.13, w * 0.92], 0.13);
        else cloth.push(grid(5, 5, (u, v) => [x + 0.14 + sin(v * PI * 0.85 + 0.3) * 0.62 * (1 - (u * 2 - 1) ** 2 * 0.7), lerp(y1, y0, v), (u * 2 - 1) * w * (0.92 + 0.14 * v)]));
      }
      if (!wreck) for (const z of [-1, 1]) for (const dx of [-0.35, 0.25]) p.beam('oscuro', [x + dx, 1.05, z * 1.15], [x, h * 0.93, 0], 0.018); // obenques
      // flechastes: los peldaños de soga de los obenques
      if (!LITE && !wreck) for (const z of [-1, 1]) for (let i = 1; i < 9; i++) {
        const q = i / 11, y = lerp(1.05, h * 0.93, q);
        p.beam('oscuro', [x - 0.35 * (1 - q), y, z * 1.15 * (1 - q)], [x + 0.25 * (1 - q), y, z * 1.15 * (1 - q)], 0.011);
      }
      if (!wreck) p.beam('oscuro', [x, h * 0.93, 0], [x === at[0][0] ? 6.5 : at[at.findIndex((m) => m[0] === x) - 1][0], x === at[0][0] ? 2.52 : h * 0.62, 0], 0.016); // estay
    }
    if (!furled && !wreck) cloth.push(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([6.7, 2.7, 0, at[0][0] + 0.3, at[0][1] * 0.9, 0.05, 2.6, 2, 0.4], 3)));
    for (const g of cloth) p.add('vela', g);
    if (!wreck) p.add('vela', new THREE.PlaneGeometry(1.1, 0.4, 3, 1).translate(-0.55, 0, 0).translate(at.at(-1)[0], at.at(-1)[1] + 0.75, 0));
    p.color = new THREE.Color(color);
    return p;
  }
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- lo que queda después ---------- */

  /**
   * Una pared rota, de sillares: el borde sigue `edge(u)` (u va de 0 a 1, de
   * izquierda a derecha) en escalones. `holes`: vanos `[x, y, ancho, alto, arco]`
   * abiertos de verdad; si el borde los alcanza, se rompe hasta el alféizar.
   */
  const shard = (p, r, w, edge, { mat = 'quemada', t = 0.18, step = LITE ? 0.42 : 0.27, jag = 0.22, x = 0, y = 0, z = 0, ry = 0, holes = [], trim = 0.05, frame = 'piedra' } = {}) => {
    const n = max(3, Math.round(w / step)), dx = w / n, top = [], open = [];
    for (let i = 0; i < n; i++) top.push(max(0.12, edge((i + 0.5) / n) + (r() - 0.5) * jag * 2));
    for (const o of holes) {
      const over = top.map((_, i) => i).filter((i) => (i + 1) * dx - w / 2 > o[0] - o[2] / 2 - 0.05 && i * dx - w / 2 < o[0] + o[2] / 2 + 0.05);
      if (over.every((i) => top[i] > o[1] + o[3] + 0.14)) open.push(o);
      else for (const i of over) top[i] = min(top[i], max(0.1, o[1]));
    }
    // lo que quedó demasiado finito se cae: sin esto parecen almenas
    const held = (i) => open.some((o) => (i + 1) * dx - w / 2 > o[0] - o[2] / 2 - 0.05 && i * dx - w / 2 < o[0] + o[2] / 2 + 0.05);
    for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) if (!held(i)) top[i] = min(top[i], max(top[i - 1] ?? 0, top[i + 1] ?? 0) + jag * (1.2 + r()));
    const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0)]);
    for (let i = n - 1; i >= 0; i--) {
      const lean = min(top[i] * 0.3, jag * 0.25) * r();
      s.lineTo((i + 1) * dx - w / 2, top[i] - lean);
      s.lineTo(i * dx - w / 2 + 0.004, top[i]);
    }
    const q = new Pieza();
    for (const [hx, hy, a, b, arch] of open) {
      const h = new THREE.Path(), l = hx - a / 2, k = hx + a / 2, y0 = max(0.03, hy);
      h.moveTo(l, y0);
      if (arch) h.lineTo(l, hy + b - a / 2), h.absarc(hx, hy + b - a / 2, a / 2, PI, 0, true);
      else h.lineTo(l, hy + b), h.lineTo(k, hy + b);
      h.lineTo(k, y0);
      s.holes.push(h);
      if (!trim) continue;
      const d = t + max(0.13, t * 0.14), lap = trim * 0.35; // montados sobre el borde del vano, nunca al ras
      if (hy > 0.1) q.box(frame, a + trim * 4, trim, d + 0.05, hx, hy - trim + lap, 0);
      if (!arch) q.box(frame, a + trim * 3, trim * 1.3, d, hx, hy + b - lap, 0);
      else for (let i = 0; i < 5; i++) {
        const c = ((i + 0.5) / 5) * PI;
        q.add(frame, new THREE.BoxGeometry(trim * 1.3, a * 0.33, d).rotateZ(c).translate(hx + cos(c) * (a / 2 + trim * 0.3), hy + b - a / 2 + sin(c) * (a / 2 + trim * 0.3), 0));
      }
    }
    q.add(mat, new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -t / 2));
    return p.absorb(q, x, y, z, ry);
  };
  const rubble = (p, r, n, w, d) => {
    for (let i = 0; i < n; i++) {
      const s = 0.12 + r() * r() * 0.42;
      p.add(r() < 0.45 ? 'piedra' : r() < 0.6 ? 'azotea' : 'oscuro', new THREE.BoxGeometry(s * 2, s * 1.1, s * 1.5).rotateZ((r() - 0.5) * 0.7).rotateY(r() * 3).translate((r() - 0.5) * w, s * 0.35, (r() - 0.5) * d));
    }
  };
  /** Las cuatro paredes de una casa quemada; `high`: lo que queda en cada esquina, desde el frente a la izquierda. */
  const shell = (p, r, w, [a, b, c, d], { mat = 'quemada', jag = 0.22, holes = mat === 'quemada', sag = 0 } = {}) => {
    const wins = (span, door) => {
      const list = [], n = Math.round(span / STOREY);
      if (holes) for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) list.push(door && !j && i === door - 1 ? [(i + 0.5) * STOREY - span / 2, 0, 0.54, 0.98, true] : [(i + 0.5) * STOREY - span / 2, j * STOREY + 0.42, 0.46, 0.56, (i + j) % 2 === 1]);
      return list;
    };
    const side = (e, f) => (u) => lerp(e, f, u) - sag * sin(u * PI);
    shard(p, r, w, side(a, b), { mat, jag, z: 1.05, holes: wins(w, 1 + floor(r() * 2)) });
    shard(p, r, w, side(c, d), { mat, jag, z: -1.05, ry: PI });
    shard(p, r, 1.92, side(b, c), { mat, jag, x: w / 2 - 0.09, ry: PI / 2, holes: wins(2.5).map(([x, ...o]) => [x * 0.8, ...o]) });
    shard(p, r, 1.92, side(d, a), { mat, jag, x: 0.09 - w / 2, ry: -PI / 2, holes: wins(2.5).map(([x, ...o]) => [x * 0.8, ...o]) });
  };
  /** Un paño de techo o de piso, caído a medias. */
  const slab = (p, w, d, x, y, z, rz, rx = 0) => p.add('azotea', new THREE.BoxGeometry(w, 0.12, d).rotateX(rx).rotateZ(rz).translate(x, y, z));
  /** Vigas de piso que cruzan de pared a pared; las que faltan cayeron. */
  const joists = (p, r, w, y) => {
    for (let i = 0; i < 5; i++) {
      const x = ((i + 0.5) / 5 - 0.5) * (w - 0.3), q = r();
      if (q < 0.55) p.beam('oscuro', [x, y, -1], [x, y, 1], 0.055);
      else if (q < 0.85) p.beam('oscuro', [x, y, -1], [x + 0.2, 0.15, 0.4 + r() * 0.4], 0.055);
    }
  };
  /** Casas quemadas: cada una cayó a su manera. */
  const WRECKS = [
    // vaciada por el fuego: paredes en pie, sin pisos ni techo
    [2.5, (p, r, w) => (shell(p, r, w, [2.9, 2.6, 2.7, 3]), joists(p, r, w, 1.25), rubble(p, r, 8, 2, 1.6))],
    // sólo los cimientos y lo que se vino abajo
    [2.5, (p, r, w) => {
      shell(p, r, w, [0.95, 0.45, 0.8, 1.35]);
      rubble(p, r, 16, 2.1, 1.7);
      p.beam('oscuro', [-0.9, 0.1, 0.7], [0.7, 1.1, -0.8], 0.07).beam('oscuro', [0.2, 0.1, 0.8], [1, 0.7, -0.6], 0.06).beam('oscuro', [-1, 0.5, -0.5], [0.4, 0.2, 0.5], 0.06);
    }],
    // una mitad en pie y la otra en el suelo, con el techo colgando
    [3.75, (p, r, w) => {
      shell(p, r, w, [3.7, 0.7, 1.1, 3.9], { mat: 'fachada' });
      slab(p, 1.9, 1.8, -0.75, 1.75, 0, -0.62);
      slab(p, 1.5, 1.7, 0.75, 0.55, 0.1, -0.3, 0.15);
      rubble(p, r, 12, 3.2, 1.8);
    }],
    // ancha, con las vigas del techo al aire
    [3.75, (p, r, w) => {
      shell(p, r, w, [2.6, 2.5, 2.65, 2.7], { jag: 0.12 });
      for (let i = 0; i < 7; i++) {
        const x = ((i + 0.5) / 7 - 0.5) * (w - 0.4);
        if (i === 4) continue;
        p.beam('oscuro', [x, 2.45, 1], [x, 3.35, 0], 0.05);
        if (i !== 2) p.beam('oscuro', [x, 2.45, -1], [x, 3.35, 0], 0.05);
      }
      p.beam('oscuro', [-w / 2 + 0.3, 3.35, 0], [w * 0.12, 3.35, 0], 0.06);
      rubble(p, r, 10, 3.2, 1.7);
    }],
    // queda la fachada, sola
    [2.5, (p, r, w) => (shell(p, r, w, [3.7, 3.4, 0.6, 1]), rubble(p, r, 14, 2.1, 1.8), slab(p, 1.4, 1.3, 0.2, 0.5, -0.3, 0.35, 0.2))],
    // de afuera casi entera: el techo se hundió en el medio
    [2.5, (p, r, w) => {
      shell(p, r, w, [2.65, 2.6, 2.6, 2.65], { mat: 'fachada', jag: 0.07 });
      slab(p, 1.15, 1.86, -0.72, 2.15, 0, -0.42);
      slab(p, 1.1, 1.86, 0.76, 1.95, 0, 0.6);
    }],
    // un rincón alto
    [2.5, (p, r, w) => (shell(p, r, w, [1.5, 3.9, 3.6, 2.4], { mat: 'fachada' }), joists(p, r, w, 1.25), rubble(p, r, 9, 2, 1.7))],
    [3.75, (p, r, w) => {
      shell(p, r, w, [0.5, 1.2, 3.5, 2.3]);
      slab(p, 1.7, 1.2, 0.8, 1.3, -0.35, 0.12);
      rubble(p, r, 16, 3.2, 1.9);
      p.beam('oscuro', [-1.3, 0.1, 0.8], [0.1, 1.9, -0.8], 0.07);
    }],
    // el frente partido por el medio
    [3.75, (p, r, w) => (shell(p, r, w, [3.6, 3.5, 2.9, 3.1], { sag: 1.9 }), joists(p, r, w, 1.25), rubble(p, r, 14, 2.2, 2), slab(p, 1.6, 1.4, 0.1, 0.45, 0.5, 0.2, 0.3))],
  ];
  const wrecks = () => WRECKS.map(([w, build], i) => ({ w, piece: piece((p) => build(p, rng(`kh-ruina-${i}`), w)) }));
  const heap = (i) => piece((p) => rubble(p, rng(`kh-monton-${i}`), 16, 2.5, 1.9));
  /** Lo que queda de un campanario: el tocón de la torre y la campana en el piso. */
  const fallenBell = () => piece((p) => {
    const r = rng('kh-campana-caida');
    for (const [x, z, a, h] of [[0, 0.6, 0, 1.5], [0, -0.6, PI, 2.3], [0.6, 0, PI / 2, 1.9], [-0.6, 0, -PI / 2, 1.8]]) shard(p, r, a % PI ? 1.02 : 1.38, (u) => h + (a === 0 ? u * 0.5 : 0), { x, z, ry: a, mat: 'fachada' });
    rubble(p, r, 16, 2.4, 2.6);
    for (const half of [BELL, HOLLOW]) p.add('bronce', new THREE.LatheGeometry(half.map(([a, b]) => new THREE.Vector2(a * 1.1, b * 1.1)), 12).rotateZ(1.75).translate(0.75, 0.36, 1.15));
  });
  /** El Cónclave partido: muros con sus ventanas vacías, columnas quebradas, un tramo del pórtico en pie y la cúpula en el piso. */
  const brokenConclave = () => piece((p) => {
    const r = rng('kh-conclave-roto'), o = { mat: 'ahumada', t: 0.8, step: 0.62, jag: 0.5, y: 1.2, trim: 0.14, frame: 'claro' };
    p.box('claro', 33, 1.02, 9, 0, 0, 0).box('claro', 33.3, 0.18, 9.3, 0, 1.02, 0).stairs(8, 1.2, 2.6, 8, 0, 0, 4.65);
    const bay = (n, span, w, h, ys) => ys.flatMap((y) => Array.from({ length: n }, (_, i) => [(i / (n - 1) - 0.5) * span, y, w, h, true]));
    // las alas: la izquierda aguantó mejor
    shard(p, r, 9.3, (u) => 8.6 - u * 3 + sin(u * 9) * 0.7, { ...o, x: -10.4, z: 0.5, holes: bay(6, 7.1, 0.82, 2.1, [0.62, 4.9]) });
    shard(p, r, 9.3, (u) => 3.2 + sin(u * 8) * 1.3 + u * 1.2, { ...o, x: 10.4, z: 0.5, holes: bay(6, 7.1, 0.82, 2.1, [0.62]) });
    shard(p, r, 9.3, () => 7.6, { ...o, x: -10.4, z: -3.7 });
    shard(p, r, 9.3, (u) => 5.6 - u * 2, { ...o, x: 10.4, z: -3.7 });
    // el cuerpo central, abierto en dos
    shard(p, r, 13, (u) => 10.8 - 5.2 * Math.exp(-(((u - 0.68) / 0.13) ** 2)) - u * 1.4, { ...o, z: 2.3, holes: [[0, 0, 2.9, 6.7, true], ...[-5.1, 5.1, -3.1, 3.1].flatMap((x) => [[x, 1.2, 1.1, 3.2, true], [x, 5.8, 1, 2.6, true]])] });
    shard(p, r, 13, (u) => 13 - abs(u - 0.4) * 9, { ...o, z: -3.9, holes: bay(5, 8, 0.9, 2.6, [7.4]) });
    for (const [x, h, f] of [[-6.1, 10, 9], [6.1, 7, 8]]) shard(p, r, 5.4, (u) => lerp(h, f, u), { ...o, x, z: -0.8, ry: PI / 2 });
    // las torres: una quebrada a media altura, la otra es un tocón
    for (const [t, h] of [[-16.9, 11], [16.9, 4.4]]) for (const [x, z, a, w, e] of [[0, 1.3, 0, 3.4, 0], [0, -1.3, PI, 3.4, 1.6], [1.4, 0, PI / 2, 2, 0.6], [-1.4, 0, -PI / 2, 2, 0.9]]) {
      shard(p, r, w, (u) => h + e - (a === 0 ? (1 - u) * 1.8 : 0), { ...o, t: 0.6, y: 0, x: t + x, z: z - 1, ry: a, holes: a === 0 ? [[0, 2, 0.95, 2.2, true], [0, 5.9, 0.95, 2.3, true]] : [] });
    }
    // las columnas del pórtico: dos todavía sostienen un pedazo de arquitrabe
    for (let i = 0; i < 8; i++) {
      const x = (i / 7 - 0.5) * 12, h = [9.2, 9.2, 5.4, 1.4, 2.6, 0.9, 6.6, 3.1][i];
      if (i < 2) pillar(p, x, 1.2, 3.8, h, 0.46);
      else {
        const shaft = new THREE.CylinderGeometry(0.42, 0.46, h, 24, 4), q = shaft.attributes.position;
        for (let j = 0; j < q.count; j++) if (q.getY(j) > h / 2 - 0.01) q.setY(j, h / 2 + sin(j * 1.7) * 0.22 + q.getX(j) * 0.7);
        shaft.deleteAttribute('normal');
        p.add('claro', shaft.translate(x, 1.35 + h / 2, 3.8)).box('claro', 1.2, 0.32, 1.2, x, 1.2, 3.8);
      }
    }
    p.box('claro', 3, 0.55, 1.3, -5.2, 10.4, 3.8).box('piedra', 2.3, 0.6, 1.2, -5.5, 10.95, 3.8);
    // tambores de columna por el piso, tumbados sobre la explanada
    for (const [x, z, a, l] of [[-9, 2.6, 0.3, 2.6], [-2.4, 6.9, 1.2, 1.7], [3.4, 1.4, 0.5, 2.8], [8.6, 3, 2.6, 3.1], [12.8, 2.4, 0.9, 1.6], [7.4, 6.6, 0.2, 2.2], [-7.6, 7, 2.2, 1.3]]) {
      const shaft = new THREE.CylinderGeometry(0.42, 0.46, l, 24);
      p.add('claro', shaft.rotateZ(PI / 2).rotateY(a).translate(x, (z > 4.6 ? 0 : 1.2) + 0.42, z));
    }
    const debris = (n, w, d, x, z, y, big) => {
      for (let i = 0; i < n; i++) {
        const s = 0.18 + r() * r() * big, u = (r() + r() - 1) * w, v = (r() + r() - 1) * d;
        p.add(r() < 0.6 ? 'piedra' : r() < 0.7 ? 'claro' : 'oscuro', new THREE.BoxGeometry(s * 1.8, s, s * 1.2).rotateZ((r() - 0.5) * 0.8).rotateX((r() - 0.5) * 0.5).rotateY(r() * 3).translate(x + u, y + s * 0.32, z + v));
      }
    };
    // los montones: adentro, al pie de la grieta y delante de las alas
    debris(60, 5.5, 2.4, 0, -0.8, 1.2, 1.3);
    debris(34, 4, 2.4, -10.4, -1.6, 1.2, 1);
    debris(46, 4.4, 2.4, 10.4, -1.4, 1.2, 1.2);
    debris(26, 3, 1, 4, 3.2, 1.2, 0.9);
    debris(34, 5, 1.6, 10, 6.4, 0, 1);
    debris(20, 4, 1.4, -10, 6.2, 0, 0.8);
    for (const [a, b] of [[[-4, 1.4, 1], [-1, 6.4, -3.2]], [[1, 1.4, 1.2], [3.6, 5.2, -3]], [[-12, 1.4, 0], [-9, 5.8, -3.3]], [[9, 1.4, -0.4], [12.4, 3.6, -3.2]]]) p.beam('oscuro', a, b, 0.2);
    // un gajo de la cúpula, caído sobre la escalinata, con sus nervios
    // con el borde roto y lo de adentro a la vista; el resto, en pedazos alrededor
    const cap = new Pieza(), N = 24, M = 7, at = (i, j, k) => {
      const a = (i / N) * TAU, b = (j / M) * PI * 0.5;
      return [sin(a) * cos(b) * k, sin(b) * k, cos(a) * cos(b) * k];
    }, whole = Array.from({ length: N }, (_, i) => max(1, Math.round(6.4 - 5.6 * max(0, cos((i / N) * TAU - 0.5)) + (r() - 0.5) * 1.8)));
    for (const [mat, k, flip] of [['teja', 3.15, 0], ['oscuro', 2.95, 1]]) {
      const pos = [];
      for (let i = 0; i < N; i++) for (let j = 0; j < whole[i]; j++) {
        const [a, b, c, d] = [at(i, j, k), at(i + 1, j, k), at(i + 1, j + 1, k), at(i, j + 1, k)];
        pos.push(...(flip ? [...a, ...c, ...b, ...a, ...d, ...c] : [...a, ...b, ...c, ...a, ...c, ...d]));
      }
      cap.add(mat, new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)));
    }
    for (let i = 0; i < N; i += 3) for (let j = 0; j < min(M, whole[i] + 1); j++) cap.beam('bronce', at(i, j, 3.17), at(i, j + 1, 3.17), 0.07);
    cap.rim('claro', ngon(3.5, 24), ngon(3, 24), -0.45, 0.5);
    for (const list of Object.values(cap.parts)) for (const geo of list) geo.rotateX(0.24).rotateZ(-0.12);
    p.absorb(cap, 9.6, 0.1, 9.4, 0.2);
    debris(26, 2.4, 1.6, 9.2, 11.4, 0, 0.7);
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
    Pieza, V, place, mats, piece, spread, HOUSES, TALL, NOOKS, cart, post, lantern, basin, planter, hospital, bell, belfry, BELL_AT, chime, conclave, lighthouse, awning, ship, robed,
    wrecks, heap, fallenBell, brokenConclave, brokenLighthouse, painted, pillar, row, railing, stud, window, statue, shard, rubble,
  };
}
