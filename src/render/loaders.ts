import * as THREE from 'three/webgpu';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export type ProgressCallback = (loaded: number, total: number) => void;

const gltfCache = new Map<string, GLTF>();
const textureCache = new Map<string, THREE.Texture>();

let gltfLoader: GLTFLoader | null = null;
let ktx2Loader: KTX2Loader | null = null;
let texLoader: THREE.TextureLoader | null = null;

function resolveUrl(url: string): string {
  if (/^https?:\/\//i.test(url) || url.startsWith('/')) return url;
  const base = import.meta.env.BASE_URL ?? '/';
  return `${base.endsWith('/') ? base : `${base}/`}${url}`;
}

function updateLoadingBar(loaded: number, total: number): void {
  const fill = document.querySelector<HTMLElement>('#loading .loading-bar-fill');
  if (!fill || total <= 0) return;
  const pct = Math.min(100, Math.round((loaded / total) * 100));
  fill.style.animation = 'none';
  fill.style.width = `${pct}%`;
}

/** Configure GLTFLoader, KTX2Loader, and MeshoptDecoder once renderer is ready. */
export function initLoaders(renderer: THREE.WebGPURenderer): void {
  if (gltfLoader) return;

  const base = import.meta.env.BASE_URL ?? '/';
  const basisPath = `${base.endsWith('/') ? base : `${base}/`}basis/`;

  ktx2Loader = new KTX2Loader().setTranscoderPath(basisPath).detectSupport(renderer);
  gltfLoader = new GLTFLoader().setKTX2Loader(ktx2Loader).setMeshoptDecoder(MeshoptDecoder);
  texLoader = new THREE.TextureLoader();
}

/** Load and cache a glTF/GLB model with Meshopt + KTX2 support. */
export async function loadGLTF(url: string, onProgress?: ProgressCallback): Promise<GLTF> {
  const resolved = resolveUrl(url);
  const cached = gltfCache.get(resolved);
  if (cached) return cached;

  if (!gltfLoader) {
    throw new Error('Loaders not initialized; call initLoaders(renderer) first');
  }

  const gltf = await gltfLoader.loadAsync(resolved, (ev) => {
    updateLoadingBar(ev.loaded, ev.total);
    onProgress?.(ev.loaded, ev.total);
  });
  gltfCache.set(resolved, gltf);
  return gltf;
}

/** Load and cache a KTX2 or standard image texture with explicit colorSpace. */
export async function loadTexture(
  url: string,
  colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace,
): Promise<THREE.Texture> {
  const resolved = resolveUrl(url);
  const cacheKey = `${resolved}|${colorSpace}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  if (!ktx2Loader || !texLoader) {
    throw new Error('Loaders not initialized; call initLoaders(renderer) first');
  }

  const texture = resolved.toLowerCase().endsWith('.ktx2')
    ? await ktx2Loader.loadAsync(resolved)
    : await texLoader.loadAsync(resolved);

  texture.colorSpace = colorSpace;
  texture.needsUpdate = true;
  textureCache.set(cacheKey, texture);
  return texture;
}

/** Dispose all cached GLTFs, textures, and KTX2 worker resources. */
export function disposeCached(): void {
  for (const gltf of gltfCache.values()) {
    gltf.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m?.dispose();
      }
    });
  }
  gltfCache.clear();

  for (const tex of textureCache.values()) {
    tex.dispose();
  }
  textureCache.clear();

  ktx2Loader?.dispose();
  ktx2Loader = null;
  gltfLoader = null;
  texLoader = null;
}
