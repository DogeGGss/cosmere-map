/**
 * Mundos que todavía no tienen mapa. Se ven en el espacio y se puede volar
 * hasta ellos. Cuando uno tenga mapa, conviene moverlo a su propia carpeta
 * (como roshar/ o scadrial/).
 */
export default [
  {
    id: 'yolen',
    parent: 'sistema-yolen',
    space: { orbit: 16, radius: 1.8 },
    kind: 'planeta',
    name: 'Yolen',
    tagline: 'El origen',
    summary: 'El mundo donde comenzó todo: allí Adonalsium fue fragmentado en dieciséis Esquirlas.',
    facts: ['Escenario de la Fragmentación de Adonalsium', 'Mundo natal de Hoid'],
    books: [],
    globe: {
      radius: 6.5, seed: 'yolen', sea: ['#0e0d2a', '#3c3a8a'], land: ['#4a3f6a', '#b3a4e0'],
      seaLevel: 0.5, ice: 0.1, clouds: { color: '#efe8ff', amount: 0.3 }, atmosphere: '#cdbcff',
    },
  },
  {
    id: 'nalthis',
    parent: 'sistema-nalthis',
    space: { orbit: 14, radius: 1.7, moons: [{ name: 'Rrendos', radius: 0.36, distance: 3.6, color: '#c8c0b8' }] },
    kind: 'planeta',
    name: 'Nalthis',
    summary:
      'Un mundo de colores vivos. Cada persona nace con un Aliento que puede entregarse, y los Retornados vuelven de la muerte para ser adorados como dioses.',
    facts: ['Esquirla: Dotación', 'Reinos: Hallandren e Idris', 'Capital de Hallandren: T’Telir', 'Magia: el Despertar'],
    books: ['El aliento de los dioses'],
    globe: {
      radius: 6, seed: 'nalthis', sea: ['#0b3b5c', '#22a3b8'], land: ['#2e7d3a', '#e0b64a'],
      seaLevel: 0.52, ice: 0.08, clouds: { color: '#ffffff', amount: 0.28 }, atmosphere: '#b8f0ff',
    },
  },
  {
    id: 'sel',
    parent: 'sistema-sel',
    space: { orbit: 16, radius: 1.9, moons: [{ name: 'Oem', radius: 0.42, distance: 3.8, color: '#d8e8ff' }] },
    kind: 'planeta',
    name: 'Sel',
    summary: 'Un mundo cuya magia depende de la forma y del lugar. Allí está Elantris, la ciudad de los dioses caída en desgracia.',
    facts: ['Esquirlas: Devoción y Dominio, ambas fragmentadas', 'Reinos: Arelon, Teod y Fjorden', 'AonDor: la magia de los aons'],
    books: ['Elantris', 'El alma del emperador'],
    globe: {
      radius: 6.8, seed: 'sel', sea: ['#0d2547', '#3a6fb0'], land: ['#5d6b3c', '#c2b48a'],
      seaLevel: 0.5, ice: 0.12, clouds: { color: '#f4f2ff', amount: 0.32 }, atmosphere: '#e6e0ff',
    },
  },
  {
    id: 'taldain',
    parent: 'sistema-taldain',
    space: { orbit: 24, radius: 1.7, spin: 0, faceStar: true, moons: [{ name: 'Nizh Da', radius: 0.34, distance: 3.6, color: '#d0d4dc', polar: true }] },
    kind: 'planeta',
    name: 'Taldain',
    summary: 'Una mitad del planeta vive en un día perpetuo sobre desiertos de arena blanca; la otra, en noche eterna.',
    facts: ['Esquirla: Autonomía', 'Lado Diurno y Lado Oscuro', 'Maestros de la Arena: la arena responde al agua'],
    books: ['Arena blanca'],
    globe: {
      radius: 6, seed: 'taldain', sea: ['#4b5b6a', '#7d8c95'], land: ['#cfc7b2', '#f6f2e8'],
      seaLevel: 0.3, darkside: true, atmosphere: '#fff1d6',
    },
  },
  {
    id: 'threnody',
    parent: 'sistema-threnody',
    space: { orbit: 24, radius: 1.6 },
    kind: 'planeta',
    name: 'Threnody',
    summary: 'Un mundo sombrío marcado por el choque entre Odium y Ambición. En sus bosques acechan las Sombras.',
    facts: ['Marcado por la herida de la Esquirla Ambición', 'Las Sombras atacan ante la sangre derramada o el fuego'],
    books: ['Sombras por silencio en los bosques del infierno'],
    globe: {
      radius: 5.5, seed: 'threnody', sea: ['#05121a', '#0f2b33'], land: ['#13251a', '#3d4d35'],
      seaLevel: 0.45, clouds: { color: '#6c7a76', amount: 0.45 }, atmosphere: '#7d8f88',
    },
  },
  {
    id: 'primero-del-sol',
    parent: 'sistema-drominad',
    space: { orbit: 12, radius: 1.5, moons: [{ name: 'Primero del Primero', radius: 0.34, distance: 3.2, color: '#c8ccd4' }] },
    kind: 'planeta',
    name: 'Primero del Sol',
    summary: 'Un archipiélago selvático y letal. Los tramperos sobreviven gracias a las aves aviar, que otorgan dones a quien las lleva.',
    facts: ['Islas de selva peligrosa', 'Aviar: aves que otorgan habilidades'],
    books: ['Sexto del Ocaso'],
    globe: {
      radius: 5, seed: 'primero', sea: ['#053a4a', '#1aa3a8'], land: ['#1f6b3a', '#5aa84a'],
      seaLevel: 0.6, freq: 2.6, clouds: { color: '#ffffff', amount: 0.3 }, atmosphere: '#9ef0e0',
    },
  },
  {
    id: 'lumar',
    parent: 'sistema-lumar',
    space: { orbit: 16, radius: 1.8, lunar: true },
    kind: 'planeta',
    name: 'Lumar',
    summary: 'Un mundo de mares de esporas bajo doce lunas. Las esporas reaccionan violentamente con el agua.',
    facts: ['Doce lunas, cada una sobre un mar de un color', 'Mar Esmeralda, Mar Carmesí, Mar de Medianoche…'],
    books: ['Trenza del mar Esmeralda'],
    globe: {
      radius: 6, seed: 'lumar', sea: ['#0f2a1d', '#2c6b46'], land: ['#4c4a3a', '#8c8468'],
      seaLevel: 0.64, spores: ['#2fbf71', '#c7313f', '#3a6fd8', '#e0b43a', '#7e3fbf', '#d8d8d8'],
      atmosphere: '#b7ffcf',
    },
  },
  {
    id: 'komashi',
    parent: 'sistema-utol',
    space: { orbit: 22, radius: 1.6, moons: [{ name: 'UTol', radius: 1.5, distance: 6, colors: ['#0c3a6a', '#3a8ac8'], planet: true, note: 'Planeta gemelo, casi todo océano' }] },
    kind: 'planeta',
    name: 'Komashi',
    summary: 'El mundo de Yumi, la joven que invoca espíritus, y del pintor que enfrenta pesadillas.',
    facts: ['Los yoki-hijo invocan espíritus apilando piedras'],
    books: ['Yumi y el pintor de pesadillas'],
    globe: {
      radius: 5.5, seed: 'komashi', sea: ['#13233f', '#3b5aa6'], land: ['#5a6b4e', '#a69a74'],
      seaLevel: 0.5, clouds: { color: '#ffffff', amount: 0.3 }, atmosphere: '#ffd6a0',
    },
  },
  {
    id: 'canticle',
    parent: 'sistema-canticle',
    space: { orbit: 12, radius: 0.8, rings: '#ffb070', ringScale: 3.4 },
    kind: 'planeta',
    name: 'Canticle',
    summary: 'Un planeta abrasado por un sol mortal. Sus habitantes deben moverse sin descanso para escapar del amanecer.',
    facts: ['El sol quema todo lo que toca al salir'],
    books: ['El hombre iluminado'],
    globe: {
      radius: 5, seed: 'canticle', sea: ['#110402', '#3a1206'], land: ['#2a0e06', '#7a3010'],
      seaLevel: 0.4, cracks: '#ff8a2a', darkside: true, atmosphere: '#ff9a3c',
    },
  },
  {
    id: 'ashyn',
    parent: 'sistema-roshar',
    kind: 'planeta',
    name: 'Ashyn',
    tagline: 'Las Salas Tranquilinas',
    timeline: 'roshar',
    space: { orbit: 13, radius: 1.5, tilt: 0.45 },
    summary:
      'El planeta más cercano al sol de Roshar, antes llamado Alaswha. Un cataclismo, probablemente causado por el mal uso de las Potencias, arrasó su superficie: la mayoría de sus habitantes huyó a Roshar y el resto vive en ciudades flotantes en el cielo.',
    facts: [
      'En la mitología vorin, son las Salas Tranquilinas',
      'Su superficie quedó muy volcánica',
      'Su Investidura se manifiesta en enfermedades que otorgan Potencias',
      'Se ve en el cielo de Roshar',
    ],
    // lo que une a Ashyn con Roshar se cuenta recién en Juramentada
    states: [
      {
        to: 'guerra-venganza',
        tagline: 'El más cercano al sol',
        summary:
          'El planeta más cercano al sol de Roshar, cubierto de volcanes. Un cataclismo muy antiguo arrasó su superficie, y quienes todavía lo habitan viven en ciudades que flotan en el cielo.',
        facts: ['Su superficie es muy volcánica', 'Ciudades flotantes', 'Enfermedades que dan poderes a quien las tiene', 'Se ve en el cielo de Roshar'],
      },
    ],
    books: ['El Archivo de las Tormentas'],
    globe: {
      radius: 6, seed: 'ashyn', sea: ['#1a0c08', '#4a2214'], land: ['#5a4a40', '#a08a70'],
      seaLevel: 0.42, cracks: '#ff7a2a', clouds: { color: '#c8b8a8', amount: 0.32 }, atmosphere: '#ffb488',
    },
  },
  {
    id: 'braize',
    parent: 'sistema-roshar',
    kind: 'planeta',
    name: 'Braize',
    tagline: 'La Condenación',
    timeline: 'roshar',
    space: { orbit: 28, radius: 1.5 },
    summary:
      'El tercer planeta, frío, yermo y barrido por el viento. Ningún humano vive allí, pero es la morada de Odium y de los Fusionados entre Desolaciones. En la mitología vorin es la Condenación, adonde volvían los Heraldos.',
    facts: [
      'Su nombre viene de Rayse, el primer Recipiente de Odium',
      'Su atmósfera es mucho más tenue que la de Roshar',
      'Tiene un núcleo de un metal que atrae la Investidura y las almas',
      'Se ve en el cielo de Roshar',
    ],
    states: [
      {
        to: 'guerra-venganza',
        tagline: 'Frío y barrido por el viento',
        summary: 'El tercer planeta del sistema, más allá de Roshar: frío, yermo y barrido por el viento. Ningún humano vive allí.',
        facts: ['Su atmósfera es mucho más tenue que la de Roshar', 'Ningún humano lo habita', 'Se ve en el cielo de Roshar'],
      },
      {
        from: 'viento-verdad',
        summary:
          'El tercer planeta, frío, yermo y barrido por el viento. En la mitología vorin es la Condenación, adonde volvían los Heraldos para ser torturados. Con el nuevo Juramento ya no los espera la tortura: Kaladin y los demás Heraldos refugian sus mentes en una visión en paz.',
      },
    ],
    books: ['El Archivo de las Tormentas'],
    globe: {
      radius: 6, seed: 'braize', sea: ['#14121c', '#2e2a3c'], land: ['#4a4656', '#8a8498'],
      seaLevel: 0.35, ice: 0.2, clouds: { color: '#8a7a9a', amount: 0.18, stormy: true }, atmosphere: '#b48aff',
    },
  },
];
