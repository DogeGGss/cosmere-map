/**
 * El puerto de Elendel: barcos, muelles, grúas, depósitos, el rompeolas y el
 * faro. Mide en metros; los barcos miran a +x y su línea de flotación está en
 * y = 0. Lo que mira al agua tiene el frente hacia +z.
 */
import { LITE, canvasTexture } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';

const TAU = Math.PI * 2;

export function port(THREE, { Pieza, place, mats, lam, glow }) {
  const DS = THREE.DoubleSide, N = LITE ? 7 : 11;

  /* ---------- materiales ---------- */

  Object.assign(mats, {
    minio: lam({ color: '#8a3a2c', side: DS }),
    negro: lam({ color: '#262c33', side: DS }),
    azulado: lam({ color: '#2f5563', side: DS }),
    blanco: lam({ color: '#ece6d8', side: DS }),
    roca: lam({ color: '#8d857a' }),
    lonas: lam({
      side: DS,
      map: canvasTexture(THREE, 128, 128, (g) => {
        g.fillStyle = '#efe5cf';
        g.fillRect(0, 0, 128, 128);
        const s = g.createLinearGradient(0, 0, 0, 128);
        s.addColorStop(0, 'rgba(120,100,70,0.22)');
        s.addColorStop(0.3, 'rgba(255,255,255,0.12)');
        s.addColorStop(1, 'rgba(120,100,70,0.16)');
        g.fillStyle = s;
        g.fillRect(0, 0, 128, 128);
        g.fillStyle = 'rgba(120,100,72,0.35)';
        for (let i = 0; i < 8; i++) g.fillRect(i * 16, 0, 1.6, 128);
        g.fillRect(0, 4, 128, 2);
        g.fillRect(0, 122, 128, 2);
      }, { repeat: [1, 1] }),
    }),
    obenque: lam({
      side: DS, alphaTest: 0.4,
      map: canvasTexture(THREE, 64, 128, (g) => {
        g.clearRect(0, 0, 64, 128);
        g.fillStyle = '#2c2622';
        for (let i = 0; i < 4; i++) g.fillRect(i * 20, 0, 4, 128);
        for (let j = 0; j < 8; j++) g.fillRect(0, j * 16 + 6, 64, 4);
      }, { repeat: [1, 1] }),
    }),
    tablones: lam({
      map: canvasTexture(THREE, 256, 256, (g) => {
        const r = rng('el-tablones');
        for (let i = 0; i < 16; i++) {
          const k = 0.78 + r() * 0.4;
          g.fillStyle = `rgb(${134 * k},${108 * k},${80 * k})`;
          g.fillRect(i * 16, 0, 16, 256);
          g.fillStyle = 'rgba(30,20,12,0.7)';
          g.fillRect(i * 16, 0, 1.6, 256);
          g.fillRect(i * 16, Math.floor(r() * 256), 16, 2);
          for (let j = 0; j < 14; j++) {
            g.fillStyle = `rgba(${r() < 0.6 ? '40,28,18' : '235,215,180'},${r() * 0.2})`;
            g.fillRect(i * 16 + 2 + r() * 12, r() * 256, 1, 20 + r() * 60);
          }
        }
      }, { repeat: [1 / 5, 1 / 5] }),
    }),
  });
  {
    // la pared de los camarotes: dos ventanas cada 4 m, en pisos de 2,6 m que arrancan a 3,4
    const draw = (lit) => (g) => {
      g.fillStyle = lit ? '#000' : '#ece6d8';
      g.fillRect(0, 0, 128, 84);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = lit ? (i === 2 ? '#000' : '#ffc36a') : i === 2 ? '#34434c' : '#f2c677';
        g.beginPath();
        g.roundRect(i * 32 + 7, 24, 18, 26, 6);
        g.fill();
        if (!lit) {
          g.strokeStyle = '#a89878';
          g.lineWidth = 2;
          g.stroke();
        }
      }
      if (!lit) {
        g.fillStyle = 'rgba(90,80,60,0.35)';
        g.fillRect(0, 80, 128, 3);
      }
    };
    const tex = (lit) => {
      const t = canvasTexture(THREE, 128, 84, draw(lit), { repeat: [1 / 5.2, 1 / 2.6] });
      t.offset.y = -3.4 / 2.6;
      return t;
    };
    mats.camarote = lam({ map: tex(false), emissive: '#ffffff', emissiveMap: tex(true), emissiveIntensity: 0.12 + glow * 0.6 });
  }
  const wake = canvasTexture(THREE, 128, 256, (g) => {
    // el barco va hacia arriba; atrás queda la V de espuma
    g.clearRect(0, 0, 128, 256);
    const r = rng('la-estela');
    for (let i = 0; i < 900; i++) {
      const t = r(), side = r() < 0.5 ? -1 : 1, mid = r() < 0.35, x = 64 + (mid ? (r() - 0.5) * 22 : side * (14 + t * 44 + (r() - 0.5) * 10)), y = 6 + t * 244;
      g.fillStyle = `rgba(255,255,255,${(1 - t) * (mid ? 0.3 : 0.42) * r()})`;
      g.beginPath();
      g.ellipse(x, y, 2 + r() * 3, 3 + r() * 6, side * 0.2, 0, TAU);
      g.fill();
    }
  });
  mats.estela = new THREE.MeshBasicMaterial({ map: wake, transparent: true, depthWrite: false, opacity: glow > 1 ? 0.3 : 0.75, side: DS });

  /* ---------- cascos ---------- */

  const quads = (p, mat, rows) => {
    const pos = [];
    for (let i = 1; i < rows.length; i++) for (let j = 1; j < rows[i].length; j++) {
      const [a, b, c, d] = [rows[i - 1][j - 1], rows[i - 1][j], rows[i][j - 1], rows[i][j]];
      pos.push(...a, ...b, ...c, ...c, ...b, ...d);
    }
    return p.add(mat, new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)));
  };
  /**
   * Casco con curva de cubierta. `L` largo, `B` ancho, `D` altura de la cubierta,
   * `sheer` cuánto levantan las puntas, `rail` la borda. Devuelve la pieza y
   * `edge(t)`: [x, y de cubierta, medio ancho] en cada punto (0 popa, 1 proa).
   */
  function hull(L, B, D, { sheer = 0.8, rail = 0.8, paint = 'negro', band = 'blanco', rake = 0.06, full = 0.62 } = {}) {
    const p = new Pieza(), n = LITE ? 9 : 14;
    const beam = (t, sharp) => (B / 2) * (t > full ? Math.pow(Math.max(0, 1 - ((t - full) / (1 - full)) ** 2), sharp) : t < 0.16 ? 0.55 + 0.45 * Math.sin((t / 0.16) * (Math.PI / 2)) : 1);
    const edge = (t) => [(t - 0.5) * L, D + sheer * (t > 0.5 ? 1 : 0.55) * (2 * t - 1) ** 2, beam(t, 0.72)];
    const row = (t, k) => {
      const [x, y, w] = edge(t), low = beam(t, 1.05) * 0.93, fore = Math.max(0, t - full) / (1 - full);
      const pt = (yy, ww) => [x + fore * fore * rake * L * ((yy / D) - 0.35) * 0.6, yy, k * ww];
      return { bottom: [pt(-1, low * 0.55), pt(0.28, low)], side: [pt(0.28, low), pt(y * 0.6, (low + w) / 2 + (w - low) * 0.2), pt(y - 0.12, w)], top: [pt(y - 0.12, w * 1.015), pt(y + rail, w * 1.02)] };
    };
    const ts = Array.from({ length: n + 1 }, (_, i) => i / n);
    for (const k of [1, -1]) {
      const rows = ts.map((t) => row(t, k));
      quads(p, 'minio', rows.map((q) => q.bottom));
      quads(p, paint, rows.map((q) => q.side));
      quads(p, band, rows.map((q) => q.top));
    }
    // el espejo de popa y la cubierta
    const [a, b] = [row(0, 1), row(0, -1)];
    quads(p, paint, [[...a.side, a.top[1]], [...b.side, b.top[1]]]);
    quads(p, 'tablones', ts.map((t) => (([x, y, w]) => [[x, y, -w], [x, y, w]])(edge(t))));
    return { p, edge };
  }
  const rope = (p, a, b, r = 0.035) => p.add('goma', new THREE.CylinderGeometry(r, r, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 3, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2));
  const mast = (p, x, y, h, r = 0.22, rake = 0, z = 0) => p.add('tronco', new THREE.CylinderGeometry(r * 0.45, r, h, 6, 1, true).translate(0, h / 2, 0), new THREE.Matrix4().makeRotationZ(rake).setPosition(x, y, z));
  /** Obenques: la red de cabos que sube de la borda al palo, a los dos lados. */
  const shrouds = (p, x, y, w, h, spread = 1.5) => {
    for (const k of [-1, 1]) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([x - spread, y, k * w, x + spread * 0.4, y, k * w, x, y + h, k * 0.12], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, Math.round(h / 5)], 2));
      p.add('obenque', g, null, { own: true });
    }
  };
  const funnel = (p, x, y, h, r, tone = 'rojo') => {
    const tube = (m, y0, l, q) => p.add(m, new THREE.CylinderGeometry(q, q, l, N, 1, true).scale(1.25, 1, 1).translate(0, l / 2, 0), new THREE.Matrix4().makeRotationZ(0.07).setPosition(x - y0 * 0.07, y + y0, 0));
    tube(tone, 0, h * 0.8, r);
    tube('blanco', h * 0.52, h * 0.12, r * 1.02);
    tube('goma', h * 0.8, h * 0.2, r * 1.03);
    return p.add('goma', new THREE.CircleGeometry(r * 1.2, 8).rotateX(-Math.PI / 2), place(x - h * 0.07, y + h * 0.97, 0));
  };
  const lifeboat = (p, x, y, z) => {
    const plan = (k) => [[1.7, 0], [0.8, 0.5 * k], [-0.8, 0.5 * k], [-1.6, 0], [-0.8, -0.5 * k], [0.8, -0.5 * k]];
    p.loft('blanco', plan(0.4).map(([a, b]) => [a * 0.8, b]), y, plan(1), y + 0.65, x, z, { capMat: 'lona' });
    for (const a of [-1.1, 1.1]) p.box('hierro', 0.1, 1.5, 0.1, x + a, y - 0.4, z * 0.86);
  };
  /** Un piso de camarotes con su cubierta saliente. */
  const storey = (p, k, x, w, d, over = 0.5) => p.box('camarote', w, 2.6, d, x, 3.4 + k * 2.6).box('blanco', w + over * 2, 0.16, d + over * 2, x, 3.4 + (k + 1) * 2.6);
  const deckRail = (p, x0, x1, y, w) => {
    for (const k of [-1, 1]) p.panel('reja', x1 - x0, 0.95, (x0 + x1) / 2, y, k * w, 0, [0, 0, Math.round((x1 - x0) / 1.2), 1]);
    for (const x of [x0, x1]) p.panel('reja', w * 2, 0.95, x, y, 0, Math.PI / 2, [0, 0, Math.round((w * 2) / 1.2), 1]);
  };
  const cloth = LITE ? 4 : 6;
  /** Vela cuadra, hinchada hacia proa: ancho abajo `w0`, arriba `w1`. */
  const square = (p, x, y, h, w0, w1) => {
    const pos = [], uv = [], at = (u, v) => [x + 0.25 + Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 0.8 + 0.3) * w0 * 0.17, y + v * h, (u - 0.5) * (w0 + (w1 - w0) * v)];
    for (let i = 0; i < cloth; i++) for (let j = 0; j < 3; j++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) {
      const u = (i + a) / cloth, v = (j + b) / 3;
      pos.push(...at(u, v));
      uv.push(u, v);
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    p.add('lonas', g, null, { own: true });
  };
  /** Vela triangular o de cuchillo, por sus esquinas; se hincha hacia +z. */
  const jib = (p, a, b, c, d = null, puff = 0.5, mat = 'lonas') => {
    const m = [a, b, c, ...(d ? [d] : [])].reduce((s, q) => s.map((v, i) => v + q[i] / (d ? 4 : 3)), [0, 0, 0]);
    m[2] += puff;
    const ring = d ? [a, b, c, d] : [a, b, c], pos = [], uv = [], box = (q) => [q[0] / 6, q[1] / 6];
    ring.forEach((q, i) => {
      const w = ring[(i + 1) % ring.length];
      pos.push(...q, ...w, ...m);
      uv.push(...box(q), ...box(w), ...box(m));
    });
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    p.add(mat, g, null, { own: true });
  };
  const trail = (p, L, B) => p.add('estela', new THREE.PlaneGeometry(B * 3, L * 2.1).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(-L * 0.62, 0.12, 0), null, { own: true });

  /* ---------- barcos ---------- */

  /** Vapor de pasajeros. */
  function liner(moving = false) {
    const { p, edge } = hull(42, 7.4, 3.4, { sheer: 1.1, rail: 0.7, full: 0.6 });
    storey(p, 0, -1.5, 23, 6);
    storey(p, 1, -1, 18, 5);
    p.box('camarote', 4, 2.6, 5.4, 6.4, 8.6).box('blanco', 5, 0.18, 7.4, 6.2, 11.2); // el puente de mando
    deckRail(p, -10.4, 8.4, 8.75, 2.95);
    deckRail(p, -13.4, 10.4, 6.15, 3.4);
    for (const x of [-5.5, -0.5]) funnel(p, x, 8.7, 6.8, 1.05);
    for (const x of [-8, -3, 2]) for (const k of [-1, 1]) lifeboat(p, x, 9.1, k * 2.7);
    for (const [x, h] of [[14.5, 12.5], [-16.5, 11]]) {
      mast(p, x, 3.4, h, 0.2, 0.03);
      for (const k of [-1, 1]) {
        p.beam('dorado', [x, 5, 0], [x - Math.sign(x) * 4, 9.5, k * 1.4], 0.09);
        rope(p, [x, h + 2, 0], [x - Math.sign(x) * 4, 9.5, k * 1.4]);
      }
      p.box('tronco', 2.6, 0.7, 2.6, x - Math.sign(x) * 2.4, 3.5);
    }
    rope(p, [14, 15.8, 0], [21, 5, 0]);
    rope(p, [14, 15.8, 0], [-16.8, 14.3, 0]);
    rope(p, [-16.8, 14.3, 0], [-21, 4.4, 0]);
    p.add('luz', new THREE.IcosahedronGeometry(0.28, 0).translate(14, 14, 0));
    if (moving) trail(p, 42, 7.4);
    return p;
  }

  /** Carguero: la carga adelante y atrás, con sus plumas; el puente en el medio. */
  function freighter(paint = 'azulado') {
    const { p } = hull(38, 7.2, 3.4, { sheer: 1.2, rail: 0.75, paint, full: 0.66 });
    storey(p, 0, -1, 8, 5.8);
    storey(p, 1, -0.2, 5, 4.6);
    p.box('camarote', 2.4, 2.6, 4, 0.9, 8.6).box('blanco', 3, 0.16, 6.6, 0.9, 11.2);
    funnel(p, -2.9, 6, 7, 0.95, 'negro');
    for (const k of [-1, 1]) lifeboat(p, -2.4, 6.6, k * 2.6);
    for (const [x, d] of [[10, 1], [-10.5, -1]]) {
      mast(p, x, 3.4, 11, 0.24);
      p.box('hierro', 0.3, 0.3, 4.4, x, 11);
      for (const s of [-1, 1]) {
        p.box('negro', 3.8, 0.9, 3.6, x + s * 3.1, 3.4).box('lona', 3.5, 0.12, 3.3, x + s * 3.1, 4.3);
        for (const k of [-1, 1]) {
          p.beam('dorado', [x, 4.6, k * 0.9], [x + s * 5, 10.4, k * 1.6], 0.1);
          rope(p, [x, 13.6, 0], [x + s * 5, 10.4, k * 1.6]);
        }
      }
      // carga en cubierta
      p.box('madera', 1.6, 1.1, 1.4, x + d * 6.1, 3.9, 0.8).box('tronco', 1.2, 0.9, 1.2, x + d * 6, 3.9, -0.9);
    }
    p.box('blanco', 3, 1.9, 4, -16, 4.1);
    return p.add('luz', new THREE.IcosahedronGeometry(0.26, 0).translate(10, 13.4, 0));
  }

  /** Velero de tres palos; `set`: con las velas desplegadas. */
  function clipper(set = true) {
    const { p } = hull(38, 6.6, 2.6, { sheer: 1.5, rail: 0.8, paint: 'negro', band: 'dorado', rake: 0.12, full: 0.5 });
    p.box('blanco', 5, 1.3, 2.8, 2.6, 2.7).box('tablones', 5.4, 0.14, 3.2, 2.6, 4).box('blanco', 3.6, 1.2, 3, -13, 3.1).box('tablones', 4, 0.12, 3.4, -13, 4.3);
    p.beam('tronco', [17, 4.2, 0], [26, 7.4, 0], 0.2);
    const TOP = [];
    for (const [x, h, w] of [[10, 25, 12.6], [-0.5, 27.5, 13.6], [-11, 22, 10.6]]) {
      mast(p, x, 2.6, h, 0.3, 0.03);
      shrouds(p, x - 0.6, 3.2, 3.1, h * 0.5);
      TOP.push([x - h * 0.03, h + 2.4]);
      const k = 4, y0 = 5.2, step = (h - 5.6) / k;
      for (let i = 0; i < k; i++) {
        const y = y0 + (i + 1) * step, wide = w * (1 - (i + 1) * 0.145), low = w * (1 - i * 0.145), X = x - y * 0.03 + 0.1;
        p.add('tronco', new THREE.CylinderGeometry(0.09, 0.09, wide + 1, 5, 1, true).rotateX(Math.PI / 2).translate(X, y, 0));
        if (set) square(p, X, y - step + 0.35, step - 0.4, low, wide);
        else p.add('lonas', new THREE.CylinderGeometry(0.2, 0.2, wide, 5, 1, true).rotateX(Math.PI / 2).translate(X + 0.1, y + 0.18, 0));
      }
    }
    for (const [a, b, c] of [[[25.6, 7.3, 0], TOP[0], 0.88], [[22, 6, 0], TOP[0], 0.68]]) {
      rope(p, a, [b[0], b[1] * c, 0]);
      if (set) jib(p, a, [b[0] + 0.8, b[1] * c - 0.6, 0], [12.4, 5.8 + (c > 0.8 ? 2.2 : 0), 0.3], null, 1);
    }
    for (let i = 1; i < 3; i++) rope(p, [TOP[i - 1][0], TOP[i - 1][1] * 0.72, 0], [TOP[i][0], TOP[i][1], 0]);
    rope(p, [TOP[2][0], TOP[2][1], 0], [-19, 4.4, 0]);
    p.beam('tronco', [-11.4, 5.6, 0], [-19.6, 6.4, 0], 0.14);
    if (set) {
      jib(p, [-12, 6, 0], [-19.4, 6.8, 0], [-17.4, 14.6, 0], [-12.2, 12.4, 0], 0.9);
      trail(p, 38, 6.6);
    }
    return p.add('luz', new THREE.IcosahedronGeometry(0.24, 0).translate(-19, 5.4, 0));
  }

  /** Pesquero de vela: palo mayor y foque; `set`, navegando. */
  function smack(set = true, sail = 'lonaroja') {
    const { p } = hull(12, 3.5, 1.05, { sheer: 0.7, rail: 0.35, paint: set ? 'azulado' : 'verdura', rake: 0.05 });
    p.box('blanco', 2.2, 1.1, 1.7, -3, 1.05).box('madera', 2.5, 0.12, 2, -3, 2.15).box('tronco', 1.5, 0.45, 1.3, 2.6, 1.1);
    mast(p, 1.1, 1, 10, 0.14);
    p.beam('tronco', [0.9, 2.6, 0], [-5.6, 2.9, 0], 0.08).beam('tronco', [5.6, 2.1, 0], [8, 2.6, 0], 0.08);
    rope(p, [1, 10.6, 0], [7.9, 2.6, 0]);
    rope(p, [1, 10.6, 0], [-5.8, 1.6, 0]);
    if (set) {
      jib(p, [0.9, 2.8, 0], [-5.4, 3.1, 0], [-3.9, 9.8, 0], [0.95, 8, 0], 0.55, sail);
      jib(p, [7.7, 2.8, 0], [1.2, 9.6, 0], [1.6, 2.6, 0.2], null, 0.4, sail);
      trail(p, 12, 3.5);
    } else p.add(sail, new THREE.CylinderGeometry(0.24, 0.2, 6, 5).rotateZ(Math.PI / 2 - 0.04).translate(-2.4, 3, 0));
    return p;
  }

  /** Remolcador. */
  function tug(moving = true) {
    const { p } = hull(14, 4.4, 1.5, { sheer: 1.1, rail: 0.55, paint: 'negro', full: 0.55 });
    p.box('vagon', 5.6, 1.9, 2.7, -0.4, 1.5).box('blanco', 6, 0.14, 3.1, -0.4, 3.4).box('blanco', 2.3, 1.9, 2.3, 1.6, 3.5).box('vidrioauto', 2.34, 0.7, 2.34, 1.6, 4.3).box('vagon', 2.8, 0.16, 2.8, 1.6, 5.4);
    funnel(p, -1.4, 3.4, 4.2, 0.62, 'dorado');
    mast(p, 0.2, 5.4, 3.4, 0.08);
    p.lathe('hierro', [[0.3, 0], [0.18, 0.6], [0.32, 0.7], [0, 0.75]], -4.6, 1.5, 0, 7).add('luz', new THREE.IcosahedronGeometry(0.17, 0).translate(0.2, 8.7, 0));
    for (let i = 0; i < 6; i++) for (const k of [-1, 1]) p.add('goma', new THREE.TorusGeometry(0.36, 0.12, 4, 8), place(-4.6 + i * 1.6, 1.2, k * 2.2));
    if (moving) trail(p, 14, 4.4);
    return p;
  }

  /** Gaviota: dos alas. Tamaño exagerado, para que se vea. */
  const gull = () => new Pieza().add('blanco', new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0.5, 0, 0, -0.35, 0, 0, -0.1, 0.5, 1.2, 0.5, 0, 0, -0.1, 0.5, -1.2, -0.35, 0, 0, -0.1, 0.5, 1.2, -0.35, 0.02, 0.1, -0.7, 0.3, 2.3, -0.1, 0.5, -1.2, -0.7, 0.3, -2.3, -0.35, 0.02, -0.1], 3)));

  const buoy = () => new Pieza().lathe('rojo', [[0, -0.4], [1, 0], [1, 0.6], [0.5, 1.1], [0.3, 2.8]], 0, 0, 0, 8).lathe('luz', [[0.3, 2.8], [0.36, 3.3], [0, 3.6]], 0, 0, 0, 6);

  /* ---------- tierra ---------- */

  /** Muelle de tablones, `len` metros hacia -z… desde el malecón (z = 0) mar adentro (+z). La cubierta está a 0,55. */
  function jetty(len, w = 7) {
    const p = new Pieza().box('tablones', w, 0.4, len + 1.2, 0, 0.15, len / 2 - 0.6).box('tronco', w + 0.3, 0.35, 0.35, 0, 0.25, len);
    for (const k of [-1, 1]) p.box('tronco', 0.35, 0.4, len, k * (w / 2), 0.25, len / 2);
    for (let z = 1.2; z <= len; z += 4) for (const k of [-1, 1]) {
      p.lathe('tronco', [[0.34, -2.6], [0.32, 1.35], [0, 1.45]], k * (w / 2 + 0.15), 0, z, 6);
      if (Math.round(z / 4) % 2) p.lathe('hierro', [[0.24, 0], [0.16, 0.12], [0.15, 0.5], [0.26, 0.6], [0, 0.78]], k * (w / 2 - 0.6), 0.55, z + 1.6, 7);
    }
    return p;
  }

  /** Grúa de pórtico: camina por rieles sobre el malecón; la pluma mira a +z (al agua). */
  function crane(turn = 0) {
    const p = new Pieza();
    for (const a of [-1, 1]) for (const z of [-2.2, 2.2]) {
      p.beam('grua', [a * 2.6, 0.4, z], [a * 1.7, 6.4, z * 0.8], 0.17).box('hierro', 0.9, 0.5, 0.4, a * 2.6, 0, z);
      p.beam('grua', [a * 2.6, 0.6, -2.2 * Math.sign(z)], [a * 1.8, 6, 1.9 * Math.sign(z)], 0.08);
    }
    p.box('grua', 4.4, 0.45, 4.6, 0, 6.3).lathe('hierro', [[1.5, 6.75], [1.5, 7.1], [0, 7.1]], 0, 0, 0, 10);
    const top = new Pieza().box('grua', 2.9, 2.5, 3.6, 0, 7.1, -0.8).box('hierro', 3.2, 0.2, 4, 0, 9.6, -0.8).box('vidrioauto', 1.5, 1, 0.1, 0, 8.1, 1.03).box('hierro', 2.6, 1.6, 1, 0, 7.3, -3);
    const tip = [0, 18.5, 12.5];
    for (const k of [-1, 1]) top.beam('grua', [k * 1.1, 8, 1], [k * 0.18, tip[1], tip[2]], 0.13);
    for (let i = 0; i < 7; i++) {
      const at = (t, k) => [k * (1.1 - 0.92 * t), 8 + 10.5 * t, 1 + 11.5 * t];
      top.beam('grua', at(i / 7, i % 2 ? 1 : -1), at((i + 1) / 7, i % 2 ? -1 : 1), 0.055);
    }
    top.beam('grua', [0, 9.7, -0.6], [0, 12.4, -1.4], 0.12);
    rope(top, [0, 12.4, -1.4], tip);
    rope(top, [0, 12.4, -1.4], [0, 9.2, -3.2]);
    rope(top, tip, [0, 6.4, 12.5], 0.05);
    top.box('madera', 1.7, 1.2, 1.7, 0, 4.4, 12.5).box('tronco', 1.8, 0.16, 1.8, 0, 5.2, 12.5);
    for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) rope(top, [0, 6.6, 12.5], [a, 5.6, 12.5 + b]);
    return p.use(top, 0, 0, 0, turn);
  }
  mats.grua = lam({ color: '#4d6a66' });

  /** Depósito: portones, muelle de carga, aparejos y linternón. El frente mira a +z. */
  function warehouse(i = 0) {
    const W = 21, D = 9, H = 8.6, p = new Pieza().box('liso', W, H, D).box('claro', W + 0.4, 0.45, D + 0.4, 0, H).box('claro', W + 0.2, 0.35, D + 0.2, 0, 4.3).box('piedra', W + 0.8, 0.9, 1.6, 0, 0, D / 2 + 0.6);
    const roof = i % 2 ? 'teja' : 'pizarra';
    p.along(roof, [[D / 2 + 0.5, 0], [0, 4], [-D / 2 - 0.5, 0], [-D / 2 - 0.5, 0.25], [0, 4.3], [D / 2 + 0.5, 0.25]], -W / 2 - 0.4, W / 2 + 0.4, 0, H + 0.4);
    p.along('liso', [[D / 2, 0], [0, 3.95], [-D / 2, 0]], -W / 2, W / 2, 0, H + 0.4);
    p.along('cristal', [[1.2, 0], [0, 1], [-1.2, 0]], -W / 2 + 2, W / 2 - 2, 0, H + 3.9);
    for (const s of [-1, 1]) for (let j = 0; j < 6; j++) p.box('claro', 0.55, H, 0.3, (j / 5 - 0.5) * (W - 0.6), 0, s * (D / 2 + 0.06));
    for (let j = 0; j < 5; j++) {
      const x = (j - 2) * 4.08, gate = j % 2 === i % 2;
      for (const s of [-1, 1]) {
        p.box('claro', 2.9, 0.3, 0.3, x, 3.75, s * (D / 2 + 0.05)).box(gate && s > 0 ? 'tronco' : 'vidriera', gate && s > 0 ? 2.6 : 1.9, gate && s > 0 ? 2.9 : 1.9, 0.16, x, gate && s > 0 ? 0.9 : 1.6, s * (D / 2 + 0.04));
        p.box(gate && s > 0 ? 'madera' : 'vidriera', 1.8, 2.2, 0.16, x, 5.2, s * (D / 2 + 0.04)).box('claro', 2.2, 0.25, 0.3, x, 7.5, s * (D / 2 + 0.05));
      }
      if (gate) {
        p.beam('hierro', [x, H + 0.3, D / 2], [x, H + 0.6, D / 2 + 2.2], 0.12);
        rope(p, [x, H + 0.6, D / 2 + 2.1], [x, 3, D / 2 + 2.1]);
        p.box('madera', 1, 0.8, 1, x, 2.2, D / 2 + 2.1);
      }
    }
    return p;
  }

  /** Mercado de pescado: galpón abierto, con mesas y cajones. */
  function market() {
    const p = new Pieza().box('piedra', 15, 0.35, 8);
    for (let i = 0; i < 6; i++) for (const k of [-1, 1]) p.box('hierro', 0.28, 4.2, 0.28, -7 + i * 2.8, 0.3, k * 3.6).beam('hierro', [-7 + i * 2.8, 3.4, k * 3.6], [-7 + i * 2.8, 4.5, k * 2.4], 0.08);
    p.along('cobre', [[4.6, 0], [0, 2], [-4.6, 0], [-4.6, 0.2], [0, 2.25], [4.6, 0.2]], -8, 8, 0, 4.4);
    p.along('cristal', [[1, 0], [0, 0.8], [-1, 0]], -6.5, 6.5, 0, 6.2);
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) p.box('madera', 2.2, 0.9, 1.1, -5.6 + i * 2.8, 0.35, k * 1.7).box('blanco', 1.9, 0.16, 0.85, -5.6 + i * 2.8, 1.25, k * 1.7).box((i + k) % 2 ? 'azulado' : 'lonaroja', 1.2, 0.12, 0.4, -5.6 + i * 2.8, 1.4, k * 1.7);
    return p.box('luz', 0.5, 0.3, 0.5, -3.5, 4.2).box('luz', 0.5, 0.3, 0.5, 3.5, 4.2);
  }

  /** Aduana: el edificio con torre de reloj que mira al puerto. */
  function customs() {
    const p = new Pieza().box('claro', 17, 1, 9).box('caliza', 16, 9, 8, 0, 1).box('claro', 17, 0.7, 9, 0, 10);
    p.along('cobre', [[4.4, 0], [2.6, 2.6], [-2.6, 2.6], [-4.4, 0]], -8.4, 8.4, 0, 10.7);
    p.box('caliza', 5, 13, 5, 0, 1, 2.2).box('claro', 5.8, 0.7, 5.8, 0, 14, 2.2);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      p.box('claro', 0.8, 4.6, 0.8, (i % 2 ? 1 : -1) * 2, 14.7, 2.2 + (i < 2 ? 1 : -1) * 2).add('reloj', new THREE.CircleGeometry(1.5, 18), place(Math.sin(a) * 1.75, 17, 2.2 + Math.cos(a) * 1.75, a), { own: true });
    }
    p.box('caliza', 3.4, 4.6, 3.4, 0, 14.7, 2.2).box('claro', 5.4, 0.5, 5.4, 0, 19.3, 2.2).lathe('cobre', [[3, 0], [2.4, 1.4], [0.8, 3.2], [0.4, 4.6], [0, 6.4]], 0, 19.8, 2.2, 8);
    for (const x of [-1.5, 1.5]) p.lathe('claro', [[0.34, 0], [0.28, 4]], x, 1, 5.3, 8);
    p.box('claro', 4.4, 0.6, 1.8, 0, 5, 5.2).box('tronco', 1.7, 3, 0.2, 0, 1, 4.76);
    for (let i = 0; i < 4; i++) p.box('piedra', 5 - i * 0.3, 0.25, 0.5, 0, i * 0.25, 6.6 - i * 0.4);
    return p;
  }

  /** Vagón de carga: 'cerrado' o 'carbon'. */
  function wagon(kind = 'cerrado') {
    const p = new Pieza().box('hierro', 6.4, 0.3, 2.2, 0, 0.75);
    for (const x of [-2.2, 2.2]) for (const z of [-0.95, 0.95]) p.add('goma', new THREE.CylinderGeometry(0.45, 0.45, 0.16, 9).rotateX(Math.PI / 2), place(x, 0.5, z));
    if (kind === 'cerrado') return p.box('vagon', 6, 2.3, 2.5, 0, 1.05).box('tronco', 1.5, 2, 2.56, 0, 1.1).along('hierro', [[1.4, 0], [0.8, 0.35], [-0.8, 0.35], [-1.4, 0]], -3.1, 3.1, 0, 3.35);
    p.box('tronco', 6, 1.2, 2.4, 0, 1.05);
    const r = rng('carbonera');
    for (let i = 0; i < 9; i++) p.add('goma', new THREE.IcosahedronGeometry(0.55 + r() * 0.25, 0).translate(-2.4 + i * 0.6, 2.25, (r() - 0.5) * 1.1));
    return p;
  }

  /** El faro, sobre su peñón, con la casa del cuidador. La linterna queda a 27,4 m. */
  function lighthouse() {
    const p = new Pieza(), r = rng('el-penon');
    for (let i = 0; i < (LITE ? 26 : 44); i++) {
      const a = r() * TAU, d = 4 + Math.sqrt(r()) * 7.5, s = 1.4 + r() * 2.2;
      p.add('roca', new THREE.IcosahedronGeometry(s, 0).scale(1.2, 0.7, 1), place(Math.cos(a) * d * 1.25, 1.4 - d * 0.2 + r() * 0.5, Math.sin(a) * d, r() * 6));
    }
    p.lathe('roca', [[13, -1.6], [10, 0.6], [6.5, 1.5], [0, 1.7]], 0, 0, 0, 13);
    const R = (y) => 2.9 - 0.062 * y - 0.5 * Math.min(1, y / 4) * 0.4;
    p.lathe('piedra', [[4, 1.4], [4, 2.6], [3.3, 2.9]], 0, 0, 0, 16);
    const bands = 6, h = 20.4 / bands;
    for (let i = 0; i < bands; i++) p.lathe(i % 2 ? 'rojo' : 'blanco', [[R(i * h), 2.8 + i * h], [R((i + 1) * h), 2.8 + (i + 1) * h]], 0, 0, 0, 18);
    for (const [y, a] of [[7, 0.3], [12.5, 2.2], [18, 4]]) p.box('luz', 0.6, 1, 0.2, Math.sin(a) * (R(y - 2.8) - 0.02), y, Math.cos(a) * (R(y - 2.8) - 0.02), a);
    p.box('tronco', 1.2, 2.2, 0.3, 0, 2.9, R(1) + 0.02);
    p.lathe('claro', [[1.4, 22.6], [2.5, 23.2], [2.6, 23.5], [0, 23.5]], 0, 0, 0, 16);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU;
      p.railing([Math.cos(a) * 2.45, Math.sin(a) * 2.45], [Math.cos(b) * 2.45, Math.sin(b) * 2.45], 23.5, 1);
    }
    p.lathe('rojo', [[1.45, 23.5], [1.45, 24.7]], 0, 0, 0, 12).lathe('luz', [[0.95, 24.9], [1.05, 26], [0.95, 27.2]], 0, 0, 0, 10);
    for (let i = 0; i < 8; i++) p.box('hierro', 0.1, 2.6, 0.1, Math.cos((i / 8) * TAU) * 1.4, 24.7, Math.sin((i / 8) * TAU) * 1.4);
    p.lathe('rojo', [[1.8, 27.2], [1.3, 28.1], [0.5, 28.8], [0.28, 29.3], [0, 30.4]], 0, 0, 0, 12);
    // la casa
    p.box('blanco', 6.4, 3.2, 4.6, 6.6, 1.2, -0.6).along('teja', [[2.8, 0], [0, 2.2], [-2.8, 0], [-2.8, 0.2], [0, 2.45], [2.8, 0.2]], -3.6, 3.6, 6.6, 4.3, -0.6).along('blanco', [[2.3, 0], [0, 1.9], [-2.3, 0]], -3.2, 3.2, 6.6, 4.3, -0.6);
    for (const x of [4.9, 8.3]) p.box('luz', 0.9, 1, 0.12, x, 2.5, 1.72);
    return p.box('tronco', 1, 2, 0.14, 6.6, 1.3, 1.73).box('liso', 0.8, 2.6, 0.8, 8.8, 5, -0.8);
  }

  /** Piedras del rompeolas a lo largo de `pts` (en metros), y la baliza de la punta. */
  function breakwater(pts) {
    const p = new Pieza(), r = rng('el-rompeolas');
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len;
      p.box('piedra', len + 0.6, 2.6, 3.4, (ax + bx) / 2, -1.2, (az + bz) / 2, -Math.atan2(bz - az, bx - ax));
      for (let s = 0; s < len; s += LITE ? 2.2 : 1.35) for (const k of [-1, 1]) {
        const o = k * (2.1 + r() * 2.2), t = s / len, q = 1 + r() * 0.9;
        p.add('roca', new THREE.IcosahedronGeometry(q, 0).scale(1.15, 0.8, 1), place(ax + (bx - ax) * t + nx * o, 0.5 - Math.abs(o) * 0.32, az + (bz - az) * t + nz * o, r() * 6));
      }
    }
    const [ex, ez] = pts[pts.length - 1];
    p.lathe('piedra', [[4.4, -1.4], [3.8, 1.8], [0, 1.8]], ex, 0, ez, 12).lathe('rojo', [[1.4, 1.8], [1.05, 8]], ex, 0, ez, 12).lathe('blanco', [[1.33, 4], [1.2, 5.8]].map(([a, b]) => [a + 0.02, b]), ex, 0, ez, 12);
    return p.lathe('blanco', [[1.05, 8], [1.7, 8.2], [1.7, 8.5], [0, 8.5]], ex, 0, ez, 12).lathe('luz', [[0.7, 8.5], [0.7, 10]], ex, 0, ez, 8).lathe('rojo', [[1.1, 10], [0.5, 10.8], [0, 11.6]], ex, 0, ez, 10);
  }

  return { liner, freighter, clipper, smack, tug, gull, buoy, jetty, portalCrane: crane, warehouse, market, customs, wagon, lighthouse, breakwater };
}
