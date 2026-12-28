# Cómo agregar contenido

Todo el contenido vive en `js/content/`. El motor no sabe nada del Cosmere: lee estos archivos.

## 1. Las líneas del tiempo (`js/content/timeline.js`)

Cada mundo tiene **su propia** línea del tiempo: lo que pasa en Scadrial no mueve el reloj de Roshar. Hay tres:

- `cosmere`: la línea global. No se muestra: en el espacio (el Cosmere y los sistemas) no hay barra del tiempo y cada mundo conserva su momento. Sólo sirve para saber qué épocas de cada mundo coinciden (`worlds`).
- `roshar`: Era de la Soledad, Guerra de la Venganza, Tormenta Eterna, Ritmo de la guerra, Viento y verdad.
- `scadrial`: Imperio Final, Era 2, El metal perdido.

Un mundo con una sola época (Nalthis) no lleva línea: no se le muestra la barra ni se pregunta hasta dónde se leyó. Por eso sus fichas no pueden contar nada que el libro revele más adelante.

Cada momento de una línea es:

```js
{ id: 'guerra-venganza', label: 'Guerra de la Venganza', short: 'Guerra', description: '…' }
```

Los momentos de la línea global llevan además `worlds`, que dice en qué momento queda cada mundo cuando se elige ese momento desde el espacio:

```js
{ id: 'era-1', label: 'Era del Imperio Final', worlds: { scadrial: 'imperio-final', roshar: 'era-soledad' } }
```

Un lugar usa la línea de su planeta (o la global, si el planeta no tiene una). Por eso los `from`/`to` de un lugar se escriben con los momentos de **su** mundo: en Roshar, `'tormenta-eterna'`; en Scadrial, `'era-2'`. Para agregar un mundo con línea propia, sumá una entrada a `TIMELINES` con el `id` del planeta.

### Sin spoilers: `saga` y `books`

Cada línea de un mundo lleva `saga` ("El Archivo de las Tormentas") y cada momento, `books`: los libros que lo cuentan. Con eso, la primera vez que alguien entra a un mundo se le pregunta hasta dónde leyó (`js/ui/reading-dialog.js`; se guarda en el navegador, `js/core/reading.js`). Las épocas cuyos libros no leyó quedan con candado: para verlas se le pregunta si ya los leyó, y el buscador no muestra lugares que sólo existen en ellas. La primera época de cada mundo se ve siempre. Al sumar un libro nuevo, agregalo a los `books` de su momento (o creá un momento nuevo).

## Mapas oficiales como guía

Los mapas se orientan con los oficiales (formas, nombres y ubicaciones), pero el dibujo es propio. En los archivos, las coordenadas se suelen escribir en el marco del mapa oficial y se convierten con una función corta (`FE()`, `BA()`, `L()`, `E()`, `O()`), así es fácil corregir un lugar.

## 2. Un lugar

Cada lugar es un objeto. Ejemplo mínimo (una ciudad con mapa):

```js
export default {
  id: 'kholinar',          // único; también va en la dirección: #/kholinar
  parent: 'alezkar',       // dentro de qué lugar está
  kind: 'ciudad',          // cosmos | sistema | planeta | region | ciudad | edificio
  view: 'map',
  name: 'Kholinar',
  summary: 'Texto corto…',
  books: ['El camino de los reyes', 'Palabras radiantes'], // los libros donde aparece, en orden
  map: { width: 1000, height: 640, theme: THEMES.roshar, art: () => '<svg…>', hotspots: [ … ] },
};
```

Después, importalo y sumalo a la lista en `js/content/index.js`. Y corré
`perl tools/precarga.pl`, que lo agrega a los archivos que se piden al entrar (si
te olvidás no se rompe nada: sólo carga un poco más tarde).

### Libros y Esquirlas

El panel de cada lugar dice **en qué libros está** y **qué Esquirlas** tiene su mundo. No hay una lista de datos sueltos: lo importante va en `summary`.

- `books`: los libros en los que aparece ese lugar (no toda la saga). La saga sale sola de la línea del tiempo de su mundo. Si el mundo no es de ninguna saga, el planeta lleva `bookKind` ("Novela independiente").
- `shards`: **sólo en el planeta**. Las ciudades y el sistema lo toman de ahí: `shards: [{ name: 'Honor', note: 'aclaración corta, opcional' }]`. Cambia por época con `states`, así no se cuenta antes de tiempo (Retribución recién en *Viento y verdad*). `[]` dice que no se conoce ninguna (o lo que diga `shardsNote`) y `null` esconde la sección.
- Un sistema no lleva ninguno de los dos: junta los de sus planetas.

### Cambios en el tiempo: `states`

Un lugar puede cambiar según la época. Cada estado tiene un rango (`from` y/o `to`, ambos incluidos) y **pisa** los campos que nombre:

```js
states: [
  { to: 'era-soledad', summary: 'Antes…' },
  { from: 'guerra-venganza', to: 'guerra-venganza', summary: 'Durante la guerra…' },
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
  { place: 'x', x: 10, y: 10, label: 'Otro texto', labelPos: 'above', from: 'tormenta-eterna' },
]
```

Las coordenadas son las del dibujo (normalmente 1000 × 640). Un punto puede tener su propio rango `from`/`to`. Si el lugar de destino todavía no tiene mapa, el punto se ve gris ("próximamente").

El nombre va debajo del punto; con `labelPos` puede ir arriba (`'above'`), a la derecha (`'right'`) o a la izquierda (`'left'`). Si dos nombres de puntos chocan, uno pasa arriba solo.

## 3. Dibujar un mapa

`art` es una función que devuelve texto SVG. En `js/art/svg.js` hay herramientas listas:

| Herramienta | Para qué |
|---|---|
| `coast(puntos)` + `landmass(d)` | Una masa de tierra con costa irregular y brillo |
| `trail(puntos)` | Ríos, caminos y fronteras |
| `mountains`, `mountainChain`, `hills`, `volcano` | Relieve grabado (trazos de ladera), para mapas sin terreno pintado |
| `scatter`, `speckle` | Edificios, ceniza, vegetación |
| `mesa` | Bloque de roca con la cima plana y paredes (las terrazas de Nueva Seran); sus colores son `mesa-top`, `mesa-side` y `mesa-edge` en el tema |
| `nearPath` | Dice si un punto está cerca de una línea, para no poner casas sobre calles o canales |
| `inside` | Dice si un punto está adentro de un polígono |
| `label`, `regionLabel`, `seaLabel`, `townDot` | Textos y pueblos |
| `compass`, `cartouche`, `frame`, `graticule` | Rosa de los vientos, título, marco, retícula |
| `crescent` | Formas de media luna (las cuchillas de viento) |

Todo lo aleatorio usa semillas: el mismo código produce siempre el mismo mapa.

Los colores salen del tema (`js/content/themes.js`): cada elemento lleva una clase (`land`, `mtn`, `road`…) y `css/styles.css` lo pinta con los colores del tema.

### Terreno con sentido geográfico (`js/art/terrain.js`)

En vez de tierra de un solo color, un mapa puede pintar zonas: cada una con
su color y su textura. El mar se aclara junto a las costas y puede tener
mares propios. Roshar es el ejemplo (`ZONES`, `SEA` y `TERRAIN` en
`js/content/roshar/roshar.js`):

```js
const ZONES = [
  { name: 'Shinovar', pts: [[192, 300], …], color: '#3c6c31', tex: 'forest' },
  { name: 'Llanuras Quebradas', pts: AREA.llanuras, color: '#75684e', tex: 'plateau' },
];
```

- Texturas: `rock`, `grass`, `forest`, `fields` (parcelas de cultivo), `sand`,
  `ice`, `mountain`, `plateau`.
- `lakes` son huecos en la tierra (lagos, una bahía, los abismos de las
  Llanuras) e `islands`, tierra dentro de ellos (las mesetas).
- Un mapa que muestra una parte de Roshar (como Alezkar) reutiliza las zonas
  del mundo con `rosharGround(clave, T, [costa])`, donde `T` pasa un punto del
  mapa de Roshar al otro mapa.
- Costas: `jagged(puntos, { detail, bite })` las dibuja a pluma, en tramos
  rectos y cortos con quiebres, como el mapa oficial. `detail` es el largo de
  cada tramo y `bite`, cuánto se quiebra.
- Costas muy recortadas (la del continente de Roshar): `craggy(puntos, { bite })`
  recorre el contorno a pasos cortos y le suma cabos, caletas y entradas
  angostas. Devuelve puntos; se dibujan con `polyPath`. `bite` puede ser una
  función del punto, para que una costa sea más bravía que otra.
- Ciudades vistas desde arriba, en `js/art/city.js`: `houses(semilla, [[x, y, largo, ancho, ángulo], …], techos)` dibuja muchas casas con techo y sombra; `block` es un edificio con volumen, `dome` una cúpula, `rampart` una muralla y `tower` una torre
- Barrios enteros, en `js/art/barrios.js` (los usan Urteau, Fadrex y, para sus aldeas, Azir): `district(semilla, polígono, opciones)` parte un barrio en manzanas, lotes y casas, y `rooftops(casas)` las dibuja todas juntas con techo, pared y sombra. `along: [{ pts, margin }]` dice qué lados dan a un canal o una avenida (con los mismos puntos que el polígono) y `free(x, y)` deja lugar para los edificios grandes. También hay `trenches` (canales hundidos), `footbridges`, `crowd`, `lamps`, `fortress`, `ministry`, `turret` y `brush`. Una ciudad así tiene miles de casas: se pasa como `over` del terreno (`ground({ ...TERRAIN, over: city })`) y queda pintada en la imagen; sólo los nombres y la bruma siguen siendo dibujo
- Fronteras: dos trazos con el mismo camino, `border-under` (sombra) y
  `border` (punto y raya); con la clase `major` se marcan más.
- Las zonas se funden en los bordes, así que alcanza con un polígono
  aproximado. Las últimas de la lista pisan a las primeras: las montañas van
  al final.
- La tierra que no cae en ninguna zona usa `base`.
- Los terrenos vienen ya pintados en `img/terreno/`, para que el mapa aparezca
  enseguida. Si cambiás los datos de un terreno (o `js/art/terrain.js`), en local
  se pinta en vivo y la consola avisa que quedó viejo. Para regenerarlo: abrí el
  servidor con `powershell -ExecutionPolicy Bypass -File tools/servidor.ps1 -Port 8081 -Guardar`,
  entrá a `http://localhost:8081/tools/relieves.html` y tocá "Generar los que
  cambiaron". Hacelo antes de publicar: el sitio usa siempre la imagen guardada.
- Relieve: `relief` es una lista de cordilleras y macizos. Se pinta como un
  mapa sombreado, con luz desde el noroeste y nieve en las cumbres; no se
  dibujan montañas de perfil.

  ```js
  relief: [
    { chain: [[236, 210], [234, 250], [258, 368]], width: 24, height: 1.1 }, // cordillera
    { blob: [842, 380, 30, 60], height: 0.3 }, // macizo o colinas: centro y radios
  ],
  ```

  `height` 1 es montaña alta (con nieve desde 0,85); 0,2–0,4 son colinas.
  Con `snow: 0` las cumbres no blanquean (el Imperio Final, donde cae ceniza).
  En mapas sin terreno pintado, `mountains`, `mountainChain`,
  `hills` y `volcano` dibujan el relieve grabado: trazos cortos que bajan
  por las laderas, más gruesos del lado en sombra.
- La imagen se pinta una vez, por partes y sin trabar la pantalla, y queda
  guardada. Mientras tanto se ve la tierra lisa. `prepaint()` la empieza de
  antemano.
- Con terreno pintado conviene un tema con `halo` (por ejemplo
  `THEMES.rosharTerrain`): les pone un borde oscuro a los nombres para que se
  lean sobre cualquier color.

### Estructuras en 3D

Algunos lugares importantes (Urithiru, Kholinar y su palacio, las Llanuras
Quebradas, Kharbranth, Luthadel, Kredik Shaw, Elendel y la Corte de los Dioses) se entienden mejor en volumen que desde arriba. Para esas, el mapa lleva un
modelo 3D que se abre primero; el botón **2D / 3D** pasa al plano y vuelve.

```js
const scene = (options) => ({ load: () => import('./3d/urithiru.js'), options });
map: { …, scene: scene({ look: 'inhabited', links: GATE_LINKS }) }
```

- El modelo es un módulo en `js/content/<mundo>/3d/` que exporta
  `build(THREE, options)` y devuelve `{ root, target, radius, view, labels, sky, fog, update? }`:
  `target` es el punto que mira la cámara, `radius` el tamaño que tiene que
  entrar en pantalla y `view` la dirección desde la que se lo ve al entrar.
- `labels`: `{ at: [x, y, z], text, sub?, kind }` con `kind` `title`,
  `major`, `small` o `note`. Con `place` el nombre es un botón que lleva a ese
  lugar (las Puertas Juramentadas de Urithiru). Los nombres que quedan detrás
  del modelo se atenúan y los que se pisan se corren o se ocultan.
- Las piezas con `userData.occludes = true` son las que tapan nombres.
- Si el plano y el modelo tienen que coincidir, conviene una planta compartida
  sin Three.js (como `js/content/scadrial/kredik-layout.js`), que usan los dos.
- `js/art/piezas3d.js` tiene las herramientas para construir edificios por
  piezas (paredes con esquinas cortadas, cornisas, techos, arcos, columnas,
  escalinatas, cúpulas) y los materiales pintados. Cada `Pieza` se dibuja en
  una malla por material y se puede repetir muchas veces (`instances`).
- `js/content/roshar/3d/kholinar-piezas.js` son las piezas de Kholinar, que
  comparten la ciudad (`kholinar.js`) y el palacio (`palacio-kholinar.js`).
  Siguen una lámina de referencia hecha para el proyecto.
- `js/content/roshar/3d/kholinar-roca.js` es la roca de Kholinar: `windblade` arma
  cada cuchilla de viento a partir de una de las `SHAPES` (aleta, vela, lomo,
  sierra, rota, gemela), distinta según la semilla; `plateauWall`, la meseta.
- `js/content/nalthis/3d/corte-piezas.js` son las de la Corte de los Dioses. Los
  colores planos (cúpulas, telas) salen de una sola textura, la paleta: `tone(dios, tono)`
  elige el color, así todos los palacios comparten material. La planta está en
  `js/content/nalthis/corte-plano.js`. Lo verde (follaje, plantas, selva) está en `corte-verde.js`: las
  copas llevan las normales de una bola, así no se les ven los triángulos, y la
  textura separa hojas de flores para que el color de cada planta tiña sólo las flores.
- `js/content/roshar/kharbranth-plano.js` es la planta de Kharbranth: las terrazas,
  la Ralinsa, las escalinatas y la montaña. Un lugar se nombra por su terraza
  (`front(k, x)`, `levelOf(k)`). Las terrazas son planas y se recortan a `ROAD_CUT` del
  eje de la Ralinsa (`roadNear` da la distancia y la altura del camino); el camino trae
  sus propios muros, que se abren donde queda a la altura de una calle. En
  `3d/kharbranth.js` nada se apoya sin pasar por `fits` (casas), `firm` (plantas) o `pile` (escombros):
  así no queda nada en el aire ni pisando el camino, una escalinata o la roca;
  `3d/kharbranth-piezas.js` tiene las casas, el Cónclave y los barcos, y
  también sus versiones destruidas (`look: 'ruina'`): `shard` arma un muro roto con
  ventanas huecas de verdad, y `WRECKS` son las casas quemadas, cada una de otra forma.
- `js/content/roshar/3d/kharbranth-puerto.js` es el puerto: muelles, grúas, carga (`CARGO`),
  puestos y la gente que trabaja ahí. Lo que ocupa lugar en la ribera pasa por `quayFree` y
  se anota en `taken`, y la gente lo esquiva; los cargadores van y vienen por el `path` de
  cada barco amarrado (cubierta, planchada, muelle, rampa, ribera). `harborFolk` tiene todas
  las clases de personas de la ciudad (la lista `WHO` de `kharbranth.js` dice cuáles pasean);
  las que caminan llevan `walkMaterial`, que les mueve las piernas.
- `js/content/roshar/3d/kharbranth-laderas.js` son las laderas: `carve` da relieve a los
  paredones sin tocar el borde de la ciudad, `shoreRocks` pone las piedras y farallones de la
  costa (los barcos pasan por afuera) y `buildSlopes` elige dónde van piedras y plantas.
- `js/content/roshar/thaylen-plano.js` es la planta de Ciudad Thaylen: la muralla, los
  distritos, las terrazas (`RINGS`, `LEVELS`), las calles y la montaña. `heightOf(x, z)` da la
  altura del suelo y `areaAt` en qué distrito cae un punto: todo se apoya con esas dos. Una
  calle con `k` existe sólo en esa terraza. En `3d/`, `thaylen-suelo.js` arma el piso, las
  rampas y la muralla (`BREACH` es la brecha de la batalla), `thaylen-piezas.js` las casas
  (`HOUSES`), los templos, el palacio y la Puerta Jurada, y `ciudad-thaylen.js` junta todo:
  `look: 'tormenta'` es la ciudad golpeada y `gate`, si la Puerta está abierta. El puerto y las
  laderas son los de Kharbranth, con la planta de Thaylen (`plan` en `buildHarbor`, `land` en
  `buildSlopes`, `rockAt` en `carve`): sin esos parámetros hacen Kharbranth, y al cambiarlos
  hay que mirar las dos ciudades. La costa de la isla sale de `NORTH`, `FRONT` y `SOUTH` (con
  las caletas y los cabos que suma `rockAt`) y los islotes, de `ISLETS`. En `land`, `more` pone
  más matas y `edge` dice cuánta pendiente aguantan.
- `js/art/agua3d.js` es el agua animada, que usan Elendel, la Corte, Kharbranth y Thaylen.
- `rockMaterial` (en `piezas3d.js`) pinta roca según su lugar en el mundo, con
  vetas y nieve, sin estirarse en las paredes verticales. `skyDome` (en
  `js/views/scene3d.js`) es un cielo que en el horizonte tiene el color de la
  niebla. `stillShadows: true` en un modelo calcula las sombras una sola vez.
- Para que nada titile al mover la cámara: dos caras en el mismo plano tienen que
  estar separadas al menos dos centímetros o no superponerse, y un piso pintado
  no puede tener triángulos de cientos de metros (`quilt`, en `piezas3d.js`, los
  parte). `clearance(cámara)` en un modelo dice cuánto aire hay hasta lo más
  cercano: con eso la vista afina la precisión de la profundidad. Si varias calles
  se cruzan, conviene pintarlas según su lugar en el mundo (`pave`, en `kholinar.js`):
  donde se enciman dibujan lo mismo. `soften(material)` (en `piezas3d.js`) lee la
  textura más borrosa de lejos, para que juntas y ventanas no chispeen.
- El relieve de una roca tiene que salir de una textura que guarde la pendiente
  (`rockReliefs`, en `llanuras-roca.js`), que de lejos se promedia sola. Si se
  calcula en pantalla con `dFdx` de un dibujo fino, como hace `rockMaterial`,
  la piedra hierve al mover la cámara. `towerRock` (en `urithiru-roca.js`) es la
  roca de Urithiru, que además se pierde en la niebla del mar de nubes. También la usa
  Kharbranth: con `hold` se elige qué tan llana tiene que ser para que prenda el pasto.
- `js/content/roshar/3d/urithiru-nieve.js` es el invierno de Urithiru: los copos
  (`snowfall`), la nieve que el viento saca de las cumbres (`spindrift`), la que
  se junta en la piedra (`frost`) y el halo de las gemas. Cuánta hay en cada
  época se decide en `snow`, dentro de `LOOKS`. Un copo lejano no se achica
  por debajo de dos píxeles: se vuelve transparente, y así no titila.
- `js/content/roshar/urithiru-plano.js` son las medidas de Urithiru: las usan
  el plano y el modelo 3D. Si se cambian, hay que volver a pintar el relieve.
- `js/content/roshar/llanuras-plano.js` es el plano de las Llanuras Quebradas:
  el mapa plano y el modelo 3D usan las mismas mesetas. Si cambia, hay que
  volver a pintar el relieve. En el modelo, `rockBuilder` levanta cualquier
  contorno como meseta y `stormWall` pone una tormenta en el horizonte.
  `3d/llanuras-narak.js` es el pueblo de los oyentes y la crisálida,
  `3d/llanuras-abismoide.js` el abismoide, y `3d/llanuras-avios.js` la gente,
  las carpas y las cosas chicas, que comparten una sola lámina de muestras.
  `3d/llanuras-roca.js` levanta las mesetas y pinta la roca: el relieve fino (grietas,
  capas, juntas) sale de dos texturas calculadas al abrir, no de más triángulos.
  `3d/llanuras-campamentos.js` traza los diez campamentos en una grilla (nada se
  encima); lo propio de cada alto príncipe está en `PLANS`.
  `3d/llanuras-plantas.js` hace y siembra lo que crece (cada planta está en
  `PLANTS`), y `3d/llanuras-rio.js`, el Vandonas con su lecho y sus orillas.
  `3d/llanuras-puentes.js` tiende los puentes y traza los caminos de las
  cuadrillas sobre la tapa real de cada meseta: si cambia el plano, se acomodan solos.
- `js/content/scadrial/3d/gotico.js` son las piezas del Imperio Final (casas,
  fortalezas, cantones, muralla, fundiciones y el palacio), que comparten
  Luthadel y Kredik Shaw. También siguen una lámina hecha para el proyecto.
  Las casas están en `luthadel-casas.js`: `homes` (cada casa, liviana), `plain`
  (la misma sin buhardillas, para las lejanas) y `trims` (alféizares, barriles,
  rejas). `luthadel-calles.js` tiene el suelo de las calles, la gente, los carros
  y los puestos. Lo chico pasa por `nearby`, que lo dibuja sólo cerca de la cámara.
- `streets` en un modelo deja bajar a las calles: al acercarse, la vista va al
  punto que se señala; al alejarse, vuelve sola al centro (`descend`, en
  `js/views/scene3d.js`). Por ahora lo usa Luthadel.
- `js/content/scadrial/3d/era2.js` son las piezas de la Era 2 (casas de
  ladrillo, oficinas, rascacielos, fábricas y puentes). Las usa
  Elendel y sirven para Bilming o Nueva Seran. `lit` y `glow` dicen cuántas
  ventanas hay encendidas y cuánto brillan.
- `js/content/scadrial/3d/fachadas.js` pinta los muros: cada material es una
  lámina con cuatro estilos, y la placa de video le sortea uno a cada casa. Con
  `skin` las ventanas entran enteras en cada lado; `style` fija el estilo.
  `casas.js` son las casas y lo que hay en las azoteas (`tops`, `decks`).
- En `elendel.js`, `fine` guarda lo muy chico (rejas, puertas, postes), que sólo
  se dibuja de cerca. Si se suma detalle fino, conviene agregarlo ahí.
- `js/content/scadrial/3d/suelo.js` pinta el piso entero de Elendel desde la
  placa de video: `streets` sabe dónde están avenidas, anillos y canales, y
  elige adoquín, vereda, cordón, ladrillo de costanera o patio según la
  distancia. También abre el suelo sobre el agua, que corre a `WATER`. Los
  anchos están en `STREETS`: quien ponga algo en la calle tiene que usarlos.
- `js/content/scadrial/3d/campo.js` son las afueras de Elendel. `farmland`
  reparte el campo en parcelas y las pinta la placa de video (surcos, trigo,
  pasturas, caminos, huertas, ribera); `parcel(x, z)` dice en JavaScript qué hay
  en cada punto, para poner las cosas donde corresponde. `marks` agrega sendas y
  patios de tierra, y `rural` tiene las casas, galpones, molinos y animales. Lo
  suelto se reparte con `scatter`, en gajos, para no dibujar lo que queda atrás.
- `js/content/scadrial/3d/orilla.js` arma las costaneras (escaleras, barandas,
  amarres, puestos, canteros) y los puentes del tren. Todo va junto en una malla
  por material que sólo se dibuja de cerca.
- `js/content/scadrial/3d/puerto.js` son los barcos, muelles, grúas, depósitos,
  el rompeolas y el faro de Elendel. Los malecones salen de `QUAY`, en
  `elendel.js`: `quays[i].on(s, out)` da un punto a lo largo del malecón y mar
  adentro. `coast` es un dibujo con la distancia a la costa: lo usan el agua
  (bajíos y espuma) y el suelo (dónde se abre). `condense` junta en una sola
  malla lo que es de color liso.
- `js/content/scadrial/3d/tren.js` es el ferrocarril de Elendel: `railway` da la
  vía (`bed` y `steel` la estiran por una línea), la locomotora con sus ruedas y
  bielas sueltas, los coches y vagones, la estación, la parada de campo, y las
  señales y barreras. En `elendel.js`, `consists` dice qué lleva cada tren y
  `crossings` son los pasos a nivel: todo lo que ande por un camino que corte las
  vías tiene que pedir sus frenadas con `railStops` (en `sail`, el último dato).
- `js/content/scadrial/3d/calle.js` es lo que le da vida a esas calles: árboles,
  flores, faroles, gente, autos y lanchas. `renacimiento.js` es el
  mausoleo del Campo del Renacimiento, con las estatuas de Vin y Elend.
- `js/art/escultura.js` sirve para esculpir figuras: se describe la forma con una
  función (`limb`, `egg`, `smin` para fundir las partes) y `sculpt` arma la malla.
- En `elendel.js` todo lo que se mueve sigue un `track` cerrado: nada aparece ni
  desaparece. `thereAndBack` arma la ida y vuelta por la derecha, y `decks` guarda
  la altura de los puentes, para que los autos suban y los barcos pasen debajo.
- `js/content/scadrial/3d/aire.js` es el aire de Scadrial: el sol, la bruma baja
  y la ceniza acumulada (`atmosphere().dress(material)`), la ceniza que cae
  (`ashfall`), el humo y las lomas. Sin decirle nada, usa el cielo del Imperio
  Final (`LOOK`); con `look` recibe otro (en `elendel.js`, el atardecer y la
  noche). La ceniza y el humo se calculan en la placa de video.
- El Imperio Final es oscuro a propósito: la ceniza tapa el sol, que es un disco
  rojo detrás de las nubes; la ceniza es negra, las plantas son pardas (nada
  verde) y la luz viene de las ventanas y los faroles. `dress(…, { soft: true })`
  lee la textura más borrosa de lejos y deja muchas casas a oscuras.
- En modelos grandes conviene que los nombres no se comprueben contra los
  edificios, sino contra bloques invisibles (`shade` en `gotico.js`).
- Cada época puede pasar otras opciones (`look`): Urithiru abandonada,
  habitada u ocupada; el palacio en paz u ocupado; Elendel al atardecer o de noche.
- Todo lugar con `scene` aparece solo en la galería "Ciudades en 3D". Su foto
  se saca con `tools/fotos.html` (con el servidor en `-Guardar`, igual que los
  relieves); si sale muy cerca o cortada, se ajusta en `NEAR`, en ese archivo.
- La vista está en `js/views/scene3d.js` (cámara, giro, nombres y limpieza).
  Sólo carga Three.js cuando hace falta y libera todo al salir del mapa.

### Textos que no se pisan

Cuando dos textos del mapa se tocan, el menos importante se oculta y vuelve a aparecer al acercar. El orden de importancia es: título, nombres de los puntos clicables, avisos (`lbl-alert`), regiones, mares, principados (`lbl-domain`), pueblos, textos chicos (`lbl-small`) y notas (`lbl-note`).

Ocultar sólo sirve cuando un texto choca con el nombre de un punto clicable, porque esos achican al acercar. Si chocan dos textos del dibujo, chocan con cualquier zoom: hay que moverlos a mano (con `dx`/`dy`/`anchor` en `townDot`, o cambiando la posición). Para revisarlo, abrí el mapa y fijate qué textos quedan ocultos sin acercar.

## 4. El espacio: sistemas, planetas y lunas

El espacio se arma en tres niveles: el Cosmere → un **sistema estelar** → un planeta.

De lejos los sistemas se dibujan más grandes de lo que son (`FAR_SCALE` en `js/views/cosmos.js`), y dentro de un sistema los mundos con página también. Los que ya se pueden recorrer llevan un destello, y su órbita va en dorado. El color de cada sol sale de `star.color`, que se intensifica solo. El cielo es una única imagen que pinta `skyTexture` (`js/art/textures.js`).

**Sistemas** (`js/content/sistemas.js`). Cada uno es un lugar con `kind: 'sistema'` y un campo `system`:

```js
system: {
  position: [-308, -20, 260],                  // dónde está en el Cosmere (sale del mapa estelar oficial)
  star: { name: 'Sol de Roshar', color: '#fff4e0', size: 5 },
  belts: [{ inner: 33, outer: 38, type: 'asteroides' }],   // o 'cometas'
  bodies: [
    { place: 'roshar' },                       // un planeta que es un lugar (se puede entrar)
    { name: 'Jes', type: 'gigante', orbit: 44, radius: 2.6, colors: ['#c8a070', '#f0d8b0'], moons: 3, rings: '#d8c8a0', note: '…' },
  ],
}
```

Los cuerpos menores (`type`: `rocoso`, `gigante`, `enano` o `estrella`) se ven pero no se puede entrar en ellos. `moons` puede ser un número (lunas sin nombre) o una lista con nombre.

**Planetas.** El planeta (un lugar con `kind: 'planeta'` y `parent` igual al id del sistema) define cómo se ve en el espacio con `space`:

```js
space: { orbit: 20, radius: 1.8, tilt: 0.3, rings: '#ffb070',
  moons: [{ name: 'Nomon', radius: 0.48, distance: 4.5, color: '#d8e8ff', note: 'Blanco azulada' }] },
```

Opciones especiales: `faceStar` (siempre mira a la estrella, como Taldain), `lunar` (las doce lunas de Lumar), `polar` en una luna (órbita polar), `planet: true` en una luna (un planeta gemelo, como UTol). `space` también puede cambiar en `states`: así Scadrial se acerca al sol en la Era del Imperio Final.

Si un planeta no tiene línea del tiempo propia pero comparte la de un vecino, se indica con `timeline: 'roshar'` (Ashyn y Braize).

**Decoración.** `decor` en `js/content/cosmere.js` agrega cosas que se ven pero no son lugares, como La Cicatriz.

## 5. Un planeta nuevo

1. Agregalo a la lista `bodies` de su sistema en `js/content/sistemas.js` (o creá el sistema).
2. Definí su `globe` (colores, océanos, nubes…) y su `space`. Las opciones del globo están explicadas al principio de `js/art/textures.js`.
3. Si todavía no tiene mapa, alcanza con sumarlo a `js/content/otros-mundos.js`. Cuando tenga mapa, conviene pasarlo a su propia carpeta, como `roshar/`, `scadrial/` o `nalthis/`.

## Fidelidad

Lo que se cuenta debería poder verificarse en los libros o en la Coppermind. Ante la duda, es mejor dejar un dato afuera que inventarlo. La cronología entre mundos es aproximada.
