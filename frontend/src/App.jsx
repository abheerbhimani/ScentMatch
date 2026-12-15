import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { getFragrances, getQuiz, getRecommendations } from './api.js'
import { audienceOf, collectionOf, FAMILY_BY_ID } from './families.js'
import { viewTransition } from './lib/motion.js'
import Home from './Home.jsx'
import { ErrorAlert, PlainScreen, SiteHeader } from './ui/ui.jsx'

// Pages other than the homepage load when first visited.
const Catalogue = lazy(() => import('./Catalogue.jsx'))
const FragrancePage = lazy(() => import('./FragrancePage.jsx'))
const Quiz = lazy(() => import('./Quiz.jsx'))
const Result = lazy(() => import('./Result.jsx'))
const About = lazy(() => import('./Info.jsx').then((m) => ({ default: m.About })))
const Credits = lazy(() => import('./Info.jsx').then((m) => ({ default: m.Credits })))

// The loading skeleton only appears if the result takes longer than this, so a fast response goes straight
// from the last question to the result without a flash.
const SKELETON_DELAY = 300

// Screens live in the URL hash so the browser's back and forward buttons work: '' home (or '#section' on it),
// #/quiz, #/result, #/catalogue[/family][?for=women|men], #/fragrance/id, #/about, #/credits.
const ROUTES = ['quiz', 'result', 'catalogue', 'fragrance', 'about', 'credits']
function parse(hash) {
  if (!hash.startsWith('#/')) return { name: 'home', anchor: hash.slice(1) || null }
  const [path, query = ''] = hash.slice(2).split('?')
  const [name, arg] = path.split('/')
  if (!ROUTES.includes(name)) return { name: 'home', anchor: null }
  return { name, arg: arg ? decodeURIComponent(arg) : null, audience: audienceOf(new URLSearchParams(query).get('for')) }
}

// The collection the person asked suggestions from is kept for the tab, so it survives navigation and a refresh;
// answers live only in React state and are never stored (API.md §7).
const COLLECTION_KEY = 'scentmatch:collection'
function storedCollection() {
  try {
    return collectionOf(sessionStorage.getItem(COLLECTION_KEY))
  } catch {
    return null
  }
}

export default function App() {
  const [route, setRoute] = useState(() => parse(window.location.hash))
  const [quiz, setQuiz] = useState({ status: 'idle' })
  const [catalogue, setCatalogue] = useState({ status: 'idle' })
  const [collection, setCollectionState] = useState(storedCollection)
  const [answers, setAnswers] = useState({})
  const [index, setIndex] = useState(-1)
  const [result, setResult] = useState({ status: 'idle' })
  const [serverError, setServerError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const routeRef = useRef(route)

  useEffect(() => {
    routeRef.current = route
  }, [route])

  useEffect(() => {
    function onHash() {
      const next = parse(window.location.hash)
      if (next.name === 'home' && next.anchor && routeRef.current.name === 'home' && document.getElementById(next.anchor)) return
      const cur = routeRef.current
      // Same screen, different filter: update in place, keeping the scroll position.
      if (cur.name === next.name && (next.name === 'home' || cur.arg === next.arg)) setRoute(next)
      else viewTransition(() => setRoute(next))
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    if (!route.anchor) window.scrollTo(0, 0)
  }, [route.name, route.arg, route.anchor])

  // The result only exists in memory; arriving at it without one goes home.
  useEffect(() => {
    if (route.name === 'result' && result.status === 'idle' && window.location.hash === '#/result') window.location.replace('#/')
  }, [route.name, result.status])

  // A title per screen, so history and screen readers say where you are.
  useEffect(() => {
    const fam = route.name === 'catalogue' && FAMILY_BY_ID[route.arg]
    const f = route.name === 'fragrance' && catalogue.status === 'ready' && catalogue.fragrances.find((x) => x.id === route.arg)
    const page = {
      quiz: 'The quiz',
      result: 'Your profile',
      catalogue: fam ? `${fam.name} fragrances` : 'The catalogue',
      fragrance: f ? `${f.name} by ${f.brand}` : 'Fragrance',
      about: 'The method, honestly',
      credits: 'Credits',
    }[route.name]
    document.title = page ? `${page} · ScentMatch` : 'ScentMatch: the scent of what you already love'
  }, [route.name, route.arg, catalogue])

  useEffect(() => {
    loadQuiz()
    loadCatalogue()
  }, [])

  async function loadQuiz() {
    setQuiz({ status: 'loading' })
    try {
      const data = await getQuiz()
      setQuiz({ status: 'ready', questions: data.questions })
    } catch (error) {
      setQuiz({ status: 'error', error })
    }
  }

  async function loadCatalogue() {
    setCatalogue({ status: 'loading' })
    try {
      const data = await getFragrances()
      setCatalogue({ status: 'ready', fragrances: data.fragrances, families: data.families, verifiedOn: data.verified_on })
    } catch (error) {
      setCatalogue({ status: 'error', error })
    }
  }

  function go(hash) {
    if (window.location.hash === hash) viewTransition(() => setRoute(parse(hash)))
    else window.location.hash = hash
  }

  function setCollection(c) {
    setCollectionState(c)
    try {
      sessionStorage.setItem(COLLECTION_KEY, c)
    } catch {
      /* storage unavailable (private mode): kept for this page only */
    }
  }

  // The quiz opens on its first step: which fragrances to discover (index -1), before the twelve questions.
  function start() {
    setAnswers({})
    setIndex(-1)
    // A finished result stays in memory until a new one replaces it, so Back from the quiz can return to it.
    if (result.status !== 'ready') setResult({ status: 'idle' })
    setServerError(null)
    go('#/quiz')
    if (quiz.status === 'idle' || quiz.status === 'error') loadQuiz()
  }

  async function submit(final = answers) {
    if (submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    const slow = setTimeout(() => {
      setResult({ status: 'loading' })
      go('#/result')
    }, SKELETON_DELAY)
    try {
      const data = await getRecommendations(final)
      setResult({ status: 'ready', data })
      if (window.location.hash === '#/result') viewTransition(() => setRoute(parse('#/result')))
      else go('#/result')
    } catch (error) {
      if (error.code === 'invalid_answers' && quiz.questions) {
        // Return to the first question the server rejected (API.md §6).
        const bad = new Set(error.details.map((d) => d.question_id))
        const first = quiz.questions.findIndex((q) => bad.has(q.id))
        setIndex(Math.max(first, 0))
        setServerError('That answer wasn’t recognised. Please choose it again.')
        setResult({ status: 'idle' })
        go('#/quiz')
      } else {
        setResult({ status: 'error', error })
        go('#/result')
      }
    } finally {
      clearTimeout(slow)
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  const { name, arg } = route
  return (
    <>
      {/* The hash holds the screen, so the skip link moves focus itself instead of changing the URL. */}
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          const main = document.getElementById('main')
          main?.setAttribute('tabindex', '-1')
          main?.focus()
        }}
      >
        Skip to content
      </a>
      <Suspense fallback={<PageLoading />}>
        {name === 'home' && <Home onStart={start} catalogue={catalogue} anchor={route.anchor} />}
        {name === 'quiz' && (
          <Quiz
            quiz={quiz}
            onRetry={loadQuiz}
            catalogue={catalogue}
            collection={collection}
            onCollection={setCollection}
            answers={answers}
            index={index}
            serverError={serverError}
            onAnswer={(qid, option) => {
              setAnswers((a) => ({ ...a, [qid]: option }))
              setServerError(null)
            }}
            onIndex={setIndex}
            onExit={() => go('#/')}
            onSubmit={submit}
            submitting={submitting}
          />
        )}
        {name === 'result' && result.status === 'error' && (
          <>
            <SiteHeader sections={false} />
            <PlainScreen title="We couldn’t build your profile">
              <ErrorAlert onRetry={() => submit()}>{result.error.message}</ErrorAlert>
            </PlainScreen>
          </>
        )}
        {name === 'result' && (result.status === 'loading' || result.status === 'ready') && (
          <Result state={result} catalogue={catalogue} collection={collection ?? 'everything'} onCollection={setCollection} onRetake={start} />
        )}
        {name === 'catalogue' && <Catalogue catalogue={catalogue} family={arg} audience={route.audience} onStart={start} onRetry={loadCatalogue} />}
        {name === 'fragrance' && <FragrancePage catalogue={catalogue} id={arg} collection={collection} onStart={start} onRetry={loadCatalogue} />}
        {name === 'about' && <About onStart={start} />}
        {name === 'credits' && <Credits onStart={start} catalogue={catalogue} />}
      </Suspense>
    </>
  )
}

function PageLoading() {
  return (
    <main id="main" className="plain-body" aria-busy="true">
      <p className="sr-only" role="status">Loading…</p>
    </main>
  )
}
