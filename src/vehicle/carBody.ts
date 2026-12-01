import * as THREE from 'three/webgpu';
import { config } from '../core/config';

export interface CarVisual {
  root: THREE.Group;
  wheelPivots: [THREE.Group, THREE.Group, THREE.Group, THREE.Group];
  wheelMeshes: [THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh];
  dispose(): void;
}

const WHEEL_NAMES = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'] as const;

/** Build a placeholder supercar mesh group (body, cabin, 4 wheels). */
export function buildPlaceholderCarMesh(): CarVisual {
  const root = new THREE.Group();
  const [width, height, length] = config.car.chassisSize;

  const bodyGeo = new THREE.BoxGeometry(width, height * 0.58, length);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x8b1e24, roughness: 0.35, metalness: 0.4 });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.position.y = 0.05;
  root.add(bodyMesh);

  const cabinGeo = new THREE.BoxGeometry(width * 0.76, height * 0.42, length * 0.44);
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0x1a1f2b, roughness: 0.2, metalness: 0.6 });
  const cabinMesh = new THREE.Mesh(cabinGeo, cabinMat);
  cabinMesh.position.set(0, height * 0.46, length * 0.04);
  root.add(cabinMesh);

  const wheelGeo = new THREE.CylinderGeometry(
    config.car.wheelRadius,
    config.car.wheelRadius,
    config.car.wheelWidth,
    16,
  );
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.8 });

  const positions: readonly [number, number, number][] = [
    [-config.car.wheelX, config.car.wheelY, -config.car.wheelZ],
    [config.car.wheelX, config.car.wheelY, -config.car.wheelZ],
    [-config.car.wheelX, config.car.wheelY, config.car.wheelZ],
    [config.car.wheelX, config.car.wheelY, config.car.wheelZ],
  ];

  const pivots: THREE.Group[] = [];
  const meshes: THREE.Mesh[] = [];

  for (let i = 0; i < 4; i += 1) {
    const pivot = new THREE.Group();
    pivot.name = WHEEL_NAMES[i] ?? `wheel_${i}`;
    const pos = positions[i] ?? [0, 0, 0];
    pivot.position.set(pos[0], pos[1], pos[2]);

    const mesh = new THREE.Mesh(wheelGeo, wheelMat);
    pivot.add(mesh);
    root.add(pivot);

    pivots.push(pivot);
    meshes.push(mesh);
  }

  return {
    root,
    wheelPivots: pivots as [THREE.Group, THREE.Group, THREE.Group, THREE.Group],
    wheelMeshes: meshes as [THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh],
    dispose(): void {
      bodyGeo.dispose();
      bodyMat.dispose();
      cabinGeo.dispose();
      cabinMat.dispose();
      wheelGeo.dispose();
      wheelMat.dispose();
    },
  };
}
