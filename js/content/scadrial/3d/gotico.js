/**
 * Las piezas del Imperio Final, según la lámina de referencia del proyecto:
 * piedra con hollín, pizarra, agujas, arbotantes y vitrales encendidos.
 *
 * `gothic(THREE, air)` devuelve los materiales y una función por pieza. Las de
 * la ciudad miden en metros aproximados (una casa ≈ 8), con la base en y = 0 y
 * el frente hacia +z; `palace` mide en las unidades de ../kredik-layout.js.
 */
import { canvasTexture } from '../../../views/scene3d.js';
import { rng, makeNoise3 } from '../../../art/random.js';
import { toolkit, blocks, flagstones, earth, scaled, oct, ngon } from '../../../art/piezas3d.js';
import { HILL, THRONE, SANCTUM, ENTRY, SPIRES, HALLS } from '../kredik-layout.js';

const GLASS = ['#c8322c', '#7a4ae0', '#f08a24', '#f6b63c', '#4a58d8', '#b02c58', '#e85a24'];

/* ---------- texturas ---------- */

/** Vitral en punta: gajos de colores con nervaduras de plomo. */
function stainedGlass(THREE, seed) {
  const r = rng(seed);
  return canvasTexture(THREE, 128, 256, (g, w, h) => {
    g.fillStyle = '#0c080a';
    g.fillRect(0, 0, w, h);
    const cols = 6, rows = 13, cw = w / cols, ch = h / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      // el centro de cada paño, más cálido
      const warm = Math.abs(i - 2.5) < 1.2;
      const c = GLASS[Math.floor(r() * GLASS.length)];
      const x = i * cw + cw / 2, y = j * ch + ch / 2;
      for (const [k, col] of [[1, c], [0.45, warm ? '#ffcf6a' : GLASS[(i + j) % GLASS.length]]]) {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(x, y - (ch / 2 - 1) * k);
        g.lineTo(x + (cw / 2 - 1) * k, y);
        g.lineTo(x, y + (ch / 2 - 1) * k);
        g.lineTo(x - (cw / 2 - 1) * k, y);
        g.fill();
      }
      g.fillStyle = GLASS[(i * 3 + j * 5) % GLASS.length];
      g.fillRect(i * cw + 1, j * ch + 1, 4, 4);
      g.fillRect((i + 1) * cw - 5, (j + 1) * ch - 5, 4, 4);
    }
    // parteluces
    g.fillStyle = '#0c080a';
    for (const x of [w / 3, (w * 2) / 3]) g.fillRect(x - 3, 0, 6, h);
    for (const y of [h * 0.36, h * 0.68]) g.fillRect(0, y - 2, w, 5);
  });
}

/** Rosetón. */
function roseGlass(THREE) {
  return canvasTexture(THREE, 256, 256, (g, w) => {
    const c = w / 2;
    g.fillStyle = '#0c080a';
    g.fillRect(0, 0, w, w);
    for (const [r0, r1, n, off] of [[92, 124, 24, 0], [48, 88, 12, 3], [14, 44, 8, 1]]) for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + 0.04, a1 = ((i + 1) / n) * Math.PI * 2 - 0.04;
      g.fillStyle = GLASS[(i * (n === 12 ? 5 : 1) + off) % GLASS.length];
      g.beginPath();
      g.arc(c, c, r1, a0, a1);
      g.arc(c, c, r0, a1, a0, true);
      g.fill();
    }
    g.fillStyle = '#ffd070';
    g.beginPath();
    g.arc(c, c, 11, 0, Math.PI * 2);
    g.fill();
  });
}

/**
 * Pared con dos pisos de ventanas en 8 × 8: la textura y, aparte, sólo las
 * ventanas encendidas (para que brillen).
 */
function wall(THREE, seed, { base, kind, lit = 0.45 }) {
  const r = rng(seed), S = 256;
  const wins = [];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) wins.push([i * 64 + 20, j * 64 + 16, r() < lit]);
  const noise = Array.from({ length: 900 }, () => [r() * S, r() * S, 1 + r() * 9, 1 + r() * 3, r()]);
  const pane = (g, x, y) => {
    g.beginPath();
    if (kind === 'piedra') {
      g.moveTo(x, y + 34);
      g.lineTo(x, y + 10);
      g.quadraticCurveTo(x + 2, y + 3, x + 12, y - 4);
      g.quadraticCurveTo(x + 22, y + 3, x + 24, y + 10);
      g.lineTo(x + 24, y + 34);
    } else g.rect(x + 1, y, 22, 26);
    g.fill();
  };
  const bars = (g, x, y) => {
    g.fillRect(x + 11, y - 4, 2, 38);
    g.fillRect(x, y + 12, 24, 2);
  };
  const map = canvasTexture(THREE, S, S, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    for (const [x, y, w, h, k] of noise) {
      g.fillStyle = `rgba(${k < 0.6 ? '10,6,6' : '255,235,215'},${k < 0.6 ? 0.12 : 0.07})`;
      g.fillRect(x, y, w, h);
    }
    if (kind === 'piedra') {
      for (let y = 0; y < S; y += 16) {
        g.fillStyle = 'rgba(0,0,0,0.22)';
        g.fillRect(0, y, S, 2);
        for (let x = (y / 16) % 2 ? 0 : 16; x < S; x += 32) g.fillRect(x, y, 2, 16);
      }
      g.fillStyle = 'rgba(255,230,210,0.16)';
      for (const y of [58, 122, 186, 250]) g.fillRect(0, y, S, 5);
    } else {
      // entramado de madera sobre el revoque sucio
      g.fillStyle = '#2b1d18';
      for (const y of [0, 56, 64, 120, 128, 184, 192, 248]) g.fillRect(0, y, S, 7);
      for (let x = 0; x < S; x += 64) g.fillRect(x - 4, 0, 8, S);
      g.strokeStyle = '#2b1d18';
      g.lineWidth = 6;
      for (let j = 0; j < 4; j++) for (let i = j % 2; i < 4; i += 2) {
        g.beginPath();
        g.moveTo(i * 64 + 2, j * 64 + 60);
        g.lineTo(i * 64 + 17, j * 64 + 6);
        g.stroke();
      }
    }
    for (const [x, y, on] of wins) {
      g.fillStyle = kind === 'piedra' ? '#1a1314' : '#241713';
      g.fillRect(x - 3, y - 3, 30, kind === 'piedra' ? 40 : 32);
      g.fillStyle = on ? '#5a3f2a' : '#231e21';
      pane(g, x, y);
      g.fillStyle = '#1c1212';
      bars(g, x, y);
    }
  }, { repeat: [1 / 8, 1 / 8] });
  const glow = canvasTexture(THREE, S, S, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, S, S);
    for (const [x, y, on] of wins) if (on) {
      g.fillStyle = r() < 0.75 ? '#ffa53c' : '#ff7a2c';
      pane(g, x, y);
      g.fillStyle = '#000';
      bars(g, x, y);
    }
  }, { repeat: [1 / 8, 1 / 8] });
  map.anisotropy = glow.anisotropy = 8; // de costado, las ventanas siguen separadas
  // Las versiones chicas, que se usan de lejos, van a mano: cada ventana sigue
  // siendo un punto. Promediadas solas, se funden en manchones anaranjados.
  const full = glow.image;
  glow.generateMipmaps = false;
  glow.mipmaps = [full, ...Array.from({ length: 8 }, (_, i) => {
    const n = S >> (i + 1), step = S / n, c = Object.assign(document.createElement('canvas'), { width: n, height: n }), g = c.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, n, n);
    if (step <= 8) {
      g.imageSmoothingQuality = 'high';
      g.drawImage(full, 0, 0, n, n);
      return c;
    }
    g.fillStyle = '#ffa53c';
    g.globalAlpha = { 16: 0.95, 32: 0.62, 64: 0.3 }[step] ?? 0.14;
    if (step > 64) g.fillRect(0, 0, n, n);
    else for (const [x, y, on] of wins) if (on) g.fillRect(Math.floor((x + 12) / step), Math.floor((y + 14) / step), 1, 1);
    return c;
  })];
  return { map, emissiveMap: glow, emissive: '#ffffff', emissiveIntensity: 1.1 };
}

/** El río: agua oscura con el reflejo del cielo encendido. */
function ripples(THREE) {
  const r = rng('go-agua');
  return scaled(canvasTexture(THREE, 256, 128, (g, w, h) => {
    g.fillStyle = '#2c1a1d';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) {
      g.fillStyle = ['#4b2422', '#7d3728', '#1a1215', '#38201f'][Math.floor(r() * 4)];
      g.globalAlpha = 0.25 + r() * 0.5;
      const x = r() * w, y = r() * h, l = 8 + r() * 44;
      for (const o of [0, -w]) g.fillRect(x + o, y, l, 1 + r() * 2);
    }
  }, { repeat: [1, 1] }), 3);
}

/* ---------- el juego de piezas ---------- */

export function gothic(THREE, air) {
  const { Pieza, V, place } = toolkit(THREE);
  const dress = (mat, ash) => air.dress(mat, { ash, soft: true });
  const lam = (o) => new THREE.MeshLambertMaterial(o);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const glow = (map, k = 1.25) => std({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: k, roughness: 0.35 });
  const stone = (color, seed, size, opts) => scaled(blocks(THREE, color, seed, { vary: 0.16, size: 256, ...opts }), size);

  const mats = {
    piedra: dress(lam({ map: stone('#8b8286', 'go-piedra', 7) }), 0.6),
    claro: dress(lam({ map: stone('#a89e9e', 'go-claro', 8, { rows: 4, cols: 2, vary: 0.06 }) }), 0.75),
    muralla: dress(lam({ map: stone('#7f767a', 'go-muralla', 12, { rows: 5, cols: 3 }) }), 0.7),
    pizarra: dress(lam({ map: stone('#5d5c6e', 'go-pizarra', 5, { rows: 7, cols: 5, slate: true }), side: THREE.DoubleSide }), 0.85),
    teja: dress(lam({ map: stone('#6f5f5a', 'go-teja', 5, { rows: 6, cols: 6, slate: true }), side: THREE.DoubleSide }), 0.8),
    ladrillo: dress(lam({ map: stone('#96503f', 'go-ladrillo', 4, { rows: 8, cols: 4, vary: 0.2 }) }), 0.55),
    casa: dress(lam(wall(THREE, 'go-casa', { base: '#a58d7c', kind: 'pobre', lit: 0.27 })), 0.5),
    casona: dress(lam(wall(THREE, 'go-casona', { base: '#918789', kind: 'piedra', lit: 0.34 })), 0.5),
    madera: dress(lam({ color: '#59402f' }), 0.5),
    hierro: dress(lam({ color: '#2c2628' }), 0.35),
    tela: dress(lam({ color: '#a02430', side: THREE.DoubleSide }), 0.25),
    luz: dress(new THREE.MeshBasicMaterial({ color: '#ffb457' }), 0),
    vitral: dress(glow(stainedGlass(THREE, 'go-vitral')), 0),
    roseton: dress(glow(roseGlass(THREE)), 0),
    agua: dress(lam({ map: ripples(THREE), emissive: '#ffffff', emissiveMap: ripples(THREE), emissiveIntensity: 0.55 }), 0),
    losa: dress(lam({ map: scaled(flagstones(THREE, '#8a8080', 'go-losa', 8), 9) }), 0.35),
    // el palacio: piedra negra que apenas brilla con el sol
    negro: dress(std({ map: stone('#544c56', 'go-negro', 2.6, { rows: 6, cols: 3 }), roughness: 0.62, metalness: 0.15 }), 0.3),
    aguja: dress(std({ color: '#464050', roughness: 0.5, metalness: 0.25 }), 0.22),
    roca: dress(lam({ map: scaled(earth(THREE, 'go-roca', '#4a4040', '#8f8280', { layers: 3 }), 9) }), 0.55),
  };

  /* ---------- detalles ---------- */

  /** Arco en punta apoyado en una pared que mira hacia `ry`. */
  function ogive(p, x, y, z, ry, w, h, { fill = 'vitral', frame = 'claro', border = 0.5, depth = 0.5 } = {}) {
    const shape = (hw, hh) => {
      const s = new THREE.Shape();
      s.moveTo(-hw, 0);
      s.lineTo(hw, 0);
      s.lineTo(hw, hh - hw * 1.8);
      s.quadraticCurveTo(hw, hh - hw * 0.6, 0, hh);
      s.quadraticCurveTo(-hw, hh - hw * 0.6, -hw, hh - hw * 1.8);
      return s;
    };
    const m = place(x, y, z, ry);
    if (frame) p.add(frame, new THREE.ExtrudeGeometry(shape(w / 2 + border, h + border * 1.6), { depth, bevelEnabled: false, curveSegments: 3 }), m);
    const geo = new THREE.ShapeGeometry(shape(w / 2, h), 4);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h);
    return p.add(fill, geo.translate(0, 0.1, frame ? depth + 0.04 : 0.06), m, { own: true });
  }

  function ogives(p, n, span, x, y, z, ry, w, h, opts) {
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? (i / (n - 1) - 0.5) * span : 0;
      ogive(p, x + u * Math.cos(ry), y, z - u * Math.sin(ry), ry, w, h, opts);
    }
  }

  /** Ventana angosta y encendida: tres triángulos. */
  function slit(p, x, y, z, ry, w, h, fill = 'luz') {
    const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.78], [0, h], [-w / 2, h * 0.78]].map(([a, b]) => new THREE.Vector2(a, b)));
    return p.add(fill, new THREE.ShapeGeometry(s), place(x, y, z, ry));
  }

  const cone = (p, mat, x, y, z, r, h, n = 4, r1 = 0, ry = n === 4 ? Math.PI / 4 : 0) =>
    p.add(mat, new THREE.CylinderGeometry(r1, r * (n === 4 ? Math.SQRT2 : 1), h, n, 1, true).translate(0, h / 2, 0), place(x, y, z, ry));

  /** Aguja finísima con anillos. `r` es el medio ancho de la base. */
  function needle(p, mat, x, y, z, r, h, rings = 3, n = 4) {
    cone(p, mat, x, y, z, r, h, n, r * 0.05);
    for (let i = 0; i < rings; i++) {
      const k = 0.3 + (0.6 * i) / Math.max(1, rings), rr = r * (1 - k * 0.95);
      cone(p, mat, x, y + h * k, z, rr * 1.12 + Math.min(r * 0.1, 0.32), Math.min(h * 0.02, r * 0.5), n, rr * 0.95 * (n === 4 ? Math.SQRT2 : 1));
    }
    return p;
  }

  /** Pináculo: un pilar cuadrado con su aguja. */
  function pinnacle(p, x, y, z, w, h, mat = 'piedra', tip = 'pizarra') {
    p.box(mat, w, h * 0.45, w, x, y, z);
    p.box(mat, w * 1.35, h * 0.05, w * 1.35, x, y + h * 0.42, z);
    return needle(p, tip, x, y + h * 0.47, z, w * 0.55, h * 0.53, 1);
  }

  /** Arbotante: desde la pared (x, z) baja hacia afuera (+x girado `ry`). */
  function flying(p, x, y, z, ry, run, rise, t = 0.9, mat = 'piedra') {
    const s = new THREE.Shape();
    s.moveTo(0, rise);
    s.lineTo(run, rise * 0.42);
    s.lineTo(run, 0);
    s.quadraticCurveTo(run * 0.75, rise * 0.55, 0, rise * 0.72);
    return p.add(mat, new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -t / 2), place(x, y, z, ry));
  }

  /** Almenas alrededor de un rectángulo. */
  function crenels(p, mat, w, d, y, step = 2.4, h = 1.3, t = 0.8, x = 0, z = 0) {
    for (const [len, off, turn] of [[w, d / 2, 0], [d, w / 2, 1]]) {
      const n = Math.max(2, Math.round(len / step));
      for (let i = 0; i <= n; i++) for (const k of [-1, 1]) {
        const u = (i / n - 0.5) * (len - 0.6);
        if (turn && (i === 0 || i === n)) continue;
        p.box(mat, turn ? t : step * 0.52, h, turn ? step * 0.52 : t, x + (turn ? k * (off - t / 2) : u), y, z + (turn ? u : k * (off - t / 2)));
      }
    }
    return p;
  }

  /** Techo a dos aguas a lo largo de x, con el triángulo del frente en `wallMat`. */
  function gable(p, w, d, y, rise, { roof = 'pizarra', wallMat = 'piedra', over = 0.8, x = 0, z = 0, ry = 0, t = 0.35, crest = false } = {}) {
    const m = new Pieza(), k = rise / (d / 2), e = d / 2 + over;
    m.along(wallMat, [[d / 2, 0], [-d / 2, 0], [0, rise]], -w / 2, w / 2);
    m.along(roof, [[e, -over * k], [0, rise], [-e, -over * k], [-e, -over * k + t], [0, rise + t * 1.6], [e, -over * k + t]], -w / 2 - over * 0.7, w / 2 + over * 0.7);
    if (crest) {
      m.box('hierro', w, 0.5, 0.15, 0, rise + t);
      for (let i = 0; i <= crest; i++) cone(m, 'hierro', (i / crest - 0.5) * w, rise + t + 0.4, 0, 0.16, i % crest ? 1.1 : 2.6);
    }
    return p.use(m, x, y, z, ry);
  }

  /** Torre cuadrada con remate en aguja. */
  function tower(p, x, z, w, h, cap, { mat = 'piedra', roof = 'pizarra', y = 0, lights = 1, corners = true, battlement = false } = {}) {
    p.loft(mat, oct(w * 1.12, w * 1.12), y, oct(w, w), y + h * 0.16, x, z, { cap: false });
    p.prism(mat, oct(w, w), y + h * 0.16, h * 0.84, x, z);
    for (const k of [0.45, 0.94]) p.box('claro', w * 1.12 + 0.3, h * 0.025 + 0.3, w * 1.12 + 0.3, x, y + h * k, z);
    if (battlement) crenels(p, mat, w * 1.12, w * 1.12, y + h, w / 3.4, w * 0.16, w * 0.14, x, z);
    needle(p, roof, x, y + h, z, w * (battlement ? 0.4 : 0.52), cap, 2);
    if (corners) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) pinnacle(p, x + a * w * 0.48, y + h * 0.9, z + b * w * 0.48, w * 0.16, h * 0.1 + cap * 0.38, mat, roof);
    for (let i = 0; i < lights; i++) for (let f = 0; f < 4; f++) {
      const a = (f * Math.PI) / 2, yy = y + h * (0.55 + (0.3 * i) / Math.max(1, lights - 1 || 1));
      slit(p, x + Math.sin(a) * (w / 2 + 0.06), yy, z + Math.cos(a) * (w / 2 + 0.06), a, w * 0.2, Math.min(h * 0.14, w * 0.75));
    }
    return p;
  }

  function banner(p, x, y, z, ry, w = 1.6, h = 6) {
    const s = new THREE.Shape([[-w / 2, 0], [-w / 2, -h], [0, -h - w * 0.6], [w / 2, -h], [w / 2, 0]].map(([a, b]) => new THREE.Vector2(a, b)));
    return p.add('tela', new THREE.ShapeGeometry(s), place(x, y, z, ry));
  }

  const stairs = (p, w, rise, run, z, steps = 6, x = 0, ry = 0) => {
    const s = new Pieza();
    for (let i = 0; i < steps; i++) s.box(i % 2 ? 'claro' : 'piedra', w, rise * (1 - i / steps), run / steps, 0, 0, (run / steps) * (i + 0.5));
    for (const k of [-1, 1]) s.box('piedra', 0.8, rise + 0.6, run * 0.4, k * (w / 2 + 0.4), 0, run * 0.2);
    return p.use(s, x, 0, z, ry);
  };

  /** Muro de patio con su verja (pieza 07), en un rectángulo; la entrada mira a +z. */
  function yard(p, w, d, h = 3.2) {
    for (const k of [-1, 1]) {
      p.box('piedra', 0.9, h, d, (k * w) / 2, 0, 0);
      p.box('piedra', w / 2 - 4, h, 0.9, k * (w / 4 + 2), 0, d / 2);
      for (const z of [-d / 2, d / 2]) pinnacle(p, (k * w) / 2, 0, z, 1.7, h * 2.1);
      pinnacle(p, k * 4, 0, d / 2, 1.5, h * 2);
    }
    p.box('piedra', w, h, 0.9, 0, 0, -d / 2);
    for (let i = -3; i <= 3; i++) p.box('hierro', 0.18, h * (1.15 - Math.abs(i) * 0.06), 0.18, i * 0.95, 0, d / 2);
    return p.box('hierro', 6.6, 0.2, 0.15, 0, h * 0.7, d / 2);
  }

  /* ---------- las fortalezas de las grandes casas ---------- */

  /** 04: una catedral de vitrales con arbotantes. */
  function keepNave() {
    const p = new Pieza(), H = 22, W = 13, D = 30;
    p.box('claro', W + 15, 1.2, D + 7);
    p.box('piedra', W, H, D, 0, 1.2);
    gable(p, D, W, H + 1.2, 13, { ry: Math.PI / 2, crest: 10 });
    for (const k of [-1, 1]) {
      // naves laterales
      p.box('piedra', 5, 9, D - 3, k * (W / 2 + 2.5), 1.2);
      p.along('pizarra', [[2.8, 0], [-2.6, 3.4], [-2.6, 0]].map(([a, b]) => [a, b]), -(D - 3) / 2, (D - 3) / 2, k * (W / 2 + 2.6), 10.2, 0, (k * Math.PI) / 2);
      for (let i = 0; i < 5; i++) {
        const z = (i / 4 - 0.5) * (D - 5);
      if (i < 4) ogive(p, k * (W / 2), 13.5, z + 3.1, (k * Math.PI) / 2, 2.6, 8.6, { depth: 0.35 });
      if (i < 4) ogive(p, k * (W / 2 + 5), 3, z + 3.1, (k * Math.PI) / 2, 2, 5, { depth: 0.3 });
        flying(p, k * (W / 2), 11, z, k > 0 ? 0 : Math.PI, 6.4, 9.5);
        p.box('piedra', 1.8, 13, 1.7, k * (W / 2 + 6.3), 1.2, z);
        pinnacle(p, k * (W / 2 + 6.3), 13, z, 1.5, 9);
      }
      // torres del frente y del fondo
      tower(p, k * (W / 2 + 0.6), D / 2 - 0.6, 3.8, 28, 13, { y: 1.2 });
      tower(p, k * (W / 2 + 0.2), -D / 2 + 0.4, 3, 23, 10, { y: 1.2, lights: 0 });
      banner(p, k * 5.1, 16, D / 2 + 1.5, 0, 1.4, 7);
    }
    // el gran ventanal con el rosetón encima
    ogive(p, 0, 8.4, D / 2, 0, 7, 13.5, { border: 0.7, depth: 0.6 });
    p.add('roseton', new THREE.CircleGeometry(3, 28), place(0, 26, D / 2 + 0.12), { own: true });
    p.add('claro', new THREE.TorusGeometry(3.2, 0.4, 5, 24), place(0, 26, D / 2 + 0.1));
    ogive(p, 0, 1.2, D / 2 + 0.6, 0, 3, 6, { fill: 'luz' });
    stairs(p, 8, 1.2, 4.5, D / 2 + 3.5, 4);
    return yard(p, 40, 50);
  }

  /** 05: terrazas almenadas alrededor de una torre. */
  function keepTiers() {
    const p = new Pieza();
    p.loft('piedra', oct(37, 37), 0, oct(33, 33), 3);
    [[27, 25, 3, 11], [19, 17.4, 14, 9], [11.5, 10.5, 23, 8]].forEach(([a, b, y, h], i) => {
      p.loft('piedra', oct(a, a), y, oct(b, b), y + h);
      p.box('claro', b + 0.9, 0.9, b + 0.9, 0, y + h - 0.7);
      crenels(p, 'piedra', b + 0.6, b + 0.6, y + h, 2.2, 1.3);
      for (let f = 0; f < 4; f++) {
        const ry = (f * Math.PI) / 2, off = (a + b) / 4 + 0.35, n = 5 - i * 2;
        for (let j = 0; j < n; j++) {
          const u = n > 1 ? (j / (n - 1) - 0.5) * b * 0.66 : 0;
          const X = Math.sin(ry) * off + u * Math.cos(ry), Z = Math.cos(ry) * off - u * Math.sin(ry);
          if (i < 2 && j % 2) banner(p, X, y + h * 0.78, Z, ry, 1.5, 4.6);
          else ogive(p, X, y + h * 0.28, Z, ry, 1.5, h * 0.42, { fill: 'luz', border: 0.35, depth: 0.3 });
        }
        const c = ry + Math.PI / 4;
        tower(p, Math.sin(c) * 20.5, Math.cos(c) * 20.5, 5, 17, 6.5, { corners: false, battlement: true });
        tower(p, Math.sin(c) * 11.6, Math.cos(c) * 11.6, 2.4, 9, 5, { y: 14, corners: false, lights: 0 });
      }
    });
    tower(p, 0, 0, 5.6, 14, 9, { y: 31, battlement: true });
    return stairs(p, 9, 3, 6, 16.5, 7);
  }

  /** 06: una torre altísima entre pináculos. */
  function keepSpire() {
    const p = new Pieza();
    p.box('claro', 31, 1.4, 31);
    p.box('piedra', 20, 15, 20, 0, 1.4);
    crenels(p, 'piedra', 20.6, 20.6, 16.4, 2.3, 1.3);
    p.loft('piedra', oct(13, 13), 16, oct(11, 11), 46);
    p.box('claro', 12.4, 0.9, 12.4, 0, 30);
    p.box('claro', 12.6, 1, 12.6, 0, 45.4);
    crenels(p, 'piedra', 12.6, 12.6, 46.4, 2, 1.5);
    p.prism('piedra', oct(7.4, 7.4, 1.6), 46, 10);
    needle(p, 'pizarra', 0, 56, 0, 3.4, 17, 3);
    for (let f = 0; f < 4; f++) {
      const ry = (f * Math.PI) / 2, s = Math.sin(ry), c = Math.cos(ry);
      ogive(p, s * 6.4, 19, c * 6.4, ry, 3.4, 10, { depth: 0.4 });
      ogives(p, 2, 4.4, s * 5.9, 33, c * 5.9, ry, 1.6, 8, { fill: 'luz', border: 0.35, depth: 0.3 });
      ogives(p, 3, 12, s * 10, 4, c * 10, ry, 2.2, 8, { depth: 0.35 });
      slit(p, s * 3.78, 48.5, c * 3.78, ry, 1.6, 5);
      const k = ry + Math.PI / 4, sx = Math.sin(k), cz = Math.cos(k);
      tower(p, sx * 14.6, cz * 14.6, 4, 24, 12, {});
      pinnacle(p, sx * 7.6, 45, cz * 7.6, 1.7, 13);
      pinnacle(p, sx * 5, 55, cz * 5, 1, 8);
      flying(p, sx * 7.4, 17, cz * 7.4, k - Math.PI / 2, 9, 12, 1.1);
      for (const u of [-5, 5]) pinnacle(p, s * 13.5 + u * c, 1.4, c * 13.5 - u * s, 1.5, 17);
    }
    return stairs(p, 6, 1.4, 4, 15.5, 4);
  }

  /* ---------- los cantones del Ministerio de Acero ---------- */

  /** 08: una mole de columnas sin ventanas, sólo rendijas de fuego. */
  function religious() {
    const p = new Pieza();
    p.box('claro', 38, 1.5, 30);
    p.box('claro', 34, 1.2, 27, 0, 1.5);
    const mass = (w, h, d, x, z) => {
      p.loft('piedra', oct(w * 1.04, d * 1.04), 2.7, oct(w, d), h, x, z);
      p.box('claro', w + 1.2, 1.1, d + 1.2, x, h - 0.4, z);
    };
    mass(10, 36, 12, 0, -3);
    mass(18, 28, 14, 0, -2);
    mass(27, 20, 16, 0, -1);
    p.loft('pizarra', oct(10.6, 12.6), 36.7, oct(0.6, 0.6), 42, 0, -3);
    needle(p, 'hierro', 0, 41.6, -3, 0.5, 7, 2);
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) {
      p.column(k * (4.2 + i * 2.7), 2.7, 9.4, 16.6, 0.8, { cap: 'claro' });
      p.box('luz', 0.7, 9, 0.2, k * (5.5 + i * 2.7), 3, 7.4);
    }
    p.box('claro', 27, 2, 5, 0, 19.3, 8.4);
    ogive(p, 0, 2.7, 7.4, 0, 3.4, 12, { fill: 'luz' });
    for (const k of [-1, 1]) for (let i = 0; i < 5; i++) p.box('claro', 1, 17, 1, k * 14.2, 2.7, -7 + i * 3);
    return stairs(p, 14, 2.7, 5, 13.5, 6);
  }

  /** 09: la sede administrativa, larga, con escalinata. */
  function office() {
    const p = new Pieza();
    p.box('claro', 42, 2, 17);
    p.box('piedra', 38, 14, 13, 0, 2);
    p.box('claro', 39, 0.8, 14, 0, 8.6);
    crenels(p, 'piedra', 39, 14, 16, 2.4, 1.2);
    gable(p, 36, 11, 16, 6.5, { crest: 9 });
    for (const z of [-1, 1]) {
      const ry = z > 0 ? 0 : Math.PI;
      ogives(p, 9, 30, 0, 3.4, z * 6.5, ry, 1.9, 4.6, { fill: 'luz', border: 0.35, depth: 0.3 });
      ogives(p, 9, 30, 0, 9.8, z * 6.5, ry, 1.9, 5, { fill: 'luz', border: 0.35, depth: 0.3 });
      for (let i = 0; i < 10; i++) pinnacle(p, (i / 9 - 0.5) * 33.6, 14, z * 7, 0.9, 6);
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      tower(p, x * 19, z * 6.5, 5, 19, 7, { battlement: true, corners: false });
      banner(p, x * 19, 14, z * 9.1, z > 0 ? 0 : Math.PI, 1.8, 7);
    }
    p.box('piedra', 8, 21, 4, 0, 2, 5.6);
    gable(p, 4.4, 8, 23, 6, { ry: Math.PI / 2, z: 5.6 });
    ogive(p, 0, 2, 7.6, 0, 3.6, 8, { fill: 'luz' });
    p.add('roseton', new THREE.CircleGeometry(2.2, 24), place(0, 18, 7.75), { own: true });
    return stairs(p, 12, 2, 7, 8.5, 6);
  }

  /** Un edificio con cúpula grande y cuatro chicas. */
  function domed() {
    const p = new Pieza();
    p.box('claro', 28, 1.6, 28);
    p.box('piedra', 23, 11, 23, 0, 1.6);
    p.box('claro', 24.2, 1, 24.2, 0, 12.2);
    const cupola = (x, z, r, y, h) => {
      p.prism('piedra', ngon(r, 16), y, h, x, z);
      p.prism('claro', ngon(r * 1.1, 16), y + h - r * 0.12, r * 0.14, x, z);
      p.dome('pizarra', r * 1.02, y + h, 1.12, x, z, { ribs: r > 4 ? 12 : 0, ribMat: 'claro' });
      p.prism('claro', ngon(r * 0.24, 8), y + h + r * 1.05, r * 0.5, x, z);
      needle(p, 'pizarra', x, y + h + r * 1.5, z, r * 0.24, r * 1.7, 2, 8);
      const n = r > 4 ? 16 : 6;
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) / n) * Math.PI * 2;
        slit(p, x + Math.sin(a) * (r * 0.99 + 0.08), y + h * 0.3, z + Math.cos(a) * (r * 0.99 + 0.08), a, r * 0.14, h * 0.42);
      }
    };
    cupola(0, 0, 8, 13, 9);
    for (const a of [-1, 1]) for (const b of [-1, 1]) cupola(a * 10, b * 10, 2.7, 13, 4);
    for (let f = 0; f < 4; f++) {
      const ry = (f * Math.PI) / 2;
      ogives(p, 5, 16, Math.sin(ry) * 11.5, 3.2, Math.cos(ry) * 11.5, ry, 2, 6.6, { depth: 0.35 });
    }
    return stairs(p, 8, 1.6, 4, 14, 4);
  }

  /** La sede de la Inquisición: angosta, ciega y llena de púas. */
  function inquisition() {
    const p = new Pieza();
    p.box('piedra', 24, 1.6, 24);
    p.loft('negro', oct(17, 17), 1.6, oct(13, 13), 30);
    p.box('claro', 14, 0.9, 14, 0, 29.4);
    p.loft('negro', oct(9, 9), 30, oct(7, 7), 42);
    needle(p, 'aguja', 0, 42, 0, 3.6, 22, 5);
    for (let f = 0; f < 4; f++) {
      const ry = (f * Math.PI) / 2, c = ry + Math.PI / 4;
      for (const u of [-3.6, 0, 3.6]) slit(p, Math.sin(ry) * 7.6 + u * Math.cos(ry), 14, Math.cos(ry) * 7.6 - u * Math.sin(ry), ry, 0.7, 11);
      p.loft('negro', oct(4, 4), 1.6, oct(3, 3), 32, Math.sin(c) * 11, Math.cos(c) * 11);
      needle(p, 'aguja', Math.sin(c) * 11, 32, Math.cos(c) * 11, 1.5, 18, 5);
      for (const u of [-3, 3]) needle(p, 'aguja', Math.sin(ry) * 6.4 + u * Math.cos(ry), 30, Math.cos(ry) * 6.4 - u * Math.sin(ry), 0.6, 9, 2);
    }
    ogive(p, 0, 1.6, 8.6, 0, 3, 8, { fill: 'luz', frame: 'claro' });
    return p;
  }

  /* ---------- la muralla ---------- */

  /**
   * 10: la muralla a lo largo de una línea de puntos [x, z]. Es de una sola
   * pieza: en cada quiebre los dos tramos comparten el borde, así no se enciman.
   * El adarve mira a los dos lados.
   */
  function wallLine(pts) {
    const p = new Pieza(), last = pts.length - 1;
    const dir = (i) => {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az);
      return [(bx - ax) / l, (bz - az) / l];
    };
    // hacia dónde se corre cada punto para quedar a una unidad de los dos tramos que junta
    const side = pts.map((_, i) => {
      const [ax, az] = dir(Math.max(0, i - 1)), [bx, bz] = dir(Math.min(last - 1, i)), k = 1 + ax * bx + az * bz;
      return [-(az + bz) / k, (ax + bx) / k];
    });
    const at = (i, [o, y]) => [pts[i][0] + side[i][0] * o, y, pts[i][1] + side[i][1] * o];
    const mesh = (mat, pos) => p.add(mat, new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)));
    // un perfil [lado, alto] llevado a lo largo de la línea; subiendo por el lado positivo, mira hacia afuera
    const run = (mat, prof) => {
      const pos = [];
      for (let i = 0; i < last; i++) for (let j = 1; j < prof.length; j++) {
        const a = at(i, prof[j - 1]), b = at(i + 1, prof[j - 1]), c = at(i + 1, prof[j]), d = at(i, prof[j]);
        pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
      mesh(mat, pos);
    };
    const body = [[4.5, 0], [3.2, 19.4]], lip = [[3.1, 19.2], [3.8, 19.2], [3.8, 20.1], [0, 20.1]];
    for (const [mat, prof] of [['muralla', body], ['claro', lip]]) {
      run(mat, prof);
      run(mat, prof.map(([o, y]) => [-o, y]).reverse());
    }
    // las puntas, contra las torres de las puertas
    for (const [i, flip] of [[0, false], [last, true]]) {
      const [a, b, c, d] = [body[0], body[1], [-body[1][0], body[1][1]], [-body[0][0], 0]].map((q) => at(i, q));
      mesh('muralla', (flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]).flat());
    }
    for (let i = 0; i < last; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az), [ux, uz] = dir(i), ry = -Math.atan2(uz, ux);
      const spot = (u, o) => [ax + ux * u - uz * o, az + uz * u + ux * o];
      const n = Math.max(1, Math.round(len / 6.4)), m = Math.max(1, Math.round(len / 22));
      for (const k of [-1, 1]) {
        for (let j = 0; j < n; j++) {
          const [x, z] = spot(((j + 0.5) / n) * len, k * 3.05);
          p.box('muralla', 3.5, 2.6, 1.2, x, 20, z, ry);
        }
        for (let j = 0; j < m; j++) {
          const [x, z] = spot(((j + 0.5) / m) * len, k * 4.4);
          p.use(new Pieza().loft('muralla', oct(2.8, 5), 0, oct(2.2, 1), 17), x, 0, z, ry);
        }
      }
    }
    return p;
  }

  /** 11: torre de muralla. */
  function wallTower() {
    const p = new Pieza();
    p.loft('muralla', oct(16, 16, 3), 0, oct(12.5, 12.5, 2.4), 10, 0, 0, { cap: false });
    p.prism('muralla', oct(12.5, 12.5, 2.4), 10, 17);
    p.loft('muralla', oct(12.5, 12.5, 2.4), 25, oct(16, 16, 3), 28.5, 0, 0, { cap: false });
    p.prism('muralla', oct(16, 16, 3), 28.5, 4);
    crenels(p, 'muralla', 15.6, 15.6, 32.5, 4, 2.4, 1.4);
    needle(p, 'pizarra', 0, 32.5, 0, 4.6, 12, 1);
    for (let f = 0; f < 4; f++) {
      const a = (f * Math.PI) / 2;
      for (const u of [-2.4, 2.4]) slit(p, Math.sin(a) * 6.4 + u * Math.cos(a), 18, Math.cos(a) * 6.4 - u * Math.sin(a), a, 1.4, 4.4);
    }
    return p;
  }

  /** 12: puerta entre dos torres, con el rastrillo. */
  function gate() {
    const p = new Pieza();
    const s = new THREE.Shape();
    s.moveTo(-9, 0);
    s.lineTo(-5.2, 0);
    s.lineTo(-5.2, 9);
    s.quadraticCurveTo(-4.6, 14.5, 0, 17.5);
    s.quadraticCurveTo(4.6, 14.5, 5.2, 9);
    s.lineTo(5.2, 0);
    s.lineTo(9, 0);
    s.lineTo(9, 26);
    s.lineTo(-9, 26);
    p.add('muralla', new THREE.ExtrudeGeometry(s, { depth: 11, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -5.5));
    p.box('claro', 17.8, 1.2, 12.4, 0, 25);
    crenels(p, 'muralla', 18, 12, 26, 3.4, 2.2, 1.2);
    for (let i = -4; i <= 4; i++) p.box('hierro', 0.35, 9.5, 0.35, i * 1.15, 7 - Math.abs(i) * 0.3, 2);
    for (let i = 0; i < 4; i++) p.box('hierro', 9.4, 0.35, 0.35, 0, 7.5 + i * 2, 2);
    p.box('luz', 1.4, 1.8, 1.4, 0, 14, 5.6);
    for (const k of [-1, 1]) {
      p.loft('muralla', oct(16, 18, 3), 0, oct(12, 13, 2.6), 9, k * 14, 0, { cap: false });
      p.prism('muralla', oct(12, 13, 2.6), 9, 25, k * 14);
      p.loft('muralla', oct(12, 13, 2.6), 32, oct(15, 16, 3), 35, k * 14, 0, { cap: false });
      p.prism('muralla', oct(15, 16, 3), 35, 4, k * 14);
      crenels(p, 'muralla', 14.6, 15.6, 39, 3.6, 2.2, 1.2, k * 14);
      needle(p, 'pizarra', k * 14, 39, 0, 5.4, 19, 2);
      for (const z of [-1, 1]) {
        const ry = z > 0 ? 0 : Math.PI;
        for (const u of [-2.4, 2.4]) slit(p, k * 14 + u, 26, z * 6.6, ry, 1.5, 4.6);
        banner(p, k * 14, 23, z * 6.65, ry, 3.2, 11);
        for (const u of [-1, 1]) pinnacle(p, k * 14 + u * 7, 37, z * 7.5, 1.6, 10, 'muralla');
      }
    }
    return p;
  }

  /* ---------- la gente común ---------- */

  const chimney = (p, x, y, z, h, w = 0.9, mat = 'ladrillo') => p.box(mat, w, h, w, x, y, z).box('hierro', w * 1.25, 0.35, w * 1.25, x, y + h, z);

  /** 13–17: casas y negocios. Baratas de dibujar: las ventanas están pintadas. */
  const homes = {
    pobre: () => {
      const p = new Pieza().box('casa', 8, 5, 6.6);
      gable(p, 8, 6.6, 5, 4.6, { roof: 'teja', wallMat: 'casa' });
      p.along('teja', [[0, 2.8], [2.6, 1.7], [2.6, 1.4], [0, 2.5]], -3.4, 1.2, 0, 0, 3.3);
      return chimney(p, 2.6, 5, -1.4, 6);
    },
    choza: () => {
      const p = new Pieza().box('casa', 6.4, 4, 6);
      gable(p, 6.4, 6, 4, 3.2, { roof: 'teja', wallMat: 'casa', ry: Math.PI / 2 });
      p.box('madera', 3, 2.6, 4.4, 4.4, 0, -0.4);
      return p.along('teja', [[-1.6, 3.4], [1.9, 2.5], [1.9, 2.2], [-1.6, 3.1]], -2.6, 2.2, 4.6, 0, 0, Math.PI / 2);
    },
    vivienda: () => {
      const p = new Pieza().box('casa', 6.6, 8, 6.6).box('casa', 7.8, 8, 7.6, 0, 8, 0.2);
      gable(p, 7.8, 7.6, 16, 5.6, { roof: 'teja', wallMat: 'casa', z: 0.2 });
      p.box('casa', 4, 11, 5, 5, 0, -0.6);
      p.along('teja', [[-2.4, 13.2], [2.6, 11], [2.6, 10.7], [-2.4, 12.8]], -2.8, 2.8, 5.2, 0, -0.6, Math.PI / 2);
      return chimney(p, -2.4, 16, -1.8, 7.4);
    },
    comerciante: () => {
      const p = new Pieza().box('casona', 10, 8, 8);
      p.box('claro', 10.6, 0.5, 8.6, 0, 7.8);
      gable(p, 10, 8, 8.2, 7.6, { wallMat: 'casona', over: 0.5 });
      p.box('casona', 3, 11, 1.4, 0, 0, 4.2);
      gable(p, 2.4, 3, 11, 3.4, { ry: Math.PI / 2, wallMat: 'casona', over: 0.3, z: 3.8 });
      chimney(p, 4.2, 8, -1, 9.6, 1, 'piedra');
      return chimney(p, -4.2, 8, 1, 9, 1, 'piedra');
    },
    casona: () => {
      const p = new Pieza().box('casona', 9, 12, 9);
      p.box('claro', 9.8, 0.6, 9.8, 0, 12);
      p.loft('pizarra', oct(9.4, 9.4), 12.6, oct(4.6, 4.6), 18);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cone(p, 'pizarra', a * 4.2, 12.6, b * 4.2, 0.6, 5);
      needle(p, 'hierro', 0, 18, 0, 0.35, 4, 1);
      return chimney(p, 2.8, 13, -3, 7, 1, 'piedra');
    },
    tienda: () => {
      const p = new Pieza().box('casona', 8, 4, 7).box('casa', 8, 4, 7, 0, 4);
      gable(p, 8, 7, 8, 5, { wallMat: 'casa' });
      p.along('tela', [[3.5, 4.2], [6, 2.9], [6, 2.7], [3.5, 3.9]], -3.6, 3.6);
      p.box('luz', 5.6, 1.9, 0.15, 0, 0.9, 3.5);
      return chimney(p, 2.6, 8, -1.6, 6);
    },
    torre: () => {
      const p = new Pieza().box('casona', 5, 24, 5);
      p.box('claro', 5.8, 0.6, 5.8, 0, 24);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cone(p, 'pizarra', a * 2.4, 24.6, b * 2.4, 0.5, 5);
      return needle(p, 'pizarra', 0, 24.6, 0, 2.2, 15, 3);
    },
  };

  /** 18: fundición de ladrillo con tres chimeneas. */
  const STACKS = [[-7, -2, 25], [-1.5, -3, 23], [5, -2, 28]];
  function foundry() {
    const p = new Pieza().box('piedra', 28, 1, 17).box('ladrillo', 25, 9, 13, 0, 1).box('claro', 26, 0.6, 14, 0, 10);
    gable(p, 11, 9, 10, 5, { wallMat: 'ladrillo', x: 6, z: 2 });
    p.box('ladrillo', 8, 6, 8, -8, 10, 1.5).box('claro', 8.8, 0.6, 8.8, -8, 16, 1.5);
    for (const [x, z, h] of STACKS) {
      p.add('ladrillo', new THREE.CylinderGeometry(1, 1.5, h, 10, 1, true).translate(0, h / 2, 0), place(x, 8, z - 1));
      p.add('claro', new THREE.CylinderGeometry(1.35, 1.2, 1.4, 10), place(x, 8 + h, z - 1));
    }
    for (const k of [0, Math.PI]) ogives(p, 5, 19, 0, 2.4, k ? -6.5 : 6.5, k, 2.5, 5.6, { fill: 'luz', frame: 'claro', border: 0.35, depth: 0.25 });
    return p;
  }

  /** 19: depósito con su grúa; el muelle mira a +z. */
  function warehouse() {
    const p = new Pieza().box('piedra', 20, 1.2, 14, 0, 0, 1).box('piedra', 17, 7, 8.5, 0, 1.2, -1.4);
    gable(p, 17, 8.5, 8.2, 5, { z: -1.4 });
    for (const x of [-5, 0, 5]) p.box('madera', 2.6, 4.4, 0.3, x, 1.2, 2.9);
    p.box('madera', 0.7, 8, 0.7, 8, 1.2, 4.6);
    p.beam('madera', [8, 9, 4.6], [8, 11.5, 10.5], 0.3).beam('madera', [8, 5, 4.6], [8, 10.2, 8], 0.2);
    return p.beam('hierro', [8, 11.4, 10.3], [8, 6, 10.3], 0.09);
  }

  /** 20: puente de piedra de largo `len` sobre dos arcos. */
  function bridge(len, w = 9) {
    const p = new Pieza(), s = new THREE.Shape(), H = 7, a = len * 0.19;
    const deck = (x) => H - 2.6 * Math.pow(Math.abs(x) / (len / 2), 2);
    s.moveTo(-len / 2, 0);
    for (const c of [-len * 0.23, len * 0.23]) {
      s.lineTo(c - a, 0);
      s.absellipse(c, 0, a, H * 0.62, Math.PI, 0, true);
    }
    s.lineTo(len / 2, 0);
    for (let i = 0; i <= 12; i++) s.lineTo(len / 2 - (i / 12) * len, deck(len / 2 - (i / 12) * len));
    p.add('claro', new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -w / 2));
    for (const k of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const x = ((i + 0.5) / 12 - 0.5) * len;
        p.box('piedra', len / 12 + 0.1, 1.5, 0.7, x, deck(x) - 0.2, (k * w) / 2);
      }
      for (const x of [-0.5, 0, 0.5]) pinnacle(p, x * len, x ? 1 : 0, (k * w) / 2, 1.5, x ? 10 : 13);
    }
    return p;
  }

  /** 21: la fuente de la plaza. */
  function fountain() {
    const p = new Pieza(), R = 8;
    p.prism('claro', ngon(R + 2.4, 8), 0, 0.6);
    p.rim('piedra', ngon(R, 8), ngon(R - 0.9, 8), 0.6, 2);
    p.prism('agua', ngon(R - 0.8, 8), 0.6, 1.3);
    p.prism('piedra', ngon(2.7, 8), 0.6, 4);
    p.prism('claro', ngon(3.3, 8), 4.6, 0.6);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pinnacle(p, Math.cos(a) * (R - 0.4), 0.6, Math.sin(a) * (R - 0.4), 1.1, 5.4);
      if (i % 2) pinnacle(p, Math.cos(a) * 2.4, 5, Math.sin(a) * 2.4, 0.8, 9);
    }
    p.box('claro', 4.4, 0.6, 4.4, 0, 10);
    return needle(p, 'pizarra', 0, 10.6, 0, 1.6, 8, 2);
  }

  /** 22: farol de hierro. */
  function lamp() {
    const p = new Pieza();
    p.add('hierro', new THREE.CylinderGeometry(0.16, 0.3, 6.4, 5, 1, true).translate(0, 3.2, 0));
    p.box('hierro', 1.7, 0.16, 0.16, 0.8, 6.1);
    p.box('luz', 0.75, 1.1, 0.75, 1.5, 4.7);
    return cone(p, 'hierro', 1.5, 5.8, 0, 0.55, 0.7);
  }

  /* ---------- Kredik Shaw ---------- */

  /** 01–03: la colina de las mil agujas, con la planta de ../kredik-layout.js. */
  function palace() {
    const p = new Pieza(), r = rng('ks-detalle'), n = makeNoise3('ks-colina'), top = 3.8;

    // la colina: roca quebrada que sube hasta la explanada
    const A = 84, R = 12, pos = [], at = [];
    for (let j = 0; j <= R; j++) {
      const k = j / R; // 0 = borde de la explanada, 1 = pie
      at.push(Array.from({ length: A }, (_, i) => {
        const a = (i / A) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const rough = n(c * 3 + 7, s * 3 + 7, k * 2.4) - 0.5;
        const path = Math.max(0, 1 - Math.abs(Math.atan2(s, -c)) * 7); // al oeste, la escalinata
        const d = 0.86 + k * 0.24 + rough * 0.12 * Math.min(1, k * 4) * (1 - path);
        const y = top * Math.pow(1 - k, 0.8) + (n(c * 9, s * 9, k * 6) - 0.45) * 2.6 * Math.sin(Math.min(1, k * 1.2) * Math.PI) * (1 - path);
        return [c * HILL.rx * d, j === R ? -0.4 : j ? y : top, s * HILL.rz * d];
      }));
    }
    const tri = (a, b, c) => pos.push(...a, ...b, ...c);
    for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) {
      const i2 = (i + 1) % A, a = at[j][i], b = at[j][i2], c = at[j + 1][i], d = at[j + 1][i2];
      tri(a, b, c);
      tri(b, d, c);
    }
    for (let i = 0; i < A; i++) tri([0, top, 0], at[0][(i + 1) % A], at[0][i]);
    p.add('roca', new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)));

    // la escalinata y el portal
    for (let i = 0; i < 10; i++) p.box(i % 2 ? 'aguja' : 'negro', 0.95, (i + 1) * (top / 10) + 0.08, 6, ENTRY.x - 4.2 + i * 0.95, 0, ENTRY.z);
    const gx = ENTRY.x + 7;
    p.box('negro', 3.4, 7, 7, gx, top);
    gable(p, 3.6, 7, top + 7, 4.4, { roof: 'aguja', wallMat: 'negro', x: gx, t: 0.2, over: 0.3 });
    ogive(p, gx - 1.7, top, 0, -Math.PI / 2, 2.6, 5.6, { fill: 'luz', frame: 'aguja', border: 0.35, depth: 0.3 });
    // la reja del portal, negra contra la luz de adentro
    for (const z of [-0.88, -0.44, 0, 0.44, 0.88]) p.box('hierro', 0.09, 5.3 - Math.abs(z) * 1.9, 0.1, gx - 2.14, top, z);
    for (const y of [1.3, 2.6, 3.9]) p.box('hierro', 0.07, 0.1, 2.4, gx - 2.14, top + y, 0);
    for (const k of [-1, 1]) for (const [dx, h] of [[-1.7, 15], [1.6, 20]]) spike(gx + dx, top, k * 3.7, 0.65, h, 0.55);

    /** Torre de piedra negra con su aguja. */
    function spike(x, y, z, w, total, body = 0.62) {
      const h = total * body;
      p.box('negro', w * 2, h, w * 2, x, y, z);
      p.box('aguja', w * 2.4, w * 0.35, w * 2.4, x, y + h - w * 0.3, z);
      return needle(p, 'aguja', x, y + h, z, w * 0.85, total - h, 4);
    }

    // los salones: naves negras con vitrales y pináculos
    for (const h of HALLS) {
      const m = new Pieza();
      m.box('negro', h.w, h.h, h.d);
      gable(m, h.w, h.d, h.h, h.d * 0.75, { roof: 'aguja', wallMat: 'negro', over: 0.2, t: 0.15 });
      const k = Math.max(1, Math.round(h.w / 1.5));
      for (const s of [-1, 1]) for (let i = 0; i < k; i++) ogive(m, ((i + 0.5) / k - 0.5) * h.w, h.h * 0.25, (s * h.d) / 2, s > 0 ? 0 : Math.PI, 0.62, h.h * 0.6, { frame: null, fill: r() < 0.45 ? 'vitral' : 'aguja' });
      for (const a of [-1, 1]) for (const b of [-1, 1]) pinnacle(m, (a * h.w) / 2, h.h * 0.6, (b * h.d) / 2, 0.45, h.h * 0.9 + 1.6, 'negro', 'aguja');
      p.use(m, h.x, top, h.z, h.rot);
    }

    // la sala del trono: la nave más grande, toda de vitrales
    const tw = THRONE.x1 - THRONE.x0, td = THRONE.z1 - THRONE.z0, tx = (THRONE.x0 + THRONE.x1) / 2, tz = (THRONE.z0 + THRONE.z1) / 2;
    p.box('negro', tw, THRONE.h, td, tx, top, tz);
    gable(p, tw, td, top + THRONE.h, 7, { roof: 'aguja', wallMat: 'negro', x: tx, z: tz, over: 0.35, t: 0.25, crest: 12 });
    for (const k of [-1, 1]) for (let i = 0; i < 6; i++) {
      const x = tx + ((i + 0.5) / 6 - 0.5) * tw;
      ogive(p, x, top + 1.6, tz + (k * td) / 2, k > 0 ? 0 : Math.PI, 1.8, 7.6, { frame: 'aguja', border: 0.22, depth: 0.2 });
      if (i) pinnacle(p, tx + (i / 6 - 0.5) * tw, top, tz + k * (td / 2 + 0.4), 0.7, THRONE.h * 1.7, 'negro', 'aguja');
    }
    p.add('roseton', new THREE.CircleGeometry(2.5, 28), place(THRONE.x0 - 0.12, top + THRONE.h * 0.78, tz, -Math.PI / 2), { own: true });
    for (const x of [THRONE.x0, THRONE.x1]) for (const k of [-1, 1]) spike(x, top, tz + (k * td) / 2, 0.9, 26, 0.6);

    // el santuario: cerrado, sin una sola ventana
    p.loft('negro', oct(SANCTUM.w * 1.1, SANCTUM.d * 1.1), top, oct(SANCTUM.w, SANCTUM.d), top + SANCTUM.h, SANCTUM.x, SANCTUM.z);
    p.box('aguja', SANCTUM.w + 0.6, 0.5, SANCTUM.d + 0.6, SANCTUM.x, top + SANCTUM.h - 0.4, SANCTUM.z);
    p.dome('aguja', SANCTUM.w * 0.42, top + SANCTUM.h, 0.8, SANCTUM.x, SANCTUM.z, { ribs: 0 });
    needle(p, 'aguja', SANCTUM.x, top + SANCTUM.h + 2.2, SANCTUM.z, 0.4, 8, 4);
    for (const a of [-1, 1]) for (const b of [-1, 1]) pinnacle(p, SANCTUM.x + (a * SANCTUM.w) / 2, top, SANCTUM.z + (b * SANCTUM.d) / 2, 0.9, SANCTUM.h * 1.8, 'negro', 'aguja');

    // las torres, cada una más alta que la otra
    for (const s of SPIRES) {
      const { x, z, w, h, cap, sides } = s;
      const plan = (k) => (sides === 4 ? oct(w * 2 * k, w * 2 * k) : ngon(w * 1.08 * k, 8));
      const steps = h > 26 ? 3 : h > 13 ? 2 : 1;
      let y = top, k0 = 1.08;
      for (let i = 0; i < steps; i++) {
        const dh = (h / steps) * (steps > 1 ? [1.15, 0.95, 0.9][i] : 1), k1 = 0.94 - i * 0.15;
        p.loft('negro', plan(k0), y, plan(k1), y + dh, x, z);
        p.loft('aguja', plan(k1), y + dh - w * 0.4, plan(k1 * 1.2), y + dh, x, z, { cap: false });
        p.prism('aguja', plan(k1 * 1.2), y + dh, w * 0.12, x, z);
        // ventanas encendidas y pináculos en cada saliente
        for (let f = 0; f < 4; f++) {
          const a = (f * Math.PI) / 2;
          if (r() < 0.75) {
            // la pared se angosta hacia arriba: la ventana se apoya donde empieza. En las de ocho lados, en una cara y no en una arista
            const up = 0.3 + r() * 0.35, b = sides === 4 ? a : a + Math.PI / 8, off = w * (k0 + (k1 - k0) * up) + 0.06;
            slit(p, x + Math.sin(b) * off, y + dh * up, z + Math.cos(b) * off, b, w * 0.34, Math.min(dh * 0.24, w * 1.7), r() < 0.7 ? 'luz' : 'tela');
          }
          const c = a + Math.PI / 4, q = w * k1 * (sides === 4 ? 1.36 : 1.04);
          if (w > 1) needle(p, 'aguja', x + Math.sin(c) * q, y + dh * 0.86, z + Math.cos(c) * q, w * 0.15, dh * 0.2 + w * 2.6, 1);
        }
        y += dh;
        k0 = k1 * 0.9;
      }
      needle(p, 'aguja', x, y, z, w * k0 * 0.95, cap * 1.35, 6, sides);
    }

    // puentes en el aire entre torres vecinas
    let links = 0;
    SPIRES.forEach((a, i) => SPIRES.slice(i + 1).forEach((b) => {
      const d = Math.hypot(a.x - b.x, a.z - b.z), low = Math.min(a.h, b.h);
      if (links > 34 || d > 7.5 || low < 10 || r() < 0.35) return;
      links++;
      const ry = -Math.atan2(b.z - a.z, b.x - a.x), y = top + low * (0.45 + r() * 0.35);
      const s = new THREE.Shape();
      s.moveTo(-d / 2, -d * 0.28);
      s.quadraticCurveTo(0, d * 0.12, d / 2, -d * 0.28);
      s.lineTo(d / 2, d * 0.09);
      s.lineTo(-d / 2, d * 0.09);
      p.add('aguja', new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -0.25), place((a.x + b.x) / 2, y, (a.z + b.z) / 2, ry));
      for (let j = -1; j <= 1; j++) p.box('aguja', 0.12, 0.8, 0.55, (a.x + b.x) / 2 + ((j * d) / 4) * Math.cos(ry), y + d * 0.09, (a.z + b.z) / 2 - ((j * d) / 4) * Math.sin(ry), ry);
    }));
    return p;
  }

  /**
   * Un bloque invisible que sólo sirve para saber si algo tapa un nombre:
   * preguntárselo a los edificios, con miles de caras, es muy lento.
   */
  function shade(root, x, y, z, w, h, d) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), new THREE.MeshBasicMaterial());
    m.visible = false;
    m.userData.occludes = true;
    root.add(m);
  }
  function palaceShades(root, x = 0, z = 0, k = 1) {
    shade(root, x, 0, z, 44 * k, 15 * k, 28 * k);
    for (const s of SPIRES) if (s.h > 25) shade(root, x + s.x * k, 0, z + s.z * k, s.w * 1.7 * k, (s.h + 4) * k, s.w * 1.7 * k);
  }

  return {
    Pieza, V, place, mats, homes, STACKS, shade, palaceShades,
    keepNave, keepTiers, keepSpire, religious, office, domed, inquisition,
    wallLine, wallTower, gate, foundry, warehouse, bridge, fountain, lamp, palace,
  };
}
