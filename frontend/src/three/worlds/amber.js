import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rng } from '../assets.js'
import { NOISE } from '../glsl.js'
import { fbm3, sdEllipsoid } from '../sdf.js'
import { softboxEnv } from '../stage.js'
import { ease, smoothstep } from './common.js'

// Amber: a chunk of raw amber, chipped, with two smaller pieces, on polished black stone that mirrors them, lit
// from behind. Modelled for ScentMatch. Each piece is a weathered nugget with conchoidal fractures cut into it
// (flat, glassy faces with the faint ripples of a chip, crisp where they meet the rounded skin); the uncut skin
// keeps a cloudy, matte crust. The resin is physically transmissive: what lies behind it is seen refracted
// through it, absorbed with depth (golden where thin, deep red-brown where thick). Inside, a short march along
// the refracted ray finds what amber holds: dark filaments of plant matter, a few bubbles, and the bright,
// disc-shaped "sun spangles" where the resin has stress-fractured, which flash as the light moves.

function amberPiece({ radii, seed, cuts, detail = 40 }) {
  const rnd = rng(seed)
  let g = new THREE.IcosahedronGeometry(1, detail)
  g.deleteAttribute('normal')
  g.deleteAttribute('uv')
  g = mergeVertices(g)
  const [rx, ry, rz] = radii
  const planes = cuts.map(([nx, ny, nz, c]) => {
    const n = new THREE.Vector3(nx, ny, nz).normalize()
    // Where the chip was struck: its ripples spread from here across the facet.
    const impact = n.clone().multiplyScalar(c).add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.12))
    return { n, c, impact }
  })
  const blob = (x, y, z) => sdEllipsoid(x, y, z, rx, ry, rz) - 0.04 * Math.min(rx, ry, rz) * 4 * fbm3(x * 2.4 + seed, y * 2.4, z * 2.4, 3, seed)
  const scallop = (pl, x, y, z) => {
    const d = Math.hypot(x - pl.impact.x, y - pl.impact.y, z - pl.impact.z)
    return 0.0028 * Math.sin(d * 70 + seed) * Math.exp(-d * 3)
  }
  const field = (x, y, z) => {
    let d = blob(x, y, z)
    for (const pl of planes) d = Math.max(d, x * pl.n.x + y * pl.n.y + z * pl.n.z - pl.c - scallop(pl, x, y, z))
    return d
  }
  const p = g.attributes.position
  const v = new THREE.Vector3()
  const facet = new Float32Array(p.count)
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    // Onto the nugget's skin: march the unit direction out to the blob's surface.
    const dir = v.clone().normalize()
    let t = Math.min(rx, ry, rz)
    for (let it = 0; it < 24; it++) t -= blob(dir.x * t, dir.y * t, dir.z * t) * 0.9
    v.copy(dir).multiplyScalar(t)
    // Then cut by each fracture plane.
    for (const pl of planes) {
      const over = v.dot(pl.n) - pl.c - scallop(pl, v.x, v.y, v.z)
      if (over > 0) {
        v.addScaledVector(pl.n, -over)
        facet[i] = 1
      }
    }
    p.setXYZ(i, v.x, v.y, v.z)
  }
  // Normals from the cut field itself: the facets shade flat and glassy, the skin round.
  const nrm = new Float32Array(p.count * 3)
  const e = 0.0015
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const gx = field(x + e, y, z) - field(x - e, y, z)
    const gy = field(x, y + e, z) - field(x, y - e, z)
    const gz = field(x, y, z + e) - field(x, y, z - e)
    const l = Math.hypot(gx, gy, gz) || 1
    nrm.set([gx / l, gy / l, gz / l], i * 3)
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3))
  g.setAttribute('aFacet', new THREE.BufferAttribute(facet, 1))
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}

function resinMaterial({ steps, backDir, keyDir, seed, centre, radii }) {
  const u = {
    uInvModel: { value: new THREE.Matrix4() },
    uCentre: { value: centre },
    uRadii: { value: radii },
    uSeed: { value: seed },
    uBack: backDir,
    uKey: keyDir,
    uGlow: { value: new THREE.Color('#e8801c') },
    uSpangle: { value: new THREE.Color('#ffd27a') },
    uLight: { value: 1 },
  }
  const m = new THREE.MeshPhysicalMaterial({
    color: '#fff2dc',
    metalness: 0,
    roughness: 0.03,
    transmission: 1,
    thickness: 0.24,
    ior: 1.54,
    attenuationColor: new THREE.Color('#e38a1e'),
    attenuationDistance: 0.32,
    specularIntensity: 1,
    envMapIntensity: 1.3,
  })
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u)
    shader.defines = { ...shader.defines, AMBER_STEPS: steps }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFacet;\nvarying float vFacet;\nvarying vec3 vObj;\nvarying vec3 vObjN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFacet = aFacet;\nvObj = position;\nvObjN = normal;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vFacet;
        varying vec3 vObj;
        varying vec3 vObjN;
        uniform mat4 uInvModel;
        uniform vec3 uCentre, uRadii, uBack, uKey, uGlow, uSpangle;
        uniform float uSeed, uLight;
        ${NOISE}
        float amberCrust;`,
      )
      // The uncut skin: weathered, cloudy and matte in patches; the chipped facets glass-clear.
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        amberCrust = (1.0 - vFacet) * smoothstep(-0.45, 0.25, snoise(vObj * 6.0 + uSeed) * 0.7 + snoise(vObj * 23.0) * 0.3);
        roughnessFactor = mix(roughnessFactor, 0.6 + 0.2 * snoise(vObj * 40.0), amberCrust);`,
      )
      .replace(
        '#include <transmission_fragment>',
        `material.transmission *= 1.0 - 0.72 * amberCrust;
        #include <transmission_fragment>
        {
          // The path through the piece is longest where you look straight in, short at the silhouette.
          vec3 eyeO = (uInvModel * vec4(cameraPosition, 1.0)).xyz;
          vec3 rdO = normalize(vObj - eyeO);
          vec3 nO = normalize(vObjN);
          vec3 rr = refract(rdO, nO, 1.0 / 1.54);
          if (dot(rr, rr) < 1e-4) rr = rdO;
          vec3 o = (vObj - uCentre) / uRadii;
          vec3 dd = rr / uRadii;
          float a = dot(dd, dd), b = dot(o, dd), c = dot(o, o) - 1.0;
          float tExit = max(0.01, (-b + sqrt(max(b * b - a * c, 0.0))) / a);
          vec3 Lb = normalize((uInvModel * vec4(uBack, 0.0)).xyz);
          vec3 Lk = normalize((uInvModel * vec4(uKey, 0.0)).xyz);
          float phase = 0.25 + 1.8 * pow(max(0.0, dot(rr, Lb)), 4.0);
          float dt = tExit / float(AMBER_STEPS);
          vec3 acc = vec3(0.0);
          float clear = 1.0;
          vec3 sd = vec3(uSeed * 7.1, uSeed * 3.3, uSeed * 5.7);
          for (int i = 0; i < AMBER_STEPS; i++) {
            vec3 p = vObj + rr * (dt * (float(i) + 0.5));
            vec3 q = (p - uCentre) / uRadii;
            float r = length(q);
            // Flow lines: faint layers where the resin ran in successive flows.
            float flow = smoothstep(0.9, 1.0, sin(q.y * 22.0 + snoise(q * 1.4 + sd) * 2.5)) * 0.12;
            // Plant matter: dark, thin and fibrous, gathered in one region.
            float fil = pow(1.0 - abs(snoise(q * vec3(5.0, 9.0, 5.0) + sd)), 16.0) * smoothstep(0.75, 0.2, length(q - vec3(0.25, -0.15, 0.1)));
            // Sun spangles: a sparse scatter of thin discs where the resin stress-fractured, each tilted its own way,
            // flashing when the light meets one at the right angle.
            vec3 gs = q * 2.6 + sd + 5.0;
            vec3 cs = floor(gs);
            vec3 fs = fract(gs) - 0.5;
            float sp = 0.0;
            float spLit = 0.0;
            if (hash12(cs.xy * 0.7 + cs.z * 1.3) > 0.68) {
              vec3 dn = normalize(vec3(hash12(cs.xy + 4.1), hash12(cs.yz + 2.3), hash12(cs.zx + 7.7)) - 0.5);
              float pl = abs(dot(fs, dn));
              float rad = length(fs - dn * dot(fs, dn));
              sp = smoothstep(0.07, 0.0, pl) * smoothstep(0.3, 0.18, rad) * smoothstep(0.95, 0.55, r);
              spLit = 0.15 + 2.6 * pow(max(0.0, dot(reflect(-Lk, dn), -rr)), 10.0) + 0.6 * pow(max(0.0, dot(reflect(-Lb, dn), -rr)), 6.0);
            }
            // Bubbles: a few small voids whose rims catch light.
            vec3 g = q * 6.0 + sd;
            vec3 cell = floor(g);
            vec3 f = fract(g) - 0.5 - (vec3(hash12(cell.xy + cell.z), hash12(cell.yz + 1.7), hash12(cell.zx + 3.1)) - 0.5) * 0.6;
            float bub = smoothstep(0.075, 0.05, length(f)) - smoothstep(0.05, 0.03, length(f));
            bub *= step(0.86, hash12(cell.xy * 1.3 + cell.z)) * smoothstep(0.95, 0.6, r);
            acc += clear * (uGlow * (0.13 + flow) * phase + uSpangle * (sp * spLit * 1.6 + bub * 0.7)) * dt * 2.4 * uLight;
            clear *= exp(-fil * 9.0 * dt);
          }
          totalDiffuse = totalDiffuse * clear + acc * material.transmission;
          // The crust scatters what it does not pass: a soft, cloudy amber.
          totalDiffuse += uGlow * vec3(0.55, 0.42, 0.3) * 0.07 * amberCrust * (0.4 + phase) * uLight;
        }`,
      )
  }
  m.customProgramCacheKey = () => 'amber-resin-3'
  return { material: m, uniforms: u }
}

export async function buildAmber({ engine }) {
  const group = new THREE.Group()
  const cluster = new THREE.Group()
  group.add(cluster)
  const backDir = { value: new THREE.Vector3(-0.15, 0.35, -1).normalize() }
  const keyDir = { value: new THREE.Vector3(0.6, 0.75, 0.4).normalize() }
  const steps = engine.tier.name === 'high' ? 12 : 7
  const pieces = []
  for (const spec of [
    { radii: [0.36, 0.25, 0.28], seed: 1.3, at: [-0.02, 0, -0.02], rot: [0.15, 0.6, -0.08], cuts: [[0.9, 0.35, 0.2, 0.25], [-0.4, 0.8, 0.5, 0.17], [0.1, 0.45, -0.95, 0.2], [-0.95, 0.1, -0.3, 0.28], [0.35, -0.2, 0.95, 0.22], [0.2, 1, -0.1, 0.2]] },
    { detail: 26, radii: [0.18, 0.11, 0.14], seed: 2.7, at: [0.42, 0, 0.38], rot: [0.4, 2.0, 0.2], cuts: [[0.8, 0.5, 0.3, 0.1], [-0.6, 0.7, -0.4, 0.08], [0.1, -0.3, 1, 0.095], [-0.9, -0.2, 0.3, 0.13], [0.3, 0.9, 0.6, 0.075]] },
    { detail: 18, radii: [0.09, 0.065, 0.075], seed: 4.1, at: [-0.12, 0, 0.5], rot: [0.9, 1.1, 0.3], cuts: [[0.7, 0.7, 0.2, 0.055], [-0.5, 0.3, 0.8, 0.05]] },
  ]) {
    const geo = amberPiece(spec)
    const box = geo.boundingBox
    const centre = box.getCenter(new THREE.Vector3())
    const size = box.getSize(new THREE.Vector3()).multiplyScalar(0.5)
    const { material, uniforms } = resinMaterial({ steps, backDir, keyDir, seed: spec.seed, centre, radii: size })
    const mesh = new THREE.Mesh(geo, material)
    mesh.rotation.set(...spec.rot)
    mesh.updateMatrix()
    // Rest it on the stone.
    const lowest = new THREE.Box3().setFromBufferAttribute(geo.attributes.position).applyMatrix4(mesh.matrix).min.y
    mesh.position.set(spec.at[0], -lowest + 0.001, spec.at[2])
    mesh.castShadow = true
    cluster.add(mesh)
    pieces.push({ mesh, uniforms })
  }

  // A dark room with a warm window directly behind the amber (what it glows with) and a small hard kicker in front
  // for the facets' highlights.
  const env = softboxEnv(engine.renderer, {
    sky: '#0b0603',
    horizon: '#120803',
    ground: '#020100',
    panels: [
      { at: [0.1, 0.25, -1], w: 5, h: 3, color: '#ffa040', intensity: 2.2, soft: 0.7 },
      { at: [0.7, 0.8, 0.6], w: 1.4, h: 1.0, color: '#fff2dc', intensity: 1.6, soft: 0.45 },
      { at: [-1, 0.4, 0.2], w: 2.2, h: 3, color: '#a85a20', intensity: 0.4, soft: 0.8 },
    ],
  })

  cluster.updateMatrixWorld(true)
  const heroAt = new THREE.Box3().setFromObject(pieces[0].mesh).getCenter(new THREE.Vector3())
  const rimBase = [0.4, 1.6, -3.4]
  const rim = { color: '#ff9a40', intensity: 2.6, position: [...rimBase] }
  return {
    group,
    env,
    mirror: { y: 0.0 },
    // A macro lens on the largest piece: the smaller ones and their reflection soften a little.
    lens: { at: heroAt.toArray(), aperture: 0.0045, maxblur: 0.007 },
    pose: {
      az: 0.3, el: 0.24, fill: 0.6, nx: 0.42, ny: -0.08, center: [0.1, 0.2, 0.15], height: 0.85, drift: 0.06,
      portrait: { az: 0.3, el: 0.28, fill: 0.42, nx: 0, ny: 0.34, center: [0.04, 0.2, 0.06], height: 0.8, drift: 0.05 },
    },
    // Arriving out of the bead of resin's glow, the camera draws back from very close; leaving, the glow deepens.
    moves: { entry: { fill: 1.1, el: -0.04, az: 0.1 }, exit: { fill: 0.4, el: 0.05, az: -0.08 } },
    light: {
      key: { color: '#ffe0b0', intensity: 1.8, position: [1.4, 3.6, -1.2], target: [0, 0.15, 0], angle: 0.42, penumbra: 0.9 },
      rim,
      accent: { color: '#ff8a2a', intensity: 0, position: [0.05, 0.35, -0.75] },
      fill: 0.12,
      fillSky: '#3a1e0a',
      fillGround: '#050200',
      env: 0.8,
      backdrop: 1.2,
      falloff: 0.84,
      fog: 0.025,
      fogColor: '#120802',
      floor: { tint: '#1a120c', wet: 1, pool: 1, still: true },
    },
    update({ enter, time, reduced, chapter }) {
      // The light behind the amber moves slowly, so the glow shifts through it and the spangles flash in turn.
      const tt = reduced ? 0 : time
      const swing = Math.sin(tt * 0.12) * 0.5 + (chapter - 0.5) * 0.6
      rim.position[0] = rimBase[0] + swing * 1.6
      backDir.value.fromArray(rim.position).normalize()
      const on = 0.55 + 0.45 * ease(smoothstep(0, 1, enter))
      for (const { mesh, uniforms } of pieces) {
        mesh.updateWorldMatrix(true, false)
        uniforms.uInvModel.value.copy(mesh.matrixWorld).invert()
        uniforms.uLight.value = on
      }
      return !reduced
    },
    dispose() {
      env.dispose()
    },
  }
}
