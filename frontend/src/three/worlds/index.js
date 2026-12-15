import { buildAmber } from './amber.js'
import { buildAquatic } from './aquatic.js'
import { buildCitrus } from './citrus.js'
import { buildFloral } from './floral.js'
import { buildGourmand } from './gourmand.js'
import { buildWoody } from './woody.js'

// The six family worlds in fixed order. Each builder resolves to
//   { group, pose, light, gobo?, update(state): boolean, dispose() }
// pose:  the camera's hold framing { az, el, fill, nx, ny, center, height, drift, portrait? }
// light: { key: { color, intensity, position, target, angle }, rim, accent, fill, env, fog,
//          floor: { tint, pebble, wood, caustic, causticColor }, water: { level, ripple, drops, tint, absorb } }
// state: { enter 0..1 (arriving), exit 0..1 (leaving), chapter 0..1, time, dt, reduced, portrait }
export const WORLD_BUILDERS = [buildCitrus, buildAquatic, buildFloral, buildWoody, buildAmber, buildGourmand]
