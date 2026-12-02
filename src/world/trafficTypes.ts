import * as THREE from 'three/webgpu';

export type TrafficVehicleType = 'rickshaw' | 'cng' | 'bus' | 'car' | 'motorbike';

export interface TrafficTypeSpec {
  type: TrafficVehicleType;
  weight: number;
  minKmh: number;
  maxKmh: number;
  width: number;
  height: number;
  length: number;
  colors: readonly number[];
  geometry: THREE.BufferGeometry;
}

function mergeBoxParts(parts: THREE.BoxGeometry[]): THREE.BufferGeometry {
  let vTotal = 0;
  let iTotal = 0;
  for (const g of parts) {
    vTotal += g.getAttribute('position').count;
    iTotal += g.index ? g.index.count : g.getAttribute('position').count;
  }
  const pos = new Float32Array(vTotal * 3);
  const norm = new Float32Array(vTotal * 3);
  const idx = new Uint32Array(iTotal);
  let vOff = 0;
  let iOff = 0;
  for (const g of parts) {
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    pos.set(p.array as Float32Array, vOff * 3);
    norm.set(n.array as Float32Array, vOff * 3);
    if (g.index) {
      const gi = g.index.array;
      for (let i = 0; i < gi.length; i += 1) idx[iOff + i] = (gi[i] ?? 0) + vOff;
      iOff += gi.length;
    }
    vOff += p.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

function box(w: number, h: number, l: number, x: number, y: number, z: number): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, l);
  g.translate(x, y, z);
  return g;
}

/** Build low-poly box-based geometries (<1500 tris each) for 5 Dhaka traffic types. */
export function createTrafficTypeSpecs(): TrafficTypeSpec[] {
  return [
    {
      type: 'rickshaw',
      weight: 0.22,
      minKmh: 8,
      maxKmh: 14,
      width: 0.9,
      height: 1.7,
      length: 1.6,
      colors: [0xe63946, 0x2a9d8f, 0xe9c46a, 0x3a86ff, 0xf77f00],
      geometry: mergeBoxParts([
        box(0.85, 0.5, 1.0, 0, 0.55, 0.2),
        box(0.85, 0.7, 0.65, 0, 1.15, 0.35),
        box(0.3, 0.4, 0.6, 0, 0.5, -0.5),
      ]),
    },
    {
      type: 'cng',
      weight: 0.25,
      minKmh: 20,
      maxKmh: 35,
      width: 1.4,
      height: 1.75,
      length: 2.6,
      colors: [0x1f7a3a, 0x1b6d33, 0x248540],
      geometry: mergeBoxParts([
        box(1.35, 0.65, 2.4, 0, 0.55, 0),
        box(1.25, 0.75, 1.75, 0, 1.25, 0.15),
      ]),
    },
    {
      type: 'bus',
      weight: 0.14,
      minKmh: 25,
      maxKmh: 45,
      width: 2.5,
      height: 3.1,
      length: 10.0,
      colors: [0xc1121f, 0x1d3557, 0xe09f3e, 0x2b6cb0],
      geometry: mergeBoxParts([
        box(2.45, 2.5, 9.8, 0, 1.6, 0),
        box(2.3, 0.35, 9.2, 0, 0.35, 0),
      ]),
    },
    {
      type: 'car',
      weight: 0.24,
      minKmh: 30,
      maxKmh: 60,
      width: 1.8,
      height: 1.45,
      length: 4.3,
      colors: [0xd9d9d9, 0x2b2d42, 0x8d99ae, 0x457b9d, 0x9b2226, 0x1d1e22],
      geometry: mergeBoxParts([
        box(1.78, 0.6, 4.2, 0, 0.55, 0),
        box(1.5, 0.55, 2.1, 0, 1.12, 0.15),
      ]),
    },
    {
      type: 'motorbike',
      weight: 0.15,
      minKmh: 30,
      maxKmh: 60,
      width: 0.7,
      height: 1.25,
      length: 2.0,
      colors: [0x111111, 0xb5179e, 0xd90429, 0x0077b6],
      geometry: mergeBoxParts([
        box(0.45, 0.55, 1.7, 0, 0.55, 0),
        box(0.42, 0.5, 0.55, 0, 1.0, 0.15),
      ]),
    },
  ];
}
