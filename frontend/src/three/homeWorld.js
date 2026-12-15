import * as THREE from 'three'
import { FAMILIES, STUDIO_ATM } from '../families.js'
import { damp, disposeTree, loadTexture, studioEnvironment } from './assets.js'
import { buildBottle, NOZZLE, PRESS_TRAVEL } from './bottle.js'
import { createMist, sprayPress } from './mist.js'
import { makeComposer } from './post.js'
import { atmosphereUniforms, backdropPoint, causticGlow, contactShadow, createBackdrop, createFloor, createMirror, keySpot, paletteMix, viewAngles, weightsFor } from './stage.js'
import { WORLD_BUILDERS } from './worlds/index.js'
import { createRig } from './rig.js'
import { openGobo } from './worlds/common.js'

// The homepage film (DESIGN.md → Layout → Homepage). One scene holds the bottle act and the six family
// worlds; they share the stage (backdrop and floor) and one rig of lights. Nothing here reads the DOM:
// the page writes into `rig` (GSAP scrubs the bottle beats; the families' position comes from the
// chapters' places on the page) and every frame draws the state the rig describes, so any scroll
// position, forward or backward, fast or slow, always shows the same picture.
//
// Scene isolation (the rule every frame enforces): exactly one family world is drawn at any moment. A
// transition between two families is a bridge with its swap at the midpoint: the leaving world plays its
// exit (the camera moves in, its own objects stay on its own set), the bridge covers the frame (the camera
// sinks under water, surfaces, or pulls focus through the light), the arriving world is switched on under
// it and settles as the bridge clears. No world's objects can appear in another's frame, whatever the
// scroll speed or direction.
//
// With `only` (a family index) the same stage shows that one world and no bottle: the result's reveal. It
// comes up from the page's ground as the camera settles, once; `rig.chapter` (0..1) still drifts the camera.

const sph = (az, el) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
const ease = (t) => t * t * (3 - 2 * t)
const easeOut = (t) => 1 - Math.pow(1 - t, 3)
const SWAP = 0.5

// What carries each world into the next (index i is the transition from family i to i + 1). kind 1: the
// camera sinks below the surface; 2: it rises through it; 3: a focus pull through the light, `tint` the
// colour the frame passes through at the swap, `glow` how much that light blooms.
const BRIDGES = [
  { kind: 1 },
  { kind: 2 },
  { kind: 3, tint: '#1a0c08', amount: 0.82, glow: 0.0 },
  { kind: 3, tint: '#b8601a', amount: 0.62, glow: 0.42 },
  { kind: 3, tint: '#24110a', amount: 0.8, glow: 0.1 },
]

// The camera's moves on leaving and arriving, unless a world names its own: it leans in as a world ends,
// and arrives from a little higher and wider, settling down into the hold.
const EXIT = { fill: 0.45, el: 0.03, az: 0.07 }
const ENTRY = { fill: -0.2, el: 0.08, az: -0.09 }

// Place `camera` so a subject of `height` centred at `center` fills `fill` of the view height and appears at
// normalised screen position (nx, ny), seen from azimuth/elevation (az, el). Works for any aspect.
export function frame(camera, center, height, fill, nx, ny, az, el) {
  const half = THREE.MathUtils.degToRad(camera.fov) / 2
  const dist = height / (fill * 2 * Math.tan(half))
  const dir = sph(az, el)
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

export function createHomeWorld({ rig = createRig(), onWorldsProgress, only = null } = {}) {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 140)
  const atm = atmosphereUniforms()
  const weights = new Array(7).fill(0)
  const worlds = new Array(6).fill(null)
  let bottle = null
  let mist = null
  let comp = null
  let floor = null
  let mirror = null
  let studioEnv = null
  let engineRef = null
  let disposed = false
  let reveal = only === null ? 1 : 0
  let shownWorld = -2
  const smooth = { family: -1, chapter: 0 }
  // Reduced motion switches worlds at the middle of the screen with a short dip through the dark.
  const dip = { shown: -2, t: 1 }

  // The light rig shared by every world: switched by intensity and colour, never added or removed, so no
  // material ever recompiles mid-film.
  const key = keySpot('#ffe7c7', 2.4, new THREE.Vector3(-3.4, 5.2, 3.6), new THREE.Vector3(0.2, 0.7, 0))
  const rim = new THREE.DirectionalLight('#fff1dc', 1.3)
  rim.position.set(3.6, 2.6, -3.4)
  const accent = new THREE.PointLight('#ffb25c', 0, 6, 1.6)
  accent.position.set(0, 0.6, -0.8)
  const fill = new THREE.HemisphereLight('#3a2a1d', '#050403', 0.25)
  scene.add(key, key.target, rim, accent, fill)

  const fogColor = new THREE.Color(STUDIO_ATM.deep)
  scene.fog = new THREE.FogExp2(fogColor, 0.0)

  const controller = {
    rig,
    scene,
    camera,
    get worlds() {
      return worlds
    },
    // Which world is drawn this frame (-1 the bottle, -2 none yet): tests read it to prove isolation.
    get current() {
      return shownWorld
    },
    async load(engine) {
      engineRef = engine
      studioEnv = await studioEnvironment()
      scene.environment = studioEnv
      scene.environmentIntensity = 1.0
      scene.environmentRotation.set(0, 4.7, 0)
      engine.renderer.localClippingEnabled = true
      scene.add(createBackdrop(atm))
      if (engine.tier.name === 'high') mirror = createMirror(0.55)
      floor = createFloor(atm, { mirror })
      scene.add(floor.mesh)
      key.map = openGobo()
      key.shadow.mapSize.set(engine.tier.shadow, engine.tier.shadow)
      key.shadow.camera.near = 1
      key.shadow.camera.far = 16
      if (only === null) await addBottle()
      comp = makeComposer(engine, scene, camera, { dof: engine.tier.dof && only === null })
      if (only !== null) {
        rig.dive = 1
        rig.family = only
        await Promise.all([loadWorld(only), loadFloor()])
      } else {
        // The first world must be ready before the dive surfaces in it; the rest arrive in order behind it.
        await loadWorld(0)
        ;(async () => {
          await loadFloor()
          for (let i = 1; i < 6 && !disposed; i++) await loadWorld(i).catch((err) => console.error(`[world ${i}]`, err))
        })()
      }
      await engine.renderer.compileAsync(scene, camera)
    },
    resize(w, h, dpr) {
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      comp?.setSize(w, h, dpr)
      mirror?.setSize(w, h, dpr)
    },
    frame({ dt, time, reduced }) {
      atm.uTime.value = reduced ? 12 : time
      const portrait = camera.aspect < 0.9
      // The families' position eases toward what the page asks for: a fast fling plays the worlds as a
      // quick fast-forward rather than a jump. It settles exactly, so a hold is a hold.
      smooth.family = reduced ? Math.round(rig.family) : damp(smooth.family, rig.family, 0.34, dt)
      smooth.chapter = damp(smooth.chapter, rig.chapter, 0.5, dt)
      if (Math.abs(smooth.family - rig.family) < 0.0015) smooth.family = rig.family
      const inStudio = only === null && rig.dive < 0.5
      const f = inStudio ? -1 : (only ?? Math.max(0, smooth.family))
      // The reveal (single-world mode): up from the page's ground in about two seconds, eased out.
      if (only !== null) reveal = reduced ? 1 : Math.min(1, reveal + dt / 2.2)

      // The backdrop's light follows the family position, its colour changing under each bridge's swap.
      const fi = Math.min(5, Math.floor(f))
      const ft = f - fi
      const fAtm = f < 0 ? f : fi + ease(THREE.MathUtils.smoothstep(ft, 0.3, 0.7))
      weightsFor(fAtm, weights)
      atm.uW.value = weights
      atm.uStrips.value = inStudio ? rig.strips : 0
      atm.uStripPhase.value = rig.sweep

      let animating = false
      comp.finish.uWipeKind.value = 0
      // The bottle keeps its filmic studio grade; the six worlds use a neutral grade so each material's colour
      // (a rose's crimson, amber's red-gold) reaches the screen as it was chosen. OutputPass reads it per frame.
      engineRef.renderer.toneMapping = inStudio ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping
      atm.uGain.value = 1
      atm.uMedium.value = 0
      atm.uBackFog.value = 0
      if (inStudio) {
        animating = drawStudio(portrait) || animating
      } else {
        animating = drawWorlds(f, smooth.chapter, time, dt, reduced, portrait) || animating
      }

      // The veil: the inside of the liquid as the camera dives (rising to 1 at the swap, then clearing).
      const veil = rig.dive <= 0 || rig.dive >= 1 ? 0 : 1 - Math.abs(rig.dive - 0.5) * 2
      comp.finish.uVeil.value = Math.min(1, veil * 1.35)
      // Reduced motion: a short dip through the dark when the world changes (no travel, no scrubbing).
      if (only === null && reduced) {
        if (dip.shown !== shownWorld) {
          if (dip.shown !== -2) dip.t = 0
          dip.shown = shownWorld
        }
        dip.t = Math.min(1, dip.t + dt / 0.45)
      } else dip.t = 1
      const dipAmt = dip.t < 1 ? 1 - Math.abs(dip.t * 2 - 1) : 0
      comp.finish.uFade.value = only === null ? dipAmt * 0.9 : (1 - reveal) ** 2
      // Words crossing the subject (portrait screens): the room's light comes down while they do.
      comp.finish.uDim.value = inStudio ? 0 : damp(comp.finish.uDim.value, rig.read * 0.86, 0.22, dt)
      comp.finish.uTime.value = time
      const w = shownWorld >= 0 ? worlds[shownWorld] : null
      if (comp.bokeh) {
        // A world may have its own depth of field (a macro still life): `lens` { at: focus point, aperture, maxblur }.
        const lens = !inStudio ? w?.lens : null
        comp.bokeh.enabled = (inStudio && rig.focus > 0.02 && !reduced) || !!lens
        if (comp.bokeh.enabled && inStudio) {
          comp.bokeh.uniforms.focus.value = camera.position.distanceTo(bottle.collar.getWorldPosition(tmpA))
          comp.bokeh.uniforms.aperture.value = 0.00065 * rig.focus
          comp.bokeh.uniforms.maxblur.value = 0.009 * rig.focus
        } else if (lens) {
          camera.updateMatrixWorld()
          comp.bokeh.uniforms.focus.value = -tmpA.fromArray(lens.at).applyMatrix4(camera.matrixWorldInverse).z
          comp.bokeh.uniforms.aperture.value = lens.aperture
          comp.bokeh.uniforms.maxblur.value = lens.maxblur
        }
      }
      // The planar reflection for a world standing on water or a wet surface, drawn before the frame itself.
      if (mirror) {
        const want = w?.mirror && !inStudio
        mirror.uniforms.uMirrorOn.value = want ? 1 : 0
        if (want) {
          camera.updateMatrixWorld()
          mirror.render(engineRef.renderer, scene, camera, w.mirror.y, mirrorHide(w))
        }
      }
      comp.composer.render(dt)
      const settling = Math.abs(smooth.family - rig.family) > 1e-3 || Math.abs(smooth.chapter - rig.chapter) > 1e-3
      return settling || animating || (veil > 0 && veil < 1) || reveal < 1 || dip.t < 1 || !reduced
    },
    dispose() {
      disposed = true
      if (engineRef) engineRef.renderer.toneMapping = THREE.ACESFilmicToneMapping
      comp?.dispose()
      mirror?.dispose()
      for (const w of worlds) w?.dispose?.()
      disposeTree(scene)
    },
  }

  // In the mirror: everything of the world on screen except the surfaces that reflect, and the drops (too small
  // to matter, and each would cost a pass of its own).
  const hideList = []
  function mirrorHide(w) {
    hideList.length = 0
    hideList.push(floor.mesh)
    w.group.traverse((o) => o.userData.noMirror && hideList.push(o))
    return hideList
  }

  async function addBottle() {
    bottle = await buildBottle(atm)
    bottle.group.add(contactShadow(1.7, 1.1, 0.7))
    // Light that has passed through the liquid lands on the stone behind the bottle, away from the key.
    const glow = causticGlow(1.9, 1.0, new THREE.Color('#e0a35a'), 0.32)
    glow.position.set(0.55, 0.004, -0.75)
    glow.rotation.z = -0.35
    bottle.bottle.add(glow)
    const capShadow = contactShadow(0.9, 0.9, 0.0)
    bottle.cap.add(capShadow)
    capShadow.position.y = -bottle.capHome.y + 0.003
    bottle.capShadow = capShadow
    bottle.group.traverse((o) => {
      if (o.isMesh && !o.material.transparent) o.castShadow = true
    })
    scene.add(bottle.group)
    const high = engineRef.tier.name === 'high'
    mist = createMist(atm, high ? {} : { droplets: 20000, jet: 1100, cloud: 240 })
    scene.add(mist.points)
  }

  // The ground's pebbles and walnut, for the worlds that ask for them.
  async function loadFloor() {
    const high = engineRef.tier.name === 'high'
    const [pc, pn, wc, wn] = await Promise.all([
      loadTexture('large_pebbles', 'color', high ? 2048 : 1024),
      loadTexture('large_pebbles', 'normal', 1024),
      loadTexture('black_walnut_veneer_02', 'color', high ? 2048 : 1024),
      loadTexture('black_walnut_veneer_02', 'normal', 1024),
    ]).catch(() => [])
    if (!pc || disposed) return
    floor.uniforms.uPebbleCol.value = pc
    floor.uniforms.uPebbleNor.value = pn
    floor.uniforms.uWoodCol.value = wc
    floor.uniforms.uWoodNor.value = wn
  }

  async function loadWorld(i) {
    if (worlds[i] || disposed) return
    const w = await WORLD_BUILDERS[i]({ atm, scene, engine: engineRef, family: FAMILIES[i], mirror })
    if (disposed) return w.dispose?.()
    // Compile its programs before it joins the scene (with the scene's lights and fog), so its first appearance
    // never stalls the film and it is never drawn before the frame asks for it.
    await engineRef.renderer.compileAsync(w.group, camera, scene).catch(() => {})
    if (disposed) return w.dispose?.()
    w.group.visible = false
    scene.add(w.group)
    worlds[i] = w
    onWorldsProgress?.(worlds.filter(Boolean).length)
  }

  const center = new THREE.Vector3()
  const nozzleAt = new THREE.Vector3()
  const nozzleDir = new THREE.Vector3()
  const bufferSize = new THREE.Vector2()
  const poolTarget = new THREE.Vector3()
  const poolXY = new THREE.Vector2()
  function drawStudio(portrait) {
    const r = rig
    bottle.group.visible = true
    for (const w of worlds) if (w) w.group.visible = false
    shownWorld = -1
    scene.environment = studioEnv
    scene.environmentRotation.set(0, 4.7, 0)
    paletteMix(-1, 'deep', fogColor)
    atm.uFog.value.copy(fogColor)
    scene.fog.color.copy(fogColor)
    setLens(26)
    // Portrait screens set the bottle in the upper half, the type below it. While the mist is in the air the bottle
    // also moves right and the lens widens a little, so the cloud has room to cross the narrow frame.
    const spray = THREE.MathUtils.clamp(r.spray ?? 0, 0, 1)
    const room = portrait ? THREE.MathUtils.smoothstep(spray, 0.02, 0.22) * (1 - THREE.MathUtils.smoothstep(spray, 0.86, 1)) : 0
    const nx = portrait ? r.nx * 0.18 + room * 0.5 : r.nx
    const ny = portrait ? 0.3 + r.ny * 0.4 : r.ny
    const fillAmt = portrait ? r.fill * 0.72 * (1 - 0.3 * room) : r.fill
    center.set(0, r.cy, 0)
    frame(camera, center, r.height, fillAmt, nx, ny, r.az, r.el)
    bottle.bottle.rotation.y = r.rotY
    // The cap lifts straight up off the collar, travels in an arc and sets down on the stone beside the bottle.
    const c = THREE.MathUtils.clamp(r.cap, 0, 1)
    const up = THREE.MathUtils.smoothstep(c, 0, 0.35)
    const travel = THREE.MathUtils.smoothstep(c, 0.3, 1)
    const home = bottle.capHome
    const raised = home.y + up * 0.5
    bottle.cap.position.set(
      home.x + travel * 1.18,
      Math.max(0, THREE.MathUtils.lerp(raised, 0, travel) + Math.sin(travel * Math.PI) * 0.22),
      home.z + travel * 0.52,
    )
    bottle.cap.rotation.z = -Math.sin(travel * Math.PI) * 0.16
    bottle.capShadow.material.opacity = 0.7 * THREE.MathUtils.smoothstep(travel, 0.75, 1)
    bottle.capShadow.position.y = -bottle.cap.position.y + 0.003
    bottle.liquid.uniforms.uLift.value = r.lift * 0.08
    // The spray: the actuator goes down, is held while the mist leaves the nozzle, and comes back up; the mist is
    // drawn from the same progress (rig.spray, scrubbed by the scroll), from the nozzle at its pressed height.
    bottle.actuator.position.y = -PRESS_TRAVEL * sprayPress(spray)
    if (mist) {
      bottle.collar.updateWorldMatrix(true, false)
      nozzleAt.copy(NOZZLE).setY(NOZZLE.y - PRESS_TRAVEL)
      bottle.collar.localToWorld(nozzleAt)
      nozzleDir.set(0, 0, 1).transformDirection(bottle.collar.matrixWorld)
      const scale = engineRef.renderer.getDrawingBufferSize(bufferSize).y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))
      mist.update(spray, nozzleAt, nozzleDir, scale, camera.position.distanceTo(nozzleAt))
    }
    bottle.update()
    viewAngles(camera, atm.uCam.value)
    // The warm pool sits directly behind the bottle, wherever the camera puts it on screen.
    backdropPoint(camera, poolTarget.set(0, 0.7, -0.5), atm.uCam.value, poolXY)
    atm.uPoolAt.value.set(poolXY.x, poolXY.y, 0.55 + Math.min(1.2, r.fill) * 0.35)
    floor.uniforms.uCenter.value.set(0, 0, 0)
    key.color.set('#ffe7c7')
    key.intensity = 2.4
    if (key.map !== openGobo()) key.map = openGobo()
    key.position.set(-3.4, 5.2, 3.6)
    key.target.position.set(0.2, 0.7, 0)
    key.angle = 0.5
    key.penumbra = 0.9
    rim.color.set('#fff1dc')
    rim.position.set(3.6, 2.6, -3.4)
    rim.intensity = 0.9 + r.strips * 0.5
    accent.intensity = 0
    // The beats' words sit low on the side away from the bottle (below it on portrait screens): light falls off
    // there, highlights first, so the glass and its backlight never outshine them.
    if (portrait) comp.finish.uFallDir.value.set(0, -1)
    else comp.finish.uFallDir.value.set(-Math.sign(r.nx) * Math.min(1, Math.abs(r.nx) / 0.25), -0.6)
    comp.finish.uFallShift.value = portrait ? 0.2 : 0
    comp.finish.uFallSoft.value = portrait ? 0.8 : 0.5
    comp.finish.uFall.value = 0
    // The six lights reach the top of the frame: while they cross, the light falls off behind the header, as in the
    // worlds, so its words stay on dark.
    comp.finish.uTopFall.value = 0.9 * r.strips
    comp.finish.uTopSoft.value = 0.7 * r.strips
    comp.finish.uEdge.value = 0
    comp.finish.uExposure.value = 1
    fill.color.set('#3a2a1d')
    fill.groundColor.set('#050403')
    fill.intensity = 0.25
    scene.environmentIntensity = 1.0
    scene.fog.density = 0
    applyFloor(STUDIO_FLOOR)
    return false
  }

  const STUDIO_FLOOR = { tint: '#ffffff' }
  const ca = new THREE.Color()
  function applyFloor(fl) {
    const u = floor.uniforms
    u.uTint.value.set(fl.tint ?? '#ffffff')
    u.uPebble.value = fl.pebble ?? 0
    u.uPebbleScale.value = fl.pebbleScale ?? 0.6
    u.uWood.value = fl.wood ?? 0
    u.uCaustic.value = fl.caustic ?? 0
    if (fl.causticColor) u.uCausticColor.value.set(fl.causticColor)
    u.uWet.value = fl.wet ?? 0
    u.uPool.value = fl.pool ?? 0
    u.uSwell.value = fl.still ? 0 : 1
    u.uDust.value = fl.dust ?? 0
    if (fl.dustColor) u.uDustColor.value.set(fl.dustColor)
    floor.mesh.visible = fl.hidden !== true
    if (!fl.ring) u.uRing.value.w = 0
  }

  const tmpA = new THREE.Vector3()
  const tmpB = new THREE.Vector3()
  function drawWorlds(f, chapter, time, dt, reduced, portrait) {
    if (bottle) bottle.group.visible = false
    if (mist) mist.points.visible = false
    const i = Math.min(5, Math.floor(f))
    const t = i < 5 ? f - i : 0
    // The one world on screen: the leaving one until the bridge's midpoint, the arriving one after it.
    const k = only ?? (t >= SWAP ? i + 1 : i)
    for (let j = 0; j < 6; j++) if (worlds[j]) worlds[j].group.visible = j === k
    const w = worlds[k]
    if (!w) {
      // Not built yet (a very fast fling on a slow connection): the stage's light alone, no stray objects.
      shownWorld = -2
      return true
    }
    shownWorld = k
    const exit = only === null && k === i ? t / SWAP : 0
    const enter = only !== null ? reveal : k === i ? (only === null && i === 0 && rig.dive < 1 ? THREE.MathUtils.smoothstep(rig.dive, 0.5, 1) : 1) : (t - SWAP) / (1 - SWAP)
    const bridge = only === null && t > 0 && t < 1 ? BRIDGES[i] : null
    if (bridge) {
      comp.finish.uWipeKind.value = bridge.kind
      comp.finish.uWipe.value = t
      if (bridge.tint) comp.finish.uWipeTint.value.set(bridge.tint)
      comp.finish.uWipeAmount.value = bridge.amount ?? 0
      comp.finish.uWipeGlow.value = bridge.glow ?? 0
    }

    const animating = w.update({ enter, exit, time, dt, reduced, chapter, portrait, camera }) || false

    // Camera: the world's hold, the gentle drift of its chapter, and the moves out of it and into it.
    const p = portrait ? (w.pose.portrait ?? w.pose) : w.pose
    const X = w.moves?.exit ?? EXIT
    const E = w.moves?.entry ?? ENTRY
    const ex = ease(Math.min(1, exit))
    const en = 1 - easeOut(Math.min(1, enter))
    const drift = (reduced ? 0 : chapter) * (p.drift ?? 0.04)
    const mix = (key0) => (X[key0] ?? 0) * ex + (E[key0] ?? 0) * en
    tmpA.fromArray(p.center)
    if (X.center) tmpA.addScaledVector(tmpB.fromArray(X.center), ex)
    if (E.center) tmpA.addScaledVector(tmpB.fromArray(E.center), en)
    center.copy(tmpA)
    setLens(p.fov ?? 26)
    const settle = only === null ? 1 : 0.92 + 0.08 * (1 - (1 - reveal) ** 3)
    const fillAmt = p.fill * (1 + drift * 0.6) * (1 + mix('fill')) * settle
    frame(camera, center, p.height, fillAmt, p.nx + mix('nx'), p.ny + mix('ny'), p.az + drift + mix('az'), p.el + mix('el'))
    viewAngles(camera, atm.uCam.value)
    floor.uniforms.uCenter.value.copy(center).setY(0)
    backdropPoint(camera, center, atm.uCam.value, poolXY)
    atm.uGlowAt.value.copy(poolXY)

    // Lights, environment and fog: the world's own, switched under the bridge. The key eases down a little as
    // the camera leaves and comes up as it arrives, as a photographer moves the lamp between set-ups.
    const L = w.light
    setLight(key, L.key)
    key.angle = L.key.angle ?? 0.5
    key.penumbra = L.key.penumbra ?? 0.9
    key.target.position.fromArray(L.key.target)
    key.intensity *= (1 - 0.22 * ex) * (1 - 0.4 * en)
    setLight(rim, L.rim)
    setLight(accent, L.accent)
    fill.intensity = L.fill ?? 0.2
    fill.color.set(L.fillSky ?? '#3a2a1d')
    fill.groundColor.set(L.fillGround ?? '#050403')
    if (w.env) {
      scene.environment = w.env
      scene.environmentRotation.set(0, 0, 0)
    } else {
      scene.environment = studioEnv
      scene.environmentRotation.set(0, 4.7, 0)
    }
    scene.environmentIntensity = L.env ?? 0.9
    scene.fog.density = L.fog ?? 0.02
    if (L.fogColor) fogColor.set(L.fogColor)
    else paletteMix(k, 'deep', fogColor)
    atm.uFog.value.copy(fogColor)
    scene.fog.color.copy(fogColor)
    comp.finish.uExposure.value = L.exposure ?? 1
    atm.uGain.value = L.backdrop ?? 1
    atm.uMedium.value = L.medium ?? 0
    atm.uBackFog.value = L.backFog ?? 0
    applyFloor(L.floor ?? {})
    if (L.floor?.ring) floor.uniforms.uRing.value.copy(L.floor.ring)

    // The light falls off toward the words: even chapters set them on the left, odd ones on the right, portrait
    // screens below the subject; and at the top, behind the header.
    if (portrait) comp.finish.uFallDir.value.set(0, -1)
    else comp.finish.uFallDir.value.set(k % 2 ? 1 : -1, 0)
    comp.finish.uFallShift.value = portrait ? 0.35 : (L.fallShift ?? 0)
    comp.finish.uFall.value = L.falloff ?? 0.4
    comp.finish.uFallSoft.value = 0
    comp.finish.uTopFall.value = L.topFall ?? 0.5
    comp.finish.uTopSoft.value = 0
    // The homepage's chapter index sits at the left edge on wide screens: the light falls off there too.
    comp.finish.uEdge.value = only === null && !portrait && engineRef.width >= 1200 ? 0.82 : 0
    const gobo = w.gobo ?? openGobo()
    if (key.map !== gobo) key.map = gobo
    return animating || bridge !== null
  }

  // Each world may choose its lens (the river is seen wider, so the surface shows overhead).
  function setLens(fov) {
    if (camera.fov === fov) return
    camera.fov = fov
    camera.updateProjectionMatrix()
  }

  function setLight(light, spec) {
    light.color.copy(ca.set(spec.color))
    light.intensity = spec.intensity
    if (spec.position) light.position.fromArray(spec.position)
  }

  return controller
}
