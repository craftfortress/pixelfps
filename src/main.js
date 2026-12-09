// pixelfps demo: sumo cats on a platter, with pixel size as the level-of-detail control.
// All the level-of-detail work is in pixelfps.js. This file is the scene, the page controls,
// the calibration step and the measure table.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CliffFighterModel } from './vendor/supplied-models.js';
import { PixelFps, fragmentShader } from './pixelfps.js';

const MAX_PIXEL = 16;
const POINT_LIGHTS = 8;
const LOAD_MAX = 60000;
// Calibration aims for this frame time at full sharpness: 200 ms is 5 FPS.
const CALIBRATE_MS = 200;
const $ = id => document.getElementById(id);

// ---------- renderer ----------
const canvas = $('view');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
} catch (error) {
  $('status').textContent = 'This demo needs WebGL2, and this browser or device does not provide it.';
  throw error;
}
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.NoToneMapping;

// The library. The page suspends auto mode while it measures.
const lod = new PixelFps(renderer, { maxPixel: MAX_PIXEL, targetFps: 60 });

// ---------- scene ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color('#9fd3f2');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
camera.position.set(0, 8.5, 17);
camera.lookAt(0, .4, 0);
const sun = new THREE.DirectionalLight('#fff4dd', 1.6);
sun.position.set(6, 12, 4);
scene.add(sun, new THREE.HemisphereLight('#cfeaff', '#6aa35c', 0.5));
for (let i = 0; i < POINT_LIGHTS; i++) {
  const a = (i / POINT_LIGHTS) * Math.PI * 2;
  const light = new THREE.PointLight(new THREE.Color().setHSL(i / POINT_LIGHTS, .6, .6), 60 / POINT_LIGHTS, 0, 2);
  light.position.set(Math.sin(a) * 9, 4.5 + (i % 3), Math.cos(a) * 9);
  scene.add(light);
}

// Everything that spins sits in one group. The camera and the lights stay still, so the
// light data sent to the GPU is the same every frame.
const world = new THREE.Group();
scene.add(world);

// The platter: grass top, clay rim, soil underside.
const toy = (color, roughness = .8) => new THREE.MeshPhysicalMaterial({ color, roughness, sheen: .45, sheenRoughness: .65, sheenColor: '#ffffff' });
const PLATTER = 7.4;
const top = new THREE.Mesh(new THREE.CylinderGeometry(PLATTER, PLATTER, .5, 96), toy('#6fc45a'));
top.position.y = -.25;
const rim = new THREE.Mesh(new THREE.TorusGeometry(PLATTER - .55, .09, 10, 96), toy('#f4ead6', .6));
rim.rotation.x = Math.PI / 2; rim.position.y = .01;
const soil = new THREE.Mesh(new THREE.CylinderGeometry(PLATTER * .98, PLATTER * .45, 2.6, 96), toy('#b9814f'));
soil.position.y = -1.8;
world.add(top, rim, soil);

// ---------- complexity: extra work on every pixel ----------
// A screen pass of drifting mist, drawn over the scene at the same reduced size. Its loop of
// 3D noise stands in for costly per-pixel effects (ambient occlusion, fog, ray marching).
// The cost is the loop count times the number of pixels drawn, with no extra CPU work.
const HAZE = `precision highp float;
uniform vec2 u_view;   // size of the drawn region in pixels
uniform float u_load;  // loop count
uniform float u_time;
out vec4 fragColor;
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
void main() {
  vec2 uv = gl_FragCoord.xy / u_view;
  vec3 q = vec3(uv * vec2(u_view.x / u_view.y, 1.0) * 2.5, u_time * .08);
  float first = noise(q), mist = 0.0;
  int steps = int(u_load);
  for (int i = 0; i < steps; i++) { mist += noise(q); q = q.yzx + vec3(1.7, 9.2, 3.1); }
  mist = steps > 0 ? mist / float(steps) : .5;
  fragColor = vec4(vec3(1.0), clamp(.6 * first + .4 * mist - .42, 0.0, 1.0) * .45);
}`;
const hazeMaterial = new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3,
  vertexShader: 'in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: HAZE,
  uniforms: { u_view: { value: new THREE.Vector2(1, 1) }, u_load: { value: 0 }, u_time: { value: 0 } },
  transparent: true, depthTest: false, depthWrite: false,
});
const triangle = new THREE.BufferGeometry();
triangle.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const hazeMesh = new THREE.Mesh(triangle, hazeMaterial);
hazeMesh.frustumCulled = false;
const hazeScene = new THREE.Scene();
hazeScene.add(hazeMesh);
const hazeCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

// ---------- state ----------
// Pixel size, auto mode, target FPS and colour levels live on the library object (lod).
const state = {
  auto: true, cats: 0, load: 0, spin: true,
  W: 4, H: 4, frameMs: 0, refreshMs: Infinity, fps: 0, calls: 0, triangles: 0, busy: false,
};
let spin = .6;

// Cats stand on rings, all facing the centre. Ring k holds 5 x k cats: four rings hold 50.
// Past four rings the whole herd shrinks so that it still fits on the platter.
const CATS_DEFAULT = 50, CATS_MAX = 200, RING_GAP = 1.5;
const herd = new THREE.Group();
world.add(herd);
const cats = [];
function setCats(count) {
  count = Math.round(THREE.MathUtils.clamp(count, 1, CATS_MAX));
  const made = cats.length;
  while (cats.length < count) {
    const n = cats.length;
    // Ring number and place on the ring for cat n.
    let ring = 1, first = 0;
    while (n >= first + ring * 5) { first += ring * 5; ring++; }
    const radius = ring * RING_GAP, angle = ((n - first) / (ring * 5)) * Math.PI * 2 + radius;
    const accent = '#' + new THREE.Color().setHSL((n * .618034) % 1, .72, .56).getHexString();
    const cat = new CliffFighterModel('cat', 0, { bodyColor: '#fff6ec', accentColor: accent, cheekColor: accent, winColor: accent });
    cat.root.position.set(Math.sin(angle) * radius, 0, Math.cos(angle) * radius);
    cat.root.rotation.y = angle + Math.PI;
    herd.add(cat.root);
    cats.push(cat);
  }
  cats.forEach((cat, n) => { cat.root.visible = n < count; });
  let rings = 1;
  for (let total = 5; total < count; total += rings * 5) rings++;
  herd.scale.setScalar(Math.min(1, 4 / rings));
  scene.updateMatrixWorld(true);
  for (let n = made; n < cats.length; n++) cats[n].updateTail?.(1 / 60);
  state.cats = count;
}
setCats(CATS_DEFAULT);

function resize() {
  const dpr = window.devicePixelRatio || 1;
  const W = Math.max(4, Math.floor(canvas.clientWidth * dpr)), H = Math.max(4, Math.floor(canvas.clientHeight * dpr));
  if (W === state.W && H === state.H) return;
  state.W = W; state.H = H;
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
}

/** Runs after the scene is drawn, at the reduced size: reads the draw counts and adds the mist. */
function overlay(_renderer, width, height) {
  state.calls = renderer.info.render.calls;
  state.triangles = renderer.info.render.triangles;
  if (state.load <= 0) return;
  const u = hazeMaterial.uniforms;
  u.u_view.value.set(width, height); u.u_load.value = state.load; u.u_time.value = performance.now() / 1000;
  renderer.autoClear = false;
  renderer.render(hazeScene, hazeCamera);
  renderer.autoClear = true;
}

// ---------- loop ----------
let last = performance.now(), frames = 0, fpsSince = last, hudSince = 0, warm = 0;
const WARM_FRAMES = 6;
let sampler = null;
function frame(now) {
  requestAnimationFrame(frame);
  resize();
  const interval = now - last;
  const dt = Math.min(.1, interval / 1000); last = now;
  if (state.spin) spin += dt * .12;
  world.rotation.y = spin;
  lod.auto = state.auto && !state.busy;
  lod.render(scene, camera, overlay);
  if (lod.auto) $('pixel').value = lod.pixel;
  // The first frames compile shaders, and a gap of over a second means the tab was paused.
  if (++warm > WARM_FRAMES && interval < 1000) {
    state.frameMs = state.frameMs ? state.frameMs + (interval - state.frameMs) * .1 : interval;
    sampler?.(interval);
  }
  frames++;
  if (now - fpsSince >= 500) { state.fps = frames * 1000 / (now - fpsSince); frames = 0; fpsSince = now; }
  if (now - hudSince >= 120) { hudSince = now; hud(); }
}

/** Runs the live loop for a while and returns the mean time between frames in ms. */
function sample(duration = 700, minFrames = 4, skip = 3) {
  return new Promise(resolve => {
    let seen = 0, total = 0, count = 0;
    sampler = interval => {
      if (++seen <= skip) return;
      total += interval; count++;
      if (total >= duration && count >= minFrames) { sampler = null; resolve(total / count); }
    };
  });
}

const fmt = (v, d = 0) => v.toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: d });
function hud() {
  const { W, H } = state;
  const shaded = lod.width * lod.height;
  const share = shaded / (W * H) * 100;
  $('fps').textContent = fmt(state.fps, state.fps < 10 ? 1 : 0);
  $('cost').textContent = state.frameMs ? fmt(state.frameMs, state.frameMs < 100 ? 1 : 0) : '...';
  $('free').textContent = fmt(share, share < 10 ? 1 : 0) + '%';
  // Snap the measured refresh rate to the nearest standard one when it is within 8%.
  const rawHz = Number.isFinite(state.refreshMs) ? 1000 / state.refreshMs : 0;
  const near = [24, 30, 48, 50, 60, 75, 90, 100, 120, 144, 165, 240].reduce((best, rate) => Math.abs(rate - rawHz) < Math.abs(best - rawHz) ? rate : best);
  const hz = Math.abs(near - rawHz) / near < .08 ? near : Math.round(rawHz);
  $('cap').textContent = hz >= 24 ? `FPS stops at ${hz}: the browser draws one frame per screen refresh, and this screen refreshes ${hz} times a second.` : '';
  $('pixelOut').textContent = fmt(lod.pixel, 1) + ' px';
  $('res').textContent = `${lod.width} x ${lod.height}`;
  $('share').textContent = `${fmt(shaded / 1e6, 2)} MP shaded of the ${W} x ${H} screen`;
  $('geo').textContent = `${fmt(state.calls)} draw calls, ${fmt(state.triangles)} triangles: the same at every pixel size`;
  $('loadOut').textContent = fmt(state.load);
  $('catsOut').textContent = state.cats;
  $('levelsOut').textContent = lod.levels >= 2 ? lod.levels : 'off';
  const auto = $('auto');
  auto.classList.toggle('on', state.auto);
  auto.textContent = state.auto ? `AUTO ON: holding ${lod.targetFps} FPS` : 'AUTO pixel size';
}

function setBusy(on, text) {
  state.busy = on;
  for (const control of document.querySelectorAll('aside input, aside select, aside button')) control.disabled = on;
  if (text !== undefined) $('status').textContent = text;
}
function setLoad(value) {
  state.load = Math.round(THREE.MathUtils.clamp(value, 0, LOAD_MAX));
  const slider = $('load');
  if (state.load > +slider.max) slider.max = state.load;
  slider.value = state.load;
}
function setPixel(value) { lod.pixel = value; $('pixel').value = value; }
function setAuto(on) { state.auto = on; }

// ---------- calibrate: set complexity so that full sharpness runs at about 5 FPS ----------
// Each step scales complexity by target time / measured time. Frame time grows more slowly
// than complexity (part of it is fixed), so a step up lands at or below the target.
async function waitVisible() {
  while (document.hidden) await new Promise(resolve => document.addEventListener('visibilitychange', resolve, { once: true }));
}
/** The cheapest frame the page can draw: its frame time is the screen's refresh interval. */
async function probeRefresh() {
  const keep = state.load;
  setLoad(0); setPixel(MAX_PIXEL);
  state.refreshMs = await sample(400, 20, 10);
  setLoad(keep);
}
async function calibrate() {
  if (state.busy) return;
  setBusy(true, 'Setting complexity for this machine ...');
  // A hidden tab draws no frames, so the measurement waits until the tab is in view.
  await waitVisible();
  if (!Number.isFinite(state.refreshMs)) await probeRefresh();
  setPixel(1);
  let complexity = Math.max(8, state.load), ms = 0;
  for (let step = 0; step < 12; step++) {
    setLoad(complexity);
    ms = await sample(600, 5, 5);
    $('status').textContent = `Setting complexity: ${fmt(state.load)} gives ${fmt(1000 / ms, 1)} FPS at full sharpness ...`;
    if (ms >= CALIBRATE_MS * .9 && ms <= CALIBRATE_MS * 1.25) break;
    if (ms < CALIBRATE_MS && complexity >= LOAD_MAX) break;
    complexity = THREE.MathUtils.clamp(Math.ceil(complexity * CALIBRATE_MS * 1.05 / ms), 1, LOAD_MAX);
  }
  lod.reset();
  const next = state.auto ? 'AUTO now grows the pixels to hold the target. Press AUTO to switch it off, then drag the slider.' : 'Press AUTO, or drag the slider.';
  setBusy(false, `Complexity ${fmt(state.load)}: about ${fmt(1000 / ms, 1)} FPS at full sharpness on this machine. ${next}`);
  return { load: state.load, ms };
}

// ---------- measure: every pixel size, live ----------
const SWEEP = [1, 1.5, 2, 3, 4, 6, 8, 12, 16];
async function sweep() {
  if (state.busy) return;
  const keep = { pixel: lod.pixel, auto: state.auto };
  setAuto(false); setBusy(true);
  const rows = [];
  for (const size of SWEEP) {
    setPixel(size);
    $('status').textContent = `Measuring ${size} px ...`;
    const ms = await sample(1000, 5, 4);
    rows.push({ size, ms, fps: 1000 / ms, share: 100 / (size * size) });
  }
  setPixel(keep.pixel); setAuto(keep.auto);
  lod.reset();
  setBusy(false, '');
  $('sweepOut').innerHTML = '<table><tr><th>Pixel size</th><th>Shaded</th><th>ms</th><th>FPS</th></tr>' + rows.map(r =>
    `<tr><td>${r.size} px</td><td>${fmt(r.share, r.share < 10 ? 1 : 0)}%</td><td>${fmt(r.ms, 1)}</td><td>${fmt(r.fps, r.fps < 10 ? 1 : 0)}</td></tr>`).join('') + '</table>';
  window.__sweep = rows;
  return rows;
}

// ---------- controls ----------
$('pixel').addEventListener('input', e => { lod.pixel = +e.target.value; setAuto(false); });
$('auto').addEventListener('click', () => setAuto(!state.auto));
$('targetFps').addEventListener('change', e => { lod.targetFps = +e.target.value; });
$('load').addEventListener('input', e => { state.load = +e.target.value; });
$('cats').addEventListener('input', e => setCats(+e.target.value));
$('levels').addEventListener('input', e => { const v = +e.target.value; lod.levels = v < 2 ? 0 : v; });
$('spin').addEventListener('change', e => { state.spin = e.target.checked; });
$('calibrate').addEventListener('click', calibrate);
$('sweep').addEventListener('click', sweep);
$('code').textContent = fragmentShader;
window.__demo = { state, lod, sweep, calibrate, sample, setLoad, setCats };

requestAnimationFrame(frame);
// On load, match the scene to this machine once the shaders are warm.
// Add ?nocalibrate to the address to skip this step and start with a light scene.
if (!new URLSearchParams(location.search).has('nocalibrate')) setTimeout(calibrate, 1200);
