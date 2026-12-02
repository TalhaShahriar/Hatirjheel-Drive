import * as THREE from 'three/webgpu';
import {
  dot,
  float,
  floor,
  fract,
  normalWorld,
  positionLocal,
  sin,
  uniform,
  vec3,
} from 'three/tsl';
import { config, type CarColorName } from '../../core/config';

export interface CarMaterialSet {
  paint: THREE.MeshPhysicalNodeMaterial;
  glass: THREE.MeshStandardMaterial;
  tire: THREE.MeshStandardMaterial;
  rim: THREE.MeshStandardMaterial;
  carbon: THREE.MeshStandardMaterial;
  setColor(name: CarColorName): void;
  dispose(): void;
}

/** Build metallic-flake TSL car paint, dark glass, rubber tire, and alloy rim materials. */
export function createCarMaterials(): CarMaterialSet {
  const initialHex = config.car.palette[config.car.colorName];
  const paintColor = uniform(new THREE.Color(initialHex));

  // High-frequency metallic flake normal perturbation (strength 0.05)
  const cell = floor(positionLocal.mul(180));
  const fx = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))).mul(43758.5453)).sub(0.5);
  const fz = fract(sin(dot(cell, vec3(93.9898, 67.345, 11.135))).mul(24634.6345)).sub(0.5);

  const paint = new THREE.MeshPhysicalNodeMaterial({
    metalness: 0.6,
    roughness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  paint.colorNode = paintColor;
  paint.normalNode = normalWorld.add(vec3(fx.mul(0.05), float(0), fz.mul(0.05))).normalize();

  const glass = new THREE.MeshStandardMaterial({
    color: 0x0a1015,
    roughness: 0.05,
    metalness: 0.15,
  });

  const tire = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    roughness: 0.9,
    metalness: 0.05,
  });

  const rim = new THREE.MeshStandardMaterial({
    color: 0xadb5bd,
    roughness: 0.25,
    metalness: 0.85,
  });

  const carbon = new THREE.MeshStandardMaterial({
    color: 0x181c22,
    roughness: 0.45,
    metalness: 0.25,
  });

  return {
    paint,
    glass,
    tire,
    rim,
    carbon,
    setColor(name: CarColorName): void {
      const hex = config.car.palette[name];
      paintColor.value.setHex(hex);
    },
    dispose(): void {
      paint.dispose();
      glass.dispose();
      tire.dispose();
      rim.dispose();
      carbon.dispose();
    },
  };
}
