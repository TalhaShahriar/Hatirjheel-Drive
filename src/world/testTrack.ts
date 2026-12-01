import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import type { GameContext, System } from '../core/types';

export interface TrackCheckpoint {
  x: number;
  z: number;
}

export const TEST_TRACK_CHECKPOINTS: TrackCheckpoint[] = [];

function sampleLoopPoint(t: number, out: THREE.Vector3): void {
  const { radiusX, radiusZ } = config.testTrack;
  // Folded oval with two hairpins (~1.45 km); at t=0, pos=(150,0) facing -Z
  const x = radiusX * Math.cos(t) + 45 * Math.cos(3 * t) - 45;
  const z = -radiusZ * Math.sin(t) - 55 * Math.sin(3 * t);
  out.set(x, 0.01, z);
}

/** Closed ~1.5 km test track with ribbon road, instanced curbs, and 10 cones. */
export class TestTrackSystem implements System {
  readonly name = 'testTrack';

  private roadGeo: THREE.BufferGeometry | null = null;
  private roadMat: THREE.MeshStandardMaterial | null = null;
  private curbGeo: THREE.BoxGeometry | null = null;
  private redMat: THREE.MeshStandardMaterial | null = null;
  private whiteMat: THREE.MeshStandardMaterial | null = null;
  private coneGeo: THREE.ConeGeometry | null = null;
  private coneMat: THREE.MeshStandardMaterial | null = null;

  init(ctx: GameContext): void {
    const { roadWidth, curbSpacing, coneCount, segments } = config.testTrack;
    const halfW = roadWidth * 0.5;

    const pts: THREE.Vector3[] = [];
    const p = new THREE.Vector3();
    for (let i = 0; i < segments; i += 1) {
      sampleLoopPoint((i / segments) * Math.PI * 2, p);
      pts.push(p.clone());
    }

    TEST_TRACK_CHECKPOINTS.length = 0;
    const cpStride = Math.max(1, Math.floor(segments / 12));
    for (let i = 0; i < segments; i += cpStride) {
      const cp = pts[i];
      if (cp) TEST_TRACK_CHECKPOINTS.push({ x: cp.x, z: cp.z });
    }

    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    const tangent = new THREE.Vector3();
    const right = new THREE.Vector3();

    for (let i = 0; i <= segments; i += 1) {
      const curr = pts[i % segments]!;
      const next = pts[(i + 1) % segments]!;
      const prev = pts[(i - 1 + segments) % segments]!;
      tangent.subVectors(next, prev).normalize();
      right.set(-tangent.z, 0, tangent.x);

      const lx = curr.x - right.x * halfW;
      const lz = curr.z - right.z * halfW;
      const rx = curr.x + right.x * halfW;
      const rz = curr.z + right.z * halfW;

      positions.push(lx, 0.01, lz, rx, 0.01, rz);
      normals.push(0, 1, 0, 0, 1, 0);

      if (i < segments) {
        const base = i * 2;
        indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      }
    }

    this.roadGeo = new THREE.BufferGeometry();
    this.roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    this.roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    this.roadGeo.setIndex(indices);

    this.roadMat = new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.85 });
    const roadMesh = new THREE.Mesh(this.roadGeo, this.roadMat);
    ctx.scene.add(roadMesh);

    // Build instanced curbs every ~2 m along both edges
    const redMatrices: THREE.Matrix4[] = [];
    const whiteMatrices: THREE.Matrix4[] = [];
    const mat4 = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scale = new THREE.Vector3(1, 1, 1);
    const up = new THREE.Vector3(0, 1, 0);
    let curbIndex = 0;

    for (let i = 0; i < segments; i += 1) {
      const a = pts[i]!;
      const b = pts[(i + 1) % segments]!;
      const segLen = a.distanceTo(b);
      tangent.subVectors(b, a).normalize();
      right.set(-tangent.z, 0, tangent.x);
      const yaw = Math.atan2(tangent.x, tangent.z);
      quat.setFromAxisAngle(up, yaw);

      const steps = Math.max(1, Math.floor(segLen / curbSpacing));
      for (let s = 0; s < steps; s += 1) {
        const t = s / steps;
        const cx = a.x + (b.x - a.x) * t;
        const cz = a.z + (b.z - a.z) * t;
        const targetList = curbIndex % 2 === 0 ? redMatrices : whiteMatrices;

        pos.set(cx - right.x * (halfW + 0.3), 0.04, cz - right.z * (halfW + 0.3));
        mat4.compose(pos, quat, scale);
        targetList.push(mat4.clone());

        pos.set(cx + right.x * (halfW + 0.3), 0.04, cz + right.z * (halfW + 0.3));
        mat4.compose(pos, quat, scale);
        targetList.push(mat4.clone());

        curbIndex += 1;
      }
    }

    this.curbGeo = new THREE.BoxGeometry(0.5, 0.12, 1.6);
    this.redMat = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.7 });
    this.whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1faee, roughness: 0.7 });

    const redMesh = new THREE.InstancedMesh(this.curbGeo, this.redMat, redMatrices.length);
    const whiteMesh = new THREE.InstancedMesh(this.curbGeo, this.whiteMat, whiteMatrices.length);
    for (let i = 0; i < redMatrices.length; i += 1) {
      redMesh.setMatrixAt(i, redMatrices[i]!);
    }
    for (let i = 0; i < whiteMatrices.length; i += 1) {
      whiteMesh.setMatrixAt(i, whiteMatrices[i]!);
    }
    ctx.scene.add(redMesh, whiteMesh);

    // 10 instanced traffic cones along the track edge
    this.coneGeo = new THREE.ConeGeometry(0.28, 0.75, 10);
    this.coneMat = new THREE.MeshStandardMaterial({ color: 0xff6b00, roughness: 0.5 });
    const coneMesh = new THREE.InstancedMesh(this.coneGeo, this.coneMat, coneCount);
    const coneQuat = new THREE.Quaternion();
    const coneStride = Math.floor(segments / coneCount);

    for (let i = 0; i < coneCount; i += 1) {
      const idx = (i * coneStride + 8) % segments;
      const cp = pts[idx]!;
      const next = pts[(idx + 1) % segments]!;
      tangent.subVectors(next, cp).normalize();
      right.set(-tangent.z, 0, tangent.x);
      const side = i % 2 === 0 ? 1 : -1;
      const cx = cp.x + right.x * side * (halfW - 1.5);
      const cz = cp.z + right.z * side * (halfW - 1.5);

      pos.set(cx, 0.35, cz);
      mat4.compose(pos, coneQuat, scale);
      coneMesh.setMatrixAt(i, mat4);
      ctx.physics.createStaticCuboid([0.25, 0.38, 0.25], [cx, 0.35, cz]);
    }
    ctx.scene.add(coneMesh);
  }

  dispose(): void {
    this.roadGeo?.dispose();
    this.roadMat?.dispose();
    this.curbGeo?.dispose();
    this.redMat?.dispose();
    this.whiteMat?.dispose();
    this.coneGeo?.dispose();
    this.coneMat?.dispose();
  }
}
