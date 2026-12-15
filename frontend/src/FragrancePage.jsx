import { useEffect } from 'react'
import { AUDIENCE_BY_ID, catalogueHref, COLLECTION_BY_ID, FAMILIES, FAMILY_BY_ID, familyLine, inCollection } from './families.js'
import { useWorld } from './lib/world.js'
import { FragranceEntry, FragranceLabel, ImageCredit, ProductShot } from './ui/Fragrance.jsx'
import { ErrorAlert, FocusHeading, Icon, Rail, SiteFooter, SiteHeader } from './ui/ui.jsx'
import './styles/catalogue.css'
import './styles/product.css'

// One fragrance (DESIGN.md → Fragrance page): its photograph large in the porcelain well, the facts beside it,
// how it was classified and checked, and more from its family. Its family's light stays behind, dimmed.

const checkedOn = (iso) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso))

// A source as its host and path, so two pages on one site never read as the same link.
function sourceLabel(u) {
  const { hostname, pathname } = new URL(u)
  return hostname.replace(/^www\./, '') + pathname.replace(/\/$/, '')
}

export default function FragrancePage({ catalogue, id, collection, onStart, onRetry }) {
  const f = catalogue.status === 'ready' ? catalogue.fragrances.find((x) => x.id === id) : null
  const fam = f && FAMILY_BY_ID[f.family]
  const index = fam ? FAMILIES.indexOf(fam) : -1
  const { status, controller } = useWorld(() => import('./three/atmosphere.js').then((m) => m.createAtmosphere({ family: index, dim: 0.42 })), [])
  useEffect(() => {
    if (index >= 0) controller.current?.setFamily(index)
  }, [index, controller, status])
  const audience = f && AUDIENCE_BY_ID[f.marketed_for]
  // More from its family, within the collection the person chose (all of it until they choose one).
  const narrowed = collection && collection !== 'everything' ? collection : null
  const room = f ? catalogue.fragrances.filter((x) => x.family === f.family && inCollection(x, narrowed)) : []
  const more = room.filter((x) => x.id !== f.id)

  return (
    <FocusHeading className={`fragrance-page${status === 'live' ? ' has-light' : ''}`}>
      <div className="catalogue-backdrop" data-atm={fam?.slug ?? 'woody'} aria-hidden="true" />
      <SiteHeader onStart={onStart} current="catalogue" />
      <main id="main">
        {catalogue.status === 'error' && (
          <div className="plain-body">
            <h1 className="t-headline" tabIndex={-1}>The fragrance didn’t load</h1>
            <ErrorAlert onRetry={onRetry}>{catalogue.error.message}</ErrorAlert>
          </div>
        )}
        {(catalogue.status === 'loading' || catalogue.status === 'idle') && (
          <div className="wrap fragrance-loading" aria-busy="true">
            <p className="sr-only" role="status">Loading the fragrance…</p>
            <div className="skel" style={{ aspectRatio: '4 / 5', width: 'min(100%, 460px)' }} />
          </div>
        )}
        {catalogue.status === 'ready' && !f && (
          <div className="plain-body">
            <h1 className="t-headline" tabIndex={-1}>That fragrance isn’t in the collection</h1>
            <a className="btn btn-primary" href="#/catalogue">
              Browse the collection
              <Icon name="arrow" />
            </a>
          </div>
        )}
        {f && (
          <>
            <section className="fragrance-hero" aria-labelledby="fragrance-title">
              <a className="btn-text fragrance-back" href={catalogueHref(f.family)}>
                <Icon name="back" />
                The {fam.name} room
              </a>
              <div className="fragrance-media">
                <div className="fragrance-shot">{f.image ? <ProductShot fragrance={f} sizes="(min-width: 960px) 40vw, 86vw" eager /> : <FragranceLabel fragrance={f} />}</div>
                {f.image ? <ImageCredit image={f.image} /> : <p className="photo-credit">No photograph of this exact product is available, so it is shown as a label.</p>}
              </div>
              <div className="fragrance-copy">
                <p className="t-label fragrance-brand" translate="no">{f.brand}</p>
                <h1 className="t-display fragrance-title" id="fragrance-title" tabIndex={-1} translate="no">{f.name}</h1>
                <p className="fragrance-meta">
                  {f.concentration}
                  <span aria-hidden="true"> · </span>
                  {familyLine(f)}
                  <span aria-hidden="true"> · </span>
                  {audience.phrase}
                </p>
                <p className="t-lead fragrance-desc">{f.description}</p>
                <p className="fragrance-notes">
                  <span className="t-label mute">Key notes</span>
                  {f.key_notes.join(', ')}
                </p>
                <a className="btn btn-primary" href={f.official_url} target="_blank" rel="noopener noreferrer">
                  The maker’s page<span className="sr-only"> (opens in a new tab)</span>
                  <Icon name="external" />
                </a>
              </div>
            </section>
            <section className="wrap fragrance-facts ground-espresso-soft" aria-label="How this entry was checked">
              <div>
                <h2 className="t-label mute">How we classified it</h2>
                <p className="t-body">{f.classification}</p>
              </div>
              <div>
                <h2 className="t-label mute">How it’s marketed</h2>
                <p className="t-body">{f.marketed_for_note}</p>
              </div>
              <div>
                <h2 className="t-label mute">Sources</h2>
                <ul className="fragrance-sources">
                  {f.sources.map((u) => (
                    <li key={u}>
                      <a className="link" href={u} target="_blank" rel="noopener noreferrer">
                        {sourceLabel(u)}
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    </li>
                  ))}
                </ul>
                {catalogue.verifiedOn && (
                  <p className="t-caption">
                    Checked on <time dateTime={catalogue.verifiedOn}>{checkedOn(catalogue.verifiedOn)}</time>. Notes can change;
                    the maker’s page is the authority.
                  </p>
                )}
              </div>
              {f.image && (
                <div>
                  <h2 className="t-label mute">About the photograph</h2>
                  <p className="t-body">{f.image.verified}</p>
                </div>
              )}
            </section>
            {more.length > 0 && (
              <section className="fragrance-more ground-chocolate" aria-labelledby="more-title">
                <div className="wrap fragrance-more-head">
                  <div>
                    <h2 className="t-headline" id="more-title">More {fam.name}</h2>
                    {narrowed && <p className="t-caption">From the {COLLECTION_BY_ID[narrowed].short.toLowerCase()} collection you chose.</p>}
                  </div>
                  <a className="btn-text" href={catalogueHref(f.family, narrowed)}>
                    All {room.length} in the room
                    <Icon name="arrow" />
                  </a>
                </div>
                <Rail label={`More ${fam.name} fragrances`}>
                  {more.map((x) => (
                    <li key={x.id}>
                      <FragranceEntry fragrance={x} variant="card" sizes="(min-width: 960px) 300px, 66vw" />
                    </li>
                  ))}
                </Rail>
              </section>
            )}
          </>
        )}
      </main>
      <SiteFooter onStart={onStart} />
    </FocusHeading>
  )
}
