import { useRef, useState } from 'react'
import { browse, COLLECTION_BY_ID, COLLECTIONS, FAMILIES, FAMILY_BY_ID, pad } from './families.js'
import { ScrollTrigger, useGsap } from './lib/gsap.js'
import { useMedia, useReducedMotion, useReveal } from './lib/motion.js'
import { useChromeClip, useWorld, useWorldCover, wordsOverSubject } from './lib/world.js'
import { quizPhoto } from './media.js'
import { createRig } from './three/rig.js'
import { FragranceEntry } from './ui/Fragrance.jsx'
import Rose from './ui/Rose.jsx'
import { FamilyName, FilterTabs, FocusHeading, Icon, MuseumLabel, Photo, SiteFooter, SiteHeader } from './ui/ui.jsx'
import './styles/result.css'

// Your specimen card (DESIGN.md → Layout → Result): the leading family's world with the verdict, the profile
// drawn and written, the answers that shaped it, real fragrances, then browsing. Renders the API response
// (API.md §5): every number, family and fragrance comes from it; the only arithmetic here is rounding shares
// to whole percentages for display.

const LEVELS = {
  high: { word: 'High', text: 'Your answers point to this family clearly more than the average survey respondent’s do.' },
  med: { word: 'Medium', text: 'Your answers point to this family about as much as the average survey respondent’s do.' },
  low: { word: 'Low', text: 'Your answers point to this family less than the average survey respondent’s do.' },
}

const list = (items) => new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(items)
const pct = (share) => Math.round(share * 100)
// A family name inside a heading may break only after its slash, never mid-word.
const breakable = (name) => name.replace('/', '/\u200b')

function shapeSentence(shape, primary, families) {
  const highs = families.filter((f) => f.level === 'high')
  if (shape === 'clear') {
    return `${primary.label} stands out in your profile. It’s the only family your answers point to clearly more than the average survey respondent’s do.`
  }
  if (shape === 'split') {
    const other = highs.find((f) => f.id !== primary.id)
    return `Your profile leans toward two families: ${primary.label} and ${other.label}. Your answers point to both clearly more than the average survey respondent’s do.`
  }
  if (highs.length >= 3) {
    return `Your profile is fairly balanced across several families. Your answers point to ${highs.length} of them clearly more than the average survey respondent’s do.`
  }
  return 'Your profile is fairly balanced across several families. No single family clearly leads.'
}

// The API's reason opens with a sentence naming the pick's family. When every pick opens with the same
// one, it is said once above them and each pick keeps only its own further sentence. The words are the
// API's own, split only where its sentences end.
function sharedReason(picks) {
  const sentences = picks.map((f) => f.why_it_matches.text.split(/(?<=\.)\s+/))
  const first = sentences[0]?.[0]
  if (picks.length < 2 || !sentences.every((x) => x[0] === first)) return { shared: null, own: (f) => f.why_it_matches }
  return {
    shared: first,
    own: (f) => {
      const rest = f.why_it_matches.text.split(/(?<=\.)\s+/).slice(1).join(' ')
      return rest ? { ...f.why_it_matches, text: rest } : undefined
    },
  }
}

// A collection's picks from the response: the top pick and its alternatives (API.md §5).
const pickList = (set) => (set?.top_pick ? [set.top_pick, ...set.alternatives] : [])
const COLLECTION_OPTIONS = COLLECTIONS.map((c) => ({ id: c.id, label: c.short }))
const collectionWords = (c) => `${COLLECTION_BY_ID[c].short.toLowerCase()} fragrances`
const collectionFrom = (c) => (c === 'everything' ? 'the whole collection' : `the ${COLLECTION_BY_ID[c].short.toLowerCase()} collection`)

// Which collection the picks come from: switching shows another of the three lists the response already holds, so the
// profile and the answers stay exactly as they are and nothing is scored again.
function CollectionSwitch({ collection, onCollection, count }) {
  return (
    <div className="recs-collection" data-reveal>
      <FilterTabs label="Collection" options={COLLECTION_OPTIONS} value={collection} onChange={onCollection} />
      <p className="sr-only" role="status">
        {count === 1 ? 'Showing 1 fragrance' : `Showing ${count} fragrances`} from {collectionFrom(collection)}.
      </p>
      <p className="t-caption">
        Changing this never changes your profile, only which fragrances can be suggested. Men’s and women’s each include any
        unisex fragrances; there are none in the collection right now.
      </p>
    </div>
  )
}

function Recommendations({ data, collection, onCollection, primary, eligible }) {
  const picks = pickList(data.collections?.[collection])
  const everything = pickList(data.collections?.everything)
  const lead = eligible[0]
  const { shared, own } = sharedReason(picks)
  if (!data.catalogue_ready) {
    return (
      <div className="recs-empty">
        <p className="t-label">In development</p>
        <p className="t-body">Fragrance suggestions aren’t available right now. We won’t show made-up ones in their place.</p>
      </div>
    )
  }
  if (!picks.length && everything.length) {
    // Nothing in this collection belongs to the raised families: say so, and never fill the gap from another collection.
    return (
      <div className="recs-empty">
        <p className="t-body">
          None of the {collectionWords(collection)} in our catalogue belong to the families your answers raised, so we haven’t
          suggested any. We never fill the gap with fragrances from a collection you didn’t choose.
        </p>
        <button type="button" className="btn btn-primary" onClick={() => onCollection('everything')}>
          Show me everything
          <Icon name="arrow" />
        </button>
      </div>
    )
  }
  if (!picks.length) {
    return (
      <div className="recs-empty">
        <p className="t-body">
          None of the fragrances in our catalogue belong to the families your answers raised, so we haven’t suggested any.
          Your profile above is still yours to explore.
        </p>
        <a className="btn btn-primary" href="#/catalogue">
          Browse the whole collection
          <Icon name="arrow" />
        </a>
      </div>
    )
  }
  return (
    <>
      {shared && (
        <p className="recs-why" data-reveal>
          <span className="t-label mute">Why they appear</span>
          {shared}
        </p>
      )}
      <div className="recs-top" data-reveal>
        <FragranceEntry fragrance={picks[0]} variant="feature" why={own(picks[0])} tag="Start here" sizes="(min-width: 760px) 34vw, 86vw" />
      </div>
      {picks.length > 1 && (
        <div className="recs-more">
          <h3 className="t-label mute">{picks.length === 2 ? 'One more to explore' : `${picks.length - 1} more to explore`}</h3>
          <ul className="recs-list">
            {picks.slice(1).map((f, i) => (
              <li key={f.id} data-reveal style={{ '--reveal-i': i }}>
                <FragranceEntry fragrance={f} why={own(f)} headingLevel={4} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="recs-links">
        {lead && (
          <a className="btn-text" href={`#/catalogue/${lead}`}>
            The {FAMILY_BY_ID[lead].name} room
            <Icon name="arrow" />
          </a>
        )}
        <a className="btn-text" href="#/catalogue">
          The whole collection
          <Icon name="arrow" />
        </a>
      </div>
      {picks.length < 4 && everything.length > picks.length && (
        <div className="recs-empty">
          <p className="t-body">
            Only {picks.length === 1 ? 'one' : picks.length} of the {collectionWords(collection)} in our catalogue{' '}
            {picks.length === 1 ? 'belongs' : 'belong'} to the families your answers raised, so that’s all we’ve suggested.
            From the whole collection we’d suggest {everything.length}.
          </p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onCollection('everything')}>
            Show me everything
            <Icon name="arrow" />
          </button>
        </div>
      )}
      {!primary.eligible && (
        <p className="t-caption recs-note">
          {primary.label} leads your profile partly because it is a common favourite among survey respondents, so these
          start from the family your answers themselves raised most.
        </p>
      )}
    </>
  )
}

// Browsing, not recommending: the rest of the chosen collection from the families the answers raised (the picks above
// aren't repeated), in catalogue order, filterable by family. The collection is the same choice the picks follow, so
// switching it here switches it everywhere.
function ExploreFamilies({ catalogue, eligible, byId, shown, collection, onCollection }) {
  const [family, setFamily] = useState(null)
  if (catalogue?.status !== 'ready' || !eligible.length) return null
  const narrowed = collection !== 'everything'
  const rest = catalogue.fragrances.filter((f) => !shown.has(f.id))
  const items = browse(rest, { families: family ? [family] : eligible, audience: narrowed ? collection : null })
  const familyOptions = [{ id: null, label: 'All your families' }, ...eligible.map((id) => ({ id, label: byId[id].label }))]
  const which = family ? byId[family].label : 'matching'
  return (
    <section className="explore" aria-labelledby="explore-title">
      <div className="wrap explore-inner">
        <div className="explore-head" data-reveal>
          <h2 className="t-display" id="explore-title">
            {eligible.length === 1 ? `Explore ${breakable(byId[eligible[0]].label)}` : 'Explore your families'}
          </h2>
          <p className="t-body soft">
            The rest of {collectionFrom(collection)} from {eligible.length === 1 ? 'the family' : `the ${eligible.length} families`}{' '}
            your answers raised. This list isn’t ranked: it’s the catalogue, filtered.
          </p>
        </div>
        <div className="explore-filters">
          {eligible.length > 1 && <FilterTabs label="Family" options={familyOptions} value={family} onChange={setFamily} />}
          <FilterTabs label="Collection" options={COLLECTION_OPTIONS} value={collection} onChange={onCollection} />
          <p className="t-caption explore-count" role="status">
            {items.length === 1 ? '1 fragrance' : `${items.length} fragrances`}
            {narrowed ? `, ${collectionFrom(collection)}` : ''}
          </p>
        </div>
        {items.length ? (
          <ul className="explore-grid">
            {items.map((f) => (
              <li key={f.id}>
                <FragranceEntry fragrance={f} variant="card" sizes="(min-width: 960px) 22vw, (min-width: 360px) 46vw, 92vw" />
              </li>
            ))}
          </ul>
        ) : (
          <div className="recs-empty">
            {narrowed ? (
              <>
                <p className="t-body">Every {which} fragrance in {collectionFrom(collection)} is shown above.</p>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onCollection('everything')}>
                  Show me everything
                </button>
              </>
            ) : (
              <p className="t-body">Every {which} fragrance in the collection is shown above.</p>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

function ResultView({ data, catalogue, collection, onCollection, onRetake }) {
  const { profile } = data
  const families = profile.families
  const byId = Object.fromEntries(families.map((f) => [f.id, f]))
  const primary = byId[profile.primary_family]
  const look = FAMILY_BY_ID[primary.id]
  const index = FAMILIES.indexOf(look)
  const eligible = profile.eligible_families
  const picks = pickList(data.collections?.[collection])
  const shown = new Set(picks.map((f) => f.id))
  const signals = profile.signals
  const rootRef = useRef(null)
  const revealRef = useReveal()
  const reduce = useReducedMotion()
  const canHover = useMedia('(hover: hover) and (pointer: fine)')
  // Pointing at a legend row or a wedge picks out that family in both (fine pointers only).
  const [active, setActive] = useState(null)
  const point = canHover ? setActive : undefined
  // The leading family's world, exactly as its chapter on the homepage shows it, words on its open side.
  const rigRef = useRef(null)
  if (rigRef.current === null) rigRef.current = createRig()
  const { status } = useWorld(() => import('./three/homeWorld.js').then((m) => m.createHomeWorld({ only: index, rig: rigRef.current })), [index])
  const still = status === 'off' || status === 'failed'
  useWorldCover(rootRef, '.profile')
  useChromeClip(rootRef, '.verdict-copy')
  // Scrolling through the reveal drifts the camera, as it does through a chapter; on a portrait screen the
  // light comes down as the words rise over the subject.
  useGsap(rootRef, () => {
    const copy = rootRef.current.querySelector('.verdict-copy')
    const update = (s) => {
      rigRef.current.chapter = s.progress
      rigRef.current.read = wordsOverSubject([copy])
    }
    ScrollTrigger.create({ trigger: '.verdict-hero', start: 'top top', end: 'bottom top', onUpdate: update, onRefresh: update })
  }, [])

  // In-page jumps scroll there and move focus to the section's heading, without touching the URL (the hash
  // holds the screen).
  const jump = (id) => (e) => {
    e.preventDefault()
    const target = document.getElementById(id)
    target?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    target?.querySelector('h2')?.focus({ preventScroll: true })
  }

  return (
    <FocusHeading className="result">
      <SiteHeader onStart={onRetake} startLabel="Retake the quiz" />
      <main
        id="main"
        ref={(el) => {
          rootRef.current = el
          revealRef.current = el
        }}
      >
        <section className={`verdict-hero ${index % 2 ? 'is-right' : 'is-left'}`} aria-labelledby="verdict">
          {still && <Photo base={`/images/families/${look.slug}-hero`} widths={[900, 1600]} ratio={[1600, 1000]} sizes="100vw" alt="" eager className="verdict-still" />}
          <div className="verdict-copy clip-chrome">
            <h1 className="verdict" id="verdict" tabIndex={-1}>
              <span className="t-lead verdict-intro">Based on your twelve answers, your strongest fragrance family is</span>{' '}
              <span className="t-mega fit-name verdict-name">
                <span>
                  <FamilyName name={primary.label} />
                </span>
              </span>
            </h1>
            <div className="verdict-foot">
              <p className="t-headline verdict-line">{look.line}</p>
              <p className="t-body verdict-shape">{shapeSentence(profile.shape, primary, families)}</p>
              <div className="verdict-actions">
                <a className="btn btn-primary" href="#discover-fragrances" onClick={jump('discover-fragrances')}>
                  See your fragrances
                  <Icon name="down" />
                </a>
                <a className="btn-text" href="#profile" onClick={jump('profile')}>Your full profile</a>
              </div>
              <MuseumLabel plate={`Plate ${pad(index)} / 06`} title={look.world.shows}>
                {still ? 'Photograph shown where 3D isn’t available.' : look.world.label}
              </MuseumLabel>
            </div>
          </div>
        </section>

        <section className="profile ground-espresso" id="profile" aria-labelledby="profile-title">
          <div className="wrap profile-inner">
            <div className="profile-head" data-reveal>
              <h2 className="t-display" id="profile-title" tabIndex={-1}>Your profile, family by family.</h2>
              <p className="t-lead soft">
                Your estimated fragrance-family profile: how your twelve answers were distributed across ScentMatch’s six
                families.
              </p>
            </div>

            <figure className="profile-figure" data-reveal>
              <Rose
                families={families.map((f) => ({ id: f.id, name: f.label, share: f.share, slug: FAMILY_BY_ID[f.id].slug }))}
                primary={primary.id}
                active={active}
                onActive={point}
              />
            </figure>

            <div className="profile-legend" data-reveal style={{ '--reveal-i': 1 }}>
              {/* Visual column heads; each row says the same to screen readers. */}
              <div className="legend-head t-caption" aria-hidden="true">
                <span className="legend-head-share">Share of your profile</span>
                <span className="legend-head-level">Compared with the average respondent</span>
              </div>
              <ol className="legend" aria-labelledby="profile-title">
                {families.map((f, i) => {
                  const isPrimary = f.id === primary.id
                  return (
                    <li
                      key={f.id}
                      className={`legend-row${isPrimary ? ' is-primary' : ''}${active === f.id ? ' is-active' : ''}`}
                      onPointerEnter={point && (() => point(f.id))}
                      onPointerLeave={point && (() => point(null))}
                    >
                      <span className="legend-num num" aria-hidden="true">{pad(i)}</span>
                      <span className="legend-name">
                        {f.label}
                        {isPrimary && (
                          <span className="legend-tag t-label">
                            <span className="sr-only">, </span>Strongest
                          </span>
                        )}
                      </span>
                      <span className="legend-share num">
                        {pct(f.share)}%<span className="sr-only"> of your profile</span>
                      </span>
                      <span className="legend-level t-label">
                        <span className="sr-only">, compared with the average respondent: </span>
                        {LEVELS[f.level].word}
                      </span>
                    </li>
                  )
                })}
              </ol>
              <div className="profile-truth">
                <p>
                  <strong>What these numbers are:</strong> ScentMatch’s estimate of how your answers spread across six fragrance
                  families. Levels compare each family with the average survey respondent, not with each other, so a smaller
                  share can carry a higher level.
                </p>
                <p>
                  <strong>What they are not:</strong> the chance that you will like any particular perfume. They are a guide for
                  exploring, rounded to whole numbers.
                </p>
              </div>
              <p className="t-caption">In the rose, each wedge’s area is proportional to its share; the rings mark steps of 10%.</p>
              <details className="disclosure">
                <summary>
                  What do High, Medium and Low mean?
                  <Icon name="plus" />
                </summary>
                <div className="disclosure-body">
                  <dl className="levels">
                    {Object.values(LEVELS).map((l) => (
                      <div key={l.word}>
                        <dt className="t-label">{l.word}</dt>
                        <dd>{l.text}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </details>
            </div>
          </div>
        </section>

        <section className="why ground-chocolate" aria-labelledby="why-title">
          <div className="wrap why-inner">
            <div className="why-head" data-reveal>
              <h2 className="t-display" id="why-title">Why {breakable(primary.label)}?</h2>
              <p className="t-body soft">
                {primary.eligible
                  ? `${primary.label} has the largest share of your profile, and your answers point toward it more than the average survey respondent’s do.`
                  : `${primary.label} has the largest share of your profile.`}
              </p>
              {signals.length > 0 && (
                <p className="t-body soft">
                  {signals.length === 1 ? 'This answer' : `These ${signals.length} answers`} pulled most toward {primary.label}.
                  In the survey, people who gave the same {signals.length === 1 ? 'answer' : 'answers'} named {primary.label}{' '}
                  scents as their favourite more often than average.
                </p>
              )}
            </div>
            {signals.length > 0 ? (
              <div className="why-evidence">
                <ol className="signals">
                  {signals.map((s, i) => {
                    const p = quizPhoto(s.question_id, s.answer)
                    return (
                      <li key={s.question_id} data-reveal style={{ '--reveal-i': i }} className={p ? 'has-photo' : undefined}>
                        {p && <Photo base={`/images/quiz/${p.src}`} widths={[400, 720]} ratio={[720, 900]} sizes="160px" alt={p.alt} className="signal-photo" />}
                        <div>
                          <p className="t-caption">
                            <span className="num">Question {Number(s.question_id.slice(1))}</span> · {s.question}
                          </p>
                          <p className="signal-answer">{s.answer}</p>
                        </div>
                      </li>
                    )
                  })}
                </ol>
                <p className="t-caption">All 12 answers count toward all six families. These are the strongest pulls toward {primary.label}.</p>
              </div>
            ) : (
              <p className="t-body why-evidence" data-reveal>
                None of your individual answers pulled especially toward {primary.label}. It leads on the combination of all 12
                answers, together with how common it is among survey respondents.
              </p>
            )}
          </div>
        </section>

        <section className="recs ground-espresso" id="discover-fragrances" aria-labelledby="recs-title">
          <div className="wrap recs-inner">
            <div className="recs-head" data-reveal>
              <h2 className="t-display" id="recs-title" tabIndex={-1}>
                Fragrances to <span className="tone-2">discover.</span>
              </h2>
              <div className="recs-intro">
                <p className="t-lead soft">Real fragrances from the families your answers raised, starting with your strongest.</p>
                <p className="t-caption">
                  These are curated discoveries chosen by family, not predictions. ScentMatch’s model estimates which families you
                  lean toward; it can’t tell which individual perfume you will love. Notes come from each maker’s own description,
                  or a stockist’s where the maker’s couldn’t be read.
                </p>
                {eligible.length > 0 && (
                  <p className="t-caption">
                    Your answers raised {eligible.length === 1 ? 'one family' : `${eligible.length} families`} above the survey
                    average: {list(eligible.map((id) => byId[id].label))}.
                  </p>
                )}
              </div>
            </div>
            {data.catalogue_ready && <CollectionSwitch collection={collection} onCollection={onCollection} count={picks.length} />}
            <Recommendations data={data} collection={collection} onCollection={onCollection} primary={primary} eligible={eligible} />
          </div>
        </section>

        {/* The close comes straight after the picks; browsing the rest is an appendix to it. */}
        <section className="result-close ground-espresso" aria-labelledby="about-title">
          <div className="wrap">
            <div className="result-close-inner" data-reveal>
              <div className="result-about">
                <h2 className="t-headline" id="about-title">About your result</h2>
                <p className="t-body soft">
                  ScentMatch uses your quiz answers to estimate which fragrance families best match your preferences. The model
                  learned from real survey responses and produces a family-level profile. Because preferences are personal, your
                  result is a guide for exploration rather than a guarantee.
                </p>
                <details className="disclosure">
                  <summary>
                    How the profile is calculated
                    <Icon name="plus" />
                  </summary>
                  <div className="disclosure-body">
                    <p className="t-body soft">
                      For each of your 12 answers, the model looks at how often survey respondents who gave that answer named each
                      family as their favourite. It smooths those counts so no single answer can dominate, then combines all 12
                      into the six values above.
                    </p>
                    <p className="t-body soft">
                      Fragrance suggestions come from the families your answers raised above the survey average, strongest first.
                      Within a family they are ordered by how your profile scores each fragrance’s second family. Only fragrances
                      in the collection you chose are considered; that choice never changes your profile or the order.
                    </p>
                  </div>
                </details>
              </div>
              <div className="result-actions">
                <button type="button" className="btn btn-primary" onClick={onRetake}>
                  Retake the quiz
                  <Icon name="arrow" />
                </button>
                <a className="btn-text" href="#/">Back to the homepage</a>
              </div>
            </div>
          </div>
        </section>

        <ExploreFamilies catalogue={catalogue} eligible={eligible} byId={byId} shown={shown} collection={collection} onCollection={onCollection} />
      </main>
      <SiteFooter onStart={onRetake} />
    </FocusHeading>
  )
}

// The reveal's layout while the profile is being built (only after 300ms), so nothing jumps when it arrives.
// The quiz's quiet studio light stays behind it.
function ResultSkeleton() {
  return (
    <main id="main" className="result" aria-busy="true">
      <p className="sr-only" role="status">Building your profile…</p>
      <section className="verdict-hero is-left">
        <div className="verdict-copy">
          <div className="verdict">
            <div className="skel" style={{ height: '1.2rem', width: 'min(34ch, 80%)' }} />
            <div className="skel" style={{ height: 'clamp(3.5rem, 10vw, 8rem)', width: '70%' }} />
          </div>
          <div className="verdict-foot">
            <div className="skel" style={{ height: '1rem', width: '80%' }} />
            <div className="skel" style={{ height: '1rem', width: '55%' }} />
          </div>
        </div>
      </section>
    </main>
  )
}

export default function Result({ state, catalogue, collection, onCollection, onRetake }) {
  if (state.status !== 'ready') return <ResultSkeleton />
  return <ResultView data={state.data} catalogue={catalogue} collection={collection} onCollection={onCollection} onRetake={onRetake} />
}
