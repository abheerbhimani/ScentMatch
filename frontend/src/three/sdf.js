import * as THREE from 'three'

// Shapes described as signed distance functions (negative inside), meshed by surface nets: chocolate snapped
// along a fracture, amber chipped into conchoidal facets, caramel pooling, river stones worn smooth. One
// vertex per grid cell the surface crosses (the mean of its edge crossings), one quad per crossed grid edge,
// normals from the field's gradient so curved surfaces shade smoothly at modest resolution.

// Seeded 3D value noise and fractal sums, for shaping fields on the CPU.
function hash3(x, y, z, seed) {
  let h = (x * 374761393 + y * 668265263 + z * 1274126177 + seed * 1442695041) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
export function noise3(x, y, z, seed = 0) {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const iz = Math.floor(z)
  const fx = x - ix
  const fy = y - iy
  const fz = z - iz
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  const w = fz * fz * (3 - 2 * fz)
  const l = (a, b, t) => a + (b - a) * t
  const c = (dx, dy, dz) => hash3(ix + dx, iy + dy, iz + dz, seed)
  return (
    l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1
  )
}
export function fbm3(x, y, z, octaves = 4, seed = 0) {
  let s = 0
  let a = 0.5
  for (let o = 0; o < octaves; o++) {
    s += a * noise3(x, y, z, seed + o * 31)
    x *= 2.03
    y *= 2.03
    z *= 2.03
    a *= 0.5
  }
  return s
}

// Distance helpers (all return signed distance; p is [x, y, z]).
export const sdEllipsoid = (x, y, z, rx, ry, rz) => {
  const k0 = Math.hypot(x / rx, y / ry, z / rz)
  const k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz))
  return k1 > 0 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz)
}
export const sdRoundBox = (x, y, z, bx, by, bz, r) => {
  const qx = Math.abs(x) - bx + r
  const qy = Math.abs(y) - by + r
  const qz = Math.abs(z) - bz + r
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r
}
export const sdCapsule = (x, y, z, ax, ay, az, bx, by, bz, r) => {
  const px = x - ax
  const py = y - ay
  const pz = z - az
  const dx = bx - ax
  const dy = by - ay
  const dz = bz - az
  const h = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)))
  return Math.hypot(px - dx * h, py - dy * h, pz - dz * h) - r
}
export const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}
export const smax = (a, b, k) => -smin(-a, -b, k)

// Mesh the zero level of `sdf(x, y, z)` inside the box [min, max] with cells of size `step`.
export function meshSDF(sdf, min, max, step) {
  const nx = Math.ceil((max[0] - min[0]) / step) + 1
  const ny = Math.ceil((max[1] - min[1]) / step) + 1
  const nz = Math.ceil((max[2] - min[2]) / step) + 1
  const field = new Float32Array(nx * ny * nz)
  const at = (i, j, k) => (i * ny + j) * nz + k
  for (let i = 0; i < nx; i++) {
    const x = min[0] + i * step
    for (let j = 0; j < ny; j++) {
      const y = min[1] + j * step
      for (let k = 0; k < nz; k++) field[at(i, j, k)] = sdf(x, y, min[2] + k * step)
    }
  }
  const cell = new Int32Array((nx - 1) * (ny - 1) * nz).fill(-1)
  const cellAt = (i, j, k) => (i * (ny - 1) + j) * nz + k
  const pos = []
  const corner = new Float32Array(8)
  const EDGES = [
    [0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7],
  ]
  // Corner c of a cell: bit 0 x, bit 1 y, bit 2 z.
  for (let i = 0; i < nx - 1; i++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let k = 0; k < nz - 1; k++) {
        let mask = 0
        for (let c = 0; c < 8; c++) {
          const v = field[at(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))]
          corner[c] = v
          if (v < 0) mask |= 1 << c
        }
        if (mask === 0 || mask === 255) continue
        let sx = 0
        let sy = 0
        let sz = 0
        let n = 0
        for (const [a, b] of EDGES) {
          const va = corner[a]
          const vb = corner[b]
          if (va < 0 === vb < 0) continue
          const t = va / (va - vb)
          sx += (a & 1) + ((b & 1) - (a & 1)) * t
          sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t
          sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t
          n++
        }
        cell[cellAt(i, j, k)] = pos.length / 3
        pos.push(min[0] + (i + sx / n) * step, min[1] + (j + sy / n) * step, min[2] + (k + sz / n) * step)
      }
    }
  }
  const idx = []
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    if (flip) idx.push(a, c, b, a, d, c)
    else idx.push(a, b, c, a, c, d)
  }
  for (let i = 0; i < nx - 1; i++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let k = 0; k < nz - 1; k++) {
        const inside = field[at(i, j, k)] < 0
        if (j > 0 && k > 0 && inside !== field[at(i + 1, j, k)] < 0) {
          quad(cell[cellAt(i, j - 1, k - 1)], cell[cellAt(i, j, k - 1)], cell[cellAt(i, j, k)], cell[cellAt(i, j - 1, k)], inside)
        }
        if (i > 0 && k > 0 && inside !== field[at(i, j + 1, k)] < 0) {
          quad(cell[cellAt(i - 1, j, k - 1)], cell[cellAt(i - 1, j, k)], cell[cellAt(i, j, k)], cell[cellAt(i, j, k - 1)], inside)
        }
        if (i > 0 && j > 0 && inside !== field[at(i, j, k + 1)] < 0) {
          quad(cell[cellAt(i - 1, j - 1, k)], cell[cellAt(i, j - 1, k)], cell[cellAt(i, j, k)], cell[cellAt(i - 1, j, k)], inside)
        }
      }
    }
  }
  // Normals from the field's gradient; triangles turned to agree with them.
  const nrm = new Float32Array(pos.length)
  const e = step * 0.5
  for (let v = 0; v < pos.length; v += 3) {
    const [x, y, z] = [pos[v], pos[v + 1], pos[v + 2]]
    const gx = sdf(x + e, y, z) - sdf(x - e, y, z)
    const gy = sdf(x, y + e, z) - sdf(x, y - e, z)
    const gz = sdf(x, y, z + e) - sdf(x, y, z - e)
    const l = Math.hypot(gx, gy, gz) || 1
    nrm[v] = gx / l
    nrm[v + 1] = gy / l
    nrm[v + 2] = gz / l
  }
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3]
    const ux = pos[b] - pos[a]
    const uy = pos[b + 1] - pos[a + 1]
    const uz = pos[b + 2] - pos[a + 2]
    const vx = pos[c] - pos[a]
    const vy = pos[c + 1] - pos[a + 1]
    const vz = pos[c + 2] - pos[a + 2]
    const fx = uy * vz - uz * vy
    const fy = uz * vx - ux * vz
    const fz = ux * vy - uy * vx
    if (fx * (nrm[a] + nrm[b] + nrm[c]) + fy * (nrm[a + 1] + nrm[b + 1] + nrm[c + 1]) + fz * (nrm[a + 2] + nrm[b + 2] + nrm[c + 2]) < 0) {
      const s = idx[t + 1]
      idx[t + 1] = idx[t + 2]
      idx[t + 2] = s
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3))
  g.setIndex(idx)
  g.computeBoundingSphere()
  return g
}
