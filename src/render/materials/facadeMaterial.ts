import * as THREE from 'three/webgpu';
import {
  attribute,
  color,
  dot,
  float,
  floor,
  fract,
  mix,
  normalLocal,
  normalMap,
  sin,
  step,
  texture,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import { config } from '../../core/config';
import { loadTexture } from '../loaders';

export interface FacadeMaterialSet {
  facade: THREE.MeshStandardNodeMaterial;
  dispose(): void;
}

function configureWrap(tex: THREE.Texture): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Load concrete & plaster PBR sets and build TSL facade material with lit windows & shop fronts. */
export async function createFacadeMaterial(): Promise<FacadeMaterialSet> {
  const [concCol, concNor, concOrm, plasCol, plasNor, plasOrm] = await Promise.all([
    loadTexture('assets/textures/facade_concrete/color.webp', THREE.SRGBColorSpace).then(configureWrap),
    loadTexture('assets/textures/facade_concrete/normal.webp', THREE.NoColorSpace).then(configureWrap),
    loadTexture('assets/textures/facade_concrete/orm.webp', THREE.NoColorSpace).then(configureWrap),
    loadTexture('assets/textures/facade_plaster/color.webp', THREE.SRGBColorSpace).then(configureWrap),
    loadTexture('assets/textures/facade_plaster/normal.webp', THREE.NoColorSpace).then(configureWrap),
    loadTexture('assets/textures/facade_plaster/orm.webp', THREE.NoColorSpace).then(configureWrap),
  ]);

  const aSeed = attribute('aBuildingSeed', 'float');
  const vCol = attribute('color', 'vec3');
  const texUv = uv().mul(0.5);

  const texMix = step(0.5, fract(aSeed.mul(0.371)));
  const concreteCol = texture(concCol, texUv).rgb;
  const plasterCol = texture(plasCol, texUv).rgb;
  const baseWallCol = mix(concreteCol, plasterCol, texMix).mul(vCol);

  const norTex = mix(texture(concNor, texUv), texture(plasNor, texUv), texMix);
  const ormTex = mix(texture(concOrm, texUv), texture(plasOrm, texUv), texMix);

  const isRoof = step(0.5, normalLocal.y);
  const isWall = float(1).sub(isRoof);

  const heightMeters = uv().y.mul(config.buildings.floorHeight);
  const isGround = float(1).sub(step(config.buildings.groundBandMeters, heightMeters)).mul(isWall);
  const isUpperWall = isWall.mul(float(1).sub(isGround));

  // Upper floor window grid (60% opening)
  const cell = fract(uv());
  const inWinX = step(0.2, cell.x).mul(step(cell.x, 0.8));
  const inWinY = step(0.2, cell.y).mul(step(cell.y, 0.8));
  const isWindow = inWinX.mul(inWinY).mul(isUpperWall);

  const winCoord = vec2(floor(uv().x).add(aSeed.mul(13.7)), floor(uv().y).add(aSeed.mul(7.3)));
  const winHash = fract(sin(dot(winCoord, vec2(127.1, 311.7))).mul(43758.5453));
  const isLit = step(0.45, winHash); // 55% lit
  const colHash = fract(winHash.mul(17.31));

  // 60% warm #ffcf8a, 25% cool #cfe3ff, 15% orange #ff9a4a
  const warmCol = vec3(1.0, 0.812, 0.541);
  const coolCol = vec3(0.812, 0.89, 1.0);
  const orangeCol = vec3(1.0, 0.604, 0.29);
  const winColor = mix(warmCol, mix(coolCol, orangeCol, step(0.85, colHash)), step(0.6, colHash));
  const winEmissive = winColor.mul(isLit.mul(isWindow).mul(config.buildings.windowIntensity));

  // Ground-floor shop-front band (first 4 m)
  const shopU = uv().x.mul(1.2);
  const shopCell = fract(shopU);
  const shopIdx = floor(shopU);
  const groundNormY = heightMeters.div(config.buildings.groundBandMeters);
  const inShop = step(0.12, shopCell)
    .mul(step(shopCell, 0.88))
    .mul(step(0.15, groundNormY))
    .mul(step(groundNormY, 0.78));

  const shopHash = fract(sin(dot(vec2(shopIdx, aSeed), vec2(91.7, 213.3))).mul(43758.5453));
  const s0 = mix(vec3(0.1, 0.85, 0.95), vec3(0.95, 0.2, 0.65), step(0.17, shopHash));
  const s1 = mix(s0, vec3(1.0, 0.7, 0.1), step(0.34, shopHash));
  const s2 = mix(s1, vec3(0.15, 0.9, 0.45), step(0.5, shopHash));
  const s3 = mix(s2, vec3(1.0, 0.35, 0.25), step(0.67, shopHash));
  const shopCol = mix(s3, vec3(0.6, 0.35, 1.0), step(0.84, shopHash));
  const shopEmissive = shopCol.mul(inShop.mul(isGround).mul(config.buildings.shopIntensity));

  // Darken ground band & roofs, dark glass for unlit windows
  const wallBase = mix(baseWallCol, baseWallCol.mul(0.45), isGround);
  const surfaceBase = mix(wallBase, baseWallCol.mul(0.65), isRoof);
  const finalColor = mix(surfaceBase, color(0x090c12), isWindow);

  const facade = new THREE.MeshStandardNodeMaterial({
    vertexColors: true,
  });
  facade.colorNode = finalColor;
  facade.roughnessNode = mix(ormTex.g, float(0.15), isWindow);
  facade.metalnessNode = mix(float(0.0), float(0.25), isWindow);
  facade.aoNode = ormTex.r;
  facade.normalNode = normalMap(norTex, vec2(0.6, 0.6));
  facade.emissiveNode = winEmissive.add(shopEmissive);

  return {
    facade,
    dispose: () => {
      facade.dispose();
    },
  };
}
