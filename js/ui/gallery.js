import { PLACES } from '../content/index.js';
import { TIMELINES } from '../content/timeline.js';
import { momentsWhereExists, planetOf, timelineOf } from '../core/registry.js';
import { getMoment, momentInfo } from '../core/timeline.js';
import { allowed } from '../core/reading.js';
import { LOCK } from './timeline-bar.js';
import { esc } from '../art/svg.js';

/**
 * La galería de ciudades en 3D: una foto por lugar (img/ciudades/<id>.webp,
 * se sacan con tools/fotos.html) para llegar en un clic, sin tener que saber
 * en qué mundo queda. Los lugares de épocas sin leer se ven borrosos; al
 * tocarlos, la página pregunta antes de mostrarlos.
 */
const SPOTS = PLACES.filter((p) => p.map?.scene || p.states?.some((s) => s.map?.scene));

/** La época en la que se abre: la actual de su mundo, o la primera en la que existe. */
function momentFor(id) {
  const tl = timelineOf(id), where = momentsWhereExists(id);
  return where.includes(getMoment(tl)) ? null : where.find((m) => allowed(m, tl)) ?? where[0];
}

export function createGallery({ onNavigate, onGo }) {
  const box = document.createElement('div');
  box.id = 'gallery';
  box.hidden = true;
  box.innerHTML =
    `<div class="rd-backdrop"></div><div class="gl-panel" role="dialog" aria-modal="true" aria-labelledby="gl-title">` +
    `<button type="button" class="gl-close" aria-label="Cerrar">×</button><h2 id="gl-title">Ciudades en 3D</h2>` +
    `<p class="rd-text">Elegí una para entrar. Después la podés girar y acercar.</p><div class="gl-grid"></div></div>`;
  document.querySelector('#app').append(box);
  const grid = box.querySelector('.gl-grid');
  let lastFocus = null;

  function close() {
    if (box.hidden) return;
    box.classList.remove('shown');
    box.hidden = true;
    lastFocus?.focus?.({ preventScroll: true });
  }

  function open() {
    lastFocus = document.activeElement;
    grid.innerHTML = SPOTS.map((p) => {
      const tl = timelineOf(p.id), locked = !momentsWhereExists(p.id).some((m) => allowed(m, tl));
      const first = momentsWhereExists(p.id)[0];
      const sub = locked ? `Se ve desde ${momentInfo(first, tl)?.short ?? 'otra época'}` : [planetOf(p.id)?.name, TIMELINES[tl]?.saga ?? p.books?.[0]].filter(Boolean).join(' · ');
      return (
        `<button type="button" class="gl-card${locked ? ' locked' : ''}" data-place="${esc(p.id)}">` +
        `<img src="img/ciudades/${esc(p.id)}.webp" alt="" width="480" height="300" loading="lazy">` +
        `<span class="gl-name">${locked ? LOCK : ''}${esc(p.name)}</span><span class="gl-sub">${esc(sub)}</span></button>`
      );
    }).join('');
    box.hidden = false;
    box.querySelector('.gl-panel').scrollTop = 0;
    requestAnimationFrame(() => {
      box.classList.add('shown');
      grid.querySelector('.gl-card')?.focus({ preventScroll: true });
    });
  }

  grid.addEventListener('click', (e) => {
    const card = e.target.closest('[data-place]');
    if (!card) return;
    close();
    const id = card.dataset.place, t = momentFor(id);
    if (t) onGo(id, t);
    else onNavigate(id);
  });
  box.querySelector('.rd-backdrop').addEventListener('click', close);
  box.querySelector('.gl-close').addEventListener('click', close);
  window.addEventListener('hashchange', close); // "atrás" en el navegador
  window.addEventListener('keydown', (e) => {
    if (box.hidden || e.key !== 'Escape') return;
    e.stopImmediatePropagation();
    close();
  }, true);
  return { open, close, get isOpen() { return !box.hidden; } };
}
