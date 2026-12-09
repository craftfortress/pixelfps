// pixelfps: pixel size as level of detail for three.js.
//
// The scene is drawn at screen size / pixel size into one corner of a render target, then
// one full-screen pass stretches it over the canvas with hard-edged pixels. Auto mode
// changes the pixel size to hold a target frame rate.
//
//   const pixelfps = new PixelFps(renderer, { targetFps: 60 });
//   function frame() {
//     requestAnimationFrame(frame);
//     pixelfps.render(scene, camera);   // in place of renderer.render(scene, camera)
//   }
import {
  BufferAttribute, BufferGeometry, HalfFloatType, Mesh, NearestFilter, OrthographicCamera, Scene, ShaderMaterial, Vector2, WebGLRenderTarget,
} from 'three';

/** The stretch pass: floor the coordinates into cells and sample the centre of each cell. */
export const fragmentShader = `uniform sampler2D u_tex;    // the 3D scene
uniform vec2 u_resolution;  // canvas size in real pixels
uniform vec2 u_cells;       // number of big pixels on each axis
uniform vec2 u_texScale;    // part of the texture that holds the scene
uniform float u_levels;     // colour levels, 0 = off

void main()
{
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    //Snap to the center of each cell
    vec2 pix = (floor(uv * u_cells) + 0.5) / u_cells;
    //Sample the top mip level
    gl_FragColor = textureLod(u_tex, pix * u_texScale, 0.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>

    //Posterize: the same trick applied to color
    if (u_levels >= 2.0) {
        float n = floor(u_levels) - 1.0;
        gl_FragColor.rgb = floor(clamp(gl_FragColor.rgb, 0.0, 1.0) * n + 0.5) / n;
    }
}`;

const WARM_FRAMES = 6;
const SHRINK_FAST = .12, SHRINK_SLOW = .01;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export class PixelFps {
  /**
   * @param {import('three').WebGLRenderer} renderer
   * @param {{ pixel?: number, maxPixel?: number, targetFps?: number, auto?: boolean, levels?: number }} [options]
   */
  constructor(renderer, { pixel = 1, maxPixel = 16, targetFps = 60, auto = true, levels = 0 } = {}) {
    this.renderer = renderer;
    /** Pixel size in device pixels. 1 is full sharpness. Auto mode writes this value. */
    this.pixel = pixel;
    /** The largest pixel size auto mode may use. */
    this.maxPixel = maxPixel;
    /** True: change pixel size to hold targetFps. False: pixel stays where you set it. */
    this.auto = auto;
    /** Colour levels for posterize. 0 turns it off. */
    this.levels = levels;
    /** Smoothed time between frames in ms. */
    this.frameMs = 0;
    /** Size the scene was last drawn at, in pixels. */
    this.width = 0;
    this.height = 0;
    /**
     * The shortest frame time this page has shown it can reach, in ms. 0 = unknown.
     * Auto mode learns it when bigger pixels stop making frames faster: the screen refresh
     * rate or the CPU is then the limit, and the pixels shrink back.
     */
    this.floorMs = 0;

    this._targetFps = targetFps;
    this._size = new Vector2();
    this._target = new WebGLRenderTarget(4, 4, {
      type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false, depthBuffer: true,
    });
    this._target.scissorTest = true;
    this._material = new ShaderMaterial({
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader,
      uniforms: {
        u_tex: { value: this._target.texture }, u_resolution: { value: new Vector2() }, u_cells: { value: new Vector2() },
        u_texScale: { value: new Vector2(1, 1) }, u_levels: { value: 0 },
      },
      depthTest: false, depthWrite: false,
    });
    // One triangle that covers the screen.
    this._geometry = new BufferGeometry();
    this._geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mesh = new Mesh(this._geometry, this._material);
    mesh.frustumCulled = false;
    this._scene = new Scene();
    this._scene.add(mesh);
    this._camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.reset();
  }

  /** The frame rate auto mode holds. A new value makes auto mode learn the limits again. */
  get targetFps() { return this._targetFps; }
  set targetFps(value) { this._targetFps = value; this.floorMs = 0; this._ref = null; this._shrink = SHRINK_FAST; }

  /** Forgets all timing. Call it after a big change of scene. */
  reset() {
    this._last = 0; this._warm = 0; this._fast = 0; this._n = 0; this.frameMs = 0;
    this._skip = 0; this._hold = 0; this._slow = 0; this._calm = 0; this._shrink = SHRINK_FAST; this._ref = null;
    this.floorMs = 0;
  }

  /**
   * Draws one frame to the canvas. Call it once per animation frame in place of renderer.render().
   * @param {import('three').Scene} scene
   * @param {import('three').Camera} camera
   * @param {(renderer: import('three').WebGLRenderer, width: number, height: number) => void} [overlay]
   *   Called after the scene is drawn, with the reduced-size target still bound. Use it for
   *   extra passes that should also run at the reduced size.
   */
  render(scene, camera, overlay) {
    this._tick();
    const renderer = this.renderer, target = this._target;
    const { x: W, y: H } = renderer.getDrawingBufferSize(this._size);
    if (target.width !== W || target.height !== H) target.setSize(W, H);
    const pixel = this.pixel = clamp(Number(this.pixel) || 1, 1, this.maxPixel);
    const w = Math.max(1, Math.round(W / pixel)), h = Math.max(1, Math.round(H / pixel));
    // The scene covers only w x h pixels of the target.
    this.width = w; this.height = h;
    target.viewport.set(0, 0, w, h);
    target.scissor.set(0, 0, w, h);
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    overlay?.(renderer, w, h);
    const u = this._material.uniforms;
    u.u_resolution.value.set(W, H);
    u.u_cells.value.set(w, h);
    u.u_texScale.value.set(w / W, h / H);
    u.u_levels.value = this.levels;
    renderer.setRenderTarget(previous);
    renderer.render(this._scene, this._camera);
  }

  dispose() {
    this._target.dispose();
    this._material.dispose();
    this._geometry.dispose();
  }

  // The only signal is the time between frames, which every browser gives.
  _tick(now = performance.now()) {
    const interval = this._last ? now - this._last : 0;
    this._last = now;
    // The first frames compile shaders, and a gap of over a second means the tab was paused.
    if (!interval || interval > 1000 || ++this._warm <= WARM_FRAMES) return;
    this.frameMs = this.frameMs ? this.frameMs + (interval - this.frameMs) * .1 : interval;
    // A fresh measurement averages its first frames evenly, then follows with a weight of 0.3.
    this._n++;
    this._fast += (interval - this._fast) * Math.max(.3, 1 / this._n);
    if (this.auto) this._steer(interval, Math.min(.1, interval / 1000));
  }

  // Too slow: grow the pixels. On target: shrink them slowly until the frame rate starts to dip.
  _steer(interval, dt) {
    // Frames already in flight still carry the old size: wait for them to clear, then measure afresh.
    if (this._skip > 0) { if (--this._skip === 0) this._n = 0; return; }
    if (this._n < 3) return;
    // Frames well under the learned floor mean the floor is out of date.
    if (this.floorMs && this._fast < this.floorMs * .85) this.floorMs = 0;
    const wantedMs = Math.max(1000 / Math.max(1, this._targetFps), this.floorMs);
    const ratio = this._fast / wantedMs;
    // One long frame is a hitch; two in a row is a real slowdown.
    this._slow = interval > wantedMs * 1.5 ? this._slow + 1 : 0;
    if (ratio <= 1.06) {
      // Two calm seconds end the search for a floor.
      if ((this._calm += dt) > 2) this._ref = null;
      if ((this._hold -= dt) <= 0 && this.pixel > 1) {
        this.pixel = Math.max(1, this.pixel * (1 - this._shrink * dt));
        // A long calm spell shrinks faster again.
        this._shrink = Math.min(SHRINK_FAST, this._shrink * (1 + .2 * dt));
      }
      return;
    }
    this._calm = 0;
    // Bigger pixels that bring no faster frames: the limit is elsewhere (screen refresh or CPU).
    // Take the current frame time as the floor, and the pixels shrink back from there.
    const ref = this._ref ??= { pixel: this.pixel, ms: this._fast, steps: 0 };
    if (this._fast < ref.ms * .9) { ref.pixel = this.pixel; ref.ms = this._fast; ref.steps = 0; }
    else if (ref.steps >= 2 && (this.pixel >= ref.pixel * 1.3 || this.pixel >= this.maxPixel)) {
      // Measure a little longer before the floor is fixed, and set it a touch high for stability.
      if (this._n < 8) return;
      this.floorMs = this._fast * 1.02;
      this._ref = null; this._hold = 0; this._shrink = SHRINK_FAST;
      return;
    }
    ref.steps++;
    if (ratio > 1.5 && this._slow >= 2) {
      // Far too slow. Shading cost follows pixel count, and pixel count follows 1 / size squared.
      const wanted = clamp(this.pixel * Math.sqrt(ratio), 1, this.maxPixel);
      this.pixel += (wanted - this.pixel) * .8;
      this._skip = 6; this._hold = 1; this._shrink = SHRINK_FAST;
    } else {
      // A small dip, or one long frame: step up a little, and shrink more slowly from now on.
      const step = ratio > 1.5 ? 1.02 : Math.max(1.02, 1 + (Math.sqrt(ratio) - 1) * .5);
      this.pixel = Math.min(this.maxPixel, this.pixel * step);
      this._skip = 3; this._hold = 3; this._shrink = Math.max(SHRINK_SLOW, this._shrink * .4);
    }
  }
}
