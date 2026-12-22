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
    'El universo que comparten las novelas de fantasía de Brandon Sanderson. Cada saga pasa en un mundo distinto, y todos están conectados. Cada luz es un sol con sus planetas: tocá uno para acercarte.',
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
