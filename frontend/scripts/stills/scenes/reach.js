import * as THREE from 'three'
import { createHomeWorld } from '../../../src/three/homeWorld.js'
import { createRig } from '../../../src/three/rig.js'

// Question 9, "How noticeable would you want a fragrance to be?": the house bottle's own spray (the homepage film's
// mist, three/mist.js), seen in profile with the bottle at the left edge so the cloud travels right across the frame.
// Each answer is one moment of the same press: how far the scent has carried. The family lights that cross behind it
// on the homepage stay off (nothing in the quiz may hint at a family); the mist is lit by the studio alone.
//   rest: the bottle before the press; a..d: the mist reaching further at each step.
export async function build({ engine }) {
  const rig = createRig()
  const world = createHomeWorld({ rig })
  await world.load(engine)
  const camera = world.camera
  // The cap, set down beside the bottle in the film, would stand in the mist's path: it is left out of these frames.
  world.scene.traverse((o) => {
    if (o.isMesh && o.material?.clearcoat === 1 && o.material.color?.getHex() === 0x0b0908) o.parent.visible = false
  })
  let time = 0
  // The mist's moment for each answer (rig.spray), chosen by eye from the film's own timeline.
  const MOMENTS = { rest: 0, a: 0.15, b: 0.2, c: 0.27, d: 0.4 }
  const shots = {}
  for (const orient of ['w', 'm']) {
    for (const [k, s] of Object.entries(MOMENTS)) {
      shots[`${orient}-${k}`] = async (opts = {}) => {
        Object.assign(rig, {
          cap: 1,
          strips: 0,
          sweep: 0,
          focus: 0,
          dive: 0,
          lift: 0,
          spray: opts.spray ?? s,
          rotY: 0,
          height: 2.25,
          // Profile, from a little in front, the bottle at the left so the cloud has the frame to cross.
          ...(orient === 'w' ? { az: -1.38, el: 0.02, fill: 1.25, nx: -0.4, ny: 0.0, cy: 1.55 } : { az: -1.18, el: 0.02, fill: 0.95, nx: -0.44, ny: 0.06, cy: 1.62 }),
          ...(opts.rig ?? {}),
        })
      }
    }
  }
  return {
    camera,
    comp: { setSize: (w, h, dpr) => world.resize(w, h, dpr) },
    render() {
      time += 1 / 60
      world.frame({ dt: 1 / 60, time, reduced: false, width: engine.width, height: engine.height, scrollY: 0 })
    },
    shots,
    world,
    rig,
    THREE,
  }
}
