// What two browsers send each other during an online fight, as plain arrays and objects.
// The room creator runs the fight. The guest sends its controls and draws the snapshots it gets back.
// Nothing here connects or draws, so test-sync.cjs can run it without a browser.
const syncRig = typeof module === 'undefined' ? {neckAngles, neckPoint} : require('./neck.js')

// Raise this when the messages or the fight rules change, so an old open page cannot join a new one.
const syncVersion = 10
// The guest draws this many milliseconds behind the newest snapshot, to smooth out uneven arrival.
const playbackDelay = 50

const walkerFields = ['yaw', 'lift', 'turn', 'jaw']
const statusFields = ['windup', 'charge', 'strength', 'broken', 'recovery', 'held', 'holdWait', 'dash', 'dashWait', 'attack', 'stuck', 'liftWait', 'carry', 'gripPower', 'stamina', 'tired']
const round4 = value => Math.round(value * 1e4) / 1e4

function packFighter({walker, defending, lifted, ...status}) {
  return {
    body: [...walker.p.toArray(), ...walkerFields.map(name => walker[name])].map(round4),
    tilt: walker.q.toArray().map(round4),
    feet: walker.legs.flatMap(leg => [...leg.foot.toArray(), leg.heading]).map(round4),
    status: statusFields.map(name => round4(status[name])),
    defending, lifted
  }
}

// Set a walker between two packed poses. The legs and neck follow from the feet and the body, so they are not sent.
function placeFighter(fighter, from, to, share) {
  const {walker} = fighter
  const mix = name => from[name].map((value, i) => value + (to[name][i] - value) * share)
  const body = mix('body'), feet = mix('feet')
  walker.p.fromArray(body)
  walkerFields.forEach((name, i) => walker[name] = body[3 + i])
  walker.q.fromArray(from.tilt).slerp(new THREE.Quaternion().fromArray(to.tilt), share).normalize()
  walker.neckAngles = syncRig.neckAngles(walker.lift, walker.turn, walker.jaw)
  walker.legs.forEach((leg, i) => {
    leg.foot.fromArray(feet, i * 4)
    leg.heading = feet[i * 4 + 3]
    if (leg.row === -1) leg.mount = syncRig.neckPoint(walker.neck, walker.neckAngles, leg.reference.hip, false)
  })
  walker.solve()
  statusFields.forEach((name, i) => fighter[name] = from.status[i])
  fighter.defending = from.defending
  fighter.lifted = from.lifted
}

// `round` counts the rounds and restarts of this connection. Poses are never blended from one into the next.
function packDuel(duel, time, round) {
  return {type: 'state', time: Math.round(time * 10) / 10, round, species: duel.species, score: duel.score, winner: duel.winner, fighters: duel.fighters.map(packFighter)}
}

// Keeps the latest snapshots and finds the pair around the moment to draw.
class Playback {
  constructor() {
    this.snapshots = []
    // Smallest difference seen between the two clocks, which is the fastest trip a snapshot made.
    this.offset = Infinity
    this.lastArrival = 0
  }

  add(snapshot, now) {
    // Let the offset rise slowly, so the picture recovers if the connection becomes slower for good.
    this.offset = Math.min(now - snapshot.time, this.offset + .01 * (now - this.lastArrival))
    this.lastArrival = now
    const newest = this.snapshots.at(-1)
    // Snapshots can overtake each other on the way.
    if (newest && snapshot.time <= newest.time) return
    this.snapshots.push(snapshot)
    if (this.snapshots.length > 60) this.snapshots.shift()
  }

  // Returns [from, to, share], or null before the first snapshot.
  at(now) {
    const time = now - this.offset - playbackDelay
    while (this.snapshots.length > 1 && this.snapshots[1].time <= time) this.snapshots.shift()
    const [from, to = from] = this.snapshots
    if (!from) return null
    if (to.round !== from.round) return [from, from, 0]
    return [from, to, to === from ? 0 : Math.min(1, Math.max(0, (time - from.time) / (to.time - from.time)))]
  }
}

// The guest repeats its controls many times a second. Presses that must not be missed or repeated are counted instead.
const restControls = () => ({drive: 0, turn: 0, heading: 0, look: {lift: 0, turn: 0, jaw: 0}, windup: false, defend: false})
class RemoteControls {
  constructor() {
    this.latest = null
    this.lastArrival = 0
    this.dashes = this.lifts = this.drops = 0
  }

  // Messages come from someone else's computer, so take only numbers in range from them.
  receive(message, now) {
    const limit = (value, size) => Number.isFinite(value) ? Math.min(size, Math.max(-size, value)) : 0
    const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0
    const order = count(message.order)
    if (this.latest && order <= this.latest.order) return
    this.lastArrival = now
    const look = message.look || {}
    this.latest = {
      order, round: count(message.round), dashes: count(message.dashes), lifts: count(message.lifts), drops: count(message.drops),
      dash: [0, 1].map(i => limit(message.dash?.[i], 1)),
      controls: {
        drive: limit(message.drive, 1), turn: limit(message.turn, 1), strafe: limit(message.strafe, 1), heading: limit(message.heading, 1e4),
        look: {lift: limit(look.lift, 1), turn: limit(look.turn, 1), jaw: limit(look.jaw, 1)},
        aim: message.aim === true, windup: message.windup === true, defend: message.defend === true
      }
    }
  }

  // Controls for the next step of the guest's fighter. Controls meant for an earlier round do nothing.
  next(fighter, round) {
    const {latest} = this
    if (!latest) return restControls()
    const dash = latest.dashes > this.dashes && latest.round === round && latest.dash
    this.dashes = latest.dashes
    const lift = latest.lifts > this.lifts && latest.round === round
    this.lifts = latest.lifts
    // The guest's window lost focus. That is not a release, so it must not launch a charge.
    if (latest.drops > this.drops) fighter.windup = 0
    this.drops = latest.drops
    return latest.round === round ? {...latest.controls, dash, lift} : restControls()
  }
}
if (typeof module !== 'undefined') module.exports = {syncVersion, playbackDelay, packDuel, placeFighter, Playback, RemoteControls}
