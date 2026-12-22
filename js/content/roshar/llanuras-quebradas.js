import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { rng, circlePts, trail, label, compass, cartouche, frame, fmt, once } from '../../art/svg.js';
import { C, RINGS, PLATEAUS, TORRE, CRATERS, CHASM, MESAS, TORRE_D, circleD } from './llanuras-plano.js';

function craters(era) {
  return CRATERS.map(({ name, x, y }) => {
    const ring = `<circle class="${era === 'guerra' ? 'camp' : 'camp-ruin'}" cx="${fmt(x)}" cy="${fmt(y)}" r="20"/>`;
    const dots = era === 'guerra' ? circlePts(x, y, 10, 10, 7).map(([dx, dy]) => `<circle class="camp-dot" cx="${fmt(dx)}" cy="${fmt(dy)}" r="2.2"/>`).join('') : '';
    const name_ = era === 'oyentes' ? '' : label(x - 26, y + 4, name, { cls: era === 'guerra' ? 'lbl lbl-town' : 'lbl lbl-small', size: 11, anchor: 'end' });
    return ring + dots + name_;
  }).join('');
}

/* Puentes fijos entre las mesetas chicas del oeste. */
function bridges() {
  const r = rng('puentes');
  let out = '';
  for (const p of PLATEAUS) {
    if (p.k < 7 || Math.abs(p.angle) < 2.2 || r() > 0.5) continue;
    const a = p.angle;
    const r0 = RINGS[p.k] - 3, r1 = RINGS[p.k] + 9;
    out += `<path class="bridge" d="M${fmt(C.x + Math.cos(a) * r0)},${fmt(C.y + Math.sin(a) * r0)} L${fmt(C.x + Math.cos(a) * r1)},${fmt(C.y + Math.sin(a) * r1)}"/>`;
  }
  return out;
}

/*
 * Geografía: piedra desnuda y pálida, barrida por las tormentas; las mesetas
 * del este, más expuestas, son más grises. Al oeste, junto al río, hay algo
 * de vida. Los abismos son profundos y oscuros.
 */
const TERRAIN = once(() => ({
  key: 'llanuras',
  seed: 'llanuras-terreno',
  land: ['M0,0 H1000 V640 H0Z'],
  base: { color: '#6e6350', tex: 'rock' },
  zones: [
    { pts: [[0, 0], [250, 0], [250, 640], [0, 640]], color: '#5f6240', tex: 'grass' },
    { pts: [[330, 40], [880, 40], [880, 600], [330, 600]], color: '#7d7058', tex: 'rock' },
    { pts: [[780, 60], [1000, 60], [1000, 580], [780, 580]], color: '#706b63', tex: 'rock' },
  ],
  relief: [{ blob: [60, 330, 50, 290], height: 0.3 }],
  sea: { deep: '#0a2135', shelf: '#1b5a76' },
  lakes: [{ d: CHASM(), color: '#1a1611' }],
  islands: [...MESAS(), TORRE_D(), circleD(C.x, C.y, 15)],
}));

function art({ era = 'guerra' } = {}) {
  const narakLabel = { oyentes: 'Narak · ciudad de los oyentes', guerra: 'Narak · bastión parshendi', tormenta: 'Narak · Puerta Juramentada', libre: 'Narak · nación de los oyentes' }[era];
  return [
    ground(TERRAIN()),
    `<path class="river" d="${trail([[180, -10], [200, 120], [186, 250], [206, 380], [190, 520], [210, 650]], { seed: 'vandonas' })}"/>`,
    label(166, 300, 'Río Vandonas', { cls: 'lbl lbl-small', size: 11, rotate: -88 }),
    `<path class="chasm-edge" d="${CHASM()}"/>`,
    `<circle class="contour" cx="${C.x}" cy="${C.y}" r="200"/><circle class="contour" cx="${C.x}" cy="${C.y}" r="120"/>`,
    MESAS().map((d) => `<path class="plateau-edge" d="${d}"/>`).join(''),
    era === 'guerra' ? `<path class="plateau-hi" d="${TORRE_D()}"/>` : '',
    `<circle class="plateau-hi" cx="${C.x}" cy="${C.y}" r="15"/>`,
    era === 'tormenta' ? `<circle class="oathgate" cx="${C.x}" cy="${C.y}" r="9"/>` : '',
    era === 'guerra' ? bridges() : '',
    craters(era),
    label(C.x, C.y + 32, narakLabel, { cls: 'lbl lbl-town', size: 13 }),
    era === 'guerra' ? label(TORRE.x, TORRE.y - 30, 'La Torre', { cls: 'lbl lbl-town', size: 13 }) : '',
    label(850, 545, 'Pilares de roca erosionados', { cls: 'lbl lbl-small', size: 11 }),
    era === 'guerra' ? label(150, 618, 'Diez cráteres: los campamentos de guerra', { cls: 'lbl lbl-note', size: 12 }) : '',
    era === 'tormenta' || era === 'libre' ? label(150, 618, 'Antiguos campamentos de guerra', { cls: 'lbl lbl-note', size: 12 }) : '',
    era === 'oyentes' ? label(150, 618, 'Cráteres vacíos al borde oeste', { cls: 'lbl lbl-note', size: 12 }) : '',
    label(975, 330, 'Hacia el Origen →', { cls: 'lbl lbl-alert', size: 11, rotate: 90 }),
    compass(945, 585, 26),
    cartouche(150, 46, 'Llanuras\nQuebradas', 'Un patrón simétrico'),
    frame(1000, 640),
  ].join('');
}

const GATE = { place: 'urithiru', label: 'Puerta a Urithiru' };
const scene = (options) => ({ load: () => import('./3d/llanuras-quebradas.js'), options });
const base = { width: 1000, height: 640, maxZoom: 8, hotspots: [] };

export default {
  id: 'llanuras-quebradas',
  parent: 'roshar',
  kind: 'region',
  view: 'map',
  name: 'Llanuras Quebradas',
  summary:
    'Una vasta extensión de mesetas separadas por abismos profundos, al este de Alezkar. Vistas desde arriba forman un patrón simétrico que irradia desde Narak, en el centro. En los abismos viven los demonios del abismo, cuyos corazones gema son un tesoro.',
  facts: ['Patrón simétrico alrededor de Narak', 'Diez cráteres en el borde oeste', 'Demonios del abismo y sus corazones gema', 'Al este, sólo pilares de roca'],
  books: ['El Archivo de las Tormentas'],
  map: { ...base, theme: THEMES.rosharTerrain, art: () => art({ era: 'guerra' }), scene: scene({ look: 'guerra' }) },
  states: [
    {
      to: 'era-soledad',
      summary: 'Tierra de los oyentes, a quienes los alezi llamarán parshendi. Narak es una de sus ciudades. Los cráteres del oeste están vacíos: los ejércitos alezi todavía no llegaron.',
      map: { ...base, theme: THEMES.rosharTerrain, art: () => art({ era: 'oyentes' }), scene: scene({ look: 'oyentes' }) },
    },
    {
      from: 'guerra-venganza',
      to: 'guerra-venganza',
      summary:
        'La Guerra de la Venganza: los diez altos príncipes acampan en los cráteres del borde oeste y compiten por los corazones gema en carreras de mesetas, cruzando los abismos con puentes.',
      facts: ['Diez campamentos de guerra, uno por alto príncipe', 'Cuadrillas de puentes, como el Puente Cuatro', 'Narak, bastión de los parshendi', 'La Torre, una meseta enorme del lado este'],
    },
    {
      from: 'tormenta-eterna',
      summary: 'Terminada la guerra, Narak se convierte en una avanzada de la coalición: su Puerta Juramentada conecta con Urithiru.',
      facts: ['Narak: avanzada con Puerta Juramentada', 'Los campamentos de guerra pierden su papel central'],
      map: {
        ...base,
        theme: THEMES.rosharTerrain,
        art: () => art({ era: 'tormenta' }),
        scene: scene({ look: 'tormenta', links: [GATE] }),
        hotspots: [{ ...GATE, x: C.x, y: C.y, labelPos: 'above' }],
      },
    },
    {
      from: 'viento-verdad',
      summary:
        'Sigzil y los Corredores del Viento defienden Narak, pero el noveno día la pierden. Venli y los oyentes, con los demonios del abismo de su lado, se quedan con el centro y firman la paz con los humanos: las Llanuras son ahora su propia nación.',
      facts: ['Nación soberana de los oyentes', 'Los demonios del abismo, aliados de los oyentes', 'La Puerta Juramentada dejó de funcionar'],
      map: { ...base, theme: THEMES.rosharTerrain, art: () => art({ era: 'libre' }), scene: scene({ look: 'libre' }) },
    },
  ],
};
