import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

document.getElementById('yr').textContent = new Date().getFullYear();
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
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
const plankton = points(900, 0.03, 0xbfefff, 24); scene.add(plankton);
const bubbles = points(120, 0.07, 0xffffff, 6); scene.add(bubbles);

// Blender assets
const manager = new THREE.LoadingManager();
manager.onProgress = (_, l, t) => document.getElementById('loadbar').style.width = (l / t * 100) + '%';
manager.onLoad = () => setTimeout(() => document.getElementById('loader').classList.add('done'), 300);
const loader = new GLTFLoader(manager);
const mixers = [];
const GEM_POS = new THREE.Vector3(0, 1.2, -9);
let gems;
function load(url, cb) {
  loader.load(url, (g) => {
    const mixer = new THREE.AnimationMixer(g.scene);
    g.animations.forEach((clip) => mixer.clipAction(clip).play());
    mixers.push(mixer); cb(g.scene); scene.add(g.scene);
  });
}
load('assets/models/coral.glb', (s) => { s.position.set(0.4, -0.2, 0); });
load('assets/models/coral.glb', (s) => { s.position.set(-3.2, -0.3, -2.5); s.scale.setScalar(.8); s.rotation.y = 1.4; });
load('assets/models/coral.glb', (s) => { s.position.set(3.6, -0.3, -3.5); s.scale.setScalar(.9); s.rotation.y = -2; });
load('assets/models/fish.glb', (s) => { s.position.set(0, 0, -1); });
load('assets/models/gems.glb', (s) => { gems = s; s.position.copy(GEM_POS); s.scale.setScalar(.9); });
gemLight.position.set(0, 5, -6); gemLight.target.position.copy(GEM_POS); scene.add(gemLight.target);

// scroll-driven camera path, one keyframe per section
const shots = [
  { pos: [0.3, 1.6, 6.2], look: [0, 1.1, 0] },   // hero
  { pos: [-3.0, 1.0, 3.0], look: [0.5, 1.0, -0.5] }, // origin: close to the reef
  { pos: [0.4, 1.8, -3.2], look: [-1.9, 1.1, -9] }, // collection: gem showcase
  { pos: [-0.6, 2.4, -3.6], look: [1.9, 1.0, -9] },  // craft
  { pos: [0, 5.5, 4.5], look: [0, 0.5, -3] },     // contact: rising to the surface
].map(s => ({ pos: new THREE.Vector3(...s.pos), look: new THREE.Vector3(...s.look) }));
const sections = [...document.querySelectorAll('main .panel')];
let target = 0, progress = 0;
function onScroll() {
  const y = scrollY + innerHeight / 2;
  let i = 0;
  while (i < sections.length - 1 && sections[i + 1].offsetTop < y) i++;
  const s = sections[i], frac = Math.min(1, Math.max(0, (y - s.offsetTop - s.offsetHeight / 2) / s.offsetHeight));
  target = Math.min(shots.length - 1, i + (i < sections.length - 1 ? frac : 0));
}
addEventListener('scroll', onScroll, { passive: true });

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
  scene.background.copy(deep).lerp(new THREE.Color(0x0e4a63), Math.max(0, progress - 3));
  scene.fog.color.copy(scene.background);
  const bp = bubbles.geometry.attributes.position;
  for (let k = 0; k < bp.count; k++) { let y = bp.getY(k) + dt * (0.6 + (k % 5) * .15); if (y > 9) y = -0.5; bp.setY(k, y); bp.setX(k, bp.getX(k) + Math.sin(t * 2 + k) * .002); }
  bp.needsUpdate = true;
  plankton.rotation.y = t * 0.01;
  rays.children.forEach((r, k) => r.material.opacity = 0.04 + Math.sin(t * .7 + k) * 0.015);
  rim.intensity = 16 + Math.sin(t * 1.3) * 4;
  renderer.render(scene, camera);
});
