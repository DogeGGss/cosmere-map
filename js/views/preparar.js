/**
 * Prepara los materiales de una escena antes de mostrarla. La placa de video los
 * arma todos a la vez y la página sigue respondiendo. (compileAsync, de Three.js,
 * hace lo mismo, pero queda esperando para siempre si en el medio se saca algo
 * de la escena, por ejemplo al cambiar de época.)
 */
export async function prepare(renderer, scene, camera) {
  renderer.compile(scene, camera);
  const limit = performance.now() + 15000;
  while (!renderer.info.programs.every((p) => p.isReady()) && performance.now() < limit) await new Promise((r) => setTimeout(r, 10));
}
