import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three/webgpu';
import { CONFIG } from './core/config';
import { createGameLoop } from './core/loop';
import { createRenderer } from './render/renderer';

async function init(): Promise<void> {
  await RAPIER.init();

  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Missing #game-canvas element');
  }

  const rendererCtx = await createRenderer(canvas);
  console.info(`[Renderer] Active backend: ${rendererCtx.backend}`);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(CONFIG.render.skyColor);

  const camera = new THREE.PerspectiveCamera(
    CONFIG.render.fov,
    window.innerWidth / window.innerHeight,
    CONFIG.render.near,
    CONFIG.render.far,
  );
  camera.position.set(...CONFIG.render.cameraPos);
  camera.lookAt(...CONFIG.render.cameraLookAt);

  const ambientLight = new THREE.AmbientLight(
    CONFIG.testScene.ambientColor,
    CONFIG.testScene.ambientIntensity,
  );
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight(
    CONFIG.testScene.sunColor,
    CONFIG.testScene.sunIntensity,
  );
  sunLight.position.set(...CONFIG.testScene.sunPosition);
  scene.add(sunLight);

  const groundGeo = new THREE.PlaneGeometry(
    CONFIG.testScene.groundSize,
    CONFIG.testScene.groundSize,
  );
  const groundMat = new THREE.MeshStandardMaterial({ color: CONFIG.testScene.groundColor });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const cubeGeo = new THREE.BoxGeometry(
    CONFIG.testScene.cubeSize,
    CONFIG.testScene.cubeSize,
    CONFIG.testScene.cubeSize,
  );
  const cubeMat = new THREE.MeshStandardMaterial({ color: CONFIG.testScene.cubeColor });
  const cube = new THREE.Mesh(cubeGeo, cubeMat);
  cube.position.y = CONFIG.testScene.cubeHeight;
  scene.add(cube);

  let prevYaw = 0;
  let currYaw = 0;

  const loop = createGameLoop({
    fixedUpdate(dt: number): void {
      prevYaw = currYaw;
      currYaw += CONFIG.testScene.cubeSpinRadPerSec * dt;
    },
    render(alpha: number): void {
      cube.rotation.y = prevYaw + (currYaw - prevYaw) * alpha;
      rendererCtx.renderer.render(scene, camera);
    },
  });

  const onResize = (): void => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    rendererCtx.resize(window.innerWidth, window.innerHeight);
  };

  const teardown = (): void => {
    loop.stop();
    window.removeEventListener('resize', onResize);
    window.removeEventListener('beforeunload', teardown);
    groundGeo.dispose();
    groundMat.dispose();
    cubeGeo.dispose();
    cubeMat.dispose();
    void rendererCtx.dispose();
  };

  window.addEventListener('resize', onResize);
  window.addEventListener('beforeunload', teardown);

  const loadingEl = document.getElementById('loading-screen');
  if (loadingEl) {
    loadingEl.classList.add('hidden');
  }

  loop.start();
}

init().catch((err: unknown) => {
  console.error('Failed to initialize Hatirjheel Drive:', err);
  const loadingEl = document.getElementById('loading-screen');
  if (loadingEl) {
    loadingEl.textContent = 'Failed to start, see console.';
  }
});
