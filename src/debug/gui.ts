import GUI from 'lil-gui';
import {
  applyCarPreset,
  applyQualityPreset,
  config,
  type CarColorName,
  type CarPresetName,
  type QualityPresetName,
} from '../core/config';
import type { GameContext, System } from '../core/types';

/** Live config tuning panel via lil-gui, active when ?debug=1. */
export class DebugGuiSystem implements System {
  readonly name = 'debugGui';

  private gui: GUI | null = null;

  init(ctx: GameContext): void {
    if (!ctx.params.debug) return;

    const gui = new GUI({ title: 'Hatirjheel Debug' });
    this.gui = gui;

    const qualityFolder = gui.addFolder('Quality');
    qualityFolder
      .add(config.quality, 'preset', ['low', 'medium', 'high'])
      .name('preset')
      .onChange((value: QualityPresetName) => {
        applyQualityPreset(value);
        const pixelRatio =
          Math.min(window.devicePixelRatio, config.render.maxPixelRatio) *
          config.render.renderScale;
        ctx.renderer.setPixelRatio(pixelRatio);
        ctx.renderer.setSize(window.innerWidth, window.innerHeight, false);
        ctx.bus.emit('qualityChanged', { preset: value });
        for (const c of gui.controllersRecursive()) {
          c.updateDisplay();
        }
      });
    qualityFolder.add(config.quality, 'shadows');
    qualityFolder.add(config.quality, 'post');

    const renderFolder = gui.addFolder('Render');
    renderFolder.add(config.render, 'renderScale', 0.5, 1.0, 0.1).onChange((scale: number) => {
      const pixelRatio = Math.min(window.devicePixelRatio, config.render.maxPixelRatio) * scale;
      ctx.renderer.setPixelRatio(pixelRatio);
      ctx.renderer.setSize(window.innerWidth, window.innerHeight, false);
    });
    renderFolder.add(config.render, 'fov', 40, 100, 1).onChange((fov: number) => {
      ctx.camera.fov = fov;
      ctx.camera.updateProjectionMatrix();
    });

    const physicsFolder = gui.addFolder('Physics');
    physicsFolder.add(config.physics, 'gravity', -20, -1, 0.1);
    physicsFolder.add(config.physics, 'maxSubSteps', 1, 10, 1);

    const carFolder = gui.addFolder('Car');
    carFolder
      .add(config.car, 'preset', ['grip', 'drift'])
      .name('carPreset')
      .onChange((value: CarPresetName) => {
        applyCarPreset(value);
        for (const c of gui.controllersRecursive()) {
          c.updateDisplay();
        }
      });
    carFolder.add(config.car, 'frontFrictionSlip', 1.0, 5.0, 0.1);
    carFolder.add(config.car, 'rearFrictionSlip', 1.0, 5.0, 0.1);
    carFolder.add(config.car, 'stabilityGain', 0, 5000, 100);
    carFolder.add(config.car, 'colorName', ['crimson', 'obsidian', 'cobalt', 'pearl'] as CarColorName[]);
    carFolder.add(config.car.visualOffset, 'x', -0.5, 0.5, 0.01).name('offsetX');
    carFolder.add(config.car.visualOffset, 'y', -0.5, 0.5, 0.01).name('offsetY');
    carFolder.add(config.car.visualOffset, 'z', -0.5, 0.5, 0.01).name('offsetZ');

    const lightingFolder = gui.addFolder('Lighting');
    lightingFolder.add(config.lighting, 'exposure', 0.2, 3.0, 0.05);
    lightingFolder.add(config.lighting, 'wetness', 0, 1, 0.05);

    const waterFolder = gui.addFolder('Water');
    waterFolder.add(config.water, 'roughness', 0.01, 0.4, 0.01);
    waterFolder.add(config.water, 'streakOpacity', 0, 1, 0.05);
    waterFolder.add(config.water, 'foamOpacity', 0, 1, 0.05);

    const audioFolder = gui.addFolder('Audio');
    audioFolder.add(config.audio, 'master', 0, 1, 0.05);
    audioFolder.add(config.audio, 'sfx', 0, 1, 0.05);
    audioFolder.add(config.audio, 'ambience', 0, 1, 0.05);
    audioFolder.add(config.audio, 'muted');

    const lmFolder = gui.addFolder('Landmark Placer');
    const lmState = { id: 'start-gate', x: 0, y: 0, z: 0, rotY: 0 };
    lmFolder.add(lmState, 'id');
    lmFolder.add(lmState, 'x', -2000, 2000, 0.5);
    lmFolder.add(lmState, 'y', -10, 50, 0.2);
    lmFolder.add(lmState, 'z', -2000, 2000, 0.5);
    lmFolder.add(lmState, 'rotY', -Math.PI, Math.PI, 0.05);
    lmFolder.add({ copyLandmarks: () => void navigator.clipboard?.writeText(JSON.stringify(lmState, null, 2)) }, 'copyLandmarks').name('Copy landmarks JSON');

    const actions = {
      copyConfigJson: (): void => {
        void navigator.clipboard?.writeText(JSON.stringify(config, null, 2));
      },
    };
    gui.add(actions, 'copyConfigJson').name('Copy config JSON');
  }

  dispose(): void {
    this.gui?.destroy();
    this.gui = null;
  }
}
