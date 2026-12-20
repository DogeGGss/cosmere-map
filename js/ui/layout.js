/**
 * Mide cuánto lugar ocupa la interfaz (barra de ubicación, panel de
 * información y línea del tiempo) y lo guarda en variables CSS:
 * --inset-t, --inset-r y --inset-b. Los mapas se dibujan sólo en el espacio
 * que queda libre, así ningún texto queda debajo de un panel.
 */
const GAP = 8;

export function watchLayout() {
  const body = document.body;
  const crumbs = document.querySelector('#breadcrumbs');
  const panel = document.querySelector('#info-panel');
  const timeline = document.querySelector('#timeline');
  const mobile = matchMedia('(max-width: 760px)');
  let queued = false;
  let passes = 0;

  const update = () => {
    queued = false;
    const H = innerHeight, W = innerWidth;
    const top = crumbs.getBoundingClientRect();
    const tl = timeline.getBoundingClientRect();
    const pr = panel.getBoundingClientRect();
    const open = !panel.classList.contains('collapsed');
    let t = top.height ? top.bottom + GAP : 0;
    let b = tl.height ? H - tl.top + GAP : 0;
    let r = 0;
    // En el celular el panel es una hoja abajo, justo arriba de la línea del tiempo. Abierta se
    // pone encima del mapa: el mapa sólo deja lugar para la parte que asoma (el nombre del lugar).
    if (mobile.matches && pr.height) {
      const peek = panel.querySelector('.ip-peek');
      const top = pr.bottom - (peek?.offsetHeight ?? pr.height) - 2;
      b = Math.max(b, H - top + GAP);
    }
    else if (open && pr.height) r = W - pr.left + GAP;
    else if (pr.height && pr.top < H / 2) {
      // Cerrado arriba a la derecha: es un botón a la altura de la barra de ubicación.
      t = Math.max(t, pr.bottom + GAP);
    }
    let changed = false;
    const set = (k, v) => {
      const px = `${Math.max(0, Math.round(v))}px`;
      if (body.style.getPropertyValue(k) === px) return;
      body.style.setProperty(k, px);
      changed = true;
    };
    // sin línea del tiempo (en el espacio), el panel del celular queda apoyado abajo
    set('--tl-space', tl.height ? H - tl.top + GAP : GAP + 4);
    set('--inset-t', t);
    set('--inset-r', r);
    set('--inset-b', b);
    // Mover un panel puede mover a otro (el panel del celular sigue a la línea del tiempo): medir de nuevo.
    if (changed && ++passes < 4) schedule();
    else passes = 0;
  };
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };

  const ro = new ResizeObserver(schedule);
  for (const el of [crumbs, panel, timeline]) ro.observe(el);
  new MutationObserver(schedule).observe(panel, { attributes: true, attributeFilter: ['class'] });
  addEventListener('resize', schedule);
  mobile.addEventListener?.('change', schedule);
  update();
}
