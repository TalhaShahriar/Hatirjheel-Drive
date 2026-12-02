import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import { makeRng } from '../core/rng';
import type { GameContext, System } from '../core/types';
import { getLoopPointAtFraction } from './roads';
import type { WorldData } from './worldData';

/** Walkway benches, dustbins every 40 m, and 4 bus-stop shelters along the loop. */
export class FurnitureSystem implements System {
  readonly name = 'furniture';

  private ctx: GameContext | null = null;
  private readonly worldData: WorldData;
  private benchMesh: THREE.InstancedMesh | null = null;
  private binMesh: THREE.InstancedMesh | null = null;
  private shelterGroup: THREE.Group | null = null;
  private benchGeo: THREE.BoxGeometry | null = null;
  private binGeo: THREE.CylinderGeometry | null = null;
  private benchMat: THREE.MeshStandardMaterial | null = null;
  private binMat: THREE.MeshStandardMaterial | null = null;

  constructor(worldData: WorldData) {
    this.worldData = worldData;
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;
    const rng = makeRng(config.seed + 4203);

    this.benchGeo = new THREE.BoxGeometry(1.6, 0.5, 0.55);
    this.binGeo = new THREE.CylinderGeometry(0.22, 0.18, 0.75, 8);
    this.benchMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.85 });
    this.binMat = new THREE.MeshStandardMaterial({ color: 0x2a6e4c, roughness: 0.6, metalness: 0.2 });

    const benches: { x: number; z: number; yaw: number }[] = [];
    const bins: { x: number; z: number }[] = [];

    for (const road of this.worldData.roads) {
      if (road.kind !== 'walkway' || road.points.length < 2) continue;
      let acc = 0;
      for (let i = 0; i < road.points.length - 1; i += 1) {
        const a = road.points[i]!;
        const b = road.points[i + 1]!;
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const len = Math.hypot(dx, dz);
        if (len < 1e-4) continue;
        acc += len;
        if (acc >= 40) {
          acc = 0;
          const nx = -dz / len;
          const nz = dx / len;
          const side = rng() < 0.5 ? 1 : -1;
          const off = road.width * 0.5 + 0.8;
          benches.push({
            x: a[0] + nx * side * off,
            z: a[1] + nz * side * off,
            yaw: Math.atan2(dx, dz),
          });
          bins.push({
            x: a[0] + nx * side * (off + 0.5) + (dx / len) * 1.3,
            z: a[1] + nz * side * (off + 0.5) + (dz / len) * 1.3,
          });
        }
      }
    }

    const dummy = new THREE.Object3D();
    if (benches.length > 0) {
      this.benchMesh = new THREE.InstancedMesh(this.benchGeo, this.benchMat, benches.length);
      for (let i = 0; i < benches.length; i += 1) {
        const b = benches[i]!;
        dummy.position.set(b.x, 0.25, b.z);
        dummy.rotation.set(0, b.yaw, 0);
        dummy.updateMatrix();
        this.benchMesh.setMatrixAt(i, dummy.matrix);
      }
      this.benchMesh.instanceMatrix.needsUpdate = true;
      ctx.scene.add(this.benchMesh);
    }

    if (bins.length > 0) {
      this.binMesh = new THREE.InstancedMesh(this.binGeo, this.binMat, bins.length);
      for (let i = 0; i < bins.length; i += 1) {
        const b = bins[i]!;
        dummy.position.set(b.x, 0.375, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        this.binMesh.setMatrixAt(i, dummy.matrix);
      }
      this.binMesh.instanceMatrix.needsUpdate = true;
      ctx.scene.add(this.binMesh);
    }

    // 4 bus-stop shelters along the loop
    this.shelterGroup = new THREE.Group();
    const shelterMat = new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.5, metalness: 0.4 });
    const roofGeo = new THREE.BoxGeometry(4.2, 0.14, 1.8);
    const postGeo = new THREE.BoxGeometry(0.12, 2.5, 0.12);
    for (const frac of [0.12, 0.37, 0.62, 0.87]) {
      const pose = getLoopPointAtFraction(frac);
      const nx = Math.cos(pose.headingRad);
      const nz = -Math.sin(pose.headingRad);
      const shelter = new THREE.Group();
      shelter.position.set(pose.x + nx * 6.5, pose.y, pose.z + nz * 6.5);
      shelter.rotation.y = pose.headingRad;
      const roof = new THREE.Mesh(roofGeo, shelterMat);
      roof.position.y = 2.5;
      shelter.add(roof);
      for (const px of [-1.8, 1.8]) {
        const post = new THREE.Mesh(postGeo, shelterMat);
        post.position.set(px, 1.25, -0.6);
        shelter.add(post);
      }
      this.shelterGroup.add(shelter);
    }
    ctx.scene.add(this.shelterGroup);
  }

  dispose(): void {
    if (!this.ctx) return;
    if (this.benchMesh) this.ctx.scene.remove(this.benchMesh);
    if (this.binMesh) this.ctx.scene.remove(this.binMesh);
    if (this.shelterGroup) this.ctx.scene.remove(this.shelterGroup);
    this.benchGeo?.dispose();
    this.binGeo?.dispose();
    this.benchMat?.dispose();
    this.binMat?.dispose();
    this.ctx = null;
  }
}
