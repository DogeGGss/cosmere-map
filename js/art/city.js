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
