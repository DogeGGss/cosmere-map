/**
 * Las piezas de la Era 2 de Scadrial: ladrillo, piedra caliza, mansardas de
 * pizarra, cobre verde, hierro y luz eléctrica.
 *
 * `industrial(THREE, air, look)` devuelve los materiales y una función por
 * pieza. Miden en metros aproximados (un piso = 3), con la base en y = 0 y el
 * frente hacia +z. `look` dice cuántas ventanas hay encendidas (`lit`) y
 * cuánto brillan (`glow`).
 */
import { canvasTexture } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';
import { toolkit, blocks, flagstones, earth, scaled, oct, ngon } from '../../../art/piezas3d.js';
import { street as streetKit } from './calle.js';
import { memorial } from './renacimiento.js';

/** Azotea de membrana: paños con sus juntas, remiendos y manchas de agua. */
function tarRoof(THREE) {
  const r = rng('e2-azotea');
  return canvasTexture(THREE, 256, 256, (g) => {
    g.fillStyle = '#77706a';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = `rgba(${i % 2 ? '255,240,220' : '30,24,22'},${0.05 + r() * 0.07})`;
      g.fillRect(0, i * 64, 256, 64);
      g.fillStyle = 'rgba(28,22,20,0.55)';
      g.fillRect(0, i * 64, 256, 2.5);
      g.fillRect(40 + r() * 180, i * 64, 2.5, 64);
    }
    for (let i = 0; i < 9; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '40,34,32' : '190,178,160'},${0.1 + r() * 0.16})`;
      g.fillRect(r() * 210, r() * 210, 14 + r() * 34, 12 + r() * 26);
    }
    for (let i = 0; i < 700; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '20,16,14' : '230,220,200'},0.14)`;
      g.fillRect(r() * 256, r() * 256, 2, 2);
    }
  }, { repeat: [1 / 9, 1 / 9] });
}

/** Techo de vidrio: paños entre perfiles de hierro, algunos más empañados que otros. */
function glassRoof(THREE) {
  const r = rng('e2-cristal');
  return canvasTexture(THREE, 256, 256, (g) => {
    for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) {
      const k = r();
      g.fillStyle = `rgb(${112 + k * 66},${138 + k * 58},${148 + k * 52})`;
      g.fillRect(i * 32, j * 42.7, 32, 43);
      g.fillStyle = `rgba(255,255,255,${r() * 0.16})`;
      g.fillRect(i * 32 + 3, j * 42.7 + 4, 9, 34);
    }
    g.fillStyle = '#3d444a';
    for (let i = 0; i < 8; i++) g.fillRect(i * 32, 0, 3, 256);
    for (let j = 0; j < 6; j++) g.fillRect(0, j * 42.7, 256, 4);
  }, { repeat: [1 / 7, 1 / 9] });
}

/** Planta baja: vidrieras con marco, banderola y lo que se ve adentro. */
function shopWindow(THREE) {
  const r = rng('e2-vidriera');
  return canvasTexture(THREE, 256, 128, (g) => {
    for (let i = 0; i < 4; i++) {
      const x = i * 64, warm = g.createLinearGradient(0, 0, 0, 128);
      warm.addColorStop(0, '#d79a52');
      warm.addColorStop(0.5, '#f6c987');
      warm.addColorStop(1, '#a86f3c');
      g.fillStyle = warm;
      g.fillRect(x, 0, 64, 128);
      for (let k = 0; k < 7; k++) { // estantes, maniquíes y mercadería
        g.fillStyle = ['rgba(72,38,22,0.75)', 'rgba(126,52,38,0.7)', 'rgba(52,70,78,0.7)', 'rgba(240,226,196,0.7)'][Math.floor(r() * 4)];
        const w = 5 + r() * 9, h = 12 + r() * 34;
        g.fillRect(x + 6 + r() * 44, 118 - h, w, h);
      }
      g.fillStyle = 'rgba(60,30,16,0.55)';
      g.fillRect(x, 84, 64, 2);
      g.fillStyle = '#2e2420';
      g.fillRect(x, 0, 5, 128);
      g.fillRect(x, 34, 64, 4);
      g.fillRect(x + 32, 0, 2.5, 34);
      if (i % 4 === 2) { // la puerta
        g.fillRect(x + 10, 38, 44, 90);
        g.fillStyle = '#e2b06c';
        g.fillRect(x + 18, 46, 28, 44);
      }
    }
    g.fillStyle = '#3a2c25';
    g.fillRect(0, 118, 256, 10);
  }, { repeat: [1 / 8.4, 1 / 4] });
}

/**
 * Una fachada de 12 × 12 m, con cuatro pisos de cuatro ventanas: la textura y,
 * aparte, sólo las ventanas encendidas.
 */
function front(THREE, seed, { base, trim = '#d9ccb2', kind = 'ladrillo', pane = '#4c5c70', lit = 0.3 }) {
  const r = rng(seed), S = 256, U = 64;
  const [w, h] = kind === 'torre' ? [34, 44] : [26, 38];
  const wins = [];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) wins.push([i * U + (U - w) / 2, j * U + 12, r() < lit, r()]);
  const bars = (g, x, y) => {
    g.fillRect(x + w / 2 - 1, y, 2, h);
    g.fillRect(x, y + h * 0.42, w, 2);
  };
  const map = canvasTexture(THREE, S, S, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    if (kind === 'ladrillo') for (let y = 0; y < S; y += 4) {
      g.fillStyle = 'rgba(30,14,8,0.2)';
      g.fillRect(0, y, S, 1);
      for (let x = (y / 4) % 2 ? 0 : 5; x < S; x += 10) {
        g.fillStyle = r() < 0.5 ? `rgba(255,225,190,${r() * 0.14})` : `rgba(40,12,6,${r() * 0.2})`;
        g.fillRect(x, y + 1, 9, 3);
      }
    } else for (let y = 0; y < S; y += 16) {
      g.fillStyle = 'rgba(60,45,25,0.2)';
      g.fillRect(0, y, S, 1.5);
      for (let x = (y / 16) % 2 ? 0 : 16; x < S; x += 32) g.fillRect(x, y, 1.5, 16);
    }
    if (kind === 'torre') {
      // pilares claros de abajo arriba, y antepechos hundidos entre las ventanas
      for (let i = 0; i < 4; i++) {
        g.fillStyle = 'rgba(40,28,20,0.36)';
        g.fillRect(i * U + 12, 0, 40, S);
        g.fillStyle = 'rgba(255,248,230,0.3)';
        g.fillRect(i * U - 5, 0, 5, S);
        g.fillStyle = 'rgba(30,20,10,0.3)';
        g.fillRect(i * U + 5, 0, 4, S);
      }
    } else {
      g.fillStyle = trim;
      for (let j = 0; j < 4; j++) g.fillRect(0, j * U + 60, S, 3);
    }
    for (const [x, y, on, k] of wins) {
      g.fillStyle = trim;
      if (kind !== 'torre') {
        g.fillRect(x - 4, y - 6, w + 8, 6);
        g.fillRect(x - 3, y + h, w + 6, 4);
      }
      g.fillStyle = on ? '#ffd48c' : pane;
      g.fillRect(x, y, w, h);
      if (!on) {
        g.fillStyle = `rgba(210,225,245,${0.08 + k * 0.22})`; // el cielo en el vidrio
        g.fillRect(x, y, w, h * (0.3 + k * 0.3));
      }
      g.fillStyle = '#2a2422';
      bars(g, x, y);
    }
  }, { repeat: [1 / 12, 1 / 12] });
  const glow = canvasTexture(THREE, S, S, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, S, S);
    for (const [x, y, on, k] of wins) if (on) {
      g.fillStyle = k < 0.7 ? '#ffc070' : '#ffe2a8';
      g.fillRect(x, y, w, h);
      g.fillStyle = '#000';
      bars(g, x, y);
    }
  }, { repeat: [1 / 12, 1 / 12] });
  return { map, emissiveMap: glow, emissive: '#ffffff' };
}

/** La esfera de un reloj. */
function clockFace(THREE) {
  return canvasTexture(THREE, 128, 128, (g) => {
    g.fillStyle = '#2b2520';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#fff0cc';
    g.beginPath();
    g.arc(64, 64, 58, 0, 7);
    g.fill();
    g.strokeStyle = '#2b2520';
    g.lineWidth = 5;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      g.beginPath();
      g.moveTo(64 + c * 44, 64 + s * 44);
      g.lineTo(64 + c * 54, 64 + s * 54);
      g.stroke();
    }
    g.lineWidth = 7;
    for (const [a, l] of [[-0.6, 30], [0.9, 44]]) {
      g.beginPath();
      g.moveTo(64, 64);
      g.lineTo(64 + Math.cos(a) * l, 64 + Math.sin(a) * l);
      g.stroke();
    }
  });
}

export function industrial(THREE, air, { lit = 0.3, glow = 0.5, street = 0 } = {}) {
  const { Pieza, V, place } = toolkit(THREE);
  const lam = (o) => air.dress(new THREE.MeshLambertMaterial(o), { ash: 0 });
  const wall = (seed, o) => lam({ ...front(THREE, seed, { lit, ...o }), emissiveIntensity: glow });
  const stone = (color, seed, size, opts) => scaled(blocks(THREE, color, seed, { vary: 0.08, size: 256, ...opts }), size);
  const DS = THREE.DoubleSide;

  const shop = shopWindow(THREE);
  const mats = {
    ladrillo: wall('e2-ladrillo', { base: '#aa6d57' }),
    ocre: wall('e2-ocre', { base: '#c09a6c', trim: '#efe2c6' }),
    caliza: wall('e2-caliza', { base: '#d3c6aa', kind: 'piedra', trim: '#ece1c8' }),
    torre: wall('e2-torre', { base: '#d8ccb2', kind: 'torre' }),
    torreb: wall('e2-torreb', { base: '#b47860', kind: 'torre' }),
    liso: lam({ map: stone('#a56a55', 'e2-liso', 4, { rows: 10, cols: 5, vary: 0.16 }) }),
    claro: lam({ map: stone('#e0d5bc', 'e2-claro', 8, { rows: 4, cols: 2, vary: 0.04 }) }),
    pizarra: lam({ map: stone('#757b84', 'e2-pizarra', 4, { rows: 8, cols: 6, slate: true }), side: DS }),
    teja: lam({ map: stone('#a4634a', 'e2-teja', 4, { rows: 7, cols: 6, slate: true }), side: DS }),
    cobre: lam({ map: stone('#6fae97', 'e2-cobre', 5, { rows: 3, cols: 7, vary: 0.07 }), side: DS }),
    piedra: lam({ map: stone('#c9bfa8', 'e2-piedra', 6, { rows: 4, cols: 3, vary: 0.06 }) }),
    azotea: lam({ map: tarRoof(THREE) }),
    madera: lam({ color: '#7a5a40' }),
    hierro: lam({ color: '#3a3c42' }),
    bronce: lam({ color: '#8f7450', emissive: '#3a2a14', emissiveIntensity: 0.25 }),
    dorado: lam({ color: '#e0b45a', emissive: '#8a5a14', emissiveIntensity: 0.4 }),
    vidrio: lam({ color: '#9fb7c4', emissive: '#ffc983', emissiveIntensity: 0.12 + glow * 0.4, side: DS }),
    cristal: lam({ map: glassRoof(THREE), emissive: '#ffc983', emissiveIntensity: 0.05 + glow * 0.22, side: DS }),
    vidriera: lam({ map: shop, emissive: '#ffffff', emissiveMap: shop, emissiveIntensity: 0.12 + glow * 0.62 }),
    tela: lam({ color: '#ffffff', side: DS }),
    vela: lam({ color: '#f1e8d4', side: DS }),
    casco: lam({ color: '#2f3a44' }),
    chapa: lam({ map: stone('#a4523f', 'e2-chapa', 6, { rows: 3, cols: 3, vary: 0.13 }) }),
    rojo: lam({ color: '#9c3b2c' }),
    luz: air.dress(new THREE.MeshBasicMaterial({ color: '#ffe0a0' }), { ash: 0 }),
    reloj: lam({ map: clockFace(THREE), emissive: '#ffffff', emissiveMap: clockFace(THREE), emissiveIntensity: 0.2 + glow * 0.6 }),
    losa: lam({ map: scaled(flagstones(THREE, '#c6bba4', 'e2-losa', 8), 10) }),
    calle: lam({ map: scaled(flagstones(THREE, '#9b9285', 'e2-calle', 9), 1.5), emissive: '#ff9c48', emissiveIntensity: street }),
    pasto: lam({ map: scaled(earth(THREE, 'e2-pasto', '#5f7f41', '#8ea75a'), 18) }),
    hoja: lam({ color: '#ffffff' }),
    tronco: lam({ color: '#6a4d38' }),
  };

  /* ---------- partes ---------- */

  const cone = (p, mat, x, y, z, r, h, n = 4, r1 = 0) =>
    p.add(mat, new THREE.CylinderGeometry(r1 * (n === 4 ? Math.SQRT2 : 1), r * (n === 4 ? Math.SQRT2 : 1), h, n, 1, true).translate(0, h / 2, 0), place(x, y, z, n === 4 ? Math.PI / 4 : 0));
  const tube = (p, mat, x, y, z, r, h, n = 8, r1 = r) => p.add(mat, new THREE.CylinderGeometry(r1, r, h, n).translate(0, h / 2, 0), place(x, y, z));

  /** Cornisa de piedra. */
  const cornice = (p, w, d, y, h = 0.7, out = 0.5, x = 0, z = 0) => p.box('claro', w + out * 2, h, d + out * 2, x, y, z);

  /** Mansarda: el techo empinado de pizarra con su azotea y buhardillas al frente y atrás. */
  function mansard(p, w, d, y, h, { mat = 'pizarra', x = 0, z = 0, inset = 1.5, windows = Math.round(w / 3) } = {}) {
    p.loft(mat, oct(w, d), y, oct(w - inset * 2, d - inset * 2), y + h, x, z, { capMat: 'azotea' });
    for (let i = 0; i < windows; i++) for (const k of [-1, 1]) {
      const u = x + (i - (windows - 1) / 2) * 3;
      p.box('claro', 1.5, h * 0.62, 1.5, u, y + 0.3, z + k * (d / 2 - 0.85));
      p.box('vidriera', 0.9, h * 0.38, 0.1, u, y + 0.6, z + k * (d / 2 - 0.06));
    }
    return p;
  }

  /** Techo a dos aguas a lo largo de x. */
  function gable(p, w, d, y, rise, { roof = 'pizarra', wallMat = 'liso', over = 0.6, x = 0, z = 0, ry = 0 } = {}) {
    const m = new Pieza(), k = rise / (d / 2), e = d / 2 + over, t = 0.35;
    m.along(wallMat, [[d / 2, 0], [-d / 2, 0], [0, rise]], -w / 2, w / 2);
    m.along(roof, [[e, -over * k], [0, rise], [-e, -over * k], [-e, -over * k + t], [0, rise + t * 1.5], [e, -over * k + t]], -w / 2 - over * 0.6, w / 2 + over * 0.6);
    return p.use(m, x, y, z, ry);
  }

  const chimney = (p, x, y, z, h = 3) => p.box('liso', 1.1, h, 1.6, x, y, z).box('claro', 1.4, 0.3, 1.9, x, y + h, z);
  const parapet = (p, w, d, y, h = 1, x = 0, z = 0) => p.prism('azotea', oct(w - 0.4, d - 0.4), y, 0.15, x, z).rim('claro', oct(w + 0.5, d + 0.5), oct(w - 0.5, d - 0.5), y, h, x, z);

  /** Tanque de agua de madera sobre patas, como los de las azoteas. */
  function tank(p, x, y, z, s = 1) {
    for (const a of [-1, 1]) for (const b of [-1, 1]) p.box('hierro', 0.2 * s, 2 * s, 0.2 * s, x + a * s, y, z + b * s);
    tube(p, 'madera', x, y + 2 * s, z, 1.5 * s, 2.4 * s, 9);
    return cone(p, 'azotea', x, y + 4.4 * s, z, 1.75 * s, 1.1 * s, 9);
  }

  /** Pórtico de columnas con frontón. */
  function portico(p, n, w, y, z, h, out = 3) {
    p.box('claro', w + 1.2, 0.6, out + 0.6, 0, y - 0.6, z + out / 2);
    for (let i = 0; i < n; i++) p.column((i / (n - 1) - 0.5) * w, y, z + out - 0.5, h, w / n / 5, { cap: 'claro' });
    p.box('claro', w + 1.4, 1, out + 0.6, 0, y + h, z + out / 2);
    p.along('claro', [[out + 0.5, 0], [0, 0], [0, 0.01], [out + 0.5, 0.01]], -w / 2 - 0.7, w / 2 + 0.7, 0, y + h + 1, z);
    const s = new THREE.Shape([[-w / 2 - 0.8, 0], [w / 2 + 0.8, 0], [0, w * 0.2]].map(([a, b]) => new THREE.Vector2(a, b)));
    p.add('claro', new THREE.ExtrudeGeometry(s, { depth: out + 0.4, bevelEnabled: false }), place(0, y + h + 1, z));
    return p.stairs(w * 0.8, y, y * 1.8, 5, 0, 0, z + out + 0.2, 0, { sides: false });
  }

  /* ---------- las casas (ancho, y la pieza; todas de 9 de fondo) ---------- */

  const homes = {
    // casa angosta de ladrillo, con mirador y escalinata
    adosada: [6, () => {
      const p = new Pieza().box('ladrillo', 6, 9, 9);
      p.box('caliza', 2.6, 6, 1.1, -1.5, 0, 4.9).box('claro', 2.9, 0.4, 1.3, -1.5, 6, 4.9);
      p.box('madera', 1.1, 2.3, 0.2, 1.5, 0.7, 4.5).stairs(1.5, 0.7, 1.2, 3, 1.5, 0, 4.5, 0, { sides: false });
      cornice(p, 6, 9, 9);
      mansard(p, 6, 9, 9.7, 3);
      return chimney(p, 2.4, 11, 0, 3.4);
    }],
    // casa de revoque claro con techo a dos aguas
    clara: [6, () => {
      const p = new Pieza().box('ocre', 6, 9, 9);
      p.box('claro', 6.3, 0.4, 9.3, 0, 3).box('madera', 1.2, 2.4, 0.2, 1.5, 0, 4.5);
      gable(p, 6, 9, 9, 4, { roof: 'pizarra', wallMat: 'claro' });
      chimney(p, -2.3, 10, 1.2, 4);
      return chimney(p, 2.3, 10, -1.6, 4);
    }],
    // tienda con vidriera y toldo
    tienda: [9, () => {
      const p = new Pieza().box('ladrillo', 9, 12, 9);
      p.box('vidriera', 8, 2.3, 0.2, 0, 0.4, 4.5).box('claro', 9.4, 0.7, 0.9, 0, 2.9, 4.6);
      p.along('tela', [[0, 0], [2.2, -0.9], [2.2, -0.8], [0, 0.12]], -4.2, 4.2, 0, 3.1, 4.9);
      cornice(p, 9, 9, 12, 0.8, 0.6);
      parapet(p, 9, 9, 12.8, 0.8);
      p.box('claro', 4, 1.6, 0.5, 0, 13, 4.6);
      return tank(p, 2, 12.9, -1.5, 0.75);
    }],
    // casa de departamentos con escalera de incendios
    vivienda: [12, () => {
      const p = new Pieza().box('ladrillo', 12, 15, 9);
      for (let k = 1; k < 5; k++) {
        p.box('hierro', 4.4, 0.14, 1.1, 0, k * 3, 5);
        p.box('hierro', 4.4, 0.1, 0.08, 0, k * 3 + 0.9, 5.5);
        p.beam('hierro', [k % 2 ? -1.7 : 1.7, k * 3, 5.1], [k % 2 ? 1.7 : -1.7, k * 3 - 3 + (k === 1 ? 1 : 0), 5.1], 0.11);
      }
      cornice(p, 12, 9, 15, 0.9, 0.7);
      parapet(p, 12, 9, 15.9);
      chimney(p, -4.8, 15.9, -2, 2.4);
      return chimney(p, 4.8, 15.9, -2, 2.4);
    }],
    // edificio de piedra con mansarda
    piedra: [12, () => {
      const p = new Pieza().box('caliza', 12, 15, 9).box('claro', 12.5, 0.6, 9.5, 0, 3);
      p.box('madera', 1.6, 2.6, 0.2, 0, 0, 4.5).box('claro', 12.6, 0.5, 9.6, 0, 12);
      cornice(p, 12, 9, 15, 0.8, 0.6);
      mansard(p, 12, 9, 15.8, 3.6);
      return chimney(p, 5.2, 17, 0, 4);
    }],
    // oficinas de ocho pisos
    oficina: [12, () => {
      const p = new Pieza().box('claro', 12.4, 4, 9.2).box('vidriera', 10.5, 2.6, 0.2, 0, 0.6, 4.6);
      p.box('torre', 12, 20, 9, 0, 4);
      cornice(p, 12, 9, 24, 1, 0.9);
      parapet(p, 12, 9, 25);
      p.box('claro', 4, 2.4, 4, -2.5, 25, -1);
      return tank(p, 3, 25, 0.6);
    }],
    // oficinas de ladrillo, con la esquina en torreta de cobre
    esquina: [12, () => {
      const p = new Pieza().box('claro', 12.4, 4, 9.2).box('vidriera', 9, 2.6, 0.2, 0, 0.6, 4.6);
      p.box('torreb', 12, 14, 9, 0, 4);
      cornice(p, 12, 9, 18, 0.9, 0.8);
      mansard(p, 12, 9, 18.9, 3.6);
      tube(p, 'caliza', 5, 0, 3.6, 2.2, 21, 10);
      return p.dome('cobre', 2.5, 21, 1.3, 5, 3.6, { ribs: 0 }).beam('dorado', [5, 24, 3.6], [5, 27, 3.6], 0.12);
    }],
    // casilla de los barrios pobres
    casilla: [5, () => {
      const p = new Pieza().box('liso', 4.6, 5, 7).box('vidriera', 0.9, 1.2, 0.1, -1.1, 1.4, 3.5).box('madera', 1, 2.1, 0.15, 1, 0, 3.5);
      gable(p, 4.6, 7, 5, 2.6, { roof: 'teja' });
      return chimney(p, 1.4, 6, -1.5, 2.6);
    }],
    // palacete de una familia rica
    palacete: [22, () => {
      const p = new Pieza().box('caliza', 12, 9, 8).box('claro', 12.4, 0.5, 8.4, 0, 0);
      for (const k of [-1, 1]) {
        p.box('caliza', 5, 6, 7, k * 7.6, 0, -0.3);
        cornice(p, 5, 7, 6, 0.5, 0.4, k * 7.6, -0.3);
        mansard(p, 5, 7, 6.5, 2.6, { x: k * 7.6, z: -0.3, windows: 1 });
      }
      cornice(p, 12, 8, 9, 0.7, 0.5);
      mansard(p, 12, 8, 9.7, 3.8, { mat: 'pizarra' });
      portico(p, 4, 6, 0.8, 4, 4.6, 1.6);
      chimney(p, -4.6, 11.5, 0, 4);
      return chimney(p, 4.6, 11.5, 0, 4);
    }],
    // casa quinta con torreón
    quinta: [15, () => {
      const p = new Pieza().box('ladrillo', 9, 6, 8, -1);
      gable(p, 9, 8, 6, 4.2, { x: -1 });
      gable(p, 6, 5, 6, 3.4, { x: -2.5, z: 1.6, ry: Math.PI / 2 });
      p.box('ladrillo', 5, 6, 2.4, -2.5, 0, 4);
      tube(p, 'caliza', 4, 0, 2.6, 2, 9, 10);
      cone(p, 'cobre', 4, 9, 2.6, 2.5, 5, 10);
      return chimney(p, -4.4, 7.5, -1, 4.6);
    }],
  };

  /* ---------- los rascacielos ---------- */

  const spire = (p, y, h) => p.beam('dorado', [0, y, 0], [0, y + h, 0], 0.22).finial(0, y + h * 0.35, 0, 1.1);
  /** Un cuerpo de torre con su cornisa. */
  const shaft = (p, mat, w, d, c, y0, y1) => p.prism(mat, oct(w, d, c), y0, y1 - y0).prism('claro', oct(w + 1, d + 1, c), y1, 0.9);

  const towers = {
    // escalonado, con pirámide de cobre
    escalonado(h = 78) {
      const p = new Pieza().box('claro', 21, 5, 21).box('vidriera', 17, 3.4, 21.3, 0, 0.6).box('vidriera', 21.3, 3.4, 17, 0, 0.6);
      shaft(p, 'torre', 20, 20, 0, 5, h * 0.3);
      shaft(p, 'torre', 15, 15, 1.5, h * 0.3, h * 0.68);
      shaft(p, 'torre', 11, 11, 1.5, h * 0.68, h * 0.86);
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        p.box('claro', 2.4, 4.4, 2.4, a * 8.3, h * 0.3, b * 8.3);
        cone(p, 'cobre', a * 8.3, h * 0.3 + 4.4, b * 8.3, 1.4, 3);
        p.box('claro', 1.6, 3.4, 1.6, a * 5.4, h * 0.68, b * 5.4);
      }
      for (let i = 0; i < 4; i++) p.arches(3, 6, Math.sin((i * Math.PI) / 2) * 4.6, h * 0.86 + 0.9, Math.cos((i * Math.PI) / 2) * 4.6, (i * Math.PI) / 2, 1.7, 5, { fill: 'vidriera', mullion: false });
      p.box('claro', 9, 6.6, 9, 0, h * 0.86 + 0.9);
      cone(p, 'cobre', 0, h * 0.86 + 7.5, 0, 4.9, h * 0.14);
      return spire(p, h * 0.98, 8);
    },
    // losa de ladrillo con coronamiento de mansarda y torretas
    ladrillo(h = 62) {
      const p = new Pieza().box('claro', 21, 6, 15).box('vidriera', 17, 4, 15.3, 0, 0.8);
      shaft(p, 'torreb', 20, 14, 0, 6, h * 0.82);
      p.box('caliza', 20.6, 3, 14.6, 0, 15).box('claro', 21.4, 0.8, 15.4, 0, h * 0.68);
      p.loft('cobre', oct(20, 14), h * 0.82 + 0.9, oct(12, 5), h, 0, 0, { capMat: 'azotea' });
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        tube(p, 'caliza', a * 9.6, h * 0.66, b * 6.6, 1.7, h * 0.2, 8);
        cone(p, 'cobre', a * 9.6, h * 0.86, b * 6.6, 2.1, 5.5, 8);
      }
      for (const b of [-1, 1]) p.arches(4, 12, 0, h * 0.83, b * 6.6, b > 0 ? 0 : Math.PI, 1.6, 4, { fill: 'vidriera', mullion: false });
      return p.beam('dorado', [-4, h, 0], [-4, h + 6, 0], 0.18).beam('dorado', [4, h, 0], [4, h + 6, 0], 0.18);
    },
    // en cuña, para las esquinas donde se juntan dos calles
    cuna(h = 56) {
      const tri = (k) => [[10, 11], [-10, 11], [-1.6, -15], [1.6, -15]].map(([x, z]) => [x * k, z * k]);
      const p = new Pieza().prism('claro', tri(1.03), 0, 5).prism('torre', tri(1), 5, h - 5);
      for (const y of [5, 12, h * 0.8]) p.prism('claro', tri(1.04), y, 0.7);
      p.prism('claro', tri(1.1), h, 1.5);
      return p.rim('claro', tri(1.02), tri(0.94), h + 1.5, 1.2);
    },
    // la torre del reloj de una compañía
    reloj(h = 84) {
      const p = new Pieza().box('claro', 24, 5, 18, 0, 0, 1).box('caliza', 23, 15, 17, 0, 5, 1);
      cornice(p, 23, 17, 20, 1, 0.8, 0, 1);
      parapet(p, 23, 17, 21, 1, 0, 1);
      shaft(p, 'caliza', 12, 12, 0, 20, h * 0.8);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        p.box('claro', 8.4, 8.4, 0.5, Math.sin(a) * 6.1, h * 0.62, Math.cos(a) * 6.1, a);
        const face = new THREE.CircleGeometry(3.6, 24);
        p.add('reloj', face, place(Math.sin(a) * 6.42, h * 0.62 + 4.2, Math.cos(a) * 6.42, a), { own: true });
        for (const k of [-1, 1]) p.column(Math.sin(a) * 5.4 + Math.cos(a) * k * 5, h * 0.8 + 0.9, Math.cos(a) * 5.4 - Math.sin(a) * k * 5, 5.4, 0.55, { cap: 'claro' });
      }
      p.box('caliza', 8.4, 6, 8.4, 0, h * 0.8 + 0.9).box('claro', 12.6, 0.9, 12.6, 0, h * 0.8 + 6.4);
      cone(p, 'cobre', 0, h * 0.8 + 7.3, 0, 5.4, h * 0.2, 4, 1.1);
      p.box('vidriera', 2, 2.4, 2, 0, h + 7);
      cone(p, 'dorado', 0, h + 9.4, 0, 1.4, 3.6);
      return p;
    },
    // en obra: la mitad revestida y arriba el esqueleto de acero, con su grúa
    obra(h = 60) {
      const p = new Pieza().box('claro', 17, 5, 17), y0 = Math.round(h * 0.13) * 3;
      p.prism('torre', oct(16, 16), 5, y0 - 5);
      for (let y = y0; y < h; y += 4) {
        for (const k of [-7.6, -2.5, 2.5, 7.6]) p.box('rojo', 16, 0.4, 0.4, 0, y + 3.6, k).box('rojo', 0.4, 0.4, 16, k, y + 3.6, 0);
        for (const a of [-7.6, -2.5, 2.5, 7.6]) for (const b of [-7.6, -2.5, 2.5, 7.6]) if (Math.abs(a) > 5 || Math.abs(b) > 5) p.box('rojo', 0.5, 4, 0.5, a, y, b);
        if (y < h - 12) p.box('madera', 15, 0.2, 15, 0, y + 3.7);
      }
      p.beam('hierro', [3, h, 3], [3, h + 12, 3], 0.3).beam('hierro', [3, h + 2, 3], [15, h + 13, 9], 0.25).beam('hierro', [3, h + 12, 3], [15, h + 13, 9], 0.08).beam('hierro', [15, h + 13, 9], [15, h - 8, 9], 0.07);
      return p.box('rojo', 6, 0.4, 0.4, 15, h - 8.4, 9);
    },
  };

  /* ---------- los edificios de los libros ---------- */

  /** Mansión del Gobernador: palacio de piedra con cúpula de cobre. */
  function governor() {
    const p = new Pieza().box('claro', 28, 1.2, 13);
    p.box('caliza', 26, 9, 10, 0, 1.2).box('caliza', 10, 12, 11.4, 0, 1.2);
    for (const k of [-1, 1]) {
      p.box('caliza', 6, 9.6, 12, k * 10.6, 1.2);
      cornice(p, 6, 12, 10.8, 0.7, 0.5, k * 10.6);
      p.roof(6, 12, 0, 1, 7, 0, 11.5, 3.4, k * 10.6, 0, { ribs: 0 });
    }
    cornice(p, 26, 10, 10.2, 0.7, 0.4);
    parapet(p, 16, 10, 10.9, 0.9);
    cornice(p, 10, 11.4, 13.2, 0.8, 0.5);
    portico(p, 6, 9, 1.4, 5.7, 7, 2.4);
    p.prism('claro', ngon(4.6, 16), 14, 1.4);
    for (let i = 0; i < 12; i++) p.column(Math.cos((i / 12) * Math.PI * 2) * 4, 15.4, Math.sin((i / 12) * Math.PI * 2) * 4, 4, 0.34, { cap: 'claro' });
    tube(p, 'vidriera', 0, 15.4, 0, 3.2, 4, 16);
    p.prism('claro', ngon(4.7, 16), 19.4, 0.8);
    p.dome('cobre', 4.3, 20.2, 1.15, 0, 0, { ribs: 8, ribMat: 'claro' });
    tube(p, 'claro', 0, 24.8, 0, 0.9, 2, 8);
    return cone(p, 'dorado', 0, 26.8, 0, 1, 3, 8);
  }

  /** Casa de los Procedimientos: la sala del Senado, redonda, con su columnata. */
  function senate() {
    const p = new Pieza().box('claro', 26, 1.6, 17);
    for (const k of [-1, 1]) {
      p.box('caliza', 8, 9, 12, k * 8.8, 1.6);
      cornice(p, 8, 12, 10.6, 0.8, 0.5, k * 8.8);
      parapet(p, 8, 12, 11.4, 0.9, k * 8.8);
    }
    tube(p, 'caliza', 0, 1.6, 0, 7.6, 12, 28);
    tube(p, 'claro', 0, 13.6, 0, 8.3, 1, 28);
    tube(p, 'vidriera', 0, 14.6, 0, 6.8, 2, 28);
    tube(p, 'claro', 0, 16.6, 0, 7.4, 0.8, 28);
    p.dome('pizarra', 7, 17.4, 0.62, 0, 0, { ribs: 14, ribMat: 'bronce' });
    tube(p, 'vidriera', 0, 21.5, 0, 1.4, 1.6, 10);
    cone(p, 'cobre', 0, 23.1, 0, 1.9, 2, 10);
    return portico(p, 8, 14, 1.6, 6.4, 8, 3);
  }

  /** Universidad: un patio cerrado, la biblioteca con cúpula y la torre del reloj. */
  function university() {
    const p = new Pieza().box('losa', 34, 0.3, 30);
    p.box('pasto', 18, 0.2, 14, 0, 0.3, 1);
    const wing = (w, d, x, z, ry) => {
      const m = new Pieza().box('ladrillo', w, 9, d).box('claro', w + 0.4, 0.5, d + 0.4, 0, 9);
      gable(m, w, d, 9.4, 4.6, { wallMat: 'ladrillo' });
      for (let i = 0; i <= w / 6; i++) for (const k of [-1, 1]) m.box('claro', 0.7, 10.4, 0.7, (i - w / 12) * 6, 0, k * (d / 2 + 0.2));
      p.use(m, x, 0.3, z, ry);
    };
    wing(30, 7, 0, -11, 0);
    wing(24, 6, -13.6, 1, Math.PI / 2);
    wing(24, 6, 13.6, 1, Math.PI / 2);
    // la torre del reloj, en la entrada
    const T = 8, H = 27;
    p.box('ladrillo', T, H, T, 0, 0.3, 12);
    for (const y of [10, 18.5, H - 0.5]) p.box('claro', T + 0.8, 0.8, T + 0.8, 0, y, 12);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      p.add('reloj', new THREE.CircleGeometry(2.5, 20), place(Math.sin(a) * (T / 2 + 0.1), 22.8, 12 + Math.cos(a) * (T / 2 + 0.1), a), { own: true });
      p.box('claro', 1.4, 5, 1.4, (i % 2 ? 1 : -1) * T * 0.46, H, 12 + (i < 2 ? 1 : -1) * T * 0.46);
    }
    p.arch(0, 0.3, 16, 0, 3.6, 6.4, { fill: 'madera' });
    p.box('vidriera', 5, 4, 5, 0, H, 12);
    cone(p, 'cobre', 0, H + 4, 12, 4.3, 11);
    p.beam('dorado', [0, H + 14, 12], [0, H + 18, 12], 0.16);
    for (const k of [-1, 1]) p.box('ladrillo', 9.6, 6, 5, k * 8.6, 0.3, 12.4).box('claro', 10, 0.7, 5.4, k * 8.6, 6.3, 12.4);
    return p;
  }

  /** Mansión de una casa noble, con su jardín cercado. `style` 0 y 1: dos familias. */
  function manor(style = 0) {
    const p = new Pieza().box('pasto', 34, 0.25, 32, 0, 0, 1);
    for (const k of [-1, 1]) {
      p.box('claro', 0.6, 1.8, 32, k * 17, 0, 1).box('claro', 14, 1.8, 0.6, k * 10, 0, 17);
      p.box('claro', 1.5, 4, 1.5, k * 3, 0, 17).add('luz', new THREE.IcosahedronGeometry(0.6, 0), place(k * 3, 4.6, 17));
    }
    p.box('claro', 34, 1.8, 0.6, 0, 0, -15).box('losa', 4, 0.15, 14, 0, 0.25, 10);
    p.prism('losa', ngon(4.6, 20), 0.25, 0.16, 0, 9).prism('claro', ngon(1.7, 12), 0.4, 0.9, 0, 9);
    const mat = style ? 'ladrillo' : 'caliza';
    p.box(mat, 18, 12, 9, 0, 0, -5).box('claro', 18.5, 0.6, 9.5, 0, 6, -5);
    cornice(p, 18, 9, 12, 0.8, 0.6, 0, -5);
    mansard(p, 18, 9, 12.8, 4.2, { z: -5, mat: style ? 'pizarra' : 'cobre' });
    for (const k of [-1, 1]) {
      p.box(mat, 6, 9, 14, k * 11, 0, -4);
      cornice(p, 6, 14, 9, 0.7, 0.5, k * 11, -4);
      mansard(p, 6, 14, 9.7, 3.4, { x: k * 11, z: -4, windows: 2, mat: style ? 'pizarra' : 'cobre' });
      if (style) {
        tube(p, 'caliza', k * 8.6, 0, 0.4, 2, 15, 10);
        cone(p, 'pizarra', k * 8.6, 15, 0.4, 2.5, 6, 10);
      }
      chimney(p, k * 6, 14, -7, 5.4);
      p.box('hoja', 9, 1.1, 1.2, k * 10, 0.25, 7).box('hoja', 1.2, 1.1, 8, k * 5.6, 0.25, 11);
    }
    portico(p, 4, 7, 1, -0.5, 6.6, 2.2);
    return p;
  }

  /** Estación: la nave de hierro y vidrio detrás de un frente de ladrillo. */
  function station() {
    const p = new Pieza().box('losa', 26, 0.8, 46, 0, 0, -8);
    const arc = (k, e = 0) => Array.from({ length: 15 }, (_, i) => [Math.cos((i / 14) * Math.PI) * (k + e), Math.sin((i / 14) * Math.PI) * (k + e) * 0.9]);
    // la bóveda corre hacia el fondo
    const hall = new Pieza();
    hall.along('cristal', [...arc(11), ...arc(11, 0.2).reverse()], -20, 20);
    for (let i = 0; i <= 8; i++) hall.along('hierro', [...arc(11, 0.1), ...arc(11, 0.6).reverse()], -20 + i * 5 - 0.25, -20 + i * 5 + 0.25);
    hall.box('hierro', 40, 0.4, 1.4, 0, 10.1);
    p.use(hall, 0, 5, -10, Math.PI / 2);
    for (const k of [-1, 1]) for (let i = 0; i < 9; i++) p.box('hierro', 0.5, 5, 0.5, k * 11, 0, -29.5 + i * 5);
    p.box('ladrillo', 26, 12, 6, 0, 0, 12).box('claro', 27, 0.9, 7, 0, 12, 12);
    p.arches(3, 12, 0, 0.4, 15, 0, 4, 8.4, { fill: 'vidriera', border: 0.5 });
    p.box('claro', 11, 5, 5, 0, 12.6, 12).add('reloj', new THREE.CircleGeometry(2, 20), place(0, 15.2, 14.6), { own: true });
    for (const k of [-1, 1]) {
      p.box('ladrillo', 6, 18, 6.4, k * 11, 0, 12).box('claro', 6.8, 0.8, 7.2, k * 11, 18, 12);
      p.roof(6, 6.4, 0, 1, 1, 0, 18.8, 5.6, k * 11, 12, { ribs: 0 });
    }
    return p;
  }

  /* ---------- fábricas y puerto ---------- */

  const STACKS = [[-8, -4, 26], [-3, -5, 21]]; // chimeneas de `factory`: x, z, alto
  /** Fábrica: naves con techo en serrucho, chimeneas y un tanque. */
  function factory() {
    const p = new Pieza().box('ladrillo', 24, 7, 15, 1);
    for (let i = 0; i < 4; i++) {
      p.along('pizarra', [[7.6, 0], [-7.6, 0], [-7.6, 0.1], [7.6, 0.1]], 0, 0.01, -11 + i * 6, 7, 0);
      const s = new THREE.Shape([[0, 0], [6, 0], [6, 3.4]].map(([a, b]) => new THREE.Vector2(a, b)));
      p.add('pizarra', new THREE.ExtrudeGeometry(s, { depth: 15, bevelEnabled: false }).translate(0, 0, -7.5), place(-11 + i * 6, 7, 0));
      p.box('vidriera', 0.12, 2.5, 13.6, -4.95 + i * 6, 7.4);
    }
    p.box('ladrillo', 7, 12, 8, -10, 0, 6);
    cornice(p, 7, 8, 12, 0.7, 0.4, -10, 6);
    for (const [x, z, h] of STACKS) {
      p.box('liso', 3.6, 4, 3.6, x, 5, z);
      tube(p, 'liso', x, 6, z, 1.4, h - 6, 10, 0.95);
      tube(p, 'claro', x, h - 1.6, z, 1.25, 0.8, 10);
    }
    return tank(p, 9, 10, 4, 1.2);
  }

  /** Depósito del puerto, con el portón y la grúa de carga. */
  function warehouse() {
    const p = new Pieza().box('ladrillo', 18, 9, 10).box('claro', 18.4, 0.4, 10.4, 0, 9);
    gable(p, 18, 10, 9.2, 4.4, { wallMat: 'ladrillo' });
    for (const x of [-6, 0, 6]) p.box('madera', 2.8, 3.6, 0.3, x, 0, 5);
    return p.beam('hierro', [0, 11.4, 4.6], [0, 11.8, 8.2], 0.2).beam('hierro', [0, 11.8, 8], [0, 6, 8], 0.07);
  }

  /** Gasómetro: el gran tanque de gas dentro de su jaula de hierro. */
  function gasometer() {
    const p = new Pieza(), n = 14, R = 8.6;
    tube(p, 'chapa', 0, 0, 0, 7.8, 10, 28);
    p.lathe('chapa', [[7.8, 10], [6.6, 10.7], [4, 11.4], [0.6, 11.7], [0, 11.7]], 0, 0, 0, 28);
    for (const y of [0.1, 3.3, 6.6, 9.8]) p.lathe('hierro', [[7.95, y], [7.95, y + 0.3], [7.7, y + 0.3]], 0, 0, 0, 28);
    p.lathe('hierro', [[0.5, 11.6], [0.5, 12.6], [0, 12.8]], 0, 0, 0, 8);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
      p.box('hierro', 0.45, 15.5, 0.45, Math.cos(a) * R, 0, Math.sin(a) * R);
      for (const y of [5, 10, 15.2]) p.beam('hierro', [Math.cos(a) * R, y, Math.sin(a) * R], [Math.cos(b) * R, y, Math.sin(b) * R], 0.2);
    }
    return p;
  }

  /** Grúa de muelle; el brazo mira a +z. */
  function crane() {
    const p = new Pieza();
    for (const a of [-1, 1]) for (const b of [-1, 1]) p.beam('hierro', [a * 2.4, 0, b * 2.4], [a * 1.1, 7, b * 1.1], 0.22);
    p.box('madera', 3.4, 3, 4, 0, 7, -0.6).box('hierro', 3.8, 0.4, 4.4, 0, 10, -0.6);
    return p.beam('hierro', [-0.7, 8, 1], [0, 16, 11], 0.18).beam('hierro', [0.7, 8, 1], [0, 16, 11], 0.18).beam('hierro', [0, 10.4, -2], [0, 16, 11], 0.08).beam('hierro', [0, 16, 11], [0, 5, 11], 0.06).box('madera', 1.6, 1.4, 1.6, 0, 3.8, 11);
  }

  function lighthouse() {
    const p = new Pieza();
    tube(p, 'claro', 0, 0, 0, 4.4, 1.6, 14);
    for (let i = 0; i < 5; i++) tube(p, i % 2 ? 'rojo' : 'claro', 0, 1.6 + i * 4, 0, 2.6 - i * 0.24, 4, 14, 2.36 - i * 0.24);
    tube(p, 'hierro', 0, 21.6, 0, 2.2, 0.5, 14);
    tube(p, 'luz', 0, 22.1, 0, 1.1, 2.3, 10);
    cone(p, 'rojo', 0, 24.4, 0, 1.7, 2, 14);
    return p.box('claro', 6, 3.6, 5, 5, 0, 0).use(gable(new Pieza(), 6, 5, 3.6, 2.2, { roof: 'teja', wallMat: 'claro' }), 5, 0, 0);
  }

  /** Casco: proa hacia +x. */
  function hull(p, L, B, H, mat = 'casco') {
    const plan = (k, l) => [[L / 2 * l, 0], [L * 0.28, B / 2 * k], [-L * 0.4, B / 2 * k], [-L / 2 * l, B * 0.28 * k], [-L / 2 * l, -B * 0.28 * k], [-L * 0.4, -B / 2 * k], [L * 0.28, -B / 2 * k]];
    p.loft(mat, plan(0.72, 0.9), -0.4, plan(1, 1), H, 0, 0, { capMat: 'madera' });
    return p.loft('claro', plan(1.02, 1.005), H - 0.5, plan(1.03, 1.01), H, 0, 0, { cap: false });
  }

  function steamer() {
    const p = hull(new Pieza(), 36, 7.4, 3.4);
    p.box('claro', 17, 2.4, 5, -1, 3.4).box('claro', 11, 2.1, 4.2, 0, 5.8).box('vidriera', 17.1, 0.7, 5.1, -1, 4.4).box('claro', 3, 2, 5.6, 5, 7.9);
    for (const x of [-3, 1]) {
      tube(p, 'rojo', x, 7.9, 0, 0.95, 5.4, 10);
      tube(p, 'hierro', x, 12.4, 0, 1.02, 1.2, 10);
    }
    return p.beam('madera', [12, 3.4, 0], [12, 14, 0], 0.16).beam('madera', [-12, 3.4, 0], [-12, 13, 0], 0.16);
  }

  function clipper() {
    const p = hull(new Pieza(), 34, 6.4, 3);
    p.beam('madera', [16, 3, 0], [23, 5.4, 0], 0.2);
    for (const [x, h] of [[9, 21], [0, 24], [-9, 19]]) {
      p.beam('madera', [x, 3, 0], [x, h, 0], 0.22);
      for (let k = 0; k < 4; k++) {
        const w = 11 - k * 2, y = 4.6 + k * ((h - 5) / 4.2), hh = (h - 5) / 4.6;
        p.add('vela', new THREE.CylinderGeometry(w * 0.9, w, hh, 5, 1, true, -0.5, 1).scale(1, 1, 1).translate(0, hh / 2, -w * 0.82), place(x + 0.4, y, 0, Math.PI / 2));
      }
    }
    return p;
  }

  /* ---------- puentes, tren y calle ---------- */

  /** La altura del tablero a `x` metros del medio: llano en las puntas y en lo alto. */
  const bridgeDeck = (len, H, foot = 0.35) => (x) => foot + (H - foot) * Math.cos((Math.PI * x) / len) ** 2;
  /** Puente de piedra, a lo largo de x: `H` es lo alto del tablero y debajo del arco pasan barcos. */
  function bridge(len, w = 7, H = 4) {
    const p = new Pieza(), s = new THREE.Shape(), a = len * (len > 25 ? 0.27 : len < 16 ? 0.29 : 0.25), n = len > 25 ? 12 : 8, deck = bridgeDeck(len, H);
    s.moveTo(-len / 2, 0);
    s.lineTo(-a, 0);
    s.absellipse(0, 0, a, H - 0.5, Math.PI, 0, true);
    s.lineTo(len / 2, 0);
    for (let i = 0; i <= 20; i++) s.lineTo(len / 2 - (i / 20) * len, deck(len / 2 - (i / 20) * len));
    p.add('claro', new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 9 }).translate(0, 0, -w / 2));
    for (const k of [-1, 1]) {
      // el anillo de dovelas, los balaustres y el pasamanos siguen la curva
      for (let i = 0; i < 9; i++) {
        const t = ((i + 0.5) / 9) * Math.PI, x = -Math.cos(t) * a, y = Math.sin(t) * (H - 0.5), g = new THREE.BoxGeometry(0.62, i === 4 ? 1.15 : 0.75, 0.22).translate(0, 0.32, 0);
        p.add('claro', g.rotateZ(Math.atan2(Math.sin(t) / (H - 0.5), -Math.cos(t) / a) - Math.PI / 2), place(x, y, k * (w / 2 + 0.08)));
      }
      for (let i = 0; i < n; i++) {
        const x0 = (i / n - 0.5) * len, x1 = ((i + 1) / n - 0.5) * len, y0 = deck(x0), y1 = deck(x1), z = (k * w) / 2;
        const rail = new THREE.Shape([[x0, y0 + 0.72], [x1, y1 + 0.72], [x1, y1 + 0.95], [x0, y0 + 0.95]].map(([u, v]) => new THREE.Vector2(u, v)));
        p.add('claro', new THREE.ExtrudeGeometry(rail, { depth: 0.42, bevelEnabled: false }).translate(0, 0, z - 0.21));
        for (const u of [0.28, 0.72]) p.box('claro', 0.2, 0.76, 0.24, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, z);
      }
      for (const x of [-0.47, 0.47]) p.box('claro', 0.95, 2.1, 0.95, x * len, 0, (k * w) / 2).box('claro', 1.2, 0.2, 1.2, x * len, 2.1, (k * w) / 2).lathe('luz', [[0.2, 0], [0.34, 0.6]], x * len, 2.45, (k * w) / 2, 6).lathe('hierro', [[0.42, 0], [0.1, 0.3], [0, 0.6]], x * len, 3.05, (k * w) / 2, 6);
    }
    return p;
  }

  /** Eastbridge: puente colgante de hierro con dos torres de piedra, a lo largo de x. */
  function suspension(len = 56, w = 9) {
    const p = new Pieza(), T = len * 0.27, H = 21, Y = 4.6;
    p.box('hierro', len, 0.7, w, 0, Y).box('losa', len, 0.15, w - 1.4, 0, Y + 0.7);
    for (const k of [-1, 1]) {
      const end = new THREE.Shape([[0, 0], [9, 0], [0, Y + 0.8]].map(([a, b]) => new THREE.Vector2(a, b)));
      p.add('claro', new THREE.ExtrudeGeometry(end, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2), place((k * len) / 2, 0, 0, k > 0 ? 0 : Math.PI));
      for (const z of [-1, 1]) {
        p.box('liso', 3.4, H, 2.4, k * T, 0, z * (w / 2 + 0.4)).box('claro', 4, 0.9, 3, k * T, H, z * (w / 2 + 0.4));
        cone(p, 'cobre', k * T, H + 0.9, z * (w / 2 + 0.4), 1.7, 3.6);
        p.beam('hierro', [k * T, H, z * (w / 2 + 0.4)], [(k * len) / 2 + k * 2, Y + 0.6, z * (w / 2)], 0.24);
      }
      p.box('liso', 3, 3, w, k * T, H - 4).box('claro', 3.4, 0.6, w, k * T, H - 1);
    }
    for (const z of [-1, 1]) {
      const at = (u) => [u * T, Y + 1.6 + (H - Y - 1.6) * u * u, z * (w / 2 + 0.3)];
      for (let i = 0; i < 12; i++) p.beam('hierro', at(i / 6 - 1), at((i + 1) / 6 - 1), 0.24);
      for (let i = 1; i < 12; i++) p.beam('hierro', at(i / 6 - 1), [at(i / 6 - 1)[0], Y, (z * w) / 2], 0.09);
      p.box('hierro', len, 0.18, 0.15, 0, Y + 1.7, (z * w) / 2);
    }
    return p;
  }

  /** Monumento de la plaza: un obelisco sobre una fuente. */
  function obelisk() {
    const p = new Pieza().prism('claro', ngon(6, 24), 0, 0.9).prism('vidrio', ngon(5.3, 24), 0.9, 0.05).box('claro', 4, 2.4, 4);
    p.loft('claro', oct(2.2, 2.2), 2.4, oct(1.4, 1.4), 15);
    return cone(p, 'dorado', 0, 15, 0, 0.75, 1.8);
  }

  /** Cabaña de La Aldea de Terris: madera y techo de paja. */
  function lodge() {
    const p = new Pieza().box('madera', 9, 3, 6);
    gable(p, 9, 6, 3, 3.6, { roof: 'teja', wallMat: 'madera', over: 1.1 });
    return chimney(p, 3, 4.6, 0, 3);
  }

  function shade(root, x, y, z, w, h, d) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), new THREE.MeshBasicMaterial());
    m.visible = false;
    m.userData.occludes = true;
    root.add(m);
  }

  const street3d = streetKit(THREE, { Pieza, place, mats, lam, hull });

  return {
    ...street3d,
    Pieza, V, place, mats, homes, towers, STACKS, shade, lam, air, glow,
    governor, senate, university, manor, station, factory, warehouse, gasometer, crane, lighthouse,
    steamer, clipper, bridge, deck: bridgeDeck, suspension, obelisk, lodge,
    memorial: () => memorial(THREE, { Pieza, place, mats, lam, air, glow }),
  };
}
