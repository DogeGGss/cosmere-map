/**
 * El plano de las Llanuras Quebradas, que comparten el mapa plano
 * (llanuras-quebradas.js) y el modelo en 3D (3d/llanuras-quebradas.js).
 *
 * Vistas desde arriba, las Llanuras forman un patrón simétrico que irradia
 * desde el centro, "como si algo enorme hubiera golpeado ahí" (así lo muestra
 * el mapa oficial de Palabras radiantes). Narak está en el centro.
 *
 * Datos de la Coppermind que sigue este dibujo: el borde oeste está rodeado
 * por diez cráteres (los campamentos de guerra) y el río Vandonas corre al
 * oeste de ellos; las mesetas del oeste son chicas y tienen puentes fijos;
 * hacia el este se agrandan y los abismos se ensanchan; el borde este,
 * erosionado por las tormentas, es casi todo pilares de roca. La Torre es
 * una meseta enorme del lado este.
 */
import { rng, coast, circlePts, fmt, once } from '../../art/svg.js';

export const C = { x: 600, y: 320 };
export const RINGS = [16, 30, 46, 64, 84, 106, 130, 156, 184, 214, 246, 282];
const SPOKES = 10; // el patrón se repite diez veces alrededor del centro
const HALF = Math.PI / SPOKES; // media cuña: se dibuja una y se refleja

/** Sector de anillo entre dos radios y dos ángulos. */
function sector(r0, r1, a0, a1) {
  const pts = [];
  const n = Math.max(2, Math.ceil(((a1 - a0) * r1) / 10));
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([C.x + Math.cos(a) * r1, C.y + Math.sin(a) * r1]);
  }
  for (let i = n; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([C.x + Math.cos(a) * r0, C.y + Math.sin(a) * r0]);
  }
  return pts;
}

/*
 * Se corta una media cuña en pedazos (al azar, pero igual para todas las
 * cuñas) y se copia reflejada alrededor del centro.
 */
function buildPlateaus() {
  const r = rng('mesetas-simetricas');
  const half = [];
  for (let k = 0; k < RINGS.length - 1; k++) {
    const r0 = RINGS[k], r1 = RINGS[k + 1];
    const parts = Math.max(1, Math.round((HALF * r1) / (9 + r() * 12)));
    const cuts = [0, ...Array.from({ length: parts - 1 }, () => r() * HALF).sort((a, b) => a - b), HALF];
    for (let i = 0; i < cuts.length - 1; i++) {
      if (r() < 0.07) continue; // algunos huecos
      // abismos radiales a lo largo de los diez rayos
      if (k >= 2 && cuts[i] === 0 && r() < 0.7) continue;
      const dr = r1 - r0;
      half.push({
        k,
        r0: r0 + (r() - 0.5) * dr * 0.3,
        r1: r1 + (r() - 0.5) * dr * 0.3,
        a0: cuts[i],
        a1: cuts[i + 1],
        shrink: 0.74 + r() * 0.2,
        shrinkR: 0.72 + r() * 0.2,
        shift: (r() - 0.5) * 0.3,
        seed: `m${k}-${i}`,
      });
    }
  }
  const out = [];
  for (let s = 0; s < SPOKES; s++) {
    const base = (s * 2 * Math.PI) / SPOKES;
    for (const p of half) {
      for (const mirror of [1, -1]) {
        const a0 = base + mirror * p.a0, a1 = base + mirror * p.a1;
        const lo = Math.min(a0, a1), hi = Math.max(a0, a1);
        const mid = (lo + hi) / 2 + mirror * p.shift * (hi - lo), span = (hi - lo) * p.shrink, depth = (p.r1 - p.r0) * p.shrinkR;
        const rm = (p.r0 + p.r1) / 2;
        out.push({
          k: p.k,
          seed: p.seed,
          angle: Math.atan2(Math.sin(mid), Math.cos(mid)),
          rm,
          cx: C.x + Math.cos(mid) * rm,
          cy: C.y + Math.sin(mid) * rm,
          pts: sector(rm - depth / 2, rm + depth / 2, mid - span / 2, mid + span / 2),
        });
      }
    }
  }
  return out;
}

export const PLATEAUS = buildPlateaus();
/* Del lado este, el anillo exterior está tan erosionado que sólo quedan pilares. */
export const isPillar = (p) => p.rm > 226 && Math.abs(p.angle) < 0.9;
/* La Torre: una meseta grande del lado este. */
export const TORRE = { x: C.x + 150, y: C.y - 8, pts: sector(132, 178, -0.2, 0.16) };

export const HIGHPRINCES = ['Vamah', 'Ruthar', 'Sadeas', 'Kholin', 'Aladar', 'Roion', 'Thanadal', 'Hatham', 'Bethab', 'Sebarial'];
export const CRATERS = HIGHPRINCES.map((name, i) => {
  const a = Math.PI * (0.72 + (i / (HIGHPRINCES.length - 1)) * 0.56); // arco oeste
  return { name, x: C.x + Math.cos(a) * 316, y: C.y + Math.sin(a) * 300 };
});

/* Formas fijas: el abismo, cada meseta y cada pilar (se usan para el terreno y para los bordes). */
export const CHASM = once(() => coast(circlePts(C.x, C.y, 296, 294, 24), { seed: 'abismo', depth: 3, amount: 0.05 }));
export const circleD = (x, y, r) => `M${fmt(x - r)},${fmt(y)} a${r},${r} 0 1 0 ${r * 2},0 a${r},${r} 0 1 0 -${r * 2},0Z`;
export const MESAS = once(() => PLATEAUS.map((p) => (isPillar(p) ? circleD(p.cx, p.cy, 2.6) : coast(p.pts, { seed: p.seed, depth: 2, amount: 0.2 }))));
export const TORRE_D = once(() => coast(TORRE.pts, { seed: 'torre', depth: 2, amount: 0.1 }));
