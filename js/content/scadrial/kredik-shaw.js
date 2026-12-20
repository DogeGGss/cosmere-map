import { THEMES } from '../themes.js';
import { coast, label, scatter, speckle, compass, cartouche, frame, fmt, circlePts } from '../../art/svg.js';
import { HILL, THRONE, SANCTUM, ENTRY, SPIRES, HALLS, toPlan } from './kredik-layout.js';

/*
 * Kredik Shaw visto desde arriba, con la misma planta que el modelo 3D
 * (kredik-layout.js): la colina en dos terrazas, la escalinata del oeste, la
 * sala del trono, el santuario y las agujas, cada una con su sombra.
 */
const [CX, CY] = toPlan(0, 0);
const S = 10; // unidades del plano por unidad del modelo

function art() {
  const rim = (k) => coast(circlePts(CX, CY, HILL.rx * S * k, HILL.rz * S * k, 40), { seed: `ks-terraza${k}`, depth: 2, amount: 0.02 });
  const offHill = (x, y) => Math.hypot((x - CX) / ((HILL.rx + 4) * S), (y - CY) / ((HILL.rz + 4) * S)) > 1 && !(Math.abs(y - CY) < 26 && x < CX);
  const halls = HALLS.map((h) => {
    const [x, y] = toPlan(h.x, h.z);
    return `<rect class="bldg-major" x="${fmt(x - (h.w * S) / 2)}" y="${fmt(y - (h.d * S) / 2)}" width="${fmt(h.w * S)}" height="${fmt(h.d * S)}" transform="rotate(${fmt((-h.rot * 180) / Math.PI)} ${fmt(x)} ${fmt(y)})"/>`;
  }).join('');
  // cada aguja: su sombra hacia el sudeste (más larga cuanto más alta), el cuerpo y la punta
  const spires = [...SPIRES].sort((a, b) => a.z - b.z).map((s) => {
    const [x, y] = toPlan(s.x, s.z), w = s.w * S, len = (s.h + s.cap) * 2.2;
    return (
      `<path class="tower-shadow" d="M${fmt(x - w * 0.7)},${fmt(y - w * 0.7)} L${fmt(x + len)},${fmt(y + len * 0.7)} L${fmt(x + w * 0.7)},${fmt(y + w * 0.7)}Z"/>` +
      (s.sides === 4
        ? `<rect class="spire" x="${fmt(x - w)}" y="${fmt(y - w)}" width="${fmt(w * 2)}" height="${fmt(w * 2)}"/>`
        : `<circle class="spire" cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(w)}"/>`) +
      `<circle class="spire-tip" cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(Math.max(1.6, w * 0.22))}"/>`
    );
  }).join('');
  const [tx0, ty0] = toPlan(THRONE.x0, THRONE.z0), [tx1, ty1] = toPlan(THRONE.x1, THRONE.z1);
  const [sx, sy] = toPlan(SANCTUM.x, SANCTUM.z);
  const [ex, ey] = toPlan(ENTRY.x, ENTRY.z);
  let steps = '';
  for (let i = 0; i <= 8; i++) steps += `<path class="bldg-line" d="M${fmt(ex - 40 + i * 11)},${fmt(ey - 30)} V${fmt(ey + 30)}"/>`;
  return [
    `<rect class="land-plain" width="1000" height="640"/>`,
    scatter('ks-casas', 900, offHill, { w: [6, 14], h: [5, 11], rot: 20, box: [0, 0, 1000, 640] }),
    `<path class="road-major" d="M0,${CY} H${fmt(ex - 40)}"/>`,
    `<path class="land-hi" d="${rim(1)}"/><path class="wall" d="${rim(1)}"/>`,
    `<path class="plateau-rim" d="${rim(0.88)}"/>`,
    steps,
    halls,
    `<rect class="bldg-major" x="${fmt(tx0)}" y="${fmt(ty0)}" width="${fmt(tx1 - tx0)}" height="${fmt(ty1 - ty0)}"/>`,
    `<path class="bldg-line" d="M${fmt(tx0)},${fmt(CY)} H${fmt(tx1)}"/>`,
    `<rect class="glass-row" x="${fmt(tx0 + 8)}" y="${fmt(ty0 - 3)}" width="${fmt(tx1 - tx0 - 16)}" height="5"/><rect class="glass-row" x="${fmt(tx0 + 8)}" y="${fmt(ty1 - 2)}" width="${fmt(tx1 - tx0 - 16)}" height="5"/>`,
    `<rect class="bldg-major" x="${fmt(sx - (SANCTUM.w * S) / 2)}" y="${fmt(sy - (SANCTUM.d * S) / 2)}" width="${fmt(SANCTUM.w * S)}" height="${fmt(SANCTUM.d * S)}"/>`,
    `<circle class="court" cx="${fmt(sx)}" cy="${fmt(sy)}" r="${fmt(SANCTUM.w * S * 0.36)}"/><rect class="bldg" x="${fmt(sx - 7)}" y="${fmt(sy - 6)}" width="14" height="12"/>`,
    spires,
    speckle('ks-ceniza', 700, () => true, { cls: 'ash', r: [0.5, 1.7] }),
    `<ellipse class="mist" cx="260" cy="180" rx="260" ry="60"/><ellipse class="mist" cx="720" cy="470" rx="280" ry="70" style="animation-delay:-7s"/>`,
    label((tx0 + tx1) / 2, ty1 + 22, 'Sala del trono', { cls: 'lbl lbl-town', size: 13 }),
    label((tx0 + tx1) / 2, ty1 + 36, 'vitrales a los dos lados', { cls: 'lbl lbl-small', size: 9.5 }),
    label(sx, sy + (SANCTUM.d * S) / 2 + 18, 'Santuario', { cls: 'lbl lbl-town', size: 12 }),
    label(sx, sy + (SANCTUM.d * S) / 2 + 31, 'una choza de piedra adentro', { cls: 'lbl lbl-small', size: 9 }),
    label(ex - 30, ey - 40, 'Escalinata', { cls: 'lbl lbl-small', size: 10 }),
    label(CX, CY - HILL.rz * S - 14, 'Agujas de piedra negra, de alturas distintas', { cls: 'lbl lbl-note', size: 11 }),
    label(110, 600, 'Luthadel, alrededor', { cls: 'lbl lbl-note', size: 11, anchor: 'start' }),
    compass(945, 585, 26),
    cartouche(150, 40, 'Kredik Shaw', 'La colina de las mil agujas'),
    frame(1000, 640),
  ].join('');
}

export default {
  id: 'kredik-shaw',
  parent: 'luthadel',
  kind: 'edificio',
  view: 'map',
  name: 'Kredik Shaw',
  lifespan: { to: 'imperio-final' },
  summary:
    'El palacio del Lord Legislador, «la colina de las mil agujas»: una masa de salones y torres de piedra negra, coronadas por agujas de alturas distintas, sobre una colina al este del río Channerel.',
  facts: [
    'Las agujas no siguen ninguna simetría',
    'La sala del trono tiene enormes vitrales',
    'En el santuario del Lord Legislador hay una choza de piedra, guardada dentro de una sala',
    'Los Inquisidores de Acero vigilan el palacio',
  ],
  books: ['El Imperio Final'],
  map: {
    width: 1000,
    height: 640,
    maxZoom: 6,
    theme: THEMES.scadrialAsh,
    art,
    hotspots: [],
    scene: { load: () => import('./3d/kredik-shaw.js'), options: {} },
  },
};
