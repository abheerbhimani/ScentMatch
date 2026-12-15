// Tools for baking the family worlds' models offline (node scripts/worlds/bake.mjs). The models are built
// as plain typed arrays: surfaces sampled on grids, cut by implicit functions (a fracture, an outline), lit
// with ambient occlusion by ray casting, and written as GLB. Nothing here runs in the browser.
import { readFileSync, writeFileSync } from 'node:fs'

// mesh: { name, pos: Float32Array(3n), nrm: Float32Array(3n), uv?: Float32Array(2n), idx: Uint32Array, attrs: { NAME: Float32Array(n) } }

// A surface sampled on a tensor grid. fn(u, v) → { p: [x, y, z], n?: [x, y, z], uv?: [u, v], a?: { NAME: value } }.
export function gridSurface(name, us, vs, fn, { flip = false } = {}) {
  const nu = us.length
  const nv = vs.length
  const n = nu * nv
  const pos = new Float32Array(n * 3)
  const nrm = new Float32Array(n * 3)
  let uv = null
  const attrs = {}
  let hasN = true
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const k = j * nu + i
      const s = fn(us[i], vs[j])
      pos.set(s.p, k * 3)
      if (s.n) nrm.set(s.n, k * 3)
      else hasN = false
      if (s.uv) (uv ??= new Float32Array(n * 2)).set(s.uv, k * 2)
      if (s.a) for (const key in s.a) (attrs[key] ??= new Float32Array(n))[k] = s.a[key]
    }
  }
  const idx = new Uint32Array((nu - 1) * (nv - 1) * 6)
  let o = 0
  for (let j = 0; j < nv - 1; j++) {
    for (let i = 0; i < nu - 1; i++) {
      const a = j * nu + i
      const b = a + 1
      const c = a + nu
      const d = c + 1
      if (flip) idx.set([a, b, c, b, d, c], o)
      else idx.set([a, c, b, b, c, d], o)
      o += 6
    }
  }
  const mesh = { name, pos, nrm, uv, idx, attrs }
  if (!hasN) computeNormals(mesh)
  return mesh
}

export const range = (a, b, step) => {
  const n = Math.max(1, Math.round((b - a) / step))
  return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
}

export function computeNormals(mesh) {
  const { pos, idx } = mesh
  const nrm = new Float32Array(pos.length)
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3
    const b = idx[t + 1] * 3
    const c = idx[t + 2] * 3
    const ux = pos[b] - pos[a]
    const uy = pos[b + 1] - pos[a + 1]
    const uz = pos[b + 2] - pos[a + 2]
    const vx = pos[c] - pos[a]
    const vy = pos[c + 1] - pos[a + 1]
    const vz = pos[c + 2] - pos[a + 2]
    const nx = uy * vz - uz * vy
    const ny = uz * vx - ux * vz
    const nz = ux * vy - uy * vx
    for (const k of [a, b, c]) {
      nrm[k] += nx
      nrm[k + 1] += ny
      nrm[k + 2] += nz
    }
  }
  for (let k = 0; k < nrm.length; k += 3) {
    const l = Math.hypot(nrm[k], nrm[k + 1], nrm[k + 2]) || 1
    nrm[k] /= l
    nrm[k + 1] /= l
    nrm[k + 2] /= l
  }
  mesh.nrm = nrm
  return mesh
}

// Keep the part of a mesh where fn(x, y, z, vertexIndex) <= 0, splitting triangles along the zero crossing.
export function clip(mesh, fn) {
  const { pos, idx } = mesh
  const n = pos.length / 3
  const val = new Float32Array(n)
  for (let i = 0; i < n; i++) val[i] = fn(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], i)
  const chans = [['pos', 3], ['nrm', 3]]
  if (mesh.uv) chans.push(['uv', 2])
  const src = { pos: mesh.pos, nrm: mesh.nrm, uv: mesh.uv }
  const out = { pos: [], nrm: [], uv: [] }
  const outAttr = {}
  for (const key in mesh.attrs) outAttr[key] = []
  const remap = new Int32Array(n).fill(-1)
  let count = 0
  const keep = (i) => {
    if (remap[i] >= 0) return remap[i]
    for (const [c, size] of chans) for (let k = 0; k < size; k++) out[c].push(src[c][i * size + k])
    for (const key in outAttr) outAttr[key].push(mesh.attrs[key][i])
    return (remap[i] = count++)
  }
  const cuts = new Map()
  const cut = (a, b) => {
    const key = a < b ? a * n + b : b * n + a
    let v = cuts.get(key)
    if (v !== undefined) return v
    const t = val[a] / (val[a] - val[b])
    for (const [c, size] of chans) for (let k = 0; k < size; k++) out[c].push(src[c][a * size + k] + (src[c][b * size + k] - src[c][a * size + k]) * t)
    for (const key2 in outAttr) outAttr[key2].push(mesh.attrs[key2][a] + (mesh.attrs[key2][b] - mesh.attrs[key2][a]) * t)
    v = count++
    cuts.set(key, v)
    return v
  }
  const tri = []
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t], idx[t + 1], idx[t + 2]]
    const inside = v.map((i) => val[i] <= 0)
    const k = inside[0] + inside[1] + inside[2]
    if (k === 0) continue
    if (k === 3) {
      tri.push(keep(v[0]), keep(v[1]), keep(v[2]))
      continue
    }
    // Rotate so the odd vertex out comes first.
    const odd = k === 1 ? inside.indexOf(true) : inside.indexOf(false)
    const [a, b, c] = [v[odd], v[(odd + 1) % 3], v[(odd + 2) % 3]]
    if (k === 1) tri.push(keep(a), cut(a, b), cut(a, c))
    else {
      const ab = cut(a, b)
      const ac = cut(a, c)
      tri.push(ab, keep(b), keep(c), ab, keep(c), ac)
    }
  }
  const res = { name: mesh.name, pos: new Float32Array(out.pos), nrm: new Float32Array(out.nrm), uv: mesh.uv ? new Float32Array(out.uv) : null, idx: new Uint32Array(tri), attrs: {} }
  for (const key in outAttr) res.attrs[key] = new Float32Array(outAttr[key])
  for (let k = 0; k < res.nrm.length; k += 3) {
    const l = Math.hypot(res.nrm[k], res.nrm[k + 1], res.nrm[k + 2]) || 1
    res.nrm[k] /= l
    res.nrm[k + 1] /= l
    res.nrm[k + 2] /= l
  }
  return res
}

export function merge(name, meshes) {
  const list = meshes.filter((m) => m && m.idx.length)
  const n = list.reduce((s, m) => s + m.pos.length / 3, 0)
  const keys = new Set(list.flatMap((m) => Object.keys(m.attrs)))
  const hasUv = list.some((m) => m.uv)
  const out = { name, pos: new Float32Array(n * 3), nrm: new Float32Array(n * 3), uv: hasUv ? new Float32Array(n * 2) : null, idx: new Uint32Array(list.reduce((s, m) => s + m.idx.length, 0)), attrs: {} }
  for (const key of keys) out.attrs[key] = new Float32Array(n)
  let vo = 0
  let io = 0
  for (const m of list) {
    out.pos.set(m.pos, vo * 3)
    out.nrm.set(m.nrm, vo * 3)
    if (m.uv) out.uv.set(m.uv, vo * 2)
    for (const key of keys) if (m.attrs[key]) out.attrs[key].set(m.attrs[key], vo)
    for (let i = 0; i < m.idx.length; i++) out.idx[io + i] = m.idx[i] + vo
    vo += m.pos.length / 3
    io += m.idx.length
  }
  return out
}

// A rigid transform as a 3×3 rotation (row-major, from YXZ Euler angles) plus a translation.
export function pose({ at = [0, 0, 0], ry = 0, rx = 0, rz = 0, scale = 1 } = {}) {
  const [cy, sy, cx, sx, cz, sz] = [Math.cos(ry), Math.sin(ry), Math.cos(rx), Math.sin(rx), Math.cos(rz), Math.sin(rz)]
  // R = Ry · Rx · Rz
  const r = [
    cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx,
    cx * sz, cx * cz, -sx,
    -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx,
  ]
  const apply = (x, y, z) => [at[0] + scale * (r[0] * x + r[1] * y + r[2] * z), at[1] + scale * (r[3] * x + r[4] * y + r[5] * z), at[2] + scale * (r[6] * x + r[7] * y + r[8] * z)]
  const dir = (x, y, z) => [r[0] * x + r[1] * y + r[2] * z, r[3] * x + r[4] * y + r[5] * z, r[6] * x + r[7] * y + r[8] * z]
  const inv = (x, y, z) => {
    const [dx, dy, dz] = [(x - at[0]) / scale, (y - at[1]) / scale, (z - at[2]) / scale]
    return [r[0] * dx + r[3] * dy + r[6] * dz, r[1] * dx + r[4] * dy + r[7] * dz, r[2] * dx + r[5] * dy + r[8] * dz]
  }
  return { apply, dir, inv, scale }
}

export function transform(mesh, T) {
  const { pos, nrm } = mesh
  for (let k = 0; k < pos.length; k += 3) {
    const p = T.apply(pos[k], pos[k + 1], pos[k + 2])
    const d = T.dir(nrm[k], nrm[k + 1], nrm[k + 2])
    pos.set(p, k)
    nrm.set(d, k)
  }
  return mesh
}

// From a three.js BufferGeometry (the surface-nets mesher in src/three/sdf.js).
export function fromGeometry(name, g) {
  const idx = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i)
  return { name, pos: Float32Array.from(g.attributes.position.array), nrm: Float32Array.from(g.attributes.normal.array), uv: g.attributes.uv ? Float32Array.from(g.attributes.uv.array) : null, idx, attrs: {} }
}

/* ---------- ambient occlusion by ray casting ---------- */

// A bounding-volume hierarchy over triangles (median split), flat typed arrays.
export function buildBVH(meshes) {
  const nt = meshes.reduce((s, m) => s + m.idx.length / 3, 0)
  const tri = new Float32Array(nt * 9)
  let o = 0
  for (const m of meshes) {
    for (let t = 0; t < m.idx.length; t++) {
      const k = m.idx[t] * 3
      tri[o++] = m.pos[k]
      tri[o++] = m.pos[k + 1]
      tri[o++] = m.pos[k + 2]
    }
  }
  const order = new Uint32Array(nt).map((_, i) => i)
  const cen = new Float32Array(nt * 3)
  for (let t = 0; t < nt; t++) for (let a = 0; a < 3; a++) cen[t * 3 + a] = (tri[t * 9 + a] + tri[t * 9 + 3 + a] + tri[t * 9 + 6 + a]) / 3
  const bounds = []
  const meta = [] // [left, right] for inner nodes; [-start - 1, count] for leaves
  const build = (start, end) => {
    const node = meta.length / 2
    meta.push(0, 0)
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
    const cb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
    for (let i = start; i < end; i++) {
      const t = order[i]
      for (let v = 0; v < 3; v++) {
        for (let a = 0; a < 3; a++) {
          const x = tri[t * 9 + v * 3 + a]
          if (x < b[a]) b[a] = x
          if (x > b[a + 3]) b[a + 3] = x
        }
      }
      for (let a = 0; a < 3; a++) {
        const c = cen[t * 3 + a]
        if (c < cb[a]) cb[a] = c
        if (c > cb[a + 3]) cb[a + 3] = c
      }
    }
    bounds[node] = b
    if (end - start <= 4) {
      meta[node * 2] = -start - 1
      meta[node * 2 + 1] = end - start
      return node
    }
    const ext = [cb[3] - cb[0], cb[4] - cb[1], cb[5] - cb[2]]
    const axis = ext[0] > ext[1] ? (ext[0] > ext[2] ? 0 : 2) : ext[1] > ext[2] ? 1 : 2
    const sub = order.subarray(start, end)
    sub.sort((p, q) => cen[p * 3 + axis] - cen[q * 3 + axis])
    const mid = (start + end) >> 1
    meta[node * 2] = build(start, mid)
    meta[node * 2 + 1] = build(mid, end)
    return node
  }
  build(0, nt)
  const B = new Float32Array(bounds.length * 6)
  bounds.forEach((b, i) => B.set(b, i * 6))
  return { tri, order, B, meta: Int32Array.from(meta) }
}

// Is anything hit along the ray within tmax?
const stack = new Int32Array(128)
export function occluded(bvh, ox, oy, oz, dx, dy, dz, tmax) {
  const { tri, order, B, meta } = bvh
  const ix = 1 / dx
  const iy = 1 / dy
  const iz = 1 / dz
  let sp = 0
  stack[sp++] = 0
  while (sp > 0) {
    const node = stack[--sp]
    const b = node * 6
    let t0 = (B[b] - ox) * ix
    let t1 = (B[b + 3] - ox) * ix
    let tn = Math.min(t0, t1)
    let tf = Math.max(t0, t1)
    t0 = (B[b + 1] - oy) * iy
    t1 = (B[b + 4] - oy) * iy
    tn = Math.max(tn, Math.min(t0, t1))
    tf = Math.min(tf, Math.max(t0, t1))
    t0 = (B[b + 2] - oz) * iz
    t1 = (B[b + 5] - oz) * iz
    tn = Math.max(tn, Math.min(t0, t1))
    tf = Math.min(tf, Math.max(t0, t1))
    if (tf < Math.max(tn, 0) || tn > tmax) continue
    const l = meta[node * 2]
    if (l >= 0) {
      stack[sp++] = l
      stack[sp++] = meta[node * 2 + 1]
      continue
    }
    const start = -l - 1
    const count = meta[node * 2 + 1]
    for (let i = start; i < start + count; i++) {
      const t = order[i] * 9
      const e1x = tri[t + 3] - tri[t]
      const e1y = tri[t + 4] - tri[t + 1]
      const e1z = tri[t + 5] - tri[t + 2]
      const e2x = tri[t + 6] - tri[t]
      const e2y = tri[t + 7] - tri[t + 1]
      const e2z = tri[t + 8] - tri[t + 2]
      const px = dy * e2z - dz * e2y
      const py = dz * e2x - dx * e2z
      const pz = dx * e2y - dy * e2x
      const det = e1x * px + e1y * py + e1z * pz
      if (det > -1e-12 && det < 1e-12) continue
      const inv = 1 / det
      const sx = ox - tri[t]
      const sy = oy - tri[t + 1]
      const sz = oz - tri[t + 2]
      const u = (sx * px + sy * py + sz * pz) * inv
      if (u < 0 || u > 1) continue
      const qx = sy * e1z - sz * e1y
      const qy = sz * e1x - sx * e1z
      const qz = sx * e1y - sy * e1x
      const v = (dx * qx + dy * qy + dz * qz) * inv
      if (v < 0 || u + v > 1) continue
      const tt = (e2x * qx + e2y * qy + e2z * qz) * inv
      if (tt > 1e-5 && tt < tmax) return true
    }
  }
  return false
}

// Cosine-weighted directions on the hemisphere (a fixed spiral set, turned per vertex).
function hemisphere(count) {
  const d = []
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt((i + 0.5) / count)
    const a = i * 2.399963
    d.push([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)])
  }
  return d
}

// Write _AO (1 open .. 0 enclosed) on each of `targets`, occluded by `occluders` and, if `floor` is a number, by
// the ground plane at that height. `dist` is how far occlusion reaches; nearer blockers count for more.
export function bakeAO(targets, occluders, { rays = 24, dist = 0.12, bias = 0.0015, floor = 0, smooth = 1 } = {}) {
  const bvh = buildBVH(occluders)
  const dirs = hemisphere(rays)
  for (const m of targets) {
    const n = m.pos.length / 3
    const ao = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const [px, py, pz] = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]
      let [nx, ny, nz] = [m.nrm[i * 3], m.nrm[i * 3 + 1], m.nrm[i * 3 + 2]]
      // A frame around the normal, turned by a per-vertex angle.
      let [tx, ty, tz] = Math.abs(ny) < 0.9 ? [nz, 0, -nx] : [0, -nz, ny]
      const tl = Math.hypot(tx, ty, tz) || 1
      tx /= tl
      ty /= tl
      tz /= tl
      const [bx, by, bz] = [ny * tz - nz * ty, nz * tx - nx * tz, nx * ty - ny * tx]
      const turn = ((Math.sin(px * 127.1 + py * 311.7 + pz * 74.7) * 43758.5453) % 1) * Math.PI * 2
      const [ct, st] = [Math.cos(turn), Math.sin(turn)]
      const [ox, oy, oz] = [px + nx * bias, py + ny * bias, pz + nz * bias]
      let occ = 0
      for (const [a, b, c] of dirs) {
        const u = a * ct - b * st
        const v = a * st + b * ct
        const dx = tx * u + bx * v + nx * c || 1e-9
        const dy = ty * u + by * v + ny * c || 1e-9
        const dz = tz * u + bz * v + nz * c || 1e-9
        if (floor !== null && dy < 0 && (floor - oy) / dy < dist) occ += 1
        else if (occluded(bvh, ox, oy, oz, dx, dy, dz, dist)) occ += 1
      }
      ao[i] = 1 - occ / rays
    }
    // Soften the sampling noise across neighbouring vertices.
    for (let pass = 0; pass < smooth; pass++) {
      const sum = Float32Array.from(ao)
      const cnt = new Float32Array(n).fill(1)
      for (let t = 0; t < m.idx.length; t += 3) {
        const [a, b, c] = [m.idx[t], m.idx[t + 1], m.idx[t + 2]]
        sum[a] += ao[b] + ao[c]
        sum[b] += ao[a] + ao[c]
        sum[c] += ao[a] + ao[b]
        cnt[a] += 2
        cnt[b] += 2
        cnt[c] += 2
      }
      for (let i = 0; i < n; i++) ao[i] = sum[i] / cnt[i]
    }
    m.attrs.AO = ao
  }
}

/* ---------- GLB ---------- */

// A vertex whose normal came out zero (a degenerate fan, a field with no gradient) takes its faces' normal. A zero
// normal turns into NaN in the shader, and the bloom pass smears NaN pixels into black blocks across the frame.
function repairNormals(m) {
  const { pos, nrm, idx } = m
  const bad = []
  for (let k = 0; k < nrm.length; k += 3) if (!(Math.hypot(nrm[k], nrm[k + 1], nrm[k + 2]) > 0.5)) bad.push(k)
  if (!bad.length) return
  const face = computeNormals({ pos, idx }).nrm
  for (const k of bad) {
    const ok = Math.hypot(face[k], face[k + 1], face[k + 2]) > 0.5
    nrm.set(ok ? face.subarray(k, k + 3) : [0, 1, 0], k)
  }
}

// Normals as signed bytes (KHR_mesh_quantization), padded to four bytes a vertex: a third of the size, and finer
// than the eye can find even in caramel's highlights (steps of under half a degree).
function packNormals(nrm) {
  const out = new Int8Array((nrm.length / 3) * 4)
  for (let i = 0, j = 0; i < nrm.length; i += 3, j += 4) for (let a = 0; a < 3; a++) out[j + a] = Math.round(Math.max(-1, Math.min(1, nrm[i + a])) * 127)
  return out
}

export function writeGLB(path, meshes) {
  const chunks = []
  let offset = 0
  const views = []
  const accessors = []
  const add = (array, type, target, { minmax = false, count = array.length / { SCALAR: 1, VEC2: 2, VEC3: 3 }[type], stride = 0, normalized = false } = {}) => {
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength)
    const pad = (4 - (bytes.length % 4)) % 4
    views.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target, ...(stride ? { byteStride: stride } : {}) })
    chunks.push(bytes, Buffer.alloc(pad))
    offset += bytes.length + pad
    const componentType = array instanceof Uint32Array ? 5125 : array instanceof Uint16Array ? 5123 : array instanceof Int8Array ? 5120 : 5126
    const acc = { bufferView: views.length - 1, componentType, count, type, ...(normalized ? { normalized: true } : {}) }
    if (minmax) {
      const min = [Infinity, Infinity, Infinity]
      const max = [-Infinity, -Infinity, -Infinity]
      for (let i = 0; i < array.length; i += 3) for (let a = 0; a < 3; a++) {
        min[a] = Math.min(min[a], array[i + a])
        max[a] = Math.max(max[a], array[i + a])
      }
      acc.min = min
      acc.max = max
    }
    accessors.push(acc)
    return accessors.length - 1
  }
  const json = { asset: { version: '2.0', generator: 'ScentMatch scripts/worlds' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], buffers: [], bufferViews: views, accessors }
  for (const m of meshes) {
    if (!m.idx.length) continue
    repairNormals(m)
    const n = m.pos.length / 3
    const attributes = { POSITION: add(m.pos, 'VEC3', 34962, { minmax: true }), NORMAL: add(packNormals(m.nrm), 'VEC3', 34962, { count: n, stride: 4, normalized: true }) }
    if (m.uv) attributes.TEXCOORD_0 = add(m.uv, 'VEC2', 34962)
    for (const key in m.attrs) attributes[`_${key}`] = add(m.attrs[key], 'SCALAR', 34962)
    const indices = add(n <= 65535 ? Uint16Array.from(m.idx) : m.idx, 'SCALAR', 34963)
    json.meshes.push({ name: m.name, primitives: [{ attributes, indices, mode: 4 }] })
    json.nodes.push({ name: m.name, mesh: json.meshes.length - 1 })
    json.scenes[0].nodes.push(json.nodes.length - 1)
  }
  const bin = Buffer.concat(chunks)
  json.buffers.push({ byteLength: bin.length })
  let text = Buffer.from(JSON.stringify(json))
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)])
  const header = Buffer.alloc(12)
  header.writeUInt32LE(0x46546c67, 0)
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(12 + 8 + text.length + 8 + bin.length, 8)
  const h1 = Buffer.alloc(8)
  h1.writeUInt32LE(text.length, 0)
  h1.writeUInt32LE(0x4e4f534a, 4)
  const h2 = Buffer.alloc(8)
  h2.writeUInt32LE(bin.length, 0)
  h2.writeUInt32LE(0x004e4942, 4)
  writeFileSync(path, Buffer.concat([header, h1, text, h2, bin]))
  const tris = meshes.reduce((s, m) => s + m.idx.length / 3, 0)
  console.log(`wrote ${path}: ${meshes.length} meshes, ${tris.toLocaleString()} triangles, ${(bin.length / 1e6).toFixed(2)} MB`)
}

// A height or outline map written by prepare_textures.py (maps/<name>_<w>x<h>.bin, 8-bit, top row first), sampled
// bilinearly at (u, v) in [0, 1] with v = 0 the top row, repeating or clamped at the edges. Returns 0..1.
export function readMap(name, w, h) {
  const data = readFileSync(new URL(`./maps/${name}_${w}x${h}.bin`, import.meta.url))
  const at = (i, j, wrap) => {
    i = wrap ? ((i % w) + w) % w : Math.min(w - 1, Math.max(0, i))
    j = wrap ? ((j % h) + h) % h : Math.min(h - 1, Math.max(0, j))
    return data[j * w + i]
  }
  return (u, v, wrap = true) => {
    const x = u * w - 0.5
    const y = v * h - 0.5
    const i = Math.floor(x)
    const j = Math.floor(y)
    const fx = x - i
    const fy = y - j
    const a = at(i, j, wrap) + (at(i + 1, j, wrap) - at(i, j, wrap)) * fx
    const b = at(i, j + 1, wrap) + (at(i + 1, j + 1, wrap) - at(i, j + 1, wrap)) * fx
    return (a + (b - a) * fy) / 255
  }
}

export const clamp01 = (x) => Math.min(1, Math.max(0, x))
export const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const lerp = (a, b, t) => a + (b - a) * t
export function rng(seed = 1) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}
