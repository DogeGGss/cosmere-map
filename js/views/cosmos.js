/**
 * Vista espacial del Cosmere (Three.js): estrellas, nebulosas y los planetas.
 * Se puede girar arrastrando, acercar con la rueda y hacer clic en un planeta.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { planetTexture, nebulaTexture, glowTexture } from '../art/textures.js';
import { rng } from '../art/random.js';
import { esc } from '../art/svg.js';

const HOME_POS = new THREE.Vector3(0, 88, 250);
const HOME_TARGET = new THREE.Vector3(0, 0, 0);
const INTRO_POS = new THREE.Vector3(-140, 360, 940);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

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
    gl_PointSize = aSize * uScale * (900.0 / -mv.z);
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

export class CosmosView {
  constructor({ canvas, labels, onSelect }) {
    this.canvas = canvas;
    this.labelsEl = labels;
    this.onSelect = onSelect;
    this.bodies = new Map();
    this.active = true;
    this.visible = true;
    this.anim = null;
    this.hovered = null;
    this.labelHover = null;
    this.focusId = null;
    this.time = 0;
    this.pointer = new THREE.Vector2(9, 9);
    this.pointerInside = false;
    this.raycaster = new THREE.Raycaster();
    this.clock = new THREE.Clock();
    this.loop = this.loop.bind(this);
  }

  async init(progress = () => {}) {
    const renderer = (this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' }));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#02030a');
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 6000);
    this.camera.position.copy(HOME_POS);

    const controls = (this.controls = new OrbitControls(this.camera, this.canvas));
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.rotateSpeed = 0.5;
    controls.zoomSpeed = 0.7;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.22;
    this.setDistanceLimits(40, 420);
    controls.target.copy(HOME_TARGET);

    this.scene.add(new THREE.AmbientLight('#8da2d8', 0.35));
    const sun = new THREE.DirectionalLight('#fff3e2', 2.6);
    sun.position.set(140, 70, 120);
    this.scene.add(sun);

    this.glowTex = new THREE.CanvasTexture(glowTexture());
    progress(0.15);
    await nextFrame();
    this.buildStars();
    progress(0.4);
    await nextFrame();
    this.buildNebulae();
    progress(1);

    this.resize();
    new ResizeObserver(() => this.resize()).observe(this.canvas.parentElement);
    new MutationObserver(() => this.resize()).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    this.bindEvents();
    requestAnimationFrame(this.loop);
  }

  setDistanceLimits(min, max) {
    this.controls.minDistance = min;
    this.controls.maxDistance = max;
  }

  buildStars() {
    const r = rng('estrellas');
    const palette = ['#ffffff', '#cfe0ff', '#a9c6ff', '#ffe7c2', '#ffd1a1', '#ffc4d6'].map((c) => new THREE.Color(c));
    const make = (count, rMin, rMax, sizeMin, sizeMax) => {
      const pos = new Float32Array(count * 3);
      const col = new Float32Array(count * 3);
      const size = new Float32Array(count);
      const phase = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const u = r() * 2 - 1, th = r() * Math.PI * 2;
        const s = Math.sqrt(1 - u * u);
        const rad = rMin + r() * (rMax - rMin);
        pos.set([s * Math.cos(th) * rad, u * rad * 0.85, s * Math.sin(th) * rad], i * 3);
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
      const pts = new THREE.Points(geo, mat);
      this.scene.add(pts);
      return mat;
    };
    this.starMats = [make(7000, 900, 1800, 1.2, 5.5), make(900, 120, 420, 0.25, 0.9)];
  }

  buildNebulae() {
    const r = rng('nebulosas');
    const colors = ['#4b2a8a', '#1d5a7a', '#7a2a5e', '#2a3f8a', '#5a2a7a', '#1d6a66'];
    this.nebulae = [];
    colors.forEach((color, i) => {
      const tex = new THREE.CanvasTexture(nebulaTexture(`neb${i}`, color));
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 });
      const sprite = new THREE.Sprite(mat);
      const th = r() * Math.PI * 2, ph = (r() - 0.5) * 1.2;
      const dist = 950 + r() * 300;
      sprite.position.set(Math.cos(th) * Math.cos(ph) * dist, Math.sin(ph) * dist * 0.6, Math.sin(th) * Math.cos(ph) * dist);
      sprite.scale.setScalar(700 + r() * 700);
      sprite.material.rotation = r() * Math.PI;
      this.scene.add(sprite);
      this.nebulae.push(sprite);
    });
  }

  /**
   * Actualiza los planetas. Cada elemento: { id, name, tagline, position, globe, hasMap }.
   * Sólo regenera la textura de los planetas cuyo `globe` cambió.
   */
  async setBodies(list, progress) {
    const seen = new Set();
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      seen.add(b.id);
      let body = this.bodies.get(b.id);
      if (!body) {
        body = this.createBody(b);
        this.bodies.set(b.id, body);
      }
      const sig = JSON.stringify(b.globe);
      if (body.sig !== sig) {
        this.applyGlobe(body, b.globe);
        body.sig = sig;
        body.flash = 1;
        await nextFrame();
      }
      body.group.position.set(...b.position);
      body.hasMap = b.hasMap;
      body.label.classList.toggle('ready', b.hasMap);
      body.label.innerHTML = `<span class="cl-name">${esc(b.name)}</span><span class="cl-sub">${esc(b.tagline ?? (b.hasMap ? 'Explorar' : 'Próximamente'))}</span>`;
      progress?.((i + 1) / list.length);
    }
    for (const [id, body] of this.bodies) {
      if (seen.has(id)) continue;
      this.scene.remove(body.group);
      body.label.remove();
      body.mesh.material.map?.dispose();
      this.bodies.delete(id);
    }
  }

  createBody(b) {
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0 }));
    const halo = new THREE.Mesh(new THREE.SphereGeometry(1.2, 48, 32), shellMaterial(HALO_FRAG, THREE.BackSide, 1.1));
    const rim = new THREE.Mesh(new THREE.SphereGeometry(1.005, 48, 32), shellMaterial(RIM_FRAG, THREE.FrontSide, 0.7));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.22 }));
    mesh.userData.id = b.id;
    halo.userData.id = b.id;
    group.add(glow, mesh, rim, halo);
    this.scene.add(group);

    const label = document.createElement('button');
    label.type = 'button';
    label.className = 'cosmos-label';
    label.addEventListener('click', () => {
      if (!this.anim) this.onSelect(b.id);
    });
    label.addEventListener('pointerenter', () => (this.labelHover = b.id));
    label.addEventListener('pointerleave', () => (this.labelHover = null));
    this.labelsEl.appendChild(label);

    return { id: b.id, group, mesh, halo, rim, glow, label, radius: 6, hoverT: 0, flash: 0, sig: null, hasMap: false, spin: 0.04 + Math.random() * 0.05 };
  }

  applyGlobe(body, g) {
    const old = body.mesh.material.map;
    const tex = new THREE.CanvasTexture(planetTexture(g));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    body.mesh.material.map = tex;
    body.mesh.material.needsUpdate = true;
    old?.dispose();
    const r = (body.radius = g.radius ?? 6);
    for (const m of [body.mesh, body.halo, body.rim]) m.scale.setScalar(r);
    const color = new THREE.Color(g.atmosphere ?? '#9fd8ff');
    body.halo.material.uniforms.uColor.value.copy(color);
    body.rim.material.uniforms.uColor.value.copy(color);
    body.glow.material.color.copy(color);
    body.glow.scale.setScalar(r * 7);
    body.group.rotation.z = g.tilt ?? 0.25;
  }

  has(id) {
    return this.bodies.has(id);
  }

  setVisible(v) {
    this.visible = v;
    this.canvas.classList.toggle('hidden', !v);
    this.labelsEl.classList.toggle('hidden', !v);
    clearTimeout(this.hideTimer);
    if (v) this.active = true;
    else this.hideTimer = setTimeout(() => !this.visible && (this.active = false), 1100);
  }

  /** Viaje de cámara. Con `dur` 0 salta directo. */
  animateTo(pos, target, dur) {
    if (this.anim) this.anim.finish();
    this.controls.enabled = false;
    if (dur <= 0) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.enabled = true;
      this.controls.update();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.anim = {
        fromPos: this.camera.position.clone(),
        toPos: pos.clone(),
        fromT: this.controls.target.clone(),
        toT: target.clone(),
        t: 0,
        dur,
        finish: () => {
          this.anim = null;
          this.controls.enabled = true;
          resolve();
        },
      };
    });
  }

  focus(id, dur = 1.6) {
    const body = this.bodies.get(id);
    if (!body) return Promise.resolve();
    this.focusId = id;
    const target = body.group.position.clone();
    const dir = this.camera.position.clone().sub(target);
    if (dir.lengthSq() < 1e-6) dir.set(0, 0.3, 1);
    dir.normalize();
    dir.y = Math.max(dir.y, 0.12);
    dir.normalize();
    const pos = target.clone().add(dir.multiplyScalar(body.radius * 3.6));
    this.controls.autoRotate = false;
    this.setDistanceLimits(body.radius * 1.6, body.radius * 14);
    return this.animateTo(pos, target, dur);
  }

  home(dur = 1.8) {
    this.focusId = null;
    this.controls.autoRotate = true;
    this.setDistanceLimits(40, 420);
    return this.animateTo(HOME_POS, HOME_TARGET, dur);
  }

  intro() {
    this.camera.position.copy(INTRO_POS);
    this.controls.target.copy(HOME_TARGET);
    return this.home(3.4);
  }

  bindEvents() {
    const c = this.canvas;
    c.addEventListener('pointermove', (e) => {
      const rect = c.getBoundingClientRect();
      this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      this.pointerInside = true;
    });
    c.addEventListener('pointerleave', () => (this.pointerInside = false));
    c.addEventListener('pointerdown', (e) => (this.downAt = [e.clientX, e.clientY]));
    c.addEventListener('click', (e) => {
      if (!this.downAt || this.anim) return;
      const moved = Math.hypot(e.clientX - this.downAt[0], e.clientY - this.downAt[1]) > 6;
      if (!moved && this.hovered) this.onSelect(this.hovered);
    });
  }

  resize() {
    const parent = this.canvas.parentElement;
    const w = parent.clientWidth, h = parent.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Corre el centro de la vista para que el panel de información no tape los planetas.
    const inset = parseFloat(getComputedStyle(document.body).getPropertyValue('--inset-r')) || 0;
    if (inset > 0 && inset < w * 0.6) this.camera.setViewOffset(w, h, inset / 2, 0, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    for (const m of this.starMats ?? []) m.uniforms.uScale.value = this.renderer.getPixelRatio();
  }

  pick() {
    if (!this.pointerInside || this.anim) return null;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets = [];
    for (const b of this.bodies.values()) targets.push(b.mesh, b.halo);
    const hit = this.raycaster.intersectObjects(targets, false)[0];
    return hit ? hit.object.userData.id : null;
  }

  loop() {
    requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (!this.active) return;
    this.time += dt;

    if (this.anim) {
      const a = this.anim;
      a.t = Math.min(1, a.t + dt / a.dur);
      const k = ease(a.t);
      this.camera.position.lerpVectors(a.fromPos, a.toPos, k);
      this.controls.target.lerpVectors(a.fromT, a.toT, k);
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

    for (const b of this.bodies.values()) {
      b.mesh.rotation.y += dt * b.spin;
      const target = this.hovered === b.id ? 1 : 0;
      b.hoverT += (target - b.hoverT) * Math.min(1, dt * 8);
      b.flash = Math.max(0, b.flash - dt * 0.8);
      const s = 1 + b.hoverT * 0.07;
      b.group.scale.setScalar(s);
      b.glow.material.opacity = 0.2 + b.hoverT * 0.3 + b.flash * 0.6;
      b.halo.material.uniforms.uIntensity.value = 1.1 + b.hoverT * 0.8 + b.flash * 1.5;
    }
    for (const m of this.starMats) m.uniforms.uTime.value = this.time;

    this.renderer.render(this.scene, this.camera);
    this.updateLabels();
  }

  updateLabels() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const v = new THREE.Vector3();
    for (const b of this.bodies.values()) {
      v.copy(b.group.position);
      v.y += b.radius * 1.3 + 1.5;
      v.project(this.camera);
      const visible = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
      b.label.classList.toggle('off', !visible);
      if (!visible) continue;
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      b.label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      b.label.classList.toggle('hover', this.hovered === b.id);
      b.label.classList.toggle('dim', !!this.focusId && this.focusId !== b.id);
    }
  }
}
