import * as THREE from 'three'
import { modelCopy } from '../assets.js'
import { NOISE } from '../glsl.js'
import { noise3 } from '../sdf.js'
import { softboxEnv } from '../stage.js'
import { droplets, easeIn, layLong, leafGobo, normalise, shadows, smoothstep, translucent } from './common.js'

// Fresh/Citrus: a lemon, a lime and a lemon cut in half on wet dark slate, under a sprig of citrus leaves, in sun
// broken by a canopy. The whole fruit are Poly Haven photoscans (Lemon and Lime 01, CC0), re-shaded as waxy peel
// with oil-gland pores and light glowing through the rind; the cut face is fitted to the scan's own cross-section
// and shaded as fruit: translucent juice vesicles, segment membranes, pith and zest. Dew sits on the peel and the
// leaves; now and then a drop gathers at a leaf's tip, falls, and rings the water on the slate.

// The scans' own maps under a peel that is waxy rather than lacquered, pitted with oil glands, a little of the
// sun glowing through its edges.
function peel(obj, { tint, glow = '#ffb030' }) {
  obj.traverse((o) => {
    if (!o.isMesh) return
    const s = o.material
    const m = new THREE.MeshPhysicalMaterial({
      map: s.map,
      normalMap: s.normalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: s.roughnessMap,
      roughness: 0.62,
      metalness: 0,
      clearcoat: 0.18,
      clearcoatRoughness: 0.4,
      specularIntensity: 0.7,
      sheen: 0.15,
      sheenColor: new THREE.Color('#fff2c0'),
    })
    if (tint) m.color.copy(tint)
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPeel;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPeel = position;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vPeel;\n${NOISE}`)
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          {
            // Oil glands: a fine field of shallow dimples across the rind.
            vec3 gp = vPeel * 230.0;
            float fadeG = 1.0 - smoothstep(0.3, 1.0, length(fwidth(gp)));
            float h = (worley(gp.xy + gp.z * 0.37) * 0.6 + worley(gp.yz * 1.3) * 0.4) * fadeG;
            vec2 dh = vec2(dFdx(h), dFdy(h)) * 0.6;
            vec3 sx = normalize(dFdx(-vViewPosition));
            vec3 sy = normalize(dFdy(-vViewPosition));
            vec3 r1 = cross(sy, normal);
            vec3 r2 = cross(normal, sx);
            float det = dot(sx, r1) * faceDirection;
            normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));
          }`,
        )
    }
    m.customProgramCacheKey = () => 'citrus-peel'
    o.material = translucent(m, { color: glow, wrap: 0.35, back: 0.5, power: 4, distortion: 0.4, thin: 'pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 1.5)', key: 'peel-tl' })
  })
  return obj
}

// The cut face, in polar coordinates: r 0 at the core to 1 at the zest. Ten segments, never quite equal, divided by
// thin translucent septa; in each, juice sacs (long teardrops pointing outward, packed tight), every one domed and
// wet so the light breaks into glints across the face; the colour deepens in the gaps where the sacs part. A white
// pithy core, the spongy albedo ring and the zest with its oil glands round the edge.
const CUT = /* glsl */ `
  // x: how much is pulp; y: the sac's dome (0 gap .. 1 crown); z: septum; w: pith (core, albedo, seed)
  vec4 cutStructure(vec2 polar, out float zestBand, out vec2 sacId) {
    float r = polar.x;
    float a = polar.y;
    float seg = a / 6.2831853 * 10.0 + 0.05 * snoise(vec3(r * 2.5, a * 1.5, 1.0)) + 0.03 * sin(a * 3.0);
    float u = fract(seg);
    float across = abs(u - 0.5) * 2.0;
    float inPulp = smoothstep(0.1, 0.15, r) * (1.0 - smoothstep(0.79, 0.83, r));
    // Septa: a thin membrane between segments, wider toward the core.
    float septum = smoothstep(0.86 - 0.06 * (1.0 - r), 0.975, across) * inPulp;
    // Sacs: cells long along the radius, narrow across, staggered row by row.
    vec2 cp = vec2(r * 7.0, u * 4.6 + floor(seg) * 7.31);
    vec2 ci = floor(cp);
    vec2 cf = fract(cp);
    float best = 9.0;
    vec2 bestId = vec2(0.0);
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 o = vec2(float(i), float(j));
        vec2 id = ci + o;
        vec2 h = fract(sin(vec2(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)))) * 43758.5453);
        vec2 c = o + 0.2 + 0.6 * h - cf;
        // A teardrop: blunt toward the zest, drawn out toward the core.
        c.x *= c.x > 0.0 ? 0.9 : 1.3;
        float d = length(c * vec2(0.75, 1.0));
        if (d < best) { best = d; bestId = id; }
      }
    }
    sacId = bestId;
    float dome = (1.0 - smoothstep(0.22, 0.6, best)) * inPulp * (1.0 - smoothstep(0.0, 0.4, septum));
    float core = 1.0 - smoothstep(0.075, 0.13, r + 0.02 * snoise(vec3(a * 2.0, 3.0, 1.0)));
    float albedo = smoothstep(0.8, 0.845, r) * (1.0 - smoothstep(0.935, 0.96, r));
    zestBand = smoothstep(0.935, 0.965, r);
    float pith = max(core, albedo);
    return vec4(inPulp * (1.0 - septum), dome, septum, pith);
  }
`

function cutFaceMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.1, metalness: 0, specularIntensity: 1, ior: 1.36, sheen: 0.2, sheenRoughness: 0.4, sheenColor: new THREE.Color('#fff4c8') })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aPolar;\nvarying vec2 vPolar;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPolar = aPolar;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vPolar;\n${NOISE}\n${CUT}\nfloat cutPulp, cutDome, cutPith, cs_septum;`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float zestBand;
        vec2 sacId;
        vec4 cs = cutStructure(vPolar, zestBand, sacId);
        cs_septum = cs.z;
        cutPulp = cs.x;
        cutDome = cs.y;
        cutPith = cs.w;
        float sacTone = fract(sin(dot(sacId, vec2(12.9898, 78.233))) * 43758.5453);
        // Pulp: the colour of light that has gone into the juice and come back, deeper in the gaps between sacs.
        vec3 crown = mix(vec3(0.94, 0.86, 0.46), vec3(0.98, 0.92, 0.6), sacTone);
        vec3 gap = vec3(0.9, 0.76, 0.26);
        vec3 col = mix(gap, crown, smoothstep(0.0, 0.7, cutDome));
        col *= 0.92 + 0.12 * smoothstep(0.15, 0.75, vPolar.x);
        // Septa and pith: white, a little translucent; the albedo spongy, fibres running round.
        vec3 pithCol = vec3(1.0, 0.98, 0.9) * (0.93 + 0.07 * snoise(vec3(vPolar.x * 120.0, vPolar.y * 30.0, 2.0)));
        col = mix(col, vec3(0.98, 0.96, 0.86), smoothstep(0.0, 0.6, cs.z));
        col = mix(col, pithCol, cutPith);
        // The zest: deep lemon, flecked with the darker dots of its oil glands.
        float gland = smoothstep(0.55, 0.85, snoise(vec3(vPolar.y * 90.0, vPolar.x * 60.0, 5.0)));
        col = mix(col, mix(vec3(0.92, 0.66, 0.06), vec3(0.75, 0.48, 0.03), gland * 0.6), zestBand);
        diffuseColor.rgb = col;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // Wet where the juice is; dry and soft on the pith; the zest waxy.
        roughnessFactor = mix(mix(0.62, 0.42, smoothstep(0.93, 0.97, vPolar.x)), mix(0.2, 0.06, cutDome), cutPulp);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          // Each sac a dome: the juice film over it catches the light in its own small highlight.
          float h = cutDome * cutDome * 1.2 + (1.0 - cutPulp) * 0.04 * snoise(vec3(vPolar.x * 60.0, vPolar.y * 18.0, 4.0));
          float fadeB = 1.0 - smoothstep(0.35, 0.9, length(fwidth(vPolar * vec2(7.0, 7.3))));
          vec2 dh = vec2(dFdx(h), dFdy(h)) * 1.5 * fadeB * (1.0 - smoothstep(0.0, 0.5, cs_septum));
          vec3 sx = normalize(dFdx(-vViewPosition));
          vec3 sy = normalize(dFdy(-vViewPosition));
          vec3 r1 = cross(sy, normal);
          vec3 r2 = cross(normal, sx);
          float det = dot(sx, r1) * faceDirection;
          normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));
        }`,
      )
  }
  m.customProgramCacheKey = () => 'citrus-cut-5'
  // Light from behind glows through the juice, strongest where the sacs are thin at their edges.
  return translucent(m, { color: '#fff0a8', wrap: 0.45, back: 1.1, power: 2.2, distortion: 0.12, ambient: 0.06, thin: 'cutPulp * (1.0 - 0.5 * cutDome) + 0.9 * cs_septum + 0.45 * cutPith', key: 'cut-tl5' })
}

// The cross-section where the plane x = 0 (in `space`) cuts `mesh`, as a radius for each angle about its centre,
// then a polar mesh filling it, domed a little over each segment. aPolar carries (r 0..1, angle).
function cutFace(mesh, space) {
  const g = mesh.geometry
  const pos = g.attributes.position
  const index = g.index
  const toSpace = new THREE.Matrix4().copy(space.matrixWorld).invert().multiply(mesh.matrixWorld)
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const pts = []
  const tri = index ? index.count / 3 : pos.count / 3
  const vtx = (k) => (index ? index.getX(k) : k)
  const P = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  for (let t = 0; t < tri; t++) {
    for (let k = 0; k < 3; k++) P[k].fromBufferAttribute(pos, vtx(t * 3 + k)).applyMatrix4(toSpace)
    for (let k = 0; k < 3; k++) {
      a.copy(P[k])
      b.copy(P[(k + 1) % 3])
      if (a.x < 0 !== b.x < 0) {
        const f = a.x / (a.x - b.x)
        pts.push([a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f])
      }
    }
  }
  let cy = 0
  let cz = 0
  for (const [y, z] of pts) {
    cy += y
    cz += z
  }
  cy /= pts.length
  cz /= pts.length
  const BINS = 96
  const rad = new Float32Array(BINS)
  for (const [y, z] of pts) {
    const ang = Math.atan2(z - cz, y - cy)
    const k = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * BINS) % BINS
    rad[k] = Math.max(rad[k], Math.hypot(y - cy, z - cz))
  }
  // Fill any empty bins and smooth the outline a little.
  for (let k = 0; k < BINS; k++) if (!rad[k]) rad[k] = rad[(k + 1) % BINS] || rad[(k + BINS - 1) % BINS]
  const sm = rad.map((_, k) => (rad[(k + BINS - 1) % BINS] + rad[k] * 2 + rad[(k + 1) % BINS]) / 4)
  const R = (ang) => {
    const f = (((ang + Math.PI) / (Math.PI * 2)) * BINS) % BINS
    const k = Math.floor(f)
    return sm[k] + (sm[(k + 1) % BINS] - sm[k]) * (f - k)
  }
  const rings = 36
  const sectors = 160
  const vp = []
  const vpolar = []
  const idx = []
  for (let i = 0; i <= rings; i++) {
    const r = i / rings
    for (let j = 0; j <= sectors; j++) {
      const ang = -Math.PI + (j / sectors) * Math.PI * 2
      const rr = r * R(ang) * 0.985
      const segPhase = (((ang + Math.PI) / (Math.PI * 2)) * 10) % 1
      const dome = r > 0.16 && r < 0.82 ? 0.004 * Math.sin(Math.PI * segPhase) * Math.sin(Math.PI * ((r - 0.16) / 0.66)) : 0
      vp.push(0.0015 + dome + 0.001 * noise3(r * 6, ang * 2, 3), cy + Math.cos(ang) * rr, cz + Math.sin(ang) * rr)
      vpolar.push(r, ang + Math.PI)
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sectors; j++) {
      const p = i * (sectors + 1) + j
      const q = p + sectors + 1
      idx.push(p, q, p + 1, q, q + 1, p + 1)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3))
  geo.setAttribute('aPolar', new THREE.Float32BufferAttribute(vpolar, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  // The polar mesh's winding faces +x or -x depending on the angle direction: make it face +x (out of the cut).
  const n = geo.attributes.normal
  if (n.getX(sectors * 4 + 3) < 0) {
    for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]]
    geo.setIndex(idx)
    geo.computeVertexNormals()
  }
  return geo
}

// A citrus leaf: elliptic with a drawn-out tip, folded along its midrib, arching, a little twisted, its margin
// gently waved.
function leafGeometry({ length = 0.9, width = 0.34, seed = 2, arch = 0.1, twist = 0.25 }) {
  const segU = 18
  const segV = 40
  const pos = []
  const uv = []
  const idx = []
  for (let j = 0; j <= segV; j++) {
    const v = j / segV
    const w = width * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.85)), 0.9) * (1 - 0.3 * Math.pow(v, 3))
    const ang = twist * v
    for (let i = 0; i <= segU; i++) {
      const u = (i / segU) * 2 - 1
      const x0 = u * w * 0.5 * (1 + 0.04 * noise3(v * 8, u > 0 ? 1 : 2, seed))
      const fold = Math.abs(u) * w * 0.16
      const y0 = fold + arch * Math.sin(Math.PI * v) - arch * 0.4 * v * v
      pos.push(x0 * Math.cos(ang) - y0 * Math.sin(ang), x0 * Math.sin(ang) + y0 * Math.cos(ang), v * length)
      uv.push((u + 1) / 2, v)
    }
  }
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * (segU + 1) + i
      const b = a + segU + 1
      idx.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function leafMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.36, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.16, side: THREE.DoubleSide, specularIntensity: 0.8 })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLeaf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = uv;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vLeaf;\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float x = vLeaf.x - 0.5;
        float mid = 1.0 - smoothstep(0.004, 0.016, abs(x));
        // Secondary veins leave the midrib at an angle and curve toward the tip; a faint net between them.
        float sv = sin((vLeaf.y * 1.6 - abs(x) * 2.2) * 42.0);
        float side = smoothstep(0.9, 1.0, sv) * smoothstep(0.02, 0.08, abs(x)) * (1.0 - smoothstep(0.38, 0.5, abs(x)));
        float net = smoothstep(0.22, 0.32, worley(vLeaf * vec2(60.0, 120.0))) * 0.25;
        vec3 leafCol = mix(vec3(0.07, 0.17, 0.05), vec3(0.11, 0.24, 0.07), snoise(vec3(vLeaf * 4.0, 1.0)) * 0.5 + 0.5);
        leafCol = mix(leafCol, vec3(0.32, 0.42, 0.14), mid * 0.8 + side * 0.25);
        leafCol *= 1.0 - net * 0.25;
        if (!gl_FrontFacing) leafCol = mix(leafCol, vec3(0.2, 0.3, 0.12), 0.45);
        diffuseColor.rgb = leafCol;`,
      )
  }
  m.customProgramCacheKey = () => 'citrus-leaf-2'
  return translucent(m, { color: '#a8d850', wrap: 0.4, back: 1.3, power: 2.5, distortion: 0.2, key: 'leaf-tl' })
}

export async function buildCitrus({ engine }) {
  const group = new THREE.Group()
  const [lemon, lime, half] = await Promise.all([modelCopy('/models/lemon.glb'), modelCopy('/models/lime.glb'), modelCopy('/models/lemon.glb')])

  // The scan's rind is photographed dark and ochre (its map averages sRGB 173, 138, 26): lifted and shifted back to a
  // lemon's yellow (about 211, 177, 22) so it reads as fresh fruit under the neutral grade.
  const LEMON = new THREE.Color(1.5, 1.72, 0.85)
  peel(layLong(lemon), { glow: '#ffc020', tint: LEMON })
  peel(lime, { glow: '#c8e040' })
  normalise(lemon, 1.05)
  normalise(lime, 0.74)
  lemon.position.x -= 0.5
  lemon.position.z -= 0.42
  lemon.rotation.y += 0.55
  lime.position.x += 0.66
  lime.position.z -= 0.12
  lime.rotation.y = 1.1

  // The cut half: the lemon scan clipped through its middle, lying on its rind with the cut face turned up toward
  // the light, capped with the fitted cross-section.
  peel(layLong(half), { glow: '#ffc020', tint: LEMON })
  normalise(half, 1.05)
  const halfBox = new THREE.Box3().setFromObject(half)
  half.position.sub(halfBox.getCenter(new THREE.Vector3()))
  const halfPivot = new THREE.Group()
  halfPivot.add(half)
  const clip = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0)
  const clipWorld = new THREE.Plane()
  let halfMesh = null
  half.traverse((o) => {
    if (o.isMesh) {
      halfMesh = o
      o.material.clippingPlanes = [clipWorld]
      o.material.side = THREE.DoubleSide
    }
  })
  halfPivot.updateMatrixWorld(true)
  const face = new THREE.Mesh(cutFace(halfMesh, halfPivot), cutFaceMaterial())
  halfPivot.add(face)
  const facing = new THREE.Group()
  facing.add(halfPivot)
  halfPivot.rotation.set(0, -Math.PI / 2, 0)
  facing.rotation.set(-1.0, 0.38, 0, 'YXZ')
  facing.updateMatrixWorld(true)
  const fb = new THREE.Box3().setFromObject(facing)
  facing.position.set(0.08, -fb.min.y, 0.42)

  // A sprig: a woody twig arching in from behind, three glossy leaves.
  const leafMat = leafMaterial()
  const sprig = new THREE.Group()
  const twigCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.2, 0.05, -1.0), new THREE.Vector3(-0.75, 0.38, -0.95), new THREE.Vector3(-0.2, 0.62, -0.88), new THREE.Vector3(0.35, 0.7, -0.8)])
  sprig.add(new THREE.Mesh(new THREE.TubeGeometry(twigCurve, 64, 0.016, 10), new THREE.MeshPhysicalMaterial({ color: '#4a5a2a', roughness: 0.55, sheen: 0.3, sheenColor: new THREE.Color('#9ab070') })))
  const leaves = []
  // The leaves hang forward and out from the twig, against the light behind them.
  for (const [t, ry, rx, s, seed] of [[0.3, 2.3, -0.35, 1.0, 3], [0.6, 0.9, 0.55, 0.95, 5], [0.92, 0.25, 0.75, 0.9, 8]]) {
    const leaf = new THREE.Mesh(leafGeometry({ length: 0.92 * s, width: 0.36 * s, seed }), leafMat)
    const at = twigCurve.getPointAt(t)
    leaf.position.copy(at)
    leaf.rotation.set(rx, ry, 0, 'YXZ')
    sprig.add(leaf)
    leaves.push(leaf)
  }
  const fruit = new THREE.Group()
  fruit.add(lemon, lime, facing)
  group.add(fruit, sprig)
  shadows(fruit)
  shadows(sprig)

  group.updateMatrixWorld(true)
  clipWorld.copy(clip).applyMatrix4(halfPivot.matrixWorld)
  const faceAt = new THREE.Box3().setFromObject(face).getCenter(new THREE.Vector3())

  // Dew on the peel and the leaves.
  const targets = []
  lemon.traverse((o) => o.isMesh && targets.push(o))
  lime.traverse((o) => o.isMesh && targets.push(o))
  const centres = [new THREE.Box3().setFromObject(lemon).getCenter(new THREE.Vector3()), new THREE.Box3().setFromObject(lime).getCenter(new THREE.Vector3())]
  group.add(droplets(targets, centres, { count: 70, tries: 300, seed: 11, min: 0.006, max: 0.028, space: group }))
  const leafCentres = leaves.map((l) => new THREE.Box3().setFromObject(l).getCenter(new THREE.Vector3()))
  group.add(droplets(leaves, leafCentres, { count: 24, tries: 200, seed: 13, min: 0.006, max: 0.022, space: group, minUp: 0.3 }))

  // The drip: a bead gathering at the tip of the nearest leaf, falling to the slate.
  const tipLeaf = leaves[2]
  tipLeaf.updateMatrixWorld(true)
  const tip = new THREE.Vector3(0, 0, 0.92 * 0.85).applyMatrix4(tipLeaf.matrixWorld)
  const drop = new THREE.Mesh(
    new THREE.SphereGeometry(0.018, 24, 16),
    new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0, transmission: 1, thickness: 0.03, ior: 1.333, envMapIntensity: 2 }),
  )
  drop.userData.noMirror = true
  group.add(drop)
  const ring = new THREE.Vector4(tip.x, tip.z, 9, 0)

  // A canopy above: a warm sun low behind on the right, green light bounced from leaves, the rest deep shade.
  const env = softboxEnv(engine.renderer, {
    sky: '#0e1a0c',
    horizon: '#0b140b',
    ground: '#030503',
    panels: [
      { at: [0.8, 0.5, -0.9], w: 2.6, h: 2.0, color: '#ffe6b0', intensity: 2.6, soft: 0.5 },
      { at: [-0.9, 0.6, 0.3], w: 4, h: 3, color: '#4a7a2a', intensity: 0.45, soft: 0.8 },
      { at: [-0.2, 1, 0.6], w: 3, h: 2, color: '#f2f6e4', intensity: 1.5, soft: 0.6 },
    ],
  })

  const gobo = leafGobo()
  const period = 6.5
  return {
    group,
    env,
    gobo,
    mirror: { y: 0.0 },
    // A macro lens on the cut face: the whole fruit beside it, the leaves and the far slate soften.
    lens: { at: faceAt.toArray(), aperture: 0.005, maxblur: 0.008 },
    pose: {
      az: 0.34, el: 0.24, fill: 0.56, nx: 0.48, ny: -0.08, center: [0.06, 0.28, -0.02], height: 1.15, drift: 0.05,
      portrait: { az: 0.34, el: 0.32, fill: 0.36, nx: 0, ny: 0.36, center: [0.06, 0.28, -0.02], height: 1.12, drift: 0.04 },
    },
    // Arriving out of the bottle's liquid, the camera settles from just above; leaving, it tips down toward the
    // wet slate as the water rises over the lens.
    moves: { entry: { el: 0.14, fill: -0.18, az: -0.06 }, exit: { el: -0.12, fill: 0.35, ny: 0.12, center: [0.1, -0.15, 0.25] } },
    light: {
      // Strong enough that the sun patches the canopy lets through are bright on the fruit, as dappled sun is.
      key: { color: '#fff0c8', intensity: 5.6, position: [-0.6, 4.8, 2.6], target: [0.05, 0.2, -0.05], angle: 0.42, penumbra: 0.8 },
      // The sun behind the leaves: light through them, and through the cut fruit.
      rim: { color: '#ffd890', intensity: 2.2, position: [-1.2, 2.4, -3.2] },
      accent: { color: '#fff0d0', intensity: 0.6, position: [1.6, 1.2, 2.2] },
      fill: 0.3,
      fillSky: '#6a6448',
      fillGround: '#050805',
      env: 0.6,
      backdrop: 0.85,
      falloff: 0.86,
      fallShift: 0.32,
      fog: 0.02,
      fogColor: '#0a120a',
      floor: { tint: '#5a6052', wet: 0.6, ring },
    },
    update({ time, reduced }) {
      // Dappled light drifts as if the leaves above moved in a breeze.
      if (!reduced) gobo.offset.set(Math.sin(time * 0.05) * 0.04, time * 0.006)
      // The drip: it gathers for most of the cycle, lets go, falls, and its rings spread on the slate.
      const t = reduced ? 1 : time % period
      const grow = smoothstep(0, period * 0.78, t)
      const fallT = Math.max(0, t - period * 0.78) / 0.32
      const falling = fallT > 0 && fallT < 1
      const s = 0.35 + grow * 0.75
      drop.scale.set(s, s * (1 + grow * 0.5), s)
      drop.position.set(tip.x, falling ? tip.y - easeIn(fallT) * tip.y : tip.y - 0.012 * grow, tip.z)
      drop.visible = !reduced && fallT < 1
      const since = fallT >= 1 ? t - period * 0.78 - 0.32 : 9
      ring.set(tip.x, tip.z, since, since < 4 ? 1 : 0)
      return !reduced
    },
    dispose() {
      env.dispose()
    },
  }
}
