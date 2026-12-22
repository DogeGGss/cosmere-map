import { esc } from '../art/svg.js';

/** Dónde estás, y el botón "Volver", que sube un nivel (lo mismo que Esc). */
export function createBreadcrumbs(el, { onNavigate, back }) {
  let parent = null;
  back.addEventListener('click', () => parent && onNavigate(parent));
  // en el celular entra en una línea: que se vea siempre el final, aunque cambie el tamaño o la letra
  const toEnd = () => (el.scrollLeft = el.scrollWidth);
  new ResizeObserver(toEnd).observe(el);
  document.fonts?.addEventListener('loadingdone', toEnd);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-place]');
    if (b) onNavigate(b.dataset.place);
  });
  return {
    render(chain) {
      el.innerHTML = chain
        .map((p, i) =>
          i === chain.length - 1
            ? `<span class="bc-current" aria-current="page">${esc(p.name)}</span>`
            : `<button type="button" class="bc-link" data-place="${esc(p.id)}">${esc(p.name)}</button><span class="bc-sep" aria-hidden="true">›</span>`,
        )
        .join('');
      const up = chain[chain.length - 2];
      parent = up?.id ?? null;
      back.hidden = !up;
      if (up) back.title = `Volver a ${up.name} (Esc)`;
      if (up) back.setAttribute('aria-label', `Volver a ${up.name}`);
      toEnd();
    },
  };
}
