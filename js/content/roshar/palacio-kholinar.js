import { THEMES } from '../themes.js';
import { coast, circlePts, label, speckle, compass, cartouche, frame, fmt } from '../../art/svg.js';

const P = { x: 440, y: 330 };
const GATE = { x: 790, y: 300, r: 92 };

function rect(x, y, w, h, cls = 'bldg-major') {
  return `<rect class="${cls}" x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}"/>`;
}

function tower(x, y, r = 13) {
  return `<circle class="bldg-major" cx="${fmt(x)}" cy="${fmt(y)}" r="${r}"/><circle class="contour" cx="${fmt(x)}" cy="${fmt(y)}" r="${r - 5}"/>`;
}

/* Plataforma de la Puerta Juramentada: anillo con un edificio de control en el centro. */
function oathgate() {
  const { x, y, r } = GATE;
  let glyphs = '';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const gx = x + Math.cos(a) * r * 0.72, gy = y + Math.sin(a) * r * 0.72;
    glyphs += `<path class="oathgate-glyph" d="M${fmt(gx - 6)},${fmt(gy)} L${fmt(gx)},${fmt(gy - 6)} L${fmt(gx + 6)},${fmt(gy)} L${fmt(gx)},${fmt(gy + 6)}Z"/>`;
  }
  return (
    `<circle class="oathgate" cx="${x}" cy="${y}" r="${r}"/>` +
    `<circle class="oathgate-glyph" cx="${x}" cy="${y}" r="${r * 0.86}"/>` +
    glyphs +
    `<circle class="bldg-major" cx="${x}" cy="${y}" r="20"/><circle class="oathgate-glyph" cx="${x}" cy="${y}" r="10"/>`
  );
}

function art({ occupied = false } = {}) {
  const contours = [330, 270, 215].map((rr, i) => `<path class="contour" d="${coast(circlePts(P.x + 40, P.y, rr * 1.35, rr, 14), { seed: `pal-c${i}`, depth: 2, amount: 0.06 })}"/>`).join('');
  const outer = coast([[180, 150], [690, 140], [700, 520], [190, 530]], { seed: 'pal-muro', depth: 1, amount: 0.02 });
  return [
    `<rect class="land-plain" width="1000" height="640"/>`,
    contours,
    `<path class="land-hi" d="${outer}"/>`,
    speckle('pal-jardin', 220, (x, y) => (x > 215 && x < 330 && y > 380 && y < 500) || (x > 540 && x < 665 && y > 390 && y < 500), { cls: 'garden', r: [1.5, 3.4] }),
    // Patio y salón principal
    rect(290, 360, 220, 140, 'court'),
    rect(300, 190, 280, 150),
    rect(340, 220, 200, 90, 'court'),
    rect(250, 230, 50, 180),
    rect(580, 230, 50, 180),
    tower(250, 230), tower(300, 190), tower(580, 190), tower(630, 230), tower(250, 410), tower(630, 410),
    // Pasarela hacia la Puerta Juramentada
    `<path class="road-major" d="M630,300 L${GATE.x - GATE.r},${GATE.y}"/>`,
    oathgate(),
    `<path class="wall" d="${outer}"/>`,
    label(440, 270, 'Salón principal', { cls: 'lbl lbl-town', size: 15 }),
    label(400, 440, 'Patio', { cls: 'lbl lbl-small', size: 15 }),
    label(272, 520, 'Jardines', { cls: 'lbl lbl-small', size: 13 }),
    label(602, 520, 'Jardines', { cls: 'lbl lbl-small', size: 13 }),
    label(GATE.x, GATE.y + GATE.r + 26, 'Plataforma de la Puerta Juramentada', { cls: 'lbl lbl-town', size: 14 }),
    label(440, 132, 'Muralla del palacio', { cls: 'lbl lbl-small', size: 13 }),
    occupied
      ? [
          `<circle class="void-glow" cx="440" cy="270" r="150"/>`,
          `<circle class="void-glow" cx="${GATE.x}" cy="${GATE.y}" r="110"/>`,
          label(440, 600, 'En manos de los Fusionados', { cls: 'lbl lbl-alert', size: 13 }),
        ].join('')
      : '',
    compass(915, 560, 28),
    cartouche(170, 58, 'Palacio', 'Kholinar · vista desde arriba'),
    frame(1000, 640),
  ].join('');
}

const base = { width: 1000, height: 640, hotspots: [] };

export default {
  id: 'palacio-kholinar',
  parent: 'kholinar',
  kind: 'edificio',
  view: 'map',
  name: 'Palacio de Kholinar',
  summary: 'La residencia de los reyes de Alezkar, en lo alto de la colina de la ciudad. A su lado está la plataforma de la Puerta Juramentada.',
  facts: ['Residencia real de la dinastía Kholin', 'Plataforma de la Puerta Juramentada en los terrenos del palacio'],
  books: ['El Archivo de las Tormentas'],
  map: { ...base, theme: THEMES.roshar, art: () => art() },
  states: [
    {
      to: 'era-soledad',
      summary: 'Siglos antes de los libros. El dibujo muestra el palacio tal como se lo conoce en El Archivo de las Tormentas.',
      facts: ['La Puerta Juramentada lleva siglos sin funcionar'],
    },
    {
      from: 'guerra-venganza',
      to: 'guerra-venganza',
      summary: 'Residencia de la familia real. En ausencia del rey Elhokar, la reina Aesudan gobierna desde aquí.',
    },
    {
      from: 'tormenta-eterna',
      summary: 'Durante el asedio de Juramentada, un Deshecho se instala en el palacio. Tras la caída de la ciudad, pasa a manos de los Fusionados.',
      facts: ['Ocupado por los Fusionados', 'La Puerta Juramentada, bajo control enemigo'],
      map: { ...base, theme: THEMES.rosharOccupied, art: () => art({ occupied: true }) },
    },
  ],
};
