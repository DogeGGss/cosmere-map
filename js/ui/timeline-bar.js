import { DEFAULT_TIMELINE } from '../content/timeline.js';
import { momentsOf, getMoment, momentInfo, order, timelineName, activeTimeline } from '../core/timeline.js';
import { esc } from '../art/svg.js';

/**
 * Barra inferior para viajar en el tiempo. Muestra la línea del mundo en el
 * que se está; en el espacio (el Cosmere y los sistemas) no aparece: cada mundo
 * tiene sus épocas y no hay un momento que valga para todos. Responde a ← y →.
 */
export function createTimelineBar(el, { onChange }) {
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-moment]');
    if (b) onChange(b.dataset.moment);
  });
  window.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea, [contenteditable]')) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (el.hidden) return;
    const moments = momentsOf();
    const i = order(getMoment()) + (e.key === 'ArrowRight' ? 1 : -1);
    if (moments[i]) onChange(moments[i].id);
  });

  return {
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
      const pct = n > 1 ? (cur / (n - 1)) * 100 : 0;
      const scope = `Línea del tiempo de ${timelineName()}`;
      el.dataset.timeline = activeTimeline();
      el.innerHTML =
        `<div class="tl-head"><span class="tl-kicker">${esc(scope)}</span><span class="tl-name">${esc(m.label)}</span></div>` +
        `<div class="tl-track"><div class="tl-rail"><div class="tl-progress" style="width:${pct}%"></div></div>` +
        moments
          .map(
            (mo, i) =>
              `<button type="button" class="tl-node${i === cur ? ' active' : ''}${i < cur ? ' past' : ''}" data-moment="${esc(mo.id)}" style="left:${n > 1 ? (i / (n - 1)) * 100 : 50}%" aria-pressed="${i === cur}" title="${esc(mo.label)}"><span class="tl-dot"></span><span class="tl-short">${esc(mo.short)}</span></button>`,
          )
          .join('') +
        `</div><p class="tl-desc">${esc(m.description)}</p>`;
    },
  };
}
