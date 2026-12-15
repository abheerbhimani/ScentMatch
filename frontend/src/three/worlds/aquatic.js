import * as THREE from 'three'
import { rng } from '../assets.js'
import { NOISE } from '../glsl.js'
import { noise3 } from '../sdf.js'
import { softboxEnv } from '../stage.js'
import { shadows } from './common.js'

// Aquatic: under the surface of a clear river. River stones worn smooth on a bed of pebbles (Poly Haven's Large
// Pebbles, CC0), the sun's caustics moving across all of it, light falling in soft shafts, the surface above seen
// from beneath (bright inside Snell's window, a dark mirror of the river beyond it), and a thin thread of bubbles
// rising from between the stones. Modelled for ScentMatch. The caustics are a live texture projected by the
// sunlight itself, so they fall on every surface and are blocked by every stone.

const SURFACE = 1.25

// A river stone: a rounded, slightly boxy pebble shape, flattened, a little fatter at one end, its skin gently
// uneven. Shaded as mineral in its own space, so the pattern belongs to the stone.
function stoneGeometry({ size, flat, seed, boxy = 2.6 }) {
  const g = new THREE.SphereGeometry(1, 96, 64)
  const p = g.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    // A superellipsoid's radius in this direction: rounder or squarer shoulders.
    const s = Math.pow(Math.pow(Math.abs(v.x), boxy) + Math.pow(Math.abs(v.y), boxy) + Math.pow(Math.abs(v.z), boxy), -1 / boxy)
    const r = s * (1 + 0.075 * noise3(v.x * 1.1 + seed, v.y * 1.1, v.z * 1.1, seed) + 0.022 * noise3(v.x * 3.2, v.y * 3.2, v.z * 3.2, seed + 2) + 0.006 * noise3(v.x * 9, v.y * 9, v.z * 9, seed + 4))
    const taper = 1 + 0.12 * v.x
    p.setXYZ(i, v.x * r * size[0], v.y * r * size[1] * flat * taper, v.z * r * size[2] * taper)
  }
  g.computeVertexNormals()
  return g
}

function stoneMaterial({ a, b, vein = 0, veinDir = [0.3, 1, 0.2], seed = 1 }) {
  const u = { uStoneA: { value: new THREE.Color(a) }, uStoneB: { value: new THREE.Color(b) }, uVein: { value: vein }, uVeinDir: { value: new THREE.Vector3(...veinDir).normalize() }, uSeed: { value: seed } }
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.7, metalness: 0, clearcoat: 0.1, clearcoatRoughness: 0.5, specularIntensity: 0.35 })
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStone;\nvarying vec3 vStoneN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStone = position;\nvStoneN = normalize(mat3(modelMatrix) * objectNormal);')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vStone;\nuniform vec3 uStoneA, uStoneB, uVeinDir;\nuniform float uVein, uSeed;\n${NOISE}\nfloat stoneGrain, stoneFilm;\nvarying vec3 vStoneN;`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 sp = vStone * 7.0 + uSeed * 3.1;
        float fw = length(fwidth(sp));
        stoneGrain = (snoise(sp * 6.0) * 0.5 + 0.5) * (1.0 - smoothstep(0.4, 1.4, fw * 6.0));
        float mottle = snoise(sp * 0.45) * 0.5 + 0.5;
        float speck = smoothstep(0.62, 0.72, snoise(sp * 16.0) * 0.5 + 0.5) * (1.0 - smoothstep(0.5, 1.5, fw * 16.0));
        vec3 sc = mix(uStoneB, uStoneA, mottle * 0.75 + stoneGrain * 0.25);
        sc = mix(sc, sc * 1.6 + 0.02, speck * 0.3);
        // A quartz vein, faint and soft-edged, where the stone once cracked and healed.
        float vd = abs(dot(vStone, uVeinDir) + 0.03 * snoise(vStone * 6.0 + uSeed));
        float vein = (1.0 - smoothstep(0.004, 0.012, vd)) * uVein;
        sc = mix(sc, sc * 1.35 + 0.02, vein * 0.35);
        // Underwater every stone carries a thin film of algae on the faces that see the light, patchy and brownish green.
        float up = smoothstep(0.1, 0.85, normalize(vStoneN).y);
        float film = up * smoothstep(0.3, 0.8, snoise(sp * 0.55 + 4.0) * 0.5 + 0.5 + 0.1 * stoneGrain);
        sc = mix(sc, sc * vec3(0.82, 0.9, 0.62) + vec3(0.02, 0.025, 0.01), film * 0.45);
        stoneFilm = film;
        diffuseColor.rgb = sc;`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.66 + 0.16 * stoneGrain, 0.45, stoneFilm);')
  }
  m.customProgramCacheKey = () => 'river-stone-2'
  return m
}

// The surface seen from below: inside the cone of Snell's window the bright world above, rippled; outside it the
// surface is a mirror of the dark river. Faded into the water's own colour with distance.
function surfaceMaterial(fog) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSky: { value: new THREE.Color('#9fd6e2') },
      uDeep: { value: new THREE.Color('#0a2c35') },
      uSun: { value: new THREE.Color('#fff6dc') },
      uSunDir: { value: new THREE.Vector3(0.25, 1, 0.3).normalize() },
      uFog: fog.color,
      uFogDensity: fog.density,
    },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
      uniform float uTime, uFogDensity;
      uniform vec3 uSky, uDeep, uSun, uSunDir, uFog;
      varying vec3 vW;
      ${NOISE}
      void main() {
        vec3 I = normalize(vW - cameraPosition);
        vec2 q = vW.xz * 1.6;
        vec2 grad = vec2(snoise(vec3(q, uTime * 0.35)), snoise(vec3(q + 7.3, uTime * 0.35))) * 0.22
                  + vec2(snoise(vec3(q * 3.1, uTime * 0.6)), snoise(vec3(q * 3.1 + 2.9, uTime * 0.6))) * 0.08;
        vec3 N = normalize(vec3(-grad.x, -1.0, -grad.y));
        vec3 T = refract(I, N, 1.333);
        vec3 col;
        if (dot(T, T) < 1e-4) {
          // Beyond the window the surface mirrors the river below: dark, with the ripples' shimmer in it.
          col = uDeep * (1.0 + 0.6 * smoothstep(0.1, 0.5, grad.x + grad.y));
        } else {
          float cosT = clamp(dot(-I, -N), 0.0, 1.0);
          float F = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
          float glint = pow(max(0.0, dot(T, uSunDir)), 90.0);
          col = mix(uSky * (0.6 + 0.6 * T.y), uDeep, F) + uSun * glint * 2.5;
          // The edge of the window: a ring of colour where the sky meets the reflected dark.
          col = mix(col, uDeep * 1.4, smoothstep(0.45, 0.0, T.y) * 0.7);
        }
        float dist = length(vW - cameraPosition);
        col = mix(uFog, col, exp(-pow(uFogDensity * dist, 2.0)));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
    depthWrite: true,
    fog: false,
  })
}

// Light shafts: soft cones falling from the surface, brightest high up, flickering as the surface moves.
function shaftMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color('#bfeaf2') }, uStrength: { value: 0.22 } },
    vertexShader: 'varying vec3 vL; varying vec3 vW; varying vec3 vN; void main() { vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
      uniform float uTime, uStrength;
      uniform vec3 uColor;
      varying vec3 vL; varying vec3 vW; varying vec3 vN;
      ${NOISE}
      void main() {
        float facing = pow(abs(dot(normalize(vN), normalize(cameraPosition - vW))), 3.0);
        float along = clamp(0.5 - vL.y / 2.2, 0.0, 1.0);
        float ends = smoothstep(0.0, 0.25, along) * pow(1.0 - along, 1.4);
        float flick = 0.55 + 0.45 * snoise(vec3(vL.x * 3.0, vL.z * 3.0 + uTime * 0.25, uTime * 0.2));
        float a = facing * ends * flick * uStrength;
        gl_FragColor = vec4(uColor * a, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  })
}

// A bubble underwater is a silver rim (light turned back at its inner surface) round a nearly clear centre.
function bubbleMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color('#dff6fb') } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uColor; varying vec3 vN; varying vec3 vV;
      void main() { float c = abs(dot(normalize(vN), normalize(vV))); float rim = pow(1.0 - c, 2.5); float hi = pow(max(0.0, dot(normalize(vN), normalize(vec3(-0.3, 0.9, 0.4)))), 40.0);
      gl_FragColor = vec4(uColor * (rim * 0.9 + hi * 1.5 + 0.03), 1.0); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
}

export async function buildAquatic({ engine }) {
  const group = new THREE.Group()
  const renderer = engine.renderer

  // The caustic texture the sunlight projects, redrawn as the surface moves.
  const caustRT = new THREE.WebGLRenderTarget(512, 512, { type: THREE.UnsignedByteType, depthBuffer: false })
  const caustMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform float uTime; varying vec2 vUv; ${NOISE}
      void main() { vec2 p = (vUv - 0.5) * 18.0; float c = caustics(p, uTime * 0.9); float edge = smoothstep(0.5, 0.3, length(vUv - 0.5));
      gl_FragColor = vec4(vec3((0.1 + c * 1.9) * edge), 1.0); }`,
    depthTest: false,
    depthWrite: false,
  })
  const caustScene = new THREE.Scene()
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), caustMat)
  quad.frustumCulled = false
  caustScene.add(quad)
  const caustCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const drawCaustics = (t) => {
    caustMat.uniforms.uTime.value = t
    const prev = renderer.getRenderTarget()
    renderer.setRenderTarget(caustRT)
    renderer.render(caustScene, caustCam)
    renderer.setRenderTarget(prev)
  }
  drawCaustics(4)

  // The stones: one broad, flat stone; a rounder grey one with a quartz vein; smaller pebbles around them.
  const stones = []
  for (const spec of [
    { size: [0.42, 0.3, 0.32], flat: 0.55, seed: 3, at: [-0.15, 0.0, 0.02], ry: 0.5, mat: { a: '#6a7378', b: '#3a4246', vein: 1, veinDir: [0.35, 1, 0.15], seed: 3 } },
    { size: [0.27, 0.24, 0.24], flat: 0.7, seed: 7, at: [0.36, 0.0, -0.22], ry: 1.6, mat: { a: '#7a766c', b: '#4a463e', vein: 0, seed: 7 } },
    { size: [0.2, 0.16, 0.17], flat: 0.62, seed: 11, at: [0.22, 0.0, 0.34], ry: 2.4, mat: { a: '#56636a', b: '#2e383d', vein: 1, veinDir: [1, 0.4, 0.3], seed: 11 } },
    { size: [0.13, 0.1, 0.11], flat: 0.6, seed: 13, at: [-0.6, 0.0, 0.3], ry: 0.9, mat: { a: '#8a867c', b: '#5a564e', vein: 0, seed: 13 } },
    { size: [0.1, 0.08, 0.09], flat: 0.65, seed: 17, at: [0.46, 0.0, 0.46], ry: 0.2, mat: { a: '#68727a', b: '#3c444a', vein: 0, seed: 17 } },
    { size: [0.16, 0.12, 0.14], flat: 0.6, seed: 19, at: [-0.52, 0.0, -0.32], ry: 2.0, mat: { a: '#746e64', b: '#46413a', vein: 1, veinDir: [0.2, 1, 0.8], seed: 19 } },
  ]) {
    const geo = stoneGeometry(spec)
    const mesh = new THREE.Mesh(geo, stoneMaterial(spec.mat))
    geo.computeBoundingBox()
    // Settled into the bed: a little of each stone is below the pebbles.
    mesh.position.set(spec.at[0], -geo.boundingBox.min.y * 0.82, spec.at[2])
    mesh.rotation.y = spec.ry
    stones.push(mesh)
    group.add(mesh)
  }
  shadows(group)

  // The surface above, the shafts of light below it, and the bubbles.
  const fogRef = { color: { value: new THREE.Color('#0b2b35') }, density: { value: 0.17 } }
  // Wide enough that its far edge lies deep in the water's haze: no line where it ends can show at the horizon.
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(400, 400, 1, 1), surfaceMaterial(fogRef))
  surface.rotation.x = Math.PI / 2
  surface.position.y = SURFACE
  group.add(surface)
  const shafts = shaftMaterial()
  const rnd = rng(9)
  for (let i = 0; i < 7; i++) {
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.05 + rnd() * 0.05, 0.22 + rnd() * 0.3, 2.2, 32, 1, true), shafts)
    cone.position.set(-1.2 + i * 0.38 + rnd() * 0.2, SURFACE - 1.0, -0.7 - rnd() * 1.2)
    cone.rotation.set(-0.12, 0, -0.3 + rnd() * 0.12)
    group.add(cone)
  }
  const N = 16
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12), bubbleMaterial(), N)
  bubbles.frustumCulled = false
  const seeds = Array.from({ length: N }, () => ({ phase: rnd(), size: 0.004 + rnd() * rnd() * 0.011, wob: rnd() * 6, speed: 0.75 + rnd() * 0.5 }))
  const vent = new THREE.Vector3(0.12, 0.05, -0.04)
  group.add(bubbles)
  const m4 = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const sv = new THREE.Vector3()
  const pv = new THREE.Vector3()

  // Underwater, light comes from above and from everywhere: a bright, blue-green ceiling and a dark bed.
  const env = softboxEnv(renderer, {
    sky: '#2f7b8a',
    horizon: '#0c3640',
    ground: '#02090b',
    panels: [{ at: [0.2, 1, 0.3], w: 6, h: 6, color: '#cdf0f6', intensity: 1.6, soft: 0.8 }],
  })

  return {
    group,
    env,
    gobo: caustRT.texture,
    pose: {
      az: -0.32, el: 0.06, fill: 0.56, nx: -0.36, ny: -0.16, center: [0.0, 0.12, 0.02], height: 0.95, drift: 0.05, fov: 42,
      portrait: { az: -0.32, el: 0.14, fill: 0.4, nx: 0, ny: 0.32, center: [0.0, 0.14, 0.02], height: 0.9, drift: 0.04, fov: 46 },
    },
    // Arriving from the plunge, the camera sinks the last of the way; leaving, it rises toward the light.
    moves: { entry: { el: 0.12, fill: -0.15, center: [0, 0.35, 0] }, exit: { el: -0.16, fill: -0.1, center: [0, 0.55, 0], ny: -0.1 } },
    light: {
      key: { color: '#d4f1f7', intensity: 7.5, position: [0.7, 5.2, 0.9], target: [0, 0, 0], angle: 0.5, penumbra: 0.5 },
      rim: { color: '#7fc8d6', intensity: 0.7, position: [-2.5, 3, -3] },
      accent: { color: '#5fa7b5', intensity: 0, position: [0, 1, 0] },
      fill: 0.42,
      fillSky: '#2b7383',
      fillGround: '#04161b',
      env: 0.38,
      backdrop: 1.4,
      falloff: 0.78,
      fallShift: 0.12,
      fog: fogRef.density.value,
      fogColor: '#0b2b35',
      medium: 0.17,
      backFog: 1.0,
      floor: { tint: '#8aa2a6', pebble: 1, pebbleScale: 2.8, caustic: 0.0 },
    },
    update({ time, reduced }) {
      const t = reduced ? 4 : time
      drawCaustics(t)
      surface.material.uniforms.uTime.value = t
      shafts.uniforms.uTime.value = t
      // A thin thread of bubbles from the crevice between the two largest stones, each wobbling as it rises and
      // swelling a little as the pressure falls, gone at the surface.
      for (let i = 0; i < N; i++) {
        const s = seeds[i]
        const life = reduced ? s.phase : (t * 0.22 * s.speed + s.phase) % 1
        const h = life * (SURFACE - vent.y)
        pv.set(vent.x + Math.sin(t * 3 + s.wob) * 0.012 * life + Math.sin(s.wob) * 0.02, vent.y + h, vent.z + Math.cos(t * 2.6 + s.wob) * 0.012 * life)
        const r = s.size * (1 + life * 0.35)
        sv.set(r, r * (0.85 + 0.1 * Math.sin(t * 9 + s.wob)), r)
        bubbles.setMatrixAt(i, m4.compose(pv, q, sv))
      }
      bubbles.instanceMatrix.needsUpdate = true
      return !reduced
    },
    dispose() {
      env.dispose()
      caustRT.dispose()
      caustMat.dispose()
    },
  }
}
