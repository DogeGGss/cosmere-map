import { PLACES } from '../content/index.js';
import { getMoment, inRange, moments, isMoment } from './timeline.js';

const byId = new Map();
for (const place of PLACES) {
  if (byId.has(place.id)) console.warn(`[cosmere] Lugar duplicado: "${place.id}"`);
  byId.set(place.id, place);
}

validate();

export function getPlace(id) {
  return byId.get(id) ?? null;
}

/**
 * Devuelve el lugar tal como es en un momento dado: los campos base del lugar
 * más los de cada estado (`states`) cuyo rango incluye ese momento, aplicados
 * en orden. `exists` indica si el lugar existe en ese momento (`lifespan`).
 */
export function resolve(id, moment = getMoment()) {
  const place = byId.get(id);
  if (!place) return null;
  const { states = [], lifespan, ...base } = place;
  let out = { ...base };
  for (const state of states) {
    if (!inRange(state, moment)) continue;
    const { from, to, ...fields } = state;
    out = { ...out, ...fields };
  }
  out.exists = inRange(lifespan, moment);
  return out;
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

export function planetOf(id) {
  return ancestry(id).find((p) => p.kind === 'planeta') ?? null;
}

/** ¿Tiene una vista propia (mapa dibujado o vista espacial)? */
export function hasMap(place) {
  return !!place && (place.view === 'cosmos' || !!place.map);
}

export function momentsWhereExists(id) {
  const place = byId.get(id);
  if (!place) return [];
  return moments.filter((m) => inRange(place.lifespan, m.id)).map((m) => m.id);
}

/** Puntos clicables del mapa del lugar que se ven en el momento actual. */
export function visibleHotspots(place) {
  return (place?.map?.hotspots ?? []).filter((h) => inRange(h) && resolve(h.place)?.exists);
}

function validate() {
  const checkRange = (range, where) => {
    for (const key of ['from', 'to']) {
      if (range?.[key] && !isMoment(range[key])) console.warn(`[cosmere] ${where}: momento desconocido "${range[key]}"`);
    }
  };
  for (const place of byId.values()) {
    if (place.parent && !byId.has(place.parent)) console.warn(`[cosmere] "${place.id}": padre desconocido "${place.parent}"`);
    checkRange(place.lifespan, place.id);
    const maps = [place.map, ...(place.states ?? []).map((s) => s.map)].filter(Boolean);
    (place.states ?? []).forEach((s) => checkRange(s, place.id));
    for (const map of maps) {
      for (const h of map.hotspots ?? []) {
        if (!byId.has(h.place)) console.warn(`[cosmere] "${place.id}": punto hacia lugar desconocido "${h.place}"`);
        checkRange(h, `${place.id} → ${h.place}`);
      }
    }
    for (const b of place.bodies ?? []) {
      if (!byId.has(b.place)) console.warn(`[cosmere] "${place.id}": cuerpo desconocido "${b.place}"`);
    }
  }
}
