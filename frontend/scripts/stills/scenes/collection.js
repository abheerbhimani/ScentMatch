import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { loadTexture } from '../../../src/three/assets.js'
import { buildBottle } from '../../../src/three/bottle.js'
import { atmosphereUniforms, causticGlow, contactShadow, createMirror, keySpot, softboxEnv, viewAngles } from '../../../src/three/stage.js'
import { calyx, petalMaterial, petalShell, roseHead } from '../../../src/three/worlds/floral.js'
import { battens, behind, backdropSphere, backdropUniforms, fluted, frameCam, glass, lacquer, liquid, metal, mirrorSurface, prism, shadowsOn, slitGobo, syncCam, turned, updateLiquids } from '../kit.js'

// The collection step's three plates (Quiz.jsx → CollectionChoices). Three sets, one camera, each in two lights:
// `rest` (the room's low light while nothing is chosen) and `lit` (its key light up: what choosing does).
//   men:        a smoked, chamfered flacon on stacked black basalt, a blade of tobacco light raking across walnut.
//   women:      a fluted crystal flacon of blush liquid on black-cherry lacquer, fallen petals, a silk drape.
//   everything: both flacons with the house bottle on one long basalt plinth, the two lights meeting.
// Every bottle is an unbranded illustration modelled for ScentMatch.

// ---------- the two flacons ----------
function mensFlacon(back) {
  const g = new THREE.Group()
  const W = 0.84
  const D = 0.5
  const H = 1.58
  const BASE = 0.3
  const TOP = 1.2
  const smoked = glass({ attenuation: '#d9cdbf', distance: 2.6, thickness: 0.7, dispersion: 0.2, roughness: 0.02, env: 1.3, key: 'smoked', base: BASE, baseGlow: '#e08a3c', baseAmount: 0.06 })
  g.add(new THREE.Mesh(prism(W, D, H, 0.13, 0.028), smoked))
  const wall = 0.075
  const liq = liquid(back, {
    shape: 0,
    half: new THREE.Vector3(W / 2 - wall, (TOP - BASE) / 2, D / 2 - wall),
    centre: new THREE.Vector3(0, (TOP - BASE) / 2, 0),
    tint: '#b8692c',
    absorb: 1.9,
    glow: 0.1,
    edgeDark: 0.25,
    top: TOP - BASE,
    hi: '#ffd9a8',
  })
  const l = new THREE.Mesh(prism(W - wall * 2, D - wall * 2, TOP - BASE, 0.09, 0.02, 3), liq)
  l.position.y = BASE
  g.add(l)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.05, 48), smoked)
  neck.position.y = H + 0.025
  g.add(neck)
  const gm = metal.gunmetal(0.28)
  const collar = new THREE.Mesh(turned([[0, 0], [0.19, 0], [0.2, 0.012], [0.2, 0.1], [0.19, 0.11], [0, 0.11]], 96), gm)
  collar.position.y = H + 0.04
  g.add(collar)
  // The cap: a chamfered block of black lacquer, satin rather than gloss, on a gunmetal band.
  const cap = new THREE.Group()
  cap.add(new THREE.Mesh(prism(0.5, 0.42, 0.66, 0.1, 0.014, 3), lacquer('#0b0a0a', { roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.24 })))
  const band = new THREE.Mesh(prism(0.508, 0.428, 0.035, 0.1, 0.004, 2), metal.gunmetal(0.3, false))
  band.position.y = 0.035
  cap.add(band)
  cap.position.y = H + 0.03
  g.add(cap)
  return { group: g, height: H + 0.7 }
}

function womensFlacon(back) {
  const g = new THREE.Group()
  const crystal = glass({ attenuation: '#fff1ec', distance: 4, thickness: 0.55, dispersion: 0.35, key: 'crystal' })
  const body = [[0, 0], [0.37, 0], [0.4, 0.012], [0.415, 0.05], [0.415, 0.88], [0.405, 0.96], [0.37, 1.04], [0.29, 1.1], [0.18, 1.14], [0.15, 1.15], [0, 1.15]]
  g.add(new THREE.Mesh(fluted(body, { flutes: 28, depth: 0.05, flatFrom: 0.05, flatTo: 0.93 }), crystal))
  const B = 0.2
  const T = 0.84
  const liq = liquid(back, {
    shape: 1,
    half: new THREE.Vector3(0.335, (T - B) / 2, 0.335),
    centre: new THREE.Vector3(0, (T - B) / 2, 0),
    tint: '#f2b49f',
    absorb: 1.1,
    glow: 0.13,
    top: T - B,
    hi: '#ffe9df',
  })
  const l = new THREE.Mesh(turned([[0, 0], [0.335, 0], [0.335, T - B], [0, T - B]], 96), liq)
  l.position.y = B
  g.add(l)
  const gold = metal.champagne(0.15)
  g.add(new THREE.Mesh(turned([[0.14, 1.145], [0.19, 1.145], [0.2, 1.16], [0.2, 1.26], [0.19, 1.275], [0.14, 1.275]], 96), gold))
  // The stopper: a cut crystal, nine facets around, catching the light in coloured sparks.
  const gem = glass({ attenuation: '#fff6f3', distance: 5, thickness: 0.4, dispersion: 0.9, ior: 1.62, flat: true, key: 'gem' })
  const stopper = new THREE.Mesh(turned([[0, 1.275], [0.1, 1.275], [0.27, 1.4], [0.31, 1.52], [0.26, 1.68], [0.13, 1.77], [0, 1.79]], 9), gem)
  stopper.rotation.y = 0.2
  g.add(stopper)
  return { group: g, height: 1.8 }
}

// Fallen rose petals (the floral world's petal shells, aged and opened flat).
function petal(mat, { x, z, ry, s = 1, seed = 91, tilt = 0.06, y = 0.012 }) {
  const p = new THREE.Mesh(petalShell({ L: 0.42 * s, W: 0.6, cup: 1.6, bend: -0.2, reflex: 0.45, roll: 6, seed, age: 0.55 }), mat)
  p.rotation.set(-Math.PI / 2 + tilt, 0, 0)
  const holder = new THREE.Group()
  holder.add(p)
  holder.position.set(x, y, z)
  holder.rotation.y = ry
  return holder
}

function basalt(color = '#121110') {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.4, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.3 })
}

export async function build({ renderer, makeComposer }) {
  const camera = new THREE.PerspectiveCamera(20, 0.6, 0.05, 200)
  const mirror = createMirror(0.5)
  const [walnutC, walnutN, walnutR] = await Promise.all([
    loadTexture('black_walnut_veneer_02', 'color', 2048, { repeat: 1 }),
    loadTexture('black_walnut_veneer_02', 'normal', 2048, { repeat: 1 }),
    loadTexture('black_walnut_veneer_02', 'rough', 1024, { repeat: 1 }),
  ])
  const sets = {}

  // ---------- men ----------
  {
    const scene = new THREE.Scene()
    const back = backdropUniforms({ deep: '#040303', mid: '#0d0907', pool: '#d08540', pool2: '#3a2414' })
    scene.add(backdropSphere(back))
    // Product-photography strips: a tall one at left draws the long highlight down the chamfers, a tobacco strip
    // behind at right rims the far edge, a low card from above lifts the cap's top.
    scene.environment = softboxEnv(renderer, {
      sky: '#030202', horizon: '#060504', ground: '#020101',
      panels: [
        { at: [-1, 0.15, 0.55], w: 0.7, h: 7, color: '#fff0de', intensity: 34, soft: 0.2 },
        { at: [-0.5, 0.15, 1], w: 0.35, h: 7, color: '#ffe6cc', intensity: 10, soft: 0.2 },
        { at: [1, 0.2, -0.45], w: 0.45, h: 7, color: '#ffb066', intensity: 18, soft: 0.25 },
        { at: [1, 0.1, -0.05], w: 0.35, h: 7, color: '#fff1e2', intensity: 12, soft: 0.2 },
        { at: [0.1, 1, 0.1], w: 2.2, h: 0.7, color: '#ffffff', intensity: 4, soft: 0.5 },
      ],
    })
    const f = mensFlacon(back)
    f.group.rotation.y = 0.62
    f.group.position.set(0.18, 0, 0.05)
    scene.add(f.group)
    f.group.add(contactShadow(1.3, 0.9, 0.8))
    const upper = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.3, 1.05, 3, 0.012), basalt('#1b1917'))
    upper.position.set(0.32, -0.15, 0.05)
    upper.rotation.y = 0.08
    const lower = new THREE.Mesh(new RoundedBoxGeometry(3.6, 0.38, 2.0, 3, 0.014), basalt('#151312'))
    lower.position.set(-0.45, -0.49, 0.25)
    scene.add(upper, lower)
    // The upper block's top is polished: the bottle stands in its own soft reflection.
    const polish = new THREE.Mesh(new THREE.PlaneGeometry(1.68, 1.03), mirrorSurface(mirror, { color: '#141210', roughness: 0.3, strength: 0.5, blur: 2.2 }))
    polish.rotation.set(-Math.PI / 2, 0, 0.08)
    polish.position.set(0.32, 0.0015, 0.05)
    scene.add(polish)
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), basalt('#080706'))
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -0.68
    scene.add(ground)
    // A wall of walnut battens behind, the grain upright; the raking blade of light steps across them.
    for (const t of [walnutC, walnutN, walnutR]) {
      t.center.set(0.5, 0.5)
      t.rotation = Math.PI / 2
      t.repeat.set(1.6, 0.3)
    }
    const wallMat = new THREE.MeshPhysicalMaterial({ map: walnutC, normalMap: walnutN, roughnessMap: walnutR, color: '#4a403a', roughness: 0.55, normalScale: new THREE.Vector2(0.5, 0.5), clearcoat: 0.3, clearcoatRoughness: 0.4 })
    const wall = battens(8, 7, { material: wallMat, slat: 0.34, gap: 0.014, depth: 0.04 })
    wall.position.set(0, 2.2, -1.7)
    scene.add(wall)
    shadowsOn(scene)
    wall.traverse((o) => (o.castShadow = false))
    const key = keySpot('#ffd6a8', 1, new THREE.Vector3(-3.8, 3.0, 2.4), new THREE.Vector3(0.2, 0.9, 0), { angle: 0.3, penumbra: 0.7 })
    const blade = keySpot('#ffb874', 1, new THREE.Vector3(-4.6, 4.6, 2.4), new THREE.Vector3(0.45, 0.85, -1.7), { angle: 0.42, penumbra: 0.25 })
    blade.map = slitGobo({ width: 0.13, angle: -0.95, soft: 0.06 })
    const rim = new THREE.DirectionalLight('#ffad62', 1)
    rim.position.set(3.2, 2.6, -2.6)
    const fill = new THREE.HemisphereLight('#3a2a1d', '#050403', 0.1)
    // A warm wash on the wall directly behind the bottle: the halo it stands against.
    const wash = new THREE.PointLight('#ffa65e', 0, 3.0, 1.6)
    wash.position.set(0.35, 0.75, -1.5)
    scene.add(key, key.target, blade, blade.target, rim, fill, wash)
    const centre = new THREE.Vector3(0.18, 0.8, 0.05)
    sets.men = {
      scene, back, height: f.height, subject: f.group, mirrorY: 0.0015, mirrorHide: [polish], exposure: 1.25, aperture: 0.003,
      light(lit, cam) {
        key.intensity = 1.2 + 3.8 * lit
        fill.intensity = 0.2 - 0.08 * lit
        blade.intensity = 1.2 + 9.8 * lit
        rim.intensity = 1.6 + 1.2 * lit
        scene.environmentIntensity = 0.85 + 0.35 * lit
        wash.intensity = 1.5 + 7.5 * lit
        const p = behind(cam, centre, back)
        back.uPool.value.set(p.x + 0.02, p.y - 0.05, 0.2, 0.5 + 2.0 * lit)
      },
      pose: { p: { center: [0.12, 0.98, 0], height: 3.0, fill: 0.66, nx: 0.0, ny: 0.14, az: -0.08, el: -0.01, focus: [0.18, 1.0, 0.05] }, b: { center: [0.12, 1.0, 0], height: 2.7, fill: 0.78, nx: 0.3, ny: 0.0, az: 0.0, el: 0.03, focus: [0.18, 1.0, 0.05] } },
    }
  }

  // ---------- women ----------
  {
    const scene = new THREE.Scene()
    // Burgundy-black, a rose-champagne halo directly behind the flacon (its liquid glows from it), no horizon:
    // the lacquer floor fades into the same dark.
    const back = backdropUniforms({ deep: '#080205', mid: '#1e0810', pool: '#f0b49a', pool2: '#7a2a3c' })
    scene.add(backdropSphere(back))
    scene.environment = softboxEnv(renderer, {
      sky: '#050203', horizon: '#0a0406', ground: '#020101',
      panels: [
        { at: [1, 0.35, 0.55], w: 0.9, h: 7, color: '#ffeadb', intensity: 26, soft: 0.25 },
        { at: [-1, 0.2, 0.35], w: 0.6, h: 7, color: '#ffc2c6', intensity: 14, soft: 0.25 },
        { at: [0, 0.2, -1], w: 3, h: 3, color: '#ffcbb4', intensity: 4, soft: 0.8 },
        { at: [0.2, 1, 0.3], w: 2, h: 0.8, color: '#fff3ea', intensity: 6, soft: 0.5 },
      ],
    })
    const f = womensFlacon(back)
    f.group.position.set(0.22, 0, -0.1)
    f.group.rotation.y = 0.3
    scene.add(f.group)
    f.group.add(contactShadow(1.1, 1.1, 0.75))
    const glow = causticGlow(1.5, 0.8, new THREE.Color('#ff9f88'), 0.0)
    glow.position.set(0.45, 0.004, 0.45)
    glow.rotation.z = 0.35
    scene.add(glow)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), mirrorSurface(mirror, { color: '#070204', roughness: 0.16, strength: 0.4, blur: 2.4, lit: false, fade: { back, centre: new THREE.Vector3(0.2, 0, 0), reach: [1.8, 5.5] } }))
    floor.rotation.x = -Math.PI / 2
    scene.add(floor)
    // One rose lying on its side in the foreground, soft in the lens; two fallen petals.
    const pm = petalMaterial()
    pm.color.set('#c99a9c')
    const { head } = roseHead(pm, 0.62)
    head.add(calyx(0.62))
    const rose = new THREE.Group()
    rose.add(head)
    head.rotation.set(1.45, 0, 0.3)
    rose.position.set(-0.55, 0.19, 2.1)
    rose.rotation.y = 1.1
    scene.add(rose)
    // On the wide bands the words take the left: the rose lies to the right of the flacon instead.
    const roseAt = { p: [-0.55, 0.19, 2.1, 1.1], b: [1.15, 0.19, 1.2, -0.6] }
    for (const spec of [
      { x: 0.95, z: 0.35, ry: 2.2, s: 0.9, seed: 92 },
      { x: -0.05, z: 0.55, ry: -0.9, s: 0.8, seed: 94 },
    ]) scene.add(petal(pm, spec))
    shadowsOn(scene)
    floor.castShadow = false
    const key = keySpot('#ffe6cc', 1, new THREE.Vector3(3.0, 4.2, 2.2), new THREE.Vector3(0.25, 0.8, -0.1), { angle: 0.26, penumbra: 1 })
    const rimL = keySpot('#ffa3b4', 1, new THREE.Vector3(-3.2, 2.4, -2.4), new THREE.Vector3(0, 0.8, 0.3), { angle: 0.5, penumbra: 0.9 })
    const back2 = new THREE.PointLight('#ffb59a', 0, 3.5, 1.5)
    back2.position.set(0.3, 0.9, -1.4)
    const fill = new THREE.HemisphereLight('#4a2030', '#050203', 0.1)
    scene.add(key, key.target, rimL, rimL.target, back2, fill)
    const centre = new THREE.Vector3(0.22, 0.65, -0.1)
    sets.women = {
      scene, back, height: f.height, subject: f.group, mirrorY: 0, mirrorHide: [floor], exposure: 1.1, aperture: 0.009,
      layout(orient) {
        const [x, y, z, ry] = roseAt[orient]
        rose.position.set(x, y, z)
        rose.rotation.y = ry
      },
      light(lit, cam) {
        key.intensity = 0.5 + 3.3 * lit
        rimL.intensity = 1.4 + 2.6 * lit
        back2.intensity = 1 + 6 * lit
        fill.intensity = 0.16 - 0.06 * lit
        scene.environmentIntensity = 0.6 + 0.6 * lit
        glow.material.opacity = 0.12 + 0.35 * lit
        const p = behind(cam, centre, back)
        back.uPool.value.set(p.x + 0.02, p.y + 0.04, 0.17, 0.18 + 0.64 * lit)
        back.uPool2.value.set(p.x - 0.05, p.y + 0.15, 0.42, 0.04 + 0.05 * lit)
      },
      pose: {
        p: { center: [0.12, 0.85, 0.2], height: 2.6, fill: 0.6, nx: 0, ny: 0.16, az: -0.16, el: 0.09, focus: [0.22, 0.85, -0.1] },
        b: { center: [0.5, 0.85, 0.2], height: 2.2, fill: 0.8, nx: 0.38, ny: 0.0, az: -0.1, el: 0.08, focus: [0.22, 0.85, -0.1] },
      },
    }
  }

  // ---------- everything ----------
  {
    const scene = new THREE.Scene()
    const back = backdropUniforms({ deep: '#060404', mid: '#140d0b', pool: '#d08a4a', pool2: '#e0a08e' })
    scene.add(backdropSphere(back))
    scene.environment = softboxEnv(renderer, {
      sky: '#040303', horizon: '#090706', ground: '#020101',
      panels: [
        { at: [-1, 0.2, 0.5], w: 0.8, h: 7, color: '#ffe4c4', intensity: 28, soft: 0.22 },
        { at: [1, 0.3, 0.5], w: 0.8, h: 7, color: '#ffe9e0', intensity: 22, soft: 0.25 },
        { at: [-0.9, 0.2, -0.6], w: 0.4, h: 7, color: '#ffae66', intensity: 12, soft: 0.25 },
        { at: [0.9, 0.2, -0.6], w: 0.4, h: 7, color: '#ffa8b6', intensity: 12, soft: 0.25 },
        { at: [0, 1, 0.2], w: 2.4, h: 0.8, color: '#ffffff', intensity: 4, soft: 0.5 },
      ],
    })
    const atm = atmosphereUniforms()
    const house = await buildBottle(atm)
    // Two levels of basalt: the house bottle raised at the back, the two flacons forward on the long slab.
    const riser = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.42, 1.1, 3, 0.012), basalt('#171513'))
    riser.position.set(0.0, 0.21, -0.7)
    riser.rotation.y = -0.06
    scene.add(riser)
    const riserTop = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 1.08), mirrorSurface(mirror, { color: '#13110f', roughness: 0.32, strength: 0.4, blur: 2.4 }))
    riserTop.rotation.set(-Math.PI / 2, 0, -0.06)
    riserTop.position.set(0.0, 0.4215, -0.7)
    scene.add(riserTop)
    house.group.scale.setScalar(0.86)
    house.group.position.set(0.0, 0.42, -0.75)
    house.bottle.rotation.y = -0.22
    house.group.add(contactShadow(1.7, 1.1, 0.75))
    scene.add(house.group)
    const m = mensFlacon(back)
    m.group.scale.setScalar(0.92)
    m.group.position.set(-0.85, 0, 0.55)
    m.group.rotation.y = 0.7
    m.group.add(contactShadow(1.3, 0.9, 0.8))
    const w = womensFlacon(back)
    w.group.scale.setScalar(0.95)
    w.group.position.set(1.3, 0, 0.3)
    w.group.rotation.y = 0.25
    w.group.add(contactShadow(1.1, 1.1, 0.75))
    scene.add(m.group, w.group)
    const slab = new THREE.Mesh(new RoundedBoxGeometry(7, 0.5, 4, 3, 0.014), basalt('#100f0e'))
    slab.position.set(0, -0.25, 0.6)
    scene.add(slab)
    const slabTop = new THREE.Mesh(new THREE.PlaneGeometry(6.97, 3.97), mirrorSurface(mirror, { color: '#0f0d0c', roughness: 0.34, strength: 0.4, blur: 2.6, fade: { back, centre: new THREE.Vector3(0, 0, 0), reach: [2.2, 3.4] } }))
    slabTop.rotation.x = -Math.PI / 2
    slabTop.position.set(0, 0.0015, 0.6)
    scene.add(slabTop)
    const pm = petalMaterial()
    for (const spec of [
      { x: 1.55, z: 0.75, ry: 2.4, s: 0.85, seed: 91 },
      { x: 0.4, z: 1.05, ry: -0.8, s: 0.75, seed: 93 },
    ]) scene.add(petal(pm, spec))
    shadowsOn(scene)
    slabTop.castShadow = false
    riserTop.castShadow = false
    const keyL = keySpot('#ffcf9c', 1, new THREE.Vector3(-4.2, 3.6, 2.8), new THREE.Vector3(-0.5, 0.9, 0), { angle: 0.36, penumbra: 0.85 })
    const keyR = keySpot('#ffe0cc', 1, new THREE.Vector3(4.0, 4.4, 3.2), new THREE.Vector3(0.6, 0.8, 0), { angle: 0.36, penumbra: 1 })
    const washL = new THREE.PointLight('#ffa860', 0, 3.4, 1.6)
    washL.position.set(-0.9, 1.6, -2.2)
    const washR = new THREE.PointLight('#ffa898', 0, 3.4, 1.6)
    washR.position.set(0.9, 1.6, -2.2)
    const fill = new THREE.HemisphereLight('#3a2a1d', '#050403', 0.12)
    scene.add(keyL, keyL.target, keyR, keyR.target, washL, washR, fill)
    const cm = new THREE.Vector3(-0.85, 0.75, 0.55)
    const cw = new THREE.Vector3(1.3, 0.55, 0.3)
    const pa = new THREE.Vector2()
    sets.everything = {
      scene, back, atm, house, height: 2.3, subject: house.group, mirrorY: 0.0015, mirrorHide: [slabTop, riserTop], exposure: 1.2, aperture: 0.0025,
      // Two mirrors would need two passes: the long slab reflects; the riser's top shares its pass (close enough at this height).
      light(lit, cam) {
        keyL.intensity = 0.5 + 3.1 * lit
        keyR.intensity = 0.45 + 2.9 * lit
        washL.intensity = 0.8 + 4.2 * lit
        washR.intensity = 0.8 + 4.2 * lit
        fill.intensity = 0.16 - 0.06 * lit
        scene.environmentIntensity = 0.6 + 0.6 * lit
        behind(cam, cm, back, pa)
        back.uPool.value.set(pa.x, pa.y + 0.03, 0.17, 0.16 + 0.7 * lit)
        behind(cam, cw, back, pa)
        back.uPool2.value.set(pa.x, pa.y + 0.03, 0.17, 0.16 + 0.64 * lit)
        // The house bottle's liquid reads the stage atmosphere: its warm pool sits behind it.
        atm.uPoolAt.value.set(0, 0.35, 0.55)
      },
      pose: {
        p: { center: [0.22, 0.9, 0], height: 3.4, fill: 0.5, nx: 0, ny: 0.14, az: 0.22, el: 0.2, focus: [-0.2, 0.9, 0.2] },
        b: { center: [0.22, 0.9, 0], height: 2.7, fill: 0.7, nx: 0.33, ny: 0.0, az: 0.22, el: 0.16, focus: [-0.2, 0.9, 0.2] },
      },
    }
  }

  const comps = Object.fromEntries(Object.entries(sets).map(([k, s]) => [k, makeComposer(s.scene, camera, { bloom: true, dof: true })]))
  let active = 'men'
  const v = new THREE.Vector3()

  function render() {
    const s = sets[active]
    syncCam(camera, s.back)
    if (s.atm) viewAngles(camera, s.atm.uCam.value)
    s.house?.update()
    updateLiquids(s.scene)
    if (s.mirrorY !== undefined) {
      mirror.uniforms.uMirrorOn.value = 1
      mirror.render(renderer, s.scene, camera, s.mirrorY, s.mirrorHide)
    } else mirror.uniforms.uMirrorOn.value = 0
    comps[active].composer.render(1 / 60)
  }

  const shots = {}
  for (const name of Object.keys(sets)) {
    for (const orient of ['p', 'b']) {
      for (const [state, lit] of [['rest', 0], ['lit', 1]]) {
        shots[`${name}-${orient}-${state}`] = async (opts = {}) => {
          active = name
          const s = sets[name]
          const p = { ...s.pose[orient], ...(opts.pose ?? {}) }
          camera.fov = orient === 'p' ? 20 : 24
          camera.updateProjectionMatrix()
          frameCam(camera, v.fromArray(p.center), p.height, p.fill, p.nx, p.ny, p.az, p.el)
          syncCam(camera, s.back)
          s.layout?.(orient)
          s.light(opts.lit ?? lit, camera)
          const c = comps[name]
          c.finish.uVignette.value = 0.38
          c.finish.uExposure.value = opts.exposure ?? s.exposure ?? 1
          // The words sit low on the portrait plates and at the left of the bands: the light falls away there.
          if (orient === 'p') c.finish.uFallDir.value.set(0, -1)
          else c.finish.uFallDir.value.set(-1, -0.2)
          c.finish.uFall.value = opts.fall ?? 0.55
          c.finish.uFallShift.value = orient === 'p' ? -0.25 : -0.1
          c.finish.uFallSoft.value = 0.35
          if (c.bokeh) {
            c.bokeh.enabled = true
            camera.updateMatrixWorld()
            c.bokeh.uniforms.focus.value = camera.position.distanceTo(v.fromArray(p.focus))
            c.bokeh.uniforms.aperture.value = opts.aperture ?? s.aperture ?? 0.0004
            c.bokeh.uniforms.maxblur.value = 0.012
          }
          if (c.bloom) {
            c.bloom.strength = 0.12
            c.bloom.threshold = 0.9
          }
        }
      }
    }
  }

  return {
    camera,
    mirror,
    comp: { setSize: (w, h, dpr) => Object.values(comps).forEach((c) => c.setSize(w, h, dpr)) },
    render,
    shots,
    sets,
  }
}
