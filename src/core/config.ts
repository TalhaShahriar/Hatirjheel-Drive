export const CONFIG = {
  timing: {
    fixedDt: 1 / 60,
    maxFrameDt: 0.1,
  },
  render: {
    fov: 60,
    near: 0.1,
    far: 1000,
    skyColor: 0x1a2639,
    cameraPos: [0, 3.5, 8] as const,
    cameraLookAt: [0, 1, 0] as const,
  },
  testScene: {
    groundSize: 200,
    groundColor: 0x2c3545,
    cubeSize: 1.5,
    cubeColor: 0xe63946,
    cubeHeight: 1.25,
    cubeSpinRadPerSec: 1.2,
    sunIntensity: 2.0,
    sunColor: 0xffd6a5,
    sunPosition: [12, 20, 10] as const,
    ambientIntensity: 0.4,
    ambientColor: 0x8da9c4,
  },
} as const;
