/** Aviso corto que aparece abajo y se va solo. */
let el = null;
let timer = 0;

export function toast(text, ms = 2200) {
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.querySelector('#app').append(el);
    el.offsetWidth; // para que la primera vez también entre con su transición
  }
  el.textContent = text;
  el.classList.add('shown');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove('shown'), ms);
}
