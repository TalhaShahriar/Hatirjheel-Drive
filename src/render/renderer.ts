import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import type { RendererPreference } from '../core/params';

export type RenderBackend = 'WebGPU' | 'WebGL2';

export interface RendererContext {
  renderer: THREE.WebGPURenderer;
  backend: RenderBackend;
  resize(width: number, height: number): void;
  dispose(): Promise<void>;
}

/** Initialize Three.js WebGPURenderer with optional WebGL2 forcing and automatic fallback. */
export async function createRenderer(
  canvas: HTMLCanvasElement,
  preference: RendererPreference = 'auto',
): Promise<RendererContext> {
  const renderer = new THREE.WebGPURenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    forceWebGL: preference === 'webgl',
  });

  await renderer.init();

  const isWebGPU =
    'isWebGPUBackend' in renderer.backend &&
    (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true;
  const backend: RenderBackend = isWebGPU ? 'WebGPU' : 'WebGL2';
  console.log(`[Renderer] Active backend: ${backend}`);

  const resize = (width: number, height: number): void => {
    const pixelRatio =
      Math.min(window.devicePixelRatio, config.render.maxPixelRatio) * config.render.renderScale;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
  };

  resize(window.innerWidth, window.innerHeight);

  return {
    renderer,
    backend,
    resize,
    dispose: () => renderer.dispose(),
  };
}
