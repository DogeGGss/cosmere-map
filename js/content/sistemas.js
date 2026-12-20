/**
 * Sistemas estelares del Cosmere. Cada sistema tiene una estrella, sus
 * planetas en orden desde el sol, cinturones y, a veces, una segunda
 * estrella. Las posiciones entre sistemas siguen el mapa estelar oficial
 * (Arcanum Unbounded): Roshar, Sel y Nalthis cerca entre sí, Scadrial al
 * lado de Roshar, Taldain y Threnody lejos, Drominad hacia la Cicatriz.
 * Fuente: la Coppermind (sistemas de Roshar, Scadrial, Sel, Nalthis,
 * Taldain, Threnody, Drominad y UTol).
 *
 * Cuerpos de `system.bodies`:
 *   { place: 'roshar' }  un planeta con página propia; órbita, tamaño y
 *                        lunas vienen de su campo `space`.
 *   { name, type, orbit, radius, colors, moons, rings, note }  un cuerpo sin
 *                        página: se ve y tiene nombre, pero no se entra.
 *     type: 'rocoso' | 'gigante' | 'enano' | 'estrella'
 * Cinturones: { inner, outer, type: 'asteroides' | 'cometas' }.
 * `orbit` se mide desde la estrella, en unidades de la escena.
 */

const giant = (name, orbit, radius, colors, extra = {}) => ({ name, type: 'gigante', orbit, radius, colors, ...extra });

export default [
  {
    id: 'sistema-roshar',
    parent: 'cosmere',
    kind: 'sistema',
    view: 'cosmos',
    name: 'Sistema de Roshar',
    short: 'Roshar',
    tagline: 'Roshar Mayor · 13 planetas',
    summary:
      'También llamado Roshar Mayor. Un gran sol blanco con tres planetas rocosos (Ashyn, Roshar y Braize), un cinturón de asteroides y diez gigantes gaseosos. Khriss dice que, comparado con el vacío sistema de Scadrial, este siempre parece abarrotado.',
    facts: [
      'Esquirlas: Honor, Cultivación y Odium (luego Retribución)',
      'Tres planetas habitados o con vida: Ashyn, Roshar y Braize',
      'Roshar tiene tres lunas: Salas, Nomon y Mishim',
      'Los diez gigantes llevan números vorin: Jes, Nan, Chach, Vev, Palah, Shash, Betab, Kak, Tanat e Ishi',
      'En la constelación del Caballero',
    ],
    books: ['El Archivo de las Tormentas'],
    system: {
      position: [-308, -20, 260],
      star: { name: 'Sol de Roshar', color: '#f2f5ff', size: 5 },
      belts: [{ inner: 33, outer: 38, type: 'asteroides' }],
      bodies: [
        { place: 'ashyn' },
        { place: 'roshar' },
        { place: 'braize' },
        giant('Jes', 44, 2.6, ['#c9b48a', '#e8dcc0', '#a08a64']),
        giant('Nan', 50, 3.0, ['#8aa6c9', '#c8d8ea', '#5a7aa0']),
        giant('Chach', 56, 2.8, ['#c98a6a', '#e8c0a0', '#8a5a40']),
        giant('Vev', 62, 3.4, ['#9ac9a8', '#d8eadc', '#5a8a6a']),
        giant('Palah', 68, 3.2, ['#c9c08a', '#eae4c0', '#9a8a50']),
        giant('Shash', 74, 2.9, ['#b08ac9', '#dcc8ea', '#7a5a9a']),
        giant('Betab', 80, 3.6, ['#8ac0c9', '#c8e4ea', '#4a8a96']),
        giant('Kak', 86, 2.7, ['#c9a08a', '#eacdc0', '#966a5a']),
        giant('Tanat', 92, 3.1, ['#a0a8c9', '#d0d6ea', '#6a729a']),
        giant('Ishi', 98, 2.8, ['#c9c9c9', '#ececec', '#8a8a8a']),
      ],
    },
  },
  {
    id: 'sistema-scadrial',
    parent: 'cosmere',
    kind: 'sistema',
    view: 'cosmos',
    name: 'Sistema de Scadrial',
    short: 'Scadrial',
    tagline: '1 mundo habitado · 2 gigantes',
    summary:
      'Un sol amarillo con un solo mundo habitado. Scadrial no existía antes de la Fragmentación: lo crearon Conservación y Ruina. Más afuera hay dos gigantes gaseosos, un cinturón de cometas y dos planetas enanos.',
    facts: [
      'Esquirlas: Conservación y Ruina, unidas en Armonía',
      'Scadrial es el primer planeta y no tiene luna',
      'Aagal Nod, "el Ojo Cercano": gigante azul con al menos seis lunas',
      'Aagal Uch, "el Ojo Lejano": gigante rojo con anillos',
      'El sistema más cercano es el de Roshar',
    ],
    books: ['Nacidos de la Bruma'],
    system: {
      position: [-16, 30, 32],
      star: { name: 'Sol de Scadrial', color: '#ffe9b8', size: 4 },
      belts: [{ inner: 50, outer: 56, type: 'cometas' }],
      bodies: [
        { place: 'scadrial' },
        giant('Aagal Nod', 30, 4.2, ['#3a6fd8', '#9cc4ff', '#1f3f8a'], { moons: 6, note: 'El Ojo Cercano · 6 lunas' }),
        giant('Aagal Uch', 42, 3.6, ['#c84a3a', '#f0a080', '#7a2418'], { moons: 5, rings: '#e0b49a', note: 'El Ojo Lejano · anillos' }),
        { name: 'Enano I', type: 'enano', orbit: 62, radius: 0.6, colors: ['#8a8070', '#b0a898'] },
        { name: 'Enano II', type: 'enano', orbit: 68, radius: 0.5, colors: ['#7a8090', '#a0a8b8'] },
      ],
    },
  },
  {
    id: 'sistema-sel',
    parent: 'cosmere',
    kind: 'sistema',
    view: 'cosmos',
    name: 'Sistema de Sel',
    short: 'Sel',
    tagline: 'Mashe · 4 planetas',
    summary:
      'La estrella Mashe (por el aon Ashe, "luz") tiene cuatro planetas y un planeta enano. Sel, el segundo, es el único habitado. Es el sistema más cercano a Roshar.',
    facts: [
      'Esquirlas: Devoción y Dominio, ambas fragmentadas',
      'Donne: árido, caluroso y con tormentas de polvo',
      'Sel tiene una luna, Oem, de un blanco azulado',
      'Ky y Ralen son gigantes gaseosos; Ralen es el mayor',
    ],
    books: ['Elantris', 'El alma del emperador'],
    system: {
      position: [-276, 50, 502],
      star: { name: 'Mashe', color: '#fff1c8', size: 4 },
      belts: [{ inner: 21, outer: 24, type: 'asteroides' }, { inner: 44, outer: 48, type: 'cometas' }],
      bodies: [
        { name: 'Donne', type: 'rocoso', orbit: 10, radius: 1.2, colors: ['#8a6a4a', '#d0a878'], note: 'Árido y con tormentas de polvo' },
        { place: 'sel' },
        giant('Ky', 29, 3.0, ['#9a8ac0', '#d8d0ea', '#6a5a8a'], { moons: 4, note: 'Kii · 4 lunas' }),
        giant('Ralen', 38, 4.0, ['#c0a46a', '#eadcb0', '#8a6a3a'], { moons: 5, rings: '#d8c8a0', note: 'Raa · 5 lunas y anillos' }),
        { name: 'Enano', type: 'enano', orbit: 52, radius: 0.5, colors: ['#8a8a9a', '#b8b8c8'] },
      ],
    },
  },
  {
    id: 'sistema-nalthis',
    parent: 'cosmere',
    kind: 'sistema',
    view: 'cosmos',
    name: 'Sistema de Nalthis',
    short: 'Nalthis',
    tagline: '3 planetas · cinturón de cometas',
    summary:
      'Un sol amarillo, como los de Scadrial y Sel. Además de Nalthis hay un gigante gaseoso rojo y un pequeño planeta violeta, ambos con nombres al estilo de los Retornados. Muy visitado por los viajeros entre mundos: hay hasta un control de aduana junto a su perpendicularidad.',
    facts: [
      'Esquirla: Dotación',
      'Nalthis tiene una luna, Rrendos',
      'Farkeeper the Bright: gigante rojo con al menos seis lunas',
      'Nightstar the Hidden: pequeño planeta violeta, más allá está el cinturón de cometas',
      'En la constelación del Dador; su vecino más cercano es Sel',
    ],
    books: ['El aliento de los dioses'],
    system: {
      position: [-126, -50, 468],
      star: { name: 'Sol de Nalthis', color: '#ffeab0', size: 4 },
      belts: [{ inner: 48, outer: 53, type: 'cometas' }],
      bodies: [
        { place: 'nalthis' },
        giant('Farkeeper the Bright', 26, 4.2, ['#c8503a', '#f0a888', '#8a2a1a'], { moons: 6, note: 'Gigante rojo · 6 lunas' }),
        { name: 'Nightstar the Hidden', type: 'rocoso', orbit: 42, radius: 1.1, colors: ['#5a3a8a', '#a080d8'], note: 'Pequeño y violeta' },
      ],
    },
  },
  {
    id: 'sistema-taldain',
    parent: 'cosmere',
    kind: 'sistema',
    view: 'cosmos',
    name: 'Sistema de Taldain',
    short: 'Taldain',
    tagline: 'Estrella doble',
    summary:
      'Un sistema binario: AisDa, una supergigante blanco azulada, y el Ojo de Ridos, una enana blanca tenue envuelta en el Anillo de Partículas. Taldain está en un punto de Lagrange entre las dos: el Lado Diurno mira siempre a AisDa y el Lado Oscuro, a Ridos. Todo parece diseñado a propósito, seguramente por Autonomía.',
    facts: [
      'Esquirla: Autonomía',
      'Taldain es el único planeta del sistema',
      'Su luna, Nizh Da, tiene una órbita polar sobre la línea del crepúsculo',
      'Ridos emite pulsos de luz e Investidura cada siete órbitas de Nizh Da',
    ],
    books: ['Arena blanca'],
    system: {
      position: [-576, -40, -114],
      star: { name: 'AisDa', color: '#cfe0ff', size: 8 },
      bodies: [
        { place: 'taldain' },
        { name: 'Ojo de Ridos', type: 'estrella', orbit: 40, radius: 1.3, colors: ['#e8eeff', '#ffffff'], period: 'taldain', dust: true, note: 'Enana blanca · Anillo de Partículas' },
      ],
    },
  },
  {
    id: 'sistema-threnody',
    parent: 'cosmere',
    kind: 'sistema',
    view: 'cosmos',
    name: 'Sistema de Threnody',
    short: 'Threnody',
    tagline: '4 planetas · cantos de duelo',
    summary:
      'Casi todos sus cuerpos llevan nombres de cantos fúnebres. Aquí Odium y Ambición se enfrentaron en el espacio vacío: Ambición quedó herida de muerte y varios planetas que existían fueron destruidos. Ninguna Esquirla vive en el sistema.',
    facts: [
      'Monodia, Elegía (con su luna Coronach), Threnody y Pureza',
      'Pureza es mucho más grande y está muy lejos de los otros tres',
      'Threnody no tiene luna',
      'La herida de Ambición explica en parte la Investidura retorcida de Threnody',
    ],
    books: ['Sombras por silencio en los bosques del infierno'],
    system: {
      position: [-700, 60, -744],
      star: { name: 'Sol de Threnody', color: '#ffd8b0', size: 4 },
      bodies: [
        { name: 'Monodia', type: 'rocoso', orbit: 10, radius: 1.1, colors: ['#6a5a50', '#a08a78'], note: 'El más cercano al sol' },
        { name: 'Elegía', type: 'rocoso', orbit: 16, radius: 1.3, colors: ['#4a5a6a', '#8a9aa8'], moons: [{ name: 'Coronach', radius: 0.3, distance: 2.6, color: '#b8b0a8' }] },
        { place: 'threnody' },
        giant('Pureza', 60, 4.6, ['#d8e0e8', '#ffffff', '#a8b8c8'], { note: 'Muy grande y lejana' }),
      ],
    },
  },
  {
    id: 'sistema-drominad',
    parent: 'cosmere',
    kind: 'sistema',
    view: 'cosmos',
    name: 'Sistema Drominad',
    short: 'Drominad',
    tagline: '7 planetas · 4 con océanos',
    summary:
      'Siete planetas y un cinturón de asteroides. Los cuatro de la zona habitable están cubiertos de agua, y según Khriss tres tienen sociedades humanas: más que ningún otro sistema. En la carta estelar se nombran con números al estilo eelakin.',
    facts: [
      'Primero del Sol tiene una luna: Primero del Primero',
      'El Ojo de Patji es una perpendicularidad muy codiciada',
      'Cuarto del Sol tiene anillos; después viene el cinturón de asteroides',
      'Quinto, Sexto y Séptimo son gigantes gaseosos con lunas',
      'Está a menos de un año de viaje de Lumar',
    ],
    books: ['Sexto del Ocaso'],
    system: {
      position: [490, 20, 364],
      star: { name: 'Sol de Drominad', color: '#fff4d0', size: 4.5 },
      belts: [{ inner: 31, outer: 35, type: 'asteroides' }],
      bodies: [
        { place: 'primero-del-sol' },
        { name: 'Segundo del Sol', type: 'rocoso', orbit: 17, radius: 1.2, colors: ['#1a5a8a', '#4aa0c8'], note: 'Océanos; quizás habitado' },
        { name: 'Tercero del Sol', type: 'rocoso', orbit: 22, radius: 0.9, colors: ['#1a6a7a', '#5ab0b8'], note: 'El más pequeño' },
        { name: 'Cuarto del Sol', type: 'rocoso', orbit: 27, radius: 1.5, colors: ['#1a4a7a', '#5a90c8'], rings: '#c8d8e8', note: 'Océanos y anillos' },
        giant('Quinto del Sol', 42, 3.4, ['#c8a46a', '#ead8b0', '#8a6a3a'], { moons: 3, rings: '#e0d0b0', note: '3 lunas y anillos' }),
        giant('Sexto del Sol', 52, 4.4, ['#6aa0c8', '#c0dcea', '#3a6a8a'], { moons: 4, rings: '#c8dcea', note: 'El mayor · 4 lunas y anillos' }),
        giant('Séptimo del Sol', 62, 3.2, ['#8ac8b0', '#d0eadc', '#4a8a72'], { moons: 4, note: '4 lunas' }),
      ],
    },
  },
  {
    id: 'sistema-lumar',
    parent: 'cosmere',
    kind: 'sistema',
    view: 'cosmos',
    name: 'Sistema de Lumar',
    short: 'Lumar',
    tagline: 'Un mundo con doce lunas',
    summary:
      'No se sabe en qué sistema está Lumar ni qué otros planetas lo acompañan. Fue un rincón olvidado del Cosmere hasta que las grandes potencias empezaron a depender de los aethers. Desde la perpendicularidad de Drominad se llega en alrededor de un año de viaje.',
    facts: ['Doce lunas inmóviles sobre el planeta, cada una con su aether', 'Cerca del sistema Drominad'],
    books: ['Trenza del mar Esmeralda'],
    system: {
      position: [640, -60, 560],
      star: { name: 'Sol de Lumar', color: '#fff0d8', size: 3.5 },
      bodies: [{ place: 'lumar' }],
    },
  },
  {
    id: 'sistema-utol',
    parent: 'cosmere',
    kind: 'sistema',
    view: 'cosmos',
    name: 'Sistema de UTol',
    short: 'UTol',
    tagline: 'Dos planetas gemelos',
    summary:
      'Un sol grande y rojo anaranjado. Komashi y UTol forman un par: giran uno alrededor del otro mientras orbitan juntos la estrella. Cerca de aquí Virtuosidad se fragmentó a sí misma.',
    facts: [
      'Komashi: el mundo de Yumi y de los hijo',
      'UTol: casi todo océano, habitado por los sho del',
      'Virtuosidad dejó Esquirlas menores en Komashi',
    ],
    books: ['Yumi y el pintor de pesadillas'],
    system: {
      position: [300, -30, -360],
      star: { name: 'Sol de UTol', color: '#ffb070', size: 6 },
      bodies: [{ place: 'komashi' }],
    },
  },
  {
    id: 'sistema-canticle',
    parent: 'cosmere',
    kind: 'sistema',
    view: 'cosmos',
    name: 'Sistema de Canticle',
    short: 'Canticle',
    tagline: 'Un sol que quema',
    summary:
      'No se sabe si hay otros planetas junto a Canticle. Su estrella está muy Investida: baña al pequeño planeta con una luz abrasadora que se refleja en sus enormes anillos.',
    facts: ['Canticle mide apenas unos 160 km de radio', 'Sus anillos emiten Investidura incluso en el lado oscuro'],
    books: ['El hombre iluminado'],
    system: {
      position: [-380, -80, -560],
      star: { name: 'Sol de Canticle', color: '#ffd090', size: 5 },
      bodies: [{ place: 'canticle' }],
    },
  },
  {
    id: 'sistema-yolen',
    parent: 'cosmere',
    kind: 'sistema',
    view: 'cosmos',
    name: 'Sistema de Yolen',
    short: 'Yolen',
    tagline: 'El origen · ubicación desconocida',
    summary:
      'El sistema donde aparecieron los primeros humanos y donde Adonalsium fue fragmentado. Khriss escribe que está "envuelto y oculto" en algún lugar del Cosmere: su posición aquí es solo simbólica.',
    facts: ['Mundo natal de los primeros Recipientes, de Hoid y de Frost'],
    books: [],
    system: {
      position: [120, 140, -860],
      star: { name: 'Sol de Yolen', color: '#e8e0ff', size: 4 },
      bodies: [{ place: 'yolen' }],
    },
  },
];
