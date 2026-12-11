/* ==========================================================================
   ESD-LAPTOP — the Earnings Season Desk hero
   --------------------------------------------------------------------------
   A port of "Floating Laptop" by Paul Henschel (pmndrs/examples, MIT) from
   React Three Fiber to plain three.js, because this site has no build step
   and no React. The model and its hinge numbers are his; the sequence is new:

     1. the closed laptop rises into frame
     2. the lid opens on a spring
     3. the screen wakes and the desk's real overview comes up on it
     4. it settles into a slow float that leans toward the pointer

   Click it to close it and open it again. The <img> in the same box is the
   fallback and stays until the first frame is drawn, so no WebGL, a slow
   connection or reduced motion all still show a laptop.
   ========================================================================== */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, PMREMGenerator,
  TextureLoader, SRGBColorSpace, MeshBasicMaterial, Color, Mesh,
  PlaneGeometry, CanvasTexture, MathUtils, ACESFilmicToneMapping, PointLight,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const CLOSED = 1.575;   // hinge angles from the original example
const OPEN = -0.425;

function start(box) {
  const model = box.dataset.model;
  const screenSrc = box.dataset.screen;
  const fallback = box.querySelector('img');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  // from here on the scene owns the box; the still comes back only if the
  // model or the screen cannot be loaded
  box.classList.add('lt-on');
  const canvas = renderer.domElement;
  canvas.className = 'lt-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  box.appendChild(canvas);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new PointLight(0xffffff, 60, 0, 2);
  key.position.set(10, 10, 10);
  scene.add(key);

  const camera = new PerspectiveCamera(35, 4 / 3, 0.1, 100);
  camera.position.set(0, 1.6, -19.5);
  camera.lookAt(0, 0.85, 0);

  // the original flips the whole rig to face a camera that sits behind it
  const rig = new Group();
  rig.rotation.y = Math.PI;
  scene.add(rig);
  const body = new Group();
  rig.add(body);

  // a soft contact shadow, drawn once — cheaper than a shadow pass for a
  // shape that only ever floats over the same floor
  const sh = document.createElement('canvas');
  sh.width = sh.height = 128;
  const g = sh.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(10,14,20,0.55)');
  grad.addColorStop(1, 'rgba(10,14,20,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const shadowMat = new MeshBasicMaterial({ map: new CanvasTexture(sh), transparent: true, depthWrite: false, opacity: 0 });
  const shadow = new Mesh(new PlaneGeometry(13, 4.6), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -2.7;
  scene.add(shadow);

  let hinge = null, screenMat = null, ready = false;
  let pointerX = 0, pointerY = 0;

  function resize() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the whole laptop in frame on a tall, narrow box
    camera.fov = camera.aspect < 1.1 ? 35 * (1.1 / camera.aspect) * 0.92 : 35;
    camera.updateProjectionMatrix();
    if (ready) renderer.render(scene, camera);
  }
  resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(box);

  const loader = new GLTFLoader();
  const texP = new Promise((res, rej) => new TextureLoader().load(screenSrc, res, undefined, rej));
  const gltfP = new Promise((res, rej) => loader.load(model, res, undefined, rej));

  Promise.all([gltfP, texP]).then(([gltf, tex]) => {
    tex.colorSpace = SRGBColorSpace;
    tex.flipY = false;              // glTF UV convention
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const root = gltf.scene;
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material && o.material.name === 'screen.001') {
        // self-lit, so the UI reads as a lit display and not a printed lid
        screenMat = new MeshBasicMaterial({ map: tex, color: new Color(0, 0, 0), toneMapped: false });
        o.material = screenMat;
      }
    });
    hinge = root.getObjectByName('screenflip');
    // pivot about the middle of the base, not the hinge: the float and the
    // lean toward the pointer then turn it in place instead of swinging it
    root.position.set(0, 0, -3.1);
    body.add(root);
    hinge.rotation.x = still ? OPEN : CLOSED;
    if (still) screenMat.color.setScalar(1);
    body.position.y = still ? -0.67 : -9;
    ready = true;
    t0 = performance.now();
    loop();
  }).catch(() => {
    canvas.remove();
    box.classList.remove('lt-on');
  });

  // ---------- the sequence ----------
  let t0 = 0;
  let open = true;
  let openedAt = 0;         // ms after t0 when the current open/close began
  let hv = 0;               // hinge velocity, for the spring
  const RISE = 900;         // ms the body takes to come up
  const LID = 350;          // lid starts this long after the rise begins

  function spring(x, target, v, dt, k = 38, c = 7.2) {
    const a = -k * (x - target) - c * v;
    v += a * dt;
    return [x + v * dt, v];
  }

  let visible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => {
      visible = es[0].isIntersecting;
      if (visible) loop();
    }).observe(box);
  }

  let last = 0, raf = 0, shown = false;
  function loop() {
    if (raf || !ready) return;
    raf = requestAnimationFrame(frame);
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    const t = (now - t0);
    const s = now / 1000;

    if (!still) {
      // 1. rise: from below the frame to the floating height
      const riseK = MathUtils.smoothstep(t, 0, RISE);
      const floatY = open ? (-2 + Math.sin(s)) / 3 : -4.3;
      const fromY = -9;
      const targetY = t < RISE ? MathUtils.lerp(fromY, floatY, 1 - Math.pow(1 - riseK, 3)) : floatY;
      body.position.y = t < RISE ? targetY : MathUtils.lerp(body.position.y, targetY, 0.08);

      // 2. lid, on a spring, once the rise is under way
      const lidTarget = open && t > LID + openedAt ? OPEN : (open ? CLOSED : CLOSED);
      [hinge.rotation.x, hv] = spring(hinge.rotation.x, lidTarget, hv, dt);

      // 3. the screen wakes as the lid passes upright
      const openness = MathUtils.clamp((CLOSED - hinge.rotation.x) / (CLOSED - OPEN), 0, 1);
      const glow = MathUtils.smoothstep(openness, 0.55, 1);
      screenMat.color.setScalar(glow);

      // 4. float, leaning toward the pointer
      const settle = MathUtils.smoothstep(t, RISE, RISE + 1400);
      const rx = open ? Math.cos(s / 10) / 10 + 0.25 + pointerY * 0.08 : 0;
      const ry = open ? Math.sin(s / 10) / 4 + pointerX * 0.15 : 0;
      const rz = open ? Math.sin(s / 10) / 10 : 0;
      body.rotation.x = MathUtils.lerp(body.rotation.x, rx * settle, 0.06);
      body.rotation.y = MathUtils.lerp(body.rotation.y, ry * settle, 0.06);
      body.rotation.z = MathUtils.lerp(body.rotation.z, rz * settle, 0.06);

      // shadow tightens as the laptop comes down to it
      const lift = MathUtils.clamp((body.position.y + 1.6) / 1.6, 0, 1);
      shadowMat.opacity = riseK * (0.75 - lift * 0.35);
      shadow.scale.setScalar(1 + lift * 0.25);
    } else {
      body.rotation.set(0.2, -0.2, 0.03);
      shadowMat.opacity = 0.5;
    }

    renderer.render(scene, camera);
    if (!shown) {
      shown = true;
      box.classList.add('lt-live');
      if (fallback) fallback.setAttribute('aria-hidden', 'true');
    }
    if (visible && !still) loop();
  }

  // ---------- input ----------
  box.addEventListener('pointermove', (e) => {
    const r = box.getBoundingClientRect();
    pointerX = ((e.clientX - r.left) / r.width - 0.5) * 2;
    pointerY = ((e.clientY - r.top) / r.height - 0.5) * 2;
  });
  box.addEventListener('pointerleave', () => { pointerX = 0; pointerY = 0; });
  box.addEventListener('click', () => {
    if (!ready || still) return;
    open = !open;
    openedAt = performance.now() - t0 - LID;   // reopen without the rise delay
    loop();
  });
}

function boot() {
  document.querySelectorAll('[data-laptop]').forEach((box) => {
    // wait until the hero is near the screen; it always is, but a deep link
    // to #verify should not pay for a WebGL context it scrolls straight past
    if (!('IntersectionObserver' in window)) return start(box);
    const io = new IntersectionObserver((es) => {
      if (es[0].isIntersecting) { io.disconnect(); start(box); }
    }, { rootMargin: '200px 0px' });
    io.observe(box);
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
