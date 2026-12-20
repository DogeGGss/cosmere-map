/**
 * La raíz: la vista espacial. Los sistemas estelares están en sistemas.js;
 * cada planeta dice en qué sistema está con `parent` y su órbita con `space`.
 * `decor` son cosas que se ven en el espacio pero no se visitan.
 */
export default {
  id: 'cosmere',
  kind: 'cosmos',
  view: 'cosmos',
  name: 'El Cosmere',
  summary:
    'Un universo compartido. Hace miles de años, Adonalsium fue fragmentado en dieciséis Esquirlas; sus portadores se dispersaron por las estrellas y dieron forma a mundos muy distintos. Cada luz es un sistema estelar: entrá en uno para ver sus planetas y sus lunas.',
  facts: [
    'Tres Reinos: Físico, Cognitivo y Espiritual',
    'Dieciséis Esquirlas de Adonalsium',
    'Las posiciones siguen el mapa estelar oficial del Cosmere',
    'Hoid, el viajero, aparece en casi todos los mundos',
  ],
  decor: [
    {
      name: 'La Cicatriz',
      tagline: 'Cúmulo de estrellas rojas',
      position: [760, 120, -500],
      note: 'También llamada Cinturón de Estrellas o la Cicatriz de Taln. Sus estrellas se ven rojas desde varios mundos.',
    },
  ],
};
