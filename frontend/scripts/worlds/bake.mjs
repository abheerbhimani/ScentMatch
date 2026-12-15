// Bake the modelled family worlds to GLB: node scripts/worlds/bake.mjs [gourmand] [woody] [--fast]
// (run from frontend/). --fast skips ambient occlusion and coarsens the slowest meshes, for shaping.
import { fileURLToPath } from 'node:url'
import { writeGLB } from './lib.mjs'

const out = (name) => fileURLToPath(new URL(`../../public/models/${name}.glb`, import.meta.url))
const args = process.argv.slice(2)
const fast = args.includes('--fast')
const want = args.filter((a) => !a.startsWith('--'))
const all = want.length === 0

if (all || want.includes('gourmand')) {
  console.time('gourmand')
  const { buildGourmand } = await import('./gourmand.mjs')
  writeGLB(out('gourmand'), buildGourmand({ fast }))
  console.timeEnd('gourmand')
}
if (all || want.includes('woody')) {
  console.time('woody')
  const { buildWoody } = await import('./woody.mjs')
  writeGLB(out('woody'), await buildWoody({ fast }))
  console.timeEnd('woody')
}
