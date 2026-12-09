# pixelfps

Pixel size as level of detail for WebGL. Bigger pixels mean fewer pixels to shade, and that means more frames per second.

![AUTO mode holding 60 FPS at 4.2 px](docs/auto-4px.jpg)

**Live demo:** https://craftfortress.github.io/pixelfps/

50 sumo cats stand on a platter. The page makes the scene heavy enough to run at about 5 FPS at full sharpness on your machine. Press **AUTO** and the pixels grow until the scene holds 60 FPS.

## The idea

A 3D scene pays for every pixel it shades. Draw the scene at half the width and half the height, and the GPU shades one quarter of the pixels.

pixelfps treats pixel size as a level-of-detail dial. 1 px is sharp and slow. 16 px is blocky and fast. Auto mode turns the dial to hold a target frame rate.

The technique is known as dynamic resolution scaling. This demo makes it visible and measurable.

## Measured

Apple M4, Chrome, 1734 x 983 canvas, 60 Hz screen, complexity 2,089.

| Mode | Pixel size | Pixels shaded | FPS |
|---|---|---|---|
| REAL | 1 px | 100% | 4.3 |
| REAL | 1.5 px | 44% | 8.2 |
| REAL | 2 px | 25% | 15.0 |
| REAL | 3 px | 11% | 31.5 |
| REAL | 4 px | 6% | 54.0 |
| REAL | 6 px | 3% | 60 (screen limit) |
| REAL | 16 px | 0.4% | 60 (screen limit) |
| FAKE | 4 px | 100% | 5.2 |
| FAKE | 16 px | 100% | 4.2 |

**REAL** draws the scene small and stretches it. **FAKE** draws every pixel and then pixelates the full frame with a shader. FAKE looks the same and saves nothing. Each row is a single one-second run, so expect a few FPS of noise: the two FAKE rows do identical work.

Auto mode took the scene from 4.3 FPS to 60 FPS in about two seconds and settled near 4.2 px. With a 30 FPS target it settled at 3.0 px and 34 FPS.

The "Measure all pixel sizes" button in the demo produces a table like this on your machine.

| 1 px: sharp, about 5 FPS | 16 px: blocky, 60 FPS |
|---|---|
| ![1 px](docs/sharp-1px.jpg) | ![16 px](docs/blocky-16px.jpg) |

## How it works

1. **Draw small.** The scene goes into the lower-left corner of one full-size render target, at `screen size / pixel size`. A viewport and a scissor rectangle set the region, so a change of pixel size allocates nothing.
2. **Stretch.** One full-screen pass stretches that corner over the canvas. It floors the coordinates into cells and samples the centre of each cell:

   ```glsl
   vec2 uv = gl_FragCoord.xy / u_resolution.xy;
   //Snap to the center of each cell
   vec2 pix = (floor(uv * u_cells) + 0.5) / u_cells;
   vec3 col = textureLod(u_tex, pix * u_texScale, 0.0).rgb;
   ```

3. **Steer.** Auto mode reads the time between frames. When frames are too slow, pixel size moves most of the way to the current size times the square root of the overshoot, because cost follows pixel count and pixel count follows 1 / size squared. When frames are on target, pixel size shrinks slowly until the frame rate starts to dip.

## Controls

| Control | What it does |
|---|---|
| AUTO pixel size | Holds the target FPS by changing pixel size |
| target FPS | The rate AUTO holds: 30, 60, 90 or 120 |
| Pixel size slider | Manual pixel size, 1 to 16 px |
| AUTO: set for this machine | Sets complexity so that full sharpness runs at about 5 FPS. Runs once on load |
| Extra work per pixel | Complexity: the loop count of a mist pass that runs on every pixel |
| REAL / FAKE | Draw small and stretch, or draw everything and pixelate |
| Colour levels | Posterize, the same floor trick applied to colour |
| Spin the platter | Turns the rotation on or off |
| Measure all pixel sizes | Measures each pixel size, REAL and FAKE, on your machine |

## Limits

- **Per-pixel cost only.** The demo issues 1,053 draw calls and 21,688 triangles at every pixel size. A scene limited by draw calls or geometry gains nothing.
- **Tiny triangles.** An earlier version put the load inside the cat materials. Gains stalled past 8 px: 41 FPS at 8 px and 54 FPS at 16 px. Triangles smaller than a pixel get shaded several times each. Geometry LOD is the fix for that part.
- **Screen limit.** A browser draws one frame per screen refresh, so FPS on screen stops at the refresh rate.
- **Synthetic load.** Complexity is a loop of 3D noise in a full-screen mist pass. It stands in for costly per-pixel effects such as ambient occlusion, fog or ray marching.
- **Device pixels.** Pixel size counts device pixels. On a high-DPI screen, 1 px is one physical pixel.
- **One machine.** All numbers above come from a single run on one laptop.

## Run it

`index.html` is one self-contained file. It opens from disk with a double-click.

To rebuild after a change in `src/` (Node 20.11 or later):

```sh
npm install
npm run build
```

## Files

| Path | Contents |
|---|---|
| `index.html` | Built demo, with three.js and the scene inlined |
| `src/main.js` | Scene, reduced-size draw, stretch shader, auto mode, calibration |
| `src/template.html` | Page layout and styles |
| `src/vendor/supplied-models.js` | Sumo cat model |
| `build.mjs` | esbuild bundle step |

## Credits

- Pixelate shader adapted from [The 10 Levels of Shader Math](https://fragcoord.xyz/t/tf1bv2g5) by Xor, Level 1: Steps.
- [three.js](https://threejs.org/) r170, MIT licence, bundled into `index.html`.
- The cat model comes from the SUMOMARKET game. All rights reserved.

## Licence

No licence is granted yet.
