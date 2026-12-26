/**
 * Las casas de Elendel (ancho, y la pieza; todas de 9 de fondo, con el frente
 * hacia +z) y lo que hay arriba de los techos. Mide en metros.
 */
export function houses(THREE, { Pieza, place, tube, cone, cornice, mansard, gable, chimney, parapet, street }) {
  const homes = {
    // casa angosta de ladrillo, con mirador y escalinata
    adosada: [6, () => {
      const p = new Pieza().box('ladrillo', 6, 9, 9);
      p.skin('caliza', [[-0.2, 4.4], [-0.75, 5.7], [-2.25, 5.7], [-2.8, 4.4]], 0, 6, 0, 0, { thin: 0.5 });
      p.box('claro', 3, 0.35, 1.24, -1.5, 6, 5.13).railing([-2.8, 5.65], [-0.2, 5.65], 6.35, 0.8);
      p.door(1.5, 0.7, 4.5, 1.2, 2.4).stairs(1.5, 0.7, 1.2, 3, 1.5, 0, 4.6, 0, { sides: false });
      cornice(p, 6, 9, 9);
      mansard(p, 6, 9, 9.7, 3, { wall: 'ladrillo' });
      return chimney(p, 2.4, 11, 0, 3.4);
    }],
    // casa de revoque con techo a dos aguas y balcón
    clara: [6, () => {
      const p = new Pieza().box('ocre', 6, 9, 9);
      p.door(1.5, 0, 4.5, 1.3, 2.4, false).balcony(1.5, 3, 4.5, 2.6, 0.8);
      gable(p, 6, 9, 9, 4, { roof: 'pizarra', wallMat: 'claro' });
      p.box('claro', 1.9, 2.1, 2.2, 0, 9.2, 3.4).pane('ocre', 1.4, 1.8, 0, 9.35, 4.52).box('pizarra', 2.4, 0.25, 2.8, 0, 11.3, 3.4);
      chimney(p, -2.3, 10, 1.2, 4);
      return chimney(p, 2.3, 10, -1.6, 4);
    }],
    // tienda con vidriera, toldo y frontis escalonado
    tienda: [9, () => {
      const p = new Pieza().box('ladrillo', 9, 12, 9);
      p.box('vidriera', 8, 2.3, 0.2, 0, 0.4, 4.5).box('claro', 9.3, 0.7, 0.9, 0, 2.9, 4.6);
      for (const x of [-4.25, 4.25]) p.box('claro', 0.6, 2.9, 0.5, x, 0, 4.6);
      p.along('tela', [[0, 0], [2.2, -0.9], [2.2, -0.8], [0, 0.12]], -4.2, 4.2, 0, 3.1, 4.9);
      cornice(p, 9, 9, 12, 0.8, 0.6);
      parapet(p, 9, 9, 12.8, 0.8);
      return p.box('claro', 5, 1.1, 0.5, 0, 13.6, 4.6).box('claro', 2.6, 0.9, 0.5, 0, 14.7, 4.6);
    }],
    // casa de departamentos con escalera de incendios
    vivienda: [12, () => {
      const p = new Pieza().box('ladrillo', 12, 15, 9).door(-4.5, 0, 4.5, 1.4, 2.5);
      for (let k = 1; k < 5; k++) {
        const y = k * 3 + 0.2;
        p.box('hierro', 4.6, 0.12, 1.1, 1.5, y, 5).railing([-0.8, 5.5], [3.8, 5.5], y + 0.1).railing([-0.76, 4.5], [-0.76, 5.5], y + 0.1);
        p.beam('hierro', [k % 2 ? 0 : 3, y, 5.1], [k % 2 ? 3 : 0, y - 3 + (k === 1 ? 1 : 0), 5.1], 0.11);
      }
      cornice(p, 12, 9, 15, 0.9, 0.7);
      parapet(p, 12, 9, 15.9);
      return chimney(p, -4.8, 15.9, -2, 2.4);
    }],
    // edificio de piedra con mansarda y balcones corridos
    piedra: [12, () => {
      const p = new Pieza().box('caliza', 12, 15, 9).box('claro', 12.5, 0.5, 9.5, 0, 3);
      p.door(0, 0, 4.6, 1.7, 2.6, false).balcony(0, 6.1, 4.5, 11.4, 0.8).balcony(-3, 12.1, 4.5, 2.7, 0.7).balcony(3, 12.1, 4.5, 2.7, 0.7);
      cornice(p, 12, 9, 15, 0.8, 0.6);
      mansard(p, 12, 9, 15.8, 3.6, { wall: 'caliza' });
      p.railing([-4.4, 2.9], [4.4, 2.9], 19.4, 0.7);
      return chimney(p, 5.2, 17, 0, 4);
    }],
    // oficinas de ocho pisos
    oficina: [12, () => {
      const p = new Pieza().box('claro', 12.4, 4, 9.2).box('vidriera', 11.4, 2.7, 0.2, 0, 0.5, 4.6);
      for (const x of [-5.9, -2, 2, 5.9]) p.box('claro', 0.7, 3.5, 0.6, x, 0, 4.7);
      p.box('torre', 12, 20, 9, 0, 4).box('claro', 12.5, 0.5, 9.5, 0, 6.8).box('claro', 12.5, 0.5, 9.5, 0, 20.9);
      cornice(p, 12, 9, 24, 1, 0.9);
      parapet(p, 12, 9, 25);
      return p.box('claro', 3.6, 1.2, 0.5, 0, 25.9, 4.6);
    }],
    // oficinas de ladrillo, con la esquina en torreta de cobre
    esquina: [12, () => {
      const p = new Pieza().box('claro', 12.4, 4, 9.2).box('vidriera', 9, 2.7, 0.2, -1.2, 0.5, 4.6);
      for (const x of [-5.9, -2.6, 0.8]) p.box('claro', 0.7, 3.5, 0.6, x, 0, 4.7);
      p.box('torreb', 12, 14, 9, 0, 4).balcony(-2.6, 7.1, 4.5, 6, 0.8);
      cornice(p, 12, 9, 18, 0.9, 0.8);
      mansard(p, 12, 9, 18.9, 3.6, { wall: 'torreb' });
      tube(p, 'caliza', 5, 0, 3.6, 2.2, 21, 10);
      for (const y of [4, 11, 20.4]) tube(p, 'claro', 5, y, 3.6, 2.45, 0.6, 10);
      return p.dome('cobre', 2.5, 21, 1.3, 5, 3.6, { ribs: 0 }).beam('dorado', [5, 24, 3.6], [5, 27, 3.6], 0.12);
    }],
    // casilla de los barrios pobres
    casilla: [5, () => {
      const p = new Pieza().box('ladrillo', 4.6, 5, 7);
      p.door(1.1, 0, 3.5, 1, 2.1, false);
      gable(p, 4.6, 7, 5, 2.6, { roof: 'teja' });
      return chimney(p, 1.4, 6, -1.5, 2.6);
    }],
    // palacete de una familia rica
    palacete: [22, () => {
      const p = new Pieza().box('caliza', 12, 9, 8).box('claro', 12.4, 0.5, 8.4, 0, 0);
      for (const k of [-1, 1]) {
        p.box('caliza', 5, 6, 7, k * 7.6, 0, -0.3).balcony(k * 7.6, 3.1, 3.2, 2.6, 0.7);
        cornice(p, 5, 7, 6, 0.5, 0.4, k * 7.6, -0.3);
        mansard(p, 5, 7, 6.5, 2.6, { x: k * 7.6, z: -0.3, windows: 1, wall: 'caliza' });
      }
      cornice(p, 12, 8, 9, 0.7, 0.5);
      mansard(p, 12, 8, 9.7, 3.8, { wall: 'caliza' });
      street.portico(p, 4, 6, 0.8, 4, 4.6, 1.6);
      p.door(0, 0.8, 4, 1.8, 3, false);
      chimney(p, -4.6, 11.5, 0, 4);
      return chimney(p, 4.6, 11.5, 0, 4);
    }],
    // casa quinta con torreón
    quinta: [15, () => {
      const p = new Pieza().box('ladrillo', 9, 6, 8, -1);
      gable(p, 9, 8, 6, 4.2, { x: -1 });
      gable(p, 6, 5, 6, 3.4, { x: -2.5, z: 1.6, ry: Math.PI / 2 });
      p.box('ladrillo', 5, 6, 2.4, -2.5, 0, 4).door(1.4, 0, 4, 1.4, 2.4);
      tube(p, 'caliza', 4, 0, 2.6, 2, 9, 10);
      tube(p, 'claro', 4, 8.4, 2.6, 2.25, 0.6, 10);
      cone(p, 'cobre', 4, 9, 2.6, 2.5, 5, 10);
      return chimney(p, -4.4, 7.5, -1, 4.6);
    }],
  };

  /** Dónde hay lugar arriba: alto de la azotea y los puestos `[x, z]` libres. */
  const decks = {
    tienda: { y: 12.95, at: [[-2, -1.6], [2, -1.4]] },
    vivienda: { y: 16.05, at: [[-2.6, 0.6], [3.2, -0.8]] },
    oficina: { y: 25.15, at: [[-3, -0.4], [3, -0.2]] },
    piedra: { y: 19.4, at: [[-2, 0]], few: true },
    esquina: { y: 22.5, at: [[-2, 0]], few: true },
  };
  const tops = {
    // tanque de agua de madera, con sus zunchos
    tanque() {
      const p = new Pieza();
      for (const a of [-1, 1]) for (const b of [-1, 1]) p.box('hierro', 0.18, 1.9, 0.18, a, 0, b);
      p.box('hierro', 2.4, 0.16, 2.4, 0, 1.8);
      tube(p, 'duelas', 0, 1.95, 0, 1.45, 2.5, 10, 1.35);
      for (const y of [2.3, 3.1, 3.9]) p.add('hierro', new THREE.CylinderGeometry(1.47, 1.49, 0.12, 10, 1, true), place(0, y, 0));
      return cone(p, 'pizarra', 0, 4.45, 0, 1.7, 1.1, 10);
    },
    // garita de la escalera
    garita() {
      const p = new Pieza().box('liso', 2.8, 2.5, 3.4).box('claro', 3.2, 0.25, 3.8, 0, 2.5).panel('puerta', 1, 2, 0, 0, 1.72);
      return tube(p, 'hierro', 1, 2.7, -1, 0.16, 1.3, 5);
    },
    // claraboya a dos aguas
    claraboya() {
      const p = new Pieza().box('claro', 4.4, 0.5, 2.9);
      p.along('cristal', [[1.35, 0], [0, 1.15], [-1.35, 0]], -2.05, 2.05, 0, 0.5);
      return p.box('hierro', 4.2, 0.12, 0.16, 0, 1.62);
    },
    // ventilaciones
    tubos() {
      const p = new Pieza().box('hierro', 1.8, 0.9, 1.2, -0.7, 0, 0.4);
      for (const [x, z, h] of [[0.9, 0.7, 1.7], [1.3, -0.6, 1.2], [-0.4, -1, 1.5]]) {
        tube(p, 'hierro', x, 0, z, 0.22, h, 6);
        cone(p, 'hierro', x, h + 0.12, z, 0.44, 0.34, 6);
      }
      return p;
    },
    // huerta en cajones, con una pérgola
    huerta() {
      const p = new Pieza(), plant = street.bush();
      plant.parts = { verde: plant.parts.fronda };
      for (const [x, z] of [[-1.2, -0.9], [1.2, -0.9], [0, 1.1]]) p.box('madera', 1.9, 0.5, 0.9, x, 0, z).use(plant, x, 0.1, z, x + z, 0.72);
      for (const x of [-2.1, 2.1]) p.box('madera', 0.14, 2.3, 0.14, x, 0, -1.7).box('madera', 0.14, 2.3, 0.14, x, 0, 0.1).box('madera', 0.14, 0.14, 2.4, x, 2.3, -0.8);
      for (let i = 0; i < 4; i++) p.box('madera', 4.6, 0.1, 0.12, 0, 2.42, -1.7 + i * 0.6);
      return p;
    },
    // la ropa tendida
    soga() {
      const p = new Pieza();
      for (const x of [-2, 2]) p.box('madera', 0.12, 2, 0.12, x, 0, 0).box('madera', 0.12, 0.1, 1.5, x, 1.9, 0);
      for (const [z, row] of [[-0.6, [-1.3, -0.3, 0.9]], [0.6, [-1, 0.2, 1.3]]]) {
        p.box('hierro', 4, 0.03, 0.03, 0, 1.92, z);
        row.forEach((x, i) => p.panel('tela', 0.7 + (i % 2) * 0.25, 0.9 + (i % 3) * 0.2, x, 0.85, z));
      }
      return p;
    },
    // hilera de chimeneas
    chimeneas() {
      const p = new Pieza().box('liso', 3, 1.6, 0.9).box('claro', 3.2, 0.2, 1.1, 0, 1.6);
      for (let i = 0; i < 4; i++) tube(p, 'teja', -1.1 + i * 0.73, 1.8, 0, 0.2, 0.7, 6, 0.15);
      return p;
    },
  };
  return { homes, decks, tops };
}
