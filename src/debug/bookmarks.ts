import * as THREE from 'three/webgpu';
import type { GameContext, System } from '../core/types';

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

const STORAGE_PREFIX = 'hatirjheel.bookmark.';
const registry = new Map<string, () => CameraPose>();

/** Register a named camera bookmark (used by ?cam=NAME). */
export function registerBookmark(name: string, getPose: () => CameraPose): void {
  registry.set(name, getPose);
}

/** Return all registered bookmark names. */
export function getBookmarkNames(): string[] {
  return Array.from(registry.keys());
}

registerBookmark('spawn', () => ({ position: [6, 4, 8], target: [0, 0, 0] }));
registerBookmark('free', () => ({ position: [6, 4, 8], target: [0, 1, 0] }));

function applyPose(camera: THREE.PerspectiveCamera, pose: CameraPose): void {
  camera.position.set(...pose.position);
  camera.lookAt(...pose.target);
}

/** Handles named ?cam=NAME startup poses and F5-F8 / 5-8 localStorage slots. */
export class BookmarksSystem implements System {
  readonly name = 'bookmarks';

  private ctx: GameContext | null = null;
  private onKeyDown: ((e: KeyboardEvent) => void) | null = null;
  private readonly tmpDir = new THREE.Vector3();

  init(ctx: GameContext): void {
    this.ctx = ctx;

    if (ctx.params.cam) {
      const getter = registry.get(ctx.params.cam);
      if (getter) {
        applyPose(ctx.camera, getter());
      }
    }

    this.onKeyDown = (e: KeyboardEvent): void => {
      if (!this.ctx) return;

      const saveSlot =
        e.code === 'F5' ? 1 : e.code === 'F6' ? 2 : e.code === 'F7' ? 3 : e.code === 'F8' ? 4 : 0;
      if (saveSlot > 0) {
        e.preventDefault();
        this.saveSlot(saveSlot);
        return;
      }

      const loadSlot =
        e.code === 'Digit5'
          ? 1
          : e.code === 'Digit6'
            ? 2
            : e.code === 'Digit7'
              ? 3
              : e.code === 'Digit8'
                ? 4
                : 0;
      if (loadSlot > 0) {
        this.loadSlot(loadSlot);
      }
    };

    window.addEventListener('keydown', this.onKeyDown);
  }

  private saveSlot(slot: number): void {
    if (!this.ctx) return;
    const cam = this.ctx.camera;
    this.tmpDir.set(0, 0, -1).applyQuaternion(cam.quaternion);
    const pose: CameraPose = {
      position: [cam.position.x, cam.position.y, cam.position.z],
      target: [
        cam.position.x + this.tmpDir.x * 10,
        cam.position.y + this.tmpDir.y * 10,
        cam.position.z + this.tmpDir.z * 10,
      ],
    };
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${slot}`, JSON.stringify(pose));
    } catch {
      // Ignore storage quota or privacy-mode errors.
    }
  }

  private loadSlot(slot: number): void {
    if (!this.ctx) return;
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}${slot}`);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<CameraPose>;
      if (Array.isArray(parsed.position) && Array.isArray(parsed.target)) {
        applyPose(this.ctx.camera, parsed as CameraPose);
      }
    } catch {
      // Ignore malformed or unavailable localStorage entries.
    }
  }

  dispose(): void {
    if (this.onKeyDown) {
      window.removeEventListener('keydown', this.onKeyDown);
    }
  }
}
