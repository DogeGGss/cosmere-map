import { esc } from '../art/svg.js';

export function createBreadcrumbs(el, { onNavigate }) {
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
      el.scrollLeft = el.scrollWidth; // en el celular entra en una línea: que se vea el final
    },
  };
}
