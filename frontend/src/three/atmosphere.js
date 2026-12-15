import * as THREE from 'three'
import { damp } from './assets.js'
import { ATMOSPHERES, NOISE } from './glsl.js'
import { atmosphereUniforms, weightsFor } from './stage.js'

// A family's atmosphere as a full-screen backdrop (DESIGN.md → Family atmospheres): the catalogue's rooms,
// a fragrance's page, and the quiet studio light behind the quiz and the reading pages. The same light
// phenomena as the homepage worlds, drawn in one pass at a reduced resolution (it is all soft light) and
// capped at 30 fps. `setFamily(f)` eases toward a family (-1 is the neutral studio); fractions blend two.
// `pool` places the studio's light ([x, y, radius] in screen units, y up): on the reading pages it rises from
// below the bottom edge, so the words above sit on the dark. `cap` is the brightest the backdrop may get
// (relative luminance, as WCAG measures it): highlights roll off toward it, so ivory-soft text over any part
// of the light keeps 4.5:1 (DESIGN.md → Family atmospheres).

export function createAtmosphere({ family = -1, dim = 0, pool = [0.75, -1.15, 0.85], cap = 0.04 } = {}) {
  const u = {
    ...atmosphereUniforms(),
    uAspect: { value: 1 },
    uDim: { value: dim },
    uVignette: { value: 0.55 },
    uCap: { value: cap },
  }
  u.uPoolAt.value.set(...pool)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uAspect, uDim, uVignette, uCap;
      varying vec2 vUv;
      ${NOISE}
      ${ATMOSPHERES}
      void main() {
        vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * 1.6;
        vec3 col = atmosphere(p, uTime);
        // Dim toward the family's own deep tone, and darken the edges like a lens.
        vec3 deep = uDeep[0] * uW[0] + uDeep[1] * uW[1] + uDeep[2] * uW[2] + uDeep[3] * uW[3] + uDeep[4] * uW[4] + uDeep[5] * uW[5] + uDeep[6] * uW[6];
        col = mix(col, deep, uDim);
        col = mix(col, deep * 0.6, uVignette * smoothstep(0.45, 1.25, length((vUv - 0.5) * vec2(uAspect, 1.0))));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // Roll the displayed luminance off toward uCap: unchanged below half of it, then an exponential knee.
        vec3 c = gl_FragColor.rgb;
        vec3 lin = mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
        float l = dot(lin, vec3(0.2126, 0.7152, 0.0722));
        float k0 = uCap * 0.5;
        if (l > k0) {
          lin *= (k0 + (uCap - k0) * (1.0 - exp(-(l - k0) / (uCap - k0)))) / l;
          gl_FragColor.rgb = mix(lin * 12.92, 1.055 * pow(lin, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, lin));
        }
      }`,
    depthTest: false,
    depthWrite: false,
  })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)
  quad.frustumCulled = false
  scene.add(quad)
  const weights = new Array(7).fill(0)
  const state = { target: family, current: family, dim, dimTarget: dim }
  let renderer = null

  return {
    fps: 30,
    pixelRatio: (dpr) => Math.max(0.5, Math.min(dpr, 1.5) * 0.5),
    setFamily(f) {
      state.target = f
    },
    setDim(d) {
      state.dimTarget = d
    },
    async load(engine) {
      renderer = engine.renderer
      renderer.compile(scene, camera)
    },
    resize(w, h) {
      u.uAspect.value = w / h
    },
    frame({ dt, time, reduced }) {
      state.current = reduced ? damp(state.current, state.target, 0.12, dt) : damp(state.current, state.target, 0.6, dt)
      if (Math.abs(state.current - state.target) < 1e-3) state.current = state.target
      state.dim = damp(state.dim, state.dimTarget, 0.4, dt)
      weightsFor(state.current, weights)
      u.uW.value = weights
      u.uDim.value = state.dim
      u.uTime.value = reduced ? 8 : time
      renderer.setRenderTarget(null)
      renderer.render(scene, camera)
      return !reduced || Math.abs(state.current - state.target) > 1e-3
    },
    dispose() {
      quad.geometry.dispose()
      mat.dispose()
    },
  }
}
