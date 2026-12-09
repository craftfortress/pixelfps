// Simulation test for auto mode. No GPU and no browser: a cost model stands in for the scene.
//   frame time = max(refresh interval, CPU time, fixed GPU time + k / pixel squared)
// Frames in flight lag two frames behind the pixel size, as in a real browser.
import assert from 'node:assert/strict';
import { PixelFps } from '../src/pixelfps.js';

const fakeRenderer = {};
function run({ seconds, targetFps, refresh = 1000 / 60, cpu = 0, fixed = 3, k, jitter = .03, events = {}, auto = true }) {
  const lod = new PixelFps(fakeRenderer, { targetFps, auto });
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let now = 1000, frame = 0;
  const lag = [lod.pixel, lod.pixel];
  const cost = { k };
  let total = 0, count = 0, maxPixel = 1;
  while (now < 1000 + seconds * 1000) {
    events[frame]?.(cost);
    const pixel = lag.shift();
    let ms = Math.max(refresh, cpu, fixed + cost.k / (pixel * pixel)) * (1 + (random() - .5) * 2 * jitter);
    if (cost.hitch) { ms = cost.hitch; cost.hitch = 0; }
    now += ms; frame++;
    lod._tick(now);
    lag.push(lod.pixel);
    maxPixel = Math.max(maxPixel, lod.pixel);
    // Average over the last two seconds.
    if (now > 1000 + (seconds - 2) * 1000) { total += ms; count++; }
  }
  return { pixel: lod.pixel, fps: 1000 / (total / count), floorMs: lod.floorMs, maxPixel };
}
const show = (name, r) => console.log(`${name}: ${r.pixel.toFixed(2)} px, ${r.fps.toFixed(1)} FPS, floor ${r.floorMs.toFixed(1)} ms, peak ${r.maxPixel.toFixed(2)} px`);

// (a) A heavy scene at about 4 FPS when sharp, target 60 on a 60 Hz screen.
let r = run({ seconds: 15, targetFps: 60, k: 230 });
show('a heavy scene, target 60', r);
assert.ok(r.fps > 55, 'reaches about 60 FPS');
assert.ok(r.pixel > 3.5 && r.pixel < 5.5, 'settles near the smallest pixel size that holds 60');

// (b) The same scene with a 120 FPS target on a 60 Hz screen: the refresh rate is the limit.
r = run({ seconds: 25, targetFps: 120, k: 230 });
show('b target 120 on a 60 Hz screen', r);
assert.ok(r.floorMs > 15 && r.floorMs < 19, 'learns the 60 Hz floor');
assert.ok(r.fps > 55 && r.pixel < 5.5, 'comes back to the 60 FPS pixel size');

// (c) A CPU-bound scene at 25 FPS: pixel size cannot help, so the pixels end small.
r = run({ seconds: 120, targetFps: 60, cpu: 40, k: 5, jitter: .07 });
show('c CPU-bound at 25 FPS', r);
assert.ok(r.pixel < 1.3 && r.maxPixel < 2.6, 'returns to small pixels and stays there');

// (d) A heavy scene that turns light after 10 seconds: the pixels shrink back to 1.
r = run({ seconds: 60, targetFps: 60, k: 230, events: { 600: cost => { cost.k = 5; } } });
show('d scene turns light', r);
assert.ok(r.pixel < 1.1 && r.fps > 55, 'full sharpness at 60 FPS');

// (e) A light scene with one 80 ms hitch: the pixels barely move.
r = run({ seconds: 8, targetFps: 60, k: 5, events: { 200: cost => { cost.hitch = 80; } } });
show('e one long frame', r);
assert.ok(r.maxPixel < 1.1, 'a single hitch does not blow up the pixels');

// (f) A slow device that reaches only 30 FPS even at the largest pixels.
r = run({ seconds: 30, targetFps: 60, fixed: 33, k: 400 });
show('f device too slow for the target', r);
assert.ok(r.fps > 24, 'holds the best rate the device can reach');

// (g) Auto off: the pixel size stays where it was set.
r = run({ seconds: 5, targetFps: 60, k: 230, auto: false });
show('g auto off', r);
assert.equal(r.pixel, 1);

console.log('all auto mode simulations passed');
