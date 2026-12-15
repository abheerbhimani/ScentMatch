// Gourmand, baked: a stack of broken dark chocolate with caramel run over it, roasted coffee beans, vanilla
// pods and cocoa. Units: 1 = 10 cm. Modelled for ScentMatch; nothing here is scanned.
import { fbm3, meshSDF, noise3, sdCapsule, sdEllipsoid, smax, smin } from '../../src/three/sdf.js'
import { bakeAO, clip, computeNormals, fromGeometry, gridSurface, lerp, merge, pose, range, rng, smoothstep, transform } from './lib.mjs'

/* ---------- the chocolate bar every piece is broken from ---------- */

const PX = 0.3 // a segment's pitch along the bar
const PZ = 0.26 // and across it
const T = 0.14 // full thickness
const G = 0.045 // depth of the grooves between segments
const B = T - G

const sdRoundRect = (x, z, a, b, r) => {
  const qx = Math.abs(x) - a + r
  const qz = Math.abs(z) - b + r
  return Math.min(Math.max(qx, qz), 0) + Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - r
}
// 0 → 1 with rounded shoulders and a straight flank between them.
const ramp = (t, r = 0.2) => (t <= 0 ? 0 : t >= 1 ? 1 : t < r ? (t * t) / (2 * r * (1 - r)) : t < 1 - r ? (t - r / 2) / (1 - r) : 1 - ((1 - t) * (1 - t)) / (2 * r * (1 - r)))

// The moulded face: rounded segments rising from the grooves, a fine debossed line inset on each, a faint pillow.
function moulded(x, z) {
  const fx = x - Math.floor(x / PX) * PX - PX / 2
  const fz = z - Math.floor(z / PZ) * PZ - PZ / 2
  const d = -sdRoundRect(fx, fz, PX / 2 - 0.008, PZ / 2 - 0.008, 0.028)
  let y = B + G * ramp(d / 0.034)
  const line = (d - 0.068) / 0.0055
  if (Math.abs(line) < 1) y -= 0.0045 * Math.cos((line * Math.PI) / 2) ** 2
  y += 0.003 * smoothstep(0.04, 0.12, d)
  return y
}

// A piece of the bar: the region of the pattern it comes from, the fractures that bound it (cuts) and any of the
// bar's own moulded edges it still has (edges). Each cut and edge is a line in the piece's plane: `c` a point on
// it, `ang` the direction of its outward normal.
function makePiece({ name, x0, x1, z0, z1, cuts, edges = [], seed = 1, fine = 0.003 }) {
  const frame = (o) => ({ ...o, n: [Math.cos(o.ang), Math.sin(o.ang)], t: [-Math.sin(o.ang), Math.cos(o.ang)] })
  cuts = cuts.map(frame)
  edges = edges.map(frame)
  const ROUND = 0.007
  // How far the break wanders from its line at (s along it, y up it): slow waves, sharper ridges, grain, a lean,
  // and flakes chipped out of the top edge.
  const wander = (k, s, y) => {
    const sd = seed * 17 + k * 31
    const big = 0.007 * fbm3(s * 2.2, y * 1.6, sd, 2, sd)
    // Shallow shell-like scallops, as chocolate breaks: each a smooth dish with a crisp rim.
    const n1 = noise3(s * 8, y * 11, sd + 5, sd)
    const ridge = 0.0045 * (1 - Math.abs(n1) * 2) + 0.002 * (1 - Math.abs(noise3(s * 21, y * 26, sd + 7, sd)) * 2)
    const grain = 0.0012 * noise3(s * 52, y * 52, sd + 9, sd)
    const lean = (cuts[k].lean ?? 0.12) * (y - T / 2)
    const chip = 0.022 * Math.max(0, noise3(s * 7.5, sd + 3, 1.5, sd)) ** 1.5 * smoothstep(T - 0.05, T, y) ** 1.4
    const foot = 0.006 * Math.max(0, noise3(s * 9, sd + 8, 4.5, sd)) * smoothstep(0.035, 0, y)
    return (big + ridge + grain) * (cuts[k].amp ?? 1) + lean - chip - foot
  }
  const side = (o, x, z) => o.n[0] * (x - o.c[0]) + o.n[1] * (z - o.c[1])
  const along = (o, x, z) => o.t[0] * (x - o.c[0]) + o.t[1] * (z - o.c[1])
  const F = (k, x, y, z) => side(cuts[k], x, z) - wander(k, along(cuts[k], x, z), y)
  const top = (x, z) => {
    let y = moulded(x, z)
    // The bar's own edge: a rim at groove level, rounded over into the side.
    for (const e of edges) {
      const D = -side(e, x, z)
      if (D < 0.012 + ROUND) y = Math.min(y, D < ROUND ? B - ROUND + Math.sqrt(Math.max(0, ROUND * ROUND - (ROUND - Math.max(D, 0)) ** 2)) : lerp(B, y, smoothstep(ROUND, 0.012 + ROUND, D)))
    }
    return y
  }
  const solid = (x, y, z) => {
    let d = Math.max(y - top(x, z), -y)
    for (let k = 0; k < cuts.length; k++) d = Math.max(d, F(k, x, y, z))
    for (const e of edges) d = Math.max(d, side(e, x, z))
    return d
  }
  const trim = (mesh, { skipCut = -1, skipEdge = -1, lid = false } = {}) => {
    for (let k = 0; k < cuts.length; k++) if (k !== skipCut) mesh = clip(mesh, (x, y, z) => F(k, x, y, z) - 0.0006)
    edges.forEach((e, j) => {
      if (j !== skipEdge) mesh = clip(mesh, (x, y, z) => side(e, x, z) - 0.0003)
    })
    if (lid) {
      mesh = clip(mesh, (x, y, z) => y - top(x, z) - 0.0007)
      mesh = clip(mesh, (x, y, z) => -y - 0.0005)
    }
    return mesh
  }
  const e = 0.0007
  const parts = []
  // The moulded face.
  parts.push(
    trim(
      gridSurface('top', range(x0, x1, fine), range(z0, z1, fine), (x, z) => {
        const y = top(x, z)
        const gx = (top(x + e, z) - top(x - e, z)) / (2 * e)
        const gz = (top(x, z + e) - top(x, z - e)) / (2 * e)
        const l = Math.hypot(gx, 1, gz)
        return { p: [x, y, z], n: [-gx / l, 1 / l, -gz / l], a: { BREAK: 0 } }
      }),
    ),
  )
  // The underside: flat, faintly rippled where the chocolate settled in the mould.
  parts.push(trim(gridSurface('bottom', range(x0, x1, 0.008), range(z0, z1, 0.008), (x, z) => ({ p: [x, 0, z], n: [0, -1, 0], a: { BREAK: 0 } }), { flip: true })))
  const L = Math.hypot(x1 - x0, z1 - z0) * 0.75
  // Each fracture: a rough wall along its line.
  cuts.forEach((c, k) => {
    const at = (s, y) => {
      const w = wander(k, s, y)
      return [c.c[0] + c.t[0] * s + c.n[0] * w, y, c.c[1] + c.t[1] * s + c.n[1] * w]
    }
    const h = 0.0009
    const wall = gridSurface(`cut${k}`, range(-L, L, 0.0022), range(-0.003, T + 0.006, 0.0022), (s, y) => {
      const p = at(s, y)
      const a = at(s + h, y)
      const b = at(s - h, y)
      const u = at(s, y + h)
      const d = at(s, y - h)
      const ds = [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
      const dy = [u[0] - d[0], u[1] - d[1], u[2] - d[2]]
      const n = [dy[1] * ds[2] - dy[2] * ds[1], dy[2] * ds[0] - dy[0] * ds[2], dy[0] * ds[1] - dy[1] * ds[0]]
      const l = Math.hypot(...n) || 1
      return { p, n: [n[0] / l, n[1] / l, n[2] / l], a: { BREAK: 1 } }
    })
    parts.push(trim(wall, { skipCut: k, lid: true }))
  })
  // Each moulded edge: a smooth side under the rounded rim.
  edges.forEach((ed, j) => {
    const wall = gridSurface(`edge${j}`, range(-L, L, 0.006), range(-0.002, B - ROUND + 0.0008, 0.006), (s, y) => ({ p: [ed.c[0] + ed.t[0] * s, y, ed.c[1] + ed.t[1] * s], n: [ed.n[0], 0, ed.n[1]], a: { BREAK: 0 } }))
    parts.push(trim(wall, { skipEdge: j, lid: true }))
  })
  return { name, mesh: merge(name, parts), solid, top, cuts, wander }
}

/* ---------- coffee beans ---------- */

// A roasted bean: a domed back, a flatter face, the S-shaped centre cut with its rolled lips, never symmetrical.
function beanMesh(seed, fast = false) {
  const r = rng(seed * 7 + 3)
  const a = 0.055 * (0.92 + r() * 0.2)
  const b = 0.039 * (0.9 + r() * 0.2)
  const ct = 0.027 * (0.9 + r() * 0.25)
  const cb = 0.011 * (0.8 + r() * 0.5)
  const bend = (r() - 0.5) * 0.3
  const phase = r() * 6.28
  const curl = 0.14 + r() * 0.14
  const fat = (r() - 0.5) * 0.22
  const dent = [r() * 0.06 - 0.03, r() * 0.02, (r() - 0.5) * 0.05]
  const crease = (x, y, z) => {
    const u = x / a
    const zc = curl * b * Math.sin(u * 2.6 + phase) * (1 - u * u * 0.3)
    const y0 = -cb * Math.sqrt(Math.max(0, 1 - u * u)) * 0.85
    const w = 0.0034 * (1 - u ** 4) + 0.0004
    return Math.hypot(z - zc, (y - y0) * 0.42) - w
  }
  const field = (x, y, z) => {
    const u = x / a
    const zz = z - bend * b * u * u
    const bb = b * (1 + fat * u)
    let d = sdEllipsoid(x, y, zz, a, y >= 0 ? ct : cb, bb)
    d = smax(d, -crease(x, y, zz), 0.0035)
    // A shallow dent and the fine wrinkles of the roast.
    d = smax(d, -(Math.hypot(x - dent[0], y - ct * 0.9 - dent[1], zz - dent[2]) - 0.012), 0.012)
    d += 0.0007 * fbm3(x * 70, y * 70, z * 70, 3, seed) + 0.0005 * noise3(x * 26, y * 90, z * 26, seed + 2)
    return d
  }
  const m = fromGeometry('bean', meshSDF(field, [-a - 0.008, -cb - 0.008, -b * 1.25 - 0.008], [a + 0.008, ct + 0.01, b * 1.25 + 0.008], fast ? 0.003 : 0.0021))
  const n = m.pos.length / 3
  m.attrs.CREASE = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]
    m.attrs.CREASE[i] = smoothstep(0.0035, -0.0005, crease(x, y, z - bend * b * (x / a) ** 2))
  }
  return m
}

/* ---------- vanilla ---------- */

// A cured pod: long, flat (about 9 mm across and 3 thick), finely wrinkled lengthwise, tapering to a thin
// hooked stem.
function podMesh(name, points, radius, seed) {
  const r = rng(seed)
  // Catmull-Rom through the points, sampled evenly.
  const P = (t) => {
    const n = points.length - 1
    const f = Math.min(n - 1e-6, Math.max(0, t * n))
    const i = Math.floor(f)
    const u = f - i
    const p = (k) => points[Math.min(n, Math.max(0, k))]
    const [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)]
    return [0, 1, 2].map((a) => 0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * u + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * u * u + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * u * u * u))
  }
  // Wrinkles: a few lengthwise folds of different fineness, each drifting slowly round the pod along its length.
  // (Folds are kept coarse enough for the mesh to resolve them, at least seven samples a crease.)
  const folds = [[5, 0.09], [8, 0.065], [12, 0.04]].map(([k, a]) => [k, a * (0.7 + r() * 0.6), r() * 100])
  const twist = (r() - 0.5) * 0.5
  const mesh = gridSurface(name, range(0, 1, 1 / 320), range(0, 1, 1 / 96), (s, v) => {
    const c = P(s)
    const d = P(Math.min(1, s + 0.002))
    const d0 = P(Math.max(0, s - 0.002))
    let tx = d[0] - d0[0]
    let ty = d[1] - d0[1]
    let tz = d[2] - d0[2]
    const tl = Math.hypot(tx, ty, tz) || 1
    tx /= tl
    ty /= tl
    tz /= tl
    // A frame: side (horizontal, across the pod) and up.
    let sx = tz
    let sz = -tx
    const sl = Math.hypot(sx, sz) || 1
    sx /= sl
    sz /= sl
    const [ux, uy, uz] = [ty * sz, tz * sx - tx * sz, -ty * sx]
    const ang = v * Math.PI * 2 + twist * s
    let wr = 1
    // 1 - |sin|: a sharp crease between rounded ridges, k of them round the pod.
    for (const [k, a, ph] of folds) wr -= a * (1 - Math.abs(Math.sin(ang * k * 0.5 + ph + 1.6 * noise3(s * 3.5, k, ph, seed))))
    wr += 0.02 * noise3(s * 40, Math.cos(ang) * 2, Math.sin(ang) * 2, seed) + 0.07 * noise3(s * 6, 0.5, 1.5, seed + 3)
    // A blunt point at s = 0, tapering over the first centimetre or so; at the other end it narrows to a short
    // stem with a rounded cap.
    const taper = Math.sin(Math.min(1, s / 0.08) * Math.PI / 2) ** 0.7 * lerp(1, 0.28, smoothstep(0.86, 0.95, s)) * Math.sqrt(Math.min(1, (1 - s) / 0.012))
    const rr = radius * taper * wr
    const ox = Math.cos(ang) * rr * 1.32
    const oy = Math.sin(ang) * rr * 0.55
    return { p: [c[0] + sx * ox + ux * oy, c[1] + uy * oy + radius * 0.5 * taper, c[2] + sz * ox + uz * oy], uv: [s, v] }
  })
  return computeNormals(mesh)
}

/* ---------- the composition ---------- */

// Place a piece so the point `local` of its own plane sits at `world`, turned by ry (then tilted by rx, rz).
function placed(local, world, ry = 0, rx = 0, rz = 0) {
  const R = pose({ ry, rx, rz })
  const o = R.apply(local[0], local[1], local[2])
  return pose({ at: [world[0] - o[0], world[1] - o[1], world[2] - o[2]], ry, rx, rz })
}

const sdRoundBox3 = (x, y, z, bx, by, bz, r) => {
  const qx = Math.abs(x) - bx + r
  const qy = Math.abs(y) - by + r
  const qz = Math.abs(z) - bz + r
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r
}

export function buildGourmand({ fast = false } = {}) {
  const meshes = []
  // The slab: the bar's own moulded edge at its back and left, snapped across its front and right. A corner of
  // it points at the lens, so one broken face takes the light and the other falls away.
  const A = makePiece({
    name: 'choc_slab', seed: 1, x0: -0.04, x1: 0.54, z0: -0.04, z1: 0.5,
    edges: [{ c: [-0.016, 0], ang: Math.PI }, { c: [0, -0.016], ang: -Math.PI / 2 }],
    cuts: [{ c: [0.24, 0.41], ang: Math.PI / 2 + 0.05, lean: 0.08 }, { c: [0.455, 0.2], ang: 0.08, lean: -0.1 }],
  })
  const TA = placed([0.22, 0, 0.2], [-0.2, 0, -0.08], -0.5)
  // The chunk on top of it, broken on every side.
  const Bp = makePiece({
    name: 'choc_chunk', seed: 2, x0: 0.58, x1: 1.0, z0: 0.0, z1: 0.4,
    cuts: [
      { c: [0.8, 0.335], ang: Math.PI / 2 - 0.06, lean: 0.07, amp: 0.8 },
      { c: [0.955, 0.19], ang: 0.16, lean: 0.1 },
      { c: [0.8, 0.045], ang: -Math.PI / 2 + 0.12, lean: -0.1 },
      { c: [0.635, 0.19], ang: Math.PI - 0.1, lean: 0.1 },
    ],
  })
  const TB = placed([0.8, 0, 0.19], [-0.25, T - 0.0005, -0.15], -0.16)
  // A tall piece leaning on the stack from behind, its moulded face turned up to the light.
  const D = makePiece({
    name: 'choc_lean', seed: 3, x0: 1.16, x1: 1.84, z0: -0.04, z1: 0.36,
    edges: [{ c: [1.2, -0.016], ang: -Math.PI / 2 }],
    cuts: [{ c: [1.5, 0.3], ang: Math.PI / 2 - 0.05, lean: 0.1 }, { c: [1.78, 0.14], ang: 0.2, lean: 0.1 }, { c: [1.235, 0.14], ang: Math.PI + 0.08, lean: -0.1 }],
  })
  const TD = placed([1.5, 0, -0.016], [-0.5, 0.0, -0.5], 0.3, -1.05)
  // A shard fallen in front on the left.
  const C = makePiece({
    name: 'choc_shard', seed: 4, x0: 2.08, x1: 2.4, z0: 0.5, z1: 0.82,
    cuts: [{ c: [2.25, 0.76], ang: Math.PI / 2 + 0.3, lean: 0.2 }, { c: [2.36, 0.66], ang: -0.2, lean: 0.15 }, { c: [2.22, 0.56], ang: -Math.PI / 2 - 0.4, lean: 0.1 }, { c: [2.13, 0.67], ang: Math.PI + 0.35, lean: 0.1 }],
  })
  const TC = placed([2.24, 0, 0.66], [-0.518, 0, 0.164], 2.45)
  const pieces = [[A, TA], [Bp, TB], [D, TD], [C, TC]]
  for (const [p, Tr] of pieces) meshes.push(transform(p.mesh, Tr))
  // Everything solid, in world space (the caramel coats it).
  const solids = (x, y, z) => {
    let d = y
    for (const [p, Tr] of pieces) {
      const q = Tr.inv(x, y, z)
      if (q[1] < -0.06 || q[1] > T + 0.1) continue
      d = Math.min(d, p.solid(q[0], q[1], q[2]))
    }
    return d
  }
  const onTop = (p, Tr, x, z, lift = 0) => Tr.apply(x, p.top(x, z) + lift, z)
  // A point on a piece's fracture k at (s, y), pushed `out` clear of the face.
  const onCut = (p, Tr, k, s, y, out) => {
    const c = p.cuts[k]
    const w = p.wander(k, s, y) + out
    return Tr.apply(c.c[0] + c.t[0] * s + c.n[0] * w, y, c.c[1] + c.t[1] * s + c.n[1] * w)
  }
  // A point of space in the frame of a piece's fracture: s along it, y up it, w out of it.
  const inCut = (p, k, q) => {
    const c = p.cuts[k]
    const s = c.t[0] * (q[0] - c.c[0]) + c.t[1] * (q[2] - c.c[1])
    return [s, c.n[0] * (q[0] - c.c[0]) + c.n[1] * (q[2] - c.c[1]) - p.wander(k, s, q[1])]
  }

  /* Caramel: a glaze, not a shape of its own. It lies on the chunk's top, has crept over the broken front in a
     lip with slender runs below it (each a thin neck ending in a heavier drop), pooled where the longest run
     reaches the slab, and gone over the slab's edge to the stone. Everywhere it is a coat a few millimetres
     thick that follows the chocolate under it; `coat` is that thickness at any point of space. */
  // The edge surface tension leaves: rising from the chocolate at a finite contact angle (about 50° over a lip
  // as wide as the coat is deep), never as a vertical wall.
  const lip = (m) => 1 - (1 - Math.min(1, Math.max(0, m))) ** 2
  const circles = (list) => (x, z) => {
    let d = 1
    for (const [cx, cz, r] of list) d = smin(d, Math.hypot(x - cx, z - cz) - r, 0.03)
    return d
  }
  // A run on a face: from the lip down to yEnd, a neck widening into a drop.
  const runs = (list, top, band) => (s, y) => {
    let d = y - (top - band(s)) > 0 ? -(y - (top - band(s))) : top - band(s) - y // the lip under the edge
    d = -Math.min(y - (top - band(s)), 0.05) // negative inside the band
    let ends = 1
    for (const [s0, yEnd, neck, drop, sway] of list) {
      const len = top - yEnd
      const h = Math.min(1, Math.max(0, (top - y) / len))
      const cx = s0 + sway * Math.sin(h * 2.6)
      // Fed wide from the lip, necking down, then the heavier drop at its end.
      const r = lerp(neck, drop, smoothstep(0.6, 1, h)) * (1 - 0.22 * Math.sin(h * Math.PI) * (len > 0.08 ? 1 : 0)) * (1 + 0.9 * Math.exp(-h * 9))
      const dy = y < yEnd ? yEnd - y : y > top ? y - top : 0
      d = smin(d, Math.hypot(s - cx, dy) - r, 0.018)
      ends = Math.min(ends, Math.hypot(s - (s0 + sway * Math.sin(2.6)), y - yEnd))
    }
    return [d, ends]
  }
  // The pour on the chunk: a ribbon laid from its back to its broken front, widening where it gathers to spill.
  // pts: [x, z, half-width] in the chunk's plane.
  const ribbon = (pts, sd) => (x, z) => {
    let d = 1
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az, aw] = pts[i]
      const [bx, bz, bw] = pts[i + 1]
      const dx = bx - ax
      const dz = bz - az
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
      d = smin(d, Math.hypot(x - ax - dx * t, z - az - dz * t) - lerp(aw, bw, t), 0.02)
    }
    return d + 0.005 * noise3(x * 30, z * 30, 1.5, sd)
  }
  const topB = ribbon([[0.95, 0.03, 0.022], [0.9, 0.12, 0.028], [0.855, 0.22, 0.033], [0.835, 0.3, 0.044], [0.84, 0.35, 0.06]], 9)
  // Where the ribbon meets the broken front (s along that face): only there does a lip hang over the edge.
  const sEnd = Bp.cuts[0].t[0] * (0.84 - Bp.cuts[0].c[0]) + Bp.cuts[0].t[1] * (0.35 - Bp.cuts[0].c[1])
  // Its lower edge scalloped: drawn down toward each run, pulled back between them.
  const bandB = (s) => Math.max(0, 0.012 + 0.009 * noise3(s * 45, 1.5, 0.5, 5)) * smoothstep(0.075, 0.035, Math.abs(s - sEnd))
  const longS = sEnd - 0.022
  const faceB = runs([[longS, 0.0, 0.0085, 0.0115, 0.006], [sEnd + 0.014, 0.068, 0.0068, 0.0105, -0.003], [sEnd + 0.045, 0.106, 0.0055, 0.0085, 0.002]], T, bandB)
  // Where the long run lands on the slab: a pool that has found the groove and followed it to the edge.
  const land = TA.inv(...onCut(Bp, TB, 0, longS + 0.006 * Math.sin(2.6), 0.0, 0.012))
  const poolA = circles([[land[0], land[2] + 0.012, 0.038], [land[0] + 0.045, land[2] + 0.026, 0.026], [land[0] - 0.04, land[2] + 0.018, 0.022], [land[0] + 0.012, land[2] + 0.06, 0.024]])
  const sA = A.cuts[0].t[0] * (land[0] + 0.01 - A.cuts[0].c[0]) + A.cuts[0].t[1] * (land[2] - A.cuts[0].c[1])
  const faceA = runs([[sA, 0.0, 0.0095, 0.013, 0.005], [sA + 0.05, 0.085, 0.006, 0.009, -0.002]], T, () => -0.02)
  const foot = onCut(A, TA, 0, sA + 0.005 * Math.sin(2.6), 0, 0.02)
  const out0 = TA.dir(A.cuts[0].n[0], 0, A.cuts[0].n[1])
  const tan0 = TA.dir(A.cuts[0].t[0], 0, A.cuts[0].t[1])
  const puddle = circles([[0.03, 0.0, 0.06], [0.075, 0.045, 0.045], [0.06, -0.05, 0.04], [0.12, 0.0, 0.035]].map(([dn, dt, r]) => [foot[0] + out0[0] * dn + tan0[0] * dt, foot[2] + out0[2] * dn + tan0[2] * dt, r]))
  const coat = (x, y, z) => {
    let t = 0
    // The puddle, rising against the chocolate it lies by in a meniscus that thins away up the wall.
    if (y < 0.03) t = Math.max(t, 0.016 * lip(-puddle(x, z) / 0.02) * smoothstep(0.022, 0.004, y))
    const qb = TB.inv(x, y, z)
    if (qb[1] > -0.03 && qb[1] < T + 0.04 && qb[0] > 0.56 && qb[0] < 1.04 && qb[2] > -0.02 && qb[2] < 0.44) {
      // A domed bead about a millimetre deep over the squares, sagging into the grooves it crosses.
      if (qb[1] > T - 0.07) t = Math.max(t, (0.011 + 0.5 * (T - Bp.top(qb[0], qb[2]))) * lip(-topB(qb[0], qb[2]) / 0.026))
      const [s0, w0] = inCut(Bp, 0, qb)
      if (Math.abs(w0) < 0.03) {
        const [d, ends] = faceB(s0, qb[1])
        t = Math.max(t, (0.0062 + 0.006 * Math.exp(-((ends / 0.02) ** 2))) * lip(-d / 0.006))
        // Where the ribbon rolls over the broken edge it gathers in a rounded bead, not a folded sheet.
        t += 0.007 * smoothstep(0.075, 0.035, Math.abs(s0 - sEnd)) * Math.exp(-((T - qb[1]) ** 2 + Math.min(0, w0) ** 2) / 0.011 ** 2)
      }
    }
    const qa = TA.inv(x, y, z)
    if (qa[1] > -0.03 && qa[1] < T + 0.04 && qa[0] > -0.03 && qa[0] < 0.5 && qa[2] > -0.03 && qa[2] < 0.48) {
      if (qa[1] > T - 0.07) t = Math.max(t, (0.007 + 0.35 * (T - A.top(qa[0], qa[2]))) * lip(-poolA(qa[0], qa[2]) / 0.024))
      const [s0, w0] = inCut(A, 0, qa)
      if (Math.abs(w0) < 0.03) {
        const [d, ends] = faceA(s0, qa[1])
        t = Math.max(t, (0.007 + 0.006 * Math.exp(-((ends / 0.022) ** 2))) * lip(-d / 0.006))
      }
    }
    return t
  }
  const caramelField = (x, y, z) => {
    const t = coat(x, y, z)
    // No film thinner than a tenth of a millimetre: it would only flicker through the rough chocolate under it.
    if (t <= 0.001) return 0.004
    const S = solids(x, y, z)
    return Math.max(S - t, -S - 0.0015)
  }
  // Bounds: the chunk, the slab's front and the puddle.
  const lo = [Infinity, -0.004, Infinity]
  const hi = [-Infinity, 2 * T + 0.03, -Infinity]
  for (const p of [TB.apply(0.6, 0, 0.0), TB.apply(1.0, 0, 0.0), TB.apply(0.6, 0, 0.4), TB.apply(1.0, 0, 0.4), [foot[0] + out0[0] * 0.2, 0, foot[2] + out0[2] * 0.2], [foot[0] + tan0[0] * 0.12, 0, foot[2] + tan0[2] * 0.12], [foot[0] - tan0[0] * 0.12, 0, foot[2] - tan0[2] * 0.12]]) {
    lo[0] = Math.min(lo[0], p[0] - 0.03)
    lo[2] = Math.min(lo[2], p[2] - 0.03)
    hi[0] = Math.max(hi[0], p[0] + 0.03)
    hi[2] = Math.max(hi[2], p[2] + 0.03)
  }
  const flow = (x, y, z) => (coat(x, y, z) > 0 ? -1 : 1)
  const caramel = fromGeometry('caramel', meshSDF(caramelField, lo, hi, fast ? 0.004 : 0.002))
  // How much caramel lies under each point of its surface.
  {
    const n = caramel.pos.length / 3
    caramel.attrs.THICK = new Float32Array(n)
    for (let i = 0; i < n; i++) caramel.attrs.THICK[i] = Math.min(1, coat(caramel.pos[i * 3] - caramel.nrm[i * 3] * 0.003, caramel.pos[i * 3 + 1] - caramel.nrm[i * 3 + 1] * 0.003, caramel.pos[i * 3 + 2] - caramel.nrm[i * 3 + 2] * 0.003) / 0.03)
  }
  meshes.push(caramel)
  const fA = land

  /* Coffee beans: each one its own shape, most showing their centre cut, strewn on the stone before the stack. */
  const variants = Array.from({ length: 6 }, (_, i) => beanMesh(i + 11, fast))
  const beans = [
    // [variant, x, z, ry, rx (π = cut face up), rz, scale]
    [0, -0.27, 0.4, 0.5, Math.PI, 0.05, 1.0],
    [1, -0.1, 0.29, 2.2, Math.PI - 0.45, 0.2, 1.05],
    [2, -0.2, 0.57, -0.8, 0.0, 0.0, 0.95],
    [3, -0.36, 0.62, 1.2, Math.PI + 0.12, -0.1, 1.0],
    [4, -0.84, 0.38, -1.9, 0.5, 0.2, 1.08],
    [5, -0.64, 0.38, 2.7, Math.PI, 0.1, 0.92],
  ]
  beans.forEach(([v, x, z, ry, rx, rz, scale], i) => {
    const src = variants[v]
    const m = { name: `bean_${i}`, pos: Float32Array.from(src.pos), nrm: Float32Array.from(src.nrm), uv: null, idx: src.idx, attrs: { CREASE: src.attrs.CREASE } }
    transform(m, pose({ at: [x, 0, z], ry, rx, rz, scale }))
    let minY = Infinity
    for (let k = 1; k < m.pos.length; k += 3) minY = Math.min(minY, m.pos[k])
    for (let k = 1; k < m.pos.length; k += 3) m.pos[k] -= minY
    meshes.push(m)
  })

  /* Vanilla: two pods side by side in the foreground, their tips short of the pool, running out of the frame on
     the left. Each runs from a (the tip) to b (the stem, lifting off the stone) with a slight bow. */
  const bowed = (a, b, bow) => Array.from({ length: 7 }, (_, i) => {
    const t = i / 6
    return [lerp(a[0], b[0], t) - (b[2] - a[2]) * bow * Math.sin(Math.PI * t), i === 6 ? 0.012 : i === 5 ? 0.004 : 0, lerp(a[2], b[2], t) + (b[0] - a[0]) * bow * Math.sin(Math.PI * t)]
  })
  meshes.push(podMesh('pod_0', bowed([-0.5, 0, 0.44], [-1.62, 0, 0.72], -0.05), 0.026, 5))
  meshes.push(podMesh('pod_1', bowed([-0.47, 0, 0.58], [-1.56, 0, 0.86], 0.035), 0.024, 9))

  /* Cocoa: a soft heap of powder before the stack on the right (a cone slumped by its own weight, its flanks
     scored by small slides), and crumbs of chocolate where the bar broke. */
  const [hx, hz] = [-0.17, 0.45]
  const heap = gridSurface('cocoa', range(-0.2, 0.2, 0.004), range(-0.18, 0.18, 0.004), (x, z) => {
    const a = Math.atan2(z, x)
    const r = Math.hypot(x, z * 1.15) * (1 + 0.08 * noise3(Math.cos(a) * 1.5, Math.sin(a) * 1.5, 2.5, 4))
    const cone = Math.max(0, 1 - r / 0.13)
    const h = 0.13 * cone ** 1.25 / (1 + 0.5 * Math.exp(-((r / 0.03) ** 2))) * (1 + 0.12 * fbm3(x * 9, 3, z * 9, 3, 4))
    const slides = 0.0025 * noise3(Math.cos(a) * 6, Math.sin(a) * 6, r * 14, 7) * cone
    const skirt = 0.004 * Math.exp(-((r / 0.17) ** 4)) * (0.6 + 0.4 * noise3(x * 30, 1, z * 30, 6))
    return { p: [x + hx, h + slides + skirt + 0.0012 * noise3(x * 120, 5, z * 120, 8) * cone - 0.0008, z + hz] }
  })
  meshes.push(clip(heap, (x, y) => 0.0006 - y))
  const cr = rng(41)
  const crumbs = []
  const crumb = (at, size) => {
    const sx = 0.6 + cr()
    const sz = 0.6 + cr()
    const sd = Math.floor(cr() * 1000)
    const g = meshSDF((x, y, z) => sdEllipsoid(x, y, z, size * sx, size * 0.62, size * sz) + size * 0.5 * fbm3((x / size) * 1.3, (y / size) * 1.3, (z / size) * 1.3, 2, sd), [-size * 2, -size * 2, -size * 2], [size * 2, size * 2, size * 2], size / 4)
    const m = fromGeometry('crumb', g)
    m.attrs.BREAK = new Float32Array(m.pos.length / 3).fill(1)
    transform(m, pose({ at, ry: cr() * 6.28, rx: (cr() - 0.5) * 0.6 }))
    let minY = Infinity
    for (let k = 1; k < m.pos.length; k += 3) minY = Math.min(minY, m.pos[k])
    for (let k = 1; k < m.pos.length; k += 3) m.pos[k] += at[1] - minY
    crumbs.push(m)
  }
  // On the stone before the slab's broken faces; a few on the ledge.
  for (let i = 0; i < 30; i++) {
    const p = onCut(A, TA, i % 3 === 0 ? 1 : 0, (cr() - 0.5) * 0.52, 0, 0.015 + cr() * cr() * 0.17)
    if (flow(p[0], 0.004, p[2]) < 0.012) continue
    crumb([p[0], 0, p[2]], 0.004 + cr() * cr() * 0.013)
  }
  for (let i = 0; i < 8; i++) {
    const w = onTop(A, TA, fA[0] + (cr() - 0.5) * 0.4, fA[2] + 0.01 + cr() * 0.06)
    if (flow(w[0], w[1] + 0.003, w[2]) < 0.01 || solids(w[0], w[1] + 0.004, w[2]) < 0) continue
    crumb(w, 0.003 + cr() * 0.006)
  }
  meshes.push(merge('choc_crumbs', crumbs))

  /* Ambient occlusion: every surface by every other, and the ground's contact shadows. */
  const ground = gridSurface('floor_ao', range(-1.3, 1.3, 0.016), range(-0.9, 0.9, 0.016), (x, z) => ({ p: [x, 0.0012, z], n: [0, 1, 0] }))
  if (!fast) {
    console.time('ao')
    bakeAO(meshes, meshes, { rays: 28, dist: 0.16 })
    bakeAO([ground], meshes, { rays: 40, dist: 0.22, floor: null, bias: 0.0005, smooth: 2 })
    console.timeEnd('ao')
  } else for (const m of [...meshes, ground]) m.attrs.AO = new Float32Array(m.pos.length / 3).fill(1)
  meshes.push(ground)
  return meshes
}
