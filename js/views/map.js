/**
 * Vista de mapa 2D (SVG): arrastrar para mover, rueda o pellizco para acercar,
 * clic en un punto para entrar. Las transiciones hacen zoom hacia el lugar
 * elegido (al entrar) o desde él (al volver).
 */
import { getMoment, momentInfo, order } from '../core/timeline.js';
import { resolve, hasMap, momentsWhereExists, visibleHotspots } from '../core/registry.js';
import { esc } from '../art/svg.js';
import { freshen, settle } from '../art/terrain.js';

const ZOOM_TRANSITION = 5;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const artCache = new WeakMap();
// Si el lugar tiene modelo 3D, se abre en 3D salvo que se haya elegido el plano.
let prefer3D = true;
/** Abrir las estructuras en 3D (por defecto) o en plano; un link compartido puede pedir el plano. */
export function setPrefer3D(v) {
  prefer3D = !!v;
}

/** Pide de una vez todo lo que hace falta para el modelo 3D de un lugar; si no, cada archivo se descubre recién al llegar el anterior. */
export function preload3D(map) {
  if (!map?.scene || !prefer3D) return;
  const quiet = (p) => p.catch(() => {}); // si falla, lo avisa setMode
  quiet(import('./scene3d.js'));
  quiet(import('../art/piezas3d.js'));
  quiet(map.scene.load());
}

function renderArt(map) {
  if (typeof map.art !== 'function') return map.art ?? '';
  if (!artCache.has(map)) artCache.set(map, map.art());
  return freshen(artCache.get(map));
}

// Qué etiqueta gana cuando dos se pisan (las de mayor número se quedan).
const LABEL_PRIORITY = [
  ['.ct-title, .ct-sub', 100],
  ['.hs-label', 90],
  ['.lbl-alert', 80],
  ['.lbl-region', 70],
  ['.lbl-sea', 60],
  ['.lbl-domain', 50],
  ['.lbl-town', 40],
  ['.lbl-small', 30],
  ['.lbl-note', 20],
];
// Lo más chico que puede verse una letra en la pantalla, en px (las de `--font-body` son más menudas).
const MIN_PX = [['.lbl-region, .lbl-alert, .lbl-domain', 10.5], ['.lbl-town', 13.5], ['.lbl-sea, .lbl-small, .lbl-note, .ct-sub', 13]];
const MAX_GROWTH = 1.7;
const KEEP = 90; // desde esta prioridad la etiqueta nunca se oculta

/** Ajusta la pastilla de un punto clicable al tamaño y lugar de su nombre. */
function fitPill(label) {
  const pill = label.previousElementSibling;
  if (!pill?.classList.contains('hs-pill')) return;
  let b;
  try {
    b = label.getBBox();
  } catch {
    return;
  }
  if (!b.width) return;
  const px = 9, py = 3;
  pill.setAttribute('x', (b.x - px).toFixed(1));
  pill.setAttribute('y', (b.y - py).toFixed(1));
  pill.setAttribute('width', (b.width + px * 2).toFixed(1));
  pill.setAttribute('height', (b.height + py * 2).toFixed(1));
  pill.setAttribute('rx', ((b.height + py * 2) / 2).toFixed(1));
}

/** Las cuatro esquinas de un texto en la pantalla (sirve también para textos girados). */
function corners(el) {
  const b = el.getBBox();
  const m = el.getScreenCTM();
  if (!m || !b.width) return null;
  return [[b.x, b.y], [b.x + b.width, b.y], [b.x + b.width, b.y + b.height], [b.x, b.y + b.height]].map(([x, y]) => {
    const p = new DOMPoint(x, y).matrixTransform(m);
    return [p.x, p.y];
  });
}

/** ¿Se tocan dos rectángulos (girados o no)? Prueba de ejes separadores. */
function touching(a, b, pad = 1) {
  for (const q of [a, b]) {
    for (let i = 0; i < 4; i++) {
      const [x1, y1] = q[i], [x2, y2] = q[(i + 1) % 4];
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const nx = (y2 - y1) / len, ny = (x1 - x2) / len;
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const [x, y] of a) { const d = x * nx + y * ny; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
      for (const [x, y] of b) { const d = x * nx + y * ny; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
      if (a1 - pad <= b0 || b1 - pad <= a0) return false;
    }
  }
  return true;
}

const KIND_ARTICLE = { ciudad: 'Esta ciudad', edificio: 'Este edificio', region: 'Esta región', planeta: 'Este planeta' };

export class MapView {
  constructor(layer, { onNavigate, onSetMoment, tooltip }) {
    this.layer = layer;
    this.onNavigate = onNavigate;
    this.onSetMoment = onSetMoment;
    this.tooltip = tooltip;
    this.frame = null;
    // las pastillas y los nombres se miden de nuevo cuando llega su letra
    document.fonts?.addEventListener('loadingdone', () => {
      if (!this.frame?.svg) return;
      for (const t of this.frame.texts ?? []) t.shown = null;
      this.scheduleDeclutter(this.frame);
    });
  }

  get visible() {
    return !!this.frame;
  }

  /* ---------- construcción ---------- */

  build(place) {
    const el = document.createElement('div');
    el.className = 'map-frame';
    const f = { el, placeId: place.id, view: { k: 1, x: 0, y: 0 }, hotspots: new Map(), W: 1000, H: 640 };
    el._frame = f;
    if (!place.exists) this.buildMissing(f, place);
    else if (!place.map) this.buildStub(f, place);
    else this.buildMap(f, place);
    return f;
  }

  buildMap(f, place) {
    const { map } = place;
    const W = (f.W = map.width ?? 1000);
    const H = (f.H = map.height ?? 640);
    f.maxZoom = map.maxZoom ?? 6;
    for (const [k, v] of Object.entries(map.theme ?? {})) f.el.style.setProperty(`--${k}`, v);

    const spots = visibleHotspots(place).map((h) => ({ h, target: resolve(h.place) }));
    for (const { h, target } of spots) f.hotspots.set(target.id, { x: h.x, y: h.y });

    // el plano de una estructura que se abre en 3D no se ve: se dibuja (y se baja su imagen) recién si se lo pide
    f.planPending = !!map.scene && prefer3D;
    preload3D(map);
    f.el.innerHTML =
      `<svg class="map-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mapa de ${esc(place.name)}">` +
      `<g class="viewport"><rect class="sea" width="${W}" height="${H}"/>` +
      // el dibujo no se sale del cuadro (caminos, ríos y costas siguen de largo)
      `<svg class="map-art" x="0" y="0" width="${W}" height="${H}" overflow="hidden">${f.planPending ? '' : renderArt(map)}</svg>` +
      `<g class="hotspots">${spots.map((s) => this.hotspotSvg(s)).join('')}</g></g></svg>` +
      `<div class="scene3d"></div>` +
      `<div class="map-controls">${map.scene ? `<button type="button" class="mode-toggle" data-mode aria-label="Cambiar entre 3D y plano"></button>` : ''}<button type="button" data-zoom="in" aria-label="Acercar">+</button><button type="button" data-zoom="out" aria-label="Alejar">−</button><button type="button" data-zoom="reset" aria-label="Ver todo">⤢</button></div>`;

    f.svg = f.el.querySelector('svg');
    f.viewport = f.el.querySelector('.viewport');
    f.scalers = [...f.el.querySelectorAll('.hs-scale')];
    this.bindMap(f);
    this.apply(f);
    f.ro = new ResizeObserver(() => this.scheduleDeclutter(f));
    f.ro.observe(f.svg);
    if (map.scene) {
      f.sceneDef = map.scene;
      f.map = map;
      this.setMode(f, prefer3D ? '3d' : 'plan');
    }
  }

  /** Dibuja el plano que había quedado pendiente. */
  drawPlan(f) {
    if (!f.planPending) return;
    f.planPending = false;
    f.el.querySelector('.map-art').innerHTML = renderArt(f.map);
    f.texts = null;
    if (!f.el.isConnected) return;
    settle(f.el);
    this.home(f);
  }

  hotspotSvg({ h, target }) {
    const ready = hasMap(target);
    const name = h.label ?? target.name;
    const side = h.labelPos === 'left' || h.labelPos === 'right';
    const lx = h.labelPos === 'right' ? 13 : h.labelPos === 'left' ? -13 : 0;
    const ly = side ? 6 : h.labelPos === 'above' ? -17 : 27;
    const anchor = h.labelPos === 'right' ? ' style="text-anchor:start"' : h.labelPos === 'left' ? ' style="text-anchor:end"' : '';
    return (
      `<g class="hs${ready ? '' : ' hs-soon'}" data-place="${esc(target.id)}" tabindex="0" role="link" aria-label="${esc(name)}">` +
      (h.area ? `<path class="hs-region" d="${h.area}"/>` : '') +
      `<g transform="translate(${h.x} ${h.y})"><g class="hs-scale">` +
      `<circle class="hs-hit" r="24"/>` +
      (ready ? `<circle class="hs-pulse" r="9"/>` : '') +
      `<circle class="hs-halo" r="10"/><circle class="hs-dot" r="4.5"/>` +
      // el nombre va en una pastilla (la mide fitPill cuando el mapa ya está en la página), con ›  si se puede entrar
      `<rect class="hs-pill"/>` +
      `<text class="hs-label" x="${lx}" y="${ly}"${anchor}${side ? ' data-side="1"' : ''}>${esc(name)}${ready ? `<tspan class="hs-arrow" dx="5">›</tspan>` : ''}</text>` +
      `</g></g></g>`
    );
  }

  buildStub(f, place) {
    f.el.classList.add('map-message');
    const parent = place.parent ? resolve(place.parent) : null;
    f.el.innerHTML =
      `<div class="msg-card"><p class="msg-kicker">Próximamente</p><h2>${esc(place.name)}</h2>` +
      `<p>Este mapa todavía no fue dibujado.</p>` +
      (place.summary ? `<p class="msg-summary">${esc(place.summary)}</p>` : '') +
      (parent ? `<div class="msg-actions"><button type="button" class="ghost" data-place="${esc(parent.id)}">Volver a ${esc(parent.name)}</button></div>` : '') +
      `</div>`;
    this.bindMessage(f);
  }

  buildMissing(f, place) {
    f.el.classList.add('map-message');
    const now = order(getMoment());
    const where = momentsWhereExists(place.id);
    let nearest = null;
    for (const id of where) {
      if (!nearest || Math.abs(order(id) - now) < Math.abs(order(nearest) - now)) nearest = id;
    }
    const later = nearest && order(nearest) > now;
    const parent = place.parent ? resolve(place.parent) : null;
    const subject = KIND_ARTICLE[place.kind] ?? 'Este lugar';
    f.el.innerHTML =
      `<div class="msg-card"><p class="msg-kicker">${esc(momentInfo().label)}</p><h2>${esc(place.name)}</h2>` +
      `<p>${subject} ${later ? 'todavía no existe' : 'ya no existe'} en esta época.</p>` +
      `<div class="msg-actions">` +
      (nearest ? `<button type="button" data-moment="${esc(nearest)}">Viajar a: ${esc(momentInfo(nearest).label)}</button>` : '') +
      (parent ? `<button type="button" class="ghost" data-place="${esc(parent.id)}">Volver a ${esc(parent.name)}</button>` : '') +
      `</div></div>`;
    this.bindMessage(f);
  }

  bindMessage(f) {
    f.el.addEventListener('click', (e) => {
      const p = e.target.closest('[data-place]');
      if (p) this.onNavigate(p.dataset.place);
      const m = e.target.closest('[data-moment]');
      if (m) this.onSetMoment(m.dataset.moment);
    });
  }

  /* ---------- interacción ---------- */

  bindMap(f) {
    const svg = f.svg;
    const pointers = new Map();
    let downHs = null, moved = false, start = null, pinch = null;

    svg.addEventListener('pointerdown', (e) => {
      if (this.busy) return;
      svg.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        downHs = e.target.closest('.hs');
        moved = false;
        start = { x: e.clientX, y: e.clientY };
      } else if (pointers.size === 2) {
        downHs = null;
        moved = true;
        const [a, b] = [...pointers.values()];
        pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), k: f.view.k };
      }
    });

    svg.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) {
        const hs = e.target.closest('.hs');
        if (hs) this.tooltip.move(e.clientX, e.clientY);
        return;
      }
      const prev = pointers.get(e.pointerId);
      const cur = { x: e.clientX, y: e.clientY };
      pointers.set(e.pointerId, cur);
      if (pointers.size === 1) {
        if (!moved && Math.hypot(cur.x - start.x, cur.y - start.y) > 5) {
          moved = true;
          f.el.classList.add('dragging');
          this.tooltip.hide();
        }
        if (moved) {
          const s = this.unitsPerPx(f);
          f.view.x += (cur.x - prev.x) * s;
          f.view.y += (cur.y - prev.y) * s;
          this.clamp(f);
          this.apply(f);
        }
      } else if (pointers.size === 2 && pinch) {
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const mid = this.toViewBox(f, (a.x + b.x) / 2, (a.y + b.y) / 2);
        this.zoomAt(f, mid, (pinch.k * dist) / pinch.dist);
      }
    });

    const end = (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (pointers.size === 0) {
        f.el.classList.remove('dragging');
        if (!moved && downHs && !this.busy) this.onNavigate(downHs.dataset.place);
        downHs = null;
      }
    };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', end);

    svg.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (this.busy) return;
        this.zoomAt(f, this.toViewBox(f, e.clientX, e.clientY), f.view.k * Math.exp(-e.deltaY * 0.0016));
      },
      { passive: false },
    );

    svg.addEventListener('dblclick', (e) => {
      if (e.target.closest('.hs') || this.busy) return;
      const p = this.toViewBox(f, e.clientX, e.clientY);
      const k = Math.min(f.maxZoom, f.view.k * 2);
      const mp = { x: (p.x - f.view.x) / f.view.k, y: (p.y - f.view.y) / f.view.k };
      this.animateView(f, this.clamped(f, { k, x: p.x - mp.x * k, y: p.y - mp.y * k }), 450);
    });

    svg.addEventListener('pointerover', (e) => {
      const hs = e.target.closest('.hs');
      if (!hs || pointers.size) return;
      const target = resolve(hs.dataset.place);
      if (!target) return;
      const ready = hasMap(target);
      this.tooltip.show(
        `<strong>${esc(target.name)}</strong>${target.summary ? `<span>${esc(target.summary)}</span>` : ''}<em>${ready ? 'Clic para entrar' : 'Próximamente'}</em>`,
        e.clientX,
        e.clientY,
      );
    });
    svg.addEventListener('pointerout', (e) => {
      const hs = e.target.closest('.hs');
      if (hs && !hs.contains(e.relatedTarget)) this.tooltip.hide();
    });
    svg.addEventListener('keydown', (e) => {
      const hs = e.target.closest?.('.hs');
      if (hs && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.onNavigate(hs.dataset.place);
      }
    });

    f.el.querySelector('.map-controls').addEventListener('click', (e) => {
      if (e.target.closest('[data-mode]')) {
        prefer3D = f.mode !== '3d';
        return this.setMode(f, prefer3D ? '3d' : 'plan');
      }
      const b = e.target.closest('[data-zoom]');
      if (!b || this.busy) return;
      if (f.mode === '3d') return f.scene?.zoom(b.dataset.zoom);
      const center = { x: f.W / 2, y: f.H / 2 };
      const mp = { x: (center.x - f.view.x) / f.view.k, y: (center.y - f.view.y) / f.view.k };
      const zoom = b.dataset.zoom;
      if (zoom === 'reset') return this.animateView(f, { k: 1, x: 0, y: 0 }, 500);
      const k = Math.max(1, Math.min(f.maxZoom, f.view.k * (zoom === 'in' ? 1.6 : 1 / 1.6)));
      this.animateView(f, this.clamped(f, { k, x: center.x - mp.x * k, y: center.y - mp.y * k }), 350);
    });
  }

  unitsPerPx(f) {
    return 1 / f.svg.getScreenCTM().a;
  }

  /** Punto de la pantalla → coordenadas del viewBox (sin el zoom propio). */
  toViewBox(f, cx, cy) {
    const p = new DOMPoint(cx, cy).matrixTransform(f.svg.getScreenCTM().inverse());
    return { x: p.x, y: p.y };
  }

  zoomAt(f, p, k) {
    const k2 = Math.max(1, Math.min(f.maxZoom, k));
    const mx = (p.x - f.view.x) / f.view.k, my = (p.y - f.view.y) / f.view.k;
    f.view = { k: k2, x: p.x - mx * k2, y: p.y - my * k2 };
    this.clamp(f);
    this.apply(f);
  }

  /** Lo que se ve de la pantalla, en coordenadas del viewBox (en un celular vertical es más alto que el mapa). */
  visibleBox(f) {
    const r = f.svg?.getBoundingClientRect();
    if (!r?.width || !r.height) return { x0: 0, y0: 0, x1: f.W, y1: f.H };
    const a = this.toViewBox(f, r.left, r.top), b = this.toViewBox(f, r.right, r.bottom);
    return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
  }

  /**
   * Cuánto se puede mover el mapa: si con el zoom ya es más grande que la pantalla, tiene que
   * cubrirla entera (nunca queda un hueco vacío); si no, al menos el recuadro del mapa.
   */
  clamped(f, v) {
    const vis = this.visibleBox(f);
    const axis = (pos, L, v0, v1) => {
      const len = L * v.k;
      const [lo, hi] = len >= v1 - v0 ? [v1 - len, v0] : [L - len, 0];
      return Math.min(hi, Math.max(lo, pos));
    };
    return { k: v.k, x: axis(v.x, f.W, vis.x0, vis.x1), y: axis(v.y, f.H, vis.y0, vis.y1) };
  }

  /**
   * El encuadre inicial. En una pantalla apaisada, el mapa entero. En un celular vertical el
   * mapa entero sería una franja finita: se acerca hasta llenar casi todo el alto (sin pasarse
   * de 2.4×) y se puede arrastrar para ver los costados; ⤢ sigue mostrando el mapa entero.
   */
  homeView(f) {
    const vis = this.visibleBox(f);
    const k = Math.min(2.4, f.maxZoom ?? 6, (vis.y1 - vis.y0) / f.H / 1.08);
    if (k < 1.25) return { k: 1, x: 0, y: 0 };
    return this.clamped(f, { k, x: f.W / 2 - (f.W / 2) * k, y: f.H / 2 - (f.H / 2) * k });
  }

  home(f) {
    if (!f.viewport || f.planPending) return;
    f.view = this.homeView(f);
    this.apply(f);
  }

  clamp(f) {
    f.view = this.clamped(f, f.view);
  }

  apply(f) {
    if (!f.viewport) return;
    const { k, x, y } = f.view;
    f.viewport.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${k.toFixed(4)})`);
    const s = (1 / Math.sqrt(k)).toFixed(4);
    for (const el of f.scalers) el.setAttribute('transform', `scale(${s})`);
    this.scheduleDeclutter(f);
  }

  /** Zoom animado, interpolando el centro y el zoom en escala logarítmica. */
  animateView(f, to, ms) {
    if (!f.viewport) return wait(ms);
    const from = { ...f.view };
    const c0 = { x: (f.W / 2 - from.x) / from.k, y: (f.H / 2 - from.y) / from.k };
    const c1 = { x: (f.W / 2 - to.x) / to.k, y: (f.H / 2 - to.y) / to.k };
    const lk0 = Math.log(from.k), lk1 = Math.log(to.k);
    return new Promise((res) => {
      const t0 = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - t0) / ms);
        const e = ease(t);
        const k = Math.exp(lk0 + (lk1 - lk0) * e);
        const cx = c0.x + (c1.x - c0.x) * e, cy = c0.y + (c1.y - c0.y) * e;
        f.view = { k, x: f.W / 2 - cx * k, y: f.H / 2 - cy * k };
        this.apply(f);
        if (t < 1) requestAnimationFrame(step);
        else res();
      };
      requestAnimationFrame(step);
    });
  }

  focusView(f, p, k = ZOOM_TRANSITION) {
    return { k, x: f.W / 2 - p.x * k, y: f.H / 2 - p.y * k };
  }

  /* ---------- vista 3D ---------- */

  /** Pasa un mapa con modelo entre la vista 3D y el plano. */
  async setMode(f, mode) {
    f.mode = mode;
    f.el.classList.toggle('mode-3d', mode === '3d');
    const btn = f.el.querySelector('[data-mode]');
    if (btn) {
      btn.textContent = mode === '3d' ? '2D' : '3D';
      btn.title = mode === '3d' ? 'Ver el plano, desde arriba' : 'Ver en 3D';
      btn.setAttribute('aria-label', btn.title);
    }
    if (mode !== '3d') {
      f.scene?.stop();
      this.drawPlan(f);
      this.scheduleDeclutter(f, 0);
      return;
    }
    if (f.scene) return f.scene.start();
    // el modelo se arma cuando el cuadro ya está en la página (hace falta su tamaño)
    for (let i = 0; i < 120 && !f.el.isConnected && !f.disposed; i++) await new Promise((r) => requestAnimationFrame(r));
    if (f.disposed || f.scene) return;
    f.el.classList.add('scene-loading');
    const { Scene3D } = await import('./scene3d.js');
    if (f.disposed) return;
    f.scene = new Scene3D(f.el.querySelector('.scene3d'), { onNavigate: this.onNavigate, tooltip: this.tooltip });
    try {
      await f.scene.init(f.sceneDef, f.cameraState, f.arrival);
    } catch (err) {
      console.error(err);
      f.scene.dispose();
      f.scene = null;
      this.setMode(f, 'plan');
    } finally {
      f.el.classList.remove('scene-loading');
    }
    if (f.mode !== '3d') f.scene?.stop();
  }

  disposeFrame(f) {
    if (!f) return;
    f.disposed = true;
    f.ro?.disconnect();
    f.scene?.dispose();
  }

  /* ---------- transiciones ---------- */

  enter(f, cls) {
    f.el.classList.add(cls);
    void f.el.offsetWidth;
    requestAnimationFrame(() => f.el.classList.remove(cls));
  }

  /**
   * Muestra un lugar. `direction`: 'in' (entrar a un hijo; `focusId` es el
   * punto del mapa actual hacia el que se hace zoom), 'out' (volver a un
   * ancestro; `focusId` es el punto del mapa nuevo desde el que se aleja),
   * 'space' (llegar desde el espacio) o 'fade'.
   */
  async show(place, { direction = 'fade', focusId = null } = {}) {
    this.busy = true;
    this.tooltip.hide();
    const old = this.frame;
    const next = this.build(place);
    this.frame = next;
    // si el lugar nuevo se abre en 3D, la cámara llega bajando, o alejándose del lugar del que se vuelve
    // (el modelo se arma recién cuando el cuadro está en la página, así que llega a tiempo de leerlo)
    next.arrival = direction === 'out' ? { focus: focusId } : direction === 'in' ? { from: 'above' } : direction === 'space' ? { from: 'space' } : null;
    // entrando desde un modelo 3D, la cámara vuela hacia el nombre que se tocó
    const fly3d = direction === 'in' && old?.mode === '3d' && old.scene?.hasLink(focusId);
    try {
      if (direction === 'in' && (fly3d || old?.hotspots.has(focusId))) {
        const zoom = fly3d ? old.scene.flyTo(focusId, 1000) : this.animateView(old, this.focusView(old, old.hotspots.get(focusId)), 950);
        await wait(fly3d ? 600 : 480);
        this.layer.appendChild(next.el);
        settle(next.el);
        this.home(next);
        this.enter(next, 'enter-in');
        old.el.classList.add('leave-in');
        await zoom;
        await wait(350);
      } else if (direction === 'out' && old) {
        const p = !next.planPending && next.hotspots.get(focusId);
        this.layer.insertBefore(next.el, old.el);
        settle(next.el);
        this.home(next);
        if (p) {
          next.view = this.focusView(next, p);
          this.apply(next);
        }
        this.enter(next, 'enter-out');
        old.el.classList.add('leave-out');
        await (p ? this.animateView(next, this.homeView(next), 1000) : wait(next.planPending ? 1000 : 800));
      } else if (direction === 'space') {
        this.layer.appendChild(next.el);
        settle(next.el);
        this.home(next);
        this.enter(next, 'enter-space');
        await wait(1150);
      } else {
        this.layer.appendChild(next.el);
        settle(next.el);
        this.home(next);
        this.enter(next, 'enter-fade');
        await wait(700);
      }
    } finally {
      this.cleanup();
      this.busy = false;
      if (this.frame?.svg) this.declutter(this.frame);
    }
  }

  /** Vuelve a dibujar el lugar actual (cambio de época) sin perder el encuadre. */
  async refresh(place) {
    const old = this.frame;
    if (!old) return;
    const next = this.build(place);
    next.cameraState = old.scene?.cameraState() ?? null;
    if (next.viewport && old.viewport && next.W === old.W && next.H === old.H) {
      next.view = { ...old.view };
      this.apply(next);
    }
    this.frame = next;
    this.layer.appendChild(next.el);
    settle(next.el);
    this.enter(next, 'enter-fade');
    await wait(700);
    this.cleanup();
    if (this.frame?.svg) this.declutter(this.frame);
  }

  async hide() {
    const f = this.frame;
    if (!f) return;
    this.frame = null;
    this.tooltip.hide();
    f.el.classList.add('leave-out');
    await wait(700);
    this.disposeFrame(f);
    f.el.remove();
  }

  /* ---------- etiquetas que no se pisan ---------- */

  scheduleDeclutter(f, delay = 140) {
    if (f.planPending) return;
    clearTimeout(f.dcTimer);
    f.dcTimer = setTimeout(() => this.declutter(f), delay);
  }

  /**
   * Recorre los textos del mapa de más a menos importante. Si uno pisa a otro
   * ya ubicado, se oculta (al acercar vuelve a aparecer). Los nombres de los
   * puntos clicables nunca se ocultan: si chocan entre sí, uno pasa arriba.
   */
  declutter(f) {
    if (!f.el.isConnected || !f.svg || f.planPending) return;
    if (!f.texts) {
      f.texts = [...f.svg.querySelectorAll('.viewport text')]
        .map((el, i) => {
          const p = LABEL_PRIORITY.find(([sel]) => el.matches(sel));
          const min = MIN_PX.find(([sel]) => el.matches(sel));
          return { el, i, prio: p ? p[1] : 50, min: min?.[1], size: parseFloat(el.getAttribute('font-size')) || 14 };
        })
        .sort((a, b) => b.prio - a.prio || b.size - a.size || a.i - b.i);
    }
    this.fitText(f);
    const placed = [];
    const hits = (q) => q && placed.some((o) => touching(q, o));
    for (const t of f.texts) {
      const { el } = t;
      if (el.classList.contains('hs-label')) {
        if (el.dataset.y0 === undefined) el.dataset.y0 = el.getAttribute('y');
        el.setAttribute('y', el.dataset.y0);
        let r = corners(el);
        if (hits(r) && !el.dataset.side) {
          el.setAttribute('y', Number(el.dataset.y0) < 0 ? 27 : -17);
          const r2 = corners(el);
          if (hits(r2)) el.setAttribute('y', el.dataset.y0);
          else r = r2;
        }
        fitPill(el);
        if (r) placed.push(r);
        continue;
      }
      const r = corners(el);
      if (!r) continue;
      const hide = t.prio < KEEP && hits(r);
      el.classList.toggle('lbl-hidden', hide);
      if (!hide) placed.push(r);
    }
  }

  /**
   * Agranda las letras que, con el tamaño del mapa en esta pantalla, quedarían
   * demasiado chicas para leer. Al acercar vuelven a su tamaño.
   */
  fitText(f) {
    const scale = f.svg.getScreenCTM()?.a * f.view.k;
    if (!scale) return;
    for (const t of f.texts) {
      const size = t.min ? Math.max(t.size, Math.min(t.size * MAX_GROWTH, t.min / scale)) : t.size;
      if (t.shown && Math.abs(size - t.shown) < 0.2) continue;
      t.shown = size;
      t.el.style.fontSize = size > t.size ? `${size.toFixed(1)}px` : '';
      if (!t.el.closest('.hs')) this.keepInside(f, t);
    }
  }

  /** Corre hacia adentro un nombre que se pasa del marco (los que están del todo afuera se dejan). */
  keepInside(f, t, margin = 20) {
    const { el } = t;
    t.at ??= [Number(el.getAttribute('x')), Number(el.getAttribute('y'))];
    el.setAttribute('x', t.at[0]);
    el.setAttribute('y', t.at[1]);
    const b = el.getBBox();
    const own = el.getScreenCTM(), base = f.viewport.getScreenCTM();
    if (!b.width || !own || !base) return;
    const m = base.inverse().multiply(own);
    const pts = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
    const shift = (vals, limit, pad) => {
      const lo = Math.min(...vals), hi = Math.max(...vals);
      if (hi < 0 || lo > limit || hi - lo > limit - pad * 2) return 0;
      return lo < pad ? pad - lo : hi > limit - pad ? limit - pad - hi : 0;
    };
    const dx = shift(pts.map((p) => p.x), f.W, margin), dy = shift(pts.map((p) => p.y), f.H, 14);
    if (!dx && !dy) return;
    // a las coordenadas propias del texto, que puede estar girado
    const r = m.inverse();
    el.setAttribute('x', (t.at[0] + dx * r.a + dy * r.c).toFixed(1));
    el.setAttribute('y', (t.at[1] + dx * r.b + dy * r.d).toFixed(1));
  }

  cleanup() {
    for (const el of [...this.layer.children]) {
      if (el !== this.frame?.el) {
        this.disposeFrame(el._frame);
        el.remove();
      }
    }
  }
}
