import './hud.css';
import { config } from '../core/config';
import type { GameContext, System } from '../core/types';
import { getGear, getGearIndicator, getRpm } from '../vehicle/drivetrainDisplay';
import type { VehicleTelemetry } from '../vehicle/vehicle';

/** Driving HUD overlay: speed, D/R/N, RPM bar, minimap placeholder, debug FPS. */
export class HudSystem implements System {
  readonly name = 'hud';

  private ctx: GameContext | null = null;
  private readonly getTelemetry: () => VehicleTelemetry;

  private root: HTMLDivElement | null = null;
  private speedEl: HTMLSpanElement | null = null;
  private gearEl: HTMLSpanElement | null = null;
  private gearNumEl: HTMLSpanElement | null = null;
  private rpmFillEl: HTMLDivElement | null = null;
  private fpsEl: HTMLDivElement | null = null;

  private fpsTime = 0;
  private fpsFrames = 0;

  constructor(getTelemetry: () => VehicleTelemetry) {
    this.getTelemetry = getTelemetry;
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;

    const root = document.createElement('div');
    root.id = 'hud-root';

    const minimap = document.createElement('div');
    minimap.id = 'hud-minimap';
    minimap.className = 'hud-panel';
    root.appendChild(minimap);

    const cluster = document.createElement('div');
    cluster.id = 'hud-cluster';
    cluster.className = 'hud-panel';

    const topRow = document.createElement('div');
    topRow.className = 'hud-top-row';

    const gearEl = document.createElement('span');
    gearEl.className = 'hud-gear';
    gearEl.textContent = 'N';

    const speedWrap = document.createElement('div');
    speedWrap.className = 'hud-speed-wrap';

    const speedEl = document.createElement('span');
    speedEl.className = 'hud-speed';
    speedEl.textContent = '0';

    const unitEl = document.createElement('span');
    unitEl.className = 'hud-unit';
    unitEl.textContent = 'km/h';

    speedWrap.append(speedEl, unitEl);
    topRow.append(gearEl, speedWrap);

    const labelRow = document.createElement('div');
    labelRow.className = 'hud-label';
    const bnLabel = document.createElement('span');
    bnLabel.textContent = 'গতি';
    const gearNumEl = document.createElement('span');
    gearNumEl.textContent = 'G1';
    labelRow.append(bnLabel, gearNumEl);

    const rpmTrack = document.createElement('div');
    rpmTrack.className = 'hud-rpm-track';
    const rpmFillEl = document.createElement('div');
    rpmFillEl.className = 'hud-rpm-fill';
    rpmTrack.appendChild(rpmFillEl);

    cluster.append(topRow, labelRow, rpmTrack);
    root.appendChild(cluster);

    const fadeEl = document.createElement('div');
    fadeEl.id = 'hud-fade';
    root.appendChild(fadeEl);

    if (ctx.params.debug) {
      const fpsEl = document.createElement('div');
      fpsEl.id = 'hud-fps';
      fpsEl.className = 'hud-panel';
      fpsEl.textContent = '0 FPS';
      root.appendChild(fpsEl);
      this.fpsEl = fpsEl;
    }

    document.body.appendChild(root);
    this.root = root;
    this.speedEl = speedEl;
    this.gearEl = gearEl;
    this.gearNumEl = gearNumEl;
    this.rpmFillEl = rpmFillEl;
  }

  update(dt: number): void {
    if (!this.ctx || !this.speedEl || !this.gearEl || !this.gearNumEl || !this.rpmFillEl) return;

    const tel = this.getTelemetry();
    const speedInt = Math.round(tel.speedKmh);
    const indicator = getGearIndicator(tel.forwardSpeed, this.ctx.input.throttle, this.ctx.input.brake);
    const gear = getGear(tel.speedKmh);
    const rpm = getRpm(tel.speedKmh, this.ctx.input.throttle);
    const rpmPct = Math.min(100, Math.round((rpm / config.hud.redlineRpm) * 100));

    this.speedEl.textContent = String(speedInt);
    this.gearEl.textContent = indicator;
    this.gearNumEl.textContent = `G${gear}`;
    this.rpmFillEl.style.width = `${rpmPct}%`;
    this.rpmFillEl.style.background = rpm > config.hud.redlineRpm * 0.9 ? '#ff3b30' : '#ff8a2a';

    if (this.fpsEl) {
      this.fpsTime += dt;
      this.fpsFrames += 1;
      if (this.fpsTime >= 0.5) {
        this.fpsEl.textContent = `${Math.round(this.fpsFrames / this.fpsTime)} FPS`;
        this.fpsTime = 0;
        this.fpsFrames = 0;
      }
    }
  }

  dispose(): void {
    this.root?.remove();
    this.root = null;
  }
}
