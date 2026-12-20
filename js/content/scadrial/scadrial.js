import { THEMES } from '../themes.js';
import {
  coast, trail, circlePts, landmass, regionLabel, seaLabel, label, townDot, mountains, mountainChain,
  volcano, speckle, insideEllipse, graticule, compass, cartouche, frame,
} from '../../art/svg.js';

/* ---------- Era 1: el Imperio Final ---------- */

const EMPIRE = [
  [120, 210], [220, 118], [380, 84], [560, 74], [720, 98], [860, 154], [925, 262], [902, 392],
  [822, 500], [662, 560], [482, 575], [302, 548], [172, 470], [102, 352],
];

function empireArt() {
  const inLand = (x, y) => insideEllipse(x, y, 510, 325, 390, 230);
  return [
    graticule(1000, 640),
    `<circle class="sun-haze" cx="880" cy="70" r="150"/><circle class="sun-haze" cx="880" cy="70" r="80"/>`,
    landmass(coast(EMPIRE, { seed: 'imperio', depth: 4, amount: 0.14 })),
    speckle('ceniza', 700, inLand, { cls: 'ash', r: [0.6, 2] }),
    [[300, 210, 16], [690, 175, 18], [770, 420, 15], [255, 430, 14], [540, 480, 13], [615, 145, 12], [400, 160, 12], [820, 300, 13]]
      .map(([x, y, s]) => volcano(x, y, s))
      .join(''),
    `<path class="border" d="${trail([[330, 90], [380, 260], [300, 540]], { seed: 'd1' })}"/>`,
    `<path class="border" d="${trail([[700, 100], [640, 280], [720, 540]], { seed: 'd2' })}"/>`,
    `<path class="border" d="${trail([[110, 250], [500, 210], [920, 240]], { seed: 'd3' })}"/>`,
    `<path class="border" d="${trail([[160, 450], [500, 440], [860, 460]], { seed: 'd4' })}"/>`,
    regionLabel(510, 140, 'Dominio Norte', { size: 13 }),
    regionLabel(520, 400, 'Dominio Central', { size: 13 }),
    regionLabel(510, 515, 'Dominio Sur', { size: 13 }),
    regionLabel(790, 330, 'Dominio Este', { size: 13 }),
    regionLabel(220, 300, 'Dominio Oeste', { size: 13 }),
    townDot(205, 345, 'Fadrex', { size: 13 }),
    seaLabel(520, 46, 'Terris, más al norte', { size: 14 }),
    label(300, 182, 'Montes de Ceniza', { cls: 'lbl lbl-small', size: 12 }),
    label(500, 612, 'La ceniza cae del cielo y las brumas cubren todo cada noche', { cls: 'lbl lbl-note', size: 14 }),
    compass(915, 560, 30),
    cartouche(150, 58, 'Scadrial', 'El Imperio Final'),
    frame(1000, 640),
  ].join('');
}

/* ---------- Era 2: la Cuenca de Elendel ---------- */

const NORTH_LAND = [
  [-40, -40], [1040, -40], [1040, 520], [900, 540], [760, 512], [600, 548], [440, 520], [280, 550], [120, 520], [-40, 540],
];
const BASIN = { x: 500, y: 290, rx: 250, ry: 170 };

function basinArt() {
  const ring = circlePts(BASIN.x, BASIN.y, BASIN.rx, BASIN.ry, 24);
  const basin = coast(circlePts(BASIN.x, BASIN.y, BASIN.rx - 20, BASIN.ry - 16, 14), { seed: 'cuenca', depth: 2, amount: 0.08 });
  const rails = [[[500, 290], [330, 220], [140, 160], [-10, 120]], [[500, 290], [680, 230], [880, 150], [1010, 110]], [[500, 290], [560, 400], [640, 500]], [[500, 290], [380, 380], [260, 470]]]
    .map((pts, i) => {
      const d = trail(pts, { seed: `riel${i}`, depth: 2, amount: 0.06 });
      return `<path class="rail-bed" d="${d}"/><path class="rail" d="${d}"/>`;
    })
    .join('');
  return [
    graticule(1000, 640),
    landmass(coast(NORTH_LAND, { seed: 'scadrial-2', depth: 4, amount: 0.1 })),
    `<path class="land-hi" d="${basin}"/>`,
    speckle('campos', 260, (x, y) => insideEllipse(x, y, BASIN.x, BASIN.y, BASIN.rx - 30, BASIN.ry - 26), { cls: 'field', r: [2, 5] }),
    `<path class="river-thin" d="${trail([[330, 160], [420, 240], [500, 290], [610, 360], [700, 420]], { seed: 'rio' })}"/>`,
    rails,
    mountainChain(ring, { seed: 'anillo', size: 12, step: 22, closed: true }),
    mountains(150, 300, { count: 9, spreadX: 70, spreadY: 90, seed: 'asperos', size: 9 }),
    mountains(860, 330, { count: 8, spreadX: 60, spreadY: 80, seed: 'asperos-e', size: 9 }),
    [[380, 230], [620, 220], [430, 360], [600, 370], [700, 290]].map(([x, y]) => townDot(x, y, '')).join(''),
    regionLabel(160, 210, 'Los Ásperos', { size: 14 }),
    regionLabel(850, 220, 'Los Ásperos', { size: 14 }),
    label(500, 100, 'Cuenca de Elendel', { cls: 'lbl lbl-note', size: 16 }),
    seaLabel(500, 585, 'Océano', { size: 16 }),
    label(500, 612, '↓ Más allá del mar, el Continente Sur', { cls: 'lbl lbl-note', size: 13 }),
    compass(915, 560, 30),
    cartouche(150, 58, 'Scadrial', 'La Cuenca de Elendel'),
    frame(1000, 640),
  ].join('');
}

export default {
  id: 'scadrial',
  parent: 'cosmere',
  kind: 'planeta',
  view: 'map',
  name: 'Scadrial',
  summary: 'El mundo de la alomancia, la feruquimia y la hemalurgia.',
  facts: ['Esquirlas: Conservación y Ruina'],
  books: ['Nacidos de la Bruma'],
  states: [
    {
      to: 'imperio-final',
      summary:
        'El Imperio Final del Lord Legislador: cielo rojizo, lluvia de ceniza y brumas cada noche. Las plantas son marrones y los skaa viven esclavizados.',
      facts: ['Esquirlas: Conservación y Ruina', 'Gobernante: el Lord Legislador', 'Capital: Luthadel', 'Magia: alomancia, feruquimia y hemalurgia'],
      books: ['El Imperio Final', 'El Pozo de la Ascensión', 'El Héroe de las Eras'],
      globe: {
        radius: 6.4, seed: 'scadrial', sea: ['#1b1410', '#3a2b20'], land: ['#3b2f28', '#6b5848'],
        seaLevel: 0.44, ash: 0.6, ashColor: '#17110e', clouds: { color: '#5a4a40', amount: 0.5 }, atmosphere: '#d0602e',
      },
      map: { width: 1000, height: 640, theme: THEMES.scadrialAsh, art: empireArt, hotspots: [{ place: 'luthadel', x: 510, y: 330 }] },
    },
    {
      from: 'era-2',
      summary:
        'Tras la Catacendre, Sazed rehízo el mundo como Armonía. Siglos después, la Cuenca de Elendel vive una revolución industrial: ferrocarriles, electricidad y alomancia.',
      facts: ['Esquirla: Armonía (Conservación y Ruina unidas)', 'Capital: Elendel', 'Magia: alomancia, feruquimia y hemalurgia'],
      books: ['Aleación de ley', 'Sombras de identidad', 'Brazales de duelo', 'El metal perdido'],
      globe: {
        radius: 6.4, seed: 'scadrial', sea: ['#0a2a4f', '#2b6fa1'], land: ['#3f6b3a', '#b0a070'],
        seaLevel: 0.48, ice: 0.1, clouds: { color: '#ffffff', amount: 0.3 }, atmosphere: '#8fc4ff',
      },
      map: { width: 1000, height: 640, theme: THEMES.scadrialHarmony, art: basinArt, hotspots: [{ place: 'elendel', x: 500, y: 290 }] },
    },
    {
      from: 'tormenta-eterna',
      summary: 'La época de El metal perdido: Elendel enfrenta la amenaza del Grupo y de un dios extraño, Trell.',
    },
  ],
};
