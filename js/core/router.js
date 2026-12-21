import { getMoment } from './timeline.js';
import { DEFAULT_TIMELINE } from '../content/timeline.js';
import { getPlace, timelineOf } from './registry.js';

/**
 * La dirección tiene la forma `#/<lugar>?t=<momento>`, p. ej.
 * `#/kholinar?t=guerra-venganza`. El momento es de la línea del tiempo del
 * mundo de ese lugar. En el espacio no hay momento: cada mundo conserva el suyo.
 */
export function parseHash() {
  const raw = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const [path, query = ''] = raw.split('?');
  const params = new URLSearchParams(query);
  return { id: path.split('/').filter(Boolean).pop() || null, t: params.get('t'), v: params.get('v') };
}

export function hashFor(id) {
  const tl = timelineOf(getPlace(id) ? id : 'cosmere');
  return tl === DEFAULT_TIMELINE ? `#/${id}` : `#/${id}?t=${getMoment(tl)}`;
}

export function setHash(id, replace = false) {
  const url = hashFor(id);
  if (replace) history.replaceState(null, '', url);
  else if (location.hash !== url) location.hash = url;
}
