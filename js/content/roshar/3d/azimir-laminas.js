/**
 * Las láminas pintadas de Azimir en 3D. De la ciudad se sabe poco: calles en
 * cuadrícula, simetría estricta, casas de piedra, cúpulas de bronce, árboles de
 * bronce y estampados geométricos en todo. La arquitectura está inventada a
 * partir de eso: cada fachada es una fila de paños (puerta, tienda, celosía,
 * ventana…) rematada por una guarda, y las guardas repiten los estampados de
 * las telas azishianas.
 */
import { canvasTexture } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';

/* ---------- guardas y estampados ---------- */

const GUARDS = {
  zigzag(g, x, y, w, h, [a, b, c], n) {
    g.fillStyle = a;
    g.fillRect(x, y, w, h);
    const s = w / n;
    for (let i = 0; i < n; i++) {
      tri(g, b, x + i * s, y + h, x + (i + 0.5) * s, y, x + (i + 1) * s, y + h);
      tri(g, c, x + (i + 0.27) * s, y + h, x + (i + 0.5) * s, y + h * 0.46, x + (i + 0.73) * s, y + h);
    }
  },
  rombos(g, x, y, w, h, [a, b, c], n) {
    g.fillStyle = a;
    g.fillRect(x, y, w, h);
    const s = w / n;
    for (let i = 0; i < n; i++) for (const [k, col] of [[0.5, b], [0.24, c]]) {
      const cx = x + (i + 0.5) * s, cy = y + h / 2;
      tri(g, col, cx - s * k, cy, cx, cy - h * k, cx + s * k, cy);
      tri(g, col, cx - s * k, cy, cx, cy + h * k, cx + s * k, cy);
    }
  },
  escalera(g, x, y, w, h, [a, b, c], n) {
    g.fillStyle = a;
    g.fillRect(x, y, w, h);
    const s = w / n;
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      g.fillStyle = k === 2 ? c : b;
      g.fillRect(x + (i + 0.1 + k * 0.13) * s, y + h * (0.66 - k * 0.3), s * (0.8 - k * 0.26), h * 0.34);
    }
  },
  llaves(g, x, y, w, h, [a, b, c], n) {
    g.fillStyle = a;
    g.fillRect(x, y, w, h);
    const s = w / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 2 ? b : c;
      g.fillRect(x + (i + 0.12) * s, y + h * 0.14, s * 0.76, h * 0.72);
      g.fillStyle = a;
      g.fillRect(x + (i + 0.34) * s, y + h * (i % 2 ? 0.14 : 0.38), s * 0.32, h * 0.48);
    }
  },
};
function tri(g, color, ...p) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(p[0], p[1]);
  g.lineTo(p[2], p[3]);
  g.lineTo(p[4], p[5]);
  g.fill();
}

/* ---------- las fachadas ---------- */

/** Los paños, en el orden de la lámina, y los cuatro estilos de casa. */
export const BAYS = ['liso', 'ventana', 'gemelas', 'puerta', 'tienda', 'celosia', 'pano', 'ciego'];
const STYLES = [
  { wall: '#d9c39a', joint: '#bda479', trim: '#efe1c0', guard: 'rombos', ink: ['#a5492f', '#efe0ba', '#2f7a7c'], wood: '#6d4427' },
  { wall: '#cda06a', joint: '#b38650', trim: '#ecd6ae', guard: 'zigzag', ink: ['#7c2f25', '#efdcb0', '#c98a2e'], wood: '#54331f' },
  { wall: '#cf9b80', joint: '#efdcc0', trim: '#f2e2c6', guard: 'escalera', ink: ['#efe0c2', '#8f3f34', '#d09238'], wood: '#5f3a26' },
  { wall: '#e8dcc2', joint: '#cdbd9c', trim: '#fbf3e0', guard: 'llaves', ink: ['#2d4a78', '#e9d6a4', '#c8892f'], wood: '#73492c' },
];
const CELL = 256, BW = 100, BH = 65; // un paño mide 100 × 65; en la lámina va estirado a un cuadrado

/** Contorno de un arco apuntado con la base en (x, y). */
function ogive(g, x, y, w, h) {
  const spring = y - h + w * 0.62;
  g.beginPath();
  g.moveTo(x - w / 2, y);
  g.lineTo(x - w / 2, spring);
  g.quadraticCurveTo(x - w / 2, spring - w * 0.4, x, y - h);
  g.quadraticCurveTo(x + w / 2, spring - w * 0.4, x + w / 2, spring);
  g.lineTo(x + w / 2, y);
  g.closePath();
}

function bay(g, kind, s, r) {
  g.fillStyle = s.wall;
  g.fillRect(0, 0, BW, BH);
  // hiladas: en la casa rosada, una de cada dos es clara
  const rows = 7, h = BH / rows;
  for (let j = 0; j < rows; j++) {
    for (let i = -1; i < 5; i++) {
      const x = (i + (j % 2) * 0.5) * 25;
      g.fillStyle = `rgba(${r() < 0.5 ? '70,40,16' : '255,244,214'},${0.03 + r() * 0.08})`;
      g.fillRect(x, j * h, 25, h);
    }
    if (s === STYLES[2] && j % 2) {
      g.fillStyle = 'rgba(243,226,198,0.62)';
      g.fillRect(0, j * h, BW, h);
    }
    g.fillStyle = s.joint;
    g.globalAlpha = 0.55;
    g.fillRect(0, j * h, BW, 0.8);
    g.globalAlpha = 1;
  }
  GUARDS[s.guard](g, 0, 1.4, BW, 8.4, s.ink, 8);
  g.fillStyle = s.trim;
  g.fillRect(0, 0, BW, 1.6);
  g.fillRect(0, 9.6, BW, 1.6);
  g.fillStyle = 'rgba(40,20,8,0.22)';
  g.fillRect(0, 11.2, BW, 1.5);

  /** Vano con su marco de color, el hueco oscuro y el derrame en sombra. */
  const opening = (x, y, w, hh, { lattice = 0, door = false, border = 4.4 } = {}) => {
    ogive(g, x, y, w + border * 2, hh + border);
    g.fillStyle = s.ink[0];
    g.fill();
    ogive(g, x, y, w + border * 0.9, hh + border * 0.45);
    g.fillStyle = s.trim;
    g.fill();
    ogive(g, x, y, w, hh);
    g.save();
    g.clip();
    g.fillStyle = door ? s.wood : '#2b1d14';
    g.fillRect(x - w / 2, y - hh, w, hh);
    if (lattice) {
      g.strokeStyle = s.wood;
      g.lineWidth = 1.5;
      g.beginPath();
      for (let k = -hh; k < w + hh; k += lattice) {
        g.moveTo(x - w / 2 + k, y);
        g.lineTo(x - w / 2 + k + hh, y - hh);
        g.moveTo(x - w / 2 + k, y - hh);
        g.lineTo(x - w / 2 + k + hh, y);
      }
      g.stroke();
    }
    if (door) {
      g.fillStyle = 'rgba(20,8,2,0.5)';
      g.fillRect(x - 0.6, y - hh, 1.2, hh);
      g.fillStyle = '#d99a48';
      for (let a = 0; a < 5; a++) for (const b of [-0.34, -0.14, 0.14, 0.34]) g.fillRect(x + b * w - 0.8, y - 5 - a * 6, 1.6, 1.6);
    }
    g.fillStyle = 'rgba(12,5,0,0.42)';
    g.fillRect(x - w / 2, y - hh, w * 0.12, hh);
    g.fillRect(x - w / 2, y - hh, w, hh * 0.12);
    g.restore();
  };
  if (kind === 'ventana') {
    opening(50, 54, 25, 34, { lattice: 5.5 });
    g.fillStyle = s.trim;
    g.fillRect(30, 54, 40, 2.6);
  } else if (kind === 'gemelas') {
    for (const x of [29, 71]) opening(x, 54, 16, 31, { lattice: 5.5, border: 3.4 });
    g.fillStyle = s.trim;
    g.fillRect(14, 54, 72, 2.6);
  } else if (kind === 'puerta') {
    g.fillStyle = s.ink[1];
    g.fillRect(16, 13.5, 68, 52);
    GUARDS[s.guard](g, 16, 13.5, 68, 7, s.ink, 6);
    for (const x of [16, 76]) {
      g.save();
      g.translate(x, 65);
      g.rotate(-Math.PI / 2);
      GUARDS[s.guard](g, 0, 0, 44, 8, s.ink, 4);
      g.restore();
    }
    opening(50, 65, 34, 40, { door: true, border: 3 });
  } else if (kind === 'tienda') {
    opening(50, 65, 72, 47, { border: 4 });
    const goods = ['#b4452f', '#d9a441', '#2f7a7c', '#efe0ba', '#7a3a56', '#5f8a4a'];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) {
      g.fillStyle = goods[Math.floor(r() * goods.length)];
      g.globalAlpha = 0.45 + j * 0.2;
      g.fillRect(18 + i * 7.2, 41 + j * 8, 5.6, 5.4 * (0.6 + r() * 0.4));
    }
    g.globalAlpha = 1;
  } else if (kind === 'celosia') {
    g.fillStyle = 'rgba(30,14,4,0.35)';
    g.fillRect(24, 20, 58, 41);
    g.fillStyle = s.wood;
    g.fillRect(20, 16, 60, 42);
    for (let i = 0; i < 3; i++) opening(30.5 + i * 19.5, 51, 13, 29, { lattice: 4, border: 1.4 });
    GUARDS[s.guard](g, 20, 52, 60, 6, s.ink, 8);
  } else if (kind === 'pano') {
    g.fillStyle = s.trim;
    g.fillRect(10, 16, 80, 42);
    for (let j = 0; j < 3; j++) GUARDS.rombos(g, 13, 19 + j * 12, 74, 12, s.ink, 6);
  } else if (kind === 'ciego') {
    g.fillStyle = '#2b1d14';
    for (const x of [28, 72]) g.fillRect(x - 2, 24, 4, 13);
    for (let i = 0; i < 6; i++) { // el crem que chorrea con las tormentas
      const x = r() * BW, w = 2 + r() * 6;
      const gr = g.createLinearGradient(0, 12, 0, 60);
      gr.addColorStop(0, 'rgba(150,122,86,0.4)');
      gr.addColorStop(1, 'rgba(150,122,86,0)');
      g.fillStyle = gr;
      g.fillRect(x, 12, w, 48);
    }
  }
}

export function facadeSheet(THREE) {
  const r = rng('azimir-fachadas');
  return canvasTexture(THREE, CELL * BAYS.length, CELL * STYLES.length, (g) => {
    STYLES.forEach((s, j) => BAYS.forEach((kind, i) => {
      g.save();
      g.beginPath();
      g.rect(i * CELL, j * CELL, CELL, CELL);
      g.clip();
      g.setTransform(CELL / BW, 0, 0, CELL / BH, i * CELL, j * CELL);
      bay(g, kind, s, r);
      g.restore();
    }));
  });
}
/** Esquinas [u0, v0, u1, v1] del paño en la lámina, un pelo adentro para que no se mezcle con el de al lado. */
export function bayUv(kind, style) {
  const i = BAYS.indexOf(kind), e = 2.5 / CELL, nx = BAYS.length, ny = STYLES.length;
  return [(i + e) / nx, 1 - (style + 1 - e) / ny, (i + 1 - e) / nx, 1 - (style + e) / ny];
}

/* ---------- telas: toldos, alfombras y ropa ---------- */

const CLOTHS = [
  ['#a83c2c', '#f0dca8', '#d9983a'], ['#24607a', '#f2e2ba', '#d8923a'], ['#d79a35', '#7c2a24', '#f5e6bf'], ['#efe2c4', '#2f7a72', '#a8402c'],
  ['#6b2f58', '#eccf8e', '#d0743a'], ['#3f7a55', '#f0dfae', '#b4472f'], ['#c4623a', '#f5e3bb', '#2c4a72'], ['#2c3f6e', '#e4b65a', '#f3e4c4'],
];
export const CLOTH_COUNT = CLOTHS.length;
export function clothSheet(THREE) {
  const kinds = Object.keys(GUARDS);
  return canvasTexture(THREE, 1024, 512, (g) => CLOTHS.forEach((ink, i) => {
    const x = (i % 4) * 256, y = Math.floor(i / 4) * 256;
    g.fillStyle = ink[0];
    g.fillRect(x, y, 256, 256);
    for (let j = 0; j < 7; j++) GUARDS[kinds[(i + (j % 2) * 2) % 4]](g, x + 14, y + 16 + j * 32, 228, 26, j % 2 ? [ink[1], ink[0], ink[2]] : ink, 6);
    g.strokeStyle = ink[1];
    g.lineWidth = 5;
    g.strokeRect(x + 8, y + 8, 240, 240);
  }));
}
export const clothUv = (i) => {
  const c = i % 4, r = Math.floor(i / 4), e = 0.012;
  return [c / 4 + e / 2, 1 - (r + 1) / 2 + e, (c + 1) / 4 - e / 2, 1 - r / 2 - e];
};

/* ---------- pisos y metal ---------- */

/** Losas claras cuadradas, con una estrella de color cada tanto: el piso de las avenidas y las plazas. */
export function pavingSheet(THREE) {
  const r = rng('azimir-losas'), n = 8, s = 512 / n;
  return canvasTexture(THREE, 512, 512, (g) => {
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = 0.92 + r() * 0.12;
      g.fillStyle = `rgb(${[226, 206, 166].map((c) => Math.round(c * k)).join(',')})`;
      g.fillRect(i * s, j * s, s, s);
      g.strokeStyle = 'rgba(110,80,44,0.42)';
      g.lineWidth = 2.5;
      g.strokeRect(i * s, j * s, s, s);
      if (i % 4 === 2 && j % 4 === 2) {
        const cx = i * s, cy = j * s;
        for (const [k2, col] of [[0.62, '#a9583a'], [0.4, '#ecd9ac'], [0.2, '#3c7f80']]) {
          g.fillStyle = col;
          for (const a of [0, Math.PI / 4]) {
            g.save();
            g.translate(cx, cy);
            g.rotate(a);
            g.fillRect(-s * k2 * 0.7, -s * k2 * 0.7, s * k2 * 1.4, s * k2 * 1.4);
            g.restore();
          }
        }
      }
    }
  }, { repeat: [1, 1] });
}

/** Azoteas: revoque claro en paños, con manchas de sol y de lluvia. */
export function roofSheet(THREE) {
  const r = rng('azimir-azoteas');
  return canvasTexture(THREE, 256, 256, (g) => {
    g.fillStyle = '#d9c49b';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '120,84,44' : '255,246,220'},${r() * 0.1})`;
      const w = 8 + r() * 40;
      g.fillRect(r() * 256 - 10, r() * 256 - 10, w, 6 + r() * 24);
    }
    g.fillStyle = 'rgba(120,84,44,0.32)';
    for (const k of [0, 128]) g.fillRect(k, 0, 3, 256), g.fillRect(0, k, 256, 3);
  }, { repeat: [1, 1] });
}

/** Planchas de bronce con rombos en relieve: las paredes del palacio. */
export function plateSheet(THREE) {
  const r = rng('azimir-planchas');
  return canvasTexture(THREE, 512, 512, (g) => {
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const x = i * 128, y = j * 128, k = 0.9 + r() * 0.14;
      g.fillStyle = `rgb(${[222, 160, 88].map((c) => Math.round(c * k)).join(',')})`;
      g.fillRect(x, y, 128, 128);
      for (const [q, up, down] of [[52, '#f3c27a', '#a8692e'], [30, '#c98843', '#efb96c']]) {
        const cx = x + 64, cy = y + 64;
        tri(g, up, cx - q, cy, cx, cy - q, cx, cy);
        tri(g, up, cx, cy - q, cx + q, cy, cx, cy);
        tri(g, down, cx - q, cy, cx, cy + q, cx, cy);
        tri(g, down, cx, cy + q, cx + q, cy, cx, cy);
      }
      g.strokeStyle = 'rgba(80,40,10,0.6)';
      g.lineWidth = 4;
      g.strokeRect(x, y, 128, 128);
      g.fillStyle = '#ffe0a4';
      for (const [a, b] of [[10, 10], [112, 10], [10, 112], [112, 112]]) g.fillRect(x + a, y + b, 6, 6);
    }
  }, { repeat: [1, 1] });
}

/** Lo que se refleja en el bronce: el cielo, el horizonte claro y el suelo de la ciudad. */
export function reflections(THREE, { top, low, ground, sun }) {
  const t = canvasTexture(THREE, 512, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, top);
    gr.addColorStop(0.44, low);
    gr.addColorStop(0.5, low);
    gr.addColorStop(0.54, ground);
    gr.addColorStop(1, ground);
    g.fillStyle = gr;
    g.fillRect(0, 0, 512, 256);
    for (const x of [150, 390]) {
      const s = g.createRadialGradient(x, 84, 0, x, 84, 60);
      s.addColorStop(0, sun);
      s.addColorStop(1, 'rgba(255,230,180,0)');
      g.fillStyle = s;
      g.fillRect(0, 0, 512, 200);
    }
  });
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

/** Lo que se ve por los arcos: un salón en penumbra, con la luz abajo y lámparas colgadas. `glow`: [abajo, lámparas]. */
export function hallSheet(THREE, [base, lampColor], power) {
  const r = rng('azimir-salon');
  return canvasTexture(THREE, 256, 256, (g) => {
    g.fillStyle = '#1c120c';
    g.fillRect(0, 0, 256, 256);
    const gr = g.createLinearGradient(0, 256, 0, 60);
    gr.addColorStop(0, base);
    gr.addColorStop(1, 'rgba(28,18,12,0)');
    g.globalAlpha = power;
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    g.globalAlpha = 1;
    for (let i = 0; i < 6; i++) { // pilares del fondo
      g.fillStyle = 'rgba(12,7,4,0.55)';
      g.fillRect(i * 43 + 8, 40, 11, 216);
    }
    for (let i = 0; i < 9; i++) {
      const x = 12 + r() * 232, y = 110 + r() * 90, q = 9 + r() * 9, l = g.createRadialGradient(x, y, 0, x, y, q);
      l.addColorStop(0, lampColor);
      l.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = l;
      g.fillRect(x - q, y - q, q * 2, q * 2);
    }
  }, { repeat: [1, 1] });
}

/** Planchas de la cúpula del Gran Mercado, repujadas con triángulos; una lámina por gajo. */
export function domeSheet(THREE) {
  const r = rng('azimir-cupula');
  const t = canvasTexture(THREE, 256, 1024, (g) => {
    for (let j = 0; j < 12; j++) for (let i = 0; i < 2; i++) {
      const x = i * 128, y = j * 85.4, v = Math.round(214 + r() * 34);
      g.fillStyle = `rgb(${v},${v - 5},${v - 12})`;
      g.fillRect(x, y, 128, 86);
      if (j % 3 === 1) for (let k = 0; k < 4; k++) {
        tri(g, 'rgba(90,40,16,0.34)', x + k * 32, y + 70, x + k * 32 + 16, y + 18, x + k * 32 + 32, y + 70);
        tri(g, 'rgba(255,236,200,0.55)', x + k * 32 + 8, y + 70, x + k * 32 + 16, y + 42, x + k * 32 + 24, y + 70);
      }
      g.strokeStyle = 'rgba(70,30,12,0.45)';
      g.lineWidth = 3;
      g.strokeRect(x, y, 128, 85.4);
    }
  }, { repeat: [24, 1] });
  return t;
}
