/**
 * Línea del tiempo global del Cosmere.
 *
 * Cada "momento" es una parada en el deslizador de la parte inferior. Están
 * ordenados del más antiguo al más reciente: el orden de este arreglo ES el
 * orden cronológico. Para agregar un momento nuevo, insertalo en la posición
 * que le corresponde; los lugares se refieren a los momentos por su `id`.
 *
 * La cronología del Cosmere entre mundos es aproximada.
 */
export const MOMENTS = [
  {
    id: 'imperio-final',
    label: 'Era del Imperio Final',
    short: 'Imperio Final',
    description:
      'Scadrial vive bajo el Lord Legislador (Nacidos de la Bruma, Era 1). Aproximadamente en la misma época transcurren Elantris y El aliento de los dioses. En Roshar todavía faltan siglos para El camino de los reyes.',
  },
  {
    id: 'era-2',
    label: 'Guerra de la Venganza',
    short: 'Era 2',
    description:
      'Siglos después, Scadrial ha sido rehecho y la Cuenca de Elendel vive su revolución industrial (Nacidos de la Bruma, Era 2). En Roshar, los altos príncipes alezi combaten en las Llanuras Quebradas (El camino de los reyes, Palabras radiantes).',
  },
  {
    id: 'tormenta-eterna',
    label: 'La Tormenta Eterna',
    short: 'Tormenta Eterna',
    description:
      'Llega la Tormenta Eterna y comienza una nueva Desolación en Roshar (Juramentada, El ritmo de la guerra). En Scadrial transcurre, aproximadamente, El metal perdido.',
  },
];
