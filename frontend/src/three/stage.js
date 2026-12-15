import * as THREE from 'three'
import { FAMILIES, STUDIO_ATM } from '../families.js'
import { paintedTexture, tileNoise } from './assets.js'
import { ATMOSPHERES, NOISE } from './glsl.js'

// The stage every homepage world stands on: one backdrop of light (the six atmospheres plus the studio,
// mixed by weight) and one floor that fades into it, so there is never a horizon line. The weights move
// with the scroll; the six worlds share this ground line from the bottle to gourmand.

const PALETTES = [...FAMILIES.map((f) => f.atm), STUDIO_ATM]

export function atmosphereUniforms() {
  const col = (key) => PALETTES.map((p) => new THREE.Color(p[key]))
  return {
    uW: { value: [0, 0, 0, 0, 0, 0, 1] },
    uDeep: { value: col('deep') },
    uMid: { value: col('mid') },
    uLight: { value: col('light') },
    uTime: { value: 0 },
    uCam: { value: new THREE.Vector2() },
    uPoolAt: { value: new THREE.Vector3(0.3, 0.0, 0.9) },
    uFog: { value: new THREE.Color(STUDIO_ATM.deep) },
    uStrips: { value: 0 },
    uStripPhase: { value: 0 },
    // How brightly the backdrop's light shows behind a homepage world (the catalogue keeps its own ceiling).
    uGain: { value: 1 },
    // Where the subject sits on the backdrop: a world's backlight glows directly behind it.
    uGlowAt: { value: new THREE.Vector2(0.12, -0.05) },
    // In a medium (under water) distance fades to the fog's colour: how dense, and how much of the backdrop it veils.
    uMedium: { value: 0 },
    uBackFog: { value: 0 },
  }
}

// Weights for a continuous family position f in [-1, 5]: -1 is the studio, 0..5 the families in order.
export function weightsFor(f, out) {
  out.fill(0)
  if (f <= -1) {
    out[6] = 1
    return out
  }
  if (f < 0) {
    out[6] = -f
    out[0] = 1 + f
    return out
  }
  const i = Math.min(5, Math.floor(f))
  const t = f - i
  out[i] = 1 - t
  if (i < 5) out[i + 1] = t
  else out[5] = 1
  return out
}

// The colour of a family position, mixed the same way (used for fog and lights).
export function paletteMix(f, key, target) {
  const w = weightsFor(f, new Array(7).fill(0))
  target.setRGB(0, 0, 0)
  const c = new THREE.Color()
  w.forEach((v, i) => v > 0 && target.add(c.set(PALETTES[i][key]).multiplyScalar(v)))
  return target
}

export function createBackdrop(u) {
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = wp.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uStrips, uStripPhase, uGain, uBackFog;
      uniform vec2 uCam;
      uniform vec3 uFog;
      varying vec3 vDir;
      ${NOISE}
      ${ATMOSPHERES}
      void main() {
        vec3 d = normalize(vDir);
        float az = atan(d.x, -d.z);
        float el = asin(clamp(d.y, -1.0, 1.0));
        // Mostly fixed to the view (a photographer's backdrop), with a little parallax as the camera turns.
        vec2 p = vec2(az - uCam.x * 0.85, el - uCam.y * 0.85) / 0.36;
        vec3 col = mix(atmosphere(p, uTime) * uGain, uFog, uBackFog);
        // The bottle's third beat: six soft lights, one per family, crossing behind it.
        if (uStrips > 0.001) {
          for (int i = 0; i < 6; i++) {
            float x = (float(i) - 2.5) * 0.62 + (0.5 - uStripPhase) * 4.2;
            float dx = (p.x - x) * 8.0;
            float bar = exp(-dx * dx) * smoothstep(1.3, 0.1, abs(p.y - 0.15));
            col += uLight[i] * bar * uStrips * 0.55;
          }
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), mat)
  mesh.renderOrder = -10
  mesh.frustumCulled = false
  return mesh
}

let stoneRough = null
function stoneRoughness() {
  stoneRough ??= paintedTexture(256, (x, y) => {
    const n = tileNoise(x, y, 6, 1) * 0.55 + tileNoise(x, y, 24, 2) * 0.3 + tileNoise(x, y, 96, 3) * 0.15
    return 0.9 + (n - 0.5) * 0.12
  }, { repeat: 8 })
  stoneRough.userData.shared = true
  return stoneRough
}

// Dark honed stone: its own dim reflection of the studio. With distance from the subject its colour becomes
// exactly what the backdrop shows at that point on screen (the same atmosphere function, evaluated at the
// horizon row), so stone and light meet with no horizon line, in every family.
// The same ground carries every world: it takes in river pebbles (Aquatic), walnut veneer (Woody) and moving
// caustic light by weight, so one continuous surface runs from the bottle to Gourmand.
export function createFloor(u, { color = '#0b0907', reach = [1.6, 6.0], mirror = null } = {}) {
  const shared = {
    uReach: { value: new THREE.Vector2(...reach) },
    uCenter: { value: new THREE.Vector3() },
    uTint: { value: new THREE.Color(1, 1, 1) },
    uPebble: { value: 0 },
    uWood: { value: 0 },
    uCaustic: { value: 0 },
    uCausticColor: { value: new THREE.Color('#bfe3f0') },
    uPebbleScale: { value: 0.6 },
    uPebbleCol: { value: null },
    uPebbleNor: { value: null },
    uWoodCol: { value: null },
    uWoodNor: { value: null },
    // Wetness (0 dry .. 1 a film of water): darker, glossier, and with the mirror on, reflecting the subject.
    uWet: { value: 0 },
    // A drop landing: x, z, seconds since it landed, strength. Rings spread across the wet surface.
    uRing: { value: new THREE.Vector4(0, 0, 9, 0) },
    // Standing water (1: the whole ground is a still, dark pool with a faint living swell; uSwell 0 for polished stone).
    uPool: { value: 0 },
    uSwell: { value: 1 },
    // Fine dust settled on the ground (cocoa): its colour and amount.
    uDust: { value: 0 },
    uDustColor: { value: new THREE.Color('#4a2a1a') },
    ...(mirror?.uniforms ?? { uMirror: { value: null }, uMirrorMatrix: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 } }),
  }
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0, roughnessMap: stoneRoughness(), envMapIntensity: 0.05, fog: false })
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u, shared)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;\nvarying vec4 vMirrorUv;\nuniform mat4 uMirrorMatrix;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvMirrorUv = uMirrorMatrix * vec4(vWorldPos, 1.0);')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldPos;
        varying vec4 vMirrorUv;
        uniform vec2 uReach;
        uniform vec3 uCenter;
        uniform vec3 uTint;
        uniform float uTime, uGain, uMedium, uBackFog;
        uniform vec3 uFog;
        uniform vec2 uCam;
        uniform float uPebble, uWood, uCaustic, uWet, uMirrorOn, uDust, uPool, uSwell, uPebbleScale;
        uniform vec3 uCausticColor, uDustColor;
        uniform vec4 uRing;
        uniform sampler2D uPebbleCol, uPebbleNor, uWoodCol, uWoodNor, uMirror;
        ${NOISE}
        ${ATMOSPHERES}
        // Where the film of water lies: pooled in the hollows, thinner on the high spots (all of it, for a pool).
        float wetAt(vec2 p) { return max(uPool, uWet * smoothstep(-0.7, 0.6, snoise(vec3(p * 0.7, 3.0)) + 0.08 * snoise(vec3(p * 3.0, 5.0)))); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb *= uTint;
        vec2 fuv = vWorldPos.xz;
        if (uPebble > 0.001) diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uPebbleCol, fuv * uPebbleScale).rgb * 0.5, uPebble);
        if (uWood > 0.001) diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uWoodCol, fuv * vec2(0.32, 0.85)).rgb * 0.55, uWood);
        float wet = wetAt(fuv);
        diffuseColor.rgb *= 1.0 - 0.45 * wet;
        if (uDust > 0.001) {
          float dn = snoise(vec3(fuv * 3.0, 1.0)) * 0.45 + snoise(vec3(fuv * 14.0, 2.0)) * 0.3 + snoise(vec3(fuv * 70.0, 4.0)) * 0.35;
          float dust = uDust * smoothstep(0.0, 0.7, dn) * (1.0 - smoothstep(0.6, 1.8, length(fuv - uCenter.xz)));
          diffuseColor.rgb = mix(diffuseColor.rgb, uDustColor, dust);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.55, uPebble);
        roughnessFactor = mix(roughnessFactor, 0.42, uWood);
        roughnessFactor = mix(roughnessFactor, 0.06, wet);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (uPebble + uWood > 0.001) {
          vec3 tp = texture2D(uPebbleNor, fuv * uPebbleScale).xyz * 2.0 - 1.0;
          vec3 tw = texture2D(uWoodNor, fuv * vec2(0.32, 0.85)).xyz * 2.0 - 1.0;
          vec3 t = normalize(mix(vec3(0.0, 0.0, 1.0), tp, uPebble) + mix(vec3(0.0), tw - vec3(0.0, 0.0, 1.0), uWood));
          vec3 nw = normalize(vec3(t.x, t.z, t.y));
          normal = normalize(mix(normal, normalize((viewMatrix * vec4(nw, 0.0)).xyz), clamp(uPebble + uWood, 0.0, 1.0)));
        }
        // Water standing on the surface is flat: it smooths the stone's relief away, then rings from a drop ruffle it.
        normal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), wet * 0.85));
        vec2 ringSlope = vec2(0.0);
        if (uPool > 0.001) {
          // A pool is never perfectly still: a slow swell too faint to see except in what it reflects.
          vec2 sp = fuv * 1.6;
          ringSlope += vec2(snoise(vec3(sp, uTime * 0.07)), snoise(vec3(sp + 9.1, uTime * 0.07))) * 0.05 * uPool * uSwell;
          ringSlope += vec2(snoise(vec3(sp * 4.0, uTime * 0.11)), snoise(vec3(sp * 4.0 + 3.7, uTime * 0.11))) * 0.012 * uPool * uSwell;
          normal = normalize(normal + (viewMatrix * vec4(ringSlope.x, 0.0, ringSlope.y, 0.0)).xyz * 0.35);
        }
        if (uRing.w > 0.001) {
          vec2 dp = vWorldPos.xz - uRing.xy;
          float rr = length(dp) + 1e-4;
          float dr = rr - uRing.z * 0.28;
          vec2 rs = (dp / rr) * sin(dr * 90.0) * exp(-dr * dr * 900.0) * exp(-uRing.z * 1.6) * uRing.w * wet;
          ringSlope += rs;
          normal = normalize(normal + (viewMatrix * vec4(rs.x, 0.0, rs.y, 0.0)).xyz * 0.6);
        }`,
      )
      // A pool or polished stone is a mirror: what it shows is the planar reflection, not the lamps' own glare.
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= 1.0 - max(uPool, 0.9 * wet * uMirrorOn);')
      .replace(
        '#include <opaque_fragment>',
        `if (uCaustic > 0.001) outgoingLight += uCausticColor * caustics(vWorldPos.xz * 2.4, uTime) * uCaustic * 0.06;
        // The wet film mirrors what stands on it (the planar reflection, blurred where the film is thin).
        if (uMirrorOn > 0.001 && wet > 0.001) {
          vec3 vd = normalize(cameraPosition - vWorldPos);
          float fres = 0.02 + 0.98 * pow(1.0 - clamp(vd.y, 0.0, 1.0), 5.0);
          vec4 muv = vMirrorUv;
          muv.xy += ringSlope * 0.02 * muv.w;
          vec3 refl = textureProj(uMirror, muv, 0.9 + (1.0 - wet) * 3.0).rgb;
          outgoingLight = mix(outgoingLight, refl, clamp(fres * wet * uMirrorOn * 1.35, 0.0, 0.9));
        }
        float reach = smoothstep(uReach.x, uReach.y, length((vWorldPos.xz - uCenter.xz) * vec2(0.8, 1.0)));
        if (reach > 0.001) {
          vec3 dv = normalize(vWorldPos - cameraPosition);
          float az = atan(dv.x, -dv.z);
          vec2 bp = vec2(az - uCam.x * 0.85, asin(clamp(dv.y, -1.0, 1.0)) - uCam.y * 0.85) / 0.36;
          outgoingLight = mix(outgoingLight, mix(atmosphere(bp, uTime) * uGain, uFog, uBackFog), reach);
        }
        if (uMedium > 0.0) outgoingLight = mix(uFog, outgoingLight, exp(-pow(uMedium * length(vWorldPos - cameraPosition), 2.0)));
        #include <opaque_fragment>`,
      )
  }
  mat.customProgramCacheKey = () => 'stage-floor'
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.receiveShadow = true
  return { mesh, uniforms: shared }
}

// A planar reflection (three's Reflector maths, with its oblique near plane so nothing below the surface is
// drawn), rendered at reduced resolution with mipmaps so a thin film can sample it blurred. One mirror serves
// whichever world is on screen; the floor and any still water read it through `uniforms`.
export function createMirror(scale = 0.5) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })
  const cam = new THREE.PerspectiveCamera()
  const matrix = new THREE.Matrix4()
  const normal = new THREE.Vector3(0, 1, 0)
  const point = new THREE.Vector3()
  const eye = new THREE.Vector3()
  const look = new THREE.Vector3()
  const rot = new THREE.Matrix4()
  const plane = new THREE.Plane()
  const clip = new THREE.Vector4()
  const q = new THREE.Vector4()
  const uniforms = { uMirror: { value: target.texture }, uMirrorMatrix: { value: matrix }, uMirrorOn: { value: 0 } }
  return {
    uniforms,
    setSize(w, h, dpr) {
      target.setSize(Math.max(4, Math.round(w * dpr * scale)), Math.max(4, Math.round(h * dpr * scale)))
    },
    // Draw `scene` as seen in a horizontal mirror at height y, with `hide` (the floor, the water) left out.
    render(renderer, scene, camera, y, hide = []) {
      point.set(0, y, 0)
      eye.setFromMatrixPosition(camera.matrixWorld)
      if (eye.y <= y) return
      rot.extractRotation(camera.matrixWorld)
      cam.position.set(eye.x, 2 * y - eye.y, eye.z)
      look.set(0, 0, -1).applyMatrix4(rot).add(eye)
      look.y = 2 * y - look.y
      cam.up.set(0, 1, 0).applyMatrix4(rot)
      cam.up.y = -cam.up.y
      cam.lookAt(look)
      cam.far = camera.far
      cam.updateMatrixWorld()
      cam.projectionMatrix.copy(camera.projectionMatrix)
      matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse)
      plane.setFromNormalAndCoplanarPoint(normal, point).applyMatrix4(cam.matrixWorldInverse)
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
      const p = cam.projectionMatrix.elements
      q.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14])
      clip.multiplyScalar(2 / clip.dot(q))
      p[2] = clip.x
      p[6] = clip.y
      p[10] = clip.z + 1 - 0.003
      p[14] = clip.w
      const was = hide.map((o) => o.visible)
      hide.forEach((o) => (o.visible = false))
      const prevTarget = renderer.getRenderTarget()
      const prevShadow = renderer.shadowMap.autoUpdate
      renderer.shadowMap.autoUpdate = false
      renderer.setRenderTarget(target)
      renderer.state.buffers.depth.setMask(true)
      renderer.clear()
      renderer.render(scene, cam)
      renderer.setRenderTarget(prevTarget)
      renderer.shadowMap.autoUpdate = prevShadow
      hide.forEach((o, i) => (o.visible = was[i]))
    },
    dispose() {
      target.dispose()
    },
  }
}

// A studio built of softboxes and prefiltered for image-based lighting, so each world's glossy surfaces reflect
// its own lighting rather than one shared studio: a long strip along chocolate, a warm window behind the amber,
// the bright surface above the river. `panels`: [{ at: [x, y, z] direction, w, h, color, intensity, soft }].
export function softboxEnv(renderer, { sky = '#050403', horizon = '#0b0806', ground = '#020101', panels = [] } = {}) {
  const scene = new THREE.Scene()
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(20, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { uSky: { value: new THREE.Color(sky) }, uHorizon: { value: new THREE.Color(horizon) }, uGround: { value: new THREE.Color(ground) } },
      vertexShader: 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uSky, uHorizon, uGround; varying vec3 vDir;
        void main() { float y = normalize(vDir).y; vec3 c = y > 0.0 ? mix(uHorizon, uSky, smoothstep(0.0, 0.7, y)) : mix(uHorizon, uGround, smoothstep(0.0, 0.4, -y)); gl_FragColor = vec4(c, 1.0); }`,
    }),
  )
  scene.add(dome)
  for (const p of panels) {
    const color = new THREE.Color(p.color ?? '#ffffff').multiplyScalar(p.intensity ?? 1)
    // A softbox: bright and even in the middle, falling off at its edges like a diffusion sheet.
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(p.w ?? 2, p.h ?? 2),
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { uColor: { value: color }, uSoft: { value: p.soft ?? 0.25 } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform vec3 uColor; uniform float uSoft; varying vec2 vUv;
          void main() { vec2 e = min(vUv, 1.0 - vUv); float k = smoothstep(0.0, uSoft * 0.5 + 1e-3, min(e.x, e.y)); gl_FragColor = vec4(uColor * k, 1.0); }`,
      }),
    )
    m.position.fromArray(p.at).setLength(p.dist ?? 8)
    m.lookAt(0, 0, 0)
    if (p.roll) m.rotateZ(p.roll)
    scene.add(m)
  }
  const pmrem = new THREE.PMREMGenerator(renderer)
  const rt = pmrem.fromScene(scene, 0.0)
  pmrem.dispose()
  scene.traverse((o) => {
    o.geometry?.dispose()
    o.material?.dispose()
  })
  return rt.texture
}

// A soft contact shadow where an object meets the ground (ambient occlusion the shadow map misses).
let blob = null
export function contactShadow(w, d, opacity = 0.6) {
  if (!blob) {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, 'rgba(0,0,0,1)')
    grad.addColorStop(0.5, 'rgba(0,0,0,0.5)')
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
    blob = new THREE.CanvasTexture(c)
    blob.userData.shared = true
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: blob, transparent: true, opacity, depthWrite: false, color: 0x000000 }),
  )
  m.rotation.x = -Math.PI / 2
  m.position.y = 0.003
  m.renderOrder = 1
  return m
}

// The key light: a soft spot aimed at the subject, as a product photographer lights it, so the ground is
// lit in a pool that falls off naturally. decay 0 keeps intensity a plain multiplier.
export function keySpot(color, intensity, position, target, { angle = 0.5, penumbra = 0.9, shadow = 2048 } = {}) {
  const light = new THREE.SpotLight(color, intensity, 0, angle, penumbra, 0)
  light.position.copy(position)
  light.target.position.copy(target)
  light.castShadow = true
  light.shadow.mapSize.set(shadow, shadow)
  light.shadow.bias = -0.0003
  light.shadow.normalBias = 0.02
  light.shadow.radius = 5
  light.shadow.camera.near = 0.5
  light.shadow.camera.far = 30
  return light
}

// The camera's own view direction as backdrop azimuth/elevation (what uCam expects).
const view = new THREE.Vector3()
export function viewAngles(camera, out) {
  camera.getWorldDirection(view)
  return out.set(Math.atan2(view.x, -view.z), Math.asin(THREE.MathUtils.clamp(view.y, -1, 1)))
}

// Where a world point sits on the backdrop (the same mapping as the backdrop shader).
const toPoint = new THREE.Vector3()
export function backdropPoint(camera, point, cam, out) {
  toPoint.subVectors(point, camera.position).normalize()
  const az = Math.atan2(toPoint.x, -toPoint.z)
  const el = Math.asin(THREE.MathUtils.clamp(toPoint.y, -1, 1))
  return out.set((az - cam.x * 0.85) / 0.36, (el - cam.y * 0.85) / 0.36)
}

// A warm patch where light that has passed through liquid or resin lands on the ground.
let glowTex = null
export function causticGlow(w, d, color, opacity = 0.5) {
  if (!glowTex) {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.35, 'rgba(255,255,255,0.45)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
    glowTex = new THREE.CanvasTexture(c)
    glowTex.userData.shared = true
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
  )
  m.rotation.x = -Math.PI / 2
  m.position.y = 0.004
  m.renderOrder = 2
  return m
}
