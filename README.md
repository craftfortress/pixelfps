# pixelfps

pixelfps is a new minimalist npm library for three.js. It attaches in two lines and handles level of detail automatically for each client.

It uses pixel size as the detail dial. When a device struggles, the scene is drawn with bigger pixels and the frame rate rises. When frames are back on target, the pixels slowly shrink and the picture sharpens.

The technique is dynamic resolution scaling. The look is retro.

<p align="center">
  <img src="docs/demo.gif" alt="The demo goes from 4 FPS to 60 FPS when AUTO is pressed" width="640">
</p>

<p align="center">
  <b>Live demo:</b> <a href="https://craftfortress.github.io/pixelfps/">craftfortress.github.io/pixelfps</a> · <b>npm:</b> <a href="https://www.npmjs.com/package/pixelfps"><code>npm install pixelfps</code></a> · <a href="docs/demo.mp4">same clip as a 60 FPS MP4</a>
</p>

## Install

pixelfps is on npm: [npmjs.com/package/pixelfps](https://www.npmjs.com/package/pixelfps).

```sh
npm install pixelfps three
```

Or copy [`src/pixelfps.js`](src/pixelfps.js) into your project. It is one file, 4.4 KB minified, and its only import is `three`.

## Use

```js
import { PixelFps } from 'pixelfps';

const pixelfps = new PixelFps(renderer, { targetFps: 60 });

function frame() {
  requestAnimationFrame(frame);
  pixelfps.render(scene, camera);   // in place of renderer.render(scene, camera)
}
frame();
```

That is the whole integration. Each client now finds its own pixel size.

| Option or property | Default | Meaning |
|---|---|---|
| `targetFps` | `60` | The frame rate auto mode holds |
| `auto` | `true` | `true`: pixel size follows the frame rate. `false`: pixel size stays where you set it |
| `pixel` | `1` | Pixel size in device pixels. Auto mode writes it. Set it yourself for a fixed retro look |
| `maxPixel` | `16` | The largest pixel size auto mode may use |
| `levels` | `0` | Colour levels for posterize. `0` is off |
| `floorMs` | `0` | The shortest frame time auto mode has found it can reach, in ms. `0` is unknown |
| `frameMs` | read only | Smoothed time between frames |
| `width`, `height` | read only | The size the scene was last drawn at |

| Method | Meaning |
|---|---|
| `render(scene, camera, overlay?)` | Draws one frame. `overlay(renderer, width, height)` runs after the scene, at the reduced size, for extra passes |
| `reset()` | Forgets all timing. Useful after a big change of scene |
| `dispose()` | Frees the render target and the shader |

A graphics menu can map straight onto it: "Auto" is `auto = true`, and a fixed quality step is `auto = false` with a chosen `pixel`.

Notes:

- Call `render()` once per animation frame, from `requestAnimationFrame` or `setAnimationLoop`. Auto mode reads the time between calls.
- It draws to the canvas at full size. Split viewports, post-processing chains and WebXR are outside this version.
- The scene is drawn through a render target, so the canvas `antialias` flag has no effect on it.
- The stretch pass applies the renderer's tone mapping and output colour space.
- TypeScript types are included. The package also exports `fragmentShader`, the stretch shader source.
- Tested with three.js r170 in Chrome on one Mac.

## How it works

1. **Draw small.** The scene goes into the lower-left corner of one full-size render target, at `screen size / pixel size`. A viewport and a scissor rectangle set the region, so a change of pixel size allocates nothing.
2. **Stretch.** One full-screen pass stretches that corner over the canvas. It floors the coordinates into cells and samples the centre of each cell:

   ```glsl
   vec2 uv = gl_FragCoord.xy / u_resolution.xy;
   //Snap to the center of each cell
   vec2 pix = (floor(uv * u_cells) + 0.5) / u_cells;
   //Sample the top mip level
   gl_FragColor = vec4(textureLod(u_tex, pix * u_texScale, 0.0).rgb, 1.0);
   ```

3. **Steer.** Auto mode reads the time between frames, which every browser gives. When frames are too slow, pixel size moves most of the way to the current size times the square root of the overshoot, because cost follows pixel count and pixel count follows 1 / size squared. When frames are on target, pixel size shrinks slowly until the frame rate starts to dip.
4. **Know when to stop.** When bigger pixels bring no faster frames, the limit is the screen refresh rate or the CPU. Auto mode records that frame time as a floor, holds that floor in place of the target, and lets the pixels shrink back. Frames well under the floor clear it.

## The demo

50 sumo cats stand on a platter. The page makes the scene heavy enough to run at about 5 FPS at full sharpness on your machine. **AUTO** is on from the start, so the pixels grow until the scene holds 60 FPS. Press AUTO to switch it off, then drag the slider to 1 px to see the sharp, slow picture.

| Control | What it does |
|---|---|
| AUTO pixel size | Holds the target FPS by changing pixel size. On by default |
| target FPS | The rate AUTO holds: 30, 60, 90 or 120 |
| Pixel size slider | Manual pixel size, 1 to 16 px |
| AUTO: set for this machine | Sets complexity so that full sharpness runs at about 5 FPS. Runs once on load |
| Number of cats | 1 to 200, 50 by default. More cats add draw calls and triangles |
| Extra work per pixel | Complexity: the loop count of a mist pass that runs on every pixel |
| Colour levels | Posterize, the same floor trick applied to colour |
| Spin the platter | Turns the rotation on or off |
| Measure all pixel sizes | Measures the frame rate at each pixel size on your machine |

## Measured

Apple M4, Chrome, 1734 x 983 canvas, 60 Hz screen, complexity 2,089.

| Pixel size | Pixels shaded | FPS |
|---|---|---|
| 1 px | 100% | 4.3 |
| 1.5 px | 44% | 8.2 |
| 2 px | 25% | 15.0 |
| 3 px | 11% | 31.5 |
| 4 px | 6% | 54.0 |
| 6 px | 3% | 60 (screen limit) |
| 16 px | 0.4% | 60 (screen limit) |

Each row is a single one-second run, so expect a few FPS of noise.

Auto mode took the scene from 4.3 FPS to 60 FPS in about two seconds and settled near 4.2 px. With a 30 FPS target it settled at 3.0 px and 34 FPS.

In a second run (1280 x 577 canvas), a 120 FPS target on the same 60 Hz screen grew the pixels at first. Auto mode then saw that frames got no faster, recorded a 16.9 ms floor, and came back to 4.2 px at 60 FPS.

The "Measure all pixel sizes" button in the demo produces a table like this on your machine.

| 1 px: sharp, about 5 FPS | 16 px: blocky, 60 FPS |
|---|---|
| ![1 px](docs/sharp-1px.jpg) | ![16 px](docs/blocky-16px.jpg) |

## Limits

- **Per-pixel cost only.** The demo issues 1,053 draw calls and 21,688 triangles at every pixel size. A scene limited by draw calls or geometry gains nothing. Auto mode tries bigger pixels for a few seconds, sees no gain, and returns to small pixels.
- **Tiny triangles.** An earlier version of the demo put the load inside the cat materials. Gains stalled past 8 px: 41 FPS at 8 px and 54 FPS at 16 px. Triangles smaller than a pixel get shaded several times each. Geometry LOD is the fix for that part.
- **Screen limit.** A browser draws one frame per screen refresh, so FPS on screen stops at the refresh rate.
- **Synthetic load.** Complexity in the demo is a loop of 3D noise in a full-screen mist pass. It stands in for costly per-pixel effects such as ambient occlusion, fog or ray marching.
- **Device pixels.** Pixel size counts device pixels. On a high-DPI screen, 1 px is one physical pixel.
- **Young code.** Version 0.1.0. All numbers above come from one laptop.

## Build

`index.html` is the demo as one self-contained file. It opens from disk with a double-click.

To rebuild the demo and `dist/pixelfps.min.js` after a change in `src/` (Node 20.11 or later):

```sh
npm install
npm run build
npm test
```

`npm test` runs auto mode against a cost model in Node. It needs no GPU and no browser.

| Path | Contents |
|---|---|
| `src/pixelfps.js` | The library |
| `src/pixelfps.d.ts` | TypeScript types |
| `test/steer.sim.mjs` | Simulation test for auto mode |
| `dist/pixelfps.min.js` | The library, minified |
| `src/main.js` | Demo: scene, page controls, calibration, measure table |
| `src/template.html` | Demo page layout and styles |
| `src/vendor/supplied-models.js` | Sumo cat model used by the demo |
| `index.html` | Built demo |

## Credits

- Stretch shader adapted from [The 10 Levels of Shader Math](https://fragcoord.xyz/t/tf1bv2g5) by Xor, Level 1: Steps.
- [three.js](https://threejs.org/) r170, MIT licence, bundled into the demo's `index.html`.
- The cat model comes from the SUMOMARKET game. All rights reserved.

## Licence

MIT for the library and the demo code. See [LICENSE](LICENSE). The cat model in `src/vendor/` is excluded: all rights in it are reserved.
