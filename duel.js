// Rules for a fight between two walkers: pushing, charging, the ring and the computer opponent.
// Nothing here draws, so test-duel.cjs can run whole fights without a browser.
const duelRig = typeof module === 'undefined'
  ? {Walker, solveLeg, createCapsules, placeCapsules, findContacts}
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
  // Speed of a sidestep, which keeps the beetle facing the same way.
  sidestep: .75,
  // Walking and dashing cannot push the other beetle. This is how much more easily the one that walks, dashes or turns into the other gives way, for each unit of its speed.
  yield: 2000,
  // Against a charge, grip decides who moves. Grip while standing, while storing strength, extra grip while walking into the opponent, extra at no and at full charge strength,
  // and grip while defending. A full charge barely moves a defender.
  grip: {stand: 1, store: .8, push: 1, charge: [1, 9], defend: 2000},
  // Resistance to being twisted, relative to being shoved.
  inertia: 1,
  // Fastest correction per second, so a deep overlap opens smoothly. Without a charge it is lower,
  // so a horn that catches does not throw anyone.
  maxPush: 7,
  maxEase: 3,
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
      return {species, walker, capsules, leap: null, hop: 0,
        windup: 0, charge: 0, strength: 0, strafe: 0, spent: false, broken: 0, sway: 0, swungFrom: 0, tilt: 0, recovery: 0, drive: 0, defending: false,
        held: 0, holdWait: 0, holdSpent: false, dash: 0, dashWait: 0, dashDirection: new THREE.Vector3(), ownVelocity: new THREE.Vector3()}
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
  // whether the windup and defend buttons are down, and on the step a dash starts its [right, forward] direction.
  // With `aim` the beetle keeps turning toward the heading, even while it stands or backs up, and `turn` is ignored. `strafe` sidesteps, from -1 for left to 1 for right.
  // The computer plays the second fighter unless a second player's controls are given.
  step(dt, playerControls, rivalControls) {
    if (this.winner !== null) {
      this.pause -= dt
      if (this.pause <= 0) this.startRound()
    }
    const rest = {drive: 0, turn: 0, look: {lift: 0, turn: 0, jaw: 0}}
    const controls = this.winner !== null ? [rest, rest] : [playerControls, rivalControls || this.opponent.think(dt, this)]
    this.fighters.forEach((fighter, i) => this.move(fighter, controls[i], dt))
    this.push(dt)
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

  move(fighter, {drive, turn, heading, aim, strafe = 0, look, windup, defend, dash}, dt) {
    const {walker} = fighter
    if (aim) {
      const error = turnBetween(walker.yaw, heading), rate = duelRig.Walker.turnRate
      // Ignore tiny errors, so a standing beetle does not shuffle its feet.
      turn = Math.abs(error) < .03 ? 0 : THREE.MathUtils.clamp((6 * error - .55 * walker.spin) / rate, -1, 1)
    }
    fighter.recovery = Math.max(0, fighter.recovery - dt)
    fighter.holdWait = Math.max(0, fighter.holdWait - dt)
    fighter.dashWait = Math.max(0, fighter.dashWait - dt)
    if (!defend) fighter.holdSpent = false
    const wasDefending = fighter.defending
    // A leap cannot be steered or interrupted.
    const busy = Boolean(fighter.leap)
    if (busy) {
      windup = dash = false
      drive = turn = strafe = 0
    }
    fighter.defending = Boolean(defend) && !busy && !fighter.holdSpent && !fighter.holdWait && fighter.held < duelRules.hold.time
    if (fighter.defending) fighter.held += dt
    else if (wasDefending) {
      // Letting go and running out of time both start the wait. The button must also be released before holding again.
      fighter.holdWait = fighter.held * duelRules.hold.wait
      fighter.held = 0
      fighter.holdSpent = Boolean(defend)
    }
    if (dash && !fighter.defending && !fighter.charge && !fighter.dashWait) {
      const {time, wait} = duelRules.dash
      const [right, ahead] = dash[0] || dash[1] ? dash : [0, 1]
      fighter.dash = time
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
    walker.tuck = fighter.defending ? duelRules.defendTuck : 1
    // Feet stay where they are planted while the body rocks back, and gather under it when it holds ground.
    walker.sway = fighter.defending ? 0 : Math.min(0, fighter.sway)
    if (fighter.windup) drive *= duelRules.windupPace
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

  // Speed of a beetle's own walking, sidestepping or dashing in a direction.
  approach({walker, ownVelocity}, direction) {
    return Math.max(0, forward(walker).dot(direction) * walker.speed + ownVelocity.dot(direction))
  }

  // How easily contacts slide and turn each beetle, and how fast they may slide it. Only a charge can push the other. Otherwise each gives way by
  // as much as it moved itself: walking or dashing in only stops the one that does, and turning into the other only stops the turn.
  mobility(apart) {
    const toward = [apart.clone().negate(), apart]
    // Just after a dash a little overlap can be left. It is still up to the beetle that dashed to back out.
    const settling = f => f.dashWait > duelRules.dash.wait - .2 ? .05 : 0
    const speeds = this.fighters.map((f, i) => Math.max(settling(f), this.approach(f, toward[i])))
    const shoved = this.fighters.some(f => f.charge > 0)
    return this.fighters.map((f, i) => {
      if (shoved) {
        const ease = 1 / this.gripAgainst(f, toward[i])
        return {slide: ease, turn: ease / duelRules.inertia, fastest: duelRules.maxPush}
      }
      const ease = 1 / (f.defending ? duelRules.grip.defend : 1)
      return {slide: ease * (1 + duelRules.yield * speeds[i]), turn: ease * (1 + duelRules.yield * Math.abs(f.walker.spin)) / duelRules.inertia,
        // A dash is faster than that, so it has to be stopped faster too.
        fastest: duelRules.maxEase + (f.dash > 0 ? speeds[i] : 0)}
    })
  }

  // A beetle that drives into the contact holds its ground better than one that stands or is hit from the side.
  gripAgainst(fighter, direction) {
    const {stand, store, push, charge, defend} = duelRules.grip
    if (fighter.defending) return defend
    if (fighter.windup) return store
    const effort = Math.max(0, forward(fighter.walker).dot(direction)) * Math.max(0, fighter.drive)
    return stand + effort * (fighter.charge > 0 ? THREE.MathUtils.lerp(...charge, fighter.strength) : push)
  }

  // Separate overlapping capsules by sliding and turning both bodies along the ground.
  push(dt) {
    const [first, second] = this.fighters
    this.contacts = []
    const apart = first.walker.p.clone().sub(second.walker.p).setY(0).normalize()
    for (const f of this.fighters) duelRig.placeCapsules(f.capsules, f.walker)
    if (first.walker.p.distanceTo(second.walker.p) < 3.6) this.contacts = duelRig.findContacts(first.capsules, second.capsules, apart)

    const moves = this.fighters.map(() => ({shift: new THREE.Vector3(), twist: 0}))
    // The same mobility for every contact of a beetle. If it varied, two contacts facing opposite ways could drive the pair along.
    const mobility = this.mobility(apart)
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
      const yields = mobility.map(({slide, turn}, i) => slide + levers[i] ** 2 * turn)
      const impulse = (needed - opened) / (yields[0] + yields[1])
      moves.forEach((move, i) => {
        const sign = i === 0 ? 1 : -1
        move.shift.addScaledVector(direction, sign * impulse * mobility[i].slide)
        move.twist += sign * impulse * levers[i] * mobility[i].turn
      })
    }
    this.fighters.forEach((fighter, i) => {
      const {walker} = fighter, {shift, twist} = moves[i]
      shift.clampLength(0, mobility[i].fastest * dt)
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
    if (this.guards(dt, ...duel.fighters, distance)) {
      this.goal = 0
      controls.defend = true
      return controls
    }
    // Right at the edge, step back inside without turning.
    if (duel.ringDistance(self) > duelRules.radius - .25 && !own.charge) {
      this.goal = 0
      const [x, z] = duelRules.center
      const inward = new THREE.Vector3(x - self.p.x, 0, z - self.p.z).normalize()
      controls.drive = inward.dot(forward(self))
      controls.strafe = inward.x * Math.cos(self.yaw) - inward.z * Math.sin(self.yaw)
      controls.heading = self.yaw
      // Giving up stored strength here keeps it from leaping out.
      if (own.windup) controls.dash = [controls.strafe, controls.drive]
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
    // With its horn or jaws caught on the player's side it cannot turn, so it backs off first.
    if (touching && Math.abs(aim) > .6 && !own.windup && !own.charge && duel.ringDistance(self) < duelRules.radius - .6) {
      controls.drive = -1
      controls.turn = THREE.MathUtils.clamp(aim * 3, -1, 1)
      return controls
    }
    // Start storing strength when lined up. Wait while the player defends, but release before the hold breaks.
    const linedUp = distance < 3 && Math.abs(aim) < .35
    if (!this.goal && linedUp && !own.recovery && !own.charge && !this.overshoots(duel, self, .2) && this.random() < .7 * dt) this.goal = this.between(.35, .9)
    if (this.goal) {
      if (own.windup >= this.goal && linedUp && !player.defending || own.windup > .94 || this.overshoots(duel, self, own.windup)) this.goal = 0
      controls.windup = this.goal > 0
      // The lowered head warns the player.
      if (controls.windup) look.lift = -1
    }
    return controls
  }

  // Whether a charge with this strength would carry it over the edge if it slipped past the player.
  overshoots(duel, self, strength) {
    const {distance} = duelRules.leap, {back, ahead} = duelRules.swing
    const reach = THREE.MathUtils.lerp(...distance, strength) + (back + ahead) * strength
    return duel.ringDistance({p: self.p.clone().addScaledVector(forward(self), reach)}) > duelRules.radius - .25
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
    const threat = player.windup > .25 || player.charge > 0
    if (!threat) this.noticed = false
    else if (!this.noticed && distance < 3) {
      this.noticed = true
      this.reaction = !own.holdWait && this.random() < .4 ? this.between(.2, .5) : 0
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
if (typeof module !== 'undefined') module.exports = {Duel, duelRules, headingTo, turnBetween}
