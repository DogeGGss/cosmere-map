export function createTooltip(el) {
  let visible = false;
  return {
    show(html, x, y) {
      el.innerHTML = html;
      el.classList.add('show');
      visible = true;
      this.move(x, y);
    },
    move(x, y) {
      if (!visible) return;
      const pad = 18;
      const r = el.getBoundingClientRect();
      let left = x + pad, top = y + pad;
      if (left + r.width > innerWidth - 8) left = x - r.width - pad;
      if (top + r.height > innerHeight - 8) top = y - r.height - pad;
      el.style.transform = `translate(${Math.max(8, left)}px, ${Math.max(8, top)}px)`;
    },
    hide() {
      visible = false;
      el.classList.remove('show');
    },
  };
}
