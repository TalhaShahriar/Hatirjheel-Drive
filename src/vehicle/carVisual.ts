import * as THREE from 'three/webgpu';
import { config, type CarColorName } from '../core/config';
import { createCarMaterials } from '../render/materials/carMaterial';
import type { CarVisual } from './carBody';

const WHEEL_NAMES = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'] as const;

function buildExtrudedBodyGeo(): THREE.BufferGeometry {
  // Side profile in 2D: x = forward/back (-2.25 front .. +2.25 rear), y = height
  const shape = new THREE.Shape();
  shape.moveTo(-2.22, -0.26);
  shape.lineTo(-2.24, -0.05);
  shape.lineTo(-1.85, 0.08);
  shape.lineTo(-1.05, 0.16); // hood
  shape.lineTo(-0.45, 0.48); // windshield
  shape.lineTo(0.65, 0.5); // roof
  shape.lineTo(1.55, 0.24); // rear deck
  shape.lineTo(2.22, 0.2);
  shape.lineTo(2.24, -0.22);
  shape.lineTo(1.75, -0.28);
  shape.lineTo(-1.75, -0.28);
  shape.closePath();

  const width = 1.82;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  // Center extrusion along Z then rotate +90 deg Y so profile X maps to -Z/+Z and depth maps to X
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Build sleek procedural supercar visual with TSL metallic paint, glass cabin, wing, and rims. */
export async function buildCarVisual(): Promise<CarVisual> {
  const mats = createCarMaterials();
  const root = new THREE.Group();
  const modelGroup = new THREE.Group();
  root.add(modelGroup);

  const bodyGeo = buildExtrudedBodyGeo();
  const bodyMesh = new THREE.Mesh(bodyGeo, mats.paint);
  modelGroup.add(bodyMesh);

  // Tapered glass cabin
  const cabinGeo = new THREE.BoxGeometry(1.42, 0.34, 1.75);
  const cabinMesh = new THREE.Mesh(cabinGeo, mats.glass);
  cabinMesh.position.set(0, 0.35, 0.1);
  modelGroup.add(cabinMesh);

  // Front splitter & rear wing
  const splitterGeo = new THREE.BoxGeometry(1.94, 0.05, 0.28);
  const splitter = new THREE.Mesh(splitterGeo, mats.carbon);
  splitter.position.set(0, -0.27, -2.18);
  modelGroup.add(splitter);

  const wingGeo = new THREE.BoxGeometry(1.88, 0.05, 0.32);
  const wing = new THREE.Mesh(wingGeo, mats.carbon);
  wing.position.set(0, 0.48, 2.02);
  modelGroup.add(wing);

  const pylonGeo = new THREE.BoxGeometry(0.05, 0.26, 0.16);
  for (const px of [-0.52, 0.52]) {
    const pylon = new THREE.Mesh(pylonGeo, mats.carbon);
    pylon.position.set(px, 0.33, 2.02);
    modelGroup.add(pylon);
  }

  // Headlight lenses & SpotLights (-Z forward)
  const headLensGeo = new THREE.BoxGeometry(0.34, 0.09, 0.06);
  const headLensMat = new THREE.MeshStandardMaterial({
    color: 0xfff1d6,
    emissive: 0xfff1d6,
    emissiveIntensity: 3.5,
  });
  const spotLights: THREE.SpotLight[] = [];
  for (const sx of [-0.66, 0.66]) {
    const lens = new THREE.Mesh(headLensGeo, headLensMat);
    lens.position.set(sx, 0.02, -2.23);
    modelGroup.add(lens);

    const spot = new THREE.SpotLight(0xfff1d6, 60, 70, 0.5, 0.6, 1.5);
    spot.position.set(sx, 0.15, -2.25);
    spot.target.position.set(sx, -0.35, -22.25);
    spot.shadow.mapSize.set(512, 512);
    spot.shadow.camera.near = 0.5;
    spot.shadow.camera.far = 70;
    root.add(spot);
    root.add(spot.target);
    spotLights.push(spot);
  }

  // Tail lights (+Z rear) & reverse light
  const tailGeo = new THREE.BoxGeometry(0.42, 0.09, 0.06);
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff1e1e,
    emissive: 0xff1e1e,
    emissiveIntensity: 1.5,
  });
  for (const sx of [-0.66, 0.66]) {
    const tail = new THREE.Mesh(tailGeo, tailMat);
    tail.position.set(sx, 0.1, 2.24);
    modelGroup.add(tail);
  }

  const revGeo = new THREE.BoxGeometry(0.24, 0.08, 0.06);
  const revMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0,
  });
  const revMesh = new THREE.Mesh(revGeo, revMat);
  revMesh.position.set(0, 0.1, 2.24);
  modelGroup.add(revMesh);

  // Wheels (tire + metallic rim)
  const tireGeo = new THREE.CylinderGeometry(
    config.car.wheelRadius,
    config.car.wheelRadius,
    config.car.wheelWidth,
    20,
  );
  tireGeo.rotateZ(Math.PI / 2);

  const rimGeo = new THREE.CylinderGeometry(
    config.car.wheelRadius * 0.62,
    config.car.wheelRadius * 0.62,
    config.car.wheelWidth + 0.015,
    12,
  );
  rimGeo.rotateZ(Math.PI / 2);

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

    const tireMesh = new THREE.Mesh(tireGeo, mats.tire);
    const rimMesh = new THREE.Mesh(rimGeo, mats.rim);
    tireMesh.add(rimMesh);
    pivot.add(tireMesh);
    root.add(pivot);

    pivots.push(pivot);
    meshes.push(tireMesh);
  }

  let lastColor: CarColorName = config.car.colorName;

  return {
    root,
    wheelPivots: pivots as [THREE.Group, THREE.Group, THREE.Group, THREE.Group],
    wheelMeshes: meshes as [THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh],
    setLights(headlightsOn: boolean, braking: boolean, reversing: boolean, shadowsOn: boolean): void {
      if (config.car.colorName !== lastColor) {
        lastColor = config.car.colorName;
        mats.setColor(lastColor);
      }
      modelGroup.position.set(
        config.car.visualOffset.x,
        config.car.visualOffset.y,
        config.car.visualOffset.z,
      );
      headLensMat.emissiveIntensity = headlightsOn ? 3.5 : 0;
      for (const spot of spotLights) {
        spot.intensity = headlightsOn ? 60 : 0;
        spot.castShadow = headlightsOn && shadowsOn;
      }
      tailMat.emissiveIntensity = braking ? 4.0 : 1.5;
      revMat.emissiveIntensity = reversing ? 3.0 : 0;
    },
    dispose(): void {
      mats.dispose();
      bodyGeo.dispose();
      cabinGeo.dispose();
      splitterGeo.dispose();
      wingGeo.dispose();
      pylonGeo.dispose();
      headLensGeo.dispose();
      headLensMat.dispose();
      tailGeo.dispose();
      tailMat.dispose();
      revGeo.dispose();
      revMat.dispose();
      tireGeo.dispose();
      rimGeo.dispose();
    },
  };
}
