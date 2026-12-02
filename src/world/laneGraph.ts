import type { WorldData, WorldRoad } from './worldData';

export interface LanePoint {
  x: number;
  y: number;
  z: number;
  s: number;
}

export interface Lane {
  id: number;
  points: LanePoint[];
  length: number;
  successors: number[];
}

export interface LaneGraph {
  lanes: Lane[];
  sampleAt(laneId: number, dist: number, outPos: { x: number; y: number; z: number; yaw: number }): void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function bridgeElevation(s: number, totalLen: number, layer: number): number {
  if (totalLen <= 0 || layer <= 0) return 0.02;
  let maxH = layer * 6;
  if (totalLen < 80) maxH *= totalLen / 80;
  const slopeCap = 0.08 * (totalLen * 0.5);
  if (maxH > slopeCap) maxH = slopeCap;
  return 0.02 + maxH * smoothstep(0, 40, s) * smoothstep(0, 40, totalLen - s);
}

function buildOffsetLane(
  pts: readonly [number, number][],
  offset: number,
  bridge: boolean,
  layer: number,
): LanePoint[] {
  const rawS: number[] = [0];
  let totalLen = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    totalLen += Math.hypot(b[0] - a[0], b[1] - a[1]);
    rawS.push(totalLen);
  }

  const out: LanePoint[] = [];
  let laneS = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const prev = pts[Math.max(0, i - 1)]!;
    const next = pts[Math.min(pts.length - 1, i + 1)]!;
    const dx = next[0] - prev[0];
    const dz = next[1] - prev[1];
    const len = Math.hypot(dx, dz);
    // Right-hand side in XZ when walking forward: (-dz, dx) is left, (dz, -dx) is right
    const rx = len > 1e-5 ? dz / len : 0;
    const rz = len > 1e-5 ? -dx / len : 0;
    const x = pts[i]![0] + rx * offset;
    const z = pts[i]![1] + rz * offset;
    const y = bridge ? bridgeElevation(rawS[i]!, totalLen, layer) : 0.02;
    if (i > 0) {
      const p = out[i - 1]!;
      laneS += Math.hypot(x - p.x, z - p.z);
    }
    out.push({ x, y, z, s: laneS });
  }
  return out;
}

/** Build a directed lane graph from all drivable roads in worldData. */
export function buildLaneGraph(worldData: WorldData): LaneGraph {
  const lanes: Lane[] = [];

  const pushLane = (pts: readonly [number, number][], offset: number, road: WorldRoad): void => {
    if (pts.length < 2) return;
    const lPts = buildOffsetLane(pts, offset, road.bridge, road.layer);
    const len = lPts[lPts.length - 1]!.s;
    if (len < 2) return;
    lanes.push({ id: lanes.length, points: lPts, length: len, successors: [] });
  };

  for (const road of worldData.roads) {
    if (road.kind !== 'drivable' || road.points.length < 2) continue;
    const wide = road.width >= 12;
    if (road.oneway) {
      if (wide) {
        pushLane(road.points, -road.width * 0.2, road);
        pushLane(road.points, road.width * 0.2, road);
      } else {
        pushLane(road.points, 0, road);
      }
    } else {
      const rev = [...road.points].reverse();
      if (wide) {
        pushLane(road.points, road.width * 0.15, road);
        pushLane(road.points, road.width * 0.35, road);
        pushLane(rev, road.width * 0.15, road);
        pushLane(rev, road.width * 0.35, road);
      } else {
        pushLane(road.points, road.width * 0.25, road);
        pushLane(rev, road.width * 0.25, road);
      }
    }
  }

  // Spatial hash of lane start points (8 m cell)
  const cell = 8;
  const startGrid = new Map<string, number[]>();
  for (const lane of lanes) {
    const p = lane.points[0]!;
    const key = `${Math.floor(p.x / cell)},${Math.floor(p.z / cell)}`;
    let list = startGrid.get(key);
    if (!list) {
      list = [];
      startGrid.set(key, list);
    }
    list.push(lane.id);
  }

  for (const lane of lanes) {
    const end = lane.points[lane.points.length - 1]!;
    const cx = Math.floor(end.x / cell);
    const cz = Math.floor(end.z / cell);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        const candidates = startGrid.get(`${cx + dx},${cz + dz}`);
        if (!candidates) continue;
        for (const cid of candidates) {
          if (cid === lane.id) continue;
          const st = lanes[cid]!.points[0]!;
          if ((end.x - st.x) ** 2 + (end.z - st.z) ** 2 <= 64) {
            lane.successors.push(cid);
          }
        }
      }
    }
  }

  return {
    lanes,
    sampleAt(laneId: number, dist: number, outPos: { x: number; y: number; z: number; yaw: number }): void {
      const lane = lanes[laneId];
      if (!lane || lane.points.length < 2) return;
      const d = Math.max(0, Math.min(lane.length, dist));
      const pts = lane.points;
      let lo = 0;
      let hi = pts.length - 2;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (pts[mid]!.s <= d) lo = mid;
        else hi = mid - 1;
      }
      const a = pts[lo]!;
      const b = pts[lo + 1]!;
      const segLen = b.s - a.s;
      const t = segLen > 1e-5 ? (d - a.s) / segLen : 0;
      outPos.x = a.x + (b.x - a.x) * t;
      outPos.y = a.y + (b.y - a.y) * t;
      outPos.z = a.z + (b.z - a.z) * t;
      outPos.yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z));
    },
  };
}
