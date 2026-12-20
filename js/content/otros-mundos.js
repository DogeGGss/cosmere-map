/**
 * Mundos que todavía no tienen mapa. Se ven en el espacio y se puede volar
 * hasta ellos. Cuando uno tenga mapa, conviene moverlo a su propia carpeta
 * (como roshar/ o scadrial/).
 */
export default [
  {
    id: 'yolen',
    parent: 'cosmere',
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
    parent: 'cosmere',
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
    parent: 'cosmere',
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
    parent: 'cosmere',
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
    parent: 'cosmere',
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
    parent: 'cosmere',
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
    parent: 'cosmere',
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
    parent: 'cosmere',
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
    parent: 'cosmere',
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
];
