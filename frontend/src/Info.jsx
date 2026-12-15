import { FAMILIES, unsplashPhoto } from './families.js'
import { useWorld } from './lib/world.js'
import { QUIZ_PHOTOS } from './media.js'
import { ImageCredit, ProductShot } from './ui/Fragrance.jsx'
import { FocusHeading, Photo, SiteFooter, SiteHeader } from './ui/ui.jsx'
import './styles/info.css'

// Two reading pages (DESIGN.md → Layout → About and credits): the method in plain words, and every asset's
// credit. One column on the studio's neutral light.

const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/'

function InfoPage({ onStart, current, children }) {
  useWorld(() => import('./three/atmosphere.js').then((m) => m.createAtmosphere({ family: -1, dim: 0.35 })), [])
  return (
    <FocusHeading className="info-page">
      <SiteHeader onStart={onStart} current={current} />
      <main id="main" className="wrap info">
        {children}
      </main>
      <SiteFooter onStart={onStart} />
    </FocusHeading>
  )
}

export function About({ onStart }) {
  return (
    <InfoPage onStart={onStart} current="about">
      <header className="info-head">
        <h1 className="t-display" tabIndex={-1}>The method, honestly.</h1>
        <p className="t-lead">What ScentMatch measures, how, and what it can’t tell you.</p>
      </header>
      <div className="info-sections">
        <section>
          <h2 className="t-headline">What the quiz measures</h2>
          <p className="t-body">
            Twelve everyday questions, word for word as they appeared in a real Google Form survey of 106 people, each of
            whom also said which kind of scent they like most. ScentMatch looks at how your answers line up with theirs.
          </p>
        </section>
        <section>
          <h2 className="t-headline">How your profile is calculated</h2>
          <p className="t-body">
            For each answer, the model looks at how often survey respondents who gave that answer named each of the six
            families as their favourite. It smooths those counts so no single answer can dominate, then combines all twelve
            into six values that add up to 100%. The model was fitted on 86 responses; 20 more are held back, unseen, to test
            it fairly once.
          </p>
        </section>
        <section>
          <h2 className="t-headline">What the numbers are, and aren’t</h2>
          <p className="t-body">
            The six values are your estimated fragrance-family profile. They are not the chance that you will like any
            particular perfume, and they are not a measure of accuracy. High, Medium and Low compare each family with the
            average survey respondent.
          </p>
        </section>
        <section>
          <h2 className="t-headline">How fragrances are chosen</h2>
          <p className="t-body">
            Suggestions come only from families your answers raised above the survey average, strongest first. Within a
            family, fragrances are ordered by how your profile scores each one’s second family. The survey asked about kinds
            of scent, not individual perfumes, so it can’t say which perfume in a family suits you best: treat suggestions as
            a place to start exploring.
          </p>
          <p className="t-body">
            Before the questions you choose which fragrances you’d like to discover: men’s, women’s or everything. Fragrances
            marketed as unisex count as both, though none are in the collection yet. The choice only decides which fragrances
            can be suggested; it never changes your profile or the order, and you can change it on your result. It’s
            remembered in this browser tab until you close it. Your answers are never stored.
          </p>
        </section>
        <section>
          <h2 className="t-headline">The worlds</h2>
          <p className="t-body">
            The bottle and the six family worlds are 3D illustrations drawn live in your browser. The bottle is not a real
            product, and each world shows the raw materials a family is known for, never a particular fragrance. Each carries
            a label saying what it shows and where any scan or texture comes from. The collection step and questions 7, 9 and
            12 show still images rendered from 3D scenes made the same way; their bottles are illustrations too, not products
            in the collection.
          </p>
        </section>
        <section>
          <h2 className="t-headline">The photographs</h2>
          <p className="t-body">
            A fragrance is pictured only by a photograph of that exact product: from its maker’s own product page; where the
            maker’s site couldn’t be visited, from the product page of an established stockist that sells it; or from
            Wikimedia Commons under a Creative Commons licence. A maker’s or stockist’s photograph remains its owner’s
            copyright; no reuse licence has been granted, and it is shown here for a non-commercial academic project. The{' '}
            <a className="link" href="#/credits">credits page</a> lists every source.
          </p>
        </section>
        <section>
          <h2 className="t-headline">The catalogue</h2>
          <p className="t-body">
            Every fragrance is real: 48 designer fragrances, four marketed for women and four for men in each family. Its
            name, concentration and notes were checked against its maker’s own page (where that page couldn’t be read, the
            entry says so), and each entry records its sources. Each is placed by its dominant character, judged from its
            maker’s notes and description rather than from one or two notes; where the maker names a different family, the
            entry says so. Each entry also says how its maker markets it. That is catalogue information only: the quiz
            doesn’t ask about gender and the model never uses it. We don’t list prices, because we couldn’t verify them
            reliably.
          </p>
        </section>
      </div>
    </InfoPage>
  )
}

export function Credits({ onStart, catalogue }) {
  const quiz = Object.values(QUIZ_PHOTOS).flatMap((q) => Object.entries(q).map(([text, p]) => ({ text, p })))
  const products = catalogue?.status === 'ready' ? catalogue.fragrances.filter((f) => f.image) : []
  return (
    <InfoPage onStart={onStart}>
      <header className="info-head">
        <h1 className="t-display" tabIndex={-1}>Credits.</h1>
        <p className="t-lead">
          Every scan, texture, typeface and photograph on ScentMatch, with its source and licence. Everything is stored on
          our own server.
        </p>
        <p className="t-body soft">
          A maker’s or stockist’s photograph is its owner’s copyright. No reuse licence has been granted for any of them;
          they are shown, credited, for this non-commercial academic project. Commons photographs carry the licence named
          beside each.
        </p>
      </header>
      <div className="info-sections">
        <section>
          <h2 className="t-headline">The bottle and the six worlds</h2>
          <p className="t-body">
            3D illustrations drawn live with three.js. The bottle is not a real product; the worlds describe a family’s
            character, never a particular fragrance.
          </p>
          <ul className="credits-text">
            <li>
              The bottle and its spray; the citrus leaves, the cut face of the lemon and the dew; the river stones, the water’s surface,
              caustics and bubbles; the rose; the cedar log, the split wood, shavings and resin; the amber and its
              inclusions; the chocolate, caramel, vanilla pods, coffee beans and cocoa; and the studio light each world is
              lit by: modelled in code for ScentMatch.
            </li>
            <li>
              Lemon and Lime 01: photoscans from <a className="link" href="https://polyhaven.com/models">Poly Haven</a>,{' '}
              <a className="link" href={CC0}>CC0</a>.
            </li>
            <li>
              Large Pebbles, Japanese Cedar Bark and Black Walnut Veneer 02: textures from{' '}
              <a className="link" href="https://polyhaven.com/textures">Poly Haven</a>, <a className="link" href={CC0}>CC0</a>.
              Resized for the web.
            </li>
            <li>
              TreeEnd003, Wood063, Scratches003, SurfaceImperfections013 and Fingerprints001: textures from{' '}
              <a className="link" href="https://ambientcg.com">ambientCG</a>, <a className="link" href={CC0}>CC0</a>. Resized for
              the web; the log end’s outline and the relief of the log end, bark and split wood are shaped into the models.
            </li>
            <li>
              The bottle’s studio lighting: Poly Haven’s “Monochrome Studio 02” HDRI, <a className="link" href={CC0}>CC0</a>,
              darkened and warmed for ScentMatch.
            </li>
            <li>Typeface: General Sans by Indian Type Foundry (ITF Free Font License), unmodified.</li>
          </ul>
        </section>
        <section>
          <h2 className="t-headline">The quiz’s rendered stills</h2>
          <p className="t-body">
            Still images rendered for ScentMatch from 3D scenes: the three collection still lifes, the room in question 7, the
            house bottle’s mist in question 9 and the row of flacons in question 12. Every bottle in them is an illustration,
            not a product in the collection.
          </p>
          <ul className="credits-text">
            <li>
              The flacons, stones, room, door, lattice, light and haze: modelled in code for ScentMatch. The rose, petals,
              house bottle and its mist are the ones drawn in the worlds above.
            </li>
            <li>
              Painted Plaster Wall (the room’s walls and floor) and Black Walnut Veneer 02 (the men’s still life): textures
              from <a className="link" href="https://polyhaven.com/textures">Poly Haven</a>, <a className="link" href={CC0}>CC0</a>.
            </li>
          </ul>
        </section>
        <section>
          <h2 className="t-headline">Where 3D isn’t available</h2>
          <p className="t-body">Without WebGL, each family is shown by a photograph instead of its world.</p>
          <ul className="credits-list">
            {FAMILIES.map((f) => (
              <li key={f.id}>
                <Photo base={`/images/families/${f.slug}-hero`} widths={[900, 1600]} ratio={f.hero.ratio} sizes="64px" alt="" />
                <p>
                  {f.name}:{' '}
                  {f.hero.commons ? (
                    <>
                      <a className="link" href={f.hero.commons.source}>{f.hero.credit[0]}</a>, Wikimedia Commons,{' '}
                      <a className="link" href={f.hero.commons.licenseUrl}>{f.hero.commons.license}</a>
                    </>
                  ) : (
                    <>
                      <a className="link" href={unsplashPhoto(f.hero.credit[1])}>{f.hero.credit[0]}</a>, Unsplash
                    </>
                  )}
                </p>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="t-headline">The quiz answers</h2>
          <p className="t-body">Photographs from Unsplash, under the Unsplash License.</p>
          <ul className="credits-list">
            {quiz.map(({ text, p }) => (
              <li key={p[0]}>
                <Photo base={`/images/quiz/${p[0]}`} widths={[400, 720]} ratio={[720, 900]} sizes="64px" alt="" />
                <p>
                  “{text}”: <a className="link" href={unsplashPhoto(p[3])}>{p[2]}</a>
                </p>
              </li>
            ))}
          </ul>
        </section>
        {products.length > 0 && (
          <section>
            <h2 className="t-headline">The fragrances</h2>
            <ul className="credits-list">
              {products.map((f) => (
                <li key={f.id}>
                  <ProductShot fragrance={f} sizes="64px" />
                  <div>
                    <p>
                      <a className="link" href={`#/fragrance/${f.id}`}>{f.name}</a>, {f.brand}
                    </p>
                    <ImageCredit image={f.image} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </InfoPage>
  )
}
