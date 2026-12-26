/**
 * La orilla de los canales y del río de Elendel: escaleras al agua, barandas,
 * bolardos, botes amarrados y lo que hay en las costaneras y veredas (puestos,
 * mesas de café, carretillas, carga). Las piezas miden en metros y su frente
 * mira a +z. Todo se junta en `detail`, una malla por material, que sólo se
 * dibuja de cerca.
 */
import { LITE } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';

const TAU = Math.PI * 2;

function pieces(THREE, { Pieza, mats, lam }) {
  mats.lona = lam({ color: '#e9dfc6', side: THREE.DoubleSide });
  mats.lonaroja = lam({ color: '#b5463a', side: THREE.DoubleSide });
  mats.lonaverde = lam({ color: '#4f8468', side: THREE.DoubleSide });
  const N = LITE ? 5 : 7, CLOTHS = ['lonaroja', 'lonaverde', 'lona'];
  const barrel = (p, x, z, y = 0, s = 1) => p.lathe('tronco', [[0.27, 0], [0.36, 0.45], [0.27, 0.9], [0, 0.9]].map(([a, b]) => [a * s, b * s]), x, y, z, N).lathe('hierro', [[0.345 * s, 0.24 * s], [0.355 * s, 0.32 * s]], x, y, z, N).lathe('hierro', [[0.355 * s, 0.58 * s], [0.345 * s, 0.66 * s]], x, y, z, N);
  const crate = (p, x, z, y, s, ry) => p.box('madera', s, s * 0.86, s, x, y, z, ry).box('tronco', s * 1.08, s * 0.13, s * 1.08, x, y, z, ry).box('tronco', s * 1.08, s * 0.13, s * 1.08, x, y + s * 0.75, z, ry);
  const fruit = (p, mat, x, y, z) => { for (let i = 0; i < 4; i++) p.add(mat, new THREE.IcosahedronGeometry(0.17, 0).translate(x + (i % 2 - 0.5) * 0.3, y, z + (i > 1 ? 0.13 : -0.13))); };
  return {
    /** Escalera pegada al muro: baja hacia +x; el agua está del lado de +z. */
    steps() {
      const p = new Pieza().box('muelle', 1.1, 2.4, 1.1, -2.3, -2.1, 0.5);
      for (let i = 0; i < 7; i++) p.box('muelle', 0.55, 2.4 - i * 0.25, 1.1, -1.5 + i * 0.5, -2.35, 0.5);
      return p.box('madera', 1.7, 0.14, 1.25, 2.6, -1.0, 0.55).box('tronco', 0.18, 1.5, 0.18, 3.3, -1.6, 1.1).box('tronco', 0.18, 1.5, 0.18, 1.9, -1.6, 1.1);
    },
    bollard: () => new Pieza().lathe('hierro', [[0.24, 0], [0.17, 0.12], [0.15, 0.5], [0.25, 0.58], [0.22, 0.72], [0, 0.76]], 0, 0, 0, 7),
    /** Bote de remos: proa a +x, con los remos adentro. */
    rowboat(paint = 'crema') {
      const p = new Pieza(), plan = (k, l) => [[1.9 * l, 0], [1, 0.52 * k], [-1.3, 0.5 * k], [-1.7 * l, 0.3 * k], [-1.7 * l, -0.3 * k], [-1.3, -0.5 * k], [1, -0.52 * k]];
      p.loft(paint, plan(0.6, 0.85), -0.15, plan(1, 1), 0.42, 0, 0, { cap: false });
      p.loft('madera', plan(0.55, 0.8), 0.02, plan(0.62, 0.84), 0.08);
      for (const x of [-1, -0.1, 0.8]) p.box('madera', 0.24, 0.06, 0.92, x, 0.3);
      for (const z of [-0.22, 0.22]) p.beam('tronco', [-1.3, 0.42, z], [1.2, 0.42, z * 0.5], 0.035);
      return p;
    },
    /** Puesto de feria, con toldo a dos aguas y cajones de fruta. */
    stall(i = 0) {
      const p = new Pieza().box('madera', 2.4, 0.85, 1.1), cloth = CLOTHS[i % 3];
      for (const x of [-1.2, 1.2]) for (const z of [-0.75, 0.75]) p.box('tronco', 0.09, 2.2, 0.09, x, 0, z);
      p.along(cloth, [[0.95, 0], [0, 0.55], [-0.95, 0], [-0.95, -0.28], [-0.91, 0.02], [0, 0.6], [0.91, 0.02], [0.95, -0.28]], -1.4, 1.4, 0, 2.2);
      ['dorado', 'verdura', 'rojo'].forEach((m, k) => {
        p.box('tronco', 0.7, 0.14, 0.8, (k - 1) * 0.78, 0.85);
        fruit(p, m, (k - 1) * 0.78, 1.04, 0);
      });
      return crate(p, 1.75, 0.3, 0, 0.6, 0.3);
    },
    /** Quiosco de diarios: hexagonal, con cúpula. */
    kiosk() {
      const p = new Pieza().lathe('verdura', [[1.15, 0], [1.15, 0.9], [1.02, 0.9], [1.02, 2.3]], 0, 0, 0, 6).lathe('dorado', [[1.4, 2.3], [1.4, 2.5]], 0, 0, 0, 6);
      p.lathe('cobre', [[1.5, 2.45], [1.25, 2.8], [0.6, 3.25], [0.2, 3.5], [0, 4]], 0, 0, 0, 6);
      p.box('luz', 1, 0.95, 0.1, 0, 1.15, 0.86).box('madera', 1.3, 0.1, 0.5, 0, 0.98, 1.1);
      for (const x of [-0.4, 0, 0.4]) p.box('crema', 0.3, 0.05, 0.36, x, 1.08, 1.1);
      return p;
    },
    /** Dos mesas de café con sombrilla. */
    cafe(i = 0) {
      const p = new Pieza();
      for (const [x, z] of [[-1.25, 0], [1.25, 0.25]]) {
        p.lathe('crema', [[0.44, 0.72], [0.44, 0.77], [0, 0.77]], x, 0, z, N).beam('hierro', [x, 0, z], [x, 2.35, z], 0.035);
        p.lathe(CLOTHS[(i + (x > 0 ? 1 : 0)) % 3], [[1.15, 1.95], [1.1, 2.08], [0, 2.5]], x, 0, z, 8);
        for (const a of [0.4, 2.5, 4.4]) {
          const c = x + Math.cos(a) * 0.72, d = z + Math.sin(a) * 0.72;
          p.box('madera', 0.36, 0.06, 0.36, c, 0.44, d, -a).box('madera', 0.05, 0.5, 0.36, c + Math.cos(a) * 0.17, 0.46, d + Math.sin(a) * 0.17, -a).beam('hierro', [c, 0, d], [c, 0.45, d], 0.05);
        }
      }
      return p;
    },
    /** Carretilla de flores. */
    cart() {
      const p = new Pieza().box('madera', 1.7, 0.4, 0.95, 0, 0.6);
      for (const z of [-0.55, 0.55]) p.add('tronco', new THREE.TorusGeometry(0.4, 0.05, 4, 10).translate(0.3, 0.42, z)).beam('tronco', [-0.5, 0.75, z * 0.75], [-1.7, 0.95, z * 0.75], 0.035).box('tronco', 0.07, 0.6, 0.07, -0.7, 0, z * 0.75);
      const r = rng('flores-carro'), TONES = ['rojo', 'dorado', 'crema', 'lonaroja'];
      for (let i = 0; i < 14; i++) p.add(i % 3 ? TONES[i % 4] : 'verdura', new THREE.IcosahedronGeometry(0.17 + r() * 0.06, 0).translate((r() - 0.5) * 1.5, 1.05 + r() * 0.2, (r() - 0.5) * 0.8));
      return p;
    },
    /** Carga: cajones y barriles apilados. */
    cargo(i = 0) {
      const p = new Pieza();
      if (i % 2) {
        for (const [x, z, y, s] of [[-0.9, 0, 0, 1], [0.2, 0.1, 0, 0.9], [-0.4, 0.05, 0.86, 0.8]]) crate(p, x, z, y, s, x * 0.3);
        return barrel(p, 1.15, 0.1);
      }
      for (const x of [-0.8, 0, 0.8]) barrel(p, x, 0, 0, 1.05);
      barrel(p, -0.4, 0, 0.95);
      return crate(p, 1.6, 0.1, 0, 0.75, 0.4);
    },
    /** Buzón y columna de afiches. */
    column: () => new Pieza().lathe('verdura', [[0.62, 0], [0.62, 0.35], [0.52, 0.4], [0.52, 2.5], [0.68, 2.55], [0.68, 2.75], [0.2, 3.2], [0, 3.6]], 0, 0, 0, N).lathe('lona', [[0.55, 0.7], [0.55, 2.2]], 0, 0, 0, N).box('rojo', 0.42, 0.8, 0.06, 0, 1.1, 0.52),
    postbox: () => new Pieza().lathe('rojo', [[0.3, 0], [0.3, 0.14], [0.24, 0.18], [0.24, 1.3], [0.32, 1.34], [0.3, 1.5], [0, 1.62]], 0, 0, 0, N).box('goma', 0.26, 0.05, 0.05, 0, 1.14, 0.23),
    /** Tilo en su cantero redondo: sólo el cantero. */
    planter: () => new Pieza().lathe('piedra', [[0.62, 0], [0.62, 0.22], [0.48, 0.22], [0.48, 0.1]], 0, 0, 0, 10).lathe('tronco', [[0.48, 0.12], [0, 0.16]], 0, 0, 0, 10),
    /** Jardín de una casa: césped cercado de ligustro, sendero y canteros. */
    garden(w, d) {
      const p = new Pieza().box('pasto', w - 0.12, 0.12, d - 0.12).box('losa', 1.1, 0.18, d - 0.06).box('losa', w * 0.6, 0.15, 1);
      for (const k of [-1, 1]) {
        p.box('ligustro', w * 0.5 - 0.9, 0.95, 0.6, k * (w * 0.25 + 0.4), 0, d / 2 - 0.3).box('ligustro', w * 0.5 - 0.9, 0.95, 0.6, k * (w * 0.25 + 0.4), 0, -d / 2 + 0.3).box('ligustro', 0.6, 0.95, d, k * (w / 2 - 0.3));
        for (const j of [-1, 1]) p.add('ligustro', new THREE.IcosahedronGeometry(0.62, 0).translate(k * 1.35, 0.6, j * (d / 2 - 1.4)));
      }
      return p;
    },
  };
}

/**
 * Arma la orilla. `lines`: las orillas, `{ at(s, c) → [x, z, ry], half, from, to, cuts, zone }`,
 * con `s` a lo largo y `c` de costado desde el eje; `cuts`: `[s, medio ancho]`, lo que no se puede ocupar.
 * Devuelve lo que va en `detail` y dónde poner faroles, árboles, bancos y paseantes.
 */
export function waterfront(THREE, G, { lines, clear, avenues, bridges, C, WATER }) {
  const { Pieza, mats } = G, r = rng('la-orilla');
  mats.verdura = G.lam({ color: '#3f6650' });
  mats.ligustro = G.lam({ color: '#5d7f41' });
  mats.muelle = G.lam({ color: '#aba698', map: mats.piedra.map });
  const K = pieces(THREE, G), detail = new Pieza(), models = {};
  const put = (kind, x, z, ry, y = 0, i = 0, s = C) => {
    const m = (models[`${kind}${i}`] ??= kind === 'rowboat' ? K.rowboat(['crema', 'rojo', 'verdura'][i % 3]) : K[kind](i)).merged();
    detail.use(m, x, y, z, ry, s);
  };
  const lamps = [], trees = [], benches = [], walks = [], moored = [];
  const POOR = ['cargo', 'cargo', 'cart', 'bench'], RICH = ['cafe', 'kiosk', 'cart', 'bench', 'column', 'bench'], PORT = ['cargo', 'cargo', 'cargo', 'stall'], MIX = ['stall', 'cafe', 'bench', 'cart', 'kiosk', 'column', 'cargo'];
  for (const line of lines) {
    const { at, half, from, to, cuts, zone } = line, cut = (s, pad) => cuts.some(([q, w]) => Math.abs(s - q) < w + pad);
    // tramos libres entre puente y puente
    const runs = [];
    for (let s = from, a = null; s <= to + 0.01; s += 0.05) {
      const ok = s < to && !cut(s, 0.04);
      if (ok && a === null) a = s;
      if (!ok && a !== null) {
        if (s - a > 0.7) runs.push([a, s - 0.05]);
        a = null;
      }
    }
    for (const [a, b] of runs) for (const k of [-1, 1]) {
      const face = k > 0 ? Math.PI : 0, on = (s, out) => at(s, k * (half + out)), ok = (s, out, pad = 0.05) => (([x, z]) => clear(x, z, pad))(on(s, out));
      const mid = (a + b) / 2, stair = b - a > 1.5 && ok(mid, 0.1), gap = stair ? 0.42 : 0;
      if (stair) {
        const [x, z, ry] = on(mid, 0);
        put('steps', x, z, ry + face, 0.02);
        for (const o of [-0.36, 0.4]) {
          const [p, q] = on(mid + o, 0.055);
          put('bollard', p, q, 0, 0.055);
        }
        // un bote atado al lado
        const s = mid + k * (LITE ? 0.62 : 0.66), [p, q, rb] = on(s, -0.09);
        if (!cut(s, 0.15)) put('rowboat', p, q, rb + (r() < 0.5 ? Math.PI : 0) + (r() - 0.5) * 0.08, WATER + 0.004, Math.floor(r() * 3));
        if (half > 0.6 && b - a > 3) moored.push(on(mid - 1.35, -0.185));
      }
      // la baranda, de a tramos cortos para seguir la curva
      for (const [u, v] of stair ? [[a, mid - gap], [mid + gap, b]] : [[a, b]]) {
        const n = Math.max(1, Math.round((v - u) / (half > 0.6 ? 0.5 : 1.6)));
        for (let i = 0; i < n; i++) {
          const p = on(u + ((v - u) * i) / n, 0.085), q = on(u + ((v - u) * (i + 1)) / n, 0.085);
          if (!clear(...p, 0) || !clear(...q, 0)) continue;
          const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
          detail.use(new Pieza().panel('reja', len / C, 1.05, 0, 0, 0, 0, [0, 0, Math.max(1, Math.round(len / C / 1.1)), 1]), (p[0] + q[0]) / 2, 0.053, (p[1] + q[1]) / 2, -Math.atan2(q[1] - p[1], q[0] - p[0]), C);
          put('bollard', p[0], p[1], 0, 0.055);
        }
      }
      // paseantes por el medio; faroles al borde; lo demás, contra las casas
      const walk = [];
      for (let s = a + 0.12; s < b - 0.1; s += 0.3) walk.push(on(s, 0.275).slice(0, 2));
      if (walk.length > 3 && walk.every(([x, z]) => clear(x, z, 0.02))) walks.push(walk);
      const kinds = zone(...on(mid, 0.3)), list = kinds === 'pobre' ? POOR : kinds === 'puerto' ? PORT : kinds === 'mixto' ? MIX : RICH;
      for (let s = a + 0.2; s < b - 0.15; s += 0.38) {
        if (!ok(s, 0.45, 0.12) || r() < (LITE ? 0.5 : 0.22)) continue;
        const [x, z, ry] = on(s, 0.45);
        if (r() < 0.34) {
          trees.push({ x, z });
          put('planter', x, z, 0);
          continue;
        }
        const kind = list[Math.floor(r() * list.length)];
        if (kind === 'bench') benches.push({ x, z, ry: ry + face });
        else put(kind, x, z, ry + face, 0, Math.floor(r() * (kind === 'stall' || kind === 'cafe' ? 3 : 2)));
      }
    }
    for (let i = Math.ceil((from - line.beat) / 1.5); line.beat + i * 1.5 < to; i++) {
      const s = line.beat + i * 1.5;
      if (cut(s, 0.06)) continue;
      for (const k of [-1, 1]) {
        const [x, z, ry] = at(s, k * (half + 0.2));
        if (clear(x, z, 0.03)) lamps.push({ x, z, ry });
      }
    }
  }
  // las veredas de las avenidas: buzones, columnas de afiches, algún carro de flores
  for (const { at, from, to } of avenues) for (let s = from; s < to; s += 0.42 * 3) for (const k of [-1, 1]) {
    if (r() < 0.45) continue;
    const [x, z, ry] = at(s + 0.21, k * 0.36);
    if (clear(x, z, 0.02)) put(r() < 0.5 ? 'postbox' : 'column', x, z, ry + (k > 0 ? Math.PI : 0), 0, 0, C * 0.8);
  }
  // las vías pasan sobre el agua entre dos vigas de hierro
  for (const { x, z, ry, len } of bridges) {
    const p = new Pieza(), L = len / C;
    for (const k of [-1, 1]) {
      p.box('hierro', L, 0.25, 0.5, 0, 0.1, k * 2.35).box('hierro', L, 0.22, 0.5, 0, 1.75, k * 2.35);
      const n = Math.max(4, Math.round(L / 2));
      for (let i = 0; i <= n; i++) p.box('hierro', 0.18, 1.6, 0.2, (i / n - 0.5) * L, 0.2, k * 2.35);
      for (let i = 0; i < n; i++) p.beam('hierro', [(i / n - 0.5) * L, i % 2 ? 1.8 : 0.3, k * 2.35], [((i + 1) / n - 0.5) * L, i % 2 ? 0.3 : 1.8, k * 2.35], 0.09);
      for (const e of [-0.5, 0.5]) p.box('claro', 1, 2.4, 1, e * L, 0, k * 2.4);
    }
    detail.absorb(p, x, 0, z, ry, C);
  }
  return { detail, garden: K.garden, stall: (x, z, ry, i) => put('stall', x, z, ry, 0, i), thing: (kind, x, z, ry, y, i) => put(kind, x, z, ry, y, i), planter: (x, z) => put('planter', x, z, 0), lamps, trees, benches, walks, moored };
}
