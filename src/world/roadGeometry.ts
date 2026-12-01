export interface RibbonOptions {
  baseY?: number;
  bridge?: boolean;
  layer?: number;
  camber?: boolean;
  rampEnds?: boolean;
}

export interface GeometryBuffers {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function catmullRomCentripetal(
  p0: readonly [number, number],
  p1: readonly [number, number],
  p2: readonly [number, number],
  p3: readonly [number, number],
  tNorm: number,
): [number, number] {
  const dist = (a: readonly [number, number], b: readonly [number, number]): number =>
    Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));

  const t0 = 0;
  const t1 = t0 + dist(p0, p1);
  const t2 = t1 + dist(p1, p2);
  const t3 = t2 + dist(p2, p3);
  const t = t1 + (t2 - t1) * tNorm;

  const lerp2 = (
    a: readonly [number, number],
    b: readonly [number, number],
    ta: number,
    tb: number,
  ): [number, number] => {
    const w = (t - ta) / Math.max(1e-6, tb - ta);
    return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w];
  };

  const a1 = lerp2(p0, p1, t0, t1);
  const a2 = lerp2(p1, p2, t1, t2);
  const a3 = lerp2(p2, p3, t2, t3);
  const b1 = lerp2(a1, a2, t0, t2);
  const b2 = lerp2(a2, a3, t1, t3);
  return lerp2(b1, b2, t1, t2);
}

/** Smooth polyline with centripetal Catmull-Rom at ~1 m spacing. */
export function smoothPolyline(points: readonly [number, number][], spacing = 1): [number, number][] {
  if (points.length < 2) return points.slice();
  const out: [number, number][] = [];
  const first = points[0]!;
  out.push([first[0], first[1]]);

  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(points.length - 1, i + 2)]!;
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(1, Math.round(segLen / spacing));
    for (let s = 1; s <= steps; s += 1) {
      out.push(catmullRomCentripetal(p0, p1, p2, p3, s / steps));
    }
  }
  return out;
}

function computeMiterNormals(pts: readonly [number, number][], halfW: number): [number, number, number][] {
  const n = pts.length;
  const result: [number, number, number][] = [];
  const maxMiter = halfW * 2.0;

  for (let i = 0; i < n; i += 1) {
    const prev = pts[Math.max(0, i - 1)]!;
    const curr = pts[i]!;
    const next = pts[Math.min(n - 1, i + 1)]!;

    let tx1 = curr[0] - prev[0];
    let tz1 = curr[1] - prev[1];
    const l1 = Math.hypot(tx1, tz1);
    if (l1 > 1e-6) {
      tx1 /= l1;
      tz1 /= l1;
    }

    let tx2 = next[0] - curr[0];
    let tz2 = next[1] - curr[1];
    const l2 = Math.hypot(tx2, tz2);
    if (l2 > 1e-6) {
      tx2 /= l2;
      tz2 /= l2;
    }

    if (l1 <= 1e-6) {
      tx1 = tx2;
      tz1 = tz2;
    } else if (l2 <= 1e-6) {
      tx2 = tx1;
      tz2 = tz1;
    }

    // Left normal in XZ (+X east, +Z south): (tz, -tx)
    const nx1 = tz1;
    const nz1 = -tx1;
    const nx2 = tz2;
    const nz2 = -tx2;

    let mx = nx1 + nx2;
    let mz = nz1 + nz2;
    const ml = Math.hypot(mx, mz);
    if (ml < 1e-5) {
      result.push([nx1, nz1, halfW]);
      continue;
    }
    mx /= ml;
    mz /= ml;
    const dot = Math.max(0.25, mx * nx1 + mz * nz1);
    const miterLen = Math.min(maxMiter, halfW / dot);
    result.push([mx, mz, miterLen]);
  }
  return result;
}

function computeBridgeHeights(pts: readonly [number, number][], options: RibbonOptions): number[] {
  const baseY = options.baseY ?? 0.02;
  const dists: number[] = [0];
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    dists.push((dists[i - 1] ?? 0) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const totalLen = dists[dists.length - 1] ?? 0;

  if (!options.bridge || totalLen < 1) {
    if (options.rampEnds && totalLen >= 2) {
      return dists.map((s) => {
        const ramp = Math.min(1, s / 1) * Math.min(1, (totalLen - s) / 1);
        return 0.02 + (baseY - 0.02) * ramp;
      });
    }
    return dists.map(() => baseY);
  }

  const layer = Math.max(1, options.layer ?? 1);
  let maxH = layer * 6;
  if (totalLen < 80) {
    maxH *= totalLen / 80;
  }
  maxH = Math.min(maxH, 0.08 * (totalLen * 0.5));

  return dists.map(
    (s) => baseY + maxH * smoothstep(0, 40, s) * smoothstep(0, 40, totalLen - s),
  );
}

/** Build a road ribbon with Catmull-Rom smoothing, miter joins, camber, and bridge ramps. */
export function buildRibbon(
  points: readonly [number, number][],
  width: number,
  options: RibbonOptions = {},
): GeometryBuffers {
  const pts = smoothPolyline(points, 1);
  const n = pts.length;
  if (n < 2) {
    return {
      positions: new Float32Array(0),
      normals: new Float32Array(0),
      uvs: new Float32Array(0),
      indices: new Uint32Array(0),
    };
  }

  const halfW = width * 0.5;
  const miters = computeMiterNormals(pts, halfW);
  const heights = computeBridgeHeights(pts, options);
  const useCamber = options.camber ?? true;
  const cols = useCamber ? 4 : 2;
  const drop = useCamber ? 0.06 : 0;

  const positions = new Float32Array(n * cols * 3);
  const normals = new Float32Array(n * cols * 3);
  const uvs = new Float32Array(n * cols * 2);
  const indices = new Uint32Array((n - 1) * (cols - 1) * 6);

  let sAccum = 0;
  for (let i = 0; i < n; i += 1) {
    const p = pts[i]!;
    if (i > 0) {
      const prev = pts[i - 1]!;
      sAccum += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    }
    const v = sAccum / 4;
    const [mx, mz, mLen] = miters[i]!;
    const y = heights[i] ?? 0.02;

    const offsets = useCamber
      ? [
          { f: 1.0, dy: -drop, u: 0 },
          { f: 0.7, dy: 0, u: 0.15 },
          { f: -0.7, dy: 0, u: 0.85 },
          { f: -1.0, dy: -drop, u: 1 },
        ]
      : [
          { f: 1.0, dy: 0, u: 0 },
          { f: -1.0, dy: 0, u: 1 },
        ];

    for (let c = 0; c < cols; c += 1) {
      const o = offsets[c]!;
      const vi = i * cols + c;
      positions[vi * 3] = p[0] + mx * mLen * o.f;
      positions[vi * 3 + 1] = y + o.dy;
      positions[vi * 3 + 2] = p[1] + mz * mLen * o.f;
      normals[vi * 3] = 0;
      normals[vi * 3 + 1] = 1;
      normals[vi * 3 + 2] = 0;
      uvs[vi * 2] = o.u;
      uvs[vi * 2 + 1] = v;
    }
  }

  let idx = 0;
  for (let i = 0; i < n - 1; i += 1) {
    for (let c = 0; c < cols - 1; c += 1) {
      const a = i * cols + c;
      const b = a + 1;
      const d = (i + 1) * cols + c;
      const e = d + 1;
      indices[idx++] = a;
      indices[idx++] = d;
      indices[idx++] = b;
      indices[idx++] = b;
      indices[idx++] = d;
      indices[idx++] = e;
    }
  }

  return { positions, normals, uvs, indices };
}

/** Build raised 0.12m high x 0.25m wide curbs along both edges of a loop road. */
export function buildCurbRibbons(
  points: readonly [number, number][],
  roadWidth: number,
  options: RibbonOptions = {},
): GeometryBuffers {
  const pts = smoothPolyline(points, 1);
  const n = pts.length;
  if (n < 2) {
    return {
      positions: new Float32Array(0),
      normals: new Float32Array(0),
      uvs: new Float32Array(0),
      indices: new Uint32Array(0),
    };
  }

  const halfW = roadWidth * 0.5;
  const curbW = 0.25;
  const curbH = 0.12;
  const miters = computeMiterNormals(pts, halfW);
  const heights = computeBridgeHeights(pts, options);

  const parts: GeometryBuffers[] = [];
  for (const sign of [1, -1]) {
    const positions = new Float32Array(n * 4 * 3);
    const normals = new Float32Array(n * 4 * 3);
    const uvs = new Float32Array(n * 4 * 2);
    const indices = new Uint32Array((n - 1) * 12);

    let sAccum = 0;
    for (let i = 0; i < n; i += 1) {
      const p = pts[i]!;
      if (i > 0) {
        const prev = pts[i - 1]!;
        sAccum += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      }
      const [mx, mz, mLen] = miters[i]!;
      const yBase = (heights[i] ?? 0.02) - 0.04;
      const innerOff = sign * mLen;
      const outerOff = sign * (mLen + curbW);

      const verts: [number, number, number][] = [
        [p[0] + mx * innerOff, yBase, p[1] + mz * innerOff],
        [p[0] + mx * innerOff, yBase + curbH, p[1] + mz * innerOff],
        [p[0] + mx * outerOff, yBase + curbH, p[1] + mz * outerOff],
        [p[0] + mx * outerOff, yBase, p[1] + mz * outerOff],
      ];

      for (let c = 0; c < 4; c += 1) {
        const vi = i * 4 + c;
        const v = verts[c]!;
        positions[vi * 3] = v[0];
        positions[vi * 3 + 1] = v[1];
        positions[vi * 3 + 2] = v[2];
        normals[vi * 3] = 0;
        normals[vi * 3 + 1] = 1;
        normals[vi * 3 + 2] = 0;
        uvs[vi * 2] = c / 3;
        uvs[vi * 2 + 1] = sAccum / 2;
      }
    }

    let idx = 0;
    for (let i = 0; i < n - 1; i += 1) {
      for (let c = 0; c < 3; c += 1) {
        const a = i * 4 + c;
        const b = a + 1;
        const d = (i + 1) * 4 + c;
        const e = d + 1;
        if (sign > 0) {
          indices[idx++] = a;
          indices[idx++] = b;
          indices[idx++] = d;
          indices[idx++] = b;
          indices[idx++] = e;
          indices[idx++] = d;
        } else {
          indices[idx++] = a;
          indices[idx++] = d;
          indices[idx++] = b;
          indices[idx++] = b;
          indices[idx++] = d;
          indices[idx++] = e;
        }
      }
    }
    parts.push({ positions, normals, uvs, indices });
  }

  return mergeBuffers(parts);
}

/** Build a flat filled disc in XZ at y for 3-way+ intersections. */
export function buildDiscGeometry(
  cx: number,
  y: number,
  cz: number,
  radius: number,
  segments = 16,
): GeometryBuffers {
  const positions = new Float32Array((segments + 1) * 3);
  const normals = new Float32Array((segments + 1) * 3);
  const uvs = new Float32Array((segments + 1) * 2);
  const indices = new Uint32Array(segments * 3);

  positions[0] = cx;
  positions[1] = y;
  positions[2] = cz;
  normals[1] = 1;
  uvs[0] = 0.5;
  uvs[1] = 0.5;

  for (let i = 0; i < segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    const vi = i + 1;
    positions[vi * 3] = cx + Math.cos(a) * radius;
    positions[vi * 3 + 1] = y;
    positions[vi * 3 + 2] = cz + Math.sin(a) * radius;
    normals[vi * 3 + 1] = 1;
    uvs[vi * 2] = 0.5 + 0.5 * Math.cos(a);
    uvs[vi * 2 + 1] = 0.5 + 0.5 * Math.sin(a);

    const next = i + 1 < segments ? i + 2 : 1;
    indices[i * 3] = 0;
    indices[i * 3 + 1] = next;
    indices[i * 3 + 2] = vi;
  }

  return { positions, normals, uvs, indices };
}

/** Merge multiple GeometryBuffers into one. */
export function mergeBuffers(parts: readonly GeometryBuffers[]): GeometryBuffers {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const p of parts) {
    totalVerts += p.positions.length / 3;
    totalIdx += p.indices.length;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIdx);

  let vOffset = 0;
  let iOffset = 0;
  for (const p of parts) {
    positions.set(p.positions, vOffset * 3);
    normals.set(p.normals, vOffset * 3);
    uvs.set(p.uvs, vOffset * 2);
    for (let i = 0; i < p.indices.length; i += 1) {
      indices[iOffset + i] = (p.indices[i] ?? 0) + vOffset;
    }
    vOffset += p.positions.length / 3;
    iOffset += p.indices.length;
  }

  return { positions, normals, uvs, indices };
}

/** Weld vertices within 1 cm (0.01 m) for clean Rapier trimesh collision. */
export function weldVertices(
  positions: Float32Array,
  indices: Uint32Array,
): { vertices: Float32Array; indices: Uint32Array } {
  const map = new Map<string, number>();
  const newVerts: number[] = [];
  const remap = new Uint32Array(positions.length / 3);

  for (let i = 0; i < positions.length / 3; i += 1) {
    const x = positions[i * 3] ?? 0;
    const y = positions[i * 3 + 1] ?? 0;
    const z = positions[i * 3 + 2] ?? 0;
    const key = `${Math.round(x * 100)},${Math.round(y * 100)},${Math.round(z * 100)}`;
    let idx = map.get(key);
    if (idx === undefined) {
      idx = newVerts.length / 3;
      map.set(key, idx);
      newVerts.push(x, y, z);
    }
    remap[i] = idx;
  }

  const weldedIndices = new Uint32Array(indices.length);
  for (let i = 0; i < indices.length; i += 1) {
    weldedIndices[i] = remap[indices[i] ?? 0] ?? 0;
  }

  return { vertices: new Float32Array(newVerts), indices: weldedIndices };
}
