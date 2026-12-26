/**
 * El piso de Elendel: adoquines, veredas, cordones y costaneras. No hay mallas
 * de calles: la placa de video sabe el plano de la ciudad (avenidas, anillos,
 * canales) y pinta cada punto según a qué distancia está de cada cosa. Así las
 * esquinas cierran solas y el dibujo es nítido a cualquier distancia. También
 * abre el suelo donde hay agua, que corre más abajo, entre muros.
 */
import { LITE, canvasTexture } from '../../../views/scene3d.js';
import { rng } from '../../../art/random.js';

/** Cuatro pisos en una lámina (2 × 2): adoquín, baldosa, ladrillo y losa vieja. Cada uno se repite sin cortes. */
function pavingAtlas(THREE) {
  const S = 512, r = rng('el-pisos');
  const stone = (g, x, y, w, h, rgb, vary, gap, round = 0) => {
    const k = (r() - 0.5) * vary, warm = (r() - 0.5) * vary * 0.35;
    const c = (d = 0) => `rgb(${rgb.map((v, i) => Math.max(0, Math.min(255, v * (1 + k + d) + (i === 0 ? warm : i === 2 ? -warm : 0) * 90)) | 0).join()})`;
    // lo que se pasa del borde vuelve a entrar por el otro lado
    for (const ox of x + w > S ? [0, -S] : [0]) for (const oy of y + h > S ? [0, -S] : [0]) {
      const X = x + ox + gap / 2, Y = y + oy + gap / 2, W = w - gap, H = h - gap;
      g.fillStyle = c(-0.16);
      g.beginPath();
      g.roundRect(X, Y, W, H, round);
      g.fill();
      g.fillStyle = c(0.03);
      g.beginPath();
      g.roundRect(X, Y, W - gap * 0.6, H - gap * 0.6, round);
      g.fill();
      g.fillStyle = 'rgba(255,250,235,0.1)';
      g.fillRect(X + round, Y, W - round * 2, Math.max(1, gap * 0.5));
    }
  };
  const kinds = [
    (g) => { // adoquines, en hileras trabadas
      g.fillStyle = '#4b463f';
      g.fillRect(0, 0, S, S);
      for (let j = 0; j < 16; j++) for (let x = (j % 2) * 24, end = x + S - 1; x < end; ) {
        const w = Math.min(end + 1 - x, 40 + Math.floor(r() * 16)), W = end + 1 - x - w < 30 ? end + 1 - x : w;
        stone(g, x % S, j * 32, W, 32, [142, 134, 124], 0.36, 5, 7);
        x += W;
      }
    },
    (g) => { // baldosas de vereda
      g.fillStyle = '#857b6b';
      g.fillRect(0, 0, S, S);
      for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) stone(g, ((i + (j % 2) / 2) * S) / 6, j * 64, S / 6, 64, [190, 180, 160], 0.13, 3);
    },
    (g) => { // ladrillo en espiga
      g.fillStyle = '#5a4a42';
      g.fillRect(0, 0, S, S);
      const u = 32;
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
        const k = (((i - j) % 4) + 4) % 4;
        if (k === 0) stone(g, i * u, j * u, u * 2, u, [146, 112, 94], 0.24, 4, 2);
        if (k === 3) stone(g, i * u, ((j + 15) % 16) * u, u, u * 2, [138, 104, 88], 0.24, 4, 2);
      }
    },
    (g) => { // losas viejas, desparejas
      g.fillStyle = '#675f52';
      g.fillRect(0, 0, S, S);
      for (let j = 0, y = 0; j < 6; j++) {
        const h = [92, 78, 88, 80, 94, 80][j];
        for (let x = (j * 57) % S, end = x + S; x < end - 1; ) {
          let w = 70 + r() * 70;
          if (end - x - w < 60) w = end - x;
          stone(g, x % S, y, w, h, [152, 143, 128], 0.2, 5, 3);
          x += w;
        }
        y += h;
      }
    },
  ];
  const size = LITE ? 1024 : 2048;
  const t = canvasTexture(THREE, size, size, (g) => kinds.forEach((paint, k) => {
    g.save();
    g.scale(size / 2 / S, size / 2 / S);
    g.translate((k % 2) * S, k < 2 ? S : 0);
    g.beginPath();
    g.rect(0, 0, S, S);
    g.clip();
    paint(g);
    const n = rng(`mugre-${k}`);
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = `rgba(${n() < 0.55 ? '20,16,12' : '255,245,225'},${n() * 0.1})`;
      g.fillRect(n() * S, n() * S, 2 + n() * 3, 2 + n() * 2);
    }
    g.restore();
  }));
  t.anisotropy = 8;
  return t;
}

/** El muro del canal, de abajo hacia arriba: agua, verdín, sillares y la piedra del borde. Mide 1 (10 m) de largo. */
export function quayTexture(THREE) {
  const r = rng('el-muelle');
  return canvasTexture(THREE, 512, 256, (g) => {
    g.fillStyle = '#5d564c';
    g.fillRect(0, 0, 512, 256);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) {
      const k = 0.86 + r() * 0.24;
      g.fillStyle = `rgb(${158 * k},${148 * k},${130 * k})`;
      g.fillRect(((i + (j % 2) / 2) * 64) % 512 + 1.5, 118 + j * 34.5, 61, 32);
    }
    const wet = g.createLinearGradient(0, 128, 0, 256);
    wet.addColorStop(0, 'rgba(40,52,38,0)');
    wet.addColorStop(0.35, 'rgba(48,62,40,0.4)');
    wet.addColorStop(0.62, 'rgba(34,50,34,0.85)');
    wet.addColorStop(1, 'rgba(20,32,28,1)');
    g.fillStyle = wet;
    g.fillRect(0, 118, 512, 138);
    for (let i = 0; i < 60; i++) { // chorreaduras
      g.fillStyle = `rgba(30,38,28,${0.1 + r() * 0.2})`;
      g.fillRect(r() * 512, 118, 1 + r() * 5, 20 + r() * 80);
    }
    for (let i = 0; i < 5; i++) { // la piedra del borde: arriba y de canto
      const k = 0.94 + r() * 0.1;
      g.fillStyle = `rgb(${182 * k},${173 * k},${154 * k})`;
      g.fillRect(i * 102.4 + 1, 0, 100.4, 88);
      g.fillStyle = `rgb(${164 * k},${155 * k},${136 * k})`;
      g.fillRect(i * 102.4 + 1, 90, 100.4, 26);
    }
    for (let i = 0; i < 700; i++) {
      g.fillStyle = `rgba(${r() < 0.6 ? '40,34,26' : '255,248,230'},${r() * 0.14})`;
      g.fillRect(r() * 512, r() * 118, 2 + r() * 3, 2);
    }
  }, { repeat: [1, 1] });
}

const f = (v) => Number(v).toFixed(5);

/**
 * Viste `mat` (el campo, con su propio mapa) con el piso de la ciudad.
 * `plan`: { RAD, MID, MOAT, ISLE, TURN, END, canals, ends, river(x) → z, lamps, street }.
 * Las medidas de las calles están en `STREETS`: las usan también los que ponen
 * faroles, árboles y gente.
 */
export const STREETS = { avenue: 0.27, outer: 0.3, middle: 0.25, inner: 0.2, walk: 0.15 };

export function streets(THREE, mat, plan) {
  const { RAD, MID, MOAT, ISLE, TURN, END, canals, ends, street, coast, quays, lights } = plan, W = 512, X = 33;
  const line = new Float32Array(W);
  for (let i = 0; i < W; i++) line[i] = plan.river(((i + 0.5) / W) * 2 * X - X);
  const river = new THREE.DataTexture(line, W, 1, THREE.RedFormat, THREE.FloatType);
  river.needsUpdate = true;
  const uniforms = { eRiver: { value: river }, ePisos: { value: pavingAtlas(THREE) }, eLamp: { value: street }, eCoast: { value: coast.map } };
  const v2 = ([x, z]) => `vec2(${f(x)}, ${f(z)})`;
  const base = mat.onBeforeCompile, n = canals.length, S = STREETS;
  mat.onBeforeCompile = (s) => {
    base(s);
    Object.assign(s.uniforms, uniforms);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D eRiver, ePisos, eCoast; uniform float eLamp;
        const vec2 CANAL[${n}] = vec2[${n}](${canals.map((a) => `vec2(${f(Math.cos(a))}, ${f(Math.sin(a))})`).join(', ')});
        const float FIN[${n}] = float[${n}](${ends.map((e) => (e ? '1.0' : '0.0')).join(', ')});
        // distancia al agua (negativa adentro); en \`side\`, a lo largo del canal más cercano
        float toWater(vec2 p, float d, out vec2 side) {
          float w = abs(d - ${f((ISLE + MOAT) / 2)}) - ${f((MOAT - ISLE) / 2)};
          side = vec2(0.0);
          float k = (p.x + ${f(X)}) / ${f(2 * X)} * ${f(W)} - 0.5, i = floor(k);
          float rz = mix(texelFetch(eRiver, ivec2(clamp(i, 0.0, ${f(W - 1)}), 0), 0).r, texelFetch(eRiver, ivec2(clamp(i + 1.0, 0.0, ${f(W - 1)}), 0), 0).r, k - i);
          if (abs(p.x) > ${f(ISLE + 0.2)}) {
            float q = abs(p.y - rz) - 0.9;
            if (q < w) { w = q; side = vec2(p.x, p.y - rz); }
          }
          for (int j = 0; j < ${n}; j++) {
            float t = dot(p, CANAL[j]), c = p.y * CANAL[j].x - p.x * CANAL[j].y;
            if (t < ${f(ISLE)}) continue;
            float q = max(abs(c) - 0.36, t - ${f(END)});
            q = min(q, length(vec2(t - ${f(TURN)}, c)) - 0.78);
            if (FIN[j] > 0.5) q = min(q, length(vec2(t - ${f(END)}, c)) - 1.05);
            if (q < w) { w = q; side = vec2(t, c); }
          }
          return w;
        }
        const vec2 MALECON[${quays.length}] = vec2[${quays.length}](${quays.map(v2).join(', ')});
        const vec2 FAROL[${lights.length}] = vec2[${lights.length}](${lights.map(v2).join(', ')});
        // el malecón más cercano: a lo largo y tierra adentro
        vec2 toQuay(vec2 p, out vec2 dir) {
          vec2 best = vec2(0.0, 99.0); float near = 99.0;
          for (int j = 0; j < ${quays.length - 1}; j++) {
            if (j == 2) continue; // la boca del río
            vec2 a = MALECON[j], e = MALECON[j + 1] - a; float l = length(e); e /= l;
            vec2 q = p - a; float s = dot(q, e), o = q.x * e.y - q.y * e.x, far = length(vec2(s - clamp(s, 0.0, l), o));
            if (far < near) { near = far; best = vec2(s + float(j) * 3.7, far); dir = e; }
          }
          return best;
        }
        vec3 piso(float k, vec2 uv, float tile, mat2 turn, vec2 dx, vec2 dy) {
          vec2 o = vec2(mod(k, 2.0), floor(k / 2.0)), q = fract(uv / tile);
          return textureGrad(ePisos, (o + clamp(q, 0.004, 0.996)) * 0.5, (turn * dx) * (0.5 / tile), (turn * dy) * (0.5 / tile)).rgb;
        }
        float bump(float x, float w) { return exp(-x * x / (w * w)); }
        vec3 eGlow = vec3(0.0);`)
      .replace('#include <map_fragment>', `
        vec2 eP = adPos.xz, eDx = dFdx(eP), eDy = dFdy(eP), eSide;
        float eD = length(eP), eA = atan(eP.y, eP.x), eW = toWater(eP, eD, eSide);
        float eB = (texture2D(eCoast, clamp((eP - ${v2(coast.box)}) / vec2(${f(coast.box[2])}, ${f(coast.box[3])}), 0.0, 1.0)).r - 0.5) * ${f(coast.reach * 2)};
        if (eW < 0.035 || eB < 0.045) discard;
        vec2 eQd = vec2(1.0, 0.0), eQ = toQuay(eP, eQd);
        float puerto = step(eP.x, -20.0) * step(-8.3, eP.y) * step(eP.y, 12.1) * smoothstep(2.5, 2.3, eQ.y);
        // el campo
        vec2 eG = vec2(eP.x + 2500.0, 2500.0 - eP.y);
        vec3 campo = textureGrad(map, eG / 30.0, vec2(eDx.x, -eDx.y) / 30.0, vec2(eDy.x, -eDy.y) / 30.0).rgb;
        vec3 suelo = campo;
        float orilla = ${f(RAD + 2.55)} + 0.28 * sin(eA * 23.0) + 0.2 * sin(eA * 57.0 + 1.0) + 0.12 * sin(eP.x * 9.0 + eP.y * 7.0);
        float ciudad = max(smoothstep(orilla + 0.35, orilla - 0.1, eD), puerto);
        vec2 eR = eP / max(eD, 0.001), eT = vec2(-eR.y, eR.x);
        // la avenida más cercana: a lo largo y de costado
        float aa = mod(eA - 0.392699, 0.785398); aa -= step(0.392699, aa) * 0.785398;
        float ax = eD * cos(aa), ac = eD * sin(aa);
        float cAve = abs(ac) - ${f(S.avenue)} + step(${f(RAD + 2.6)}, eD) * 9.0, cOut = abs(eD - ${f(RAD + 0.05)}) - ${f(S.outer)}, cMid = abs(eD - ${f(MID)}) - ${f(S.middle)}, cIn = abs(eD - ${f(MOAT + 0.47)}) - ${f(S.inner)};
        float cRing = min(cOut, min(cMid, cIn)), calle = min(cAve, cRing);
        float costa = eW;
        if (ciudad > 0.0) {
          float ca = cos(eA - aa), sa = sin(eA - aa);
          mat2 mAve = mat2(ca, -sa, sa, ca), mRing = mat2(eT.x, eR.x, eT.y, eR.y);
          float fila = eD < 10.0 ? 7.5 : eD < 14.0 ? 12.0 : eD < 20.0 ? 17.0 : 23.0; // la vuelta se cuenta sobre un radio fijo: sin cortes
          vec2 qAve = vec2(ax, ac), qRing = vec2(eA * fila, eD);
          bool ave = cAve < cRing;
          mat2 m = ave ? mAve : mRing;
          vec2 q = ave ? qAve : qRing;
          // manchas grandes, para que nada quede parejo
          float mugre = piso(3.0, eP, 9.0, mat2(1.0), eDx, eDy).g * 0.6 + piso(3.0, eP.yx + 3.7, 3.1, mat2(1.0), eDx, eDy).g * 0.4;
          mugre = clamp(0.62 + mugre * 0.75, 0.78, 1.14);
          // patios y pasajes entre las casas
          float lo = step(eD, ${f(MID)}), desde = mix(${f(MID + 0.42)}, ${f(MOAT + 0.75)}, lo), paso = mix(${f((RAD - 0.56 - MID - 0.42) / 4)}, ${f((MID - 0.42 - MOAT - 0.75) / 4)}, lo);
          float pas = abs(mod(eD - desde + 0.2, paso)) ; pas = min(pas, paso - pas) - 0.11;
          if (eD < desde + 1.0 || eD > ${f(RAD - 1.2)}) pas = 1.0;
          suelo = piso(3.0, qRing, 0.8, mRing, eDx, eDy) * vec3(0.98, 0.95, 0.91);
          if (pas < 0.03) suelo = mix(piso(0.0, qRing, 0.5, mRing, eDx, eDy) * vec3(0.86, 0.84, 0.84), suelo * 0.62, smoothstep(0.0, 0.03, pas) * step(pas, 0.03));
          // la costanera: ladrillo en espiga entre dos filas de piedra
          if (costa < 0.52) {
            vec2 qc = eSide; mat2 mc = mat2(1.0);
            suelo = costa < 0.15 || costa > 0.475 ? piso(1.0, vec2(qc.x, costa), 0.7, mc, eDx, eDy) * 0.92 : piso(2.0, qc, 0.55, mc, eDx, eDy);
            suelo *= 1.0 - 0.3 * bump(costa - 0.12, 0.03) - 0.25 * bump(costa - 0.52, 0.012);
          }
          float ancho = ${f(S.walk)};
          if (calle < ancho) {
            if (calle > 0.0) { // la vereda y su cordón
              suelo = piso(1.0, q, 0.8, m, eDx, eDy);
              float cordon = smoothstep(0.03, 0.024, calle);
              suelo = mix(suelo, vec3(0.62, 0.57, 0.48) * (0.88 + 0.12 * step(0.06, fract(q.x * 8.0))), cordon);
              suelo *= 1.0 - 0.35 * smoothstep(ancho - 0.02, ancho, calle);
            } else { // la calzada: huellas de ruedas, cuneta, bocas de tormenta
              suelo = piso(0.0, q, ave ? 0.5 : 0.46, m, eDx, eDy);
              float eje = ave ? abs(ac) : abs(eD - (cOut < min(cMid, cIn) ? ${f(RAD + 0.05)} : cMid < cIn ? ${f(MID)} : ${f(MOAT + 0.54)}));
              float huella = bump(eje - 0.085, 0.026) + bump(eje - 0.215, 0.026);
              suelo = mix(suelo, vec3(dot(suelo, vec3(0.333))) * vec3(0.78, 0.74, 0.7), 0.55 * min(1.0, huella));
              suelo *= 1.0 - 0.5 * smoothstep(-0.045, -0.004, calle);
              // los cruces, de losa clara
              float cruce = ave ? cRing : cAve;
              if (cruce > 0.03 && cruce < 0.13 && eD < ${f(RAD + 0.4)}) suelo = piso(1.0, vec2(ave ? ac : ax, cruce), 0.55, m, eDx, eDy) * 0.86;
              vec2 tapa = vec2(mod(q.x, 2.7) - 1.35, eje);
              float rt = length(tapa);
              suelo = mix(suelo, vec3(0.13, 0.13, 0.14) * (0.8 + 0.5 * step(0.5, fract(tapa.x * 70.0))), smoothstep(0.042, 0.037, rt));
              vec2 reja = vec2(mod(q.x + 0.6, 1.8) - 0.9, calle + 0.022);
              if (abs(reja.x) < 0.045 && abs(reja.y) < 0.014) suelo = vec3(0.07) + 0.12 * step(0.5, fract(reja.x * 90.0));
            }
          }
          // el malecón: losa grande, los rieles de las grúas y la vía de los vagones
          if (puerto > 0.0 && eQ.y < 0.92 && costa > 0.2) {
            mat2 mq = mat2(eQd.x, eQd.y, eQd.y, -eQd.x);
            suelo = piso(eQ.y < 0.7 ? 3.0 : 0.0, eQ, eQ.y < 0.7 ? 0.62 : 0.5, mq, eDx, eDy) * vec3(1.02, 0.99, 0.95);
            float riel = min(abs(abs(eQ.y - 0.4) - 0.22), abs(abs(eQ.y - 0.4) - 0.08));
            suelo = mix(suelo, vec3(0.2, 0.19, 0.19), smoothstep(0.022, 0.014, riel));
            suelo = mix(suelo, vec3(0.56, 0.55, 0.54), smoothstep(0.008, 0.004, riel));
          }
          suelo = mix(campo, suelo * mugre, ciudad);
          // charcos de luz bajo los faroles
          if (eLamp > 0.0) {
            float g = 0.0;
            if (cAve < 0.6) { float t = mod(ax - ${f(MOAT + 0.9)} + 0.63, 1.26) - 0.63; g += exp(-(t * t + pow(abs(ac) - ${f(S.avenue + 0.075)}, 2.0)) / 0.055); }
            for (int j = 0; j < 2; j++) {
              float R0 = j == 0 ? ${f(RAD + 0.05)} : ${f(MID)}, o = j == 0 ? ${f(S.outer + 0.09)} : ${f(S.middle + 0.08)}, cu = j == 0 ? ${f(Math.round((Math.PI * 2 * (RAD + 0.05)) / 1.15))} : ${f(Math.round((Math.PI * 2 * MID) / 1.15))};
              float u = mod(eA / 6.2831853, 1.0) * cu, i = floor(u + 0.5), t = (u - i) / cu * 6.2831853 * R0;
              g += exp(-(t * t + pow(eD - R0 - (mod(i, 2.0) > 0.5 ? o : -o), 2.0)) / 0.055);
            }
            if (costa < 0.8 && abs(eSide.x) > ${f(MOAT + 0.9)} && eD < ${f(RAD + 1.6)}) { float t = mod(abs(eSide.x) - ${f(MOAT + 1.35)} + 0.75, 1.5) - 0.75; g += exp(-(t * t + pow(costa - 0.2, 2.0)) / 0.05); }
            if (puerto > 0.0) for (int j = 0; j < ${lights.length}; j++) { vec2 l = eP - FAROL[j]; g += exp(-dot(l, l) / 0.09); }
            eGlow = suelo * vec3(1.0, 0.62, 0.27) * (min(g, 1.3) * 5.2 + 0.32) * ciudad * eLamp;
          }
        } else if (costa < 0.42) suelo = mix(vec3(0.46, 0.39, 0.29), campo, smoothstep(0.2, 0.42, costa)); // el camino de sirga
        diffuseColor.rgb *= suelo;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += eGlow;');
  };
  mat.customProgramCacheKey = () => 'suelo-elendel';
  return mat;
}

/** El adoquín solo, para la calzada de los puentes. Mide en metros. */
export function cobbles(THREE) {
  const r = rng('el-adoquin');
  return canvasTexture(THREE, 256, 256, (g) => {
    g.fillStyle = '#4b463f';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 10; j++) for (const oy of [0, -256]) {
      const k = 0.82 + (((i * 37 + j * 91) % 17) / 17) * 0.34;
      g.fillStyle = `rgb(${132 * k},${125 * k},${116 * k})`;
      g.beginPath();
      g.roundRect(i * 16 + 1, (j + (i % 2) / 2) * 25.6 + 1 + oy, 14, 23.4, 3);
      g.fill();
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '20,16,12' : '255,245,225'},${r() * 0.12})`;
      g.fillRect(r() * 256, r() * 256, 2, 2);
    }
  }, { repeat: [1 / 5, 1 / 5] });
}
