import * as THREE from 'three'
import { loadTexture, modelCopy } from '../assets.js'
import { softboxEnv } from '../stage.js'
import { ease, groundOcclusion, smoothstep, translucent, vertexAO } from './common.js'

// Woody: a short length of cedar log lying on walnut with its sawn end turned to the lens, a split piece of the same
// tree behind it, plane shavings, and a bead of resin welling from the bark (the bridge into Amber), raked by low warm
// light. The models are built and lit offline (scripts/worlds/woody.mjs → /models/woody.glb, ambient occlusion baked
// per vertex): the sawn end's outline and relief are those of a real log end, ambientCG's TreeEnd003, and its
// photograph, normals and roughness cover it here; the bark is Poly Haven's Japanese Cedar Bark and the split face
// ambientCG's Wood063, both displaced into the geometry; the shavings are planed from the same Wood063 (all CC0).

const textures = (id, { color = 2048, normal = 1024, rough = true } = {}) =>
  Promise.all([loadTexture(id, 'color', color), normal ? loadTexture(id, 'normal', normal) : null, rough ? loadTexture(id, 'rough', 1024) : null])

// A photographed material on its baked uv, with the baked occlusion. `tint` warms or deepens the photograph.
function photoMaterial([map, normalMap, roughnessMap], { tint = '#ffffff', normalScale = 1, roughness = 1, sheen = 0, sheenColor = '#ffd2a0', side = THREE.FrontSide, direct = 0.45 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    map, normalMap, roughnessMap, color: tint, roughness, metalness: 0, side,
    normalScale: new THREE.Vector2(normalScale, normalScale), specularIntensity: 0.6,
    sheen, sheenRoughness: 0.6, sheenColor: new THREE.Color(sheenColor),
  })
  return vertexAO(m, { direct })
}

// Resin: clear amber (the transmission pass shows the bark through its thin edge, absorption deepening gold to red
// with depth), one glassy surface, and the glow of the light it gathers when the sun is behind it.
function resinMaterial() {
  const m = new THREE.MeshPhysicalMaterial({
    color: '#c08436', roughness: 0.03, metalness: 0, ior: 1.54, specularIntensity: 1, envMapIntensity: 1.7,
    transmission: 0.78, thickness: 0.035, attenuationColor: new THREE.Color(0.94, 0.66, 0.24), attenuationDistance: 0.016,
  })
  m.customProgramCacheKey = () => 'cedar-resin'
  return vertexAO(translucent(m, { color: '#ffa040', wrap: 0.4, back: 1.3, power: 2.2, distortion: 0.2, ambient: 0.04, key: 'resin-tl2' }), { direct: 0.3 })
}

export async function buildWoody({ engine }) {
  const [model, end, bark, grain, shave] = await Promise.all([
    modelCopy('/models/woody.glb'),
    textures('tree_end_003', { normal: 2048 }),
    textures('japanese_cedar_bark', { normal: 2048 }),
    textures('wood_063'),
    textures('wood_063', { normal: 0, rough: false }),
  ])
  const group = new THREE.Group()
  group.add(model)

  // The sawn end: the photograph, warmed toward cedar's colour; the bark round it; the split face's torn fibres
  // (a little glossier where the fibres lie flat); the shavings thin enough to glow when the sun is behind them.
  const endMat = photoMaterial(end, { tint: '#fff4ec', normalScale: 1.2, sheen: 0.2 })
  const barkMat = photoMaterial(bark, { tint: '#d8c4b4', normalScale: 1.4 })
  const grainMat = photoMaterial(grain, { tint: '#f4e2d4', normalScale: 1.1, sheen: 0.3 })
  const shaveMat = translucent(photoMaterial(shave, { tint: '#f7ebe0', roughness: 0.62, side: THREE.DoubleSide, sheen: 0.3, direct: 0.3 }), {
    color: '#ffe6cc', wrap: 0.45, back: 0.8, power: 2.4, distortion: 0.15, key: 'shave-tl2',
  })
  const resin = resinMaterial()
  let bead = null
  let endFace = null
  model.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = o.receiveShadow = true
    if (o.name.includes('_end')) {
      o.material = endMat
      if (o.name === 'log_end') endFace = o
    } else if (o.name.endsWith('_bark')) o.material = barkMat
    else if (o.name === 'split_face') o.material = grainMat
    else if (o.name.startsWith('shaving')) o.material = shaveMat
    else if (o.name === 'resin') {
      o.material = resin
      bead = o
    } else if (o.name === 'floor_ao') groundOcclusion(o, 0.9)
  })
  // The bead swells about its own centre as the camera closes in on it.
  bead.geometry.computeBoundingBox()
  const beadAt = bead.geometry.boundingBox.getCenter(new THREE.Vector3())
  bead.geometry.translate(-beadAt.x, -beadAt.y, -beadAt.z)
  bead.position.copy(beadAt)
  endFace.geometry.computeBoundingBox()
  const endAt = endFace.geometry.boundingBox.getCenter(new THREE.Vector3())

  // The workshop: a long warm window low on the left for the raking light, a dim bounce, the rest dark walnut.
  const env = softboxEnv(engine.renderer, {
    sky: '#0b0704',
    horizon: '#100a06',
    ground: '#030201',
    panels: [
      { at: [-1, 0.25, 0.3], w: 6, h: 1.6, color: '#ffe9d2', intensity: 2.0, soft: 0.5 },
      { at: [0.8, 0.5, -1], w: 2.5, h: 3, color: '#a8683a', intensity: 0.3, soft: 0.8 },
    ],
  })

  // Low, to the side and a little behind, so it rakes across the sawn end and finds every check and saw mark.
  const base = { key: [-3.6, 0.9, -0.9] }
  const pose = {
    az: -0.3, el: 0.2, fill: 0.5, nx: -0.2, ny: -0.06, center: [0.12, 0.3, 0.05], height: 1.0, drift: 0.04,
    portrait: { az: -0.3, el: 0.26, fill: 0.34, nx: 0.12, ny: 0.34, center: [0.1, 0.3, 0.05], height: 0.95, drift: 0.03 },
  }
  const key = { color: '#fff0e0', intensity: 4.2, position: [...base.key], target: [0.0, 0.3, 0.1], angle: 0.3, penumbra: 0.9 }
  return {
    group,
    env,
    // A macro lens focused on the sawn end: the bark behind it and the far walnut soften.
    lens: { at: endAt.toArray(), aperture: 0.005, maxblur: 0.008 },
    pose,
    // Leaving, the camera closes in on the bead of resin until its glow is the frame (`center` is added to the hold's).
    moves: { exit: { fill: 2.2, el: 0.04, az: 0.12, center: [beadAt.x - pose.center[0], beadAt.y - pose.center[1], beadAt.z - pose.center[2] - 0.05], nx: 0.32, ny: 0.06 } },
    light: {
      key,
      rim: { color: '#e8a466', intensity: 2.2, position: [3, 2.2, -3] },
      accent: { color: '#ffb466', intensity: 0.35, position: [-0.6, 0.8, 1.4] },
      fill: 0.12,
      fillSky: '#2a221c',
      fillGround: '#050302',
      env: 0.5,
      backdrop: 0.5,
      falloff: 0.9,
      fallShift: 0.3,
      fog: 0.03,
      fogColor: '#120a06',
      floor: { tint: '#3e3028', wood: 1 },
    },
    update({ exit, chapter, time, reduced }) {
      // The low sun travels slowly along the grain while the world holds, so the light rakes across the fibres.
      const sweep = reduced ? 0 : Math.sin(time * 0.06) * 0.35 + (chapter - 0.5) * 0.5
      key.position[0] = base.key[0] + sweep * 0.3
      key.position[2] = base.key[2] + sweep * 1.1
      bead.scale.setScalar(1 + ease(smoothstep(0.2, 1, exit)) * 0.35)
      return !reduced
    },
    dispose() {
      env.dispose()
    },
  }
}
