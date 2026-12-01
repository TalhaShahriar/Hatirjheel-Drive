import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import type { GameContext, System } from '../core/types';
import {
  buildCurbRibbons,
  buildDiscGeometry,
  buildRibbon,
  mergeBuffers,
  weldVertices,
  type GeometryBuffers,
} from './roadGeometry';
import type { WorldData, WorldRoad } from './worldData';

export interface LoopPose {
  x: number;
  y: number;
  z: number;
  headingRad: number;
}

const CHUNK_SIZE = 250;

let activeLoopRoads: WorldRoad[] = [];

function chunkKeyFor(x: number, z: number): string {
  return `${Math.floor(x / CHUNK_SIZE)},${Math.floor(z / CHUNK_SIZE)}`;
}

function toThreeGeometry(buf: GeometryBuffers): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(buf.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(buf.normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(buf.uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(buf.indices, 1));
  return geo;
}

/** Find the nearest point on any Hatirjheel loop road and its forward heading. */
export function nearestLoopPoint(x: number, z: number): LoopPose {
  let bestDistSq = Infinity;
  let bestX = x;
  let bestZ = z;
  let bestHeading = 0;

  for (const road of activeLoopRoads) {
    const pts = road.points;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const lenSq = dx * dx + dz * dz;
      const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / lenSq)) : 0;
      const px = a[0] + dx * t;
      const pz = a[1] + dz * t;
      const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestX = px;
        bestZ = pz;
        bestHeading = Math.atan2(-dx, -dz);
      }
    }
  }

  return { x: bestX, y: 1.0, z: bestZ, headingRad: bestHeading };
}

/** Return a pose along the main loop at fraction 0..1 (used for bookmarks). */
export function getLoopPointAtFraction(fraction: number): LoopPose {
  if (activeLoopRoads.length === 0) return { x: 0, y: 1, z: 0, headingRad: 0 };
  const idx = Math.min(
    activeLoopRoads.length - 1,
    Math.max(0, Math.floor(fraction * activeLoopRoads.length)),
  );
  const road = activeLoopRoads[idx]!;
  const a = road.points[0] ?? [0, 0];
  const b = road.points[Math.min(1, road.points.length - 1)] ?? a;
  return {
    x: a[0],
    y: 0.02,
    z: a[1],
    headingRad: Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])),
  };
}

export function getFirstLoopBridgePose(): LoopPose | null {
  for (const road of activeLoopRoads) {
    if (!road.bridge || road.points.length < 2) continue;
    const mid = Math.floor(road.points.length * 0.5);
    const a = road.points[mid]!;
    const b = road.points[Math.min(mid + 1, road.points.length - 1)]!;
    return {
      x: a[0],
      y: Math.max(1, road.layer) * 4,
      z: a[1],
      headingRad: Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])),
    };
  }
  return null;
}

interface ChunkBucket {
  roads: GeometryBuffers[];
  curbs: GeometryBuffers[];
  walkways: GeometryBuffers[];
}

/** Builds 250 m chunked road/curb/walkway meshes and Rapier trimesh colliders. */
export class RoadsSystem implements System {
  readonly name = 'roads';

  private readonly worldData: WorldData;
  private ctx: GameContext | null = null;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly colliders: RAPIER.Collider[] = [];
  private readonly bodies: RAPIER.RigidBody[] = [];

  constructor(worldData: WorldData) {
    this.worldData = worldData;
    activeLoopRoads = worldData.roads.filter((r) => r.loop);
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;

    // Sky gradient + lights + world-sized ground plane
    const t = config.testScene;
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 2;
    skyCanvas.height = 128;
    const c2d = skyCanvas.getContext('2d');
    if (c2d) {
      const grad = c2d.createLinearGradient(0, 0, 0, skyCanvas.height);
      grad.addColorStop(0, t.skyTopColor);
      grad.addColorStop(1, t.skyBottomColor);
      c2d.fillStyle = grad;
      c2d.fillRect(0, 0, skyCanvas.width, skyCanvas.height);
    }
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    ctx.scene.background = skyTex;

    ctx.scene.add(new THREE.AmbientLight(t.ambientColor, t.ambientIntensity));
    const sun = new THREE.DirectionalLight(t.sunColor, t.sunIntensity);
    sun.position.set(...t.sunPos);
    ctx.scene.add(sun);

    let minX = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxZ = -Infinity;
    for (const r of this.worldData.roads) {
      for (const p of r.points) {
        if (p[0] < minX) minX = p[0];
        if (p[1] < minZ) minZ = p[1];
        if (p[0] > maxX) maxX = p[0];
        if (p[1] > maxZ) maxZ = p[1];
      }
    }
    const groundW = Math.max(1000, maxX - minX + 600);
    const groundD = Math.max(1000, maxZ - minZ + 600);
    const groundGeo = new THREE.PlaneGeometry(groundW, groundD);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x243028, roughness: 0.95 });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set((minX + maxX) * 0.5, -0.05, (minZ + maxZ) * 0.5);
    ctx.scene.add(groundMesh);
    this.geometries.push(groundGeo);
    this.materials.push(groundMat);

    // Group roads into 250 m chunks and track 3-way+ intersections
    const chunks = new Map<string, ChunkBucket>();
    const getBucket = (key: string): ChunkBucket => {
      let b = chunks.get(key);
      if (!b) {
        b = { roads: [], curbs: [], walkways: [] };
        chunks.set(key, b);
      }
      return b;
    };

    const nodeHits = new Map<string, { x: number; z: number; count: number; maxHalfW: number }>();

    for (const road of this.worldData.roads) {
      if (road.points.length < 2) continue;
      const mid = road.points[Math.floor(road.points.length * 0.5)]!;
      const bucket = getBucket(chunkKeyFor(mid[0], mid[1]));

      if (road.kind === 'walkway') {
        const buf = buildRibbon(road.points, road.width, {
          baseY: 0.2,
          bridge: road.bridge,
          layer: road.layer,
          camber: false,
        });
        if (buf.indices.length > 0) bucket.walkways.push(buf);
      } else {
        const buf = buildRibbon(road.points, road.width, {
          baseY: 0.02,
          bridge: road.bridge,
          layer: road.layer,
          camber: true,
        });
        if (buf.indices.length > 0) bucket.roads.push(buf);

        if (road.loop) {
          const curbBuf = buildCurbRibbons(road.points, road.width, {
            baseY: 0.02,
            bridge: road.bridge,
            layer: road.layer,
          });
          if (curbBuf.indices.length > 0) bucket.curbs.push(curbBuf);
        }

        const first = road.points[0]!;
        const last = road.points[road.points.length - 1]!;
        for (const ep of [first, last]) {
          const k = `${Math.round(ep[0] * 10)},${Math.round(ep[1] * 10)}`;
          const entry = nodeHits.get(k);
          const halfW = road.width * 0.5;
          if (entry) {
            entry.count += 1;
            if (halfW > entry.maxHalfW) entry.maxHalfW = halfW;
          } else {
            nodeHits.set(k, { x: ep[0], z: ep[1], count: 1, maxHalfW: halfW });
          }
        }
      }
    }

    for (const node of nodeHits.values()) {
      if (node.count >= 3) {
        const disc = buildDiscGeometry(node.x, 0.02, node.z, node.maxHalfW + 1, 16);
        getBucket(chunkKeyFor(node.x, node.z)).roads.push(disc);
      }
    }

    const roadMat = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.85 });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.75 });
    const walkwayMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.9 });
    this.materials.push(roadMat, curbMat, walkwayMat);

    for (const bucket of chunks.values()) {
      const collisionParts: GeometryBuffers[] = [];

      if (bucket.roads.length > 0) {
        const merged = mergeBuffers(bucket.roads);
        collisionParts.push(merged);
        const geo = toThreeGeometry(merged);
        this.geometries.push(geo);
        ctx.scene.add(new THREE.Mesh(geo, roadMat));
      }
      if (bucket.curbs.length > 0) {
        const merged = mergeBuffers(bucket.curbs);
        collisionParts.push(merged);
        const geo = toThreeGeometry(merged);
        this.geometries.push(geo);
        ctx.scene.add(new THREE.Mesh(geo, curbMat));
      }
      if (bucket.walkways.length > 0) {
        const merged = mergeBuffers(bucket.walkways);
        collisionParts.push(merged);
        const geo = toThreeGeometry(merged);
        this.geometries.push(geo);
        ctx.scene.add(new THREE.Mesh(geo, walkwayMat));
      }

      if (collisionParts.length > 0) {
        const allCol = mergeBuffers(collisionParts);
        const welded = weldVertices(allCol.positions, allCol.indices);
        if (welded.indices.length >= 3) {
          const { body, collider } = ctx.physics.createStaticTrimesh(
            welded.vertices,
            welded.indices,
          );
          this.bodies.push(body);
          this.colliders.push(collider);
        }
      }
    }
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const c of this.colliders) this.ctx?.physics.remove(c);
    for (const b of this.bodies) this.ctx?.physics.remove(b);
  }
}
