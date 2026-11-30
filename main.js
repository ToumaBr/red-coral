import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

document.getElementById('yr').textContent = new Date().getFullYear();
const canvas = document.getElementById('scene');
const isMobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const hideLoader = () => document.getElementById('loader').classList.add('done');
setTimeout(hideLoader, 12000); // never leave visitors stuck on the loading screen
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
} catch (e) {
  // no WebGL (old phone, battery saver…): show the text site on a plain background
  document.body.classList.add('no-webgl'); hideLoader();
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.5 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const deep = new THREE.Color(0x03141f);
scene.background = deep;
scene.fog = new THREE.FogExp2(0x062433, 0.045);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);

// light: cool ambient from the surface, warm key, coral rim
scene.add(new THREE.HemisphereLight(0x6fc3df, 0x0a0f14, 1.2));
const sun = new THREE.DirectionalLight(0xfff1e0, 2.4); sun.position.set(3, 10, 4); scene.add(sun);
const rim = new THREE.PointLight(0xff5a40, 18, 12); rim.position.set(-3, 2, -2); scene.add(rim);
const gemLight = new THREE.SpotLight(0xffffff, 60, 14, 0.5, 0.6); scene.add(gemLight);

// god rays: additive cones from the surface
const rayMat = new THREE.MeshBasicMaterial({ color: 0x9fe3ff, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const rays = new THREE.Group();
for (let i = 0; i < 7; i++) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(0.9 + Math.random(), 14, 16, 1, true), rayMat);
  m.position.set(-6 + i * 2 + Math.random(), 4, -3 - Math.random() * 3);
  m.rotation.z = 0.25 + Math.random() * 0.1;
  rays.add(m);
}
scene.add(rays);

// sand floor
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60, 64, 64), new THREE.MeshStandardMaterial({ color: 0x5f564a, roughness: 1 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -0.55;
const fp = floor.geometry.attributes.position;
for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(fp.getX(i) * 0.7) * 0.08 + Math.cos(fp.getY(i) * 0.5) * 0.1);
floor.geometry.computeVertexNormals();
scene.add(floor);

// drifting particles & rising bubbles
function points(n, size, color, spread) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i*3] = (Math.random()-.5)*spread; a[i*3+1] = Math.random()*10-1; a[i*3+2] = (Math.random()-.5)*spread; }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size, color, transparent: true, opacity: .7, depthWrite: false, blending: THREE.AdditiveBlending }));
}
const plankton = points(isMobile ? 300 : 900, 0.03, 0xbfefff, 24); scene.add(plankton);
const bubbles = points(120, 0.07, 0xffffff, 6); scene.add(bubbles);

// Blender assets
const manager = new THREE.LoadingManager();
manager.onProgress = (_, l, t) => document.getElementById('loadbar').style.width = (l / t * 100) + '%';
manager.onLoad = () => setTimeout(hideLoader, 300);
manager.onError = hideLoader;
const loader = new GLTFLoader(manager);
const mixers = [];
const SHOW = new THREE.Vector3(0, 1.15, -9);  // product showcase row
const PRODUCT_X = [-4.5, -1.5, 1.5, 4.5];
// each model is downloaded and parsed once, then cloned for every placement
function load(url, placements) {
  loader.load(url, (g) => {
    placements.forEach((place) => {
      const obj = placements.length > 1 ? g.scene.clone(true) : g.scene;
      const mixer = new THREE.AnimationMixer(obj);
      g.animations.forEach((clip) => mixer.clipAction(clip).play());
      mixers.push(mixer); place(obj); scene.add(obj);
    });
  }, undefined, hideLoader);
}
const reef = [
  (s) => { s.position.set(0.4, -0.2, 0); },
  (s) => { s.position.set(-3.2, -0.3, -2.5); s.scale.setScalar(.8); s.rotation.y = 1.4; },
  (s) => { s.position.set(3.6, -0.3, -3.5); s.scale.setScalar(.9); s.rotation.y = -2; },
];
if (!isMobile) reef.push(
  (s) => { s.position.set(-9, -0.3, -14); s.rotation.y = 0.6; },
  (s) => { s.position.set(9.5, -0.3, -14); s.scale.setScalar(1.1); });
load('assets/models/coral.glb', reef);
load('assets/models/fish.glb', [(s) => { s.position.set(0, 0, -1); }]);
load('assets/models/products.glb', [(s) => { s.position.copy(SHOW); }]);
gemLight.position.set(0, 5, -6); gemLight.target.position.copy(SHOW); gemLight.angle = 0.9; scene.add(gemLight.target);

// camera shots, one per section (sections pick theirs with data-shot)
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const productShot = (i, cardLeft) => {
  const x = PRODUCT_X[i];
  return { pos: V(x + (cardLeft ? 0.4 : -0.4), 1.8, -5.9), look: V(x + (cardLeft ? -1.0 : 1.0), 1.1, -9) };
};
const SHOTS = {
  hero:    isMobile ? { pos: V(0.3, 2.4, 10.5), look: V(0, 0.3, 0) } : { pos: V(0.3, 1.6, 6.2), look: V(0, 1.1, 0) },
  about:   { pos: V(-3.0, 1.0, 3.0), look: V(0.5, 1.0, -0.5) },
  process: { pos: V(2.8, 1.3, 2.6), look: V(-0.8, 1.1, -0.8) },
  p0: productShot(0, true), p1: productShot(1, false), p2: productShot(2, true), p3: productShot(3, false),
  adv:     { pos: V(-1.0, 2.6, -2.5), look: V(1.4, 1.0, -9) },
  contact: { pos: V(0, 5.5, 4.5), look: V(0, 0.5, -3) },
};
const sections = [...document.querySelectorAll('main .panel')];
const shots = sections.map(s => SHOTS[s.dataset.shot]);
let target = 0, progress = 0;
function onScroll() {
  const y = scrollY + innerHeight / 2;
  let i = 0;
  while (i < sections.length - 1 && sections[i + 1].offsetTop < y) i++;
  const s = sections[i], frac = Math.min(1, Math.max(0, (y - s.offsetTop - s.offsetHeight / 2) / s.offsetHeight));
  target = Math.min(shots.length - 1, i + (i < sections.length - 1 ? frac : 0));
}
addEventListener('scroll', onScroll, { passive: true });

// enquiry form opens the visitor's email app addressed to Hippo Corail
document.getElementById('enquiry').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const subject = `Coral enquiry from ${f.get('name')}${f.get('company') ? ' (' + f.get('company') + ')' : ''}`;
  location.href = `mailto:hippo.corail@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(f.get('msg'))}`;
});

// reveal cards
const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add('in')), { threshold: .25 });
document.querySelectorAll('.card').forEach(c => io.observe(c));

const mouse = new THREE.Vector2();
addEventListener('pointermove', e => mouse.set(e.clientX / innerWidth - .5, e.clientY / innerHeight - .5));

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize(); onScroll();

const clock = new THREE.Clock();
const p = new THREE.Vector3(), l = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  mixers.forEach(m => m.update(dt));
  progress += (target - progress) * Math.min(1, dt * 3);
  const i = Math.min(shots.length - 2, Math.floor(progress)), f = THREE.MathUtils.smoothstep(progress - i, 0, 1);
  p.lerpVectors(shots[i].pos, shots[i + 1].pos, f);
  l.lerpVectors(shots[i].look, shots[i + 1].look, f);
  p.x += mouse.x * 0.6; p.y -= mouse.y * 0.3 - Math.sin(t * .6) * .05;
  camera.position.copy(p); camera.lookAt(l);
  // background brightens as we rise toward the surface
  scene.background.copy(deep).lerp(new THREE.Color(0x0e4a63), Math.max(0, progress - (shots.length - 2)));
  scene.fog.color.copy(scene.background);
  const bp = bubbles.geometry.attributes.position;
  for (let k = 0; k < bp.count; k++) { let y = bp.getY(k) + dt * (0.6 + (k % 5) * .15); if (y > 9) y = -0.5; bp.setY(k, y); bp.setX(k, bp.getX(k) + Math.sin(t * 2 + k) * .002); }
  bp.needsUpdate = true;
  plankton.rotation.y = t * 0.01;
  rays.children.forEach((r, k) => r.material.opacity = 0.04 + Math.sin(t * .7 + k) * 0.015);
  rim.intensity = 16 + Math.sin(t * 1.3) * 4;
  renderer.render(scene, camera);
});
