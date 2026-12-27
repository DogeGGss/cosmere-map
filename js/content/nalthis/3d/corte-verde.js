/**
 * Lo verde de Hallandren: el follaje, las plantas de los jardines y la selva
 * que cubre las lomas. Las copas llevan las normales de una bola, así la luz
 * las recorre pareja y no se les ven los triángulos.
 */
import { canvasTexture, LITE } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';

const TAU = Math.PI * 2;

/**
 * Hojas y flores. La textura guarda cuánta luz recibe cada hoja (rojo) y si es
 * una flor (verde): el color de cada planta tiñe las flores y deja las hojas
 * verdes. Con `bloom` = 1, todo toma el color de la planta.
 */
export function foliage(THREE, lam, seed, bloom) {
  const size = 256, map = canvasTexture(THREE, size, size, (g) => {
    const r = rng(seed), soft = bloom < 1;
    g.fillStyle = `rgb(120,${soft ? 40 : 255},0)`;
    g.fillRect(0, 0, size, size);
    const leaf = (x, y, s, thin, a, l, m) => {
      g.fillStyle = `rgb(${Math.round(l)},${m},0)`;
      for (const dx of [0, -size, size]) for (const dy of [0, -size, size]) {
        if (x + dx < -s || x + dx > size + s || y + dy < -s || y + dy > size + s) continue;
        g.beginPath();
        g.ellipse(x + dx, y + dy, s, s * thin, a, 0, TAU);
        g.fill();
      }
    };
    for (let i = 0; i < 1100; i++) leaf(r() * size, r() * size, 5 + r() * 7, 0.45, r() * TAU, 105 + (i / 1100) * 75 + r() * 28, soft ? 0 : 255);
    if (soft) for (let i = 0; i < 46 * bloom * 4; i++) { // ramilletes
      const cx = r() * size, cy = r() * size;
      for (let k = 0; k < 9; k++) leaf(cx + (r() - 0.5) * 26, cy + (r() - 0.5) * 26, 4 + r() * 3.4, 0.8, r() * TAU, 168 + r() * 62, 255);
    }
  }, { repeat: [1 / 2.4, 1 / 2.4], color: false });
  const mat = lam({ map }), base = mat.onBeforeCompile;
  mat.onBeforeCompile = (s) => {
    base(s);
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec4 flTex = texture2D(map, vMapUv);').replace('#include <color_fragment>', `
      vec3 flTint = vec3(0.5);
      #ifdef USE_COLOR
        flTint = vColor;
      #endif
      diffuseColor.rgb = mix(vec3(0.13, 0.32, 0.07), flTint, flTex.g) * flTex.r * 1.45;`);
  };
  return mat;
}

/** La selva vista desde arriba: miles de copas, cada una con su lado al sol, y alguna en flor. */
export function jungle(THREE, lam) {
  const size = 512, map = canvasTexture(THREE, size, size, (g) => {
    const r = rng('co-selva-copas');
    g.fillStyle = '#29502f';
    g.fillRect(0, 0, size, size);
    const tones = [['#3c7040', '#6f9f50'], ['#467a3c', '#86ad54'], ['#346a48', '#5f9a62'], ['#527f3c', '#98b558'], ['#3a6638', '#6a944c']], blooms = [['#a8683a', '#dca85a'], ['#9a4a6a', '#d68aa4']];
    for (let i = 0; i < 1500; i++) {
      const s = 7 + r() * r() * 17, x = r() * size, y = r() * size, [dark, light] = r() < 0.025 ? blooms[r() < 0.5 ? 0 : 1] : tones[Math.floor(r() * tones.length)];
      for (const dx of [0, -size, size]) for (const dy of [0, -size, size]) {
        const px = x + dx, py = y + dy;
        if (px < -s * 1.3 || px > size + s * 1.3 || py < -s * 1.3 || py > size + s * 1.3) continue;
        g.fillStyle = 'rgba(20,46,30,0.4)';
        g.beginPath();
        g.arc(px - s * 0.12, py - s * 0.3, s * 1.06, 0, TAU);
        g.fill();
        const gr = g.createRadialGradient(px + s * 0.1, py + s * 0.4, s * 0.1, px, py, s);
        gr.addColorStop(0, light);
        gr.addColorStop(1, dark);
        g.fillStyle = gr;
        g.beginPath();
        g.arc(px, py, s, 0, TAU);
        g.fill();
      }
    }
  }, { repeat: [1 / 74, 1 / 74] });
  const mat = lam({ map }), base = mat.onBeforeCompile;
  mat.onBeforeCompile = (s) => {
    base(s);
    // manchas anchas, para que no se note que se repite, y la roca donde es muy empinado
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 seWide = texture2D(map, vMapUv.yx * 0.17 + 0.37, 3.0).rgb, seMid = texture2D(map, vMapUv * mat2(0.29, 0.21, -0.21, 0.29) + 0.1, 1.0).rgb;
      diffuseColor.rgb = mix(diffuseColor.rgb, seMid, 0.35) * (0.45 + 3.4 * seWide.g);
      diffuseColor.rgb = mix(vec3(0.4, 0.29, 0.21) * (0.62 + 1.1 * seMid.g + 1.6 * seWide.g), diffuseColor.rgb, smoothstep(0.56, 0.72, adUp + (seMid.g - 0.16) * 0.7));`);
  };
  return mat;
}

/** Las plantas, como piezas para repetir. */
export function plants(THREE, { piece, place }) {
  const fine = LITE ? 0 : 1;
  /** Una bola irregular; `heart` es el centro de toda la copa: la luz la trata como un solo bulto. */
  const puff = (seed, detail, k, [x, y, z], s, squash = 0.8, heart = [x, y, z]) => {
    const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, nor = g.attributes.normal, seen = new Map(), r = rng(seed), n = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const at = [p.getX(i), p.getY(i), p.getZ(i)], key = at.map((v) => v.toFixed(3)).join();
      if (!seen.has(key)) seen.set(key, 1 - k / 2 + r() * k);
      const q = seen.get(key) * s, v = [at[0] * q, at[1] * q * squash, at[2] * q];
      n.set(at[0] + (x + v[0] - heart[0]) * 0.55, at[1] + (y + v[1] - heart[1]) * 0.55, at[2] + (z + v[2] - heart[2]) * 0.55).normalize();
      p.setXYZ(i, x + v[0], y + v[1], z + v[2]);
      nor.setXYZ(i, n.x, n.y, n.z);
    }
    return g;
  };
  /** Una hoja de palmera: el nervio que se arquea y, de cada lado, los folíolos. */
  const frond = (len, up) => {
    const pos = [], nor = [], N = LITE ? 7 : 11, at = (u) => [0, up * u * 1.55 - u * u * 2.3, u * len];
    for (let i = 0; i < N; i++) for (const s of [-1, 1]) {
      const u = 0.06 + (i / N) * 0.94, a = at(u), b = at(Math.min(1, u + 1.25 / N)), w = (0.3 + Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)) * 0.5) * (1 - u * 0.25);
      const tip = [s * w, a[1] - w * 0.42 - 0.03, a[2] + w * 0.62];
      pos.push(...(s > 0 ? [a, b, tip] : [a, tip, b]).flat());
      for (let k = 0; k < 3; k++) nor.push(s * 0.35, 0.92, 0.16);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return g;
  };
  const crown = (p, mat, seed, detail, list, heart, k = 0.3, squash = 0.8) => {
    list.forEach(([x, y, z, s], i) => p.add(mat, puff(`${seed}${i}`, detail, k, [x, y, z], s, squash, heart)));
    return p;
  };

  return {
    palma: () => piece((p) => {
      const bend = (t) => [t * t * 0.5, t * 4.2];
      for (let i = 0; i < 4; i++) {
        const [ax, ay] = bend(i / 4), [bx, by] = bend((i + 1) / 4);
        p.beam('tronco', [ax, ay, 0], [bx, by, 0], 0.15 - i * 0.015);
      }
      for (let i = 0; i < 13; i++) p.add('palma', frond(1.9 + (i % 3) * 0.3, [0.35, 0.95, 1.5][i % 3]), place(0.5, 4.16, 0, i * 2.4));
    }),
    arbol: () => piece((p) => {
      p.beam('tronco', [0, 0, 0], [0.1, 1.5, 0], 0.16).beam('tronco', [0.1, 1.3, 0], [0.8, 2.2, 0.2], 0.09).beam('tronco', [0.1, 1.3, 0], [-0.6, 2.3, -0.3], 0.09);
      crown(p, 'flor', 'co-copa', fine, [[0, 2.95, 0, 1.05], [0.98, 2.5, 0.35, 0.82], [-0.92, 2.55, -0.4, 0.86], [0.28, 2.42, -0.95, 0.78], [-0.3, 2.4, 0.98, 0.8], [0.55, 3.05, -0.35, 0.62], [-0.5, 3.1, 0.35, 0.6]], [0, 2.3, 0]);
    }),
    cipres: () => piece((p) => {
      const g = new THREE.LatheGeometry([[0.05, 0], [0.42, 0.35], [0.56, 1], [0.5, 1.8], [0.34, 2.9], [0.15, 3.9], [0, 4.4]].map(([a, b]) => new THREE.Vector2(a, b)), 9);
      p.add('follaje', g);
    }),
    mata: () => piece((p) => crown(p, 'flor', 'co-mata', fine, [[0, 0.34, 0, 0.6], [0.5, 0.24, 0.22, 0.42], [-0.42, 0.26, -0.12, 0.46]], [0, 0, 0], 0.36)),
    /* un almácigo bajo, para bordear los senderos */
    cantero: () => piece((p) => crown(p, 'flor', 'co-cantero', 0, [[-0.42, 0.1, 0.04, 0.34], [0.02, 0.13, -0.04, 0.38], [0.44, 0.1, 0.05, 0.33]], [0, -0.3, 0], 0.4, 0.75)),
    enredadera: () => piece((p) => {
      const r = rng('co-enredadera');
      for (let i = 0; i < 17; i++) {
        const x = (r() - 0.5) * 2, s = 0.2 + r() * 0.17;
        p.add('flor', puff(`co-gajo${i}`, 0, 0.4, [x, 0.12 - r() * r() * (2.5 - Math.abs(x) * 1.2), 0.17], s * 1.25, 1.05, [x * 0.8, -0.6, -0.9]));
      }
    }),
    /* la misma mata, más simple, para la selva lejana */
    monte: () => piece((p) => crown(p, 'follaje', 'co-monte', 0, [[0, 1.5, 0, 1.6], [1.4, 1.1, 0.6, 1.25], [-1.2, 1.2, -0.6, 1.35]], [0, 0.4, 0])),
    selva: () => piece((p) => crown(p, 'follaje', 'co-selva', fine, [[0, 1.5, 0, 1.5], [1.4, 1.1, 0.6, 1.15], [-1.2, 1.2, -0.6, 1.25]], [0, 0.4, 0])),
  };
}
