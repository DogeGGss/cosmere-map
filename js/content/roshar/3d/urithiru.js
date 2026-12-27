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
import { toolkit, ngon, blocks, flagstones, strata, scaled, earth } from '../../../art/piezas3d.js';
import { towerRock } from './urithiru-roca.js';
import { snowfall, spindrift, halos as gemHalos, frost } from './urithiru-nieve.js';
import { kitMaterial, people, tentPiece, hearth, stores, Kit } from './llanuras-avios.js';
import { TIERS, TIER_H, EAST, PIERS, GATES, GATE_R, PLATEAU, arc } from '../urithiru-plano.js';

const FLOORS = 18;
const BAY = 2.6; // ancho de cada ventanal con su pilar
const SPRING = 5.7; // altura a la que arranca el arco de cada ventanal
const TAU = Math.PI * 2;
/** Las vetas de la roca de la meseta y las columnas. */
const ROCK = [[122, 96, 80], [158, 128, 106], [142, 110, 90], [186, 160, 136], [110, 86, 74], [170, 140, 116], [150, 118, 96], [200, 178, 156]];
/** Las de la pared este, casi del mismo tono: es una sola piedra pulida. */
const EASTERN = [[178, 152, 128], [190, 164, 139], [182, 155, 130], [198, 173, 148], [171, 145, 122], [187, 160, 135], [179, 153, 129], [203, 179, 154]];
/** Tono de la piedra de cada nivel. */
const TINTS = ['#c7ac93', '#d6c4ae', '#c4a48b', '#dccab4', '#c9ab92', '#d8c6b1', '#c2a188', '#dbc9b4', '#cbb098', '#dccdb9'];

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
/** Hacia dónde mira una pieza apoyada en la torre, a un ángulo dado desde el oeste. */
const facing = (a) => Math.atan2(-Math.cos(a), Math.sin(a));

/** Hacia dónde sopla: del oeste, y por eso la nieve pasa por delante de la torre y no de frente. */
const WIND = [4.2, -3.4, 1.5];
/**
 * Momentos: abandonada (frío y nublado), habitada (día claro) u ocupada (crepúsculo violeta).
 * `snow`: cuántos copos caen y cuánta nieve se junta en la piedra. Las montañas
 * de Ur están nevadas siempre; lo que cambia es la torre: abandonada, nadie
 * barre; ocupada, tampoco; con el Hermano despierto, su luz no la deja caer.
 */
const LOOKS = {
  abandoned: { sky: ['#3d5878', '#8a9fb6', '#c3ccd6'], fog: '#bcc6d1', sun: 2.2, sunColor: '#fff3e2', hemi: ['#d3e2f8', '#655f5c', 1.1], windows: 0, field: 'dead', air: [120, 560], snow: { count: 12000, color: '#ffffff', stone: 0.82, line: -30 } },
  inhabited: { sky: ['#1f4a82', '#6f9cc9', '#cfdcea'], fog: '#c6d4e3', sun: 2.8, sunColor: '#ffe9ca', hemi: ['#d6e4ff', '#7a6c5e', 1.3], snow: { count: 7500, color: '#ffffff', stone: 0.62, line: 5 }, halo: 0.3, windows: 0.2, windowColor: '#ffc987', lamp: 0.75, field: 'green' },
  occupied: { sky: ['#140f26', '#3e2f5c', '#7a6488'], fog: '#5d4d70', sun: 1.4, sunColor: '#ffc3ac', hemi: ['#a99fce', '#443a4c', 0.95], air: [120, 560], snow: { count: 8000, color: '#d9cdf0', stone: 0.66, line: -30 }, halo: 0.6, windows: 0.16, windowColor: '#c48cff', field: 'dead', void: true },
  // sin altas tormentas: la torre y su pilar de luz en medio de la Tormenta Eterna
  beacon: { sky: ['#120d1f', '#372a45', '#6d4a58'], fog: '#4a3b4e', sun: 1.7, sunColor: '#ffd2b8', hemi: ['#b6b4dc', '#4a4048', 1.1], air: [130, 580], snow: { count: 8000, color: '#dfe6f6', stone: 0, line: 2, speed: 2.1, dry: TIERS[0] + 13 }, halo: 0.45, windows: 0.55, windowColor: '#ffd08a', field: 'green', storm: true },
};

/* ---------- texturas ---------- */

/** Ocho ventanales de un nivel: arcos altísimos con dieciocho pisos de vidrios. Devuelve el color y el brillo. */
function wallMaps(THREE, look) {
  const r = rng('ur-ventanales');
  const W = 1024, H = 512, B = W / 8, rowH = (H - 52) / FLOORS, ARCH = H * (1 - SPRING / TIER_H);
  const panes = [];
  for (let b = 0; b < 8; b++) {
    for (let f = 1; f < FLOORS; f++) {
      const lit = r() < 0.5, y = 26 + f * rowH;
      // el arco se come las puntas de los pisos de arriba
      for (let c = 0; c < 4; c++) if (y > (c === 1 || c === 2 ? ARCH - 26 : ARCH - 6)) panes.push([b * B + 32 + c * 16.6, y, lit && r() < look.windows * 1.6, r()]);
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
        g.lineTo(x + 24 + inset, ARCH);
        g.arc(x + B / 2, ARCH, B / 2 - 24 - inset, Math.PI, 0);
        g.lineTo(x + B - 24 - inset, H - 22);
        g.fill();
      };
      niche(-4, 'rgba(255,248,235,0.5)');
      niche(0, '#7d6a5b');
      niche(3, '#a08c79');
      // cada tres pisos, una losa de piedra cruza el ventanal
      g.fillStyle = 'rgba(226,210,188,0.75)';
      for (let f = 3; f < FLOORS; f += 3) if (26 + f * rowH > ARCH) g.fillRect(x + 27, 26 + f * rowH - 7, B - 54, 6);
    }
    for (const [x, y, , k] of panes) {
      // los vidrios devuelven el cielo: más claros arriba, y ninguno igual a otro
      const up = 1 - y / H, v = 0.8 + k * 0.4;
      g.fillStyle = `rgb(${(look.void ? [52, 42, 66] : [78, 116, 158]).map((c, i) => Math.round((c + up * [26, 36, 48][i]) * v)).join(',')})`;
      g.fillRect(x, y, 13, rowH - 7);
      g.fillStyle = 'rgba(210,228,242,0.3)';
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
  const S = LITE ? 1024 : 2048, k = S / 100, green = kind === 'green';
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
        g.lineWidth = 0.12 * k;
        for (let s = r0 + 0.5; s < r1 - 0.2; s += 0.55) {
          g.beginPath();
          g.arc(S / 2, S / 2, s * k, a0 + 0.01, a1 - 0.01);
          g.stroke();
        }
      }
    }
    if (!green) for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(244,248,252,${0.15 + r() * 0.5})`;
      g.fillRect(r() * S, r() * S, (0.2 + r() * 0.7) * k, (0.2 + r() * 0.5) * k);
    }
  });
}

/** Jirones de nube: manchas blancas suaves y transparentes. */
function wispTexture(THREE, seed, tint) {
  const n = makeNoise3(seed);
  return canvasTexture(THREE, 512, 512, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i += 4) {
        const v = puffs(n, x / 40, y / 40, 0.3), edge = 1 - smooth(0.36, 0.5, Math.hypot(x / w - 0.5, y / h - 0.5));
        img.data.set([...tint, smooth(0.42, 0.7, v) * edge * 255], i);
      }
    }
    g.putImageData(img, 0, 0);
  });
}
const puffs = (n, x, y, z, octaves = 5) => {
  let v = 0;
  for (let o = 0, a = 0.5, f = 1; o < octaves; o++, a *= 0.5, f *= 2.1) v += a * n(x * f, y * f, z);
  return v;
};
/** El mar de nubes: lomas de verdad, con el sol de un lado y la sombra del otro. */
function cloudSea(THREE, tint, base) {
  const n = makeNoise3('ur-mar'), N = LITE ? 90 : 150;
  const geo = new THREE.PlaneGeometry(2, 2, N, N).rotateX(-Math.PI / 2), pos = geo.attributes.position, color = new Float32Array(pos.count * 3);
  const swell = (x, z) => Math.pow(puffs(n, x / 74, z / 74, 0.7, 4), 1.5) * 26;
  const c = new THREE.Color(), lo = new THREE.Color(`rgb(${base})`), hi = new THREE.Color(`rgb(${tint})`);
  for (let i = 0; i < pos.count; i++) {
    // un disco fino en el medio y grueso a lo lejos
    let u = pos.getX(i), v = pos.getZ(i);
    const q = Math.max(Math.abs(u), Math.abs(v)), d = Math.hypot(u, v) || 1, s = ((0.35 * q + 0.65 * q * q * q) * 900) / d;
    u *= s;
    v *= s;
    const h = swell(u, v), lit = (swell(u - 5, v + 3.4) - h) * -0.16; // la luz viene del sudoeste
    pos.setXYZ(i, u, h - 10, v);
    c.copy(lo).lerp(hi, Math.min(1, Math.max(0, 0.18 + h * 0.055 + lit))).toArray(color, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true }));
}

/** El ventanal del atrio: vidrios de tonos apenas distintos, con reflejos que lo cruzan. */
function paneTexture(THREE) {
  const r = rng('ur-atrio');
  return canvasTexture(THREE, 512, 512, (g, w) => {
    const cw = (1.15 / 16) * w, ch = w / 4;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 14; i++) {
      const v = 96 + r() * 110;
      g.fillStyle = `rgb(${Math.round(v * 0.86)},${Math.round(v)},${Math.round(v * 1.06)})`;
      g.fillRect(i * cw, j * ch, cw + 1, ch + 1);
      const shine = g.createLinearGradient(i * cw, j * ch, (i + 1) * cw, (j + 1) * ch);
      shine.addColorStop(0, 'rgba(255,255,255,0.4)');
      shine.addColorStop(0.45, 'rgba(255,255,255,0.05)');
      shine.addColorStop(1, 'rgba(0,20,40,0.35)');
      g.fillStyle = shine;
      g.fillRect(i * cw, j * ch, cw + 1, ch + 1);
    }
  });
}

/** Grabado de la plataforma de una Puerta: anillos y una flor de diez pétalos. */
function glyphTexture(THREE, active) {
  return canvasTexture(THREE, 512, 512, (g) => {
    const w = 256;
    g.scale(2, 2);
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
function ridged(n, x, z, scale, octaves = 5) {
  let sum = 0, a = 0.5, f = 1 / scale, norm = 0;
  for (let o = 0; o < octaves; o++) {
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
  const R = ridged(n, x, z, 46, 4), F = ridged(n, x + 300, z - 90, 150);
  // las montañas de Ur, a lo lejos, asoman de las nubes
  const rim = 1 - smooth(330, 420, Math.max(Math.abs(x + 8), Math.abs(z))); // antes de que se acabe la malla, para que no se vea el corte
  let h = DEEP + 26 * R + smooth(60, 300, d) * rim * (40 + 190 * Math.pow(F, 1.3));
  // la montaña que abraza la torre: dos espaldas, al norte y al sur
  const crest = lerp(44, z < 0 ? 92 : 74, smooth(10, 30, t)) * (1 - smooth(36, 96, t)) * (0.62 + 0.62 * R) + (ridged(n, x + 50, z + 20, 27, 3) - 0.45) * 36 * smooth(11, 26, t);
  const west = smooth(-30 + 22 * (R - 0.3), 8, x), east = 1 - smooth(18, 92, x);
  h = Math.max(h, DEEP + (crest - DEEP) * Math.pow(west, 0.7) * east);
  // la quebrada del lado este, que se abre hacia el Origen
  if (x > 4) {
    const gap = smooth(5.5, 17 + 12 * R + (x - 4) * 0.7, t - (x - 6) * 0.42 + (F - 0.5) * smooth(20, 120, x) * 70);
    h = lerp(DEEP, h, Math.max(gap, 1 - smooth(2.5, 5, x)));
  }
  // riscos: la pendiente sube a escalones
  const s = h / 7, f = s - Math.floor(s);
  return h > DEEP + 20 ? lerp(h, (Math.floor(s) + smooth(0.3, 0.9, f)) * 7, 0.55) : h;
}

function terrain(THREE, look, n, mist) {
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
  const mesh = new THREE.Mesh(geo, towerRock(THREE, 'ur-monte', { dark: '#5b5a5e', light: '#c6c3c1', tones: ROCK, bands: 0.2, layer: 60, snow: look.snow.line, mist }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/* ---------- la gente ---------- */

/** Distancia de un punto a un tramo recto. */
const fromRoad = (x, z, [[ax, az], [bx, bz]]) => {
  const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
  return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
};

/**
 * El campamento de la meseta, en hileras y por principados: cada manzana entre
 * dos calles lleva los colores de una casa. Devuelve cómo mover a los que caminan.
 */
function peopled(THREE, { Pieza, mats, root, r, roads, lived, look }) {
  if (!lived && !look.void) return () => {};
  const folk = people(THREE, Pieza), small = 0.62;
  const houses = ['#35558c', '#8f3a2e', '#4d6b46', '#c08f3f', '#6b4a78', '#3f7078'].map((c) => new THREE.Color(c)), plain = ['#d9cba8', '#c9b78f', '#e2d8bf'].map((c) => new THREE.Color(c));
  const free = (x, z, gap) => inPlateau(x, z) && nearestEdge(x, z)[2] > gap && roads.every((w) => fromRoad(x, z, w) > gap + 0.75);
  const block = (x, s) => (x > -47 ? 0 : x > -59.3 ? 1 : 2) + (s > 0 ? 3 : 0);
  const standing = [], tents = [], fires = [];
  if (lived) {
    for (const s of [-1, 1]) for (let row = 0; row < 5; row++) for (let x = -36.6; x > -79; x -= 1.55) {
      const z = s * (4.5 + row * 1.75), house = block(x, s);
      if (Math.hypot(x, z) < 44.4 || !free(x, z, 0.85)) continue;
      if (r() < 0.12) {
        fires.push({ x, y: 0.05, z, ry: r() * 6, s: 0.7 });
        for (let k = 0; k < 3; k++) standing.push({ x: x + Math.cos(k * 2.1) * 0.42, y: 0.05, z: z + Math.sin(k * 2.1) * 0.42, ry: Math.PI - k * 2.1, s: small, tint: houses[house] });
        continue;
      }
      tents.push({ x: x + (r() - 0.5) * 0.16, y: 0.05, z: z + (r() - 0.5) * 0.14, ry: (row % 2 ? 1 : -1) * s * (Math.PI / 2) + (r() - 0.5) * 0.12, s: 0.8 + r() * 0.14, tint: (row + Math.round(x)) % 3 ? plain[Math.floor(r() * 3)] : houses[house] });
      if (r() < 0.5) standing.push({ x: x + 0.7, y: 0.05, z: z + s * 0.5, ry: r() * 6, s: small, tint: r() < 0.5 ? houses[house] : plain[0] });
    }
    root.add(tentPiece(THREE, Pieza).instances(mats, tents));
    const camp = new Kit(THREE, Pieza);
    hearth(camp);
    root.add(camp.p.instances(mats, fires));
    const goods = new Kit(THREE, Pieza);
    stores(goods, r);
    root.add(goods.p.instances(mats, Array.from({ length: 24 }, (_, i) => ({ x: -44 - (i % 12) * 2.8, y: 0.09, z: (i < 12 ? -1 : 1) * 2.05, ry: r() * 6, s: 0.9 }))));
  }
  // la guardia: junto a la entrada y en la punta de cada puente
  const guard = roads.flatMap(([[x, z], [bx, bz]]) => {
    const a = Math.atan2(bz - z, bx - x);
    return [-1, 1].map((s) => ({ x: x - Math.sin(a) * s * 0.95, y: 0.1, z: z + Math.cos(a) * s * 0.95, ry: Math.PI - a, s: small + 0.04, tint: houses[0] }));
  });
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) guard.push({ x: -41 - k * 1.1, y: 0.1, z: s * 1.9, ry: Math.PI / 2 * s, s: small + 0.04, tint: houses[0] });
  root.add((lived ? folk.soldier : folk.warrior).instances(mats, guard), (lived ? folk.camper : folk.singer).instances(mats, standing));

  // los que van y vienen por la avenida
  const cast = Array.from({ length: LITE ? 24 : 46 }, (_, i) => ({ lane: (r() - 0.5) * 3.2, at: r() * 74, speed: (0.32 + r() * 0.2) * (i % 2 ? 1 : -1), tint: i % 3 ? plain[i % 2] : houses[i % 6] }));
  const group = (lived ? folk.camper : folk.singer).instances(mats, cast.map(() => ({ x: 0, z: 0 })));
  const mesh = group.children[0], m = new THREE.Object3D();
  cast.forEach((c, i) => mesh.setColorAt(i, c.tint));
  mesh.castShadow = false; // las sombras se dibujan una sola vez, y ellos se mueven
  mesh.frustumCulled = false;
  root.add(group);
  return (t) => {
    cast.forEach((c, i) => {
      const u = (((c.at + t * c.speed) % 37) + 37) % 37, end = Math.min(1, u * 1.2, (37 - u) * 1.2);
      m.position.set(-80 + u, 0.09 + Math.abs(Math.sin(t * 5 + i)) * 0.012, c.lane);
      m.rotation.y = c.speed > 0 ? 0 : Math.PI;
      m.scale.setScalar(small * end + 0.0001);
      m.updateMatrix();
      mesh.setMatrixAt(i, m.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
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
  // el color del mar de nubes: ahí abajo se pierde la roca
  const tint = look.void ? [150, 130, 175] : look.storm ? [118, 98, 128] : [246, 248, 251];
  const base = look.void ? [111, 95, 134] : look.storm ? [74, 60, 82] : [196, 208, 222];
  const mist = `rgb(${tint.map((v, i) => Math.round(lerp(base[i], v, 0.5)))})`;
  const std = ({ roughness = 1, metalness = 0, ...o }) => (metalness || roughness < 0.5 ? new THREE.MeshStandardMaterial({ roughness, metalness, ...o }) : new THREE.MeshLambertMaterial(o));
  const glow = look.void ? '#a45cff' : '#7fdcff';
  const powered = look.windows > 0;
  const panes = scaled(paneTexture(THREE), 16);
  const mats = {
    piedra: std({ map: scaled(blocks(THREE, '#c9ae94', 'ur-piedra'), 3.4) }),
    claro: std({ map: scaled(blocks(THREE, '#eadcc7', 'ur-claro', { rows: 3, cols: 2, vary: 0.04, gap: 2, size: 256 }), 4) }),
    bronce: std({ color: '#a8824f', roughness: 0.45, metalness: 0.35 }),
    cupula: std({ map: scaled(earth(THREE, 'ur-cobre', '#4f7269', '#8fb0a2'), 5) }),
    losa: std({ map: scaled(flagstones(THREE, '#cbb79d', 'ur-losa', 8), 9) }),
    lisa: towerRock(THREE, 'ur-este', { dark: '#927a66', light: '#dcc3a8', tones: EASTERN, bands: 0.3, layer: 40, scale: 0.7, relief: 0.35, mist }),
    columna: towerRock(THREE, 'ur-roca', { dark: '#7d6756', light: '#e6d0b6', tones: ROCK.map((c) => c.map((v) => v * 1.12)), bands: 0.62, layer: 26, scale: 0.36, snow: look.field === 'dead' ? 2 : null, mist }),
    vidrio: std({ color: '#3b4048', roughness: 0.3 }),
    madera: std({ color: '#6d4c33' }),
    cristal: std({ map: panes, color: look.void ? '#a880d8' : '#bfe6f0', roughness: 0.3, metalness: 0.1, emissive: powered ? glow : '#1c3442', emissiveMap: panes, emissiveIntensity: 0.2 }),
    gema: std({ color: '#dff6ff', emissive: powered ? glow : '#30424c', emissiveIntensity: powered ? 1.6 : 0.4 }),
    campo: std({ map: fieldTexture(THREE, look.field), roughness: 1 }),
    hoja: std({ map: scaled(lived ? earth(THREE, 'ur-hoja', '#3f5a2a', '#8fa65c') : earth(THREE, 'ur-rama', '#6d6757', '#a8a08c'), 2.2) }),
    tronco: std({ color: '#6a5644' }),
    avios: kitMaterial(THREE),
  };

  // la nieve que se junta: mucha en cornisas y cúpulas, menos donde se pisa
  for (const [name, k] of [['piedra', 1], ['claro', 0.94], ['cupula', 0.9], ['losa', 0.72], ['campo', 0.8], ['hoja', 0.9], ['avios', 0.8]]) frost(THREE, mats[name], look.snow.stone * k);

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

  const relief = makeNoise3('urithiru-montes');
  const dome = skyDome(THREE, look.sky, look.fog);
  dome.material.toneMapped = false; // la niebla tampoco pasa por ahí: así el horizonte no deja una raya
  root.add(dome, terrain(THREE, look, relief, mist));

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
  const pillars = [], bays = [], balconies = [];
  TIERS.forEach((rad, i) => {
    const y0 = i * TIER_H, y1 = y0 + TIER_H, out = i < 2 ? 0.9 : 0.6;
    const wall = new THREE.Mesh(band(rad, y0, rad, y1, 96), std({ map, color: TINTS[i], emissive: emissive ? '#ffffff' : '#000000', emissiveMap: emissive, emissiveIntensity: emissive ? look.lamp ?? 1.3 : 0 }));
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
      if (k === end) continue;
      const b = ((k + 0.5) * BAY) / rad, bay = { x: -Math.cos(b) * rad, y: y0, z: Math.sin(b) * rad, ry: facing(b) };
      bays.push(bay);
      if ((k + i) % 3 === 0) balconies.push(bay);
    }
  });
  root.add(piece((p) => {
    p.box('claro', 0.5, TIER_H - 0.7, 0.5, 0, 0, 0.05);
    p.box('claro', 0.72, 0.5, 0.75, 0, 0, 0.08);
    p.box('claro', 0.72, 0.4, 0.8, 0, TIER_H - 1.5, 0.1);
  }).instances(mats, pillars));

  // el arco de cada ventanal, y balcones en uno de cada tres
  root.add(
    piece((p) => {
      const s = new THREE.Shape(), R = 0.99, q = 0.81;
      s.absarc(0, 0, R, 0, Math.PI, false);
      s.absarc(0, 0, q, Math.PI, 0, true);
      p.add('claro', new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false, curveSegments: 7 }).translate(0, SPRING, -0.03));
      p.box('claro', 0.3, 0.42, 0.32, 0, SPRING + 0.72, 0.1);
    }).instances(mats, bays),
    piece((p) => {
      for (const y of [1.75, 3.86]) {
        p.box('claro', 1.7, 0.12, 0.5, 0, y, 0.24);
        p.box('claro', 1.7, 0.24, 0.07, 0, y + 0.12, 0.44);
      }
    }).instances(mats, balconies),
  );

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
  TIERS.forEach((rad, i) => {
    const wide = Math.sqrt(rad ** 2 - EAST ** 2) * 2 + 0.4;
    stone.box('lisa', 0.4, TIER_H, wide, EAST, i * TIER_H, 0);
    for (const s of [-1, 1]) stone.box('claro', 0.62, 0.34, wide / 2 - 5.6, EAST + 0.03, (i + 1) * TIER_H - 0.36, s * (wide / 4 + 2.9)); // una moldura por nivel
  });
  stone.box('lisa', 5, 64, 26, EAST - 2.3, -64, 0);
  for (const s of [-1, 1]) stone.box('claro', 0.7, TIER_H * 9.4, 0.7, EAST + 0.1, 0, s * 5.9);
  const glassH = TIER_H * 7.6;
  stone.arch(EAST + 0.2, -14, 0, Math.PI / 2, 9, glassH + 14, { fill: 'cristal', border: 0.8, mullion: false });
  for (let k = -3; k <= 3; k++) stone.box('bronce', 0.25, glassH + 13 - k * k * 0.42, 0.16, EAST + 0.4, -14, k * 1.15);
  for (let y = -10; y < glassH - 4; y += 4) stone.box('bronce', 0.2, 0.16, 8.8, EAST + 0.4, y, 0);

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
    for (const k of [-1, 1]) p.box('claro', len + 0.06, 0.8, 0.3, 0, -0.1, k * (wide / 2));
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
    p.box('claro', 7.5, 1.08, 1.4, 0, 8.5, 2.3);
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
    piece((p) => {
      p.add('tronco', new THREE.CylinderGeometry(0.05, 0.09, 0.5, 5, 1, true).translate(0, 0.25, 0));
      for (const [x, y, z, s] of [[0, 0.66, 0, 0.42], [0.27, 0.5, 0.12, 0.29], [-0.2, 0.52, 0.2, 0.27]]) p.add('hoja', new THREE.IcosahedronGeometry(s, 1).scale(1, 0.86, 1).translate(x, y, z));
    }).instances(mats, trees),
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
  flat(shelf, 0, mats.losa);
  flat(mesa, 0.05, mats.columna);
  flat([[-31, -2.4], [-81, -2.4], [-81, 2.4], [-31, 2.4]], 0.09, mats.losa); // la avenida central
  // de cada puente sale una calle hasta la avenida
  const roads = GATES.map(({ x, z }) => {
    const [ex, ez, d] = nearestEdge(x, z), k = 2.2 / d, s = Math.sign(z);
    const a = [ex + (ex - x) * k, ez + (ez - z) * k], b = [Math.min(-44, Math.max(-78.5, a[0] + (a[0] < -76 ? 2 : 0))), s * 2.4];
    const nx = -(b[1] - a[1]), nz = b[0] - a[0], q = 0.75 / Math.hypot(nx, nz);
    flat([[a[0] - nx * q, a[1] - nz * q], [a[0] + nx * q, a[1] + nz * q], [b[0] + (nx > 0 ? 0.75 : -0.75), b[1]], [b[0] - (nx > 0 ? 0.75 : -0.75), b[1]]], 0.09, mats.losa);
    return [a, b];
  });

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
      p.along('claro', [[-1.3, 1.12], [1.3, 1.12], [1.3, 0.05], [-1.3, 0.05]], -L / 2 + 0.05, L / 2 - 0.05);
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
  /* el invierno: copos, velos de nieve que el viento saca de las cumbres y el halo de las gemas */
  const wind = WIND.map((v) => v * (look.snow.speed ?? 1)), crests = [];
  for (const s of [-1, 1]) for (let x = -14; x <= 58; x += LITE ? 12 : 7) {
    let best = [x, -99, 0];
    for (let z = 12; z < 96; z += 3) {
      const h = heightAt(relief, x, s * z);
      if (h > best[1]) best = [x, h, s * z];
    }
    if (best[1] > 28) crests.push([...best, 0.7 + r() * 0.6]);
  }
  const winter = [
    snowfall(THREE, root, { ...look.snow, wind }),
    spindrift(THREE, root, crests, { wind, color: look.void ? '#b9a8d6' : look.storm ? '#a894b0' : '#f4f8ff', alpha: 0.26 }),
  ];
  if (look.halo) winter.push(gemHalos(THREE, root, [...lamps.map(({ x, z }) => [x, 2.65, z, 1.5]), ...outer.map(([x, z]) => [x, PH + 1.55, z, 1.9])], { color: glow, alpha: look.halo }));

  const walkers = peopled(THREE, { Pieza, mats, root, r, roads, lived, look });

  /* el mar de nubes, abajo y a lo lejos */
  const floor = new THREE.Mesh(new THREE.CircleGeometry(2300, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: mist }));
  floor.position.y = -58;
  const sea = cloudSea(THREE, tint, base);
  sea.position.y = -42;
  const wisps = new THREE.Mesh(new THREE.CircleGeometry(230, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: wispTexture(THREE, 'ur-nubes-b', tint), transparent: true, opacity: 0.6, depthWrite: false }));
  wisps.position.y = -29;
  root.add(floor, sea, wisps);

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
    { at: [-1, top + 11, 0], text: 'Urithiru', sub: look.void ? 'Ocupada por los Fusionados' : beacon ? 'Dentro de un pilar de luz' : lived ? 'Sede de los Caballeros Radiantes' : 'Abandonada desde hace milenios', kind: 'title' },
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
    fog: new THREE.Fog(look.fog, ...(look.air ?? [190, 640])),
    exposure: look.void ? 1.1 : 0.95,
    toneMapping: THREE.NeutralToneMapping,
    stillShadows: true,
    labels,
    /** Aire libre alrededor de la cámara: con eso se dibuja sin que las superficies cercanas entre sí titilen de lejos. */
    clearance({ x, y, z }) {
      const d = Math.hypot(x, z);
      let free = Math.min(Math.hypot(Math.max(0, d - 46), Math.max(0, y - 22)), Math.hypot(Math.max(0, d - 21), Math.max(0, y - 90)), Math.hypot(Math.max(0, Math.hypot(x + 60, z) - 42), Math.max(0, y - 6)), 24);
      for (; free > 1.5; free *= 0.6) {
        let top = heightAt(relief, x, z);
        for (let k = 0; k < 8; k++) for (const q of [0.5, 1]) top = Math.max(top, heightAt(relief, x + Math.cos(k * 0.785) * free * q, z + Math.sin(k * 0.785) * free * q));
        if (top < y - free * 0.6) break;
      }
      return free * 0.6;
    },
    update(dt) {
      t += dt;
      walkers(t);
      for (const move of winter) move(t);
      sea.rotation.y += dt * 0.003;
      wisps.rotation.y -= dt * 0.006;
      halos.forEach((h, i) => (h.material.opacity = 0.26 + Math.sin(t * 1.6 + i) * 0.1));
      beams.forEach(([b, power], i) => (b.material.uniforms.power.value = power * (1 + Math.sin(t * 0.7 + i * 2) * 0.12)));
      if (powered) mats.cristal.emissiveIntensity = (look.windows < 0.3 && !look.void ? 0.2 : 0.55) + Math.sin(t * 0.9) * 0.06;
      if (voidLight) voidLight.intensity = 600 + Math.sin(t * 1.3) * 180;
    },
  };
}
