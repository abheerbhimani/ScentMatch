import * as THREE from 'three'

// The one renderer (DESIGN.md → The renderer). A fixed full-screen canvas sits behind every page and keeps
// one WebGL context for the whole visit. A page hands it a controller (the homepage world, a family
// atmosphere, the result reveal); the engine sizes the canvas, runs the frame loop only while the
// controller says something moves, picks a quality tier and steps it down if frames stay slow.
//
// Controller: { load(engine): Promise, resize(w, h, dpr), frame(ctx): boolean, dispose() }
//   frame() returns true while it needs another frame (animation in flight, a living surface on screen).

export const TIERS = {
  high: { name: 'high', maxDpr: 1.75, shadow: 2048, msaa: 4, bloom: true, dof: true, density: 1 },
  low: { name: 'low', maxDpr: 1.25, shadow: 1024, msaa: 0, bloom: false, dof: false, density: 0.5 },
}

function pickTier() {
  const forced = new URLSearchParams(window.location.search).get('quality')
  if (forced && TIERS[forced]) return TIERS[forced]
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const small = Math.min(window.screen.width, window.screen.height) < 760
  const cores = navigator.hardwareConcurrency || 4
  return (coarse && small) || cores <= 4 ? TIERS.low : TIERS.high
}

let engine = null

export function getEngine() {
  engine ??= createEngine()
  return engine
}

export function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return Boolean(c.getContext('webgl2'))
  } catch {
    return false
  }
}

function createEngine() {
  const canvas = document.createElement('canvas')
  canvas.className = 'world-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.prepend(canvas)

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  // Dev comparison only: ?tm=aces|agx|reinhard|neutral.
  const tm = import.meta.env.DEV && new URLSearchParams(window.location.search).get('tm')
  renderer.toneMapping = { agx: THREE.AgXToneMapping, reinhard: THREE.ReinhardToneMapping, neutral: THREE.NeutralToneMapping }[tm] ?? THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = Number(import.meta.env.DEV && new URLSearchParams(window.location.search).get('exp')) || 1
  // What refracts through resin, water drops and glass is soft anyway: draw it at half resolution.
  renderer.transmissionResolutionScale = 0.5
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.setClearColor(0x15100c, 1)

  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  const e = {
    canvas,
    renderer,
    tier: pickTier(),
    dprScale: 1,
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: 1,
    reduced: reducedQuery.matches,
    controller: null,
    token: 0,
    raf: 0,
    last: 0,
    time: 0,
    lost: false,
    hidden: document.hidden,
    covered: false,
    slow: { sum: 0, n: 0, strikes: 0 },
    listeners: new Set(),
    kick,
    setController,
    setCovered,
    onStatus: (fn) => (e.listeners.add(fn), () => e.listeners.delete(fn)),
  }

  function status(s) {
    for (const fn of e.listeners) fn(s)
  }

  function dpr() {
    const cap = window.innerWidth < 760 ? Math.min(e.tier.maxDpr, 1.5) : e.tier.maxDpr
    return Math.max(1, Math.min(window.devicePixelRatio || 1, cap) * e.dprScale)
  }

  // A controller may draw at a lower ratio than the screen's (soft atmospheres need few pixels).
  function applySize() {
    const ratio = e.controller?.pixelRatio?.(e.dpr) ?? e.dpr
    renderer.setPixelRatio(ratio)
    renderer.setSize(e.width, e.height, false)
    e.controller?.resize?.(e.width, e.height, ratio)
  }

  function resize() {
    e.width = window.innerWidth
    e.height = window.innerHeight
    e.dpr = dpr()
    applySize()
    kick()
  }

  function kick() {
    if (!e.raf && !e.lost && !e.hidden && e.controller?.ready) e.raf = requestAnimationFrame(frame)
  }

  // A slow device steps its own pixel ratio down (never below 1), then the tier, once, quietly.
  function watch(dt) {
    const s = e.slow
    s.sum += dt
    s.n += 1
    if (s.n < 90) return
    const avg = s.sum / s.n
    s.sum = 0
    s.n = 0
    if (avg > 0.026) s.strikes += 1
    else s.strikes = Math.max(0, s.strikes - 1)
    if (s.strikes < 2) return
    s.strikes = 0
    if (e.dpr > 1.01) {
      e.dprScale *= 0.8
      resize()
    } else if (e.tier === TIERS.high) {
      e.tier = TIERS.low
      e.controller?.onTier?.(e.tier)
    }
  }

  function frame(now) {
    e.raf = 0
    const c = e.controller
    if (!c?.ready || e.lost || e.hidden) return
    const dt = Math.min(0.05, e.last ? (now - e.last) / 1000 : 1 / 60)
    e.last = now
    e.time += dt
    if (e.covered && !c.alwaysDraw) return
    // Ambient-only motion is capped (e.g. 30 fps): skip a frame that comes too soon, but keep the loop.
    if (c.fps && c.lastDraw && now - c.lastDraw < 1000 / c.fps - 2) {
      kick()
      return
    }
    c.lastDraw = now
    const more = c.frame({ dt, time: e.time, reduced: e.reduced, width: e.width, height: e.height, scrollY: window.scrollY })
    if (!c.shown) {
      c.shown = true
      canvas.classList.add('is-on')
      status('live')
    }
    if (more) {
      watch(dt)
      kick()
    } else {
      e.last = 0
    }
  }

  // Swap what the canvas shows. The previous controller is disposed once the new one is ready, so a
  // route change never flashes an empty canvas.
  async function setController(next) {
    const token = ++e.token
    const prev = e.controller
    if (!next) {
      e.controller = null
      canvas.classList.remove('is-on')
      prev?.dispose?.()
      return
    }
    try {
      await next.load(e)
    } catch (err) {
      next.dispose?.()
      if (token === e.token) status('failed')
      throw err
    }
    if (token !== e.token) {
      next.dispose?.()
      return
    }
    e.controller = next
    next.ready = true
    applySize()
    prev?.dispose?.()
    e.last = 0
    kick()
  }

  // A section with its own ground covers the whole canvas: drawing stops until it is visible again.
  function setCovered(v) {
    if (e.covered === v) return
    e.covered = v
    if (!v) kick()
  }

  e.dpr = dpr()
  renderer.setPixelRatio(e.dpr)
  renderer.setSize(e.width, e.height, false)

  window.addEventListener('resize', resize)
  window.addEventListener('scroll', kick, { passive: true })
  document.addEventListener('visibilitychange', () => {
    e.hidden = document.hidden
    e.last = 0
    kick()
  })
  reducedQuery.addEventListener('change', (ev) => {
    e.reduced = ev.matches
    kick()
  })
  if (import.meta.env.DEV) {
    window.__engine = e
    renderer.debug.onShaderError = (gl, program, vs, fs) => {
      for (const sh of [vs, fs]) {
        const log = gl.getShaderInfoLog(sh)
        if (log) {
          const src = gl.getShaderSource(sh).split('\n')
          const line = Number((log.match(/ERROR: \d+:(\d+)/) || [])[1])
          console.error('[shader]', log, line ? src.slice(Math.max(0, line - 4), line + 2).join('\n') : '')
        }
      }
      console.error('[program]', gl.getProgramInfoLog(program))
    }
  }

  canvas.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault()
    e.lost = true
    canvas.classList.remove('is-on')
    status('failed')
  })

  return e
}

// A composer with linear HalfFloat buffers (multisampled on the high tier), as threejs-postprocessing advises.
export function renderTarget(e, w, h) {
  return new THREE.WebGLRenderTarget(w * e.dpr, h * e.dpr, {
    type: THREE.HalfFloatType,
    samples: e.tier.msaa,
  })
}
