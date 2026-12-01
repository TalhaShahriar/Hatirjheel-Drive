import * as THREE from 'three/webgpu';
import {
  dot,
  float,
  length,
  mix,
  pass,
  screenUV,
  smoothstep,
  uniform,
  vec3,
  vec4,
} from 'three/tsl';
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js';
import { fxaa } from 'three/examples/jsm/tsl/display/FXAANode.js';
import { radialBlur } from 'three/examples/jsm/tsl/display/radialBlur.js';
import { config } from '../core/config';
import type { GameContext, System } from '../core/types';
import type { VehicleTelemetry } from '../vehicle/vehicle';

/** Node-based RenderPipeline (bloom, speed radial blur, color grade, vignette, FXAA). */
export class PostSystem implements System {
  readonly name = 'post';

  private ctx: GameContext | null = null;
  private readonly getTelemetry: () => VehicleTelemetry;
  private pipeline: THREE.RenderPipeline | null = null;
  private readonly blurWeight = uniform(0);

  constructor(getTelemetry: () => VehicleTelemetry) {
    this.getTelemetry = getTelemetry;
  }

  isActive(): boolean {
    if (!this.ctx) return false;
    return !this.ctx.params.nopost && config.quality.post && config.quality.preset !== 'low';
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;
    const P = config.post;

    const scenePass = pass(ctx.scene, ctx.camera);
    const sceneColor = scenePass.getTextureNode('output');

    const bloomPass = bloom(sceneColor, P.bloomStrength, P.bloomRadius, P.bloomThreshold);
    const withBloom = sceneColor.add(bloomPass);

    const blurred = radialBlur(withBloom, {
      weight: this.blurWeight,
      decay: float(0.95),
      count: float(6),
    }) as ReturnType<typeof vec4>;
    const withBlur = mix(withBloom, blurred, this.blurWeight);

    // Subtle color grade: lift shadows toward blue (+4%), warm highlights (+3%)
    const lum = dot(withBlur.rgb, vec3(0.2126, 0.7152, 0.0722));
    const shadowMask = smoothstep(0.4, 0.0, lum);
    const highMask = smoothstep(0.5, 1.0, lum);
    const gradedRgb = withBlur.rgb
      .add(shadowMask.mul(vec3(0.0, 0.01, P.shadowBlueLift)))
      .add(highMask.mul(vec3(P.highlightWarmth, P.highlightWarmth * 0.5, -0.01)));

    // Vignette
    const vigDist = length(screenUV.sub(0.5));
    const vig = smoothstep(0.25, 0.85, vigDist).mul(P.vignetteStrength);
    const vigRgb = gradedRgb.mul(float(1).sub(vig));

    const finalColor = fxaa(vec4(vigRgb, withBlur.a));
    this.pipeline = new THREE.RenderPipeline(ctx.renderer, finalColor);
  }

  update(): void {
    if (!this.isActive()) {
      this.blurWeight.value = 0;
      return;
    }
    const P = config.post;
    const speed = this.getTelemetry().speedKmh;
    const t = Math.max(
      0,
      Math.min(1, (speed - P.radialBlurStartKmh) / (P.radialBlurMaxKmh - P.radialBlurStartKmh)),
    );
    this.blurWeight.value = t * P.radialBlurMaxStrength;
  }

  render(): boolean {
    if (!this.pipeline || !this.isActive()) return false;
    this.pipeline.render();
    return true;
  }

  dispose(): void {
    this.pipeline?.dispose();
    this.pipeline = null;
  }
}
