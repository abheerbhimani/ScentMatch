import { useEffect, useRef, useState } from 'react'
import { AUDIENCE_BY_ID, AUDIENCES, browse, catalogueHref, FAMILIES, FAMILY_BY_ID, initialFour, pad, search } from './families.js'
import { ScrollTrigger, useGsap } from './lib/gsap.js'
import { lastInputWasKeyboard, useReveal } from './lib/motion.js'
import { useChromeClip, useWorld, useWorldCover, wordsOverSubject } from './lib/world.js'
import { createRig } from './three/rig.js'
import { FragranceEntry } from './ui/Fragrance.jsx'
import { ErrorAlert, FamilyName, FilterTabs, FocusHeading, Icon, MuseumLabel, Photo, SearchField, SiteFooter, SiteHeader } from './ui/ui.jsx'
import './styles/catalogue.css'

// The collection (DESIGN.md → Layout → Catalogue): six family rooms in fixed order, each in its own light.
// A room opens on four fragrances (two marketed for men, two for women) and a drawer that opens to all
// eight; each room keeps its own drawer. The family and marketing filters live in the URL, the search in
// the page. Data from GET /api/fragrances; nothing here ranks or scores.

const SHOWCASE_SIZES = '(min-width: 1440px) 420px, (min-width: 960px) 30vw, (min-width: 360px) 46vw, 92vw'
const FAMILY_OPTIONS = [{ id: null, label: 'All six' }, ...FAMILIES.map((f) => ({ id: f.id, label: f.name }))]
const AUDIENCE_OPTIONS = [{ id: null, label: 'All' }, ...AUDIENCES]

function Filters({ family, audience, query, onQuery, showFamily = true }) {
  return (
    <div className="catalogue-filters">
      <SearchField
        id="catalogue-search"
        label="Search"
        value={query}
        onChange={onQuery}
        placeholder={family ? `Search ${FAMILY_BY_ID[family].name}: a name, maker or note…` : 'A name, maker or note…'}
      />
      <div className="catalogue-tabs">
        {showFamily && (
          <nav aria-label="Browse by family">
            <FilterTabs label="Family" options={FAMILY_OPTIONS} value={family ?? null} href={(id) => catalogueHref(id, audience)} />
          </nav>
        )}
        <nav aria-label="Browse by how fragrances are marketed">
          <FilterTabs label="Marketed for" options={AUDIENCE_OPTIONS} value={audience ?? null} href={(id) => catalogueHref(family, id)} />
        </nav>
      </div>
    </div>
  )
}

// "3 of 48 fragrances, marketed for men, matching “rose”." Empty when nothing narrows the list.
function countLine(n, total, audience, query) {
  if (!audience && !query.trim()) return ''
  const parts = [n === total ? `${total} fragrances` : `${n} of ${total} fragrances`]
  if (audience) parts.push(AUDIENCE_BY_ID[audience].phrase.toLowerCase())
  if (query.trim()) parts.push(`matching “${query.trim()}”`)
  return `${parts.join(', ')}.`
}

function NoMatch({ query, onClear, children }) {
  return (
    <div className="catalogue-empty">
      <p className="t-lead">No fragrances match “{query.trim()}”{children}.</p>
      <p className="t-caption">Try a maker (Chanel), a note (vanilla, bergamot) or part of a name.</p>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onClear}>Clear the search</button>
    </div>
  )
}

function CatalogueState({ catalogue, onRetry, children }) {
  if (catalogue.status === 'error') {
    return (
      <div className="wrap catalogue-state">
        <ErrorAlert onRetry={onRetry}>{catalogue.error.message}</ErrorAlert>
      </div>
    )
  }
  if (catalogue.status !== 'ready') {
    return (
      <div className="wrap catalogue-state" aria-busy="true">
        <p className="sr-only" role="status">Loading the collection…</p>
        <div className="room-grid">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skel" style={{ aspectRatio: '4 / 5' }} />
          ))}
        </div>
      </div>
    )
  }
  return children
}

// One family's fragrances: four to begin, and the drawer for the rest. Filtered or searched, every match shows.
function RoomGrid({ fam, items, narrowed, open, onToggle }) {
  const drawerRef = useRef(null)
  const first = narrowed ? items : initialFour(items)
  const rest = narrowed ? [] : items.filter((f) => !first.includes(f))
  const drawerId = `drawer-${fam.slug}`
  return (
    <>
      <ul className="room-grid">
        {first.map((f) => (
          <li key={f.id}>
            <FragranceEntry fragrance={f} variant="showcase" sizes={SHOWCASE_SIZES} />
          </li>
        ))}
      </ul>
      {rest.length > 0 && (
        <>
          <div className={`drawer${open ? ' is-open' : ''}`} id={drawerId} inert={!open || undefined} ref={drawerRef}>
            <div className="drawer-inner">
              <ul className="room-grid">
                {rest.map((f, i) => (
                  <li key={f.id} style={{ '--i': i }}>
                    <FragranceEntry fragrance={f} variant="showcase" sizes={SHOWCASE_SIZES} />
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="drawer-foot">
            <button
              type="button"
              className="btn btn-ghost drawer-button"
              aria-expanded={open}
              aria-controls={drawerId}
              onClick={() => {
                onToggle()
                // Opened from the keyboard: the new fragrances sit above the button, so take focus to the first.
                if (!open && lastInputWasKeyboard()) requestAnimationFrame(() => drawerRef.current?.querySelector('a')?.focus())
              }}
            >
              {open ? 'Show fewer' : `Explore all ${items.length} ${fam.name}`}
              <Icon name={open ? 'back' : 'plus'} />
            </button>
            <p className="sr-only" role="status">
              {open ? `${rest.length} more ${fam.name} fragrances shown.` : ''}
            </p>
          </div>
        </>
      )}
    </>
  )
}

function Room({ fam, items, narrowed, audience, open, onToggle, index }) {
  return (
    <section className="room" aria-labelledby={`room-${fam.slug}`} data-family={FAMILIES.indexOf(fam)}>
      <div className="wrap room-inner">
        <header className="room-head">
          <h2 className="t-display fit-name room-name" id={`room-${fam.slug}`}>
            <FamilyName name={fam.name} />
          </h2>
          <p className="t-headline room-line">{fam.line}</p>
          <a className="btn-text" href={catalogueHref(fam.id, audience)}>
            The {fam.name} room
            <Icon name="arrow" />
          </a>
          <MuseumLabel className="room-label" plate={`Plate ${pad(index)} / 06`} title={`${fam.name} light`}>
            {fam.description}
          </MuseumLabel>
        </header>
        <div className="room-body">
          {items.length ? (
            <RoomGrid fam={fam} items={items} narrowed={narrowed} open={open} onToggle={onToggle} />
          ) : (
            <p className="catalogue-none">No {AUDIENCE_BY_ID[audience]?.label.toLowerCase()} {fam.name} fragrances are in the catalogue yet.</p>
          )}
        </div>
      </div>
    </section>
  )
}

const PHOTO_NOTE =
  'Each photograph is of the exact product: from its maker’s own page or, where that couldn’t be visited, an established stockist’s product page. None is licensed for reuse; each is credited on its fragrance’s page.'

// The room in the middle of the screen sets the light behind the page: it holds while a room fills the middle
// and blends across each boundary between rooms. With no rooms (nothing matches) it rests on the studio.
function useRoomLight(controller, enabled, deps) {
  useEffect(() => {
    if (!enabled) return undefined
    let tops = []
    let fams = []
    const measure = () => {
      const rooms = [...document.querySelectorAll('.room')]
      fams = rooms.map((r) => Number(r.dataset.family))
      tops = rooms.map((r) => r.getBoundingClientRect().top + window.scrollY)
    }
    const update = () => {
      const c = controller.current
      if (!c) return
      if (!fams.length) return c.setFamily(-1)
      const v = window.scrollY + window.innerHeight / 2
      const band = window.innerHeight * 0.3
      let f = fams[0]
      for (let i = 1; i < tops.length; i++) {
        const x = Math.min(1, Math.max(0, (v - tops[i] + band) / (2 * band)))
        if (x <= 0) break
        f = fams[i - 1] + (fams[i] - fams[i - 1]) * x * x * (3 - 2 * x)
      }
      c.setFamily(f)
    }
    const onResize = () => (measure(), update())
    // Drawers opening and photographs arriving move the rooms: measure again whenever the page changes size.
    const ro = new ResizeObserver(onResize)
    ro.observe(document.body)
    onResize()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', onResize)
    return () => {
      ro.disconnect()
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', onResize)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

// A family's own page opens on its world (the homepage's, drawn alone as the result's reveal is), its words on the
// world's open side as in its chapter; the room follows on a ground of its own that covers the world as it rises.
function FamilyRoomPage({ fam, catalogue, audience, query, onQuery, open, onToggle, onRetry, still, rigRef }) {
  const index = FAMILIES.indexOf(fam)
  const all = catalogue.status === 'ready' ? browse(catalogue.fragrances, { families: [fam.id] }) : []
  const narrowedBy = Boolean(audience || query.trim())
  const items = search(browse(all, { audience }), query)
  const headRef = useRef(null)
  // Scrolling through the head drifts the camera, as it does through a chapter; on a portrait screen the light comes
  // down as the words rise over the subject.
  useGsap(headRef, () => {
    const copy = headRef.current.querySelector('.family-copy')
    const update = (st) => {
      rigRef.current.chapter = st.progress
      rigRef.current.read = wordsOverSubject([copy])
    }
    ScrollTrigger.create({ trigger: headRef.current, start: 'top top', end: 'bottom top', onUpdate: update, onRefresh: update })
  }, [fam.id])
  return (
    <>
      <header className={`family-head ${index % 2 ? 'is-right' : 'is-left'}`} ref={headRef}>
        {still && <Photo base={`/images/families/${fam.slug}-hero`} widths={[900, 1600]} ratio={fam.hero.ratio} sizes="100vw" alt="" eager className="family-still" />}
        <div className="wrap family-head-inner">
          <div className="family-copy clip-chrome">
            <a className="btn-text family-back" href={catalogueHref(null, audience)}>
              <Icon name="back" />
              The whole collection
            </a>
            <h1 className="t-mega fit-name family-title" tabIndex={-1}>
              <FamilyName name={fam.name} />
            </h1>
            <p className="t-headline family-line">{fam.line}</p>
            <p className="t-body soft family-desc">{fam.description}</p>
            <p className="chapter-notes">
              <span className="t-label mute">Think of</span>
              <span>{fam.notes.join(' · ')}</span>
            </p>
            <MuseumLabel plate={`Plate ${pad(index)} / 06`} title={fam.world.shows}>
              {still ? 'Photograph shown where 3D isn’t available.' : fam.world.label}
            </MuseumLabel>
          </div>
        </div>
      </header>
      <section className="room is-page ground-espresso" aria-labelledby="family-list-title" data-family={index}>
        <div className="wrap room-inner">
          <header className="room-head">
            <h2 className="t-headline" id="family-list-title">
              {catalogue.status === 'ready' ? `${all.length} ${fam.name} fragrances` : `${fam.name} fragrances`}
            </h2>
            <Filters family={fam.id} audience={audience} query={query} onQuery={onQuery} showFamily={false} />
            <p className="t-caption catalogue-count" role="status">
              {catalogue.status === 'ready' ? countLine(items.length, all.length, audience, query) : ''}
            </p>
          </header>
          <div className="room-body">
            <CatalogueState catalogue={catalogue} onRetry={onRetry}>
              {items.length ? (
                <RoomGrid fam={fam} items={items} narrowed={narrowedBy} open={open} onToggle={onToggle} />
              ) : (
                <NoMatch query={query} onClear={() => onQuery('')}>
                  {audience ? ` among ${fam.name} fragrances ${AUDIENCE_BY_ID[audience].phrase.toLowerCase()}` : ` in ${fam.name}`}
                </NoMatch>
              )}
            </CatalogueState>
          </div>
        </div>
        <div className="wrap catalogue-note"><p className="t-caption">{PHOTO_NOTE}</p></div>
      </section>
    </>
  )
}

export default function Catalogue({ catalogue, family, audience, onStart, onRetry }) {
  const revealRef = useReveal()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState({})
  const fam = family && FAMILY_BY_ID[family]
  const start = fam ? FAMILIES.indexOf(fam) : 0
  const rootRef = useRef(null)
  const rigRef = useRef(null)
  if (rigRef.current === null) rigRef.current = createRig()
  // A family page shows its world; the whole collection, the rooms' moving light.
  const { status, controller } = useWorld(
    () =>
      fam
        ? import('./three/homeWorld.js').then((m) => m.createHomeWorld({ only: start, rig: rigRef.current }))
        : import('./three/atmosphere.js').then((m) => m.createAtmosphere({ family: start, dim: 0.18 })),
    [fam ? fam.id : null],
  )
  const still = status === 'off' || status === 'failed'
  useWorldCover(rootRef, '.room.is-page', [fam ? fam.id : null])
  useChromeClip(rootRef, '.family-copy', [fam ? fam.id : null])
  const ready = catalogue.status === 'ready'
  const narrowed = Boolean(audience || query.trim())
  const items = ready ? search(browse(catalogue.fragrances, { audience }), query) : []
  const rooms = FAMILIES.map((f) => [f, browse(items, { families: [f.id] })]).filter(([, list]) => list.length || !query.trim())
  const toggle = (id) => setOpen((o) => ({ ...o, [id]: !o[id] }))

  // The whole collection's light follows the room in view.
  useRoomLight(controller, !fam, [fam, ready, query, audience, status])

  return (
    <FocusHeading className={`catalogue${status === 'live' ? ' has-light' : ''}`}>
      <div className="catalogue-backdrop" data-atm={FAMILIES[start].slug} aria-hidden="true" />
      <SiteHeader onStart={onStart} current="catalogue" />
      <main
        id="main"
        ref={(el) => {
          revealRef.current = el
          rootRef.current = el
        }}
      >
        {fam ? (
          <FamilyRoomPage fam={fam} catalogue={catalogue} audience={audience} query={query} onQuery={setQuery} open={Boolean(open[fam.id])} onToggle={() => toggle(fam.id)} onRetry={onRetry} still={still} rigRef={rigRef} />
        ) : (
          <>
            <header className="wrap catalogue-head">
              <h1 className="t-display" tabIndex={-1}>
                The collection
              </h1>
              <div className="catalogue-intro">
                <p className="t-lead">
                  {ready ? `${catalogue.fragrances.length} real fragrances` : 'Real fragrances'} in six rooms, one for each
                  family, each fragrance with its sources listed.
                </p>
                <p className="t-caption">
                  Every family has four fragrances marketed for women and four for men. A family isn’t masculine or
                  feminine: browse by how each maker markets a fragrance only if it helps.
                </p>
              </div>
              <Filters family={null} audience={audience} query={query} onQuery={setQuery} />
              <p className="t-caption catalogue-count" role="status">
                {ready ? countLine(items.length, catalogue.fragrances.length, audience, query) : ''}
              </p>
            </header>
            <CatalogueState catalogue={catalogue} onRetry={onRetry}>
              {ready && !items.length && query.trim() ? (
                <div className="wrap">
                  <NoMatch query={query} onClear={() => setQuery('')}>
                    {audience ? ` among fragrances ${AUDIENCE_BY_ID[audience].phrase.toLowerCase()}` : ''}
                  </NoMatch>
                </div>
              ) : (
                rooms.map(([f, list]) => (
                  <Room key={f.id} fam={f} index={FAMILIES.indexOf(f)} items={list} narrowed={narrowed} audience={audience} open={Boolean(open[f.id])} onToggle={() => toggle(f.id)} />
                ))
              )}
              <div className="wrap catalogue-note"><p className="t-caption">{PHOTO_NOTE}</p></div>
            </CatalogueState>
          </>
        )}
      </main>
      <SiteFooter onStart={onStart} />
    </FocusHeading>
  )
}
