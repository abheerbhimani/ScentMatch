// The six families in their fixed order (CLAUDE.md). `id` matches the API, `slug` the image files
// and the atmosphere tokens in tokens.css ([data-atm]). `survey` is the verbatim survey option the
// model was trained on (METHODOLOGY.md §2). `line`, `description` and `notes` describe the family
// in general; `notes` are illustrative characteristics, not claims about any fragrance.
// `atm` is the family's light (DESIGN.md → Family atmospheres): deep and mid tones of its world, the key
// light, the rim light and an accent. Light only: never used for interface colour.
// `world` is the museum label for its 3D illustration (what it shows, and every source and licence).
// Photographs: Unsplash License, or Creative Commons where `hero.commons` says so (cropped and resized
// only); credited where they appear and on the credits page.
export const FAMILIES = [
  {
    id: 'fresh_citrus',
    slug: 'fresh-citrus',
    name: 'Fresh/Citrus',
    line: 'Bright, zesty and clean.',
    description: 'The sparkle of peel: bergamot, lemon and grapefruit, often lifted with green herbs. Scents that feel like opening a window.',
    notes: ['Bergamot', 'Lemon', 'Grapefruit', 'Neroli'],
    survey: 'Lemon, orange or grapefruit',
    atm: { deep: '#0b140e', mid: '#21382a', light: '#ffe9b0', key: '#fff1cf', rim: '#d9e8a8', accent: '#c8d46a' },
    world: { shows: 'A lemon, a lime and a cut half on wet slate under citrus leaves, in dappled light.', label: '3D illustration, not a fragrance. Lemon and Lime 01 photoscans: Poly Haven, CC0. Leaves, cut face and dew modelled for ScentMatch.' },
    hero: {
      alt: 'Backlit slices of lemon, their segments glowing gold',
      credit: ['Dietmar Rabich'],
      commons: {
        source: 'https://commons.wikimedia.org/wiki/File:Zitronenscheiben_--_2025_--_7302.jpg',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      },
      ratio: [1600, 1066],
    },
    alt: 'A grapefruit cut in half, seen close up',
    credit: ['Konstantin Ignatovich', 'confutation'],
  },
  {
    id: 'aquatic',
    slug: 'aquatic',
    name: 'Aquatic',
    line: 'Airy, watery and open.',
    description: 'Sea air, rain and cool water. Transparent and mineral, more about an atmosphere than any single ingredient.',
    notes: ['Sea air', 'Rain', 'Salt', 'Lotus'],
    survey: 'Sea air, rain or fresh water',
    atm: { deep: '#07121a', mid: '#123a4c', light: '#bfe3f0', key: '#d6eef7', rim: '#7fc2d1', accent: '#5fa7b5' },
    world: { shows: 'Under a clear river: stones on a bed of pebbles, caustics, light from the surface.', label: '3D illustration, not a fragrance. Large Pebbles texture: Poly Haven, CC0. Stones, water and light modelled for ScentMatch.' },
    hero: { alt: 'A drop of water falling into dark water, rings spreading outward', credit: ['Terry Vlisidis', 'SFEvfN01-ao'], ratio: [1600, 1060] },
    alt: 'Gentle ripples across dark water',
    credit: ['Liana S', 'cherstve_pechivo'],
  },
  {
    id: 'floral',
    slug: 'floral',
    name: 'Floral',
    line: 'Petals and blossom, soft or heady.',
    description: 'From fresh-cut stems to rich, heady blooms: rose, jasmine, tuberose and orange blossom.',
    notes: ['Rose', 'Jasmine', 'Tuberose', 'Orange blossom'],
    survey: 'Flowers, roses or jasmine',
    atm: { deep: '#1a0a0f', mid: '#4a1826', light: '#f6d6d4', key: '#ffe6e0', rim: '#e7a3ad', accent: '#c76d7e' },
    world: { shows: 'A single rose resting on still, dark water.', label: '3D illustration, not a fragrance. Modelled for ScentMatch.' },
    hero: { alt: 'Layered pink petals of a blooming flower, seen very close', credit: ['Fanning Tseng', 'E44CYHqUl1c'], ratio: [1600, 2133] },
    alt: 'Jasmine flowers on a dark, leafy branch',
    credit: ['German Krupenin', 'hellaren'],
  },
  {
    id: 'woody',
    slug: 'woody',
    name: 'Woody',
    line: 'Dry, earthy and grounded.',
    description: 'Cedar, sandalwood and vetiver: the warmth of polished wood and the cool of a forest floor.',
    notes: ['Cedar', 'Sandalwood', 'Vetiver', 'Moss'],
    survey: 'Wood, moss or forest',
    atm: { deep: '#140c07', mid: '#3d2617', light: '#ffc98a', key: '#ffd29c', rim: '#e0a467', accent: '#9c6b3f' },
    world: { shows: 'A section of cedar log, split wood, shavings and a bead of resin on walnut.', label: '3D illustration, not a fragrance. TreeEnd003 and Wood063 textures: ambientCG, CC0. Japanese Cedar Bark and Black Walnut Veneer 02 textures: Poly Haven, CC0. Modelled for ScentMatch.' },
    hero: { alt: 'Weathered brown wood with deep grain and dark knots', credit: ['Messrro', 'WNMDRX90lSw'], ratio: [1600, 1066] },
    alt: 'Rough, textured tree bark in close-up',
    credit: ['engin akyurt', 'enginakyurt'],
  },
  {
    id: 'amber',
    slug: 'amber',
    name: 'Amber',
    line: 'Warm, resinous and glowing.',
    description: 'Resins, spices and incense with a golden, enveloping warmth that settles close to the skin.',
    notes: ['Resin', 'Incense', 'Spice', 'Myrrh'],
    survey: 'Vanilla, amber or incense',
    atm: { deep: '#160a03', mid: '#5c2c09', light: '#ffb25c', key: '#ffc27a', rim: '#ff9a3c', accent: '#d9822b' },
    world: { shows: 'Raw amber chipped to clear facets, lit from behind, inclusions held in the resin.', label: '3D illustration, not a fragrance. Modelled for ScentMatch.' },
    hero: { alt: 'Translucent golden resin glowing against a dark ground', credit: ['Safwan Thottoli', 'u37SOLQkxfw'], ratio: [1600, 1066] },
    alt: 'Pieces of amber-coloured resin on coarse granules',
    credit: ['loli mass', 'lolimass'],
  },
  {
    id: 'gourmand',
    slug: 'gourmand',
    name: 'Gourmand',
    line: 'Sweet, edible and comforting.',
    description: 'Vanilla, cacao, coffee and caramel: notes you could almost taste, cosy and close.',
    notes: ['Vanilla', 'Cacao', 'Coffee', 'Caramel'],
    survey: 'Coffee, chocolate or caramel',
    atm: { deep: '#120a07', mid: '#3d2318', light: '#f2c79a', key: '#ffd8ae', rim: '#d08a54', accent: '#a8683a' },
    world: { shows: 'Dark chocolate, vanilla pods, cocoa and coffee beans, caramel.', label: '3D illustration, not a fragrance. Scratches003, SurfaceImperfections013 and Fingerprints001 textures: ambientCG, CC0. Modelled for ScentMatch.' },
    hero: { alt: 'A single dark vanilla pod on a pale cream ground', credit: ['Jocelyn Morales', 'TYA9f8hYEX4'], ratio: [1600, 2000] },
    alt: 'A heap of roasted beans',
    credit: ['Geoffrey Baumbach', 'imfreejoe'],
  },
]

export const FAMILY_BY_ID = Object.fromEntries(FAMILIES.map((f) => [f.id, f]))

// The studio light before the families begin (the bottle) and the neutral atmosphere of the quiz and the
// reading pages: espresso with a warm pool.
export const STUDIO_ATM = { deep: '#100c09', mid: '#5c4128', light: '#f6dcb4', key: '#ffe7c7', rim: '#ffefd9', accent: '#b4945f' }

// What a family room shows before its drawer opens (DESIGN.md → Catalogue): two fragrances marketed for men
// and two for women, the first of each in catalogue order, kept in catalogue order. With fewer of either, the
// rest come from the other so a room still shows four when it can.
export function initialFour(list) {
  const men = list.filter((f) => f.marketed_for === 'men').slice(0, 2)
  const women = list.filter((f) => f.marketed_for === 'women').slice(0, 2)
  const picked = new Set([...men, ...women])
  for (const f of list) if (picked.size < 4) picked.add(f)
  return list.filter((f) => picked.has(f)).slice(0, 4)
}

// "Woody, with an Amber side": a fragrance's primary and (optional) secondary family.
export function familyLine(f) {
  const sec = f.secondary_family && FAMILY_BY_ID[f.secondary_family]
  return sec ? `${FAMILY_BY_ID[f.family].name}, with ${/^[AEIOU]/.test(sec.name) ? 'an' : 'a'} ${sec.name} side` : FAMILY_BY_ID[f.family].name
}

// How each fragrance's maker positions it (catalogue `marketed_for`): every family holds four of each. Never scored,
// and a family is never treated as belonging to one gender.
export const AUDIENCES = [
  { id: 'women', label: 'Women’s', phrase: 'Marketed for women' },
  { id: 'men', label: 'Men’s', phrase: 'Marketed for men' },
]
export const AUDIENCE_BY_ID = Object.fromEntries(AUDIENCES.map((a) => [a.id, a]))
export const audienceOf = (value) => (AUDIENCE_BY_ID[value] ? value : null)

// The collections a person can ask suggestions from (asked before the quiz, changeable on the result; PRODUCT.md →
// Collections) and which positionings each admits: unisex fragrances belong to both, though the catalogue has none.
// The same rule as recommender/catalogue.py, which chooses the picks; here it filters what the browser browses.
export const COLLECTIONS = [
  { id: 'men', label: 'Men’s fragrances', short: 'Men’s', note: 'Marketed for men, and any unisex.', admits: ['men', 'unisex'] },
  { id: 'women', label: 'Women’s fragrances', short: 'Women’s', note: 'Marketed for women, and any unisex.', admits: ['women', 'unisex'] },
  { id: 'everything', label: 'Show me everything', short: 'Everything', note: 'The whole collection.', admits: ['men', 'women', 'unisex'] },
]
export const COLLECTION_BY_ID = Object.fromEntries(COLLECTIONS.map((c) => [c.id, c]))
export const collectionOf = (value) => (COLLECTION_BY_ID[value] ? value : null)
export const inCollection = (f, collection) => !collection || COLLECTION_BY_ID[collection].admits.includes(f.marketed_for)

// Fragrances in any of `families` (all six when empty) and, if set, in the men's or women's collection (`audience`).
export function browse(fragrances, { families = [], audience = null } = {}) {
  return fragrances.filter((f) => (!families.length || families.includes(f.family)) && inCollection(f, audience))
}

// Fragrances whose name, maker or key notes contain every word of `query`, ignoring case and accents
// ("hermes" finds Hermès). An empty query keeps everything.
const fold = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function search(fragrances, query = '') {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) return fragrances
  return fragrances.filter((f) => {
    const hay = fold([f.name, f.brand, ...(f.key_notes ?? [])].join(' '))
    return words.every((w) => hay.includes(w))
  })
}

// '#/catalogue', '#/catalogue/woody', '#/catalogue?for=men', '#/catalogue/woody?for=men'
export const catalogueHref = (family, audience) =>
  `#/catalogue${family ? `/${family}` : ''}${audience ? `?for=${audience}` : ''}`

export const unsplashUser = (user) => `https://unsplash.com/@${user}?utm_source=scentmatch&utm_medium=referral`
export const unsplashPhoto = (id) => `https://unsplash.com/photos/${id}?utm_source=scentmatch&utm_medium=referral`
export const pad = (i) => String(i + 1).padStart(2, '0')
