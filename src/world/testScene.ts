import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import { makeRng } from '../core/rng';
import type { GameContext, System } from '../core/types';

/** Ground plane, sky gradient, lighting, and 30 seeded static obstacle boxes. */
export class TestSceneSystem implements System {
  readonly name = 'testScene';

  private skyTexture: THREE.CanvasTexture | null = null;
  private groundGeo: THREE.PlaneGeometry | null = null;
  private groundMat: THREE.MeshStandardMaterial | null = null;
  private obstacleGeo: THREE.BoxGeometry | null = null;
  private obstacleMat: THREE.MeshStandardMaterial | null = null;

  init(ctx: GameContext): void {
    const t = config.testScene;

    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 128;
    const c2d = canvas.getContext('2d');
    if (c2d) {
      const grad = c2d.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, t.skyTopColor);
      grad.addColorStop(1, t.skyBottomColor);
      c2d.fillStyle = grad;
      c2d.fillRect(0, 0, canvas.width, canvas.height);
    }
    this.skyTexture = new THREE.CanvasTexture(canvas);
    this.skyTexture.colorSpace = THREE.SRGBColorSpace;
    ctx.scene.background = this.skyTexture;

    const ambient = new THREE.AmbientLight(t.ambientColor, t.ambientIntensity);
    ctx.scene.add(ambient);

    const sun = new THREE.DirectionalLight(t.sunColor, t.sunIntensity);
    sun.position.set(...t.sunPos);
    ctx.scene.add(sun);

    this.groundGeo = new THREE.PlaneGeometry(t.groundSize, t.groundSize);
    this.groundMat = new THREE.MeshStandardMaterial({ color: t.groundColor });
    const ground = new THREE.Mesh(this.groundGeo, this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ctx.scene.add(ground);

    const obs = config.obstacles;
    const rng = makeRng(config.seed);
    this.obstacleGeo = new THREE.BoxGeometry(1, 1, 1);
    this.obstacleMat = new THREE.MeshStandardMaterial({ color: obs.color, roughness: 0.85 });

    for (let i = 0; i < obs.count; i += 1) {
      const angle = rng() * Math.PI * 2;
      const dist = obs.minDist + rng() * (obs.maxDist - obs.minDist);
      const sx = obs.minSize + rng() * (obs.maxSize - obs.minSize);
      const sy = obs.minSize + rng() * (obs.maxSize - obs.minSize);
      const sz = obs.minSize + rng() * (obs.maxSize - obs.minSize);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      const y = sy * 0.5 - 0.05;

      const mesh = new THREE.Mesh(this.obstacleGeo, this.obstacleMat);
      mesh.scale.set(sx, sy, sz);
      mesh.position.set(x, y, z);
      ctx.scene.add(mesh);

      ctx.physics.createStaticCuboid([sx * 0.5, sy * 0.5, sz * 0.5], [x, y, z]);
    }
  }

  dispose(): void {
    this.skyTexture?.dispose();
    this.groundGeo?.dispose();
    this.groundMat?.dispose();
    this.obstacleGeo?.dispose();
    this.obstacleMat?.dispose();
  }
}
