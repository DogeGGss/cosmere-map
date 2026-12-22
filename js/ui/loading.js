const MESSAGES = [
  'Reuniendo los fragmentos de Adonalsium…',
  'Trazando las rutas del Reino Cognitivo…',
  'Midiendo la Investidura…',
  'Despertando las altas tormentas…',
  'Dispersando las brumas…',
  'Pintando los mares de esporas…',
];

/**
 * Pantalla de carga y bienvenida: qué es esto, la barra de progreso y, cuando
 * está listo, tres caminos para entrar. `ready()` devuelve el elegido:
 * 'nuevo', 'lector' o 'ciudades'.
 */
export function createLoading(root) {
  const fill = root.querySelector('.loading-fill');
  const msg = root.querySelector('.loading-msg');
  const paths = root.querySelector('.loading-paths');
  let i = 0;
  const timer = setInterval(() => {
    msg.textContent = MESSAGES[++i % MESSAGES.length];
  }, 1500);

  return {
    progress(p) {
      fill.style.width = `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`;
    },
    ready() {
      clearInterval(timer);
      root.classList.add('is-ready');
      msg.textContent = '¿Por dónde querés empezar?';
      paths.hidden = false;
      paths.querySelector('button').focus({ preventScroll: true });
      return new Promise((resolve) =>
        paths.addEventListener('click', (e) => {
          const b = e.target.closest('[data-path]');
          if (b) resolve(b.dataset.path);
        }),
      );
    },
    hide() {
      clearInterval(timer);
      root.classList.add('done');
      setTimeout(() => root.remove(), 1400);
    },
    error(text) {
      clearInterval(timer);
      root.classList.add('is-error');
      msg.textContent = text;
    },
  };
}
