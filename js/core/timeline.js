import { MOMENTS } from '../content/timeline.js';

export const moments = MOMENTS;

const listeners = new Set();
let current = MOMENTS[0].id;

export function isMoment(id) {
  return MOMENTS.some((m) => m.id === id);
}

/** Posición cronológica de un momento (0 = el más antiguo). */
export function order(id) {
  const i = MOMENTS.findIndex((m) => m.id === id);
  if (i < 0) throw new Error(`Momento desconocido: "${id}"`);
  return i;
}

export function getMoment() {
  return current;
}

export function momentInfo(id = current) {
  return MOMENTS[order(id)];
}

export function setMoment(id) {
  if (id === current || !isMoment(id)) return;
  current = id;
  for (const fn of listeners) fn(id);
}

export function onMomentChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * ¿El momento cae dentro del rango? Un rango es `{ from?, to? }` (ambos
 * inclusivos). Sin `from` empieza desde siempre; sin `to` dura para siempre.
 */
export function inRange(range, id = current) {
  if (!range) return true;
  const o = order(id);
  if (range.from && o < order(range.from)) return false;
  if (range.to && o > order(range.to)) return false;
  return true;
}
