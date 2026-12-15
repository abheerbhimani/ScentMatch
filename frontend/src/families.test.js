// Run: cd frontend && npm test   (Node's built-in test runner; no dependencies)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { audienceOf, browse, catalogueHref, collectionOf, COLLECTIONS, FAMILIES, familyLine, inCollection, initialFour, search } from './families.js'

const F = [
  { id: 'a', family: 'floral', secondary_family: null, marketed_for: 'women' },
  { id: 'b', family: 'floral', secondary_family: 'amber', marketed_for: 'men' },
  { id: 'c', family: 'woody', secondary_family: null, marketed_for: 'women' },
  { id: 'd', family: 'aquatic', secondary_family: 'woody', marketed_for: 'men' },
]
const ids = (list) => list.map((f) => f.id)

test('no filter keeps every fragrance, in catalogue order', () => {
  assert.deepEqual(ids(browse(F)), ['a', 'b', 'c', 'd'])
})

test('families and audience narrow independently and together', () => {
  assert.deepEqual(ids(browse(F, { families: ['floral'] })), ['a', 'b'])
  assert.deepEqual(ids(browse(F, { audience: 'men' })), ['b', 'd'])
  assert.deepEqual(ids(browse(F, { families: ['floral', 'aquatic'], audience: 'men' })), ['b', 'd'])
  assert.deepEqual(ids(browse(F, { families: ['woody'], audience: 'men' })), [])
})

test('a family is never mapped to a gender: every audience is browsable in every family', () => {
  for (const audience of ['women', 'men']) {
    assert.ok(browse(F, { audience }).every((f) => f.marketed_for === audience))
  }
})

test('collections: men’s is men’s + unisex, women’s is women’s + unisex, everything is all three', () => {
  const U = [...F, { id: 'u', family: 'floral', secondary_family: null, marketed_for: 'unisex' }]
  assert.deepEqual(ids(U.filter((f) => inCollection(f, 'men'))), ['b', 'd', 'u'])
  assert.deepEqual(ids(U.filter((f) => inCollection(f, 'women'))), ['a', 'c', 'u'])
  assert.deepEqual(ids(U.filter((f) => inCollection(f, 'everything'))), ['a', 'b', 'c', 'd', 'u'])
  assert.deepEqual(ids(U.filter((f) => inCollection(f, null))), ['a', 'b', 'c', 'd', 'u'])
  // Browsing a men's or women's collection follows the same rule.
  assert.deepEqual(ids(browse(U, { families: ['floral'], audience: 'men' })), ['b', 'u'])
  assert.deepEqual(ids(COLLECTIONS), ['men', 'women', 'everything'])
  assert.equal(collectionOf('everything'), 'everything')
  assert.equal(collectionOf('unisex'), null)
  assert.equal(collectionOf(null), null)
})

test('only known audiences are accepted from the URL', () => {
  assert.equal(audienceOf('men'), 'men')
  assert.equal(audienceOf('everyone'), null)
  assert.equal(audienceOf('unisex'), null)
  assert.equal(audienceOf(undefined), null)
})

test('catalogue links carry the family and the audience', () => {
  assert.equal(catalogueHref(), '#/catalogue')
  assert.equal(catalogueHref('woody'), '#/catalogue/woody')
  assert.equal(catalogueHref(null, 'women'), '#/catalogue?for=women')
  assert.equal(catalogueHref('floral', 'men'), '#/catalogue/floral?for=men')
})

test('family line names the secondary family with the right article', () => {
  assert.equal(familyLine(F[1]), 'Floral, with an Amber side')
  assert.equal(familyLine(F[3]), 'Aquatic, with a Woody side')
  assert.equal(familyLine(F[0]), 'Floral')
})

test('search matches name, maker and notes, every word, ignoring case and accents', () => {
  const S = [
    { id: 'x', name: 'Terre d’Hermès', brand: 'Hermès', key_notes: ['grapefruit', 'cedar'] },
    { id: 'y', name: 'Light Blue', brand: 'Dolce&Gabbana', key_notes: ['Sicilian lemon', 'cedar'] },
  ]
  assert.deepEqual(ids(search(S, '')), ['x', 'y'])
  assert.deepEqual(ids(search(S, '  ')), ['x', 'y'])
  assert.deepEqual(ids(search(S, 'hermes')), ['x'])
  assert.deepEqual(ids(search(S, 'CEDAR')), ['x', 'y'])
  assert.deepEqual(ids(search(S, 'cedar lemon')), ['y'])
  assert.deepEqual(ids(search(S, 'vanilla')), [])
})

test('a family room opens on two men\'s and two women\'s fragrances, in catalogue order', () => {
  const R = (id, marketed_for) => ({ id, marketed_for })
  const alternating = [R(1, 'men'), R(2, 'women'), R(3, 'men'), R(4, 'women'), R(5, 'men'), R(6, 'women'), R(7, 'men'), R(8, 'women')]
  assert.deepEqual(ids(initialFour(alternating)), [1, 2, 3, 4])
  const grouped = [R(1, 'men'), R(2, 'men'), R(3, 'men'), R(4, 'men'), R(5, 'women'), R(6, 'women'), R(7, 'women'), R(8, 'women')]
  assert.deepEqual(ids(initialFour(grouped)), [1, 2, 5, 6])
  // Filtered to one audience, a room shows the four it has.
  assert.deepEqual(ids(initialFour(grouped.slice(0, 4))), [1, 2, 3, 4])
  assert.deepEqual(ids(initialFour([R(1, 'women')])), [1])
})

test('every family in the real catalogue opens on exactly two men\'s and two women\'s of its eight', () => {
  const { fragrances } = JSON.parse(readFileSync(new URL('../../data/catalogue/fragrances.json', import.meta.url), 'utf8'))
  for (const fam of FAMILIES) {
    const all = browse(fragrances, { families: [fam.id] })
    assert.equal(all.length, 8, fam.id)
    const four = initialFour(all)
    assert.equal(four.length, 4, fam.id)
    assert.equal(four.filter((f) => f.marketed_for === 'men').length, 2, fam.id)
    assert.equal(four.filter((f) => f.marketed_for === 'women').length, 2, fam.id)
    // The other four are exactly what the drawer reveals: nothing is lost, nothing repeats.
    const rest = all.filter((f) => !four.includes(f))
    assert.equal(new Set([...four, ...rest].map((f) => f.id)).size, 8, fam.id)
  }
})
