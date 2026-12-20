/**
 * La raíz: la vista espacial. `bodies` dice qué planetas aparecen y dónde
 * (posición x, y, z en la escena 3D). El aspecto de cada planeta lo define
 * su propio archivo, en el campo `globe`.
 */
export default {
  id: 'cosmere',
  kind: 'cosmos',
  view: 'cosmos',
  name: 'El Cosmere',
  summary:
    'Un universo compartido. Hace miles de años, Adonalsium fue fragmentado en dieciséis Esquirlas; sus portadores se dispersaron por las estrellas y dieron forma a mundos muy distintos.',
  facts: [
    'Tres Reinos: Físico, Cognitivo y Espiritual',
    'Dieciséis Esquirlas de Adonalsium',
    'Hoid, el viajero, aparece en casi todos los mundos',
  ],
  bodies: [
    { place: 'yolen', position: [0, 12, 0] },
    { place: 'roshar', position: [60, -6, 30] },
    { place: 'scadrial', position: [-60, 4, 32] },
    { place: 'sel', position: [-28, -10, -62] },
    { place: 'nalthis', position: [38, 8, -64] },
    { place: 'taldain', position: [98, 6, -18] },
    { place: 'threnody', position: [-100, -6, -18] },
    { place: 'primero-del-sol', position: [-82, 18, -70] },
    { place: 'lumar', position: [8, -12, 86] },
    { place: 'komashi', position: [84, 14, 78] },
    { place: 'canticle', position: [-70, 18, 96] },
  ],
};
