/**
 * Para esculpir figuras: la forma se describe con una función que dice a qué
 * distancia está cada punto de la superficie (negativa adentro) y `sculpt` la
 * convierte en malla. Las partes se funden entre sí (`smin`), así salen
 * músculos, pliegues y rostros sin costuras.
 */

/** Une dos formas fundiéndolas en un ancho `k`. */
export const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
/** Resta o recorta, también con el borde blando. */
export const smax = (a, b, k) => -smin(-a, -b, k);
export const ball = (x, y, z, r) => Math.sqrt(x * x + y * y + z * z) - r;
/** Elipsoide de radios a, b, c. */
export const egg = (x, y, z, a, b, c) => {
  const k0 = Math.sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2), k1 = Math.sqrt((x / (a * a)) ** 2 + (y / (b * b)) ** 2 + (z / (c * c)) ** 2);
  return k1 < 1e-6 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
};
/** Un miembro: de A (radio ra) a B (radio rb). */
export const limb = (x, y, z, ax, ay, az, bx, by, bz, ra, rb = ra) => {
  const ux = bx - ax, uy = by - ay, uz = bz - az, px = x - ax, py = y - ay, pz = z - az;
  const h = Math.max(0, Math.min(1, (px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz)));
  const qx = px - ux * h, qy = py - uy * h, qz = pz - uz * h;
  return Math.sqrt(qx * qx + qy * qy + qz * qz) - (ra + (rb - ra) * h);
};

/**
 * La malla de `f` dentro de la caja lo–hi, con detalle `cell`. En `uv.x` queda
 * cuánto se hunde cada punto (0 en los pliegues, 1 en lo que sobresale), para
 * que el material oscurezca los huecos; en `uv.y`, una mancha suave.
 */
export function sculpt(THREE, f, lo, hi, cell) {
  const [nx, ny, nz] = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1);
  const at = (i, j, k) => i + nx * (j + ny * k), val = new Float32Array(nx * ny * nz), B = 4;
  // primero por bloques: sólo se calculan los que tocan la superficie
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(lo[0] + (i + 1.5) * cell, lo[1] + (j + 1.5) * cell, lo[2] + (k + 1.5) * cell), skip = Math.abs(c) > cell * 5.2;
    for (let c2 = k; c2 < Math.min(nz, k + B); c2++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) {
      val[at(a, b, c2)] = skip ? c : f(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c2 * cell);
    }
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], uv = [], idx = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8), h = cell * 0.5;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let q = 0; q < 8; q++) if ((v[q] = val[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]) < 0) mask |= 1 << q;
    if (!mask || mask === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) {
      const t = v[a] / (v[a] - v[b]);
      x += (a & 1) + ((b & 1) - (a & 1)) * t;
      y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
      z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
      n++;
    }
    x = lo[0] + (i + x / n) * cell;
    y = lo[1] + (j + y / n) * cell;
    z = lo[2] + (k + z / n) * cell;
    let gx = f(x + h, y, z) - f(x - h, y, z), gy = f(x, y + h, z) - f(x, y - h, z), gz = f(x, y, z + h) - f(x, y, z - h);
    const g = Math.hypot(gx, gy, gz) || 1;
    gx /= g;
    gy /= g;
    gz /= g;
    id[at(i, j, k)] = pos.length / 3;
    pos.push(x, y, z);
    nor.push(gx, gy, gz);
    const near = f(x + gx * cell * 2.5, y + gy * cell * 2.5, z + gz * cell * 2.5) / (cell * 2.5), wide = f(x + gx * 0.5, y + gy * 0.5, z + gz * 0.5) / 0.5;
    uv.push(Math.max(0.02, Math.min(0.98, near * 0.55 + wide * 0.45)), Math.max(0.02, Math.min(0.98, 0.5 + Math.sin(x * 2.3 + y * 1.1) * 0.2 + Math.sin(y * 3.1 - z * 2.7) * 0.18 + gy * 0.14)));
  }
  const S = [1, nx, nx * ny];
  const face = (a, b, c) => {
    const [A, B2, C] = [a * 3, b * 3, c * 3], ux = pos[B2] - pos[A], uy = pos[B2 + 1] - pos[A + 1], uz = pos[B2 + 2] - pos[A + 2], wx = pos[C] - pos[A], wy = pos[C + 1] - pos[A + 1], wz = pos[C + 2] - pos[A + 2];
    const s = (uy * wz - uz * wy) * nor[A] + (uz * wx - ux * wz) * nor[A + 1] + (ux * wy - uy * wx) * nor[A + 2];
    s < 0 ? idx.push(a, c, b) : idx.push(a, b, c);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = at(i, j, k);
    for (let ax = 0; ax < 3; ax++) if (val[o] < 0 !== val[o + S[ax]] < 0) {
      const p = S[(ax + 1) % 3], q = S[(ax + 2) % 3], [a, b, c, d] = [id[o], id[o - p], id[o - p - q], id[o - q]];
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      face(a, b, c);
      face(a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}
