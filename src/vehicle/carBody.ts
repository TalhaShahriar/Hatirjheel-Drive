import * as THREE from 'three/webgpu';
import { config } from '../core/config';

export interface CarVisual {
  root: THREE.Group;
  wheelPivots: [THREE.Group, THREE.Group, THREE.Group, THREE.Group];
  wheelMeshes: [THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh];
  setLights(headlightsOn: boolean, braking: boolean, reversing: boolean, shadowsOn: boolean): void;
  dispose(): void;
}

const WHEEL_NAMES = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'] as const;

/** Build placeholder supercar mesh with SpotLight headlights, tail lights, reverse light. */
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

  // Headlight lenses & SpotLights (-Z is forward)
  const headLensGeo = new THREE.BoxGeometry(0.32, 0.12, 0.06);
  const headLensMat = new THREE.MeshStandardMaterial({
    color: 0xfff1d6,
    emissive: 0xfff1d6,
    emissiveIntensity: 3.5,
  });
  const spotLights: THREE.SpotLight[] = [];
  for (const sx of [-0.68, 0.68]) {
    const lens = new THREE.Mesh(headLensGeo, headLensMat);
    lens.position.set(sx, 0.12, -length * 0.5 - 0.01);
    root.add(lens);

    const spot = new THREE.SpotLight(0xfff1d6, 60, 70, 0.5, 0.6, 1.5);
    spot.position.set(sx, 0.15, -length * 0.5);
    spot.target.position.set(sx, -0.35, -length * 0.5 - 20);
    spot.shadow.mapSize.set(512, 512);
    spot.shadow.camera.near = 0.5;
    spot.shadow.camera.far = 70;
    root.add(spot);
    root.add(spot.target);
    spotLights.push(spot);
  }

  // Tail lights (+Z rear)
  const tailGeo = new THREE.BoxGeometry(0.38, 0.12, 0.06);
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff1e1e,
    emissive: 0xff1e1e,
    emissiveIntensity: 1.5,
  });
  for (const sx of [-0.68, 0.68]) {
    const tail = new THREE.Mesh(tailGeo, tailMat);
    tail.position.set(sx, 0.14, length * 0.5 + 0.01);
    root.add(tail);
  }

  // Reverse light (+Z rear center)
  const revGeo = new THREE.BoxGeometry(0.24, 0.1, 0.06);
  const revMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0,
  });
  const revMesh = new THREE.Mesh(revGeo, revMat);
  revMesh.position.set(0, 0.14, length * 0.5 + 0.01);
  root.add(revMesh);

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
    setLights(headlightsOn: boolean, braking: boolean, reversing: boolean, shadowsOn: boolean): void {
      headLensMat.emissiveIntensity = headlightsOn ? 3.5 : 0;
      for (const spot of spotLights) {
        spot.intensity = headlightsOn ? 60 : 0;
        spot.castShadow = headlightsOn && shadowsOn;
      }
      tailMat.emissiveIntensity = braking ? 4.0 : 1.5;
      revMat.emissiveIntensity = reversing ? 3.0 : 0;
    },
    dispose(): void {
      bodyGeo.dispose();
      bodyMat.dispose();
      cabinGeo.dispose();
      cabinMat.dispose();
      headLensGeo.dispose();
      headLensMat.dispose();
      tailGeo.dispose();
      tailMat.dispose();
      revGeo.dispose();
      revMat.dispose();
      wheelGeo.dispose();
      wheelMat.dispose();
    },
  };
}
