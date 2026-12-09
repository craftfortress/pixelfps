// pixelfps demo: 50 real sumo cats, pixel size as the level-of-detail control.
// REAL mode draws the 3D scene into a small part of a texture, then the article's floor()
// shader stretches it over the screen. FAKE mode draws every pixel, then pixelates.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CliffFighterModel } from './vendor/supplied-models.js';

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

// 50 cats on four rings (5 + 10 + 15 + 20), all facing the centre.
const cats = [];
const RINGS = [[5, 1.5], [10, 3.0], [15, 4.5], [20, 6.0]];
let n = 0;
for (const [count, radius] of RINGS) {
  for (let i = 0; i < count; i++, n++) {
    const angle = (i / count) * Math.PI * 2 + radius;
    const accent = '#' + new THREE.Color().setHSL((n * .618034) % 1, .72, .56).getHexString();
    const cat = new CliffFighterModel('cat', 0, { bodyColor: '#fff6ec', accentColor: accent, cheekColor: accent, winColor: accent });
    cat.root.position.set(Math.sin(angle) * radius, 0, Math.cos(angle) * radius);
    cat.root.rotation.y = angle + Math.PI;
    world.add(cat.root);
    cats.push(cat);
  }
}
scene.updateMatrixWorld(true);
for (const cat of cats) cat.updateTail?.(1 / 60);

// ---------- the upscale pass (the article's pixelate + posterize shader) ----------
const FRAG = `precision highp float;
uniform sampler2D u_tex;    // the 3D scene
uniform vec2 u_resolution;  // canvas size in real pixels
uniform vec2 u_cells;       // number of big pixels on each axis
uniform vec2 u_texScale;    // part of the texture that holds the scene
uniform float u_levels;     // colour levels, 0 = off
out vec4 fragColor;

vec3 toSRGB(vec3 c) {
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main()
{
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    //Snap to the center of each cell
    vec2 pix = (floor(uv * u_cells) + 0.5) / u_cells;
    //Sample the top mip level
    vec3 col = textureLod(u_tex, pix * u_texScale, 0.0).rgb;
    col = toSRGB(clamp(col, 0.0, 1.0));

    //Posterize: the same trick applied to color
    if (u_levels >= 2.0) {
        float n = floor(u_levels) - 1.0;
        col = floor(col * n + 0.5) / n;
    }
    fragColor = vec4(col, 1.0);
}`;
const postMaterial = new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3,
  vertexShader: 'in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: FRAG,
  uniforms: {
    u_tex: { value: null }, u_resolution: { value: new THREE.Vector2() }, u_cells: { value: new THREE.Vector2() },
    u_texScale: { value: new THREE.Vector2(1, 1) }, u_levels: { value: 0 },
  },
  depthTest: false, depthWrite: false,
});
const triangle = new THREE.BufferGeometry();
triangle.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const postMesh = new THREE.Mesh(triangle, postMaterial);
postMesh.frustumCulled = false;
const postScene = new THREE.Scene();
postScene.add(postMesh);
const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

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
const hazeMesh = new THREE.Mesh(triangle, hazeMaterial);
hazeMesh.frustumCulled = false;
const hazeScene = new THREE.Scene();
hazeScene.add(hazeMesh);

// One full-size texture. The scene is drawn into its lower-left corner, so a change of
// pixel size costs nothing: no texture is created or resized.
const target = new THREE.WebGLRenderTarget(4, 4, {
  type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: true,
});
target.scissorTest = true;
postMaterial.uniforms.u_tex.value = target.texture;

// ---------- state ----------
const state = {
  pixel: 1, mode: 'real', auto: false, targetFps: 60, load: 0, levels: 0, spin: true,
  W: 4, H: 4, w: 4, h: 4, frameMs: 0, frameFast: 0, refreshMs: Infinity, fps: 0, calls: 0, triangles: 0, busy: false,
};
let spin = .6;

function resize() {
  const dpr = window.devicePixelRatio || 1;
  const W = Math.max(4, Math.floor(canvas.clientWidth * dpr)), H = Math.max(4, Math.floor(canvas.clientHeight * dpr));
  if (W === state.W && H === state.H) return;
  state.W = W; state.H = H;
  renderer.setSize(W, H, false);
  target.setSize(W, H);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
}

function drawFrame() {
  const { W, H } = state;
  const w = state.w = Math.max(1, Math.round(W / state.pixel));
  const h = state.h = Math.max(1, Math.round(H / state.pixel));
  // REAL: the scene covers w x h pixels. FAKE: the scene covers all W x H pixels.
  const sw = state.mode === 'real' ? w : W, sh = state.mode === 'real' ? h : H;
  target.viewport.set(0, 0, sw, sh);
  target.scissor.set(0, 0, sw, sh);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  state.calls = renderer.info.render.calls;
  state.triangles = renderer.info.render.triangles;
  if (state.load > 0) {
    const hu = hazeMaterial.uniforms;
    hu.u_view.value.set(sw, sh); hu.u_load.value = state.load; hu.u_time.value = performance.now() / 1000;
    renderer.autoClear = false;
    renderer.render(hazeScene, postCamera);
    renderer.autoClear = true;
  }
  const u = postMaterial.uniforms;
  u.u_resolution.value.set(W, H);
  u.u_cells.value.set(w, h);
  u.u_texScale.value.set(sw / W, sh / H);
  u.u_levels.value = state.levels;
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCamera);
}

// ---------- auto mode: hold a frame rate by changing pixel size ----------
// The only signal is the time between frames, which every browser gives. The browser hands
// out a new frame only when the GPU has kept up, so this time is the real frame time.
// Too slow: grow the pixels. On target: shrink them slowly until the frame rate starts to dip.
const CREEP_FAST = .12, CREEP_SLOW = .01;
let autoSkip = 0, creepHold = 0, creepRate = CREEP_FAST, slowFrames = 0;
function autoStep(interval, dt) {
  // A target above the screen's refresh rate cannot be shown, so the refresh rate is the limit.
  const wantedMs = Math.max(1000 / state.targetFps, Number.isFinite(state.refreshMs) ? state.refreshMs : 0);
  if (autoSkip > 0) { if (--autoSkip === 0) state.frameFast = interval; return; }
  const ratio = state.frameFast / wantedMs;
  // One long frame is a hitch; two in a row is a real slowdown.
  slowFrames = ratio > 1.5 ? slowFrames + 1 : 0;
  if (slowFrames === 1) return;
  if (ratio > 1.5) {
    // Far too slow. Shading cost follows pixel count, and pixel count follows 1 / size squared.
    const wanted = THREE.MathUtils.clamp(state.pixel * Math.sqrt(ratio), 1, MAX_PIXEL);
    setPixel(state.pixel + (wanted - state.pixel) * .8);
    // Frames already in flight still carry the old size: wait for them to clear.
    autoSkip = 6; creepHold = 1; creepRate = CREEP_FAST;
  } else if (ratio > 1.06) {
    // A small dip: step up a little, and shrink more slowly from now on.
    setPixel(Math.min(MAX_PIXEL, state.pixel * Math.max(1.02, 1 + (Math.sqrt(ratio) - 1) * .5)));
    autoSkip = 3; creepHold = 3; creepRate = Math.max(CREEP_SLOW, creepRate * .4);
  } else if ((creepHold -= dt) <= 0 && state.pixel > 1) {
    setPixel(Math.max(1, state.pixel * (1 - creepRate * dt)));
  }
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
  drawFrame();
  // The first frames compile shaders; they stay out of the averages.
  // A gap of over a second means the tab was paused; that frame is left out too.
  if (++warm > WARM_FRAMES && interval < 1000) {
    state.frameMs = state.frameMs ? state.frameMs + (interval - state.frameMs) * .1 : interval;
    state.frameFast = state.frameFast ? state.frameFast + (interval - state.frameFast) * .3 : interval;
    if (state.auto && !state.busy) autoStep(interval, dt);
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
  const { W, H, w, h } = state;
  const shaded = state.mode === 'real' ? w * h : W * H;
  const share = shaded / (W * H) * 100;
  $('fps').textContent = fmt(state.fps, state.fps < 10 ? 1 : 0);
  $('cost').textContent = state.frameMs ? fmt(state.frameMs, state.frameMs < 100 ? 1 : 0) : '...';
  $('free').textContent = fmt(share, share < 10 ? 1 : 0) + '%';
  // Snap the measured refresh rate to the nearest standard one when it is within 8%.
  const rawHz = Number.isFinite(state.refreshMs) ? 1000 / state.refreshMs : 0;
  const near = [24, 30, 48, 50, 60, 75, 90, 100, 120, 144, 165, 240].reduce((best, rate) => Math.abs(rate - rawHz) < Math.abs(best - rawHz) ? rate : best);
  const hz = Math.abs(near - rawHz) / near < .08 ? near : Math.round(rawHz);
  $('cap').textContent = hz >= 24 ? `FPS stops at ${hz}: the browser draws one frame per screen refresh, and this screen refreshes ${hz} times a second.` : '';
  $('pixelOut').textContent = fmt(state.pixel, 1) + ' px';
  $('res').textContent = `${state.mode === 'real' ? w : W} x ${state.mode === 'real' ? h : H}`;
  $('share').textContent = `${fmt(shaded / 1e6, 2)} MP shaded of the ${W} x ${H} screen`;
  $('geo').textContent = `${fmt(state.calls)} draw calls, ${fmt(state.triangles)} triangles: the same at every pixel size`;
  $('loadOut').textContent = fmt(state.load);
  $('levelsOut').textContent = state.levels >= 2 ? state.levels : 'off';
  const auto = $('auto');
  auto.classList.toggle('on', state.auto);
  auto.textContent = state.auto ? `AUTO ON: holding ${state.targetFps} FPS` : 'AUTO pixel size';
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
function setPixel(value) { state.pixel = value; $('pixel').value = value; }
function setAuto(on) { state.auto = on; autoSkip = 0; creepHold = 0; creepRate = CREEP_FAST; }

// ---------- calibrate: raise complexity until full sharpness runs at about 5 FPS ----------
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
  setAuto(false); state.mode = 'real';
  document.querySelector('input[name=mode][value=real]').checked = true;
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
  setBusy(false, `Complexity ${fmt(state.load)}: about ${fmt(1000 / ms, 1)} FPS at full sharpness on this machine. Press AUTO, or drag the slider.`);
  return { load: state.load, ms };
}

// ---------- measure: every pixel size, live, REAL and FAKE ----------
const SWEEP = [['real', 1], ['real', 1.5], ['real', 2], ['real', 3], ['real', 4], ['real', 6], ['real', 8], ['real', 12], ['real', 16], ['fake', 4], ['fake', 16]];
async function sweep() {
  if (state.busy) return;
  const keep = { pixel: state.pixel, mode: state.mode, auto: state.auto };
  setAuto(false); setBusy(true);
  const rows = [];
  for (const [mode, size] of SWEEP) {
    state.mode = mode; setPixel(size);
    $('status').textContent = `Measuring ${mode.toUpperCase()} at ${size} px ...`;
    const ms = await sample(1000, 5, 4);
    rows.push({ mode, size, ms, fps: 1000 / ms, share: mode === 'real' ? 100 / (size * size) : 100 });
  }
  state.mode = keep.mode; setPixel(keep.pixel); setAuto(keep.auto);
  setBusy(false, '');
  $('sweepOut').innerHTML = '<table><tr><th>Mode</th><th>Pixel</th><th>Shaded</th><th>ms</th><th>FPS</th></tr>' + rows.map(r =>
    `<tr class="${r.mode}"><td>${r.mode.toUpperCase()}</td><td>${r.size}</td><td>${fmt(r.share, r.share < 10 ? 1 : 0)}%</td><td>${fmt(r.ms, 1)}</td><td>${fmt(r.fps, r.fps < 10 ? 1 : 0)}</td></tr>`).join('') + '</table>';
  window.__sweep = rows;
  return rows;
}

// ---------- controls ----------
$('pixel').addEventListener('input', e => { state.pixel = +e.target.value; setAuto(false); });
$('auto').addEventListener('click', () => setAuto(!state.auto));
$('targetFps').addEventListener('change', e => { state.targetFps = +e.target.value; creepRate = CREEP_FAST; });
$('load').addEventListener('input', e => { state.load = +e.target.value; creepRate = CREEP_FAST; });
$('levels').addEventListener('input', e => { const v = +e.target.value; state.levels = v < 2 ? 0 : v; });
$('spin').addEventListener('change', e => { state.spin = e.target.checked; });
for (const radio of document.querySelectorAll('input[name=mode]')) radio.addEventListener('change', e => { state.mode = e.target.value; });
$('calibrate').addEventListener('click', calibrate);
$('sweep').addEventListener('click', sweep);
$('code').textContent = FRAG;
window.__demo = { state, sweep, calibrate, sample, setLoad };

requestAnimationFrame(frame);
// On load, match the scene to this machine once the shaders are warm.
setTimeout(calibrate, 1200);
