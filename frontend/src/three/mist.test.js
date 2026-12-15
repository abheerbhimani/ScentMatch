// Run: cd frontend && npm test   (Node's built-in test runner; no dependencies)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LONGEST, sprayClock, sprayPress } from './mist.js'

const steps = Array.from({ length: 201 }, (_, i) => i / 200)

test('the actuator rests before the spray, goes fully down, and is home again after it (either scroll direction)', () => {
  assert.equal(sprayPress(0), 0)
  assert.equal(sprayPress(1), 0)
  assert.ok(Math.max(...steps.map(sprayPress)) > 0.99)
})

test('the spray clock only runs forward and every droplet has evaporated before the window ends', () => {
  assert.equal(sprayClock(0), 0)
  for (let i = 1; i < steps.length; i++) assert.ok(sprayClock(steps[i]) >= sprayClock(steps[i - 1]))
  assert.ok(sprayClock(1) > LONGEST)
})
