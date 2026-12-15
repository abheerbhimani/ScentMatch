import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { renderTarget } from './engine.js'
import { NOISE } from './glsl.js'

// The finishing pass, in linear light before OutputPass tone-maps: a lens vignette, and the veil the camera
// passes through when it dives into the bottle (the inside of the liquid: warm light, slow caustics, a few
// rising bubbles). uVeil 0 shows the scene, 1 the liquid alone. The light also falls off toward the side the
// words sit on (uFallDir: the copy's direction from the centre, uFall its depth) and at the top behind the
// header (uTopFall), and the whole room dims while words cross the subject on a portrait screen (uDim): type
// on a world always sits on dark, made by the light, never by a scrim (DESIGN.md → Family atmospheres).
const FinishShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.32 },
    uVeil: { value: 0 },
    uVeilColor: { value: new THREE.Color('#f2cf8f') },
    uVeilDeep: { value: new THREE.Color('#5a3a12') },
    uTime: { value: 0 },
    uAspect: { value: 1 },
    uFade: { value: 0 },
    uFadeColor: { value: new THREE.Color('#15100c') },
    uFall: { value: 0 },
    uFallDir: { value: new THREE.Vector2() },
    uFallShift: { value: 0 },
    uFallSoft: { value: 0 },
    uTopFall: { value: 0 },
    uTopSoft: { value: 0 },
    uEdge: { value: 0 },
    uDim: { value: 0 },
    uExposure: { value: 1 },
    // The bridge between two family worlds (homeWorld.js → BRIDGES): progress 0..1 with the swap at 0.5.
    uWipe: { value: 0 },
    uWipeKind: { value: 0 },
    uWipeTint: { value: new THREE.Color('#1a0c08') },
    uWipeAmount: { value: 0 },
    uWipeGlow: { value: 0 },
    uWaterDeep: { value: new THREE.Color('#06222b') },
    uWaterLight: { value: new THREE.Color('#9fd8e6') },
    uTexel: { value: new THREE.Vector2(1 / 1440, 1 / 900) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignette, uVeil, uTime, uAspect, uFade, uFall, uFallShift, uFallSoft, uTopFall, uTopSoft, uEdge, uDim, uExposure;
    uniform float uWipe, uWipeAmount, uWipeGlow;
    uniform int uWipeKind;
    uniform vec3 uVeilColor, uVeilDeep, uFadeColor, uWipeTint, uWaterDeep, uWaterLight;
    uniform vec2 uFallDir, uTexel;
    varying vec2 vUv;
    ${NOISE}
    // A lens defocus: a golden-angle disc of samples, radius r in pixels of a 900px-tall frame.
    vec3 defocus(vec2 uv, float r) {
      vec3 acc = vec3(0.0);
      float px = r * (1.0 / 900.0) / uTexel.y;
      for (int i = 0; i < 28; i++) {
        float fi = float(i) + 0.5;
        float a = fi * 2.39996;
        vec2 o = vec2(cos(a), sin(a)) * sqrt(fi / 28.0) * px * uTexel;
        acc += texture2D(tDiffuse, clamp(uv + o, 0.001, 0.999)).rgb;
      }
      return acc / 28.0;
    }
    // The frame seen through moving water: refracted by the surface's slow swell, softened, sunk toward the
    // river's deep tone, with the caustic light that plays through it.
    vec3 throughWater(vec2 uv, float amount) {
      vec2 q = (uv - 0.5) * vec2(uAspect, 1.0);
      vec2 d = vec2(snoise(vec3(q * 2.6, uTime * 0.5)), snoise(vec3(q * 2.6 + 7.3, uTime * 0.5))) * 0.016 * amount;
      vec3 c = defocus(uv + d, 5.0 * amount);
      float caus = caustics(q * 3.4 + vec2(0.0, uTime * 0.08), uTime * 0.9);
      c = mix(c, c * uWaterLight * 0.6 + uWaterDeep * 0.9, 0.6 * amount);
      c += uWaterLight * caus * 0.045 * amount;
      return c;
    }
    // The waterline crossing the lens: a bright, slightly wavering edge where the surface meets the glass.
    float waterline(vec2 uv, float level) {
      float wob = 0.01 * sin(uv.x * 14.0 + uTime * 1.7) + 0.007 * snoise(vec3(uv.x * 5.0, uTime * 0.6, 2.0));
      return uv.y - level - wob;
    }
    vec3 bridge(vec3 col, vec2 uv) {
      float t = uWipe;
      if (uWipeKind == 1) {
        // Sinking: the waterline rises from the bottom of the frame and closes over it; then, already under, the
        // river resolves as the turbulence of the plunge settles.
        if (t < 0.5) {
          float level = mix(-0.12, 1.14, smoothstep(0.14, 0.5, t));
          float s = waterline(uv, level);
          float under = smoothstep(0.004, -0.004, s);
          col = mix(col, throughWater(uv, 1.0), under);
          col += uWaterLight * exp(-s * s * 60000.0) * 0.55;
          col *= 1.0 - 0.35 * exp(-max(-s, 0.0) * 40.0) * under;
        } else {
          col = mix(col, throughWater(uv, 1.0), 1.0 - smoothstep(0.5, 0.86, t));
        }
      } else if (uWipeKind == 2) {
        // Surfacing: the light above grows as the camera rises, then the waterline falls away down the frame and
        // leaves the still surface beside the rose.
        if (t < 0.5) {
          float a = smoothstep(0.16, 0.5, t);
          col = mix(col, throughWater(uv, 1.0), a);
          col += uWaterLight * smoothstep(0.35, 1.1, uv.y) * 0.22 * a;
        } else {
          float level = mix(1.14, -0.14, smoothstep(0.5, 0.8, t));
          float s = waterline(uv, level);
          float under = smoothstep(0.004, -0.004, s);
          col = mix(col, throughWater(uv, 1.0), under);
          col += uWaterLight * exp(-s * s * 60000.0) * 0.5 * (1.0 - smoothstep(0.74, 0.8, t));
        }
      } else if (uWipeKind == 3) {
        // A focus pull: the lens lets the world go soft, the frame passes through a single tone of light, and the
        // next world comes into focus out of it.
        float b = t < 0.5 ? smoothstep(0.12, 0.5, t) : 1.0 - smoothstep(0.5, 0.88, t);
        if (b > 0.002) col = defocus(uv, 26.0 * b * b);
        col = mix(col, uWipeTint, uWipeAmount * smoothstep(0.45, 1.0, b));
        col += uWipeTint * uWipeGlow * b * b * (0.6 + 0.4 * exp(-dot((uv - 0.5) * vec2(uAspect, 1.0), (uv - 0.5) * vec2(uAspect, 1.0)) * 3.0));
      }
      return col;
    }
    vec3 liquid(vec2 uv) {
      vec2 p = (uv - 0.5) * vec2(uAspect, 1.0);
      float c = caustics(p * 3.0 + vec2(0.0, uTime * 0.05), uTime * 1.4);
      float glow = exp(-dot(p, p) * 1.6);
      vec3 col = mix(uVeilDeep, uVeilColor, 0.35 + 0.65 * glow) + uVeilColor * c * 0.18;
      // Bubbles rising: a few soft rings on a jittered grid that scrolls upward.
      vec2 g = p * vec2(5.0, 3.2) + vec2(0.0, -uTime * 0.6);
      vec2 cell = floor(g);
      vec2 f = fract(g) - 0.5 - (hash22(cell) - 0.5) * 0.6;
      float r = 0.08 + 0.1 * hash12(cell + 3.1);
      float ring = smoothstep(r, r - 0.025, length(f)) - smoothstep(r - 0.03, r - 0.06, length(f));
      col += uVeilColor * ring * step(0.72, hash12(cell)) * 0.5;
      return col;
    }
    void main() {
      vec4 scene = texture2D(tDiffuse, vUv);
      vec3 col = scene.rgb;
      if (uWipeKind > 0) col = bridge(col, vUv);
      col *= uExposure;
      if (uVeil > 0.0) col = mix(col, liquid(vUv), uVeil);
      vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0);
      col *= 1.0 - uVignette * smoothstep(0.35, 1.05, length(q));
      float toward = smoothstep(-0.2, 0.7, dot((vUv - 0.5) * 2.0, uFallDir) + uFallShift);
      col *= 1.0 - uFall * toward;
      // The same fall-off taking highlights down first (the bottle's glass and its backlight behind the beats' words).
      float soft = uFallSoft * toward;
      col *= (1.0 - soft) / (1.0 + soft * max(col.r, max(col.g, col.b)) * 4.0);
      float top = smoothstep(0.82, 1.0, vUv.y);
      col *= 1.0 - uTopFall * top;
      // There too, highlights first where bright light reaches the top of the frame (the studio's six lights).
      float topSoft = uTopSoft * top;
      col *= (1.0 - topSoft) / (1.0 + topSoft * max(col.r, max(col.g, col.b)) * 4.0);
      col *= 1.0 - uEdge * (1.0 - smoothstep(0.12, 0.27, vUv.x));
      // Dimming takes the highlights down faster than the shadows, so a glint never outshines the words.
      col *= (1.0 - uDim) / (1.0 + uDim * max(col.r, max(col.g, col.b)) * 4.0);
      col = mix(col, uFadeColor, uFade);
      gl_FragColor = vec4(col, scene.a);
    }`,
}

export function makeComposer(engine, scene, camera, { bloom = engine.tier.bloom, dof = false } = {}) {
  const { renderer, width, height } = engine
  const composer = new EffectComposer(renderer, renderTarget(engine, width, height))
  composer.setPixelRatio(engine.dpr)
  composer.setSize(width, height)
  const render = new RenderPass(scene, camera)
  composer.addPass(render)
  const bokeh = dof ? new BokehPass(scene, camera, { focus: 4, aperture: 0.0006, maxblur: 0.008 }) : null
  if (bokeh) {
    bokeh.enabled = false
    composer.addPass(bokeh)
  }
  const bloomPass = bloom ? new UnrealBloomPass(new THREE.Vector2(width, height), 0.16, 0.5, 0.96) : null
  if (bloomPass) composer.addPass(bloomPass)
  const finish = new ShaderPass(FinishShader)
  composer.addPass(finish)
  composer.addPass(new OutputPass())
  return {
    composer,
    render,
    bokeh,
    bloom: bloomPass,
    finish: finish.uniforms,
    setSize(w, h, dpr) {
      composer.setPixelRatio(dpr)
      composer.setSize(w, h)
      finish.uniforms.uAspect.value = w / h
      finish.uniforms.uTexel.value.set(1 / (w * dpr), 1 / (h * dpr))
    },
    dispose() {
      composer.dispose()
      bokeh?.dispose?.()
      bloomPass?.dispose?.()
    },
  }
}
