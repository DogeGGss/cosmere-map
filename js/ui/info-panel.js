import { momentsOf, getMoment, momentInfo, activeTimeline } from '../core/timeline.js';
import { DEFAULT_TIMELINE } from '../content/timeline.js';
import { resolve, hasMap, momentsWhereExists, visibleHotspots, spaceChildren } from '../core/registry.js';
import { esc } from '../art/svg.js';

const KIND = { cosmos: 'Universo', sistema: 'Sistema estelar', planeta: 'Planeta', region: 'Región', ciudad: 'Ciudad', edificio: 'Edificio' };

function childLinks(place) {
  const ids = place.view === 'cosmos' ? spaceChildren(place.id) : visibleHotspots(place).map((h) => h.place);
  return [...new Set(ids)].map((id) => resolve(id)).filter((p) => p?.exists);
}

/** Panel lateral con la información del lugar en la época elegida. */
export function createInfoPanel(el, { onNavigate, onSetMoment }) {
  el.innerHTML = `<button type="button" class="ip-toggle" aria-expanded="true">Información</button><div class="ip-body"></div>`;
  const body = el.querySelector('.ip-body');
  const toggle = el.querySelector('.ip-toggle');
  const setCollapsed = (c) => {
    el.classList.toggle('collapsed', c);
    document.body.classList.toggle('panel-open', !c);
    toggle.setAttribute('aria-expanded', String(!c));
  };
  setCollapsed(false);
  toggle.addEventListener('click', () => setCollapsed(!el.classList.contains('collapsed')));
  if (matchMedia('(max-width: 760px)').matches) setCollapsed(true);

  el.addEventListener('click', (e) => {
    const p = e.target.closest('.ip-body [data-place]');
    if (p) onNavigate(p.dataset.place);
    const m = e.target.closest('.ip-body [data-moment]');
    if (m) onSetMoment(m.dataset.moment);
  });

  return {
    render(place) {
      const cur = getMoment();
      // en el espacio no hay época: sólo dentro de un mundo con línea del tiempo
      const timed = activeTimeline() !== DEFAULT_TIMELINE;
      const where = new Set(momentsWhereExists(place.id));
      const links = place.exists ? childLinks(place) : [];
      body.innerHTML =
        `<p class="ip-kind">${esc(KIND[place.kind] ?? '')}</p>` +
        `<h2 class="ip-name">${esc(place.name)}</h2>` +
        (timed ? `<p class="ip-era">${esc(momentInfo().label)}</p>` : '') +
        (place.exists
          ? `<p class="ip-summary">${esc(place.summary ?? '')}</p>`
          : `<p class="ip-summary ip-warn">No existe en esta época.</p>`) +
        (place.exists && place.facts?.length ? `<ul class="ip-facts">${place.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : '') +
        (links.length
          ? `<h3>Lugares</h3><div class="ip-links">${links
              .map((p) => `<button type="button" class="ip-link${hasMap(p) ? '' : ' soon'}" data-place="${esc(p.id)}">${esc(p.name)}${hasMap(p) ? '' : ' <small>próximamente</small>'}</button>`)
              .join('')}</div>`
          : '') +
        (place.books?.length ? `<h3>Libros</h3><div class="ip-books">${place.books.map((b) => `<span class="chip">${esc(b)}</span>`).join('')}</div>` : '') +
        (timed ? `<h3>En la línea del tiempo</h3><div class="ip-moments">${momentsOf()
          .map(
            (m) =>
              `<button type="button" class="chip${m.id === cur ? ' active' : ''}${where.has(m.id) ? '' : ' absent'}" data-moment="${esc(m.id)}" title="${where.has(m.id) ? esc(m.label) : 'No existe en esta época'}">${esc(m.short)}</button>`,
          )
          .join('')}</div>` : '');
    },
  };
}
