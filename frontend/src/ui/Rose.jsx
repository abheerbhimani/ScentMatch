import { useId } from 'react'
import { pad } from '../families.js'
import '../styles/rose.css'

// The scent rose: a polar-area chart of the six families (after Nightingale's rose diagram).
// Six equal 60° sectors in the fixed order, Fresh/Citrus at the top, running clockwise.
//
// With shares, each wedge's AREA is proportional to the family's share, so a family with twice
// the share covers twice the ink. Rings mark 10% steps on the same scale; the scale runs to the
// largest share rounded up to the next 10%. Without shares (the homepage), only the structure
// is drawn. The chart is decorative for assistive tech: values are always written beside it.

const C = 200
const R = 160
const R0 = 24
const rad = (a) => (a * Math.PI) / 180
const xy = (r, a) => [C + r * Math.cos(rad(a)), C + r * Math.sin(rad(a))]
const pt = (r, a) => xy(r, a).map((v) => v.toFixed(2)).join(' ')
const centre = (i) => -90 + i * 60

function sector(r1, r2, i) {
  const a1 = centre(i) - 30
  const a2 = centre(i) + 30
  return `M${pt(r2, a1)}A${r2} ${r2} 0 0 1 ${pt(r2, a2)}L${pt(r1, a2)}A${r1} ${r1} 0 0 0 ${pt(r1, a1)}Z`
}

// Area-true radius: the annulus between R0 and r(s) is proportional to s.
function scaleFor(shares) {
  const domain = Math.max(0.1, Math.ceil(Math.max(...shares) * 10 - 1e-9) / 10)
  const radius = (s) => Math.sqrt(R0 ** 2 + ((R ** 2 - R0 ** 2) * s) / domain)
  const rings = Array.from({ length: Math.round(domain * 10) }, (_, k) => (k + 1) / 10)
  return { domain, radius, rings }
}

// The bounding box of a full sector, so a photograph placed in it is centred on the wedge.
function box(i) {
  const pts = [xy(R0, centre(i) - 30), xy(R0, centre(i) + 30), xy(R, centre(i) - 30), xy(R, centre(i) + 30), xy(R, centre(i))]
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  return { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }
}

export default function Rose({ families, primary, active, onActive, className = '' }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const data = families.every((f) => typeof f.share === 'number')
  const scale = data ? scaleFor(families.map((f) => f.share)) : null
  const ringRadii = data ? scale.rings.map(scale.radius) : [0.25, 0.5, 0.75].map((t) => Math.sqrt(R0 ** 2 + (R ** 2 - R0 ** 2) * t))

  return (
    <div className={`rose${data ? ' has-data' : ''}${active ? ' has-active' : ''} ${className}`} aria-hidden="true">
      <svg viewBox="0 0 400 400" focusable="false">
        {families.map((f, i) => (
          <path key={`t-${f.id}`} className="rose-track" d={sector(R0, R, i)} />
        ))}
        {/* Structure only: each sector shows its family's material, at full size, with no value. */}
        {!data &&
          families.map((f, i) =>
            f.slug ? (
              <g key={`p-${f.id}`} className="rose-photo" style={{ '--i': i }}>
                <clipPath id={`${uid}-${i}`}>
                  <path d={sector(R0, R, i)} />
                </clipPath>
                <image
                  href={`/images/${f.slug}-640.avif`}
                  {...box(i)}
                  preserveAspectRatio="xMidYMid slice"
                  clipPath={`url(#${uid}-${i})`}
                />
                <path className="rose-photo-edge" d={sector(R0, R, i)} />
              </g>
            ) : null,
          )}
        {/* With values, every wedge is the same flat gold so areas compare fairly; the primary family
            alone carries its material, outlined in ink. */}
        {data &&
          families.map((f, i) => {
            const d = sector(R0, scale.radius(f.share), i)
            const props = {
              className: `rose-wedge${f.id === primary ? ' is-primary' : ''}${f.id === active ? ' is-active' : ''}`,
              style: { '--i': i },
              onPointerEnter: onActive && (() => onActive(f.id)),
              onPointerLeave: onActive && (() => onActive(null)),
            }
            if (f.id !== primary || !f.slug) return <path key={`w-${f.id}`} d={d} {...props} />
            return (
              <g key={`w-${f.id}`} {...props}>
                <clipPath id={`${uid}-w`}>
                  <path d={d} />
                </clipPath>
                <image href={`/images/families/${f.slug}-hero-900.avif`} {...box(i)} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${uid}-w)`} />
                <path className="rose-wedge-outline" d={d} />
              </g>
            )
          })}
        {ringRadii.map((r, k) => (
          <circle key={k} className="rose-ring" cx={C} cy={C} r={r} pathLength="1" style={{ '--k': k }} />
        ))}
        <circle className="rose-ring rose-edge" cx={C} cy={C} r={R} pathLength="1" />
        <circle className="rose-ring rose-edge" cx={C} cy={C} r={R0} pathLength="1" />
        {families.map((f, i) => {
          const [x1, y1] = xy(R0, centre(i) - 30)
          const [x2, y2] = xy(R, centre(i) - 30)
          return <line key={`s-${f.id}`} className="rose-spoke" x1={x1} y1={y1} x2={x2} y2={y2} />
        })}
        {data &&
          scale.rings.map((s, k) => {
            const [x, y] = xy(scale.radius(s), -120)
            return (
              <text key={s} className="rose-scale num" x={x} y={y} style={{ '--k': k }}>
                {Math.round(s * 100)}%
              </text>
            )
          })}
      </svg>
      {families.map((f, i) => {
        const [x, y] = xy(R + 18, centre(i))
        const side = i === 0 ? 'top' : i === 3 ? 'bottom' : i < 3 ? 'right' : 'left'
        return (
          <span
            key={`l-${f.id}`}
            className={`rose-label is-${side}${f.id === primary ? ' is-primary' : ''}`}
            style={{ left: `${(x / 4).toFixed(2)}%`, top: `${(y / 4).toFixed(2)}%`, '--i': i }}
          >
            <span className="rose-num num">{pad(i)}</span>
            <span className="rose-name">{f.name}</span>
          </span>
        )
      })}
    </div>
  )
}
