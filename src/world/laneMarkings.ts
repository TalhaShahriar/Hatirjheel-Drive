import { smoothPolyline, type GeometryBuffers } from './roadGeometry';
import type { WorldRoad } from './worldData';

const LINE_WIDTH = 0.15;
const DASH_LEN = 3;
const GAP_LEN = 6;
const CYCLE_LEN = DASH_LEN + GAP_LEN;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function computeHeights(pts: readonly [number, number][], road: WorldRoad): number[] {
  const baseY = 0.025; // road + 0.005
  const dists: number[] = [0];
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    dists.push((dists[i - 1] ?? 0) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const totalLen = dists[dists.length - 1] ?? 0;
  if (!road.bridge || totalLen < 1) return dists.map(() => baseY);

  const layer = Math.max(1, road.layer || 1);
  let maxH = layer * 6;
  if (totalLen < 80) maxH *= totalLen / 80;
  maxH = Math.min(maxH, 0.08 * (totalLen * 0.5));
  return dists.map((s) => baseY + maxH * smoothstep(0, 40, s) * smoothstep(0, 40, totalLen - s));
}

function buildOffsetLine(
  pts: readonly [number, number][],
  heights: readonly number[],
  offsetFromCenter: number,
  dashed: boolean,
): GeometryBuffers {
  const halfW = LINE_WIDTH * 0.5;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let sAccum = 0;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const segLen = Math.hypot(dx, dz);
    if (segLen < 1e-4) continue;

    const midS = sAccum + segLen * 0.5;
    sAccum += segLen;

    if (dashed && midS % CYCLE_LEN > DASH_LEN) {
      continue;
    }

    const nx = dz / segLen;
    const nz = -dx / segLen;
    const ya = heights[i] ?? 0.025;
    const yb = heights[i + 1] ?? 0.025;

    const cax = a[0] + nx * offsetFromCenter;
    const caz = a[1] + nz * offsetFromCenter;
    const cbx = b[0] + nx * offsetFromCenter;
    const cbz = b[1] + nz * offsetFromCenter;

    const base = positions.length / 3;
    positions.push(
      cax + nx * halfW, ya, caz + nz * halfW,
      cax - nx * halfW, ya, caz - nz * halfW,
      cbx + nx * halfW, yb, cbz + nz * halfW,
      cbx - nx * halfW, yb, cbz - nz * halfW,
    );
    for (let k = 0; k < 4; k += 1) {
      normals.push(0, 1, 0);
    }
    uvs.push(0, 0, 1, 0, 0, 1, 1, 1);
    indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint32Array(indices),
  };
}

/** Generate white (edge + dashed lane) and yellow (median) lane marking buffers for a road. */
export function buildRoadMarkings(road: WorldRoad): {
  white: GeometryBuffers[];
  yellow: GeometryBuffers[];
} {
  const white: GeometryBuffers[] = [];
  const yellow: GeometryBuffers[] = [];
  if (road.kind !== 'drivable' || road.points.length < 2 || road.width < 5) {
    return { white, yellow };
  }

  const pts = smoothPolyline(road.points, 1.5);
  if (pts.length < 2) return { white, yellow };
  const heights = computeHeights(pts, road);

  const halfW = road.width * 0.5;
  const edgeOff = Math.max(0.5, halfW - 0.4);
  white.push(buildOffsetLine(pts, heights, edgeOff, false));
  white.push(buildOffsetLine(pts, heights, -edgeOff, false));

  const totalLanes = Math.max(1, Math.round(road.width / 3.5));
  const lanesPerDir = road.oneway ? totalLanes : Math.floor(totalLanes / 2);

  if (!road.oneway && road.width >= 10) {
    yellow.push(buildOffsetLine(pts, heights, 0, false));
  }

  if (lanesPerDir >= 2) {
    const laneW = road.width / totalLanes;
    for (let l = 1; l < totalLanes; l += 1) {
      const off = -halfW + l * laneW;
      if (!road.oneway && road.width >= 10 && Math.abs(off) < 0.5) continue;
      white.push(buildOffsetLine(pts, heights, off, true));
    }
  }

  return { white, yellow };
}
