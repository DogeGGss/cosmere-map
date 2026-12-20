/**
 * Paletas de los mapas. Cada clave se vuelve una variable CSS (--sea, --land…)
 * que usan los estilos de css/styles.css.
 *
 * sea/sea2  fondo (mar o cielo)       land/land2  tierra y relieve
 * ink       sombras                    accent      costas, brillos, puntos
 * label     textos                     muted       textos secundarios
 * water     ríos (opcional)            plant       vegetación (opcional)
 */
export const THEMES = {
  roshar: {
    sea: '#061820', sea2: '#0c2a36', land: '#16272a', land2: '#223a3b', ink: '#060c0e',
    accent: '#7fe3ff', label: '#efe3c4', muted: '#8fb3b8', water: '#2f7d99', plant: '#4f8a6a',
  },
  rosharOccupied: {
    sea: '#0d0a1a', sea2: '#1a1430', land: '#1b1a26', land2: '#2a2638', ink: '#07060c',
    accent: '#b48cff', label: '#ece2f6', muted: '#a397b8', water: '#4d4a8a', plant: '#4a4a6a',
  },
  scadrialAsh: {
    sea: '#0e0908', sea2: '#1c120e', land: '#2a201c', land2: '#3a2c25', ink: '#0a0605',
    accent: '#ff8a4a', label: '#f1dcc4', muted: '#b08f7a', water: '#5a4038', plant: '#4a3a2a',
  },
  scadrialHarmony: {
    sea: '#08141f', sea2: '#10243a', land: '#1b2a22', land2: '#27392d', ink: '#060c09',
    accent: '#f0c96a', label: '#f3ead2', muted: '#a6b39b', water: '#3d7fa0', plant: '#4f8a5a',
  },
};
