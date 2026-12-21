/**
 * Las medidas de Urithiru, que comparten el plano (urithiru.js) y el modelo
 * en 3D (3d/urithiru.js). El origen es el eje de la torre; x crece hacia el
 * este y z hacia el sur.
 */
/** Radio de cada nivel: dos muy anchos en la base y ocho que casi no se angostan. */
export const TIERS = [34, 27, 19, 17.4, 15.9, 14.5, 13.1, 11.8, 10.5, 8.6];
export const TIER_H = 8;
/** Dónde corta la pared este, lisa, a todos los niveles. */
export const EAST = 6;
/** Los pilares de los arbotantes que rodean la base: radio y ángulos desde el oeste. */
export const PIERS = { r: 39.5, angles: Array.from({ length: 10 }, (_, i) => ((i - 4.5) * 16 * Math.PI) / 180) };

/** Las diez Puertas Juramentadas, en U alrededor de la meseta: cinco al norte y cinco al sur. */
export const GATE_R = 5.2;
export const GATES = [
  ['Panatham', -47.5, -23], ['Rall Elorim', -59.3, -21.6], ['Shinovar', -71, -20.4], ['Akinah', -81.8, -15.6], ['Azimir', -88.6, -5.9],
  ['Ciudad Thaylen', -88.6, 5.9], ['Narak', -81.8, 15.6], ['Kholinar', -71, 20.4], ['Vedenar', -59.3, 21.6], ['Kurth', -47.5, 23],
].map(([name, x, z]) => ({ name, x, z }));
/** El borde de la meseta, del extremo norte al sur. */
export const PLATEAU = [[-30, -25], [-41, -16.5], [-54, -14.6], [-70, -13.8], [-77.5, -9.8], [-82, -4], [-82, 4], [-77.5, 9.8], [-70, 13.8], [-54, 14.6], [-41, 16.5], [-30, 25]];

/** El arco de un nivel, del extremo norte al sur pasando por el oeste, cortado por la pared este. Cada punto: [x, z, ángulo]. */
export function arc(r, n = 64, east = EAST) {
  const end = Math.PI - Math.acos(Math.min(1, east / r));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = -end + (i / n) * end * 2;
    return [-Math.cos(a) * r, Math.sin(a) * r, a];
  });
}
