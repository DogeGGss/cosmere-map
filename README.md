# Mapa del Cosmere

Atlas interactivo del Cosmere de Brandon Sanderson. Empezás en el espacio, con los sistemas estelares en sus constelaciones, y podés ir entrando: sistema → planeta → región → ciudad → edificio. Roshar y Scadrial tienen su propia **línea del tiempo**, que cambia todo según la época: Scadrial no es el mismo en la Era del Imperio Final que en la Era 2, y Kholinar cambia cuando cae ante los cantores. Los mapas se orientan con los mapas oficiales, pero están dibujados de nuevo.

> Proyecto de fans, no oficial. El Cosmere y sus obras pertenecen a Brandon Sanderson y Dragonsteel. Los mapas son ilustraciones propias y estilizadas: no copian los mapas oficiales.

## Cómo se usa

- **Bienvenida:** la primera vez elegís por dónde empezar: "No leí nada" (sin spoilers), "Ya leí los libros" (pregunta hasta dónde) o "Ver las ciudades" (la galería en 3D).
- **Guía:** la primera vez se muestra sola; el botón `?` de arriba la abre de nuevo y explica lo que hay en pantalla en ese momento.
- **Espacio:** los sistemas con cartel dorado ya se pueden recorrer; los apagados, todavía no. Arrastrá para girar, rueda para acercar, clic en un planeta para viajar.
- **Mapas:** arrastrá para mover, rueda o pellizco para hacer zoom, clic en un punto brillante para entrar.
- **Ciudades en 3D:** el botón dorado del panel del Cosmere abre la galería.
- **Volver:** el botón de arriba a la izquierda, o la tecla `Esc`, suben un nivel; con la ubicación de al lado se salta a cualquiera.
- **Línea del tiempo:** clic en una época, o las flechas `←` `→`.
- Cada vista tiene su dirección propia, para compartirla: `#/kholinar?t=tormenta-eterna`.

## Estructura

```
index.html              Página y pantalla de carga
css/styles.css          Estilos (interfaz y dibujo de los mapas)
js/main.js              Coordina vistas, navegación y línea del tiempo
js/core/                Línea del tiempo, registro de lugares, direcciones
js/views/cosmos.js      Vista espacial en 3D (Three.js)
js/views/map.js         Mapas 2D en SVG: zoom, arrastre, transiciones
js/ui/                  Panel de información, ubicación, galería, guía, línea del tiempo, carga
js/art/                 Herramientas de dibujo (costas, montañas, texturas)
js/content/             TODO el contenido: épocas, planetas, mapas
tools/servidor.ps1      Servidor local para probar
tools/relieves.html     Pinta los terrenos y los guarda en img/terreno/
tools/fotos.html        Saca las fotos de la galería y las guarda en img/ciudades/
tools/precarga.pl       Rehace en index.html la lista de módulos que se piden al entrar
```

No hay que compilar nada: es HTML, CSS y JavaScript con módulos. Three.js se carga desde un CDN.

## Probarlo en tu compu

Los módulos de JavaScript no funcionan abriendo el archivo directamente: hace falta un servidor local. Con el que viene incluido (no requiere instalar nada):

```powershell
powershell -ExecutionPolicy Bypass -File tools/servidor.ps1
```

y abrí <http://localhost:8080>.

## Agregar contenido

Mirá [CONTENIDO.md](CONTENIDO.md): explica cómo sumar un lugar, una época o un planeta.

## Publicación

El sitio se publica con GitHub Pages desde la rama `main`. Cada `git push` actualiza la versión en línea.
