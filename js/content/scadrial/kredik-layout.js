/**
 * La planta de Kredik Shaw, compartida por el plano (kredik-shaw.js) y el
 * modelo 3D (3d/kredik-shaw.js), así los dos muestran lo mismo.
 *
 * Kredik Shaw, «la colina de las mil agujas», es el palacio del Lord
 * Legislador: una masa negra de salones y torres coronadas por agujas de
 * alturas distintas, sin simetría, sobre una colina al este del río. Adentro
 * están la sala del trono, con grandes vitrales, y el santuario del Lord
 * Legislador: una sala enorme que guarda una choza de piedra.
 *
 * Unidades del modelo 3D, con el centro de la colina en el origen; x crece
 * hacia el este y z hacia el sur. `toPlan` las pasa al plano (1000 × 640).
 */
import { rng } from '../../art/random.js';

export const HILL = { rx: 33, rz: 22 };
export const THRONE = { x0: -8, x1: 10, z0: -4.5, z1: 4.5, h: 10 };
export const SANCTUM = { x: 17, z: 0, w: 7, d: 7, h: 8 };
export const ENTRY = { x: -31, z: 0 };

export const toPlan = (x, z) => [500 + x * 10, 320 + z * 10];

const inThrone = (x, z, pad) => x > THRONE.x0 - pad && x < THRONE.x1 + pad && z > THRONE.z0 - pad && z < THRONE.z1 + pad;
const inSanctum = (x, z, pad) => Math.abs(x - SANCTUM.x) < SANCTUM.w / 2 + pad && Math.abs(z - SANCTUM.z) < SANCTUM.d / 2 + pad;

/** Las cuatro torres mayores, que se ven desde toda la ciudad. */
const GREAT = [
  { x: 0.5, z: -8.6, w: 3.1, h: 47, cap: 21, sides: 4, lean: 0 },
  { x: -12, z: 6.8, w: 2.3, h: 33, cap: 17, sides: 8, lean: 0 },
  { x: 7.5, z: 8.4, w: 2.4, h: 37, cap: 18, sides: 4, lean: 0 },
  { x: 13, z: -8.8, w: 2, h: 27, cap: 16, sides: 8, lean: 0 },
];

/** Torres con aguja: posición, medio ancho, alto del cuerpo y alto de la aguja. Las más altas, cerca del centro. */
export const SPIRES = (() => {
  const r = rng('kredik-agujas');
  const list = [...GREAT];
  for (let tries = 0; list.length < 74 && tries < 3000; tries++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    const x = Math.cos(a) * d * 26, z = Math.sin(a) * d * 17;
    if (inThrone(x, z, 1.2) || inSanctum(x, z, 1.2)) continue;
    if (x < -17 && Math.abs(z) < 3.5) continue; // el camino de la entrada
    const w = 0.7 + r() * 1.5;
    if (list.some((s) => Math.hypot(s.x - x, s.z - z) < s.w + w + 0.4)) continue;
    const h = 6 + (1 - d) * 30 * (0.35 + r() * 0.65) + r() * 5;
    list.push({ x, z, w, h, cap: w * (3.5 + r() * 5), sides: r() < 0.6 ? 4 : 8, lean: (r() - 0.5) * 0.06 });
  }
  return list;
})();

/** Salones bajos que unen las torres: la masa del palacio. */
export const HALLS = (() => {
  const r = rng('kredik-salones');
  const list = [];
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.9;
    const x = Math.cos(a) * d * 24, z = Math.sin(a) * d * 15;
    if (inThrone(x, z, 0) || inSanctum(x, z, 0) || (x < -17 && Math.abs(z) < 3.5)) continue;
    list.push({ x, z, w: 3 + r() * 6, d: 2.5 + r() * 5, h: 3 + r() * 5 * (1 - d * 0.6), rot: (r() - 0.5) * 0.5 });
  }
  return list;
})();
