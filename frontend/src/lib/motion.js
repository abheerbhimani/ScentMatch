import { useEffect, useRef, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

// Screen and question changes fade *through*: the old state leaves, a short gap, then the new state rises.
// The exit uses the View Transitions API (a snapshot that blocks taps on content the user hasn't seen); the
// entrance runs on the live page with the Web Animations API, so the new state is clickable while it rises.
// Keyboard-initiated question changes are instant. Timings come from the CSS tokens, so reduced motion
// (which zeroes travel and blur) applies here too.
const PLAN = {
  screen: { out: '--vt-screen-out', gap: '--vt-screen-gap', in: '--vt-screen-in', rise: 1, target: () => document.getElementById('root') },
  question: { out: '--vt-question-out', gap: '--vt-question-gap', in: '--vt-question-in', rise: 1, target: questionParts },
  'question-back': { out: '--vt-question-out', gap: '--vt-question-gap', in: '--vt-question-in', rise: -1, target: questionParts },
  'question-key': {},
}

function questionParts() {
  return [document.querySelector('.q-text'), document.querySelector('.quiz-body .stage'), ...document.querySelectorAll('.q-answers .tile, .q-answers [data-enter]'), document.querySelector('.quiz-notes')]
}

let current = 0
const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
const ms = (name) => (name ? parseFloat(token(name)) || 0 : 0)

function enter(plan, delay) {
  const targets = [plan.target()].flat().filter((el) => el?.animate)
  const rise = parseFloat(token('--distance-base')) * plan.rise || 0
  const blur = parseFloat(token('--blur-medium')) * 0.5 || 0
  const stagger = ms('--duration-stagger')
  targets.forEach((el, i) =>
    el.animate(
      [
        { opacity: 0, transform: `translateY(${rise}px)`, filter: `blur(${blur}px)` },
        { opacity: 1, transform: 'none', filter: 'none' },
      ],
      { duration: ms(plan.in), delay: delay + i * stagger, easing: token('--ease-smooth-out'), fill: 'backwards' },
    ),
  )
}

export function viewTransition(update, kind = 'screen') {
  const plan = PLAN[kind]
  const hold = ms(plan.out) + ms(plan.gap)
  if (!document.startViewTransition || !plan.out) {
    flushSync(update)
    if (kind === 'screen') window.scrollTo(0, 0)
    if (plan.in) enter(plan, 0)
    return
  }
  const root = document.documentElement
  const id = ++current
  root.dataset.vt = kind
  const t = document.startViewTransition(() => {
    flushSync(update)
    if (kind === 'screen') window.scrollTo(0, 0)
    enter(plan, hold)
  })
  t.ready.catch(() => {})
  t.finished.finally(() => {
    if (id === current) delete root.dataset.vt
  })
}

// The most recent input modality, so callers can treat keyboard changes as immediate.
let keyboard = false
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    if (!e.metaKey && !e.ctrlKey && !e.altKey) keyboard = true
  }, true)
  window.addEventListener('pointerdown', () => {
    keyboard = false
  }, true)
}
export const lastInputWasKeyboard = () => keyboard

export function useMedia(query) {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => window.matchMedia(query).matches,
  )
}

export const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)')

// Elements marked data-reveal inside the returned ref fade up once as they enter the viewport. Without JS
// or IntersectionObserver, content is simply visible.
export function useReveal(enabled = true) {
  const ref = useRef(null)
  useEffect(() => {
    const root = ref.current
    if (!enabled || !root || !('IntersectionObserver' in window)) return undefined
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          e.target.classList.add('is-in')
          io.unobserve(e.target)
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0 },
    )
    root.classList.add('reveal-ready')
    const watch = () => root.querySelectorAll('[data-reveal]:not(.is-in)').forEach((el) => io.observe(el))
    watch()
    const mo = new MutationObserver(watch)
    mo.observe(root, { childList: true, subtree: true })
    return () => {
      io.disconnect()
      mo.disconnect()
    }
  }, [enabled])
  return ref
}
