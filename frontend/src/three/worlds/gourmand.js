import * as THREE from 'three'
import { loadTexture, modelCopy } from '../assets.js'
import { NOISE } from '../glsl.js'
import { softboxEnv } from '../stage.js'
import { groundOcclusion, smoothstep, translucent, vertexAO } from './common.js'

// Gourmand: a macro still life. A slab of dark chocolate with a broken chunk stacked on it and a tall piece
// leaning behind; caramel poured on the chunk, run over its snapped face onto the slab and down to the stone;
// roasted coffee beans, two vanilla pods, a heap of cocoa. The models are built and lit offline
// (scripts/worlds/gourmand.mjs → /models/gourmand.glb, with ambient occlusion baked per vertex); here they are
// given their materials: tempered chocolate with real scratches, scuffs and smudges in its sheen (ambientCG
// Scratches003, SurfaceImperfections013, Fingerprints001, CC0), the matte crystalline break, caramel whose colour
// deepens with its own thickness, beans with their pale centre cut.

// Shared GLSL: a bump from any height value (screen-space derivatives, in world units), triplanar weights.
const SURFACE = /* glsl */ `
  vec3 bumped(vec3 n, float h, float amount, float fd) {
    vec3 sx = dFdx(-vViewPosition);
    vec3 sy = dFdy(-vViewPosition);
    vec3 r1 = cross(sy, n);
    vec3 r2 = cross(n, sx);
    float det = dot(sx, r1) * fd;
    vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    return normalize(abs(det) * n - g * amount);
  }
  vec3 triWeights(vec3 n) { vec3 w = pow(abs(n), vec3(5.0)); return w / (w.x + w.y + w.z); }
`

function chocolateMaterial(imp) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#331b11', roughness: 0.2, metalness: 0, ior: 1.5, specularIntensity: 1 })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uImp = { value: imp }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float _break;\nvarying float vBreak;\nvarying vec3 vPos;\nvarying vec3 vNrm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBreak = _break;\nvPos = position;\nvNrm = normal;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vBreak;
        varying vec3 vPos;
        varying vec3 vNrm;
        uniform sampler2D uImp;
        ${NOISE}
        ${SURFACE}
        vec3 impAt(vec3 p, vec3 w, float s) {
          return texture2D(uImp, p.zy * s).rgb * w.x + texture2D(uImp, p.xz * s).rgb * w.y + texture2D(uImp, p.xy * s).rgb * w.z;
        }
        float chocBreak, chocGrain, chocScratch, chocDust;
        vec3 chocImp;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 tw = triWeights(normalize(vNrm));
        chocImp = impAt(vPos, tw, 2.6);
        vec3 impWide = impAt(vPos + 1.7, tw, 0.8);
        chocBreak = smoothstep(0.3, 0.7, vBreak);
        // The break: coarse crystals and fine grain, band-limited so they never shimmer.
        float fw = length(fwidth(vPos));
        float g1 = snoise(vPos * 70.0) * (1.0 - smoothstep(0.004, 0.012, fw));
        float g2 = snoise(vPos * 210.0) * (1.0 - smoothstep(0.0012, 0.004, fw));
        chocGrain = g1 * 0.6 + g2 * 0.4;
        chocScratch = chocImp.r;
        // A breath of cocoa settled on the upward faces, in drifts.
        chocDust = smoothstep(0.5, 0.8, impWide.g * 0.7 + 0.5 * snoise(vPos * 5.0) + 0.25) * smoothstep(0.5, 0.95, vNrm.y) * (1.0 - chocBreak) * 0.3;
        vec3 tempered = diffuseColor.rgb * (1.0 - 0.1 * impWide.b);
        vec3 broken = diffuseColor.rgb * vec3(1.22, 1.16, 1.1) * (0.92 + 0.12 * chocGrain);
        diffuseColor.rgb = mix(tempered, broken, chocBreak);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.095, 0.055), chocDust);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float temperedRough = roughnessFactor + 0.16 * chocImp.g + 0.24 * chocScratch + 0.1 * chocImp.b;
        roughnessFactor = clamp(mix(temperedRough, 0.74 + 0.12 * chocGrain, chocBreak), 0.05, 1.0);
        roughnessFactor = mix(roughnessFactor, 0.95, chocDust);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = bumped(normal, mix(-chocScratch * 0.00008 - chocImp.g * 0.00005, chocGrain * 0.0006, chocBreak), 1.0, faceDirection);`,
      )
  }
  m.customProgramCacheKey = () => 'chocolate-3'
  return vertexAO(m)
}

// Caramel is a clear amber syrup clouded a little by butter: the chocolate shows through where it is thin (the
// transmission pass, with absorption that deepens gold to red-brown with depth), and the cloud gives it a glow of
// its own where it is thick. One glassy interface: sharp highlights, no clearcoat. `_thick` is its depth (1 = 3 mm).
function caramelMaterial() {
  const m = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', roughness: 0.035, metalness: 0, ior: 1.47, specularIntensity: 1, envMapIntensity: 1.6,
    transmission: 1, thickness: 0.03, attenuationColor: new THREE.Color(0.86, 0.46, 0.13), attenuationDistance: 0.009,
  })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float _thick;\nvarying float vThick;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvThick = _thick;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vThick;\nfloat caramelBody;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        caramelBody = smoothstep(0.08, 0.9, vThick);
        diffuseColor.rgb = mix(vec3(0.52, 0.2, 0.03), vec3(0.16, 0.035, 0.004), caramelBody);`,
      )
      .replace(
        '#include <transmission_fragment>',
        THREE.ShaderChunk.transmission_fragment
          .replace('material.transmission = transmission;', 'material.transmission = transmission * mix(0.9, 0.42, caramelBody);')
          .replace('material.thickness = thickness;', 'material.thickness = thickness * max(vThick, 0.05);')
          // What shows through is tinted by absorption alone, not again by the syrup's own (cloud) colour.
          .replace('n, v, material.roughness, material.diffuseColor,', 'n, v, material.roughness, vec3(1.0),'),
      )
  }
  m.customProgramCacheKey = () => 'caramel-3'
  // Light from behind glows through the thinner parts (the lips of a run, the edge of the pool).
  return vertexAO(translucent(m, { color: '#ff9a3c', wrap: 0.3, back: 1.1, power: 2.4, distortion: 0.25, ambient: 0.03, thin: '1.0 - 0.7 * caramelBody', key: 'caramel-tl3' }), { direct: 0.3 })
}

function beanMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: '#2a170c', roughness: 0.5, metalness: 0, specularIntensity: 0.7, sheen: 0.06, sheenRoughness: 0.5, sheenColor: new THREE.Color('#7a4a2a') })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float _crease;\nvarying float vCrease;\nvarying vec3 vPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCrease = _crease;\nvPos = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vCrease;\nvarying vec3 vPos;\n${NOISE}\n${SURFACE}\nfloat beanN;`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float fwb = length(fwidth(vPos));
        beanN = snoise(vPos * 95.0) * (1.0 - smoothstep(0.003, 0.009, fwb));
        float patches = snoise(vPos * 22.0);
        // The roast is never even; the centre cut keeps its pale silverskin.
        diffuseColor.rgb *= 0.86 + 0.22 * patches + 0.08 * beanN;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.2, 0.1), smoothstep(0.35, 0.9, vCrease) * 0.8);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor - 0.16 * smoothstep(0.1, 0.7, patches) + 0.08 * beanN + 0.3 * vCrease, 0.2, 1.0);`,
      )
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumped(normal, beanN, 0.00007, faceDirection);')
  }
  m.customProgramCacheKey = () => 'coffee-bean-3'
  return vertexAO(m)
}

function podMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: '#1a0f09', roughness: 0.5, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.34, sheen: 0.3, sheenRoughness: 0.6, sheenColor: new THREE.Color('#5c3b26') })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPod;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPod = uv;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vPod;\n${NOISE}\n${SURFACE}\nfloat podS;`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Fine wrinkles run the length of the pod; it is oilier in streaks.
        podS = snoise(vec3(vPod.x * 14.0, vPod.y * 22.0, 2.0)) * 0.6 + snoise(vec3(vPod.x * 5.0, vPod.y * 60.0, 5.0)) * 0.4;
        diffuseColor.rgb *= 0.85 + 0.3 * podS;`,
      )
      // (No bump: the wrinkles are in the model; fine noise bumped through screen derivatives breaks into a weave.)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + 0.15 * podS, 0.2, 1.0);')
  }
  m.customProgramCacheKey = () => 'vanilla-pod-4'
  return vertexAO(m)
}

function cocoaMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: '#33190f', roughness: 1, metalness: 0, specularIntensity: 0.2, sheen: 0.5, sheenRoughness: 0.9, sheenColor: new THREE.Color('#6a4430') })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPos = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPos;\n${NOISE}\n${SURFACE}\nfloat cocoaN;`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float fwc = length(fwidth(vPos));
        cocoaN = snoise(vPos * 160.0) * (1.0 - smoothstep(0.002, 0.006, fwc)) * 0.6 + snoise(vPos * 45.0) * 0.4;
        diffuseColor.rgb *= 0.88 + 0.2 * cocoaN;`,
      )
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumped(normal, cocoaN, 0.0007, faceDirection);')
  }
  m.customProgramCacheKey = () => 'cocoa-2'
  return vertexAO(m, { direct: 0.6 })
}

export async function buildGourmand({ engine }) {
  const [model, imp] = await Promise.all([modelCopy('/models/gourmand.glb'), loadTexture('imperfections', 'rgb', 1024)])
  const group = new THREE.Group()
  group.add(model)
  const choc = chocolateMaterial(imp)
  const caramel = caramelMaterial()
  const pod = podMaterial()
  const cocoa = cocoaMaterial()
  const bean = beanMaterial()
  let n = 0
  model.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = o.receiveShadow = true
    if (o.name.startsWith('choc')) o.material = choc
    else if (o.name === 'caramel') o.material = caramel
    else if (o.name.startsWith('pod')) o.material = pod
    else if (o.name === 'cocoa') o.material = cocoa
    else if (o.name.startsWith('bean')) {
      // One roast, each bean a shade of its own.
      o.material = bean.clone()
      o.material.onBeforeCompile = bean.onBeforeCompile
      o.material.customProgramCacheKey = bean.customProgramCacheKey
      o.material.color.offsetHSL(0.012 * Math.sin(n * 2.1), 0, 0.035 * Math.sin(n * 3.7 + 1))
      n++
    } else if (o.name === 'floor_ao') groundOcclusion(o, 0.9)
  })

  // The set: one long softbox above and behind (the sheen that slides along tempered chocolate and the bright
  // line on the caramel), a tall strip at the left to rim the edges, a low warm card in front to open the shadows.
  const env = softboxEnv(engine.renderer, {
    sky: '#080504',
    horizon: '#0e0806',
    ground: '#020101',
    panels: [
      { at: [-0.15, 0.85, -0.6], w: 7, h: 2.6, color: '#fff0e0', intensity: 3.2, soft: 0.6 },
      { at: [-1, 0.28, 0.1], w: 1.4, h: 4, color: '#ffe2c4', intensity: 2.0, soft: 0.5 },
      { at: [0.7, 0.12, 1], w: 3, h: 1.6, color: '#d08a54', intensity: 0.5, soft: 0.8 },
    ],
  })

  // The key rakes in low from the left, a narrow cone so it lights the set and not the floor behind it: the
  // broken faces turned to the lens stay dark, the moulded edges and the caramel catch it. The rim glows through
  // the caramel from behind.
  const key = { color: '#fff0e2', intensity: 3.8, position: [-2.8, 2.3, 0.4], target: [-0.22, 0.1, -0.05], angle: 0.2, penumbra: 1 }
  const rim = { color: '#ffe2c4', intensity: 3.2, position: [1.6, 1.8, -3.2] }
  return {
    group,
    env,
    // A macro lens: sharp on the caramel's fall, the pods in front and the far stone softening.
    lens: { at: [-0.3, 0.1, 0.14], aperture: 0.0065, maxblur: 0.008 },
    pose: {
      az: -0.32, el: 0.24, fill: 0.62, nx: -0.32, ny: -0.04, center: [-0.24, 0.13, -0.12], height: 0.66, drift: 0.04,
      portrait: { az: -0.32, el: 0.28, fill: 0.45, nx: 0.06, ny: 0.36, center: [-0.22, 0.13, -0.02], height: 0.66, drift: 0.03 },
    },
    light: {
      key,
      rim,
      accent: { color: '#ffb070', intensity: 0.25, position: [0.9, 0.5, 1.4] },
      fill: 0.12,
      fillSky: '#2c2019',
      fillGround: '#050302',
      env: 0.8,
      backdrop: 0.42,
      falloff: 0.72,
      topFall: 0.8,
      fog: 0.02,
      fogColor: '#0e0806',
      floor: { tint: '#2a201c', dust: 0.25, dustColor: '#2e170f' },
    },
    update({ reduced }) {
      void smoothstep
      return !reduced
    },
    dispose() {
      env.dispose()
    },
  }
}
