/**
 * Punto de entrada: coordina la vista espacial, los mapas, la línea del tiempo
 * y la navegación por la dirección (#/lugar?t=momento).
 */
import { parseHash, setHash, hashFor } from './core/router.js';
import { getMoment, setMoment, onMomentChange, isMoment, setActiveTimeline, activeTimeline, momentsOf } from './core/timeline.js';
import { resolve, ancestry, getPlace, planetOf, hasMap, explorable, timelineOf, placesOfKind, booksOf } from './core/registry.js';
import { allowed, answered, limitOrder, onLimitChange, setLimit, NOTHING } from './core/reading.js';
import { DEFAULT_TIMELINE, TIMELINES } from './content/timeline.js';
import { MapView, setPrefer3D, preload3D } from './views/map.js';
import { createLoading } from './ui/loading.js';
import { createTooltip } from './ui/tooltip.js';
import { createBreadcrumbs } from './ui/breadcrumbs.js';
import { createInfoPanel } from './ui/info-panel.js';
import { createTimelineBar } from './ui/timeline-bar.js';
import { createSearch } from './ui/search.js';
import { createShare } from './ui/share.js';
import { toast } from './ui/toast.js';
import { createReadingDialog } from './ui/reading-dialog.js';
import { createGallery } from './ui/gallery.js';
import { createGuide } from './ui/guide.js';
import { watchLayout } from './ui/layout.js';

const $ = (s) => document.querySelector(s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/*
 * Sin spoilers: se puede viajar a una época sólo si ya se leyeron sus libros
 * (js/core/reading.js). Si no, se pregunta antes.
 */
const reading = createReadingDialog();
async function requestMoment(id, tl = activeTimeline()) {
  if (!isMoment(id, tl)) return;
  if (allowed(id, tl) || (await reading.ask(tl, { wanted: id }))) setMoment(id, tl);
}

/** La primera vez que se entra a un mundo, se pregunta hasta dónde se leyó (una vez por visita). */
const askedNow = new Set();
function askReadingOnce(tl) {
  if (tl === DEFAULT_TIMELINE || answered(tl) || askedNow.has(tl) || reading.open) return;
  askedNow.add(tl);
  reading.ask(tl);
}

/** El `t` de la dirección es un momento de la línea del lugar al que apunta. */
function applyHashMoment(id, t) {
  const tl = timelineOf(getPlace(id) ? id : 'cosmere');
  if (t && isMoment(t, tl) && t !== getMoment(tl)) {
    if (!allowed(t, tl)) askedNow.add(tl); // la pregunta de esa época ya alcanza
    requestMoment(t, tl);
  }
}

const initial = parseHash();
if (initial.v === 'plano') setPrefer3D(false); // un link compartido desde la vista en plano
setActiveTimeline(timelineOf(getPlace(initial.id) ? initial.id : 'cosmere'));
applyHashMoment(initial.id, initial.t);
if (getPlace(initial.id)) preload3D(resolve(initial.id).map);

const go = (id) => setHash(id);
const loading = createLoading($('#loading'));
const tooltip = createTooltip($('#tooltip'));
const mapView = new MapView($('#map-layer'), { onNavigate: go, onSetMoment: requestMoment, tooltip });
const breadcrumbs = createBreadcrumbs($('#breadcrumbs'), { onNavigate: go, back: $('#go-back') });
const goAt = (id, t) => (location.hash = `#/${id}?t=${t}`);
// desde la galería se entra directo, sin la pregunta de los libros: sin respuesta sólo se ve la primera época
const gallery = createGallery({
  onNavigate(id) {
    askedNow.add(timelineOf(id));
    go(id);
  },
  // de una época sin leer: se pregunta antes de viajar y, si no, se vuelve a la galería
  async onGo(id, t) {
    const tl = timelineOf(id), from = state.id;
    askedNow.add(tl);
    if (allowed(t, tl) || (await reading.ask(tl, { wanted: t }))) goAt(id, t);
    else if (state.id === from) gallery.open();
  },
});
const info = createInfoPanel($('#info-panel'), { onNavigate: go, onSetMoment: requestMoment, onGallery: () => gallery.open() });
const timeline = createTimelineBar($('#timeline'), { onChange: requestMoment, onReading: () => reading.ask(activeTimeline()) });

// Si baja lo leído y la época que se mira queda bloqueada, se vuelve a la última leída.
onLimitChange((tl) => {
  const max = limitOrder(tl);
  const cur = momentsOf(tl).findIndex((m) => m.id === getMoment(tl));
  if (cur > max) setMoment(momentsOf(tl)[max].id, tl);
  else if (state.id) renderChrome();
});
const stubBadge = $('#stub-badge');
// el buscador: si el lugar no existe en la época que se está mirando, se abre en la primera en la que existe
createSearch($('#search-open'), { onNavigate: go, onGo: goAt });
// compartir: el link de lo que se mira (lugar, época, y si una estructura se ve en plano)
createShare($('#share-open'), {
  current() {
    const base = hashFor(state.id ?? 'cosmere');
    const plan = state.mode === 'map' && mapView.frame?.sceneDef && mapView.frame.mode === 'plan';
    const hash = plan ? base + (base.includes('?') ? '&' : '?') + 'v=plano' : base;
    return { url: location.origin + location.pathname + hash, title: document.title };
  },
});
watchLayout();

/** mode: 'cosmos' (vista espacial) o 'map'. */
const state = { id: null, mode: null };
let cosmos = null;
let arriving = true; // la llegada al espacio, todavía en viaje
let cosmosLoading = null;
let cosmosStale = false;

/**
 * La vista espacial se arma cuando hace falta: al entrar al sitio por el
 * Cosmere, o un rato después si se entró directo a un mapa.
 */
function ensureCosmos(progress = () => {}) {
  return (cosmosLoading ??= buildCosmos(progress).catch((err) => {
    cosmosLoading = null; // se puede volver a intentar
    throw err;
  }));
}
async function buildCosmos(progress) {
  const { CosmosView } = await import('./views/cosmos.js');
  progress(0.3);
  const view = new CosmosView({ canvas: $('#cosmos'), labels: $('#cosmos-labels'), onSelect: go });
  await view.init((p) => progress(0.3 + p * 0.2));
  cosmosStale = false;
  await view.setUniverse(cosmosUniverse(), (p) => progress(0.5 + p * 0.3));
  if (state.mode === 'map') view.setVisible(false, true);
  await view.start();
  progress(1);
  cosmos = view;
}

/** Lo que dibuja la vista espacial: sistemas, cuerpos y adornos, tal como son en el momento actual. */
function cosmosUniverse() {
  const systems = [];
  const bodies = [];
  for (const raw of placesOfKind('sistema')) {
    const sys = resolve(raw.id);
    if (!sys.exists || !sys.system) continue;
    // de los que se pueden recorrer se dice qué saga es; los demás avisan que falta
    const open = explorable(sys);
    const { saga, books } = booksOf(sys.id);
    systems.push({ id: sys.id, name: sys.short ?? sys.name, tagline: open ? saga ?? books[0] ?? sys.tagline : 'Próximamente', explorable: open, ...sys.system });
    (sys.system.bodies ?? []).forEach((b, i) => {
      if (b.place) {
        const p = resolve(b.place);
        if (!p?.exists || !p.space) return;
        bodies.push({
          ...p.space, id: p.id, system: sys.id, name: p.name, tagline: p.tagline, globe: p.globe,
          clickable: true, hasMap: hasMap(p),
        });
      } else {
        bodies.push({ ...b, id: `${sys.id}:${i}`, system: sys.id, tagline: b.note, clickable: false });
      }
    });
  }
  return { systems, bodies, decor: resolve('cosmere').decor ?? [] };
}

/** La guía explica lo que hay en pantalla; mientras se viaja, se carga o hay otra ventana abierta, espera. */
createGuide($('#guide-open'), {
  look() {
    if (busy || arriving || !state.id || reading.open || gallery.isOpen || document.body.classList.contains('search-open')) return null;
    const place = resolve(state.id);
    if (!place.exists) return null;
    if (state.mode === 'cosmos') return { mode: 'cosmos', place };
    if (!place.map || document.querySelector('.scene-loading, .terrain.painting')) return null;
    return { mode: 'map', place, model: mapView.frame?.mode === '3d' };
  },
});

/** Se muestra en la vista espacial: el Cosmere y los planetas sin mapa. */
function inSpace(place) {
  return place.exists && (place.view === 'cosmos' || (place.kind === 'planeta' && !place.map));
}

function renderChrome() {
  const place = resolve(state.id);
  breadcrumbs.render(ancestry(state.id).map((p) => resolve(p.id)));
  info.render(place);
  timeline.render();
  document.title = place.id === 'cosmere' ? 'Mapa del Cosmere' : `${place.name} · Mapa del Cosmere`;
  stubBadge.hidden = !(state.mode === 'cosmos' && place.kind === 'planeta' && !place.map);
}

/** Relación entre dos lugares para elegir la transición. */
function relation(fromId, toId) {
  if (!fromId) return { direction: 'fade' };
  const to = ancestry(toId).map((p) => p.id);
  const from = ancestry(fromId).map((p) => p.id);
  const i = to.indexOf(fromId);
  if (i >= 0 && i < to.length - 1) return { direction: 'in', focusId: to[i + 1] };
  const j = from.indexOf(toId);
  if (j >= 0 && j < from.length - 1) return { direction: 'out', focusId: from[j + 1] };
  return { direction: 'fade' };
}

async function showCosmos(place, instant, prev) {
  try {
    await ensureCosmos();
  } catch (err) {
    console.error(err);
    if (state.mode !== 'map') throw err;
    // sin vista espacial los mapas andan igual: se queda donde estaba
    state.id = prev;
    setActiveTimeline(timelineOf(prev));
    setHash(prev, true);
    renderChrome();
    toast('No se pudo abrir la vista espacial');
    return;
  }
  if (cosmosStale) {
    cosmosStale = false;
    await cosmos.setUniverse(cosmosUniverse());
  }
  if (state.mode === 'map') mapView.hide();
  state.mode = 'cosmos';
  renderChrome();
  cosmos.setVisible(true);
  if (place.kind === 'cosmos') await cosmos.home(instant ? 0 : 1.8);
  else if (place.kind === 'sistema') await cosmos.focusSystem(place.id, instant ? 0 : 1.8);
  else await cosmos.focus(place.id, instant ? 0 : 1.6);
}

async function navigate(id, { instant = false } = {}) {
  if (!getPlace(id)) id = 'cosmere';
  setActiveTimeline(timelineOf(id));
  askReadingOnce(timelineOf(id));
  setHash(id, true);
  const place = resolve(id);
  const prev = state.id;
  state.id = id;
  renderChrome();

  if (inSpace(place)) return showCosmos(place, instant, prev);

  if (state.mode !== 'map') {
    const planet = planetOf(id);
    if (!instant && state.mode === 'cosmos' && planet && cosmos.has(planet.id)) {
      await cosmos.focus(planet.id, 1.5);
      if (pending !== null) return;
    }
    state.mode = 'map';
    renderChrome();
    cosmos?.setVisible(false);
    await mapView.show(place, { direction: instant ? 'fade' : 'space' });
  } else {
    renderChrome();
    await mapView.show(place, relation(prev, id));
  }
}

/* Las navegaciones se encolan: si llegan varias seguidas, gana la última. */
let busy = false;
let pending = null;
async function request(id) {
  if (busy && id === state.id) return void (pending = null); // ya está yendo para ahí
  pending = id;
  if (busy) {
    if (state.mode === 'cosmos') cosmos?.stopTrip(); // cambió de idea en pleno viaje: no se espera a que llegue
    return;
  }
  busy = true;
  try {
    while (pending !== null) {
      const next = pending;
      pending = null;
      if (next !== state.id) await navigate(next);
    }
  } finally {
    busy = false;
  }
}

onMomentChange(async () => {
  if (!state.id) return;
  setHash(state.id, true);
  renderChrome();
  if (state.mode === 'cosmos') {
    await cosmos.setUniverse(cosmosUniverse());
  } else if (!inSpace(resolve(state.id))) {
    cosmosStale = true;
    await mapView.refresh(resolve(state.id));
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !state.id) return;
  const parent = getPlace(state.id)?.parent;
  if (parent) go(parent);
});

/**
 * La primera vez se muestra la pantalla de entrada con su botón. Quien ya
 * entró antes, o llega con un link a un lugar, pasa directo.
 */
const SEEN_KEY = 'cosmere:visto';
function seenBefore() {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}
function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* sin almacenamiento (modo privado): no pasa nada */
  }
}

const sagas = () => Object.keys(TIMELINES).filter((tl) => tl !== DEFAULT_TIMELINE);

/** "Ya leí los libros": pregunta saga por saga. Si se va a otro lado o cierra una, no insiste. */
async function askAll() {
  const list = sagas();
  for (const [i, tl] of list.entries()) {
    askedNow.add(tl);
    if (!(await reading.ask(tl, { step: `${i + 1} de ${list.length}` })) || state.id !== 'cosmere') return;
  }
}

/** Ya está lo que se vino a ver: es el momento de adelantar otras descargas (ver content/roshar/roshar.js). */
const calm = () => dispatchEvent(new Event('cosmere:calma'));

async function start() {
  const startId = initial.id && getPlace(initial.id) ? initial.id : 'cosmere';
  const onMap = !inSpace(resolve(startId));
  let path = null; // qué eligió en la bienvenida
  if (!onMap) {
    const direct = seenBefore() || startId !== 'cosmere';
    try {
      loading.progress(0.15);
      await ensureCosmos((p) => loading.progress(p));
      if (!direct) await sleep(1200 - performance.now()); // que la primera entrada no sea un parpadeo
    } catch (err) {
      console.error(err);
      loading.error('No se pudo iniciar el mapa. Revisá tu conexión o probá con otro navegador (hace falta WebGL).');
      return;
    }
    if (!direct) {
      calm();
      path = await loading.ready();
    }
  }
  markSeen();
  document.body.classList.add('ready');

  // se escucha desde ya: si alguien navega durante la llegada (por ejemplo con el buscador), la llegada se corta
  window.addEventListener('hashchange', () => {
    const { id, t } = parseHash();
    const target = id ?? 'cosmere';
    // se va con la pregunta abierta (por ejemplo, "atrás" en el navegador): se cierra, y se vuelve a hacer si regresa
    if (target !== state.id) askedNow.delete(reading.dismiss());
    applyHashMoment(target, t);
    request(target);
  });

  if (startId === 'cosmere') {
    loading.hide();
    state.id = 'cosmere';
    state.mode = 'cosmos';
    setHash('cosmere', true);
    renderChrome();
    cosmos.setVisible(true);
    if (path === 'ciudades') gallery.open();
    const landed = cosmos.intro();
    if (path === 'nuevo') for (const tl of sagas()) if (!answered(tl)) setLimit(tl, NOTHING);
    if (path === 'lector') await askAll();
    await landed;
    arriving = false;
    calm();
    return;
  }
  if (onMap) $('#cosmos').classList.add('hidden');
  setHash(startId, true);
  const arrival = navigate(startId, { instant: true });
  loading.hide();
  await arrival;
  arriving = false;
  for (let i = 0; i < 60 && document.querySelector('.scene-loading, .terrain.painting'); i++) await sleep(500);
  calm();
  if (onMap) warmUpCosmos();
}

/**
 * Deja lista la vista espacial mientras se mira un mapa. Espera a que la placa
 * de video termine con el mapa y a un momento de calma: si no, los dos trabajos
 * se pisan y la página se traba unos segundos. En un celular, además, espera a
 * que no haya un modelo 3D en pantalla.
 */
async function warmUpCosmos() {
  let touched = 0;
  const busy3D = matchMedia('(pointer: coarse)').matches ? '.scene-loading, .terrain.painting, .map-frame.mode-3d' : '.scene-loading, .terrain.painting';
  const touch = () => (touched = performance.now());
  const events = ['pointermove', 'pointerdown', 'wheel', 'keydown', 'hashchange'];
  for (const e of events) window.addEventListener(e, touch, { passive: true });
  await sleep(6000);
  while (!cosmosLoading && (document.hidden || performance.now() - touched < 1500 || document.querySelector(busy3D))) await sleep(500);
  for (const e of events) window.removeEventListener(e, touch);
  ensureCosmos().catch((err) => console.error(err)); // si falla, se vuelve a intentar al ir al espacio
}

start();

// Atajo para depurar desde la consola del navegador.
window.cosmere = { go, setMoment, getMoment, resolve };
