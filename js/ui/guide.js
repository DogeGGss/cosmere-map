/**
 * La guía: dos o tres carteles que señalan en la pantalla cómo moverse. Se
 * muestra sola la primera vez que se llega al espacio y la primera vez que se
 * entra a un mapa (cada una con lo suyo), y vuelve con el botón "?".
 *
 * Lo señalado queda iluminado y se puede tocar de verdad: al usarlo, la guía
 * se cierra. Tocar lo oscuro pasa al cartel siguiente.
 */
const KEY = 'cosmere:guia';
const PAD = 8, GAP = 14, EDGE = 12;

let seen = {};
try {
  seen = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
} catch {
  seen = {};
}
function remember(kind) {
  seen = { ...seen, [kind]: 1 };
  try {
    localStorage.setItem(KEY, JSON.stringify(seen));
  } catch {
    /* sin almacenamiento: vale por esta visita */
  }
}

/** Rectángulo que abarca varios elementos (los que se ven), o null. */
function around(...els) {
  let box = null;
  for (const el of els) {
    const r = el?.getBoundingClientRect();
    if (!r?.width || !r.height) continue;
    box = box
      ? { l: Math.min(box.l, r.left), t: Math.min(box.t, r.top), r: Math.max(box.r, r.right), b: Math.max(box.b, r.bottom) }
      : { l: r.left, t: r.top, r: r.right, b: r.bottom };
  }
  return box;
}
const $ = (s) => document.querySelector(s);
const touch = () => matchMedia('(pointer: coarse)').matches;
const mobile = () => matchMedia('(max-width: 760px)').matches;

/** Los nombres que se pueden tocar en el espacio (los que tienen algo adentro). */
const signs = (sel) => [...document.querySelectorAll(`#cosmos-labels ${sel}:not(.off)`)];

/** El nombre con flecha del mapa más cercano al centro y sin nada encima. */
function doorway() {
  const frame = [...document.querySelectorAll('.map-frame')].pop();
  if (!frame) return [];
  const flat = !frame.classList.contains('mode-3d');
  const found = flat ? [...frame.querySelectorAll('.hs:not(.hs-soon)')] : [...frame.querySelectorAll('button.s3-label:not(.hidden)')];
  let best = [], near = Infinity;
  for (const el of found) {
    const parts = flat ? [el.querySelector('.hs-pill'), el.querySelector('.hs-dot')] : [el];
    const r = around(...parts);
    if (!r) continue;
    const x = (r.l + r.r) / 2, y = (r.t + r.b) / 2;
    const top = document.elementsFromPoint(x, y).find((e) => !e.closest('#guide'));
    if (!top || !frame.contains(top)) continue;
    const d = Math.hypot(x - innerWidth / 2, y - innerHeight / 2);
    if (d < near) [best, near] = [parts, d];
  }
  return best;
}

/** Los carteles según lo que se está mirando. `at()` da los elementos a señalar. */
function stepsFor({ mode, place, model }) {
  const back = { at: () => [$('#go-back')], title: 'Para volver', text: 'Este botón sube un nivel. Con la lupa, en cambio, vas directo a cualquier lugar.' };
  const move = touch() ? 'Deslizá para girar y pellizcá para acercar.' : 'Arrastrá para girar y usá la rueda para acercar.';
  if (mode === 'cosmos' && place.kind === 'cosmos') {
    return [
      { at: () => signs('.sys.ready'), title: 'Empezá por los dorados', text: 'Son los mundos que ya se pueden recorrer. Tocá uno para acercarte.' },
      {
        at: () => [$('#info-panel')],
        title: 'Qué estás mirando',
        text: mobile() ? 'Tocá acá abajo para leer sobre cada lugar y abrir las ciudades en 3D.' : 'Acá se cuenta cada lugar, y está el botón para abrir las ciudades en 3D.',
      },
      { at: () => [$('#search-open')], title: 'Si buscás algo puntual', text: 'Con la lupa vas directo a un lugar por su nombre. Y con el botón "?" volvés a ver esta guía.' },
    ];
  }
  if (mode === 'cosmos') {
    const planets = () => signs('.ready:not(.sys)');
    return [
      planets().length
        ? { at: planets, above: true, title: 'Entrá al planeta', text: 'El que dice "Explorar" tiene un mapa adentro: tocalo para entrar.' }
        : { at: () => [], title: 'Todavía no tiene mapa', text: `Por ahora se puede mirar desde el espacio. ${move}` },
      back,
    ];
  }
  const locked = !!$('#timeline .locked');
  return [
    doorway().length
      ? {
          at: () => door, title: 'Entrá por los nombres con flecha',
          text: model ? `Tocá uno para ir ahí. ${move}` : touch() ? 'Tocá uno para ir ahí. Deslizá para mover el mapa y pellizcá para acercar.' : 'Tocá uno para ir ahí. Arrastrá para mover el mapa y usá la rueda para acercar.',
        }
      : { at: () => [], title: 'Mirá de cerca', text: model ? move : touch() ? 'Deslizá para mover el mapa y pellizcá para acercar.' : 'Arrastrá para mover el mapa y usá la rueda para acercar.' },
    {
      at: () => [$('#timeline')], title: 'El mapa cambia con la época',
      text: `Acá elegís en qué momento de la historia lo ves.${locked ? ' Si es de un libro que no leíste, te pregunta antes de mostrarla.' : ''}`,
    },
    { at: () => [$('.map-frame:last-child .mode-toggle')], title: 'Dos formas de verlo', text: 'Pasá del modelo en 3D al plano, y de vuelta.' },
    back,
  ];
}
let door = [];

/**
 * @param btn      el botón "?"
 * @param look     () => { mode: 'cosmos' | 'map', place, model } lo que se está mirando, o null si no es momento
 */
export function createGuide(btn, { look }) {
  const root = document.createElement('div');
  root.id = 'guide';
  root.hidden = true;
  root.innerHTML =
    `<div class="gd-dim"></div><div class="gd-ring"></div>` +
    `<div class="gd-card" role="dialog" aria-labelledby="gd-title" aria-describedby="gd-text"><h2 id="gd-title"></h2><p id="gd-text"></p>` +
    `<div class="gd-foot"><button type="button" class="gd-skip">Cerrar</button><span class="gd-count"></span><button type="button" class="gd-next"></button></div></div>`;
  $('#app').append(root);
  const dim = root.querySelector('.gd-dim'), ring = root.querySelector('.gd-ring'), card = root.querySelector('.gd-card');
  const next = root.querySelector('.gd-next');
  let steps = [], i = 0, lastFocus = null;
  let size = null, spot = ''; // lo que mide el cartel y dónde quedó: medir y mover en cada cuadro frena al celular
  document.fonts?.addEventListener('loadingdone', () => (size = null));

  function close() {
    if (root.hidden) return;
    root.hidden = true;
    steps = [];
    spot = '';
    if (root.contains(document.activeElement) || document.activeElement === document.body) lastFocus?.focus?.({ preventScroll: true });
  }

  function show(n) {
    if (n >= steps.length) return close();
    i = Math.max(0, n);
    root.querySelector('#gd-title').textContent = steps[i].title;
    root.querySelector('#gd-text').textContent = steps[i].text;
    root.querySelector('.gd-count').textContent = steps.length > 1 ? `${i + 1} de ${steps.length}` : '';
    next.textContent = i === steps.length - 1 ? 'Listo' : 'Siguiente';
    size = null;
    place();
    next.focus({ preventScroll: true });
  }

  /** Ilumina lo señalado y pone el cartel al lado, donde entre. */
  function place() {
    const W = innerWidth, H = innerHeight;
    let box = around(...steps[i].at());
    if (box) {
      box = { l: Math.max(2, box.l - PAD), t: Math.max(2, box.t - PAD), r: Math.min(W - 2, box.r + PAD), b: Math.min(H - 2, box.b + PAD) };
      if (box.r - box.l < 8 || box.b - box.t < 8) box = null;
    }
    const inset = parseFloat(document.body.style.getPropertyValue('--inset-b')) || 0;
    const now = [W, H, inset, i, ...(box ? Object.values(box) : [])].join();
    if (size && now === spot) return;
    if (!size || !spot.startsWith(`${W},${H},`)) size = [card.offsetWidth, card.offsetHeight];
    spot = now;
    ring.hidden = !box;
    const [w, h] = size;
    let x = (W - w) / 2, y = H - h - GAP - inset; // sin nada que señalar, abajo, para no tapar
    if (box) {
      const { l, t, r, b } = box, k = Math.min(16, (b - t) / 2);
      Object.assign(ring.style, { left: `${l}px`, top: `${t}px`, width: `${r - l}px`, height: `${b - t}px`, borderRadius: `${k}px` });
      // el agujero es de verdad: los toques ahí llegan a lo que está abajo
      dim.style.clipPath = `path(evenodd, "M0 0H${W}V${H}H0Z M${l + k} ${t}H${r - k}A${k} ${k} 0 0 1 ${r} ${t + k}V${b - k}A${k} ${k} 0 0 1 ${r - k} ${b}H${l + k}A${k} ${k} 0 0 1 ${l} ${b - k}V${t + k}A${k} ${k} 0 0 1 ${l + k} ${t}Z")`;
      x = (l + r - w) / 2;
      const up = t - GAP - h > EDGE, down = b + GAP + h < H - EDGE;
      // debajo del nombre de un planeta está el planeta: ahí el cartel va arriba
      if (down && !(up && steps[i].above)) y = b + GAP;
      else if (up) y = t - GAP - h;
      else {
        y = (t + b - h) / 2;
        x = l - GAP - w > EDGE ? l - GAP - w : r + GAP;
      }
    } else dim.style.clipPath = '';
    x = Math.max(EDGE, Math.min(W - w - EDGE, x));
    y = Math.max(EDGE, Math.min(H - h - EDGE, y));
    card.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  let turn = 0;
  function follow() {
    if (root.hidden) return;
    if (++turn % 2) place(); // en el espacio y en los modelos, lo señalado se mueve
    requestAnimationFrame(follow);
  }

  function open() {
    const what = look();
    if (!what || !root.hidden) return;
    remember(what.mode);
    lastFocus = document.activeElement;
    door = what.mode === 'map' ? doorway() : [];
    // lo que no está en pantalla (por ejemplo, el botón 2D en un mapa sin modelo) no se explica
    steps = stepsFor(what).filter((s, n) => n === 0 || around(...s.at()));
    root.hidden = false;
    show(0);
    requestAnimationFrame(follow);
  }

  btn.addEventListener('click', open);
  next.addEventListener('click', () => show(i + 1));
  dim.addEventListener('click', () => show(i + 1));
  root.querySelector('.gd-skip').addEventListener('click', close);
  window.addEventListener('pointerdown', (e) => !root.hidden && !root.contains(e.target) && close(), true); // usó lo señalado
  window.addEventListener('hashchange', close);
  window.addEventListener('keydown', (e) => {
    if (root.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') show(i + 1);
    else if (e.key === 'ArrowLeft') show(i - 1);
    else if (e.key === 'Tab') {
      // el foco queda en los dos botones del cartel
      const other = document.activeElement === next ? root.querySelector('.gd-skip') : next;
      other.focus();
      e.preventDefault();
    } else return;
    e.stopImmediatePropagation();
  }, true);

  /*
   * La primera vez de cada una: se espera a que todo esté quieto (sin viajes,
   * preguntas ni modelos cargando) un par de segundos.
   */
  let calm = 0, last = null;
  const timer = setInterval(() => {
    if (seen.cosmos && seen.map) return clearInterval(timer);
    const what = root.hidden && !document.hidden ? look() : null;
    const key = what && !seen[what.mode] ? what.place.id : null;
    calm = key && key === last ? calm + 1 : 0;
    last = key;
    if (calm >= 3) open();
  }, 500);

  return { open, close, get isOpen() { return !root.hidden; } };
}
