export interface BakedAOData {
  data: Uint8Array;
  chunks: Record<string, { offset: number; count: number }>;
}

export interface ProbeData {
  cellSize: number;
  probes: Record<string, number>;
}

/** Load public/data/ao.bin + ao.json, returning null if missing. */
export async function loadBakedAO(): Promise<BakedAOData | null> {
  try {
    const base = import.meta.env.BASE_URL ?? '/';
    const prefix = base.endsWith('/') ? base : `${base}/`;
    const [idxRes, binRes] = await Promise.all([
      fetch(`${prefix}data/ao.json`),
      fetch(`${prefix}data/ao.bin`),
    ]);
    if (!idxRes.ok || !binRes.ok) return null;
    const idx = (await idxRes.json()) as { chunks: Record<string, { offset: number; count: number }> };
    const buf = await binRes.arrayBuffer();
    return { data: new Uint8Array(buf), chunks: idx.chunks };
  } catch {
    return null;
  }
}

/** Load public/data/probes.json, returning null if missing. */
export async function loadProbes(): Promise<ProbeData | null> {
  try {
    const base = import.meta.env.BASE_URL ?? '/';
    const prefix = base.endsWith('/') ? base : `${base}/`;
    const res = await fetch(`${prefix}data/probes.json`);
    if (!res.ok) return null;
    return (await res.json()) as ProbeData;
  } catch {
    return null;
  }
}

/** Bilinear sample of light-probe environmentIntensity multiplier (0.6..1.4). */
export function sampleProbeMultiplier(data: ProbeData | null, x: number, z: number): number {
  if (!data) return 1.0;
  const cs = data.cellSize;
  const gx = Math.floor(x / cs);
  const gz = Math.floor(z / cs);
  const fx = (x - gx * cs) / cs;
  const fz = (z - gz * cs) / cs;
  const get = (cx: number, cz: number): number => data.probes[`${cx},${cz}`] ?? 0.85;
  const a = get(gx, gz);
  const b = get(gx + 1, gz);
  const c = get(gx, gz + 1);
  const d = get(gx + 1, gz + 1);
  return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz;
}
