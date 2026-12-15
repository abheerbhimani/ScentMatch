import * as THREE from 'three'
import { createMirror, softboxEnv } from '../../../src/three/stage.js'
import { NOISE } from '../../../src/three/glsl.js'
import { frameCam, mirrorSurface } from '../kit.js'

// Question 7, "When you walk into a room, what would you rather people notice?": one quiet room seen from inside,
// and the light that comes in through its doorway. Nothing else changes between the answers.
//   rest  the door closed: a line of light beneath it, the room dark.
//   a     "calm and put together": the door open, a clean, sharp-edged rectangle of neutral light.
//   b     "warm and approachable": the same doorway flooding the room with soft, warm light.
//   c     "interesting or unusual": light through a lattice screen, thrown at a slant as a pattern across the floor.
//   d     "would rather not stand out": the door barely open, one thin blade of light.
// Walls and floor: Poly Haven "Painted Plaster Wall" (CC0). Room, door, lattice, light
// and haze modelled for ScentMatch.

const WALL_Z = -4 // the back wall's inner face (the room side); it is T thick
const T = 0.3
const DOOR = { x0: 0.35, x1: 1.35, y0: 0, y1: 2.3 }
const ROOM = { x0: -3.2, x1: 3.2, z1: 3.5, h: 3.1 }

function tex(loader, file, { srgb = false, repeat = [1, 1] } = {}) {
  const t = loader.load(`/scripts/stills/sources/${file}`)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(...repeat)
  t.anisotropy = 8
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return t
}

// The lattice: a screen of pierced diamonds (white where light passes), used for the screen's own geometry and for
// the haze, so the beam in the air and the pattern on the floor always agree.
const LATTICE = { cols: 5, rows: 11, bar: 0.035 }
function latticeShape() {
  const w = DOOR.x1 - DOOR.x0
  const h = DOOR.y1 - DOOR.y0
  const s = new THREE.Shape()
  // The frame overlaps into the reveal on every side, so no light slips past its edge.
  const o = 0.05
  s.moveTo(-w / 2 - o, -o)
  s.lineTo(w / 2 + o, -o)
  s.lineTo(w / 2 + o, h + o)
  s.lineTo(-w / 2 - o, h + o)
  s.closePath()
  const cw = w / LATTICE.cols
  const ch = h / LATTICE.rows
  const b = LATTICE.bar
  for (let r = 0; r < LATTICE.rows; r++) {
    for (let c = 0; c < LATTICE.cols; c++) {
      const cx = -w / 2 + (c + 0.5) * cw
      const cy = (r + 0.5) * ch
      const hx = cw / 2 - b
      const hy = ch / 2 - b * (ch / cw)
      const hole = new THREE.Path()
      hole.moveTo(cx, cy - hy)
      hole.lineTo(cx + hx, cy)
      hole.lineTo(cx, cy + hy)
      hole.lineTo(cx - hx, cy)
      hole.closePath()
      s.holes.push(hole)
    }
  }
  return s
}

function latticeTexture() {
  const W = 256
  const H = Math.round((W * (DOOR.y1 - DOOR.y0)) / (DOOR.x1 - DOOR.x0))
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  g.fillStyle = '#000'
  g.fillRect(0, 0, W, H)
  g.fillStyle = '#fff'
  const cw = W / LATTICE.cols
  const ch = H / LATTICE.rows
  const b = (LATTICE.bar / (DOOR.x1 - DOOR.x0)) * W
  for (let r = 0; r < LATTICE.rows; r++) {
    for (let col = 0; col < LATTICE.cols; col++) {
      const cx = (col + 0.5) * cw
      const cy = H - (r + 0.5) * ch
      const hx = cw / 2 - b
      const hy = ch / 2 - b * (ch / cw)
      g.beginPath()
      g.moveTo(cx, cy - hy)
      g.lineTo(cx + hx, cy)
      g.lineTo(cx, cy + hy)
      g.lineTo(cx - hx, cy)
      g.closePath()
      g.fill()
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.minFilter = THREE.LinearFilter
  return t
}

// Haze: camera-facing slices through the room. Each point is lit by a lamp if the line from the lamp to it passes
// through the opening (both faces of the wall, the lattice if it is in, the gap if the door is ajar).
function createHaze(camera, pattern) {
  const N = 240
  const uniforms = {
    uLamps: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
    uLampN: { value: 1 },
    uColor: { value: new THREE.Color('#ffffff') },
    uDensity: { value: 0 },
    uOpen: { value: new THREE.Vector4(DOOR.x0, DOOR.x1, DOOR.y0, DOOR.y1) },
    uPattern: { value: pattern },
    uUsePattern: { value: 0 },
    uStep: { value: 0.08 },
    uTime: { value: 3.7 },
  }
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLamps[6];
      uniform int uLampN;
      uniform vec3 uColor;
      uniform float uDensity, uUsePattern, uStep, uTime;
      uniform vec4 uOpen;
      uniform sampler2D uPattern;
      varying vec3 vWorld;
      ${NOISE}
      float inRect(vec2 q, float s) {
        return smoothstep(uOpen.x - s, uOpen.x + s, q.x) * (1.0 - smoothstep(uOpen.y - s, uOpen.y + s, q.x))
             * smoothstep(uOpen.z - s, uOpen.z + s, q.y) * (1.0 - smoothstep(uOpen.w - s, uOpen.w + s, q.y));
      }
      vec3 atZ(vec3 a, vec3 b, float z) { return mix(a, b, (z - a.z) / (b.z - a.z)); }
      float lit(vec3 L, vec3 P) {
        vec3 qi = atZ(L, P, ${WALL_Z.toFixed(3)});
        vec3 qo = atZ(L, P, ${(WALL_Z - T).toFixed(3)});
        float v = inRect(qi.xy, 0.025) * inRect(qo.xy, 0.025);
        if (uUsePattern > 0.5) {
          vec3 ql = atZ(L, P, ${(WALL_Z - T * 0.5).toFixed(3)});
          vec2 uv = vec2((ql.x - ${DOOR.x0.toFixed(3)}) / ${(DOOR.x1 - DOOR.x0).toFixed(3)}, (ql.y - ${DOOR.y0.toFixed(3)}) / ${(DOOR.y1 - DOOR.y0).toFixed(3)});
          v *= texture2D(uPattern, uv).r;
        }
        return v;
      }
      void main() {
        vec3 P = vWorld;
        if (P.z < ${WALL_Z.toFixed(3)} || P.y < 0.0 || P.y > ${ROOM.h.toFixed(3)} || P.x < ${ROOM.x0.toFixed(3)} || P.x > ${ROOM.x1.toFixed(3)}) discard;
        float v = 0.0;
        for (int i = 0; i < 6; i++) { if (i >= uLampN) break; v += lit(uLamps[i], P); }
        v /= float(uLampN);
        if (v < 0.001) discard;
        // Dust: denser in slow drifts, thinning with distance from the door and toward the floor's glare.
        float dust = 0.6 + 0.4 * snoise(P * vec3(1.1, 0.7, 1.1) + uTime) + 0.18 * snoise(P * 4.0 - uTime);
        float fall = exp(-(P.z - ${WALL_Z.toFixed(3)}) * 0.22);
        gl_FragColor = vec4(uColor * v * uDensity * max(dust, 0.0) * fall * uStep, 1.0);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    fog: false,
  })
  const group = new THREE.Group()
  const slices = []
  for (let i = 0; i < N; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat)
    m.frustumCulled = false
    m.renderOrder = 10
    group.add(m)
    slices.push(m)
  }
  const fwd = new THREE.Vector3()
  return {
    group,
    uniforms,
    // Spread the slices from `near` to `far` in front of the camera, each just covering the view.
    place(near = 1.5, far = 12) {
      camera.updateMatrixWorld()
      camera.getWorldDirection(fwd)
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)
      uniforms.uStep.value = (far - near) / N
      slices.forEach((m, i) => {
        const d = near + ((i + 0.5) / N) * (far - near)
        m.position.copy(camera.position).addScaledVector(fwd, d)
        m.quaternion.copy(camera.quaternion)
        m.scale.set(d * half * 2 * camera.aspect * 1.05, d * half * 2 * 1.05, 1)
      })
    },
  }
}

export async function build({ renderer, makeComposer }) {
  const camera = new THREE.PerspectiveCamera(40, 0.8, 0.05, 100)
  const scene = new THREE.Scene()
  const loader = new THREE.TextureLoader()
  const mirror = createMirror(0.5)

  // ---------- the room ----------
  const plaster = (rx, ry, tint = '#a39a90') =>
    new THREE.MeshStandardMaterial({
      map: tex(loader, 'painted_plaster_wall_Diffuse_2k.jpg', { srgb: true, repeat: [rx, ry] }),
      normalMap: tex(loader, 'painted_plaster_wall_nor_gl_2k.jpg', { repeat: [rx, ry] }),
      roughnessMap: tex(loader, 'painted_plaster_wall_Rough_2k.jpg', { repeat: [rx, ry] }),
      color: tint,
      roughness: 1,
      normalScale: new THREE.Vector2(0.6, 0.6),
    })
  const wallMat = plaster(2.2, 1.1)
  // The wall's lamp-side faces go into the shadow map (three's default is the back faces, which sit level with the
  // floor at the wall's foot and let a dashed line of light through).
  wallMat.shadowSide = THREE.FrontSide
  const box = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    scene.add(m)
    return m
  }
  const zc = WALL_Z - T / 2
  // The back wall around the opening (left of it, right of it, above it), and a deep reveal.
  box(DOOR.x0 - ROOM.x0 + 1, ROOM.h + 0.4, T, wallMat, (ROOM.x0 - 1 + DOOR.x0) / 2, ROOM.h / 2, zc)
  box(ROOM.x1 + 1 - DOOR.x1, ROOM.h + 0.4, T, wallMat, (DOOR.x1 + ROOM.x1 + 1) / 2, ROOM.h / 2, zc)
  box(DOOR.x1 - DOOR.x0, ROOM.h + 0.4 - DOOR.y1, T, wallMat, (DOOR.x0 + DOOR.x1) / 2, (DOOR.y1 + ROOM.h + 0.4) / 2, zc)
  // Side walls and ceiling.
  const sideL = box(0.2, ROOM.h + 0.4, ROOM.z1 - WALL_Z + 1, plaster(3, 1.1), ROOM.x0 - 0.1, ROOM.h / 2, (WALL_Z + ROOM.z1) / 2)
  const sideR = box(0.2, ROOM.h + 0.4, ROOM.z1 - WALL_Z + 1, plaster(3, 1.1), ROOM.x1 + 0.1, ROOM.h / 2, (WALL_Z + ROOM.z1) / 2)
  box(ROOM.x1 - ROOM.x0 + 1, 0.2, ROOM.z1 - WALL_Z + 1, plaster(3, 3, '#6b645d'), 0, ROOM.h + 0.1, (WALL_Z + ROOM.z1) / 2)
  sideL.castShadow = sideR.castShadow = false

  // The floor: polished microcement (the plaster scan, sealed), with a soft reflection of the light.
  const floorMat = mirrorSurface(mirror, {
    color: '#7a7168',
    roughness: 0.6,
    strength: 0.22,
    blur: 3.2,
    map: tex(loader, 'painted_plaster_wall_Diffuse_2k.jpg', { srgb: true, repeat: [2, 2] }),
    normalMap: tex(loader, 'painted_plaster_wall_nor_gl_2k.jpg', { repeat: [2, 2] }),
    roughnessMap: tex(loader, 'painted_plaster_wall_Rough_2k.jpg', { repeat: [2, 2] }),
  })
  floorMat.envMapIntensity = 0.3
  floorMat.clearcoat = 0.12
  floorMat.normalScale = new THREE.Vector2(0.3, 0.3)
  floorMat.clearcoatRoughness = 0.35
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x1 - ROOM.x0 + 2, ROOM.z1 - WALL_Z + 6), floorMat)
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, 0, (WALL_Z - 4 + ROOM.z1) / 2)
  floor.receiveShadow = true
  scene.add(floor)

  // ---------- beyond the door: a bright passage ----------
  const beyond = plaster(1.5, 1.1, '#d8cfc4')
  const bx = (DOOR.x0 + DOOR.x1) / 2
  box(6, ROOM.h + 0.4, 0.2, beyond, bx, ROOM.h / 2, WALL_Z - T - 4.2)
  box(0.2, ROOM.h + 0.4, 4.2, beyond, bx - 2.4, ROOM.h / 2, WALL_Z - T - 2.1)
  box(0.2, ROOM.h + 0.4, 4.2, beyond, bx + 2.6, ROOM.h / 2, WALL_Z - T - 2.1)
  // Shadowed, so it lights the passage and never the room through the wall.
  const pass = new THREE.PointLight('#ffffff', 0, 6, 1.3)
  pass.castShadow = true
  pass.shadow.mapSize.set(512, 512)
  pass.position.set(bx + 0.6, 2.4, WALL_Z - T - 2.6)
  scene.add(pass)

  // ---------- the door leaf and the lattice ----------
  const leafMat = new THREE.MeshStandardMaterial({ color: '#2b2520', roughness: 0.55 })
  const hinge = new THREE.Group()
  hinge.position.set(DOOR.x0, 0, WALL_Z - T + 0.02)
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(DOOR.x1 - DOOR.x0 - 0.01, DOOR.y1 - 0.02, 0.045), leafMat)
  leaf.position.set((DOOR.x1 - DOOR.x0) / 2, DOOR.y1 / 2 + 0.008, -0.03)
  leaf.castShadow = true
  leaf.receiveShadow = true
  hinge.add(leaf)
  scene.add(hinge)
  const lattice = new THREE.Mesh(
    new THREE.ExtrudeGeometry(latticeShape(), { depth: 0.035, bevelEnabled: false, curveSegments: 1 }),
    new THREE.MeshStandardMaterial({ color: '#1d1916', roughness: 0.7 }),
  )
  lattice.position.set(bx, 0, WALL_Z - T * 0.5 - 0.017)
  lattice.castShadow = true
  scene.add(lattice)

  // ---------- light ----------
  // Up to six lamps beyond the door: one for a crisp light, several spread out for a soft one (an area light).
  const lamps = Array.from({ length: 1 }, () => {
    const l = new THREE.SpotLight('#ffffff', 0, 0, 0.42, 0.3, 0)
    l.castShadow = true
    l.shadow.mapSize.set(2048, 2048)
    l.shadow.bias = -0.0002
    l.shadow.normalBias = 0.01
    l.shadow.camera.near = 1
    l.shadow.camera.far = 22
    scene.add(l, l.target)
    return l
  })
  const bounce = new THREE.PointLight('#ffffff', 0, 7, 1.4)
  scene.add(bounce)
  const amb = new THREE.HemisphereLight('#6a6058', '#1a1612', 0.03)
  scene.add(amb)
  scene.environment = softboxEnv(renderer, { sky: '#0b0a09', horizon: '#141210', ground: '#060505', panels: [{ at: [0.2, 0.25, -1], w: 1.2, h: 2.4, color: '#fff3e6', intensity: 6, soft: 0.2 }] })
  scene.environmentIntensity = 0.4

  const haze = createHaze(camera, latticeTexture())
  scene.add(haze.group)

  // The five states. lamp: where the light comes from (beyond the door) and where it is aimed; spread: the size of
  // the source (0 crisp); door: the leaf's angle (0 shut); open: the opening the haze sees.
  const STATES = {
    rest: { color: '#fff1e2', power: 34, lamp: [0.85, 5.2, -10], aim: [0.85, 0, -1.5], spread: 0, door: 0, open: [DOOR.x0, DOOR.x1, 0, 0.012], haze: 0, bounce: 1.4, amb: 0.6, pass: 8, exposure: 2.6 },
    a: { color: '#fff3e6', power: 34, lamp: [0.85, 5.2, -10], aim: [0.85, 0, -1.5], spread: 0, door: -1.75, open: [DOOR.x0, DOOR.x1, DOOR.y0, DOOR.y1], haze: 0.12, bounce: 1.6, amb: 0.2, pass: 10 },
    b: { color: '#ffbf7e', power: 40, lamp: [0.6, 5.0, -10], aim: [0.75, 0, -1.2], spread: 1.2, door: -1.75, open: [DOOR.x0, DOOR.x1, DOOR.y0, DOOR.y1], haze: 0.32, bounce: 4.2, amb: 0.34, pass: 12, ambColor: '#8a6440' },
    c: { color: '#fff0de', power: 40, lamp: [4.8, 5.4, -10], aim: [-0.6, 0, -1.0], spread: 0, door: -1.75, open: [DOOR.x0, DOOR.x1, DOOR.y0, DOOR.y1], haze: 0.2, bounce: 1.8, amb: 0.2, pass: 10, lattice: true },
    d: { color: '#fff2e4', power: 34, lamp: [0.85, 5.2, -10], aim: [0.85, 0, -1.5], spread: 0, door: 0.22, open: [DOOR.x1 - 0.075, DOOR.x1, DOOR.y0, DOOR.y1], haze: 0.1, bounce: 0.5, amb: 0.15, pass: 6 },
  }

  const comp = makeComposer(scene, camera, { bloom: true, dof: false })
  const tmp = new THREE.Vector3()

  function apply(name) {
    const s = STATES[name]
    const n = 1
    // The warm light is a broad source: variance shadows give its wide, stepless penumbra. The others stay on
    // PCF, crisp and clean (variance shadows leave blotches where the passage meets the lamp at a graze).
    renderer.shadowMap.type = s.spread ? THREE.VSMShadowMap : THREE.PCFSoftShadowMap
    pass.castShadow = !s.spread
    lamps.forEach((l, i) => {
      l.visible = i < n
      if (i >= n) return
      // A soft source: lamps spread over a disc facing the door.
      // A golden-angle disc: no two lamps share a ring, so their shadow edges blend rather than step.
      const a = i * 2.39996
      const r = n > 1 ? s.spread * Math.sqrt((i + 0.5) / n) : 0
      l.position.set(s.lamp[0] + Math.cos(a) * r, s.lamp[1] + Math.sin(a) * r * 0.6, s.lamp[2])
      l.target.position.fromArray(s.aim)
      l.color.set(s.color)
      l.intensity = s.power / n
      l.shadow.radius = s.spread ? 26 : 2
      l.shadow.blurSamples = s.spread ? 32 : 8
      if (i < 6) haze.uniforms.uLamps.value[i].copy(l.position)
    })
    haze.uniforms.uLampN.value = Math.min(n, 6)
    haze.uniforms.uColor.value.set(s.color)
    haze.uniforms.uDensity.value = s.haze
    haze.uniforms.uOpen.value.set(...s.open)
    haze.uniforms.uUsePattern.value = s.lattice ? 1 : 0
    hinge.rotation.y = s.door
    // Shut, the leaf stands a little proud of the floor: a line of light shows beneath it.
    leaf.position.y = DOOR.y1 / 2 + (s.door === 0 ? 0.03 : 0.008)
    hinge.visible = s.door !== -1.75
    lattice.visible = !!s.lattice
    // Light the patch throws back into the room: a warm bounce near where it lands.
    tmp.fromArray(s.aim)
    bounce.position.set(tmp.x * 0.6, 1.6, tmp.z + 0.2)
    bounce.color.set(s.color)
    bounce.intensity = s.bounce
    amb.intensity = s.amb
    amb.color.set(s.ambColor ?? '#6a6058')
    pass.color.set(s.color)
    pass.intensity = s.pass
  }

  const POSES = {
    p: { center: [0.25, 1.15, -1.6], height: 4.2, fill: 0.92, nx: 0.0, ny: 0.0, az: -0.36, el: 0.0 },
    m: { center: [0.3, 1.15, -1.6], height: 3.6, fill: 0.95, nx: 0.0, ny: 0.0, az: -0.36, el: 0.0 },
  }

  const shots = {}
  for (const orient of Object.keys(POSES)) {
    for (const name of Object.keys(STATES)) {
      shots[`${orient}-${name}`] = async (opts = {}) => {
        const p = { ...POSES[orient], ...(opts.pose ?? {}) }
        camera.fov = orient === 'p' ? 40 : 44
        camera.updateProjectionMatrix()
        frameCam(camera, tmp.fromArray(p.center), p.height, p.fill, p.nx, p.ny, p.az, p.el)
        apply(name)
        haze.place(1.0, 16)
        comp.finish.uVignette.value = 0.42
        comp.finish.uExposure.value = opts.exposure ?? STATES[name].exposure ?? 1.0
        comp.finish.uFall.value = 0
        if (comp.bloom) {
          comp.bloom.strength = 0.22
          comp.bloom.threshold = 0.85
          comp.bloom.radius = 0.6
        }
      }
    }
  }

  return {
    camera,
    mirror,
    comp,
    render() {
      camera.updateMatrixWorld()
      haze.group.visible = false
      mirror.uniforms.uMirrorOn.value = 1
      mirror.render(renderer, scene, camera, 0, [floor])
      haze.group.visible = true
      comp.composer.render(1 / 60)
    },
    shots,
    states: STATES,
    apply,
  }
}
