global.THREE = require('./vendor/three.webgpu.min.js')
const assert = require('node:assert')
const {ground} = require('./bark.js')
const {Duel, duelRules, headingTo, spacing} = require('./duel.js')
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
const styles = ['idle', 'push', 'charge', 'dash', 'lift', 'sidestep', 'mixed']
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
    // Both keep facing each other, as in the game, or rounded heads would slide past one another.
    duel.opponent.think = () => ({drive: 1, turn: 0, heading: facing(duel) + Math.PI, aim: true, look: still, ...rivalMove})
    const run = (time, controls) => {
      for (let i = 0; i < Math.round(time * 120); i++) duel.step(1/120, {drive: 1, turn: 0, heading: facing(duel), aim: true, look: still, ...controls})
    }
    run(1.5)
    // A slim beetle comes in deeper between long jaws, which takes longer.
    for (let i = 0; i < 10 && !duel.contacts.length; i++) run(.1)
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
  assert(results.standing < -.1 && Math.abs(results.pushing) < .1)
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
      fighter.stamina = 1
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

if (checkMoves) for (const species of pairs) {
  // A lift catches a rival in reach at any moment once the head is down, and is blocked by holding ground.
  // The attempt is free and lasts until the button is pressed again. A catch costs stamina once. Carrying drains grip power and also ends when that runs out.
  const {lift, stamina, gripPower} = duelRules
  const attempt = ({gap, defend = false, drive = 0, rivalDrive = () => 0, stopAt = Infinity, full = 1, struggles = 0, rivalStamina = 1}) => {
    const duel = new Duel(() => 0, species), [own, rival] = duel.fighters
    rival.walker.p.z = own.walker.p.z - gap
    rival.walker.legs.forEach(leg => leg.foot = rival.walker.goal(leg, 0))
    let time = -1
    let tries = 0
    // A lifted rival tries to break free 10 times a second.
    const struggling = () => rival.lifted && Math.round(time * 120) % 12 === 0 && tries < struggles && Boolean(++tries)
    duel.opponent.think = () => ({lift: struggling(), drive: rivalDrive(time), turn: 0, heading: Math.PI, look: still, defend: typeof defend === 'function' ? defend(time) : defend})
    const step = (pressed, drive) => duel.step(1/120, {drive, turn: 0, heading: 0, look: still, lift: pressed})
    for (let i = 0; i < 40; i++) step(false, 0)
    own.stamina = full
    const ground = rival.walker.p.y
    let carried = 0, caughtAt = null, atCatch = null, ended = null, highest = 0, stuck = 0, left = null, rivalLeft = null, lowest = 1, most = -1
    for (let i = 0; i < 960; i++) {
      time = i / 120
      step(i === 0 || i === Math.round(stopAt * 120), drive)
      if (rival.lifted) {
        carried += 1/120
        if (caughtAt === null) rival.stamina = rivalStamina
        caughtAt ??= time
        atCatch ??= own.stamina
        // Carrying is free.
        assert(own.stamina === atCatch)
        rivalLeft = rival.stamina
        // How far the body points to the side as its carrier sees it, once it hangs still.
        const aside = point(0, 0, -1).applyQuaternion(rival.walker.q).applyAxisAngle(point(0, 1, 0), -own.walker.yaw).x
        if (time > caughtAt + .2) [lowest, most] = [Math.min(lowest, aside), Math.max(most, aside)]
      } else if (own.attack) {
        // Nothing is spent before the catch.
        assert(own.stamina === full)
      }
      if (ended === null && i && !own.attack && !own.carry) {
        ended = time
        left = own.stamina
      }
      if (own.stuck) stuck += 1/120
      highest = Math.max(highest, rival.walker.p.y - ground)
      assert(!rival.lifted || !duel.contacts.length)
    }
    assert(!rival.lifted && !rival.falling && !own.letGo)
    return {carried, caughtAt, atCatch, ended, left, highest, stuck, rivalLeft, wiggle: most - lowest}
  }
  const print = (name, result) => console.log(species.join('-'), name, JSON.stringify(result, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v))
  const close = (value, wanted) => assert(Math.abs(value - wanted) < .03, `${value} is not near ${wanted}`)
  // Seconds the grip power lasts when the rival does not struggle.
  const longest = 1 / gripPower.drain

  // Carrying lasts until the grip power is gone, or until a second press.
  // The long jaws of the Cyclommatus and Chilean stag beetles keep a rival with a shorter reach away, and beetles that grab with jaws
  // can stand too far from a slim rival, so there the lift has to walk in.
  const outreached = ['cyclommatus', 'chilean'].includes(species[1]) || ['stag', 'cyclommatus', 'chilean'].includes(species[0]), drive = outreached ? 1 : 0
  // Two sets of jaws would start out locked together at the usual distance.
  const near = species.includes('stag') && species.includes('cyclommatus') ? 2.7 : 2.1
  const emptied = attempt({gap: near, drive}), dropped = attempt({gap: near, drive, stopAt: outreached ? 2.5 : 1.5})
  print('carry until empty', emptied)
  print('carry until pressed', dropped)
  // Its slim body rises less, because it is caught nearer its front end.
  assert(emptied.highest > (species[1] === 'cyclommatus' ? .2 : .3) && emptied.stuck === 0)
  close(emptied.left, 1 - stamina.lift)
  close(emptied.atCatch, 1 - stamina.lift)
  close(emptied.carried, longest)
  assert(dropped.stuck === 0)
  close(dropped.left, 1 - stamina.lift)
  close(dropped.ended, outreached ? 2.5 : 1.5)

  // Each try to break free costs the lifted rival stamina and shortens the carry. Enough of them end it early, and a tired rival cannot try.
  const tried = attempt({gap: near, drive, struggles: 3}), freed = attempt({gap: near, drive, struggles: 99}), weak = attempt({gap: near, drive, struggles: 99, rivalStamina: stamina.struggle})
  print('three tries to break free', tried)
  print('breaks free', freed)
  close(tried.carried, (1 - 3 * gripPower.struggle) / gripPower.drain)
  close(tried.rivalLeft, 1 - 3 * stamina.struggle)
  assert(freed.carried < longest / 2 && freed.rivalLeft > 0 && freed.stuck === 0)
  // The body wiggles only while it tries.
  assert(emptied.wiggle < .02 && freed.wiggle > .25)
  close(weak.carried, (1 - gripPower.struggle) / gripPower.drain)

  // The attempt has no time limit: it still catches a rival that walks in late, and one it walks up to itself.
  const waited = attempt({gap: 2.9, rivalDrive: time => time > 1 ? 1 : 0}), followed = attempt({gap: 3, drive: 1})
  print('rival walks in late', waited)
  print('walk up to the rival', followed)
  assert(waited.caughtAt > 1 && followed.caughtAt > lift.lower + lift.snap)

  // Without a catch only a second press ends it, which costs nothing and leaves the beetle stuck.
  const missed = attempt({gap: 3.6}), stopped = attempt({gap: 3.6, stopAt: 1})
  assert(missed.carried === 0 && missed.ended === null && missed.stuck === 0)
  // Touching a rival that holds ground ends it too, as soon as the head is down. It must not catch the rival once the hold ends.
  const blocked = attempt({gap: near, drive: 1, defend: time => time < 2})
  print('blocked by holding ground', blocked)
  for (const [result, end] of [[stopped, 1], [blocked, null]]) {
    assert(result.carried === 0)
    // Contact after the stop can cost a little.
    if (end) close(result.left, 1)
    if (end) close(result.ended, end)
    else assert(result.ended !== null && result.ended < 2)
    close(result.stuck, lift.stuck)
  }
  // Holding ground out of reach does not end it.
  assert(attempt({gap: 5, defend: time => time < 2}).ended === null)
  // A press while the head is still going down does nothing.
  assert(attempt({gap: 3.6, stopAt: lift.lower / 2}).ended === null)
  // Too little stamina to pay for a catch.
  const refused = attempt({gap: 2.1, full: stamina.lift - .1, stopAt: Infinity})
  assert(refused.carried === 0 && refused.stuck === 0)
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

if (checkMoves) {
  // Moves cost stamina. An empty beetle can walk but nothing else, and recovers by resting.
  const {stamina, hold} = duelRules
  const duel = new Duel(() => 0), [fighter, rival] = duel.fighters
  let rivalDrive = 0
  duel.opponent.think = () => ({drive: rivalDrive, turn: 0, heading: Math.PI, look: still})
  const run = (time, controls = {}) => {
    for (let i = 0; i < Math.round(time * 120); i++) duel.step(1/120, {drive: 0, turn: 0, heading: 0, look: still, ...controls})
  }
  const near = (value, wanted) => assert(Math.abs(value - wanted) < .01, `${value} is not near ${wanted}`)
  run(1/120, {dash: [0, -1]})
  near(fighter.stamina, 1 - stamina.dash)
  run(8)
  near(fighter.stamina, 1)
  run(hold.time, {defend: true})
  near(fighter.stamina, 1 - stamina.hold * hold.time)
  run(8)
  // A lift that catches nothing is free.
  run(1/120, {lift: true})
  run(1)
  near(fighter.stamina, 1)
  run(1/120, {lift: true})
  run(8)
  // Storing strength costs stamina as it builds.
  run(windupTime / 2, {windup: true})
  near(fighter.stamina, 1 - stamina.charge / 2)
  fighter.windup = 0
  run(8)
  // Walking freely costs nothing.
  run(.5, {drive: 1})
  near(fighter.stamina, 1)
  // Walking into an equal rival tires both. Neither gets anywhere.
  rivalDrive = 1
  run(4, {drive: 1})
  console.log('after pushing for 4 seconds', duel.fighters.map(f => f.stamina.toFixed(2)))
  assert(duel.fighters.every(f => f.stamina < .85 && f.stamina > .3))
  // A beetle that does not push loses no stamina, even while it is shoved back. Sidestepping is not pushing either.
  for (const controls of [{drive: 0}, {drive: 0, strafe: 1}]) {
    fighter.stamina = rival.stamina = 1
    const from = fighter.walker.p.z
    run(.5, controls)
    assert(fighter.touch && Math.abs(fighter.walker.p.z - from) > .05)
    near(fighter.stamina, 1)
  }
  fighter.stamina = rival.stamina = 1
  run(1, {drive: 0})
  console.log('after 1 second of', 'standing', fighter.stamina.toFixed(2), 'pushing', rival.stamina.toFixed(2))
  near(fighter.stamina, 1)
  rivalDrive = -1
  run(1)
  rivalDrive = 0
  fighter.stamina = 0
  fighter.tired = true
  const start = fighter.walker.p.clone()
  for (const move of [{defend: true}, {dash: [0, 1]}, {lift: true}, {windup: true}]) {
    run(.1, move)
    assert(!fighter.defending && !fighter.dash && !fighter.attack && !fighter.windup)
  }
  assert(fighter.walker.p.distanceTo(start) < .02)
  run(.3, {drive: -1})
  assert(fighter.walker.p.distanceTo(start) > .1)
  run(3)
  assert(!fighter.tired && fighter.stamina > stamina.rested)
  run(.1, {defend: true})
  assert(fighter.defending)
}

// Whole fights on the bark: bodies stay apart, legs keep their length and feet stay on the ground.
const players = {
  idle: () => ({drive: 0}),
  push: duel => ({drive: 1, heading: facing(duel)}),
  charge: duel => ({drive: 1, heading: facing(duel), windup: duel.fighters[0].windup < .9}),
  // Dashes sideways whenever it can, and otherwise pushes.
  dash: duel => ({drive: 1, heading: facing(duel), dash: [duel.score[0] % 2 ? 1 : -1, 0]}),
  // Lifts whenever it is close and facing the rival, and otherwise pushes. Stops when the rival gets away.
  lift: duel => {
    const far = spacing(duel.fighters)
    const [own, rival] = duel.fighters.map(f => f.walker)
    const {attack, carry} = duel.fighters[0], distance = own.p.distanceTo(rival.p)
    if (attack || carry) return {drive: 1, heading: facing(duel), lift: attack > 1 && distance > 2.6 + far}
    return {drive: 1, heading: facing(duel), lift: distance < 2.2 + far && Math.abs(Math.sin((facing(duel) - own.yaw) / 2)) < .1}
  },
  // Pushes while sidestepping one way, then the other.
  sidestep: duel => ({drive: .7, heading: facing(duel), aim: true, strafe: Math.sign(Math.sin(duel.fighters[0].walker.p.z * 9 + duel.score[1])) * .7}),
  // Defends whenever the rival has visibly stored strength, is charging or starts a lift, and charges otherwise.
  mixed: duel => {
    const [own, rival] = duel.fighters
    const defend = rival.charge > 0 || rival.attack > .25 || rival.windup > .6 && own.windup < .5
    return {drive: 1, heading: facing(duel), defend, windup: own.windup < .9}
  }
}
const mixedWins = {}
for (const species of pairs) for (const [name, play] of Object.entries(players)) {
  if (only && only !== name) continue
  const total = [0, 0], depths = [], lifts = [0, 0], tries = [0, 0], tired = [0, 0]
  for (let seed = 1; seed <= 6; seed++) {
    const duel = new Duel(ground, species, random(seed * 977))
    for (let i = 0; i < 7200; i++) {
      duel.step(1/120, {turn: 0, heading: 0, look: still, ...play(duel)})
      duel.fighters.forEach((f, i) => {
        if (f.carry && f.carry < 1/110) lifts[i]++
        if (f.attack && f.attack < 1/110) tries[i]++
        if (f.tired) tired[i]++
      })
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
  console.log({you: species[0], rival: species[1], name, score: total.join('-'), lifts: lifts.map((n, i) => n + '/' + tries[i]).join(' '), tiredShare: tired.map(n => (n / 43200).toFixed(2)).join(' '), overlap: median.toFixed(3), deep: depths[Math.floor(depths.length * .95)].toFixed(2), worst: depths.at(-1).toFixed(2)})
  assert(median < .06 && depths[Math.floor(depths.length * .95)] < .25)
  // The computer may very rarely stumble out by itself.
  if (name === 'idle') assert(total[0] <= 1 && total[1] > 6)
  if (name === 'mixed') mixedWins[species[0]] = (mixedWins[species[0]] || 0) + total[0]
}
// Some pairs are so even that a few minutes bring no win, but every species must win some rounds.
for (const [species, wins] of Object.entries(mixedWins)) assert(wins > 3, `${species} won only ${wins} rounds`)
