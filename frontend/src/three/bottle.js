import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ATMOSPHERES, NOISE } from './glsl.js'

// The bottle (DESIGN.md → The bottle): an unbranded illustration, never a real perfume. A heavy flacon in
// thick clear glass with a very thick base, a pale champagne liquid with a meniscus and a dip tube, an
// antique-gold collar and atomiser, a black lacquer cap with a gold band, "ScentMatch" frosted into the glass.

export const DIM = { W: 1.12, D: 0.6, H: 1.5, BEVEL: 0.055, CORNER: 0.075, WALL: 0.07, BASE: 0.36, FILL: 0.7 }
const { W, D, H, BEVEL, CORNER, WALL, BASE, FILL } = DIM
const CAVITY_TOP = H - 0.13
const LIQUID_TOP = BASE + (CAVITY_TOP - BASE) * FILL
const TUBE_R = 0.016
const TUBE_Z = -0.12

// A rounded-rectangle slab standing on y = 0 with softly rounded edges all round (merged so the bevels
// shade smoothly, each strip light running along them as one clean line).
function slab(w, d, h, corner, bevel, segments = 6) {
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
  let g = new THREE.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: segments, curveSegments: 10 })
  g.rotateX(-Math.PI / 2)
  g.translate(0, bevel, 0)
  g.deleteAttribute('uv')
  g.deleteAttribute('normal')
  g = mergeVertices(g, 1e-4)
  g.computeVertexNormals()
  return g
}

const lathe = (pts, segments = 96) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segments)

function antiqueGold(roughness = 0.22) {
  return new THREE.MeshPhysicalMaterial({ color: '#c9a66b', metalness: 1, roughness, anisotropy: 0.4, clearcoat: 0.2, clearcoatRoughness: 0.18 })
}

// Thick glass: three treats thickness as constant; real glass looks thickest where you look through it at
// a glancing angle, so the volume thickens toward the silhouette. Faint smudges vary the roughness so the
// surface never reads as perfect CG.
function glassMaterial() {
  const baseGlow = { value: new THREE.Color('#f0c27a').multiplyScalar(0.05) }
  const m = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    metalness: 0,
    roughness: 0.02,
    transmission: 1,
    thickness: 0.62,
    ior: 1.5,
    dispersion: 0.28,
    attenuationColor: new THREE.Color('#eef3ee'),
    attenuationDistance: 3.2,
    specularIntensity: 1,
    envMapIntensity: 1.15,
  })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uBaseGlow = baseGlow
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vObjPos;
        uniform vec3 uBaseGlow;
        float smHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float smNoise(vec3 x) {
          vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(smHash(i), smHash(i + vec3(1,0,0)), f.x), mix(smHash(i + vec3(0,1,0)), smHash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(smHash(i + vec3(0,0,1)), smHash(i + vec3(1,0,1)), f.x), mix(smHash(i + vec3(0,1,1)), smHash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float smudge = smoothstep(0.62, 0.9, smNoise(vObjPos * 4.0) * 0.7 + smNoise(vObjPos * 11.0) * 0.3);
        roughnessFactor = clamp(roughnessFactor + smudge * 0.07, 0.0, 1.0);`,
      )
      // The thick base glows faintly with light the liquid reflects down into it (real bases do).
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += uBaseGlow * (1.0 - smoothstep(${(BASE - 0.06).toFixed(3)}, ${(BASE + 0.02).toFixed(3)}, vObjPos.y));`,
      )
      .replace(
        '#include <transmission_fragment>',
        THREE.ShaderChunk.transmission_fragment.replace(
          'vec3 n = inverseTransformDirection( normal, viewMatrix );',
          `vec3 n = inverseTransformDirection( normal, viewMatrix );
          material.thickness *= 1.0 + 5.0 * pow( 1.0 - abs( dot( n, v ) ), 2.0 );`,
        ),
      )
  }
  m.customProgramCacheKey = () => 'bottle-glass'
  return m
}

// The liquid can't be a second transmissive mesh (the transmission pass only sees opaque objects, so the
// glass would hide it). It is drawn opaque and computes its own look: the view ray refracts in, crosses the
// liquid (absorbing toward champagne with path length), passes the dip tube, then lands on the floor or
// the backdrop, whose light it evaluates exactly as the stage draws it.
function liquidMaterial(atm) {
  const tint = new THREE.Color('#f2cf8e')
  const absorb = new THREE.Vector3(1 - tint.r, 1 - tint.g, 1 - tint.b).multiplyScalar(1.15)
  const half = new THREE.Vector3(W / 2 - WALL - BEVEL * 0.5, (LIQUID_TOP - BASE) / 2, D / 2 - WALL - BEVEL * 0.5)
  return new THREE.ShaderMaterial({
    uniforms: {
      ...atm,
      uHalf: { value: half },
      // In the liquid mesh's own space: it stands on y = 0 and is lifted onto the base by its position.
      uCentre: { value: new THREE.Vector3(0, half.y, 0) },
      uAbsorb: { value: absorb },
      uTint: { value: tint },
      uGlow: { value: 0.11 },
      uTop: { value: LIQUID_TOP - BASE },
      uTubeR: { value: TUBE_R },
      uTubeZ: { value: TUBE_Z },
      uTube: { value: new THREE.Color('#ddd6c8') },
      uHi: { value: new THREE.Color('#fff4de') },
      uInvModel: { value: new THREE.Matrix4() },
      uLift: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vObj;
      void main() { vObj = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform mat4 modelMatrix; // declared by three only in vertex shaders; set for any program that declares it
      uniform mat4 uInvModel;
      uniform vec3 uHalf, uCentre, uAbsorb, uTint, uTube, uHi, uFog;
      uniform float uGlow, uTop, uTubeR, uTubeZ, uTime, uStrips, uStripPhase, uLift;
      uniform vec2 uCam;
      varying vec3 vObj;
      ${NOISE}
      ${ATMOSPHERES}
      vec3 backAt(vec3 d) {
        float az = atan(d.x, -d.z);
        float el = asin(clamp(d.y, -1.0, 1.0));
        vec2 p = vec2(az - uCam.x * 0.85, el - uCam.y * 0.85) / 0.36;
        vec3 col = atmosphere(p, uTime);
        if (uStrips > 0.001) {
          for (int i = 0; i < 6; i++) {
            float x = (float(i) - 2.5) * 0.62 + (0.5 - uStripPhase) * 4.2;
            float dx = (p.x - x) * 8.0;
            col += uLight[i] * exp(-dx * dx) * smoothstep(1.3, 0.1, abs(p.y - 0.15)) * uStrips * 0.55;
          }
        }
        return col;
      }
      void main() {
        vec3 eye = (uInvModel * vec4(cameraPosition, 1.0)).xyz;
        vec3 rd = normalize(vObj - eye);
        vec3 n = normalize(cross(dFdx(vObj), dFdy(vObj)));
        if (dot(n, rd) > 0.0) n = -n;
        vec3 rr = refract(rd, n, 0.75);
        if (dot(rr, rr) < 1e-4) rr = rd;
        vec3 lo = uCentre - uHalf;
        vec3 hi = uCentre + uHalf;
        vec3 tf = max((lo - vObj) / rr, (hi - vObj) / rr);
        float len = max(0.0, min(min(tf.x, tf.y), tf.z));
        vec3 trans = exp(-uAbsorb * len);
        // The dip tube: a thin vertical cylinder toward the back.
        vec2 p2 = vObj.xz - vec2(0.0, uTubeZ);
        vec2 r2 = rr.xz;
        float s = clamp(-dot(p2, r2) / max(dot(r2, r2), 1e-5), 0.0, len);
        float d = length(p2 + r2 * s);
        float tube = (1.0 - smoothstep(uTubeR * 0.55, uTubeR, d)) * step(vObj.y + rr.y * s, uTop);
        float tubeEdge = smoothstep(uTubeR * 0.25, uTubeR * 0.95, d) * tube;
        // Beyond the bottle: the floor if the ray falls to it, otherwise the backdrop.
        vec3 pw = (modelMatrix * vec4(vObj + rr * len, 1.0)).xyz;
        // Mostly the view direction (a slab barely bends what is behind it), bent more at the rounded edges.
        vec3 dw = normalize((modelMatrix * vec4(normalize(mix(rd, rr, 0.45)), 0.0)).xyz);
        float tFloor = dw.y < -1e-4 ? -pw.y / dw.y : 1e9;
        vec3 beyond = tFloor < 9.0 ? mix(uFog * 0.7, backAt(vec3(dw.x, 0.02, dw.z)) * 0.35, 0.5) : backAt(dw);
        // Light scattered inside: a steady champagne luminance, more where it is deeper, a little caustic
        // shimmer near the base where light gathers through the thick glass.
        float base = smoothstep(uCentre.y, lo.y, vObj.y);
        float shimmer = caustics(vObj.xz * 9.0 + vec2(vObj.y * 3.0), uTime * 0.6) * base;
        vec3 col = beyond * trans + uTint * (uGlow + uLift) * (0.75 + 0.55 * (1.0 - trans.b)) + uTint * shimmer * 0.008;
        col = mix(col, uTube * (0.3 + 0.35 * trans) + uHi * 0.3 * tubeEdge, tube * 0.45);
        // The surface: a bright line where the meniscus climbs the glass, a sheen across the top.
        float band = smoothstep(uTop - 0.012, uTop - 0.002, vObj.y) * (1.0 - step(0.7, n.y));
        col += uHi * band * 0.85;
        if (n.y > 0.7) col = mix(col, uHi * 0.55, 0.05 + 0.2 * pow(1.0 - abs(rd.y), 5.0));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

function collarAndAtomiser() {
  const g = new THREE.Group()
  const gold = antiqueGold(0.2)
  // A crimped ferrule: a short metal sleeve with fine vertical crimp ridges.
  const ferrule = lathe([[0, 0], [0.19, 0], [0.205, 0.01], [0.205, 0.13], [0.195, 0.145], [0.16, 0.15], [0, 0.15]])
  const pos = ferrule.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const y = pos.getY(i)
    if (Math.hypot(x, z) > 0.18 && y > 0.015 && y < 0.13) {
      const k = 1 + 0.016 * Math.cos(Math.atan2(z, x) * 48)
      pos.setXYZ(i, x * k, y, z * k)
    }
  }
  ferrule.computeVertexNormals()
  const f = new THREE.Mesh(ferrule, gold)
  f.castShadow = true
  g.add(f)
  // The actuator and its nozzle move together: pressed, they sink into the ferrule (see `press` below).
  const actuator = new THREE.Group()
  const act = new THREE.Mesh(lathe([[0, 0.15], [0.138, 0.15], [0.142, 0.16], [0.142, 0.31], [0.13, 0.335], [0.09, 0.348], [0, 0.352]]), antiqueGold(0.3))
  act.castShadow = true
  actuator.add(act)
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 24), new THREE.MeshStandardMaterial({ color: '#0b0806', roughness: 0.6 }))
  nozzle.rotation.x = Math.PI / 2
  nozzle.position.set(0, 0.27, 0.136)
  actuator.add(nozzle)
  g.add(actuator)
  g.userData.actuator = actuator
  return g
}

// Where the mist leaves the nozzle, in the collar's space (it sprays along +z, out of the bottle's front).
export const NOZZLE = new THREE.Vector3(0, 0.27, 0.15)
// How far the actuator travels when pressed.
export const PRESS_TRAVEL = 0.042

function cap() {
  const g = new THREE.Group()
  const lacquer = new THREE.MeshPhysicalMaterial({ color: '#0b0908', roughness: 0.14, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03 })
  const r = 0.3
  const h = 0.66
  const body = new THREE.Mesh(
    lathe([[0, 0], [r - 0.02, 0], [r, 0.02], [r, h - 0.04], [r - 0.012, h - 0.012], [r - 0.045, h + 0.004], [r * 0.6, h + 0.014], [0, h + 0.018]], 128),
    lacquer,
  )
  body.castShadow = true
  body.receiveShadow = true
  g.add(body)
  const band = new THREE.Mesh(lathe([[r + 0.002, 0.05], [r + 0.006, 0.055], [r + 0.006, 0.085], [r + 0.002, 0.09]], 128), antiqueGold(0.16))
  g.add(band)
  return g
}

// "ScentMatch" frosted into the front of the glass: white, rough, half transparent, so it reads as etching
// catching the light rather than a printed label.
async function etchedMark() {
  try {
    await document.fonts.load('500 64px "General Sans"')
  } catch {
    /* the fallback face is fine */
  }
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 256
  const x = c.getContext('2d')
  x.clearRect(0, 0, c.width, c.height)
  x.fillStyle = '#ffffff'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.font = '500 84px "General Sans", "Helvetica Neue", Arial, sans-serif'
  x.letterSpacing = '30px'
  x.fillText('SCENTMATCH', c.width / 2 + 15, 104)
  x.font = '400 30px "General Sans", "Helvetica Neue", Arial, sans-serif'
  x.letterSpacing = '16px'
  x.fillText('SIX FAMILIES', c.width / 2 + 8, 190)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export async function buildBottle(atm) {
  const group = new THREE.Group()
  const bottle = new THREE.Group()
  group.add(bottle)

  const glass = glassMaterial()
  bottle.add(new THREE.Mesh(slab(W, D, H, CORNER, BEVEL), glass))
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.172, 0.06, 64), glass)
  neck.position.y = H + 0.03
  bottle.add(neck)

  const liquidMat = liquidMaterial(atm)
  const liquid = new THREE.Mesh(slab(W - WALL * 2 - BEVEL, D - WALL * 2 - BEVEL, LIQUID_TOP - BASE, CORNER * 0.6, 0.03, 4), liquidMat)
  liquid.position.y = BASE
  bottle.add(liquid)

  // The dip tube above the liquid, seen through the glass (inside the liquid the shader draws it).
  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(TUBE_R, TUBE_R, CAVITY_TOP - LIQUID_TOP + 0.1, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: '#9c9486', roughness: 0.3, metalness: 0, side: THREE.DoubleSide }),
  )
  tube.position.set(0, (LIQUID_TOP + CAVITY_TOP + 0.1) / 2, TUBE_Z)
  bottle.add(tube)

  const collar = collarAndAtomiser()
  collar.position.y = H + 0.045
  bottle.add(collar)

  const mark = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.155),
    new THREE.MeshPhysicalMaterial({ map: await etchedMark(), transparent: true, opacity: 0.62, roughness: 0.75, metalness: 0, depthWrite: false }),
  )
  mark.position.set(0, 0.74, D / 2 + 0.0015)
  bottle.add(mark)

  const capGroup = cap()
  group.add(capGroup)
  const capHome = new THREE.Vector3(0, H + 0.035, 0)
  capGroup.position.copy(capHome)

  return {
    group,
    bottle,
    cap: capGroup,
    capHome,
    collar,
    actuator: collar.userData.actuator,
    liquid: liquidMat,
    // Called each frame before rendering: the liquid shader needs the bottle's inverse model matrix.
    update() {
      liquid.updateWorldMatrix(true, false)
      liquidMat.uniforms.uInvModel.value.copy(liquid.matrixWorld).invert()
    },
  }
}
