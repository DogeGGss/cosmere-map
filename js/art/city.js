/*
 * Herramientas para dibujar ciudades vistas desde arriba, con la luz del
 * noroeste: casas con techo, edificios con volumen, cúpulas y murallas.
 */
import { rng, fmt } from './svg.js';

export const line = (pts) => `M${pts.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' L')}`;

/** Techos a dos aguas: [lado al sol, lado en sombra]. Un color repetido sale más seguido. */
export const ROOFS = [['#b0704f', '#83503b'], ['#bda179', '#8f7757'], ['#87919a', '#5f6972'], ['#a07c5f', '#745743'], ['#b0704f', '#83503b']];

/** Dibuja muchas casas `[x, y, largo, ancho, ángulo]` en unos pocos trazos. */
export function houses(seed, spots, roofs = ROOFS) {
  const r = rng(seed);
  const sun = roofs.map(() => ''), shade = roofs.map(() => '');
  let shadow = '';
  for (const [x, y, w, h, a] of spots) {
    const c = Math.cos(a), s = Math.sin(a);
    const p = (u, v, o = 0) => `${fmt(x + u * c - v * s + o)},${fmt(y + u * s + v * c + o)}`;
    const u = w / 2, v = h / 2, k = Math.floor(r() * roofs.length);
    // la luz viene del noroeste
    const flip = -s * -0.7 + c * -0.7 < 0 ? 1 : -1;
    shadow += `M${p(-u, -v, 1.5)} L${p(u, -v, 1.5)} L${p(u, v, 1.5)} L${p(-u, v, 1.5)}Z`;
    sun[k] += `M${p(-u, -v * flip)} L${p(u, -v * flip)} L${p(u, 0)} L${p(-u, 0)}Z`;
    shade[k] += `M${p(-u, 0)} L${p(u, 0)} L${p(u, v * flip)} L${p(-u, v * flip)}Z`;
  }
  return (
    `<path d="${shadow}" fill="#0d0b0a" opacity="0.45"/>` +
    roofs.map(([a, b], i) => `<path d="${sun[i]}" fill="${a}"/><path d="${shade[i]}" fill="${b}"/>`).join('')
  );
}

/** Techos del Imperio Final: pizarra y madera bajo la ceniza. */
export const ASH_ROOFS = [['#7d6c60', '#50443d'], ['#8c7560', '#5c4b3d'], ['#696467', '#444145'], ['#94796a', '#604c42'], ['#7d6c60', '#50443d']];

/**
 * Reparte casas que no se pisan, paralelas o de punta a la calle más cercana.
 * `accept(x, y)` dice dónde se puede construir; devuelve los lugares para `houses`.
 */
export function spread(seed, count, accept, { streets = [], w = [7, 12], h = [5, 8], box = [0, 0, 1000, 640], gap = 0.8 } = {}) {
  const r = rng(seed);
  const segments = streets.flatMap((p) => p.slice(1).map((b, i) => [p[i], b]));
  const facing = (x, y) => {
    let best = Infinity, angle = 0;
    for (const [[ax, ay], [bx, by]] of segments) {
      const dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      const d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
      if (d < best) [best, angle] = [d, Math.atan2(dy, dx)];
    }
    return angle;
  };
  const CELL = 16;
  const near = new Map(); // casas por casillero, para comparar sólo con las vecinas
  const spots = [];
  for (let tries = 0; spots.length < count && tries < count * 14; tries++) {
    const x = box[0] + r() * (box[2] - box[0]), y = box[1] + r() * (box[3] - box[1]);
    const ww = w[0] + r() * (w[1] - w[0]), hh = h[0] + r() * (h[1] - h[0]);
    const size = (ww + hh) / 4 + gap;
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    let clash = false;
    for (let i = -1; i <= 1 && !clash; i++) {
      for (let j = -1; j <= 1 && !clash; j++) {
        clash = (near.get(`${cx + i},${cy + j}`) ?? []).some((o) => Math.hypot(o.x - x, o.y - y) < o.size + size);
      }
    }
    if (clash || !accept(x, y)) continue;
    const key = `${cx},${cy}`;
    if (!near.has(key)) near.set(key, []);
    near.get(key).push({ x, y, size });
    spots.push([x, y, ww, hh, facing(x, y) + (r() < 0.4 ? Math.PI / 2 : 0) + (r() - 0.5) * 0.12]);
  }
  return spots;
}

/** Edificio visto desde arriba y un poco de frente: `d` es lo alto que es. */
export const block = (x, y, w, h, d, top, side) =>
  `<path d="M${fmt(x + 3)},${fmt(y + h)} h${fmt(w + 3)} v${fmt(-h)} h3 v${fmt(h + d + 3)} h${fmt(-w - 6)}Z" fill="#0b0908" opacity="0.35"/>` +
  `<rect x="${fmt(x)}" y="${fmt(y + h)}" width="${fmt(w)}" height="${fmt(d)}" fill="${side}" stroke="#2a2018" stroke-width="0.7"/>` +
  `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}" fill="${top}" stroke="#2a2018" stroke-width="0.8"/>`;

/** Cúpula de bronce, con el brillo del lado de la luz y, si se pide, nervaduras. */
export function dome(x, y, r, { ribs = 0, dark = '#8d5f31', mid = '#d79a4e', light = '#f7d79a' } = {}) {
  let d = '';
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * Math.PI * 2;
    d += `M${fmt(x + Math.cos(a) * r * 0.16)},${fmt(y + Math.sin(a) * r * 0.16)} L${fmt(x + Math.cos(a) * r * 0.97)},${fmt(y + Math.sin(a) * r * 0.97)}`;
  }
  return (
    `<circle cx="${fmt(x + r * 0.16)}" cy="${fmt(y + r * 0.22)}" r="${fmt(r * 1.04)}" fill="#0b0908" opacity="0.4"/>` +
    `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(r)}" fill="${dark}" stroke="#2a2018" stroke-width="1"/>` +
    `<circle cx="${fmt(x - r * 0.1)}" cy="${fmt(y - r * 0.1)}" r="${fmt(r * 0.8)}" fill="${mid}"/>` +
    (d ? `<path d="${d}" stroke="${dark}" stroke-width="${fmt(Math.max(0.6, r * 0.035))}" stroke-opacity="0.75"/>` : '') +
    `<circle cx="${fmt(x - r * 0.3)}" cy="${fmt(y - r * 0.32)}" r="${fmt(r * 0.28)}" fill="${light}" opacity="0.9"/>`
  );
}

/** Muralla de piedra con almenas a lo largo de una línea de puntos. */
export function rampart(pts, { close = false } = {}) {
  const d = line(pts) + (close ? 'Z' : '');
  return (
    `<path d="${d}" transform="translate(5 3)" fill="none" stroke="#0b0908" stroke-opacity="0.45" stroke-width="9"/>` +
    `<path d="${d}" fill="none" stroke="#5a5144" stroke-width="9" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#cbbd9c" stroke-width="5" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="#5a5144" stroke-width="5" stroke-dasharray="1 4"/>`
  );
}

/** Torre cuadrada de la muralla. */
export const tower = (x, y, s = 14) => block(x - s / 2, y - s / 2, s, s * 0.86, s * 0.36, '#d8ccb0', '#75684f');
