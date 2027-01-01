global.THREE = require('./vendor/three.webgpu.min.js')
const assert = require('node:assert')
const {duelRules} = require('./duel.js')
const {Tuning, tuningGroups} = require('./tuning.js')
const usual = structuredClone(duelRules)

// The panel lists every number of the fight once, except the position of the ring, and each slider can show the usual value.
const leaves = (part, path = []) => typeof part === 'number' ? [path.join('.')] : Object.entries(part).flatMap(([key, value]) => leaves(value, [...path, key]))
const rows = tuningGroups.flatMap(([, rows]) => rows)
assert.deepEqual(rows.map(([path]) => path).sort(), leaves(duelRules).filter(path => !path.startsWith('center.')).sort())
const tuning = new Tuning()
for (const [path, , low, high] of rows) {
  const value = tuning.get(path), [lowest, highest] = tuning.limits(path)
  assert(value >= low && value <= high, path + ' is outside its slider')
  assert(value >= lowest && value <= highest, path + ' is outside its limits')
}

// Changes reach the rules, stop at their limits and can be taken back.
const stand = usual.stamina.stand + .1
tuning.set('stamina.stand', stand)
tuning.set('grip.charge.1', 12)
tuning.set('grip.stand', 0)
tuning.set('windupTime', NaN)
assert.equal(duelRules.stamina.stand, stand)
assert.deepEqual(duelRules.grip.charge, [1, 12])
assert.equal(duelRules.grip.stand, .05)
assert.deepEqual(tuning.changes(), {'stamina.stand': stand, 'grip.stand': .05, 'grip.charge.1': 12})
tuning.set('swing.forwardTime', 5)
assert(duelRules.swing.forwardTime < Math.min(...duelRules.chargeTime))
tuning.set('gap', 100)
assert(duelRules.gap / 2 < duelRules.radius)
tuning.reset()
assert.deepEqual(duelRules, usual)

// Saved numbers that depend on each other all come back, and unknown or broken ones are ignored.
const saved = {gap: 9, radius: 6, 'swing.forwardTime': .8, 'chargeTime.0': 1, 'chargeTime.1': 1.5}
tuning.load({...saved, gone: 3, recovery: 'x'})
assert.deepEqual(tuning.changes(), saved)
tuning.reset()
tuning.load(null)
assert.deepEqual(duelRules, usual)
console.log('Tuning checks passed')
