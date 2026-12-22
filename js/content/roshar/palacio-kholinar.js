import { THEMES } from '../themes.js';
import { ground } from '../../art/terrain.js';
import { coast, jagged, label, scatter, compass, cartouche, frame, fmt } from '../../art/svg.js';

/*
 * El palacio, visto desde arriba, con el norte arriba. Sigue lo que cuenta la
 * Coppermind: el complejo está sobre una meseta en el norte de la ciudad; el
 * jardín queda del lado norte y los dos salones de baile dan a él; junto a la
 * Gran Entrada están el cuartel y las habitaciones de huéspedes; desde la
 * entrada se llega a la Galería Este y por ella al Paseo del Sol, que lleva al
 * Estrado del Monasterio: una plataforma casi circular, cubierta por los
 * edificios de los fervorosos, que es en realidad la Puerta Juramentada (la
 * sala que parece un salón del trono es la cámara de control). El Salón del
 * Pueblo es un edificio aparte, dentro del complejo. Los pisos bajos tienen
 * pasillos anchos y muelles de carga en los sótanos; los aposentos reales
 * están arriba. Como toda construcción alezi, las ventanas miran al oeste,
 * lejos de las tormentas.
 */
const PLATEAU = [[110, 70], [300, 40], [620, 44], [760, 108], [930, 150], [952, 300], [930, 452], [770, 500], [620, 516], [560, 556], [400, 560], [262, 522], [110, 472], [88, 300]];
const DAIS = { x: 830, y: 300, r: 96 };
const ENTRY = { x: 440, y: 392 };

const R = (x, y, w, h, cls = 'bldg-major') => `<rect class="${cls}" x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}"/>`;

/* Torre de esquina: cuadrada, con el techo marcado. */
const turret = (x, y, s = 22) => R(x - s / 2, y - s / 2, s, s) + R(x - s / 2 + 5, y - s / 2 + 5, s - 10, s - 10, 'court');

/* El cuerpo principal: un bloque escalonado (cada piso más chico que el de abajo). */
function keep() {
  return [
    R(300, 214, 280, 168),
    R(316, 228, 248, 140, 'court'),
    R(334, 244, 212, 108),
    R(354, 262, 172, 72, 'court'),
    R(380, 276, 120, 44),
    // alas
    R(240, 220, 60, 170),
    R(580, 220, 60, 170),
    turret(240, 220), turret(640, 220), turret(240, 390), turret(640, 390),
  ].join('');
}

/* Salones de baile: dos naves largas que se abren al jardín. */
function ballrooms() {
  let out = R(282, 150, 132, 64) + R(466, 150, 132, 64);
  for (const x0 of [282, 466]) for (let i = 1; i < 6; i++) out += `<path class="bldg-line" d="M${x0 + i * 22},154 V210"/>`;
  return out;
}

/* Jardín norte: senderos, canteros de plantas de roca y una fuente. */
function garden() {
  let out = `<path class="garden-bed" d="${coast([[236, 74], [640, 66], [660, 142], [230, 146]], { seed: 'pal-jardin', depth: 2, amount: 0.04 })}"/>`;
  out += `<path class="path" d="M250,108 H640 M440,70 V146 M330,76 C350,100 350,120 330,142 M550,76 C530,100 530,120 550,142"/>`;
  out += `<circle class="fountain" cx="440" cy="108" r="11"/>`;
  for (const [x, y] of [[290, 90], [290, 128], [390, 88], [390, 128], [490, 88], [490, 128], [600, 90], [600, 128]]) out += `<circle class="shrub" cx="${x}" cy="${y}" r="7"/>`;
  return out;
}

/* Estrado del Monasterio: la plataforma de la Puerta, cubierta por el monasterio. */
function dais(occupied) {
  const { x, y, r } = DAIS;
  let out = `<circle class="oathgate" cx="${x}" cy="${y}" r="${r}"/><circle class="oathgate-glyph" cx="${x}" cy="${y}" r="${r - 8}"/>`;
  // celdas y salas de los fervorosos, en anillo
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const cx = x + Math.cos(a) * (r - 30), cy = y + Math.sin(a) * (r - 30);
    out += `<rect class="bldg" x="${fmt(cx - 9)}" y="${fmt(cy - 6)}" width="18" height="12" transform="rotate(${fmt((a * 180) / Math.PI)} ${fmt(cx)} ${fmt(cy)})"/>`;
  }
  out += `<circle class="court" cx="${x}" cy="${y}" r="36"/>`;
  // la cámara de control: parece un salón del trono
  out += R(x - 20, y - 14, 40, 28);
  out += `<path class="oathgate-glyph" d="M${x - 10},${y} L${x},${y - 8} L${x + 10},${y} L${x},${y + 8}Z"/>`;
  if (occupied) out += `<circle class="void-glow" cx="${x}" cy="${y}" r="${r + 10}"/>`;
  return out;
}

const TERRAIN = {
  key: 'palacio-kholinar',
  seed: 'palacio-terreno',
  land: ['M0,0 H1000 V640 H0Z'],
  base: { color: '#57524a', tex: 'rock' },
  zones: [
    { pts: PLATEAU, color: '#7b7262', tex: 'rock' },
    { pts: [[236, 70], [640, 62], [660, 146], [230, 150]], color: '#566a3c', tex: 'forest' },
  ],
  sea: { deep: '#0a2135', shelf: '#1b5a76' },
};

function art({ occupied = false } = {}) {
  const plateau = jagged(PLATEAU, { seed: 'pal-meseta', amount: 0.03, detail: 9, bite: 0.5 });
  const contours = [1.1, 1.22].map((k, i) => `<path class="contour" d="${coast(PLATEAU.map(([x, y]) => [500 + (x - 500) * k, 300 + (y - 300) * k]), { seed: `pal-c${i}`, depth: 3, amount: 0.05 })}"/>`).join('');
  const offPlateau = (x, y) => {
    let inside = false;
    for (let i = 0, j = PLATEAU.length - 1; i < PLATEAU.length; j = i++) {
      const [xi, yi] = PLATEAU[i], [xj, yj] = PLATEAU[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return !inside && Math.hypot((x - 500) / 1.28, (y - 300) / 1.28) > 300;
  };
  return [
    ground(TERRAIN),
    contours,
    // la ciudad, abajo de la meseta
    scatter('pal-ciudad', 260, offPlateau, { w: [5, 10], h: [5, 9], rot: 25, box: [0, 0, 1000, 640] }),
    `<path class="plateau-rim" d="${plateau}"/>`,
    // camino de subida desde la ciudad hasta la Gran Entrada
    `<path class="road-major" d="M${ENTRY.x},${ENTRY.y + 18} V470 C440,520 470,560 520,640"/>`,
    `<path class="road" d="M180,300 H240"/>`,
    garden(),
    ballrooms(),
    keep(),
    // Gran Entrada y explanada
    R(ENTRY.x - 40, ENTRY.y - 10, 80, 26),
    `<path class="court" d="M380,418 H500 V470 H380Z"/>`,
    R(250, 410, 112, 58), // cuartel
    R(518, 410, 112, 58), // huéspedes
    // Salón del Pueblo, aparte, al oeste
    R(130, 250, 86, 100),
    R(144, 264, 58, 72, 'court'),
    // Galería Este y Paseo del Sol
    R(640, 286, 52, 28),
    `<path class="sunwalk" d="M692,300 H${DAIS.x - DAIS.r}"/>`,
    dais(occupied),
    `<path class="wall" d="${plateau}"/>`,

    label(440, 60, 'Jardín', { cls: 'lbl lbl-small', size: 13 }),
    label(348, 186, 'Salón de baile', { cls: 'lbl lbl-small', size: 10 }),
    label(532, 186, 'Salón de baile', { cls: 'lbl lbl-small', size: 10 }),
    label(440, 302, 'Palacio', { cls: 'lbl lbl-town', size: 15 }),
    label(440, 318, 'aposentos reales arriba', { cls: 'lbl lbl-small', size: 9 }),
    label(ENTRY.x, ENTRY.y + 6, 'Gran Entrada', { cls: 'lbl lbl-small', size: 10 }),
    label(306, 444, 'Cuartel', { cls: 'lbl lbl-small', size: 11 }),
    label(574, 444, 'Huéspedes', { cls: 'lbl lbl-small', size: 11 }),
    label(173, 364, 'Salón del Pueblo', { cls: 'lbl lbl-small', size: 11 }),
    label(666, 278, 'Galería Este', { cls: 'lbl lbl-small', size: 9 }),
    label((692 + DAIS.x - DAIS.r) / 2, 322, 'Paseo del Sol', { cls: 'lbl lbl-small', size: 9 }),
    label(DAIS.x, DAIS.y - DAIS.r - 12, 'Estrado del Monasterio', { cls: 'lbl lbl-town', size: 13 }),
    label(DAIS.x, DAIS.y + DAIS.r + 20, 'La Puerta Juramentada, cubierta por el monasterio', { cls: 'lbl lbl-small', size: 10 }),
    label(270, 404, 'muelles de carga en los sótanos', { cls: 'lbl lbl-note', size: 9, anchor: 'end' }),
    label(480, 600, 'Subida desde la ciudad', { cls: 'lbl lbl-note', size: 11, anchor: 'start' }),
    occupied
      ? [
          `<rect class="occupied-veil" width="1000" height="640"/>`,
          `<circle class="void-glow" cx="440" cy="300" r="150"/>`,
          label(760, 560, 'En manos de los Fusionados', { cls: 'lbl lbl-alert', size: 13 }),
        ].join('')
      : '',
    compass(935, 570, 28),
    cartouche(150, 590, 'Palacio', 'Kholinar · vista desde arriba'),
    frame(1000, 640),
  ].join('');
}

const base = { width: 1000, height: 640, hotspots: [] };
/** Modelo 3D (js/content/roshar/3d/palacio-kholinar.js): la vista que se abre primero. */
const scene = (options) => ({ load: () => import('./3d/palacio-kholinar.js'), options });


export default {
  id: 'palacio-kholinar',
  parent: 'kholinar',
  kind: 'edificio',
  view: 'map',
  name: 'Palacio de Kholinar',
  summary:
    'La residencia de los reyes de Alezkar, sobre una meseta en el norte de Kholinar. Del lado este, unido por el Paseo del Sol, está el Estrado del Monasterio: la plataforma de la Puerta Juramentada.',
  facts: [
    'Residencia real de la dinastía Kholin',
    'Jardín al norte, al que dan los dos salones de baile',
    'La cámara que parece un salón del trono es el control de la Puerta Juramentada',
    'Aposentos reales en los pisos altos; muelles de carga en los sótanos',
  ],
  books: ['El Archivo de las Tormentas'],
  map: { ...base, theme: THEMES.rosharTerrain, art: () => art(), scene: scene({ look: 'peace' }) },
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
      map: { ...base, theme: THEMES.rosharOccupied, art: () => art({ occupied: true }), scene: scene({ look: 'occupied' }) },
    },
    {
      from: 'viento-verdad',
      summary: 'El palacio de los reyes alezi sigue en manos de los Fusionados.',
      facts: ['Ocupado por los Fusionados', 'Sin luz tormentosa, la Puerta Juramentada no funciona'],
    },
  ],
};
