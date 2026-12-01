import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import type { InputState } from '../core/input';

/** Evaluate 6-point piecewise-linear engine force curve at speedKmh. */
export function evaluateEngineForce(speedKmh: number): number {
  const curve = config.car.engineCurve;
  const first = curve[0];
  if (!first) return config.car.engineForce;
  if (speedKmh <= first[0]) return first[1];

  for (let i = 1; i < curve.length; i += 1) {
    const prev = curve[i - 1];
    const curr = curve[i];
    if (!prev || !curr) continue;
    if (speedKmh <= curr[0]) {
      const t = (speedKmh - prev[0]) / Math.max(1e-4, curr[0] - prev[0]);
      return prev[1] + (curr[1] - prev[1]) * t;
    }
  }
  const last = curve[curve.length - 1];
  return last ? last[1] : 0;
}

/** Stateful arcade handling controller (drift, stability, anti-roll, auto-flip, drag). */
export class HandlingController {
  private rearSlipMult = 1;
  private smoothedSteer = 0;
  private flippedTimer = 0;

  private readonly carUp = new THREE.Vector3();
  private readonly forwardVec = new THREE.Vector3();
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly uprightQuat = new THREE.Quaternion();

  reset(): void {
    this.rearSlipMult = 1;
    this.smoothedSteer = 0;
    this.flippedTimer = 0;
  }

  step(
    dt: number,
    body: RAPIER.RigidBody,
    controller: RAPIER.DynamicRayCastVehicleController,
    input: InputState,
    quat: THREE.Quaternion,
    forwardSpeed: number,
    speedKmh: number,
  ): number {
    const c = config.car;

    // 1. Speed-sensitive steering angle and steering speed
    const steerT = Math.min(1, speedKmh / c.steerReduceSpeedKmh);
    const maxSteer = c.maxSteerAngle + (c.minSteerAngle - c.maxSteerAngle) * steerT;
    const targetSteer = input.steer * maxSteer;
    const speedRateScale = 1 - 0.55 * steerT;
    const maxDelta = c.maxSteerAngle * 6 * speedRateScale * dt;
    if (Math.abs(targetSteer - this.smoothedSteer) <= maxDelta) {
      this.smoothedSteer = targetSteer;
    } else {
      this.smoothedSteer += Math.sign(targetSteer - this.smoothedSteer) * maxDelta;
    }
    controller.setWheelSteering(0, this.smoothedSteer);
    controller.setWheelSteering(1, this.smoothedSteer);

    // 2. Handbrake drift + gradual grip recovery
    if (input.handbrake) {
      this.rearSlipMult = c.handbrakeSlipMult;
    } else if (this.rearSlipMult < 1) {
      const recoverRate = (1 - c.handbrakeSlipMult) / Math.max(0.05, c.handbrakeRecoverSeconds);
      this.rearSlipMult = Math.min(1, this.rearSlipMult + recoverRate * dt);
    }

    controller.setWheelFrictionSlip(0, c.frontFrictionSlip);
    controller.setWheelFrictionSlip(1, c.frontFrictionSlip);
    controller.setWheelFrictionSlip(2, c.rearFrictionSlip * this.rearSlipMult);
    controller.setWheelFrictionSlip(3, c.rearFrictionSlip * this.rearSlipMult);

    // 3. Engine curve, braking, and handbrake
    const totalEngine = evaluateEngineForce(speedKmh);
    const halfDrive = totalEngine * 0.5;
    let rearEngine = input.throttle * halfDrive;
    let frontBrake = 0;
    let rearBrake = 0;

    if (input.brake > 0) {
      if (forwardSpeed > 1) {
        frontBrake = input.brake * c.brakeForce;
        rearBrake = input.brake * c.brakeForce;
      } else {
        rearEngine = -input.brake * halfDrive * 0.4;
      }
    }

    if (input.handbrake) {
      rearEngine = 0;
      rearBrake = c.handbrakeForce * c.handbrakeBrakeRatio;
    }

    controller.setWheelEngineForce(0, 0);
    controller.setWheelEngineForce(1, 0);
    controller.setWheelEngineForce(2, rearEngine);
    controller.setWheelEngineForce(3, rearEngine);

    controller.setWheelBrake(0, frontBrake);
    controller.setWheelBrake(1, frontBrake);
    controller.setWheelBrake(2, rearBrake);
    controller.setWheelBrake(3, rearBrake);

    // 4. Aerodynamic drag + rolling resistance + downforce
    const lv = body.linvel();
    const speed = Math.hypot(lv.x, lv.y, lv.z);
    if (speed > 0.05) {
      const drag = 0.5 * c.airDensity * c.dragCoeff * c.frontalArea * speed * speed;
      const totalResist = drag + c.rollingResistance;
      const invSpeed = 1 / speed;
      body.applyImpulse(
        {
          x: -lv.x * invSpeed * totalResist * dt,
          y: 0,
          z: -lv.z * invSpeed * totalResist * dt,
        },
        true,
      );
    }
    const downforce = Math.min(c.maxDownforce, c.downforce * speed * speed);
    body.applyImpulse({ x: 0, y: -downforce * dt, z: 0 }, true);

    // 5. Stability assist (counter-yaw when not drifting)
    const av = body.angvel();
    if (!input.handbrake && this.rearSlipMult > 0.95 && speed > 3) {
      const wheelbase = c.wheelZ * 2;
      const impliedYaw = (forwardSpeed * Math.tan(this.smoothedSteer)) / wheelbase;
      const yawDiff = av.y - impliedYaw;
      if (Math.abs(yawDiff) > c.stabilityYawExcess) {
        const excess = Math.sign(yawDiff) * (Math.abs(yawDiff) - c.stabilityYawExcess);
        body.applyTorqueImpulse({ x: 0, y: -excess * c.stabilityGain * dt, z: 0 }, true);
      }
    }

    // 6. Anti-roll damping on roll axis (-Z local)
    this.forwardVec.set(0, 0, -1).applyQuaternion(quat);
    const rollRate = av.x * this.forwardVec.x + av.y * this.forwardVec.y + av.z * this.forwardVec.z;
    if (Math.abs(rollRate) > c.antiRollThreshold) {
      const damp = -rollRate * c.antiRollDamping * dt;
      body.applyTorqueImpulse(
        {
          x: this.forwardVec.x * damp,
          y: this.forwardVec.y * damp,
          z: this.forwardVec.z * damp,
        },
        true,
      );
    }

    // 7. Auto-flip if upside down for > 2 s
    this.carUp.set(0, 1, 0).applyQuaternion(quat);
    if (this.carUp.y < c.autoFlipDotThreshold) {
      this.flippedTimer += dt;
      if (this.flippedTimer >= c.autoFlipSeconds) {
        const pos = body.translation();
        this.euler.setFromQuaternion(quat, 'YXZ');
        this.uprightQuat.setFromEuler(this.euler.set(0, this.euler.y, 0, 'YXZ'));
        body.setTranslation({ x: pos.x, y: pos.y + 1, z: pos.z }, true);
        body.setRotation(
          {
            x: this.uprightQuat.x,
            y: this.uprightQuat.y,
            z: this.uprightQuat.z,
            w: this.uprightQuat.w,
          },
          true,
        );
        body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        this.flippedTimer = 0;
      }
    } else {
      this.flippedTimer = 0;
    }

    return this.smoothedSteer;
  }
}
