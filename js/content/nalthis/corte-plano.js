/**
 * La planta de la Corte de los Dioses, compartida por el plano
 * (corte-dioses.js) y el modelo 3D (3d/corte-dioses.js): una meseta ovalada
 * con la muralla en el borde, la entrada al oeste, el anfiteatro, un palacio
 * por cada Retornado alrededor del césped y, al este, el del Rey-Dios. La
 * bahía queda al nordeste, como en el mapa de T'Telir. El libro cuenta qué hay;
 * la distribución es una interpretación propia.
 *
 * Unidades del modelo 3D, con el centro de la meseta en el origen; x crece
 * hacia el este y z hacia el sur. `toPlan` las pasa al plano (1000 × 640).
 */
export const RX = 64, RZ = 44; // la muralla
export const PH = 13; // alto de la meseta
export const ARENA = { x: -17, z: 0, r: 10.5 };
export const KING = { x: 37, z: 0, w: 28, d: 27 };
export const GATE = { x: -RX, z: 0, w: 7, run: 32 };
export const RING = { rx: 41, rz: 22.5 }; // el paseo que une los palacios
export const FOUNTAINS = [[2, -12.5], [2, 12.5]];
export const GALLERIES = [[-57, -10.6], [-57, 10.6]]; // de norte a sur, mirando al césped
export const STATUES = [-55, -50.5, -46, -41.5, -37].flatMap((x) => [[x, -4.4], [x, 4.4]]);

export const toPlan = (x, z) => [500 + x * 6.3, 326 + z * 6.3];

/* Un color por Retornado: [color, claro, oscuro]. */
export const GODS = [
  ['#c8322f', '#e8705c', '#8c1f22'], ['#2f62bd', '#7ba4e0', '#1d3f82'], ['#e3a52c', '#f5cf74', '#a8741a'], ['#2c8f55', '#79c08d', '#1b5f3a'],
  ['#8644ae', '#b98ad4', '#592b78'], ['#efe6d2', '#fff8e8', '#c9b78f'], ['#dd6a26', '#f3a066', '#9c4415'], ['#1f9aa3', '#77cdd0', '#136a72'],
  ['#d9608f', '#f2a5c0', '#9c3a62'], ['#7fae3a', '#b9d67e', '#587c25'], ['#4b4fb8', '#8f93e0', '#30337f'], ['#b23a7c', '#dd84b3', '#7a2354'],
  ['#58a4d6', '#a5d2ee', '#33739c'], ['#c79a5a', '#e7c791', '#8c6636'],
];
const TYPES = ['torre', 'terrazas', 'cupula', 'gemelas', 'patio', 'cupula', 'pabellon', 'patio', 'terrazas', 'torre', 'cupula', 'pabellon', 'gemelas', 'torre'];

/** Los palacios: siete de cada lado, a igual distancia uno de otro, mirando al césped. */
export const PALACES = (() => {
  const rx = 52.5, rz = 32.5, from = 0.74, to = Math.PI - 0.5, fine = [];
  let len = 0;
  for (let i = 0; i <= 400; i++) {
    const a = from + ((to - from) * i) / 400;
    if (i) len += Math.hypot(rx * (Math.cos(a) - Math.cos(fine[i - 1].a)), rz * (Math.sin(a) - Math.sin(fine[i - 1].a)));
    fine.push({ a, len });
  }
  return [-1, 1].flatMap((side, s) => Array.from({ length: 7 }, (_, i) => {
    const { a } = fine.find((f) => f.len >= (len * (i + 0.02)) / 6.04) ?? fine.at(-1);
    const x = Math.cos(a) * rx, z = Math.sin(a) * rz * side, nx = Math.cos(a) / rx, nz = (Math.sin(a) * side) / rz;
    const k = s * 7 + i;
    return { x, z, ry: Math.atan2(-nx, -nz), god: k, type: TYPES[k], s: 0.94 + ((k * 5) % 4) * 0.03 };
  }));
})();

/** La costa de la bahía, de norte a sur. */
export const SHORE = [[180, -363], [155, -321], [71, -268], [37, -238], [7, -206], [-12, -172], [-16, -128], [-13, -103], [-2, -80], [21, -64], [54, -56], [88, -34], [114, 4], [139, 44], [162, 79], [252, 118]];
