/* =====================================================================
   X CONSTRUCTION GROUP — motion + 3D
   Brand name comes from brand.js (window.X_BRAND). Nothing here
   hard-codes it.
   ===================================================================== */
import * as THREE from './three.module.js';

const BRAND = (window.X_BRAND || '').toString().trim();

/* ------------------------------ brand ------------------------------ */
document.querySelectorAll('[data-brand]').forEach((el) => { el.textContent = BRAND; });
document.title = BRAND ? `${BRAND} — Construction Group` : 'Construction Group';

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const nav = document.getElementById('nav');

/* --------------------------- scroll bar ---------------------------- */
const bar = document.getElementById('scrollbar');
gsap.set(bar, { width: '100%', scaleX: 0, transformOrigin: '0 50%' });
gsap.to(bar, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.2 } });

/* ----------------------------- cursor ------------------------------ */
const cur = document.getElementById('cursor');
if (cur && window.matchMedia('(hover:hover)').matches) {
  const xTo = gsap.quickTo(cur, 'x', { duration: 0.35, ease: 'power3.out' });
  const yTo = gsap.quickTo(cur, 'y', { duration: 0.35, ease: 'power3.out' });
  window.addEventListener('pointermove', (e) => {
    cur.classList.add('is-on');
    xTo(e.clientX); yTo(e.clientY);
  }, { passive: true });
  document.querySelectorAll('[data-cursor]').forEach((el) => {
    el.addEventListener('pointerenter', () => cur.classList.add('is-big'));
    el.addEventListener('pointerleave', () => cur.classList.remove('is-big'));
  });
  document.querySelectorAll('a,button').forEach((el) => {
    el.addEventListener('pointerenter', () => cur.classList.add('is-big'));
    el.addEventListener('pointerleave', () => cur.classList.remove('is-big'));
  });
}

/* ------------------------------- nav ------------------------------- */
const lightSections = ['.practice', '.work', '.lifting', '.cta'];
function updateNav() {
  let light = false;
  const probe = 34;
  for (const sel of lightSections) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.top <= probe && r.bottom > probe) { light = true; break; }
  }
  nav.classList.toggle('is-light', light);
  nav.classList.toggle('is-solid', light && window.scrollY > 60);
}
window.addEventListener('scroll', updateNav, { passive: true });
window.addEventListener('resize', updateNav);

/* ============================== 3D TOWER =========================== */
const canvas = document.getElementById('towerCanvas');
const stage = document.querySelector('.tower__stage');
let setTowerProgress = () => {};
const readout = document.getElementById('floorReadout');

function facadeTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0a0c10'; g.fillRect(0, 0, 512, 128);
  const bays = 8, bw = 512 / bays;
  for (let i = 0; i < bays; i++) {
    const x = i * bw;
    const lit = Math.random() < 0.36;
    const grd = g.createLinearGradient(0, 0, 0, 128);
    if (lit) {
      grd.addColorStop(0, '#ffd7a8'); grd.addColorStop(0.5, '#f5a768'); grd.addColorStop(1, '#b96b2c');
    } else {
      grd.addColorStop(0, '#1d2733'); grd.addColorStop(0.55, '#131a23'); grd.addColorStop(1, '#0b0f14');
    }
    g.fillStyle = grd;
    g.fillRect(x + 4, 8, bw - 8, 112);
    g.fillStyle = '#07090c';
    g.fillRect(x, 0, 4, 128);
  }
  g.fillStyle = '#07090c'; g.fillRect(0, 0, 512, 7); g.fillRect(0, 121, 512, 7);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 2;
  return t;
}

function initTower() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas, antialias: window.devicePixelRatio < 2, alpha: true, powerPreference: 'high-performance'
    });
  } catch (err) {
    stage.classList.add('tower__no-gl');
    return;
  }
  const narrow = window.matchMedia('(max-width: 900px)').matches;
  const dpr = () => Math.min(window.devicePixelRatio || 1, window.matchMedia('(max-width: 900px)').matches ? 1.35 : 1.6);
  renderer.setPixelRatio(dpr());
  renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, stage.clientWidth / stage.clientHeight, 0.5, 400);

  /* two lights, no shadows, no post */
  scene.add(new THREE.HemisphereLight(0x93a9cc, 0x0a0a0c, 0.9));
  const key = new THREE.DirectionalLight(0xffd0a8, 2.0);
  key.position.set(18, 26, 16);
  scene.add(key);

  const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
  function merge(geos) {
    let vc = 0, ic = 0;
    for (const g of geos) { vc += g.attributes.position.count; ic += g.index.count; }
    const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2);
    const idx = vc > 65535 ? new Uint32Array(ic) : new Uint16Array(ic);
    let vo = 0, io = 0;
    for (const g of geos) {
      pos.set(g.attributes.position.array, vo * 3);
      nor.set(g.attributes.normal.array, vo * 3);
      uv.set(g.attributes.uv.array, vo * 2);
      const gi = g.index.array;
      for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo;
      vo += g.attributes.position.count; io += gi.length;
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    return out;
  }

  const matConcrete = new THREE.MeshStandardMaterial({ color: 0xc9c5bb, roughness: 0.85, metalness: 0.02 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x1e2025, roughness: 0.62, metalness: 0.3 });
  const facadeSets = [];
  for (let k = 0; k < 5; k++) {
    const t = facadeTexture();
    t.offset.x = k * 0.17;
    facadeSets.push(t);
  }
  const matFacade = new THREE.MeshStandardMaterial({
    map: facadeSets[0], emissiveMap: facadeSets[0], emissive: 0xffffff, emissiveIntensity: 0.9,
    roughness: 0.45, metalness: 0.25, color: 0xffffff
  });

  const tower = new THREE.Group();
  scene.add(tower);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(120, 48).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 1, metalness: 0 })
  );
  ground.position.y = -0.03;
  scene.add(ground);

  const FLOORS = 15, FH = 1.0, BASE = 1.6;
  const H = BASE + FLOORS * FH;
  const HALF = 4.5;

  tower.add(new THREE.Mesh(merge([
    box(12.6, 1.1, 12.6, 0, 0.55, 0),
    box(9.8, 0.4, 9.8, 0, 1.28, 0),
    box(6.2, 0.2, 2.0, 0, 1.5, 6.0)
  ]), matDark));

  const core = new THREE.Mesh(box(3.1, H - BASE, 3.1, 0, (H - BASE) / 2, 0), matDark);
  core.position.y = BASE;
  tower.add(core);

  const roof = new THREE.Mesh(merge([
    box(9.9, 0.3, 9.9, 0, 0.15, 0),
    box(4.6, 0.62, 4.6, 0, 0.6, 0),
    box(0.16, 2.0, 0.16, 0, 1.9, 0)
  ]), matDark);
  roof.position.y = H;
  tower.add(roof);

  const finGeos = [];
  const finCount = narrow ? 7 : 11;
  for (let i = 0; i < finCount; i++) {
    const z = -HALF + 0.4 + (i / (finCount - 1)) * (2 * HALF - 0.8);
    finGeos.push(box(0.12, H - BASE, 0.3, HALF + 0.06, (H - BASE) / 2, z));
    finGeos.push(box(0.12, H - BASE, 0.3, -HALF - 0.06, (H - BASE) / 2, z));
  }
  const fins = new THREE.Mesh(merge(finGeos), matDark);
  fins.position.y = BASE;
  tower.add(fins);

  const floors = [];
  for (let i = 0; i < FLOORS; i++) {
    const y0 = BASE + i * FH;
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge([
      box(9.2, 0.14, 9.2, 0, y0 + 0.07, 0),
      box(0.46, FH, 0.46, HALF - 0.23, y0 + FH / 2, HALF - 0.23),
      box(0.46, FH, 0.46, -HALF + 0.23, y0 + FH / 2, HALF - 0.23),
      box(0.46, FH, 0.46, HALF - 0.23, y0 + FH / 2, -HALF + 0.23),
      box(0.46, FH, 0.46, -HALF + 0.23, y0 + FH / 2, -HALF + 0.23),
      box(9.5, 0.1, 9.5, 0, y0 + 0.02, 0)
    ]), matConcrete));
    const tex = facadeSets[i % facadeSets.length];
    const fMat = matFacade.clone();
    fMat.map = tex; fMat.emissiveMap = tex;
    g.add(new THREE.Mesh(box(8.94, FH - 0.16, 8.94, 0, y0 + FH / 2, 0), fMat));
    tower.add(g);
    floors.push(g);
  }

  const poseFrom = { theta: -1.34, r: 52, eyeY: 0.9, tx: 0.2, ty: 8.6 };
  const poseTo = { theta: 0.72, r: 46, eyeY: 2.1, tx: -6.2, ty: 9.4 };
  const cam = { ...poseFrom };
  const target = { ...poseFrom };
  const easeInOut = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

  let needsFrame = true, running = false;

  function applyPose(p) {
    const e = easeInOut(p);
    for (const k of ['theta', 'r', 'eyeY', 'tx', 'ty']) {
      target[k] = poseFrom[k] + (poseTo[k] - poseFrom[k]) * e;
    }
    const build = Math.min(1, p / 0.8);
    const lifted = build * FLOORS;
    for (let i = 0; i < floors.length; i++) {
      const local = Math.max(0, Math.min(1, lifted - i));
      const e2 = local * local * (3 - 2 * local);
      const g = floors[i];
      g.visible = local > 0.002;
      const s2 = 0.7 + 0.3 * e2;
      g.scale.set(s2, 1, s2);
      g.rotation.y = (1 - e2) * 0.22;
    }
    const grow = Math.max(0.02, lifted / FLOORS);
    core.scale.y = grow;
    fins.scale.y = grow;
    roof.position.y = BASE + lifted * FH - H;
    roof.visible = lifted > 0.4;
    if (readout) readout.textContent = String(Math.round(lifted)).padStart(2, '0');
  }

  function frame() {
    let moving = false;
    for (const k of ['theta', 'r', 'eyeY', 'tx', 'ty']) {
      const d = target[k] - cam[k];
      if (Math.abs(d) > 0.0006) { cam[k] += d * 0.13; moving = true; }
      else cam[k] = target[k];
    }
    camera.position.set(cam.tx + cam.r * Math.sin(cam.theta), cam.eyeY, cam.r * Math.cos(cam.theta));
    camera.lookAt(cam.tx, cam.ty, 0);
    renderer.render(scene, camera);
    if (moving || needsFrame) { needsFrame = false; requestAnimationFrame(frame); }
    else running = false;
  }
  const kick = () => { if (!running) { running = true; requestAnimationFrame(frame); } };

  setTowerProgress = (p) => { applyPose(Math.max(0, Math.min(1, p))); kick(); };

  window.addEventListener('resize', () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr());
    renderer.setSize(w, h, false);
    kick();
  });

  applyPose(0);
  kick();
}

initTower();

/* ============================ SCROLLTRIGGER ======================== */
gsap.registerPlugin(ScrollTrigger);

/* hero: crane lowers the container, it locks into the wordmark */
function heroLandingY() {
  const mark = document.getElementById('heroMark').getBoundingClientRect();
  const b = document.getElementById('rigBox').getBoundingClientRect();
  return (mark.top + mark.height / 2) - (b.top + b.height / 2);
}

if (!reduce) {
  gsap.set('#rig', { y: () => -window.innerHeight * 0.42 });
  const heroTl = gsap.timeline({
    scrollTrigger: {
      trigger: '.hero', start: 'top top', end: '+=130%',
      pin: true, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true
    }
  });
  heroTl
    .to('#rig', { y: () => heroLandingY(), duration: 0.62, ease: 'power2.inOut' })
    .to('#rigBox', { scaleX: 1.06, scaleY: 0.94, duration: 0.05, ease: 'power2.out' })
    .to('#rigBox', { scaleX: 1, scaleY: 1, duration: 0.05 })
    .to('.hero__knot', { scale: 1, duration: 0.16, ease: 'back.out(3)' }, '<')
    .to('.hero__mark', { scale: 1.035, duration: 0.08, yoyo: true, repeat: 1 }, '<')
    .to('#rig', { y: () => heroLandingY() - 40, opacity: 0, duration: 0.16 }, '>')
    .to('.crane', { opacity: 0, duration: 0.2 }, '<')
    .to('.hero__center', { scale: 1.08, duration: 0.24 }, '<')
    .to('.hero__meta', { opacity: 0, duration: 0.14 }, '<')
    .to('.hero__grid', { opacity: 0, duration: 0.2 }, '<');
} else {
  gsap.set('.hero__knot', { scale: 1 });
}

/* tower scroll driver */
ScrollTrigger.create({
  trigger: '.tower', start: 'top top', end: 'bottom bottom', scrub: true,
  onUpdate: (self) => setTowerProgress(self.progress)
});

/* statement lines */
gsap.utils.toArray('[data-reveal]').forEach((el) => {
  gsap.from(el, {
    y: 38, opacity: 0, duration: 0.9, ease: 'power3.out',
    scrollTrigger: { trigger: el, start: 'top 90%' }
  });
});

/* marquee */
const track = document.getElementById('marqueeTrack');
if (track) {
  const loop = gsap.to(track, { xPercent: -50, duration: 28, ease: 'none', repeat: -1 });
  ScrollTrigger.create({
    trigger: '.marquee', start: 'top bottom', end: 'bottom top',
    onUpdate: (self) => { loop.timeScale(1 + Math.min(2.5, Math.abs(self.getVelocity()) / 900)); }
  });
}

/* project images drift */
gsap.utils.toArray('.card__media img').forEach((img) => {
  gsap.fromTo(img, { yPercent: -7 }, {
    yPercent: 7, ease: 'none',
    scrollTrigger: { trigger: img.closest('.card'), start: 'top bottom', end: 'bottom top', scrub: true }
  });
});

/* counters */
function fmt(v, target) {
  if (target >= 100000) return (v / 1000000).toFixed(1) + 'M';
  return Math.round(v).toLocaleString('en-US');
}
gsap.utils.toArray('[data-count]').forEach((el) => {
  const target = parseFloat(el.dataset.count) || 0;
  const obj = { v: 0 };
  ScrollTrigger.create({
    trigger: el, start: 'top 94%', once: true,
    onEnter: () => gsap.to(obj, {
      v: target, duration: 1.7, ease: 'power2.out',
      onUpdate: () => { el.textContent = fmt(obj.v, target); }
    })
  });
});

/* intro */
if (!reduce) {
  gsap.from('.hero__mark', { opacity: 0, scale: 1.06, duration: 1.2, ease: 'power3.out', delay: 0.15 });
  gsap.from('.hero__sub, .hero__meta-row .label, .nav', { opacity: 0, y: 12, duration: 0.9, stagger: 0.06, ease: 'power2.out', delay: 0.35 });
}

window.addEventListener('load', () => {
  ScrollTrigger.refresh();
  updateNav();
});
