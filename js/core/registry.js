import { PLACES } from '../content/index.js';
import { DEFAULT_TIMELINE, TIMELINES } from '../content/timeline.js';
import { getMoment, inRange, momentsOf, isMoment, hasTimeline } from './timeline.js';

const byId = new Map();
for (const place of PLACES) {
  if (byId.has(place.id)) console.warn(`[cosmere] Lugar duplicado: "${place.id}"`);
  byId.set(place.id, place);
}

validate();

export function getPlace(id) {
  return byId.get(id) ?? null;
}

/** Cadena desde la raíz hasta el lugar (incluido). */
export function ancestry(id) {
  const chain = [];
  let place = byId.get(id);
  while (place) {
    chain.unshift(place);
    place = place.parent ? byId.get(place.parent) : null;
  }
  return chain;
}

/** Lugares de un tipo, en el orden del índice. */
export function placesOfKind(kind) {
  return [...byId.values()].filter((p) => p.kind === kind);
}

/** Lugares que se ven dentro de la vista espacial de un lugar: los sistemas del Cosmere o los planetas de un sistema. */
export function spaceChildren(id) {
  const place = byId.get(id);
  if (!place) return [];
  if (place.kind === 'cosmos') return placesOfKind('sistema').map((p) => p.id);
  if (place.kind === 'sistema') return (place.system?.bodies ?? []).filter((b) => b.place).map((b) => b.place);
  return [];
}

export function planetOf(id) {
  return ancestry(id).find((p) => p.kind === 'planeta') ?? null;
}

/** Los planetas de los que habla un lugar: el suyo, o todos los de su sistema. */
function worldsOf(id) {
  if (byId.get(id)?.kind === 'sistema') return spaceChildren(id).map((w) => byId.get(w)).filter(Boolean);
  const planet = planetOf(id);
  return planet ? [planet] : [];
}

/**
 * En qué libros está un lugar: { saga, kind, books }. La saga es la de su
 * mundo; si el mundo no es de ninguna, `kind` dice qué es ("Novela
 * independiente"). Un sistema junta los libros de sus planetas.
 */
export function booksOf(id) {
  const worlds = worldsOf(id);
  const own = byId.get(id)?.books;
  return {
    saga: worlds.map((w) => TIMELINES[timelineOf(w.id)]?.saga).find(Boolean) ?? null,
    kind: worlds.map((w) => w.bookKind).find(Boolean) ?? null,
    books: own ?? [...new Set(worlds.flatMap((w) => w.books ?? []))],
  };
}

/**
 * Las Esquirlas del mundo de un lugar, en la época que se está viendo:
 * { world, list, note }. `list` vacía: no se conoce ninguna. Devuelve null
 * cuando no hay nada para decir (o todavía no se cuenta en esta época).
 */
export function shardsOf(id) {
  const worlds = worldsOf(id).map((w) => resolve(w.id)).filter((w) => w.shards);
  if (!worlds.length) return null;
  const byName = new Map(worlds.flatMap((w) => w.shards).map((s) => [s.name, s]));
  return { world: worlds[0].name, list: [...byName.values()], note: worlds.map((w) => w.shardsNote).find(Boolean) ?? null };
}

/** Línea del tiempo que rige a un lugar: la de su mundo, o la general. */
export function timelineOf(id) {
  const planet = planetOf(id);
  const tl = planet?.timeline ?? planet?.id; // un planeta puede usar la línea de un vecino (Ashyn y Braize, la de Roshar)
  return tl && hasTimeline(tl) ? tl : DEFAULT_TIMELINE;
}

/**
 * Devuelve el lugar tal como es en un momento dado de SU línea del tiempo
 * (por defecto, el momento actual de su mundo): los campos base más los de
 * cada estado (`states`) cuyo rango incluye ese momento, aplicados en orden.
 * `exists` indica si el lugar existe en ese momento (`lifespan`).
 */
export function resolve(id, moment) {
  const place = byId.get(id);
  if (!place) return null;
  const tl = timelineOf(id);
  moment ??= getMoment(tl);
  const { states = [], lifespan, ...base } = place;
  let out = { ...base };
  for (const state of states) {
    if (!inRange(state, moment, tl)) continue;
    const { from, to, ...fields } = state;
    out = { ...out, ...fields };
  }
  out.exists = inRange(lifespan, moment, tl);
  out.timeline = tl;
  return out;
}

/** ¿Tiene una vista propia (mapa dibujado o vista espacial)? */
export function hasMap(place) {
  return !!place && (place.view === 'cosmos' || !!place.map);
}

/** ¿Hay algo para recorrer adentro? Un sistema, si alguno de sus planetas tiene mapa. */
export function explorable(place) {
  if (place?.kind === 'sistema') return spaceChildren(place.id).some((id) => explorable(resolve(id)));
  return hasMap(place);
}

export function momentsWhereExists(id) {
  const place = byId.get(id);
  if (!place) return [];
  const tl = timelineOf(id);
  return momentsOf(tl).filter((m) => inRange(place.lifespan, m.id, tl)).map((m) => m.id);
}

/** Puntos clicables del mapa del lugar que se ven en el momento actual. */
export function visibleHotspots(place) {
  if (!place) return [];
  const tl = timelineOf(place.id);
  return (place.map?.hotspots ?? []).filter((h) => inRange(h, undefined, tl) && resolve(h.place)?.exists);
}

function validate() {
  const checkRange = (range, where, tl) => {
    for (const key of ['from', 'to']) {
      if (range?.[key] && !isMoment(range[key], tl)) console.warn(`[cosmere] ${where}: momento desconocido "${range[key]}" en la línea "${tl}"`);
    }
  };
  for (const place of byId.values()) {
    if (place.parent && !byId.has(place.parent)) console.warn(`[cosmere] "${place.id}": padre desconocido "${place.parent}"`);
    const tl = timelineOf(place.id);
    checkRange(place.lifespan, place.id, tl);
    const maps = [place.map, ...(place.states ?? []).map((s) => s.map)].filter(Boolean);
    (place.states ?? []).forEach((s) => checkRange(s, place.id, tl));
    for (const map of maps) {
      for (const h of map.hotspots ?? []) {
        if (!byId.has(h.place)) console.warn(`[cosmere] "${place.id}": punto hacia lugar desconocido "${h.place}"`);
        checkRange(h, `${place.id} → ${h.place}`, tl);
      }
    }
    for (const b of place.system?.bodies ?? []) {
      if (b.place && !byId.has(b.place)) console.warn(`[cosmere] "${place.id}": cuerpo desconocido "${b.place}"`);
      if (b.place && byId.get(b.place)?.parent !== place.id) console.warn(`[cosmere] "${b.place}" está en "${place.id}" pero su padre es otro`);
    }
  }
}
