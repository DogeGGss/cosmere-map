/**
 * La roca de Kholinar: las cuchillas de viento, la meseta del palacio y los
 * peñascos. Las cuchillas son formaciones naturales, así que no hay dos
 * iguales: cada una sale de una de las FORMAS, con sus propias medidas, su
 * tono y sus capas inclinadas para otro lado.
 */
import { LITE } from '../../../views/scene3d.js';
import { rng, makeNoise3 } from '../../../art/random.js';
import { towerRock } from './urithiru-roca.js';

/** Las capas de las cuchillas: rojas, blancas y naranjas. */
const BEDS = [[172, 106, 86], [212, 160, 122], [234, 222, 202], [190, 122, 94], [222, 184, 144], [156, 96, 82], [240, 232, 216], [206, 146, 108], [230, 208, 180], [178, 112, 90], [226, 194, 160]];
const PLATEAU = [[176, 146, 110], [196, 168, 130], [158, 124, 94], [208, 186, 152], [184, 140, 104], [168, 138, 106]];

/** `unit`: cuánto mide en esta escena una unidad del palacio. `mist`: color de la niebla. */
export function khRocks(THREE, unit, mist) {
  return {
    vetas: towerRock(THREE, 'kh-hoja', { dark: '#8a5c48', light: '#ecd0ac', tones: BEDS, bands: 0.74, layer: 40 * unit, scale: 0.34 * unit, relief: 0.8, mist, beds: true, warp: 7 * unit, reach: 1.1 * unit }),
    roca: towerRock(THREE, 'kh-meseta', { dark: '#7f6549', light: '#dcc198', tones: PLATEAU, bands: 0.5, layer: 15 * unit, scale: 0.3 * unit, relief: 0.95, mist, warp: 7 * unit, reach: 1.1 * unit }),
  };
}

/**
 * Las formas. `peaks`: las puntas, `[dónde, alto, largo de la subida, largo de la
 * caída, curva de la subida]`; `lean`: cuánto se vuelca hacia adelante; `ridge`:
 * filo de arriba, de 1 (afilado) a 0.2 (chato); `thick`: grosor; `steps`: en
 * cuántos escalones sube; `flat`: hasta dónde la cortó el viento.
 */
const SHAPES = {
  aleta: { peaks: [[0.7, 1, 0.72, 0.34, 1.35]], lean: 0.27, ridge: 0.75, thick: 1, steps: 6 },
  vela: { peaks: [[0.56, 1.22, 0.5, 0.36, 2.1]], lean: 0.34, ridge: 0.95, thick: 0.72, steps: 0 },
  lomo: { peaks: [[0.62, 0.62, 0.66, 0.42, 0.62], [0.3, 0.5, 0.32, 0.4, 0.6]], lean: 0.1, ridge: 0.26, thick: 0.86, steps: 3 },
  sierra: { peaks: [[0.78, 0.94, 0.3, 0.24, 1.2], [0.5, 0.68, 0.28, 0.26, 1.3], [0.26, 0.42, 0.26, 0.24, 1.2]], lean: 0.2, ridge: 0.72, thick: 0.92, steps: 3 },
  rota: { peaks: [[0.66, 1.05, 0.66, 0.36, 1.05]], lean: 0.17, ridge: 0.32, thick: 0.9, steps: 5, flat: 0.6 },
  gemela: { peaks: [[0.76, 1.04, 0.42, 0.26, 1.5], [0.36, 0.76, 0.36, 0.22, 1.4]], lean: 0.29, ridge: 0.85, thick: 0.86, steps: 4 },
};
export const SHAPE_NAMES = Object.keys(SHAPES);

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Una cuchilla de viento de largo `L`, alto `H` y grosor `T`, a lo largo de x y
 * con la punta hacia +x. Devuelve la geometría; en `userData.perches` quedan los
 * lugares chatos de arriba `[x, y, z]`, donde entra una casa.
 */
export function windblade(THREE, L, H, T, seed, shape = 'aleta') {
  const f = SHAPES[shape], r = rng(seed), n = makeNoise3(seed);
  const ph = r() * 40, k = (v, by = 0.16) => v * (1 + (r() - 0.5) * 2 * by);
  const peaks = f.peaks.map(([at, h, back, front, pow]) => [at + (r() - 0.5) * 0.08, k(h, 0.1), k(back, 0.1), k(front), k(pow, 0.2)]);
  const lean = k(f.lean, 0.3), bend = (r() - 0.5) * 0.12, thick = (T / 2) * k(f.thick, 0.12);
  const layer = 7.4 * (L / 10), dip = (r() < 0.6 ? 1 : -1) * (0.12 + r() * 0.42), fold = 0.02 + r() * 0.05, tone = Math.floor(r() * 5);
  const U = LITE ? 40 : 76, W = LITE ? 9 : 17;

  const height = (u) => {
    let top = 0.1 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), 0.6);
    for (const [at, h, back, front, pow] of peaks) {
      const t = u <= at ? (u - at + back) / back : 1 - (u - at) / front;
      if (t <= 0) continue;
      let v = Math.pow(Math.min(1, t), u <= at ? pow : 1.7);
      // la subida va a saltos, como roca partida por las juntas
      if (f.steps && u <= at) {
        const q = v * f.steps + n(u * 5, ph, 1) * 0.8, i = Math.floor(q);
        v = v * 0.45 + ((i + smooth(0.62, 1, q - i)) / f.steps - 0.4 / f.steps) * 0.55;
      }
      top = Math.max(top, v * h);
    }
    if (f.flat && top > f.flat) top = f.flat + (top - f.flat) * 0.12 + (n(u * 15, ph, 7) - 0.5) * 0.1;
    return Math.max(0.012, top + (n(u * 22, ph, 0) - 0.5) * 0.07 * Math.min(1, top * 4));
  };
  // en las capas duras la pared asoma; en las blandas se la comió el viento
  const hard = Array.from({ length: 64 }, (_, i) => (i % 2 ? 0.5 + r() * 0.5 : r() * 0.45));
  const ledge = (v) => {
    const q = v * 13, i = Math.floor(q), a = hard[((i % 64) + 64) % 64], b = hard[(((i + 1) % 64) + 64) % 64];
    return a + (b - a) * smooth(0.7, 1, q - i) - 0.5;
  };
  const bed = (x, y, z) => (y * Math.cos(dip) - x * Math.sin(dip) + z * 0.18) / layer + Math.sin((x / L) * 5 + ph) * fold;

  const pos = [], uv = [], idx = [], across = W * 2;
  for (let i = 0; i <= U; i++) {
    const u = i / U, h = height(u), ends = Math.pow(Math.sin(Math.PI * Math.min(0.996, Math.max(0.004, u))), 0.55);
    for (let j = 0; j <= across; j++) {
      const s = j <= W ? 1 : -1, d = Math.abs(j - W) / W; // 0 en el filo, 1 al pie
      const t = 1 - d * d, y = h * t;
      let half = Math.pow(1 - t, f.ridge * 0.5 + 0.04) * (1 - 0.52 * Math.pow(Math.min(1, y), 1.15)) * (0.62 + 0.38 * Math.min(1, h * 1.6));
      half += 0.24 * Math.exp(-(y * H) / (T * 0.2)) * d; // el pie se abre
      half *= thick * ends;
      const x = (u - 0.5 + lean * Math.pow(y, 1.5)) * L, Y = y * H;
      const rough = d ? Math.min(1, d * 2.2) * ends : 0;
      half += rough * T * (ledge(bed(x, Y, s * half)) * 0.13 + (n(u * 7 + ph, y * 2.6, s * 3) - 0.5) * 0.22 + (n(u * 24 + ph, y * 7, s * 5) - 0.5) * 0.1);
      const z = s * Math.max(0, half) + (Math.pow(u - 0.5, 2) * 4 - 0.4) * bend * L;
      pos.push(x, Y, z);
      // el tono va escondido en la u: de a diez, uno por cuchilla (lo lee towerRock)
      uv.push(tone * 10 + x / (layer * 3) + (ph % 1), bed(x, Y, z) + ph);
    }
  }
  for (let i = 0; i < U; i++) for (let j = 0; j < across; j++) {
    const a = i * (across + 1) + j, b = a + across + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const at = (i, j, c) => pos[(i * (across + 1) + j) * 3 + c], perches = geo.userData.perches = [];
  const step = (U / L) * 0.42; // media casa, en columnas de la malla
  for (let i = Math.ceil(U * 0.14); i < U * 0.86; i++) {
    const a = Math.floor(i - step), b = Math.ceil(i + step), tops = [];
    let wide = 9;
    for (let c = a; c <= b; c++) {
      tops.push(at(c, W, 1));
      // qué tan ancho es arriba: hasta dónde llega la roca un poco más abajo del filo
      for (const s of [1, -1]) {
        let j = W;
        while (j > 0 && j < across && at(c, W, 1) - at(c, j, 1) < 0.16) j += s;
        wide = Math.min(wide, Math.abs(at(c, j, 2) - at(c, W, 2)));
      }
    }
    const low = Math.min(...tops);
    if (Math.max(...tops) - low < 0.22 && wide > 0.3 && low > H * 0.2) {
      perches.push([at(i, W, 0), low - 0.12, at(i, W, 2)]);
      i += Math.ceil(step * 2.6);
    }
  }
  return geo;
}

/** Las paredes de la meseta del palacio: capas que asoman, contrafuertes y derrumbes al pie. `pts`: el borde de arriba. */
export function plateauWall(THREE, pts, PH) {
  const n = makeNoise3('pal-meseta-pared'), r = rng('pal-meseta-capas');
  const rows = LITE ? 9 : 18, hard = Array.from({ length: 9 }, (_, i) => (i % 2 ? 0.55 + r() * 0.45 : r() * 0.4));
  const pos = [], idx = [], N = pts.length;
  for (let j = 0; j <= rows; j++) {
    const v = j / rows, y = v * (PH + 0.5) - 0.5;
    pts.forEach(([x, z]) => {
      const d = Math.hypot(x, z) || 1, q = Math.max(0, v * 8 + (n(x / 9 + 20, 3, z / 9 + 20) - 0.5) * 1.6), i = Math.min(7, Math.floor(q));
      const shelf = hard[i] + (hard[i + 1] - hard[i]) * smooth(0.65, 1, q - i);
      const butt = Math.pow(n(x / 5.5 + 40, v * 0.7, z / 5.5 + 40), 1.4) * 5.4, fine = (n(x / 1.7 + 9, v * 5, z / 1.7 + 9) - 0.5) * 1;
      // arriba se junta justo con el borde de la cima
      const out = (Math.pow(1 - v, 1.5) * 3 + butt * (1 - v * 0.55) + shelf * 0.95 + fine) * smooth(1, 0.88, v);
      pos.push(x + (x / d) * out, y, z + (z / d) * out);
    });
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) {
    const a = j * N + i, b = j * N + ((i + 1) % N), c = a + N, e = b + N;
    idx.push(a, c, b, b, c, e);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
