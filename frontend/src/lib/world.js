import { useEffect, useRef, useState } from 'react'
import { ScrollTrigger } from './gsap.js'

// A page declares what the shared canvas shows (DESIGN.md → The renderer). three.js and the page's world
// load lazily; until the first frame, and for good without WebGL or if anything fails, the page shows its
// still instead (status 'loading' | 'live' | 'failed' | 'off').
let webgl = null
function canUseWebGL() {
  if (webgl === null) {
    try {
      webgl = Boolean(document.createElement('canvas').getContext('webgl2'))
    } catch {
      webgl = false
    }
  }
  return webgl
}

export function useWorld(load, deps = []) {
  const [status, setStatus] = useState(() => (canUseWebGL() ? 'loading' : 'off'))
  const controller = useRef(null)
  useEffect(() => {
    if (!canUseWebGL()) return undefined
    let alive = true
    let off = () => {}
    Promise.all([import('../three/engine.js'), load()])
      .then(([{ getEngine }, ctrl]) => {
        if (!alive) return ctrl.dispose?.()
        const engine = getEngine()
        controller.current = ctrl
        off = engine.onStatus((s) => alive && engine.controller === ctrl && setStatus(s))
        return engine.setController(ctrl).catch(() => alive && setStatus('failed'))
      })
      .catch(() => alive && setStatus('failed'))
    return () => {
      alive = false
      off()
      controller.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return { status, controller }
}

// Tell the engine a section with its own ground now covers the whole screen (drawing pauses).
export async function setWorldCovered(v) {
  if (!canUseWebGL()) return
  const { getEngine } = await import('../three/engine.js')
  getEngine().setCovered(v)
}

// The first section with its own ground (`selector`, inside `rootRef`): until it reaches the header, the header
// stays transparent over the world; once it covers the whole screen, the canvas stops drawing.
export function useWorldCover(rootRef, selector, deps = []) {
  useEffect(() => {
    const el = rootRef.current?.querySelector(selector)
    if (!el) return undefined
    const html = document.documentElement
    html.dataset.overWorld = 'true'
    // Both run to the page's end: only scrolling back above their start undoes them (reaching the very bottom
    // counts as leaving a trigger's end, which must not uncover the world or clear the header).
    const below = (s) => s.progress > 0 || s.scroll() >= s.start
    const cover = ScrollTrigger.create({ trigger: el, start: 'top top', end: 'max', onRefresh: (s) => setWorldCovered(below(s)), onEnter: () => setWorldCovered(true), onLeaveBack: () => setWorldCovered(false) })
    const setPlain = (plainGround) => {
      if (plainGround) delete html.dataset.overWorld
      else html.dataset.overWorld = 'true'
      window.dispatchEvent(new Event('scroll'))
    }
    const plain = ScrollTrigger.create({ trigger: el, start: 'top 72px', end: 'max', onRefresh: (s) => setPlain(below(s)), onEnter: () => setPlain(true), onLeaveBack: () => setPlain(false) })
    return () => {
      cover.kill()
      plain.kill()
      delete html.dataset.overWorld
      setWorldCovered(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

// On a portrait screen a world's subject fills roughly the top half: how far any of `els` (blocks of words)
// reaches into it, from 0 to 1 once they cover about a fifth of the screen. The world dims by this much.
export function wordsOverSubject(els) {
  if (window.innerWidth / window.innerHeight >= 0.9) return 0
  const line = window.innerHeight * 0.54
  let over = 0
  for (const el of els) {
    const r = el.getBoundingClientRect()
    over = Math.max(over, Math.min(r.bottom, line) - Math.max(r.top, 0))
  }
  return Math.min(1, Math.max(0, over / (window.innerHeight * 0.22)))
}

// Words over a world pass under the transparent header (and, on narrow screens, the homepage's chapter bar) as they
// scroll. Rather than run through its links, they dissolve at the chrome's edge: each element gets --clip-top and
// --clip-bottom, how far into it (in px) the header's lower edge and the bar's upper edge fall, which its CSS mask
// reads (ui.css → .clip-chrome). Opacity only, no movement, so it holds under reduced motion too.
export function useChromeClip(rootRef, selector, deps = []) {
  useEffect(() => {
    const els = [...(rootRef.current?.querySelectorAll(selector) ?? [])]
    if (!els.length) return undefined
    const narrow = window.matchMedia('(max-width: 1199px)')
    let raf = 0
    const update = () => {
      raf = 0
      const header = document.querySelector('.site-header')
      const bar = document.querySelector('.chapter-index.is-on')
      const top = header ? header.getBoundingClientRect().bottom : 0
      const bottom = bar && narrow.matches ? bar.getBoundingClientRect().top : Infinity
      for (const el of els) {
        const r = el.getBoundingClientRect()
        el.style.setProperty('--clip-top', `${Math.round(Math.max(-999, top - r.top))}px`)
        el.style.setProperty('--clip-bottom', `${Math.round(Math.max(-999, Math.min(9999, r.bottom - bottom)))}px`)
      }
    }
    const schedule = () => (raf ||= requestAnimationFrame(update))
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    // The bar shows and hides with a class: measure again when it does.
    const mo = new MutationObserver(schedule)
    const bar = document.querySelector('.chapter-index')
    if (bar) mo.observe(bar, { attributes: true, attributeFilter: ['class'] })
    update()
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      mo.disconnect()
      for (const el of els) {
        el.style.removeProperty('--clip-top')
        el.style.removeProperty('--clip-bottom')
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
