export type QualityPresetName = 'low' | 'medium' | 'high';
export type CarPresetName = 'grip' | 'drift';
export type CarColorName = 'crimson' | 'obsidian' | 'cobalt' | 'pearl';

export interface QualityPreset {
  renderScale: number;
  shadows: boolean;
  post: boolean;
}

export interface CarPreset {
  frontFrictionSlip: number;
  rearFrictionSlip: number;
  stabilityGain: number;
}

export const qualityPresets: Record<QualityPresetName, QualityPreset> = {
  low: { renderScale: 0.6, shadows: false, post: false },
  medium: { renderScale: 0.8, shadows: true, post: true },
  high: { renderScale: 1.0, shadows: true, post: true },
};

export const carPresets: Record<CarPresetName, CarPreset> = {
  grip: { frontFrictionSlip: 3.2, rearFrictionSlip: 3.4, stabilityGain: 2500 },
  drift: { frontFrictionSlip: 3.0, rearFrictionSlip: 2.2, stabilityGain: 1000 },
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
    gamepadDeadzone: 0.12,
    gamepadSteerExponent: 1.4,
  },
  car: {
    preset: 'grip' as CarPresetName,
    colorName: 'crimson' as CarColorName,
    palette: {
      crimson: 0x8a0f1a,
      obsidian: 0x161920,
      cobalt: 0x0f3b8a,
      pearl: 0xd8dee9,
    } as Record<CarColorName, number>,
    useModelWheels: true,
    wheelNodePatterns: [
      'wheel_fl',
      'wheel_fr',
      'wheel_rl',
      'wheel_rr',
      'Wheel.FL',
      'Wheel.FR',
      'Wheel.RL',
      'Wheel.RR',
      'wheel_front_left',
      'wheel_front_right',
      'wheel_rear_left',
      'wheel_rear_right',
    ] as readonly string[],
    visualOffset: { x: 0, y: 0, z: 0 },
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
    frontFrictionSlip: 3.2,
    rearFrictionSlip: 3.4,
    dampingCompression: 2.4,
    dampingRelaxation: 3.0,
    engineForce: 12000,
    engineCurve: [
      [0, 12800],
      [60, 12400],
      [120, 11000],
      [180, 9800],
      [240, 8200],
      [290, 6200],
    ] as readonly (readonly [number, number])[],
    brakeForce: 60,
    handbrakeForce: 100,
    handbrakeSlipMult: 0.45,
    handbrakeBrakeRatio: 0.4,
    handbrakeRecoverSeconds: 0.4,
    maxSteerAngle: 0.5,
    minSteerAngle: 0.12,
    steerReduceSpeedKmh: 250,
    stabilityGain: 2500,
    stabilityYawExcess: 0.6,
    antiRollThreshold: 2.5,
    antiRollDamping: 1800,
    autoFlipDotThreshold: 0.2,
    autoFlipSeconds: 2.0,
    airDensity: 1.2,
    dragCoeff: 0.68,
    frontalArea: 2.1,
    rollingResistance: 130,
    downforce: 0.5,
    maxDownforce: 6000,
    spawnPos: [150, 1, 0] as [number, number, number],
    spawnHeadingRad: 0,
    impactMinDeltaMs: 4,
    impactFullDeltaMs: 22,
  },
  testTrack: {
    radiusX: 150,
    radiusZ: 90,
    roadWidth: 12,
    curbSpacing: 2,
    coneCount: 10,
    segments: 240,
  },
  world: {
    lakeY: -1.2,
    groundY: -0.05,
    embankmentWidth: 4,
    embankmentRoadSkipDist: 3,
    boundaryMargin: 150,
    boundaryHeight: 20,
    boundaryThickness: 10,
    lakeSubdivMaxEdge: 40,
    shoreDistCap: 30,
  },
  respawn: {
    waterY: -1.0,
    fadeSeconds: 1.0,
    flippedStopSeconds: 5.0,
    flippedDotThreshold: 0.2,
  },
  camera: {
    chaseDist: 6.5,
    chaseHeight: 2.2,
    chaseLookAhead: 6.0,
    chaseLookHeight: 1.0,
    farChaseDist: 12.0,
    farChaseHeight: 4.5,
    hoodOffset: [0, 0.75, 0.2] as readonly [number, number, number],
    hoodLookAhead: 1.0,
    springStiffness: 6,
    springDamping: 2,
    velBlendMinKmh: 5,
    velBlendMaxKmh: 60,
    velBlendMaxWeight: 0.7,
    dirSmoothRate: 6,
    fovMin: 60,
    fovMax: 80,
    fovMaxSpeedKmh: 250,
    fovSmoothRate: 4,
    shakeBaseAmp: 0.01,
    shakeSpeedAmp: 0.0001,
    impactMaxAmp: 0.15,
    impactDecaySeconds: 0.3,
    minGroundClearance: 0.5,
  },
  hud: {
    idleRpm: 900,
    redlineRpm: 8000,
    shiftPointsKmh: [60, 105, 150, 190, 230] as readonly number[],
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
    exposure: 0.95,
    wetness: 0.7,
    toneMapping: 'agx' as 'agx' | 'aces',
    environmentIntensity: 0.6,
    skyZenithColor: 0x05070f,
    skyMidColor: 0x0e1d40,
    skyHorizonColor: 0xff8a3d,
    skyHorizonDeg: 8,
    skyHorizonStrength: 0.42,
    starMinElevDeg: 25,
    starIntensity: 0.4,
    moonColor: 0x8fb2ff,
    moonIntensity: 0.48,
    moonAzimuthDeg: 215,
    moonElevationDeg: 35,
    moonShadowSize: 1024,
    moonShadowExtent: 150,
    moonShadowBias: -0.0005,
    moonShadowNormalBias: 0.04,
    fogColor: 0x261e2e,
    fogDensity: 0.0009,
    fogScaleHeight: 45,
  },
  post: {
    bloomThreshold: 0.9,
    bloomStrength: 0.9,
    bloomRadius: 0.6,
    vignetteStrength: 0.35,
    shadowBlueLift: 0.04,
    highlightWarmth: 0.03,
    radialBlurStartKmh: 150,
    radialBlurMaxKmh: 280,
    radialBlurMaxStrength: 0.3,
  },
  water: {
    deepColor: 0x04121a,
    shallowColor: 0x0a2a33,
    shallowFadeMeters: 6,
    roughness: 0.05,
    normalScale1: 0.08,
    normalSpeed1: 0.03,
    normalStrength1: 0.25,
    normalScale2: 0.21,
    normalSpeed2: 0.05,
    normalStrength2: 0.15,
    foamWidth: 0.4,
    foamOpacity: 0.25,
    streakOpacity: 0.45,
    streakWidth: 2.0,
    streakLength: 12.0,
    streakRange: 150,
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
    groundSize: 600,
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

export function applyCarPreset(name: CarPresetName): void {
  const preset = carPresets[name];
  config.car.preset = name;
  config.car.frontFrictionSlip = preset.frontFrictionSlip;
  config.car.rearFrictionSlip = preset.rearFrictionSlip;
  config.car.stabilityGain = preset.stabilityGain;
}
