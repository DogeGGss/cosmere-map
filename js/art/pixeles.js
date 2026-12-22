/**
 * Las texturas que se pintan punto por punto: tierra, losas, surcos y vetas.
 * Son puras cuentas, así que se hacen en un hilo aparte (pixel-worker.js)
 * mientras la página arma el modelo; si el navegador no puede, acá mismo.
 */
import { rng, makeNoise3, fbm } from './random.js';

const TAU = Math.PI * 2;
const rgb = (hex) => [16, 8, 0].map((s) => (parseInt(hex.slice(1), 16) >> s) & 255);

/** `fn(x, y)` (en puntos) devuelve [r, g, b]. */
function fill(size, fn) {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) {
    const c = fn(x, y);
    data[i] = c[0];
    data[i + 1] = c[1];
    data[i + 2] = c[2];
    data[i + 3] = 255;
  }
  return data;
}

const SANDSTONE = [[158, 100, 78], [180, 118, 90], [194, 138, 102], [206, 170, 140], [172, 108, 84], [214, 188, 160], [186, 124, 90], [164, 102, 82]];

export const PAINT = {
  /** Losas irregulares. */
  flagstones(size, color, seed, cells) {
    const r = rng(seed), base = rgb(color);
    const pts = Array.from({ length: cells * cells }, (_, i) => [((i % cells) + 0.15 + r() * 0.7), (Math.floor(i / cells) + 0.15 + r() * 0.7), 0.9 + r() * 0.2]);
    return fill(size, (px, py) => {
      const x = (px / size) * cells, y = (py / size) * cells, cx = Math.floor(x), cy = Math.floor(y);
      let d1 = 9, d2 = 9, k = 1;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const gx = cx + i, gy = cy + j;
        const p = pts[((gy + cells) % cells) * cells + ((gx + cells) % cells)];
        const d = Math.hypot(p[0] + (gx < 0 ? -cells : gx >= cells ? cells : 0) - x, p[1] + (gy < 0 ? -cells : gy >= cells ? cells : 0) - y);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          k = p[2];
        } else if (d < d2) d2 = d;
      }
      const edge = d2 - d1;
      const m = k * (edge < 0.06 ? 0.78 : edge < 0.12 ? 0.94 : 1);
      return [base[0] * m, base[1] * m, base[2] * m];
    });
  },

  /** Suelo o roca sin forma definida: manchas de ruido que se repiten sin costuras. */
  earth(size, seed, dark, light, layers) {
    const n = makeNoise3(seed), A = rgb(dark), B = rgb(light);
    // el ruido se recorre en círculos para que los bordes coincidan
    const cos = Float64Array.from({ length: size }, (_, i) => Math.cos((i / size) * TAU) * 1.4);
    const sin = Float64Array.from({ length: size }, (_, i) => Math.sin((i / size) * TAU) * 1.4);
    return fill(size, (px, py) => {
      const u = px / size, v = py / size;
      const x = cos[px] + 9, y = sin[px] + 9, z = cos[py] + 9, w = sin[py];
      let k = fbm(n, x + w, y - w, z, 5) * 0.75 + n(u * 90, v * 90, 3) * 0.25;
      if (layers) k = k * 0.7 + (0.5 + 0.5 * Math.sin((v * layers + k * 1.2) * TAU)) * 0.3;
      k = Math.max(0, Math.min(1, (k - 0.28) * 2.1));
      return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k];
    });
  },

  /** Surcos de un campo sembrado. */
  furrows(size) {
    const n = makeNoise3('surcos');
    return fill(size, (px, py) => {
      const u = px / size, v = py / size;
      const k = Math.pow(0.5 + 0.5 * Math.sin(v * Math.PI * 2 * 4), 0.7), g = 0.9 + n(u * 40, v * 40, 1) * 0.2;
      return [(112 + 34 * k) * g, (96 + 50 * k) * g, (62 + 22 * k) * g];
    });
  },

  /** Vetas onduladas rojas, blancas y naranjas, como las de las cuchillas de viento. */
  strata(size, seed, tones = SANDSTONE) {
    const n = makeNoise3(seed), r = rng(seed);
    // capas de grosor desparejo
    const bands = [];
    for (let at = 0, k = 0; at < 1; k++) {
      bands.push([at, tones[k % tones.length].map((c) => c * (0.94 + r() * 0.12))]);
      at += 0.014 + r() * r() * 0.075;
    }
    return fill(size, (px, py) => {
      const u = px / size, v = py / size;
      const wob = Math.sin(u * TAU) * 0.035 + Math.sin(u * TAU * 3 + 1.3) * 0.012 + Math.sin(v * TAU * 2 + u * TAU * 2) * 0.012;
      const f = (v + wob + 2) % 1;
      let i = bands.length - 1;
      while (i > 0 && bands[i][0] > f) i--;
      const next = bands[(i + 1) % bands.length], end = i + 1 < bands.length ? next[0] : 1;
      const t = Math.max(0, (f - (end - 0.012)) / 0.012);
      const grain = 0.88 + n(u * 24, v * 120, 0) * 0.14 + n(u * 90, v * 90, 5) * 0.1;
      const own = bands[i][1];
      return [0, 1, 2].map((k) => (own[k] + (next[1][k] - own[k]) * t * 0.5) * grain);
    });
  },
};

/* ---------- en un hilo aparte ---------- */

let worker = null, broken = false, count = 0;
const waiting = new Map();
const jobs = new Set();

function ask(fn, args) {
  if (broken) return Promise.reject();
  if (!worker) {
    worker = new Worker(new URL('./pixel-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: { id, data } }) => {
      waiting.get(id)?.ok(data);
      waiting.delete(id);
    };
    worker.onerror = () => {
      broken = true;
      for (const w of waiting.values()) w.fail();
      waiting.clear();
      worker.terminate();
    };
  }
  return new Promise((ok, fail) => {
    waiting.set(++count, { ok, fail });
    worker.postMessage({ id: count, fn, args });
  });
}

/** Pinta una textura de `size` × `size` en el lienzo `g`. Antes de mostrarla hay que esperar a `painted()`. */
export function paintPixels(g, size, fn, ...args) {
  const job = (async () => {
    let data;
    try {
      data = await ask(fn, [size, ...args]);
    } catch {
      broken = true;
      data = PAINT[fn](size, ...args);
    }
    g.putImageData(new ImageData(data, size, size), 0, 0);
  })();
  jobs.add(job);
  job.finally(() => jobs.delete(job));
}

/** Cuando ya están todas las texturas pedidas. */
export const painted = () => Promise.all([...jobs]);
