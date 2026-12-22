/**
 * Líneas del tiempo.
 *
 * Cada mundo tiene la suya: estando en Roshar, la barra inferior muestra sólo
 * los momentos de Roshar; en Scadrial, los de Scadrial. Los lugares se
 * refieren a los momentos de SU mundo por `id` (en `states`, `lifespan` y en
 * los puntos del mapa).
 *
 * `cosmere` es la línea general: no se muestra (en el espacio no hay barra,
 * cada mundo conserva su propio momento), pero queda como referencia de qué
 * épocas de cada mundo coinciden (`worlds`). La cronología entre mundos es
 * aproximada.
 *
 * El orden de cada arreglo ES el orden cronológico.
 *
 * `books`: los libros que cuentan ese momento. Con ellos se pregunta hasta
 * dónde leyó cada uno (ver js/core/reading.js): las épocas cuyos libros no
 * leyó quedan bloqueadas. La primera época de cada mundo siempre se ve.
 */
export const TIMELINES = {
  cosmere: {
    name: 'Cosmere',
    moments: [
      {
        id: 'era-1',
        label: 'Era del Imperio Final',
        short: 'Imperio Final',
        description:
          'Scadrial vive bajo el Lord Legislador (Nacidos de la Bruma, Era 1). Más o menos en la misma época transcurren Elantris y El aliento de los dioses. En Roshar es la Era de la Soledad.',
        worlds: { scadrial: 'imperio-final', roshar: 'era-soledad' },
      },
      {
        id: 'era-2',
        label: 'Siglos después',
        short: 'Era 2',
        description:
          'Scadrial fue rehecho y la Cuenca de Elendel vive su revolución industrial (Nacidos de la Bruma, Era 2). En Roshar, los altos príncipes alezi combaten en las Llanuras Quebradas.',
        worlds: { scadrial: 'era-2', roshar: 'guerra-venganza' },
      },
      {
        id: 'desolacion',
        label: 'La Desolación Verdadera',
        short: 'Desolación',
        description:
          'En Roshar llega la Tormenta Eterna y comienza una nueva Desolación. En Scadrial transcurre, aproximadamente, El metal perdido.',
        worlds: { scadrial: 'metal-perdido', roshar: 'tormenta-eterna' },
      },
    ],
  },

  roshar: {
    name: 'Roshar',
    saga: 'El Archivo de las Tormentas',
    moments: [
      {
        id: 'era-soledad',
        label: 'Era de la Soledad',
        short: 'Soledad',
        description:
          'Los siglos que siguen a la Traición de los Caballeros Radiantes. Los Radiantes son una leyenda, Urithiru un mito y las Puertas Juramentadas están selladas. Alezkar está dividida en principados rivales.',
      },
      {
        id: 'guerra-venganza',
        label: 'Guerra de la Venganza',
        short: 'Guerra',
        books: ['El camino de los reyes', 'Palabras radiantes'],
        description:
          'Tras el asesinato del rey Gavilar, los altos príncipes alezi pelean contra los parshendi en las Llanuras Quebradas (El camino de los reyes, Palabras radiantes).',
      },
      {
        id: 'tormenta-eterna',
        label: 'La Tormenta Eterna',
        short: 'Tormenta Eterna',
        books: ['Juramentada'],
        description:
          'Llega la Tormenta Eterna, los parshmenios despiertan como cantores y comienza la Desolación Verdadera. Cae Kholinar y se libra la Batalla del Campo de Thaylen (Juramentada).',
      },
      {
        id: 'ritmo-guerra',
        label: 'La ocupación de Urithiru',
        short: 'Ritmo de la guerra',
        books: ['El ritmo de la guerra'],
        description:
          'Un año después, la guerra se estanca en Emul. Los Fusionados toman Urithiru y dejan a los Radiantes sin su torre (El ritmo de la guerra).',
      },
      {
        id: 'viento-verdad',
        label: 'Los diez días',
        short: 'Viento y verdad',
        books: ['Viento y verdad'],
        description:
          'Diez días de batallas, y el mundo que queda después: Odium se convierte en Retribución, la luz tormentosa se apaga y la Tormenta Eterna cubre Roshar (Viento y verdad).',
      },
    ],
  },

  scadrial: {
    name: 'Scadrial',
    saga: 'Nacidos de la Bruma',
    moments: [
      {
        id: 'imperio-final',
        label: 'El Imperio Final',
        short: 'Era 1',
        books: ['El Imperio Final', 'El Pozo de la Ascensión', 'El Héroe de las Eras'],
        description:
          'Mil años de gobierno del Lord Legislador. Cae ceniza del cielo, la bruma cubre las noches y los skaa viven esclavizados (Nacidos de la Bruma, Era 1).',
      },
      {
        id: 'era-2',
        label: 'La Cuenca de Elendel',
        short: 'Era 2',
        books: ['Aleación de ley', 'Sombras de identidad', 'Brazales de duelo'],
        description:
          'Más de tres siglos después de que Sazed rehiciera el mundo. Ferrocarriles, electricidad y pistolas en la Cuenca de Elendel (Aleación de ley, Sombras de identidad, Brazales de duelo).',
      },
      {
        id: 'metal-perdido',
        label: 'El metal perdido',
        short: 'Metal perdido',
        books: ['El metal perdido'],
        description: 'El cierre de la Era 2 de Nacidos de la Bruma (El metal perdido).',
      },
    ],
  },
};

/** La línea que se usa en lugares sin una propia (el espacio, mundos sin mapa). */
export const DEFAULT_TIMELINE = 'cosmere';
