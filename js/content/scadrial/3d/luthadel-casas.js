/**
 * Las casas del Imperio Final: fachadas pintadas por pisos, con ventanas,
 * postigos y entramado, y las siete u ocho formas de casa que arman la ciudad.
 *
 * `homes[tipo]()` es la casa, barata, para repetirla miles de veces; `trims[tipo]()`
 * es lo que sólo se nota de cerca (alféizares, marcos, barriles…), en las mismas
 * medidas, para dibujarlo únicamente alrededor de la cámara (`nearby`, en
 * luthadel-calles.js). Miden en metros, con el frente hacia +z.
 */
import { canvasTexture } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';
import { blocks, scaled, oct } from '../../../art/piezas3d.js';

const F = 2.8; // alto de un piso
const COLS = 6, FLOORS = 4, COL = 2; // la textura de una fachada: 6 ventanas de ancho por 4 pisos

const rgba = (c, a) => `rgba(${c},${a})`;

/**
 * De lejos se usan versiones cada vez más chicas de la textura. Acá van a mano:
 * cada ventana encendida sigue siendo un punto; promediadas solas se funden en
 * manchones anaranjados. `lights` son los centros, en puntos de la imagen.
 */
function pinpoints(tex, lights) {
  const full = tex.image, { width: W, height: H } = full;
  tex.generateMipmaps = false;
  tex.mipmaps = [full];
  for (let step = 2; W / step >= 1 || H / step >= 1; step *= 2) {
    const w = Math.max(1, W / step), h = Math.max(1, H / step), c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    if (step <= 8) {
      g.imageSmoothingQuality = 'high';
      g.drawImage(full, 0, 0, w, h);
    } else {
      g.fillStyle = '#ffa53c';
      g.globalAlpha = { 16: 0.95, 32: 0.62, 64: 0.3 }[step] ?? 0.12;
      if (step > 64) g.fillRect(0, 0, w, h);
      else for (const [x, y] of lights) g.fillRect(Math.floor(x / step), Math.floor(y / step), 1, 1);
    }
    tex.mipmaps.push(c);
  }
  return tex;
}

/** Fachada de pisos altos. `kind`: 'madera' (entramado y revoque) o 'piedra' (sillares y ventanas en punta). */
function facade(THREE, seed, { base, kind, lit }) {
  const r = rng(seed), S = 512, cw = S / COLS, ch = S / FLOORS, stone = kind === 'piedra';
  const cells = [];
  for (let j = 0; j < FLOORS; j++) for (let i = 0; i < COLS; i++) {
    const k = r();
    cells.push({ i, j, x: (i + 0.5) * cw, y: j * ch + (stone ? 22 : 28), on: k < lit, shut: !stone && k > 0.8, open: !stone && k > 0.38 && k < 0.62, curtain: r() < 0.4, tone: r() });
  }
  const W = stone ? 32 : 36, H = stone ? 66 : 52;
  const pane = (g, { x, y }) => {
    g.beginPath();
    if (stone) {
      g.moveTo(x - W / 2, y + H);
      g.lineTo(x - W / 2, y + 16);
      g.quadraticCurveTo(x - W / 2 + 3, y + 5, x, y - 5);
      g.quadraticCurveTo(x + W / 2 - 3, y + 5, x + W / 2, y + 16);
      g.lineTo(x + W / 2, y + H);
    } else g.rect(x - W / 2, y, W, H);
    g.fill();
  };
  const bars = (g, { x, y }) => {
    g.fillRect(x - 1.5, y - 5, 3, H + 5);
    for (const k of stone ? [0.38, 0.68] : [0.35, 0.68]) g.fillRect(x - W / 2, y + H * k, W, 2.5);
  };
  const wood = ['#2b1e19', '#33241d', '#261a16'];
  const map = canvasTexture(THREE, S, S, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    // manchas de humedad y hollín
    for (let i = 0; i < 520; i++) {
      g.fillStyle = r() < 0.62 ? rgba('24,16,14', 0.1) : rgba('255,236,214', 0.06);
      const w = 4 + r() * 46, h = 3 + r() * 20, x = r() * S, y = r() * S;
      for (const o of [0, -S]) g.fillRect(x + o, y, w, h);
    }
    if (stone) {
      const ROWS = 32, h = S / ROWS;
      for (let q = 0; q < ROWS; q++) {
        const n = 14, off = (q % 2) * 0.5;
        for (let i = 0; i < n; i++) {
          const x = ((i + off) / n) * S, w = S / n, k = r();
          for (const o of [0, -S]) {
            g.fillStyle = k < 0.5 ? rgba('18,12,16', 0.05 + k * 0.28) : rgba('255,240,228', (k - 0.5) * 0.2);
            g.fillRect(x + o + 1, q * h + 1, w - 2, h - 2);
            g.fillStyle = rgba('12,8,10', 0.34);
            g.fillRect(x + o, q * h, 1.6, h);
          }
        }
        g.fillStyle = rgba('12,8,10', 0.34);
        g.fillRect(0, q * h, S, 1.8);
      }
      // cornisa entre pisos
      for (let j = 0; j < FLOORS; j++) {
        g.fillStyle = '#a79a98';
        g.fillRect(0, (j + 1) * ch - 12, S, 9);
        g.fillStyle = rgba('8,5,7', 0.55);
        g.fillRect(0, (j + 1) * ch - 3, S, 3);
        g.fillRect(0, j * ch, S, 7);
      }
    } else {
      // donde se cayó el revoque asoma el ladrillo
      for (let i = 0; i < 9; i++) {
        const x = r() * S, y = r() * S, n = 3 + Math.floor(r() * 4);
        for (let q = 0; q < n; q++) for (let p = 0; p < 4 + r() * 3; p++) {
          g.fillStyle = ['#6b4136', '#7a4a3a', '#583730'][Math.floor(r() * 3)];
          g.fillRect(x + p * 11 + (q % 2) * 5, y + q * 6, 10, 5);
        }
      }
      // el entramado: vigas, postes y riostras, que cambian de un piso a otro
      const timber = (a, b, c, d, w) => {
        g.strokeStyle = wood[Math.floor(r() * 3)];
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(a, b);
        g.lineTo(c, d);
        g.stroke();
      };
      for (let j = 0; j < FLOORS; j++) {
        const y0 = j * ch, sill = y0 + 84, style = j % 3;
        for (let i = 0; i < COLS; i++) {
          const x0 = i * cw;
          if (style === 0) {
            timber(x0 + 6, y0 + ch - 8, x0 + cw / 2, sill, 7);
            timber(x0 + cw - 6, y0 + ch - 8, x0 + cw / 2, sill, 7);
          } else if (style === 1) {
            if (i % 2) timber(x0 + 5, sill, x0 + cw - 5, y0 + ch - 8, 7);
            else timber(x0 + cw - 5, sill, x0 + 5, y0 + ch - 8, 7);
          } else for (const k of [0.34, 0.66]) timber(x0 + cw * k, sill, x0 + cw * k, y0 + ch - 8, 6);
          if (style && i % 3 === j % 3) timber(x0 + 5, y0 + 14, x0 + 20, sill, 6);
        }
        timber(0, sill, S, sill, 6);
        for (let i = 0; i <= COLS; i++) timber(i * cw, y0, i * cw, y0 + ch, 11);
        timber(0, y0 + 6, S, y0 + 6, 13);
        g.fillStyle = rgba('6,4,4', 0.4); // la sombra del alero de arriba
        g.fillRect(0, y0 + 12, S, 8);
      }
    }
    for (const c of cells) {
      const { x, y, on, shut, open, tone } = c;
      g.fillStyle = stone ? '#b0a39f' : '#4a3226';
      if (stone) {
        g.save();
        g.translate(x, y + H / 2);
        g.scale(1.34, 1.16);
        g.translate(-x, -y - H / 2);
        pane(g, c);
        g.restore();
      } else g.fillRect(x - W / 2 - 5, y - 5, W + 10, H + 10);
      g.fillStyle = on ? '#5a3f2a' : tone < 0.5 ? '#191518' : '#241f26';
      pane(g, c);
      if (!on) { // un reflejo del cielo en el vidrio
        g.fillStyle = rgba('150,84,70', 0.16 + tone * 0.12);
        g.fillRect(x - W / 2 + 2, y + 8 + tone * 8, W * 0.42, H * 0.24);
      }
      g.fillStyle = '#17100f';
      bars(g, c);
      const leaf = (a, w) => {
        g.fillStyle = tone < 0.5 ? '#3c2b24' : '#3a3130';
        g.fillRect(a, y - 2, w, H + 4);
        g.fillStyle = rgba('0,0,0', 0.4);
        for (let q = 4; q < H; q += 6) g.fillRect(a + 2, y + q, w - 4, 2);
        g.fillStyle = rgba('255,230,205', 0.12);
        g.fillRect(a, y - 2, 1.5, H + 4);
      };
      if (shut) {
        leaf(x - W / 2, W / 2 - 1);
        leaf(x + 1, W / 2 - 1);
      } else if (open) {
        leaf(x - W / 2 - 19, 15);
        leaf(x + W / 2 + 4, 15);
      }
      // el alféizar y lo que chorrea de él
      g.fillStyle = stone ? '#b8aba6' : '#5b4033';
      g.fillRect(x - W / 2 - 7, y + H + 3, W + 14, 5);
      g.fillStyle = rgba('10,6,6', 0.5);
      g.fillRect(x - W / 2 - 7, y + H + 8, W + 14, 3);
      for (let q = 0; q < 5; q++) {
        g.fillStyle = rgba('10,6,6', 0.14);
        g.fillRect(x - W / 2 - 4 + r() * W, y + H + 8, 2 + r() * 5, 8 + r() * 22);
      }
    }
  }, { repeat: [1 / (COLS * COL), 1 / (FLOORS * F)] });
  const lights = cells.filter((c) => c.on);
  const glow = canvasTexture(THREE, S, S, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, S, S);
    for (const c of lights) {
      const { x, y, curtain, tone } = c, gr = g.createLinearGradient(0, y, 0, y + H);
      gr.addColorStop(0, tone < 0.75 ? '#c8701f' : '#a8481c');
      gr.addColorStop(0.7, tone < 0.75 ? '#ffb04a' : '#ff8a34');
      gr.addColorStop(1, '#e08a34');
      g.fillStyle = gr;
      pane(g, c);
      if (curtain) {
        g.fillStyle = rgba('40,14,8', 0.62);
        g.fillRect(x - W / 2, y - 6, W * 0.3, H + 6);
        g.fillRect(x + W * 0.2, y - 6, W * 0.3, H + 6);
      }
      g.fillStyle = '#000';
      bars(g, c);
    }
  }, { repeat: [1 / (COLS * COL), 1 / (FLOORS * F)] });
  map.anisotropy = glow.anisotropy = 8; // de costado, las ventanas siguen separadas
  return { map, emissiveMap: pinpoints(glow, lights.map((c) => [c.x, c.y + H / 2])), emissive: '#ffffff', emissiveIntensity: 1.1 };
}

/** Planta baja de mampostería: ventanitas con reja, tragaluces y mucho muro. `fine`, la de las casas ricas. */
function basement(THREE, seed, { base, fine = false }) {
  const r = rng(seed), W = 512, H = 128, cw = W / COLS, lit = [];
  const wins = Array.from({ length: COLS }, (_, i) => ({ x: (i + 0.5) * cw, kind: i % 2 ? 'ventana' : fine ? 'nicho' : 'muro', on: i === 3 }));
  const map = canvasTexture(THREE, W, H, (g) => {
    g.fillStyle = '#2a2324';
    g.fillRect(0, 0, W, H);
    const rows = fine ? 6 : 9, h = H / rows;
    for (let j = 0; j < rows; j++) {
      let x = -r() * 20;
      const start = x;
      while (x < W + start) {
        const w = Math.min(W + start - x, fine ? 42 : 13 + r() * 22), k = 0.78 + r() * 0.36;
        const n = parseInt(base.slice(1), 16), c = [16, 8, 0].map((s) => Math.min(255, Math.round(((n >> s) & 255) * k))).join(',');
        for (const o of [0, W]) {
          g.fillStyle = `rgb(${c})`;
          g.fillRect(x + o + 1, j * h + 1 + (fine ? 0 : r() * 1.4), w - 2, h - 2.2);
          g.fillStyle = rgba('255,240,225', 0.13);
          g.fillRect(x + o + 1, j * h + 1.4, w - 2, 1.6);
        }
        x += w;
      }
    }
    // más negro contra el suelo, donde salpica el barro con ceniza
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, rgba('10,6,8', 0.5));
    gr.addColorStop(0.14, rgba('10,6,8', 0));
    gr.addColorStop(0.55, rgba('10,6,8', 0));
    gr.addColorStop(1, rgba('10,6,8', 0.72));
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    for (const { x, kind, on } of wins) {
      if (kind === 'muro') continue;
      const w = kind === 'nicho' ? 26 : 30, y = 34, hh = kind === 'nicho' ? 50 : 38;
      g.fillStyle = fine ? '#a2958f' : '#4a3429';
      g.fillRect(x - w / 2 - 5, y - 6, w + 10, hh + 12);
      g.fillStyle = on ? '#5a3f2a' : '#171316';
      g.fillRect(x - w / 2, y, w, hh);
      g.fillStyle = '#0e0b0c';
      for (let k = 1; k < 5; k++) g.fillRect(x - w / 2 + (k * w) / 5 - 1, y, 2, hh);
      g.fillRect(x - w / 2, y + hh / 2, w, 2);
    }
  }, { repeat: [1 / (COLS * COL), 1 / F] });
  const glow = canvasTexture(THREE, W, H, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    for (const { x, on } of wins) if (on) {
      lit.push([x, 53]);
      g.fillStyle = '#d98232';
      g.fillRect(x - 15, 34, 30, 38);
      g.fillStyle = '#000';
      for (let k = 1; k < 5; k++) g.fillRect(x - 15 + k * 6 - 1, 34, 2, 38);
    }
  }, { repeat: [1 / (COLS * COL), 1 / F] });
  map.anisotropy = 8;
  return { map, emissiveMap: pinpoints(glow, lit), emissive: '#ffffff', emissiveIntensity: 0.9 };
}

/** Tablones viejos, a lo alto. */
function planks(THREE, seed, base) {
  const r = rng(seed), S = 256;
  return scaled(canvasTexture(THREE, S, S, (g) => {
    const n = 14, w = S / n, c = parseInt(base.slice(1), 16);
    for (let i = 0; i < n; i++) {
      const k = 0.72 + r() * 0.5;
      g.fillStyle = `rgb(${[16, 8, 0].map((s) => Math.round(((c >> s) & 255) * k)).join(',')})`;
      g.fillRect(i * w, 0, w, S);
      for (let q = 0; q < 16; q++) {
        g.fillStyle = r() < 0.6 ? rgba('0,0,0', 0.16) : rgba('255,232,205', 0.07);
        g.fillRect(i * w + r() * w * 0.9, r() * S, 1 + r() * 1.6, 20 + r() * 90);
      }
      g.fillStyle = rgba('0,0,0', 0.62);
      g.fillRect(i * w, 0, 2, S);
      g.fillRect(i * w, r() * S, w, 2.4);
    }
  }, { repeat: [1, 1] }), 4.5);
}

/** Los materiales de las casas. `dress` es el de gotico.js; `shift` corre la fachada un piso o una ventana en cada casa. */
export function homeMaterials(THREE, dress) {
  const lam = (o) => new THREE.MeshLambertMaterial(o), shift = [COLS, FLOORS];
  const tiles = (color, seed, size, opts) => scaled(blocks(THREE, color, seed, { vary: 0.2, size: 512, gap: 2.4, ...opts }), size);
  return {
    casa: dress(lam(facade(THREE, 'lc-casa', { base: '#a08a79', kind: 'madera', lit: 0.27 })), 0.5, shift),
    casona: dress(lam(facade(THREE, 'lc-casona', { base: '#8d8386', kind: 'piedra', lit: 0.32 })), 0.5, shift),
    zocalo: dress(lam(basement(THREE, 'lc-zocalo', { base: '#7b6f6c' })), 0.5, [COLS, 1]),
    zocalon: dress(lam(basement(THREE, 'lc-zocalon', { base: '#8f8586', fine: true })), 0.5, [COLS, 1]),
    lisa: dress(lam({ map: tiles('#8d8386', 'lc-lisa', 5, { rows: 14, cols: 8, vary: 0.1, size: 256 }) }), 0.5),
    tabla: dress(lam({ map: planks(THREE, 'lc-tabla', '#6a5244') }), 0.5),
    puerta: dress(lam({ map: planks(THREE, 'lc-puerta', '#4f382c') }), 0.4),
    pizarra: dress(lam({ map: tiles('#5b5a69', 'lc-pizarra', 6, { rows: 14, cols: 13, slate: true }), side: THREE.DoubleSide }), 0.85),
    teja: dress(lam({ map: tiles('#6d5b54', 'lc-teja', 6, { rows: 13, cols: 14, slate: true, vary: 0.28 }), side: THREE.DoubleSide }), 0.8),
    ladrillo: dress(lam({ map: tiles('#74473a', 'lc-ladrillo', 3.2, { rows: 16, cols: 7, vary: 0.24, size: 256 }) }), 0.6),
    trapo: dress(lam({ color: '#a39a94', side: THREE.DoubleSide }), 0.2),
  };
}

/** Las piezas. `kit`: `{ Pieza, place, gable, cone, needle }`, de gotico.js. */
export function houses(THREE, { Pieza, place, gable, cone, needle }) {
  /**
   * Cuatro paredes con ventanas enteras: entran tantas como dé el ancho, y cada
   * piso de la textura cae en un piso de la casa.
   */
  function walls(p, mat, w, d, y, floors = 1, { x = 0, z = 0, skip = [] } = {}) {
    const pos = [], uv = [], h = floors * F;
    [[0, 1, w, d / 2], [1, 0, d, w / 2], [0, -1, w, d / 2], [-1, 0, d, w / 2]].forEach(([nx, nz, len, off], f) => {
      if (skip.includes(f)) return;
      const n = Math.max(1, Math.round(len / COL)) * COL, u0 = f * 3 * COL, v0 = (f % 2) * F * 2;
      const at = (k, up) => [x + nx * off + nz * k * len * 0.5, y + up * h, z + nz * off - nx * k * len * 0.5];
      const a = [...at(-1, 0)], b = at(1, 0), c = at(1, 1), e = at(-1, 1);
      pos.push(...a, ...b, ...c, ...a, ...c, ...e);
      uv.push(u0, v0, u0 + n, v0, u0 + n, v0 + h, u0, v0, u0 + n, v0 + h, u0, v0 + h);
    });
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return p.add(mat, geo, null, { own: true });
  }
  let bare = false; // las casas que siempre quedan lejos van sin puertas, buhardillas ni coronas en las chimeneas
  /** La viga que separa dos pisos, y tapa el vuelo del de arriba. */
  const belt = (p, w, d, y, mat = 'madera', h = 0.34, x = 0, z = 0) => p.box(mat, w + 0.24, h, d + 0.24, x, y - h * 0.62, z);
  const door = (p, x, z, w = 1.15, h = 2.15) => (bare ? p : p.box('puerta', w, h, 0.22, x, 0, z));

  /** Chimenea con su corona y los caños de barro. */
  function chimney(p, x, y, z, h, w = 0.95, mat = 'ladrillo', pots = 1) {
    p.box(mat, w, h, w * 0.8, x, y, z);
    if (bare) return p;
    p.box(mat === 'piedra' ? 'claro' : mat, w * 1.26, 0.3, w * 1.06, x, y + h - 0.5, z);
    p.pots = [...(p.pots ?? []), ...Array.from({ length: pots }, (_, i) => [x + (i - (pots - 1) / 2) * 0.42, y + h - 0.04, z])]; // los caños, con lo que sólo se ve de cerca
    return p;
  }
  /** Buhardilla que sale de un techo hacia +z (o girada). */
  function dormer(p, x, y, z, ry = 0, wallMat = 'lisa', roof = 'pizarra') {
    if (bare) return p;
    const m = new Pieza(), face = (mat, ...tris) => m.add(mat, new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3)));
    const quad = (a, b, c, d) => [a, b, c, a, c, d].flat();
    // con las caras justas: hay miles
    face(wallMat, quad([-0.75, 0, 0], [0.75, 0, 0], [0.75, 1.7, 0], [-0.75, 1.7, 0]), [-0.75, 1.7, 0, 0.75, 1.7, 0, 0, 2.6, 0], quad([0.75, 0, 0], [0.75, 0, -2], [0.75, 1.7, -2], [0.75, 1.7, 0]), quad([-0.75, 0, -2], [-0.75, 0, 0], [-0.75, 1.7, 0], [-0.75, 1.7, -2]));
    face(roof, quad([1, 1.5, 0.24], [1, 1.5, -2.2], [0, 2.74, -2.2], [0, 2.74, 0.24]), quad([-1, 1.5, -2.2], [-1, 1.5, 0.24], [0, 2.74, 0.24], [0, 2.74, -2.2]));
    m.add('hierro', new THREE.PlaneGeometry(0.98, 1.24).translate(0, 0.92, 0.06));
    for (const k of [-1, 1]) m.add('luz', new THREE.PlaneGeometry(0.36, 1.02).translate(k * 0.22, 0.91, 0.12));
    return p.use(m, x, y, z, ry);
  }

  /** Saca las caras que miran hacia esa dirección: las de abajo y las que dan contra una pared no se ven nunca. */
  function strip(p, ...dirs) {
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (const [mat, list] of Object.entries(p.parts)) p.parts[mat] = list.map((geo) => {
      const at = geo.attributes.position, keep = [];
      for (let i = 0; i < at.count; i += 3) {
        a.fromBufferAttribute(at, i);
        b.fromBufferAttribute(at, i + 1).sub(a);
        c.fromBufferAttribute(at, i + 2).sub(a);
        b.cross(c).normalize();
        if (!dirs.some(([x, y, z]) => b.x * x + b.y * y + b.z * z > 0.97)) keep.push(i, i + 1, i + 2);
      }
      const out = new THREE.BufferGeometry();
      for (const [name, { array, itemSize }] of Object.entries(geo.attributes)) out.setAttribute(name, new THREE.Float32BufferAttribute(keep.flatMap((i) => [...array.subarray(i * itemSize, (i + 1) * itemSize)]), itemSize));
      return out;
    }).filter((geo) => geo.attributes.position.count);
    for (const [mat, list] of Object.entries(p.parts)) if (!list.length) delete p.parts[mat];
    return p;
  }
  const lighten = (set) => Object.fromEntries(Object.entries(set).map(([k, make]) => [k, () => strip(make(), [0, -1, 0])]));

  const homes = {
    /** Casa skaa: planta baja de piedra y un piso de madera que vuela sobre la calle. */
    pobre: () => {
      const p = walls(new Pieza(), 'zocalo', 7.6, 5.7, 0);
      walls(belt(p, 8.2, 6.3, F), 'casa', 8.2, 6.3, F);
      gable(p, 8.2, 6.3, F * 2, 4.7, { roof: 'teja', wallMat: 'tabla' });
      p.along('teja', [[0, 2.72], [1.5, 2.2], [1.5, 2.05], [0, 2.5]], -3.4, -0.6, 0, 0, 2.85);
      return chimney(door(p, -2, 2.9), 2.6, F * 2, -1.3, 5.7);
    },
    /** Choza de tablones, con un cobertizo al costado. */
    choza: () => {
      const p = new Pieza().box('tabla', 6.4, 3.1, 5.6);
      gable(p, 5.6, 6.4, 3.1, 3.3, { roof: 'teja', wallMat: 'tabla', ry: Math.PI / 2 });
      p.box('madera', 1, 0.9, 0.12, 1.6, 1.1, 2.8).box('luz', 0.7, 0.62, 0.1, 1.6, 1.24, 2.84);
      p.box('tabla', 2.8, 2.1, 4.2, 4.5, 0, -0.5).along('teja', [[-1.7, 3], [1.8, 2.15], [1.8, 1.95], [-1.7, 2.7]], -2.6, 2, 4.7, 0, -0.1, Math.PI / 2);
      return door(p, -1.3, 2.84, 1.1, 2);
    },
    /** Casa de inquilinos: cuatro pisos, cada uno un poco más salido que el de abajo. */
    vivienda: () => {
      const p = walls(new Pieza(), 'zocalo', 6.6, 6.4, 0);
      walls(belt(p, 7.2, 7, F), 'casa', 7.2, 7, F, 2);
      walls(belt(p, 7.8, 7.6, F * 3), 'casa', 7.8, 7.6, F * 3);
      gable(p, 7.8, 7.6, F * 4, 5.3, { roof: 'teja', wallMat: 'tabla' });
      walls(p, 'zocalo', 3.6, 4.8, 0, 1, { x: 5.2, z: -0.8, skip: [3] });
      walls(belt(p, 3.6, 4.8, F, 'madera', 0.3, 5.2, -0.8), 'casa', 3.6, 4.8, F, 2, { x: 5.2, z: -0.8, skip: [3] });
      p.along('teja', [[-1.7, F * 3 + 1.5], [2.3, F * 3 - 0.2], [2.3, F * 3 - 0.45], [-1.7, F * 3 + 1.1]], -2.8, 2.8, 5.1, 0, -0.8, Math.PI / 2);
      return chimney(door(p, 0, 3.25), -2.4, F * 4, -1.6, 7, 1.1, 'ladrillo', 2);
    },
    /** Angosta y altísima, con el frente en punta. */
    angosta: () => {
      const p = walls(new Pieza(), 'zocalo', 4.4, 7.2, 0);
      walls(belt(p, 4.8, 7.7, F), 'casa', 4.8, 7.7, F, 2);
      walls(belt(p, 5.3, 8.2, F * 3), 'casa', 5.3, 8.2, F * 3, 2);
      gable(p, 8.2, 5.3, F * 5, 5, { ry: Math.PI / 2, roof: 'teja', wallMat: 'tabla', over: 0.55 });
      p.box('madera', 1, 1.3, 0.14, 0, F * 5 + 0.9, 4.1).box('luz', 0.7, 1, 0.12, 0, F * 5 + 1.05, 4.15);
      return chimney(door(p, 0.9, 3.65), 1.5, F * 5, -2, 6.4);
    },
    /** Casa de comerciante: piedra, balcón cerrado en el medio y buhardillas. */
    comerciante: () => {
      const p = walls(new Pieza(), 'zocalon', 10, 8, 0);
      walls(p.box('claro', 10.5, 0.36, 8.5, 0, F - 0.2), 'casona', 10, 8, F, 2);
      p.box('claro', 10.7, 0.4, 8.7, 0, F * 3 - 0.1);
      gable(p, 10, 8, F * 3 + 0.3, 6.6, { wallMat: 'lisa', over: 0.45 });
      walls(p.box('claro', 3.8, 0.4, 1.9, 0, F - 0.2, 4.5), 'casona', 3.6, 1.8, F + 0.2, 2, { z: 4.4, skip: [2] });
      gable(p, 3.2, 3.6, F * 3 + 0.2, 3, { ry: Math.PI / 2, wallMat: 'lisa', over: 0.3, z: 3.7 });
      for (const k of [-1, 1]) dormer(p, k * 3.3, F * 3 + 1.1, 3.5);
      door(p, 0, 4.05, 1.5, 2.3);
      return chimney(chimney(p, 4.3, F * 3, -1, 8, 1.1, 'piedra', 2), -4.3, F * 3, 1, 7.6, 1.1, 'piedra', 2);
    },
    /** Casa noble, con mansarda. */
    casona: () => {
      const p = walls(new Pieza(), 'zocalon', 9.2, 9.2, 0);
      walls(p.box('claro', 9.7, 0.36, 9.7, 0, F - 0.2), 'casona', 9.2, 9.2, F, 3);
      p.box('claro', 10, 0.6, 10, 0, F * 4 - 0.1);
      p.loft('pizarra', oct(9.5, 9.5), F * 4 + 0.5, oct(5.4, 5.4), F * 4 + 5.2);
      p.box('hierro', 5.7, 0.22, 5.7, 0, F * 4 + 5.1);
      for (let f = 0; f < 4; f++) {
        const a = (f * Math.PI) / 2;
        for (const u of f % 2 ? [0] : [-1.7, 1.7]) dormer(p, Math.sin(a) * 4.3 + u * Math.cos(a), F * 4 + 0.8, Math.cos(a) * 4.3 - u * Math.sin(a), a);
      }
      needle(p, 'hierro', 0, F * 4 + 5.2, 0, 0.3, 3.6, bare ? 0 : 1);
      if (!bare) {
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cone(p, 'pizarra', a * 4.35, F * 4 + 0.5, b * 4.35, 0.5, 4.6);
        p.box('claro', 2.6, 0.4, 1.6, 0, 2.75, 5.3);
        for (const k of [-1, 1]) p.box('claro', 0.34, 2.75, 0.34, k * 1.05, 0, 5.8);
        door(p, 0, 4.66, 1.5, 2.4);
      }
      return chimney(p, 2.9, F * 4 + 1, -3, 7, 1.1, 'piedra', 2);
    },
    /** Tienda con vidriera y toldo; arriba vive el dueño. */
    tienda: () => {
      const p = walls(new Pieza(), 'zocalon', 8, 7, 0);
      walls(belt(p, 8.4, 7.4, F), 'casa', 8.4, 7.4, F, 2);
      gable(p, 8.4, 7.4, F * 3, 5, { wallMat: 'tabla' });
      p.along('tela', [[3.7, 2.62], [5.5, 1.95], [5.5, 1.85], [3.7, 2.45]], -3.3, 1.7);
      p.box('puerta', 5, 2.25, 0.3, -0.8, 0, 3.5);
      for (let i = 0; i < 3; i++) p.box('luz', 1.3, 1.05, 0.12, -2.4 + i * 1.6, 0.85, 3.64);
      dormer(door(p, 3, 3.55), 0, F * 3 + 0.8, 3.3, 0, 'tabla', 'pizarra');
      return chimney(p, 2.6, F * 3, -1.6, 6);
    },
    torre: () => {
      const p = walls(new Pieza(), 'zocalon', 5.2, 5.2, 0);
      walls(p.box('claro', 5.6, 0.36, 5.6, 0, F - 0.2), 'casona', 5, 5, F, 7);
      p.box('claro', 5.8, 0.6, 5.8, 0, F * 8);
      for (const y of [F * 3, F * 5.02]) p.box('claro', 5.3, 0.3, 5.3, 0, y - 0.15);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cone(p, 'pizarra', a * 2.4, F * 8 + 0.6, b * 2.4, 0.5, 5);
      return needle(door(p, 0, 2.66), 'pizarra', 0, F * 8 + 0.6, 0, 2.2, 15, 3);
    },
  };

  /* ---------- lo que sólo se ve de cerca ---------- */

  /** Alféizares (y dinteles) en su lugar, una por ventana. */
  function sills(p, w, d, y, floors, mat = 'madera', { faces = [0, 1, 2, 3], x = 0, z = 0 } = {}) {
    [[0, 1, w, d / 2], [1, 0, d, w / 2], [0, -1, w, d / 2], [-1, 0, d, w / 2]].forEach(([nx, nz, len, off], f) => {
      if (!faces.includes(f)) return;
      const n = Math.max(1, Math.round(len / COL)), ry = Math.atan2(nx, nz);
      for (let j = 0; j < floors; j++) for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n - 0.5) * len;
        p.box(mat, 1.12, 0.12, 0.26, x + nx * (off + 0.1) + nz * u, y + j * F + (mat === 'madera' ? 0.98 : 0.8), z + nz * (off + 0.1) - nx * u, ry);
      }
    });
    return p;
  }
  /** Las tablas que rematan el frente de un techo a dos aguas. */
  function barge(p, w, d, y, rise, over = 0.8, ry = 0, z = 0) {
    const k = rise / (d / 2), e = d / 2 + over, m = new Pieza();
    for (const s of [-1, 1]) for (const f of [-1, 1]) {
      const x = s * (w / 2 + over * 0.7 + 0.04);
      m.beam('madera', [x, -over * k - 0.02, f * e], [x, rise + 0.1, 0], 0.15);
    }
    m.box('madera', w + over * 1.4, 0.2, 0.34, 0, rise + 0.5, 0);
    return p.use(m, 0, y, z, ry);
  }
  const barrel = (p, x, z, s = 1) => p.lathe('madera', [[0.3, 0], [0.38, 0.45], [0.31, 0.92], [0, 0.93]].map(([a, b]) => [a * s, b * s]), x, 0, z, 7).lathe('hierro', [[0.36, 0.2], [0.385, 0.32]].map(([a, b]) => [a * s, b * s]), x, 0, z, 7);
  const crate = (p, x, z, s = 0.8, ry = 0, y = 0) => p.box('tabla', s, s * 0.8, s, x, y, z, ry);
  function logs(p, x, z, n = 4) {
    for (let j = 0; j < 3; j++) for (let i = 0; i < n - j; i++) p.add('madera', new THREE.CylinderGeometry(0.15, 0.15, 1.1, 5).rotateX(Math.PI / 2), place(x + (i + j / 2) * 0.31, 0.15 + j * 0.26, z));
    return p;
  }
  /** Marco, escalón y farolito de una puerta. */
  function porch(p, x, z, w = 1.15, h = 2.15, mat = 'madera') {
    for (const k of [-1, 1]) p.box(mat, 0.18, h + 0.1, 0.3, x + k * (w / 2 + 0.08), 0, z + 0.08);
    p.box(mat, w + 0.6, 0.22, 0.4, x, h + 0.02, z + 0.1).box('claro', w + 0.5, 0.18, 0.6, x, 0, z + 0.4);
    return p.box('hierro', 0.07, 0.07, 0.5, x + w / 2 + 0.4, h + 0.02, z + 0.2).box('luz', 0.2, 0.3, 0.2, x + w / 2 + 0.4, h - 0.32, z + 0.4).box('hierro', 0.28, 0.07, 0.28, x + w / 2 + 0.4, h - 0.02, z + 0.4);
  }
  /** Letrero colgado de un brazo de hierro. */
  const sign = (p, x, y, z) => p.box('hierro', 0.08, 0.08, 1.4, x, y, z + 0.6).box('puerta', 0.1, 0.8, 0.95, x, y - 0.95, z + 0.75).box('claro', 0.14, 0.34, 0.4, x, y - 0.72, z + 0.75);

  const trims = {
    pobre: () => {
      const p = sills(new Pieza(), 8.2, 6.3, F, 1);
      barge(p, 8.2, 6.3, F * 2, 4.7);
      porch(p, -2, 2.95);
      for (let i = 0; i < 5; i++) p.box('madera', 0.2, 0.2, 0.6, -3.6 + i * 1.8, F - 0.5, 3.05);
      barrel(barrel(p, 0.4, 3.4), 1.2, 3.55, 0.85);
      return logs(crate(p, 3, 3.5, 0.8, 0.4), 4.3, -1.4);
    },
    choza: () => {
      const p = barge(new Pieza(), 5.6, 6.4, 3.1, 3.3, 0.8, Math.PI / 2);
      for (const [x, y, z, ry] of [[-2, 4.2, 1.2, 0.2], [1.7, 4.6, -0.8, -0.3]]) p.add('tabla', new THREE.BoxGeometry(1.3, 0.1, 1.1).rotateZ(x < 0 ? 0.8 : -0.8), place(x, y, z, ry));
      porch(p, -1.3, 2.86, 1.1, 2);
      for (let i = 0; i < 6; i++) p.box('madera', 0.12, 1.1 + (i % 2) * 0.12, 0.1, 3.4 + i * 0.5, 0, 2.6);
      p.box('madera', 3, 0.1, 0.08, 4.6, 0.75, 2.66);
      return barrel(logs(p, 3.6, 2, 5), 0.3, 3.3);
    },
    vivienda: () => {
      const p = sills(new Pieza(), 7.2, 7, F, 2, 'madera', { faces: [0, 2, 3] });
      sills(p, 7.8, 7.6, F * 3, 1);
      barge(p, 7.8, 7.6, F * 4, 5.3);
      porch(p, 0, 3.3);
      // galería de madera en el fondo, con ropa tendida
      for (const j of [1, 2]) {
        p.box('tabla', 6.4, 0.16, 1.3, 0, F * j + 0.1, -4.14).box('madera', 6.4, 0.1, 0.1, 0, F * j + 1.1, -4.7);
        for (let i = 0; i < 5; i++) p.box('madera', 0.12, F, 0.12, -3.1 + i * 1.55, F * (j - 1) + (j > 1 ? 0.2 : 0), -4.68);
      }
      for (let i = 0; i < 4; i++) p.box('trapo', 0.7, 0.9 - (i % 2) * 0.25, 0.04, -2.4 + i * 1.3, F * 2 + 0.32 + (i % 2) * 0.25, -4.78);
      return barrel(crate(crate(p, -2.6, 3.7, 0.85, 0.3), -2.5, 3.7, 0.6, 0.9, 0.68), 2.2, 3.7);
    },
    angosta: () => {
      const p = sills(new Pieza(), 4.8, 7.7, F, 2);
      sills(p, 5.3, 8.2, F * 3, 2);
      barge(p, 8.2, 5.3, F * 5, 5, 0.55, Math.PI / 2);
      porch(p, 0.9, 3.7);
      p.box('madera', 0.24, 0.24, 1.6, 0, F * 5 + 3, 4.8).box('hierro', 0.05, 1.4, 0.05, 0, F * 5 + 1.7, 5.4); // la viga para subir bultos
      return barrel(p, -1.3, 4.1);
    },
    comerciante: () => {
      const p = sills(new Pieza(), 10, 8, F, 2, 'claro', { faces: [1, 2, 3] });
      sills(p, 3.6, 1.8, F + 0.2, 2, 'claro', { faces: [0], z: 4.4 });
      porch(p, 0, 4.1, 1.5, 2.3, 'claro');
      for (const k of [-1, 1]) {
        for (let i = 0; i < 6; i++) p.box('hierro', 0.07, 1.2, 0.07, k * (2.1 + i * 0.5), 0, 5.2);
        p.box('hierro', 2.7, 0.07, 0.07, k * 3.35, 1.05, 5.2).box('claro', 0.4, 1.5, 0.4, k * 1.75, 0, 5.2);
      }
      return p.box('claro', 10.9, 0.16, 0.16, 0, F * 3 + 6.95, 0);
    },
    casona: () => {
      const p = sills(new Pieza(), 9.2, 9.2, F, 3, 'claro');
      for (let i = 0; i < 3; i++) p.box(i % 2 ? 'claro' : 'piedra', 2.6, 0.45 - i * 0.15, 0.4, 0, 0, 6.2 + i * 0.4);
      for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        for (let i = 0; i < 7; i++) p.box('hierro', 0.08, 0.8, 0.08, a * 2.75 + (a ? 0 : -2.7 + i * 0.9), F * 4 + 5.3, b * 2.75 + (b ? 0 : -2.7 + i * 0.9));
        p.box('hierro', a ? 0.08 : 5.5, 0.08, b ? 0.08 : 5.5, a * 2.75, F * 4 + 6, b * 2.75);
      }
      for (const k of [-1, 1]) p.box('hierro', 0.1, 0.1, 0.6, k * 1.4, 2.3, 4.9).box('luz', 0.3, 0.45, 0.3, k * 1.4, 1.8, 5.1);
      return p;
    },
    tienda: () => {
      const p = sills(new Pieza(), 8.4, 7.4, F, 2);
      barge(p, 8.4, 7.4, F * 3, 5);
      porch(p, 3, 3.6);
      sign(p, 1.95, F + 0.9, 3.7);
      p.box('tabla', 4.4, 0.7, 0.9, -0.8, 0, 4.2);
      for (let i = 0; i < 5; i++) p.box(['tela', 'claro', 'ladrillo', 'trapo', 'tela'][i], 0.6, 0.22, 0.55, -2.4 + i * 0.8, 0.7, 4.2, i * 0.3);
      return barrel(crate(p, -4.4, 4, 0.8, 0.3), -3.7, 4.6, 0.8);
    },
    torre: () => porch(sills(new Pieza(), 5, 5, F, 7, 'claro'), 0, 2.72),
  };

  const near = Object.fromEntries(Object.entries(trims).map(([k, make]) => [k, () => {
    const p = make();
    for (const [x, y, z] of homes[k]().pots ?? []) p.add('ladrillo', new THREE.CylinderGeometry(0.14, 0.19, 0.75, 6, 1, true).translate(0, 0.36, 0), place(x, y, z));
    return p;
  }]));
  const plain = Object.fromEntries(Object.entries(homes).map(([k, make]) => [k, () => {
    bare = true;
    const p = make();
    bare = false;
    return p;
  }]));
  return { homes: lighten(homes), plain: lighten(plain), trims: lighten(near), barrel, crate, logs };
}
