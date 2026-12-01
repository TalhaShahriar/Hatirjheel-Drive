import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import type { GameContext, System } from '../core/types';

function createSkyGradientTexture(topColor: string, bottomColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, bottomColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Minimal test scene for Step 0.1 verification. */
export class TestSceneSystem implements System {
  readonly name = 'testScene';

  private skyTexture: THREE.CanvasTexture | null = null;
  private groundGeo: THREE.PlaneGeometry | null = null;
  private groundMat: THREE.MeshStandardMaterial | null = null;
  private cubeGeo: THREE.BoxGeometry | null = null;
  private cubeMat: THREE.MeshStandardMaterial | null = null;
  private cube: THREE.Mesh | null = null;

  private prevYaw = 0;
  private currYaw = 0;

  init(ctx: GameContext): void {
    const t = config.testScene;

    this.skyTexture = createSkyGradientTexture(t.skyTopColor, t.skyBottomColor);
    ctx.scene.background = this.skyTexture;

    ctx.camera.position.set(...t.cameraPos);
    ctx.camera.lookAt(...t.cubePos);

    const ambient = new THREE.AmbientLight(t.ambientColor, t.ambientIntensity);
    ctx.scene.add(ambient);

    const sun = new THREE.DirectionalLight(t.sunColor, t.sunIntensity);
    sun.position.set(...t.sunPos);
    ctx.scene.add(sun);

    this.groundGeo = new THREE.PlaneGeometry(t.groundSize, t.groundSize);
    this.groundMat = new THREE.MeshStandardMaterial({ color: t.groundColor });
    const ground = new THREE.Mesh(this.groundGeo, this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ctx.scene.add(ground);

    this.cubeGeo = new THREE.BoxGeometry(t.cubeSize, t.cubeSize, t.cubeSize);
    this.cubeMat = new THREE.MeshStandardMaterial({ color: t.cubeColor });
    this.cube = new THREE.Mesh(this.cubeGeo, this.cubeMat);
    this.cube.position.set(...t.cubePos);
    ctx.scene.add(this.cube);
  }

  fixedUpdate(dt: number): void {
    this.prevYaw = this.currYaw;
    this.currYaw += config.testScene.cubeSpinRadPerSec * dt;
  }

  update(_dt: number, alpha: number): void {
    if (!this.cube) return;
    this.cube.rotation.y = this.prevYaw + (this.currYaw - this.prevYaw) * alpha;
  }

  dispose(): void {
    this.skyTexture?.dispose();
    this.groundGeo?.dispose();
    this.groundMat?.dispose();
    this.cubeGeo?.dispose();
    this.cubeMat?.dispose();
  }
}
