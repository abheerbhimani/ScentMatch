import { useState } from 'react'
import { AUDIENCE_BY_ID, familyLine } from '../families.js'
import { Icon } from './ui.jsx'
import '../styles/fragrance.css'

// Fragrances from the catalogue (data/catalogue/fragrances.json via the API). A fragrance shows a photograph
// of the exact product (the maker's own, an established stockist's, or a Creative Commons one). The typeset
// label stands in only if a record has no photograph or the file fails, never a bottle that might be wrong.

export function FragranceLabel({ fragrance: f }) {
  return (
    <div className="frag-label" aria-hidden="true">
      <span className="frag-label-brand" translate="no">{f.brand}</span>
      <span className="frag-label-name" translate="no">{f.name}</span>
      <span className="frag-label-foot">{f.concentration}</span>
    </div>
  )
}

// Every photograph is prepared to the same 4:5 frame with the bottle at the same scale
// (data/catalogue/prepare_images.py), at 480/800/1200px wide where the source allows.
const WIDTHS = [480, 800, 1200]

export function ProductShot({ fragrance: f, sizes = '(min-width: 960px) 24vw, 50vw', eager = false }) {
  const img = f.image
  const [failed, setFailed] = useState(false)
  if (!img || failed) return <FragranceLabel fragrance={f} />
  const fit = WIDTHS.filter((w) => w <= img.width)
  const widths = fit.length ? fit : [img.width]
  const set = (ext) => widths.map((w) => `${img.base}-${w}.${ext} ${w}w`).join(', ')
  return (
    <div className="product-shot">
      <picture>
        <source type="image/avif" srcSet={set('avif')} sizes={sizes} />
        <img
          src={`${img.base}-${widths[0]}.jpg`}
          srcSet={set('jpg')}
          sizes={sizes}
          width={img.width}
          height={img.height}
          alt={`${f.name} by ${f.brand}: the bottle`}
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : undefined}
          decoding="async"
          onError={() => setFailed(true)}
        />
      </picture>
    </div>
  )
}

const host = (u) => new URL(u).hostname.replace(/^www\./, '')

// Who made the photograph and on what terms. A maker's or stockist's photograph is never described as licensed.
export function ImageCredit({ image }) {
  if (!image) return null
  if (image.kind === 'official') {
    return (
      <p className="photo-credit">
        Photograph: {image.credit}, from <a className="link" href={image.source}>{host(image.source)}</a>. © {image.credit};
        shown without a reuse licence.
      </p>
    )
  }
  if (image.kind === 'retailer') {
    return (
      <p className="photo-credit">
        Photograph: from a stockist, {image.credit} (<a className="link" href={image.source}>{host(image.source)}</a>). © its
        owner; shown without a reuse licence.
      </p>
    )
  }
  return (
    <p className="photo-credit">
      Photograph: <a className="link" href={image.source}>{image.credit}</a>, Wikimedia Commons,{' '}
      <a className="link" href={image.license_url}>{image.license}</a>. {image.modified}
    </p>
  )
}

const ENTRY_SIZES = {
  feature: '(min-width: 960px) 34vw, 86vw',
  compact: '(min-width: 960px) 14vw, 32vw',
  card: '(min-width: 1200px) 18vw, (min-width: 760px) 28vw, 46vw',
  showcase: '(min-width: 1440px) 420px, (min-width: 960px) 30vw, (min-width: 360px) 46vw, 92vw',
}

// Choosing a card hands its photograph to the fragrance page's hero, which morphs it into place (View
// Transitions). Only one element may carry the name at a time.
function morph(e) {
  const hero = document.querySelector('.fragrance-shot > *')
  if (hero) hero.style.viewTransitionName = 'none'
  const shot = e.currentTarget.closest('.frag-card')?.querySelector('.product-shot, .frag-label')
  if (shot) shot.style.viewTransitionName = 'frag-shot'
}

// variant: 'feature' (the top pick), 'compact' (alternatives), 'showcase' (catalogue rooms: picture, maker,
// name, concentration, how it is marketed, key notes) or 'card' (rails and grids: the same without notes).
export function FragranceEntry({ fragrance: f, variant = 'compact', why, tag, headingLevel = 3, sizes }) {
  const H = `h${headingLevel}`
  const audience = AUDIENCE_BY_ID[f.marketed_for]
  const shot = <ProductShot fragrance={f} sizes={sizes ?? ENTRY_SIZES[variant]} />
  if (variant === 'card' || variant === 'showcase') {
    return (
      <article className={`frag-card is-${variant}`}>
        <div className="frag-media">{shot}</div>
        <p className="t-label frag-card-brand" translate="no">{f.brand}</p>
        <H className="t-title frag-card-name" translate="no">
          <a href={`#/fragrance/${f.id}`} onClick={morph}>{f.name}</a>
        </H>
        <p className="t-caption frag-card-meta">
          {f.concentration}
          {audience && <> · {audience.label}</>}
        </p>
        {variant === 'showcase' && <p className="frag-card-notes">{f.key_notes.join(', ')}</p>}
      </article>
    )
  }
  return (
    <article className={`frag-entry is-${variant}`}>
      <a className="frag-media" href={`#/fragrance/${f.id}`} tabIndex={-1} aria-hidden="true">
        {shot}
      </a>
      <div className="frag-body">
        {tag && <p className="t-label frag-tag">{tag}</p>}
        <H className={variant === 'feature' ? 't-headline' : 't-title'} translate="no">
          <a href={`#/fragrance/${f.id}`}>{f.name}</a>
        </H>
        <p className="frag-brand">
          <span translate="no">{f.brand}</span> · {f.concentration}
        </p>
        <p className="frag-family">
          {familyLine(f)}
          {audience && <span> · {audience.label}</span>}
        </p>
        <p className="t-body frag-description">{f.description}</p>
        <p className="frag-notes">
          <span className="t-label mute">Key notes</span>
          {f.key_notes.join(', ')}
        </p>
        {why && (
          <p className="frag-why">
            <span className="t-label mute">Why it appears</span>
            {why.text}
          </p>
        )}
        <a className="btn-text frag-official" href={f.official_url} target="_blank" rel="noopener noreferrer">
          The maker’s page<span className="sr-only"> for {f.name} (opens in a new tab)</span>
          <Icon name="external" />
        </a>
      </div>
    </article>
  )
}
