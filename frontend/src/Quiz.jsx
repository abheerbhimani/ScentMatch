import { useEffect, useRef, useState } from 'react'
import { COLLECTIONS, inCollection } from './families.js'
import { lastInputWasKeyboard, viewTransition } from './lib/motion.js'
import { useWorld } from './lib/world.js'
import { chapterOf, quizPhoto } from './media.js'
import { ErrorAlert, Icon, Photo, PlainScreen, SiteHeader } from './ui/ui.jsx'
import './styles/quiz.css'

// The consultation (DESIGN.md → Layout → Quiz): one question at a time, every answer pictured, on the quiet
// studio light (never a family's light: nothing here may hint at a result). The questions and answers are
// exactly what GET /api/quiz returns; the submitted IDs never change. Nothing is scored here.

// Every answer has a visual. Literal answers get a photograph of the thing itself (media.js); answers that name
// colours show those colours; ordered degrees and abstract answers get drawn marks, so no photograph nudges
// the choice.
const SWATCHES = {
  'Whites, blues and pale greys': 'cool',
  'Greens and browns': 'earth',
  'Golds, deep reds and ambers': 'warm',
  'Pinks and soft pastels': 'soft',
}

// Drawn marks, in a 100×100 box. q07: what people notice (order, warmth, the unusual, nothing in particular).
// q12: familiar to unusual, as a circle that departs further from itself.
const MARKS = {
  q07: [
    <g key="a"><path d="M24 38h52M24 50h52M24 62h52" /></g>,
    <g key="b"><circle cx="50" cy="50" r="26" className="fill" /><circle cx="50" cy="50" r="26" /><circle cx="50" cy="50" r="13" /></g>,
    <g key="c"><circle cx="40" cy="44" r="18" /><path d="M58 70L82 28" /><rect x="62" y="56" width="14" height="14" transform="rotate(18 69 63)" /></g>,
    <g key="d"><circle cx="50" cy="50" r="2.5" className="fill solid" /></g>,
  ],
  q12: [
    <g key="a"><circle cx="50" cy="50" r="24" /></g>,
    <g key="b"><circle cx="48" cy="52" r="24" /><circle cx="72" cy="30" r="4" className="fill solid" /></g>,
    <g key="c"><path d="M50 24c16 0 28 8 27 24s-10 29-27 28-28-10-27-27 11-25 27-25z" /></g>,
    <g key="d"><path d="M30 30l22 8 20-14-4 24 14 18-24 0-10 20-8-22-22-6 18-12z" /></g>,
  ],
}

function Visual({ q, option, index }) {
  const photo = quizPhoto(q.id, option.text)
  if (photo) {
    return <Photo base={`/images/quiz/${photo.src}`} widths={[400, 720]} ratio={[720, 900]} sizes="(min-width: 760px) 22vw, 46vw" alt="" eager className="tile-photo" />
  }
  if (SWATCHES[option.text]) {
    return (
      <span className={`tile-drawn swatch swatch-${SWATCHES[option.text]}`}>
        <i />
        <i />
        <i />
      </span>
    )
  }
  if (q.id === 'q09' && q.options.length === 4) {
    // How noticeable: one dot, and rings that widen with each step, like a scent carrying further.
    return (
      <span className="tile-drawn">
        <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          <circle cx="50" cy="50" r="3" className="fill solid" />
          {Array.from({ length: index }, (_, k) => (
            <circle key={k} cx="50" cy="50" r={11 + k * 11} style={{ opacity: 1 - k * 0.2 }} />
          ))}
        </svg>
      </span>
    )
  }
  const mark = MARKS[q.id]?.[index]
  return (
    <span className="tile-drawn">
      {mark && (
        <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          {mark}
        </svg>
      )}
    </span>
  )
}

// Before the questions (index -1): which fragrances the person wants suggested. It is not one of the twelve and is
// never scored: it only decides which collection the result's fragrances come from (PRODUCT.md → Collections).
// Three campaign plates (DESIGN.md → Layout → Quiz → The collection step): each collection's own still life, rendered
// in two lights. Choosing one brings its key light up; the others fall back into shadow. Phones get wide bands.
function CollectionPlates({ catalogue, collection, onChoose }) {
  const ready = catalogue?.status === 'ready'
  return (
    <div className="plates" data-chosen={collection ? true : undefined}>
      {COLLECTIONS.map((c) => {
        // The collection's own word carries the name; the rest is set in the second tone.
        const at = c.label.toLowerCase().indexOf(c.short.toLowerCase())
        const parts = at < 0 ? ['', c.label, ''] : [c.label.slice(0, at), c.label.slice(at, at + c.short.length), c.label.slice(at + c.short.length)]
        return (
          <label key={c.id} className={`plate plate-${c.id}`} data-enter>
            <input type="radio" name="collection" value={c.id} checked={collection === c.id} onChange={() => onChoose(c.id)} />
            <span className="plate-media" aria-hidden="true">
              {['rest', 'lit'].map((light) => (
                <Photo
                  key={light}
                  className={`plate-frame is-${light}`}
                  base={`/images/collection/plate-${c.id}-${light}`}
                  widths={[480, 800]}
                  ratio={[800, 1333]}
                  sizes="(min-width: 1100px) 24vw, 34vw"
                  narrow={{ media: '(max-width: 759px)', base: `/images/collection/band-${c.id}-${light}`, widths: [600, 900], sizes: '100vw' }}
                  alt=""
                  eager
                  priority={light === 'rest'}
                />
              ))}
            </span>
            <span className="plate-text">
              <span className="plate-name">
                {parts[0] && <span className="soft">{parts[0].trim()} </span>}
                <span>{parts[1]}</span>
                {parts[2] && <span className="soft"> {parts[2].trim()}</span>}
              </span>
              <span className="plate-note">{c.note}</span>
              {ready && (
                <span className="plate-count">
                  <span className="num">{catalogue.fragrances.filter((f) => inCollection(f, c.id)).length}</span> fragrances
                </span>
              )}
            </span>
            <ChosenTag />
          </label>
        )
      })}
    </div>
  )
}

// The chosen answer's words (beside its light coming up): a non-colour cue, hidden from screen readers, which hear the
// radio's own state.
function ChosenTag() {
  return (
    <span className="chosen-tag" aria-hidden="true">
      <Icon name="check" />
      Chosen
    </span>
  )
}

// The art-directed questions (media.js → CHAPTERS): one rendered set, every answer a change of its light.
const LETTERS = 'abcdefgh'
const CHAPTER_ART = {
  // q07: the room, a tall frame beside the answers from 960px; q09: the mist, a wide frame above its gauge.
  room: { wide: 'p', widths: [560, 960], ratio: [960, 1200], sizes: '(min-width: 960px) 46vw, 100vw', narrowFrom: 959 },
  reach: { wide: 'w', widths: [1000, 1600], ratio: [1600, 690], sizes: '(min-width: 960px) 62vw, (min-width: 760px) 92vw, 100vw', narrowFrom: 759 },
}

function Stage({ q, kind, shown }) {
  const art = CHAPTER_ART[kind]
  return (
    <div className={`stage stage-${kind}`} aria-hidden="true">
      {['rest', 'a', 'b', 'c', 'd'].map((f) => (
        <Photo
          key={f}
          className={`stage-frame${f === shown ? ' is-on' : ''}`}
          base={`/images/chapters/${q.id}-${art.wide}-${f}`}
          widths={art.widths}
          ratio={art.ratio}
          sizes={art.sizes}
          narrow={{ media: `(max-width: ${art.narrowFrom}px)`, base: `/images/chapters/${q.id}-m-${f}`, widths: [600, 900], sizes: '100vw' }}
          alt=""
          eager
          priority={f === 'rest'}
        />
      ))}
    </div>
  )
}

function ChapterAnswers({ q, chapter, selected, onAnswer, onPreview }) {
  const index = q.options.findIndex((o) => o.id === selected)
  const radio = (o) => <input type="radio" name={q.id} value={o.id} checked={selected === o.id} onChange={() => onAnswer(o.id)} />
  // Fine pointers preview an answer's light on hover; touch and keys choose it.
  const hover = (i) => ({ onPointerEnter: (e) => e.pointerType === 'mouse' && onPreview(i), onPointerLeave: () => onPreview(null) })
  const letter = (i) => (
    <span className="tile-letter num" aria-hidden="true">
      {LETTERS[i]}
    </span>
  )
  if (chapter.kind === 'room') {
    return (
      <div className="rows">
        {q.options.map((o, i) => (
          <label key={o.id} className="row" data-enter {...hover(i)}>
            {radio(o)}
            <span className="row-thumb" aria-hidden="true">
              <Photo base={`/images/chapters/q07-m-${LETTERS[i]}`} widths={[600]} ratio={[900, 675]} sizes="80px" alt="" eager priority={false} />
            </span>
            {letter(i)}
            <span className="row-text">{o.text}</span>
            <ChosenTag />
          </label>
        ))}
      </div>
    )
  }
  if (chapter.kind === 'reach') {
    return (
      <div className="gauge" style={{ '--at': index }} data-chosen={index >= 0 || undefined}>
        <span className="gauge-track" aria-hidden="true">
          <span className="gauge-fill" />
        </span>
        {q.options.map((o, i) => (
          <label key={o.id} className={`stop${i < index ? ' is-passed' : ''}`} data-enter {...hover(i)}>
            {radio(o)}
            <span className="stop-dot" aria-hidden="true" />
            <span className="stop-text">{o.text}</span>
          </label>
        ))}
      </div>
    )
  }
  // The line: four frames of one ledge, joined edge to edge; the chosen frame's own light comes up.
  return (
    <div className="line" data-chosen={index >= 0 || undefined}>
      {q.options.map((o, i) => (
        <label key={o.id} className="tile line-tile">
          {radio(o)}
          <span className="line-media" aria-hidden="true">
            {['rest', 'lit'].map((light) => (
              <Photo key={light} className={`line-frame is-${light}`} base={`/images/chapters/q12-${LETTERS[i]}-${light}`} widths={[400, 640]} ratio={[640, 640]} sizes="(min-width: 760px) 24vw, 50vw" alt="" eager priority={light === 'rest'} />
            ))}
            <ChosenTag />
          </span>
          <span className="tile-caption">
            {letter(i)}
            <span className="tile-text">{o.text}</span>
          </span>
        </label>
      ))}
    </div>
  )
}

function QuizForm({ questions, answers, index, serverError, onAnswer, onIndex, onExit, onSubmit, submitting = false, catalogue, collection, onCollection }) {
  const [missing, setMissing] = useState(false)
  // The answer under a fine pointer, for this question only (moving on forgets it).
  const [hovered, setHovered] = useState({ q: null, at: null })
  const headingRef = useRef(null)
  const firstRender = useRef(true)
  const intro = index < 0
  const q = intro ? null : questions[index]
  const selected = intro ? collection : answers[q.id]
  const last = index === questions.length - 1
  const step = String(index + 1).padStart(2, '0')
  const errorText = missing ? (intro ? 'Choose which fragrances you’d like to discover.' : 'Choose an answer to continue.') : intro ? null : serverError
  const chapter = intro ? null : chapterOf(q)
  // The stage shows the answer under the pointer, else the chosen one, else the set at rest.
  const chosenAt = chapter ? q.options.findIndex((o) => o.id === selected) : -1
  const preview = hovered.q === q?.id ? hovered.at : null
  const shown = preview ?? (chosenAt >= 0 ? chosenAt : null)
  const setPreview = (at) => setHovered({ q: q?.id, at })
  const pick = (id) => {
    setMissing(false)
    onAnswer(q.id, id)
  }

  // Focus the new question heading on every advance (CLAUDE.md quality gates), including the first.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: !firstRender.current })
    if (!firstRender.current) window.scrollTo({ top: 0 })
    firstRender.current = false
  }, [index])

  function next(e) {
    e.preventDefault()
    if (!selected) {
      setMissing(true)
      return
    }
    setMissing(false)
    if (last) {
      onSubmit({ ...answers })
      return
    }
    viewTransition(() => onIndex(index + 1), lastInputWasKeyboard() ? 'question-key' : 'question')
  }

  function back() {
    setMissing(false)
    if (intro) {
      onExit()
      return
    }
    viewTransition(() => onIndex(index - 1), lastInputWasKeyboard() ? 'question-key' : 'question-back')
  }

  return (
    <form className="quiz" onSubmit={next} noValidate>
      <header className="quiz-top wrap">
        <a className="wordmark" href="#/" translate="no" onClick={(e) => (e.preventDefault(), onExit())}>
          ScentMatch
        </a>
        <div className="quiz-progress">
          <p className="t-label num" id="progress-label">
            {intro ? 'Before you begin' : <>{step} <span className="mute">/ {questions.length}</span></>}
          </p>
          <ol className="ticks" aria-hidden="true" style={{ '--n': questions.length }}>
            {questions.map((item, i) => (
              <li key={item.id} className={i < index ? 'done' : i === index ? 'current' : undefined} />
            ))}
          </ol>
        </div>
        <button type="button" className="btn-text quiz-exit" onClick={onExit}>
          Exit<span className="sr-only"> the quiz</span>
        </button>
      </header>

      <div className={`quiz-body wrap${intro ? ' is-collection' : chapter ? ` is-chapter is-${chapter.kind}` : ''}`}>
        <div key={`t-${q?.id ?? 'collection'}`} className="q-text">
          <h1 className="t-headline question-title" id="question-text" tabIndex={-1} ref={headingRef}>
            {intro ? (
              'Which fragrances would you like to discover?'
            ) : (
              <>
                <span className="sr-only">Question {index + 1} of {questions.length}: </span>
                {q.text}
              </>
            )}
          </h1>
          {intro && (
            <p className="t-lead soft q-lead">
              Your twelve answers shape your scent profile. This only sets where your suggestions come from, and you can switch
              it on your result.
            </p>
          )}
        </div>
        {chapter && chapter.kind !== 'line' && <Stage key={`s-${q.id}`} q={q} kind={chapter.kind} shown={shown === null ? 'rest' : LETTERS[shown]} />}
        <fieldset
          key={`a-${q?.id ?? 'collection'}`}
          className="q-answers"
          aria-labelledby="question-text"
          aria-invalid={errorText ? true : undefined}
          aria-describedby={[intro && 'collection-note', errorText && 'question-error'].filter(Boolean).join(' ') || undefined}
        >
          {intro ? (
            <CollectionPlates
              catalogue={catalogue}
              collection={collection}
              onChoose={(c) => {
                setMissing(false)
                onCollection(c)
              }}
            />
          ) : chapter ? (
            <ChapterAnswers q={q} chapter={chapter} selected={selected} onAnswer={pick} onPreview={setPreview} />
          ) : (
          <div className="tiles">
            {q.options.map((o, i) => (
              <label key={o.id} className="tile">
                <input
                  type="radio"
                  name={q.id}
                  value={o.id}
                  checked={selected === o.id}
                  onChange={() => pick(o.id)}
                />
                <span className="tile-visual">
                  <Visual q={q} option={o} index={i} />
                  <span className="tile-check" aria-hidden="true">
                    <Icon name="check" />
                  </span>
                </span>
                <span className="tile-caption">
                  <span className="tile-letter num" aria-hidden="true">{'abcdefgh'[i]}</span>
                  <span className="tile-text">{o.text}</span>
                </span>
              </label>
            ))}
          </div>
          )}
          {errorText && (
            <p className="field-error" id="question-error" role="alert">
              <Icon name="alert" />
              {errorText}
            </p>
          )}
        </fieldset>
        {intro && (
          <div className="quiz-notes">
            <p className="t-caption" id="collection-note">
              Fragrances marketed as unisex count as both. Right now every fragrance in the collection is marketed for men or
              for women.
            </p>
            <p className="museum-label">
              <span className="t-label">Three still lifes</span>
              <span className="t-caption">Illustrative bottles, modelled in 3D for ScentMatch. Not products in the collection.</span>
            </p>
          </div>
        )}
        {chapter && (
          <p className="quiz-notes museum-label">
            <span className="t-label">{chapter.label}</span>
            <span className="t-caption">{chapter.credit}</span>
          </p>
        )}
      </div>

      <p className="sr-only" role="status">
        {submitting ? 'Building your profile…' : ''}
      </p>

      <div className="quiz-nav">
        <div className="wrap quiz-nav-inner">
          <button type="button" className="btn-text" onClick={back}>
            <Icon name="back" />
            {intro ? 'Leave' : 'Back'}
          </button>
          <button type="submit" className="btn btn-primary" aria-disabled={submitting || undefined}>
            {intro ? 'Start the quiz' : last ? (submitting ? 'Building your profile…' : 'See my profile') : 'Next'}
            {!submitting && <Icon name="arrow" />}
          </button>
        </div>
      </div>
    </form>
  )
}

// The quiz layout with its content still loading, so nothing jumps when it arrives.
function QuizSkeleton() {
  return (
    <div className="quiz" aria-busy="true">
      <p className="sr-only" role="status">Loading the quiz…</p>
      <header className="quiz-top wrap">
        <span className="wordmark" translate="no">ScentMatch</span>
      </header>
      <div className="quiz-body wrap">
        <div className="q-text">
          <div className="skel" style={{ height: '1.1em', width: 'min(80%, 18ch)', fontSize: 'var(--fs-headline)' }} />
        </div>
        <div className="tiles">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="tile">
              <div className="skel tile-visual" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function Quiz({ quiz, onRetry, ...props }) {
  // The studio's neutral light, the same for every question and every answer.
  useWorld(() => import('./three/atmosphere.js').then((m) => m.createAtmosphere({ family: -1, dim: 0.35 })), [])
  if (quiz.status === 'error') {
    return (
      <>
        <SiteHeader sections={false} />
        <PlainScreen title="The quiz didn’t load">
          <ErrorAlert onRetry={onRetry}>{quiz.error.message}</ErrorAlert>
        </PlainScreen>
      </>
    )
  }
  return <main id="main">{quiz.status === 'ready' ? <QuizForm questions={quiz.questions} {...props} /> : <QuizSkeleton />}</main>
}
