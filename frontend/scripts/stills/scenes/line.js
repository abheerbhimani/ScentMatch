import * as THREE from 'three'
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { rng } from '../../../src/three/assets.js'
import { contactShadow, createMirror, keySpot, softboxEnv } from '../../../src/three/stage.js'
import { behind, backdropSphere, backdropUniforms, glass, lacquer, liquid, metal, mirrorSurface, slab, syncCam, turned, twist, updateLiquids } from '../kit.js'

// Question 12, "When choosing something new, are you more likely to pick something familiar or something unusual?":
// one long basalt ledge in a gallery, seen as four frames that join edge to edge. In each frame a row of the same
// classic flacon recedes into the dark, and the one in front departs further from it:
//   a  "Something familiar that I know works": the same flacon again.
//   b  "Mostly familiar with a small twist": the same flacon, its body turned through a gentle twist.
//   c  "Something new but not extreme": a new form, still classic: a round flask with a gold stopper.
//   d  "The most unusual option available": a cut crystal, irregular and leaning, a gold stopper set off its axis.
// Each frame is a sub-view of one wide camera (setViewOffset), so the four join exactly. `rest` is the gallery's low
// light; `lit` brings a frame's own light up (what choosing it does). All modelled for ScentMatch.

const SPACING = 2.4
const XS = [-1.5, -0.5, 0.5, 1.5].map((k) => k * SPACING)

function classic(back, { twisted = 0 } = {}) {
  const g = new THREE.Group()
  const W = 0.6
  const D = 0.34
  const H = 0.92
  const BASE = 0.2
  const TOP = 0.7
  let body = slab(W, D, H, 0.05, 0.03)
  let liq = slab(W - 0.12, D - 0.12, TOP - BASE, 0.03, 0.015, 3)
  if (twisted) {
    body = twist(body, twisted)
    liq = twist(liq, twisted, -BASE)
  }
  g.add(new THREE.Mesh(body, glass({ attenuation: '#efe9df', distance: 3, thickness: 0.4, dispersion: 0.2, base: BASE, baseGlow: '#f0c27a', baseAmount: 0.05, key: 'line-glass' })))
  const l = new THREE.Mesh(
    liq,
    liquid(back, { shape: 0, half: new THREE.Vector3(W / 2 - 0.06, (TOP - BASE) / 2, D / 2 - 0.06), centre: new THREE.Vector3(0, (TOP - BASE) / 2, 0), tint: '#efcf98', absorb: 1.0, glow: 0.14, top: TOP - BASE }),
  )
  l.position.y = BASE
  g.add(l)
  const gold = metal.antiqueGold(0.2)
  const collar = new THREE.Mesh(turned([[0, 0], [0.12, 0], [0.125, 0.01], [0.125, 0.08], [0.115, 0.09], [0, 0.09]], 64), gold)
  collar.position.y = H
  g.add(collar)
  const cap = new THREE.Mesh(turned([[0, 0], [0.17, 0], [0.18, 0.012], [0.18, 0.4], [0.17, 0.412], [0, 0.414]], 96), lacquer())
  cap.position.y = H + 0.02
  if (twisted) cap.rotation.y = twisted * H
  g.add(cap)
  return g
}

// A round flask standing on its rim: a thick disc of glass, filled, a short neck and a gold ball stopper.
function flask(back) {
  const g = new THREE.Group()
  const R = 0.5
  const Tk = 0.28
  // Turned about its own axis (y in its frame), then stood up so that axis points at the camera.
  const prof = []
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI - Math.PI / 2
    prof.push([R - Tk / 2 + Math.cos(a) * (Tk / 2), Math.sin(a) * (Tk / 2)])
  }
  const disc = new THREE.Group()
  const shell = turned([[0, -Tk / 2], ...prof, [0, Tk / 2]], 160)
  disc.add(new THREE.Mesh(shell, glass({ attenuation: '#efe9df', distance: 3, thickness: 0.35, dispersion: 0.25, key: 'line-flask' })))
  const Ri = R - 0.06
  const l = new THREE.Mesh(
    turned([[0, -Tk / 2 + 0.05], [Ri - 0.04, -Tk / 2 + 0.05], [Ri, -Tk / 2 + 0.09], [Ri, Tk / 2 - 0.09], [Ri - 0.04, Tk / 2 - 0.05], [0, Tk / 2 - 0.05]], 128),
    liquid(back, { shape: 1, half: new THREE.Vector3(Ri, Tk / 2 - 0.05, Ri), centre: new THREE.Vector3(0, 0, 0), tint: '#efcf98', absorb: 1.0, glow: 0.14, top: 99, edgeFrom: 0.7 }),
  )
  disc.add(l)
  disc.rotation.x = Math.PI / 2
  disc.position.y = R
  g.add(disc)
  const gold = metal.antiqueGold(0.18)
  const neck = new THREE.Mesh(turned([[0, 0], [0.08, 0], [0.085, 0.01], [0.085, 0.09], [0, 0.09]], 64), gold)
  neck.position.y = R * 2 - 0.02
  g.add(neck)
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 64, 32), gold)
  ball.position.y = R * 2 + 0.17
  g.add(ball)
  return g
}

// A cut crystal: an irregular hull of facets, taller than it is wide, leaning; its stopper off the axis.
function crystal(back) {
  const g = new THREE.Group()
  const r = rng(12)
  const pts = []
  for (let i = 0; i < 110; i++) {
    const y = r() * 1.15
    const k = 0.42 * (1 - Math.pow(Math.abs(y / 1.15 - 0.42) / 0.58, 2) * 0.55)
    const a = r() * Math.PI * 2
    pts.push(new THREE.Vector3(Math.cos(a) * k * (0.7 + 0.3 * r()), y, Math.sin(a) * k * 0.62 * (0.7 + 0.3 * r())))
  }
  pts.push(new THREE.Vector3(0.05, 1.18, 0), new THREE.Vector3(0, 0, 0))
  const hull = new ConvexGeometry(pts)
  // Filled, as the others are: a smaller hull of champagne liquid inside the facets.
  const inner = new ConvexGeometry(pts.map((p) => new THREE.Vector3(p.x * 0.72, 0.12 + p.y * 0.62, p.z * 0.72)))
  inner.computeBoundingBox()
  const bb = inner.boundingBox
  const half = bb.getSize(new THREE.Vector3()).multiplyScalar(0.5)
  g.add(new THREE.Mesh(inner, liquid(back, { shape: 0, half, centre: bb.getCenter(new THREE.Vector3()), tint: '#efcf98', absorb: 1.0, glow: 0.14, top: bb.max.y, edgeFrom: 0.6 })))
  const stone = new THREE.Mesh(hull, glass({ attenuation: '#f8f4ee', distance: 6, thickness: 0.45, dispersion: 0.7, ior: 1.56, flat: true, env: 2.6, key: 'line-crystal' }))
  g.add(stone)
  const gold = metal.antiqueGold(0.18)
  const stopper = new THREE.Mesh(turned([[0, 0], [0.09, 0], [0.11, 0.06], [0.06, 0.2], [0.012, 0.32], [0, 0.33]], 7), gold)
  stopper.material.flatShading = true
  stopper.position.set(0.05, 1.15, 0)
  stopper.rotation.z = -0.35
  g.add(stopper)
  g.rotation.z = 0.16
  g.position.x = -0.06
  return g
}

export async function build({ renderer, makeComposer }) {
  const camera = new THREE.PerspectiveCamera(10, 3.2, 0.1, 300)
  const scene = new THREE.Scene()
  const mirror = createMirror(0.5)
  const back = backdropUniforms({ deep: '#040404', mid: '#0c0b0a', pool: '#e8b878', pool2: '#000000' })
  back.uPool.value.set(0, 0.05, 0.9, 0.18)
  scene.add(backdropSphere(back))
  scene.environment = softboxEnv(renderer, {
    sky: '#040303', horizon: '#080605', ground: '#020101',
    panels: [
      { at: [-1, 0.3, 0.55], w: 0.6, h: 7, color: '#fff3e6', intensity: 48, soft: 0.2 },
      { at: [-0.45, 0.25, 1], w: 0.3, h: 7, color: '#ffffff', intensity: 16, soft: 0.2 },
      { at: [1, 0.3, 0.5], w: 0.5, h: 7, color: '#f6f3ee', intensity: 34, soft: 0.2 },
      { at: [0.9, 0.3, -0.5], w: 0.4, h: 7, color: '#ffd2a0', intensity: 18, soft: 0.25 },
      { at: [0, 1, 0.3], w: 3, h: 0.8, color: '#ffffff', intensity: 8, soft: 0.5 },
      { at: [0, 0.2, -1], w: 4, h: 2, color: '#ffd9b0', intensity: 2, soft: 0.8 },
    ],
  })

  // The ledge: one long honed basalt block, its top polished.
  const ledge = new THREE.Mesh(new RoundedBoxGeometry(SPACING * 4 + 4, 2.4, 2.2, 3, 0.012), new THREE.MeshPhysicalMaterial({ color: '#141210', roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.32 }))
  ledge.position.set(0, -1.2, 0.1)
  scene.add(ledge)
  const top = new THREE.Mesh(new THREE.PlaneGeometry(SPACING * 4 + 3.97, 2.17), mirrorSurface(mirror, { color: '#0b0a09', roughness: 0.22, strength: 0.8, blur: 1.4, lit: false }))
  top.rotation.x = -Math.PI / 2
  top.position.set(0, 0.0015, 0.1)
  scene.add(top)

  // A wall of dark plaster behind: choosing a row puts a warm halo on it, directly behind that row.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(SPACING * 4 + 6, 6), new THREE.MeshStandardMaterial({ color: '#1e1c1a', roughness: 0.9 }))
  wall.position.set(0, 2.2, -1.25)
  wall.receiveShadow = true
  scene.add(wall)

  // Four rows: two of the classic flacon receding behind, the one in front departing further each frame.
  const fronts = [classic(back), classic(back, { twisted: 0.95 }), flask(back), crystal(back)]
  const groups = XS.map((x, i) => {
    const g = new THREE.Group()
    g.position.x = x
    for (const [dx, dz] of [[-0.62, -0.62], [-0.2, -0.2]]) {
      const c = classic(back)
      c.position.set(dx, 0, dz)
      c.rotation.y = 0.32
      c.add(contactShadow(0.9, 0.6, 0.7))
      g.add(c)
    }
    const f = fronts[i]
    f.position.x += 0.34
    f.position.z = 0.36
    f.rotation.y += i === 2 ? -0.5 : 0.32
    f.add(contactShadow(1.0, 0.7, 0.75))
    g.add(f)
    scene.add(g)
    return g
  })
  scene.traverse((o) => {
    if (o.isMesh && !o.material.transparent) o.castShadow = o.receiveShadow = true
  })
  top.castShadow = false

  // The gallery's low light over the whole ledge, and one light per frame (what choosing it brings up).
  const gallery = keySpot('#ffe8cf', 0.6, new THREE.Vector3(-3, 7, 6), new THREE.Vector3(0, 0.4, 0), { angle: 0.7, penumbra: 1 })
  const rim = new THREE.DirectionalLight('#ffd8b0', 0.8)
  rim.position.set(2, 3, -4)
  const fill = new THREE.HemisphereLight('#3a2a1d', '#050403', 0.12)
  scene.add(gallery, gallery.target, rim, fill)
  // Uplights hidden behind each row, aimed at the wall: a halo that stays inside its own frame and never shows in the glass.
  const halos = XS.map((x) => {
    const h = new THREE.SpotLight('#ffb878', 0, 3, 0.55, 1, 1.4)
    h.position.set(x + 0.15, 0.05, -1.0)
    h.target.position.set(x + 0.15, 1.0, -1.25)
    scene.add(h, h.target)
    return h
  })
  const frameLights = XS.map((x) => {
    const l = keySpot('#ffe6c8', 0, new THREE.Vector3(x - 1.4, 4.6, 3.4), new THREE.Vector3(x + 0.2, 0.45, 0.2), { angle: 0.19, penumbra: 0.85 })
    scene.add(l, l.target)
    return l
  })

  const comp = makeComposer(scene, camera, { bloom: true, dof: true })
  const v = new THREE.Vector3()
  // The full panorama is four 4:5 frames side by side.
  const FULL = { w: 4 * 800, h: 800 }

  function pose() {
    camera.fov = 4.25
    camera.aspect = FULL.w / FULL.h
    camera.position.set(0, 6.4, 30)
    camera.lookAt(0, 0.68, 0)
    camera.updateProjectionMatrix()
  }

  const shots = {}
  for (let i = 0; i < 4; i++) {
    for (const state of ['rest', 'lit']) {
      shots[`${'abcd'[i]}-${state}`] = async () => {
        pose()
        // This frame's quarter of the panorama, at the size asked for.
        // (The camera keeps the panorama's aspect: the view offset crops it.)
        camera.setViewOffset(FULL.w, FULL.h, i * (FULL.w / 4), 0, FULL.w / 4, FULL.h)
        camera.updateProjectionMatrix()
        frameLights.forEach((l, k) => (l.intensity = state === 'lit' && k === i ? 9 : 0))
        halos.forEach((l, k) => (l.intensity = state === 'lit' && k === i ? 16 : 0.8))
        // Backlit: the chosen row's liquids glow from the halo behind them.
        syncCam(camera, back)
        const p = behind(camera, v.set(XS[i] + 0.1, 0.45, -0.2), back)
        back.uPool.value.set(p.x, p.y, 0.3, state === 'lit' ? 1.5 : 0.7)
        gallery.intensity = state === 'lit' ? 0.35 : 0.6
        scene.environmentIntensity = 0.8
        comp.finish.uVignette.value = 0
        comp.finish.uFall.value = 0
        comp.finish.uExposure.value = 1.2
        if (comp.bokeh) {
          comp.bokeh.enabled = true
          comp.bokeh.uniforms.focus.value = camera.position.distanceTo(v.set(XS[i] + 0.3, 0.5, 0.36))
          comp.bokeh.uniforms.aperture.value = 0.0012
          comp.bokeh.uniforms.maxblur.value = 0.006
        }
        if (comp.bloom) {
          comp.bloom.strength = 0.12
          comp.bloom.threshold = 0.9
        }
      }
    }
  }

  return {
    camera,
    mirror,
    comp,
    render() {
      syncCam(camera, back)
      updateLiquids(scene)
      mirror.uniforms.uMirrorOn.value = 1
      mirror.render(renderer, scene, camera, 0.0015, [top])
      comp.composer.render(1 / 60)
    },
    shots,
    groups,
  }
}
