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
  // Roshar con terreno pintado: los colores de tierra y mar salen de js/art/terrain.js;
  // éstos son para el relieve dibujado encima y los textos (halo: borde oscuro de las letras).
  rosharTerrain: {
    sea: '#0a2135', sea2: '#1a4a60', land: '#5c5245', land2: '#7a7262', ink: '#14110c',
    accent: '#9fe8ff', label: '#f6edd4', muted: '#e2d8bd', water: '#4a9db3', plant: '#4f8a6a',
    halo: 'rgba(18, 14, 9, 0.82)',
    'hi-opacity': '0.35',
  },
  rosharOccupied: {
    sea: '#0d0a1a', sea2: '#1a1430', land: '#1b1a26', land2: '#2a2638', ink: '#07060c',
    accent: '#b48cff', label: '#ece2f6', muted: '#a397b8', water: '#4d4a8a', plant: '#4a4a6a',
    halo: 'rgba(14, 10, 24, 0.8)',
  },
  urithiru: {
    sea: '#0d1726', sea2: '#1a2a40', land: '#6f6c66', land2: '#97938a', ink: '#15171b',
    accent: '#9fd8ff', label: '#eef2f8', muted: '#e3e9f2', water: '#3d7fa0', plant: '#5f9a7a',
    halo: 'rgba(10, 14, 22, 0.8)',
  },
  urithiruAbandoned: {
    sea: '#0c1018', sea2: '#161c28', land: '#6a6863', land2: '#8f8c85', ink: '#121315',
    accent: '#8a98ad', label: '#d9dee6', muted: '#d0d7e1', water: '#3a4a5a', plant: '#4a5a52',
    halo: 'rgba(10, 12, 16, 0.8)',
  },
  azir: {
    sea: '#120e08', sea2: '#221a10', land: '#2a2216', land2: '#3b3020', ink: '#0c0905',
    accent: '#e0a85a', label: '#f4e6c8', muted: '#b9a282', water: '#3d7fa0', plant: '#6a8a4a',
  },
  azirTerrain: {
    sea: '#0a2135', sea2: '#1a4a60', land: '#7c6342', land2: '#9a8460', ink: '#1a120a',
    accent: '#f0b860', label: '#fbeed2', muted: '#eadbb8', water: '#4aa0b8', plant: '#6a8a4a',
    halo: 'rgba(24, 15, 6, 0.82)',
    'hi-opacity': '0.35',
  },
  scadrialAsh: {
    sea: '#0e0908', sea2: '#1c120e', land: '#2a201c', land2: '#3a2c25', ink: '#0a0605',
    accent: '#ff8a4a', label: '#f1dcc4', muted: '#b08f7a', water: '#5a4038', plant: '#4a3a2a',
  },
  scadrialHarmony: {
    sea: '#08141f', sea2: '#10243a', land: '#1b2a22', land2: '#27392d', ink: '#060c09',
    accent: '#f0c96a', label: '#f3ead2', muted: '#a6b39b', water: '#3d7fa0', plant: '#4f8a5a',
  },
  // los dos Scadrial con terreno pintado (js/art/terrain.js)
  scadrialAshTerrain: {
    sea: '#0e0b0b', sea2: '#241a18', land: '#43362f', land2: '#5c4a40', ink: '#0c0706',
    accent: '#ff8a4a', label: '#f8e6d0', muted: '#dcc0a8', water: '#6d7076', plant: '#5a4a34',
    halo: 'rgba(14, 8, 6, 0.85)',
  },
  scadrialHarmonyTerrain: {
    sea: '#0b2740', sea2: '#1a4a66', land: '#7a6a4a', land2: '#94835e', ink: '#12140c',
    accent: '#ffd98a', label: '#fbf3dc', muted: '#e9e0c2', water: '#5cb0d0', plant: '#4f8a4a',
    halo: 'rgba(14, 18, 10, 0.82)',
  },
  // Nalthis: selva, mar turquesa y colores vivos
  nalthis: {
    sea: '#0b3f63', sea2: '#1f8ea6', land: '#3c7a3e', land2: '#6a9a50', ink: '#0d1410',
    accent: '#ffd36a', label: '#fff4d6', muted: '#f0e4c0', water: '#5cc4d6', plant: '#3f8a4a',
    halo: 'rgba(10, 20, 16, 0.84)',
    'hi-opacity': '0.35',
  },
};
