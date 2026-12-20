import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { rng, coast, circlePts, trail, label, hills, compass, cartouche, frame, fmt } from '../../art/svg.js';

/*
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
const C = { x: 600, y: 320 };
const RINGS = [16, 30, 46, 64, 84, 106, 130, 156, 184, 214, 246, 282];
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

const PLATEAUS = buildPlateaus();
/* Del lado este, el anillo exterior está tan erosionado que sólo quedan pilares. */
const isPillar = (p) => p.rm > 226 && Math.abs(p.angle) < 0.9;
/* La Torre: una meseta grande del lado este. */
const TORRE = { x: C.x + 150, y: C.y - 8, pts: sector(132, 178, -0.2, 0.16) };

const HIGHPRINCES = ['Vamah', 'Ruthar', 'Sadeas', 'Kholin', 'Aladar', 'Roion', 'Thanadal', 'Hatham', 'Bethab', 'Sebarial'];
const CRATERS = HIGHPRINCES.map((name, i) => {
  const a = Math.PI * (0.72 + (i / (HIGHPRINCES.length - 1)) * 0.56); // arco oeste
  return { name, x: C.x + Math.cos(a) * 316, y: C.y + Math.sin(a) * 300 };
});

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

/* Formas fijas: el abismo, cada meseta y cada pilar (se usan para el terreno y para los bordes). */
const CHASM = coast(circlePts(C.x, C.y, 296, 294, 24), { seed: 'abismo', depth: 3, amount: 0.05 });
const circleD = (x, y, r) => `M${fmt(x - r)},${fmt(y)} a${r},${r} 0 1 0 ${r * 2},0 a${r},${r} 0 1 0 -${r * 2},0Z`;
const MESAS = PLATEAUS.map((p) => (isPillar(p) ? circleD(p.cx, p.cy, 2.6) : coast(p.pts, { seed: p.seed, depth: 2, amount: 0.2 })));
const TORRE_D = coast(TORRE.pts, { seed: 'torre', depth: 2, amount: 0.1 });

/*
 * Geografía: piedra desnuda y pálida, barrida por las tormentas; las mesetas
 * del este, más expuestas, son más grises. Al oeste, junto al río, hay algo
 * de vida. Los abismos son profundos y oscuros.
 */
const TERRAIN = {
  key: 'llanuras',
  seed: 'llanuras-terreno',
  land: ['M0,0 H1000 V640 H0Z'],
  base: { color: '#6e6350', tex: 'rock' },
  zones: [
    { pts: [[0, 0], [250, 0], [250, 640], [0, 640]], color: '#5f6240', tex: 'grass' },
    { pts: [[330, 40], [880, 40], [880, 600], [330, 600]], color: '#7d7058', tex: 'rock' },
    { pts: [[780, 60], [1000, 60], [1000, 580], [780, 580]], color: '#706b63', tex: 'rock' },
  ],
  sea: { deep: '#0a2135', shelf: '#1b5a76' },
  lakes: [{ d: CHASM, color: '#1a1611' }],
  islands: [...MESAS, TORRE_D, circleD(C.x, C.y, 15)],
};

function art({ era = 'guerra' } = {}) {
  const narakLabel = { oyentes: 'Narak · ciudad de los oyentes', guerra: 'Narak · bastión parshendi', tormenta: 'Narak · Puerta Juramentada' }[era];
  return [
    ground(TERRAIN),
    hills(60, 330, { count: 14, spreadX: 40, spreadY: 280, seed: 'll-colinas' }),
    `<path class="river" d="${trail([[180, -10], [200, 120], [186, 250], [206, 380], [190, 520], [210, 650]], { seed: 'vandonas' })}"/>`,
    label(166, 300, 'Río Vandonas', { cls: 'lbl lbl-small', size: 11, rotate: -88 }),
    `<path class="chasm-edge" d="${CHASM}"/>`,
    `<circle class="contour" cx="${C.x}" cy="${C.y}" r="200"/><circle class="contour" cx="${C.x}" cy="${C.y}" r="120"/>`,
    MESAS.map((d) => `<path class="plateau-edge" d="${d}"/>`).join(''),
    era === 'guerra' ? `<path class="plateau-hi" d="${TORRE_D}"/>` : '',
    `<circle class="plateau-hi" cx="${C.x}" cy="${C.y}" r="15"/>`,
    era === 'tormenta' ? `<circle class="oathgate" cx="${C.x}" cy="${C.y}" r="9"/>` : '',
    era === 'guerra' ? bridges() : '',
    craters(era),
    label(C.x, C.y + 32, narakLabel, { cls: 'lbl lbl-town', size: 13 }),
    era === 'guerra' ? label(TORRE.x, TORRE.y - 30, 'La Torre', { cls: 'lbl lbl-town', size: 13 }) : '',
    label(850, 545, 'Pilares de roca erosionados', { cls: 'lbl lbl-small', size: 11 }),
    era === 'guerra' ? label(150, 618, 'Diez cráteres: los campamentos de guerra', { cls: 'lbl lbl-note', size: 12 }) : '',
    era === 'tormenta' ? label(150, 618, 'Antiguos campamentos de guerra', { cls: 'lbl lbl-note', size: 12 }) : '',
    era === 'oyentes' ? label(150, 618, 'Cráteres vacíos al borde oeste', { cls: 'lbl lbl-note', size: 12 }) : '',
    label(975, 330, 'Hacia el Origen →', { cls: 'lbl lbl-alert', size: 11, rotate: 90 }),
    compass(945, 585, 26),
    cartouche(780, 40, 'Llanuras Quebradas', 'Un patrón simétrico'),
    frame(1000, 640),
  ].join('');
}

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
  map: { ...base, theme: THEMES.rosharTerrain, art: () => art({ era: 'guerra' }) },
  states: [
    {
      to: 'era-soledad',
      summary: 'Tierra de los oyentes, a quienes los alezi llamarán parshendi. Narak es una de sus ciudades. Los cráteres del oeste están vacíos: los ejércitos alezi todavía no llegaron.',
      map: { ...base, theme: THEMES.rosharTerrain, art: () => art({ era: 'oyentes' }) },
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
        hotspots: [{ place: 'urithiru', x: C.x, y: C.y, label: 'Puerta a Urithiru', labelPos: 'above' }],
      },
    },
  ],
};
