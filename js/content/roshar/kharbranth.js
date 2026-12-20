import { THEMES } from '../themes.js';
import { rng, coast, label, scatter, mountainChain, seaLabel, compass, cartouche, frame, fmt } from '../../art/svg.js';

/*
 * Kharbranth ocupa una bahía en forma de cuña que se abre al mar, al sur. La
 * ciudad sube por las laderas; la Ralinsa, una calle en zigzag, conecta los
 * muelles con el Cónclave, en lo alto de la montaña. Los edificios se pintan
 * de colores según su función.
 */
const WATER = [[318, 636], [380, 560], [440, 470], [480, 400], [520, 400], [560, 470], [620, 560], [682, 636]];
const CONCLAVE = { x: 500, y: 115 };

function insideWater(x, y) {
  // la cuña se angosta hacia el norte (vértice cerca de y = 395)
  if (y < 395) return false;
  const half = 20 + (y - 395) * 0.68;
  return Math.abs(x - 500) < half;
}

function ralinsa() {
  const pts = [];
  let y = 385, dir = 1;
  while (y > 150) {
    pts.push([500 + dir * 70, y]);
    y -= 32;
    dir *= -1;
  }
  pts.push([500, CONCLAVE.y + 40]);
  return `<path class="road-major" d="M500,395 L${pts.map(([x, yy]) => `${fmt(x)},${fmt(yy)}`).join(' L')}"/>`;
}

function art() {
  const r = rng('kharbranth');
  const onSlope = (x, y) => y > 170 && y < 620 && Math.abs(x - 500) < 330 - (620 - y) * 0.12 && !insideWater(x, y + 6) && !insideWater(x + 6, y) && !insideWater(x - 6, y);
  const colors = ['bldg-c1', 'bldg-c1', 'bldg-c2', 'bldg-c2', 'bldg-c3', 'bldg-c4', 'bldg-c5', 'bldg-c6'];
  const houses = colors.map((cls, i) => scatter(`kh-${i}`, 120, onSlope, { cls, w: [5, 10], h: [4, 8], rot: 8 })).join('');
  let docks = '';
  for (let i = 0; i < 10; i++) {
    const y = 440 + i * 18;
    const half = 20 + (y - 395) * 0.68;
    const side = i % 2 ? 1 : -1;
    docks += `<rect class="dock" x="${fmt(side > 0 ? 500 + half - 22 : 500 - half)}" y="${y}" width="22" height="5"/>`;
  }
  let bells = '';
  for (let i = 0; i < 14; i++) {
    const x = 260 + r() * 480, y = 190 + r() * 380;
    if (!insideWater(x, y)) bells += `<circle class="glow-ring" cx="${fmt(x)}" cy="${fmt(y)}" r="3"/>`;
  }
  return [
    `<rect class="land-plain" width="1000" height="640"/>`,
    `<path class="sea" d="${coast(WATER, { seed: 'bahia', depth: 2, amount: 0.05 })}"/>`,
    `<path class="coast-h1" d="${coast(WATER, { seed: 'bahia', depth: 2, amount: 0.05 })}"/>`,
    mountainChain([[120, 600], [140, 420], [190, 260], [300, 130], [420, 70]], { seed: 'kh-o', size: 18, step: 22 }),
    mountainChain([[880, 600], [860, 420], [810, 260], [700, 130], [580, 70]], { seed: 'kh-e', size: 18, step: 22 }),
    houses,
    ralinsa(),
    docks,
    bells,
    `<rect class="bldg-major" x="${CONCLAVE.x - 70}" y="${CONCLAVE.y - 30}" width="140" height="60" rx="8"/>`,
    `<rect class="court" x="${CONCLAVE.x - 40}" y="${CONCLAVE.y - 14}" width="80" height="28"/>`,
    label(CONCLAVE.x, CONCLAVE.y - 42, 'Cónclave', { cls: 'lbl lbl-town', size: 15 }),
    label(CONCLAVE.x, CONCLAVE.y + 6, 'Palanaeum', { cls: 'lbl lbl-small', size: 12 }),
    label(640, 250, 'La Ralinsa', { cls: 'lbl lbl-small', size: 13, anchor: 'start' }),
    label(500, 600, 'Puerto', { cls: 'lbl lbl-town', size: 14 }),
    seaLabel(500, 625, 'Mar de Tarat', { size: 13 }),
    label(250, 600, 'Las campanas suenan en toda la ciudad', { cls: 'lbl lbl-note', size: 12 }),
    compass(915, 560, 28),
    cartouche(170, 50, 'Kharbranth', 'La Ciudad de las Campanas'),
    frame(1000, 640),
  ].join('');
}

export default {
  id: 'kharbranth',
  parent: 'roshar',
  kind: 'ciudad',
  view: 'map',
  name: 'Kharbranth',
  summary:
    'Ciudad-estado independiente, la "Ciudad de las Campanas", en una bahía resguardada de las tormentas. Famosa por sus hospitales y por el Palanaeum, la biblioteca más grande de Roshar.',
  facts: [
    'Palanaeum: más de setecientos mil textos, dentro del Cónclave',
    'Sus cirujanos y hospitales son famosos en todo Roshar',
    'Edificios pintados de colores según su función',
  ],
  books: ['El Archivo de las Tormentas'],
  map: { width: 1000, height: 640, maxZoom: 8, theme: THEMES.roshar, art, hotspots: [] },
  states: [
    {
      from: 'guerra-venganza',
      to: 'guerra-venganza',
      summary:
        'Gobierna el rey Taravangian, querido por el pueblo por su dedicación a los hospitales. Jasnah Kholin estudia en el Palanaeum, y allí Shallan se convierte en su pupila.',
      facts: ['Rey: Taravangian', 'Jasnah y Shallan estudian en el Palanaeum'],
    },
    {
      from: 'tormenta-eterna',
      summary:
        'Taravangian, ahora también rey de Jah Keved, se une a la coalición de Dalinar y termina traicionándola. Su hija, la reina Savrahalidem, declara neutral a Kharbranth.',
      facts: ['Reina: Savrahalidem', 'Neutral en la guerra'],
    },
  ],
};
