import * as THREE from 'three'
import { rng } from './assets.js'
import { ATMOSPHERES, NOISE } from './glsl.js'

// The spray (DESIGN.md → Motion → The spray): one press of the atomiser and the mist it releases, the bottle film's
// highlight. Everything is a function of the spray's progress `s` (rig.spray, 0..1, scrubbed by the scroll), so any
// scroll position shows exactly one state and scrolling back plays it backward; there is no simulation to drift.
//
// Four stages share the window: the press (the actuator's free travel before the valve opens), the burst (the jet
// leaving the nozzle while the actuator goes down), the expansion and the dissipation. The scroll drives a clock that
// ramps from slow motion to real time, as a film ramps high-speed footage, so the burst takes a long stretch of scroll
// and the cloud is on screen for nearly all of the window.
//
// The physics, simplified: a swirl atomiser throws a hollow cone of droplets a few tens of microns across; the jet and
// the air it drags along are braked within centimetres (their speed falls as 1 / (1 + age / tau)); then the cloud
// spreads (turbulent diffusion, growing as the root of its age), turns in the air's eddies, the heavier droplets
// settle, and it evaporates, the finest droplets first. Light: a mist scatters mostly forward, so each droplet shows
// the light lying behind it as seen from the lens (the backdrop, the warm pool behind the bottle and the six family
// lights), with a little of the key from the side and of the room's own light, and the odd glint.
// Three populations: the jet's haze (many small soft splats, the dense cone at the nozzle), the cloud's haze (fewer,
// larger, flatter ones it hands over to as it spreads) and the droplets (fine points, the grain and sparkle of the
// spray, opening into soft discs where they leave the plane of focus).

const OPEN = 0.05 // the valve opens after this much of the window: the actuator's free travel
const STROKE = 0.3 // seconds of spray while the actuator travels down
const RAMP = 1.9 // slow motion ramping to real time: clock = END * u^RAMP
const END = 5.2 // seconds on the clock at the end of the window, past LONGEST, so nothing is left for the dive
export const LONGEST = 5 // the longest any droplet lives, in seconds on the clock
const BOTTOM = OPEN + (1 - OPEN) * Math.pow(STROKE / END, 1 / RAMP) // the actuator bottoms out as the stroke ends

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Seconds since the valve opened (0 until it does).
export function sprayClock(s) {
  return END * Math.pow(Math.max(0, (s - OPEN) / (1 - OPEN)), RAMP)
}

// How far the actuator is pressed (0..1): down through its free travel and the stroke, held, then a slow return.
export function sprayPress(s) {
  return smooth(0, BOTTOM, s) * (1 - smooth(BOTTOM + 0.06, BOTTOM + 0.2, s))
}

export function createMist(atm, { droplets = 60000, jet = 1600, cloud = 320 } = {}) {
  const n = droplets + jet + cloud
  const aJet = new Float32Array(n * 4) // lateral direction in the nozzle's frame (x, y), drag time, life
  const aWalk = new Float32Array(n * 4) // the droplet's own random walk (a gaussian 3-vector), and a random number
  const aShape = new Float32Array(n * 4) // emission time, exit speed, size, kind: 0 a droplet, 1 the jet's haze, 2 the cloud's
  const r = rng(29)
  const gauss = () => Math.sqrt(-2 * Math.log(Math.max(r(), 1e-6))) * Math.cos(2 * Math.PI * r())
  for (let i = 0; i < n; i++) {
    const kind = i < droplets ? 0 : i < droplets + jet ? 1 : 2
    // Emitted while the actuator travels down, most of it mid-stroke, when the pressure peaks and the jet is fastest.
    const k = (r() + r()) / 2
    const v0 = (3.4 + 2.6 * Math.sin(Math.PI * k)) * (0.85 + 0.3 * r())
    // A hollow cone about thirty-five degrees across, a third of it filling the core.
    const theta = r() < 0.35 ? 0.24 * Math.sqrt(r()) : 0.3 + gauss() * 0.05
    const phi = r() * Math.PI * 2
    const lat = Math.tan(theta)
    // Most droplets are fine; a few larger ones catch more light, live longer and sink sooner.
    const size = kind ? 1 : Math.min(3, 0.85 * Math.exp(gauss() * 0.45))
    const life = kind === 1 ? 0.6 + 0.7 * r() : kind === 2 ? 4.2 + 0.8 * r() : Math.min(LONGEST, (3.4 + 1.6 * Math.sqrt(r())) * (0.92 + 0.05 * size))
    // Later droplets ride in the wake of the earlier ones (less drag) and feed the plume's rounded head.
    aJet.set([lat * Math.cos(phi), lat * Math.sin(phi), (0.045 + 0.03 * r()) * (1 + 0.8 * k), life], i * 4)
    aWalk.set([gauss(), gauss(), gauss(), r()], i * 4)
    aShape.set([STROKE * k, v0, size, kind], i * 4)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
  geometry.setAttribute('aJet', new THREE.BufferAttribute(aJet, 4))
  geometry.setAttribute('aWalk', new THREE.BufferAttribute(aWalk, 4))
  geometry.setAttribute('aShape', new THREE.BufferAttribute(aShape, 4))

  const uniforms = {
    ...atm,
    uT: { value: 0 },
    uOrigin: { value: new THREE.Vector3() },
    uDir: { value: new THREE.Vector3(0, 0, 1) },
    uSide: { value: new THREE.Vector3(1, 0, 0) },
    uUp: { value: new THREE.Vector3(0, 1, 0) },
    // Pixels covered by one unit at distance one (drawing-buffer height / 2 tan(fov / 2)).
    uScale: { value: 1000 },
    // The lens: focused on the nozzle, an aperture (in scene units) that opens droplets off that plane into discs.
    uFocus: { value: 6 },
    uAperture: { value: 0.05 },
    uKey: { value: new THREE.Color('#ffe7c7') },
    uKeyDir: { value: new THREE.Vector3(-0.5, 0.75, 0.5).normalize() },
    // Brightness of each population, the haze's per splat so a tier's count doesn't change the picture.
    uHaze: { value: new THREE.Vector2(0.2 / Math.max(1, jet), 0.34 / Math.max(1, cloud)) },
    uGrain: { value: 0.07 * Math.sqrt(60000 / Math.max(1, droplets)) },
    uGlint: { value: 1.2 },
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aJet;
      attribute vec4 aWalk;
      attribute vec4 aShape;
      uniform float uT, uScale, uTime, uStrips, uStripPhase, uFocus, uAperture, uGrain, uGlint;
      uniform vec2 uCam, uHaze;
      uniform vec3 uOrigin, uDir, uSide, uUp, uKey, uKeyDir;
      varying vec3 vColor;
      varying float vKind;
      varying float vSoft;
      ${NOISE}
      ${ATMOSPHERES}
      // The light behind a point as the lens sees it: the backdrop exactly as the stage draws it, with the six
      // family lights when they cross.
      vec3 behind(vec3 d) {
        vec2 p = vec2(atan(d.x, -d.z) - uCam.x * 0.85, asin(clamp(d.y, -1.0, 1.0)) - uCam.y * 0.85) / 0.36;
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
        float te = aShape.x;
        float v0 = aShape.y;
        float size = aShape.z;
        float kind = aShape.w;
        float tau = aJet.z;
        float life = aJet.w;
        float age = uT - te;
        vKind = kind;
        vSoft = 0.0;
        if (age <= 0.0 || age >= life) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          vColor = vec3(0.0);
          return;
        }
        // The jet: each droplet along its own line in the cone, braked by the air.
        vec3 dir = normalize(uDir + uSide * aJet.x + uUp * aJet.y);
        float travel = v0 * tau * log(1.0 + age / tau);
        vec3 rel = dir * travel;
        // The cloud, once the jet's momentum is spent: turbulent diffusion (each droplet's own walk, growing as the
        // root of its age), then the air's eddies, coherent so neighbouring droplets turn together and the cloud
        // shows wisps, and settling: the larger droplets sink as they slow, the finest haze lifts in the room's warmth.
        float calm = smoothstep(0.03, 0.6, age);
        float spread = 0.13 * sqrt(age) * calm;
        rel += (uSide * aWalk.x * 0.8 + uUp * aWalk.y * 0.5 + uDir * aWalk.z * 1.2) * spread;
        vec3 q = rel * 1.6 + vec3(0.0, uT * 0.08, 0.0);
        vec3 q2 = rel * 4.4 + vec3(5.2, uT * 0.2, 1.3);
        vec3 eddy = vec3(snoise(q), snoise(q + 17.3), snoise(q + 31.7)) + 0.6 * vec3(snoise(q2), snoise(q2 + 9.1), snoise(q2 + 23.4));
        rel += eddy * calm * (0.02 + 0.035 * age);
        rel.y += kind > 0.5 ? 0.03 * age * calm : (0.03 - 0.008 * size * size) * age * calm;
        vec3 p = uOrigin + rel;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float dist = max(0.05, -mv.z);
        vec3 d = normalize(p - cameraPosition);
        // Forward scattering of what lies behind, the key from the side (a Henyey-Greenstein lobe) and the room's own
        // light from every side, so the veil still reads where the backdrop behind it is dark.
        float hg = 0.64 / pow(1.36 - 1.2 * dot(d, uKeyDir), 1.5);
        vec3 light = behind(d) + uKey * (0.05 * hg + 0.06);
        if (kind > 0.5) {
          // The haze: a soft splat of unresolved droplets. Its surface brightness is its light over its area, so it
          // dims as it spreads; the jet's haze hands over to the cloud's as the jet slows.
          float rad;
          float e;
          if (kind < 1.5) {
            rad = 0.012 + travel * 0.07 + spread * 0.2;
            e = uHaze.x * (1.0 - smoothstep(0.25, life, age));
          } else {
            rad = 0.04 + travel * 0.035 + spread * 0.25;
            e = uHaze.y * smoothstep(0.15, 0.9, age) * (1.0 - smoothstep(life * 0.72, life, age));
          }
          gl_PointSize = clamp(2.0 * rad * uScale / dist, 1.0, 480.0);
          vColor = light * e / (rad * rad);
        } else {
          // A droplet: a point of light a pixel or two across, opening into a disc off the plane of focus (its light
          // spread over the disc), evaporating at the end of its life; one in twenty-five glints as it turns.
          float fade = smoothstep(0.0, 0.02, age) * (1.0 - smoothstep(life * 0.72, life, age));
          float base = max(1.0, size * uScale * 0.003 / dist);
          float coc = uAperture * uScale * abs(1.0 / uFocus - 1.0 / dist);
          float pt = clamp(max(base, coc), 1.0, 48.0);
          vSoft = smoothstep(1.5, 4.0, coc);
          gl_PointSize = pt;
          float glint = step(aWalk.w, 0.04) * pow(max(0.0, sin(aWalk.w * 900.0 + uT * 7.0 + uTime * 1.3)), 20.0);
          vColor = (light * uGrain * size * size + uKey * uGlint * glint) * fade * (base * base) / (pt * pt);
        }
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vKind;
      varying float vSoft;
      void main() {
        vec2 c = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        // The jet's haze is a tighter splat than the cloud's, whose flatter profile blends into a veil.
        float k = 1.0 - r2;
        float a = vKind > 1.5 ? k * k : vKind > 0.5 ? k * k * k : mix(exp(-r2 * 2.5), smoothstep(1.0, 0.7, r2) * (0.8 + 0.25 * r2), vSoft);
        gl_FragColor = vec4(vColor * a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false
  points.visible = false
  points.renderOrder = 5
  points.userData.noMirror = true

  const up = new THREE.Vector3(0, 1, 0)
  return {
    points,
    // s: the spray's progress (rig.spray); origin and dir: the nozzle in world space; scale: see uScale; focus: the
    // lens's distance to the nozzle.
    update(s, origin, dir, scale, focus) {
      const t = sprayClock(s)
      const visible = s > OPEN && t < LONGEST
      points.visible = visible
      if (!visible) return
      uniforms.uT.value = t
      uniforms.uOrigin.value.copy(origin)
      uniforms.uDir.value.copy(dir).normalize()
      uniforms.uSide.value.crossVectors(uniforms.uDir.value, up).normalize()
      uniforms.uUp.value.crossVectors(uniforms.uSide.value, uniforms.uDir.value).normalize()
      uniforms.uScale.value = scale
      uniforms.uFocus.value = focus
    },
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
