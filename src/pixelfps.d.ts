import type { Camera, Scene, WebGLRenderer } from 'three';

export interface PixelFpsOptions {
  /** Pixel size in device pixels. Default 1. */
  pixel?: number;
  /** The largest pixel size auto mode may use. Default 16. */
  maxPixel?: number;
  /** The frame rate auto mode holds. Default 60. */
  targetFps?: number;
  /** Change pixel size to hold targetFps. Default true. */
  auto?: boolean;
  /** Colour levels for posterize. 0 is off. Default 0. */
  levels?: number;
}

/** The stretch pass fragment shader source. */
export declare const fragmentShader: string;

export declare class PixelFps {
  constructor(renderer: WebGLRenderer, options?: PixelFpsOptions);
  renderer: WebGLRenderer;
  pixel: number;
  maxPixel: number;
  auto: boolean;
  levels: number;
  /** A new value makes auto mode learn the limits again. */
  targetFps: number;
  /** The shortest frame time auto mode has found it can reach, in ms. 0 = unknown. */
  floorMs: number;
  /** Smoothed time between frames in ms. */
  readonly frameMs: number;
  /** Size the scene was last drawn at, in pixels. */
  readonly width: number;
  readonly height: number;
  /** Draws one frame to the canvas. Call it once per animation frame. */
  render(scene: Scene, camera: Camera, overlay?: (renderer: WebGLRenderer, width: number, height: number) => void): void;
  /** Forgets all timing. */
  reset(): void;
  dispose(): void;
}
