import type * as THREE from 'three/webgpu';
import type { config } from './config';
import type { EventBus } from './events';
import type { PhysicsWorld } from '../physics/world';

/** Placeholder until Step 1.1 creates src/core/input.ts. */
export type InputState = Record<string, never>;

/** Placeholder until Step 0.2 creates src/core/params.ts. */
export type UrlParams = Record<string, never>;

export interface GameContext {
  renderer: THREE.WebGPURenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  physics: PhysicsWorld;
  input: InputState;
  config: typeof config;
  bus: EventBus;
  params: UrlParams;
}

export interface System {
  readonly name: string;
  init?(ctx: GameContext): Promise<void> | void;
  fixedUpdate?(dt: number): void;
  update?(dt: number, alpha: number): void;
  dispose?(): void;
}
