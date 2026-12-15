import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { NOISE } from '../../src/three/glsl.js'

// The still-life kit: shapes and materials for the rendered plates (collection step, quiz questions 7, 9 and 12).
// Development only: nothing here ships to the browser. It follows the house bottle (src/three/bottle.js): thick
// transmissive glass whose thickness grows toward the silhouette, faint smudges in its roughness, and an opaque
// liquid that computes its own look (the transmission pass only sees opaque objects, so a transmissive liquid would
// vanish behind the glass).

// ---------- the backdrop: a dark ground with one pool of light, fixed to the view like a photographer's paper ----------
// Shared by the backdrop sphere and every liquid (what lies beyond the bottle), so the two always agree.
export const BACKDROP = /* glsl */ `
  uniform vec3 uDeep, uMid, uPoolCol, uPool2Col;
  uniform vec4 uPool, uPool2; // x, y on the backdrop (view-relative radians / 0.36), radius, strength
  uniform vec2 uCam;
  vec3 backdrop(vec3 d) {
    float az = atan(d.x, -d.z);
    float el = asin(clamp(d.y, -1.0, 1.0));
    vec2 p = vec2(az - uCam.x, el - uCam.y) / 0.36;
    vec3 col = mix(uDeep, uMid, smoothstep(1.8, -0.6, length(p * vec2(0.7, 1.0))) * 0.6);
    vec2 a = (p - uPool.xy) / max(uPool.z, 1e-3);
    vec2 b = (p - uPool2.xy) / max(uPool2.z, 1e-3);
    col += uPoolCol * exp(-dot(a, a)) * uPool.w;
    col += uPool2Col * exp(-dot(b, b)) * uPool2.w;
    return col;
  }
`

export function backdropUniforms({ deep = '#070605', mid = '#15100c', pool = '#ffb36b', pool2 = '#000000' } = {}) {
  return {
    uDeep: { value: new THREE.Color(deep) },
    uMid: { value: new THREE.Color(mid) },
    uPoolCol: { value: new THREE.Color(pool) },
    uPool2Col: { value: new THREE.Color(pool2) },
    uPool: { value: new THREE.Vector4(0, 0.2, 1.2, 0.0) },
    uPool2: { value: new THREE.Vector4(0, 0, 1, 0) },
    uCam: { value: new THREE.Vector2() },
  }
}

export function backdropSphere(u) {
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vDir = wp.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      ${BACKDROP}
      void main() {
        gl_FragColor = vec4(backdrop(normalize(vDir)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  })
  const m = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), mat)
  m.renderOrder = -10
  m.frustumCulled = false
  return m
}

// The camera's view direction as the backdrop's (azimuth, elevation).
const v = new THREE.Vector3()
export function syncCam(camera, u) {
  camera.updateMatrixWorld()
  camera.getWorldDirection(v)
  u.uCam.value.set(Math.atan2(v.x, -v.z), Math.asin(THREE.MathUtils.clamp(v.y, -1, 1)))
}

// ---------- shapes ----------
function finish(g) {
  g.deleteAttribute('uv')
  g.deleteAttribute('normal')
  g = mergeVertices(g, 1e-4)
  g.computeVertexNormals()
  return g
}

function extrudeUp(shape, h, bevel, segments = 6, curve = 12) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: h - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: segments, curveSegments: curve })
  g.rotateX(-Math.PI / 2)
  g.translate(0, bevel, 0)
  return g
}

// A rounded-rectangle slab standing on y = 0 (the house bottle's body).
export function slab(w, d, h, corner, bevel, segments = 6) {
  const hw = w / 2 - bevel
  const hd = d / 2 - bevel
  const c = Math.min(corner, hw, hd)
  const s = new THREE.Shape()
  s.moveTo(-hw + c, -hd)
  s.lineTo(hw - c, -hd)
  s.quadraticCurveTo(hw, -hd, hw, -hd + c)
  s.lineTo(hw, hd - c)
  s.quadraticCurveTo(hw, hd, hw - c, hd)
  s.lineTo(-hw + c, hd)
  s.quadraticCurveTo(-hw, hd, -hw, hd - c)
  s.lineTo(-hw, -hd + c)
  s.quadraticCurveTo(-hw, -hd, -hw + c, -hd)
  return finish(extrudeUp(s, h, bevel, segments))
}

// A slab with straight chamfered corners (an elongated octagon in plan): heavy, architectural, cut rather than moulded.
export function prism(w, d, h, chamfer, bevel, segments = 4) {
  const hw = w / 2 - bevel
  const hd = d / 2 - bevel
  const c = Math.min(chamfer, hw * 0.9, hd * 0.9)
  const s = new THREE.Shape()
  s.moveTo(-hw + c, -hd)
  s.lineTo(hw - c, -hd)
  s.lineTo(hw, -hd + c)
  s.lineTo(hw, hd - c)
  s.lineTo(hw - c, hd)
  s.lineTo(-hw + c, hd)
  s.lineTo(-hw, hd - c)
  s.lineTo(-hw, -hd + c)
  s.closePath()
  return finish(extrudeUp(s, h, bevel, segments, 1))
}

// A turned profile [[radius, y], ...] with `flutes` vertical grooves pressed into it (depth as a fraction of the
// radius), fading out where the profile turns in at the shoulder and the heel.
export function fluted(profile, { flutes = 0, depth = 0.03, segments = 192, flatFrom = 0, flatTo = 1e9 } = {}) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments)
  if (flutes) {
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const y = p.getY(i)
      const z = p.getZ(i)
      const fade = THREE.MathUtils.smoothstep(y, flatFrom, flatFrom + 0.08) * (1 - THREE.MathUtils.smoothstep(y, flatTo - 0.08, flatTo))
      // A rounded groove: |cos| gives a scalloped section, as a pressed glass flute has.
      const a = Math.atan2(z, x)
      const k = 1 - depth * fade * (1 - Math.abs(Math.cos(a * flutes * 0.5)))
      p.setXYZ(i, x * k, y, z * k)
    }
  }
  return finish(g)
}

export const turned = (profile, segments = 128) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments)

// Twist a geometry about the y axis by `turns` radians per unit height (from y0).
export function twist(g, perUnit, y0 = 0) {
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const a = (y - y0) * perUnit
    const c = Math.cos(a)
    const s = Math.sin(a)
    p.setXYZ(i, x * c - z * s, y, x * s + z * c)
  }
  g.computeVertexNormals()
  return g
}

// ---------- materials ----------
// Thick glass after the house bottle: thicker toward the silhouette, faint smudges in the roughness.
export function glass({ color = '#ffffff', attenuation = '#eef3ee', distance = 3.2, thickness = 0.6, roughness = 0.02, dispersion = 0.28, ior = 1.5, env = 1.15, key = 'kit-glass', flat = false, base = 0, baseGlow = '#f0c27a', baseAmount = 0 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0,
    roughness,
    transmission: 1,
    thickness,
    ior,
    dispersion,
    attenuationColor: new THREE.Color(attenuation),
    attenuationDistance: distance,
    specularIntensity: 1,
    envMapIntensity: env,
    flatShading: flat,
  })
  const glowU = { value: new THREE.Color(baseGlow).multiplyScalar(baseAmount) }
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uBaseGlow = glowU
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vObjPos;\nuniform vec3 uBaseGlow;\n${NOISE}`)
      // A thick base glows faintly with light the liquid reflects down into it (as the house bottle's does).
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uBaseGlow * (1.0 - smoothstep(${(base - 0.06).toFixed(3)}, ${(base + 0.02).toFixed(3)}, vObjPos.y));`)
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float smudge = smoothstep(0.35, 0.8, snoise(vObjPos * 3.5) * 0.6 + snoise(vObjPos * 11.0) * 0.4);
        roughnessFactor = clamp(roughnessFactor + smudge * 0.06, 0.0, 1.0);`,
      )
      .replace(
        '#include <transmission_fragment>',
        THREE.ShaderChunk.transmission_fragment.replace(
          'vec3 n = inverseTransformDirection( normal, viewMatrix );',
          `vec3 n = inverseTransformDirection( normal, viewMatrix );
          material.thickness *= 1.0 + 4.0 * pow( 1.0 - abs( dot( n, v ) ), 2.0 );`,
        ),
      )
  }
  m.customProgramCacheKey = () => key + (flat ? '-flat' : '') + base
  m.userData.baseGlow = glowU
  return m
}

export const metal = {
  antiqueGold: (roughness = 0.2) => new THREE.MeshPhysicalMaterial({ color: '#c9a66b', metalness: 1, roughness, anisotropy: 0.4, clearcoat: 0.2, clearcoatRoughness: 0.18 }),
  champagne: (roughness = 0.16) => new THREE.MeshPhysicalMaterial({ color: '#e2c7a0', metalness: 1, roughness, anisotropy: 0.3, clearcoat: 0.3, clearcoatRoughness: 0.12 }),
  // Brushed gunmetal: dark, cool, a long anisotropic highlight along the brushing.
  // Anisotropy needs UVs for its tangent frame: pass aniso = false on geometry without them (or it shades NaN).
  gunmetal: (roughness = 0.3, aniso = true) => new THREE.MeshPhysicalMaterial({ color: '#605c58', metalness: 1, roughness, ...(aniso ? { anisotropy: 0.75, anisotropyRotation: Math.PI / 2 } : {}) }),
}

export function lacquer(color = '#0b0908', { roughness = 0.14, clearcoat = 1, clearcoatRoughness = 0.03 } = {}) {
  return new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0, clearcoat, clearcoatRoughness })
}

// The opaque liquid (after bottle.js): the view ray refracts in, crosses the liquid (absorbing toward its tint with
// path length) and lands on the backdrop beyond. `shape` 0 is a box (half extents uHalf), 1 an upright cylinder
// (radius uHalf.x, half height uHalf.y), both centred at uCentre in the mesh's own space.
export function liquid(back, { shape = 0, half, centre, tint = '#f2cf8e', absorb = 1.15, glow = 0.1, top, hi = '#fff4de', ior = 0.75, edgeDark = 0.35, edgeFrom = 0.55 } = {}) {
  const t = new THREE.Color(tint)
  return new THREE.ShaderMaterial({
    uniforms: {
      ...back,
      uShape: { value: shape },
      uHalf: { value: half.clone() },
      uCentre: { value: centre.clone() },
      uAbsorb: { value: new THREE.Vector3(1 - t.r, 1 - t.g, 1 - t.b).multiplyScalar(absorb) },
      uTint: { value: t },
      uGlow: { value: glow },
      uTop: { value: top },
      uHi: { value: new THREE.Color(hi) },
      uIor: { value: ior },
      uEdgeDark: { value: edgeDark },
      uEdgeFrom: { value: edgeFrom },
      uInvModel: { value: new THREE.Matrix4() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vObj;
      void main() { vObj = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform mat4 modelMatrix;
      uniform mat4 uInvModel;
      uniform int uShape;
      uniform vec3 uHalf, uCentre, uAbsorb, uTint, uHi;
      uniform float uGlow, uTop, uIor, uEdgeDark, uEdgeFrom;
      varying vec3 vObj;
      ${BACKDROP}
      float exitBox(vec3 p, vec3 r) {
        vec3 lo = uCentre - uHalf;
        vec3 hi = uCentre + uHalf;
        vec3 tf = max((lo - p) / r, (hi - p) / r);
        return max(0.0, min(min(tf.x, tf.y), tf.z));
      }
      float exitCyl(vec3 p, vec3 r) {
        vec2 q = p.xz - uCentre.xz;
        float a = max(dot(r.xz, r.xz), 1e-6);
        float b = dot(q, r.xz);
        float c = dot(q, q) - uHalf.x * uHalf.x;
        float side = (-b + sqrt(max(b * b - a * c, 0.0))) / a;
        float lo = uCentre.y - uHalf.y;
        float hi = uCentre.y + uHalf.y;
        float cap = r.y > 0.0 ? (hi - p.y) / r.y : (lo - p.y) / min(r.y, -1e-6);
        return max(0.0, min(side, cap));
      }
      void main() {
        vec3 eye = (uInvModel * vec4(cameraPosition, 1.0)).xyz;
        vec3 rd = normalize(vObj - eye);
        vec3 n = normalize(cross(dFdx(vObj), dFdy(vObj)));
        if (dot(n, rd) > 0.0) n = -n;
        vec3 rr = refract(rd, n, uIor);
        if (dot(rr, rr) < 1e-4) rr = rd;
        float len = uShape == 0 ? exitBox(vObj, rr) : exitCyl(vObj, rr);
        vec3 trans = exp(-uAbsorb * len);
        vec3 dw = normalize((modelMatrix * vec4(normalize(mix(rd, rr, 0.45)), 0.0)).xyz);
        vec3 beyond = backdrop(dw);
        vec3 col = beyond * trans + uTint * uGlow * (0.75 + 0.55 * (1.0 - trans.b));
        // Toward the walls the ray grazes the glass and sees the dark room refracted: the liquid darkens there, and
        // light gathers in a faint caustic band just above the base.
        vec3 q = (vObj - uCentre) / uHalf;
        float edge = uShape == 0 ? max(abs(q.x), abs(q.z)) : length(q.xz);
        col *= mix(1.0, uEdgeDark, smoothstep(uEdgeFrom, 1.0, edge));
        col *= mix(0.82, 1.08, smoothstep(-1.0, 0.6, q.y));
        col += uTint * uGlow * 0.6 * exp(-pow((q.y + 0.86) * 9.0, 2.0)) * (1.0 - smoothstep(0.6, 1.0, edge));
        // The meniscus: a bright line where the surface climbs the glass, a sheen across the top.
        float band = smoothstep(uTop - 0.012, uTop - 0.002, vObj.y) * (1.0 - step(0.7, n.y));
        col += uHi * band * 0.7;
        if (n.y > 0.7) col = mix(col, uHi * 0.5, 0.05 + 0.2 * pow(1.0 - abs(rd.y), 5.0));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

export function updateLiquids(root) {
  root.traverse((o) => {
    if (o.material?.uniforms?.uInvModel) {
      o.updateWorldMatrix(true, false)
      o.material.uniforms.uInvModel.value.copy(o.matrixWorld).invert()
    }
  })
}

// A glossy surface that shows a planar reflection (createMirror from stage.js), blurred by its roughness through
// the reflection's mip chain, over its own base colour: black lacquer, wet stone, polished basalt.
export function mirrorSurface(mirror, { color = '#0a0908', roughness = 0.3, strength = 0.6, blur = 2.5, map = null, normalMap = null, roughnessMap = null, repeat = 1, fade = null, lit = true } = {}) {
  // The studio's softboxes would spread across a glossy floor as pale wedges: the planar reflection carries it instead.
  const m = new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0, map, normalMap, roughnessMap, clearcoat: 0.6, clearcoatRoughness: roughness * 0.6, envMapIntensity: 0.12 })
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, mirror.uniforms, { uStrength: { value: strength }, uBlur: { value: blur } })
    // With distance from the subject the surface becomes what the backdrop shows at its horizon, so floor and
    // backdrop meet with no line (as the homepage's stage floor does).
    if (fade) Object.assign(shader.uniforms, fade.back, { uFadeCentre: { value: fade.centre }, uFadeReach: { value: new THREE.Vector2(...fade.reach) } })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vMirrorUv;\nuniform mat4 uMirrorMatrix;')
      .replace('#include <common>', '#include <common>\nvarying vec3 vFadeWorld;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMirrorUv = uMirrorMatrix * (modelMatrix * vec4(transformed, 1.0));\nvFadeWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vMirrorUv;\nvarying vec3 vFadeWorld;\nuniform sampler2D uMirror;\nuniform float uMirrorOn, uStrength, uBlur;\n${fade ? 'uniform vec3 uFadeCentre;\nuniform vec2 uFadeReach;\n' + BACKDROP : ''}`)
      .replace(
        '#include <opaque_fragment>',
        `if (uMirrorOn > 0.5) {
          vec2 muv = vMirrorUv.xy / vMirrorUv.w + normal.xz * 0.012;
          float fres = 0.25 + 0.75 * pow(1.0 - clamp(dot(normalize(vViewPosition), -normal), 0.0, 1.0), 3.0);
          vec3 refl = textureLod(uMirror, muv, uBlur).rgb;
          outgoingLight += refl * uStrength * fres;
        }
        ${fade ? `{
          vec3 fd = normalize(vFadeWorld - cameraPosition);
          float fk = smoothstep(uFadeReach.x, uFadeReach.y, length(vFadeWorld.xz - uFadeCentre.xz));
          outgoingLight = mix(outgoingLight, backdrop(fd), fk);
        }` : ''}
        #include <opaque_fragment>`,
      )
  }
  m.customProgramCacheKey = () => `mirror-surface-${blur}-${fade ? 'fade' : ''}`
  // An unlit black mirror: only the planar reflection and the fade show (no lamp highlight raking across it).
  if (!lit) Object.assign(m, { color: new THREE.Color('#000000'), specularIntensity: 0, clearcoat: 0, envMapIntensity: 0 })
  if (map) map.repeat.setScalar(repeat)
  return m
}

// A soft-edged slit of light for a spot's gobo (a blade of light raking across a wall).
export function slitGobo({ width = 0.18, angle = -0.5, soft = 0.12, size = 512 } = {}) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  g.fillStyle = '#000'
  g.fillRect(0, 0, size, size)
  g.translate(size / 2, size / 2)
  g.rotate(angle)
  const grad = g.createLinearGradient(-size * (width / 2 + soft), 0, size * (width / 2 + soft), 0)
  grad.addColorStop(0, 'rgba(255,255,255,0)')
  grad.addColorStop(soft / (width + soft * 2), 'rgba(255,255,255,1)')
  grad.addColorStop(1 - soft / (width + soft * 2), 'rgba(255,255,255,1)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(-size, -size, size * 2, size * 2)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function shadowsOn(root, cast = true, receive = true) {
  root.traverse((o) => {
    if (!o.isMesh) return
    const trans = o.material?.transparent
    o.castShadow = cast && !trans
    o.receiveShadow = receive
  })
  return root
}

// Place `camera` so a subject of `height` centred at `center` fills `fill` of the view height at normalised screen
// position (nx, ny), seen from azimuth/elevation (az, el) (as homeWorld.js frames its worlds).
export function frameCam(camera, center, height, fill, nx, ny, az, el) {
  const half = THREE.MathUtils.degToRad(camera.fov) / 2
  const dist = height / (fill * 2 * Math.tan(half))
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
  camera.position.copy(center).addScaledVector(dir, dist)
  const forward = dir.clone().negate()
  const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize()
  const up = new THREE.Vector3().crossVectors(right, forward)
  const hh = dist * Math.tan(half)
  const hw = hh * camera.aspect
  const target = center.clone().addScaledVector(right, -nx * hw).addScaledVector(up, -ny * hh)
  camera.position.addScaledVector(right, -nx * hw).addScaledVector(up, -ny * hh)
  camera.lookAt(target)
  return dist
}

// Where a world point lies on the backdrop (the BACKDROP mapping), so a pool of light can sit directly behind a bottle
// and its liquid glows as if backlit.
const tp = new THREE.Vector3()
export function behind(camera, point, u, out = new THREE.Vector2()) {
  camera.updateMatrixWorld()
  tp.copy(point).sub(camera.position).normalize()
  const az = Math.atan2(tp.x, -tp.z)
  const el = Math.asin(THREE.MathUtils.clamp(tp.y, -1, 1))
  return out.set((az - u.uCam.value.x) / 0.36, (el - u.uCam.value.y) / 0.36)
}

// A wall of timber battens: upright slats with shadow gaps, each its own strip of the walnut veneer.
export function battens(width, height, { slat = 0.11, gap = 0.022, depth = 0.05, material }) {
  const g = new THREE.Group()
  const n = Math.ceil(width / (slat + gap))
  const geo = new THREE.BoxGeometry(slat, height, depth)
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(geo, material)
    m.position.x = -width / 2 + i * (slat + gap) + slat / 2
    g.add(m)
  }
  const backing = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ color: '#050403', roughness: 1 }))
  backing.position.z = -depth / 2 - 0.002
  g.add(backing)
  return g
}
