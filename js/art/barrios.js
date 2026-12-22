/*
 * Barrios vistos desde arriba: un polígono se parte en manzanas, cada manzana
 * en lotes y cada lote lleva una casa con su techo, su pared y su sombra. Las
 * calles son lo que queda entre las partes: anchas entre las partes grandes y
 * angostas entre las chicas. La luz viene del noroeste.
 */
import { rng, fmt, smooth, circlePts } from './svg.js';
import { block } from './city.js';

const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const LIGHT = [-0.55, -0.83];

const signed = (p) => p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0) / 2;
const areaOf = (p) => Math.abs(signed(p));
const center = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
export const polygon = (p, dx = 0, dy = 0) => `M${p.map(([x, y]) => `${fmt(x + dx)},${fmt(y + dy)}`).join('L')}Z`;

/** La parte del polígono que queda del lado hacia donde apunta `n`. */
function cut(poly, [ax, ay], [nx, ny]) {
  const depth = ([x, y]) => (x - ax) * nx + (y - ay) * ny;
  const out = [];
  poly.forEach((b, i) => {
    const a = poly[(i || poly.length) - 1];
    const da = depth(a), db = depth(b);
    if (da < 0 !== db < 0) out.push([a[0] + ((b[0] - a[0]) * da) / (da - db), a[1] + ((b[1] - a[1]) * da) / (da - db)]);
    if (db >= 0) out.push(b);
  });
  return out;
}

/** Achica un polígono convexo: corre cada lado hacia adentro. */
export function inset(poly, by) {
  const side = Math.sign(signed(poly)) || 1;
  let out = poly;
  poly.forEach(([ax, ay], i) => {
    const [bx, by2] = poly[(i + 1) % poly.length];
    const len = Math.hypot(bx - ax, by2 - ay);
    if (len < 0.01 || out.length < 3) return;
    const n = [(-(by2 - ay) / len) * side, ((bx - ax) / len) * side];
    out = cut(out, [ax + n[0] * by, ay + n[1] * by], n);
  });
  return out;
}

/** Parte un polígono con entrantes en pedazos convexos. */
function convex(poly, depth = 0) {
  const side = Math.sign(signed(poly)) || 1;
  for (let i = 0; i < poly.length && depth < 10; i++) {
    const a = poly[(i || poly.length) - 1], b = poly[i], c = poly[(i + 1) % poly.length];
    const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]];
    const lu = Math.hypot(...u), lv = Math.hypot(...v);
    if (!lu || !lv || ((u[0] * v[1] - u[1] * v[0]) * side) / (lu * lv) > -0.03) continue;
    // corta por la esquina entrante, de punta a la pared
    const t = [u[0] / lu + v[0] / lv, u[1] / lu + v[1] / lv], l = Math.hypot(...t) || 1;
    return [[t[0] / l, t[1] / l], [-t[0] / l, -t[1] / l]].flatMap((n) => convex(cut(poly, b, n), depth + 1));
  }
  return areaOf(poly) > 20 ? [poly] : [];
}

/** Rumbo del lado más largo y cuánto mide el polígono a lo largo y a lo ancho de él. */
function axes(poly) {
  let best = 0, u = [1, 0];
  poly.forEach(([ax, ay], i) => {
    const [bx, by] = poly[(i + 1) % poly.length];
    const l = Math.hypot(bx - ax, by - ay);
    if (l > best) [best, u] = [l, [(bx - ax) / l, (by - ay) / l]];
  });
  const span = ([nx, ny]) => {
    const d = poly.map(([x, y]) => x * nx + y * ny);
    return Math.max(...d) - Math.min(...d);
  };
  const v = [-u[1], u[0]];
  const a = span(u), b = span(v);
  return a >= b ? { along: u, across: v, length: a, width: b } : { along: v, across: u, length: b, width: a };
}

function divide(poly, limit, gapFor, r, out, depth = 0) {
  if (poly.length < 3) return;
  const size = areaOf(poly);
  if (size < limit * (0.75 + r() * 0.6) || depth > 14) {
    out.push(poly);
    return;
  }
  const { along, length } = axes(poly);
  const turn = (r() - 0.5) * 0.14, c = Math.cos(turn), s = Math.sin(turn);
  const n = [along[0] * c - along[1] * s, along[0] * s + along[1] * c];
  const [cx, cy] = center(poly), off = (r() - 0.5) * length * 0.2, g = gapFor(size) / 2;
  divide(cut(poly, [cx + n[0] * (off + g), cy + n[1] * (off + g)], n), limit, gapFor, r, out, depth + 1);
  divide(cut(poly, [cx + n[0] * (off - g), cy + n[1] * (off - g)], [-n[0], -n[1]]), limit, gapFor, r, out, depth + 1);
}

/**
 * Las casas de un barrio.
 *   block, lot     superficie de cada manzana y de cada lote
 *   margin         cuánto se separa del borde (la mitad del canal o de la avenida)
 *   along          los tramos del borde que hay que respetar: [{ pts, margin }] (canales, avenidas); si no se dice, todo
 *   streets        ancho de la calle según el tamaño de lo que parte: [grande, mediana, chica]
 *   empty          proporción de baldíos
 *   free(x, y)     dónde se puede construir
 *   roofs          colores de techo; repetido, sale más
 *   height         [mínima, máxima]
 */
export function district(seed, poly, { block: size = 620, lot = 72, margin = 6, streets = [7, 4.6, 3], along = [], empty = 0.05, free = () => true, roofs, height = [2, 4] } = {}) {
  const r = rng(seed);
  const blocks = [];
  for (const part of convex(poly)) {
    divide(inset(part, 0.6), size, (a) => (a > 9000 ? streets[0] : a > 2600 ? streets[1] : streets[2]), r, blocks);
  }
  const side = Math.sign(signed(poly)) || 1;
  const beside = (a, b) => along.find(({ pts }) => pts.some((p, i) => i && ((same(p, a) && same(pts[i - 1], b)) || (same(p, b) && same(pts[i - 1], a)))));
  const edges = poly.flatMap((a, i) => {
    const b = poly[(i + 1) % poly.length], line = beside(a, b);
    return line || !along.length ? [[a, b, line?.margin ?? margin]] : [];
  });
  // cuánto le sobra hasta el borde: si es negativo, está metido en el canal
  const spare = (x, y) => Math.min(...edges.map(([[ax, ay], [bx, by], m]) => {
    const l2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l2));
    return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) - m;
  }));
  const lots = [];
  for (const b of blocks) {
    const parts = [];
    divide(b, lot, () => 0.7, r, parts);
    for (let p of parts) {
      if (p.some(([x, y]) => spare(x, y) < 0)) {
        // recorta lo que se mete en el canal
        for (const [[ax, ay], [bx, by], m] of edges) {
          const l = Math.hypot(bx - ax, by - ay) || 1, n = [(-(by - ay) / l) * side, ((bx - ax) / l) * side];
          const [mx, my] = center(p), t = ((mx - ax) * (bx - ax) + (my - ay) * (by - ay)) / (l * l);
          if (t > -0.1 && t < 1.1 && Math.abs((mx - ax) * n[0] + (my - ay) * n[1]) < m + 14) p = cut(p, [ax + n[0] * m, ay + n[1] * m], n);
          if (p.length < 3) break;
        }
      }
      if (p.length < 3 || areaOf(p) < lot * 0.28 || axes(p).width < 3) continue;
      const [x, y] = center(p);
      if (r() < empty || !p.every(([px, py]) => free(px, py)) || !free(x, y)) continue;
      lots.push({ p, h: height[0] + r() * (height[1] - height[0]), roof: roofs[Math.floor(r() * roofs.length)], court: areaOf(p) > 250 });
    }
  }
  return lots;
}

const tint = (hex, k) => `#${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('')}`;

/** Dibuja todas las casas juntas, en pocos trazos: sombras, paredes, techos y cumbreras. */
export function rooftops(lots, { wall = '#2b211b' } = {}) {
  let shadow = '', walls = '', ridges = '', courts = '';
  const roofs = new Map();
  const add = (color, d) => roofs.set(color, (roofs.get(color) ?? '') + d);
  for (const { p, h, roof, court } of lots) {
    shadow += polygon(p, h * 0.8 + 0.6, h * 1.5 + 0.6);
    walls += polygon(p, 0, h);
    const { along, across, length } = axes(p), c = center(p);
    for (const n of [across, [-across[0], -across[1]]]) {
      const half = cut(p, c, n);
      const lit = n[0] * LIGHT[0] + n[1] * LIGHT[1];
      if (half.length > 2) add(tint(roof, 0.86 + Math.round(lit * 3) * 0.09), polygon(half));
    }
    if (court) {
      const yard = inset(p, Math.sqrt(areaOf(p)) * 0.27);
      if (yard.length > 2) courts += polygon(yard);
    } else {
      const k = length * 0.42;
      ridges += `M${fmt(c[0] - along[0] * k)},${fmt(c[1] - along[1] * k)}L${fmt(c[0] + along[0] * k)},${fmt(c[1] + along[1] * k)}`;
    }
  }
  return (
    `<path d="${shadow}" fill="#0a0706" opacity="0.5"/><path d="${walls}" fill="${wall}"/>` +
    [...roofs].map(([c, d]) => `<path d="${d}" fill="${c}"/>`).join('') +
    `<path d="${courts}" fill="#1f1814" stroke="#000" stroke-opacity="0.4" stroke-width="0.6"/>` +
    `<path d="${ridges}" stroke="#f3dcc0" stroke-opacity="0.22" stroke-width="0.6"/>`
  );
}

/** Puntos repartidos a lo largo de una línea: [x, y, rumbo]. */
export function along(pts, step, start = step / 2) {
  const out = [];
  let left = start;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const l = Math.hypot(bx - ax, by - ay);
    for (; left < l; left += step) out.push([ax + ((bx - ax) * left) / l, ay + ((by - ay) * left) / l, Math.atan2(by - ay, bx - ax)]);
    left -= l;
  }
  return out;
}

/** Zanjas hundidas (canales secos): borde de piedra, pared del fondo a la vista y lecho. */
export function trenches(lines, width, { depth = 5, rim = '#8d7863', wall = '#2a1f19', bed = '#7d6650', worn = '#937a60' } = {}) {
  const ds = lines.map((l) => smooth(l, false));
  const all = (attrs, dy = 0) => ds.map((d) => `<path d="${d}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${dy ? `transform="translate(${fmt(dy * 0.35)} ${fmt(dy)})" ` : ''}${attrs}/>`).join('');
  return (
    all(`stroke="#0a0706" stroke-opacity="0.5" stroke-width="${width + 7}"`) +
    all(`stroke="${rim}" stroke-width="${width + 3}"`) +
    all(`stroke="${wall}" stroke-width="${width}"`) +
    all(`stroke="${bed}" stroke-width="${width - depth}"`, depth / 2) +
    all(`stroke="${worn}" stroke-opacity="0.6" stroke-width="${fmt((width - depth) * 0.42)}" stroke-dasharray="22 5 9 4"`, depth / 2)
  );
}

/** Puentecitos de madera que cruzan una zanja cada tanto. */
export function footbridges(seed, lines, width, { every = 70, inside = () => true } = {}) {
  const r = rng(seed);
  let shade = '', deck = '';
  for (const l of lines) {
    for (const [x, y, a] of along(l, every, every * (0.3 + r() * 0.4))) {
      if (!inside(x, y)) continue;
      const c = Math.cos(a + Math.PI / 2) * (width / 2 + 3), s = Math.sin(a + Math.PI / 2) * (width / 2 + 3);
      shade += `M${fmt(x - c + 2)},${fmt(y - s + 4)}L${fmt(x + c + 2)},${fmt(y + s + 4)}`;
      deck += `M${fmt(x - c)},${fmt(y - s)}L${fmt(x + c)},${fmt(y + s)}`;
    }
  }
  return `<path d="${shade}" stroke="#0a0706" stroke-opacity="0.55" stroke-width="4.5"/><path d="${deck}" stroke="#3a281c" stroke-width="5"/><path d="${deck}" stroke="#a98763" stroke-width="3.4" stroke-dasharray="1.6 0.5"/>`;
}

/** Gente: puntitos claros y oscuros. `places` son lugares [x, y]. */
export function crowd(seed, places, spread = 3) {
  const r = rng(seed);
  const d = ['', '', ''];
  for (const [x, y] of places) d[Math.floor(r() * 3)] += `M${fmt(x + (r() - 0.5) * spread * 2)},${fmt(y + (r() - 0.5) * spread * 2)}h0.01`;
  return d.map((p, i) => `<path d="${p}" stroke="${['#e0c29a', '#241812', '#a4694a'][i]}" stroke-width="1.5" stroke-linecap="round"/>`).join('');
}

/** Luces de ventanas y faroles, con un resplandor tenue. */
export function lamps(places, color = '#ffb35c') {
  const d = places.map(([x, y]) => `M${fmt(x)},${fmt(y)}h0.01`).join('');
  return [[13, 0.07], [7, 0.12], [1.7, 0.95]].map(([w, o]) => `<path d="${d}" stroke="${color}" stroke-opacity="${o}" stroke-width="${w}" stroke-linecap="round"/>`).join('');
}

/** Torre redonda con techo cónico. */
export function turret(x, y, s = 7, h = 9, roof = '#6d5a52') {
  return (
    `<ellipse cx="${fmt(x + s * 0.8)}" cy="${fmt(y + h + s * 0.4)}" rx="${fmt(s * 1.2)}" ry="${fmt(s * 0.8)}" fill="#0a0706" opacity="0.45"/>` +
    `<path d="M${fmt(x - s * 0.85)},${fmt(y)} v${h} a${fmt(s * 0.85)},${fmt(s * 0.5)} 0 0 0 ${fmt(s * 1.7)},0 v${-h}Z" fill="#574a40" stroke="#1d1511" stroke-width="0.6"/>` +
    `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(s)}" fill="${tint(roof, 0.75)}" stroke="#1d1511" stroke-width="0.7"/>` +
    `<path d="M${fmt(x)},${fmt(y)} L${fmt(x - s)},${fmt(y + s * 0.1)} A${fmt(s)},${fmt(s)} 0 0 1 ${fmt(x + s * 0.55)},${fmt(y - s * 0.83)}Z" fill="${tint(roof, 1.3)}"/>`
  );
}

/** Fortaleza de una casa noble: patio amurallado, salón con vitrales y torres en las esquinas. */
export function fortress(x, y, { w = 62, h = 50, glass = ['#d8893a', '#5f8fb0', '#b04a42'] } = {}) {
  const l = x - w / 2, t = y - h / 2, hall = { w: w * 0.5, h: h * 0.34, d: 12 };
  const hx = x - hall.w / 2, hy = y - h * 0.3;
  let panes = '';
  for (let i = 0; i < 5; i++) panes += `<rect x="${fmt(hx + 3 + (i * (hall.w - 5)) / 5)}" y="${fmt(hy + hall.h + 2.5)}" width="2.6" height="7.5" rx="1.2" fill="${glass[i % glass.length]}"/>`;
  return (
    `<rect x="${fmt(l + 4)}" y="${fmt(t + 7)}" width="${w}" height="${h}" fill="#0a0706" opacity="0.45"/>` +
    `<rect x="${fmt(l)}" y="${fmt(t)}" width="${w}" height="${h}" fill="#4a3c32" stroke="#241a15" stroke-width="5"/><rect x="${fmt(l)}" y="${fmt(t)}" width="${w}" height="${h}" fill="none" stroke="#a08d7a" stroke-width="2.6"/>` +
    turret(l, t, 6.5) + turret(l + w, t, 6.5) +
    block(hx, hy, hall.w, hall.h, hall.d, '#8d7867', '#4b3e36') +
    `<path d="M${fmt(hx)},${fmt(hy + hall.h / 2)} h${fmt(hall.w)}" stroke="#2a2018" stroke-width="0.8"/><rect x="${fmt(hx)}" y="${fmt(hy)}" width="${fmt(hall.w)}" height="${fmt(hall.h / 2)}" fill="#b29a83"/>` + panes +
    `<path d="M${fmt(x)},${fmt(t + h - 3)} V${fmt(hy + hall.h + hall.d + 1)}" stroke="#a08d7a" stroke-opacity="0.6" stroke-width="4"/>` +
    turret(l, t + h, 6.5) + turret(l + w, t + h, 6.5) +
    `<rect x="${fmt(x - 4)}" y="${fmt(t + h - 4)}" width="8" height="8" fill="#17100d" stroke="#a08d7a" stroke-width="1.2"/>`
  );
}

/** Edificio del Ministerio: un bloque macizo de piedra, con escalinata y ventanas angostas. */
export function ministry(x, y, { w = 54, h = 28, d = 17 } = {}) {
  const l = x - w / 2, t = y - h / 2 - 6;
  let slits = '';
  for (let i = 0; i < 9; i++) slits += `M${fmt(l + 4 + (i * (w - 8)) / 8)},${fmt(t + h + 3.5)}v${d - 8}`;
  return (
    `<rect x="${fmt(l - 7)}" y="${fmt(t - 5)}" width="${w + 14}" height="${h + d + 14}" fill="#5a4d43" stroke="#241a15" stroke-width="1"/>` +
    block(l, t, w, h, d, '#96908a', '#4a4644') +
    `<rect x="${fmt(l + 5)}" y="${fmt(t + 5)}" width="${w - 10}" height="${h - 10}" fill="#77716c" stroke="#33302e" stroke-width="0.8"/>` +
    block(x - 8, t + h / 2 - 8, 16, 9, 5, '#aaa49d', '#4a4644') +
    `<path d="${slits}" stroke="#141211" stroke-width="1.5"/>` +
    `<path d="M${fmt(x - 9)},${fmt(t + h + d + 1.5)}h18M${fmt(x - 11)},${fmt(t + h + d + 4)}h22M${fmt(x - 13)},${fmt(t + h + d + 6.5)}h26" stroke="#b5aea6" stroke-width="1.6"/>`
  );
}

/** Matas y árboles pardos sueltos o en montes: `spots` es [x, y, radio]. */
export function brush(seed, spots, color = '#4a3b26') {
  const r = rng(seed);
  let shade = '', dark = '', lit = '';
  for (const [x, y, s] of spots) {
    for (let i = 0; i < s * 1.6; i++) {
      const a = r() * 7, k = Math.sqrt(r()) * s, px = x + Math.cos(a) * k * 1.5, py = y + Math.sin(a) * k, q = 1.6 + r() * 2;
      shade += polygon(circlePts(px + 1.4, py + 1.8, q, q, 6));
      dark += polygon(circlePts(px, py, q, q, 7));
      lit += polygon(circlePts(px - q * 0.25, py - q * 0.3, q * 0.6, q * 0.6, 6));
    }
  }
  return `<path d="${shade}" fill="#0a0706" opacity="0.4"/><path d="${dark}" fill="${color}"/><path d="${lit}" fill="${tint(color, 1.4)}"/>`;
}
