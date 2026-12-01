import type { System } from '../core/types';
import type { VehicleTelemetry } from '../vehicle/vehicle';
import type { WorldData } from '../world/worldData';

const OFFSCREEN_SIZE = 1024;
const VIEW_SIZE = 180;
const WINDOW_METERS = 450;

/** 2D minimap inside #hud-minimap using a pre-rendered 1024x1024 offscreen canvas. */
export class MinimapSystem implements System {
  readonly name = 'minimap';

  private readonly worldData: WorldData;
  private readonly getTelemetry: () => VehicleTelemetry;

  private offscreen: HTMLCanvasElement | null = null;
  private viewCanvas: HTMLCanvasElement | null = null;
  private viewCtx: CanvasRenderingContext2D | null = null;

  private minX = -2600;
  private minZ = -3800;
  private pxPerMeter = 1;

  constructor(worldData: WorldData, getTelemetry: () => VehicleTelemetry) {
    this.worldData = worldData;
    this.getTelemetry = getTelemetry;
  }

  init(): void {
    const container = document.getElementById('hud-minimap');
    if (!container) return;

    let minX = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxZ = -Infinity;
    for (const l of this.worldData.lakes) {
      for (const [x, z] of l.outer) {
        if (x < minX) minX = x;
        if (z < minZ) minZ = z;
        if (x > maxX) maxX = x;
        if (z > maxZ) maxZ = z;
      }
    }
    for (const r of this.worldData.roads) {
      for (const [x, z] of r.points) {
        if (x < minX) minX = x;
        if (z < minZ) minZ = z;
        if (x > maxX) maxX = x;
        if (z > maxZ) maxZ = z;
      }
    }

    const pad = 100;
    minX -= pad;
    minZ -= pad;
    maxX += pad;
    maxZ += pad;
    const span = Math.max(maxX - minX, maxZ - minZ, 1);
    this.minX = minX;
    this.minZ = minZ;
    this.pxPerMeter = OFFSCREEN_SIZE / span;

    const off = document.createElement('canvas');
    off.width = OFFSCREEN_SIZE;
    off.height = OFFSCREEN_SIZE;
    const octx = off.getContext('2d');
    if (octx) {
      octx.fillStyle = '#0c111b';
      octx.fillRect(0, 0, OFFSCREEN_SIZE, OFFSCREEN_SIZE);

      const tx = (x: number): number => (x - this.minX) * this.pxPerMeter;
      const tz = (z: number): number => (z - this.minZ) * this.pxPerMeter;

      // Lakes (dark blue)
      octx.fillStyle = '#163a66';
      for (const lake of this.worldData.lakes) {
        octx.beginPath();
        lake.outer.forEach(([x, z], idx) => {
          if (idx === 0) octx.moveTo(tx(x), tz(z));
          else octx.lineTo(tx(x), tz(z));
        });
        octx.closePath();
        for (const hole of lake.holes) {
          hole.forEach(([x, z], idx) => {
            if (idx === 0) octx.moveTo(tx(x), tz(z));
            else octx.lineTo(tx(x), tz(z));
          });
          octx.closePath();
        }
        octx.fill('evenodd');
      }

      // Non-loop roads (grey)
      octx.strokeStyle = '#4b5563';
      octx.lineWidth = 1.4;
      octx.lineCap = 'round';
      for (const r of this.worldData.roads) {
        if (r.loop || r.kind !== 'drivable' || r.points.length < 2) continue;
        octx.beginPath();
        r.points.forEach(([x, z], idx) => {
          if (idx === 0) octx.moveTo(tx(x), tz(z));
          else octx.lineTo(tx(x), tz(z));
        });
        octx.stroke();
      }

      // Loop roads (orange)
      octx.strokeStyle = '#ff8a2a';
      octx.lineWidth = 3.2;
      for (const r of this.worldData.roads) {
        if (!r.loop || r.points.length < 2) continue;
        octx.beginPath();
        r.points.forEach(([x, z], idx) => {
          if (idx === 0) octx.moveTo(tx(x), tz(z));
          else octx.lineTo(tx(x), tz(z));
        });
        octx.stroke();
      }
    }
    this.offscreen = off;

    const view = document.createElement('canvas');
    view.width = VIEW_SIZE;
    view.height = VIEW_SIZE;
    container.appendChild(view);
    this.viewCanvas = view;
    this.viewCtx = view.getContext('2d');
  }

  update(): void {
    if (!this.offscreen || !this.viewCtx) return;

    const tel = this.getTelemetry();
    const ctx = this.viewCtx;
    const cx = (tel.position.x - this.minX) * this.pxPerMeter;
    const cz = (tel.position.z - this.minZ) * this.pxPerMeter;

    // Car forward (-Z local) rotated by telemetry quaternion
    const q = tel.quaternion;
    const fx = -2 * (q.x * q.z + q.w * q.y);
    const fz = -(1 - 2 * (q.x * q.x + q.y * q.y));
    const heading = Math.atan2(-fx, -fz);

    const viewScale = VIEW_SIZE / (WINDOW_METERS * this.pxPerMeter);

    ctx.clearRect(0, 0, VIEW_SIZE, VIEW_SIZE);
    ctx.fillStyle = '#0c111b';
    ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);

    ctx.save();
    ctx.translate(VIEW_SIZE * 0.5, VIEW_SIZE * 0.5);
    ctx.rotate(heading);
    ctx.scale(viewScale, viewScale);
    ctx.drawImage(this.offscreen, -cx, -cz);
    ctx.restore();

    // Car marker (white triangle pointing up)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(VIEW_SIZE * 0.5, VIEW_SIZE * 0.5 - 7);
    ctx.lineTo(VIEW_SIZE * 0.5 - 5, VIEW_SIZE * 0.5 + 5);
    ctx.lineTo(VIEW_SIZE * 0.5 + 5, VIEW_SIZE * 0.5 + 5);
    ctx.closePath();
    ctx.fill();
  }

  dispose(): void {
    this.viewCanvas?.remove();
    this.viewCanvas = null;
    this.viewCtx = null;
    this.offscreen = null;
  }
}
