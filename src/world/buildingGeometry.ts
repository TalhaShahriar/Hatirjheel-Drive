import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import { makeRng } from '../core/rng';
import type { WorldBuilding } from './worldData';

export interface BuildingBuffers {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  colors: Float32Array;
  seeds: Float32Array;
  indices: Uint32Array;
}

export interface BuildingOBB {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  yawRad: number;
}

const FACADE_PALETTE: readonly [number, number, number][] = [
  [0.87, 0.85, 0.80], // off-white
  [0.87, 0.82, 0.64], // faded yellow
  [0.73, 0.80, 0.72], // pale green
  [0.68, 0.73, 0.76], // grey-blue
  [0.79, 0.65, 0.47], // ochre
];

function perpDistSq(
  p: readonly [number, number],
  a: readonly [number, number],
  b: readonly [number, number],
): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-8) {
    const px = p[0] - a[0];
    const pz = p[1] - a[1];
    return px * px + pz * pz;
  }
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / lenSq;
  const projX = a[0] + t * dx;
  const projZ = a[1] + t * dz;
  const rx = p[0] - projX;
  const rz = p[1] - projZ;
  return rx * rx + rz * rz;
}

function rdpSimplify(
  pts: readonly [number, number][],
  epsSq: number,
): [number, number][] {
  if (pts.length <= 3) return pts.map((p) => [p[0], p[1]]);
  let maxDistSq = 0;
  let maxIdx = 0;
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const dSq = perpDistSq(pts[i]!, first, last);
    if (dSq > maxDistSq) {
      maxDistSq = dSq;
      maxIdx = i;
    }
  }
  if (maxDistSq > epsSq) {
    const left = rdpSimplify(pts.slice(0, maxIdx + 1), epsSq);
    const right = rdpSimplify(pts.slice(maxIdx), epsSq);
    return [...left.slice(0, -1), ...right];
  }
  return [
    [first[0], first[1]],
    [last[0], last[1]],
  ];
}

export function polygonAreaXZ(ring: readonly [number, number][]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return sum * 0.5;
}

/** Remove duplicate/collinear vertices, simplify >maxVertices, and enforce outward CCW winding. */
export function cleanBuildingRing(
  rawRing: readonly [number, number][],
  maxVertices = config.buildings.maxRingVertices,
  minAreaSqM = config.buildings.minAreaSqM,
): { ring: [number, number][]; area: number } | null {
  const dedup: [number, number][] = [];
  for (const pt of rawRing) {
    const prev = dedup[dedup.length - 1];
    if (!prev || (pt[0] - prev[0]) ** 2 + (pt[1] - prev[1]) ** 2 > 0.0025) {
      dedup.push([pt[0], pt[1]]);
    }
  }
  if (dedup.length >= 2) {
    const first = dedup[0]!;
    const last = dedup[dedup.length - 1]!;
    if ((first[0] - last[0]) ** 2 + (first[1] - last[1]) ** 2 <= 0.0025) {
      dedup.pop();
    }
  }
  if (dedup.length < 3) return null;

  const cleaned: [number, number][] = [];
  for (let i = 0; i < dedup.length; i += 1) {
    const prev = dedup[(i - 1 + dedup.length) % dedup.length]!;
    const curr = dedup[i]!;
    const next = dedup[(i + 1) % dedup.length]!;
    if (perpDistSq(curr, prev, next) > 0.0025) {
      cleaned.push(curr);
    }
  }
  let ring = cleaned;
  if (ring.length < 3) return null;

  let eps = 0.25;
  while (ring.length > maxVertices && eps < 8) {
    const closed = [...ring, ring[0]!];
    const simplified = rdpSimplify(closed, eps * eps);
    simplified.pop();
    if (simplified.length >= 3) {
      ring = simplified;
    }
    eps *= 1.6;
  }
  if (ring.length > maxVertices) {
    const step = Math.ceil(ring.length / maxVertices);
    ring = ring.filter((_, idx) => idx % step === 0);
  }
  if (ring.length < 3) return null;

  const signed = polygonAreaXZ(ring);
  const absArea = Math.abs(signed);
  if (absArea < minAreaSqM) return null;

  // Negative signed area in XZ ensures (-dz, 0, dx) points outward from the building
  if (signed > 0) {
    ring.reverse();
  }
  return { ring, area: absArea };
}

/** Determine deterministic building height in meters, boosting buildings near the lake. */
export function computeBuildingHeight(building: WorldBuilding, distToLake: number): number {
  const b = config.buildings;
  let height: number;
  if (building.height !== null && building.height > 0) {
    height = building.height;
  } else if (building.levels !== null && building.levels > 0) {
    height = building.levels * b.floorHeight;
  } else {
    const rng = makeRng(config.seed + building.id);
    const span = b.maxFloorsDefault - b.minFloorsDefault + 1;
    let floors = b.minFloorsDefault + Math.floor(rng() * span);
    if (distToLake <= b.lakeBoostDist) {
      floors += 1 + Math.floor(rng() * (b.lakeBoostFloors * 2 - 1));
    }
    height = floors * b.floorHeight;
  }
  return Math.max(b.minHeight, Math.min(b.maxHeight, height));
}

export function computeBuildingColor(buildingId: number): [number, number, number] {
  const rng = makeRng(config.seed + buildingId * 7919);
  const base = FACADE_PALETTE[Math.floor(rng() * FACADE_PALETTE.length)]!;
  const bright = 0.9 + rng() * 0.2;
  const r = Math.min(1, Math.max(0.2, base[0] * bright + (rng() - 0.5) * 0.05));
  const g = Math.min(1, Math.max(0.2, base[1] * bright + (rng() - 0.5) * 0.05));
  const b = Math.min(1, Math.max(0.2, base[2] * bright + (rng() - 0.5) * 0.05));
  return [r, g, b];
}

/** Build extruded walls, 0.3 m parapet, and triangulated flat roof for one building. */
export function buildBuildingGeometry(
  ring: readonly [number, number][],
  height: number,
  color: readonly [number, number, number],
  buildingSeed: number,
): BuildingBuffers {
  const n = ring.length;
  const floorH = config.buildings.floorHeight;
  const parapetTop = height + config.buildings.parapetHeight;
  const vTop = parapetTop / floorH;
  const vRoof = height / floorH;

  const shapePts = ring.map((p) => new THREE.Vector2(p[0], p[1]));
  const roofTris = THREE.ShapeUtils.triangulateShape(shapePts, []);

  // Outer walls (4 verts, 2 tris per edge) + inner parapet (4 verts, 2 tris per edge) + roof (n verts)
  const wallVertCount = n * 4 * 2;
  const totalVerts = wallVertCount + n;
  const totalIndices = n * 6 * 2 + roofTris.length * 3;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);
  const seeds = new Float32Array(totalVerts);
  const indices = new Uint32Array(totalIndices);

  let vCursor = 0;
  let iCursor = 0;

  const pushVert = (
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    v: number,
  ): number => {
    const idx = vCursor++;
    positions[idx * 3] = x;
    positions[idx * 3 + 1] = y;
    positions[idx * 3 + 2] = z;
    normals[idx * 3] = nx;
    normals[idx * 3 + 1] = ny;
    normals[idx * 3 + 2] = nz;
    uvs[idx * 2] = u;
    uvs[idx * 2 + 1] = v;
    colors[idx * 3] = color[0];
    colors[idx * 3 + 1] = color[1];
    colors[idx * 3 + 2] = color[2];
    seeds[idx] = buildingSeed;
    return idx;
  };

  let perim = 0;
  for (let i = 0; i < n; i += 1) {
    const a = ring[i]!;
    const b = ring[(i + 1) % n]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const nx = len > 1e-5 ? -dz / len : 0;
    const nz = len > 1e-5 ? dx / len : 1;
    const u0 = perim / floorH;
    const u1 = (perim + len) / floorH;
    perim += len;

    // Outer wall
    const w0 = pushVert(a[0], 0, a[1], nx, 0, nz, u0, 0);
    const w1 = pushVert(b[0], 0, b[1], nx, 0, nz, u1, 0);
    const w2 = pushVert(b[0], parapetTop, b[1], nx, 0, nz, u1, vTop);
    const w3 = pushVert(a[0], parapetTop, a[1], nx, 0, nz, u0, vTop);
    indices[iCursor++] = w0;
    indices[iCursor++] = w1;
    indices[iCursor++] = w2;
    indices[iCursor++] = w0;
    indices[iCursor++] = w2;
    indices[iCursor++] = w3;

    // Inner parapet (inset 0.18 m to prevent z-fighting)
    const inset = 0.18;
    const axIn = a[0] - nx * inset;
    const azIn = a[1] - nz * inset;
    const bxIn = b[0] - nx * inset;
    const bzIn = b[1] - nz * inset;
    const p0 = pushVert(axIn, height, azIn, -nx, 0, -nz, u0, vRoof);
    const p1 = pushVert(bxIn, height, bzIn, -nx, 0, -nz, u1, vRoof);
    const p2 = pushVert(bxIn, parapetTop, bzIn, -nx, 0, -nz, u1, vTop);
    const p3 = pushVert(axIn, parapetTop, azIn, -nx, 0, -nz, u0, vTop);
    indices[iCursor++] = p0;
    indices[iCursor++] = p2;
    indices[iCursor++] = p1;
    indices[iCursor++] = p0;
    indices[iCursor++] = p3;
    indices[iCursor++] = p2;
  }

  const roofStart = vCursor;
  for (let i = 0; i < n; i += 1) {
    const pt = ring[i]!;
    pushVert(pt[0], height, pt[1], 0, 1, 0, pt[0] * 0.25, pt[1] * 0.25);
  }
  for (const tri of roofTris) {
    const ia = tri[0]!;
    const ib = tri[1]!;
    const ic = tri[2]!;
    const pa = ring[ia]!;
    const pb = ring[ib]!;
    const pc = ring[ic]!;
    // Ensure upward +Y normal: (pb - pa) x (pc - pa) has y = (pb.z - pa.z)*(pc.x - pa.x) - (pb.x - pa.x)*(pc.z - pa.z)
    const crossY = (pb[1] - pa[1]) * (pc[0] - pa[0]) - (pb[0] - pa[0]) * (pc[1] - pa[1]);
    if (crossY >= 0) {
      indices[iCursor++] = roofStart + ia;
      indices[iCursor++] = roofStart + ib;
      indices[iCursor++] = roofStart + ic;
    } else {
      indices[iCursor++] = roofStart + ia;
      indices[iCursor++] = roofStart + ic;
      indices[iCursor++] = roofStart + ib;
    }
  }

  return { positions, normals, uvs, colors, seeds, indices };
}

/** Merge multiple BuildingBuffers into a single draw-call buffer. */
export function mergeBuildingBuffers(parts: readonly BuildingBuffers[]): BuildingBuffers {
  let vertTotal = 0;
  let idxTotal = 0;
  for (const p of parts) {
    vertTotal += p.positions.length / 3;
    idxTotal += p.indices.length;
  }
  const positions = new Float32Array(vertTotal * 3);
  const normals = new Float32Array(vertTotal * 3);
  const uvs = new Float32Array(vertTotal * 2);
  const colors = new Float32Array(vertTotal * 3);
  const seeds = new Float32Array(vertTotal);
  const indices = new Uint32Array(idxTotal);

  let vOffset = 0;
  let iOffset = 0;
  for (const p of parts) {
    positions.set(p.positions, vOffset * 3);
    normals.set(p.normals, vOffset * 3);
    uvs.set(p.uvs, vOffset * 2);
    colors.set(p.colors, vOffset * 3);
    seeds.set(p.seeds, vOffset);
    for (let i = 0; i < p.indices.length; i += 1) {
      indices[iOffset + i] = p.indices[i]! + vOffset;
    }
    vOffset += p.positions.length / 3;
    iOffset += p.indices.length;
  }
  return { positions, normals, uvs, colors, seeds, indices };
}

function convexHull2D(points: readonly [number, number][]): [number, number][] {
  const sorted = [...points].sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));
  if (sorted.length <= 2) return sorted;
  const cross = (o: [number, number], a: [number, number], b: [number, number]): number =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

  const lower: [number, number][] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: [number, number][] = [];
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const p = sorted[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

/** Minimum-area oriented bounding box of a 2D footprint in XZ. */
export function computeMinimumAreaOBB(ring: readonly [number, number][]): BuildingOBB {
  const hull = convexHull2D(ring);
  let bestArea = Infinity;
  let best: BuildingOBB = { cx: ring[0]![0], cz: ring[0]![1], halfW: 1, halfD: 1, yawRad: 0 };

  for (let i = 0; i < hull.length; i += 1) {
    const a = hull[i]!;
    const b = hull[(i + 1) % hull.length]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 1e-5) continue;
    const ux = dx / len;
    const uz = dz / len;
    const vx = -uz;
    const vz = ux;

    let minU = Infinity;
    let maxU = -Infinity;
    let minV = Infinity;
    let maxV = -Infinity;
    for (const p of hull) {
      const pu = p[0] * ux + p[1] * uz;
      const pv = p[0] * vx + p[1] * vz;
      if (pu < minU) minU = pu;
      if (pu > maxU) maxU = pu;
      if (pv < minV) minV = pv;
      if (pv > maxV) maxV = pv;
    }
    const w = maxU - minU;
    const d = maxV - minV;
    const area = w * d;
    if (area < bestArea) {
      bestArea = area;
      const cu = (minU + maxU) * 0.5;
      const cv = (minV + maxV) * 0.5;
      best = {
        cx: cu * ux + cv * vx,
        cz: cu * uz + cv * vz,
        halfW: Math.max(0.25, w * 0.5),
        halfD: Math.max(0.25, d * 0.5),
        yawRad: Math.atan2(-uz, ux),
      };
    }
  }
  return best;
}
