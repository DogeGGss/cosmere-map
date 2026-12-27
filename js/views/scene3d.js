/**
 * Vista 3D de una estructura (Urithiru, el palacio de Kholinar…): un modelo
 * que se gira arrastrando y se acerca con la rueda o pellizcando, con nombres
 * que siguen a cada parte. Cada modelo es un módulo con
 *   build(THREE, opciones) → { root, radius, target, view, labels, sky, fog, update? }
 * y lo pide el contenido con `map.scene = { load: () => import(…), options }`.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { esc } from '../art/svg.js';
import { painted } from '../art/pixeles.js';
import { prepare } from './preparar.js';

const css = (name) => parseFloat(getComputedStyle(document.body).getPropertyValue(name)) || 0;

/*
 * Calidad según el aparato. En un celular modesto (poca memoria o pocos núcleos) se dibuja
 * con menos píxeles, sin suavizado de bordes y con sombras más simples. Además, si mientras
 * se mira el modelo va lento (menos de ~40 cuadros por segundo), se baja la resolución y las
 * sombras dejan de recalcularse (el sol no se mueve: se ven igual).
 */
const COARSE = matchMedia('(pointer: coarse)').matches;
const MEMORY = navigator.deviceMemory ?? 8;
const CORES = navigator.hardwareConcurrency ?? 8;
export const LITE = (COARSE && (MEMORY <= 4 || CORES <= 4)) || MEMORY <= 2;
const MAX_RATIO = LITE ? 1.25 : COARSE ? 1.75 : 2;

/** Deja que la página atienda lo suyo (la animación de carga, un toque) y sigue. */
const breathe = () => new Promise((r) => setTimeout(r));

/**
 * Un mismo material en mallas comunes y en mallas repetidas obliga a Three.js a
 * rehacer cuentas en cada cuadro, cada vez que pasa de una a otra. Acá cada
 * clase de malla recibe su propia copia. Devuelve las copias con su original.
 */
function splitMaterials(root) {
  const uses = new Map(), twins = [];
  root.traverse((o) => {
    const m = o.material;
    if (!o.isMesh || Array.isArray(m) || m.isShaderMaterial) return;
    const kind = !o.isInstancedMesh ? 'sola' : o.instanceColor ? 'teñida' : 'repetida';
    const own = uses.get(m) ?? new Map([[kind, m]]);
    uses.set(m, own);
    if (!own.has(kind)) {
      const copy = m.clone();
      copy.onBeforeCompile = m.onBeforeCompile;
      copy.customProgramCacheKey = m.customProgramCacheKey;
      own.set(kind, copy);
      twins.push([copy, m]);
    }
    o.material = own.get(kind);
  });
  return twins;
}

export class Scene3D {
  /**
   * @param {HTMLElement} host  contenedor (ocupa todo el cuadro del mapa)
   * @param {{ onNavigate: (id: string) => void, tooltip: any }} opts
   */
  constructor(host, { onNavigate, tooltip }) {
    this.host = host;
    this.onNavigate = onNavigate;
    this.tooltip = tooltip;
    this.running = false;
    this.disposed = false;
  }

  /**
   * @param cameraState  dónde estaba la cámara (al cambiar de época se conserva)
   * @param arrival      cómo se llega: { from: 'above' | 'space' } baja desde lo alto;
   *                     { focus: lugar } arranca cerca de ese lugar del modelo y se aleja
   */
  async init(scene, cameraState, arrival = null) {
    const mod = await scene.load();
    if (this.disposed) return;
    await breathe();
    if (this.disposed) return;
    const model = (this.model = mod.build(THREE, scene.options ?? {}));
    this.twins = splitMaterials(model.root);
    await breathe();
    if (this.disposed) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'scene3d-canvas';
    const labels = (this.labelsEl = document.createElement('div'));
    labels.className = 'scene3d-labels';
    const hint = (this.hint = document.createElement('p'));
    hint.className = 'scene3d-hint';
    hint.textContent = matchMedia('(pointer: coarse)').matches ? 'Deslizá para girar · pellizcá para acercar' : 'Arrastrá para girar · rueda para acercar';
    this.host.append(canvas, labels, hint);

    const renderer = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !LITE, powerPreference: 'high-performance' }));
    renderer.debug.checkShaderErrors = ['localhost', '127.0.0.1'].includes(location.hostname); // revisar cada programa frena la carga
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_RATIO));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = model.toneMapping ?? THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = model.exposure ?? 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = LITE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    if (model.stillShadows) {
      // nada se mueve: las sombras se calculan una sola vez
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
    }
    if (LITE) {
      model.root.traverse((o) => {
        if (o.isLight && o.castShadow) o.shadow.mapSize.set(1024, 1024);
      });
    }
    this.perf = { samples: [], level: 0, skip: 45 };

    const s = (this.scene = new THREE.Scene());
    s.add(model.root);
    if (model.sky) s.background = model.sky;
    if (model.fog) s.fog = model.fog;
    // hasta esta distancia de la cámara la niebla queda como la define el modelo
    this.fog = model.fog?.isFog ? { near: model.fog.near, far: model.fog.far, from: model.radius * 2.9 } : null;

    const camera = (this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 4000));
    const controls = (this.controls = new OrbitControls(camera, canvas));
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.rotateSpeed = 0.6;
    controls.zoomSpeed = 0.8;
    controls.minPolarAngle = model.minPolar ?? 0.15;
    controls.maxPolarAngle = model.maxPolar ?? 1.42;
    controls.autoRotate = !cameraState;
    controls.autoRotateSpeed = 0.35;
    controls.target.copy(model.target);
    controls.addEventListener('start', () => {
      controls.autoRotate = false;
      this.hint.classList.add('gone');
    });

    this.resize();
    this.home = this.fitView(model.view);
    if (model.streets) this.watchPointer(canvas);
    if (cameraState) {
      camera.position.fromArray(cameraState.position);
      if (cameraState.focus && this.focus) {
        this.focus.fromArray(cameraState.focus);
        controls.target.fromArray(cameraState.target);
      }
      this.hint.classList.add('gone');
    } else camera.position.copy(this.home);
    controls.update();

    this.buildLabels(model.labels ?? []);
    // la placa de video prepara los materiales por su cuenta mientras terminan de pintarse las texturas
    await Promise.all([painted(), prepare(renderer, s, camera)]);
    if (this.disposed) return;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.host);
    this.onFonts = () => this.labels.forEach((l) => (l.size = null));
    document.fonts?.addEventListener('loadingdone', this.onFonts);
    this.raycaster = new THREE.Raycaster();
    this.occluders = [];
    model.root.traverse((o) => o.isMesh && o.userData.occludes && this.occluders.push(o));
    this.clock = new THREE.Clock();
    this.frame = 0;
    controls.addEventListener('start', () => this.tween?.cancel());
    this.start();
    if (!cameraState && arrival) this.arrive(arrival);
  }

  /* ---------- viajes de la cámara ---------- */

  /** ¿Hay en el modelo un nombre que lleva a ese lugar? */
  hasLink(placeId) {
    return !!this.labels?.some((l) => l.place === placeId);
  }

  /**
   * Mueve la cámara a un punto de mira y a una posición alrededor de él
   * (distancia y ángulos), interpolando en esféricas: así gira y se acerca a la
   * vez en vez de ir en línea recta. Lo corta cualquier gesto del usuario.
   */
  travel(to, ms, ease) {
    this.tween?.cancel();
    const c = this.controls;
    const fromTarget = c.target.clone();
    const from = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(fromTarget));
    const limits = [c.minDistance, c.maxDistance];
    c.minDistance = 0;
    c.maxDistance = Infinity;
    const auto = c.autoRotate;
    c.autoRotate = false;
    let dTheta = to.sph.theta - from.theta;
    dTheta = Math.atan2(Math.sin(dTheta), Math.cos(dTheta)); // por el lado corto
    return new Promise((resolve) => {
      const t0 = performance.now();
      let raf = 0;
      const done = (finished) => {
        cancelAnimationFrame(raf);
        [c.minDistance, c.maxDistance] = limits;
        if (finished) c.autoRotate = auto && to.autoRotate !== false;
        this.tween = null;
        resolve(finished);
      };
      this.tween = { cancel: () => done(false) };
      const step = (now) => {
        if (this.disposed) return done(false);
        const t = Math.min(1, (now - t0) / ms);
        const e = ease(t);
        c.target.lerpVectors(fromTarget, to.target, e);
        const s = new THREE.Spherical(
          Math.exp(Math.log(from.radius) + (Math.log(to.sph.radius) - Math.log(from.radius)) * e),
          from.phi + (to.sph.phi - from.phi) * e,
          from.theta + dTheta * e,
        );
        this.camera.position.setFromSpherical(s).add(c.target);
        if (t < 1) raf = requestAnimationFrame(step);
        else done(true);
      };
      raf = requestAnimationFrame(step);
    });
  }

  /** Al entrar a un lugar desde este modelo: la cámara se acerca a su nombre. */
  flyTo(placeId, ms = 1000) {
    const link = this.labels?.find((l) => l.place === placeId);
    if (!link) return Promise.resolve(false);
    const sph = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target));
    sph.radius *= 0.22;
    sph.phi = Math.max(this.controls.minPolarAngle + 0.03, Math.max(0.35, sph.phi * 0.8));
    return this.travel({ target: link.pos.clone(), sph, autoRotate: false }, ms, (t) => t * t * (3 - 2 * t));
  }

  /** La llegada: bajando desde lo alto, o alejándose desde el lugar del que se vuelve. */
  arrive(arrival) {
    const home = new THREE.Spherical().setFromVector3(this.home.clone().sub(this.model.target));
    const link = arrival.focus && this.labels.find((l) => l.place === arrival.focus);
    const c = this.controls;
    if (link) {
      c.target.copy(link.pos);
      this.camera.position.setFromSpherical(new THREE.Spherical(home.radius * 0.22, home.phi, home.theta)).add(link.pos);
    } else {
      const far = arrival.from === 'space' ? 2.8 : 1.9;
      this.camera.position.setFromSpherical(new THREE.Spherical(home.radius * far, Math.max(c.minPolarAngle + 0.03, home.phi * 0.35), home.theta - 0.9)).add(this.model.target);
    }
    const outQuart = (t) => 1 - Math.pow(1 - t, 4);
    this.travel({ target: this.model.target.clone(), sph: home }, link ? 1500 : arrival.from === 'space' ? 2200 : 1700, outQuart);
  }

  /** Posición inicial de la cámara: dirección del modelo, a la distancia en la que entra entero en el espacio libre. */
  fitView(dir) {
    const { radius } = this.model;
    const free = this.freeArea();
    const vFov = THREE.MathUtils.degToRad(this.camera.fov) * (free.h / this.size.h);
    const hFov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) * this.camera.aspect) * (free.w / this.size.w);
    const d = radius / Math.sin(Math.min(vFov, hFov) / 2);
    this.controls.minDistance = this.model.streets?.min ?? radius * 0.55;
    this.controls.maxDistance = d * 1.6;
    return new THREE.Vector3(...dir).normalize().multiplyScalar(d).add(this.model.target);
  }

  /* ---------- bajar a las calles ---------- */

  /**
   * En los modelos con `streets` (`{ min, from, to, y, polar, start, clamp }`), al
   * acercarse la vista baja del centro del modelo al punto del suelo que se
   * señaló con la rueda o los dedos; al alejarse, vuelve sola al centro.
   */
  watchPointer(canvas) {
    const { streets } = this.model, ray = new THREE.Raycaster(), hit = new THREE.Vector3(), at = new THREE.Vector2();
    const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -streets.y);
    this.focus = new THREE.Vector3(streets.start[0], streets.y, streets.start[1]);
    const aim = (x, y, k) => {
      const box = canvas.getBoundingClientRect();
      ray.setFromCamera(at.set(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), this.camera);
      if (!ray.ray.intersectPlane(floor, hit)) return;
      streets.clamp(hit);
      this.focus.lerp(hit, k);
    };
    // cuanto más cerca está, menos corre cada paso: si no, el piso se escapa
    canvas.addEventListener('wheel', (e) => e.deltaY < 0 && aim(e.clientX, e.clientY, 0.22), { passive: true });
    const down = new Map();
    let gap = 0;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') down.set(e.pointerId, e);
      gap = 0;
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!down.has(e.pointerId)) return;
      down.set(e.pointerId, e);
      if (down.size !== 2) return;
      const [a, b] = [...down.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (gap && d > gap) aim((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2, 0.06);
      gap = d;
    });
    for (const kind of ['pointerup', 'pointercancel']) canvas.addEventListener(kind, (e) => down.delete(e.pointerId));
  }

  /** Corre el punto de mira (y la cámara con él) según lo cerca que se esté. */
  descend() {
    const { streets } = this.model;
    if (!streets || this.tween) return;
    const c = this.controls, d = this.camera.position.distanceTo(c.target);
    const u = THREE.MathUtils.clamp((streets.from - d) / (streets.from - streets.to), 0, 1), w = u * u * (3 - 2 * u);
    const move = this.model.target.clone().lerp(this.focus, w).sub(c.target).multiplyScalar(0.16); // de a poco: que acompañe sin saltos
    c.target.add(move);
    this.camera.position.add(move);
    c.maxPolarAngle = THREE.MathUtils.lerp(this.model.maxPolar ?? 1.42, streets.polar, w); // de cerca, siempre por encima de los techos
  }

  /** El rectángulo que no tapan la barra de ubicación, el panel ni la línea del tiempo. */
  freeArea() {
    const { w: W, h: H } = this.size;
    const t = css('--inset-t'), r = css('--inset-r') + css('--controls-w'), b = css('--inset-b');
    return { x: 0, y: t, w: Math.max(120, W - r), h: Math.max(120, H - t - b) };
  }

  resize() {
    const W = this.host.clientWidth || 1, H = this.host.clientHeight || 1;
    this.size = { w: W, h: H };
    this.renderer.setSize(W, H, false);
    this.camera.aspect = W / H;
    // el centro de la vista va al centro del espacio libre
    const f = this.freeArea();
    this.camera.setViewOffset(W, H, W / 2 - (f.x + f.w / 2), H / 2 - (f.y + f.h / 2), W, H);
    this.camera.updateProjectionMatrix();
    for (const l of this.labels ?? []) l.size = null; // la letra cambia entre celular y computadora
  }

  buildLabels(list) {
    this.labels = list.map((l) => {
      const el = document.createElement(l.place ? 'button' : 'div');
      el.className = `s3-label s3-${l.kind ?? 'small'}${l.place ? ' s3-link' : ''}`;
      el.innerHTML = esc(l.text) + (l.place ? `<span class="s3-arrow" aria-hidden="true">›</span>` : '') + (l.sub ? `<small>${esc(l.sub)}</small>` : '');
      if (l.place) {
        el.type = 'button';
        el.addEventListener('click', () => this.onNavigate(l.place));
        el.addEventListener('pointerenter', (e) => this.tooltip.show(`<strong>${esc(l.text)}</strong><span>${esc(l.tip ?? '')}</span><em>Clic para viajar</em>`, e.clientX, e.clientY));
        el.addEventListener('pointermove', (e) => this.tooltip.move(e.clientX, e.clientY));
        el.addEventListener('pointerleave', () => this.tooltip.hide());
      }
      this.labelsEl.appendChild(el);
      const prio = { title: 100, link: 90, major: 70, small: 40, note: 20 }[l.place ? 'link' : l.kind ?? 'small'] ?? 40;
      return { ...l, el, prio, pos: new THREE.Vector3(...l.at), occluded: false, size: null, css: '', cls: '' };
    });
    this.labels.sort((a, b) => b.prio - a.prio);
  }

  /** Ubica los nombres: los que se pisan con uno más importante se ocultan y los que quedan detrás del modelo se atenúan. */
  placeLabels(frame) {
    // saber si algo tapa un nombre es caro: se revisa uno por vez, cuadro por medio
    const check = frame % 2 ? null : this.labels[(frame / 2) % this.labels.length];
    const { w: W, h: H } = this.size;
    const placed = [];
    const v = (this.probe ??= new THREE.Vector3());
    // se mide una sola vez y todas juntas: medir después de mover cada una obliga a recalcular la página
    for (const l of this.labels) l.size ??= [l.el.offsetWidth, l.el.offsetHeight];
    const camPos = this.camera.position;
    for (const l of this.labels) {
      v.copy(l.pos).project(this.camera);
      const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
      const behind = v.z > 1;
      if (l === check && this.occluders.length) {
        const dir = l.pos.clone().sub(camPos);
        const dist = dir.length();
        this.raycaster.set(camPos, dir.normalize());
        this.raycaster.far = dist - 1.5;
        l.occluded = this.raycaster.intersectObjects(this.occluders, false).length > 0;
      }
      const [w, h] = l.size;
      // un nombre que no entra entero en la pantalla no se muestra (quedaría cortado)
      const off = behind || x - w / 2 < 2 || x + w / 2 > W - 2 || y - h / 2 < 2 || y + h / 2 > H - 2;
      const boxAt = (dy) => [x - w / 2 - 3, y + dy - h / 2 - 2, x + w / 2 + 3, y + dy + h / 2 + 2];
      const clash = (b) => placed.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
      // si choca con otro nombre, prueba un poco más arriba o más abajo
      let dy = 0, box = boxAt(0);
      for (const tryDy of [-(h + 4), h + 4]) {
        if (off || !clash(box)) break;
        const b = boxAt(tryDy);
        if (!clash(b)) {
          dy = tryDy;
          box = b;
        }
      }
      const hit = !off && clash(box);
      // los que quedan detrás del modelo no se ocultan: se atenúan
      const hide = off || (hit && l.prio < 90);
      const css = `translate(${x.toFixed(1)}px, ${(y + dy).toFixed(1)}px) translate(-50%, -50%)`, cls = hide ? 'hidden' : l.occluded ? 'occluded' : '';
      if (css !== l.css) l.el.style.transform = l.css = css;
      if (cls !== l.cls) {
        l.cls = cls;
        l.el.classList.toggle('hidden', cls === 'hidden');
        l.el.classList.toggle('occluded', cls === 'occluded');
      }
      if (!hide) placed.push(box);
    }
  }

  start() {
    if (this.running || this.disposed) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      const raw = this.clock.getDelta();
      const dt = Math.min(0.05, raw);
      this.watchSpeed(raw);
      this.controls.update();
      this.descend();
      // la niebla empieza detrás de lo que se mira, aunque la cámara esté lejos (pantallas angostas)
      if (this.fog) {
        const back = Math.max(0, this.camera.position.distanceTo(this.controls.target) - this.fog.from);
        this.scene.fog.near = this.fog.near + back;
        this.scene.fog.far = this.fog.far + back;
      }
      this.reach();
      this.model.update?.(dt, this.camera);
      for (const [copy, m] of this.twins) copy.emissiveIntensity = m.emissiveIntensity; // lo que titila, titila en todas
      this.renderer.render(this.scene, this.camera);
      this.placeLabels(this.frame++);
    };
    loop();
  }

  /**
   * Corre el plano cercano hasta la mitad de lo que hay libre delante de la
   * cámara. Cuanto más lejos arranca, mejor distingue la placa de video dos
   * cosas que casi se tocan: si no alcanza, de lejos titilan.
   */
  reach() {
    if (!this.model.clearance) return;
    const c = this.camera, near = THREE.MathUtils.clamp(this.model.clearance(c.position) * 0.5, 0.5, 12);
    if (Math.abs(near - c.near) < c.near * 0.08) return;
    c.near = near;
    c.updateProjectionMatrix();
  }

  /** Mide cuánto tarda cada cuadro y, si va lento, baja la calidad (dos escalones). */
  watchSpeed(dt) {
    const p = this.perf;
    if (!p || p.level >= 2 || this.tween || document.hidden) return;
    if (p.skip > 0) return void p.skip--; // los primeros cuadros (cargando, armando) no cuentan
    p.samples.push(dt);
    if (p.samples.length < 90) return;
    const median = p.samples.sort((a, b) => a - b)[45];
    p.samples = [];
    if (median < 1 / 40) return;
    p.level++;
    const r = this.renderer;
    r.shadowMap.autoUpdate = false; // las sombras quedan como están
    r.shadowMap.needsUpdate = true;
    r.setPixelRatio(Math.max(1, r.getPixelRatio() * 0.72)); // menos de 1 se ve borroso
    this.resize();
    p.skip = 30;
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** Acercar (`in`), alejar (`out`) o volver al encuadre inicial (`reset`). */
  zoom(kind) {
    this.tween?.cancel();
    const c = this.controls;
    this.controls.autoRotate = false;
    // alrededor del punto de mira, que también se puede estar moviendo
    const from = this.camera.position.clone().sub(c.target);
    let to;
    if (kind === 'reset') to = this.home.clone().sub(this.model.target);
    else to = from.clone().setLength(THREE.MathUtils.clamp(from.length() * (kind === 'in' ? 0.7 : 1.4), c.minDistance, c.maxDistance));
    const t0 = performance.now(), ms = kind === 'reset' ? 700 : 350;
    const step = (now) => {
      const t = Math.min(1, (now - t0) / ms);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.camera.position.lerpVectors(from, to, e).add(c.target);
      if (t < 1 && !this.disposed) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  cameraState() {
    return this.camera ? { position: this.camera.position.toArray(), target: this.controls.target.toArray(), focus: this.focus?.toArray() } : null;
  }

  dispose() {
    this.disposed = true;
    this.stop();
    this.ro?.disconnect();
    document.fonts?.removeEventListener('loadingdone', this.onFonts);
    this.controls?.dispose();
    this.tooltip?.hide();
    (this.scene ?? this.model?.root)?.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [].concat(o.material ?? [])) {
        for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
        m.dispose();
      }
    });
    if (this.scene?.background?.isTexture) this.scene.background.dispose();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
  }
}

/* ---------- ayudas para los modelos ---------- */

/** Textura dibujada en un lienzo. */
export function canvasTexture(THREE, w, h, draw, { repeat = null, color = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

/** Cielo: degradé vertical de arriba hacia el horizonte. */
/** Cielo que rodea la escena: en el horizonte tiene el color de la niebla, así el suelo se funde con él. */
export function skyDome(THREE, [top, mid, bottom], fog) {
  const geo = new THREE.SphereGeometry(2400, 32, 48);
  const stops = [[-1, fog], [0, fog], [0.1, bottom], [0.35, mid], [1, top]].map(([e, c]) => [e, new THREE.Color(c)]);
  const pos = geo.attributes.position, colors = new Float32Array(pos.count * 3), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const e = pos.getY(i) / 2400;
    let k = 0;
    while (k < stops.length - 2 && stops[k + 1][0] < e) k++;
    c.copy(stops[k][1]).lerp(stops[k + 1][1], Math.min(1, Math.max(0, (e - stops[k][0]) / (stops[k + 1][0] - stops[k][0]))));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  mesh.renderOrder = -1;
  return mesh;
}

export function skyTexture(THREE, top, mid, bottom) {
  return canvasTexture(THREE, 4, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, top);
    gr.addColorStop(0.55, mid);
    gr.addColorStop(1, bottom);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
}
