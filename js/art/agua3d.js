/**
 * Agua para las escenas en 3D: refleja el cielo, más cuanto más de costado se
 * la mira, y brilla hacia el sol. La usan la bahía de Elendel y la de T'Telir.
 */
const srgb = (THREE, hex) => {
  const c = new THREE.Color(hex).getRGB({}, THREE.SRGBColorSpace);
  return new THREE.Vector3(c.r, c.g, c.b);
};

/** `look.water`: [hondo, horizonte, cielo alto, brillo]; `scale`: menos de 1 agranda las olas (escenas más grandes).
 * `coast`: { map, box: [x, z, ancho, largo], reach, shoal, calm }, a qué distancia queda la costa: aclara los bajos y
 * les pone espuma, salvo a menos de `calm` del centro. `fade`: [x0, x1], entre qué x aparece. */
export function waterMaterial(THREE, look, sun, fog, { scale = 1, coast = null, fade = null } = {}) {
  const [deep, low, high, glint] = look.water.map((c) => new THREE.Color(c));
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: !!fade,
    defines: { ...(coast && { COAST: '' }), ...(fade && { FADE: '' }) },
    uniforms: {
      uT: { value: 0 }, uSun: { value: sun }, uDeep: { value: deep }, uLow: { value: low }, uHigh: { value: high }, uGlint: { value: glint },
      uFog: { value: srgb(THREE, look.fog) }, uNear: { value: fog.near }, uFar: { value: fog.far }, uScale: { value: scale },
      ...(coast && { uCoast: { value: coast.map }, uBox: { value: new THREE.Vector4(...coast.box) }, uReach: { value: coast.reach }, uCalm: { value: coast.calm }, uShoal: { value: new THREE.Color(coast.shoal) } }),
      ...(fade && { uFade: { value: new THREE.Vector2(...fade) } }),
    },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform float uT, uNear, uFar, uScale; uniform vec3 uSun, uDeep, uLow, uHigh, uGlint, uFog; varying vec3 vW;
      #ifdef COAST
        uniform sampler2D uCoast; uniform vec4 uBox; uniform float uReach, uCalm; uniform vec3 uShoal;
      #endif
      #ifdef FADE
        uniform vec2 uFade;
      #endif
      void main() {
        vec3 toEye = cameraPosition - vW; float d = length(toEye); vec3 V = toEye / d;
        vec2 q = vW.xz * uScale; float calm = 1.0 / (1.0 + d * d * uScale * uScale * 0.0012);
        #ifdef COAST // mar abierto: se deforma la trama para que las olas no queden en fila
          q += 0.75 * vec2(sin(q.y * 0.31 + uT * 0.1) + 0.5 * sin(q.y * 0.83 + q.x * 0.4), sin(q.x * 0.27 - uT * 0.08) + 0.5 * sin(q.x * 0.71 - q.y * 0.5));
          float gust = 0.62 + 0.38 * sin(q.x * 0.19 + 1.7 * sin(q.y * 0.13 + uT * 0.03));
        #else
          float gust = 1.0;
        #endif
        vec2 s = vec2(0.0);
        s += vec2(1.0, 0.4) * cos(dot(q, vec2(2.1, 0.8)) + uT * 0.9 + sin(q.y * 0.7) * 1.4);
        s += vec2(-0.5, 1.0) * cos(dot(q, vec2(-1.7, 3.3)) + uT * 1.1 + sin(q.x * 0.9) * 1.2);
        s += vec2(0.8, 0.9) * cos(dot(q, vec2(6.1, 7.3)) - uT * 1.7) * 0.6;
        s += vec2(-0.9, 0.5) * cos(dot(q, vec2(-11.0, 5.0)) - uT * 2.1) * 0.5;
        #ifdef COAST
          float fine = 1.0 / (1.0 + d * d * 0.004); // de cerca, el rizado chico
          s += (vec2(0.7, 0.7) * cos(dot(q, vec2(13.0, 17.0)) + uT * 2.6 + sin(q.x * 3.0)) + vec2(-0.8, 0.6) * cos(dot(q, vec2(-23.0, 15.0)) - uT * 3.1 + sin(q.y * 4.0))) * 0.55 * fine;
        #endif
        vec3 N = normalize(vec3(s.x * 0.05 * calm * gust, 1.0, s.y * 0.05 * calm * gust));
        vec3 Rf = reflect(-V, N); Rf.y = abs(Rf.y);
        float F = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
        vec3 deep = uDeep; float foam = 0.0;
        #ifdef COAST
          vec2 c = (vW.xz - uBox.xy) / uBox.zw;
          float inside = step(0.0, min(min(c.x, c.y), min(1.0 - c.x, 1.0 - c.y)));
          float off = mix(uReach, max(0.0, (0.5 - texture2D(uCoast, clamp(c, 0.0, 1.0)).r) * 2.0 * uReach), inside);
          float wild = smoothstep(uCalm - 1.0, uCalm + 2.0, length(vW.xz));
          deep = mix(uDeep, uShoal, (exp(-off * 1.1) * mix(0.35, 0.9, wild)));
          float broken = 0.5 + 0.5 * sin(vW.x * 2.3 + sin(vW.z * 3.1) * 1.7);
          float roll = 0.5 + 0.5 * sin(off * 7.0 + uT * 0.8 + sin(vW.x * 1.3 + vW.z) * 1.2);
          foam = wild * (smoothstep(0.8, 1.0, roll) * smoothstep(1.7, 0.2, off) * (0.35 + 0.65 * broken) + smoothstep(0.62, 0.44, off + 0.08 * sin(uT * 0.7 + vW.x)) * 0.7);
          foam += (1.0 - wild) * smoothstep(0.1, 0.03, off) * 0.25;
        #endif
        vec3 col = mix(deep, mix(uLow, uHigh, smoothstep(0.02, 0.55, Rf.y)), clamp(F * 0.9 + 0.1, 0.0, 1.0));
        float g = max(dot(Rf, uSun), 0.0);
        col += uGlint * (pow(g, 260.0) * 2.2 + pow(g, 14.0) * 0.18);
        #ifdef COAST
          col = mix(col, uShoal * 0.35 + mix(uLow, uHigh, 0.35) * 0.95, clamp(foam, 0.0, 1.0) * 0.75);
        #endif
        gl_FragColor = vec4(col, 1.0);
        #ifdef FADE
          gl_FragColor.a = smoothstep(uFade.x, uFade.y, vW.x);
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, smoothstep(uNear, uFar, d));
      }`,
  });
}
