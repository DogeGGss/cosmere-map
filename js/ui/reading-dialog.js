import { TIMELINES } from '../content/timeline.js';
import { answer, answered, limitOrder, setLimit, NO_LIMIT, NOTHING } from '../core/reading.js';
import { esc } from '../art/svg.js';

/**
 * Pregunta hasta dónde leyó cada uno de una saga, para no mostrarle épocas
 * que todavía no leyó. Dos formas:
 *   ask(tl)                 ¿hasta dónde leíste? (una opción por libro o grupo de libros)
 *   ask(tl, { wanted: id }) quiere ver una época bloqueada: ¿ya leíste sus libros?
 * Devuelve una promesa: true si ahora se puede ver lo pedido.
 */
const and = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} y ${list[list.length - 1]}` : list[0] ?? '');

export function createReadingDialog() {
  const box = document.createElement('div');
  box.id = 'reading';
  box.hidden = true;
  box.innerHTML = `<div class="rd-backdrop"></div><div class="rd-panel" role="dialog" aria-modal="true" aria-labelledby="rd-title"></div>`;
  document.querySelector('#app').append(box);
  const panel = box.querySelector('.rd-panel');
  let finish = null;
  let asking = null; // de qué línea se está preguntando
  let lastFocus = null;

  function close(result) {
    if (box.hidden) return;
    box.classList.remove('shown');
    box.hidden = true;
    document.body.classList.remove('reading-open');
    lastFocus?.focus?.({ preventScroll: true });
    const f = finish;
    finish = null;
    f?.(result);
  }

  function open() {
    lastFocus = document.activeElement;
    box.hidden = false;
    document.body.classList.add('reading-open');
    requestAnimationFrame(() => {
      box.classList.add('shown');
      panel.querySelector('.rd-option.current, .rd-option, .rd-primary')?.focus({ preventScroll: true });
    });
  }

  /** ¿Hasta dónde leíste? */
  function renderQuestion(tl, wanted, step = '') {
    const t = TIMELINES[tl];
    const now = answer(tl), last = t.moments[t.moments.length - 1].id;
    const all = now === NO_LIMIT || now === last;
    const options = [{ value: NOTHING, title: 'Todavía nada', sub: `se ve sólo ${t.moments[0].label}`, current: now === NOTHING || (now === t.moments[0].id && !t.moments[0].books?.length) }];
    for (const m of t.moments) if (m.books?.length) {
      options.push({ value: m.id, title: m.books[m.books.length - 1], sub: `${and(m.books)} · hasta ${m.label}`, current: m.id === now && !all });
    }
    options.push({ value: NO_LIMIT, title: 'Leí todo, o no me importan los spoilers', sub: 'se ve todo, sin límite', current: all });
    panel.innerHTML =
      `<p class="rd-kicker">Sin spoilers${step ? ` · ${esc(step)}` : ''}</p>` +
      `<h2 id="rd-title">¿Hasta dónde leíste ${esc(t.saga ?? t.name)}?</h2>` +
      `<p class="rd-text">Así el mapa no te muestra épocas de libros que todavía no leíste. Lo podés cambiar cuando quieras desde la línea del tiempo.</p>` +
      `<div class="rd-options">${options
        .map((o) => `<button type="button" class="rd-option${o.current ? ' current' : ''}" data-value="${esc(o.value)}"><span class="rd-o-title">${esc(o.title)}</span><span class="rd-o-sub">${esc(o.sub)}</span></button>`)
        .join('')}</div>` +
      `<button type="button" class="rd-later">${answered(tl) ? 'Dejarlo como está' : 'Después'}</button>`;
    panel.querySelectorAll('.rd-option').forEach((b) =>
      b.addEventListener('click', () => {
        setLimit(tl, b.dataset.value);
        const t2 = TIMELINES[tl].moments.findIndex((m) => m.id === wanted);
        close(wanted ? limitOrder(tl) >= t2 : true);
      }),
    );
    panel.querySelector('.rd-later').addEventListener('click', () => close(false));
  }

  /** Quiere ver una época bloqueada. */
  function renderWanted(tl, wanted) {
    const t = TIMELINES[tl];
    const i = t.moments.findIndex((m) => m.id === wanted);
    const m = t.moments[i];
    // para ver esta época hay que haber leído sus libros y los de las anteriores
    const books = t.moments.slice(limitOrder(tl) + 1, i + 1).flatMap((x) => x.books ?? []);
    panel.innerHTML =
      `<p class="rd-kicker">Puede tener spoilers</p>` +
      `<h2 id="rd-title">${esc(m.label)}</h2>` +
      `<p class="rd-text">Esta época cuenta lo que pasa en <strong>${esc(and(books))}</strong>. ¿Ya ${books.length > 1 ? 'los' : 'lo'} leíste?</p>` +
      `<div class="rd-actions"><button type="button" class="rd-primary">Sí, ya ${books.length > 1 ? 'los' : 'lo'} leí</button>` +
      `<button type="button" class="rd-secondary">No, quedarme acá</button></div>` +
      `<button type="button" class="rd-later">Elegir hasta dónde leí</button>`;
    panel.querySelector('.rd-primary').addEventListener('click', () => {
      setLimit(tl, wanted);
      close(true);
    });
    panel.querySelector('.rd-secondary').addEventListener('click', () => close(false));
    panel.querySelector('.rd-later').addEventListener('click', () => {
      renderQuestion(tl, wanted);
      panel.querySelector('.rd-option')?.focus({ preventScroll: true });
    });
  }

  box.querySelector('.rd-backdrop').addEventListener('click', () => close(false));
  window.addEventListener(
    'keydown',
    (e) => {
      if (box.hidden || e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      close(false);
    },
    true,
  );

  return {
    get open() {
      return !box.hidden;
    },
    /** Se va a otro lugar sin contestar: cierra la pregunta y devuelve de qué línea era. */
    dismiss() {
      if (box.hidden) return null;
      close(false);
      return asking;
    },
    ask(tl, { wanted = null, step = '' } = {}) {
      if (!TIMELINES[tl]) return Promise.resolve(true);
      close(false); // si había otra pregunta abierta, queda sin respuesta
      asking = tl;
      if (wanted) renderWanted(tl, wanted);
      else renderQuestion(tl, null, step);
      open();
      return new Promise((resolve) => (finish = resolve));
    },
  };
}
