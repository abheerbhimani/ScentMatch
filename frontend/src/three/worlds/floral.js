import * as THREE from 'three'
import { rng } from '../assets.js'
import { noise3 } from '../sdf.js'
import { softboxEnv } from '../stage.js'
import { ease, shadows, smoothstep, translucent, droplets } from './common.js'

// Floral: one rose head floating on still, dark water, two fallen petals beside it, dew on the outer petals, in
// a burgundy room. Modelled for ScentMatch. Each petal is a thin shell (a front and a back surface joined at
// the margin) shaped the way a rose petal is: a narrow claw, a broad rounded blade, cupped across its width,
// curving over the heart when it is young, its upper margin rolling back when it is open, the sides rolled into
// the points of an open rose; no two the same. Thirty-four of them on the golden angle, from the tight spiral of
// the bud to the open outer guard petals. Velvet sheen, colour deepening toward the heart, light through the
// thin margins, and the water's reflection of all of it.

const HEART = new THREE.Color('#2e0510')
const BODY = new THREE.Color('#741a33')
const BLUSH = new THREE.Color('#9c4357')
const CLAW = new THREE.Color('#c3957c')
const AGE = new THREE.Color('#4a2420')

// One petal (units: the petal's own length is 1, scaled by L). Local frame: base at the origin, rising along +y,
// the hollow toward +z. u runs across (-1..1), v from the claw (0) to the tip (1).
export function petalShell({ L, W, cup, bend, reflex, roll, top = 0.34, thick = 0.006, seed = 1, segU = 22, segV = 30, wave = 0.018, age = 0, depth = 0 }) {
  const rnd = rng(seed * 7 + 3)
  const jitter = () => (rnd() - 0.5) * 2
  const half = (v) => W * (v < 0.68 ? 0.16 + 0.84 * Math.pow(Math.sin((Math.PI / 2) * (v / 0.68)), 0.75) : 1 - 0.1 * ((v - 0.68) / 0.32) ** 2)
  // The midrib's curve: curving toward the heart by `bend`, the upper part rolling outward by `reflex`.
  const NS = 96
  const sy = new Float32Array(NS + 1)
  const sz = new Float32Array(NS + 1)
  const sp = new Float32Array(NS + 1)
  let phi = 0
  let y = 0
  let z = 0
  for (let k = 0; k <= NS; k++) {
    const s = k / NS
    sy[k] = y
    sz[k] = z
    sp[k] = phi
    phi += (bend * (1 - s * 0.4) - reflex * 2.4 * smoothstep(0.5, 1.0, s)) / NS
    y += Math.cos(phi) / NS
    z += Math.sin(phi) / NS
  }
  const spine = (s) => {
    const f = Math.min(NS - 1e-4, Math.max(0, s * NS))
    const k = Math.floor(f)
    const a = f - k
    return [sy[k] + (sy[k + 1] - sy[k]) * a, sz[k] + (sz[k + 1] - sz[k]) * a, sp[k] + (sp[k + 1] - sp[k]) * a]
  }
  const rollAt = roll * (0.85 + 0.3 * rnd())
  const cupAt = cup * (0.9 + 0.2 * rnd())
  const tilt = jitter() * 0.06
  const nu = segU + 1
  const nv = segV + 1
  const front = new Float32Array(nu * nv * 3)
  const edge = new Float32Array(nu * nv)
  for (let j = 0; j < nv; j++) {
    const v = j / segV
    for (let i = 0; i < nu; i++) {
      const u = (i / segU) * 2 - 1
      // A slightly irregular, rounded outline: the top's sides fall short of the tip.
      const hw = half(v) * (1 + 0.05 * noise3(v * 5, seed, u > 0 ? 1 : 2))
      const sv = v * (1 - top * u * u * Math.pow(v, 3)) * (1 - 0.035 * Math.exp(-(u * u) / 0.02) * Math.pow(v, 10))
      // Across the width: cupped near the midrib, the margin rolling back past 55% of the half-width.
      const target = Math.abs(u) * hw
      const steps = 14
      const ds = target / steps
      let ang = 0
      let X = 0
      let Z = 0
      const cupK = cupAt * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, v * 1.1)))
      const rollK = rollAt * smoothstep(0.35, 1.0, v)
      for (let q = 0; q < steps; q++) {
        const xf = ((q + 0.5) * ds) / Math.max(hw, 1e-4)
        ang += (cupK - (cupK + rollK) * smoothstep(0.5, 1.0, xf)) * ds
        X += Math.cos(ang) * ds
        Z += Math.sin(ang) * ds
      }
      const e = Math.max(Math.abs(u), smoothstep(0.75, 1, v))
      edge[j * nu + i] = e
      Z += wave * noise3(u * 1.4 + seed, v * 2.6, seed * 0.37) * (0.25 + 0.75 * e) + tilt * u * hw * 0.3
      const [py, pz, ph] = spine(sv)
      const o = (j * nu + i) * 3
      front[o] = Math.sign(u) * X * L
      front[o + 1] = (py - Z * Math.sin(ph)) * L
      front[o + 2] = (pz + Z * Math.cos(ph)) * L
    }
  }
  // Front normals, then the back surface a petal's thickness behind it (thinner toward the margin).
  const tmp = new THREE.BufferGeometry()
  tmp.setAttribute('position', new THREE.BufferAttribute(front, 3))
  const grid = []
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * nu + i
      const b = a + nu
      grid.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  tmp.setIndex(grid)
  tmp.computeVertexNormals()
  const fn = tmp.attributes.normal.array
  const count = nu * nv
  const boundary = []
  for (let j = 0; j < nv; j++) boundary.push(j * nu)
  for (let i = 1; i < nu; i++) boundary.push(segV * nu + i)
  for (let j = segV - 1; j >= 0; j--) boundary.push(j * nu + segU)
  for (let i = segU - 1; i >= 1; i--) boundary.push(i)
  const total = count * 2 + boundary.length * 2
  const pos = new Float32Array(total * 3)
  const uv = new Float32Array(total * 2)
  const col = new Float32Array(total * 3)
  pos.set(front, 0)
  const c = new THREE.Color()
  const shade = (k, side) => {
    const u = (k % nu) / segU
    const v = Math.floor(k / nu) / segV
    const toEdge = Math.max(Math.abs(u * 2 - 1) * 0.8, v * 0.95)
    c.copy(HEART).lerp(BODY, smoothstep(0.02, 0.45, v + depth * 0.1)).lerp(BLUSH, smoothstep(0.55, 1.05, toEdge) * (0.35 + 0.4 * (1 - depth)))
    c.lerp(CLAW, (1 - smoothstep(0.0, 0.16, v)) * 0.55 * (1 - depth * 0.6))
    if (age > 0) c.lerp(AGE, smoothstep(0.9, 1.0, toEdge) * age * (0.4 + 0.6 * noise3(u * 9, v * 9, seed) ** 2))
    // The back of a petal is paler and duller.
    if (side) c.lerp(BLUSH, 0.25).multiplyScalar(0.92)
    return c
  }
  for (let k = 0; k < count; k++) {
    const t = 1 - 0.55 * edge[k]
    pos[(count + k) * 3] = front[k * 3] - fn[k * 3] * thick * L * t
    pos[(count + k) * 3 + 1] = front[k * 3 + 1] - fn[k * 3 + 1] * thick * L * t
    pos[(count + k) * 3 + 2] = front[k * 3 + 2] - fn[k * 3 + 2] * thick * L * t
    for (const side of [0, 1]) {
      const kk = side * count + k
      uv[kk * 2] = (k % nu) / segU
      uv[kk * 2 + 1] = Math.floor(k / nu) / segV
      shade(k, side).toArray(col, kk * 3)
    }
  }
  // The margin: a narrow strip joining front and back all the way round.
  const strip0 = count * 2
  boundary.forEach((k, n) => {
    for (const side of [0, 1]) {
      const kk = strip0 + n * 2 + side
      for (let a = 0; a < 3; a++) pos[kk * 3 + a] = pos[(side * count + k) * 3 + a]
      uv[kk * 2] = uv[k * 2]
      uv[kk * 2 + 1] = uv[k * 2 + 1]
      shade(k, 0).multiplyScalar(0.8).toArray(col, kk * 3)
    }
  })
  const idx = [...grid]
  for (let n = 0; n < grid.length; n += 3) idx.push(grid[n] + count, grid[n + 2] + count, grid[n + 1] + count)
  for (let n = 0; n < boundary.length; n++) {
    const a = strip0 + n * 2
    const b = strip0 + ((n + 1) % boundary.length) * 2
    idx.push(a, b, a + 1, b, b + 1, a + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function petalMaterial() {
  const m = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.52,
    metalness: 0,
    sheen: 0.85,
    sheenRoughness: 0.32,
    sheenColor: new THREE.Color('#ffb9c4'),
    specularIntensity: 0.6,
    envMapIntensity: 0.9,
  })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPetal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPetal = uv;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPetal;')
      // Veins fanning from the claw, faint on the surface; the velvet's fine grain in the roughness.
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float fan = (vPetal.x - 0.5) / max(0.12, vPetal.y + 0.08);
        float vein = smoothstep(0.86, 1.0, sin(fan * 46.0 + sin(vPetal.y * 7.0) * 0.6)) * smoothstep(0.08, 0.5, vPetal.y) * (1.0 - smoothstep(0.85, 1.0, vPetal.y));
        diffuseColor.rgb *= 1.0 - vein * 0.07;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor += (fract(sin(dot(floor(vPetal * vec2(420.0, 520.0)), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.08;`,
      )
  }
  m.customProgramCacheKey = () => 'rose-petal-2'
  // Thin at the margin, fuller at the claw: light from behind comes through warm and red.
  return translucent(m, { color: '#ff4060', wrap: 0.55, back: 1.15, power: 2.4, distortion: 0.2, ambient: 0.04, thin: '0.45 + 0.55 * smoothstep(0.25, 1.0, max(vPetal.y, abs(vPetal.x * 2.0 - 1.0)))', key: 'rose-tl' })
}

// The rose head, its axis along +y, the receptacle at the origin.
export function roseHead(mat, scale = 1) {
  const head = new THREE.Group()
  const petals = []
  const N = 34
  const rnd = rng(19)
  const qa = new THREE.Quaternion()
  const qb = new THREE.Quaternion()
  const Y = new THREE.Vector3(0, 1, 0)
  const Z = new THREE.Vector3(0, 0, 1)
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1)
    const L = THREE.MathUtils.lerp(0.26, 0.6, Math.pow(t, 0.55)) * scale * (0.94 + rnd() * 0.12)
    const geo = petalShell({
      L,
      W: THREE.MathUtils.lerp(0.5, 0.6, t),
      // Young petals wrap the heart (strongly cupped, curving in over it); open ones flatten, roll back at the
      // margin and at the sides.
      cup: THREE.MathUtils.lerp(6.5, 1.8, Math.pow(t, 0.5)),
      bend: THREE.MathUtils.lerp(1.6, -0.25, Math.pow(t, 0.8)),
      reflex: THREE.MathUtils.lerp(0.0, 0.85, smoothstep(0.3, 1.0, t)),
      roll: THREE.MathUtils.lerp(0.0, 9.0, smoothstep(0.35, 1.0, t)),
      seed: i + 5,
      age: smoothstep(0.82, 1, t),
      depth: 1 - t,
    })
    const petal = new THREE.Mesh(geo, mat)
    // The hollow faces the heart; the petal leans outward by `tilt` as the flower opens.
    const tilt = THREE.MathUtils.lerp(0.04, 1.2, Math.pow(t, 1.5)) + (rnd() - 0.5) * 0.08
    const r0 = THREE.MathUtils.lerp(0.012, 0.075, Math.pow(t, 0.7)) * scale
    qa.setFromAxisAngle(Z, -tilt)
    qb.setFromAxisAngle(Y, -Math.PI / 2)
    petal.quaternion.copy(qa.multiply(qb))
    petal.position.set(r0, THREE.MathUtils.lerp(0.035, 0.0, t) * scale, 0)
    const pivot = new THREE.Group()
    pivot.rotation.y = i * 2.39996 + (rnd() - 0.5) * 0.2
    pivot.add(petal)
    head.add(pivot)
    petals.push(petal)
  }
  // Light reaches the outside of the bloom and its crown; deep between the petals it barely does. An occlusion
  // term from each point's depth inside the flower's envelope, baked into the colours.
  head.updateMatrixWorld(true)
  const v = new THREE.Vector3()
  const BINS = 24
  const rmax = new Float32Array(BINS)
  let hmin = Infinity
  let hmax = -Infinity
  const pts = petals.map((p) => {
    const a = p.geometry.attributes.position
    const out = new Float32Array(a.count * 2)
    for (let k = 0; k < a.count; k++) {
      v.fromBufferAttribute(a, k).applyMatrix4(p.matrixWorld)
      out[k * 2] = Math.hypot(v.x, v.z)
      out[k * 2 + 1] = v.y
      hmin = Math.min(hmin, v.y)
      hmax = Math.max(hmax, v.y)
    }
    return out
  })
  const bin = (h) => Math.min(BINS - 1, Math.max(0, Math.floor(((h - hmin) / (hmax - hmin + 1e-6)) * BINS)))
  for (const out of pts) for (let k = 0; k < out.length; k += 2) rmax[bin(out[k + 1])] = Math.max(rmax[bin(out[k + 1])], out[k])
  petals.forEach((p, n) => {
    const out = pts[n]
    const colour = p.geometry.attributes.color
    for (let k = 0; k < colour.count; k++) {
      const r = out[k * 2]
      const h = out[k * 2 + 1]
      const open = Math.max(smoothstep(0.2, 0.97, r / (rmax[bin(h)] + 1e-6)), smoothstep(0.78, 1.0, (h - hmin) / (hmax - hmin)) * 0.85)
      const ao = 0.22 + 0.78 * open
      colour.setXYZ(k, colour.getX(k) * ao, colour.getY(k) * ao, colour.getZ(k) * ao)
    }
  })
  return { head, petals }
}

// The green beneath the bloom: the hip, five sepals turned back, a short cut stem.
export function calyx(scale) {
  const g = new THREE.Group()
  const green = new THREE.MeshPhysicalMaterial({ color: '#2e4421', roughness: 0.5, sheen: 0.4, sheenColor: new THREE.Color('#9fb87a') })
  const hip = new THREE.Mesh(new THREE.SphereGeometry(0.075 * scale, 32, 16), green)
  hip.scale.y = 0.8
  hip.position.y = -0.03 * scale
  g.add(hip)
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022 * scale, 0.026 * scale, 0.42 * scale, 16), green)
  stem.position.set(0, -0.24 * scale, 0)
  g.add(stem)
  for (let k = 0; k < 5; k++) {
    const s = new THREE.Mesh(petalShell({ L: 0.3 * scale, W: 0.16, cup: 3, bend: -0.6, reflex: 0.3, roll: 0, seed: 70 + k, thick: 0.01 }), green)
    const pivot = new THREE.Group()
    s.rotation.set(-2.2, -Math.PI / 2, 0)
    pivot.add(s)
    pivot.rotation.y = (k / 5) * Math.PI * 2 + 0.3
    pivot.position.y = -0.02 * scale
    g.add(pivot)
  }
  return g
}

export async function buildFloral({ engine }) {
  const group = new THREE.Group()
  const mat = petalMaterial()
  const scale = 0.82

  // The rose: its bloom tipped toward the camera and the light, floating with its hip just under the surface.
  const rose = new THREE.Group()
  const { head, petals } = roseHead(mat, scale)
  head.add(calyx(scale))
  rose.add(head)
  head.rotation.x = 0.62
  rose.rotation.y = 0.42
  rose.position.set(0.12, 0.05, 0.0)
  group.add(rose)

  // Two petals that have fallen onto the water, behind and beside the rose (never in front of the words).
  const loose = []
  for (const [x, z, ry, s, seed] of [[0.95, -0.42, 2.1, 1.0, 91], [-0.58, -0.62, -0.7, 0.85, 92]]) {
    const p = new THREE.Mesh(petalShell({ L: 0.5 * scale * s, W: 0.6, cup: 1.6, bend: -0.2, reflex: 0.45, roll: 6, seed, age: 0.6 }), mat)
    const holder = new THREE.Group()
    p.rotation.set(-Math.PI / 2 + 0.06, 0, 0)
    holder.add(p)
    holder.position.set(x, 0.012, z)
    holder.rotation.y = ry
    group.add(holder)
    loose.push({ holder, x, z, ry, phase: seed })
  }
  shadows(group, true, true)

  // Dew on the outer petals' upper faces.
  group.updateMatrixWorld(true)
  const outer = petals.slice(20)
  // Aimed from the lens's side, onto the bowl of the open petals and the rims that face it.
  const box = new THREE.Box3().setFromObject(head)
  const centre = box.getCenter(new THREE.Vector3())
  const size = box.getSize(new THREE.Vector3())
  const aims = [-0.3, 0, 0.3].flatMap((dx) => [-0.15, 0.15].map((dy) => centre.clone().add(new THREE.Vector3(dx * size.x, dy * size.y, 0))))
  const dew = droplets(outer, aims, { count: 30, tries: 600, min: 0.008, max: 0.03, seed: 33, minUp: -1, space: group, spread: [0.35, 0.35, 0.35], from: new THREE.Vector3(0.34, 0.45, 0.9).normalize() })
  group.add(dew)

  // The room: a large soft source above and in front, a warm strip behind on the right for the rims, a faint
  // rose-coloured bounce; everything else the burgundy dark.
  const env = softboxEnv(engine.renderer, {
    sky: '#1a070c',
    horizon: '#12050a',
    ground: '#030102',
    panels: [
      { at: [-0.4, 1, 0.6], w: 7, h: 4, color: '#ffe2dc', intensity: 1.4, soft: 0.6 },
      { at: [1, 0.35, -0.8], w: 1.2, h: 5, color: '#ffc8b8', intensity: 2.2, soft: 0.4 },
      { at: [-1, 0.1, -0.3], w: 3, h: 2, color: '#b03050', intensity: 0.35, soft: 0.8 },
    ],
  })

  const rose0 = rose.position.clone()
  const ring = new THREE.Vector4(0.1, 0.9, 9, 0)
  return {
    group,
    env,
    mirror: { y: 0.0 },
    // A macro lens on the heart of the rose: the fallen petals and the far water soften.
    lens: { at: centre.toArray(), aperture: 0.005, maxblur: 0.008 },
    pose: {
      az: 0.36, el: 0.3, fill: 0.62, nx: 0.4, ny: -0.06, center: [0.18, 0.22, 0.0], height: 1.0, drift: 0.05,
      portrait: { az: 0.36, el: 0.36, fill: 0.52, nx: 0, ny: 0.34, center: [0.15, 0.22, 0.05], height: 0.95, drift: 0.04 },
    },
    // Arriving from under the water: the camera comes up from the surface and settles; leaving, it leans in
    // toward the heart of the rose as the focus goes.
    moves: { entry: { el: -0.22, fill: -0.12, az: -0.05 }, exit: { fill: 0.7, el: 0.1, az: 0.05, ny: 0.06 } },
    light: {
      key: { color: '#ffe6de', intensity: 2.3, position: [-2.6, 4.6, 1.6], target: [0.15, 0.15, 0], angle: 0.42, penumbra: 1 },
      // From behind on the right: light through the petals, and a rim along every margin.
      rim: { color: '#ffc2b2', intensity: 1.9, position: [2.4, 1.4, -3.2] },
      accent: { color: '#ff6a80', intensity: 0.55, position: [0.4, 0.3, -0.9] },
      fill: 0.22,
      fillSky: '#4a1a28',
      fillGround: '#0a0204',
      env: 0.55,
      backdrop: 1.9,
      falloff: 0.62,
      fog: 0.02,
      fogColor: '#1a070d',
      floor: { tint: '#24090f', wet: 1, pool: 1, ring: ring },
    },
    update({ enter, time, reduced }) {
      // Surfacing beside the rose sends one ring across the water; while the world holds, the fallen petals turn
      // slowly where they float and the bloom rides the swell.
      ring.set(0.2, 1.2, enter < 1 ? 0.6 + (enter * 2.2) : 9, enter < 1 ? 0.8 * (1 - ease(enter)) : 0)
      const tt = reduced ? 0 : time
      rose.position.y = rose0.y + Math.sin(tt * 0.6) * 0.004
      rose.rotation.z = Math.sin(tt * 0.45 + 1) * 0.012
      for (const p of loose) {
        p.holder.rotation.y = p.ry + Math.sin(tt * 0.05 + p.phase) * 0.25
        p.holder.position.x = p.x + Math.sin(tt * 0.04 + p.phase) * 0.04
        p.holder.position.z = p.z + Math.cos(tt * 0.035 + p.phase) * 0.03
      }
      return !reduced
    },
    dispose() {
      env.dispose()
    },
  }
}
