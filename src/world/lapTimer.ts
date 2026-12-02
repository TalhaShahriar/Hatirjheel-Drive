import * as THREE from 'three/webgpu';
import type { GameContext, System } from '../core/types';
import { t } from '../ui/i18n';
import type { VehicleTelemetry } from '../vehicle/vehicle';
import { getLoopPointAtFraction, nearestLoopPoint } from './roads';
import type { WorldData } from './worldData';

const BEST_LAP_KEY = 'best-lap-ms';

function formatMs(ms: number): string {
  const s = ms / 1000;
  const min = Math.floor(s / 60);
  const rem = (s % 60).toFixed(2).padStart(5, '0');
  return `${min}:${rem}`;
}

/** Lap timer with 150 m loop checkpoints, best-lap persistence, and wrong-way warning. */
export class LapTimerSystem implements System {
  readonly name = 'lapTimer';

  private ctx: GameContext | null = null;
  private readonly worldData: WorldData;
  private readonly getTelemetry: () => VehicleTelemetry;
  private readonly checkpoints: { x: number; z: number }[] = [];
  private nextCp = 0;
  private lapMs = 0;
  private lastLapMs: number | null = null;
  private bestLapMs: number | null = null;
  private wrongWayTimer = 0;

  private rootEl: HTMLDivElement | null = null;
  private timeEl: HTMLDivElement | null = null;
  private warnEl: HTMLDivElement | null = null;
  private readonly fwd = new THREE.Vector3();

  constructor(worldData: WorldData, getTelemetry: () => VehicleTelemetry) {
    this.worldData = worldData;
    this.getTelemetry = getTelemetry;
  }

  restartLap(): void {
    this.lapMs = 0;
    this.nextCp = 0;
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;
    const count = Math.max(4, Math.floor(this.worldData.loop.lengthMeters / 150));
    for (let i = 1; i <= count; i += 1) {
      const p = getLoopPointAtFraction(i / (count + 1));
      this.checkpoints.push({ x: p.x, z: p.z });
    }

    try {
      const raw = localStorage.getItem(BEST_LAP_KEY);
      if (raw) {
        const val = Number(raw);
        if (Number.isFinite(val) && val > 0) this.bestLapMs = val;
      }
    } catch {
      // ignore storage errors
    }

    const root = document.createElement('div');
    root.style.cssText =
      'position:fixed;top:16px;right:16px;z-index:20;color:#f8fafc;font-family:"Noto Sans Bengali",sans-serif;text-align:right;pointer-events:none;';
    const timeEl = document.createElement('div');
    timeEl.style.cssText =
      'background:rgba(15,23,42,0.72);padding:8px 12px;border-radius:8px;font-size:14px;line-height:1.4;';
    const warnEl = document.createElement('div');
    warnEl.style.cssText =
      'margin-top:8px;background:rgba(185,28,28,0.9);padding:6px 12px;border-radius:6px;font-size:16px;font-weight:700;display:none;';
    root.append(timeEl, warnEl);
    document.body.appendChild(root);
    this.rootEl = root;
    this.timeEl = timeEl;
    this.warnEl = warnEl;
  }

  update(dt: number): void {
    if (!this.ctx || !this.timeEl || !this.warnEl) return;
    const tel = this.getTelemetry();
    this.lapMs += dt * 1000;

    // Checkpoint check
    const cp = this.checkpoints[this.nextCp];
    if (cp) {
      const d = Math.hypot(tel.position.x - cp.x, tel.position.z - cp.z);
      if (d < 14) {
        this.nextCp += 1;
      }
    } else {
      // All checkpoints passed; check start/finish gate
      const sp = this.worldData.loop.spawn;
      if (Math.hypot(tel.position.x - sp.x, tel.position.z - sp.z) < 14) {
        this.lastLapMs = this.lapMs;
        if (this.bestLapMs === null || this.lapMs < this.bestLapMs) {
          this.bestLapMs = this.lapMs;
          try {
            localStorage.setItem(BEST_LAP_KEY, String(Math.round(this.bestLapMs)));
          } catch {
            // ignore
          }
          this.warnEl.textContent = t('newBest');
          this.warnEl.style.background = 'rgba(21,128,61,0.92)';
          this.warnEl.style.display = 'block';
        }
        this.lapMs = 0;
        this.nextCp = 0;
      }
    }

    // Wrong-way check
    const nearest = nearestLoopPoint(tel.position.x, tel.position.z);
    this.fwd.set(0, 0, -1).applyQuaternion(tel.quaternion);
    const loopFx = -Math.sin(nearest.headingRad);
    const loopFz = -Math.cos(nearest.headingRad);
    const dot = this.fwd.x * loopFx + this.fwd.z * loopFz;
    if (dot < -0.3 && tel.speedKmh > 12) {
      this.wrongWayTimer += dt;
    } else {
      this.wrongWayTimer = 0;
    }

    if (this.wrongWayTimer > 3) {
      this.warnEl.textContent = t('wrongWay');
      this.warnEl.style.background = 'rgba(185,28,28,0.92)';
      this.warnEl.style.display = 'block';
    } else if (this.warnEl.textContent === t('wrongWay')) {
      this.warnEl.style.display = 'none';
    }

    const bestStr = this.bestLapMs !== null ? formatMs(this.bestLapMs) : '--:--.--';
    const lastStr = this.lastLapMs !== null ? formatMs(this.lastLapMs) : '--:--.--';
    this.timeEl.textContent = `${t('lap')}: ${formatMs(this.lapMs)} | ${t('best')}: ${bestStr} | Last: ${lastStr} | CP ${this.nextCp}/${this.checkpoints.length}`;
  }

  dispose(): void {
    this.rootEl?.remove();
    this.rootEl = null;
  }
}
