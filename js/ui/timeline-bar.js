import { DEFAULT_TIMELINE } from '../content/timeline.js';
import { momentsOf, getMoment, momentInfo, order, timelineName, activeTimeline } from '../core/timeline.js';
import { allowed, limitLabel } from '../core/reading.js';
import { esc } from '../art/svg.js';

/** Candado chico para las épocas que todavía no se leyeron. */
export const LOCK = '<svg class="lock" viewBox="0 0 12 14" aria-hidden="true"><rect x="1.5" y="6" width="9" height="7" rx="1.5"/><path d="M3.5 6V4.2a2.5 2.5 0 0 1 5 0V6"/></svg>';

/**
 * Barra inferior para viajar en el tiempo. Muestra la línea del mundo en el
 * que se está; en el espacio (el Cosmere y los sistemas) no aparece: cada mundo
 * tiene sus épocas y no hay un momento que valga para todos. Responde a ← y →.
 *
 * Se puede plegar en una pastilla chica (‹ Era 1 · El Imperio Final ›) que
 * deja casi toda la pantalla al mapa. En el celular empieza plegada.
 */
export function createTimelineBar(el, { onChange, onReading }) {
  let compact = matchMedia('(max-width: 760px), (max-height: 520px)').matches; // también en el celular acostado

  el.addEventListener('click', (e) => {
    if (e.target.closest('.tl-open')) return setCompact(false);
    if (e.target.closest('.tl-close')) return setCompact(true);
    if (e.target.closest('.tl-reading')) return onReading();
    const b = e.target.closest('[data-moment]');
    if (b && !b.disabled) onChange(b.dataset.moment);
  });
  window.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea, [contenteditable]')) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (el.hidden) return;
    const moments = momentsOf();
    const i = order(getMoment()) + (e.key === 'ArrowRight' ? 1 : -1);
    if (moments[i]) onChange(moments[i].id);
  });

  let api;
  function setCompact(c) {
    compact = c;
    api.render();
    el.querySelector(c ? '.tl-open' : '.tl-close')?.focus({ preventScroll: true });
  }

  api = {
    render() {
      el.hidden = activeTimeline() === DEFAULT_TIMELINE;
      if (el.hidden) {
        el.innerHTML = '';
        return;
      }
      const moments = momentsOf();
      const n = moments.length;
      const cur = order(getMoment());
      const m = momentInfo();
      const prev = moments[cur - 1], next = moments[cur + 1];
      el.dataset.timeline = activeTimeline();
      el.classList.toggle('compact', compact);
      el.classList.toggle('many', n > 4);
      if (compact) {
        el.innerHTML =
          `<button type="button" class="tl-step" ${prev ? `data-moment="${esc(prev.id)}" title="${esc(prev.label)}"` : 'disabled'} aria-label="Época anterior">‹</button>` +
          `<button type="button" class="tl-open" aria-expanded="false" title="Abrir la línea del tiempo de ${esc(timelineName())}">` +
          `<span class="tl-c-short">${esc(moments[cur].short)}</span><span class="tl-c-name">${esc(m.label)}</span><span class="tl-chev" aria-hidden="true"></span></button>` +
          `<button type="button" class="tl-step${next && !allowed(next.id, activeTimeline()) ? ' locked' : ''}" ${next ? `data-moment="${esc(next.id)}" title="${esc(next.label)}"` : 'disabled'} aria-label="Época siguiente">›</button>`;
        return;
      }
      const pct = n > 1 ? (cur / (n - 1)) * 100 : 0;
      const scope = `Línea del tiempo de ${timelineName()}`;
      el.innerHTML =
        `<button type="button" class="tl-close" aria-expanded="true" aria-label="Plegar la línea del tiempo" title="Plegar"><span class="tl-chev" aria-hidden="true"></span></button>` +
        `<div class="tl-head"><span class="tl-kicker">${esc(scope)}<button type="button" class="tl-reading" title="Elegir hasta dónde leíste: las épocas siguientes quedan bloqueadas">Leído: ${esc(limitLabel(activeTimeline()))}</button></span><span class="tl-name">${esc(m.label)}</span></div>` +
        `<div class="tl-track"><div class="tl-rail"><div class="tl-progress" style="width:${pct}%"></div></div>` +
        moments
          .map(
            (mo, i) => {
              const locked = !allowed(mo.id, activeTimeline());
              return `<button type="button" class="tl-node${i === cur ? ' active' : ''}${i < cur ? ' past' : ''}${locked ? ' locked' : ''}" data-moment="${esc(mo.id)}" style="left:${n > 1 ? (i / (n - 1)) * 100 : 50}%" aria-pressed="${i === cur}" title="${esc(locked ? `${mo.label}: todavía no la leíste` : mo.label)}"><span class="tl-dot">${locked ? LOCK : ''}</span><span class="tl-short">${esc(mo.short)}</span></button>`;
            },
          )
          .join('') +
        `</div><p class="tl-desc">${esc(m.description)}</p>`;
    },
  };
  return api;
}
