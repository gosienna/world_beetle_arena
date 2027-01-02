// Rules for a fight between two walkers: pushing, charging, the ring and the computer opponent.
// Nothing here draws, so test-duel.cjs can run whole fights without a browser.
const duelRig = typeof module === 'undefined'
  ? {Walker, solveLeg, createCapsules, placeCapsules, closestPoints, findContacts}
  : {...require('./gait.js'), ...require('./contact.js')}

const duelRules = {
  center: [0, 4],
  radius: 3.4,
  gap: 3.8,
  // Holding the charge button stores strength from 0 to 1 over windupTime. Releasing it spends that strength.
  // At 1 the hold breaks: the strength is lost and the beetle has to recover.
  windupTime: 1.2,
  breakRecovery: 1,
  // Walking pace while storing strength.
  windupPace: .2,
  // Seconds a charge lasts at no strength and at full strength: first the swing, then a leap.
  chargeTime: [.38, .64],
  // How far and how high the leap goes at no strength and at full strength.
  leap: {distance: [.35, 1.45], height: [.07, .36]},
  // While storing strength the body rocks back over its feet with the nose up. On release it swings forward past them and takes off.
  // Distances and tilts (radians) are for full strength. returnSpeed brings the body back when no charge follows.
  swing: {back: .2, ahead: .24, tilt: .2, forwardTime: .2, returnSpeed: .8},
  // Extra body height while fighting and while defending. The belly nearly touches the bark at 0.
  // A beetle crouches a little while it stores strength and swings, so its planted feet stay within reach.
  stance: {fight: .16, crouch: .08, defend: -.015},
  // A defending beetle pulls its feet in to this share of their usual distance from the hips.
  defendTuck: .6,
  // Time after a charge before a beetle can store strength again.
  recovery: .6,
  // Longest time a beetle can hold ground, and the wait before it can hold again for each second it held.
  hold: {time: 3, wait: 1},
  // A dash covers about half a body length in the pressed direction. Wait is the time before the next one.
  dash: {distance: 1, time: .28, wait: .6},
  // A lift lowers the head for `lower` seconds while the body lunges, then snaps for `snap` seconds. From the snap on it can catch the rival at any moment.
  // An attempt lasts until the button is pressed again or a rival that holds ground blocks it, and carrying also ends when its grip power runs out. A carried rival drops `toss` ahead over `fall` seconds.
  // Stopping or being blocked without a catch leaves the beetle stuck.
  // Pace and agility are the walking and turning speeds after the snap and while carrying, as shares of the usual ones. Wait is the time after a drop or a miss before the next lift.
  lift: {lower: .35, snap: .2, pace: .7, agility: .49, fall: .25, toss: .3, stuck: .8, wait: 1.5,
    // Lunge distance, and head and jaw requests for each species while lowering and while carrying. Below -1 the head bends past its usual limit.
    pose: {unicorn: {lunge: .8, low: -1.35, open: 0, high: .6}, golden: {lunge: .95, low: -1.35, open: 0, high: .6}, christmas: {lunge: .85, low: -.9, open: 0, high: .8},
      hercules: {lunge: .8, low: -1.35, open: 0, high: .6}, stag: {lunge: .45, low: -.5, open: 1.7, high: .45}, cyclommatus: {lunge: .05, low: -.3, open: 1, high: .35},
      antler: {lunge: .8, low: -1.35, open: 0, high: .6}, chilean: {lunge: .2, low: -.1, open: 1, high: .5}, weevil: {lunge: .75, low: -1.35, open: 0, high: .6},
      goliath: {lunge: .8, low: -1.35, open: 0, high: .7}, titan: {lunge: .95, low: -1.35, open: 1.7, high: .6},
      chafer: {lunge: .9, low: -.55, open: 0, high: .9}, atlas: {lunge: .8, low: -1.35, open: 0, high: .6},
      heliocopris: {lunge: .85, low: -.9, open: 0, high: .7}, neptune: {lunge: .8, low: -1.35, open: 0, high: .6}},
    stance: {low: .09, high: .2}, neckPace: 2.6, tilt: -.12},
  // A catch starts with a full grip power of 1. It drains by `drain` each second, and by `struggle` each time the lifted rival presses its
  // lift button, which costs the rival stamina. At 0 the rival breaks free and drops.
  gripPower: {drain: .25, struggle: .12},
  // Speed of a sidestep, which keeps the beetle facing the same way.
  sidestep: .75,
  // Stamina runs from 0 to 1. A dash costs a fixed amount. A lift is free until it catches the rival: the catch costs `lift`, and carrying is free. A lifted beetle pays `struggle` for each try to break free. Storing strength costs up to `charge` as it builds. Holding ground and pushing against a rival that blocks
  // the way cost stamina each second, and being pushed back while walking forward costs it for each unit of distance.
  // At 0 a beetle is tired and can only walk until it is back at `rested`. Stamina returns each second after a short pause
  // without moves, faster while standing than while walking.
  stamina: {dash: .2, lift: .25, struggle: .08, charge: .3, hold: .15, push: .12, pushed: .15, rested: .3, pause: .5, stand: .5, walk: .24},
  // Grip while standing, while storing strength, extra grip while walking into the opponent, extra at no and at full charge strength,
  // grip while defending, and grip during a lift attempt or after a miss. A full charge barely moves a defender.
  // A lifted beetle has none: its carrier moves it.
  grip: {stand: 1, store: .8, push: 1, charge: [1, 9], defend: 2000, lift: .5},
  // Resistance to being twisted, relative to being shoved.
  inertia: 1,
  // Fastest correction per second, so a deep overlap opens smoothly.
  maxPush: 7,
  maxTwist: 4,
  roundPause: 2.5
}
const forward = walker => new THREE.Vector3(-Math.sin(walker.yaw), 0, -Math.cos(walker.yaw))
const headingTo = (from, to) => Math.atan2(from.x - to.x, from.z - to.z)
const turnBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

// A hard shove can carry the body beyond a planted leg's reach. Drag that foot along instead of stretching the leg.
function skid(leg, walker) {
  const {upperLength, lowerLength} = leg.reference
  for (let i = 0; i < 150; i++) {
    const thigh = leg.joint.distanceTo(leg.hip) - upperLength, shin = leg.joint.distanceTo(leg.ankle) - lowerLength
    if (Math.abs(thigh) < 1e-6 && Math.abs(shin) < 1e-6) return
    const height = leg.foot.y - walker.ground(leg.foot.x, leg.foot.z)
    leg.foot.x += (leg.hip.x - leg.foot.x) * .01
    leg.foot.z += (leg.hip.z - leg.foot.z) * .01
    leg.foot.y = walker.ground(leg.foot.x, leg.foot.z) + height
    duelRig.solveLeg(leg, walker.q, walker.p, walker.ground)
  }
}

const turnAround = yaw => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), yaw)

// The unicorn, Hercules, Goliath, Atlas and Neptune beetles scoop with the horn on their head, the antler horn beetle with its antlers,
// the weevil with its snout, the titan beetle with its short jaws open, and the golden, Christmas and Heliocopris
// beetles and the chafer with the front edge of their head. These are their capsules in contactShapes.
const scoops = {unicorn: 6, golden: 4, christmas: 4, hercules: 8, antler: 4, weevil: 5, goliath: 4, titan: 4, chafer: 4, atlas: 7, heliocopris: 6, neptune: 9}
// The stag, Cyclommatus and Chilean stag beetles grab with their jaws. A caught rival hangs between the ends of these capsules.
const grabs = {stag: 6, cyclommatus: 7, chilean: 6}
const canScoop = fighter => fighter.species in scoops
// Long jaws keep the two beetles this much farther apart than usual.
const extraReach = {cyclommatus: .5, chilean: .25}
const spacing = fighters => Math.max(...fighters.map(f => extraReach[f.species] || 0))
// The front of the horn, where it forks or turns up, of the snout or of the head, or the middle between the antlers.
// Lifted beetles hang from this point, or from the middle of the gap between the jaws.
function hornFront({species, capsules}) {
  const [right, left = right] = capsules.filter(c => c.shape === scoops[species])
  return right.b.clone().lerp(left.b, .5)
}
function gripPoint(fighter) {
  if (canScoop(fighter)) return hornFront(fighter).clone()
  const [right, left] = fighter.capsules.filter(c => c.shape === grabs[fighter.species])
  return right.b.clone().lerp(left.b, .5)
}

// Jaws can hold plates and the golden beetle's head, which is too slim to count as a plate. Horns and jaws are slimmer still.
const holdable = ({radius}) => radius >= .09

// Return the grip point when a strike has caught the rival, or null.
function catchPoint(fighter, rival) {
  const plates = rival.capsules.filter(c => c.radius >= .1)
  const flat = point => point.clone().setY(0)
  if (canScoop(fighter)) {
    // The front of the horn or head must be inside a plate's outline seen from above, and below the plate's underside there.
    const horn = hornFront(fighter)
    const under = plates.some(({a, b, radius}) => {
      const [, p] = duelRig.closestPoints(flat(horn), flat(horn).add(new THREE.Vector3(0, 0, 1e-4)), flat(a), flat(b))
      const aside = Math.hypot(horn.x - p.x, horn.z - p.z)
      if (aside >= radius) return false
      const run = flat(b).sub(flat(a)), share = run.lengthSq() ? p.sub(flat(a)).dot(run) / run.lengthSq() : 0
      return horn.y < THREE.MathUtils.lerp(a.y, b.y, share) - Math.sqrt(radius ** 2 - aside ** 2)
    })
    return under ? gripPoint(fighter) : null
  }
  // Both jaws must touch the rival's plates or head in the same moment. Each jaw closes from its own side.
  const held = rival.capsules.filter(holdable)
  const touches = side => fighter.capsules.some(jaw => jaw.carrier === 'jaw' && jaw.side === side && held.some(plate => {
    const [p, q] = duelRig.closestPoints(jaw.a, jaw.b, plate.a, plate.b)
    return p.distanceTo(q) < jaw.radius + plate.radius + .02
  }))
  return touches(1) && touches(-1) ? gripPoint(fighter) : null
}

// Whether a part of the rival that jaws can hold is at the gap between the jaws, so closing them can catch it.
function withinJaws(fighter, rival) {
  if (!(fighter.species in grabs)) return false
  const grip = gripPoint(fighter), end = grip.clone().add(new THREE.Vector3(0, 0, 1e-4))
  return rival.capsules.filter(holdable).some(({a, b, radius}) => {
    const [p, q] = duelRig.closestPoints(grip, end, a, b)
    return p.distanceTo(q) < radius + .1
  })
}

class Duel {
  // Each species is a name from `necks` in neck.js. The first fighter is the player.
  constructor(ground, species = ['unicorn', 'stag'], random = Math.random) {
    this.ground = ground
    this.species = species
    this.score = [0, 0]
    this.opponent = new Opponent(random)
    this.startRound()
  }

  startRound() {
    const [x, z] = duelRules.center
    this.fighters = this.species.map((species, i) => {
      const side = i === 0 ? 1 : -1
      const position = new THREE.Vector3(x, 0, z + side * duelRules.gap / 2)
      position.y = this.ground(position.x, position.z)
      const walker = new duelRig.Walker(i === 0 ? 0 : Math.PI, this.ground, species, position)
      walker.stance = duelRules.stance.fight
      walker.pose(1)
      walker.solve()
      const capsules = duelRig.createCapsules(species)
      duelRig.placeCapsules(capsules, walker)
      return {species, walker, capsules, leap: null, hop: 0, stamina: 1, tired: false, effort: 0, touch: 0, last: position.clone(), motion: new THREE.Vector3(),
        windup: 0, charge: 0, strength: 0, strafe: 0, spent: false, broken: 0, sway: 0, swungFrom: 0, tilt: 0, recovery: 0, drive: 0, defending: false,
        held: 0, holdWait: 0, holdSpent: false, dash: 0, dashWait: 0, dashDirection: new THREE.Vector3(), ownVelocity: new THREE.Vector3(),
        // Time since the lift button was pressed, time left stuck after a miss and before the next lift, time spent carrying the rival and the grip power left to hold it,
        // and whether the button was pressed again to drop it.
        attack: 0, stuck: 0, liftWait: 0, carry: 0, gripPower: 0, letGo: false,
        // Whether the rival holds this beetle in the air, how long it still fights after a try to break free and how hard it wiggles, from 0 to 1, how it hangs there, and the time left and path of its fall.
        lifted: false, struggle: 0, wiggle: 0, hang: null, falling: 0, fall: null, airTime: 0}
    })
    this.contacts = []
    this.winner = null
    this.pause = 0
    this.opponent.reset()
  }

  ringDistance(walker) {
    const [x, z] = duelRules.center
    return Math.hypot(walker.p.x - x, walker.p.z - z)
  }

  // Controls hold drive and turn from -1 to 1, a heading to walk toward, look requests,
  // whether the windup and defend buttons are down, on the step a dash starts its [right, forward] direction,
  // and whether the lift button was pressed on this step, which starts or stops a lift. With `aim` the beetle keeps turning toward the heading,
  // even while it stands or backs up, and `turn` is ignored. `strafe` sidesteps, from -1 for left to 1 for right.
  // The computer plays the second fighter unless a second player's controls are given.
  step(dt, playerControls, rivalControls) {
    if (this.winner !== null) {
      this.pause -= dt
      if (this.pause <= 0) this.startRound()
    }
    const rest = {drive: 0, turn: 0, look: {lift: 0, turn: 0, jaw: 0}}
    const controls = this.winner !== null ? [rest, rest] : [playerControls, rivalControls || this.opponent.think(dt, this)]
    this.fighters.forEach((fighter, i) => this.move(fighter, controls[i], dt))
    this.strike(dt)
    this.carry(dt)
    this.push(dt)
    this.tire(dt)
    if (this.winner !== null) return
    // Rocking back over the feet does not count as leaving the ring.
    const out = this.fighters.map(({walker, sway}) => this.ringDistance({
      p: walker.p.clone().addScaledVector(forward(walker), Math.max(0, -sway))
    }))
    if (Math.max(...out) > duelRules.radius) {
      this.winner = out[0] > out[1] ? 1 : 0
      this.score[this.winner]++
      this.pause = duelRules.roundPause
      for (const fighter of this.fighters) {
        fighter.windup = 0
        // Let a leap land.
        if (!fighter.leap) fighter.charge = 0
      }
    }
  }

  // Spend stamina. `effort` counts down the pause before it returns.
  spend(fighter, amount) {
    fighter.stamina = Math.max(0, fighter.stamina - amount)
    fighter.effort = duelRules.stamina.pause
    if (!fighter.stamina) fighter.tired = true
  }

  // Charge for holding, blocked pushing and losing ground while pushing, and let resting beetles recover.
  tire(dt) {
    const {hold, push, pushed, rested, stand, walk} = duelRules.stamina
    this.fighters.forEach((fighter, i) => {
      const {walker, drive, motion} = fighter, rival = this.fighters[1 - i].walker
      // Smooth the real movement, which includes what the rival's pushes did.
      motion.lerp(walker.p.clone().sub(fighter.last).setY(0).divideScalar(dt), 1 - Math.exp(-8 * dt))
      fighter.last.copy(walker.p)
      fighter.touch = this.contacts.length ? .15 : Math.max(0, fighter.touch - dt)
      if (this.winner !== null) return
      const airborne = fighter.lifted || fighter.falling > 0
      if (fighter.defending) this.spend(fighter, hold * dt)
      // A tired beetle has nothing left to lose, so contact does not keep it from recovering.
      else if (fighter.touch && !fighter.tired && !airborne && !fighter.attack && !fighter.carry && !fighter.dash && !fighter.windup) {
        // A charge has already been paid for.
        if (drive > 0 && !fighter.charge) {
          // Full cost when the rival stops the beetle, none when it walks at half speed or more.
          const advance = motion.dot(forward(walker)) / (drive * walker.topSpeed / 2)
          const blocked = THREE.MathUtils.clamp(1 - advance, 0, 1)
          if (blocked > .1) this.spend(fighter, push * drive * blocked * dt)
        }
        // Being shoved is free for a beetle that does not push.
        if (drive > 0) {
          const back = motion.dot(walker.p.clone().sub(rival.p).setY(0).normalize())
          if (back > .1) this.spend(fighter, pushed * back * dt)
        }
      }
      fighter.effort = Math.max(0, fighter.effort - dt)
      const active = airborne || fighter.effort || fighter.defending || fighter.windup || fighter.charge || fighter.attack || fighter.carry || fighter.dash
      if (!active) fighter.stamina = Math.min(1, fighter.stamina + (drive || fighter.strafe ? walk : stand) * dt)
      if (fighter.stamina >= rested) fighter.tired = false
    })
  }

  move(fighter, {drive, turn, heading, aim, strafe = 0, look, windup, defend, dash, lift}, dt) {
    const {walker} = fighter
    if (aim) {
      const error = turnBetween(walker.yaw, heading), rate = duelRig.Walker.turnRate
      // Ignore tiny errors, so a standing beetle does not shuffle its feet.
      turn = Math.abs(error) < .03 ? 0 : THREE.MathUtils.clamp((6 * error - .55 * walker.spin) / rate, -1, 1)
    }
    fighter.stuck = Math.max(0, fighter.stuck - dt)
    fighter.liftWait = Math.max(0, fighter.liftWait - dt)
    fighter.recovery = Math.max(0, fighter.recovery - dt)
    fighter.holdWait = Math.max(0, fighter.holdWait - dt)
    fighter.dashWait = Math.max(0, fighter.dashWait - dt)
    if (!defend) fighter.holdSpent = false
    if (fighter.tired) {
      // Only walking is left. A charge being stored is lost, and its button must be released first.
      if (fighter.windup) fighter.spent = true
      fighter.windup = 0
      windup = windup && fighter.spent
      defend = dash = lift = false
    }
    const wasDefending = fighter.defending
    const airborne = fighter.lifted || fighter.falling > 0
    if (lift && fighter.lifted) this.struggle(fighter)
    else if (lift && fighter.carry) fighter.letGo = true
    else if (lift && fighter.attack > duelRules.lift.lower) this.miss(fighter)
    // The catch is paid for later, but a lift cannot start without enough stamina for it. An attempt neither spends nor returns any.
    else if (lift && !airborne && !fighter.defending && !fighter.charge && !fighter.dash && !fighter.attack && !fighter.liftWait && fighter.stamina > duelRules.stamina.lift) {
      fighter.attack = 1e-6
      if (fighter.windup) fighter.spent = true
      fighter.windup = 0
    }
    const busy = airborne || fighter.leap || fighter.attack > 0 || fighter.stuck > 0 || fighter.carry > 0
    if (busy) {
      windup = dash = false
      strafe = 0
      // Once the first snap is over, a beetle can walk with its head down to bring the rival within reach.
      const {lower, snap} = duelRules.lift
      if (!fighter.carry && fighter.attack < lower + snap) drive = turn = 0
    }
    fighter.defending = Boolean(defend) && !busy && !fighter.holdSpent && !fighter.holdWait && fighter.held < duelRules.hold.time
    if (fighter.defending) fighter.held += dt
    else if (wasDefending) {
      // Letting go and running out of time both start the wait. The button must also be released before holding again.
      fighter.holdWait = fighter.held * duelRules.hold.wait
      fighter.held = 0
      fighter.holdSpent = Boolean(defend)
    }
    if (airborne) return
    if (dash && !fighter.defending && !fighter.charge && !fighter.dashWait) {
      const {time, wait} = duelRules.dash
      const [right, ahead] = dash[0] || dash[1] ? dash : [0, 1]
      fighter.dash = time
      this.spend(fighter, duelRules.stamina.dash)
      fighter.dashWait = time + wait
      fighter.dashDirection.set(right, 0, -ahead).normalize().applyAxisAngle(new THREE.Vector3(0,1,0), walker.yaw)
      // Dashing gives up stored strength, and the button must be released before storing more.
      if (fighter.windup) fighter.spent = true
      fighter.windup = 0
    }
    if (fighter.defending) fighter.dash = 0
    fighter.broken = Math.max(0, fighter.broken - dt)
    // After a break the button has to be released before it stores strength again.
    if (!windup) fighter.spent = false
    if (fighter.defending) {
      // Holding ground gives up any stored strength and stops a running charge.
      fighter.windup = fighter.charge = 0
      if (!look.lift) look = {...look, lift: -.7}
      drive = turn = strafe = 0
    } else if (windup && !fighter.spent && !fighter.dash && !fighter.charge && !fighter.recovery) {
      fighter.windup += dt / duelRules.windupTime
      this.spend(fighter, duelRules.stamina.charge * dt / duelRules.windupTime)
      if (fighter.windup >= 1) {
        fighter.windup = 0
        fighter.spent = true
        fighter.recovery = fighter.broken = duelRules.breakRecovery
      }
    } else if (!windup && fighter.windup) {
      fighter.strength = fighter.windup
      fighter.swungFrom = fighter.sway
      fighter.charge = THREE.MathUtils.lerp(...duelRules.chargeTime, fighter.strength)
      fighter.recovery = fighter.charge + duelRules.recovery
      fighter.windup = 0
    }
    // The body swings over planted feet first, then the beetle leaps.
    const swinging = fighter.charge > 0 && this.swungFor(fighter) < duelRules.swing.forwardTime
    const landing = !fighter.charge && !fighter.broken && fighter.recovery > duelRules.recovery - .14
    walker.stance = duelRules.stance[fighter.defending ? 'defend' : fighter.windup || swinging || landing ? 'crouch' : 'fight']
    const {pose, stance, lower, snap, neckPace} = duelRules.lift, posture = pose[fighter.species]
    walker.agility = fighter.carry || fighter.attack ? duelRules.lift.agility : 1
    walker.neckPace = fighter.attack || fighter.carry ? neckPace : 1
    if (fighter.attack) {
      // Horns and heads scoop upward halfway through the snap, then wait with the head low. Jaws close first and the head
      // lifts once they hold. If they caught nothing they open, and close again when the rival comes between them.
      const snapping = fighter.attack > lower && fighter.attack < lower + snap
      const scooped = canScoop(fighter) && snapping && fighter.attack > lower + snap / 2
      const rival = this.fighters.find(f => f !== fighter)
      const closing = snapping || fighter.attack > lower && withinJaws(fighter, rival)
      look = {lift: scooped ? posture.high : posture.low, turn: 0, jaw: closing ? -1 : posture.open}
      walker.stance = stance.low
    } else if (fighter.carry) {
      look = {lift: posture.high, turn: 0, jaw: walker.jaw}
      walker.stance = stance.high
    }
    walker.tuck = fighter.defending ? duelRules.defendTuck : 1
    // Feet stay where they are planted while the body rocks back, and gather under it when it holds ground.
    walker.sway = fighter.defending ? 0 : Math.min(0, fighter.sway)
    if (fighter.windup) drive *= duelRules.windupPace
    if (fighter.carry || fighter.attack) drive *= duelRules.lift.pace
    if (fighter.dash) drive = turn = 0
    if (fighter.dash || fighter.charge) strafe = 0
    if (fighter.windup) strafe *= duelRules.windupPace
    fighter.strafe += (strafe - fighter.strafe) * (1 - Math.exp(-12 * dt))
    if (Math.abs(fighter.strafe) < .001) fighter.strafe = 0
    Object.assign(walker.look, look)
    // Storing strength keeps them planted too, unless the beetle walks or has to turn.
    walker.planted = swinging || fighter.windup > 0 && !drive && !strafe && Math.abs(turn) < .5
    fighter.drive = fighter.charge > 0 ? 1 : drive
    if (swinging) walker.tick(dt, 0, 0)
    else if (fighter.charge) this.leap(fighter, dt)
    else if (fighter.drive > 0) walker.walkToward(dt, heading, aim ? 0 : turn, fighter.drive)
    else walker.tick(dt, drive, turn)
    this.swing(fighter, dt)
    fighter.ownVelocity.set(0, 0, 0)
    if (fighter.strafe) {
      fighter.ownVelocity.set(Math.cos(walker.yaw), 0, -Math.sin(walker.yaw)).multiplyScalar(fighter.strafe * duelRules.sidestep)
      walker.p.addScaledVector(fighter.ownVelocity, dt)
    }
    if (fighter.dash) {
      // Speed up and slow down smoothly over the dash.
      const {distance, time} = duelRules.dash
      const share = left => (1 + Math.cos(Math.PI * left / time)) / 2
      const left = Math.max(0, fighter.dash - dt)
      const covered = distance * (share(left) - share(fighter.dash))
      walker.p.addScaledVector(fighter.dashDirection, covered)
      fighter.ownVelocity.copy(fighter.dashDirection).multiplyScalar(covered / dt)
      fighter.dash = left
    }
    fighter.charge = Math.max(0, fighter.charge - dt)
    if (fighter.attack) {
      // Lunge while the head is low, so the horn or jaws reach under and around the rival.
      const {lower, snap, pose} = duelRules.lift
      const share = time => THREE.MathUtils.smoothstep(time, lower / 2, lower + snap / 2)
      const covered = pose[fighter.species].lunge * (share(fighter.attack + dt) - share(fighter.attack))
      walker.p.addScaledVector(forward(walker), covered)
      fighter.ownVelocity.copy(forward(walker)).multiplyScalar(covered / dt)
      fighter.attack += dt
    }
  }

  // Spend stamina to loosen the grip of the beetle that carries this one. A tired beetle cannot.
  struggle(fighter) {
    const carrier = this.fighters.find(f => f !== fighter)
    this.spend(fighter, duelRules.stamina.struggle)
    carrier.gripPower = Math.max(0, carrier.gripPower - duelRules.gripPower.struggle)
    fighter.struggle = .25
  }

  // End a lift that caught nothing or was blocked.
  miss(fighter) {
    const {stuck, wait} = duelRules.lift
    fighter.attack = 0
    fighter.stuck = stuck
    fighter.liftWait = stuck + wait
  }

  // Decide whether lowered horns or jaws have caught the rival. Holding ground blocks them, and ends the
  // attempt once the beetles touch, so it cannot catch the rival when the hold ends.
  strike(dt) {
    const {lower} = duelRules.lift
    const striking = this.fighters.filter(f => f.attack > lower)
    if (!striking.length) return
    for (const f of this.fighters) duelRig.placeCapsules(f.capsules, f.walker)
    for (const fighter of striking) {
      const rival = this.fighters.find(f => f !== fighter)
      if (!rival.defending) continue
      // Any touching parts count here, also the horns and jaws that slide past each other during a lift.
      const apart = fighter.walker.p.clone().sub(rival.walker.p).setY(0).normalize()
      if (duelRig.findContacts(fighter.capsules, rival.capsules, apart).length || catchPoint(fighter, rival)) return this.miss(fighter)
    }
    const holds = striking.map(fighter => {
      const rival = this.fighters.find(f => f !== fighter)
      return this.winner !== null || rival.defending || rival.falling ? null : catchPoint(fighter, rival)
    })
    // Two beetles that catch each other at the same moment both fail.
    const clash = holds.length === 2 && holds[0] && holds[1]
    striking.forEach((fighter, i) => {
      if (holds[i] && !clash) {
        const rival = this.fighters.find(f => f !== fighter)
        const {walker} = rival, away = turnAround(-fighter.walker.yaw)
        fighter.attack = 0
        this.spend(fighter, duelRules.stamina.lift)
        // Counts up until the rival is dropped.
        fighter.carry = 1e-6
        fighter.gripPower = 1
        fighter.letGo = false
        rival.lifted = true
        rival.airTime = rival.struggle = rival.wiggle = 0
        rival.windup = rival.charge = rival.dash = rival.attack = rival.stuck = rival.strafe = rival.sway = rival.tilt = 0
        rival.ownVelocity.set(0, 0, 0)
        rival.leap = null
        rival.hop = 0
        rival.drive = 0
        // Keep the caught spot of the rival on the horn or between the jaws, in the pose it had when caught.
        rival.hang = {
          spot: holds[i].sub(walker.p).applyQuaternion(walker.q.clone().invert()),
          pose: walker.q.clone().premultiply(away), yaw: walker.yaw - fighter.walker.yaw,
          feet: walker.legs.map(leg => leg.foot.clone().sub(walker.p).applyQuaternion(walker.q.clone().invert()))
        }
      } else if (clash) this.miss(fighter)
    })
  }

  // Move a lifted beetle with its carrier, then let it fall back onto its feet.
  carry(dt) {
    const {fall, toss, tilt, wait} = duelRules.lift
    this.fighters.forEach((fighter, i) => {
      const {walker, hang} = fighter, carrier = this.fighters[1 - i]
      if (fighter.lifted) {
        fighter.airTime += dt
        duelRig.placeCapsules(carrier.capsules, carrier.walker)
        const eased = THREE.MathUtils.smoothstep(fighter.airTime, 0, .25)
        walker.yaw = carrier.walker.yaw + hang.yaw
        walker.q.copy(hang.pose).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), tilt * eased))
          .premultiply(turnAround(carrier.walker.yaw))
        // Trying to break free twists and rolls the body around the spot where it is held. It builds up and fades smoothly.
        fighter.struggle = Math.max(0, fighter.struggle - dt)
        fighter.wiggle += ((fighter.struggle ? 1 : 0) - fighter.wiggle) * (1 - Math.exp(-14 * dt))
        const beat = fighter.airTime * 22
        walker.q.multiply(turnAround(.24 * fighter.wiggle * Math.sin(beat)))
          .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1), .2 * fighter.wiggle * Math.sin(beat + 1.3)))
        walker.p.copy(gripPoint(carrier)).sub(hang.spot.clone().applyQuaternion(walker.q))
        walker.look = {lift: .3, turn: .6 * Math.sin(fighter.airTime * 9), jaw: 0}
        walker.neckPace = 1
        walker.moveNeck(dt)
        // The legs hang below the body and paddle, harder while it tries to break free.
        const effort = .07 + .1 * fighter.wiggle
        walker.legs.forEach((leg, j) => {
          const {hip, rest} = leg.reference
          const swing = effort * Math.sin(fighter.airTime * 13 + j * 2.1)
          const loose = new THREE.Vector3(hip.x + (rest.x - hip.x) * .72, hip.y - .36 + swing, hip.z + (rest.z - hip.z) * .72 + swing)
          leg.foot.copy(hang.feet[j]).lerp(loose, eased).applyQuaternion(walker.q).add(walker.p)
          leg.foot.y = Math.max(leg.foot.y, this.ground(leg.foot.x, leg.foot.z))
          leg.heading = walker.yaw
        })
        carrier.carry += dt
        carrier.gripPower = Math.max(0, carrier.gripPower - duelRules.gripPower.drain * dt)
        if (!carrier.letGo && carrier.gripPower) return
        carrier.carry = carrier.gripPower = 0
        carrier.letGo = false
        // Find the standing pose ahead, and fall toward it.
        const from = {p: walker.p.clone(), q: walker.q.clone(), feet: walker.legs.map(leg => leg.foot.clone())}
        fighter.lifted = false
        fighter.falling = fall
        carrier.liftWait = wait
        walker.speed = walker.spin = walker.bodyLift = walker.sway = walker.phase = 0
        walker.tuck = 1
        walker.walking = false
        walker.drift.set(0, 0, 0)
        walker.stance = duelRules.stance.fight
        walker.p.addScaledVector(forward(carrier.walker), toss)
        walker.pose(1)
        fighter.fall = {from, to: {p: walker.p.clone(), q: walker.q.clone(), feet: walker.legs.map(leg => walker.goal(leg, 0))}}
        walker.p.copy(from.p)
        walker.q.copy(from.q)
      } else if (fighter.falling) {
        fighter.falling = Math.max(0, fighter.falling - dt)
        const {from, to} = fighter.fall, share = 1 - fighter.falling / fall
        walker.p.lerpVectors(from.p, to.p, share)
        walker.p.y = THREE.MathUtils.lerp(from.p.y, to.p.y, share ** 2)
        walker.q.copy(from.q).slerp(to.q, share)
        walker.legs.forEach((leg, j) => {
          leg.foot.lerpVectors(from.feet[j], to.feet[j], share)
          leg.foot.y = Math.max(THREE.MathUtils.lerp(from.feet[j].y, to.feet[j].y, share ** 2), this.ground(leg.foot.x, leg.foot.z))
        })
        walker.look = {lift: 0, turn: 0, jaw: 0}
        walker.moveNeck(dt)
      }
    })
  }

  // Seconds since the running charge was released.
  swungFor({strength, charge}) { return THREE.MathUtils.lerp(...duelRules.chargeTime, strength) - charge }

  // Fly forward in an arc. The feet push off, hang below the body and reach for the ground again.
  // The direction is fixed at take-off, so a leap can be dodged.
  leap(fighter, dt) {
    const {walker, strength} = fighter, {distance, height} = duelRules.leap, {forwardTime} = duelRules.swing
    const time = THREE.MathUtils.lerp(...duelRules.chargeTime, strength) - forwardTime
    fighter.leap ??= {feet: walker.legs.map(leg => leg.foot.clone()), direction: forward(walker), share: 0}
    const {leap} = fighter, share = Math.min(1, (this.swungFor(fighter) + dt - forwardTime) / time)
    walker.p.addScaledVector(leap.direction, THREE.MathUtils.lerp(...distance, strength) * (share - leap.share))
    leap.share = share
    walker.speed = walker.spin = walker.bodyLift = walker.phase = 0
    walker.walking = false
    // Follow the ground below, then add the arc.
    walker.p.y -= fighter.hop
    walker.pose(1 - Math.exp(-20 * dt))
    fighter.hop = THREE.MathUtils.lerp(...height, strength) * 4 * share * (1 - share)
    walker.p.y += fighter.hop
    walker.moveNeck(dt)
    const off = THREE.MathUtils.smoothstep(share, 0, .3), down = THREE.MathUtils.smoothstep(share, .55, 1)
    walker.legs.forEach((leg, i) => {
      const {hip, rest} = leg.reference
      // Front legs reach ahead and hind legs trail.
      const loose = new THREE.Vector3(hip.x + (rest.x - hip.x) * .8, hip.y - .3, hip.z + (rest.z - hip.z) * .8 + leg.row * .12)
      loose.applyQuaternion(walker.q).add(walker.p)
      leg.foot.copy(leap.feet[i]).lerp(loose, off).lerp(walker.goal(leg, 0), down)
      leg.foot.y = Math.max(leg.foot.y, this.ground(leg.foot.x, leg.foot.z))
      leg.heading = walker.yaw
    })
    walker.solve()
    if (share === 1) {
      fighter.leap = null
      fighter.hop = 0
    }
  }

  // Slide and tilt the body over its feet. The forward swing adds its speed to the charge, so it hits harder.
  swing(fighter, dt) {
    const {walker, strength, windup, charge} = fighter
    const {back, ahead, tilt, forwardTime, returnSpeed} = duelRules.swing
    const before = fighter.sway
    let lean = 0
    if (charge) {
      const spent = this.swungFor(fighter)
      const t = Math.min(1, (spent + dt) / forwardTime)
      fighter.sway = THREE.MathUtils.lerp(fighter.swungFrom, ahead * strength, t)
      // Keep the nose up for take-off and tip it down for the landing.
      const flown = Math.max(0, spent + dt - forwardTime) / (spent + charge - forwardTime)
      lean = strength * (t < 1 ? 1 - .5 * t : .5 - 1.3 * flown)
    } else if (windup) {
      // Most of the rock back comes early, so it shows as soon as the hold starts.
      lean = 1 - (1 - windup) ** 2
      const target = -back * lean
      fighter.sway += THREE.MathUtils.clamp(target - fighter.sway, -2 * dt, 2 * dt)
    } else if (!fighter.defending) {
      // Come back over the feet. After a finished charge the feet have already caught up.
      fighter.sway = Math.min(0, before + returnSpeed * dt)
    }
    if (before <= 0 || charge) walker.p.addScaledVector(forward(walker), fighter.sway - before)
    fighter.tilt += (tilt * lean - fighter.tilt) * (1 - Math.exp(-30 * dt))
    walker.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), fighter.tilt))
  }

  // A beetle that drives into the contact holds its ground better than one that stands or is hit from the side.
  gripAgainst(fighter, direction) {
    const {stand, store, push, charge, defend, lift} = duelRules.grip
    if (fighter.defending) return defend
    if (fighter.attack || fighter.stuck) return lift
    if (fighter.windup) return store
    const effort = Math.max(0, forward(fighter.walker).dot(direction)) * Math.max(0, fighter.drive)
    // A tired beetle leans in without any extra grip.
    if (fighter.tired && !fighter.charge) return stand
    return stand + effort * (fighter.charge > 0 ? THREE.MathUtils.lerp(...charge, fighter.strength) : push)
  }

  // Separate overlapping capsules by sliding and turning both bodies along the ground.
  push(dt) {
    const [first, second] = this.fighters
    this.contacts = []
    const apart = first.walker.p.clone().sub(second.walker.p).setY(0).normalize()
    for (const f of this.fighters) duelRig.placeCapsules(f.capsules, f.walker)
    const airborne = this.fighters.some(f => f.lifted || f.falling)
    if (!airborne && first.walker.p.distanceTo(second.walker.p) < 3.6) {
      // A scooping beetle slides its horn or head under the rival and between the rival's jaws. Only the plates stop it.
      const scooping = this.fighters.some(f => f.attack && canScoop(f))
      // Jaws that grab slide past a rival's thin horns, snout or jaws in the same way, so those cannot hold them off. Only parts they can hold stop them.
      const [one, two] = this.fighters.map((f, i) => {
        if (scooping) return f.capsules.filter(c => c.radius >= .1)
        return this.fighters[1 - i].attack ? f.capsules.filter(holdable) : f.capsules
      })
      this.contacts = duelRig.findContacts(one, two, apart)
    }

    const moves = this.fighters.map(() => ({shift: new THREE.Vector3(), twist: 0}))
    // One grip per beetle for every contact. If it varied, two contacts facing opposite ways could drive the pair along.
    const grips = [this.gripAgainst(first, apart.clone().negate()), this.gripAgainst(second, apart)]
    const pairs = this.contacts.map(({direction, depth, point}) => {
      const levers = this.fighters.map(({walker}) => {
        const arm = point.clone().sub(walker.p)
        return arm.z * direction.x - arm.x * direction.z
      })
      // Ease out half the overlap each step to avoid jitter.
      return {direction, levers, needed: .5 * Math.max(0, depth - .003)}
    })
    for (let pass = 0; pass < 6; pass++) for (const {direction, levers, needed} of pairs) {
      const [a, b] = moves
      const opened = direction.dot(a.shift) - direction.dot(b.shift) + levers[0] * a.twist - levers[1] * b.twist
      if (opened >= needed) continue
      const yields = grips.map((grip, i) => (1 + levers[i] ** 2 / duelRules.inertia) / grip)
      const impulse = (needed - opened) / (yields[0] + yields[1])
      moves.forEach((move, i) => {
        const sign = i === 0 ? 1 : -1
        move.shift.addScaledVector(direction, sign * impulse / grips[i])
        move.twist += sign * impulse * levers[i] / (grips[i] * duelRules.inertia)
      })
    }
    this.fighters.forEach((fighter, i) => {
      const {walker} = fighter, {shift, twist} = moves[i]
      shift.clampLength(0, duelRules.maxPush * dt)
      // Smooth the push so the feet plan steps for the steady part of it.
      walker.drift.lerp(shift.clone().divideScalar(dt).add(fighter.ownVelocity), 1 - Math.exp(-14 * dt))
      if (walker.drift.lengthSq() < 1e-6) walker.drift.set(0, 0, 0)
      const turn = THREE.MathUtils.clamp(twist, -duelRules.maxTwist * dt, duelRules.maxTwist * dt)
      walker.p.add(shift)
      walker.yaw += turn
      walker.q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), turn))
      walker.solve()
      walker.legs.forEach(leg => skid(leg, walker))
      duelRig.placeCapsules(fighter.capsules, walker)
    })
  }
}

// The computer opponent uses the same controls as the player.
// It closes in, shoves, stores strength for charges, and often defends when it sees the player storing strength.
// It sees only what the player can see, and reacts after a short delay. When a shove stalls it backs off and
// comes back from the side.
class Opponent {
  constructor(random) {
    this.random = random
    this.reset()
  }

  between(low, high) { return low + (high - low) * this.random() }

  enter(plan, time) {
    this.plan = plan
    this.time = time
  }

  reset() {
    this.enter('wait', .8)
    this.side = 1
    this.clock = 0
    // Strength to reach before releasing a charge, or 0 when not storing any.
    this.goal = 0
    // Time until it dodges a running charge, and whether it already decided about this one.
    this.dodge = 0
    this.judged = false
    this.resting = false
    // Whether the player's current charge has been noticed, and the time left before and during the defence.
    this.noticed = false
    this.reaction = this.guard = 0
  }

  think(dt, duel) {
    const [foe, self] = duel.fighters.map(f => f.walker)
    const touching = duel.contacts.length > 0
    const distance = self.p.distanceTo(foe.p)
    const bearing = headingTo(self.p, foe.p)
    const aim = turnBetween(self.yaw, bearing)
    this.time -= dt
    this.clock += dt
    if (this.time <= 0) {
      const cornered = duel.ringDistance(self) > duelRules.radius - 1.3
      if (this.plan === 'shove' && touching && !cornered && this.random() < .5) this.enter('retreat', this.between(.4, .7))
      else if (this.plan === 'retreat') {
        this.side = this.random() < .5 ? -1 : 1
        this.enter('circle', this.between(.8, 1.4))
      } else this.enter('shove', this.between(3, 5))
    }
    // Never back out of the ring.
    if (this.plan === 'retreat' && duel.ringDistance(self) > duelRules.radius - .9) this.enter('shove', this.between(3, 5))

    // Sweep the head up while pushing, and point it at the player.
    const lift = touching ? Math.sin(this.clock * 3.2) : -.35
    const look = {lift, turn: THREE.MathUtils.clamp(aim * 2.5, -1, 1), jaw: touching ? -1 : distance < 3.2 ? 1 : 0}
    const controls = {drive: 0, turn: 0, heading: bearing, look, windup: false, defend: false}
    if (this.plan === 'wait') return controls
    const [player, own] = duel.fighters
    if (own.carry) {
      // Carry the player toward the nearest edge, turning a little at a time.
      const [x, z] = duelRules.center
      const outward = Math.atan2(x - foe.p.x, z - foe.p.z)
      controls.drive = 1
      controls.heading = self.yaw + THREE.MathUtils.clamp(turnBetween(self.yaw, outward), -.25, .25)
      return controls
    }
    if (own.lifted) {
      // Struggle a few times a second. Keep some stamina for landing, unless the edge is near.
      const edge = duel.ringDistance(self) > duelRules.radius - 1
      controls.lift = own.stamina > (edge ? 0 : .35) && this.random() < 4 * dt
      return controls
    }
    if (own.attack) {
      // Follow the player with the head down, but give up when it gets away, holds ground, or nothing is caught for 3 seconds.
      const {lower, snap} = duelRules.lift
      controls.drive = 1
      controls.lift = own.attack > lower + snap && (distance > 2.6 + spacing(duel.fighters) || Math.abs(aim) > .6 || player.defending || own.attack > 3)
      return controls
    }
    if (this.guards(dt, ...duel.fighters, distance)) {
      this.goal = 0
      controls.defend = true
      return controls
    }
    // Rest when nearly out of stamina: back away, slip along the edge when cornered, and stand still once clear.
    // While the player is pushing, lean back in instead of being chased around.
    if (own.tired || own.stamina < .1) this.resting = true
    else if (own.stamina > .6) this.resting = false
    if (this.resting && !own.touch) {
      controls.dash = this.dodges(dt, duel)
      this.goal = 0
      if (duel.ringDistance(self) > duelRules.radius - 1.1) return this.goBeside(controls, foe, self)
      controls.drive = distance < 2.8 ? -1 : 0
      controls.turn = THREE.MathUtils.clamp(aim * 3, -1, 1)
      return controls
    }
    if (this.plan === 'retreat') {
      controls.drive = -1
      controls.turn = THREE.MathUtils.clamp(aim * 3, -1, 1)
      return controls
    }
    controls.dash = this.dodges(dt, duel)
    controls.drive = 1
    if (this.plan === 'circle' && !touching) {
      return this.goBeside(controls, foe, self)
    }
    // Lift when close and lined up, more eagerly while the player stores strength, and never into a defender.
    // It is most eager while fresh, because a catch costs stamina.
    if (own.stamina > .3 && distance < 2.15 + spacing(duel.fighters) && Math.abs(aim) < .3 && !own.liftWait && !player.defending && this.random() < (own.stamina > .6 ? 4 : 1) * (player.windup ? 1.6 : .9) * dt) {
      this.goal = 0
      controls.lift = true
      return controls
    }
    // Start storing strength when lined up. Wait while the player defends, but release before the hold breaks.
    const linedUp = distance < 3 && Math.abs(aim) < .35
    if (!this.goal && linedUp && !own.recovery && !own.charge && own.stamina > .4 && this.random() < .7 * dt) this.goal = this.between(.35, .9)
    if (this.goal) {
      if (own.windup >= this.goal && linedUp && !player.defending || own.windup > .94) this.goal = 0
      controls.windup = this.goal > 0
      // The lowered head warns the player.
      if (controls.windup) look.lift = -1
    }
    return controls
  }

  // Head for a point beside the player, kept inside the ring.
  goBeside(controls, foe, self) {
    const [x, z] = duelRules.center
    const beside = new THREE.Vector3(Math.cos(foe.yaw), 0, -Math.sin(foe.yaw)).multiplyScalar(this.side * 1.8).add(foe.p)
    const fromCenter = new THREE.Vector3(beside.x - x, 0, beside.z - z).clampLength(0, duelRules.radius - 1)
    controls.drive = 1
    controls.turn = 0
    controls.heading = headingTo(self.p, fromCenter.add(new THREE.Vector3(x, 0, z)))
    return controls
  }

  // Sometimes sidestep a charge that has not landed yet, toward the side with more room.
  dodges(dt, duel) {
    const [player, own] = duel.fighters
    if (!player.charge) this.judged = false
    else if (!this.judged) {
      this.judged = true
      const open = duel.contacts.length === 0 && player.walker.p.distanceTo(own.walker.p) < 3.4
      this.dodge = open && this.random() < .4 ? this.between(.08, .2) : 0
    }
    if (!this.dodge) return null
    this.dodge = Math.max(0, this.dodge - dt)
    if (this.dodge) return null
    const {p, yaw} = own.walker, [x, z] = duelRules.center
    const outward = (p.x - x) * Math.cos(yaw) - (p.z - z) * Math.sin(yaw)
    return [outward > 0 ? -1 : 1, 0]
  }

  // Decide once for each charge the player prepares whether to defend, then hold until it is spent.
  guards(dt, player, own, distance) {
    const threat = player.windup > .25 || player.charge > 0 || player.attack > 0
    if (!threat) this.noticed = false
    else if (!this.noticed && distance < 3) {
      this.noticed = true
      this.reaction = !own.holdWait && this.random() < .4 ? player.attack ? this.between(.12, .3) : this.between(.2, .5) : 0
      this.guard = this.reaction ? this.between(1, 1.8) : 0
    }
    if (this.reaction > 0) {
      this.reaction -= dt
      return false
    }
    if (this.guard <= 0) return false
    this.guard = threat ? this.guard - dt : 0
    return this.guard > 0
  }
}
if (typeof module !== 'undefined') module.exports = {Duel, duelRules, headingTo, turnBetween, spacing}
