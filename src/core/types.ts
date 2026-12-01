import type * as THREE from 'three/webgpu';
import type { config } from './config';
import type { EventBus } from './events';
import type { InputState } from './input';
import type { UrlParams } from './params';
import type { PhysicsWorld } from '../physics/world';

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
