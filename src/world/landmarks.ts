import * as THREE from 'three/webgpu';
import { cos, float, time, vec3 } from 'three/tsl';
import type { GameContext, System } from '../core/types';
import { loadGLTF } from '../render/loaders';
import { getLoopPointAtFraction } from './roads';
import type { WorldData, WorldRoad } from './worldData';

export interface LandmarkEntry {
  id: string;
  model: string | null;
  type: 'bridge' | 'amphitheatre' | 'gate' | 'other';
  position: [number, number, number];
  rotationY: number;
  scale: number;
  hideRoadBetween?: { roadId: number; from: number; to: number };
}

export interface LandmarkInstance {
  entry: LandmarkEntry;
  object: THREE.Object3D;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function bridgeDeckY(s: number, totalLen: number, layer: number): number {
  if (totalLen <= 0 || layer <= 0) return 0.02;
  let maxH = layer * 6;
  if (totalLen < 80) maxH *= totalLen / 80;
  const slopeCap = 0.08 * (totalLen * 0.5);
  if (maxH > slopeCap) maxH = slopeCap;
  return 0.02 + maxH * smoothstep(0, 40, s) * smoothstep(0, 40, totalLen - s);
}

/** Landmarks system: loads public/data/landmarks.json and builds procedural bridges, amphitheatre, and start gate. */
export class LandmarksSystem implements System {
  readonly name = 'landmarks';

  private ctx: GameContext | null = null;
  private readonly worldData: WorldData;
  private readonly instances: LandmarkInstance[] = [];
  private readonly bridgeLights: [number, number, number][] = [];
  private readonly disposables: { dispose(): void }[] = [];
  private readonly root = new THREE.Group();

  constructor(worldData: WorldData) {
    this.worldData = worldData;
  }

  getLandmarks(): LandmarkInstance[] {
    return this.instances;
  }

  getBridgeLightPositions(): [number, number, number][] {
    return this.bridgeLights;
  }

  async init(ctx: GameContext): Promise<void> {
    this.ctx = ctx;
    ctx.scene.add(this.root);

    let entries: LandmarkEntry[] = [];
    try {
      const base = import.meta.env.BASE_URL ?? '/';
      const url = `${base.endsWith('/') ? base : `${base}/`}data/landmarks.json`;
      const res = await fetch(url);
      if (res.ok) entries = (await res.json()) as LandmarkEntry[];
    } catch {
      entries = [];
    }

    // 1. Procedural bridges for each bridge=true loop road
    const hasCustomBridge = entries.some((e) => e.type === 'bridge' && e.model);
    if (!hasCustomBridge) {
      this.buildProceduralBridges();
    }

    // 2. Load JSON entries
    for (const entry of entries) {
      let obj: THREE.Object3D | null = null;
      if (entry.model) {
        try {
          const gltf = await loadGLTF(entry.model);
          obj = gltf.scene;
        } catch {
          obj = null;
        }
      }
      if (!obj) {
        if (entry.type === 'gate') {
          obj = this.buildStartGate(entry);
        } else if (entry.type === 'amphitheatre') {
          obj = this.buildAmphitheatre(entry);
        } else {
          obj = new THREE.Group();
        }
      }
      obj.position.set(entry.position[0], entry.position[1], entry.position[2]);
      obj.rotation.y = entry.rotationY;
      obj.scale.setScalar(entry.scale);
      this.root.add(obj);
      this.instances.push({ entry, object: obj });
    }
  }

  private buildProceduralBridges(): void {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x2b303a, roughness: 0.4, metalness: 0.7 });
    const concMat = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.9 });
    // Slowly color-cycling TSL LED strip (period 20 s, saturation 0.8, intensity 2.5)
    const ledMat = new THREE.MeshBasicNodeMaterial();
    const phase = time.mul((Math.PI * 2) / 20);
    const rgb = vec3(
      cos(phase).mul(0.4).add(0.6),
      cos(phase.add(2.094)).mul(0.4).add(0.6),
      cos(phase.add(4.188)).mul(0.4).add(0.6),
    );
    ledMat.colorNode = rgb.mul(float(2.5));
    this.disposables.push(steelMat, concMat, ledMat);

    const hangerGeo = new THREE.CylinderGeometry(0.05, 0.05, 1, 6);
    const pierGeo = new THREE.CylinderGeometry(0.55, 0.7, 6, 8);
    this.disposables.push(hangerGeo, pierGeo);

    for (const road of this.worldData.roads) {
      if (!road.bridge || !road.loop || road.points.length < 2) continue;
      this.buildSingleBridge(road, steelMat, concMat, ledMat, hangerGeo, pierGeo);
    }
  }

  private buildSingleBridge(
    road: WorldRoad,
    steelMat: THREE.Material,
    concMat: THREE.Material,
    ledMat: THREE.Material,
    hangerGeo: THREE.CylinderGeometry,
    pierGeo: THREE.CylinderGeometry,
  ): void {
    const pts = road.points;
    const cumS: number[] = [0];
    let totalLen = 0;
    for (let i = 1; i < pts.length; i += 1) {
      totalLen += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
      cumS.push(totalLen);
    }
    if (totalLen < 20) return;

    const halfW = road.width * 0.5 + 0.45;
    const leftArchPts: THREE.Vector3[] = [];
    const rightArchPts: THREE.Vector3[] = [];
    const leftLedPts: THREE.Vector3[] = [];
    const rightLedPts: THREE.Vector3[] = [];

    for (let i = 0; i < pts.length; i += 1) {
      const prev = pts[Math.max(0, i - 1)]!;
      const next = pts[Math.min(pts.length - 1, i + 1)]!;
      const dx = next[0] - prev[0];
      const dz = next[1] - prev[1];
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      const s = cumS[i]!;
      const t = s / totalLen;
      const deckY = bridgeDeckY(s, totalLen, road.layer);
      const archY = deckY + 6.0 * 4 * t * (1 - t);
      const p = pts[i]!;

      leftArchPts.push(new THREE.Vector3(p[0] + nx * halfW, archY, p[1] + nz * halfW));
      rightArchPts.push(new THREE.Vector3(p[0] - nx * halfW, archY, p[1] - nz * halfW));
      leftLedPts.push(new THREE.Vector3(p[0] + nx * (halfW - 0.1), deckY - 0.35, p[1] + nz * (halfW - 0.1)));
      rightLedPts.push(new THREE.Vector3(p[0] - nx * (halfW - 0.1), deckY - 0.35, p[1] - nz * (halfW - 0.1)));

      if (i % 4 === 0) {
        this.bridgeLights.push([p[0], deckY - 0.35, p[1]]);
      }
    }

    const addTube = (curvePts: THREE.Vector3[], radius: number, mat: THREE.Material): void => {
      const curve = new THREE.CatmullRomCurve3(curvePts);
      const geo = new THREE.TubeGeometry(curve, Math.min(48, curvePts.length * 2), radius, 4, false);
      this.disposables.push(geo);
      this.root.add(new THREE.Mesh(geo, mat));
    };

    addTube(leftArchPts, 0.28, steelMat);
    addTube(rightArchPts, 0.28, steelMat);
    addTube(leftLedPts, 0.08, ledMat);
    addTube(rightLedPts, 0.08, ledMat);

    // Hangers every ~6 m & piers every ~25 m
    let nextHanger = 6;
    let nextPier = 12;
    for (let i = 0; i < pts.length; i += 1) {
      const s = cumS[i]!;
      const t = s / totalLen;
      const deckY = bridgeDeckY(s, totalLen, road.layer);
      const archH = 6.0 * 4 * t * (1 - t);
      if (s >= nextHanger && archH > 0.4) {
        nextHanger = s + 6;
        const la = leftArchPts[i]!;
        const ra = rightArchPts[i]!;
        for (const a of [la, ra]) {
          const h = new THREE.Mesh(hangerGeo, steelMat);
          h.position.set(a.x, deckY + archH * 0.5, a.z);
          h.scale.set(1, archH, 1);
          this.root.add(h);
        }
      }
      if (s >= nextPier) {
        nextPier = s + 25;
        const p = pts[i]!;
        const pier = new THREE.Mesh(pierGeo, concMat);
        pier.position.set(p[0], deckY * 0.5 - 1.5, p[1]);
        this.root.add(pier);
      }
    }
  }

  private buildAmphitheatre(entry: LandmarkEntry): THREE.Group {
    const group = new THREE.Group();
    if (entry.position[0] === 0 && entry.position[2] === 0) {
      const pose = getLoopPointAtFraction(0.6);
      const nx = Math.cos(pose.headingRad);
      const nz = -Math.sin(pose.headingRad);
      entry.position = [pose.x + nx * 24, 0, pose.z + nz * 24];
      entry.rotationY = pose.headingRad;
    }

    const concMat = new THREE.MeshStandardMaterial({ color: 0x454a52, roughness: 0.85 });
    const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.4, 0.6) });
    this.disposables.push(concMat, stripMat);

    for (let s = 0; s < 8; s += 1) {
      const rOuter = 18 - s * 0.8;
      const rInner = rOuter - 0.8;
      const y = s * 0.4 + 0.2;
      const geo = new THREE.CylinderGeometry(rOuter, rOuter, 0.4, 18, 1, false, 0, Math.PI);
      this.disposables.push(geo);
      const step = new THREE.Mesh(geo, concMat);
      step.position.y = y;
      group.add(step);

      const stripGeo = new THREE.RingGeometry(rInner, rInner + 0.08, 18, 1, 0, Math.PI);
      stripGeo.rotateX(-Math.PI * 0.5);
      this.disposables.push(stripGeo);
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.position.y = y + 0.21;
      group.add(strip);
    }

    const stageGeo = new THREE.CylinderGeometry(5, 5, 0.5, 16);
    this.disposables.push(stageGeo);
    const stage = new THREE.Mesh(stageGeo, concMat);
    stage.position.set(0, 0.25, 2);
    group.add(stage);

    if (this.ctx) {
      this.ctx.physics.createStaticCuboid([12, 1.6, 8], [entry.position[0], 1.6, entry.position[2]], entry.rotationY);
    }
    return group;
  }

  private buildStartGate(entry: LandmarkEntry): THREE.Group {
    const group = new THREE.Group();
    const spawn = this.worldData.loop.spawn;
    entry.position = [spawn.x, 0.02, spawn.z];
    entry.rotationY = spawn.headingRad;

    const pylonMat = new THREE.MeshStandardMaterial({ color: 0x222831, roughness: 0.5, metalness: 0.6 });
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.3, 0.3) });
    this.disposables.push(pylonMat, glowMat);

    const pylonGeo = new THREE.BoxGeometry(3, 9, 1.5);
    const topGeo = new THREE.BoxGeometry(17, 1.2, 1.6);
    this.disposables.push(pylonGeo, topGeo);

    for (const sx of [-7, 7]) {
      const pylon = new THREE.Mesh(pylonGeo, pylonMat);
      pylon.position.set(sx, 4.5, 0);
      group.add(pylon);
    }
    const topBar = new THREE.Mesh(topGeo, glowMat);
    topBar.position.set(0, 9.2, 0);
    group.add(topBar);

    // Bangla banner quad reading "হাতিরঝিল"
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const c2d = canvas.getContext('2d');
    if (c2d) {
      c2d.fillStyle = '#111827';
      c2d.fillRect(0, 0, 512, 128);
      c2d.strokeStyle = '#f59e0b';
      c2d.lineWidth = 6;
      c2d.strokeRect(4, 4, 504, 120);
      c2d.fillStyle = '#fef08a';
      c2d.font = 'bold 64px "Noto Sans Bengali", sans-serif';
      c2d.textAlign = 'center';
      c2d.textBaseline = 'middle';
      c2d.fillText('হাতিরঝিল', 256, 66);
    }
    const tex = new THREE.CanvasTexture(canvas);
    const bannerMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    const bannerGeo = new THREE.PlaneGeometry(10, 2.2);
    this.disposables.push(tex, bannerMat, bannerGeo);
    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    banner.position.set(0, 7.6, 0);
    group.add(banner);

    return group;
  }

  dispose(): void {
    if (this.ctx) this.ctx.scene.remove(this.root);
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
    this.instances.length = 0;
    this.ctx = null;
  }
}
