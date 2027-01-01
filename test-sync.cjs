global.THREE = require('./vendor/three.webgpu.min.js')
const assert = require('node:assert')
const {ground} = require('./bark.js')
const {necks} = require('./neck.js')
const {Duel, headingTo} = require('./duel.js')
const {packDuel, placeFighter, Playback, RemoteControls, playbackDelay} = require('./sync.js')
const wire = data => JSON.parse(JSON.stringify(data))

// Every species plays the host and the guest. An argument limits this to one part of the pairs, as in 1/3.
const allSpecies = Object.keys(necks)
const [part, parts] = (process.argv[2] || '1/1').split('/').map(Number)
assert(part >= 1 && part <= parts, 'Give a part such as 1/3')
const pairs = allSpecies.flatMap(host => allSpecies.filter(guest => guest !== host).map(guest => [host, guest]))
let totalLifted = 0
for (const species of pairs.filter((pair, i) => i % parts === part - 1)) {
  // A guest who sends controls fights the host. It starts a lift every 500 steps and stops it 180 steps later.
  // Halfway through it stops walking, so the host can win a round. The guest's copy must match the host's fight.
  const duel = new Duel(ground, species), copy = new Duel(ground, species)
  duel.opponent.think = () => assert.fail('The computer must not play for a guest')
  const remote = new RemoteControls()
  let worst = 0, worstBent = 0, largest = 0, order = 0, dashes = 0, liftedSnapshots = 0
  for (let i = 0; i < 14400; i++) {
    const [host, guest] = duel.fighters
    if (i % 2 === 0) remote.receive(wire({
      order: ++order, round: 1, dashes: i % 700 === 0 ? ++dashes : dashes, drops: 0, dash: [1, 0], drive: i < 7200 ? 1 : 0, turn: 0,
      heading: headingTo(guest.walker.p, host.walker.p), windup: guest.windup < .8, lifts: Math.floor(i / 500) + Math.floor((i + 320) / 500), defend: i % 1500 > 1300,
      look: {lift: Math.sin(i / 50), turn: .5, jaw: 1}
    }), i)
    duel.step(1/120, {drive: 1, turn: 0, heading: headingTo(host.walker.p, guest.walker.p), look: {lift: -1, turn: 0, jaw: 0}, windup: host.windup < .5}, remote.next(guest, 1))
    if (i % 10) continue
    const snapshot = wire(packDuel(duel, i, 1))
    largest = Math.max(largest, JSON.stringify(snapshot).length)
    duel.fighters.forEach((fighter, k) => {
      const mirror = copy.fighters[k]
      placeFighter(mirror, snapshot.fighters[k], snapshot.fighters[k], 0)
      if (fighter.lifted) liftedSnapshots++
      assert(mirror.defending === fighter.defending && mirror.lifted === fighter.lifted && Boolean(mirror.tired) === fighter.tired && Math.abs(mirror.stamina - fighter.stamina) < 1e-3 && Math.abs(mirror.gripPower - fighter.gripPower) < 1e-3 && Math.abs(mirror.windup - fighter.windup) < 1e-3)
      worst = Math.max(worst, mirror.walker.p.distanceTo(fighter.walker.p))
      mirror.walker.legs.forEach((leg, j) => {
        const original = fighter.walker.legs[j], {upperLength, lowerLength} = original.reference, reach = original.hip.distanceTo(original.ankle)
        // A leg that is fully folded or stretched magnifies the rounding of the message at its knee and ankle.
        const atLimit = reach < Math.abs(upperLength - lowerLength) + .002 || reach > upperLength + lowerLength - .002
        for (const part of ['hip', 'joint', 'ankle', 'foot']) {
          const off = leg[part].distanceTo(original[part])
          if (atLimit && (part === 'joint' || part === 'ankle')) worstBent = Math.max(worstBent, off)
          else worst = Math.max(worst, off)
        }
      })
    })
  }
  console.log({species: species.join('-'), score: duel.score.join('-'), worst: worst.toFixed(4), worstBent: worstBent.toFixed(4), largest, liftedSnapshots})
  totalLifted += liftedSnapshots
  assert(duel.score[0] + duel.score[1] > 0)
  assert(worst < .01 && worstBent < .05 && largest < 4000)
}
// The guest's fixed timing does not catch every host, but some of them have to end up in the air.
assert(totalLifted > 0)

{
  // Snapshots that arrive late, twice or in the wrong order still play forward, and rounds do not blend.
  const playback = new Playback(), clock = 5000
  assert(playback.at(0) === null)
  const arrivals = [[0, 30], [16, 46], [48, 78], [32, 80], [48, 81], [64, 94], [80, 130]]
  for (const [time, now] of arrivals) playback.add({time, round: time < 80 ? 1 : 2}, now + clock)
  let [from, to, share] = playback.at(clock + 30 + playbackDelay + 24)
  assert(from.time === 16 && to.time === 48 && Math.abs(share - .25) < .05)
  ;[from, to, share] = playback.at(clock + 30 + playbackDelay + 72)
  assert(from.round === 1 && to.round === 1 && share === 0)
  assert(playback.at(clock + 1000)[0].time === 80)
}

{
  // One press gives one dash, a lost message does not lose it, and bad numbers do no harm.
  const remote = new RemoteControls(), fighter = {windup: .5}
  assert(remote.next(fighter, 1).drive === 0)
  remote.receive({order: 2, round: 1, dashes: 1, lifts: 1, drops: 0, dash: [-1, 0], windup: true}, 0)
  const pressed = remote.next(fighter, 1), later = remote.next(fighter, 1)
  assert.deepEqual(pressed.dash, [-1, 0])
  assert(pressed.lift === true && later.lift === false && later.dash === false && fighter.windup === .5)
  remote.receive({order: 1, round: 1, dashes: 0}, 0)
  assert(remote.next(fighter, 1).windup === true)
  remote.receive({order: 3, round: 1, dashes: 1, drops: 1, drive: 1e9, heading: null, turn: 'x', look: 5, dash: 'no'}, 0)
  const cleaned = remote.next(fighter, 1)
  assert(fighter.windup === 0 && cleaned.drive === 1 && cleaned.heading === 0 && cleaned.turn === 0 && cleaned.look.lift === 0)
  assert(remote.next(fighter, 2).drive === 0)
}
console.log('ok')
