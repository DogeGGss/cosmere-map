import { momentsOf, getMoment, momentInfo, activeTimeline } from '../core/timeline.js';
import { DEFAULT_TIMELINE } from '../content/timeline.js';
import { resolve, explorable, momentsWhereExists, visibleHotspots, spaceChildren, booksOf, shardsOf } from '../core/registry.js';
import { allowed } from '../core/reading.js';
import { LOCK } from './timeline-bar.js';
import { esc } from '../art/svg.js';

const KIND = { cosmos: 'Universo', sistema: 'Sistema estelar', planeta: 'Planeta', region: 'Región', ciudad: 'Ciudad', edificio: 'Edificio' };

function childLinks(place) {
  const ids = place.view === 'cosmos' ? spaceChildren(place.id) : visibleHotspots(place).map((h) => h.place);
  return [...new Set(ids)].map((id) => resolve(id)).filter((p) => p?.exists);
}

/** Los otros lugares que se abren desde el mismo mapa que este (sus vecinos). */
function siblingLinks(place) {
  if (!place.parent || place.kind === 'sistema' || place.kind === 'cosmos') return [];
  const parent = resolve(place.parent);
  return parent?.exists ? childLinks(parent).filter((p) => p.id !== place.id) : [];
}

/** Una línea que cuenta qué es: su lema, o el comienzo de su resumen (sumando frases si la primera es muy corta). */
function blurb(p) {
  let text = p.tagline ?? '';
  if (!text) for (const s of (p.summary ?? '').split(/(?<=\.)\s/)) if ((text = text ? `${text} ${s}` : s).length >= 40) break;
  return text.length > 90 ? `${text.slice(0, 88).replace(/\s+\S*$/, '')}…` : text;
}

function linkList(list) {
  return `<div class="ip-links">${list
    .map((p) => {
      const ready = explorable(p);
      const tag = p.map?.scene ? '<span class="ip-tag">3D</span>' : ready ? '' : '<span class="ip-tag ip-soon">pronto</span>';
      return (
        `<button type="button" class="ip-link${ready ? '' : ' soon'}" data-place="${esc(p.id)}">` +
        `<span class="ip-link-main"><span class="ip-link-name">${esc(p.name)}${tag}</span>` +
        `${blurb(p) ? `<span class="ip-link-sub">${esc(blurb(p))}</span>` : ''}</span>` +
        `${ready ? '<span class="ip-link-go" aria-hidden="true">›</span>' : ''}</button>`
      );
    })
    .join('')}</div>`;
}

/** Los lugares de adentro: en el espacio, primero los que ya se pueden recorrer y aparte los que faltan. */
function inside(place, links) {
  if (!links.length) return '';
  if (place.view !== 'cosmos') return `<h3>Lugares adentro</h3>${linkList(links)}`;
  const ready = links.filter(explorable), soon = links.filter((p) => !explorable(p));
  const planets = place.kind === 'sistema';
  return (
    (ready.length ? `<h3>${planets ? 'Para entrar' : 'Empezá por acá'}</h3>${linkList(ready)}` : '') +
    (place.kind === 'cosmos' ? '<button type="button" class="ip-gallery">Ver las ciudades en 3D</button>' : '') +
    (soon.length ? `<h3>${planets ? 'Sin mapa todavía' : 'Próximamente'}</h3>${linkList(soon)}` : '')
  );
}

/** En qué saga y en qué libros está el lugar. */
function booksSection(place) {
  const { saga, kind, books } = booksOf(place.id);
  if (!saga && !kind && !books.length) return '';
  return (
    `<h3>${books.length === 1 ? 'En qué libro está' : 'En qué libros está'}</h3>` +
    (saga ? `<p class="ip-saga"><span>Saga</span> ${esc(saga)}</p>` : kind ? `<p class="ip-saga">${esc(kind)}</p>` : '') +
    (books.length ? `<ul class="ip-books">${books.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : '')
  );
}

/** Las Esquirlas de su mundo. En un planeta o un sistema, además, qué es una Esquirla. */
function shardsSection(place) {
  const shards = place.exists ? shardsOf(place.id) : null;
  if (!shards) return '';
  const wide = place.kind === 'planeta' || place.kind === 'sistema';
  const { list, note, world } = shards;
  return (
    `<h3>${wide ? 'Esquirlas' : `Esquirlas de ${esc(world)}`}</h3>` +
    (list.length
      ? `<ul class="ip-shards">${list.map((s) => `<li><b>${esc(s.name)}</b>${s.note ? `<span>${esc(s.note)}</span>` : ''}</li>`).join('')}</ul>`
      : `<p class="ip-none">${esc(note ?? 'No se conoce ninguna en este mundo.')}</p>`) +
    (wide ? '<p class="ip-help">Las Esquirlas son los dieciséis pedazos de Adonalsium, el poder que creó el Cosmere.</p>' : '')
  );
}

/**
 * Panel con la información del lugar en la época elegida. En la computadora
 * es una columna a la derecha que se pliega en un botón; en el celular es una
 * hoja que asoma abajo con el nombre del lugar y se abre tocándola o
 * deslizándola hacia arriba (y se cierra deslizándola hacia abajo).
 */
export function createInfoPanel(el, { onNavigate, onSetMoment, onGallery }) {
  const mobile = matchMedia('(max-width: 760px)');
  el.innerHTML =
    `<button type="button" class="ip-toggle" aria-expanded="true">Información</button>` +
    `<button type="button" class="ip-peek" aria-expanded="false"><span class="ip-grip" aria-hidden="true"></span>` +
    `<span class="ip-peek-text"><span class="ip-peek-kind"></span><span class="ip-peek-name"></span></span>` +
    `<span class="ip-peek-more"><span class="ip-peek-hint">Info</span><span class="ip-chev" aria-hidden="true"></span></span></button>` +
    `<div class="ip-body"></div>`;
  const body = el.querySelector('.ip-body');
  const toggle = el.querySelector('.ip-toggle');
  const peek = el.querySelector('.ip-peek');
  const setCollapsed = (c) => {
    el.classList.toggle('collapsed', c);
    document.body.classList.toggle('panel-open', !c);
    toggle.setAttribute('aria-expanded', String(!c));
    peek.setAttribute('aria-expanded', String(!c));
    if (!c) body.scrollTop = 0;
  };
  setCollapsed(false);
  toggle.addEventListener('click', () => setCollapsed(!el.classList.contains('collapsed')));
  // en el celular empieza plegado: parado asoma abajo; acostado, queda el botón
  if (mobile.matches || matchMedia('(max-height: 520px)').matches) setCollapsed(true);

  // La hoja del celular: tocarla la abre o la cierra; deslizarla hacia arriba la abre y hacia abajo la cierra.
  let drag = null;
  let skipClick = false;
  peek.addEventListener('pointerdown', (e) => {
    drag = { y: e.clientY, moved: false };
    peek.setPointerCapture(e.pointerId);
  });
  peek.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y;
    if (Math.abs(dy) > 6) drag.moved = true;
    // la hoja sigue un poco al dedo, para que se sienta que se arrastra
    const open = !el.classList.contains('collapsed');
    el.style.transform = `translateY(${open ? Math.max(0, dy) : Math.min(0, dy) * 0.3}px)`;
  });
  const endDrag = (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y;
    el.style.transform = '';
    skipClick = drag.moved;
    if (drag.moved && Math.abs(dy) > 24) setCollapsed(dy > 0);
    drag = null;
  };
  peek.addEventListener('pointerup', endDrag);
  peek.addEventListener('pointercancel', endDrag);
  peek.addEventListener('click', () => {
    if (skipClick) return (skipClick = false);
    setCollapsed(!el.classList.contains('collapsed'));
  });
  // en el celular, Esc cierra la hoja antes de volver al lugar anterior
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !mobile.matches || el.classList.contains('collapsed') || document.body.classList.contains('search-open')) return;
    e.stopImmediatePropagation();
    setCollapsed(true);
  }, true);

  el.addEventListener('click', (e) => {
    const p = e.target.closest('.ip-body [data-place]');
    if (p) onNavigate(p.dataset.place);
    if (e.target.closest('.ip-gallery')) onGallery();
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
      const near = siblingLinks(place);
      el.querySelector('.ip-peek-kind').textContent = KIND[place.kind] ?? '';
      el.querySelector('.ip-peek-name').textContent = place.name;
      // Orden: qué es, en qué libros está, sus Esquirlas, a dónde se puede ir desde acá, y las épocas.
      body.innerHTML =
        `<p class="ip-kind">${esc(KIND[place.kind] ?? '')}</p>` +
        `<h2 class="ip-name">${esc(place.name)}</h2>` +
        (timed ? `<p class="ip-era">${esc(momentInfo().label)}</p>` : '') +
        (place.exists
          ? `<p class="ip-summary">${esc(place.summary ?? '')}</p>`
          : `<p class="ip-summary ip-warn">No existe en esta época.</p>`) +
        booksSection(place) +
        shardsSection(place) +
        inside(place, links) +
        (near.length ? `<h3>Cerca de acá</h3>${linkList(near)}` : '') +

        (timed ? `<h3>En la línea del tiempo</h3><div class="ip-moments">${momentsOf()
          .map(
            (m) =>
              allowed(m.id, activeTimeline())
                ? `<button type="button" class="chip${m.id === cur ? ' active' : ''}${where.has(m.id) ? '' : ' absent'}" data-moment="${esc(m.id)}" title="${where.has(m.id) ? esc(m.label) : 'No existe en esta época'}">${esc(m.short)}</button>`
                : `<button type="button" class="chip locked" data-moment="${esc(m.id)}" title="Todavía no la leíste">${LOCK}${esc(m.short)}</button>`,
          )
          .join('')}</div>` : '');
    },
  };
}
