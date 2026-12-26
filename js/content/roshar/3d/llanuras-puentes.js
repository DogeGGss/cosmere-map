/**
 * Los puentes de las Llanuras Quebradas y los caminos de las cuadrillas.
 *
 * Todo se calcula sobre la tapa real de cada meseta (la que se ve, no el
 * contorno del plano): un puente vale sólo si sus cuatro esquinas pisan roca,
 * y un camino sólo si va por adentro de la meseta y cruza por los puentes.
 *
 * Un lugar para pisar es `{ pts, inside(x, z), top(x, z) }`; la orilla tiene
 * además `hub(x, z)`: dónde puede dar la vuelta una cuadrilla cerca de ahí, o null.
 */
const { hypot, min, max, abs, atan2, cos, sin, PI } = Math;
const TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
export const THICK = 0.09;

const within = (pts) => (x, z) => {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit;
  }
  return hit;
};
/** Distancia de un punto al tramo a–b. */
const toSegment = (x, z, [ax, az], [bx, bz]) => {
  const ux = bx - ax, uz = bz - az, t = max(0, min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1)));
  return hypot(x - ax - ux * t, z - az - uz * t);
};
/** Qué tan lejos queda `[x, z]` del eje de un puente, de punta a punta. */
export const aside = ([x, z], a, b) => toSegment(x, z, [a[0], a[2]], [b[0], b[2]]);
/** Puntos parejos a lo largo de un contorno cerrado. */
const spread = (pts, step) => pts.flatMap((a, i) => {
  const b = pts[(i + 1) % pts.length], n = max(1, Math.round(hypot(b[0] - a[0], b[1] - a[1]) / step));
  return Array.from({ length: n }, (_, k) => [lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]);
});

/** La altura exacta de una tapa hecha de triángulos, no la de la fórmula con que se armó. */
export const onFaces = (faces, other) => (x, z) => {
  for (const [a, b, c] of faces) {
    const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
    if (u >= 0 && v >= 0 && u + v <= 1) return u * a[1] + v * b[1] + (1 - u - v) * c[1];
  }
  return other(x, z);
};
/** Un punto del medio y el radio que abarca todo el contorno. */
const middle = (pts) => {
  const x = pts.reduce((s, p) => s + p[0], 0) / pts.length, z = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return [x, z, max(...pts.map((p) => hypot(p[0] - x, p[1] - z)))];
};
/** Una meseta para pisar, a partir del contorno de su tapa. */
export const ledge = (lid, top) => ({ lid, mid: middle(lid), pts: spread(lid, 0.55), inside: within(lid), top: typeof top === 'function' ? top : () => top });

/** ¿Pasa pegado a alguno de estos puentes? */
const clash = (a, b, list, wide) => list.some((o) => hypot(o.a[0] - a[0], o.a[2] - a[2]) < 20 && [0, 0.25, 0.5, 0.75, 1].some((t) => aside([lerp(a[0], b[0], t), lerp(a[2], b[2], t)], o.a, o.b) < wide + 0.35));

/**
 * El mejor puente entre dos lugares: el más corto que apoya entero en los dos.
 * @returns {{ a, b, len }|null} las puntas del tablón, `[x, y, z]`, ya sobre la roca.
 */
export function crossing(A, B, { wide = 1, reach = 6, avoid = [], others = [], under = Infinity, cost = () => 0 } = {}) {
  // sólo los puntos de cada lado que miran al otro
  const near = [], far = min(reach, under), fromA = A.pts.filter((p) => hypot(p[0] - B.mid[0], p[1] - B.mid[1]) < B.mid[2] + far);
  if (!fromA.length) return null;
  const box = [0, 1].flatMap((k) => [min(...fromA.map((p) => p[k])) - far, max(...fromA.map((p) => p[k])) + far]);
  const fromB = B.pts.filter(([x, z]) => x > box[0] && x < box[1] && z > box[2] && z < box[3]);
  for (const p of fromA) for (const q of fromB) {
    const dx = p[0] - q[0], dz = p[1] - q[1], sq = dx * dx + dz * dz;
    if (sq >= far * far || sq < 0.0025) continue;
    const d = Math.sqrt(sq);
    const c = d + cost(p, q);
    if (c < under) near.push([c, p, q, d]);
  }
  near.sort((x, y) => x[0] - y[0]);
  const w = wide / 2 + 0.04;
  /** Cuánto hay que meter la punta para que apoyen las dos esquinas. */
  const rest = (land, [x, z], ux, uz) => {
    for (let over = 0.4; over < 1.35; over += 0.15) {
      if ([over, over - 0.32].every((o) => [-w, w].every((s) => land.inside(x + ux * o - uz * s, z + uz * o + ux * s)))) return over;
    }
    return 0;
  };
  const wall = others.filter((o) => o !== A && o !== B && hypot(o.x - B.x, o.z - B.z) < 26);
  let best = null;
  for (const [c, p, q, d] of near.slice(0, 110)) {
    if (best && c >= best.cost) break;
    const ux = (q[0] - p[0]) / d, uz = (q[1] - p[1]) / d, oa = rest(A, p, -ux, -uz), ob = oa && rest(B, q, ux, uz);
    if (!ob) continue;
    const a = [p[0] - ux * oa, 0, p[1] - uz * oa], b = [q[0] + ux * ob, 0, q[1] + uz * ob], total = c + (oa + ob - 0.8) * 0.7;
    if (total >= (best?.cost ?? under)) continue;
    // que no pise a otro puente
    if (clash(a, b, avoid, wide)) continue;
    // ni roce la roca de una tercera meseta
    if (wall.some((o) => hypot(o.x - p[0], o.z - p[1]) < 14 && [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].some((t) => [-w, 0, w].some((s) => o.inside(lerp(a[0], b[0], t) - uz * s, lerp(a[2], b[2], t) + ux * s))))) continue;
    best = { a, b, len: d + oa + ob, cost: total, u: [ux, uz], oa, ob };
  }
  if (!best) return null;
  // el tablón va de punta a punta; se levanta lo justo para no hundirse en ningún borde
  const { a, b, len, u: [ux, uz], oa, ob } = best, ya = A.top(a[0], a[2]), yb = B.top(b[0], b[2]);
  let lift = 0;
  for (const s of [-w, w]) for (const [land, o] of [[A, 0], [A, oa / 2], [A, oa - 0.03], [B, len - ob + 0.03], [B, len - ob / 2], [B, len]]) {
    lift = max(lift, land.top(a[0] + ux * o - uz * s, a[2] + uz * o + ux * s) - lerp(ya, yb, o / len));
  }
  a[1] = ya + lift + 0.015;
  b[1] = yb + lift + 0.015;
  return best;
}

/** Todos los puentes en una sola pieza, cada uno con su largo y su inclinación. */
export function bridges(THREE, p, list, { wide = 1, rail = true, sink = 0.26 } = {}) {
  const M = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
  for (const { a, b, len } of list) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -atan2(b[2] - a[2], b[0] - a[0]), atan2(b[1] - a[1], hypot(b[0] - a[0], b[2] - a[2])), 'YZX'));
    M.compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, one);
    const box = (w, h, d, x, y, z) => p.add('madera', new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), M);
    box(len, THICK, wide, 0, 0, 0);
    for (const s of [-1, 1]) {
      box(len - 0.5, 0.13, 0.1, 0, -0.13, s * wide * 0.32); // las vigas de abajo
      box(0.16, sink + 0.06, wide + 0.16, s * (len / 2 - 0.08), -sink, 0); // el durmiente, medio hundido en el crem
      if (!rail) {
        box(len, 0.08, 0.08, 0, THICK, s * (wide / 2 - 0.05));
        continue;
      }
      const n = max(2, Math.round(len / 0.95) + 1), z = s * (wide / 2 - 0.04);
      for (let k = 0; k < n; k++) box(0.06, 0.4, 0.06, lerp(-len / 2 + 0.1, len / 2 - 0.1, k / (n - 1)), 0.04, z);
      box(len, 0.045, 0.045, 0, 0.4, z);
    }
  }
}

/**
 * Tiende la red desde la orilla hacia adentro, siempre con el puente más corto
 * que falta; antes, uno por cada una de `doors`. Deja en cada meseta `from` (de dónde viene) y `link` (su puente).
 */
export function network(shore, mesas, { wide = 1, reach = 5, doors = [] } = {}) {
  const list = [], shut = 99;
  let open = mesas.map((m) => Object.assign(m, { cost: Infinity, from: null, link: null }));
  const relax = (a, some = open) => {
    for (const b of some) {
      if (a !== shore && (abs(a.k - b.k) > 1 || hypot(a.x - b.x, a.z - b.z) > 24)) continue;
      if (a === shore && b.k < 9) continue;
      const link = crossing(a, b, { wide, reach, avoid: list, others: mesas, under: b.cost });
      if (link) Object.assign(b, { cost: link.cost, from: a, link });
    }
  };
  const done = [shore];
  // primero, un puente frente a la entrada de cada campamento
  for (const door of doors) {
    let best = null;
    for (const m of open) {
      if (m.k < 9) continue;
      const link = crossing(door, m, { wide, reach: 8, avoid: list, others: mesas, under: best?.link.cost });
      if (link) best = { m, link };
    }
    if (!best) continue;
    Object.assign(best.m, { cost: best.link.cost, from: shore, link: best.link });
    list.push(best.link);
    done.push(best.m);
    open = open.filter((o) => o !== best.m);
  }
  done.slice(1).forEach((m) => relax(m));
  relax(shore);
  while (open.length) {
    const b = open.reduce((x, y) => (y.cost < x.cost ? y : x));
    if (b.cost > shut) break;
    // si mientras tanto otro puente ocupó el lugar, se busca otro
    if (clash(b.link.a, b.link.b, list, wide)) {
      b.cost = Infinity;
      done.forEach((a) => relax(a, [b]));
      if (b.cost > shut) open = open.filter((o) => o !== b);
      continue;
    }
    open = open.filter((o) => o !== b);
    done.push(b);
    list.push(b.link);
    relax(b);
  }
  return list;
}

/* ---------- caminos ---------- */

/** El lugar más despejado de una meseta: `[x, z, distancia al borde]`. */
const heart = (m) => (m.heart ??= roomiest(m));
const roomiest = (m) => {
  const xs = m.lid.map((p) => p[0]), zs = m.lid.map((p) => p[1]);
  let best = [m.x, m.z, 0];
  for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) {
    const x = lerp(min(...xs), max(...xs), i / 16), z = lerp(min(...zs), max(...zs), j / 16);
    if (!m.inside(x, z)) continue;
    const d = room(m, x, z);
    if (d > best[2]) best = [x, z, d];
  }
  return best;
};
const room = (m, x, z) => {
  if (!m.inside(x, z)) return -1;
  let d = Infinity;
  for (let i = 0; i < m.lid.length; i++) d = min(d, toSegment(x, z, m.lid[i], m.lid[(i + 1) % m.lid.length]));
  return d;
};
/** Lo más cerca del borde que pasa un tramo recto. */
const tight = (m, a, b, floor = 0) => {
  const n = Math.ceil(hypot(a[0] - b[0], a[1] - b[1]) / 0.35) + 1;
  let d = Infinity;
  for (let i = 0; i <= n && d > floor; i++) d = min(d, room(m, lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)));
  return d;
};
/** De a hasta b sin salirse: derecho si se puede, o doblando en un punto. */
const across = (m, a, b) => {
  const need = 0.5, direct = tight(m, a, b);
  if (direct >= need) return [a, b];
  let best = [direct * 4 - hypot(a[0] - b[0], a[1] - b[1]), null, direct];
  const [hx, hz, hr] = heart(m);
  for (let i = 0; i < 40; i++) {
    const t = (i % 10) / 10 * TAU, d = Math.floor(i / 10) * hr * 0.6, v = [hx + cos(t) * d, hz + sin(t) * d];
    const half = tight(m, a, v, 0.2), c = half > 0.2 ? min(half, tight(m, v, b, 0.2)) : 0, score = min(c, need) * 40 - hypot(a[0] - v[0], a[1] - v[1]) - hypot(v[0] - b[0], v[1] - b[1]);
    if (c > 0.2 && (score > best[0] || best[2] <= 0.2)) best = [score, v, c];
  }
  return best[2] <= 0.2 ? null : best[1] ? [a, best[1], b] : [a, b];
};
/** Redondea las esquinas de una línea. */
const soften = (line, times = 2) => {
  for (let k = 0; k < times; k++) line = line.flatMap((p, i) => (i === 0 || i === line.length - 1 ? [p] : [line[i - 1], line[i + 1]].map((o) => p.map((v, q) => lerp(v, o[q], 0.25)))));
  return line;
};
const flat = ([x, , z]) => [x, z];

/**
 * El recorrido cerrado de una cuadrilla: de la orilla hasta `last` y vuelta,
 * dando la vuelta en redondo en las dos puntas. `null` si en algún lado no cabe.
 */
export function circuit(shore, last) {
  const LEAD = 1.0, steps = [];
  if (heart(last)[2] < 1.35) return null;
  for (let m = last; m !== shore; m = m.from) steps.unshift(m);
  const y = (m) => (p) => [p[0], m.top(p[0], p[1]), p[1]];
  /** El puente que lleva a m, en el sentido de ida, con las puntas a la altura de sus tablas. */
  const deck = (m) => [m.link.a, m.link.b].map(([a, b, c]) => [a, b + THICK, c]);
  const off = (p, [ux, uz], d) => [p[0] + ux * d, p[2] + uz * d];
  /** Una vuelta en redondo alrededor de c, entrando y saliendo por `from`. */
  const around = (from, [cx, cz, r]) => {
    const a0 = atan2(from[1] - cz, from[0] - cx), n = 14;
    return Array.from({ length: n + 1 }, (_, i) => {
      const a = a0 + 0.75 + (i / n) * (TAU - 1.5);
      return [cx + cos(a) * r, cz + sin(a) * r];
    });
  };
  const out = [];
  for (let i = 0; i < steps.length; i++) {
    const m = steps[i], { a, b, u } = m.link, from = m.from;
    if (i === 0) {
      const c = shore.hub(...off(a, u, -2.9));
      if (!c) return null;
      const lead = off(a, u, -LEAD), loop = around(lead, [...c, 1.2]);
      out.push({ turn: soften([off(a, u, -0.16), lead, ...loop, lead, off(a, u, -0.16)]).map(y(from)) });
    }
    out.push({ line: deck(m) });
    if (i === steps.length - 1) {
      const [hx, hz, hr] = heart(m), lead = off(b, u, LEAD);
      const way = across(m, lead, [hx, hz]);
      if (!way) return null;
      const r = min(1.4, hr - 0.55), loop = around(way.at(-2), [hx, hz, r]);
      out.push({ turn: soften([off(b, u, 0.16), ...way.slice(0, -1), ...loop, ...way.slice(0, -1).reverse(), off(b, u, 0.16)]).map(y(m)) });
    } else {
      const next = steps[i + 1].link, way = across(m, off(b, u, LEAD), off(next.a, next.u, -LEAD));
      if (!way) return null;
      out.push({ line: soften([off(b, u, 0.16), ...way, off(next.a, next.u, -0.16)]).map(y(m)) });
    }
  }
  // ida, vuelta adentro, el mismo camino al revés; la primera vuelta es la de la orilla
  const go = out.slice(1, -1), path = [...out[0].turn, ...go.flatMap((o) => o.line), ...out.at(-1).turn, ...go.reverse().flatMap((o) => [...o.line].reverse())];
  const clean = path.filter((p, i) => i === 0 || hypot(p[0] - path[i - 1][0], p[2] - path[i - 1][2]) > 0.02);
  clean.push(clean[0]);
  return clean;
}

/** Quien camina por un recorrido: los de adelante y los de atrás van sobre la línea, como los vagones de un tren. */
export function walker(path, { half = 0.8, speed = 1.7, start = 0 } = {}) {
  const cum = [0];
  for (let k = 1; k < path.length; k++) cum.push(cum[k - 1] + hypot(path[k][0] - path[k - 1][0], path[k][2] - path[k - 1][2]));
  const L = cum.at(-1);
  const at = (d) => {
    d = ((d % L) + L) % L;
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      cum[mid] <= d ? (lo = mid) : (hi = mid);
    }
    const t = (d - cum[lo]) / (cum[hi] - cum[lo] || 1);
    return [0, 1, 2].map((q) => lerp(path[lo][q], path[hi][q], t));
  };
  let d = start * L;
  return {
    length: L,
    /** Avanza y acomoda el grupo sobre el suelo. */
    step(group, dt) {
      d += dt * speed;
      const a = at(d - half), b = at(d + half);
      group.rotation.order = 'YZX';
      group.rotation.y = -atan2(b[2] - a[2], b[0] - a[0]);
      group.rotation.z = atan2(b[1] - a[1], half * 2);
      group.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + abs(sin(d * 5)) * 0.025, (a[2] + b[2]) / 2);
    },
  };
}
