export interface WorldOrigin {
  lat: number;
  lon: number;
}

export interface WorldBbox {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface WorldLake {
  outer: [number, number][];
  holes: [number, number][][];
}

export interface WorldRoad {
  id: number;
  kind: 'drivable' | 'walkway';
  highway: string;
  name: string | null;
  width: number;
  oneway: boolean;
  bridge: boolean;
  layer: number;
  loop: boolean;
  points: [number, number][];
}

export interface WorldBuilding {
  id: number;
  ring: [number, number][];
  levels: number | null;
  height: number | null;
}

export interface WorldLoop {
  roadIds: number[];
  lengthMeters: number;
  spawn: {
    x: number;
    z: number;
    headingRad: number;
  };
}

export interface WorldData {
  meta: {
    origin: WorldOrigin;
    bbox: WorldBbox;
    generatedAt: string;
  };
  lakes: WorldLake[];
  roads: WorldRoad[];
  buildings: WorldBuilding[];
  lamps: [number, number][];
  trees: [number, number][];
  loop: WorldLoop;
}

/** Fetch and validate /data/world.json respecting Vite's BASE_URL. */
export async function loadWorldData(): Promise<WorldData> {
  const base = import.meta.env.BASE_URL ?? '/';
  const url = `${base.endsWith('/') ? base : `${base}/`}data/world.json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load ${url}: HTTP ${res.status}`);
  }
  const data = (await res.json()) as Partial<WorldData>;
  if (
    !data ||
    !Array.isArray(data.lakes) ||
    !Array.isArray(data.roads) ||
    !Array.isArray(data.buildings) ||
    !data.loop?.spawn
  ) {
    throw new Error('Invalid world.json schema');
  }
  return data as WorldData;
}
