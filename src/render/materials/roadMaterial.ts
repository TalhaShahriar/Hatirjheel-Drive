import * as THREE from 'three/webgpu';
import {
  dot,
  float,
  floor,
  fract,
  mix,
  normalMap,
  positionWorld,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import { config } from '../../core/config';
import { loadTexture } from '../loaders';

export interface RoadMaterialSet {
  road: THREE.MeshPhysicalNodeMaterial;
  curb: THREE.MeshStandardNodeMaterial;
  walkway: THREE.MeshStandardNodeMaterial;
  updateWetness(wetness: number): void;
  dispose(): void;
}

function tslValueNoise2D(p: THREE.Node<"vec2">): THREE.Node<"float"> {
  const i = floor(p);
  const f = fract(p);
  const u = f.mul(f).mul(float(3).sub(f.mul(2)));

  const hash = (c: THREE.Node<"vec2">): THREE.Node<"float"> =>
    fract(sin(dot(c, vec2(127.1, 311.7))).mul(43758.5453));

  const a = hash(i);
  const b = hash(i.add(vec2(1, 0)));
  const c = hash(i.add(vec2(0, 1)));
  const d = hash(i.add(vec2(1, 1)));

  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

function configureWrap(tex: THREE.Texture): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Load PBR textures and build TSL wet asphalt, painted curb, and walkway materials. */
export async function createRoadMaterials(): Promise<RoadMaterialSet> {
  const [
    asphaltCol,
    asphaltNor,
    asphaltOrm,
    concreteCol,
    concreteNor,
    concreteOrm,
    pavingCol,
    pavingNor,
    pavingOrm,
  ] = await Promise.all([
    loadTexture('assets/textures/asphalt/color.webp', THREE.SRGBColorSpace).then(configureWrap),
    loadTexture('assets/textures/asphalt/normal.webp', THREE.NoColorSpace).then(configureWrap),
    loadTexture('assets/textures/asphalt/orm.webp', THREE.NoColorSpace).then(configureWrap),
    loadTexture('assets/textures/concrete/color.webp', THREE.SRGBColorSpace).then(configureWrap),
    loadTexture('assets/textures/concrete/normal.webp', THREE.NoColorSpace).then(configureWrap),
    loadTexture('assets/textures/concrete/orm.webp', THREE.NoColorSpace).then(configureWrap),
    loadTexture('assets/textures/paving/color.webp', THREE.SRGBColorSpace).then(configureWrap),
    loadTexture('assets/textures/paving/normal.webp', THREE.NoColorSpace).then(configureWrap),
    loadTexture('assets/textures/paving/orm.webp', THREE.NoColorSpace).then(configureWrap),
  ]);

  const wetUniform = uniform(config.lighting.wetness);

  // 1. Wet asphalt road material
  const roadUv = vec2(uv().x.mul(2.5), uv().y);
  const roadTexCol = texture(asphaltCol, roadUv);
  const roadTexNor = texture(asphaltNor, roadUv);
  const roadTexOrm = texture(asphaltOrm, roadUv);

  const puddleNoise = tslValueNoise2D(positionWorld.xz.mul(0.05));
  const puddleMask = smoothstep(0.45, 0.72, puddleNoise);
  const wetFactor = wetUniform.mul(puddleMask.mul(0.8).add(0.2));

  const road = new THREE.MeshPhysicalNodeMaterial({
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  road.colorNode = roadTexCol.rgb.mul(float(1).sub(wetFactor.mul(0.25)));
  road.normalNode = normalMap(roadTexNor);
  road.roughnessNode = mix(roadTexOrm.g, float(0.08), wetFactor);
  road.aoNode = roadTexOrm.r;
  road.clearcoatNode = wetFactor.mul(0.65);
  road.clearcoatRoughnessNode = float(0.06);

  // 2. Concrete curb with alternating 1.5 m faded red / white paint
  const curbUv = vec2(uv().x, uv().y.mul(0.5));
  const curbTexCol = texture(concreteCol, curbUv);
  const curbTexNor = texture(concreteNor, curbUv);
  const curbTexOrm = texture(concreteOrm, curbUv);

  // curb uv().y = s / 2 -> 3 m period (1.5 m red, 1.5 m white)
  const stripe = step(0.5, fract(uv().y.mul(2 / 3)));
  const redPaint = curbTexCol.rgb.mul(vec3(0.85, 0.24, 0.22));
  const whitePaint = curbTexCol.rgb.mul(vec3(1.15, 1.15, 1.12)).add(vec3(0.18, 0.18, 0.18));
  const curbPaint = mix(redPaint, whitePaint, stripe);

  const curb = new THREE.MeshStandardNodeMaterial({
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  curb.colorNode = curbPaint.mul(float(1).sub(wetUniform.mul(0.22)));
  curb.normalNode = normalMap(curbTexNor);
  curb.roughnessNode = mix(curbTexOrm.g, curbTexOrm.g.mul(0.6), wetUniform);
  curb.aoNode = curbTexOrm.r;

  // 3. Paving-tile walkway (0.6 m tile scale)
  const walkUv = vec2(uv().x.mul(5.0), uv().y.mul(4.0 / 0.6));
  const walkTexCol = texture(pavingCol, walkUv);
  const walkTexNor = texture(pavingNor, walkUv);
  const walkTexOrm = texture(pavingOrm, walkUv);

  const walkway = new THREE.MeshStandardNodeMaterial({
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  walkway.colorNode = walkTexCol.rgb.mul(1.12).mul(float(1).sub(wetUniform.mul(0.15)));
  walkway.normalNode = normalMap(walkTexNor);
  walkway.roughnessNode = mix(walkTexOrm.g, walkTexOrm.g.mul(0.5), wetUniform);
  walkway.aoNode = walkTexOrm.r;

  return {
    road,
    curb,
    walkway,
    updateWetness(wetness: number): void {
      wetUniform.value = wetness;
    },
    dispose(): void {
      road.dispose();
      curb.dispose();
      walkway.dispose();
    },
  };
}
