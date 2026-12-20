const MESSAGES = [
  'Reuniendo los fragmentos de Adonalsium…',
  'Trazando las rutas del Reino Cognitivo…',
  'Midiendo la Investidura…',
  'Despertando las altas tormentas…',
  'Dispersando las brumas…',
  'Pintando los mares de esporas…',
];

/** Pantalla de carga: barra de progreso, mensajes y botón para entrar. */
export function createLoading(root) {
  const fill = root.querySelector('.loading-fill');
  const msg = root.querySelector('.loading-msg');
  const btn = root.querySelector('.loading-enter');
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
      msg.textContent = 'El Cosmere te espera.';
      btn.hidden = false;
      btn.focus();
      return new Promise((resolve) => btn.addEventListener('click', resolve, { once: true }));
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
