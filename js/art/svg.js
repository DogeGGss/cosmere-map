/**
 * Herramientas para dibujar mapas en SVG.
 *
 * Todas devuelven texto SVG. Los colores no van acá: cada elemento lleva una
 * clase (`land`, `mtn`, `road`…) y el tema del mapa los pinta desde CSS.
 */
import { rng } from './random.js';

export { rng };

/** Guarda el resultado de una cuenta larga y la hace recién la primera vez que se la pide: así abrir la página no paga los mapas que no se miran. */
export const once = (fn) => {
  let v;
  return () => (v ??= fn());
};

export const fmt = (v) => String(Math.round(v * 10) / 10);

export function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Puntos alrededor de una elipse. */
export function circlePts(cx, cy, rx, ry = rx, n = 14, rot = 0) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

/** Vuelve irregular un polígono (desplazamiento del punto medio): costas, bordes. */
export function roughen(points, { seed = 'coast', depth = 3, amount = 0.2, closed = true } = {}) {
  const r = rng(seed);
  let pts = points.map((p) => [p[0], p[1]]);
  let amt = amount;
  for (let d = 0; d < depth; d++) {
    const next = [];
    const n = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      const off = (r() - 0.5) * 2 * amt * len;
      next.push(a, [(a[0] + b[0]) / 2 - (dy / len) * off, (a[1] + b[1]) / 2 + (dx / len) * off]);
    }
    if (!closed) next.push(pts[pts.length - 1]);
    pts = next;
    amt *= 0.62;
  }
  return pts;
}

/** Curva suave (Catmull-Rom) que pasa por todos los puntos. */
export function smooth(points, closed = true) {
  const n = points.length;
  if (n < 2) return '';
  const p = (i) => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${fmt(points[0][0])},${fmt(points[0][1])}`;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = p(i - 1), p1 = p(i), p2 = p(i + 1), p3 = p(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${fmt(c1[0])},${fmt(c1[1])} ${fmt(c2[0])},${fmt(c2[1])} ${fmt(p2[0])},${fmt(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}

/** Contorno orgánico cerrado (tierra, islas, mesetas). */
export function coast(points, opts = {}) {
  return smooth(roughen(points, { ...opts, closed: true }), true);
}

/** Línea orgánica abierta (ríos, caminos, fronteras). */
export function trail(points, opts = {}) {
  return smooth(roughen(points, { depth: 2, amount: 0.12, ...opts, closed: false }), false);
}

/**
 * Costa de grabado: tramos rectos y cortos con quiebres marcados, como en
 * los mapas dibujados a pluma (el de Roshar de Isaac Stewart, por ejemplo).
 * `detail` es el largo aproximado de cada tramo.
 */
export function jagged(points, { seed = 'jag', amount = 0.07, detail = 5, closed = true, bite = 0.32 } = {}) {
  const r = rng(`${seed}:j`);
  // primero, la forma general irregular
  let pts = roughen(points, { seed, depth: 3, amount, closed });
  // después, cortar en tramos cortos con quiebres
  const out = [];
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.round(len / detail));
    const nx = -(b[1] - a[1]) / (len || 1), ny = (b[0] - a[0]) / (len || 1);
    let drift = 0;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      // un vaivén que se acumula y vuelve: entrantes y salientes pequeños
      drift = drift * 0.55 + (r() - 0.5) * detail * bite * 2;
      const edge = s === 0 ? 0 : drift;
      out.push([a[0] + (b[0] - a[0]) * t + nx * edge, a[1] + (b[1] - a[1]) * t + ny * edge]);
    }
  }
  if (!closed) out.push(pts[pts.length - 1]);
  const d = `M${out.map((p) => `${fmt(p[0])},${fmt(p[1])}`).join(' L')}`;
  return closed ? `${d}Z` : d;
}

export function polyPath(points) {
  return `M${points.map((p) => `${fmt(p[0])},${fmt(p[1])}`).join(' L')}Z`;
}

/**
 * Aligera una silueta cerrada de tramos rectos (las de `jagged`): recorta lo que
 * cae lejos del cuadro y saca los puntos que no se distinguen a simple vista.
 * Para los mapas que muestran de cerca una parte de una costa enorme.
 */
export function trimmed(d, { width = 1000, height = 640 } = {}) {
  const key = `${width},${height},${d}`;
  if (!trims.has(key)) trims.set(key, trim(d, width, height));
  return trims.get(key);
}
const trims = new Map(); // la misma costa se pide varias veces por mapa
function trim(d, width, height, margin = 80, tolerance = 0.12) {
  if (!/^M[^MA-Ya-y]*Z$/.test(d.replace(/L/g, ' '))) return d; // con curvas o varias partes, queda como está
  let pts = d.slice(1, -1).split(/\s*L\s*/).map((p) => p.trim().split(/[\s,]+/).map(Number));
  // recorte contra cada lado del cuadro, agrandado por el margen (Sutherland-Hodgman)
  for (const [axis, limit, sign] of [[0, -margin, 1], [0, width + margin, -1], [1, -margin, 1], [1, height + margin, -1]]) {
    const depth = (p) => (p[axis] - limit) * sign;
    const out = [];
    pts.forEach((b, i) => {
      const a = pts[(i || pts.length) - 1];
      const da = depth(a), db = depth(b);
      if (da < 0 !== db < 0) {
        const t = da / (da - db);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
      if (db >= 0) out.push(b);
    });
    pts = out;
    if (!pts.length) return '';
  }
  // simplificado: sólo quedan los puntos que se apartan de la recta entre sus vecinos (Douglas-Peucker)
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop();
    const [ax, ay] = pts[i];
    const dx = pts[j][0] - ax, dy = pts[j][1] - ay;
    const len2 = dx * dx + dy * dy;
    let far = tolerance, at = -1;
    for (let k = i + 1; k < j; k++) {
      const px = pts[k][0] - ax, py = pts[k][1] - ay;
      const t = len2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / len2)) : 0;
      const off = Math.hypot(px - dx * t, py - dy * t);
      if (off > far) [far, at] = [off, k];
    }
    if (at > 0) {
      keep[at] = 1;
      stack.push([i, at], [at, j]);
    }
  }
  return polyPath(pts.filter((_, i) => keep[i]));
}

/** Una masa de tierra con su halo luminoso de costa. */
export function landmass(d, cls = 'land') {
  return `<g class="landmass"><path class="coast-h3" d="${d}"/><path class="coast-h2" d="${d}"/><path class="coast-h1" d="${d}"/><path class="${cls}" d="${d}"/></g>`;
}

export function label(x, y, text, { size = 16, cls = 'lbl', anchor = 'middle', rotate = 0, spacing = 0, upper = false } = {}) {
  const t = rotate ? ` transform="rotate(${fmt(rotate)} ${fmt(x)} ${fmt(y)})"` : '';
  const str = upper ? text.toUpperCase() : text;
  return `<text class="${cls}" x="${fmt(x)}" y="${fmt(y)}" font-size="${size}" text-anchor="${anchor}" letter-spacing="${spacing}"${t}>${esc(str)}</text>`;
}

/** Nombre de región: mayúsculas espaciadas. */
export function regionLabel(x, y, text, opts = {}) {
  return label(x, y, text, { size: 15, spacing: 4, upper: true, cls: 'lbl lbl-region', ...opts });
}

export function seaLabel(x, y, text, opts = {}) {
  return label(x, y, text, { size: 15, spacing: 1, cls: 'lbl lbl-sea', ...opts });
}

/** Punto de una ciudad o lugar sin página propia. */
export function townDot(x, y, text, { size = 12, dx = 0, dy = 16, anchor = 'middle' } = {}) {
  return `<g class="town"><circle class="town-dot" cx="${fmt(x)}" cy="${fmt(y)}" r="3.2"/>${text ? label(x + dx, y + dy, text, { size, cls: 'lbl lbl-town', anchor }) : ''}</g>`;
}

/*
 * Relieve grabado (para los mapas sin terreno pintado): en vez de dibujar
 * montañas de perfil, se marcan las laderas vistas desde arriba con trazos
 * cortos que bajan desde las cumbres, como en los mapas antiguos. La luz
 * viene del noroeste: del lado del sudeste los trazos son más gruesos y
 * oscuros, y eso da la sensación de volumen.
 */

/** Trazos de una ladera, repartidos en dos caminos: lado iluminado y lado en sombra. */
function hachure(strokes) {
  let lit = '', dark = '';
  for (const [x0, y0, x1, y1] of strokes) {
    // dirección de la pendiente: hacia el sudeste, sombra
    const shade = ((x1 - x0) + (y1 - y0)) / (Math.hypot(x1 - x0, y1 - y0) || 1);
    const seg = `M${fmt(x0)},${fmt(y0)} L${fmt(x1)},${fmt(y1)} `;
    if (shade > -0.2) dark += seg;
    else lit += seg;
  }
  return `<path class="hach-dark" d="${dark}"/><path class="hach-lit" d="${lit}"/>`;
}

/** Cumbre vista desde arriba: trazos que bajan en todas direcciones. */
function summitStrokes(x, y, s, r, out) {
  const n = 12 + Math.round(s * 0.6);
  const rot = r() * Math.PI;
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2 + (r() - 0.5) * 0.15;
    // laderas más largas hacia el sudeste: el macizo parece inclinado hacia la luz
    const len = s * (0.75 + 0.35 * Math.cos(a - Math.PI / 4) + r() * 0.25);
    const r0 = s * 0.16;
    out.push([x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * (r0 + len), y + Math.sin(a) * (r0 + len)]);
  }
}

/** Grupo de montañas alrededor de un punto. */
export function mountains(cx, cy, { count = 7, spreadX = 60, spreadY = 25, size = 12, seed = 'mtn' } = {}) {
  const r = rng(seed);
  const strokes = [];
  for (let i = 0; i < count; i++) {
    summitStrokes(cx + (r() - 0.5) * 2 * spreadX, cy + (r() - 0.5) * 2 * spreadY, size * (0.7 + r() * 0.6), r, strokes);
  }
  return `<g class="mtns">${hachure(strokes)}</g>`;
}

/** Cordillera a lo largo de una línea: una cresta con laderas a los dos lados. */
export function mountainChain(points, { size = 11, seed = 'chain', closed = false } = {}) {
  const r = rng(seed);
  const pts = roughen(closed ? [...points, points[0]] : points, { seed, depth: 3, amount: 0.08, closed: false });
  const strokes = [];
  const gap = Math.max(2.2, size * 0.32);
  let crest = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const nx = -(by - ay) / len, ny = (bx - ax) / len;
    crest += `${i ? 'L' : 'M'}${fmt(ax)},${fmt(ay)} `;
    for (let d = r() * gap; d < len; d += gap * (0.6 + r() * 0.8)) {
      const t = d / len;
      const x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      // la altura de la cresta sube y baja: picos y collados
      const h = size * (0.55 + 0.55 * Math.abs(Math.sin((i + t) * 1.7 + r() * 0.4)) + r() * 0.25);
      for (const side of [1, -1]) {
        if (r() < 0.12) continue;
        // del lado en sombra (sudeste) la ladera se ve más larga
        const toShade = (nx + ny) * side > 0;
        const l = h * (toShade ? 1 : 0.62) * (0.55 + r() * 0.75);
        const x0 = x + nx * side * 1.2, y0 = y + ny * side * 1.2;
        const bend = (r() - 0.5) * l * 0.5;
        strokes.push([x0, y0, x0 + nx * side * l - ny * bend, y0 + ny * side * l + nx * bend]);
      }
    }
  }
  const last = pts[pts.length - 1];
  crest += `L${fmt(last[0])},${fmt(last[1])}`;
  return `<g class="mtns">${hachure(strokes)}<path class="crest" d="${crest}"/></g>`;
}

/** Colinas suaves: pocas laderas cortas y claras. */
export function hills(cx, cy, { count = 10, spreadX = 60, spreadY = 30, size = 7, seed = 'hills' } = {}) {
  const r = rng(seed);
  const strokes = [];
  for (let i = 0; i < count; i++) {
    const x = cx + (r() - 0.5) * 2 * spreadX, y = cy + (r() - 0.5) * 2 * spreadY, s = size * (0.5 + r() * 0.4);
    const n = 6;
    for (let k = 0; k < n; k++) {
      // sólo la ladera en sombra, en abanico: un relieve suave
      const a = Math.PI / 4 + ((k / (n - 1)) - 0.5) * Math.PI * 0.9;
      strokes.push([x + Math.cos(a) * s * 0.3, y + Math.sin(a) * s * 0.3, x + Math.cos(a) * s, y + Math.sin(a) * s]);
    }
  }
  return `<g class="hills">${hachure(strokes)}</g>`;
}

/** Volcán visto desde arriba: laderas en todas direcciones, el cráter y el humo. Con terreno pintado, las laderas ya están (slopes: false). */
export function volcano(x, y, s = 14, { slopes = true } = {}) {
  const r = rng(`volcan${Math.round(x)},${Math.round(y)}`);
  const strokes = [];
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r0 = s * 0.36, len = s * (0.75 + 0.3 * Math.cos(a - Math.PI / 4) + r() * 0.2);
    strokes.push([x + Math.cos(a) * r0, y + Math.sin(a) * r0 * 0.9, x + Math.cos(a) * (r0 + len), y + Math.sin(a) * (r0 + len) * 0.9]);
  }
  return (
    `<g class="volcano">${slopes ? hachure(strokes) : ''}` +
    `<ellipse class="crater" cx="${fmt(x)}" cy="${fmt(y)}" rx="${fmt(s * 0.34)}" ry="${fmt(s * 0.3)}"/>` +
    `<path class="smoke" d="M${fmt(x)},${fmt(y - s * 0.2)} q-7,-10 0,-19 q7,-9 0,-18 q-6,-8 2,-15"/></g>`
  );
}

/** Forma de media luna alargada: las "cuchillas de viento" de Kholinar. */
export function crescent(cx, cy, len, width, angle) {
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const t = -1 + i / 5;
    pts.push([(t * len) / 2, -(1 - t * t) * width]);
  }
  for (let i = 9; i >= 1; i--) {
    const t = -1 + i / 5;
    pts.push([(t * len) / 2, -(1 - t * t) * width * 0.22]);
  }
  const c = Math.cos(angle), s = Math.sin(angle);
  return smooth(pts.map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]), true);
}

/** Rectángulos dispersos (edificios) donde `accept(x, y)` lo permita. */
export function scatter(seed, count, accept, { w = [4, 9], h = [4, 9], rot = 18, cls = 'bldg', box = [0, 0, 1000, 640] } = {}) {
  const r = rng(seed);
  let out = '';
  let n = 0, tries = 0;
  while (n < count && tries < count * 10) {
    tries++;
    const x = box[0] + r() * (box[2] - box[0]);
    const y = box[1] + r() * (box[3] - box[1]);
    if (!accept(x, y)) continue;
    const ww = w[0] + r() * (w[1] - w[0]);
    const hh = h[0] + r() * (h[1] - h[0]);
    const a = (r() - 0.5) * 2 * rot;
    out += `<rect class="${cls}" x="${fmt(x - ww / 2)}" y="${fmt(y - hh / 2)}" width="${fmt(ww)}" height="${fmt(hh)}" transform="rotate(${fmt(a)} ${fmt(x)} ${fmt(y)})"/>`;
    n++;
  }
  return out;
}

/** Puntitos dispersos (ceniza, estrellas, vegetación). */
export function speckle(seed, count, accept, { r: radius = [0.6, 1.8], cls = 'ash', box = [0, 0, 1000, 640] } = {}) {
  const r = rng(seed);
  let out = '';
  let n = 0, tries = 0;
  while (n < count && tries < count * 10) {
    tries++;
    const x = box[0] + r() * (box[2] - box[0]);
    const y = box[1] + r() * (box[3] - box[1]);
    if (!accept(x, y)) continue;
    out += `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(radius[0] + r() * (radius[1] - radius[0]))}"/>`;
    n++;
  }
  return `<g class="${cls}">${out}</g>`;
}

export function insideEllipse(x, y, cx, cy, rx, ry) {
  return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
}

/** Retícula de meridianos y paralelos, tenue. */
export function graticule(W, H) {
  let d = '';
  for (let i = 1; i < 8; i++) {
    const x = (W * i) / 8;
    d += `M${fmt(x)},0 Q${fmt(x + (x - W / 2) * 0.18)},${fmt(H / 2)} ${fmt(x)},${fmt(H)} `;
  }
  for (let j = 1; j < 6; j++) {
    const y = (H * j) / 6;
    d += `M0,${fmt(y)} Q${fmt(W / 2)},${fmt(y + (y - H / 2) * 0.12)} ${fmt(W)},${fmt(y)} `;
  }
  return `<path class="grid" d="${d}"/>`;
}

export function compass(x, y, r = 36) {
  const pts = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const rr = i % 4 === 0 ? r : i % 2 === 0 ? r * 0.5 : r * 0.17;
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  return (
    `<g class="compass"><circle class="compass-back" cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(r * 1.12)}"/><circle class="compass-ring" cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(r * 0.72)}"/>` +
    `<circle class="compass-ring thin" cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(r * 0.8)}"/>` +
    `<path class="compass-star" d="${polyPath(pts)}"/>` +
    `<text class="lbl compass-n" x="${fmt(x)}" y="${fmt(y - r - 6)}" font-size="13" text-anchor="middle">N</text></g>`
  );
}

/** Título decorado del mapa. */
export function cartouche(x, y, title, subtitle) {
  // un nombre largo se puede partir en renglones con \n
  const lines = title.toUpperCase().split('\n');
  const text = lines.map((l, i) => `<text class="ct-title" x="${fmt(x)}" y="${fmt(y + i * 32)}" font-size="30" text-anchor="middle" letter-spacing="6">${esc(l)}</text>`).join('');
  y += (lines.length - 1) * 32;
  return (
    `<g class="cartouche">${text}` +
    `<path class="ct-line" d="M${fmt(x - 120)},${fmt(y + 13)} L${fmt(x - 12)},${fmt(y + 13)} M${fmt(x + 12)},${fmt(y + 13)} L${fmt(x + 120)},${fmt(y + 13)}"/>` +
    `<path class="ct-diamond" d="M${fmt(x)},${fmt(y + 7)} L${fmt(x + 6)},${fmt(y + 13)} L${fmt(x)},${fmt(y + 19)} L${fmt(x - 6)},${fmt(y + 13)}Z"/>` +
    (subtitle ? `<text class="ct-sub" x="${fmt(x)}" y="${fmt(y + 36)}" font-size="13" text-anchor="middle">${esc(subtitle)}</text>` : '') +
    `</g>`
  );
}

/** Marco doble alrededor del mapa. */
export function frame(W, H) {
  return `<g class="mapframe"><rect x="10" y="10" width="${W - 20}" height="${H - 20}"/><rect class="thin" x="17" y="17" width="${W - 34}" height="${H - 34}"/></g>`;
}

/** ¿El punto está adentro del polígono? */
export function inside(x, y, poly) {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j], ya = a[1], yb = b[1];
    if (ya > y !== yb > y && x < ((b[0] - a[0]) * (y - ya)) / (yb - ya) + a[0]) r = !r;
  }
  return r;
}

/** ¿El punto está a menos de `d` de una línea quebrada? (para no poner casas sobre calles o canales) */
export function nearPath(x, y, pts, d) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const len2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len2));
    if (Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) < d) return true;
  }
  return false;
}

/** Bloque de roca con la cima plana y paredes de altura `h` (terrazas, riscos): se ve desde arriba y un poco de frente. */
export function mesa(d, h) {
  let side = '';
  for (let k = h; k > 0; k -= 3) side += `<path class="mesa-side" d="${d}" transform="translate(0 ${fmt(k)})"/>`;
  return `<g class="mesa"><path class="mesa-shadow" d="${d}" transform="translate(${fmt(h * 0.7)} ${fmt(h * 1.35)})"/>${side}<path class="mesa-top" d="${d}"/></g>`;
}

/**
 * Puntos de una costa recortada: recorre el contorno a pasos cortos y lo corre
 * hacia adentro y hacia afuera con ruido de varios tamaños (cabos, caletas y
 * dientes) más algunas entradas angostas. `points` da la forma general y
 * `bite`, cuánto se quiebra (un número, o una función del punto si cambia de un
 * lugar a otro). Para dibujarla: `polyPath`.
 */
export function craggy(points, { seed = 'costa', step = 1.7, bite = 1 } = {}) {
  const r = rng(`${seed}:c`);
  const n = points.length;
  const area = points.reduce((s, [x, y], i) => s + x * points[(i + 1) % n][1] - points[(i + 1) % n][0] * y, 0);
  const inward = area > 0 ? 1 : -1;
  const base = [];
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % n];
    const k = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
    for (let s = 0; s < k; s++) base.push([ax + ((bx - ax) * s) / k, ay + ((by - ay) * s) / k]);
  });
  const m = base.length;
  // ruido en [-1, 1] a lo largo de la costa, que cierra sin costura
  const wave = (size) => {
    const cells = Math.max(3, Math.round((m * step) / size));
    const v = Array.from({ length: cells }, () => r() * 2 - 1);
    return (i) => {
      const t = (i / m) * cells, c = Math.floor(t), u = t - c, w = u * u * (3 - 2 * u);
      return v[c % cells] * (1 - w) + v[(c + 1) % cells] * w;
    };
  };
  const capes = wave(13), coves = wave(5.5), teeth = wave(2.4), inlets = wave(7);
  const biteAt = typeof bite === 'function' ? bite : () => bite;
  return base.map(([x, y], i) => {
    const [px, py] = base[(i - 3 + m) % m], [qx, qy] = base[(i + 3) % m];
    const len = Math.hypot(qx - px, qy - py) || 1;
    const d = (1.7 * capes(i) + 1.3 * coves(i) + 0.8 * teeth(i) + Math.max(0, inlets(i) - 0.45) * 7) * biteAt([x, y]) * inward;
    return [x - ((qy - py) / len) * d, y + ((qx - px) / len) * d];
  });
}
