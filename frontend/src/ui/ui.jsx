import { Fragment, useEffect, useRef, useState } from 'react'
import { unsplashPhoto, unsplashUser } from '../families.js'

// Shared interface pieces (DESIGN.md → Components): one icon set (1.5px stroke), photographs, the header
// and footer, the error alert, filters, search, rails, museum labels and focus handling.

const paths = {
  check: <path d="M4 12.5l5 5L20 6.5" />,
  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5.5M12 16.2v.3" />
    </>
  ),
  plus: (
    <>
      <path className="icon-v" d="M12 5v14" />
      <path d="M5 12h14" />
    </>
  ),
  back: <path d="M20 12H5M11 6l-6 6 6 6" />,
  arrow: <path className="btn-arrow" d="M4 12h15M13 6l6 6-6 6" />,
  down: <path d="M12 4v15M6 13l6 6 6-6" />,
  external: <path d="M14 5h5v5M19 5l-9 9M17 13v6H5V7h6" />,
  menu: <path d="M4 9h16M4 15h16" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </>
  ),
}

export function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {paths[name]}
    </svg>
  )
}

// A locally stored photograph: AVIF with a JPEG fallback at fixed widths, explicit dimensions. `narrow`
// ({ base, widths, media }) swaps in a differently composed frame where its media query matches (art direction).
// `priority` (default: eager) asks for it first; frames loaded early but hidden until chosen pass false.
export function Photo({ base, widths, ratio, sizes, alt, eager = false, priority = eager, className = '', imgClassName, narrow, ...props }) {
  const set = (ext, b = base, ws = widths) => ws.map((w) => `${b}-${w}.${ext} ${w}w`).join(', ')
  return (
    <picture className={`photo ${className}`} {...props}>
      {narrow && <source media={narrow.media} type="image/avif" srcSet={set('avif', narrow.base, narrow.widths)} sizes={narrow.sizes ?? sizes} />}
      {narrow && <source media={narrow.media} type="image/jpeg" srcSet={set('jpg', narrow.base, narrow.widths)} sizes={narrow.sizes ?? sizes} />}
      <source type="image/avif" srcSet={set('avif')} sizes={sizes} />
      <img
        className={imgClassName}
        src={`${base}-${widths[0]}.jpg`}
        srcSet={set('jpg')}
        sizes={sizes}
        width={ratio[0]}
        height={ratio[1]}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding="async"
      />
    </picture>
  )
}

// A family's name set large: "Fresh/Citrus" may break only after its slash, never inside a word, and the
// name is sized so its longest part fits the column (.fit-name, --len).
export function FamilyName({ name }) {
  const parts = name.split('/')
  const len = Math.max(...parts.map((p, i) => p.length + (i < parts.length - 1 ? 1 : 0)))
  return (
    <span className="family-name" style={{ '--len': len }}>
      {parts.map((p, i) => (
        <Fragment key={p}>
          {p}
          {i < parts.length - 1 && (
            <>
              /<wbr />
            </>
          )}
        </Fragment>
      ))}
    </span>
  )
}

// A museum label: what the object is, then where it comes from (3D illustration, source, licence).
export function MuseumLabel({ plate, title, children, className = '' }) {
  return (
    <p className={`museum-label ${className}`}>
      <span className="t-label">
        {plate && <span className="num museum-plate">{plate}</span>}
        {title}
      </span>
      <span className="t-caption">{children}</span>
    </p>
  )
}

export function SearchField({ id, label, value, onChange, placeholder }) {
  return (
    <div className="search-field">
      <label className="t-label mute" htmlFor={id}>{label}</label>
      <div className="search-input">
        <Icon name="search" />
        <input
          id={id}
          name="q"
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck="false"
          enterKeyHint="search"
        />
      </div>
    </div>
  )
}

// A row of text tabs for one filter. With `href`, each option is a link (the URL holds the filter);
// without it, a toggle button (state held by the page).
export function FilterTabs({ label, options, value, href, onChange }) {
  return (
    <div className="filter-tabs" role={href ? undefined : 'group'} aria-label={href ? undefined : label}>
      <span className="t-label mute filter-tabs-label" aria-hidden={href ? undefined : 'true'}>{label}</span>
      <ul>
        {options.map((o) => (
          <li key={o.id ?? 'all'}>
            {href ? (
              <a href={href(o.id)} aria-current={value === o.id ? 'page' : undefined}>{o.label}</a>
            ) : (
              <button type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>{o.label}</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

// A horizontal rail: native scrolling always works; previous/next buttons (fine pointers) page through it.
export function Rail({ label, children, className = '' }) {
  const ref = useRef(null)
  const [edge, setEdge] = useState({ start: true, end: false })
  useEffect(() => {
    const el = ref.current
    const on = () => setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 })
    on()
    el.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => {
      el.removeEventListener('scroll', on)
      window.removeEventListener('resize', on)
    }
  }, [])
  const page = (dir) => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ref.current.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: still ? 'instant' : 'smooth' })
  }
  return (
    <div className={`rail ${className}`}>
      <ul className="rail-track" ref={ref} aria-label={label}>
        {children}
      </ul>
      <div className="wrap rail-controls">
        <button type="button" className="rail-button" aria-label={`Previous: ${label}`} disabled={edge.start} onClick={() => page(-1)}>
          <Icon name="back" />
        </button>
        <button type="button" className="rail-button" aria-label={`Next: ${label}`} disabled={edge.end} onClick={() => page(1)}>
          <Icon name="arrow" />
        </button>
      </div>
    </div>
  )
}

export function PhotoCredit({ name, photo, user, commons }) {
  if (commons) {
    return (
      <p className="photo-credit">
        Photograph: <a className="link" href={commons.source}>{name}</a>, Wikimedia Commons,{' '}
        <a className="link" href={commons.licenseUrl}>{commons.license}</a>
      </p>
    )
  }
  return (
    <p className="photo-credit">
      Photograph: <a className="link" href={photo ? unsplashPhoto(photo) : unsplashUser(user)}>{name}</a> / Unsplash
    </p>
  )
}

export function ErrorAlert({ children, onRetry, retryLabel = 'Try again' }) {
  return (
    <div className="alert" role="alert">
      <Icon name="alert" />
      <div className="alert-body">
        <p>{children}</p>
        {onRetry && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>
            {retryLabel}
          </button>
        )}
      </div>
    </div>
  )
}

// Moves focus to the first heading inside when it mounts (screen changes are announced).
export function FocusHeading({ as: Tag = 'div', children, ...props }) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current?.querySelector('h1')?.focus({ preventScroll: true })
  }, [])
  return (
    <Tag ref={ref} {...props}>
      {children}
    </Tag>
  )
}

export function PlainScreen({ title, children }) {
  return (
    <FocusHeading as="main" id="main" className="plain-body">
      <h1 className="t-headline" tabIndex={-1}>{title}</h1>
      {children}
    </FocusHeading>
  )
}

const NAV = [
  { href: '#families', label: 'The families', id: 'families' },
  { href: '#how', label: 'How it works', id: 'how' },
  { href: '#/catalogue', label: 'Catalogue', id: 'catalogue' },
  { href: '#/about', label: 'About', id: 'about' },
]

// Fixed header: transparent over the worlds, charcoal once over plain grounds. A section link ('#how') works
// from any page: the router shows the homepage and scrolls to it.
export function SiteHeader({ onStart, startLabel = 'Take the quiz', current, sections = true }) {
  const [solid, setSolid] = useState(false)
  const [menu, setMenu] = useState(false)
  const headerRef = useRef(null)
  const menuButton = useRef(null)
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 24 && document.documentElement.dataset.overWorld !== 'true')
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => {
    if (!menu) return undefined
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      setMenu(false)
      menuButton.current?.focus()
    }
    const onDown = (e) => !headerRef.current?.contains(e.target) && setMenu(false)
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    document.documentElement.classList.add('menu-open')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
      document.documentElement.classList.remove('menu-open')
    }
  }, [menu])
  const links = NAV.map((n) => (
    <a key={n.id} href={n.href} aria-current={current === n.id ? 'true' : undefined} onClick={() => setMenu(false)}>
      {n.label}
    </a>
  ))
  return (
    <header ref={headerRef} className={`site-header${solid || menu ? ' is-solid' : ''}`}>
      <div className="wrap site-header-inner">
        <a className="wordmark" href="#/" translate="no" aria-label="ScentMatch, home">
          ScentMatch
        </a>
        {sections && (
          <nav className="site-nav" aria-label="Main">
            {links}
          </nav>
        )}
        <div className="site-header-actions">
          {onStart && (
            <button type="button" className="btn btn-primary btn-sm site-cta" onClick={onStart}>
              {startLabel}
            </button>
          )}
          {sections && (
            <button
              type="button"
              ref={menuButton}
              className="site-menu-button"
              aria-expanded={menu}
              aria-controls="site-menu"
              aria-label="Menu"
              onClick={() => setMenu((m) => !m)}
            >
              <Icon name={menu ? 'close' : 'menu'} />
            </button>
          )}
          {sections && menu && (
            <nav className="site-menu" id="site-menu" aria-label="Main">
              <div className="wrap site-menu-inner">
                {links}
                {onStart && (
                  <button type="button" className="btn btn-primary" onClick={() => (setMenu(false), onStart())}>
                    {startLabel}
                  </button>
                )}
              </div>
            </nav>
          )}
        </div>
      </div>
    </header>
  )
}

export function SiteFooter({ onStart }) {
  return (
    <footer className="site-footer ground-night">
      <div className="wrap site-footer-inner">
        <div className="site-footer-top">
          <p className="t-display site-footer-mark" translate="no">ScentMatch</p>
          <div className="site-footer-cols">
            <div>
              <h2 className="t-label mute">Explore</h2>
              <ul>
                <li><a href="#families">The six families</a></li>
                <li><a href="#how">How it works</a></li>
                <li><a href="#/catalogue">The catalogue</a></li>
                {onStart && <li><button type="button" onClick={onStart}>Take the quiz</button></li>}
              </ul>
            </div>
            <div>
              <h2 className="t-label mute">About</h2>
              <ul>
                <li><a href="#/about">The method, honestly</a></li>
                <li><a href="#/credits">Credits</a></li>
              </ul>
            </div>
          </div>
        </div>
        <div className="site-footer-meta">
          <p>
            ScentMatch is an academic project. Its model learned from 86 real survey responses and estimates a
            fragrance-family profile; it does not predict whether you will like a particular perfume.
          </p>
          <p>
            Fragrances are marketed by their makers, not by ScentMatch; each photograph is credited on its fragrance’s
            page. The bottle and the six family worlds are 3D illustrations; their sources and licences are on the
            credits page. Typeface: General Sans by Indian Type Foundry.
          </p>
        </div>
      </div>
    </footer>
  )
}
