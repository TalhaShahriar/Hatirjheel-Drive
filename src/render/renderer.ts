import * as THREE from 'three/webgpu';
import { config } from '../core/config';

export type RenderBackend = 'WebGPU' | 'WebGL2';

export interface RendererContext {
  renderer: THREE.WebGPURenderer;
  backend: RenderBackend;
  resize(width: number, height: number): void;
  dispose(): Promise<void>;
}

/** Initialize Three.js WebGPURenderer with automatic WebGL2 fallback. */
export async function createRenderer(canvas: HTMLCanvasElement): Promise<RendererContext> {
  const renderer = new THREE.WebGPURenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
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
