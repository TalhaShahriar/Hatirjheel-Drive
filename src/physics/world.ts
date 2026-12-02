import RAPIER from '@dimforge/rapier3d-compat';
import { config } from '../core/config';
import type { System } from '../core/types';

export interface RigidBodySpec {
  type: 'dynamic' | 'kinematicPosition' | 'fixed';
  position: readonly [number, number, number];
  linearDamping?: number;
  angularDamping?: number;
}

/** Wraps RAPIER.World and manages static/dynamic bodies and colliders. */
export class PhysicsWorld implements System {
  readonly name = 'physics';

  private world: RAPIER.World | null = null;
  private groundBody: RAPIER.RigidBody | null = null;
  private groundCollider: RAPIER.Collider | null = null;

  init(): void {
    if (this.world) return;
    this.world = new RAPIER.World({ x: 0, y: config.physics.gravity, z: 0 });
    this.world.timestep = config.physics.fixedStep;

    // Ground cuboid: half extents (5000, 0.5, 5000), top at y = -0.05 -> center y = -0.55
    const ground = this.createStaticCuboid([5000, 0.5, 5000], [0, -0.55, 0]);
    this.groundBody = ground.body;
    this.groundCollider = ground.collider;
  }

  get raw(): RAPIER.World {
    if (!this.world) {
      throw new Error('PhysicsWorld accessed before init()');
    }
    return this.world;
  }

  step(dt: number): void {
    if (!this.world) return;
    this.world.timestep = dt;
    this.world.step();
  }

  fixedUpdate(dt: number): void {
    this.step(dt);
  }

  createStaticCuboid(
    halfExtents: readonly [number, number, number],
    position: readonly [number, number, number],
    yawRad = 0,
  ): { body: RAPIER.RigidBody; collider: RAPIER.Collider } {
    const world = this.raw;
    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(
      position[0],
      position[1],
      position[2],
    );
    if (yawRad !== 0) {
      const half = yawRad * 0.5;
      bodyDesc.setRotation({ x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) });
    }
    const body = world.createRigidBody(bodyDesc);
    const colDesc = RAPIER.ColliderDesc.cuboid(halfExtents[0], halfExtents[1], halfExtents[2]);
    const collider = world.createCollider(colDesc, body);
    return { body, collider };
  }

  createStaticTrimesh(
    vertices: Float32Array,
    indices: Uint32Array,
  ): { body: RAPIER.RigidBody; collider: RAPIER.Collider } {
    const world = this.raw;
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    const colDesc = RAPIER.ColliderDesc.trimesh(vertices, indices);
    const collider = world.createCollider(colDesc, body);
    return { body, collider };
  }

  createDynamicBody(spec: RigidBodySpec): RAPIER.RigidBody {
    const world = this.raw;
    const desc =
      spec.type === 'dynamic'
        ? RAPIER.RigidBodyDesc.dynamic()
        : spec.type === 'kinematicPosition'
          ? RAPIER.RigidBodyDesc.kinematicPositionBased()
          : RAPIER.RigidBodyDesc.fixed();
    desc.setTranslation(spec.position[0], spec.position[1], spec.position[2]);
    if (spec.linearDamping !== undefined) desc.setLinearDamping(spec.linearDamping);
    if (spec.angularDamping !== undefined) desc.setAngularDamping(spec.angularDamping);
    return world.createRigidBody(desc);
  }

  remove(target: RAPIER.RigidBody | RAPIER.Collider): void {
    if (!this.world) return;
    if ('numColliders' in target) {
      this.world.removeRigidBody(target);
    } else {
      this.world.removeCollider(target, true);
    }
  }

  removeGroundCuboid(): void {
    if (this.groundCollider) {
      this.remove(this.groundCollider);
      this.groundCollider = null;
    }
    if (this.groundBody) {
      this.remove(this.groundBody);
      this.groundBody = null;
    }
  }

  dispose(): void {
    if (this.groundCollider) {
      this.remove(this.groundCollider);
      this.groundCollider = null;
    }
    if (this.groundBody) {
      this.remove(this.groundBody);
      this.groundBody = null;
    }
    this.world?.free();
    this.world = null;
  }
}
