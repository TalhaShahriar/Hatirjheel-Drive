import * as THREE from 'three/webgpu';

export type RenderBackend = 'WebGPU' | 'WebGL2';

export interface RendererContext {
  renderer: THREE.WebGPURenderer;
  backend: RenderBackend;
  resize(width: number, height: number): void;
  dispose(): Promise<void>;
}

/** Initialize Three.js WebGPURenderer (with automatic WebGL2 fallback). */
export async function createRenderer(canvas: HTMLCanvasElement): Promise<RendererContext> {
  const renderer = new THREE.WebGPURenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });

  await renderer.init();

  const isWebGPU =
    'isWebGPUBackend' in renderer.backend &&
    (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true;
  const backend: RenderBackend = isWebGPU ? 'WebGPU' : 'WebGL2';

  const resize = (width: number, height: number): void => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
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
