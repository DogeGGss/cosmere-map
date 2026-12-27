import { PLACES } from '../content/index.js';
import { DEFAULT_TIMELINE } from '../content/timeline.js';
import { ancestry, hasMap, momentsWhereExists, timelineOf, booksOf } from '../core/registry.js';
import { getMoment, momentInfo, momentsOf } from '../core/timeline.js';
import { allowed } from '../core/reading.js';
import { esc } from '../art/svg.js';

/**
 * Buscador: una lupa arriba (o Ctrl+K, o /) abre una caja donde se escribe
 * cualquier lugar y se salta directo, sin tener que saber en qué mundo está.
 * Busca por nombre, por los nombres que tuvo en otras épocas, por dónde queda
 * y, más abajo, por lo que dice su ficha y por el libro o la saga en que está
 * ("Brazales de duelo" → Nueva Seran).
 * Si el lugar no existe en la época que se está mirando de su mundo, lleva a
 * la primera en la que existe y lo avisa.
 */

const KIND = { cosmos: 'Universo', sistema: 'Sistema', planeta: 'Mundo', region: 'Región', ciudad: 'Ciudad', edificio: 'Edificio' };
const fold = (s) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019\u00b4`]/g, "'").toLowerCase();

const ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>`;

function entries() {
  return PLACES.filter((p) => p.kind !== 'cosmos').map((p, order) => {
    const chain = ancestry(p.id).slice(1, -1); // sin el Cosmere ni el lugar mismo
    const shown = chain.some((a) => a.kind !== 'sistema') ? chain.filter((a) => a.kind !== 'sistema') : chain;
    const names = [...new Set([p.name, p.short, ...(p.states ?? []).map((s) => s.name)].filter(Boolean))];
    const { saga, books } = booksOf(p.id);
    const scene = !!(p.map?.scene || p.states?.some((s) => s.map?.scene));
    return {
      id: p.id,
      order,
      depth: chain.length,
      name: p.name,
      names: [...new Set(names.map(fold).flatMap((n) => [n, n.replace(/'/g, '')]))], // "ttelir" también encuentra T’Telir
      path: shown.map((a) => (a.kind === 'sistema' ? a.name : a.short ?? a.name)).join(' › '),
      kind: KIND[p.kind] ?? '',
      text: fold([p.summary, p.tagline, saga, ...books, ...(p.shards ?? []).map((s) => s.name), ...(p.states ?? []).map((s) => s.summary)].filter(Boolean).join(' ')),
      hasView: hasMap(p) || p.kind === 'planeta' || p.kind === 'sistema',
      drawn: !!(p.map || p.states?.some((s) => s.map)),
      scene,
    };
  });
}

/** Qué tan bien coincide una entrada con lo escrito (0: no coincide). */
function score(e, q, words) {
  let best = 0;
  for (const n of e.names) {
    if (n === q) best = Math.max(best, 120);
    else if (n.startsWith(q)) best = Math.max(best, 100);
    else if (n.split(/[\s-]+/).some((w) => w.startsWith(q))) best = Math.max(best, 85);
    else if (n.includes(q)) best = Math.max(best, 60);
  }
  if (best) return best - e.depth;
  const where = fold(`${e.path} ${e.kind}`);
  if (words.every((w) => e.names.some((n) => n.includes(w)) || where.includes(w))) return 40 - e.depth;
  if (q.length >= 3 && words.every((w) => e.text.includes(w) || where.includes(w) || e.names.some((n) => n.includes(w)))) return 15 - e.depth;
  return 0;
}

/** Marca en el nombre la parte que coincide con lo escrito. */
function highlight(name, q) {
  const i = fold(name).indexOf(q);
  if (!q || i < 0) return esc(name);
  return `${esc(name.slice(0, i))}<mark>${esc(name.slice(i, i + q.length))}</mark>${esc(name.slice(i + q.length))}`;
}

/** Las épocas (ya leídas) en las que existe un lugar. Si no existe en ninguna, el buscador no lo muestra: sería un spoiler. */
function readableMoments(id) {
  const tl = timelineOf(id);
  if (tl === DEFAULT_TIMELINE) return null; // en el espacio no hay épocas
  return momentsWhereExists(id).filter((m) => allowed(m, tl));
}
const visible = (e) => readableMoments(e.id)?.length !== 0;

/** La época en la que conviene abrir un lugar: la actual de su mundo, o la primera (ya leída) en la que existe. */
function momentFor(id) {
  const where = readableMoments(id);
  if (!where?.length || where.includes(getMoment(timelineOf(id)))) return null;
  return momentsOf(timelineOf(id)).find((m) => where.includes(m.id)) ?? null;
}

export function createSearch(openBtn, { onNavigate, onGo }) {
  const all = entries();
  const box = document.createElement('div');
  box.id = 'search';
  box.hidden = true;
  box.innerHTML =
    `<div class="sr-backdrop"></div>` +
    `<div class="sr-panel" role="dialog" aria-modal="true" aria-label="Buscar un lugar">` +
    `<label class="sr-field">${ICON}<input type="search" placeholder="Buscá un lugar, una ciudad, un mundo…" autocomplete="off" spellcheck="false" enterkeyhint="go" role="combobox" aria-expanded="true" aria-controls="sr-list" aria-autocomplete="list">` +
    `<button type="button" class="sr-close" aria-label="Cerrar">Esc</button></label>` +
    `<ul class="sr-list" id="sr-list" role="listbox"></ul>` +
    `<p class="sr-foot"><span><kbd>↑</kbd><kbd>↓</kbd> moverse</span><span><kbd>Enter</kbd> ir</span><span><kbd>Esc</kbd> cerrar</span></p>` +
    `</div>`;
  document.querySelector('#app').append(box);
  const input = box.querySelector('input');
  const list = box.querySelector('.sr-list');
  let results = [];
  let active = 0;
  let lastFocus = null;

  function row(e, i, q) {
    const later = momentFor(e.id);
    const tags = [
      e.scene ? `<span class="sr-tag">3D</span>` : '',
      later ? `<span class="sr-tag sr-era" title="${esc(momentInfo(later.id, timelineOf(e.id)).label)}">${esc(later.short)}</span>` : '',
      e.hasView ? '' : `<span class="sr-tag sr-soon">sin mapa aún</span>`,
    ].join('');
    return (
      `<li role="option" id="sr-${i}" class="sr-item${i === active ? ' active' : ''}" data-i="${i}" aria-selected="${i === active}">` +
      `<span class="sr-kind">${esc(e.kind)}</span>` +
      `<span class="sr-main"><span class="sr-name">${highlight(e.name, q)}</span>${e.path ? `<span class="sr-path">${esc(e.path)}</span>` : ''}</span>` +
      `<span class="sr-tags">${tags}</span></li>`
    );
  }

  function render() {
    const q = fold(input.value.trim());
    const words = q.split(/\s+/).filter(Boolean);
    let html = '';
    if (!q) {
      // sin nada escrito: los mundos con mapa y las estructuras en 3D
      const worlds = all.filter((e) => e.kind === 'Mundo' && e.drawn && visible(e));
      const s3d = all.filter((e) => e.scene && visible(e));
      results = [...worlds, ...s3d];
      html =
        `<li class="sr-group" role="presentation">Mundos</li>` + worlds.map((e, i) => row(e, i, '')).join('') +
        `<li class="sr-group" role="presentation">Estructuras en 3D</li>` + s3d.map((e, i) => row(e, worlds.length + i, '')).join('');
    } else {
      results = all
        .filter(visible)
        .map((e) => ({ e, s: score(e, q, words) }))
        .filter((r) => r.s > 0)
        // lo que coincide sólo por la ficha aparece cuando ningún nombre coincide
        .filter((r, _, all) => r.s >= 25 || !all.some((o) => o.s >= 25))
        .sort((a, b) => b.s - a.s || a.e.order - b.e.order)
        .slice(0, 12)
        .map((r) => r.e);
      html = results.length
        ? results.map((e, i) => row(e, i, q)).join('')
        : `<li class="sr-empty" role="presentation">No encontré "${esc(input.value.trim())}". Probá con otro nombre.</li>`;
    }
    active = Math.min(active, Math.max(0, results.length - 1));
    list.innerHTML = html;
    input.setAttribute('aria-activedescendant', results.length ? `sr-${active}` : '');
  }

  function move(d) {
    if (!results.length) return;
    active = (active + d + results.length) % results.length;
    list.querySelectorAll('.sr-item').forEach((li) => {
      const on = Number(li.dataset.i) === active;
      li.classList.toggle('active', on);
      li.setAttribute('aria-selected', String(on));
      if (on) li.scrollIntoView({ block: 'nearest' });
    });
    input.setAttribute('aria-activedescendant', `sr-${active}`);
  }

  function choose(i) {
    const e = results[i];
    if (!e) return;
    close(false);
    const later = momentFor(e.id);
    if (later) onGo(e.id, later.id);
    else onNavigate(e.id);
  }

  function open() {
    if (!box.hidden) return;
    lastFocus = document.activeElement;
    box.hidden = false;
    document.body.classList.add('search-open');
    input.value = '';
    active = 0;
    render();
    requestAnimationFrame(() => {
      box.classList.add('shown');
      input.focus();
    });
  }

  function close(restore = true) {
    if (box.hidden) return;
    box.classList.remove('shown');
    document.body.classList.remove('search-open');
    box.hidden = true;
    if (restore) lastFocus?.focus?.({ preventScroll: true });
  }

  input.addEventListener('input', () => {
    active = 0;
    render();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') move(1);
    else if (e.key === 'ArrowUp') move(-1);
    else if (e.key === 'Enter') choose(active);
    else if (e.key === 'Escape') close();
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  list.addEventListener('click', (e) => {
    const li = e.target.closest('.sr-item');
    if (li) choose(Number(li.dataset.i));
  });
  list.addEventListener('pointermove', (e) => {
    const li = e.target.closest('.sr-item');
    if (li && Number(li.dataset.i) !== active) move(Number(li.dataset.i) - active);
  });
  box.querySelector('.sr-backdrop').addEventListener('click', () => close());
  box.querySelector('.sr-close').addEventListener('click', () => close());
  openBtn.addEventListener('click', open);

  window.addEventListener('keydown', (e) => {
    const typing = e.target.closest?.('input, textarea, [contenteditable]');
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      box.hidden ? open() : close();
    } else if (e.key === '/' && !typing && box.hidden) {
      e.preventDefault();
      open();
    }
  });

  return { open, close };
}

export { ICON as SEARCH_ICON };
