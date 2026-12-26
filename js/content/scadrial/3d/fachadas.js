/**
 * Fachadas de la Era 2. Cada textura es una lámina con cuatro estilos (2 × 2);
 * cada estilo cubre 12 × 12 m: cuatro pisos de cuatro ventanas. La placa de
 * video le sortea a cada casa un estilo y un corrimiento, así dos vecinas no
 * se repiten aunque sean la misma pieza.
 */
import { LITE, canvasTexture } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';

const S = 512, U = 128; // un estilo y una ventana, en puntos
const STYLE = 768; // cuánto se corre `v` por cada estilo (64 repeticiones de 12 m)

export const STYLES = {
  ladrillo: [
    { base: '#aa6450', trim: '#dccdb0', frame: '#efe6d2', top: 'arco' },
    { base: '#bf9b70', trim: '#efe4cb', frame: '#34463f', top: 'clave', band: 1 },
    { base: '#80503f', trim: '#c08d68', frame: '#2c2624', top: 'fronton', band: 2 },
    { base: '#b56f58', trim: '#e6dcc6', frame: '#f3ecdc', top: 'clave', shutter: '#3f5e55' },
  ],
  ocre: [
    { base: '#ccab78', trim: '#f1e6cd', frame: '#f7f0df', top: 'liso', wall: 'revoque', shutter: '#5d7a63', band: 2 },
    { base: '#aeb7a8', trim: '#ece6d6', frame: '#f4efe2', top: 'arco', wall: 'revoque', band: 1 },
    { base: '#cf9c82', trim: '#f0dfc8', frame: '#f6ecda', top: 'clave', wall: 'revoque', shutter: '#6b4a3c' },
    { base: '#ddd0b2', trim: '#f6efde', frame: '#3d4b57', top: 'fronton', wall: 'revoque', band: 2 },
  ],
  caliza: [
    { base: '#d1c3a6', trim: '#efe5cd', frame: '#3b3a36', top: 'fronton', wall: 'sillar', band: 1 },
    { base: '#b7b2a6', trim: '#dcd7ca', frame: '#2f3a40', top: 'clave', wall: 'sillar', band: 2 },
    { base: '#cba886', trim: '#ead7bb', frame: '#4a3428', top: 'arco', wall: 'sillar', band: 1 },
    { base: '#d9d2bf', trim: '#f3eedf', frame: '#3a4a48', top: 'hierro', wall: 'revoque', w: 92, h: 90, band: 1 },
  ],
  torre: [
    { base: '#d6c9ae', trim: '#efe6d0', frame: '#34302c', top: 'pilar', wall: 'sillar', panel: '#8d8069', w: 66, h: 88 },
    { base: '#c4bcab', trim: '#e6dfcf', frame: '#2b3336', top: 'pilar', wall: 'sillar', panel: '#5f8a7c', w: 66, h: 88 },
    { base: '#d9ccb6', trim: '#f0e6d2', frame: '#3a2c26', top: 'pilar', wall: 'sillar', panel: '#a86a4c', w: 58, h: 86 },
    { base: '#b8ad99', trim: '#ddd3bf', frame: '#2d2b2a', top: 'pilar', wall: 'sillar', panel: '#6c6355', w: 70, h: 90 },
  ],
  torreb: [
    { base: '#b06f57', trim: '#e2cfae', frame: '#2f2724', top: 'pilar', panel: '#cdb48f', w: 62, h: 86 },
    { base: '#94583f', trim: '#cfa77e', frame: '#2a2220', top: 'pilar', panel: '#6d3f30', w: 62, h: 86 },
    { base: '#bd9068', trim: '#ecdcbb', frame: '#33291f', top: 'pilar', panel: '#8a5a3e', w: 58, h: 84 },
    { base: '#a5604c', trim: '#dcc5a4', frame: '#2c2624', top: 'pilar', panel: '#5e8577', w: 64, h: 88 },
  ],
};

/** El muro: ladrillos, sillares o revoque con sus manchas. */
function wall(g, r, { base, wall: kind = 'ladrillo' }) {
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  const line = (h, w, joint, vary) => {
    for (let y = 0, j = 0; y < S - 1; y += h, j++) {
      for (let x = j % 2 ? -w / 2 : 0; x < S; x += w) {
        const k = r();
        g.fillStyle = k < 0.5 ? `rgba(255,232,200,${k * vary})` : `rgba(36,14,8,${(k - 0.5) * vary * 1.3})`;
        g.fillRect(x, y, w - 1, h - 1);
        if (kind === 'sillar') {
          g.fillStyle = joint;
          g.fillRect(x, y, 1.5, h);
        }
      }
      g.fillStyle = joint;
      g.fillRect(0, y, S, kind === 'sillar' ? 2 : 1);
    }
  };
  if (kind === 'sillar') line(32, 64, 'rgba(50,38,24,0.26)', 0.16);
  else if (kind === 'ladrillo') line(S / 80, S / 36, 'rgba(24,12,8,0.24)', 0.34);
  for (let i = 0; i < (kind === 'revoque' ? 46 : 18); i++) { // manchas de hollín y de humedad
    const x = r() * S, y = r() * S, q = 14 + r() * 50, s = g.createRadialGradient(x, y, 0, x, y, q), c = r() < 0.6 ? '40,28,22' : '255,240,215';
    s.addColorStop(0, `rgba(${c},0.09)`);
    s.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = s;
    g.fillRect(x - q, y - q, q * 2, q * 2);
  }
}

/** Una ventana, con su marco, sus cortinas y lo que tenga encima. `e` pinta sólo la luz. */
function windowAt(g, e, r, o, i, j, lit) {
  const { w = 50, h = 80, trim, frame, top, shutter } = o, x = i * U + (U - w) / 2, y = j * U + (top === 'pilar' ? 22 : 28);
  const on = r() < lit, tone = r(), curve = top === 'arco' ? 11 : 0;
  const hole = (c, k = 0) => {
    c.beginPath();
    c.moveTo(x - k, y + h + k);
    c.lineTo(x - k, y + curve - k);
    if (curve) c.quadraticCurveTo(x + w / 2, y - curve - k, x + w + k, y + curve - k);
    else c.lineTo(x + w + k, y - k);
    c.lineTo(x + w + k, y + h + k);
    c.closePath();
  };
  const rect = (c, X, Y, W, H) => {
    g.fillStyle = c;
    g.fillRect(X, Y, W, H);
  };
  if (top !== 'pilar') {
    // la lluvia lava el hollín debajo del antepecho
    const drip = g.createLinearGradient(0, y + h + 6, 0, y + h + 34);
    drip.addColorStop(0, 'rgba(26,16,12,0.34)');
    drip.addColorStop(1, 'rgba(26,16,12,0)');
    rect(drip, x - 6, y + h + 6, w + 12, 28);
  }
  if (shutter) for (const k of [x - 23, x + w + 4]) {
    rect('rgba(20,12,10,0.4)', k + 2, y + 2, 19, h);
    rect(shutter, k, y, 19, h);
    for (let v = 5; v < h - 4; v += 5) rect('rgba(0,0,0,0.24)', k + 3, y + v, 13, 2);
    rect('rgba(255,255,255,0.18)', k, y, 2, h);
  }
  if (top === 'arco') {
    hole(g, 11);
    g.fillStyle = trim;
    g.fill();
    for (let v = -4; v <= 4; v++) rect('rgba(50,28,18,0.3)', x + w / 2 + v * (w / 8), y - 14, 1.5, 15);
  } else if (top !== 'pilar') {
    rect('rgba(24,14,10,0.4)', x - 9, y - 2, w + 18, 5);
    rect(trim, x - 9, y - 13, w + 18, 12);
    if (top === 'clave') {
      rect(trim, x + w / 2 - 6, y - 18, 12, 19);
      rect('rgba(40,26,18,0.35)', x + w / 2 + 6, y - 17, 1.5, 18);
    }
    if (top === 'hierro') rect(trim, x - 9, y - 4, 9, h + 6), rect(trim, x + w, y - 4, 9, h + 6);
    if (top === 'fronton' && (i + j) % 2 === 0) {
      g.fillStyle = trim;
      g.beginPath();
      g.moveTo(x - 13, y - 12);
      g.lineTo(x + w / 2, y - 27);
      g.lineTo(x + w + 13, y - 12);
      g.fill();
      g.fillStyle = 'rgba(40,26,18,0.3)';
      g.beginPath();
      g.moveTo(x - 1, y - 14);
      g.lineTo(x + w / 2, y - 22);
      g.lineTo(x + w + 1, y - 14);
      g.fill();
    }
  }
  hole(g, 3);
  g.fillStyle = frame;
  g.fill();
  // el vidrio: de noche con luz, de día con el cielo reflejado
  g.save();
  e.save();
  hole(g);
  g.clip();
  hole(e);
  e.clip();
  const glass = g.createLinearGradient(x, y, x + w * 0.5, y + h);
  if (on) {
    glass.addColorStop(0, tone < 0.7 ? '#ffd796' : '#fff0c4');
    glass.addColorStop(1, tone < 0.7 ? '#d98f45' : '#f2c078');
  } else {
    glass.addColorStop(0, `rgb(${120 + tone * 60},${140 + tone * 55},${160 + tone * 50})`);
    glass.addColorStop(0.35 + tone * 0.3, `rgb(${62 + tone * 24},${76 + tone * 26},${92 + tone * 26})`);
    glass.addColorStop(1, '#262c34');
  }
  const both = (c, k, X, Y, W, H) => { // cortinas y cosas de adentro: en la luz, más oscuras
    rect(c, X, Y, W, H);
    if (!on) return;
    e.fillStyle = `rgba(0,0,0,${k})`;
    e.fillRect(X, Y, W, H);
  };
  rect(glass, x, y - 12, w, h + 12);
  if (on) {
    e.fillStyle = glass;
    e.fillRect(x, y - 12, w, h + 12);
  }
  const cloth = on ? 'rgba(180,96,48,0.55)' : 'rgba(226,214,190,0.62)', drape = r();
  if (top === 'pilar') both(on ? 'rgba(190,120,60,0.5)' : 'rgba(214,202,176,0.6)', 0.35, x, y, w, h * (drape < 0.5 ? drape * 0.9 : 0.1));
  else if (drape < 0.62) for (const k of [0, 1]) both(cloth, 0.45, k ? x + w * 0.78 : x, y - 8, w * 0.22, h + 8);
  else if (drape < 0.82) both(cloth, 0.4, x, y - 8, w, h * 0.42);
  if (on && r() < 0.25) both('rgba(70,34,20,0.75)', 0.75, x + w * (0.3 + r() * 0.25), y + h * 0.42, w * 0.2, h * 0.6);
  g.restore();
  e.restore();
  // los travesaños y la sombra del hueco
  const bars = (c, col) => {
    c.fillStyle = col;
    c.fillRect(x + w / 2 - 1.5, y - 8, 3, h + 8);
    c.fillRect(x, y + h * 0.46, w, 4);
    if (w > 60) for (const k of [0.25, 0.75]) c.fillRect(x + w * k - 1, y - 6, 2, h + 6);
  };
  bars(g, frame);
  if (on) bars(e, '#000');
  rect('rgba(14,10,12,0.42)', x, y + (curve ? 2 : 0), w, 6);
  rect('rgba(14,10,12,0.3)', x, y, 3, h);
  if (top !== 'pilar') {
    rect(trim, x - 9, y + h + 2, w + 18, 7);
    rect('rgba(20,12,10,0.5)', x - 7, y + h + 9, w + 14, 3);
  }
}

function paint(g, e, r, o, lit) {
  wall(g, r, o);
  const { trim, top, panel, band, w = 50 } = o;
  if (top === 'pilar') for (let i = 0; i < 4; i++) {
    const x = i * U + (U - w) / 2 - 5;
    g.fillStyle = 'rgba(28,18,14,0.42)'; // el paño hundido entre pilares
    g.fillRect(x, 0, w + 10, S);
    g.fillStyle = 'rgba(255,246,226,0.34)';
    g.fillRect(x - 12, 0, 6, S);
    g.fillRect(x + w + 18, 0, 6, S);
    g.fillStyle = 'rgba(20,12,8,0.36)';
    g.fillRect(x, 0, 5, S);
    for (let j = 0; j < 4; j++) { // el antepecho labrado
      const y = j * U + 113;
      g.fillStyle = panel;
      g.fillRect(x + 5, y, w, 14);
      g.fillRect(x + 5, j * U, w, 20);
      g.fillStyle = 'rgba(255,240,205,0.4)';
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.moveTo(x + 5 + (w / 4) * (k + 0.5), j * U + 3);
        g.lineTo(x + 5 + (w / 4) * (k + 0.9), j * U + 10);
        g.lineTo(x + 5 + (w / 4) * (k + 0.5), j * U + 17);
        g.lineTo(x + 5 + (w / 4) * (k + 0.1), j * U + 10);
        g.fill();
      }
      g.fillStyle = trim;
      g.fillRect(x + 1, y - 2, w + 8, 4);
    }
  } else if (band) for (let j = 0; j < 4; j += band) {
    g.fillStyle = 'rgba(24,14,10,0.36)';
    g.fillRect(0, j * U + 8, S, 4);
    g.fillStyle = trim;
    g.fillRect(0, j * U, S, 8);
  }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) windowAt(g, e, r, o, i, j, lit);
}

const quadrants = (size, fn) => (g) => {
  for (let k = 0; k < 4; k++) {
    g.save();
    g.scale(g.canvas.width / 2 / size, g.canvas.height / 2 / size);
    g.translate((k % 2) * size, k < 2 ? size : 0); // `v` crece hacia arriba: los estilos 0 y 1 van abajo
    g.beginPath();
    g.rect(0, 0, size, size);
    g.clip();
    fn(g, k);
    g.restore();
  }
};

/** Los materiales con cuatro estilos y las piezas que los usan. */
export function facades(THREE, { Base, place, lam, lit, glow }) {
  const mats = {}, DS = THREE.DoubleSide;
  /** `steps`: en cuántas partes se puede correr el dibujo sin que se note (0, nada). */
  const atlas = (m, steps) => {
    const base = m.onBeforeCompile;
    m.onBeforeCompile = (s) => {
      base(s);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vStyle;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>
          vStyle = floor((vMapUv.y + 8.0) / 64.0);
          vMapUv.y -= vStyle * 64.0;
          #ifdef USE_INSTANCING
            vec2 eh = fract(sin(vec2(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233)), dot(instanceMatrix[3].xz, vec2(39.346, 11.135)))) * 4375.85);
            vStyle += floor(fract(eh.x * 7.0 + eh.y * 13.0) * 4.0);
            ${steps ? `vMapUv += floor(eh * ${steps}.0) / ${steps}.0;` : ''}
          #endif`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vStyle;')
        .replace('#include <map_fragment>', `
          float st = mod(floor(vStyle + 0.5), 4.0);
          vec2 aUv = (vec2(mod(st, 2.0), floor(st / 2.0)) + clamp(fract(vMapUv), 0.002, 0.998)) * 0.5, aX = dFdx(vMapUv) * 0.5, aY = dFdy(vMapUv) * 0.5;
          diffuseColor *= textureGrad(map, aUv, aX, aY);`)
        .replace('#include <emissivemap_fragment>', `
          #ifdef USE_EMISSIVEMAP
            totalEmissiveRadiance *= textureGrad(emissiveMap, aUv, aX, aY).rgb;
          #endif`);
    };
    m.customProgramCacheKey = () => `estilos-${steps}`;
    return m;
  };
  const size = LITE ? S : S * 2;
  for (const [name, styles] of Object.entries(STYLES)) {
    const light = document.createElement('canvas');
    light.width = light.height = size / 2;
    const e = light.getContext('2d'), r = rng(`fachada-${name}`);
    e.fillStyle = '#000';
    e.fillRect(0, 0, size, size);
    const map = canvasTexture(THREE, size, size, quadrants(S, (g, k) => {
      e.save();
      e.scale(size / 4 / S, size / 4 / S);
      e.translate((k % 2) * S, k < 2 ? S : 0);
      paint(g, e, r, styles[k], lit);
      e.restore();
    }), { repeat: [1 / 12, 1 / 12] });
    const emissiveMap = canvasTexture(THREE, size / 2, size / 2, (g) => g.drawImage(light, 0, 0), { repeat: [1 / 12, 1 / 12] });
    mats[name] = atlas(lam({ map, emissiveMap, emissive: '#ffffff', emissiveIntensity: glow }), 4);
  }

  // azoteas: membrana, grava, baldosas y chapa
  mats.azotea = atlas(lam({
    map: canvasTexture(THREE, LITE ? 256 : 512, LITE ? 256 : 512, quadrants(256, (g, k) => {
      const r = rng(`azotea-${k}`);
      g.fillStyle = ['#716a65', '#a39b8c', '#a06a52', '#7f958c'][k];
      g.fillRect(0, 0, 256, 256);
      if (k === 2) for (let y = 0; y < 256; y += 16) for (let x = 0; x < 256; x += 16) {
        g.fillStyle = `rgba(${r() < 0.5 ? '40,14,8' : '255,220,190'},${r() * 0.2})`;
        g.fillRect(x + 1, y + 1, 15, 15);
        g.fillStyle = 'rgba(30,14,10,0.3)';
        g.fillRect(x, y, 16, 1);
        g.fillRect(x, y, 1, 16);
      }
      else if (k === 3) for (let x = 0; x < 256; x += 21.33) {
        g.fillStyle = `rgba(${r() < 0.5 ? '20,30,28' : '225,240,230'},${r() * 0.16})`;
        g.fillRect(x, 0, 21.3, 256);
        g.fillStyle = 'rgba(20,30,28,0.5)';
        g.fillRect(x, 0, 2, 256);
        g.fillStyle = 'rgba(235,248,240,0.35)';
        g.fillRect(x + 2, 0, 1.5, 256);
      }
      else if (k === 0) for (let i = 0; i < 4; i++) {
        g.fillStyle = `rgba(${i % 2 ? '255,240,220' : '30,24,22'},${0.05 + r() * 0.07})`;
        g.fillRect(0, i * 64, 256, 64);
        g.fillStyle = 'rgba(24,18,16,0.6)';
        g.fillRect(0, i * 64, 256, 2.5);
        g.fillRect(40 + r() * 180, i * 64, 2.5, 64);
      }
      for (let i = 0; i < 7; i++) { // remiendos y charcos secos
        g.fillStyle = `rgba(${r() < 0.6 ? '34,28,26' : '205,195,176'},${0.08 + r() * 0.14})`;
        g.fillRect(r() * 210, r() * 210, 14 + r() * 34, 12 + r() * 26);
      }
      for (let i = 0; i < (k === 1 ? 2600 : 600); i++) {
        g.fillStyle = `rgba(${r() < 0.5 ? '24,18,16' : '240,230,210'},${k === 1 ? 0.24 : 0.13})`;
        g.fillRect(r() * 256, r() * 256, 2, 2);
      }
    }), { repeat: [1 / 9, 1 / 9] }),
  }), 4);

  // puertas de cuatro colores, con banderola de vidrio
  mats.puerta = atlas(lam({
    map: canvasTexture(THREE, 256, 256, quadrants(128, (g, k) => {
      g.fillStyle = ['#5d3a28', '#2f4d45', '#7a2f28', '#2f3f58'][k];
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#e9c88c';
      g.fillRect(10, 6, 108, 18);
      g.fillStyle = 'rgba(20,12,10,0.7)';
      for (const x of [44, 80]) g.fillRect(x, 6, 3, 18);
      for (const [x, y, w, h] of [[12, 32, 46, 40], [70, 32, 46, 40], [12, 80, 46, 38], [70, 80, 46, 38]]) {
        g.fillStyle = 'rgba(0,0,0,0.38)';
        g.fillRect(x, y, w, h);
        g.fillStyle = 'rgba(255,255,255,0.13)';
        g.fillRect(x + 5, y + 4, w - 7, h - 6);
      }
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(63, 26, 2, 102);
      g.fillStyle = '#e8bd5c';
      g.fillRect(66, 74, 5, 6);
    }), { repeat: [1, 1] }),
  }), 0);

  // el friso de ménsulas que va bajo las cornisas
  mats.friso = lam({
    map: canvasTexture(THREE, 128, 64, (g) => {
      g.fillStyle = '#a2957d';
      g.fillRect(0, 0, 128, 64);
      g.fillStyle = 'rgba(40,28,20,0.5)';
      g.fillRect(0, 0, 128, 12);
      for (let i = 0; i < 2; i++) {
        g.fillStyle = 'rgba(40,28,20,0.45)';
        g.fillRect(i * 64 + 34, 0, 8, 46);
        g.fillStyle = '#e4d9c0';
        g.fillRect(i * 64 + 14, 0, 20, 44);
        g.fillStyle = '#c9bca0';
        g.fillRect(i * 64 + 18, 26, 12, 22);
      }
      g.fillStyle = '#ddd1b7';
      g.fillRect(0, 54, 128, 10);
    }, { repeat: [1, 1] }),
  });

  // rejas de hierro: balcones, escaleras y remates
  mats.reja = lam({
    side: DS, alphaTest: 0.35,
    map: canvasTexture(THREE, 128, 128, (g) => {
      g.clearRect(0, 0, 128, 128);
      g.fillStyle = g.strokeStyle = '#2b2d31';
      g.fillRect(0, 4, 128, 12);
      g.fillRect(0, 112, 128, 10);
      for (let i = 0; i < 6; i++) g.fillRect(i * 21.33 + 7, 8, 7, 110);
      g.lineWidth = 6;
      for (const x of [32, 96]) {
        g.beginPath();
        g.arc(x, 64, 17, 0, 7);
        g.stroke();
      }
    }, { repeat: [1, 1] }),
  });

  /* ---------- las piezas ---------- */

  const WALLS = new Set(Object.keys(STYLES));
  class Pieza extends Base {
    /**
     * Muros sobre una planta, con ventanas enteras: en cada lado entran las que
     * entren y se estiran lo justo. `tile`: cuánto avanza el dibujo por paño.
     */
    skin(mat, pts, y, h, x = 0, z = 0, { bay = 3, floors = Math.max(1, Math.round(h / 3)), tile = 3, thin = 1.7, cap = true, ry = 0 } = {}) {
      const pos = [], uv = [], v0 = tile === 3 ? (this.style ?? 0) * STYLE : 0, v1 = v0 + floors * tile;
      const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      let run = 0;
      pts.forEach((a, i) => {
        let b = pts[(i + 1) % pts.length];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = b[1] - a[1], nz = a[0] - b[0];
        if (len < 0.01) return;
        // de izquierda a derecha, mirando desde afuera
        if (nx * ((a[0] + b[0]) / 2 - cx) + nz * ((a[1] + b[1]) / 2 - cz) > 0) [a, b] = [b, a];
        const n = Math.max(1, Math.round(len / bay)), [u0, u1] = len < thin ? [-0.4, 0.4] : [run, run + n * tile];
        run += n * tile;
        for (const [p, yy, u, v] of [[a, y, u0, v0], [b, y, u1, v0], [b, y + h, u1, v1], [a, y, u0, v0], [b, y + h, u1, v1], [a, y + h, u0, v1]]) {
          pos.push(p[0], yy, p[1]);
          uv.push(u, v);
        }
      });
      if (cap) for (let i = 1; i < pts.length - 1; i++) {
        const [a, b, c] = [pts[0], pts[i], pts[i + 1]], up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
        for (const p of up ? [a, b, c] : [a, c, b]) {
          pos.push(p[0], y + h, p[1]);
          uv.push(0.02, v0 + 0.3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      return this.add(mat, g, place(x, 0, z, ry), { own: true });
    }

    box(mat, w, h, d, x = 0, y = 0, z = 0, ry = 0) {
      if (!WALLS.has(mat)) return super.box(mat, w, h, d, x, y, z, ry);
      return this.skin(mat, [[w / 2, d / 2], [-w / 2, d / 2], [-w / 2, -d / 2], [w / 2, -d / 2]], y, h, x, z, { ry });
    }

    prism(mat, pts, y, h, x = 0, z = 0, opts) {
      return WALLS.has(mat) ? this.skin(mat, pts, y, h, x, z) : super.prism(mat, pts, y, h, x, z, opts);
    }

    /** Un rectángulo parado con su propio dibujo: `[u0, v0, u1, v1]`. */
    panel(mat, w, h, x, y, z, ry = 0, [u0, v0, u1, v1] = [0, 0, 1, 1]) {
      const g = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), t = g.attributes.uv;
      for (let i = 0; i < 4; i++) t.setXY(i, t.getX(i) ? u1 : u0, t.getY(i) ? v1 : v0);
      return this.add(mat, g, place(x, y, z, ry), { own: true });
    }

    /** Una sola ventana de la fachada `mat`, para buhardillas y garitas. */
    pane(mat, w, h, x, y, z, ry = 0) {
      const v = (this.style ?? 0) * STYLE;
      return this.panel(mat, w, h, x, y, z, ry, [0.78, v + 0.36, 2.22, v + 2.62]);
    }

    door(x, y, z, w = 1.3, h = 2.5, hood = true) {
      this.box('claro', w + 0.6, h + 0.35, 0.3, x, y, z);
      this.panel('puerta', w, h, x, y, z + 0.17);
      return hood ? this.box('claro', w + 1.1, 0.24, 0.9, x, y + h + 0.35, z + 0.3) : this;
    }

    /** Baranda de hierro de `a` a `b`. */
    railing(a, b, y, h = 0.95) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return this.panel('reja', len, h, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0]), [0, 0, Math.max(1, Math.round(len / 1.1)), 1]);
    }

    /** Balcón al frente: losa y tres barandas. */
    balcony(x, y, z, w, out = 0.95) {
      this.box('claro', w, 0.2, out, x, y - 0.2, z + out / 2);
      const [l, r, f] = [x - w / 2 + 0.05, x + w / 2 - 0.05, z + out - 0.05];
      return this.railing([l, f], [r, f], y).railing([l, z], [l, f], y).railing([r, z], [r, f], y);
    }
  }
  return { Pieza, mats, WALLS };
}
