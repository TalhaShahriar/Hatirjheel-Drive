import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import { makeRng } from '../core/rng';
import type { GameContext, System } from '../core/types';
import type { VehicleTelemetry } from '../vehicle/vehicle';
import { buildLaneGraph, type LaneGraph } from './laneGraph';
import { createTrafficTypeSpecs, type TrafficTypeSpec } from './trafficTypes';
import type { WorldData } from './worldData';

interface TrafficAgent {
  active: boolean;
  typeIdx: number;
  laneId: number;
  dist: number;
  speed: number;
  targetSpeed: number;
  wobblePhase: number;
  stopTimer: number;
  honkCooldown: number;
  color: THREE.Color;
  x: number;
  y: number;
  z: number;
  yaw: number;
  body: RAPIER.RigidBody | null;
  collider: RAPIER.Collider | null;
}

/** Ambient Dhaka traffic with IDM following, 5 vehicle types, kinematic colliders, and honks. */
export class TrafficSystem implements System {
  readonly name = 'traffic';

  private ctx: GameContext | null = null;
  private readonly worldData: WorldData;
  private readonly getTelemetry: () => VehicleTelemetry;
  private graph: LaneGraph | null = null;
  private specs: TrafficTypeSpec[] = [];
  private bodyMeshes: THREE.InstancedMesh[] = [];
  private bodyMat: THREE.MeshStandardMaterial | null = null;
  private headMesh: THREE.InstancedMesh | null = null;
  private tailMesh: THREE.InstancedMesh | null = null;
  private lightGeo: THREE.BoxGeometry | null = null;
  private headMat: THREE.MeshBasicMaterial | null = null;
  private tailMat: THREE.MeshBasicMaterial | null = null;

  private readonly agents: TrafficAgent[] = [];
  private readonly rng = makeRng(config.seed + 4301);
  private readonly dummy = new THREE.Object3D();
  private readonly sampleOut = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly camFwd = new THREE.Vector3();
  private readonly globalHonkTimes: number[] = [];
  private elapsed = 0;
  private laneIdsByGrid = new Map<string, number[]>();
  lastUpdateMs = 0;

  constructor(worldData: WorldData, getTelemetry: () => VehicleTelemetry) {
    this.worldData = worldData;
    this.getTelemetry = getTelemetry;
  }

  private getMaxAgents(): number {
    const p = config.quality.preset;
    if (p === 'low') return config.traffic.maxAgentsLow;
    if (p === 'high') return config.traffic.maxAgentsHigh;
    return config.traffic.maxAgentsMedium;
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;
    if (ctx.params.notraffic) return;

    this.graph = buildLaneGraph(this.worldData);
    if (this.graph.lanes.length === 0) return;

    const cell = 100;
    for (const lane of this.graph.lanes) {
      const p = lane.points[0]!;
      const key = `${Math.floor(p.x / cell)},${Math.floor(p.z / cell)}`;
      let list = this.laneIdsByGrid.get(key);
      if (!list) {
        list = [];
        this.laneIdsByGrid.set(key, list);
      }
      list.push(lane.id);
    }

    this.specs = createTrafficTypeSpecs();
    this.bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.25 });
    for (const spec of this.specs) {
      const mesh = new THREE.InstancedMesh(spec.geometry, this.bodyMat, config.traffic.maxPerType);
      mesh.count = 0;
      mesh.frustumCulled = false;
      ctx.scene.add(mesh);
      this.bodyMeshes.push(mesh);
    }

    const maxTotal = config.traffic.maxAgentsHigh;
    this.lightGeo = new THREE.BoxGeometry(0.24, 0.14, 0.08);
    this.headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 1.7) });
    this.tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.25, 0.25) });
    this.headMesh = new THREE.InstancedMesh(this.lightGeo, this.headMat, maxTotal);
    this.tailMesh = new THREE.InstancedMesh(this.lightGeo, this.tailMat, maxTotal);
    this.headMesh.count = 0;
    this.tailMesh.count = 0;
    this.headMesh.frustumCulled = false;
    this.tailMesh.frustumCulled = false;
    ctx.scene.add(this.headMesh);
    ctx.scene.add(this.tailMesh);

    for (let i = 0; i < maxTotal; i += 1) {
      this.agents.push({
        active: false,
        typeIdx: 0,
        laneId: 0,
        dist: 0,
        speed: 0,
        targetSpeed: 10,
        wobblePhase: 0,
        stopTimer: 0,
        honkCooldown: 0,
        color: new THREE.Color(0xffffff),
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        body: null,
        collider: null,
      });
    }

    const tel = this.getTelemetry();
    const targetCount = this.getMaxAgents();
    for (let i = 0; i < targetCount; i += 1) {
      this.trySpawnAgent(tel.position.x, tel.position.z, i < 12 ? 45 : config.traffic.spawnMinDist, config.traffic.spawnMaxDist, false);
    }
  }

  private pickTypeIdx(): number {
    let r = this.rng();
    for (let i = 0; i < this.specs.length; i += 1) {
      r -= this.specs[i]!.weight;
      if (r <= 0) return i;
    }
    return 0;
  }

  private trySpawnAgent(px: number, pz: number, minDist: number, maxDist: number, avoidFov: boolean): void {
    if (!this.graph) return;
    const slot = this.agents.find((a) => !a.active);
    if (!slot) return;

    const typeCounts = [0, 0, 0, 0, 0];
    for (const a of this.agents) {
      if (a.active) typeCounts[a.typeIdx] = (typeCounts[a.typeIdx] ?? 0) + 1;
    }
    const typeIdx = this.pickTypeIdx();
    if ((typeCounts[typeIdx] ?? 0) >= config.traffic.maxPerType) return;

    const cell = 100;
    const cx = Math.floor(px / cell);
    const cz = Math.floor(pz / cell);
    const candidates: number[] = [];
    for (let dx = -4; dx <= 4; dx += 1) {
      for (let dz = -4; dz <= 4; dz += 1) {
        const list = this.laneIdsByGrid.get(`${cx + dx},${cz + dz}`);
        if (list) candidates.push(...list);
      }
    }
    if (candidates.length === 0) return;

    for (let attempt = 0; attempt < 8; attempt += 1) {
      const laneId = candidates[Math.floor(this.rng() * candidates.length)]!;
      const lane = this.graph.lanes[laneId]!;
      const dist = this.rng() * lane.length;
      this.graph.sampleAt(laneId, dist, this.sampleOut);
      const dx = this.sampleOut.x - px;
      const dz = this.sampleOut.z - pz;
      const d = Math.hypot(dx, dz);
      if (d < minDist || d > maxDist) continue;
      if (avoidFov && this.ctx) {
        this.ctx.camera.getWorldDirection(this.camFwd);
        const dot = (dx / d) * this.camFwd.x + (dz / d) * this.camFwd.z;
        if (dot > 0.65) continue;
      }

      const spec = this.specs[typeIdx]!;
      const speedKmh = (spec.minKmh + this.rng() * (spec.maxKmh - spec.minKmh)) * (0.85 + this.rng() * 0.3);
      const speedMs = speedKmh / 3.6;
      slot.active = true;
      slot.typeIdx = typeIdx;
      slot.laneId = laneId;
      slot.dist = dist;
      slot.speed = speedMs * 0.8;
      slot.targetSpeed = speedMs;
      slot.wobblePhase = this.rng() * Math.PI * 2;
      slot.stopTimer = 0;
      slot.honkCooldown = 0;
      slot.color.setHex(spec.colors[Math.floor(this.rng() * spec.colors.length)]!);
      slot.x = this.sampleOut.x;
      slot.y = this.sampleOut.y;
      slot.z = this.sampleOut.z;
      slot.yaw = this.sampleOut.yaw;
      return;
    }
  }

  private removeAgentPhysics(agent: TrafficAgent): void {
    if (agent.body && this.ctx) {
      this.ctx.physics.remove(agent.body);
      agent.body = null;
      agent.collider = null;
    }
  }

  fixedUpdate(): void {
    if (!this.ctx || !this.graph) return;
    const tel = this.getTelemetry();
    const px = tel.position.x;
    const pz = tel.position.z;
    const physDistSq = config.traffic.physicsDist ** 2;

    for (const agent of this.agents) {
      if (!agent.active) {
        this.removeAgentPhysics(agent);
        continue;
      }
      const dx = agent.x - px;
      const dz = agent.z - pz;
      const dSq = dx * dx + dz * dz;
      if (dSq <= physDistSq) {
        const spec = this.specs[agent.typeIdx]!;
        if (!agent.body) {
          const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
            agent.x,
            agent.y + spec.height * 0.5,
            agent.z,
          );
          agent.body = this.ctx.physics.raw.createRigidBody(bodyDesc);
          const colDesc = RAPIER.ColliderDesc.cuboid(spec.width * 0.5, spec.height * 0.5, spec.length * 0.5);
          agent.collider = this.ctx.physics.raw.createCollider(colDesc, agent.body);
        } else {
          agent.body.setNextKinematicTranslation({ x: agent.x, y: agent.y + spec.height * 0.5, z: agent.z });
          const half = agent.yaw * 0.5;
          agent.body.setNextKinematicRotation({ x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) });
        }

        // Simple bump detection with player car
        if (dSq < (spec.length * 0.5 + 2.3) ** 2 && agent.stopTimer <= 0 && tel.speedKmh > 10) {
          agent.stopTimer = 3.0;
          agent.speed = 0;
          this.ctx.bus.emit('carImpact', { strength: Math.min(1, tel.speedKmh / 120) });
        }
      } else {
        this.removeAgentPhysics(agent);
      }
    }
  }

  update(dt: number): void {
    if (!this.ctx || !this.graph) return;
    const t0 = performance.now();
    this.elapsed += dt;

    const tel = this.getTelemetry();
    const px = tel.position.x;
    const pz = tel.position.z;
    const maxAgents = this.getMaxAgents();
    let activeCount = 0;

    for (const agent of this.agents) {
      if (!agent.active) continue;
      const d = Math.hypot(agent.x - px, agent.z - pz);
      if (d > config.traffic.despawnDist) {
        agent.active = false;
        this.removeAgentPhysics(agent);
        continue;
      }
      activeCount += 1;
      if (agent.honkCooldown > 0) agent.honkCooldown -= dt;
      if (agent.stopTimer > 0) {
        agent.stopTimer -= dt;
        agent.speed = 0;
      } else {
        // Find gap to nearest agent ahead on same lane
        let gap = 100;
        for (const other of this.agents) {
          if (!other.active || other === agent || other.laneId !== agent.laneId) continue;
          const diff = other.dist - agent.dist;
          if (diff > 0 && diff < gap) gap = diff;
        }
        // Check player ahead on same lane
        const toPlayerX = px - agent.x;
        const toPlayerZ = pz - agent.z;
        const fwdX = -Math.sin(agent.yaw);
        const fwdZ = -Math.cos(agent.yaw);
        const along = toPlayerX * fwdX + toPlayerZ * fwdZ;
        const lat = Math.abs(toPlayerX * fwdZ - toPlayerZ * fwdX);
        if (along > 0 && along < gap && lat < 4.0) {
          gap = Math.max(0.5, along - 4.0);
        }

        const v = agent.speed;
        const v0 = Math.max(1, agent.targetSpeed);
        const sStar = 2.5 + v * 1.4;
        const accel = 1.5 * (1 - (v / v0) ** 4 - (sStar / Math.max(0.5, gap)) ** 2);
        agent.speed = Math.max(0, Math.min(v0 * 1.1, v + accel * dt));
        agent.dist += agent.speed * dt;
      }

      const lane = this.graph.lanes[agent.laneId]!;
      if (agent.dist >= lane.length) {
        if (lane.successors.length === 0) {
          agent.active = false;
          this.removeAgentPhysics(agent);
          continue;
        }
        agent.dist -= lane.length;
        agent.laneId = lane.successors[Math.floor(this.rng() * lane.successors.length)]!;
      }

      this.graph.sampleAt(agent.laneId, agent.dist, this.sampleOut);
      let latOff = 0;
      if (agent.typeIdx === 0) {
        agent.wobblePhase += (dt * Math.PI * 2) / 4.0;
        latOff = Math.sin(agent.wobblePhase) * 0.35;
      }
      agent.x = this.sampleOut.x + Math.cos(this.sampleOut.yaw) * latOff;
      agent.y = this.sampleOut.y;
      agent.z = this.sampleOut.z - Math.sin(this.sampleOut.yaw) * latOff;
      agent.yaw = this.sampleOut.yaw;

      // Honk check
      const dxP = agent.x - px;
      const dzP = agent.z - pz;
      const distP = Math.hypot(dxP, dzP);
      if (
        agent.honkCooldown <= 0 &&
        (distP < 8 || (distP < 12 && tel.speedKmh > 40))
      ) {
        while (this.globalHonkTimes.length > 0 && this.elapsed - this.globalHonkTimes[0]! > 1.0) {
          this.globalHonkTimes.shift();
        }
        if (this.globalHonkTimes.length < 3) {
          this.globalHonkTimes.push(this.elapsed);
          agent.honkCooldown = 6.0;
          this.ctx.bus.emit('honk', { x: agent.x, y: agent.y, z: agent.z });
        }
      }
    }

    while (activeCount < maxAgents) {
      const before = this.agents.filter((a) => a.active).length;
      this.trySpawnAgent(px, pz, config.traffic.spawnMinDist, config.traffic.spawnMaxDist, true);
      const after = this.agents.filter((a) => a.active).length;
      if (after === before) break;
      activeCount = after;
    }

    // Update InstancedMeshes
    const typeCounts = [0, 0, 0, 0, 0];
    let lightIdx = 0;
    for (const agent of this.agents) {
      if (!agent.active) continue;
      const tIdx = agent.typeIdx;
      const instIdx = typeCounts[tIdx] ?? 0;
      if (instIdx >= config.traffic.maxPerType) continue;
      typeCounts[tIdx] = instIdx + 1;

      const mesh = this.bodyMeshes[tIdx]!;
      this.dummy.position.set(agent.x, agent.y, agent.z);
      this.dummy.rotation.set(0, agent.yaw, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(instIdx, this.dummy.matrix);
      mesh.setColorAt(instIdx, agent.color);

      if (this.headMesh && this.tailMesh && lightIdx < config.traffic.maxAgentsHigh) {
        const spec = this.specs[tIdx]!;
        const fwdX = -Math.sin(agent.yaw);
        const fwdZ = -Math.cos(agent.yaw);
        const halfL = spec.length * 0.5;
        this.dummy.position.set(agent.x + fwdX * halfL, agent.y + 0.55, agent.z + fwdZ * halfL);
        this.dummy.updateMatrix();
        this.headMesh.setMatrixAt(lightIdx, this.dummy.matrix);

        this.dummy.position.set(agent.x - fwdX * halfL, agent.y + 0.6, agent.z - fwdZ * halfL);
        this.dummy.updateMatrix();
        this.tailMesh.setMatrixAt(lightIdx, this.dummy.matrix);
        lightIdx += 1;
      }
    }

    for (let t = 0; t < this.bodyMeshes.length; t += 1) {
      const m = this.bodyMeshes[t]!;
      m.count = typeCounts[t] ?? 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    if (this.headMesh && this.tailMesh) {
      this.headMesh.count = lightIdx;
      this.tailMesh.count = lightIdx;
      this.headMesh.instanceMatrix.needsUpdate = true;
      this.tailMesh.instanceMatrix.needsUpdate = true;
    }

    this.lastUpdateMs = performance.now() - t0;
  }

  dispose(): void {
    if (!this.ctx) return;
    for (const a of this.agents) this.removeAgentPhysics(a);
    for (const m of this.bodyMeshes) this.ctx.scene.remove(m);
    if (this.headMesh) this.ctx.scene.remove(this.headMesh);
    if (this.tailMesh) this.ctx.scene.remove(this.tailMesh);
    for (const s of this.specs) s.geometry.dispose();
    this.bodyMat?.dispose();
    this.lightGeo?.dispose();
    this.headMat?.dispose();
    this.tailMat?.dispose();
    this.ctx = null;
  }
}
