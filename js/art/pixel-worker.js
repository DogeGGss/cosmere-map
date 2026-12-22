/** Pinta en un hilo aparte las texturas de los modelos 3D (ver pixeles.js). */
import { PAINT } from './pixeles.js';

self.onmessage = ({ data: { id, fn, args } }) => {
  const data = PAINT[fn](...args);
  self.postMessage({ id, data }, [data.buffer]);
};
