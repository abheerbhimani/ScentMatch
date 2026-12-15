import { useLayoutEffect } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

// GSAP and ScrollTrigger (DESIGN.md → Motion): the one scroll-animation coordinator, over the browser's own
// scroll. No pinning by GSAP, no smoothing library, no snapping.
gsap.registerPlugin(ScrollTrigger)
// A phone's address bar showing or hiding must not re-lay out every trigger mid-scroll.
ScrollTrigger.config({ ignoreMobileResize: true })
// Content that arrives after the triggers were measured (the catalogue's sections, a route's late data) changes the
// page's height: measure again once it settles, or triggers running to the page's end ('max') stop short of it.
if (typeof ResizeObserver !== 'undefined') {
  let height = 0
  let timer = 0
  new ResizeObserver(([entry]) => {
    const h = Math.round(entry.contentRect.height)
    if (h === height) return
    height = h
    clearTimeout(timer)
    timer = setTimeout(() => ScrollTrigger.refresh(), 200)
  }).observe(document.body)
}

export { gsap, ScrollTrigger }

// Build animations inside a gsap.matchMedia scoped to `scope`: every tween and ScrollTrigger it creates is
// reverted on unmount or when a media condition changes, so nothing leaks or doubles up. `build(conditions)`
// receives { reduce, landscape } booleans.
export function useGsap(scope, build, deps = []) {
  useLayoutEffect(() => {
    if (!scope.current) return undefined
    const mm = gsap.matchMedia(scope)
    mm.add({ reduce: '(prefers-reduced-motion: reduce)', motion: '(prefers-reduced-motion: no-preference)', landscape: '(min-aspect-ratio: 9/10)', portrait: '(max-aspect-ratio: 9/10)' }, (ctx) => build(ctx.conditions))
    // Fonts change line lengths and section heights: measure again once they have loaded.
    document.fonts?.ready.then(() => ScrollTrigger.refresh())
    return () => mm.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
