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
