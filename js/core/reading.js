import { TIMELINES, DEFAULT_TIMELINE } from '../content/timeline.js';

/*
 * Hasta dónde leyó cada uno, por mundo (por saga). Se guarda en el navegador.
 *
 * El valor de cada línea es el último momento leído, 'nada', o 'todo' (sin
 * límite).
 * Se ve un momento si ya se leyeron sus libros; la primera época de cada
 * mundo se ve siempre (es el punto de partida). Sin respuesta, sólo se ve la
 * primera época.
 */
const KEY = 'cosmere:leido';
const ALL = 'todo';
const NONE = 'nada';
const listeners = new Set();

let saved = {};
try {
  saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
} catch {
  saved = {};
}

const moments = (tl) => TIMELINES[tl]?.moments ?? [];

/** ¿Ya contestó hasta dónde leyó de este mundo? */
export function answered(tl) {
  return tl === DEFAULT_TIMELINE || tl in saved;
}

/** Hasta qué momento (posición) se puede ver en esta línea. */
export function limitOrder(tl) {
  const list = moments(tl);
  if (tl === DEFAULT_TIMELINE || saved[tl] === ALL) return list.length - 1;
  const i = list.findIndex((m) => m.id === saved[tl]);
  return Math.max(0, i);
}

export function allowed(id, tl) {
  if (tl === DEFAULT_TIMELINE) return true;
  const i = moments(tl).findIndex((m) => m.id === id);
  return i >= 0 && i <= limitOrder(tl);
}

/** Lo que contestó, tal cual: el id de un momento, 'nada' o 'todo'. */
export const answer = (tl) => saved[tl];

/** La lectura actual, en palabras: "Juramentada", "todo", "nada todavía". */
export function limitLabel(tl) {
  if (saved[tl] === ALL) return 'sin límite';
  const m = moments(tl)[limitOrder(tl)];
  if (!answered(tl)) return 'sin elegir';
  if (saved[tl] === NONE) return 'nada todavía';
  return m.books?.length ? m.books[m.books.length - 1] : 'nada todavía';
}

/** Guarda hasta dónde leyó: el id de un momento, o 'todo'. */
export function setLimit(tl, value) {
  saved = { ...saved, [tl]: value };
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    /* sin almacenamiento: dura mientras esté abierta la página */
  }
  for (const fn of listeners) fn(tl);
}

export function onLimitChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export { ALL as NO_LIMIT, NONE as NOTHING };
