import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

// Loaders and caches shared by every world. Assets load once per visit; a world asks for what it needs
// when it is built, and the homepage asks for the next world's assets while the current one is on screen.
// r179 note: RGBELoader is still the HDR loader here (HDRLoader arrives in r180).

const cache = new Map()
const once = (key, make) => {
  if (!cache.has(key)) cache.set(key, make().catch((err) => (cache.delete(key), Promise.reject(err))))
  return cache.get(key)
}

let gltf = null
let tex = null

// The studio: Poly Haven "Monochrome Studio 02" (CC0), darkened and warmed. The renderer prefilters it once.
export function studioEnvironment() {
  return once('env:studio', () =>
    new RGBELoader().loadAsync('/env/studio-dark.hdr').then((t) => {
      t.mapping = THREE.EquirectangularReflectionMapping
      t.userData.shared = true
      return t
    }),
  )
}

export function loadModel(url) {
  gltf ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  return once(`model:${url}`, () => gltf.loadAsync(url).then((g) => g.scene))
}

// A cloned copy of a cached model, so one scan can appear in more than one world.
export async function modelCopy(url) {
  return (await loadModel(url)).clone(true)
}

// A texture from /textures/{id}/{kind}-{size}.webp (Poly Haven sets, CC0). Colour maps are sRGB.
export function loadTexture(id, kind, size = 1024, { repeat = 1, anisotropy = 8 } = {}) {
  tex ??= new THREE.TextureLoader()
  return once(`tex:${id}:${kind}:${size}:${repeat}`, () =>
    tex.loadAsync(`/textures/${id}/${kind}-${size}.webp`).then((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.repeat.set(repeat, repeat)
      t.anisotropy = anisotropy
      if (kind === 'color') t.colorSpace = THREE.SRGBColorSpace
      t.userData.shared = true
      return t
    }),
  )
}

// A canvas painted pixel by pixel (grey noise, masks) as a repeating texture.
export function paintedTexture(size, paint, { repeat = 1, srgb = false } = {}) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  const img = g.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = paint(x / size, y / size)
      const i = (y * size + x) * 4
      if (Array.isArray(v)) {
        img.data[i] = v[0]
        img.data[i + 1] = v[1]
        img.data[i + 2] = v[2]
        img.data[i + 3] = v[3] ?? 255
      } else {
        img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(Math.min(1, Math.max(0, v)) * 255)
        img.data[i + 3] = 255
      }
    }
  }
  g.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeat, repeat)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return t
}

// Tileable value noise, periodic in [0, 1).
export function tileNoise(x, y, period, seed = 0) {
  const h = (i, j) => {
    i = ((i % period) + period) % period
    j = ((j % period) + period) % period
    const n = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453
    return n - Math.floor(n)
  }
  const fx = x * period
  const fy = y * period
  const ix = Math.floor(fx)
  const iy = Math.floor(fy)
  const s = (t) => t * t * (3 - 2 * t)
  const ux = s(fx - ix)
  const uy = s(fy - iy)
  const a = h(ix, iy)
  const b = h(ix + 1, iy)
  const c = h(ix, iy + 1)
  const d = h(ix + 1, iy + 1)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}

export function fbm(x, y, period, octaves = 4, seed = 0) {
  let v = 0
  let amp = 0.5
  let p = period
  for (let o = 0; o < octaves; o++) {
    v += amp * tileNoise(x, y, p, seed + o * 13)
    amp *= 0.5
    p *= 2
  }
  return v
}

// A seeded random generator, so every visit builds the same world.
export function rng(seed = 1) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

export function disposeTree(root, keep = new Set()) {
  root.traverse((o) => {
    if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose()
    for (const m of [o.material ?? []].flat()) {
      if (keep.has(m)) continue
      for (const v of Object.values(m)) if (v?.isTexture && !keep.has(v) && !v.userData.shared) v.dispose()
      m.dispose()
    }
  })
}

export const clamp01 = (x) => Math.min(1, Math.max(0, x))
export const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const lerp = (a, b, t) => a + (b - a) * t
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3)
// Exponential smoothing toward a target: frame-rate independent, settles in about 3 × tau.
export const damp = (current, target, tau, dt) => target + (current - target) * Math.exp(-dt / Math.max(tau, 1e-4))
