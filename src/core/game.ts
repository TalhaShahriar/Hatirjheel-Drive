import * as THREE from 'three/webgpu';
import { config } from './config';
import { EventBus } from './events';
import { InputState } from './input';
import { createGameLoop, type GameLoop } from './loop';
import { parseUrlParams } from './params';
import type { GameContext, System } from './types';
import { PhysicsWorld } from '../physics/world';
import { disposeCached, initLoaders } from '../render/loaders';
import { createRenderer, type RendererContext } from '../render/renderer';

export class Game {
  private readonly systems: System[] = [];
  private rendererCtx: RendererContext | null = null;
  private loop: GameLoop | null = null;
  private ctx: GameContext | null = null;
  private customRender: (() => boolean) | null = null;
  private readonly sysTimings: Record<string, number> = {};
  private profileFrames = 0;

  register(system: System): void {
    this.systems.push(system);
  }

  setCustomRender(fn: () => boolean): void {
    this.customRender = fn;
  }

  async start(canvas: HTMLCanvasElement, loadingEl: HTMLElement | null): Promise<void> {
    const params = parseUrlParams();
    if (params.smoke) {
      config.seed = 12345;
    }
    this.rendererCtx = await createRenderer(canvas, params.renderer);
    initLoaders(this.rendererCtx.renderer);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      config.render.fov,
      window.innerWidth / window.innerHeight,
      config.render.near,
      config.render.far,
    );
    const input = new InputState();
    input.init();
    const physics = new PhysicsWorld();
    physics.init();
    const bus = new EventBus();

    const ctx: GameContext = {
      renderer: this.rendererCtx.renderer,
      scene,
      camera,
      physics,
      input,
      config,
      bus,
      params,
    };
    this.ctx = ctx;

    for (const system of this.systems) {
      await system.init?.(ctx);
    }

    await this.rendererCtx.renderer.compileAsync(scene, camera);

    const onResize = (): void => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      this.rendererCtx?.resize(w, h);
      bus.emit('resize', { width: w, height: h });
    };
    window.addEventListener('resize', onResize);

    this.loop = createGameLoop({
      fixedUpdate: (dt: number) => {
        input.fixedUpdate(dt);
        for (const system of this.systems) {
          system.fixedUpdate?.(dt);
        }
        physics.fixedUpdate(dt);
      },
      update: (dt: number, alpha: number) => {
        const frameT0 = performance.now();
        for (const system of this.systems) {
          if (!system.update) continue;
          const t0 = performance.now();
          system.update(dt, alpha);
          const ms = performance.now() - t0;
          this.sysTimings[system.name] = (this.sysTimings[system.name] ?? ms) * 0.9 + ms * 0.1;
        }
        if (params.profile && this.profileFrames < 600) {
          this.profileFrames += 1;
          const totalMs = performance.now() - frameT0;
          const wg = (window as unknown as { __game?: Record<string, unknown> }).__game;
          if (wg) {
            wg.profile = {
              frames: this.profileFrames,
              frameMs: Number(totalMs.toFixed(2)),
              systems: { ...this.sysTimings },
            };
          }
        }
      },
      render: () => {
        if (this.customRender?.()) return;
        this.rendererCtx?.renderer.render(scene, camera);
      },
    });

    const onUnload = (): void => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('beforeunload', onUnload);
      this.dispose();
    };
    window.addEventListener('beforeunload', onUnload);

    if (loadingEl) {
      loadingEl.classList.add('hidden');
    }
    this.loop.start();
  }

  dispose(): void {
    this.loop?.stop();
    for (let i = this.systems.length - 1; i >= 0; i -= 1) {
      this.systems[i]?.dispose?.();
    }
    this.ctx?.input.dispose();
    this.ctx?.physics.dispose();
    this.ctx?.bus.clear();
    disposeCached();
    void this.rendererCtx?.dispose();
  }
}
