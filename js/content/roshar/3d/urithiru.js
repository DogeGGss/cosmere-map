/**
 * Urithiru en 3D. Las medidas están en ../urithiru-plano.js, que comparte con
 * el plano. Diez niveles: dos muy anchos en la base, rodeados de arbotantes
 * enormes, y ocho que suben casi a plomo. La montaña abraza la torre por el
 * norte y el sur; del lado este, la pared lisa cae a pico sobre un mar de
 * nubes. Al oeste está la meseta y, pegadas a su borde, las diez columnas de
 * roca con las Puertas Juramentadas.
 */
import { canvasTexture, skyDome, LITE } from '../../../views/scene3d.js';
import { rng, makeNoise3 } from '../../../art/random.js';
import { toolkit, ngon, blocks, flagstones, strata, scaled, rockMaterial } from '../../../art/piezas3d.js';
import { TIERS, TIER_H, EAST, PIERS, GATES, GATE_R, PLATEAU, arc } from '../urithiru-plano.js';

const FLOORS = 18;
const BAY = 2.6; // ancho de cada ventanal con su pilar
const TAU = Math.PI * 2;
/** Las vetas de la roca de la meseta y las columnas. */
const ROCK = [[122, 96, 80], [158, 128, 106], [142, 110, 90], [186, 160, 136], [110, 86, 74], [170, 140, 116], [150, 118, 96], [200, 178, 156]];
/** Tono de la piedra de cada nivel. */
const TINTS = ['#c7ac93', '#d6c4ae', '#c4a48b', '#dccab4', '#c9ab92', '#d8c6b1', '#c2a188', '#dbc9b4', '#cbb098', '#dccdb9'];

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
/** Hacia dónde mira una pieza apoyada en la torre, a un ángulo dado desde el oeste. */
const facing = (a) => Math.atan2(-Math.cos(a), Math.sin(a));

/** Momentos: abandonada (frío y nublado), habitada (día claro) u ocupada (crepúsculo violeta). */
const LOOKS = {
  abandoned: { sky: ['#3d5878', '#8a9fb6', '#c3ccd6'], fog: '#bcc6d1', sun: 2.3, sunColor: '#f4f4ff', hemi: ['#dfe8f5', '#6a6258', 1.2], windows: 0, field: 'dead' },
  inhabited: { sky: ['#1f4a82', '#6f9cc9', '#cfdcea'], fog: '#c6d4e3', sun: 2.9, sunColor: '#ffeccd', hemi: ['#e4edff', '#7a6c5a', 1.2], windows: 0.4, windowColor: '#ffc06a', field: 'green' },
  occupied: { sky: ['#140f26', '#3e2f5c', '#7a6488'], fog: '#5d4d70', sun: 1.4, sunColor: '#ffc3ac', hemi: ['#a99fce', '#443a4c', 1.05], windows: 0.16, windowColor: '#c48cff', field: 'dead', void: true },
  // sin altas tormentas: la torre y su pilar de luz en medio de la Tormenta Eterna
  beacon: { sky: ['#120d1f', '#372a45', '#6d4a58'], fog: '#4a3b4e', sun: 1.7, sunColor: '#ffd2b8', hemi: ['#b6b4dc', '#4a4048', 1.2], windows: 0.55, windowColor: '#ffd08a', field: 'green', storm: true },
};

/* ---------- texturas ---------- */

/** Ocho ventanales de un nivel: arcos altísimos con dieciocho pisos de vidrios. Devuelve el color y el brillo. */
function wallMaps(THREE, look) {
  const r = rng('ur-ventanales');
  const W = 1024, H = 512, B = W / 8, rowH = (H - 52) / FLOORS;
  const panes = [];
  for (let b = 0; b < 8; b++) {
    for (let f = 1; f < FLOORS; f++) {
      const lit = r() < 0.5;
      // el arco se come las puntas de los pisos de arriba
      for (let c = 0; c < 4; c++) if (f > 1 || c === 1 || c === 2) panes.push([b * B + 32 + c * 16.6, 26 + f * rowH, lit && r() < look.windows * 1.6]);
    }
  }
  const map = canvasTexture(THREE, W, H, (g) => {
    g.fillStyle = '#efe6da';
    g.fillRect(0, 0, W, H);
    // vetas onduladas: la piedra de Urithiru está rayada, como la de las cuchillas de viento
    for (let k = 0; k < 26; k++) {
      const y0 = (k / 26) * H + r() * 12, th = 5 + r() * 13, ph = r() * TAU, wave = 1 + Math.floor(r() * 3);
      g.fillStyle = `${['rgba(150,88,60,', 'rgba(96,74,64,', 'rgba(255,250,240,', 'rgba(176,120,84,'][Math.floor(r() * 4)]}${0.14 + r() * 0.2})`;
      g.beginPath();
      for (let x = 0; x <= W; x += 16) g.lineTo(x, y0 + Math.sin((x / W) * TAU * wave + ph) * 7);
      for (let x = W; x >= 0; x -= 16) g.lineTo(x, y0 + th + Math.sin((x / W) * TAU * wave + ph + 0.4) * 7);
      g.fill();
    }
    for (let b = 0; b < 8; b++) {
      const x = b * B;
      const niche = (inset, color) => {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(x + 24 + inset, H - 22);
        g.lineTo(x + 24 + inset, 64);
        g.arc(x + B / 2, 64, B / 2 - 24 - inset, Math.PI, 0);
        g.lineTo(x + B - 24 - inset, H - 22);
        g.fill();
      };
      niche(-4, 'rgba(255,248,235,0.5)');
      niche(0, '#6b5a4e');
      niche(3, '#8d7a6a');
    }
    for (const [x, y] of panes) {
      g.fillStyle = look.void ? '#2a2233' : '#33383f';
      g.fillRect(x, y, 13, rowH - 7);
      g.fillStyle = 'rgba(190,215,235,0.28)';
      g.fillRect(x, y, 13, 4);
    }
    g.fillStyle = 'rgba(40,26,18,0.35)';
    g.fillRect(0, H - 8, W, 8);
  }, { repeat: [1, 1] });
  const emissive = look.windows
    ? canvasTexture(THREE, W, H, (g) => {
        g.fillStyle = '#000';
        g.fillRect(0, 0, W, H);
        g.fillStyle = look.windowColor;
        for (const [x, y, lit] of panes) if (lit) g.fillRect(x, y, 13, rowH - 7);
      }, { repeat: [1, 1] })
    : null;
  return { map, emissive };
}

/** Las terrazas vistas desde arriba (100 × 100 unidades): canteros en abanico, o tierra helada. */
function fieldTexture(THREE, kind) {
  const r = rng('ur-campos');
  const S = 1024, k = S / 100, green = kind === 'green';
  return canvasTexture(THREE, S, S, (g) => {
    g.fillStyle = green ? '#6f7a48' : '#97897a';
    g.fillRect(0, 0, S, S);
    const tones = green ? ['#7f9150', '#5f7a40', '#a79a55', '#8c9d5a', '#6c8347', '#b3a463'] : ['#a39787', '#8d8072', '#b4aca2', '#9a8d7f'];
    for (const [r0, r1, n] of [[19, 23, 46], [23, 27, 52], [27.4, 30.6, 60], [30.6, 34, 64]]) {
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * TAU, a1 = ((i + 0.9) / n) * TAU;
        g.fillStyle = tones[Math.floor(r() * tones.length)];
        g.beginPath();
        g.arc(S / 2, S / 2, r0 * k + 2, a0, a1);
        g.arc(S / 2, S / 2, r1 * k - 2, a1, a0, true);
        g.fill();
        g.strokeStyle = green ? 'rgba(50,60,25,0.3)' : 'rgba(240,244,250,0.35)';
        g.lineWidth = 1.2;
        for (let s = r0 + 0.5; s < r1 - 0.2; s += 0.55) {
          g.beginPath();
          g.arc(S / 2, S / 2, s * k, a0 + 0.01, a1 - 0.01);
          g.stroke();
        }
      }
    }
    if (!green) for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(244,248,252,${0.15 + r() * 0.5})`;
      g.fillRect(r() * S, r() * S, 2 + r() * 7, 2 + r() * 5);
    }
  });
}

/** Nubes: manchas blancas suaves, transparentes o sobre un color de fondo. */
function cloudTexture(THREE, seed, tint, base = null) {
  const n = makeNoise3(seed);
  return canvasTexture(THREE, 512, 512, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i += 4) {
        let v = 0, a = 0.5, f = 1 / 40;
        for (let o = 0; o < 5; o++) {
          v += a * n(x * f, y * f, 0.3);
          a *= 0.5;
          f *= 2.1;
        }
        const edge = 1 - smooth(0.36, 0.5, Math.hypot(x / w - 0.5, y / h - 0.5));
        const k = smooth(0.42, 0.7, v) * edge;
        for (let c = 0; c < 3; c++) img.data[i + c] = base ? lerp(base[c], tint[c], k) : tint[c];
        img.data[i + 3] = base ? 255 : k * 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
}

/** Grabado de la plataforma de una Puerta: anillos y una flor de diez pétalos. */
function glyphTexture(THREE, active) {
  return canvasTexture(THREE, 256, 256, (g, w) => {
    const p = (a, d) => [128 + Math.cos(a) * d, 128 + Math.sin(a) * d];
    g.fillStyle = '#b3a08a';
    g.fillRect(0, 0, w, w);
    g.strokeStyle = active ? '#d8f8ff' : '#80705f';
    g.lineWidth = 4;
    for (const rad of [118, 96, 60]) {
      g.beginPath();
      g.arc(128, 128, rad, 0, TAU);
      g.stroke();
    }
    g.lineWidth = 3;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      g.beginPath();
      g.moveTo(...p(a, 60));
      g.quadraticCurveTo(...p(a + 0.3, 108), ...p(a + 0.62, 60));
      g.stroke();
    }
  });
}

/* ---------- el terreno ---------- */

const inPlateau = (x, z) => {
  let inside = false;
  for (let i = 0, j = PLATEAU.length - 1; i < PLATEAU.length; j = i++) {
    const [ax, az] = PLATEAU[i], [bx, bz] = PLATEAU[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
};
/** El punto del borde de la meseta más cercano, y a qué distancia queda. */
function nearestEdge(x, z) {
  let best = [0, 0, Infinity];
  for (let i = 0; i < PLATEAU.length - 1; i++) {
    const [ax, az] = PLATEAU[i], [bx, bz] = PLATEAU[i + 1];
    const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
    const px = ax + (bx - ax) * t, pz = az + (bz - az) * t, d = Math.hypot(x - px, z - pz);
    if (d < best[2]) best = [px, pz, d];
  }
  return best;
}
/** Distancia a lo construido: la base de la torre, la meseta y las columnas. */
function builtDistance(x, z) {
  if (inPlateau(x, z)) return 0;
  let d = Math.min(Math.max(0, Math.hypot(x, z) - 41), nearestEdge(x, z)[2]);
  for (const g of GATES) d = Math.min(d, Math.max(0, Math.hypot(x - g.x, z - g.z) - GATE_R));
  return d;
}

/** Ruido con crestas, como filos de montaña. */
function ridged(n, x, z, scale) {
  let sum = 0, a = 0.5, f = 1 / scale, norm = 0;
  for (let o = 0; o < 5; o++) {
    const v = 1 - Math.abs(n(x * f + 7, 0.37 + o * 3.1, z * f + 7) * 2 - 1);
    sum += a * v * v;
    norm += a;
    a *= 0.52;
    f *= 2.07;
  }
  return sum / norm;
}

const DEEP = -84;
function heightAt(n, x, z) {
  const d = builtDistance(x, z), t = Math.abs(z);
  const R = ridged(n, x, z, 46), F = ridged(n, x + 300, z - 90, 150);
  // las montañas de Ur, a lo lejos, asoman de las nubes
  let h = DEEP + 26 * R + smooth(60, 300, d) * (40 + 190 * Math.pow(F, 1.3));
  // la montaña que abraza la torre: dos espaldas, al norte y al sur
  const crest = lerp(44, z < 0 ? 92 : 74, smooth(10, 30, t)) * (1 - smooth(36, 96, t)) * (0.62 + 0.62 * R) + (ridged(n, x + 50, z + 20, 19) - 0.45) * 34 * smooth(11, 26, t);
  const west = smooth(-30 + 22 * (R - 0.3), 8, x), east = 1 - smooth(18, 92, x);
  h = Math.max(h, DEEP + (crest - DEEP) * Math.pow(west, 0.7) * east);
  // la quebrada del lado este, que se abre hacia el Origen
  if (x > 4) {
    const gap = smooth(5.5, 17 + 12 * R, t - (x - 6) * 0.6);
    h = lerp(DEEP, h, Math.max(gap, 1 - smooth(2.5, 5, x)));
  }
  // riscos: la pendiente sube a escalones
  const s = h / 7, f = s - Math.floor(s);
  return h > DEEP + 20 ? lerp(h, (Math.floor(s) + smooth(0.3, 0.9, f)) * 7, 0.55) : h;
}

function terrain(THREE, look) {
  const n = makeNoise3('urithiru-montes');
  const N = LITE ? 170 : 250;
  const geo = new THREE.PlaneGeometry(2, 2, N, N).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  // la malla es fina cerca de la torre y gruesa a lo lejos
  const warp = (u) => (0.22 * u + 0.78 * u * u * u) * 440;
  for (let i = 0; i < pos.count; i++) {
    const x = warp(pos.getX(i)) - 8, z = warp(pos.getZ(i));
    pos.setXYZ(i, x, heightAt(n, x, z), z);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, rockMaterial(THREE, 'ur-monte', { dark: '#6f6a69', light: '#d3cdc6', tones: ROCK, bands: 0.22, layer: 60, snow: look.field === 'dead' ? -44 : -26, relief: 0.42 }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/* ---------- la escena ---------- */

export function build(THREE, { look: lookName = 'abandoned', links = [] } = {}) {
  const look = LOOKS[lookName];
  const beacon = lookName === 'beacon', lived = lookName === 'inhabited' || beacon;
  const root = new THREE.Group();
  const r = rng('urithiru-3d');
  const { Pieza } = toolkit(THREE);
  const piece = (fn) => {
    const p = new Pieza();
    fn(p);
    return p;
  };
  // lo que no brilla usa un material más liviano de dibujar
  const std = ({ roughness = 1, metalness = 0, ...o }) => (metalness || roughness < 0.5 ? new THREE.MeshStandardMaterial({ roughness, metalness, ...o }) : new THREE.MeshLambertMaterial(o));
  const glow = look.void ? '#a45cff' : '#7fdcff';
  const powered = look.windows > 0;
  const mats = {
    piedra: std({ map: scaled(blocks(THREE, '#c9ae94', 'ur-piedra'), 3.4) }),
    claro: std({ map: scaled(blocks(THREE, '#e0cfb8', 'ur-claro', { rows: 3, cols: 2, vary: 0.04, gap: 2, size: 256 }), 4) }),
    bronce: std({ color: '#a8824f', roughness: 0.45, metalness: 0.35 }),
    cupula: std({ color: '#6f8f86' }),
    losa: std({ map: scaled(flagstones(THREE, '#cbb79d', 'ur-losa', 8), 9) }),
    vetas: std({ map: scaled(strata(THREE, 'ur-vetas', ROCK), 34), roughness: 0.95 }),
    columna: rockMaterial(THREE, 'ur-roca', { dark: '#8a7462', light: '#e0c9ae', tones: ROCK.map((c) => c.map((v) => v * 1.12)), bands: 0.8, layer: 30, relief: 0.35 }),
    vidrio: std({ color: '#3b4048', roughness: 0.3 }),
    madera: std({ color: '#6d4c33' }),
    cristal: std({ color: look.void ? '#8a63b8' : '#a9dcea', roughness: 0.12, metalness: 0.25, emissive: powered ? glow : '#1c3442', emissiveIntensity: 0.5 }),
    gema: std({ color: '#dff6ff', emissive: powered ? glow : '#30424c', emissiveIntensity: powered ? 1.6 : 0.4 }),
    campo: std({ map: fieldTexture(THREE, look.field), roughness: 1 }),
    hoja: std({ color: lived ? '#76904c' : '#8b8674', roughness: 0.95 }),
    toldo: std({ color: '#ffffff', roughness: 0.95, side: THREE.DoubleSide }),
  };

  /* luz de la tarde, desde el sudoeste */
  root.add(new THREE.HemisphereLight(...look.hemi));
  const sun = new THREE.DirectionalLight(look.sunColor, look.sun);
  sun.position.set(-120, 105, 80);
  sun.target.position.set(-28, 18, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(LITE ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -82, right: 82, top: 72, bottom: -72, near: 10, far: 330 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.25;
  root.add(sun, sun.target);

  root.add(skyDome(THREE, look.sky, look.fog), terrain(THREE, look));

  /* ayudas para superficies planas y para lo que sigue el arco de la torre */
  const flat = (pts, y, mat, uvScale = 0) => {
    const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2);
    const { uv, position: p } = geo.attributes;
    for (let i = 0; i < p.count; i++) uvScale ? uv.setXY(i, 0.5 + p.getX(i) / uvScale, 0.5 - p.getZ(i) / uvScale) : uv.setXY(i, p.getX(i), -p.getZ(i));
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.receiveShadow = true;
    root.add(m);
  };
  /** Una banda que sigue el arco entre dos radios y dos alturas. */
  const band = (r0, y0, r1, y1, n = 72) => {
    const A = arc(r0, n), B = arc(r1, n), pos = [], uv = [];
    for (let i = 0; i < n; i++) {
      for (const [P, y, v, k] of [[A, y0, 0, 0], [A, y0, 0, 1], [B, y1, 1, 0], [B, y1, 1, 0], [A, y0, 0, 1], [B, y1, 1, 1]]) {
        const [x, z, a] = P[i + k];
        pos.push(x, y, z);
        uv.push((a * r0) / (BAY * 8), v);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    return geo;
  };

  /* los diez niveles */
  const { map, emissive } = wallMaps(THREE, look);
  const stone = new Pieza();
  const pillars = [];
  TIERS.forEach((rad, i) => {
    const y0 = i * TIER_H, y1 = y0 + TIER_H, out = i < 2 ? 0.9 : 0.6;
    const wall = new THREE.Mesh(band(rad, y0, rad, y1, 96), std({ map, color: TINTS[i], emissive: emissive ? '#ffffff' : '#000000', emissiveMap: emissive, emissiveIntensity: emissive ? 1.3 : 0 }));
    wall.castShadow = wall.receiveShadow = wall.userData.occludes = true;
    root.add(wall);
    // zócalo, cornisa y pretil
    for (const b of [[rad + 0.35, y0, rad + 0.35, y0 + 0.5], [rad + 0.35, y0 + 0.5, rad, y0 + 0.6], [rad, y1 - 1, rad + out, y1 - 0.5], [rad + out, y1 - 0.5, rad + out, y1 + 0.35], [rad + out, y1 + 0.35, rad + out - 0.35, y1 + 0.36], [rad + out - 0.35, y1 + 0.36, rad + out - 0.35, y1]]) stone.add('claro', band(...b));
    flat(arc(rad + out - 0.2, 72), y1 + 0.02, i < 2 ? mats.campo : mats.losa, i < 2 ? 100 : 0);
    // pilares entre ventanal y ventanal
    const end = Math.floor((arc(rad, 1)[1][2] * rad) / BAY);
    for (let k = -end; k <= end; k++) {
      const a = (k * BAY) / rad;
      pillars.push({ x: -Math.cos(a) * rad, y: y0, z: Math.sin(a) * rad, ry: facing(a) });
    }
  });
  root.add(piece((p) => {
    p.box('claro', 0.5, TIER_H - 0.7, 0.5, 0, 0, 0.05);
    p.box('claro', 0.72, 0.5, 0.75, 0, 0, 0.08);
    p.box('claro', 0.72, 0.4, 0.8, 0, TIER_H - 1.5, 0.1);
  }).instances(mats, pillars));

  /* torreones que marcan las nervaduras de la torre */
  const turrets = [];
  for (let i = 2; i < 9; i++) {
    for (const a of i < 6 ? [-1.15, -0.58, 0, 0.58, 1.15] : [-0.95, 0, 0.95]) {
      turrets.push({ x: -Math.cos(a) * TIERS[i], y: i * TIER_H, z: Math.sin(a) * TIERS[i], ry: facing(a), s: [1.05 - i * 0.045, 1, 1.05 - i * 0.045] });
    }
  }
  root.add(piece((p) => {
    p.prism('piedra', ngon(1, 10), 0, TIER_H + 0.4, 0, 0.1);
    p.loft('claro', ngon(1, 10), TIER_H + 0.4, ngon(1.3, 10), TIER_H + 0.8, 0, 0.1);
    p.prism('claro', ngon(1.3, 10), TIER_H + 0.8, 0.3, 0, 0.1);
    p.dome('cupula', 0.95, TIER_H + 1.1, 0.8, 0, 0.1, { ribs: 0 });
    for (const y of [1.2, 3.6, 6]) p.arch(0, y, 1, 0, 0.45, 1.4, { border: 0.1, mullion: false });
  }).instances(mats, turrets));

  /* la corona: una sala de columnas con una cúpula baja */
  const top = TIERS.length * TIER_H, crown = TIERS.at(-1);
  stone.prism('claro', ngon(crown * 0.66, 24), top, 0.5, -1);
  stone.prism('piedra', ngon(crown * 0.4, 20), top + 0.5, 2.6, -1);
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * TAU;
    stone.column(-1 + Math.cos(a) * crown * 0.57, top + 0.5, Math.sin(a) * crown * 0.57, 2.6, 0.2);
  }
  stone.prism('claro', ngon(crown * 0.66, 24), top + 3.1, 0.5, -1);
  stone.dome('cupula', crown * 0.55, top + 3.6, 0.45, -1, 0, { ribs: 12 });

  /* la pared este: lisa, de una sola caída, con el ventanal del atrio */
  TIERS.forEach((rad, i) => stone.box('piedra', 0.4, TIER_H, Math.sqrt(rad ** 2 - EAST ** 2) * 2 + 0.4, EAST, i * TIER_H, 0));
  stone.box('piedra', 5, 64, 26, EAST - 2.3, -64, 0);
  const glassH = TIER_H * 7.6;
  stone.arch(EAST + 0.2, -14, 0, Math.PI / 2, 9, glassH + 14, { fill: 'cristal', border: 0.8, mullion: false });
  for (let k = -3; k <= 3; k++) stone.box('bronce', 0.25, glassH + 13 - k * k * 0.42, 0.16, EAST + 0.4, -14, k * 1.15);
  for (let y = -10; y < glassH - 4; y += 4) stone.box('bronce', 0.25, 0.16, 8.8, EAST + 0.4, y, 0);

  /* la base: pilares enormes, unidos por arcos entre sí y con la torre */
  const PH = TIER_H * 2 + 1.4;
  const outer = PIERS.angles.map((a) => [-Math.cos(a) * PIERS.r, Math.sin(a) * PIERS.r]);
  root.add(piece((p) => {
    p.loft('piedra', [[1.9, 2.2], [-1.9, 2.2], [-1.9, -1.8], [1.9, -1.8]], 0, [[1.45, 1.5], [-1.45, 1.5], [-1.45, -1.5], [1.45, -1.5]], PH - 2.4, 0, 0, { cap: false });
    p.box('claro', 4.4, 1, 4.6, 0, 0, 0.2);
    p.box('claro', 3.7, 0.6, 3.9, 0, PH * 0.48, 0.1);
    p.box('claro', 3.7, 2.4, 3.7, 0, PH - 2.4);
    p.box('claro', 4.3, 0.6, 4.3, 0, PH);
    for (const [y, z] of [[2, 2.12], [5, 2], [10.2, 1.76], [12.4, 1.66]]) p.arch(0, y, z, 0, 0.8, 1.9, { border: 0.14, mullion: false });
    p.box('bronce', 0.9, 0.35, 0.9, 0, PH + 0.6);
    p.lathe('gema', [[0.02, 0], [0.45, 0.6], [0.02, 1.3]], 0, PH + 0.9, 0, 6);
  }).instances(mats, outer.map(([x, z], i) => ({ x, z, ry: facing(PIERS.angles[i]) }))));
  /** Un puente recto a lo largo de x, con un arco rebajado debajo. */
  const span = (len, wide, drop) => piece((p) => {
    const s = new THREE.Shape(), hw = len / 2;
    s.moveTo(-hw, 0);
    s.lineTo(-hw, -drop);
    for (let k = 14; k >= 0; k--) {
      const a = (k / 14) * Math.PI;
      s.lineTo(Math.cos(a) * hw * 0.98, -drop + Math.sin(a) * (drop - 1));
    }
    s.lineTo(hw, -drop);
    s.lineTo(hw, 0);
    p.add('piedra', new THREE.ExtrudeGeometry(s, { depth: wide, bevelEnabled: false }).translate(0, 0, -wide / 2));
    for (const k of [-1, 1]) p.box('claro', len, 0.8, 0.3, 0, -0.1, k * (wide / 2));
  });
  const chord = 2 * PIERS.r * Math.sin((PIERS.angles[1] - PIERS.angles[0]) / 2), reach = PIERS.r - TIERS[1];
  root.add(
    span(chord - 2.6, 2.2, 5.5).instances(mats, outer.slice(1).map(([x2, z2], i) => {
      const [x, z] = outer[i];
      return { x: (x + x2) / 2, y: PH - 0.3, z: (z + z2) / 2, ry: -Math.atan2(z2 - z, x2 - x) };
    })),
    span(reach - 0.6, 1.8, 7.5).instances(mats, PIERS.angles.map((a) => {
      const m = TIERS[1] + reach / 2 - 0.4;
      return { x: -Math.cos(a) * m, y: PH - 0.3, z: Math.sin(a) * m, ry: -Math.atan2(Math.sin(a), -Math.cos(a)) };
    })),
  );

  /* el portal, en el medio del lado oeste */
  root.add(piece((p) => {
    p.box('piedra', 7.4, 9.6, 3.4);
    p.box('claro', 8.2, 0.8, 4.2, 0, 9.6);
    p.arch(0, 0.9, 1.72, 0, 3.4, 7, { fill: 'madera', border: 0.5 });
    p.box('claro', 7.4, 1.1, 1.4, 0, 8.5, 2.3);
    for (const s of [-1, 1]) {
      p.column(s * 2.9, 0.9, 2.5, 7.6, 0.45);
      p.prism('piedra', ngon(1.3, 8), 0, 11, s * 4.2, 0.4);
      p.dome('cupula', 1.35, 11, 0.9, s * 4.2, 0.4, { ribs: 0 });
    }
    p.dome('cupula', 2.4, 10.4, 0.75);
    p.stairs(6.4, 0.9, 3.4, 5, 0, 0, 1.7);
  }).instances(mats, [{ x: -TIERS[0] - 0.9, z: 0, ry: -Math.PI / 2 }]));

  /* casas y árboles en las terrazas */
  const huts = [], trees = [];
  for (const [i, n] of [[1, 26], [2, 18], [3, 12], [4, 10]]) {
    for (let k = 0; k < n; k++) {
      const a = -1.55 + ((k + 0.2 + r() * 0.6) / n) * 3.1, d = i === 1 ? TIERS[2] + 1.6 + r() * 1.2 : TIERS[i] - 0.5;
      huts.push({ x: -Math.cos(a) * d, y: (i + 1) * TIER_H, z: Math.sin(a) * d, ry: facing(a), s: (i === 1 ? 1.1 : 0.6) * (0.8 + r() * 0.5) });
    }
  }
  for (let k = 0; k < (lived ? 210 : 60); k++) {
    const low = r() < 0.55, a = (r() - 0.5) * 3, d = low ? 28.4 + r() * 5 : 22.6 + r() * 3.8;
    trees.push({ x: -Math.cos(a) * d, y: low ? TIER_H : TIER_H * 2, z: Math.sin(a) * d, ry: r() * 6, s: 0.5 + r() * 0.7 });
  }
  root.add(
    piece((p) => {
      p.box('piedra', 1.5, 1, 1.2);
      p.along('cupula', [[0.72, 1], [0.5, 1.4], [0, 1.6], [-0.5, 1.4], [-0.72, 1]], -0.8, 0.8);
      p.arch(0, 0, 0.6, 0, 0.4, 0.75, { fill: 'madera', border: 0.08, mullion: false });
    }).instances(mats, huts),
    piece((p) => p.add('hoja', new THREE.IcosahedronGeometry(0.6, 1).scale(1, 0.85, 1).translate(0, 0.4, 0))).instances(mats, trees),
  );

  /* la roca que sostiene todo: la base, la meseta y las diez columnas */
  const cliff = new Pieza();
  const rough = makeNoise3('ur-pilares');
  /** Paredes de roca que bajan desde `y` siguiendo una planta y se ensanchan apenas. */
  const cliffs = (pts, y, bottom, grow, cx, cz, seed) => {
    if (pts.reduce((s, [x, z], i) => s + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * z, 0) < 0) pts = [...pts].reverse();
    const steps = 9;
    const ring = (h) => pts.map(([x, z]) => {
      const a = Math.atan2(z - cz, x - cx), out = grow * h + (h > 0 ? (rough(Math.cos(a) * 2.4 + seed + 9, h * 5, Math.sin(a) * 2.4 + 9) - 0.5) * 2.2 : 0);
      return [x + Math.cos(a) * out, z + Math.sin(a) * out];
    });
    for (let k = 0; k < steps; k++) cliff.loft('columna', ring((k + 1) / steps), lerp(y, bottom, (k + 1) / steps), ring(k / steps), lerp(y, bottom, k / steps), 0, 0, { cap: false });
  };
  const shelf = arc(42.5, 60, 2);
  const mesa = PLATEAU.flatMap(([x, z], i) => {
    const [x2, z2] = PLATEAU[(i + 1) % PLATEAU.length], n = Math.max(1, Math.round(Math.hypot(x2 - x, z2 - z) / 2.2));
    return Array.from({ length: n }, (_, k) => [x + ((x2 - x) * k) / n, z + ((z2 - z) * k) / n]);
  });
  cliffs(shelf, 0, -50, 3, 0, 0, 3);
  cliffs(mesa, 0.02, -50, 2, -55, 0, 11);
  // la meseta conserva las vetas de la roca, pulidas por las tormentas
  const ground = mats.vetas.clone();
  ground.map = mats.vetas.map.clone();
  ground.map.repeat.set(1 / 46, 1 / 30);
    flat(shelf, 0, mats.losa);
  flat(mesa, 0.05, ground);
  flat([[-31, -2.4], [-81, -2.4], [-81, 2.4], [-31, 2.4]], 0.08, mats.losa); // la avenida central

  /* las diez Puertas Juramentadas */
  const active = new Set(links.map((l) => l.i));
  root.add(piece((p) => {
    p.prism('claro', ngon(GATE_R + 0.1, 40), 0, 1.1, 0, 0, { cap: false });
    p.rim('claro', ngon(GATE_R + 0.3, 40), ngon(GATE_R - 0.35, 40), 1, 0.3);
    // el edificio de control, en el centro
    p.prism('claro', ngon(1.75, 16), 1.05, 0.35);
    p.prism('piedra', ngon(1.35, 16), 1.4, 1.7);
    p.prism('claro', ngon(1.65, 16), 3.1, 0.3);
    p.dome('cupula', 1.4, 3.4, 0.7, 0, 0, { ribs: 10 });
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU, b = a + TAU / 20;
      p.box('claro', 0.24, 1.7, 0.24, Math.cos(a) * 1.42, 1.4, Math.sin(a) * 1.42);
      p.lathe('gema', [[0.02, 0], [0.16, 0.25], [0.02, 0.55]], Math.cos(b) * GATE_R, 1.3, Math.sin(b) * GATE_R, 5);
    }
  }).instances(mats, GATES.map(({ x, z }) => ({ x, z }))));
  const discs = [false, true].map((on) => std({ map: glyphTexture(THREE, on), emissive: on ? '#5fd6ff' : '#000000', emissiveIntensity: on ? 0.22 : 0 }));
  const halos = [];
  GATES.forEach(({ x, z }, i) => {
    cliffs(ngon(GATE_R - 0.1, 22).map(([px, pz]) => [px + x, pz + z]), 0.3, -52, 0.6, x, z, i * 5);
    const on = active.has(i);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(GATE_R, 40).rotateX(-Math.PI / 2), discs[on ? 1 : 0]);
    disc.position.set(x, 1.08, z);
    disc.receiveShadow = true;
    root.add(disc);
    if (on) {
      const halo = new THREE.Mesh(new THREE.CylinderGeometry(GATE_R + 0.2, GATE_R + 0.2, 2.6, 48, 1, true), new THREE.MeshBasicMaterial({ color: '#bff2ff', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
      halo.position.set(x, 2.5, z);
      root.add(halo);
      halos.push(halo);
    }
    // el puente que la une con la meseta
    const [ex, ez, d] = nearestEdge(x, z), dir = Math.atan2(ez - z, ex - x), L = d - GATE_R + 3, m = GATE_R - 0.4 + L / 2;
    cliff.use(piece((p) => {
      p.along('claro', [[-1.3, 1.1], [1.3, 1.1], [1.3, 0.05], [-1.3, 0.05]], -L / 2, L / 2);
      for (const s of [-1, 1]) p.box('piedra', L, 1.5, 0.3, 0, 0.1, s * 1.35);
    }), x + Math.cos(dir) * m, 0, z + Math.sin(dir) * m, -dir);
  });
  root.add(cliff.group(mats, { occludes: false }), stone.group(mats, { occludes: false }));

  /* lámparas a lo largo de la avenida; el campamento, cuando está habitada */
  const lamps = [];
  for (let x = -42; x > -80; x -= 6.5) for (const s of [-1, 1]) lamps.push({ x, z: s * 3.1 });
  root.add(piece((p) => {
    p.box('bronce', 0.5, 0.3, 0.5);
    p.box('bronce', 0.16, 2.2, 0.16);
    p.lathe('gema', [[0.02, 2.1], [0.34, 2.6], [0.02, 3.2]], 0, 0, 0, 6);
  }).instances(mats, lamps));
  if (lived) {
    const cols = ['#d8c8a4', '#4f6f9a', '#c5b48e', '#a94f3c', '#cdbd98'].map((s) => new THREE.Color(s));
    const tents = Array.from({ length: 90 }, () => ({
      x: -44 - r() * 30, y: 0.05, z: (r() < 0.5 ? -1 : 1) * (4.6 + r() * 7.6), ry: Math.floor(r() * 4) * (Math.PI / 2) + r() * 0.2, s: 0.8 + r() * 0.5, tint: cols[Math.floor(r() * cols.length)],
    }));
    root.add(piece((p) => p.along('toldo', [[0.75, 0], [0, 1.1], [-0.75, 0]], -0.8, 0.8)).instances(mats, tents));
  }

  /* el mar de nubes, abajo y a lo lejos */
  const tint = look.void ? [150, 130, 175] : look.storm ? [118, 98, 128] : [246, 248, 251];
  const base = look.void ? [111, 95, 134] : look.storm ? [74, 60, 82] : [221, 228, 236];
  const cloudMat = (o) => new THREE.MeshBasicMaterial(o);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(2300, 48).rotateX(-Math.PI / 2), cloudMat({ color: `rgb(${base})` }));
  floor.position.y = -52;
  root.add(floor);
  const clouds = [
    [-44, 900, cloudMat({ map: cloudTexture(THREE, 'ur-nubes-a', tint, base) })],
    [-31, 420, cloudMat({ map: cloudTexture(THREE, 'ur-nubes-b', tint), transparent: true, opacity: 0.75, depthWrite: false })],
  ].map(([y, size, mat]) => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(size / 2, 64).rotateX(-Math.PI / 2), mat);
    mesh.position.y = y;
    root.add(mesh);
    return mesh;
  });

  let voidLight = null;
  if (look.void) {
    voidLight = new THREE.PointLight('#a05cff', 700, 90, 1.6);
    voidLight.position.set(-30, 26, 14);
    root.add(voidLight);
  }

  /* el pilar de luz alrededor de la torre: más fuerte abajo, y se desvanece hacia los bordes y hacia arriba */
  const beams = [];
  if (beacon) {
    for (const [rad, tall, power] of [[TIERS[0] + 3, top * 2.4, 0.34], [TIERS[0] + 12, top * 2, 0.2]]) {
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(rad, rad, tall, 72, 1, true).translate(0, tall / 2, 0),
        new THREE.ShaderMaterial({
          uniforms: { power: { value: power }, tint: { value: new THREE.Color('#9fdcff') } },
          vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vUp; void main(){ vUp = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
          fragmentShader: 'uniform float power; uniform vec3 tint; varying vec3 vN; varying vec3 vV; varying float vUp; void main(){ vec3 n = normalize(vN); vec3 v = normalize(vV); float f = abs(dot(n, v)) / max(0.2, length(v.xz)); float up = pow(1.0 - vUp, 1.4); gl_FragColor = vec4(tint, power * pow(min(f, 1.0), 1.6) * (0.12 * (1.0 - vUp) + up)); }',
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        }),
      );
      root.add(beam);
      beams.push([beam, power]);
    }
    const light = new THREE.PointLight('#a9e2ff', 900, 110, 1.6);
    light.position.set(-TIERS[0] - 6, 24, 16);
    root.add(light);
  }

  const labels = [
    { at: [-1, top + 11, 0], text: 'Urithiru', sub: look.void ? 'Ocupada por los Fusionados' : beacon ? 'Refugio de los Radiantes, dentro de un pilar de luz' : lived ? 'Sede de los Caballeros Radiantes' : 'Abandonada desde hace milenios', kind: 'title' },
    { at: [-15, TIER_H * 6.5, 9], text: 'Diez niveles', sub: '18 pisos cada uno', kind: 'small' },
    { at: [EAST + 2, TIER_H * 5, 0], text: 'Pared este', sub: 'lisa, con el ventanal del atrio', kind: 'small' },
    { at: [-20, TIER_H * 2 + 2, 20], text: 'Terrazas de cultivo', sub: lived ? 'vuelven a sembrarse' : 'heladas y vacías', kind: 'note' },
    { at: [-38, 3, 0], text: 'Entrada', kind: 'small' },
    { at: [-60, 1.5, 0], text: 'Meseta de las Puertas Juramentadas', sub: beacon ? 'dejaron de funcionar' : active.size ? 'algunas vuelven a abrirse' : 'diez columnas de roca sobre el abismo', kind: 'major' },
    { at: [-30, -34, 78], text: 'Mar de nubes', sub: beacon ? 'debajo sopla la Tormenta Eterna' : 'las tormentas pasan por debajo', kind: 'note' },
    ...GATES.flatMap(({ name, x, z }, i) => {
      const link = links.find((l) => l.i === i);
      if (link) return [{ at: [x, 6.4, z], text: link.label, place: link.place, tip: `La Puerta Juramentada lleva a ${link.label}.` }];
      return links.length ? [{ at: [x, 5.4, z], text: name, kind: 'note' }] : [];
    }),
  ];

  let t = 0;
  return {
    root,
    target: new THREE.Vector3(-30, 33, 0),
    radius: 70,
    view: [-1, 0.52, 0.86],
    fog: new THREE.Fog(look.fog, 190, 640),
    exposure: look.void ? 1.1 : 0.95,
    toneMapping: THREE.NeutralToneMapping,
    stillShadows: true,
    labels,
    update(dt) {
      t += dt;
      clouds[0].rotation.y += dt * 0.004;
      clouds[1].rotation.y -= dt * 0.006;
      halos.forEach((h, i) => (h.material.opacity = 0.26 + Math.sin(t * 1.6 + i) * 0.1));
      beams.forEach(([b, power], i) => (b.material.uniforms.power.value = power * (1 + Math.sin(t * 0.7 + i * 2) * 0.12)));
      if (powered) mats.cristal.emissiveIntensity = 0.55 + Math.sin(t * 0.9) * 0.12;
      if (voidLight) voidLight.intensity = 600 + Math.sin(t * 1.3) * 180;
    },
  };
}
