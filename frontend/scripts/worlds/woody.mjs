// Woody, baked: a short length of cedar log lying on its side with its sawn end turned to the lens, a split piece of
// the same tree behind it, plane shavings curled on the walnut, and a bead of resin welling from the bark.
// The sawn end is a real one: its outline and relief come from ambientCG's TreeEnd003 (CC0), whose photograph covers
// it at runtime. The bark's furrows are Poly Haven's Japanese Cedar Bark relief and the split face's torn fibres
// ambientCG's Wood063 (both CC0), displaced here into the geometry. Units: 1 = 10 cm.
import { meshSDF, noise3, sdCapsule, sdEllipsoid, smin } from '../../src/three/sdf.js'
import { bakeAO, computeNormals, fromGeometry, gridSurface, lerp, pose, range, readMap, rng, smoothstep, transform } from './lib.mjs'

const endMask = readMap('tree_end_003_opacity', 1024, 1024)
const endRelief = readMap('tree_end_003_disp', 1024, 1024)
const barkRelief = readMap('japanese_cedar_bark_disp', 512, 1024)
const grainRelief = readMap('wood_063_disp', 1024, 1024)
const TAU = Math.PI * 2

/* ---------- the log end, read from the photograph ---------- */

// The opaque region's centre, and how far its edge lies along each of n directions (image units, v down). Small gaps
// (a check reaching the bark) are stepped over; the bark's ragged edge stays, single-pixel spurs are smoothed away.
function readOutline(n) {
  let sx = 0
  let sy = 0
  let sw = 0
  for (let j = 0; j < 512; j++) {
    for (let i = 0; i < 512; i++) {
      if (endMask((i + 0.5) / 512, (j + 0.5) / 512, false) > 0.5) {
        sx += (i + 0.5) / 512
        sy += (j + 0.5) / 512
        sw++
      }
    }
  }
  const c = [sx / sw, sy / sw]
  const r = new Float64Array(n)
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU
    let edge = 0
    let gap = 0
    for (let s = 0.05; s < 0.75; s += 0.0005) {
      if (endMask(c[0] + Math.cos(a) * s, c[1] + Math.sin(a) * s, false) > 0.5) {
        edge = s
        gap = 0
      } else if (++gap > 8) break
    }
    r[k] = edge
  }
  const sm = Float64Array.from(r, (_, k) => (r[(k + n - 1) % n] + 2 * r[k] + r[(k + 1) % n]) / 4)
  let mean = 0
  for (const v of sm) mean += v / n
  return { c, r: sm, n, mean }
}
const OUT = readOutline(1440)
// The edge's distance from the centre (image units) in image direction a.
const edgeAt = (a) => {
  const f = ((((a / TAU) % 1) + 1) % 1) * OUT.n
  const k = Math.floor(f)
  const t = f - k
  return OUT.r[k % OUT.n] * (1 - t) + OUT.r[(k + 1) % OUT.n] * t
}

// A log cut from that tree: in its own frame the trunk runs along x, a cross-section angle th puts a point at
// y = sin(th) r, z = cos(th) r, and the photograph is turned by `rot` on its sawn ends. `scale` takes image units to
// world units. The bark's relief is displaced outward along each radius, tiled `tiles` times round the trunk.
function makeLog({ radius, rot = 0, tiles = 3, barkAmp = 0.022 }) {
  const scale = radius / OUT.mean
  const tileV = (TAU * radius) / tiles * 2 // the bark texture is twice as tall as it is wide
  const bark = (th, x) => barkRelief((th / TAU) * tiles, x / tileV)
  const r = (th, x) => scale * edgeAt(th + rot) + barkAmp * (bark(th, x) - 0.3)
  // The photograph's point at fraction f of the way from its centre to its edge, in direction th; as three's uv.
  const photo = (th, f) => {
    const a = th + rot
    const e = edgeAt(a) * f
    return [OUT.c[0] + Math.cos(a) * e, 1 - (OUT.c[1] + Math.sin(a) * e)]
  }
  const photoRelief = (th, f) => {
    const a = th + rot
    const e = edgeAt(a) * f
    return endRelief(OUT.c[0] + Math.cos(a) * e, OUT.c[1] + Math.sin(a) * e, false)
  }
  return { radius, scale, tiles, tileV, r, photo, photoRelief }
}

// Give the first and last columns of a wrapped grid (th = 0 and 2pi) one shared normal, so no seam shows.
function weldSeam(mesh, nu, nv) {
  for (let j = 0; j < nv; j++) {
    const a = j * nu * 3
    const b = (j * nu + nu - 1) * 3
    const n = [mesh.nrm[a] + mesh.nrm[b], mesh.nrm[a + 1] + mesh.nrm[b + 1], mesh.nrm[a + 2] + mesh.nrm[b + 2]]
    const l = Math.hypot(...n) || 1
    for (const k of [a, b]) mesh.nrm.set([n[0] / l, n[1] / l, n[2] / l], k)
  }
  return mesh
}

// The bark: the round of the trunk from th0 to th1 (a whole log: 0 to 2pi) between x0 and x1.
function barkMesh(name, log, x0, x1, th0, th1, na, nl) {
  const ths = range(th0, th1, (th1 - th0) / na)
  const xs = range(x0, x1, (x1 - x0) / nl)
  const m = computeNormals(
    gridSurface(name, ths, xs, (th, x) => {
      const rr = log.r(th, x)
      return { p: [x, Math.sin(th) * rr, Math.cos(th) * rr], uv: [(th / TAU) * log.tiles, x / log.tileV] }
    }),
  )
  return th1 - th0 > 6.28 ? weldSeam(m, ths.length, xs.length) : m
}

// A sawn end at x = xe facing sgn * x: from the pith (f = 0) out to the bark, the photograph laid across it and its
// relief (the checks, the slight dome of a drying face) pressed in, easing to nothing at the bark so the end meets
// the round exactly. Directions th0..th1 (a half log's end is a half disc closed by its split edge).
function endMesh(name, log, xe, sgn, th0, th1, na, nr, amp = 0.004) {
  const ths = range(th0, th1, (th1 - th0) / na)
  const fs = range(0, 1, 1 / nr)
  return computeNormals(
    gridSurface(name, ths, fs, (th, f) => {
      const rr = log.r(th, xe) * f
      const d = (log.photoRelief(th, f) - 0.92) * amp * (1 - smoothstep(0.86, 1, f))
      return { p: [xe + sgn * d, Math.sin(th) * rr, Math.cos(th) * rr], uv: log.photo(th, f) }
    }, { flip: sgn > 0 }),
  )
}

/* ---------- the split piece ---------- */

// A half log split along the grain: the barked round below, the torn face on top. The split face follows the
// photograph's split line (th = pi to 2pi through the pith), torn by Wood063's relief along the fibres.
function splitPiece(log, length, fast) {
  const half = length / 2
  const na = fast ? 120 : 200
  const nl = fast ? 60 : 100
  const parts = []
  parts.push(barkMesh('split_bark', log, -half, half, Math.PI, TAU, na, nl))
  const zl = -log.r(Math.PI, 0)
  const zr = log.r(TAU, 0)
  const G = 0.6 // the grain texture's tile, along the fibres and across them
  const tear = (x, z) => grainRelief(x / G, z / G)
  const face = gridSurface('split_face', range(-half, half, length / (fast ? 220 : 360)), range(0, 1, 1 / (fast ? 40 : 64)), (x, t) => {
    const zA = -log.r(Math.PI, x)
    const zB = log.r(TAU, x)
    const z = lerp(zA, zB, t)
    const edge = smoothstep(0, 0.06, Math.min(t, 1 - t)) * smoothstep(0, 0.02, half - Math.abs(x))
    // Torn fibres, and the slow wave of a split that followed the grain round a knot.
    const y = (0.005 * (tear(x, z) - 0.6) + 0.006 * noise3(x * 1.3, z * 2.5, 3.5, 11)) * edge
    return { p: [x, y, z], uv: [x / G, z / G] }
  })
  parts.push(computeNormals(face))
  // Its sawn ends: half discs of the same photograph.
  const ends = [endMesh('split_end', log, half, 1, Math.PI, TAU, na, fast ? 16 : 36), endMesh('split_end', log, -half, -1, Math.PI, TAU, na, fast ? 16 : 36)]
  void zl
  void zr
  return { bark: parts[0], face: parts[1], ends }
}

/* ---------- shavings ---------- */

// A plane shaving: a thin ribbon, widest where the blade bit, rolled into a loose spiral that drifts sideways (a
// cone), its edges a little torn. The grain runs along it.
function shaving(name, { length, width, turns, r0, seed }) {
  const rnd = rng(seed)
  const drift = 0.16 + rnd() * 0.16
  const wob = rnd() * 6
  const m = gridSurface(name, range(0, 1, 1 / 220), range(-0.5, 0.5, 1 / 10), (s, t) => {
    const ang = s * turns * TAU - Math.PI / 2
    const rr = r0 * (1 - 0.5 * s) * (1 + 0.05 * Math.sin(s * 19 + wob))
    const w = width * (1 - 0.4 * s) * (1 + 0.1 * noise3(s * 12, seed, 0.5))
    const torn = Math.abs(t) > 0.45 ? 0.004 * noise3(s * 40, t * 9, seed) : 0
    return { p: [Math.cos(ang) * rr, Math.sin(ang) * rr + r0, t * w + s * width * drift + torn], uv: [(s * length) / 0.9, ((t + 0.5) * w) / 0.9] }
  })
  return computeNormals(m)
}

/* ---------- the composition ---------- */

function lift(mesh) {
  let min = Infinity
  for (let k = 1; k < mesh.pos.length; k += 3) min = Math.min(min, mesh.pos[k])
  for (let k = 1; k < mesh.pos.length; k += 3) mesh.pos[k] -= min
  return -min
}

export async function buildWoody({ fast = false } = {}) {
  const meshes = []

  // The log: 13 cm long, 8 cm across, the photograph turned so its checks run up from the pith toward the light.
  const LOG = makeLog({ radius: 0.4, rot: 2.2, tiles: 3 })
  const L = 0.66
  const NA = fast ? 360 : 720
  const logParts = [
    barkMesh('log_bark', LOG, -L / 2, L / 2, 0, TAU, NA, fast ? 60 : 120),
    endMesh('log_end', LOG, L / 2, 1, 0, TAU, NA, fast ? 24 : 44),
    endMesh('log_end_back', LOG, -L / 2, -1, 0, TAU, fast ? 180 : 360, 12),
  ]
  // Lying on its side, the sawn end turned to the front-left (az -0.62), the trunk running back to the right.
  const azEnd = -0.62
  const TL = pose({ ry: azEnd - Math.PI / 2 })
  for (const m of logParts) transform(m, TL)
  let low = Infinity
  for (const m of logParts) for (let k = 1; k < m.pos.length; k += 3) low = Math.min(low, m.pos[k])
  for (const m of logParts) for (let k = 1; k < m.pos.length; k += 3) m.pos[k] -= low
  meshes.push(...logParts)
  const logT = (x, y, z) => {
    const p = TL.apply(x, y, z)
    return [p[0], p[1] - low, p[2]]
  }

  // The resin: a bead welling from a crack in the bark near the sawn end, high on the side turned to the lens, with
  // the short run it has already made down the round.
  const thB = Math.PI - 0.6 // the upper side turned toward the lens (local -z)
  const xB = L / 2 - 0.09
  const onBark = (th, x, out) => {
    const rr = LOG.r(th, x) + out
    return [x, Math.sin(th) * rr, Math.cos(th) * rr]
  }
  const bc = onBark(thB, xB, 0.014)
  // The bead has slumped a little down the round: a short tear below it, ending in a small swelling.
  const run = [0.0, 0.07, 0.15].map((dt, i) => onBark(thB + dt, xB + 0.004 * Math.sin(i * 1.7), 0.007 - i * 0.001))
  const resinField = (x, y, z) => {
    let d = sdEllipsoid(x - bc[0], y - bc[1], z - bc[2], 0.026, 0.024, 0.025)
    for (let i = 0; i < run.length - 1; i++) {
      const [a, b] = [run[i], run[i + 1]]
      d = smin(d, sdCapsule(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], 0.012 - i * 0.002), 0.012)
    }
    const end = run[run.length - 1]
    d = smin(d, Math.hypot(x - end[0], y - end[1], z - end[2]) - 0.012, 0.01)
    // Only what stands proud of the bark.
    const th = Math.atan2(y, z)
    return Math.max(d, LOG.r(th, x) - 0.003 - Math.hypot(y, z))
  }
  const rmin = [bc[0] - 0.06, Math.min(bc[1], run[2][1]) - 0.05, Math.min(bc[2], run[2][2]) - 0.05]
  const rmax = [bc[0] + 0.06, Math.max(bc[1], run[2][1]) + 0.05, Math.max(bc[2], run[2][2]) + 0.05]
  const resin = fromGeometry('resin', meshSDF(resinField, rmin, rmax, fast ? 0.003 : 0.0016))
  transform(resin, { apply: logT, dir: TL.dir })
  meshes.push(resin)

  // The split piece: a half of a smaller log from the same tree, standing on its sawn end behind the log on the
  // left, its torn face turned to the raking light and the lens.
  const SPL = makeLog({ radius: 0.22, rot: 0.6, tiles: 2 })
  const sp = splitPiece(SPL, 1.0, fast)
  const splitParts = [sp.bark, sp.face, ...sp.ends]
  const TS = pose({ at: [-0.42, 0, -0.78], ry: 0.45, rz: Math.PI / 2 })
  for (const m of splitParts) transform(m, TS)
  let lowS = Infinity
  for (const m of splitParts) for (let k = 1; k < m.pos.length; k += 3) lowS = Math.min(lowS, m.pos[k])
  for (const m of splitParts) for (let k = 1; k < m.pos.length; k += 3) m.pos[k] -= lowS
  meshes.push(...splitParts)

  // Shavings on the walnut, on the side away from the words: two before the log, one by its far end.
  const shav = [
    [{ length: 1.3, width: 0.17, turns: 1.5, r0: 0.1, seed: 41 }, [-0.55, 0, 0.5], 0.6],
    [{ length: 1.0, width: 0.14, turns: 1.25, r0: 0.085, seed: 57 }, [-0.12, 0, 0.42], 2.1],
    [{ length: 0.9, width: 0.13, turns: 1.1, r0: 0.08, seed: 73 }, [0.36, 0, 0.5], -0.7],
  ]
  shav.forEach(([opt, at, ry], i) => {
    const m = shaving(`shaving_${i}`, opt)
    transform(m, pose({ at, ry, rz: 0.08 * (i - 1) }))
    lift(m)
    meshes.push(m)
  })

  /* Ambient occlusion: every surface by every other, and the ground's contact shadows. */
  const ground = gridSurface('floor_ao', range(-1.6, 1.8, 0.02), range(-1.6, 1.2, 0.02), (x, z) => ({ p: [x, 0.0012, z], n: [0, 1, 0] }))
  if (!fast) {
    console.time('ao')
    bakeAO(meshes, meshes, { rays: 24, dist: 0.2 })
    bakeAO([ground], meshes, { rays: 36, dist: 0.3, floor: null, bias: 0.0005, smooth: 2 })
    console.timeEnd('ao')
  } else for (const m of [...meshes, ground]) m.attrs.AO = new Float32Array(m.pos.length / 3).fill(1)
  meshes.push(ground)
  return meshes
}
