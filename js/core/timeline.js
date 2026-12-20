import { TIMELINES, DEFAULT_TIMELINE } from '../content/timeline.js';

/*
 * Cada línea del tiempo (la general y la de cada mundo) guarda su momento
 * actual. La "línea activa" es la del lugar que se está viendo: es la que
 * muestra la barra inferior y la que usan las funciones cuando no se les pasa
 * una línea.
 */
const listeners = new Set();
const current = Object.fromEntries(Object.entries(TIMELINES).map(([k, t]) => [k, t.moments[0].id]));
let active = DEFAULT_TIMELINE;

export function hasTimeline(key) {
  return key in TIMELINES;
}

export function activeTimeline() {
  return active;
}

export function timelineName(tl = active) {
  return TIMELINES[tl].name;
}

export function momentsOf(tl = active) {
  return TIMELINES[tl].moments;
}

/** Cambia la línea que se muestra (al entrar o salir de un mundo). */
export function setActiveTimeline(tl) {
  active = hasTimeline(tl) ? tl : DEFAULT_TIMELINE;
  // Al volver al espacio, la línea general marca el momento que coincide con
  // donde quedó cada mundo (si alguno coincide).
  if (active === DEFAULT_TIMELINE) {
    const match = momentsOf(active).find((m) => Object.entries(m.worlds ?? {}).every(([w, id]) => current[w] === id));
    if (match) current[active] = match.id;
  }
}

export function isMoment(id, tl = active) {
  return momentsOf(tl).some((m) => m.id === id);
}

/** Posición cronológica de un momento dentro de su línea (0 = el más antiguo). */
export function order(id, tl = active) {
  const i = momentsOf(tl).findIndex((m) => m.id === id);
  if (i < 0) throw new Error(`Momento desconocido en "${tl}": "${id}"`);
  return i;
}

export function getMoment(tl = active) {
  return current[tl];
}

export function momentInfo(id, tl = active) {
  id ??= getMoment(tl);
  return momentsOf(tl)[order(id, tl)];
}

/**
 * Viaja a un momento. En la línea general también mueve a cada mundo al
 * momento que le corresponde.
 */
export function setMoment(id, tl = active) {
  if (!isMoment(id, tl)) return;
  const before = JSON.stringify(current);
  current[tl] = id;
  const worlds = momentInfo(id, tl).worlds ?? {};
  for (const [w, m] of Object.entries(worlds)) if (isMoment(m, w)) current[w] = m;
  if (JSON.stringify(current) === before) return;
  for (const fn of listeners) fn(id, tl);
}

export function onMomentChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * ¿El momento cae dentro del rango? Un rango es `{ from?, to? }` (ambos
 * inclusivos). Sin `from` empieza desde siempre; sin `to` dura para siempre.
 */
export function inRange(range, id, tl = active) {
  if (!range) return true;
  id ??= getMoment(tl);
  const o = order(id, tl);
  if (range.from && o < order(range.from, tl)) return false;
  if (range.to && o > order(range.to, tl)) return false;
  return true;
}
