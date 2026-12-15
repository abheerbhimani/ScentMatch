import * as THREE from 'three'
import { clamp01, rng, smoothstep } from '../assets.js'

// Helpers the six worlds share: droplets placed on real surfaces, light through thin or soft material, the
// dappled-leaf gobo, and small easing utilities for choreography.

export { clamp01, smoothstep }
export const ease = (t) => t * t * (3 - 2 * t)
export const easeIn = (t) => t * t * t

export function shadows(obj, cast = true, receive = true) {
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = cast
      o.receiveShadow = receive
    }
  })
  return obj
}

// Scale an object so its largest dimension is `size`, centre it on x/z and stand it on y = 0.
export function normalise(obj, size) {
  const box = new THREE.Box3().setFromObject(obj)
  const dims = box.getSize(new THREE.Vector3())
  obj.scale.multiplyScalar(size / Math.max(dims.x, dims.y, dims.z))
  box.setFromObject(obj)
  const c = box.getCenter(new THREE.Vector3())
  obj.position.x -= c.x
  obj.position.z -= c.z
  obj.position.y -= box.min.y
  return obj
}

// Lay a scan on its longest side along x.
export function layLong(obj) {
  const d = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3())
  if (d.y >= d.x && d.y >= d.z) obj.rotation.z = Math.PI / 2
  else if (d.z > d.x) obj.rotation.y = Math.PI / 2
  return obj
}

// Water droplets resting on a surface: rays from outside find it; each drop is a spherical cap standing on the
// surface (contact angle about 75°, as water beads on wax or petals), clear and refracting what lies behind it.
// Sizes follow nature's spread: many fine beads, a few large ones. `space` is the group the drops will live in.
// `from` (optional) aims the rays from one side, e.g. the camera's, so the drops land on faces that are seen.
export function droplets(targets, centres, { count = 30, tries = 90, min = 0.008, max = 0.03, seed = 7, minUp = 0.15, space = null, spread = [1, 0.7, 1], from = null } = {}) {
  const ray = new THREE.Raycaster()
  const rnd = rng(seed)
  const drops = []
  space?.updateMatrixWorld(true)
  const toLocal = space ? new THREE.Matrix4().copy(space.matrixWorld).invert() : new THREE.Matrix4()
  for (let i = 0; i < tries && drops.length < count; i++) {
    const c = centres[i % centres.length]
    const dir = new THREE.Vector3((rnd() - 0.5) * 2 * spread[0], (from ? rnd() - 0.5 : 0.25 + rnd()) * spread[1], (rnd() - 0.5) * 2 * spread[2])
    if (from) dir.add(from)
    dir.normalize()
    ray.set(c.clone().addScaledVector(dir, 3), dir.clone().negate())
    const hit = ray.intersectObjects(targets, false)[0]
    if (!hit?.face) continue
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
    if (n.dot(dir) < 0) n.negate()
    if (n.y < minUp) continue
    const p = hit.point.clone().applyMatrix4(toLocal)
    const nl = n.clone().transformDirection(toLocal)
    drops.push({ p, n: nl, r: min + Math.pow(rnd(), 2.2) * (max - min) })
  }
  const water = new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0, roughness: 0.0, transmission: 1, thickness: 0.02, ior: 1.333, specularIntensity: 1, envMapIntensity: 1.8 })
  const cap = new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, THREE.MathUtils.degToRad(75)).translate(0, -Math.cos(THREE.MathUtils.degToRad(75)), 0)
  const beads = new THREE.InstancedMesh(cap, water, Math.max(1, drops.length))
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  const s = new THREE.Vector3()
  drops.forEach((d, i) => {
    q.setFromUnitVectors(up, d.n)
    // Larger drops sag a little flatter under their own weight.
    s.set(d.r, d.r * (0.92 - Math.min(0.3, d.r * 6)), d.r)
    m.compose(d.p.clone().addScaledVector(d.n, -d.r * 0.04), q, s)
    beads.setMatrixAt(i, m)
  })
  beads.count = drops.length
  beads.computeBoundingSphere()
  beads.userData.noMirror = true
  return beads
}

// Light through thin or soft material (petals, leaves, citrus pulp, shavings, caramel): a softened terminator,
// and light from behind passing through toward the eye, strongest where the material is thin (`thin`, a GLSL
// expression evaluated per fragment, 0..1). The back light is deliberately unshadowed: it has travelled through
// the object itself. Chains onto a material's own onBeforeCompile.
export function translucent(material, { color = '#ff8060', wrap = 0.4, back = 0.9, power = 3, distortion = 0.3, ambient = 0.0, thin = '1.0', key = 'tl' } = {}) {
  const uniforms = {
    uTlColor: { value: new THREE.Color(color) },
    uTlWrap: { value: wrap },
    uTlBack: { value: back },
    uTlPower: { value: power },
    uTlDistort: { value: distortion },
    uTlAmbient: { value: ambient },
  }
  const prev = material.onBeforeCompile
  const prevKey = material.customProgramCacheKey
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer)
    Object.assign(shader.uniforms, uniforms)
    const contribution = (info) => `{ ${info} vec3 H = normalize(tl.direction + geometryNormal * uTlDistort);
          tlSum += tl.color * (pow(saturate(dot(geometryViewDir, -H)), uTlPower) * uTlBack + uTlAmbient); }`
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uTlColor;\nuniform float uTlWrap, uTlBack, uTlPower, uTlDistort, uTlAmbient;')
      .replace(
        '#include <lights_physical_pars_fragment>',
        THREE.ShaderChunk.lights_physical_pars_fragment.replace(
          'vec3 irradiance = dotNL * directLight.color;',
          `vec3 irradiance = dotNL * directLight.color;
          float tlWrapNL = saturate((dot(geometryNormal, directLight.direction) + uTlWrap) / (1.0 + uTlWrap));
          reflectedLight.directDiffuse += max(tlWrapNL - dotNL, 0.0) * directLight.color * BRDF_Lambert(material.diffuseColor) * uTlColor;`,
        ),
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          float tlThin = clamp(${thin}, 0.0, 1.0);
          vec3 tlSum = vec3(0.0);
          IncidentLight tl;
          #if NUM_DIR_LIGHTS > 0
          for (int i = 0; i < NUM_DIR_LIGHTS; i++) ${contribution('getDirectionalLightInfo(directionalLights[i], tl);')}
          #endif
          #if NUM_SPOT_LIGHTS > 0
          for (int i = 0; i < NUM_SPOT_LIGHTS; i++) ${contribution('getSpotLightInfo(spotLights[i], geometryPosition, tl);')}
          #endif
          #if NUM_POINT_LIGHTS > 0
          for (int i = 0; i < NUM_POINT_LIGHTS; i++) ${contribution('getPointLightInfo(pointLights[i], geometryPosition, tl);')}
          #endif
          reflectedLight.directDiffuse += tlSum * tlThin * material.diffuseColor * uTlColor;
        }`,
      )
  }
  material.customProgramCacheKey = () => `${prevKey.call(material)}|${key}`
  material.userData.translucency = uniforms
  return material
}

// Baked ambient occlusion from a vertex attribute (`_ao`, written by scripts/worlds): it closes off the light
// the surroundings would block: all of the indirect light, and `direct` of the lamps' (creases and contact
// lines read darker than a shadow map alone can make them). Chains onto a material's own onBeforeCompile.
export function vertexAO(material, { direct = 0.45 } = {}) {
  const prev = material.onBeforeCompile
  const prevKey = material.customProgramCacheKey
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float _ao;\nvarying float vAo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo = _ao;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAo;')
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        {
          float ao = clamp(vAo, 0.0, 1.0);
          reflectedLight.indirectDiffuse *= ao;
          reflectedLight.indirectSpecular *= mix(1.0, ao, 0.85);
          reflectedLight.directDiffuse *= mix(1.0, ao, ${direct.toFixed(2)});
          reflectedLight.directSpecular *= mix(1.0, ao, ${(direct * 0.8).toFixed(2)});
          #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= mix(1.0, ao, 0.85);
          #endif
          #ifdef USE_SHEEN
          sheenSpecularIndirect *= ao;
          #endif
        }`,
      )
  }
  material.customProgramCacheKey = () => `${prevKey.call(material)}|ao${direct}`
  return material
}

// The ground's contact shadows, baked per vertex on a grid laid just above the floor (scripts/worlds): black,
// as transparent as the ground is open.
export function groundOcclusion(mesh, strength = 0.85) {
  mesh.material = new THREE.ShaderMaterial({
    uniforms: { uStrength: { value: strength } },
    vertexShader: 'attribute float _ao; varying float vAo; void main() { vAo = _ao; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uStrength; varying float vAo; void main() { float a = 1.0 - clamp(vAo, 0.0, 1.0); gl_FragColor = vec4(0.0, 0.0, 0.0, a * a * (3.0 - 2.0 * a) * uStrength); }',
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
  mesh.renderOrder = 1
  mesh.castShadow = false
  mesh.receiveShadow = false
  mesh.userData.noMirror = true
  return mesh
}

// Leaf shadow with sun discs (komorebi) for the key spot's gobo: white where light passes, dark where leaves
// block it, soft-edged, tiling.
let gobo = null
export function leafGobo() {
  if (gobo) return gobo
  const size = 512
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  g.fillStyle = '#0a0a0a'
  g.fillRect(0, 0, size, size)
  const rnd = rng(42)
  g.filter = 'blur(10px)'
  // Gaps between leaves: soft discs (images of the sun), denser toward the middle.
  for (let i = 0; i < 70; i++) {
    const r = 10 + rnd() * 34
    const x = rnd() * size
    const y = rnd() * size
    const d = Math.hypot(x - size / 2, y - size / 2) / (size / 2)
    g.fillStyle = `rgba(255,255,255,${(0.35 + rnd() * 0.65) * (1 - d * 0.55)})`
    g.beginPath()
    g.ellipse(x, y, r, r * (0.8 + rnd() * 0.4), rnd() * Math.PI, 0, Math.PI * 2)
    g.fill()
  }
  g.filter = 'blur(26px)'
  for (let i = 0; i < 14; i++) {
    g.fillStyle = 'rgba(255,255,255,0.18)'
    g.beginPath()
    g.ellipse(rnd() * size, rnd() * size, 60 + rnd() * 80, 40 + rnd() * 60, rnd() * Math.PI, 0, Math.PI * 2)
    g.fill()
  }
  gobo = new THREE.CanvasTexture(c)
  gobo.colorSpace = THREE.SRGBColorSpace
  gobo.userData.shared = true
  return gobo
}

// A plain white gobo: the spot as it is, used by every world without a pattern.
let open = null
export function openGobo() {
  if (open) return open
  const c = document.createElement('canvas')
  c.width = c.height = 8
  const g = c.getContext('2d')
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, 8, 8)
  open = new THREE.CanvasTexture(c)
  open.userData.shared = true
  return open
}
