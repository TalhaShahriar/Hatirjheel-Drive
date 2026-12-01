import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import type { GameContext, System } from '../core/types';
import { buildPlaceholderCarMesh, type CarVisual } from './carBody';

export interface VehicleTelemetry {
  readonly position: THREE.Vector3;
  readonly quaternion: THREE.Quaternion;
  readonly velocity: THREE.Vector3;
  readonly forwardSpeed: number;
  readonly speedKmh: number;
}

/** Rapier raycast vehicle controller + interpolated visual car & telemetry. */
export class VehicleSystem implements System {
  readonly name = 'vehicle';

  private ctx: GameContext | null = null;
  private chassisBody: RAPIER.RigidBody | null = null;
  private chassisCollider: RAPIER.Collider | null = null;
  private controller: RAPIER.DynamicRayCastVehicleController | null = null;
  private visual: CarVisual | null = null;

  private readonly prevPos = new THREE.Vector3(...config.car.spawnPos);
  private readonly currPos = new THREE.Vector3(...config.car.spawnPos);
  private readonly prevQuat = new THREE.Quaternion();
  private readonly currQuat = new THREE.Quaternion();
  private readonly prevVel = new THREE.Vector3();
  private readonly currVel = new THREE.Vector3();
  private readonly forwardVec = new THREE.Vector3();

  private readonly interpPos = new THREE.Vector3(...config.car.spawnPos);
  private readonly interpQuat = new THREE.Quaternion();

  private prevSpin = 0;
  private currSpin = 0;
  private currentSteer = 0;
  private forwardSpeed = 0;
  private speedKmh = 0;

  private readonly wheelX = [-config.car.wheelX, config.car.wheelX, -config.car.wheelX, config.car.wheelX];
  private readonly wheelZ = [-config.car.wheelZ, -config.car.wheelZ, config.car.wheelZ, config.car.wheelZ];

  readonly telemetry: VehicleTelemetry = {
    position: this.interpPos,
    quaternion: this.interpQuat,
    velocity: this.currVel,
    forwardSpeed: 0,
    speedKmh: 0,
  };

  init(ctx: GameContext): void {
    this.ctx = ctx;
    const c = config.car;

    this.chassisBody = ctx.physics.createDynamicBody({
      type: 'dynamic',
      position: c.spawnPos,
      linearDamping: 0.05,
      angularDamping: 0.25,
    });

    const [w, h, l] = c.chassisSize;
    const colDesc = RAPIER.ColliderDesc.cuboid(w * 0.5, h * 0.5, l * 0.5).setMass(c.mass * 0.5);
    this.chassisCollider = ctx.physics.raw.createCollider(colDesc, this.chassisBody);

    this.chassisBody.setAdditionalMassProperties(
      c.mass * 0.5,
      { x: 0, y: c.comOffsetY, z: 0 },
      { x: 2200, y: 2600, z: 700 },
      { x: 0, y: 0, z: 0, w: 1 },
      true,
    );

    const controller = ctx.physics.raw.createVehicleController(this.chassisBody);
    controller.indexUpAxis = 1;
    controller.setIndexForwardAxis = 2;

    const dir = { x: 0, y: -1, z: 0 };
    const axle = { x: 1, y: 0, z: 0 };
    for (let i = 0; i < 4; i += 1) {
      const wx = this.wheelX[i] ?? 0;
      const wz = this.wheelZ[i] ?? 0;
      controller.addWheel({ x: wx, y: c.wheelY, z: wz }, dir, axle, c.suspensionRestLength, c.wheelRadius);
      controller.setWheelSuspensionStiffness(i, c.suspensionStiffness);
      controller.setWheelMaxSuspensionTravel(i, c.maxSuspensionTravel);
      controller.setWheelSuspensionCompression(i, c.dampingCompression);
      controller.setWheelSuspensionRelaxation(i, c.dampingRelaxation);
      controller.setWheelFrictionSlip(i, i < 2 ? c.frontFrictionSlip : c.rearFrictionSlip);
    }
    this.controller = controller;

    this.visual = buildPlaceholderCarMesh();
    this.visual.root.position.set(...c.spawnPos);
    ctx.scene.add(this.visual.root);
  }

  private resetCar(): void {
    if (!this.chassisBody) return;
    const [x, y, z] = config.car.spawnPos;
    this.chassisBody.setTranslation({ x, y, z }, true);
    this.chassisBody.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    this.chassisBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.chassisBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.prevPos.set(x, y, z);
    this.currPos.set(x, y, z);
    this.interpPos.set(x, y, z);
    this.prevQuat.identity();
    this.currQuat.identity();
    this.interpQuat.identity();
    this.prevVel.set(0, 0, 0);
    this.currVel.set(0, 0, 0);
    this.prevSpin = 0;
    this.currSpin = 0;
    this.forwardSpeed = 0;
    this.speedKmh = 0;
  }

  fixedUpdate(dt: number): void {
    if (!this.ctx || !this.chassisBody || !this.chassisCollider || !this.controller) return;

    if (this.ctx.input.consumeReset()) {
      this.resetCar();
      return;
    }

    this.prevPos.copy(this.currPos);
    this.prevQuat.copy(this.currQuat);
    this.prevVel.copy(this.currVel);
    this.prevSpin = this.currSpin;

    const c = config.car;
    const input = this.ctx.input;
    const t = this.chassisBody.translation();
    const r = this.chassisBody.rotation();
    this.currPos.set(t.x, t.y, t.z);
    this.currQuat.set(r.x, r.y, r.z, r.w);

    const lv = this.chassisBody.linvel();
    this.currVel.set(lv.x, lv.y, lv.z);

    // Detect sudden velocity change as a collision impact
    const dvx = this.currVel.x - this.prevVel.x;
    const dvz = this.currVel.z - this.prevVel.z;
    const dvHoriz = Math.hypot(dvx, dvz);
    if (dvHoriz > c.impactMinDeltaMs) {
      const strength = Math.min(
        1,
        (dvHoriz - c.impactMinDeltaMs) / (c.impactFullDeltaMs - c.impactMinDeltaMs),
      );
      this.ctx.bus.emit('carImpact', { strength });
    }

    // Car faces -Z local
    this.forwardVec.set(0, 0, -1).applyQuaternion(this.currQuat);
    this.forwardSpeed =
      lv.x * this.forwardVec.x + lv.y * this.forwardVec.y + lv.z * this.forwardVec.z;
    this.speedKmh = Math.abs(this.forwardSpeed) * 3.6;

    const steerT = Math.min(1, this.speedKmh / c.steerReduceSpeedKmh);
    const maxSteer = c.maxSteerAngle + (c.minSteerAngle - c.maxSteerAngle) * steerT;
    this.currentSteer = input.steer * maxSteer;
    this.controller.setWheelSteering(0, this.currentSteer);
    this.controller.setWheelSteering(1, this.currentSteer);

    const halfDrive = c.engineForce * 0.5;
    let rearEngine = input.throttle * halfDrive;
    let frontBrake = 0;
    let rearBrake = 0;

    if (input.brake > 0) {
      if (this.forwardSpeed > 1) {
        frontBrake = input.brake * c.brakeForce;
        rearBrake = input.brake * c.brakeForce;
      } else {
        rearEngine = -input.brake * halfDrive * 0.4;
      }
    }

    if (input.handbrake) {
      rearEngine = 0;
      rearBrake = c.handbrakeForce;
    }

    this.controller.setWheelEngineForce(0, 0);
    this.controller.setWheelEngineForce(1, 0);
    this.controller.setWheelEngineForce(2, rearEngine);
    this.controller.setWheelEngineForce(3, rearEngine);

    this.controller.setWheelBrake(0, frontBrake);
    this.controller.setWheelBrake(1, frontBrake);
    this.controller.setWheelBrake(2, rearBrake);
    this.controller.setWheelBrake(3, rearBrake);

    const speedSq = lv.x * lv.x + lv.y * lv.y + lv.z * lv.z;
    const downforce = Math.min(c.maxDownforce, c.downforce * speedSq);
    this.chassisBody.applyImpulse({ x: 0, y: -downforce * dt, z: 0 }, true);

    const chassisHandle = this.chassisCollider.handle;
    this.controller.updateVehicle(dt, undefined, undefined, (col) => col.handle !== chassisHandle);

    const nt = this.chassisBody.translation();
    const nr = this.chassisBody.rotation();
    this.currPos.set(nt.x, nt.y, nt.z);
    this.currQuat.set(nr.x, nr.y, nr.z, nr.w);
    this.currSpin -= (this.forwardSpeed / c.wheelRadius) * dt;
  }

  update(_dt: number, alpha: number): void {
    if (!this.ctx || !this.visual || !this.controller) return;

    this.interpPos.lerpVectors(this.prevPos, this.currPos, alpha);
    this.interpQuat.slerpQuaternions(this.prevQuat, this.currQuat, alpha);

    this.visual.root.position.copy(this.interpPos);
    this.visual.root.quaternion.copy(this.interpQuat);

    const spin = this.prevSpin + (this.currSpin - this.prevSpin) * alpha;
    for (let i = 0; i < 4; i += 1) {
      const pivot = this.visual.wheelPivots[i];
      const mesh = this.visual.wheelMeshes[i];
      if (!pivot || !mesh) continue;
      const suspLen = this.controller.wheelSuspensionLength(i) ?? config.car.suspensionRestLength;
      pivot.position.y = config.car.wheelY - suspLen;
      pivot.rotation.y = i < 2 ? this.currentSteer : 0;
      mesh.rotation.x = spin;
    }

    (this.telemetry as { forwardSpeed: number }).forwardSpeed = this.forwardSpeed;
    (this.telemetry as { speedKmh: number }).speedKmh = this.speedKmh;

    if (window.__game) {
      window.__game.car.speedKmh = Math.round(this.speedKmh * 10) / 10;
      window.__game.car.position[0] = this.interpPos.x;
      window.__game.car.position[1] = this.interpPos.y;
      window.__game.car.position[2] = this.interpPos.z;
    }
  }

  dispose(): void {
    this.controller?.free();
    this.controller = null;
    if (this.chassisCollider) {
      this.ctx?.physics.remove(this.chassisCollider);
      this.chassisCollider = null;
    }
    if (this.chassisBody) {
      this.ctx?.physics.remove(this.chassisBody);
      this.chassisBody = null;
    }
    this.visual?.dispose();
    this.visual = null;
  }
}
