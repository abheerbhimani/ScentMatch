import * as THREE from 'three'
import { TIERS } from '../../src/three/engine.js'
import { makeComposer } from '../../src/three/post.js'

// The stills studio (development only, served by the Vite dev server at /scripts/stills/?scene=<name>).
// It renders one scene module with the site's own renderer settings and finishing pass, supersampled, and hands
// back PNGs; shoot.js drives it from Playwright and encode.py turns the PNGs into the shipped AVIF and WebP.
//   window.studio.shoot(shot, w, h, ss) -> PNG data URL of a w*ss by h*ss frame
const params = new URLSearchParams(location.search)
const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.transmissionResolutionScale = 1
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.localClippingEnabled = true
renderer.setClearColor(0x000000, 1)
document.body.append(renderer.domElement)

const engine = { renderer, tier: { ...TIERS.high, msaa: 8 }, width: 600, height: 1000, dpr: 1 }
const mod = await import(`./scenes/${params.get('scene')}.js`)
const set = await mod.build({ renderer, engine, makeComposer: (scene, camera, opts) => makeComposer(engine, scene, camera, opts) })

async function shoot(name, w, h, ss = 2, opts = {}) {
  engine.width = w
  engine.height = h
  engine.dpr = ss
  renderer.setPixelRatio(ss)
  renderer.setSize(w, h, false)
  renderer.domElement.style.width = `${w}px`
  renderer.domElement.style.height = `${h}px`
  set.camera.aspect = w / h
  set.camera.updateProjectionMatrix()
  set.comp.setSize(w, h, ss)
  set.mirror?.setSize(w, h, ss)
  await set.shots[name]({ w, h, ...opts })
  // A few frames: shadow maps, the transmission pass and the planar reflection all settle.
  for (let i = 0; i < 3; i++) set.render()
  return renderer.domElement.toDataURL('image/png')
}

function save(url, filename) {
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.append(a)
  a.click()
  a.remove()
}

window.THREE = THREE
window.studio = { shoot, save, set, shots: Object.keys(set.shots) }
document.title = `ready:${params.get('scene')}`
