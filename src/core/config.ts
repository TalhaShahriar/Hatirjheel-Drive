export type QualityPresetName = 'low' | 'medium' | 'high';

export interface QualityPreset {
  renderScale: number;
  shadows: boolean;
  post: boolean;
}

export const qualityPresets: Record<QualityPresetName, QualityPreset> = {
  low: { renderScale: 0.6, shadows: false, post: false },
  medium: { renderScale: 0.8, shadows: true, post: true },
  high: { renderScale: 1.0, shadows: true, post: true },
};

export const config = {
  seed: 12345,
  render: {
    renderScale: 1,
    maxPixelRatio: 1,
    fov: 60,
    near: 0.1,
    far: 3000,
  },
  quality: {
    preset: 'medium' as QualityPresetName,
    shadows: true,
    post: true,
  },
  physics: {
    fixedStep: 1 / 60,
    gravity: -9.81,
    maxSubSteps: 5,
  },
  input: {
    steerRate: 4,
    steerReturnRate: 6,
    throttleRate: 6,
    brakeRate: 6,
  },
  car: {
    mass: 1400,
    chassisSize: [2.0, 1.1, 4.5] as readonly [number, number, number],
    comOffsetY: -0.35,
    wheelX: 0.85,
    wheelY: -0.2,
    wheelZ: 1.4,
    wheelRadius: 0.35,
    wheelWidth: 0.28,
    suspensionRestLength: 0.3,
    suspensionStiffness: 35,
    maxSuspensionTravel: 0.25,
    frontFrictionSlip: 3.0,
    rearFrictionSlip: 3.2,
    dampingCompression: 2.4,
    dampingRelaxation: 3.0,
    engineForce: 9000,
    brakeForce: 60,
    handbrakeForce: 100,
    maxSteerAngle: 0.5,
    minSteerAngle: 0.15,
    steerReduceSpeedKmh: 200,
    downforce: 0.5,
    maxDownforce: 6000,
    spawnPos: [0, 1, 0] as readonly [number, number, number],
    followBack: 8,
    followUp: 3,
  },
  obstacles: {
    count: 30,
    minSize: 0.5,
    maxSize: 2.0,
    minDist: 20,
    maxDist: 150,
    color: 0x4a5568,
  },
  lighting: {
    exposure: 1,
  },
  debug: {
    showStats: false,
    readyFrameCount: 30,
    freeCamMoveSpeed: 12,
    freeCamFastMultiplier: 5,
    freeCamLookSensitivity: 0.0022,
    freeCamMaxPitchRad: 1.5,
  },
  dynamicResolution: {
    minScale: 0.5,
    step: 0.1,
    lowFpsThreshold: 40,
    highFpsThreshold: 58,
    windowSeconds: 2,
    cooldownSeconds: 2,
  },
  testScene: {
    groundSize: 200,
    groundColor: 0x222938,
    cubeSize: 1.5,
    cubeColor: 0xe63946,
    cubePos: [0, 1, 0] as readonly [number, number, number],
    cubeSpinRadPerSec: 0.8,
    cameraPos: [6, 4, 8] as readonly [number, number, number],
    sunColor: 0xffd6a5,
    sunIntensity: 2.2,
    sunPos: [12, 20, 10] as readonly [number, number, number],
    ambientColor: 0x8da9c4,
    ambientIntensity: 0.45,
    skyTopColor: '#0d1b2a',
    skyBottomColor: '#2a1b3d',
  },
};

export function applyQualityPreset(name: QualityPresetName): void {
  const preset = qualityPresets[name];
  config.quality.preset = name;
  config.render.renderScale = preset.renderScale;
  config.quality.shadows = preset.shadows;
  config.quality.post = preset.post;
}
