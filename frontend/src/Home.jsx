import { useEffect, useRef } from 'react'
import { FAMILIES, pad } from './families.js'
import { gsap, ScrollTrigger, useGsap } from './lib/gsap.js'
import { useReducedMotion, useReveal } from './lib/motion.js'
import { useChromeClip, useWorld, useWorldCover, wordsOverSubject } from './lib/world.js'
import { quizPhoto } from './media.js'
import { createRig } from './three/rig.js'
import { FragranceEntry, ProductShot } from './ui/Fragrance.jsx'
import Rose from './ui/Rose.jsx'
import { FamilyName, Icon, MuseumLabel, Photo, Rail, SiteFooter, SiteHeader } from './ui/ui.jsx'
import './styles/home.css'

// The homepage film (DESIGN.md → Layout → Homepage, the surface brief's direction contract). The bottle's
// beats are one GSAP timeline scrubbed over a tall section with a sticky stage; its type sits on the same
// timeline, so words and 3D never drift apart. The six families scroll in normal flow over the fixed world,
// whose position is read from where the chapters are on the page. No pinning, no scroll-jacking.

const clamp01 = (x) => Math.min(1, Math.max(0, x))
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

function BeginButton({ onStart, label = 'Begin the quiz' }) {
  return (
    <button type="button" className="btn btn-primary" onClick={onStart}>
      {label}
      <Icon name="arrow" />
    </button>
  )
}

/* ---------- 1. The bottle ---------- */

function Hero({ onStart }) {
  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <div className="hero-stage">
        <div className="beat beat-0">
          <h1 className="t-hero hero-title" id="hero-title">
            The scent of what you already <span className="tone-2">love.</span>
          </h1>
          <p className="t-lead hero-lead">
            Twelve questions about evenings, desserts, weather and colour. No perfume vocabulary. Then your profile across
            six fragrance families, and real fragrances to discover.
          </p>
          <div className="hero-actions">
            <BeginButton onStart={onStart} />
            <a className="btn-text" href="#families">Explore the six families</a>
          </div>
        </div>
        <div className="beat beat-1">
          <p className="t-display">
            Twelve everyday questions. <span className="tone-2">No perfume vocabulary.</span>
          </p>
          <p className="t-body soft">An evening, a dessert, the weather, a colour. Every answer is pictured.</p>
        </div>
        <div className="beat beat-2">
          <p className="t-display">
            Your answers become a profile across <span className="tone-2">six fragrance families.</span>
          </p>
          <p className="t-body soft">Learned from 86 real survey responses, with 20 more held back to test it fairly.</p>
        </div>
        <div className="beat beat-3">
          <p className="t-display">
            Six families, <span className="tone-2">from bright to rich.</span>
          </p>
          <ol className="beat-list">
            {FAMILIES.map((f, i) => (
              <li key={f.id}>
                <span className="num mute">{pad(i)}</span> {f.name}
              </li>
            ))}
          </ol>
        </div>
        <MuseumLabel className="hero-label" title="An illustrative bottle, modelled in 3D.">
          ScentMatch doesn’t make or sell perfume.
        </MuseumLabel>
        <p className="hero-cue t-label mute" aria-hidden="true">Scroll</p>
      </div>
    </section>
  )
}

/* ---------- 2. The six families ---------- */

function Families({ counts, still }) {
  return (
    <section className="families" id="families" aria-labelledby="families-title">
      <h2 className="sr-only" id="families-title">The six fragrance families</h2>
      <nav className="chapter-index" aria-label="The six families">
        <ol>
          {FAMILIES.map((f, i) => (
            <li key={f.id}>
              <a href={`#family-${f.slug}`} data-index={i}>
                <span className="num">{pad(i)}</span>
                <span className="chapter-index-name">{f.name}</span>
                <span className="chapter-index-bar" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ol>
      </nav>
      {FAMILIES.map((f, i) => (
        <article key={f.id} className={`chapter ${i % 2 ? 'is-right' : 'is-left'}`} id={`family-${f.slug}`} aria-labelledby={`chapter-${f.slug}`}>
          {still && (
            <Photo
              base={`/images/families/${f.slug}-hero`}
              widths={[900, 1600]}
              ratio={f.hero.ratio}
              sizes="100vw"
              alt={f.hero.alt}
              className="chapter-still"
            />
          )}
          <div className="chapter-copy clip-chrome">
            <h3 className="t-mega fit-name chapter-name" id={`chapter-${f.slug}`}>
              <FamilyName name={f.name} />
            </h3>
            <p className="t-headline chapter-line">{f.line}</p>
            <p className="t-body chapter-desc">{f.description}</p>
            <p className="chapter-notes">
              <span className="t-label mute">Think of</span>
              <span>{f.notes.join(' · ')}</span>
            </p>
            <a className="btn-text" href={`#/catalogue/${f.id}`}>
              {counts?.[f.id] ? `${counts[f.id]} ${f.name} fragrances` : `${f.name} fragrances`}
              <Icon name="arrow" />
            </a>
            <MuseumLabel plate={`Plate ${pad(i)} / 06`} title={f.world.shows}>
              {still ? 'Photograph shown where 3D isn’t available.' : f.world.label}
            </MuseumLabel>
          </div>
        </article>
      ))}
    </section>
  )
}

/* ---------- 3. How it works ---------- */

const STORY_TILES = [
  ['q01', 'Somewhere warm and dimly lit indoors'],
  ['q02', 'Dark chocolate'],
  ['q03', 'Fresh laundry or clean sheets'],
  ['q10', 'Late at night'],
]
const STORY_STEPS = [
  { title: 'Twelve everyday questions.', text: 'An evening, a dessert, the weather, a colour. Every answer is pictured, and none of them needs a perfume word.' },
  {
    title: 'Each answer nudges six families.',
    text: 'ScentMatch learned those nudges from 86 real survey responses, by comparing what people chose with the scents they like most. Twenty more are held back, unseen, to test it fairly.',
  },
  { title: 'Your profile, drawn as a rose.', text: 'All six families in a fixed order. Each wedge’s area shows its share of your estimated profile, and you see the answers that shaped it.' },
  { title: 'Then, real fragrances.', text: 'One to start with and up to three more from your strongest families, each a real fragrance with its sources listed. Chosen by family, not predicted.' },
]
const LINK_TEXT = 'Hot coffee or chai'
const LINK_ANSWER = quizPhoto('q05', LINK_TEXT)

function StoryVisual({ step, picks }) {
  if (step === 0) {
    return (
      <div className="sv-grid">
        {STORY_TILES.map(([qid, text]) => {
          const ph = quizPhoto(qid, text)
          return <Photo key={qid} base={`/images/quiz/${ph.src}`} widths={[400, 720]} ratio={[720, 900]} sizes="(min-width: 960px) 10vw, 22vw" alt="" />
        })}
      </div>
    )
  }
  if (step === 1) {
    return (
      <div className="sv-links">
        <div className="sv-answer">
          <Photo base={`/images/quiz/${LINK_ANSWER.src}`} widths={[400, 720]} ratio={[720, 900]} sizes="(min-width: 960px) 14vw, 30vw" alt="" />
          <span className="t-caption">{LINK_TEXT}</span>
        </div>
        <svg className="sv-lines" viewBox="0 0 100 600" preserveAspectRatio="none" focusable="false" aria-hidden="true">
          {FAMILIES.map((f, i) => (
            <path key={f.id} d={`M0 300 C 55 300, 45 ${50 + i * 100}, 100 ${50 + i * 100}`} />
          ))}
        </svg>
        <ol className="sv-families">
          {FAMILIES.map((f) => (
            <li key={f.id}>{f.name}</li>
          ))}
        </ol>
      </div>
    )
  }
  if (step === 2) {
    return (
      <div className="sv-rose">
        <Rose families={FAMILIES} />
      </div>
    )
  }
  return (
    <div className="sv-picks">
      {picks.map((f) => (
        <ProductShot key={f.id} fragrance={f} sizes="(min-width: 960px) 12vw, 28vw" />
      ))}
    </div>
  )
}

function Story({ fragrances }) {
  const picks = []
  for (const f of fragrances ?? []) {
    if (picks.length < 3 && f.image?.kind === 'official' && !picks.some((p) => p.family === f.family || p.brand === f.brand)) picks.push(f)
  }
  return (
    <section className="story ground-chocolate" id="how" aria-labelledby="story-title">
      <div className="wrap">
        <h2 className="t-display story-title" id="story-title" data-reveal>
          How ScentMatch works
        </h2>
        <ol className="story-steps">
          {STORY_STEPS.map((s, i) => (
            <li key={s.title} className="story-step">
              <div className="story-visual" aria-hidden="true">
                <StoryVisual step={i} picks={picks} />
              </div>
              <h3 className="t-headline">
                <span className="num story-num">{pad(i)}</span> {s.title}
              </h3>
              <p className="t-body soft">{s.text}</p>
            </li>
          ))}
        </ol>
        <a className="btn-text story-more" href="#/about">
          The method, honestly
          <Icon name="arrow" />
        </a>
      </div>
    </section>
  )
}

/* ---------- 4. The collection ---------- */

function Collection({ fragrances }) {
  if (!fragrances?.length) return null
  const shown = FAMILIES.map((fam) => fragrances.find((f) => f.family === fam.id && f.image)).filter(Boolean)
  return (
    <section className="collection ground-espresso" aria-labelledby="collection-title">
      <div className="wrap collection-head">
        <h2 className="t-display" id="collection-title" data-reveal>
          A collection of real fragrances
        </h2>
        <p className="t-lead" data-reveal>
          {fragrances.length} fragrances across the six families, four marketed for women and four for men in each. One
          from every family to begin.
        </p>
      </div>
      <Rail label="One fragrance from each family">
        {shown.map((f) => (
          <li key={f.id}>
            <FragranceEntry fragrance={f} variant="card" sizes="(min-width: 960px) 300px, 66vw" />
          </li>
        ))}
      </Rail>
      <div className="wrap collection-foot">
        <a className="btn btn-ghost" href="#/catalogue">
          Browse all {fragrances.length}
          <Icon name="arrow" />
        </a>
      </div>
    </section>
  )
}

function Closing({ onStart }) {
  return (
    <section className="closing ground-night" aria-labelledby="closing-title">
      <div className="wrap closing-inner">
        <h2 className="t-hero closing-title" id="closing-title" data-reveal>
          Find where you sit among <span className="tone-2">six families.</span>
        </h2>
        <div className="closing-side" data-reveal>
          <p className="t-lead">Twelve questions. Your answers aren’t stored. Real fragrances at the end.</p>
          <BeginButton onStart={onStart} />
        </div>
      </div>
    </section>
  )
}

/* ---------- the film's choreography ---------- */

// The bottle's beats (landscape framing; the world adapts it for portrait screens). Each beat holds, then
// the camera moves while the words change. Values are the rig's (three/rig.js).
const BEATS = {
  b1: { az: 0.42, el: 0.05, fill: 0.84, nx: -0.32, ny: -0.08, cy: 1.0, rotY: -0.06 },
  b2: { az: 0.62, el: 0.2, fill: 2.4, nx: 0.42, ny: 0.04, cy: 1.72, rotY: 0.08 },
  b3: { az: 1.36, el: 0.03, fill: 0.7, nx: 0.0, ny: -0.06, cy: 1.05, rotY: 0.32 },
  // The spray: the camera leans in toward the atomiser, then keeps drifting while the mist spreads. No rotY: the
  // nozzle must not turn under its own mist.
  spray: { az: 1.46, el: 0.02, fill: 0.9, nx: 0.24, ny: -0.08, cy: 1.36 },
  drift: { az: 1.53, el: 0.03, fill: 0.92, nx: 0.25, ny: -0.08, cy: 1.37 },
  dive: { az: 0.02, el: 0.0, fill: 6.2, nx: 0, ny: 0, cy: 0.66, rotY: 0.0 },
}

function useFilm(root, rigRef, reduce) {
  useGsap(root, (c) => {
    const rig = rigRef.current
    const hero = root.current.querySelector('.hero')
    const beats = [...hero.querySelectorAll('.beat')]
    if (c.reduce) {
      // A still composition: the first beat, the bottle at rest, every word visible in normal flow. Past the bottle
      // the families' worlds take over at once (the world dips through the dark as it changes, no travel).
      Object.assign(rig, createRig(), { family: rig.family })
      ScrollTrigger.create({ trigger: hero, start: 'bottom 55%', end: 'max', onToggle: (s) => (rig.dive = s.isActive ? 1 : 0) })
      return
    }
    const tl = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom bottom', scrub: 1 },
    })
    const show = (el, at) => tl.fromTo(el, { autoAlpha: 0, y: 48, filter: 'blur(8px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.7, ease: 'power3.out' }, at)
    const hide = (el, at) => tl.to(el, { autoAlpha: 0, y: -40, filter: 'blur(6px)', duration: 0.6, ease: 'power2.in' }, at)
    tl.set(beats.slice(1), { autoAlpha: 0 }, 0)
    // Beat 0 holds, then the camera orbits and pushes in while the cap lifts away.
    hide(beats[0], 1.1)
    tl.to(rig, { ...BEATS.b1, duration: 2.1 }, 1.0)
    tl.to(rig, { cap: 1, duration: 2.0, ease: 'power1.inOut' }, 1.3)
    show(beats[1], 2.6)
    // Beat 2: the macro, the atomiser and the glass edge, with depth of field.
    hide(beats[1], 4.2)
    tl.to(rig, { ...BEATS.b2, duration: 1.7 }, 4.1)
    tl.to(rig, { focus: 1, duration: 1.2 }, 4.6)
    show(beats[2], 5.4)
    // Beat 3: the profile, six lights crossing behind the glass (and behind the spray).
    hide(beats[2], 6.8)
    tl.to(rig, { focus: 0, duration: 0.6 }, 6.7)
    tl.to(rig, { ...BEATS.b3, duration: 1.5 }, 6.8)
    tl.to(rig, { strips: 1, duration: 0.6 }, 7.3)
    tl.fromTo(rig, { sweep: 0 }, { sweep: 1, duration: 7.0, ease: 'none' }, 7.2)
    show(beats[3], 7.9)
    // The spray, the film's highlight (three/mist.js has its stages): as the camera settles in profile the atomiser is
    // pressed slowly, the jet leaves the nozzle in slow motion, and the cloud spreads across the six lights, catching
    // their colours, and evaporates before the dive; the camera leans in toward the atomiser and drifts while it does.
    // It takes about 2.1 screens of scroll, so a quick scroll still sees it. Scrubbed, so it plays backward too.
    tl.fromTo(rig, { spray: 0 }, { spray: 1, duration: 6.0, ease: 'none' }, 8.1)
    tl.to(rig, { ...BEATS.spray, duration: 1.5 }, 8.3)
    tl.to(rig, { ...BEATS.drift, duration: 4.3, ease: 'sine.inOut' }, 9.8)
    // The dive: into the liquid, surfacing in the first family.
    hide(beats[3], 14.2)
    tl.to(rig, { strips: 0, duration: 0.4 }, 14.2)
    tl.to(rig, { ...BEATS.dive, duration: 1.0, ease: 'power2.in' }, 14.2)
    tl.to(rig, { lift: 1, duration: 0.6 }, 14.4)
    tl.fromTo(rig, { dive: 0 }, { dive: 1, duration: 0.9, ease: 'none' }, 14.6)
  }, [])

  // The families: the world's position is read from where the chapters sit relative to the middle of the
  // screen. Each world holds while its words are centred and transforms in the gap between chapters.
  useEffect(() => {
    const el = root.current
    const rig = rigRef.current
    const copies = [...el.querySelectorAll('.chapter-copy')]
    const index = el.querySelector('.chapter-index')
    const links = [...index.querySelectorAll('a')]
    let centers = []
    let last = -1
    const measure = () => {
      centers = copies.map((c) => {
        const r = c.getBoundingClientRect()
        return r.top + window.scrollY + r.height / 2
      })
    }
    const update = () => {
      if (!centers.length) measure()
      const v = window.scrollY + window.innerHeight / 2
      let fam = 0
      let chap = 0
      if (v <= centers[0]) {
        fam = 0
        chap = 0
      } else if (v >= centers[5]) {
        fam = 5
        chap = clamp01((v - centers[5]) / (window.innerHeight * 0.9))
      } else {
        let i = 0
        while (i < 4 && v >= centers[i + 1]) i++
        const t = (v - centers[i]) / (centers[i + 1] - centers[i])
        fam = i + smoothstep(0.34, 0.66, t)
        chap = t
      }
      rig.family = fam
      rig.chapter = chap
      rig.read = wordsOverSubject(copies)
      const current = Math.round(fam)
      links.forEach((a, i) => a.style.setProperty('--fill', i < current ? 1 : i === current ? Math.min(1, 0.5 + (fam - current) + chap * 0.5) : 0))
      if (current !== last) {
        last = current
        links.forEach((a, i) => (i === current ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current')))
      }
    }
    const st = ScrollTrigger.create({ trigger: el.querySelector('.families'), start: 'top bottom', end: 'bottom top', onRefresh: () => (measure(), update()), onUpdate: update })
    const shown = ScrollTrigger.create({ trigger: el.querySelector('.families'), start: 'top 70%', end: 'bottom 40%', toggleClass: { targets: index, className: 'is-on' } })
    window.addEventListener('resize', measure)
    measure()
    update()
    return () => {
      st.kill()
      shown.kill()
      window.removeEventListener('resize', measure)
    }
  }, [root, rigRef, reduce])
}

export default function Home({ onStart, catalogue, anchor }) {
  const revealRef = useReveal(true)
  const rootRef = useRef(null)
  // One mutable object: the scroll film writes it, the render loop reads it every frame.
  const rigRef = useRef(null)
  if (rigRef.current === null) rigRef.current = Object.assign(createRig(), { family: 0 })
  const reduce = useReducedMotion()
  const { status } = useWorld(() => import('./three/homeWorld.js').then((m) => m.createHomeWorld({ rig: rigRef.current })), [])
  const still = status === 'off' || status === 'failed'
  useFilm(rootRef, rigRef, reduce)
  // Once How it works covers the screen the canvas has nothing to show.
  useWorldCover(rootRef, '#how')
  useChromeClip(rootRef, '.chapter-copy')
  const fragrances = catalogue?.status === 'ready' ? catalogue.fragrances : null
  const counts = catalogue?.status === 'ready' ? Object.fromEntries(catalogue.families.map((f) => [f.id, f.count])) : null

  // Arriving with a section in the URL: the screen transition scrolls to the top as the page lands, so wait.
  useEffect(() => {
    if (!anchor) return undefined
    const raf = requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView())
    return () => cancelAnimationFrame(raf)
  }, [anchor])

  return (
    <div
      className="home"
      ref={(el) => {
        rootRef.current = el
        revealRef.current = el
      }}
    >
      {status !== 'live' && (
        <picture className={`world-still hero-still${status === 'loading' ? '' : ' is-static'}`} aria-hidden="true">
          {/* Rendered from this scene at its first beat (wide 16:10, narrow 3:5). */}
          <source type="image/avif" media="(min-aspect-ratio: 1/1)" srcSet="/images/vessel/bottle-wide-800.avif 800w, /images/vessel/bottle-wide-1600.avif 1600w" sizes="100vw" width="1600" height="1000" />
          <source type="image/avif" srcSet="/images/vessel/bottle-narrow-720.avif 720w, /images/vessel/bottle-narrow-1080.avif 1080w" sizes="100vw" />
          <source media="(min-aspect-ratio: 1/1)" srcSet="/images/vessel/bottle-wide-800.jpg 800w, /images/vessel/bottle-wide-1600.jpg 1600w" sizes="100vw" width="1600" height="1000" />
          <img src="/images/vessel/bottle-narrow-1080.jpg" srcSet="/images/vessel/bottle-narrow-720.jpg 720w, /images/vessel/bottle-narrow-1080.jpg 1080w" sizes="100vw" width="1080" height="1800" alt="" fetchPriority="high" />
        </picture>
      )}
      <SiteHeader onStart={onStart} />
      <main id="main">
        <Hero onStart={onStart} />
        <Families counts={counts} still={still} />
        <Story fragrances={fragrances} />
        <Collection fragrances={fragrances} />
        <Closing onStart={onStart} />
      </main>
      <SiteFooter onStart={onStart} />
    </div>
  )
}
