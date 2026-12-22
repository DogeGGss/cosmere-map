/**
 * Terreno pintado para los mapas: cada zona tiene su color y su textura
 * (roca, pasto, arena, hielo, montaña, mesetas con grietas) y el mar cambia
 * de color con la profundidad. Se pinta una vez en un canvas y se pone en
 * el mapa como imagen; costas, relieve y nombres siguen siendo vectores.
 *
 *   terrain({
 *     key,                       nombre para guardar el resultado (se pinta una sola vez)
 *     width, height,             tamaño del dibujo (1000 × 640)
 *     land: [d, …],              caminos SVG de la tierra (continentes e islas)
 *     base: { color, tex },      la tierra que no cae en ninguna zona
 *     zones: [{ pts | d, color, tex }],  zonas; las últimas pisan a las primeras
 *     sea: { deep, shelf, zones: [{ pts, color }] },  mar profundo, plataforma junto a la costa y mares especiales
 *     lakes: [{ d, color }],      lagos (o abismos: cualquier hueco en la tierra)
 *     islands: [d, …],           tierra dentro de los lagos
 *     relief: [{ chain: [[x, y], …], width, height } | { blob: [cx, cy, rx, ry], height }]
 *                                cordilleras y macizos (height 1 = montaña alta, 0.3 = colinas)
 *     over: () => svg,           dibujo que se pinta encima y queda en la misma imagen (ciudades con miles de casas:
 *                                como imagen se mueven sin trabarse). Sin clases de CSS: los colores van en cada trazo
 *     overScale,                 píxeles por unidad cuando hay `over` (3)
 *     snow,                      cuánto blanquean las cumbres (1 = nieve; 0 = nada, como en el Imperio Final)
 *   })
 *
 * Texturas: 'rock' (manchas y grietas), 'grass' (pasto con matorrales), 'fields' (parcelas de cultivo),
 * 'forest' (pasto con bosques), 'sand' (seco, con ondas), 'ice' (escarcha
 * en vetas), 'mountain' (roca con relieve marcado), 'plateau' (mesetas
 * cortadas por abismos).
 *
 * Pintar tarda varios segundos, así que los terrenos vienen ya pintados en
 * img/terreno/ (se generan con tools/relieves.html). El pintado en vivo queda
 * de respaldo: si falta una imagen, o si en local cambió el dibujo.
 */
import { rng } from './random.js';
import { roughen, trimmed } from './svg.js';
import BAKED from './baked.js';

const TEX = ['rock', 'grass', 'forest', 'sand', 'ice', 'mountain', 'plateau', 'fields'];
const cache = new Map();

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

/** Ruido de valor 2D, rápido, en [0, 1]. */
function noise2(seed) {
  const r = rng(seed);
  const N = 256;
  const g = new Float32Array(N * N);
  for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const x0 = xi & 255, y0 = yi & 255, x1 = (x0 + 1) & 255, y1 = (y0 + 1) & 255;
    const a = g[y0 * N + x0], b = g[y0 * N + x1], c = g[y1 * N + x0], d = g[y1 * N + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
function fbm2(n, x, y, oct) {
  let s = 0, a = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    s += a * n(x * f, y * f);
    norm += a;
    a *= 0.5;
    f *= 2.03;
  }
  return s / norm;
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
// aparte y no dentro de la zona: quien copia una zona para otro mapa no tiene que llevarse el contorno viejo
const roughShapes = new WeakMap();
/** Contorno de una zona: los polígonos se vuelven irregulares para que no se vean rectas. */
function shape(z) {
  if (z.d) return new Path2D(z.d);
  if (!roughShapes.has(z)) roughShapes.set(z, roughen(z.pts, { seed: `zona:${z.pts[0]}`, depth: 4, amount: 0.24 }));
  const p = new Path2D();
  roughShapes.get(z).forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}

/** Desenfoque de caja sobre los canales RGB, en tres pasadas (se parece a uno gaussiano). */
function boxBlur(c, r) {
  if (r < 1) return;
  const ctx = c.getContext('2d');
  const w = c.width, h = c.height;
  const img = ctx.getImageData(0, 0, w, h);
  const a = img.data;
  const tmp = new Float32Array(w * h * 3);
  const src = new Float32Array(w * h * 3);
  for (let i = 0, j = 0; i < a.length; i += 4, j += 3) { src[j] = a[i]; src[j + 1] = a[i + 1]; src[j + 2] = a[i + 2]; }
  const pass = (from, to, horiz) => {
    const n = horiz ? w : h, m = horiz ? h : w, span = 2 * r + 1;
    for (let line = 0; line < m; line++) {
      const at = (k) => 3 * (horiz ? line * w + Math.min(n - 1, Math.max(0, k)) : Math.min(n - 1, Math.max(0, k)) * w + line);
      for (let ch = 0; ch < 3; ch++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += from[at(k) + ch];
        for (let k = 0; k < n; k++) {
          to[at(k) + ch] = s / span;
          s += from[at(k + r + 1) + ch] - from[at(k - r) + ch];
        }
      }
    }
  };
  for (let p = 0; p < 3; p++) {
    pass(src, tmp, true);
    pass(tmp, src, false);
  }
  for (let i = 0, j = 0; i < a.length; i += 4, j += 3) { a[i] = src[j]; a[i + 1] = src[j + 1]; a[i + 2] = src[j + 2]; }
  ctx.putImageData(img, 0, 0);
}

/**
 * Pinta en baja resolución (un píxel cada `res` unidades del mapa) y lo
 * desenfoca `blur` unidades: así las zonas se funden en vez de cortar en seco.
 */
function soft(W, H, res, blur, paint) {
  const lw = Math.max(8, Math.round(W / res)), lh = Math.max(8, Math.round(H / res));
  const low = canvas(lw, lh);
  const lc = low.getContext('2d', { willReadFrequently: true });
  lc.scale(lw / W, lh / H);
  paint(lc);
  boxBlur(low, Math.round(blur / res / 1.7));
  return low;
}

/**
 * Devuelve el <image> del terreno. La primera vez se pide la imagen (o se pinta
 * por partes, sin trabar la pantalla): mientras tanto se ve la tierra lisa, y
 * aparece con un fundido cuando está lista. Después queda guardada.
 */
export function terrain(opts) {
  const { key, width: W = 1000, height: H = 640 } = opts;
  if (collected) {
    collected.set(key, opts);
    return '';
  }
  const ready = done.get(key);
  if (!ready) prepaint(opts);
  return `<image class="terrain${ready ? '' : ' painting'}" data-terrain="${key}"${ready ? ` href="${ready}"` : ''} x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none"/>`;
}

/**
 * Un dibujo guardado pudo armarse cuando su terreno todavía se estaba pintando.
 * Si la imagen ya está lista, la pone; si no, lo deja igual (llega sola).
 */
export function freshen(svg) {
  return svg.replace(/class="terrain painting" data-terrain="([^"]+)"/g, (tag, key) =>
    done.has(key) ? `class="terrain" data-terrain="${key}" href="${done.get(key)}"` : tag);
}

/**
 * Pone los terrenos ya listos en un mapa recién agregado a la página. Hace falta
 * porque la imagen puede llegar entre que se arma el dibujo y se lo agrega.
 */
export function settle(root) {
  for (const im of root.querySelectorAll('image.terrain.painting')) {
    if (done.has(im.dataset.terrain)) reveal(im, done.get(im.dataset.terrain));
  }
}
function reveal(im, url) {
  im.setAttribute('href', url);
  requestAnimationFrame(() => im.classList.remove('painting'));
}

/** Tierra lisa (por si la textura todavía se está pintando) y, encima, el terreno. */
export function ground(opts) {
  const { width: W = 1000, height: H = 640 } = opts;
  const flat = opts.land.map((d) => `<path class="land-plain"${opts.base?.color ? ` style="fill:${opts.base.color}"` : ''} d="${trimmed(d, { width: W, height: H })}"/>`).join('');
  // la tierra lisa no pasa del cuadro: afuera no hay textura
  return `<svg x="0" y="0" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" overflow="hidden">${flat}</svg>` + terrain(opts);
}

/* ---------- terrenos ya pintados ---------- */

const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);

/** Huella de un terreno: cambia si cambian sus datos o la forma de pintar. */
export function fingerprint(opts) {
  const code = [paint, soft, boxBlur, shape, noise2, fbm2, smoothstep, roughen].map(String).join('').replace(/\s+/g, '');
  const data = JSON.stringify(opts, (_, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v));
  let h = 2166136261;
  for (const ch of code + data + (opts.over?.() ?? '')) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Dirección de la imagen ya pintada, si hay. En local, sólo si está al día. */
function bakedUrl(opts) {
  const mark = BAKED[opts.key];
  if (!mark) return null;
  if (LOCAL && mark !== fingerprint(opts)) {
    console.warn(`El terreno «${opts.key}» cambió: hay que volver a generarlo con tools/relieves.html`);
    return null;
  }
  return new URL(`../../img/terreno/${opts.key}.webp?v=${mark}`, import.meta.url).href;
}

const load = (url) => new Promise((ok, fail) => {
  const im = new Image();
  im.onload = () => ok(url);
  im.onerror = fail;
  im.src = url;
});

/** El terreno pintado y, si lleva un dibujo encima, ya con él. */
async function finished(opts) {
  const base = await paint(opts);
  if (!opts.over) return base;
  const { width: W = 1000, height: H = 640, overScale: k = 3 } = opts;
  const out = canvas(W * k, H * k), ctx = out.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(base, 0, 0, W * k, H * k);
  const url = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${W * k}" height="${H * k}" viewBox="0 0 ${W} ${H}">${opts.over()}</svg>`], { type: 'image/svg+xml' }));
  const im = new Image();
  im.src = url;
  await im.decode();
  ctx.drawImage(im, 0, 0);
  URL.revokeObjectURL(url);
  return out;
}

const live = async (opts) => {
  const c = await finished(opts);
  return URL.createObjectURL(await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88)));
};

/** Para tools/relieves.html: los terrenos que pide `draw`, sin pintarlos. */
let collected = null;
export function collect(draw) {
  collected = new Map();
  try {
    draw();
    return collected;
  } finally {
    collected = null;
  }
}

/** Para tools/relieves.html: pinta un terreno y lo devuelve como archivo webp. */
export async function bake(opts, quality) {
  const c = await finished(opts);
  return new Promise((r) => c.toBlob(r, 'image/webp', quality));
}

/** Pide (o empieza a pintar) un terreno de antemano, por ejemplo al acercarse al planeta. */
export function prepaint(opts) {
  if (done.has(opts.key)) return Promise.resolve(done.get(opts.key));
  if (!cache.has(opts.key)) {
    const ready = bakedUrl(opts);
    cache.set(opts.key, (ready ? load(ready).catch(() => live(opts)) : live(opts)).then((url) => {
      done.set(opts.key, url);
      for (const im of document.querySelectorAll(`image[data-terrain="${opts.key}"]`)) {
        reveal(im, url);
      }
      return url;
    }));
  }
  return cache.get(opts.key);
}
const done = new Map();

const pause = () => new Promise((r) => setTimeout(r, 0));

async function paint({ width: W = 1000, height: H = 640, scale = 2, seed = 'terreno', land = [], base, zones = [], sea, lakes = [], islands = [], relief = [], snow = 1 }) {
  await pause();
  const CW = Math.round(W * scale), CH = Math.round(H * scale);
  const out = canvas(CW, CH);
  const ctx = out.getContext('2d', { willReadFrequently: true });
  const landPaths = land.map((d) => new Path2D(d));
  const clip = new Path2D();
  for (const p of landPaths) clip.addPath(p);

  // 1. Mar: profundo, más claro junto a las costas y en los mares especiales.
  const seaLow = soft(W, H, 4, 34, (c) => {
    c.fillStyle = sea.deep;
    c.fillRect(0, 0, W, H);
    for (const z of sea.zones ?? []) {
      c.fillStyle = z.color;
      c.fill(shape(z));
    }
    c.lineJoin = 'round';
    c.strokeStyle = sea.shelf;
    for (const [w, a] of [[46, 0.35], [26, 0.55], [12, 0.8]]) {
      c.globalAlpha = a;
      c.lineWidth = w;
      for (const p of landPaths) c.stroke(p);
    }
    c.globalAlpha = 1;
  });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(seaLow, 0, 0, CW, CH);

  // 2. Tierra: color de cada zona, fundido; encima, los lagos.
  const colorLow = soft(W, H, 4, 22, (c) => {
    c.fillStyle = base.color;
    c.fillRect(0, 0, W, H);
    for (const z of zones) {
      c.fillStyle = z.color;
      c.fill(shape(z));
    }
  });
  ctx.save();
  ctx.scale(scale, scale);
  ctx.save();
  ctx.clip(clip);
  ctx.drawImage(colorLow, 0, 0, W, H);
  ctx.restore();
  for (const l of lakes) {
    ctx.fillStyle = l.color;
    ctx.fill(new Path2D(l.d));
  }
  // tierra dentro de los lagos (islas, mesetas en un abismo)
  if (islands.length) {
    ctx.save();
    const isle = new Path2D();
    for (const d of islands) isle.addPath(new Path2D(d));
    ctx.clip(isle);
    ctx.drawImage(colorLow, 0, 0, W, H);
    ctx.restore();
  }
  ctx.restore();

  // 3. Máscara de tierra (sin lagos) y peso de cada textura, también fundidos.
  const mask = canvas(CW, CH);
  const mc = mask.getContext('2d', { willReadFrequently: true });
  mc.scale(scale, scale);
  mc.fillStyle = '#fff';
  mc.fill(clip);
  mc.fillStyle = '#000';
  for (const l of lakes) mc.fill(new Path2D(l.d));
  mc.fillStyle = '#fff';
  for (const d of islands) mc.fill(new Path2D(d));
  const landA = mc.getImageData(0, 0, CW, CH).data;

  const LW = Math.round(W / 4), LH = Math.round(H / 4);
  const weights = TEX.map((t) => {
    const low = soft(W, H, 4, 14, (c) => {
      c.fillStyle = base.tex === t ? '#fff' : '#000';
      c.fillRect(0, 0, W, H);
      for (const z of zones) {
        c.fillStyle = z.tex === t ? '#fff' : '#000';
        c.fill(shape(z));
      }
    });
    const d = low.getContext('2d').getImageData(0, 0, LW, LH).data;
    const arr = new Float32Array(LW * LH);
    for (let i = 0; i < arr.length; i++) arr[i] = d[i * 4] / 255;
    return arr;
  });
  const sample = (arr, x, y) => {
    const fx = (x / W) * LW - 0.5, fy = (y / H) * LH - 0.5;
    const x0 = Math.max(0, Math.min(LW - 1, Math.floor(fx))), y0 = Math.max(0, Math.min(LH - 1, Math.floor(fy)));
    const x1 = Math.min(LW - 1, x0 + 1), y1 = Math.min(LH - 1, y0 + 1);
    const u = clamp01(fx - x0), v = clamp01(fy - y0);
    const a = arr[y0 * LW + x0], b = arr[y0 * LW + x1], c = arr[y1 * LW + x0], d = arr[y1 * LW + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };

  // 3b. Relieve: un mapa de alturas suave hecho con las cordilleras y los
  //     macizos; encima, crestas y valles de ruido, iluminados desde el noroeste.
  // las alturas van a más resolución que las zonas: el sombreado depende de sus pendientes
  const HW = Math.round(W / 2), HH = Math.round(H / 2);
  const sampleH = (arr, x, y) => {
    const fx = (x / W) * HW - 0.5, fy = (y / H) * HH - 0.5;
    const x0 = Math.max(0, Math.min(HW - 1, Math.floor(fx))), y0 = Math.max(0, Math.min(HH - 1, Math.floor(fy)));
    const x1 = Math.min(HW - 1, x0 + 1), y1 = Math.min(HH - 1, y0 + 1);
    const u = clamp01(fx - x0), v = clamp01(fy - y0);
    const a = arr[y0 * HW + x0], b = arr[y0 * HW + x1], c = arr[y1 * HW + x0], d = arr[y1 * HW + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  let heights = null;
  if (relief.length) {
    heights = new Float32Array(HW * HH);
    relief.forEach((it, n) => {
      const c = canvas(HW, HH);
      const g = c.getContext('2d', { willReadFrequently: true });
      g.scale(HW / W, HH / H);
      g.fillStyle = g.strokeStyle = '#fff';
      g.lineCap = g.lineJoin = 'round';
      let blur;
      if (it.chain) {
        const pts = roughen(it.chain, { seed: `${seed}:cordillera${n}`, depth: 3, amount: 0.1, closed: false });
        g.lineWidth = it.width * 0.5;
        g.beginPath();
        pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.stroke();
        blur = it.width * 0.42;
      } else {
        const [cx, cy, rx, ry] = it.blob;
        g.beginPath();
        g.ellipse(cx, cy, rx * 0.8, ry * 0.8, 0, 0, Math.PI * 2);
        g.fill();
        blur = Math.min(rx, ry) * 0.55;
      }
      boxBlur(c, Math.max(1, Math.round(blur / 2 / 1.7)));
      const d = g.getImageData(0, 0, HW, HH).data;
      const hgt = it.height ?? 1;
      for (let i = 0; i < heights.length; i++) heights[i] += (d[i * 4] / 255) * hgt;
    });
  }

  // 4. Textura, píxel por píxel, de a tandas de filas para no trabar la pantalla.
  const img = ctx.getImageData(0, 0, CW, CH);
  const px = img.data;
  const nA = noise2(`${seed}:a`), nB = noise2(`${seed}:b`), nC = noise2(`${seed}:c`), nD = noise2(`${seed}:d`), nE = noise2(`${seed}:e`);
  const nR = noise2(`${seed}:relieve`);
  // Escala del relieve: macizos anchos (en un mapa de cerca) llevan crestas y valles más grandes.
  const span = relief.length ? relief.reduce((s, it) => s + (it.chain ? it.width : Math.min(it.blob[2], it.blob[3])), 0) / relief.length : 20;
  const rk = Math.max(1, Math.min(3.2, span / 22));
  /** Altura en un punto: la base suave (con el borde deformado) por crestas afiladas (ruido «ridged»). */
  const elevation = (x, y) => {
    const qx = x + (fbm2(nA, x / (34 * rk), y / (34 * rk), 2) - 0.5) * 16 * rk, qy = y + (fbm2(nC, x / (34 * rk), y / (34 * rk), 2) - 0.5) * 16 * rk;
    const hb = sampleH(heights, qx, qy);
    if (hb < 0.004) return hb * 0.35; // al pie: casi llano, sin cortes bruscos
    const wx = x + (fbm2(nB, x / (30 * rk), y / (30 * rk), 2) - 0.5) * 14 * rk, wy = y + (fbm2(nD, x / (30 * rk), y / (30 * rk), 2) - 0.5) * 14 * rk;
    const ridged = 1 - Math.abs(fbm2(nR, wx / (11 * rk), wy / (11 * rk), 4) * 2 - 1);
    return hb * (0.35 + 0.8 * ridged * ridged);
  };
  const [wRock, wGrass, wForest, wSand, wIce, wMount, wPlat, wFields] = weights;
  const cellValue = (a, b) => {
    let h = Math.imul(a, 374761393) + Math.imul(b, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  let t0 = performance.now();
  for (let j = 0; j < CH; j++) {
    if (performance.now() - t0 > 12) {
      await pause();
      t0 = performance.now();
    }
    const y = (j + 0.5) / scale;
    for (let i = 0; i < CW; i++) {
      const x = (i + 0.5) / scale;
      const k = (j * CW + i) * 4;
      const landW = landA[k] / 255;
      const grain = nE(x * 1.7, y * 1.7) - 0.5;
      let f;
      let tint = 0; // > 0 aclara hacia el blanco (escarcha, cumbres)
      if (landW > 0.01) {
        // relieve: luz desde el noroeste
        const relief = (fbm2(nA, x / 22, y / 22, 4) - fbm2(nA, (x + 1.2) / 22, (y + 1.2) / 22, 4)) * 9;
        const mott = fbm2(nB, x / 9, y / 9, 3);
        const r = sample(wRock, x, y), g = sample(wGrass, x, y), fo = sample(wForest, x, y);
        const s = sample(wSand, x, y), ic = sample(wIce, x, y), m = sample(wMount, x, y), pl = sample(wPlat, x, y);
        const fi = sample(wFields, x, y);
        const tot = r + g + fo + s + ic + m + pl + fi || 1;
        let sum = 0;
        // roca: manchas y grietas
        if (r > 0.01) {
          const crack = 1 - smoothstep(0, 0.022, Math.abs(fbm2(nC, x / 26, y / 26, 3) - 0.5));
          sum += r * (0.8 + 0.4 * mott + relief * 0.9 + grain * 0.14 - crack * 0.3);
        }
        const fGrass = 0.86 + 0.3 * mott + relief * 0.4 + grain * 0.2;
        if (g > 0.01) sum += g * fGrass;
        // bosque: manchas oscuras de árboles sobre el pasto
        if (fo > 0.01) sum += fo * fGrass * (1 - smoothstep(0.52, 0.6, fbm2(nD, x / 14, y / 14, 3)) * 0.38);
        // arena: ondas de dunas
        if (s > 0.01) sum += s * (0.9 + 0.18 * mott + relief * 0.35 + 0.05 * Math.sin((x + y * 0.4) * 0.9 + mott * 6) + grain * 0.1);
        // hielo: vetas de escarcha
        if (ic > 0.01) {
          const streak = fbm2(nD, x / 40, y / 7, 3);
          sum += ic * (0.92 + 0.22 * streak + relief * 0.3 + grain * 0.08);
          tint += ic * (0.12 + streak * 0.1);
        }
        // montaña: crestas marcadas y cumbres claras
        if (m > 0.01) {
          const ridge = 1 - Math.abs(fbm2(nA, x / 10, y / 10, 4) * 2 - 1);
          sum += m * (0.72 + 0.5 * ridge + relief * 1.6 + grain * 0.12);
          tint += m * smoothstep(0.8, 0.96, ridge) * 0.22 * snow;
        }
        // mesetas: cortadas por abismos
        if (pl > 0.01) {
          const chasm = 1 - smoothstep(0.004, 0.03, Math.abs(fbm2(nC, x / 11, y / 11, 3) - 0.5));
          sum += pl * (0.86 + 0.28 * mott + relief * 0.5 + grain * 0.1) * (1 - chasm * 0.62);
        }
        // campos: parcelas de cultivo de distinto tono, separadas por surcos
        if (fi > 0.01) {
          const u = (x * 0.94 + y * 0.34) / 17, v = (-x * 0.34 + y * 0.94) / 11;
          const cu = Math.floor(u), cv = Math.floor(v);
          const edge = Math.min(u - cu, 1 - (u - cu), (v - cv) * 1.5, (1 - (v - cv)) * 1.5);
          const furrow = 0.04 * Math.sin(v * 40 + cellValue(cu, cv) * 6);
          sum += fi * ((0.78 + 0.36 * cellValue(cu, cv) + 0.12 * mott + relief * 0.3 + furrow) * (0.82 + 0.18 * smoothstep(0.02, 0.09, edge)));
        }
        f = sum / tot;
        tint /= tot;
        // montañas y colinas: sombreado de luz y sombra, y nieve en lo más alto
        if (heights) {
          const e = elevation(x, y);
          if (e > 0.0005) {
            // al pie de la ladera la sombra se apaga de a poco (si no, termina en un escalón)
            const lit = (e - elevation(x - 1.4 * rk, y - 1.4 * rk)) * 7 * smoothstep(0, 0.09, e);
            f *= 1 + Math.max(-0.62, Math.min(0.5, lit)) + (e - 0.3) * 0.1;
            tint += smoothstep(0.85, 1.25, e) * 0.5 * snow;
          }
        }
        if (landW < 0.99) {
          f = f * landW + (1 - landW) * (0.94 + 0.12 * fbm2(nB, x / 30, y / 30, 3));
          tint *= landW;
        }
      } else {
        // agua: olas suaves
        f = 0.93 + 0.12 * fbm2(nB, x / 30, y / 30, 3) + grain * 0.03;
      }
      for (let c = 0; c < 3; c++) {
        const v = px[k + c] * f;
        px[k + c] = v + (235 - v) * tint;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}
