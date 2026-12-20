import { getMoment } from './timeline.js';

/** La dirección tiene la forma `#/<lugar>?t=<momento>`, p. ej. `#/kholinar?t=era-2`. */
export function parseHash() {
  const raw = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const [path, query = ''] = raw.split('?');
  const params = new URLSearchParams(query);
  return { id: path.split('/').filter(Boolean).pop() || null, t: params.get('t') };
}

export function hashFor(id) {
  return `#/${id}?t=${getMoment()}`;
}

export function setHash(id, replace = false) {
  const url = hashFor(id);
  if (replace) history.replaceState(null, '', url);
  else if (location.hash !== url) location.hash = url;
}
