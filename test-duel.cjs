global.THREE = require('./vendor/three.webgpu.min.js')
const assert = require('node:assert')
const {ground} = require('./bark.js')
const {Duel, duelRules, headingTo} = require('./duel.js')
const {closestPoints} = require('./contact.js')
const {necks} = require('./neck.js')
const point = (...p) => new THREE.Vector3(...p)

// Crossing, end to end and parallel segments.
const gap = (...ends) => { const [p, q] = closestPoints(...ends); return p.distanceTo(q) }
assert(Math.abs(gap(point(-1,0,0), point(1,0,0), point(0,1,-1), point(0,1,1)) - 1) < 1e-9)
assert(Math.abs(gap(point(0,0,0), point(1,0,0), point(3,0,0), point(4,0,0)) - 2) < 1e-9)
assert(Math.abs(gap(point(0,0,0), point(1,0,0), point(0,.5,0), point(1,.5,0)) - .5) < 1e-9)

// Every pair of different species, the player's first.
const allSpecies = Object.keys(necks)
// `moves` runs only the move checks, and the name of a player style only its fights. The name of a species after it keeps the pairs where the player has that one.
const [only, own] = process.argv.slice(2)
const styles = ['idle', 'push', 'charge', 'dash', 'sidestep', 'mixed']
assert(!only || only === 'moves' || styles.includes(only), 'Unknown part ' + only)
assert(!own || allSpecies.includes(own), 'Unknown species ' + own)
const pairs = allSpecies.flatMap(first => allSpecies.filter(second => second !== first).map(second => [first, second])).filter(([first]) => !own || own === first)
const checkMoves = !only || only === 'moves'

const random = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647
const still = {lift: 0, turn: 0, jaw: 0}
const facing = duel => headingTo(duel.fighters[0].walker.p, duel.fighters[1].walker.p)

// Both beetles push head on across flat ground. Return how far the player advances during one move.
const {windupTime, chargeTime, swing, stance, radius: ringRadius} = duelRules
// Just short of the limit, where the hold breaks.
const full = windupTime * .97
if (checkMoves) for (const species of pairs) {
  const contest = ({drive = 1, held = 0, defend = false, rival = {}}) => {
    const duel = new Duel(() => 0, species)
    let rivalMove = {}
    duel.opponent.think = () => ({drive: 1, turn: 0, heading: Math.PI, look: still, ...rivalMove})
    const run = (time, controls) => {
      for (let i = 0; i < Math.round(time * 120); i++) duel.step(1/120, {drive: 1, turn: 0, heading: 0, look: still, ...controls})
    }
    run(1.5)
    assert(duel.contacts.length)
    run(held, {windup: true})
    const stored = duel.fighters[0].windup
    if (rival.windup) { rivalMove = {windup: true}; run(full, {drive, defend}); rivalMove = {} }
    else rivalMove = rival
    const [before, rivalBefore] = duel.fighters.map(f => f.walker.p.z)
    run(chargeTime[1], {drive, defend})
    return {
      gain: before - duel.fighters[0].walker.p.z, stored,
      rivalPushed: rivalBefore - duel.fighters[1].walker.p.z,
      depth: Math.max(0, ...duel.contacts.map(c => c.depth))
    }
  }
  const gain = options => contest(options).gain
  const charges = [.2, .6, full].map(held => gain({held}))
  const results = {
    standing: gain({drive: 0}), pushing: gain({}), charges,
    chargedWhileStanding: gain({drive: 0, rival: {windup: true}}),
    chargedWhileDefending: gain({defend: true, rival: {windup: true}}),
    defenderPushed: contest({held: full, rival: {defend: true}}).rivalPushed
  }
  console.log(species.join('-'), JSON.stringify(results, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v))
  const clash = contest({held: full, rival: {defend: true}})
  console.log('overlap after charging a defender', clash.depth.toFixed(3), 'advance', clash.gain.toFixed(2))
  // Walking or dashing into a beetle does not move it, however long it lasts.
  assert(Math.abs(results.standing) < .03 && Math.abs(results.pushing) < .1)
  for (const [name, rival] of Object.entries({ahead: {drive: 1}, slanted: {drive: .8, aim: true, strafe: .6}, dashing: {drive: 1, dash: [0, 1]}})) {
    const duel = new Duel(() => 0, species), {walker} = duel.fighters[0]
    duel.opponent.think = () => ({turn: 0, heading: headingTo(duel.fighters[1].walker.p, walker.p), look: still, ...rival})
    const start = walker.p.clone()
    let touched = 0
    for (let i = 0; i < 960; i++) {
      duel.step(1/120, {drive: 0, turn: 0, heading: 0, look: still})
      if (duel.contacts.length) touched++
    }
    const moved = Math.hypot(walker.p.x - start.x, walker.p.z - start.z)
    console.log('walked into,', name, 'moved', moved.toFixed(3), 'touched for', (touched / 120).toFixed(1))
    assert(touched > 120 && moved < .03)
  }
  assert(charges[0] > .05 && charges[1] > charges[0] * 1.3 && charges[2] > charges[1] * 1.3)
  // Holding past the limit loses the strength, and the button must be released before storing more.
  assert(contest({held: windupTime + .1}).stored === 0 && contest({held: 3}).stored === 0)
  assert(Math.abs(gain({held: windupTime + .1})) < charges[0] + swing.back)
  assert(results.chargedWhileStanding < -.5)
  assert(Math.abs(results.chargedWhileDefending) < .1 && results.defenderPushed < .1)
}
if (checkMoves) {
  // A defending beetle cannot walk or turn, and drops its stored strength.
  const duel = new Duel(() => 0)
  duel.opponent.think = () => ({drive: 0, turn: 0, look: still})
  const standing = duel.fighters[0].walker.p.y
  for (let i = 0; i < 60; i++) duel.step(1/120, {drive: 0, turn: 0, heading: 0, look: still, windup: true})
  const {walker} = duel.fighters[0], start = walker.p.clone()
  for (let i = 0; i < 240; i++) duel.step(1/120, {drive: 1, turn: 1, heading: 1, look: still, defend: true})
  assert(Math.hypot(start.x - walker.p.x, start.z - walker.p.z) < 1e-6 && walker.yaw === 0)
  // The body drops while defending and rises again afterwards.
  assert(Math.abs(standing - walker.p.y - (stance.fight - stance.defend)) < .002)
  for (let i = 0; i < 120; i++) duel.step(1/120, {drive: 0, turn: 0, heading: 0, look: still})
  assert(Math.abs(standing - walker.p.y) < .002)
  assert(duel.fighters[0].charge === 0)

  // The body rocks back during the hold while the feet stay in front, then swings past where it started.
  const from = walker.p.z
  const turns = Math.floor(full * 120)
  let early = 0
  for (let i = 0; i < turns; i++) {
    duel.step(1/120, {drive: 0, turn: 0, heading: 0, look: still, windup: true})
    if (i === Math.floor(turns / 3)) early = walker.p.z - from
  }
  const rocked = walker.p.z - from
  // Only the body swings. The feet stay where they stand.
  const feet = walker.legs.map(leg => leg.foot.clone())
  for (let i = 0; i < swing.forwardTime * 120; i++) duel.step(1/120, {drive: 0, turn: 0, heading: 0, look: still})
  const planted = Math.max(...walker.legs.map((leg, i) => leg.foot.distanceTo(feet[i])))
  console.log({early: early.toFixed(2), rocked: rocked.toFixed(2), swungForward: (from - walker.p.z).toFixed(2)})
  assert(planted < .06, `The feet dragged ${planted}`)
  assert(early > swing.back * .4 && rocked > swing.back * .9 && walker.p.z < from - swing.ahead * .9)
  // After the swing it leaps: every foot leaves the ground, and it lands on all of them without having turned.
  const {leap} = duelRules, ahead = walker.p.z, level = walker.p.y
  let highest = 0, clear = 0
  for (let i = 0; i < 90; i++) {
    duel.step(1/120, {drive: 0, turn: 0, heading: 2, aim: duel.fighters[0].charge > 0, look: still})
    highest = Math.max(highest, walker.p.y - level)
    clear = Math.max(clear, Math.min(...walker.legs.map(leg => leg.foot.y)))
  }
  console.log({leapt: (ahead - walker.p.z).toFixed(2), highest: highest.toFixed(2), feetClear: clear.toFixed(2)})
  assert(ahead - walker.p.z > leap.distance[1] * .9 && highest > leap.height[1] * .8 && clear > .15)
  assert(Math.max(...walker.legs.map(leg => leg.foot.y)) < 1e-6 && Math.abs(walker.yaw) < .1)
}

if (checkMoves) {
  // Holding ground runs out after 3 seconds and needs a release and a wait as long as the hold. Dashes cover their distance.
  const {hold, dash} = duelRules
  const duel = new Duel(() => 0), [fighter] = duel.fighters, {walker} = fighter
  duel.opponent.think = () => ({drive: 0, turn: 0, look: still})
  const run = (time, controls) => {
    let defended = 0
    for (let i = 0; i < Math.round(time * 120); i++) {
      duel.step(1/120, {drive: 0, turn: 0, heading: 0, look: still, ...controls})
      if (fighter.defending) defended++
    }
    return defended / 120
  }
  assert(Math.abs(run(8, {defend: true}) - hold.time) < .02)
  run(.1)
  for (const held of [1, .4, 2]) {
    assert(Math.abs(run(held, {defend: true}) - held) < .02)
    run(.1)
    assert(run(held * hold.wait - .2, {defend: true}) === 0 && run(.3, {defend: true}) > .15)
    run(1)
  }
  // The full 3 seconds need the full wait.
  run(hold.time, {defend: true})
  run(.1)
  assert(run(hold.time * hold.wait - .2, {defend: true}) === 0 && run(.3, {defend: true}) > .15)
  run(1)
  for (const [direction, x, z] of [[[0,1],0,-1], [[0,-1],0,1], [[1,0],1,0], [[-1,0],-1,0], [[0,0],0,-1]]) {
    const start = walker.p.clone()
    duel.step(1/120, {drive: 0, turn: 0, heading: 0, look: still, dash: direction})
    run(1)
    const moved = walker.p.clone().sub(start)
    assert(Math.hypot(moved.x - x * dash.distance, moved.z - z * dash.distance) < .02)
    // Return to the start so the rival stays out of reach.
    walker.p.copy(start)
    run(1)
  }
}

if (checkMoves) {
  // With aim, a standing or charging beetle turns to the heading the short way. One that holds ground does not.
  for (const [heading, controls] of [[1, {}], [-2.5, {}], [3, {windup: true}], [2, {drive: -1}], [-1, {drive: 1}]]) {
    const duel = new Duel(() => 0), {walker} = duel.fighters[0]
    duel.opponent.think = () => ({drive: 0, turn: 0, look: still})
    duel.fighters[1].walker.p.set(8, duel.fighters[1].walker.p.y, 4)
    duelRules.radius = 100
    const step = extra => duel.step(1/120, {drive: 0, turn: 0, heading, aim: true, look: still, ...extra})
    for (let i = 0; i < 420; i++) step({...controls, windup: controls.windup && i < 130})
    assert(Math.abs(Math.sin((walker.yaw - heading) / 2)) < .03)
    for (let i = 0; i < 60; i++) step({})
    const yaw = walker.yaw
    for (let i = 0; i < 60; i++) step({heading: heading + 1, defend: true})
    assert(Math.abs(walker.yaw - yaw) < .02)
  }
  // A sidestep moves straight to the side without turning.
  const duel = new Duel(() => 0), {walker} = duel.fighters[0], start = walker.p.clone()
  duel.opponent.think = () => ({drive: 0, turn: 0, look: still})
  for (let i = 0; i < 120; i++) duel.step(1/120, {drive: 0, turn: 0, heading: 0, aim: true, strafe: 1, look: still})
  assert(walker.p.x - start.x > duelRules.sidestep * .85 && Math.abs(walker.p.z - start.z) < .01 && Math.abs(walker.yaw) < .01)
  duelRules.radius = ringRadius
}

// Whole fights on the bark: bodies stay apart, legs keep their length and feet stay on the ground.
const players = {
  idle: () => ({drive: 0}),
  push: duel => ({drive: 1, heading: facing(duel)}),
  charge: duel => ({drive: 1, heading: facing(duel), windup: duel.fighters[0].windup < .9}),
  // Dashes sideways whenever it can, and otherwise pushes.
  dash: duel => ({drive: 1, heading: facing(duel), dash: [duel.score[0] % 2 ? 1 : -1, 0]}),
  // Pushes while sidestepping one way, then the other.
  sidestep: duel => ({drive: .7, heading: facing(duel), aim: true, strafe: Math.sign(Math.sin(duel.fighters[0].walker.p.z * 9 + duel.score[1])) * .7}),
  // Defends whenever the rival has visibly stored strength or is charging, and charges otherwise.
  mixed: duel => {
    const [own, rival] = duel.fighters
    const defend = rival.charge > 0 || rival.windup > .6 && own.windup < .5
    return {drive: 1, heading: facing(duel), defend, windup: own.windup < .9}
  }
}
const mixedWins = {}
for (const species of pairs) for (const [name, play] of Object.entries(players)) {
  if (only && only !== name) continue
  const total = [0, 0], depths = []
  for (let seed = 1; seed <= 6; seed++) {
    const duel = new Duel(ground, species, random(seed * 977))
    for (let i = 0; i < 7200; i++) {
      duel.step(1/120, {turn: 0, heading: 0, look: still, ...play(duel)})
      if (duel.contacts.length) depths.push(Math.max(...duel.contacts.map(c => c.depth)))
      for (const {walker} of duel.fighters) {
        assert(Number.isFinite(walker.p.lengthSq() + walker.yaw))
        for (const {hip, joint, ankle, foot, reference} of walker.legs) {
          assert(foot.y >= ground(foot.x, foot.z) - 1e-7)
          assert(Math.abs(joint.distanceTo(hip) - reference.upperLength) < 1e-4)
          assert(Math.abs(joint.distanceTo(ankle) - reference.lowerLength) < 1e-4)
        }
      }
    }
    duel.score.forEach((wins, i) => total[i] += wins)
  }
  depths.sort((a, b) => a - b)
  const median = depths[depths.length >> 1]
  console.log({you: species[0], rival: species[1], name, score: total.join('-'), overlap: median.toFixed(3), deep: depths[Math.floor(depths.length * .95)].toFixed(2), worst: depths.at(-1).toFixed(2)})
  assert(median < .06 && depths[Math.floor(depths.length * .95)] < .25)
  // The computer may very rarely stumble out by itself.
  if (name === 'idle') assert(total[0] <= 1 && total[1] > 6)
  if (name === 'mixed') mixedWins[species[0]] = (mixedWins[species[0]] || 0) + total[0]
}
// Some pairs are so even that a few minutes bring no win, but every species must win some rounds.
for (const [species, wins] of Object.entries(mixedWins)) assert(wins > 3, `${species} won only ${wins} rounds`)
