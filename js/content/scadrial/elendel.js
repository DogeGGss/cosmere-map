import { THEMES } from '../themes.js';
import { trail, label, scatter, compass, cartouche, frame, fmt } from '../../art/svg.js';

const C = { x: 500, y: 320 };
const R = 262;
const AVENUES = Array.from({ length: 8 }, (_, i) => ((i + 0.5) * Math.PI) / 4);

function nearAvenue(x, y) {
  const a = Math.atan2(y - C.y, x - C.x);
  const d = Math.hypot(x - C.x, y - C.y);
  return AVENUES.some((b) => {
    let diff = Math.abs(a - b) % (Math.PI * 2);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    return diff * d < 9;
  });
}

function art() {
  const avenues = AVENUES.map((a) => `<path class="road-major" d="M${fmt(C.x + Math.cos(a) * 58)},${fmt(C.y + Math.sin(a) * 58)} L${fmt(C.x + Math.cos(a) * (R + 30))},${fmt(C.y + Math.sin(a) * (R + 30))}"/>`).join('');
  const rings = [R, 175, 110].map((r) => `<circle class="${r === R ? 'road-major' : 'road'}" cx="${C.x}" cy="${C.y}" r="${r}"/>`).join('');
  const rails = [[[C.x + R, C.y + 40], [820, 390], [1010, 430]], [[C.x - R, C.y - 30], [150, 250], [-10, 210]], [[C.x - 40, C.y + R], [430, 630]]]
    .map((pts, i) => {
      const d = trail(pts, { seed: `el-riel${i}`, depth: 1, amount: 0.05 });
      return `<path class="rail-bed" d="${d}"/><path class="rail" d="${d}"/>`;
    })
    .join('');
  const buildings = scatter(
    'el-casas',
    1300,
    (x, y) => {
      const d = Math.hypot(x - C.x, y - C.y);
      return d > 66 && d < R - 8 && Math.abs(d - 175) > 8 && Math.abs(d - 110) > 7 && !nearAvenue(x, y);
    },
    { w: [5, 10], h: [4, 9], rot: 30, box: [C.x - R, C.y - R, C.x + R, C.y + R] },
  );
  return [
    `<rect class="land-plain" width="1000" height="640"/>`,
    `<circle class="land-hi" cx="${C.x}" cy="${C.y}" r="${R + 8}"/>`,
    rails,
    buildings,
    rings,
    avenues,
    `<circle class="garden" cx="${C.x}" cy="${C.y}" r="50"/>`,
    `<circle class="statue" cx="${C.x - 12}" cy="${C.y}" r="5"/><circle class="statue" cx="${C.x + 12}" cy="${C.y}" r="5"/>`,
    label(C.x, C.y + 74, 'Campo del Renacimiento', { cls: 'lbl lbl-town', size: 14 }),
    label(C.x, 640 - 26, 'La ciudad se divide en ocho octantes', { cls: 'lbl lbl-note', size: 14 }),
    compass(915, 560, 28),
    cartouche(150, 58, 'Elendel', 'Capital de la Cuenca'),
    frame(1000, 640),
  ].join('');
}

export default {
  id: 'elendel',
  parent: 'scadrial',
  kind: 'ciudad',
  view: 'map',
  name: 'Elendel',
  lifespan: { from: 'era-2' },
  summary: 'La gran ciudad de la Cuenca, fundada tras la Catacendre. Una metrópolis de ferrocarriles, luces eléctricas y nobles casas industriales.',
  facts: ['Dividida en ocho octantes', 'En el centro, el Campo del Renacimiento, con estatuas de Kelsier y Vin', 'Centro político y comercial de la Cuenca'],
  books: ['Aleación de ley', 'Sombras de identidad', 'Brazales de duelo', 'El metal perdido'],
  map: { width: 1000, height: 640, maxZoom: 8, theme: THEMES.scadrialHarmony, art, hotspots: [] },
};
