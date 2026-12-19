/* =====================================================================
   CONSTRUCTION GROUP — motion + 3D
   The brand name lives in brand.js (window.X_BRAND) and nowhere else.
   ===================================================================== */
import * as THREE from './three.module.js';

const BRAND = (window.X_BRAND || '').toString().trim();
document.querySelectorAll('[data-brand]').forEach((el) => { el.textContent = BRAND; });
document.title = BRAND ? `${BRAND} — Construction Group` : 'Construction Group';

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
gsap.registerPlugin(ScrollTrigger);

/* --------------------------- progress bar -------------------------- */
const bar = document.querySelector('.bar i');
if (bar) {
  gsap.set(bar, { scaleX: 0 });
  gsap.to(bar, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.2 } });
}

/* ------------------------------- hero ------------------------------ */
const rig = document.getElementById('rig');
if (!reduce && rig) {
  gsap.fromTo(rig, { y: () => -window.innerHeight * 0.22 }, {
    y: () => window.innerHeight * 0.06, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.5 }
  });
}

/* ------------------------------ marquee ---------------------------- */
const track = document.getElementById('marqueeTrack');
if (track && !reduce) {
  const loop = gsap.to(track, { xPercent: -50, duration: 30, ease: 'none', repeat: -1 });
  ScrollTrigger.create({
    trigger: '.marquee', start: 'top bottom', end: 'bottom top',
    onUpdate: (self) => loop.timeScale(1 + Math.min(2.2, Math.abs(self.getVelocity()) / 900))
  });
}

/* ------------------------------ reveals ---------------------------- */
gsap.utils.toArray('.card, .shot__card, .blueprint__copy, .intro__lede, .intro__draw').forEach((el) => {
  if (reduce) return;
  gsap.from(el, { y: 30, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%' } });
});

/* ------------------------------ counters --------------------------- */
gsap.utils.toArray('[data-count]').forEach((el) => {
  const target = parseFloat(el.dataset.count) || 0;
  const obj = { v: 0 };
  ScrollTrigger.create({
    trigger: el, start: 'top 95%', once: true,
    onEnter: () => gsap.to(obj, {
      v: target, duration: 1.6, ease: 'power2.out',
      onUpdate: () => { el.textContent = Math.round(obj.v).toLocaleString('en-US'); }
    })
  });
  el.textContent = '0';
});

/* ============================== 3D SCENE =========================== */
const canvas = document.getElementById('towerCanvas');
const stage = document.querySelector('.tower__stage');
const readout = document.getElementById('floorReadout');
let setTowerProgress = () => {};

function glassTexture(seed) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#20262C'; g.fillRect(0, 0, 512, 128);
  const bays = 10, bw = 512 / bays;
  for (let i = 0; i < bays; i++) {
    const lit = ((i * 7 + seed * 13) % 11) > 5;
    const grd = g.createLinearGradient(0, 0, 0, 128);
    if (lit) { grd.addColorStop(0, '#FFE0B8'); grd.addColorStop(.6, '#F2B078'); grd.addColorStop(1, '#B36B36'); }
    else { grd.addColorStop(0, '#7E99AE'); grd.addColorStop(.55, '#4E6577'); grd.addColorStop(1, '#2E3D49'); }
    g.fillStyle = grd; g.fillRect(i * bw + 3, 6, bw - 6, 116);
    g.fillStyle = '#171B1F'; g.fillRect(i * bw, 0, 3, 128);
  }
  g.fillStyle = '#171B1F'; g.fillRect(0, 0, 512, 6); g.fillRect(0, 122, 512, 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function brickTexture(warm) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = warm ? '#7C4A3A' : '#6B5C55'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 32) {
      const ox = (y / 16) % 2 ? 16 : 0;
      g.fillStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.08})`;
      g.fillRect(x + ox, y, 30, 14);
    }
  }
  for (let y = 18; y < 256; y += 42) {
    for (let x = 20; x < 256; x += 56) {
      g.fillStyle = '#22262A'; g.fillRect(x, y, 26, 30);
      g.fillStyle = 'rgba(255,205,150,.35)'; g.fillRect(x + 2, y + 2, 22, 26);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  return t;
}

function initTower() {
  if (!canvas || !stage) return;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { return; }

  const dpr = () => Math.min(window.devicePixelRatio || 1, window.matchMedia('(max-width: 900px)').matches ? 1.3 : 1.6);
  renderer.setPixelRatio(dpr());
  renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, stage.clientWidth / stage.clientHeight, 0.5, 900);

  /* --- sky gradient --- */
  const skyU = {
    top: { value: new THREE.Color('#5E9BD6') },
    bottom: { value: new THREE.Color('#DCE9F2') }
  };
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(1600, 900),
    new THREE.ShaderMaterial({
      uniforms: skyU,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec2 vUv; void main(){ gl_FragColor=vec4(mix(bottom, top, smoothstep(0.0,0.92,vUv.y)),1.0); }',
      depthWrite: false
    })
  );
  sky.position.set(0, 130, -420);
  scene.add(sky);

  /* --- two lights --- */
  const hemi = new THREE.HemisphereLight(0xBBD6EE, 0x4A4640, 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xFFF2DC, 2.2);
  sun.position.set(-40, 42, 60);
  scene.add(sun);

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

  /* --- materials --- */
  const matConcrete = new THREE.MeshStandardMaterial({ color: 0xCFCAC0, roughness: 0.9, metalness: 0.02 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x2A2E33, roughness: 0.7, metalness: 0.25 });
  const matMetal = new THREE.MeshStandardMaterial({ color: 0x8A9099, roughness: 0.5, metalness: 0.6 });
  const matOrange = new THREE.MeshStandardMaterial({ color: 0xE8552B, roughness: 0.6, metalness: 0.15 });
  const glassSets = [];
  for (let k = 0; k < 4; k++) glassSets.push(glassTexture(k));
  const facadeMats = glassSets.map((t) => new THREE.MeshStandardMaterial({
    map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.15, roughness: 0.35, metalness: 0.35, color: 0xffffff
  }));

  /* --- ground + street --- */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x6E6A64, roughness: 1 }));
  scene.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(600, 26).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x3B3C3E, roughness: 1 }));
  road.position.set(0, 0.02, 34);
  scene.add(road);
  const walk = new THREE.Mesh(new THREE.BoxGeometry(600, 0.5, 12), matConcrete);
  walk.position.set(0, 0.25, 20);
  scene.add(walk);
  const dashes = [];
  for (let i = -14; i < 14; i++) dashes.push(box(7, 0.06, 0.5, i * 22, 0.05, 34));
  scene.add(new THREE.Mesh(merge(dashes), new THREE.MeshStandardMaterial({ color: 0xE8E4DA, roughness: 1 })));

  /* --- neighbouring low-rise street --- */
  const brickA = brickTexture(true), brickB = brickTexture(false);
  const neighbours = new THREE.Group();
  const specs = [
    [-46, 6.5, 14, 18, brickA], [-30, 5.2, 12, 16, brickB], [34, 7.2, 15, 20, brickA],
    [52, 5.6, 13, 16, brickB], [-64, 8.0, 16, 22, brickB], [70, 6.2, 14, 18, brickA]
  ];
  for (const [x, h, d, w, tex] of specs) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0 }));
    m.position.set(x, h / 2, -6);
    neighbours.add(m);
  }
  scene.add(neighbours);

  /* --- street trees + lamps --- */
  const trunk = new THREE.MeshStandardMaterial({ color: 0x4A3B30, roughness: 1 });
  const leaf = new THREE.MeshStandardMaterial({ color: 0x4F6B3E, roughness: 1 });
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const x = i * 12;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.2, 6), trunk);
    t.position.set(x, 1.1, 17); scene.add(t);
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 0), leaf);
    c.position.set(x, 3.1, 17); scene.add(c);
  }
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x2A2A2A, roughness: .6, metalness: .4 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xFFE0B0, emissive: 0xFFCF9A, emissiveIntensity: 1.2 });
  const glows = [];
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const x = i * 12 + 6;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5.2, 6), lampMat);
    pole.position.set(x, 2.6, 18); scene.add(pole);
    const g = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 8), glowMat.clone());
    g.position.set(x, 5.3, 18); scene.add(g); glows.push(g);
  }

  /* --- tower --- */
  const tower = new THREE.Group();
  scene.add(tower);

  const FLOORS = 15, FH = 1.32, BASE = 2.6;
  const HALF = 5.4;
  const H = BASE + FLOORS * FH;

  /* podium: two dark floors with a canopy */
  tower.add(new THREE.Mesh(merge([
    box(16, BASE, 13, 0, BASE / 2, 0),
    box(17.4, 0.35, 14.2, 0, BASE - 0.18, 0),
    box(4.5, 0.3, 3.0, 0, BASE - 0.05, 8.2)
  ]), matDark));

  /* core + fins grow with the build */
  const core = new THREE.Mesh(box(3.4, H - BASE, 3.4, 0, (H - BASE) / 2, 0), matDark);
  core.position.y = BASE;
  tower.add(core);

  const finGeos = [];
  for (let i = 0; i < 9; i++) {
    const z = -HALF + 0.6 + (i / 8) * (2 * HALF - 1.2);
    finGeos.push(box(0.16, H - BASE, 0.4, HALF + 0.08, (H - BASE) / 2, z));
    finGeos.push(box(0.16, H - BASE, 0.4, -HALF - 0.08, (H - BASE) / 2, z));
  }
  const fins = new THREE.Mesh(merge(finGeos), matMetal);
  fins.position.y = BASE;
  tower.add(fins);

  /* crown */
  const crown = new THREE.Mesh(merge([
    box(11.4, 0.35, 11.4, 0, 0.18, 0),
    box(5.2, 0.7, 5.2, 0, 0.72, 0),
    box(0.18, 2.4, 0.18, 0, 2.2, 0)
  ]), matDark);
  crown.position.y = H;
  tower.add(crown);

  /* 15 floors: slab + balcony band + glass */
  const floors = [];
  for (let i = 0; i < FLOORS; i++) {
    const y0 = BASE + i * FH;
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge([
      box(11.2, 0.16, 11.2, 0, y0 + 0.08, 0),
      box(12.4, 0.13, 12.4, 0, y0 + 0.02, 0),
      box(0.5, FH, 0.5, HALF - 0.25, y0 + FH / 2, HALF - 0.25),
      box(0.5, FH, 0.5, -HALF + 0.25, y0 + FH / 2, HALF - 0.25),
      box(0.5, FH, 0.5, HALF - 0.25, y0 + FH / 2, -HALF + 0.25),
      box(0.5, FH, 0.5, -HALF + 0.25, y0 + FH / 2, -HALF + 0.25)
    ]), matConcrete));
    /* balcony band on the street side */
    g.add(new THREE.Mesh(merge([
      box(11.6, 0.1, 0.95, 0, y0 + FH * 0.52, HALF + 0.48),
      box(11.6, 0.45, 0.07, 0, y0 + FH * 0.78, HALF + 0.95)
    ]), matMetal));
    const fMat = facadeMats[i % facadeMats.length];
    g.add(new THREE.Mesh(box(10.9, FH - 0.2, 10.9, 0, y0 + FH / 2, 0), fMat));
    tower.add(g);
    floors.push(g);
  }

  /* --- tower crane on site --- */
  const crane = new THREE.Group();
  const mastX = -34, mastZ = 10, mastH = 36;
  const mastGeos = [];
  mastGeos.push(box(1.1, mastH, 1.1, 0, mastH / 2, 0));
  for (let i = 0; i < 12; i++) {
    mastGeos.push(box(1.35, 0.1, 1.35, 0, 2 + i * 3.4, 0));
  }
  const mast = new THREE.Mesh(merge(mastGeos), matOrange);
  crane.add(mast);
  const jib = new THREE.Mesh(merge([
    box(52, 0.36, 0.8, 25, mastH + 0.3, 0),
    box(12, 0.7, 1.0, -7, mastH + 0.3, 0),
    box(0.7, 4.0, 0.7, 0, mastH + 2.4, 0)
  ]), matOrange);
  crane.add(jib);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 16, 5), matMetal);
  cable.position.set(30, mastH - 8, 0);
  crane.add(cable);
  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), matDark);
  hook.position.set(30, mastH - 16.4, 0);
  crane.add(hook);
  crane.position.set(mastX, 0, mastZ);
  scene.add(crane);

  /* --- camera pose --- */
  const poseFrom = { theta: -0.22, r: 108, eyeY: 3.2, tx: -2, ty: 17 };
  const poseTo = { theta: 0.05, r: 92, eyeY: 6.0, tx: -2.5, ty: 18 };
  const cam = { ...poseFrom }, target = { ...poseFrom };
  const ease = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

  const skyDay = [new THREE.Color('#4E93D4'), new THREE.Color('#D8E7F1')];
  const skySet = [new THREE.Color('#2C4F7C'), new THREE.Color('#F3A76A')];
  const skyNight = [new THREE.Color('#0A1422'), new THREE.Color('#1E2B3C')];
  const sunDay = new THREE.Color('#FFF4DE'), sunSet = new THREE.Color('#FFB27A'), sunNight = new THREE.Color('#5A7BA6');
  const hemiDay = new THREE.Color('#BBD6EE'), hemiSet = new THREE.Color('#F0A878'), hemiNight = new THREE.Color('#31465E');
  const cTmp = new THREE.Color();

  let needsFrame = true, running = false;

  function apply(p) {
    const e = ease(Math.min(1, p / 0.92));
    for (const k of ['theta', 'r', 'eyeY', 'tx', 'ty']) target[k] = poseFrom[k] + (poseTo[k] - poseFrom[k]) * e;

    /* build */
    const build = Math.min(1, p / 0.82);
    const lifted = build * FLOORS;
    for (let i = 0; i < floors.length; i++) {
      const local = Math.max(0, Math.min(1, lifted - i));
      const e2 = local * local * (3 - 2 * local);
      const g = floors[i];
      g.visible = local > 0.002;
      g.position.y = (1 - e2) * 1.6;
      const s = 0.86 + 0.14 * e2;
      g.scale.set(s, 1, s);
    }
    const grow = Math.max(0.02, lifted / FLOORS);
    core.scale.y = grow; fins.scale.y = grow;
    crown.position.y = BASE + lifted * FH;
    crown.visible = lifted > 0.5;
    if (readout) readout.textContent = String(Math.round(lifted)).padStart(2, '0');

    /* daylight → sunset → night */
    const t = p;
    if (t < 0.5) {
      const k = ease(t / 0.5);
      skyU.top.value.copy(skyDay[0]).lerp(skySet[0], k);
      skyU.bottom.value.copy(skyDay[1]).lerp(skySet[1], k);
      sun.color.copy(sunDay).lerp(sunSet, k);
      hemi.color.copy(hemiDay).lerp(hemiSet, k);
      sun.intensity = 2.2 - 0.5 * k;
      hemi.intensity = 1.15 + 0.05 * k;
    } else {
      const k = ease((t - 0.5) / 0.5);
      skyU.top.value.copy(skySet[0]).lerp(skyNight[0], k);
      skyU.bottom.value.copy(skySet[1]).lerp(skyNight[1], k);
      sun.color.copy(sunSet).lerp(sunNight, k);
      hemi.color.copy(hemiSet).lerp(hemiNight, k);
      sun.intensity = 1.7 - 1.25 * k;
      hemi.intensity = 1.2 - 0.55 * k;
    }
    const lit = Math.min(1, Math.max(0, (t - 0.42) / 0.4));
    for (const m of facadeMats) m.emissiveIntensity = 0.12 + lit * 1.15;
    for (const g of glows) g.material.emissiveIntensity = 0.4 + lit * 2.4;
    renderer.toneMappingExposure = 1.05 - 0.25 * Math.max(0, (t - 0.6) / 0.4);
  }

  function frame() {
    let moving = false;
    for (const k of ['theta', 'r', 'eyeY', 'tx', 'ty']) {
      const d = target[k] - cam[k];
      if (Math.abs(d) > 0.0008) { cam[k] += d * 0.12; moving = true; } else cam[k] = target[k];
    }
    camera.position.set(cam.tx + cam.r * Math.sin(cam.theta), cam.eyeY, cam.r * Math.cos(cam.theta));
    camera.lookAt(cam.tx, cam.ty, 0);
    renderer.render(scene, camera);
    if (moving || needsFrame) { needsFrame = false; requestAnimationFrame(frame); } else running = false;
  }
  const kick = () => { if (!running) { running = true; requestAnimationFrame(frame); } };

  setTowerProgress = (p) => { apply(Math.max(0, Math.min(1, p))); kick(); };

  window.addEventListener('resize', () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr()); renderer.setSize(w, h, false); kick();
  });

  apply(0); kick();
}

initTower();

/* truck drives across the fleet section as the page scrolls: it enters from the left,
   grows as it comes toward the viewer, and only its rear is left at the end */
const truckRig = document.querySelector('.fleet__rig');
if (truckRig) {
  const truckST = { trigger: '.fleet', start: 'top bottom', end: 'bottom top', scrub: 0.5 };
  const truckMM = gsap.matchMedia();
  truckMM.add('(max-width:900px)', () => {
    gsap.fromTo(truckRig,
      { xPercent: 132, scale: 0.82, yPercent: 0 },
      { xPercent: -78, scale: 1.72, yPercent: 0, ease: 'none', scrollTrigger: truckST });
  });
  truckMM.add('(min-width:901px)', () => {
    gsap.fromTo(truckRig,
      { xPercent: 128, scale: 0.78, yPercent: 6 },
      { xPercent: -74, scale: 2.05, yPercent: -4, ease: 'none', scrollTrigger: truckST });
  });
}

ScrollTrigger.create({
  trigger: '.tower', start: 'top top', end: 'bottom bottom', scrub: true,
  onUpdate: (self) => setTowerProgress(self.progress)
});

window.addEventListener('load', () => ScrollTrigger.refresh());
