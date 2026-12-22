/**
 * Texturas generadas por código para la vista espacial: planetas, nebulosas y
 * brillos. Nada se descarga: cada planeta se pinta a partir de su `globe`.
 *
 * Campos de `globe` (todos opcionales salvo sea y land):
 *   radius        tamaño del planeta en la escena
 *   seed          semilla del ruido (cambia la forma de los continentes)
 *   sea, land     [color profundo, color claro]
 *   seaLevel      0–1, cuánto es océano (más alto = más agua)
 *   freq          escala de los continentes (más alto = más fragmentado)
 *   continent     { lon, lat, cut, strength } concentra la tierra en un supercontinente
 *   ice           0–1, tamaño de los casquetes polares
 *   clouds        { color, amount }; con stormy: true las nubes forman bandas
 *   ash, ashColor manchas de ceniza (0–1)
 *   spores        colores de mares de esporas
 *   darkside      mitad del planeta en noche perpetua
 *   cracks        color de grietas incandescentes
 *   atmosphere    color del halo
 */
import { makeNoise3, fbm } from './random.js';

const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

/** Lienzo común, o uno sin página cuando se pinta en un hilo aparte (paint-worker.js). */
function newCanvas(W, H) {
  if (typeof document === 'undefined') return new OffscreenCanvas(W, H);
  return Object.assign(document.createElement('canvas'), { width: W, height: H });
}

export function planetTexture(g, W = 512, H = 256) {
  const canvas = newCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const data = img.data;

  const seed = g.seed ?? 'planeta';
  const nA = makeNoise3(`${seed}:a`), nB = makeNoise3(`${seed}:b`), nC = makeNoise3(`${seed}:c`);
  const sea0 = hex(g.sea[0]), sea1 = hex(g.sea[1]);
  const land0 = hex(g.land[0]), land1 = hex(g.land[1]);
  const ice = hex(g.iceColor ?? '#e8eef4');
  const cloud = g.clouds ? hex(g.clouds.color) : null;
  const cloudAmt = g.clouds?.amount ?? 0;
  const spores = g.spores?.map(hex);
  const ash = g.ash ? hex(g.ashColor ?? '#15110f') : null;
  const cracks = g.cracks ? hex(g.cracks) : null;
  const freq = g.freq ?? 1.8;
  const seaLevel = g.seaLevel ?? 0.5;
  let cv = null;
  if (g.continent) {
    const { lon = 0, lat = 0 } = g.continent;
    cv = [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
  }

  for (let y = 0; y < H; y++) {
    const lat = (0.5 - (y + 0.5) / H) * Math.PI;
    const cl = Math.cos(lat), sl = Math.sin(lat);
    for (let x = 0; x < W; x++) {
      const lon = ((x + 0.5) / W) * Math.PI * 2;
      const px = cl * Math.cos(lon), py = sl, pz = cl * Math.sin(lon);

      let e = (fbm(nA, px * freq + 11, py * freq + 7, pz * freq + 3, 5) - 0.5) * 2.4 + 0.5;
      if (cv) {
        const dot = px * cv[0] + py * cv[1] + pz * cv[2];
        e += (dot - (g.continent.cut ?? 0.3)) * (g.continent.strength ?? 0.5);
      }

      let col;
      if (e < seaLevel) {
        const t = clamp01((e - seaLevel + 0.35) / 0.35);
        col = mix(sea0, sea1, t * t);
        if (spores) {
          const s = fbm(nC, px * 2.5 + 5, py * 2.5, pz * 2.5, 3);
          const idx = Math.floor(clamp01((s - 0.32) / 0.36) * (spores.length - 0.001));
          col = mix(col, spores[idx], 0.72);
        }
      } else {
        const t = clamp01((e - seaLevel) / 0.4);
        col = mix(land0, land1, t);
        const det = fbm(nB, px * 9, py * 9, pz * 9, 3);
        const k = 0.8 + det * 0.4;
        col = [col[0] * k, col[1] * k, col[2] * k];
        if (e - seaLevel < 0.025) col = mix(col, sea1, 0.35);
      }

      if (g.ice) {
        const edge = Math.abs(sl) + (fbm(nB, px * 4, py * 4, pz * 4, 2) - 0.5) * 0.14;
        col = mix(col, ice, smoothstep(1 - g.ice - 0.05, 1 - g.ice + 0.03, edge));
      }
      if (ash) {
        const a = clamp01((fbm(nC, px * 7, py * 7, pz * 7, 3) - 0.35) * 2.2) * g.ash;
        col = mix(col, ash, a);
      }
      if (cracks) {
        const v = Math.abs(fbm(nC, px * 4 + 3, py * 4, pz * 4, 3) - 0.5);
        if (v < 0.018) col = mix(col, cracks, 1 - v / 0.018);
      }
      if (cloud) {
        let c = g.clouds.stormy
          ? fbm(nB, px * 1.2 + 2, py * 8, pz * 1.2 + 2, 4)
          : fbm(nB, px * 2.6 + 9, py * 2.6 + 9, pz * 2.6 + 9, 5);
        c = (c - 0.5) * 2.2 + 0.5;
        col = mix(col, cloud, smoothstep(1 - cloudAmt, 1 - cloudAmt + 0.25, c) * 0.88);
      }
      if (g.darkside) {
        const s = 0.1 + 0.9 * smoothstep(-0.35, 0.25, Math.cos(lon));
        col = [col[0] * s, col[1] * s, col[2] * s];
      }

      const i = (y * W + x) * 4;
      data[i] = col[0];
      data[i + 1] = col[1];
      data[i + 2] = col[2];
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * El cielo entero en una sola imagen (proyección equirrectangular): una franja
 * de galaxia con polvo oscuro y nubes de color. Va detrás de todo. La franja
 * pasa por debajo del horizonte porque la cámara siempre mira un poco hacia abajo.
 */
export function skyTexture(seed = 'cielo', W = 1280, H = 640) {
  const canvas = newCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const n = makeNoise3(seed);
  const deep = [3, 4, 13], cold = [46, 74, 138], violet = [92, 52, 128], warm = [150, 104, 74], teal = [22, 84, 96];
  let k = 1;
  for (let y = 0; y < H; y++) {
    const lat = (0.5 - (y + 0.5) / H) * Math.PI;
    const cl = Math.cos(lat), sl = Math.sin(lat);
    for (let x = 0; x < W; x++) {
      const lon = ((x + 0.5) / W) * Math.PI * 2;
      const px = cl * Math.cos(lon), pz = cl * Math.sin(lon);
      const warp = fbm(n, px * 1.7 + 9, sl * 1.7, pz * 1.7, 3) - 0.5;
      const off = (lat - skyBand(lon) + warp * 0.5) / 0.34;
      const band = Math.exp(-off * off);
      const cloud = fbm(n, px * 3.4, sl * 3.4 + 5, pz * 3.4, 5);
      const dust = smoothstep(0.46, 0.66, fbm(n, px * 5.2 + 20, sl * 8 + 3, pz * 5.2, 4)) * Math.exp(-off * off * 3);
      const tint = fbm(n, px * 1.3 + 31, sl * 1.3, pz * 1.3, 2);
      const glow = band * (0.18 + 0.95 * smoothstep(0.3, 0.75, cloud)) * (1 - dust * 0.75);
      let col = mix(cold, violet, smoothstep(0.38, 0.62, tint));
      col = mix(col, warm, Math.exp(-off * off * 5) * smoothstep(0.42, 0.7, cloud) * 0.8);
      const wisp = smoothstep(0.52, 0.8, cloud) * (1 - band) * 0.5;
      k = (k * 16807) % 2147483647; // un poco de grano: sin él se notan escalones en lo oscuro
      const grain = (k / 2147483647 - 0.5) * 2.4;
      const i = (y * W + x) * 4;
      for (let c = 0; c < 3; c++) img.data[i + c] = deep[c] + col[c] * glow * 0.62 + teal[c] * wisp * 0.6 + grain;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
/** Altura de la franja de la galaxia (latitud, en radianes) según la longitud. */
export const skyBand = (lon) => -0.5 + 0.2 * Math.sin(lon + 0.6) + 0.08 * Math.sin(lon * 2);

/** Corona de una estrella: resplandor con rayos suaves e irregulares. Se tiñe del color de cada sol. */
export function coronaTexture(size = 256) {
  const canvas = newCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const n = makeNoise3('corona');
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size * 2 - 1, v = (y + 0.5) / size * 2 - 1;
      const d = Math.hypot(u, v) || 1e-4;
      const rays = fbm(n, (u / d) * 3.2 + 5, (v / d) * 3.2 + 5, d * 1.1, 4);
      const a = Math.exp(-d * (4.6 - rays * 2.6)) * smoothstep(1, 0.45, d);
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = clamp01(a * 1.25) * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Destello de cuatro puntas para las estrellas que se pueden visitar, vistas de lejos. */
export function flareTexture(size = 256) {
  const canvas = newCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = Math.abs((x + 0.5) / size * 2 - 1), v = Math.abs((y + 0.5) / size * 2 - 1);
      const spike = (a, b) => Math.exp(-b * 90) * Math.pow(clamp01(1 - a), 2.4);
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = clamp01(spike(u, v) + spike(v, u)) * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Nube de nebulosa con transparencia (la usa la Cicatriz). */
export function nebulaTexture(seed, color, size = 256) {
  const canvas = newCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const n = makeNoise3(seed);
  const [r, g, b] = hex(color);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size - 0.5) * 2, v = (y / size - 0.5) * 2;
      const fall = Math.pow(clamp01(1 - Math.hypot(u, v)), 1.5);
      const val = fbm(n, u * 2.2 + 4, v * 2.2 + 4, 0.5, 5);
      const a = clamp01((val - 0.36) * 2.4) * fall;
      const i = (y * size + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = a * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function glowTexture(size = 128) {
  const canvas = newCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const grd = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.2, 'rgba(255,255,255,0.45)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.1)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

/** Gigante gaseoso: bandas horizontales con remolinos suaves. */
export function gasTexture(colors, seed = 'gas', W = 256, H = 128) {
  const canvas = newCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const n = makeNoise3(seed);
  const cols = colors.map(hex);
  for (let y = 0; y < H; y++) {
    const lat = (0.5 - (y + 0.5) / H) * Math.PI;
    const cl = Math.cos(lat), sl = Math.sin(lat);
    for (let x = 0; x < W; x++) {
      const lon = ((x + 0.5) / W) * Math.PI * 2;
      const px = cl * Math.cos(lon), pz = cl * Math.sin(lon);
      const warp = fbm(n, px * 2 + 3, sl * 2, pz * 2, 3) * 0.6;
      const band = (Math.sin((sl + warp * 0.25) * 14) + 1) / 2;
      const t = clamp01(band * 0.8 + fbm(n, px * 6, sl * 10, pz * 6, 2) * 0.3);
      const f = t * (cols.length - 1);
      const i0 = Math.min(cols.length - 2, Math.floor(f));
      const col = mix(cols[i0], cols[i0 + 1], f - i0);
      const i = (y * W + x) * 4;
      img.data[i] = col[0];
      img.data[i + 1] = col[1];
      img.data[i + 2] = col[2];
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Anillos planetarios: círculos concéntricos con huecos, sobre fondo transparente. */
export function ringTexture(color, seed = 'anillo', size = 256, inner = 0.55) {
  const canvas = newCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const n = makeNoise3(seed);
  const [r, g, b] = hex(color);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x / size - 0.5, y / size - 0.5) * 2;
      let a = 0;
      if (d > inner && d < 1) {
        const t = (d - inner) / (1 - inner);
        a = (0.35 + fbm(n, t * 18, 0.5, 0.5, 3) * 0.8) * Math.sin(t * Math.PI) ** 0.6;
        if (Math.abs(t - 0.62) < 0.03) a *= 0.15;
      }
      const i = (y * size + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = clamp01(a) * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
