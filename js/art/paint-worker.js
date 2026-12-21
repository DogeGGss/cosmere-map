/** Pinta las texturas del espacio en un hilo aparte, para que la cámara no se trabe (ver paintLater en views/cosmos.js). */
import * as textures from './textures.js';

self.onmessage = ({ data: { fn, args } }) => {
  const bitmap = textures[fn](...args).transferToImageBitmap();
  self.postMessage({ bitmap }, [bitmap]);
};
