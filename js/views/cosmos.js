/**
 * Vista espacial del Cosmere (Three.js). Tres niveles:
 *   - el Cosmere: cada sistema estelar es una luz con su nombre;
 *   - un sistema: su estrella, las órbitas, los planetas, cinturones y lunas;
 *   - un planeta: la cámara lo sigue en su órbita y se ven sus lunas.
 * Se gira arrastrando, se acerca con la rueda y se elige con un clic.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as textures from '../art/textures.js';
import { rng } from '../art/random.js';
import { esc } from '../art/svg.js';
import { prepare } from './preparar.js';

const TAU = Math.PI * 2;
/** Tamaño de los sistemas vistos de lejos; `other`: los vecinos del que se está mirando, para que no parezcan un segundo sol. */
const FAR_SCALE = { open: 1.4, soon: 1.2, other: 0.35 };
const ORBIT_K = 0.9; // velocidad angular de una órbita = ORBIT_K / radio^1.5
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** Deja que la página atienda lo suyo y sigue enseguida (sin esperar al próximo cuadro, que durante la carga puede tardar). */
const breathe = () => new Promise((r) => setTimeout(r));
const val = (v) => (typeof v === 'function' ? v() : v);

function hash01(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

const LUMAR_MOONS = [
  ['Luna Esmeralda', '#2fbf71'], [null, '#8a8f98'], ['Luna Carmesí', '#d0313f'], [null, '#b0a0d0'],
  ['Luna de Medianoche', '#3a3a7a'], [null, '#a0d0c0'], ['Luna Zafiro', '#3a7fe8'], [null, '#d0b090'],
  ['Luna Rosa', '#f08ab8'], [null, '#9ab0c8'], ['Luna del Sol', '#f0c040'], [null, '#c8c0a0'],
];

const STAR_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uScale;
  varying vec3 vColor;
  varying float vTw;
  void main() {
    vColor = aColor;
    vTw = 0.68 + 0.32 * sin(uTime * (0.5 + aPhase * 0.8) + aPhase * 6.2831);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale * (5400.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;
const STAR_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vTw;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    a *= a;
    gl_FragColor = vec4(vColor * vTw * a, a);
  }`;

const ATMO_VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
/* Halo exterior: se ve desde atrás (BackSide), brilla pegado al planeta. */
const HALO_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float t = clamp(-dot(vN, vV), 0.0, 1.0);
    float f = pow(smoothstep(0.0, 0.55, t), 1.7);
    gl_FragColor = vec4(uColor * f * uIntensity, 1.0);
  }`;
/* Borde iluminado sobre la superficie (efecto Fresnel). */
const RIM_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float f = pow(1.0 - clamp(dot(vN, vV), 0.0, 1.0), 3.0);
    gl_FragColor = vec4(uColor * f * uIntensity, 1.0);
  }`;

/* Superficie de un sol: granos que se mueven, claro en el centro y del color de la estrella hacia el borde. */
const SUN_VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vP;
  void main() {
    vP = normalize(position);
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const SUN_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vP;
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  void main() {
    float mu = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
    vec3 p = vP * 5.0;
    float g = noise(p + uTime * 0.05) * 0.55 + noise(p * 2.3 - uTime * 0.08) * 0.3 + noise(p * 5.1 + uTime * 0.12) * 0.15;
    float heat = pow(mu, 0.6) * (0.5 + 0.75 * g);
    vec3 col = mix(uColor * 0.75, vec3(1.0), smoothstep(0.35, 1.0, heat));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

/** El color de una estrella, más intenso: el de los datos es casi blanco y no se distinguiría uno de otro. */
function vivid(color) {
  const c = new THREE.Color(color), hsl = c.getHSL({});
  return c.setHSL(hsl.h, Math.max(hsl.s, 0.8), Math.min(hsl.l, 0.68));
}

function shellMaterial(frag, side, intensity) {
  return new THREE.ShaderMaterial({
    vertexShader: ATMO_VERT,
    fragmentShader: frag,
    uniforms: { uColor: { value: new THREE.Color('#9fd8ff') }, uIntensity: { value: intensity } },
    side,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}

function disposeTree(obj) {
  obj.traverse((o) => {
    o.geometry?.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (m.map && !m.map.userData?.shared) m.map.dispose();
      m.dispose();
    }
  });
}

export class CosmosView {
  constructor({ canvas, labels, onSelect }) {
    this.canvas = canvas;
    this.labelsEl = labels;
    this.onSelect = onSelect;
    this.systems = new Map();
    this.bodies = new Map();
    this.decor = [];
    this.level = 'cosmos';
    this.focusSystemId = null;
    this.focusId = null;
    this.follow = null;
    this.lastFollow = new THREE.Vector3();
    this.homeTarget = new THREE.Vector3();
    this.homePos = new THREE.Vector3(0, 950, 1350);
    this.active = true;
    this.visible = true;
    this.anim = null;
    this.hovered = null;
    this.labelHover = null;
    this.time = 0;
    this.pointer = new THREE.Vector2(9, 9);
    this.pointerInside = false;
    this.raycaster = new THREE.Raycaster();
    this.clock = new THREE.Clock();
    this.loop = this.loop.bind(this);
  }

  async init(progress = () => {}) {
    const renderer = (this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' }));
    renderer.debug.checkShaderErrors = ['localhost', '127.0.0.1'].includes(location.hostname); // revisar cada programa frena la carga
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#02030a');
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.05, 40000);
    this.camera.position.copy(this.homePos);

    const controls = (this.controls = new OrbitControls(this.camera, this.canvas));
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.rotateSpeed = 0.5;
    controls.zoomSpeed = 0.8;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.12;
    this.setDistanceLimits(300, 3600);

    this.scene.add((this.ambient = new THREE.AmbientLight('#a9b8e0', 0.2)));
    this.sunTime = { value: 0 }; // el reloj de la superficie de todos los soles

    this.glowTex = new THREE.CanvasTexture(textures.glowTexture());
    this.glowTex.userData.shared = true;
    this.coronaTex = new THREE.CanvasTexture(textures.coronaTexture());
    this.coronaTex.userData.shared = true;
    this.flareTex = new THREE.CanvasTexture(textures.flareTexture());
    this.flareTex.userData.shared = true;
    // mientras no está su textura, cada cuerpo lleva una blanca: así usa desde el principio el mismo shader
    this.blankTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    this.blankTex.colorSpace = THREE.SRGBColorSpace;
    this.blankTex.needsUpdate = true;
    this.blankTex.userData.shared = true;
    // y lo que todavía no se ve (nubes, anillos), una transparente
    this.clearTex = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    this.clearTex.needsUpdate = true;
    this.clearTex.userData.shared = true;
    this.moonTex = new THREE.CanvasTexture(textures.planetTexture({ seed: 'luna', sea: ['#5a5a5a', '#7a7a7a'], land: ['#8a8a8a', '#d0d0d0'], seaLevel: 0.38, freq: 3 }, 128, 64));
    this.moonTex.colorSpace = THREE.SRGBColorSpace;
    this.moonTex.userData.shared = true;
    progress(0.15);
    await breathe();
    this.buildStars();
    progress(0.4);
    await breathe();
    this.buildSky();
    progress(1);

    this.resize();
    new ResizeObserver(() => this.resize()).observe(this.canvas.parentElement);
    new MutationObserver(() => this.resize()).observe(document.body, { attributes: true, attributeFilter: ['class', 'style'] });
    // Cuando terminan de cargar las fuentes cambian los tamaños de las etiquetas.
    document.fonts?.addEventListener('loadingdone', () => {
      for (const el of this.labelsEl.children) el._size = null;
    });
    this.bindEvents();
  }

  /**
   * Empieza a dibujar. Se llama con la escena completa: dibujarla mientras se
   * arma llevaba más tiempo que armarla.
   */
  async start() {
    await prepare(this.renderer, this.scene, this.camera); // la placa de video los prepara todos a la vez, sin frenar la página
    await this.warmUp();
    this.clock.getDelta();
    requestAnimationFrame(this.loop);
    this.startPainting();
  }

  /**
   * La placa de video prepara cada tipo de material la primera vez que lo dibuja,
   * y ahí se traba. Se dibuja uno de cada tipo, de a uno por vez, antes de entrar.
   */
  async warmUp() {
    const LAYER = 5;
    const kinds = new Map();
    const lights = [];
    this.scene.traverse((o) => {
      if (o.isLight) lights.push(o);
      const m = o.material;
      if (m && m.visible) kinds.set([o.type, m.type, m.side, m.blending, !!m.map, m.fragmentShader ?? ''].join('|'), o);
    });
    for (const l of lights) l.layers.enable(LAYER);
    for (const o of kinds.values()) {
      const culled = o.frustumCulled;
      o.frustumCulled = false;
      o.layers.enable(LAYER);
      this.camera.layers.set(LAYER);
      this.renderer.render(this.scene, this.camera);
      this.camera.layers.set(0);
      o.layers.disable(LAYER);
      o.frustumCulled = culled;
      await breathe();
    }
    for (const l of lights) l.layers.disable(LAYER);
  }

  /** En pantallas angostas (celular vertical) la cámara se aleja para que entre todo a lo ancho. */
  fit(max = 2.8) {
    return Math.min(max, Math.max(1, 1.35 / (this.camera.aspect || 1)));
  }

  setDistanceLimits(min, max) {
    this.controls.minDistance = min;
    this.controls.maxDistance = max;
  }

  /* ---------- Fondo: estrellas lejanas y nebulosas ---------- */

  buildStars() {
    const r = rng('estrellas');
    const palette = ['#ffffff', '#cfe0ff', '#a9c6ff', '#ffe7c2', '#ffd1a1', '#ffc4d6'].map((c) => new THREE.Color(c));
    const make = (count, rMin, rMax, sizeMin, sizeMax, band = false) => {
      const pos = new Float32Array(count * 3);
      const col = new Float32Array(count * 3);
      const size = new Float32Array(count);
      const phase = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const th = r() * TAU;
        // las de la franja se juntan sobre la galaxia pintada en el cielo
        const u = band ? Math.sin(textures.skyBand(th) + (r() + r() + r() - 1.5) * 0.36) : r() * 2 - 1;
        const s = Math.sqrt(1 - u * u);
        const rad = rMin + r() * (rMax - rMin);
        pos.set([s * Math.cos(th) * rad, u * rad, s * Math.sin(th) * rad], i * 3);
        const c = palette[Math.floor(r() * palette.length)];
        const b = 0.55 + r() * 0.45;
        col.set([c.r * b, c.g * b, c.b * b], i * 3);
        size[i] = sizeMin + Math.pow(r(), 3) * (sizeMax - sizeMin);
        phase[i] = r();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
      geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
      geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
      const mat = new THREE.ShaderMaterial({
        vertexShader: STAR_VERT,
        fragmentShader: STAR_FRAG,
        uniforms: { uTime: { value: 0 }, uScale: { value: 1 } },
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      });
      this.scene.add(new THREE.Points(geo, mat));
      return mat;
    };
    this.starMats = [make(5500, 7000, 12000, 1.2, 5.5), make(5500, 8000, 12000, 1, 3.4, true), make(1600, 2400, 5200, 0.4, 1.4)];
  }

  /** El cielo: una esfera enorme con la galaxia pintada por dentro. Es una sola imagen, así que casi no cuesta dibujarla. */
  buildSky() {
    const mat = new THREE.MeshBasicMaterial({ map: this.blankTex, color: '#02030a', side: THREE.BackSide, depthWrite: false, toneMapped: false });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(15000, 48, 32), mat);
    // para que la longitud de la imagen coincida con la de las estrellas
    this.sky.scale.x = -1;
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
    this.paintLater(null, 'skyTexture', ['cielo'], (canvas) => {
      mat.map = new THREE.CanvasTexture(canvas);
      mat.map.colorSpace = THREE.SRGBColorSpace;
      this.skyFade = 0; // aparece de a poco
    });
  }

  /** Una nube: se pinta después de entrar (ver paintLater) y recién ahí aparece. */
  nebulaSprite(seed, color, opacity) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.clearTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity }));
    this.paintLater(null, 'nebulaTexture', [seed, color], (canvas) => {
      sprite.material.map = new THREE.CanvasTexture(canvas);
    });
    return sprite;
  }

  glowSprite(color, size, opacity, map = this.glowTex) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity }));
    s.scale.setScalar(size);
    return s;
  }

  sunMaterial(color) {
    return new THREE.ShaderMaterial({ vertexShader: SUN_VERT, fragmentShader: SUN_FRAG, uniforms: { uColor: { value: vivid(color) }, uTime: this.sunTime } });
  }

  makeLabel(cls, id, clickable) {
    const label = document.createElement(clickable ? 'button' : 'div');
    if (clickable) {
      label.type = 'button';
      label.addEventListener('click', () => {
        if (!this.anim) this.onSelect(id);
      });
      label.addEventListener('pointerenter', () => (this.labelHover = id));
      label.addEventListener('pointerleave', () => (this.labelHover = null));
    }
    label.className = `cosmos-label ${cls}`;
    this.labelsEl.appendChild(label);
    return label;
  }

  /* ---------- Datos ---------- */

  /**
   * Recibe { systems, bodies, decor } (ver main.js) y actualiza la escena.
   * Sólo vuelve a pintar los cuerpos cuyos datos cambiaron.
   */
  async setUniverse({ systems, bodies, decor = [] }, progress) {
    const sysSeen = new Set();
    for (const s of systems) {
      sysSeen.add(s.id);
      let sys = this.systems.get(s.id);
      if (!sys) {
        sys = this.createSystem(s);
        this.systems.set(s.id, sys);
      }
      sys.data = s;
      sys.label.innerHTML = `<span class="cl-name">${esc(s.name)}</span><span class="cl-sub">${esc(s.tagline ?? '')}</span>`;
      sys.label.classList.toggle('ready', !!s.explorable);
      sys.label.classList.toggle('soon', !s.explorable);
      sys.label._size = null;
    }
    for (const [id, sys] of this.systems) {
      if (sysSeen.has(id)) continue;
      this.scene.remove(sys.group);
      disposeTree(sys.group);
      sys.label.remove();
      sys.starLabel.remove();
      this.systems.delete(id);
    }

    const orbitOf = new Map(bodies.map((b) => [b.id, b.orbit]));
    const seen = new Set();
    let i = 0;
    let t0 = performance.now();
    for (const b of bodies) {
      if (!this.systems.has(b.system)) continue;
      seen.add(b.id);
      let body = this.bodies.get(b.id);
      if (!body) {
        body = this.createBody(b);
        this.bodies.set(b.id, body);
      }
      const sig = JSON.stringify(b);
      if (body.sig !== sig) {
        this.updateBody(body, b, orbitOf);
        body.sig = sig;
      }
      progress?.(++i / bodies.length);
      if (performance.now() - t0 > 40) {
        await breathe(); // deja respirar a la página
        t0 = performance.now();
      }
    }
    for (const [id, body] of this.bodies) {
      if (seen.has(id)) continue;
      this.removeBody(body);
      this.bodies.delete(id);
    }

    for (const sys of this.systems.values()) {
      let ext = sys.data.star.size * 4;
      for (const belt of sys.data.belts ?? []) ext = Math.max(ext, belt.outer);
      for (const b of this.bodies.values()) if (b.data.system === sys.data.id) ext = Math.max(ext, b.data.orbit + b.radius * 2);
      sys.extent = ext;
      sys.light.distance = ext * 2.4 + 30;
    }

    const c = new THREE.Vector3();
    for (const sys of this.systems.values()) c.add(sys.group.position);
    if (this.systems.size) c.divideScalar(this.systems.size);
    this.homeTarget.copy(c);
    this.homePos.copy(c).add(new THREE.Vector3(0, 950, 1350));

    if (!this.decor.length) for (const d of decor) this.decor.push(this.createDecor(d));
  }

  createSystem(s) {
    const group = new THREE.Group();
    group.position.set(...s.position);
    const { star } = s;
    const color = vivid(star.color);

    const core = new THREE.Mesh(new THREE.SphereGeometry(star.size, 48, 32), this.sunMaterial(star.color));
    const inner = this.glowSprite(color, star.size * 8, 1, this.coronaTex);
    const outer = this.glowSprite(color, star.size * 24, 0.28);
    const flare = this.glowSprite(color.clone().lerp(new THREE.Color('#ffffff'), 0.4), star.size * 46, 0, this.flareTex);
    const light = new THREE.PointLight(new THREE.Color(star.color), 2.8, 200, 0);
    group.add(core, inner, outer, flare, light);

    const proxy = new THREE.Mesh(new THREE.SphereGeometry(55, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
    proxy.userData.id = s.id;
    group.add(proxy);

    const orbits = new THREE.Group();
    group.add(orbits);
    for (const belt of s.belts ?? []) group.add(this.makeBelt(belt, s.id));

    this.scene.add(group);
    const label = this.makeLabel('sys ready', s.id, true);
    const starLabel = this.makeLabel('star-name', s.id, false);
    starLabel.innerHTML = `<span class="cl-name">${esc(star.name)}</span>`;
    return { id: s.id, data: s, group, core, inner, outer, flare, light, proxy, orbits, label, starLabel, extent: 60, hoverT: 0, nearT: 0, k: 1 };
  }

  makeBelt({ inner, outer, type }, seed) {
    const r = rng(`${seed}:${type}:${inner}`);
    const comets = type === 'cometas';
    const count = comets ? 420 : 1100;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = r() * TAU, d = inner + r() * (outer - inner);
      pos.set([Math.cos(a) * d, (r() - 0.5) * (comets ? 6 : 1.6), Math.sin(a) * d], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      size: comets ? 1.1 : 0.95, map: this.glowTex, color: comets ? '#9fc8ff' : '#c8b898',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: comets ? 0.6 : 0.85,
    });
    const pts = new THREE.Points(geo, mat);
    pts.userData.spin = (comets ? 0.2 : 0.6) * ORBIT_K / Math.pow((inner + outer) / 2, 1.5);
    return pts;
  }

  createDecor(d) {
    const group = new THREE.Group();
    group.position.set(...d.position);
    const r = rng(`decor:${d.name}`);
    const count = 160;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      // una franja alargada, como un desgarro
      const t = r() * 2 - 1;
      pos.set([t * 260 + (r() - 0.5) * 40, (r() - 0.5) * 60 + Math.sin(t * 3) * 40, (r() - 0.5) * 80 + t * 60], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    group.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 9, map: this.glowTex, color: '#ff5a4a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    const neb = this.nebulaSprite('cicatriz', '#a8302a', 0.5);
    neb.scale.set(900, 520, 1);
    group.add(neb);
    this.scene.add(group);
    const label = this.makeLabel('decor', null, false);
    label.title = d.note ?? '';
    label.innerHTML = `<span class="cl-name">${esc(d.name)}</span><span class="cl-sub">${esc(d.tagline ?? '')}</span>`;
    return { group, label, data: d };
  }

  createBody(b) {
    const group = new THREE.Group();
    const tilt = new THREE.Group();
    // las esferas son las mismas para todos: cada cuerpo sólo cambia la escala
    const geo = (this.bodyGeo ??= {
      mesh: new THREE.SphereGeometry(1, 64, 48),
      halo: new THREE.SphereGeometry(1.2, 48, 32),
      rim: new THREE.SphereGeometry(1.005, 48, 32),
      // de lejos, cuando el planeta mide unos pocos puntos, alcanza con muchos menos triángulos
      far: [1, 1.2, 1.005].map((k) => new THREE.SphereGeometry(k, 24, 16)),
      moon: new THREE.SphereGeometry(1, 32, 24),
      moonHalo: new THREE.SphereGeometry(1.2, 32, 24),
    });
    const mesh = new THREE.Mesh(geo.mesh, new THREE.MeshLambertMaterial());
    const halo = new THREE.Mesh(geo.halo, shellMaterial(HALO_FRAG, THREE.BackSide, 1.0));
    const rim = new THREE.Mesh(geo.rim, shellMaterial(RIM_FRAG, THREE.FrontSide, 0.7));
    mesh.userData.id = b.id;
    halo.userData.id = b.id;
    tilt.add(mesh, rim, halo);
    const extras = new THREE.Group();
    group.add(tilt, extras);
    this.scene.add(group);
    const label = this.makeLabel(b.clickable ? 'body' : 'body minor', b.id, b.clickable);
    return { id: b.id, data: b, group, tilt, mesh, halo, rim, extras, moons: [], label, radius: 1.5, hoverT: 0, grow: 1, orbitLine: null, sig: null };
  }

  /**
   * Pintar todas las texturas lleva unos segundos: se hace de a una, después de
   * entrar, empezando por el sistema que se está mirando. Mientras tanto cada
   * planeta se ve de su color. `fn` es una función de art/textures.js; se pinta
   * en un hilo aparte y, si el navegador no puede, acá mismo. `apply` recibe el lienzo.
   */
  paintLater(systemId, fn, args, apply) {
    (this.paintQueue ??= []).push({ systemId, fn, args, apply });
    if (this.painting) this.schedulePaint();
  }

  startPainting() {
    this.painting = true;
    this.schedulePaint();
  }

  schedulePaint() {
    if (this.paintBusy || !this.paintQueue?.length) return;
    this.paintBusy = true;
    setTimeout(async () => {
      const q = this.paintQueue;
      const near = this.focusSystemId;
      if (near) q.sort((a, b) => (b.systemId === near) - (a.systemId === near));
      const job = q.shift();
      try {
        const canvas = (await this.paintApart(job)) ?? textures[job.fn](...job.args);
        job.apply(canvas);
      } catch (err) {
        console.error(err);
      }
      this.paintBusy = false;
      this.schedulePaint();
    }, this.painter === null ? 30 : 0);
  }

  /** Pide la textura al hilo aparte. Devuelve null si no hay (navegador viejo) o si falló. */
  async paintApart({ fn, args }) {
    if (this.painter === null) return null;
    try {
      this.painter ??= new Worker(new URL('../art/paint-worker.js', import.meta.url), { type: 'module' });
      const bitmap = await new Promise((resolve, reject) => {
        this.painter.onmessage = ({ data }) => resolve(data.bitmap);
        this.painter.onerror = reject;
        this.painter.postMessage({ fn, args });
      });
      const canvas = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height });
      canvas.getContext('2d').drawImage(bitmap, 0, 0);
      bitmap.close();
      return canvas;
    } catch {
      this.painter?.terminate();
      this.painter = null;
      return null;
    }
  }

  removeBody(body) {
    body.removed = true;
    this.scene.remove(body.group);
    disposeTree(body.group);
    body.label.remove();
    for (const m of body.moons) m.label?.remove();
    if (body.orbitLine) {
      body.orbitLine.parent?.remove(body.orbitLine);
      disposeTree(body.orbitLine);
    }
  }

  updateBody(body, b, orbitOf) {
    body.data = b;
    const r = (body.radius = b.radius ?? 1.5);
    const isStar = b.type === 'estrella';

    // Superficie: primero un color liso; la textura se pinta después, sin frenar la carga (ver paintLater)
    const old = body.mesh.material;
    const flat = b.globe ? b.globe.land?.[0] ?? b.globe.sea?.[0] : b.colors?.[0];
    const mat = isStar ? this.sunMaterial(b.colors[0]) : new THREE.MeshLambertMaterial({ color: flat ?? '#888888', map: this.blankTex });
    body.mesh.material = mat;
    const [fn, ...args] = b.globe ? ['planetTexture', b.globe, 512, 256]
      : b.type === 'gigante' ? ['gasTexture', b.colors, b.id]
      : ['planetTexture', { seed: b.id, sea: [b.colors[0], b.colors[0]], land: [b.colors[0], b.colors[1]], seaLevel: 0.3, freq: 2.6 }, 256, 128];
    if (!isStar) this.paintLater(b.system, fn, args, (canvas) => {
      if (body.removed || body.mesh.material !== mat) return; // ya cambió o ya no está
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      mat.map = tex;
      mat.color.set('#ffffff');
    });
    if (!old.map?.userData.shared) old.map?.dispose();
    old.dispose();

    for (const m of [body.mesh, body.halo, body.rim]) m.scale.setScalar(r);
    const atmo = new THREE.Color(b.globe?.atmosphere ?? b.colors?.[1] ?? '#9fb0c8');
    body.halo.material.uniforms.uColor.value.copy(atmo);
    body.rim.material.uniforms.uColor.value.copy(atmo);
    body.baseHalo = b.globe ? 0.8 : isStar ? 1.6 : 0.45;
    body.tilt.rotation.z = b.tilt ?? (b.faceStar ? 0 : b.type === 'gigante' ? 0.08 : 0.25);
    body.spin = b.spin ?? 0.05 + hash01(b.id) * 0.05;

    // Anillos, polvo y brillo
    for (const c of [...body.extras.children]) {
      body.extras.remove(c);
      disposeTree(c);
    }
    for (const c of [...body.tilt.children]) {
      if (c.userData.ring) {
        body.tilt.remove(c);
        disposeTree(c);
      }
    }
    if (b.rings) {
      const outer = r * (b.ringScale ?? 2.4);
      const ring = new THREE.Mesh(new THREE.PlaneGeometry(outer * 2, outer * 2), new THREE.MeshBasicMaterial({ map: this.clearTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.85 }));
      this.paintLater(b.system, 'ringTexture', [b.rings, `${b.id}:anillo`, 256, 0.55], (canvas) => {
        if (!ring.parent) return;
        ring.material.map = new THREE.CanvasTexture(canvas);
      });
      ring.rotation.x = -Math.PI / 2;
      ring.userData.ring = true;
      body.tilt.add(ring);
    }
    if (isStar) body.extras.add(this.glowSprite(new THREE.Color(b.colors[1]), r * 9, 0.8));
    if (b.dust) {
      const rr = rng(`${b.id}:polvo`);
      const count = 1400;
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const a = rr() * TAU, d = r * (2 + rr() * 3.5);
        pos.set([Math.cos(a) * d, (rr() - 0.5) * r * 0.6, Math.sin(a) * d], i * 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const dust = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.35, map: this.glowTex, color: '#d8c0a0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 }));
      dust.rotation.x = 0.4;
      body.extras.add(dust);
    }

    // Lunas
    for (const m of body.moons) m.label?.remove();
    body.moons = [];
    const moonDefs = [];
    if (b.lunar) {
      LUMAR_MOONS.forEach(([name, color], k) => moonDefs.push({ name, color, radius: 0.2, distance: r * 1.75, phase: (k / 12) * TAU, lock: true }));
    }
    for (const m of b.moons && Array.isArray(b.moons) ? b.moons : []) moonDefs.push(m);
    if (typeof b.moons === 'number') {
      const mr = rng(`${b.id}:lunas`);
      for (let k = 0; k < b.moons; k++) moonDefs.push({ name: null, color: '#a8a8a8', radius: 0.16 + mr() * 0.22, distance: r * (1.9 + k * 0.55) + mr() * 0.3 });
    }
    for (const def of moonDefs) body.moons.push(this.createMoon(body, def));

    // Órbita
    body.orbit = b.orbit;
    body.incl = (hash01(`${b.id}:inc`) - 0.5) * 0.07;
    const ref = b.period ?? b.id;
    const refOrbit = orbitOf.get(ref) ?? b.orbit;
    body.speed = ORBIT_K / Math.pow(refOrbit, 1.5);
    body.phase = hash01(ref) * TAU;
    if (body.orbitLine) {
      body.orbitLine.parent?.remove(body.orbitLine);
      disposeTree(body.orbitLine);
    }
    const pts = [];
    for (let k = 0; k <= 160; k++) {
      const a = (k / 160) * TAU;
      pts.push(new THREE.Vector3(Math.cos(a) * b.orbit, Math.sin(a) * b.orbit * body.incl, Math.sin(a) * b.orbit));
    }
    body.orbitLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: b.hasMap ? '#f0c76a' : isStar ? '#ffe0c0' : '#8fa6d8', transparent: true, opacity: 0.14, depthWrite: false }));
    this.systems.get(b.system).orbits.add(body.orbitLine);

    body.label.classList.toggle('ready', !!b.hasMap);
    const sub = b.tagline ?? (b.clickable ? (b.hasMap ? 'Explorar' : 'Próximamente') : '');
    body.label.innerHTML = `<span class="cl-name">${esc(b.name)}</span>${sub ? `<span class="cl-sub">${esc(sub)}</span>` : ''}`;
    body.label._size = null;
  }

  createMoon(body, def) {
    const incline = new THREE.Group();
    incline.rotation.x = def.polar ? Math.PI / 2 : (hash01(`${def.name ?? def.distance}:i`) - 0.5) * 0.3;
    const spinner = new THREE.Group();
    incline.add(spinner);
    let material;
    if (def.planet) {
      const mat = (material = new THREE.MeshLambertMaterial({ color: def.colors[0], map: this.blankTex }));
      const globe = { seed: def.name, sea: def.colors, land: ['#3a5a3a', '#8a9a6a'], seaLevel: 0.75, clouds: { color: '#ffffff', amount: 0.3 } };
      this.paintLater(body.data.system, 'planetTexture', [globe, 256, 128], (canvas) => {
        if (body.removed || !body.moons.some((m) => m.mesh?.material === mat)) return;
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        mat.map = tex;
        mat.color.set('#ffffff');
      });
    } else {
      material = new THREE.MeshLambertMaterial({ map: this.moonTex, color: def.color });
    }
    const mesh = new THREE.Mesh(this.bodyGeo.moon, material);
    mesh.scale.setScalar(def.radius);
    mesh.position.x = def.distance;
    spinner.add(mesh);
    if (def.planet) {
      const halo = new THREE.Mesh(this.bodyGeo.moonHalo, shellMaterial(HALO_FRAG, THREE.BackSide, 1.0));
      halo.material.uniforms.uColor.value.set('#9fd0ff');
      mesh.add(halo);
    }
    body.extras.add(incline);
    let label = null;
    if (def.name) {
      label = this.makeLabel('moon', null, false);
      label.innerHTML = `<span class="cl-name">${esc(def.name)}</span>${def.note ? `<span class="cl-sub">${esc(def.note)}</span>` : ''}`;
    }
    return {
      def, mesh, spinner, label,
      phase: def.phase ?? hash01(`${def.name}:${def.distance}`) * TAU,
      speed: def.lock ? 0 : 0.5 / Math.max(1, def.distance),
    };
  }

  has(id) {
    return this.systems.has(id) || !!this.bodies.get(id)?.data.clickable;
  }

  /** `now`: se apaga ya, sin esperar a que termine de desvanecerse. */
  setVisible(v, now = false) {
    this.visible = v;
    this.canvas.classList.toggle('hidden', !v);
    this.labelsEl.classList.toggle('hidden', !v);
    clearTimeout(this.hideTimer);
    if (v || now) this.active = v;
    else this.hideTimer = setTimeout(() => !this.visible && (this.active = false), 1100);
  }

  /* ---------- Cámara ---------- */

  /** Viaje de cámara. `pos` y `target` pueden ser funciones (para seguir algo que se mueve). Con `dur` 0 salta directo. */
  animateTo(pos, target, dur) {
    if (this.anim) this.anim.finish();
    this.controls.enabled = false;
    if (dur <= 0) {
      this.camera.position.copy(val(pos));
      this.controls.target.copy(val(target));
      this.controls.enabled = true;
      this.controls.update();
      this.syncFollow();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.anim = {
        fromPos: this.camera.position.clone(),
        toPos: pos,
        fromT: this.controls.target.clone(),
        toT: target,
        t: 0,
        dur,
        finish: () => {
          this.anim = null;
          this.controls.enabled = true;
          this.syncFollow();
          resolve();
        },
      };
    });
  }

  /** Corta el viaje en curso: la cámara sigue desde donde está. */
  stopTrip() {
    this.anim?.finish();
  }

  syncFollow() {
    const b = this.follow && this.bodies.get(this.follow);
    if (b) this.lastFollow.copy(b.group.position);
  }

  viewDir(target, minY) {
    const dir = this.camera.position.clone().sub(target);
    if (dir.lengthSq() < 1e-6) dir.set(0, 0.5, 1);
    dir.normalize();
    dir.y = Math.max(dir.y, minY);
    return dir.normalize();
  }

  /** Desde dónde mirar un planeta para verlo bien: del lado del día, con el sol a un costado y sin girar de más. */
  litDir(at, sun) {
    const dir = this.viewDir(at, 0.18);
    const toSun = sun.clone().sub(at);
    if (toSun.lengthSq() < 1e-6) return dir;
    toSun.normalize();
    const side = dir.addScaledVector(toSun, -dir.dot(toSun));
    if (side.lengthSq() < 0.01) side.crossVectors(toSun, this.camera.up);
    dir.copy(side.normalize()).multiplyScalar(0.76).addScaledVector(toSun, 0.65);
    dir.y = Math.min(0.5, Math.max(0.18, dir.y));
    return dir.normalize();
  }

  home(dur = 1.8) {
    this.level = 'cosmos';
    this.focusSystemId = null;
    this.focusId = null;
    this.follow = null;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.12;
    const f = this.fit();
    this.setDistanceLimits(300, 3600 * f);
    const target = this.homeTarget.clone(), offset = this.homePos.clone().sub(target).multiplyScalar(f);
    if (this.camera.aspect < 0.9) {
      // en el celular: más cerca, más desde arriba y corrido hacia los sistemas que se pueden recorrer
      const open = [...this.systems.values()].filter((s) => s.data.explorable);
      const mid = open.reduce((v, s) => v.addScaledVector(s.group.position, 1 / open.length), new THREE.Vector3());
      if (open.length) target.lerp(mid, 0.6);
      const away = offset.length() * 0.7;
      offset.set(0, 1.45, 1).setLength(away);
    }
    return this.animateTo(target.clone().add(offset), target, dur);
  }

  intro() {
    this.camera.position.copy(this.homeTarget).add(new THREE.Vector3(-900, 3000, 5200));
    this.controls.target.copy(this.homeTarget);
    return this.home(3.8);
  }

  focusSystem(id, dur = 1.8) {
    const sys = this.systems.get(id);
    if (!sys) return this.home(dur);
    this.level = 'system';
    this.focusSystemId = id;
    this.focusId = null;
    this.follow = null;
    const target = sys.group.position.clone();
    const pos = target.clone().add(this.viewDir(target, 0.5).multiplyScalar(sys.extent * 2.1 * this.fit()));
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.18;
    this.setDistanceLimits(sys.extent * 0.15, sys.extent * 5 * this.fit());
    return this.animateTo(pos, target, dur);
  }

  focus(id, dur = 1.6) {
    const body = this.bodies.get(id);
    if (!body) return Promise.resolve();
    this.level = 'body';
    this.focusSystemId = body.data.system;
    this.focusId = id;
    this.follow = id;
    const r = body.radius;
    const far = Math.max(r * 5.6, ...body.moons.map((m) => m.def.distance * 1.9)) * this.fit(2);
    const at = body.group.position;
    const offset = this.litDir(at, this.systems.get(body.data.system)?.group.position ?? at).multiplyScalar(far);
    this.controls.autoRotate = false;
    this.setDistanceLimits(r * 1.5, Math.max(far * 6, 60));
    return this.animateTo(() => at.clone().add(offset), () => at.clone(), dur);
  }

  /* ---------- Interacción ---------- */

  bindEvents() {
    const c = this.canvas;
    const track = (e) => {
      const rect = c.getBoundingClientRect();
      this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      this.pointerInside = true;
    };
    c.addEventListener('pointermove', track);
    c.addEventListener('pointerleave', () => (this.pointerInside = false));
    c.addEventListener('pointerdown', (e) => (this.downAt = [e.clientX, e.clientY]));
    c.addEventListener('click', (e) => {
      if (!this.downAt || this.anim) return;
      const moved = Math.hypot(e.clientX - this.downAt[0], e.clientY - this.downAt[1]) > 6;
      if (moved) return;
      // se busca acá mismo: con el dedo no hay movimiento previo, y en una compu lenta el último cuadro puede ser viejo
      track(e);
      const id = this.pick();
      if (id) this.onSelect(id);
    });
  }

  resize() {
    const parent = this.canvas.parentElement;
    const w = parent.clientWidth, h = parent.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    for (const el of this.labelsEl.children) el._size = null; // el tamaño de letra cambia entre celular y computadora
    this.camera.aspect = w / h;
    // Corre el centro de la vista al espacio que dejan libre los paneles, para que no tapen los planetas.
    const cs = getComputedStyle(document.body);
    const px = (k) => parseFloat(cs.getPropertyValue(k)) || 0;
    const r = Math.min(px('--inset-r'), w * 0.6), t = px('--inset-t'), b = px('--inset-b');
    const dy = Math.max(-h * 0.25, Math.min(h * 0.25, (b - t) / 2));
    if (r > 0 || Math.abs(dy) > 1) this.camera.setViewOffset(w, h, r / 2, dy, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    for (const m of this.starMats ?? []) m.uniforms.uScale.value = this.renderer.getPixelRatio();
  }

  pick() {
    if (!this.pointerInside || this.anim) return null;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets = [];
    for (const s of this.systems.values()) if (s.id !== this.focusSystemId) targets.push(s.proxy);
    if (this.focusSystemId) {
      for (const b of this.bodies.values()) {
        if (b.data.system === this.focusSystemId && b.data.clickable) targets.push(b.mesh, b.halo);
      }
    }
    const hit = this.raycaster.intersectObjects(targets, false)[0];
    return hit ? hit.object.userData.id : null;
  }

  /* ---------- Cuadro a cuadro ---------- */

  loop() {
    requestAnimationFrame(this.loop);
    const real = this.clock.getDelta();
    const dt = Math.min(real, 0.05);
    if (!this.active) return;
    this.time += dt;
    const t = this.time;

    // De lejos los sistemas se dibujan más grandes para que se distingan; al entrar en uno, ese vuelve a su tamaño y los demás se achican.
    const step = (from, to, speed) => from + (to - from) * Math.min(1, dt * speed);
    for (const s of this.systems.values()) {
      s.nearT = step(s.nearT, s.id === this.focusSystemId ? 1 : 0, 2);
      const size = s.id === this.focusSystemId ? 1 : this.focusSystemId ? FAR_SCALE.other : s.data.explorable ? FAR_SCALE.open : FAR_SCALE.soon;
      s.k = step(s.k, size, 2);
      s.group.scale.setScalar(s.k);
    }
    // Con un planeta cerca, la noche es bien oscura; de lejos hace falta algo de luz para verles el color.
    this.ambient.intensity = step(this.ambient.intensity, this.level === 'body' ? 0.2 : 1.1, 2);

    // Planetas en sus órbitas
    for (const b of this.bodies.values()) {
      const sys = this.systems.get(b.data.system);
      if (!sys) continue;
      const a = b.phase + t * b.speed;
      const p = sys.group.position;
      const o = b.orbit * sys.k;
      b.group.position.set(p.x + Math.cos(a) * o, p.y + Math.sin(a) * o * b.incl, p.z + Math.sin(a) * o);
      b.group.scale.setScalar(sys.k);
      // en la vista del sistema, los mundos con página se agrandan para que no se pierdan entre los gigantes
      const wide = this.level === 'body' && this.focusId === b.id ? 1 : b.data.hasMap ? 1.65 : b.data.clickable ? 1.35 : 1;
      b.grow = step(b.grow, wide, 2.5);
      if (b.data.faceStar) b.mesh.rotation.y = -a;
      else b.mesh.rotation.y += dt * b.spin;
      for (const m of b.moons) m.spinner.rotation.y = m.def.lock ? b.mesh.rotation.y + m.phase : m.phase + t * m.speed;
    }
    for (const s of this.systems.values()) {
      for (const c of s.group.children) if (c.isPoints && c.userData.spin) c.rotation.y += dt * c.userData.spin;
      s.core.rotation.y += dt * 0.02;
    }

    // El detalle de cada esfera, según lo que mide en la pantalla (con margen, para que no vaya y venga)
    const perUnit = this.canvas.clientHeight / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    for (const b of this.bodies.values()) {
      const px = (b.radius * b.grow * b.group.scale.x * perUnit) / b.group.position.distanceTo(this.camera.position);
      const far = px < (b.far ? 16 : 13);
      if (far === b.far) continue;
      b.far = far;
      const g = this.bodyGeo;
      [b.mesh.geometry, b.halo.geometry, b.rim.geometry] = far ? g.far : [g.mesh, g.halo, g.rim];
    }

    // La cámara acompaña al planeta elegido
    const fb = this.follow && this.bodies.get(this.follow);
    if (fb && !this.anim) {
      const d = fb.group.position.clone().sub(this.lastFollow);
      this.camera.position.add(d);
      this.controls.target.add(d);
      this.lastFollow.copy(fb.group.position);
    }

    if (this.anim) {
      const a = this.anim;
      a.t = Math.min(1, a.t + Math.min(real, 0.2) / a.dur); // en una compu lenta va a saltos, pero dura lo mismo
      const k = ease(a.t);
      this.camera.position.lerpVectors(a.fromPos, val(a.toPos), k);
      this.controls.target.lerpVectors(a.fromT, val(a.toT), k);
      this.camera.lookAt(this.controls.target);
      if (a.t >= 1) {
        a.finish();
        this.controls.update();
      }
    } else {
      this.controls.update();
    }

    this.hovered = this.labelHover ?? this.pick();
    this.canvas.style.cursor = this.hovered ? 'pointer' : 'grab';

    for (const s of this.systems.values()) {
      const target = this.hovered === s.id ? 1 : 0;
      s.hoverT += (target - s.hoverT) * Math.min(1, dt * 8);
      // De lejos la estrella brilla mucho para verse; de cerca, menos, para no tapar los planetas.
      const lit = s.data.explorable ? 1.5 : 0.6; // los que se pueden recorrer brillan más
      s.outer.material.opacity = (0.28 * (lit + (1 - lit) * s.nearT) + s.hoverT * 0.35) * (1 - s.nearT * 0.55);
      s.inner.scale.setScalar(s.data.star.size * ((s.data.explorable ? 13 : 10) * (1 - s.nearT) + 8.5 * s.nearT + s.hoverT * 3 + Math.sin(t * 1.3) * 0.25));
      s.flare.material.opacity = (this.focusSystemId ? 0 : 1 - s.nearT) * Math.min(1, (s.data.explorable ? 0.6 + 0.12 * Math.sin(t * 0.9 + s.group.position.x) : 0) + s.hoverT * 0.4);
      s.flare.visible = s.flare.material.opacity > 0.01;
    }
    for (const b of this.bodies.values()) {
      const target = this.hovered === b.id ? 1 : 0;
      b.hoverT += (target - b.hoverT) * Math.min(1, dt * 8);
      b.tilt.scale.setScalar(b.grow * (1 + b.hoverT * 0.07));
      b.halo.material.uniforms.uIntensity.value = b.baseHalo + b.hoverT * 0.8;
      b.orbitLine.material.opacity = (b.data.system === this.focusSystemId ? 0.22 : 0.16) + (b.data.hasMap ? 0.3 : 0) + b.hoverT * 0.3 + (this.focusId === b.id ? 0.15 : 0);
    }
    for (const m of this.starMats) m.uniforms.uTime.value = t;
    this.sunTime.value = t;
    this.sky.position.copy(this.camera.position);
    if (this.skyFade < 1) {
      this.skyFade = Math.min(1, this.skyFade + dt / 1.5);
      this.sky.material.color.setScalar(this.skyFade);
    }

    this.renderer.render(this.scene, this.camera);
    this.updateLabels();
  }

  /* ---------- Etiquetas sin superposiciones ---------- */

  /** Tamaño de una etiqueta (se mide una vez y se guarda hasta que cambie su texto). */
  labelSize(el) {
    if (!el._size) el._size = { w: el.offsetWidth, h: el.offsetHeight };
    return el._size;
  }

  /** Zonas ocupadas por la interfaz (barra superior, panel, línea del tiempo). */
  uiZones() {
    const now = performance.now();
    if (this._zones && now - this._zonesAt < 250) return this._zones;
    const base = this.labelsEl.getBoundingClientRect();
    this._zones = ['#go-back', '#breadcrumbs', '#search-open', '#share-open', '#guide-open', '#info-panel', '#timeline', '#stub-badge']
      .map((s) => document.querySelector(s))
      .filter((el) => el && el.offsetParent !== null && document.body.classList.contains('ready'))
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { l: r.left - base.left - 6, r: r.right - base.left + 6, t: r.top - base.top - 6, b: r.bottom - base.top + 6 };
      });
    this._zonesAt = now;
    return this._zones;
  }

  updateLabels() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const lvl = this.level;
    const items = [];
    const v3 = (p, dy) => new THREE.Vector3(p.x, p.y + dy, p.z);
    // Posiciones posibles de una etiqueta: arriba, abajo, a la derecha y a la izquierda del cuerpo.
    const around = (p, r, up = r) => [
      ['above', v3(p, up)],
      ['below', v3(p, -up)],
      ['right', p, r],
      ['left', p, r],
    ];
    const add = (el, show, prio, anchors, hoverId) => {
      if (hoverId && this.hovered === hoverId) prio += 1000;
      items.push({ el, show, prio, anchors, id: hoverId });
    };
    // Lo que las etiquetas de los demás no deberían tapar: soles, planetas y, de lejos, sistemas enteros.
    const discs = [];
    const perUnit = h / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const disc = (id, pos, rx, ry = rx) => {
      const px = perUnit / Math.max(0.01, pos.distanceTo(this.camera.position));
      const v = pos.clone().project(this.camera);
      if (v.z >= 1) return;
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      discs.push({ id, l: x - rx * px, r: x + rx * px, t: y - ry * px, b: y + ry * px });
    };

    for (const s of this.systems.values()) {
      const mine = s.id === this.focusSystemId;
      const p = s.group.position, size = s.data.star.size;
      // un sistema es un disco acostado: cuánto se ve de alto depende de desde dónde se lo mira
      const look = this.camera.position.clone().sub(p).normalize();
      const flat = Math.abs(look.y), rise = Math.min(3, flat / Math.max(0.3, Math.hypot(look.x, look.z)));
      const show = lvl === 'cosmos' || (lvl === 'system' && !mine);
      s.label.classList.toggle('hover', this.hovered === s.id);
      s.label.classList.toggle('dim', lvl !== 'cosmos');
      add(s.label, show, lvl === 'cosmos' ? (s.data.explorable ? 200 + p.distanceTo(this.camera.position) / 1000 : 50) : 5, // los que se pueden recorrer, siempre con nombre (primero el de más atrás, que queda arriba)
         around(p, s.extent * s.k * 0.95, Math.max(size * 3.6, s.extent * rise * 1.12) * s.k), s.id);
      if (lvl === 'cosmos') disc(s.id, p, Math.max(size * 3, s.extent * 0.6) * s.k, Math.max(size * 3, s.extent * 0.6 * flat) * s.k);
      else if (mine) disc(null, p, size * 1.05);
      const star = around(p, size * 1.3, size * 1.5);
      add(s.starLabel, lvl === 'system' && mine, 60, [star[1], star[0], star[2], star[3]]);
    }
    for (const b of this.bodies.values()) {
      const mine = b.data.system === this.focusSystemId && lvl !== 'cosmos';
      const p = b.group.position;
      const focused = this.focusId === b.id;
      const show = mine && (lvl === 'system' || b.data.clickable || focused);
      b.label.classList.toggle('hover', this.hovered === b.id);
      b.label.classList.toggle('dim', !!this.focusId && !focused);
      // Primero el planeta elegido, después los que tienen mapa, los demás lugares y al final los cuerpos menores.
      const prio = focused ? 90 : this.focusId ? (b.data.clickable ? 30 : 0) : b.data.hasMap ? 80 : b.data.clickable ? 70 : 40 + b.radius;
      add(b.label, show, prio, around(p, b.radius * b.grow * 1.15, b.radius * b.grow * 1.3 + 0.4), b.id);
      if (mine && (lvl === 'system' || focused)) disc(b.id, p, b.radius * b.grow * 0.8);
      for (const m of b.moons) {
        if (!m.label) continue;
        const mp = m.mesh.getWorldPosition(new THREE.Vector3());
        add(m.label, focused, 50, around(mp, m.def.radius * 1.2, m.def.radius * 1.4 + 0.15));
      }
    }
    for (const d of this.decor) add(d.label, lvl === 'cosmos', 10, [['above', d.group.position]]);

    const placed = [...this.uiZones()];
    items.sort((a, b) => b.prio - a.prio);
    for (const it of items) {
      const avoid = discs.filter((d) => d.id === null || d.id !== it.id);
      // si no hay ningún lugar libre de planetas, alcanza con que no choque con otro texto
      const ok = it.show && (this.placeLabel(it, w, h, placed, avoid) || this.placeLabel(it, w, h, placed, []));
      it.el.classList.toggle('off', !ok);
    }
  }

  /** Prueba cada posición posible de la etiqueta; si todas chocan con algo, devuelve false. */
  placeLabel({ el, anchors }, w, h, placed, avoid) {
    const { w: lw, h: lh } = this.labelSize(el);
    const toScreen = (pos) => {
      const v = pos.clone().project(this.camera);
      return v.z < 1 ? [(v.x * 0.5 + 0.5) * w, (-v.y * 0.5 + 0.5) * h] : null;
    };
    for (const [mode, pos, radius] of anchors) {
      const c = toScreen(pos);
      if (!c) continue;
      let [x, y] = c;
      let r, shift;
      if (mode === 'right' || mode === 'left') {
        // Radio del cuerpo en la pantalla, para poner la etiqueta justo al costado.
        const edge = toScreen(pos.clone().addScaledVector(this.camera.up, radius));
        const rpx = edge ? Math.hypot(edge[0] - x, edge[1] - y) : 0;
        x += mode === 'right' ? rpx + 4 : -rpx - 4;
        r = mode === 'right' ? { l: x, r: x + lw } : { l: x - lw, r: x };
        r.t = y - lh / 2;
        r.b = y + lh / 2;
        shift = mode === 'right' ? '0%, -50%' : '-100%, -50%';
      } else {
        const below = mode === 'below';
        r = { l: x - lw / 2, r: x + lw / 2, t: below ? y : y - lh, b: below ? y + lh : y };
        shift = below ? '-50%, 0%' : '-50%, -100%';
      }
      if (r.l < 2 || r.r > w - 2 || r.t < 2 || r.b > h - 2) continue;
      const hits = (o) => r.l < o.r && o.l < r.r && r.t < o.b && o.t < r.b;
      if (placed.some(hits) || avoid.some(hits)) continue;
      placed.push(r);
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(${shift})`;
      const align = mode === 'right' ? 'left' : mode === 'left' ? 'right' : '';
      if (el.style.textAlign !== align) el.style.textAlign = align;
      return true;
    }
    return false;
  }
}
