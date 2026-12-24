/**
 * Agua para las escenas en 3D: refleja el cielo, más cuanto más de costado se
 * la mira, y brilla hacia el sol. La usan la bahía de Elendel y la de T'Telir.
 */
const srgb = (THREE, hex) => {
  const c = new THREE.Color(hex).getRGB({}, THREE.SRGBColorSpace);
  return new THREE.Vector3(c.r, c.g, c.b);
};

/** `look.water`: [hondo, horizonte, cielo alto, brillo]; `scale`: menos de 1 agranda las olas (escenas más grandes). */
export function waterMaterial(THREE, look, sun, fog, { scale = 1 } = {}) {
  const [deep, low, high, glint] = look.water.map((c) => new THREE.Color(c));
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uT: { value: 0 }, uSun: { value: sun }, uDeep: { value: deep }, uLow: { value: low }, uHigh: { value: high }, uGlint: { value: glint },
      uFog: { value: srgb(THREE, look.fog) }, uNear: { value: fog.near }, uFar: { value: fog.far }, uScale: { value: scale },
    },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform float uT, uNear, uFar, uScale; uniform vec3 uSun, uDeep, uLow, uHigh, uGlint, uFog; varying vec3 vW;
      void main() {
        vec3 toEye = cameraPosition - vW; float d = length(toEye); vec3 V = toEye / d;
        vec2 q = vW.xz * uScale; float calm = 1.0 / (1.0 + d * d * uScale * uScale * 0.0012);
        vec2 s = vec2(0.0);
        s += vec2(1.0, 0.4) * cos(dot(q, vec2(2.1, 0.8)) + uT * 0.9 + sin(q.y * 0.7) * 1.4);
        s += vec2(-0.5, 1.0) * cos(dot(q, vec2(-1.7, 3.3)) + uT * 1.1 + sin(q.x * 0.9) * 1.2);
        s += vec2(0.8, 0.9) * cos(dot(q, vec2(6.1, 7.3)) - uT * 1.7) * 0.6;
        s += vec2(-0.9, 0.5) * cos(dot(q, vec2(-11.0, 5.0)) - uT * 2.1) * 0.5;
        vec3 N = normalize(vec3(s.x * 0.05 * calm, 1.0, s.y * 0.05 * calm));
        vec3 Rf = reflect(-V, N); Rf.y = abs(Rf.y);
        float F = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
        vec3 col = mix(uDeep, mix(uLow, uHigh, smoothstep(0.02, 0.55, Rf.y)), clamp(F * 0.9 + 0.1, 0.0, 1.0));
        float g = max(dot(Rf, uSun), 0.0);
        col += uGlint * (pow(g, 260.0) * 2.2 + pow(g, 14.0) * 0.18);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, smoothstep(uNear, uFar, d));
      }`,
  });
}
