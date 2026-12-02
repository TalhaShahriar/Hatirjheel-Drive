import * as THREE from 'three/webgpu';
import {
  attribute,
  clamp,
  color,
  dot,
  float,
  floor,
  fract,
  mix,
  normalWorld,
  positionViewDirection,
  positionWorld,
  pow,
  sin,
  smoothstep,
  time,
  uniform,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import { config } from '../core/config';
import type { GameContext, System } from '../core/types';
import type { PlacedLamp } from '../world/props';
import { getLoopPointAtFraction } from '../world/roads';
import type { WorldData } from '../world/worldData';

function tslNoise2D(p: THREE.Node<'vec2'>): THREE.Node<'float'> {
  const i = floor(p);
  const f = fract(p);
  const u = f.mul(f).mul(float(3).sub(f.mul(2)));
  const hash = (c: THREE.Node<'vec2'>): THREE.Node<'float'> =>
    fract(sin(dot(c, vec2(127.1, 311.7))).mul(43758.5453));
  return mix(
    mix(hash(i), hash(i.add(vec2(1, 0))), u.x),
    mix(hash(i.add(vec2(0, 1))), hash(i.add(vec2(1, 1))), u.x),
    u.y,
  );
}

function pointSegDistSq(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  const cx = px - (ax + t * dx);
  const cz = pz - (az + t * dz);
  return cx * cx + cz * cz;
}

/** TSL lake water material, shimmering lamp reflection streaks, and two fountains. */
export class WaterSystem implements System {
  readonly name = 'water';

  private ctx: GameContext | null = null;
  private readonly worldData: WorldData;
  private readonly getLamps: () => readonly PlacedLamp[];
  private readonly applyMaterial: (mat: THREE.Material) => void;

  private waterMat: THREE.MeshStandardNodeMaterial | null = null;
  private streakMat: THREE.MeshBasicNodeMaterial | null = null;
  private fountainMat: THREE.MeshBasicNodeMaterial | null = null;
  private streakMesh: THREE.InstancedMesh | null = null;

  private readonly nearLakeLamps: { x: number; z: number; color: THREE.Color }[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly roughnessUniform = uniform(config.water.roughness);
  private readonly foamUniform = uniform(config.water.foamOpacity);
  private readonly streakOpacityUniform = uniform(config.water.streakOpacity);

  private readonly tmpMat4 = new THREE.Matrix4();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpScale = new THREE.Vector3(1, 1, 1);
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(
    worldData: WorldData,
    getLamps: () => readonly PlacedLamp[],
    applyMaterial: (mat: THREE.Material) => void,
  ) {
    this.worldData = worldData;
    this.getLamps = getLamps;
    this.applyMaterial = applyMaterial;
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;
    const W = config.water;
    const isLow = config.quality.preset === 'low';

    // 1. TSL Water Material
    const shoreDist = attribute('shoreDist', 'float');
    const waterColor = mix(
      color(W.shallowColor),
      color(W.deepColor),
      smoothstep(0, W.shallowFadeMeters, shoreDist),
    );

    const wp = positionWorld.xz;
    const p1 = wp.mul(W.normalScale1).add(vec2(1, 0.3).mul(time.mul(W.normalSpeed1)));
    const p2 = wp.mul(W.normalScale2).add(vec2(-0.6, 1).mul(time.mul(W.normalSpeed2)));

    const eps = 0.08;
    const n1x = tslNoise2D(p1.add(vec2(eps, 0))).sub(tslNoise2D(p1.sub(vec2(eps, 0))));
    const n1z = tslNoise2D(p1.add(vec2(0, eps))).sub(tslNoise2D(p1.sub(vec2(0, eps))));
    const n2x = tslNoise2D(p2.add(vec2(eps, 0))).sub(tslNoise2D(p2.sub(vec2(eps, 0))));
    const n2z = tslNoise2D(p2.add(vec2(0, eps))).sub(tslNoise2D(p2.sub(vec2(0, eps))));

    const nx = n1x.mul(W.normalStrength1).add(n2x.mul(W.normalStrength2));
    const nz = n1z.mul(W.normalStrength1).add(n2z.mul(W.normalStrength2));
    const perturbedNormal = normalWorld.add(vec3(nx, 0, nz)).normalize();

    const ndotv = clamp(dot(perturbedNormal, positionViewDirection), 0, 1);
    const fresnel = float(0.02).add(float(0.98).mul(pow(float(1).sub(ndotv), 5)));
    const skyReflect = mix(color(0x0b1630), color(0x1e2c4a), fresnel).mul(fresnel.mul(0.45));

    const foamNoise = tslNoise2D(wp.mul(0.8).add(vec2(time.mul(0.1), 0)));
    const foamMask = smoothstep(W.foamWidth, 0.0, shoreDist).mul(smoothstep(0.35, 0.75, foamNoise));
    const foamColor = vec3(0.55, 0.7, 0.75).mul(foamMask).mul(this.foamUniform);

    this.waterMat = new THREE.MeshStandardNodeMaterial({
      metalness: 0,
      side: THREE.DoubleSide,
    });
    this.waterMat.colorNode = waterColor;
    this.waterMat.roughnessNode = this.roughnessUniform;
    this.waterMat.normalNode = perturbedNormal;
    this.waterMat.emissiveNode = skyReflect.add(foamColor);
    this.materials.push(this.waterMat);
    this.applyMaterial(this.waterMat);

    // 2. Pre-filter near-lake lamps for instanced reflection streaks
    const mainOuter = this.worldData.lakes[0]?.outer ?? [];
    for (const lamp of this.getLamps()) {
      let minD2 = Infinity;
      for (let i = 0; i < mainOuter.length; i += 1) {
        const a = mainOuter[i]!;
        const b = mainOuter[(i + 1) % mainOuter.length]!;
        const d2 = pointSegDistSq(lamp.x, lamp.z, a[0], a[1], b[0], b[1]);
        if (d2 < minD2) minD2 = d2;
      }
      if (minD2 <= 40 * 40) {
        this.nearLakeLamps.push({
          x: lamp.x,
          z: lamp.z,
          color: new THREE.Color(lamp.isLed ? 0xcfe6ff : 0xffb347),
        });
      }
    }

    const streakGeo = new THREE.PlaneGeometry(W.streakWidth, W.streakLength);
    streakGeo.rotateX(-Math.PI / 2);
    this.geometries.push(streakGeo);

    const u = uv().x.sub(0.5).mul(2);
    const v = uv().y.sub(0.5).mul(2);
    const falloff = clamp(float(1).sub(u.mul(u)), 0, 1).mul(clamp(float(1).sub(v.mul(v)), 0, 1));
    const shimmer = sin(positionWorld.x.mul(1.8).add(positionWorld.z.mul(1.8)).add(time.mul(5.0)))
      .mul(0.35)
      .add(0.65);

    this.streakMat = new THREE.MeshBasicNodeMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    this.streakMat.colorNode = color(0xffffff);
    this.streakMat.opacityNode = falloff.mul(shimmer).mul(this.streakOpacityUniform);
    this.materials.push(this.streakMat);

    const maxStreaks = isLow ? 24 : 64;
    this.streakMesh = new THREE.InstancedMesh(streakGeo, this.streakMat, maxStreaks);
    this.streakMesh.frustumCulled = false;
    this.streakMesh.count = 0;
    ctx.scene.add(this.streakMesh);

    // 3. Two fountains near lake shore closest to loop 10% and 60%
    this.buildFountains(ctx, mainOuter);
  }

  private buildFountains(ctx: GameContext, outer: readonly [number, number][]): void {
    if (outer.length === 0) return;

    const jetGeo = new THREE.CylinderGeometry(0.06, 0.06, 6, 8);
    jetGeo.translate(0, 3, 0);
    const ringGeo = new THREE.TorusGeometry(2.2, 0.14, 8, 24);
    ringGeo.rotateX(Math.PI / 2);
    this.geometries.push(jetGeo, ringGeo);

    const scroll = fract(uv().y.sub(time.mul(1.3)));
    const grad = smoothstep(0.0, 0.5, scroll).mul(smoothstep(1.0, 0.5, scroll));
    this.fountainMat = new THREE.MeshBasicNodeMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.fountainMat.colorNode = color(0x88e8ff).mul(grad.mul(2.5).add(0.4));
    this.fountainMat.opacityNode = grad.mul(0.75).add(0.15);

    const baseMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.7 });
    this.materials.push(this.fountainMat, baseMat);

    const totalJets = 24;
    const jets = new THREE.InstancedMesh(jetGeo, this.fountainMat, totalJets);
    const bases = new THREE.InstancedMesh(ringGeo, baseMat, 2);

    let jetIdx = 0;
    const marks = [0.1, 0.6];
    for (let m = 0; m < marks.length; m += 1) {
      const lp = getLoopPointAtFraction(marks[m]!);
      let bestP = outer[0]!;
      let bestD2 = Infinity;
      for (const p of outer) {
        const d2 = (p[0] - lp.x) * (p[0] - lp.x) + (p[1] - lp.z) * (p[1] - lp.z);
        if (d2 < bestD2) {
          bestD2 = d2;
          bestP = p;
        }
      }
      // Step 8 m toward lake centroid (0,0) so fountain sits in water
      const len = Math.max(1, Math.hypot(bestP[0], bestP[1]));
      const fx = bestP[0] * (1 - 8 / len);
      const fz = bestP[1] * (1 - 8 / len);

      this.tmpPos.set(fx, -1.12, fz);
      this.tmpQuat.identity();
      this.tmpMat4.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      bases.setMatrixAt(m, this.tmpMat4);

      for (let k = 0; k < 12; k += 1) {
        const a = (k / 12) * Math.PI * 2;
        this.tmpPos.set(fx + Math.cos(a) * 1.8, -1.15, fz + Math.sin(a) * 1.8);
        this.tmpMat4.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        jets.setMatrixAt(jetIdx++, this.tmpMat4);
      }
    }
    bases.instanceMatrix.needsUpdate = true;
    jets.instanceMatrix.needsUpdate = true;
    ctx.scene.add(bases, jets);
  }

  update(): void {
    if (!this.ctx || !this.streakMesh) return;

    this.roughnessUniform.value = config.water.roughness;
    this.foamUniform.value = config.quality.preset === 'low' ? 0 : config.water.foamOpacity;
    this.streakOpacityUniform.value = config.water.streakOpacity;

    const cam = this.ctx.camera.position;
    const rangeSq = config.water.streakRange * config.water.streakRange;
    const maxCount = config.quality.preset === 'low' ? 24 : 64;
    let count = 0;

    for (let i = 0; i < this.nearLakeLamps.length && count < maxCount; i += 1) {
      const lamp = this.nearLakeLamps[i]!;
      const dx = lamp.x - cam.x;
      const dz = lamp.z - cam.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > rangeSq || d2 < 4) continue;

      const yaw = Math.atan2(dx, dz);
      this.tmpQuat.setFromAxisAngle(this.up, yaw);
      this.tmpPos.set(lamp.x - dx * 0.08, -1.19, lamp.z - dz * 0.08);
      this.tmpMat4.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.streakMesh.setMatrixAt(count, this.tmpMat4);
      this.streakMesh.setColorAt(count, lamp.color);
      count += 1;
    }

    this.streakMesh.count = count;
    if (count > 0) {
      this.streakMesh.instanceMatrix.needsUpdate = true;
      if (this.streakMesh.instanceColor) this.streakMesh.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
