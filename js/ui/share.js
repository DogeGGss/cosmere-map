/**
 * Compartir: el link exacto de lo que se está mirando (lugar, época y, en las
 * estructuras con modelo, si se ve en 3D o en plano). En el celular abre el
 * menú de compartir del teléfono; en la computadora copia el link y avisa.
 */
export function createShare(btn, { current }) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  document.querySelector('#app').append(toast);
  let timer = 0;

  function say(text) {
    toast.textContent = text;
    toast.classList.add('shown');
    clearTimeout(timer);
    timer = setTimeout(() => toast.classList.remove('shown'), 2200);
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // sin portapapeles moderno (p. ej. fuera de https): el método viejo
      const ta = Object.assign(document.createElement('textarea'), { value: text });
      ta.style.cssText = 'position:fixed;opacity:0';
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand?.('copy');
      ta.remove();
      return !!ok;
    }
  }

  btn.addEventListener('click', async () => {
    const { url, title } = current();
    const phone = matchMedia('(pointer: coarse)').matches;
    if (phone && navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return; // lo cerró: no pasa nada
      }
    }
    say((await copy(url)) ? 'Link copiado: abre este mismo lugar y esta época' : 'No se pudo copiar el link');
  });
}
