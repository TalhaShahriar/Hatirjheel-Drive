import * as THREE from 'three/webgpu';
import {
  clamp,
  color,
  dot,
  exponentialHeightFogFactor,
  float,
  floor,
  fog,
  fract,
  mix,
  positionLocal,
  sin,
  smoothstep,
  vec3,
} from 'three/tsl';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { config } from '../core/config';
import type { GameContext, System } from '../core/types';
import type { VehicleTelemetry } from '../vehicle/vehicle';

/** Night sky dome (TSL gradient + stars), Poly Haven HDRI env, moon shadow, height fog. */
export class EnvironmentSystem implements System {
  readonly name = 'environment';

  private ctx: GameContext | null = null;
  private readonly getTelemetry: () => VehicleTelemetry;

  private skyMesh: THREE.Mesh | null = null;
  private skyGeo: THREE.SphereGeometry | null = null;
  private skyMat: THREE.MeshBasicNodeMaterial | null = null;
  private envTex: THREE.Texture | null = null;
  private moonLight: THREE.DirectionalLight | null = null;
  private readonly moonDir = new THREE.Vector3();

  constructor(getTelemetry: () => VehicleTelemetry) {
    this.getTelemetry = getTelemetry;
  }

  async init(ctx: GameContext): Promise<void> {
    this.ctx = ctx;
    const L = config.lighting;

    // 1. Tone mapping & color space
    ctx.renderer.outputColorSpace = THREE.SRGBColorSpace;
    ctx.renderer.toneMapping =
      L.toneMapping === 'aces' ? THREE.ACESFilmicToneMapping : THREE.AgXToneMapping;
    ctx.renderer.toneMappingExposure = L.exposure;
    ctx.renderer.shadowMap.enabled = config.quality.shadows;

    // 2. TSL sky dome (not the HDRI)
    this.skyGeo = new THREE.SphereGeometry(2000, 32, 24);
    this.skyMat = new THREE.MeshBasicNodeMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });

    const dir = positionLocal.normalize();
    const y = clamp(dir.y, -1, 1);
    const zenith = color(L.skyZenithColor);
    const mid = color(L.skyMidColor);
    const horizon = color(L.skyHorizonColor);

    const skyGrad = mix(mid, zenith, smoothstep(0.06, 0.45, y));
    const horizonSin = Math.sin((L.skyHorizonDeg * Math.PI) / 180);
    const horizonBand = smoothstep(horizonSin * 1.15, 0.0, y.max(0));
    const baseSky = mix(skyGrad, horizon, horizonBand.mul(L.skyHorizonStrength));

    // Faint procedural stars above 25 deg elevation
    const starMinSin = Math.sin((L.starMinElevDeg * Math.PI) / 180);
    const starCell = floor(dir.mul(420));
    const hVal = fract(sin(dot(starCell, vec3(12.9898, 78.233, 37.719))).mul(43758.5453));
    const starMask = smoothstep(0.9965, 0.9995, hVal).mul(smoothstep(starMinSin, starMinSin + 0.15, y));
    this.skyMat.colorNode = baseSky.add(vec3(starMask.mul(L.starIntensity)));

    this.skyMesh = new THREE.Mesh(this.skyGeo, this.skyMat);
    this.skyMesh.frustumCulled = false;
    ctx.scene.add(this.skyMesh);

    // 3. Poly Haven HDRI for IBL reflections
    const base = import.meta.env.BASE_URL ?? '/';
    const hdrUrl = `${base.endsWith('/') ? base : `${base}/`}assets/env/blaubeuren_night_1k.hdr`;
    try {
      const loader = new RGBELoader();
      const tex = await loader.loadAsync(hdrUrl);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      this.envTex = tex;
      ctx.scene.environment = tex;
      ctx.scene.environmentIntensity = L.environmentIntensity;
    } catch (err) {
      console.warn('[Environment] HDRI load failed, using sky PMREM fallback:', err);
    }

    // 4. Moonlight (single DirectionalLight + texel-snapped shadow box)
    const az = (L.moonAzimuthDeg * Math.PI) / 180;
    const el = (L.moonElevationDeg * Math.PI) / 180;
    this.moonDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));

    const moon = new THREE.DirectionalLight(L.moonColor, L.moonIntensity);
    moon.position.copy(this.moonDir).multiplyScalar(150);
    moon.castShadow = config.quality.shadows;
    moon.shadow.mapSize.set(L.moonShadowSize, L.moonShadowSize);
    const half = L.moonShadowExtent * 0.5;
    moon.shadow.camera.left = -half;
    moon.shadow.camera.right = half;
    moon.shadow.camera.top = half;
    moon.shadow.camera.bottom = -half;
    moon.shadow.camera.near = 10;
    moon.shadow.camera.far = 400;
    moon.shadow.bias = L.moonShadowBias;
    moon.shadow.normalBias = L.moonShadowNormalBias;
    ctx.scene.add(moon);
    ctx.scene.add(moon.target);
    this.moonLight = moon;

    // 5. Exponential height fog
    ctx.scene.fogNode = fog(
      color(L.fogColor),
      exponentialHeightFogFactor(float(L.fogDensity), float(L.fogScaleHeight)),
    );
  }

  update(): void {
    if (!this.ctx) return;

    // Live-sync lighting config (for debug GUI)
    const L = config.lighting;
    this.ctx.renderer.toneMapping =
      L.toneMapping === 'aces' ? THREE.ACESFilmicToneMapping : THREE.AgXToneMapping;
    this.ctx.renderer.toneMappingExposure = L.exposure;
    this.ctx.scene.environmentIntensity = L.environmentIntensity;
    this.ctx.renderer.shadowMap.enabled = config.quality.shadows;

    if (this.skyMesh) {
      this.skyMesh.position.copy(this.ctx.camera.position);
    }

    if (this.moonLight) {
      this.moonLight.castShadow = config.quality.shadows;
      const carPos = this.getTelemetry().position;
      const texelSize = L.moonShadowExtent / L.moonShadowSize;
      const sx = Math.round(carPos.x / texelSize) * texelSize;
      const sz = Math.round(carPos.z / texelSize) * texelSize;
      this.moonLight.target.position.set(sx, 0, sz);
      this.moonLight.position.set(sx, 0, sz).addScaledVector(this.moonDir, 150);
      this.moonLight.target.updateMatrixWorld();
    }
  }

  dispose(): void {
    this.skyGeo?.dispose();
    this.skyMat?.dispose();
    this.envTex?.dispose();
  }
}
