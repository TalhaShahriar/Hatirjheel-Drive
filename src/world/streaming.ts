import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import type { GameContext, System } from '../core/types';
import type { WorldData } from './worldData';

export interface ChunkContent {
  meshes?: THREE.Object3D[];
  dispose(): void;
}

export interface ChunkBuilder {
  readonly name: string;
  build(chunkKey: string, worldData: WorldData): ChunkContent | null;
}

interface LoadedChunk {
  cx: number;
  cz: number;
  parts: ChunkContent[];
}

/** 250 m chunk streaming system with 4 ms per-frame build budget and load/unload hysteresis. */
export class StreamingSystem implements System {
  readonly name = 'streaming';

  private ctx: GameContext | null = null;
  private readonly worldData: WorldData;
  private readonly builders: ChunkBuilder[] = [];
  private readonly allKeys = new Set<string>();
  private readonly loaded = new Map<string, LoadedChunk>();
  private readonly queue: { key: string; builderIdx: number }[] = [];
  private readonly queuedKeys = new Set<string>();
  maxBuildMs = 0;
  maxQueueLen = 0;

  constructor(worldData: WorldData) {
    this.worldData = worldData;
  }

  registerBuilder(builder: ChunkBuilder): void {
    this.builders.push(builder);
  }

  getLoadedCount(): number {
    return this.loaded.size;
  }

  getQueueCount(): number {
    return this.queue.length;
  }

  private getLoadRadius(): number {
    const p = config.quality.preset;
    if (p === 'low') return 350;
    if (p === 'high') return 600;
    return 450;
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;
    const cs = config.world.chunkSize;
    for (const r of this.worldData.roads) {
      for (const pt of r.points) {
        this.allKeys.add(`${Math.floor(pt[0] / cs)},${Math.floor(pt[1] / cs)}`);
      }
    }
    for (const b of this.worldData.buildings) {
      const pt = b.ring[0];
      if (pt) this.allKeys.add(`${Math.floor(pt[0] / cs)},${Math.floor(pt[1] / cs)}`);
    }

    // Synchronously load the 9 chunks around spawn
    const [sx, , sz] = config.car.spawnPos;
    const scx = Math.floor(sx / cs);
    const scz = Math.floor(sz / cs);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        const key = `${scx + dx},${scz + dz}`;
        if (this.allKeys.has(key)) {
          this.loadChunkSync(key);
        }
      }
    }
  }

  private loadChunkSync(key: string): void {
    if (this.loaded.has(key)) return;
    const [kx, kz] = key.split(',').map(Number);
    const cs = config.world.chunkSize;
    const entry: LoadedChunk = { cx: ((kx ?? 0) + 0.5) * cs, cz: ((kz ?? 0) + 0.5) * cs, parts: [] };
    for (const b of this.builders) {
      const part = b.build(key, this.worldData);
      if (part) entry.parts.push(part);
    }
    this.loaded.set(key, entry);
  }

  update(): void {
    if (!this.ctx) return;
    const loadR = this.getLoadRadius();
    const unloadR = loadR + config.world.unloadMargin;
    config.world.loadRadius = loadR;
    // Ensure >= 95% fog at loadRadius
    config.lighting.fogDensity = Math.max(config.lighting.fogDensity, 3.0 / loadR);

    const cam = this.ctx.camera.position;
    const cs = config.world.chunkSize;

    // Unload far chunks
    for (const [key, chunk] of this.loaded) {
      if (Math.hypot(chunk.cx - cam.x, chunk.cz - cam.z) > unloadR) {
        for (const p of chunk.parts) p.dispose();
        this.loaded.delete(key);
      }
    }

    // Enqueue nearby chunks
    for (const key of this.allKeys) {
      if (this.loaded.has(key) || this.queuedKeys.has(key)) continue;
      const [kx, kz] = key.split(',').map(Number);
      const cx = ((kx ?? 0) + 0.5) * cs;
      const cz = ((kz ?? 0) + 0.5) * cs;
      if (Math.hypot(cx - cam.x, cz - cam.z) <= loadR) {
        this.queuedKeys.add(key);
        for (let i = 0; i < this.builders.length; i += 1) {
          this.queue.push({ key, builderIdx: i });
        }
      }
    }

    if (this.queue.length > this.maxQueueLen) {
      this.maxQueueLen = this.queue.length;
    }

    const t0 = performance.now();
    while (this.queue.length > 0 && performance.now() - t0 < config.world.frameBudgetMs) {
      const item = this.queue.shift()!;
      const builder = this.builders[item.builderIdx];
      if (!builder) continue;
      let chunk = this.loaded.get(item.key);
      if (!chunk) {
        const [kx, kz] = item.key.split(',').map(Number);
        chunk = { cx: ((kx ?? 0) + 0.5) * cs, cz: ((kz ?? 0) + 0.5) * cs, parts: [] };
        this.loaded.set(item.key, chunk);
      }
      const part = builder.build(item.key, this.worldData);
      if (part) chunk.parts.push(part);
    }
    const elapsed = performance.now() - t0;
    if (elapsed > this.maxBuildMs) this.maxBuildMs = elapsed;
  }

  dispose(): void {
    for (const chunk of this.loaded.values()) {
      for (const p of chunk.parts) p.dispose();
    }
    this.loaded.clear();
    this.queue.length = 0;
    this.queuedKeys.clear();
    this.ctx = null;
  }
}
