# Cómo agregar contenido

Todo el contenido vive en `js/content/`. El motor no sabe nada del Cosmere: lee estos archivos.

## 1. Las épocas (`js/content/timeline.js`)

Una lista ordenada de la más antigua a la más reciente. Cada época tiene:

```js
{ id: 'era-2', label: 'Guerra de la Venganza', short: 'Era 2', description: '…' }
```

Para agregar una época, insertala en su lugar cronológico. Los lugares se refieren a las épocas por su `id`.

## 2. Un lugar

Cada lugar es un objeto. Ejemplo mínimo (una ciudad con mapa):

```js
export default {
  id: 'kholinar',          // único; también va en la dirección: #/kholinar
  parent: 'alezkar',       // dentro de qué lugar está
  kind: 'ciudad',          // cosmos | planeta | region | ciudad | edificio
  view: 'map',
  name: 'Kholinar',
  summary: 'Texto corto…',
  facts: ['Dato 1', 'Dato 2'],
  books: ['El Archivo de las Tormentas'],
  map: { width: 1000, height: 640, theme: THEMES.roshar, art: () => '<svg…>', hotspots: [ … ] },
};
```

Después, importalo y sumalo a la lista en `js/content/index.js`.

### Cambios en el tiempo: `states`

Un lugar puede cambiar según la época. Cada estado tiene un rango (`from` y/o `to`, ambos incluidos) y **pisa** los campos que nombre:

```js
states: [
  { to: 'imperio-final', summary: 'Antes…' },
  { from: 'era-2', to: 'era-2', summary: 'Durante la guerra…' },
  { from: 'tormenta-eterna', summary: 'Ocupada…', map: mapaOcupado },
],
```

Se puede cambiar cualquier campo: el nombre, el texto, el mapa entero, o el aspecto del planeta (`globe`).

### Lugares que no siempre existen: `lifespan`

```js
lifespan: { to: 'imperio-final' }   // Luthadel: existe hasta el Imperio Final
lifespan: { from: 'era-2' }         // Elendel: existe desde la Era 2
```

Fuera de ese rango, el lugar desaparece de los mapas, y si alguien está mirándolo, ve un aviso con un botón para viajar a una época en la que existe.

### Puntos clicables: `hotspots`

En el mapa de un lugar, cada punto lleva a otro lugar:

```js
hotspots: [
  { place: 'kholinar', x: 380, y: 250 },
  { place: 'llanuras-quebradas', x: 822, y: 266, area: 'M…Z' },   // area: zona que se ilumina
  { place: 'x', x: 10, y: 10, label: 'Otro texto', labelPos: 'above', from: 'era-2' },
]
```

Las coordenadas son las del dibujo (normalmente 1000 × 640). Un punto puede tener su propio rango `from`/`to`. Si el lugar de destino todavía no tiene mapa, el punto se ve gris ("próximamente").

## 3. Dibujar un mapa

`art` es una función que devuelve texto SVG. En `js/art/svg.js` hay herramientas listas:

| Herramienta | Para qué |
|---|---|
| `coast(puntos)` + `landmass(d)` | Una masa de tierra con costa irregular y brillo |
| `trail(puntos)` | Ríos, caminos y fronteras |
| `mountains`, `mountainChain`, `hills`, `volcano` | Relieve |
| `scatter`, `speckle` | Edificios, ceniza, vegetación |
| `label`, `regionLabel`, `seaLabel`, `townDot` | Textos y pueblos |
| `compass`, `cartouche`, `frame`, `graticule` | Rosa de los vientos, título, marco, retícula |
| `crescent` | Formas de media luna (las cuchillas de viento) |

Todo lo aleatorio usa semillas: el mismo código produce siempre el mismo mapa.

Los colores salen del tema (`js/content/themes.js`): cada elemento lleva una clase (`land`, `mtn`, `road`…) y `css/styles.css` lo pinta con los colores del tema.

## 4. Un planeta nuevo

1. Agregalo a `bodies` en `js/content/cosmere.js` con su posición en el espacio.
2. Definí su `globe` (colores, océanos, nubes…). Las opciones están explicadas al principio de `js/art/textures.js`.
3. Si todavía no tiene mapa, alcanza con sumarlo a `js/content/otros-mundos.js`. Cuando tenga mapa, conviene pasarlo a su propia carpeta, como `roshar/` o `scadrial/`.

## Fidelidad

Los datos deberían poder verificarse en los libros o en la Coppermind. Ante la duda, es mejor dejar un dato afuera que inventarlo. La cronología entre mundos es aproximada.
