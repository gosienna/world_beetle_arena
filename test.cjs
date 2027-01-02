global.THREE=require('./vendor/three.webgpu.min.js')
const {Walker,ground:bark}=require('./gait.js'),assert=require('node:assert')
const {necks,neckLimits,neckPoint,neckWeights,outerPart} = require('./neck.js')
const allSpecies = Object.keys(necks)
for (const species of allSpecies) {
  const walker = new Walker(0, () => 0, species)
  const standingHeight = walker.p.y
  const swayByTripod = [0, 0]
  let peakLift = 0
  let exchanges = 0
  for (let i = 0; i < 360; i++) {
    const group = walker.group
    walker.tick(1/120, 1, 0)
    peakLift = Math.max(peakLift, walker.p.y - standingHeight)
    if (group !== walker.group) {
      exchanges++
      assert(Math.abs(walker.p.y - standingHeight) < 1e-9)
    } else if (walker.bodyLift > .015) {
      swayByTripod[group] = walker.q.y
    }
  }
  assert(peakLift > .02 && exchanges > 8)
  assert(swayByTripod[0] > 0 && swayByTripod[1] < 0)
  for (let i = 0; i < 240; i++) walker.tick(1/120, 0, 0)
  assert(Math.abs(walker.p.y - standingHeight) < 1e-9)
}
for(const species of allSpecies) for(const [habitat,ground] of Object.entries({bark})){
  for(const heading of [0,Math.PI/2,-Math.PI/2,Math.PI,2*Math.PI+.1]){
    const w=new Walker(0,ground,species)
    for(let i=0;i<480;i++)w.walkToward(1/120,heading)
    assert(Math.cos(w.yaw-heading)>.9999)
    assert(-w.p.x*Math.sin(heading)-w.p.z*Math.cos(heading)>2)
    assert(Math.abs(w.p.x*Math.cos(heading)-w.p.z*Math.sin(heading))<.08)
  }
  let max=0, slips=0
  for(let seed=1;seed<=12;seed++){
    const w=new Walker(seed*.52,ground,species)
    for(let i=0;i<3600;i++){
      const prev=w.legs.map(l=>l.foot.clone())
      w.tick(1/120,i<1500?1:i<2400?-1:0,i<500||i>3000?0:Math.sign(Math.sin(i/190+seed)))
      let fixed=0
      w.legs.forEach(({hip,foot,joint,reference,ankle,tip},j)=>{
        const clearance=foot.y-ground(foot.x,foot.z)
        assert(clearance>=-1e-7)
        assert(tip.y>=ground(tip.x,tip.z)-1e-7)
        assert(Math.abs(foot.distanceTo(tip)-reference.claw.length())<1e-6)
        if(foot.equals(prev[j])&&clearance<1e-6)fixed++
        max=Math.max(max,hip.distanceTo(foot))
        assert(Math.abs(foot.distanceTo(ankle)-reference.toe.length())<1e-6)
        if(Math.abs(joint.distanceTo(ankle)-reference.lowerLength)>1e-6||Math.abs(joint.distanceTo(hip)-reference.upperLength)>1e-6)slips++
      })
      assert(fixed>=3)
    }
    assert(!w.walking)
  }
  console.log({species,habitat,max,slips});assert.equal(slips,0)
}

// Hold and swing the head at its limits while walking.
for (const species of allSpecies) {
  const degrees = angle => angle * 180 / Math.PI
  const still = new Walker(0, () => 0, species)
  const rest = still.legs.map(l => l.hip.clone())
  still.look = {lift:1, turn:1}
  for (let i = 0; i < 360; i++) still.tick(1/120, 0, 0)
  assert(Math.abs(degrees(still.neckAngles.headPitch) - neckLimits.headPitch.up) < .01)
  assert(Math.abs(degrees(still.neckAngles.headYaw) - neckLimits.headYaw.left) < .01)
  assert(Math.abs(degrees(still.neckAngles.thoraxPitch) - neckLimits.thoraxPitch.up) < .01)
  // Only the front hips ride on the prothorax.
  still.legs.forEach((l, i) => assert((l.hip.distanceTo(rest[i]) > .01) === (l.row === -1)))
  still.look = {lift:-1, turn:0}
  for (let i = 0; i < 360; i++) still.tick(1/120, 0, 0)
  for (const probe of necks[species].probes) {
    const point = neckPoint(necks[species], still.neckAngles, new THREE.Vector3(...probe), true)
    assert(point.applyQuaternion(still.q).add(still.p).y > 0)
  }
  console.log({species, lowered: degrees(still.neckAngles.headPitch + still.neckAngles.thoraxPitch).toFixed(1)})
  for (const [jaw, limit] of [[1, neckLimits.jaw.open], [-1, -neckLimits.jaw.close]]) {
    still.look = {lift:0, turn:0, jaw}
    for (let i = 0; i < 360; i++) still.tick(1/120, 0, 0)
    assert(Math.abs(degrees(still.neckAngles.jaw) - limit) < .01)
  }
  still.look = {lift:0, turn:0}
  for (let i = 0; i < 360; i++) still.tick(1/120, 0, 0)
  assert(Math.abs(still.neckAngles.headPitch) < 1e-6)

  for (const [habitat, ground] of Object.entries({bark})) {
    let slips = 0
    for (let seed = 1; seed <= 12; seed++) {
      const w = new Walker(seed * .52, ground, species)
      for (let i = 0; i < 3600; i++) {
        w.look = {lift: Math.sign(Math.sin(i / 150 + seed)), turn: Math.sign(Math.sin(i / 90))}
        w.tick(1/120, i < 1500 ? 1 : i < 2400 ? -1 : 0, i < 500 || i > 3000 ? 0 : Math.sign(Math.sin(i / 190 + seed)))
        for (const {hip, foot, joint, ankle, reference} of w.legs) {
          assert(foot.y >= ground(foot.x, foot.z) - 1e-7)
          assert(Math.abs(foot.distanceTo(ankle) - reference.toe.length()) < 1e-6)
          if (Math.abs(joint.distanceTo(ankle) - reference.lowerLength) > 1e-6 || Math.abs(joint.distanceTo(hip) - reference.upperLength) > 1e-6) slips++
        }
      }
    }
    console.log({species, habitat, headMoving: true, slips})
    assert.equal(slips, 0)
  }
}
// Of the stag beetle only the jaws leave the head, and the mouthparts between them stay on it.
assert.equal(neckWeights(necks.stag, .3, .2, -1.2)[3], 1)
assert.equal(neckWeights(necks.stag, .24, 0, -1.48)[3], 1)
assert.deepEqual(neckWeights(necks.stag, .02, .1, -.7), [0, 0, 1, 0])
assert.equal(neckWeights(necks.unicorn, .05, .3, -.95)[3], 0)
// The golden beetle's antennae move on their own. Its eyes, mouthparts and the front of its head stay on the head.
assert.equal(neckWeights(necks.golden, .3, .03, -.85)[3], 1)
for (const point of [[.22, 0, -.6], [.14, -.12, -.78], [0, -.09, -.745]]) assert.deepEqual(neckWeights(necks.golden, ...point), [0, 0, 1, 0])
// The antennae of the other species do too, and are told apart from the jaws beside them.
for (const [species, antenna, ...onHead] of [
  ['unicorn', [.22, -.12, -.6], [.14, -.03, -.6], [.05, .3, -.95]],
  ['christmas', [.36, -.02, -.97], [.2, .05, -.77], [0, -.05, -.92]],
  ['hercules', [.2, -.12, -.56], [0, -.04, -.8], [.02, -.1, -.47]],
  ['cyclommatus', [.45, .12, -.66], [.2, .04, -.5], [0, -.03, -.62]],
  ['antler', [.38, -.12, -.72], [.25, -.15, -.95], [.35, -.1, -1], [0, -.1, -.66]],
  ['chilean', [.42, .05, -.86], [.16, .16, -.38], [.1, -.05, -.56]],
  ['weevil', [.14, .05, -.84], [0, .03, -.79], [0, -.07, -1.1]],
  ['goliath', [.28, -.12, -.72], [.13, -.15, -.76], [.14, -.17, -1.05]],
  ['titan', [.6, 0, -.69], [.08, 0, -.62], [0, -.05, -.74]],
  ['chafer', [.2, .07, -1.02], [0, .05, -.92], [0, -.24, -.81]],
  ['atlas', [.24, -.13, -.72], [0, 0, -.8], [0, .6, -1.25]],
  ['heliocopris', [.3, -.31, -.75], [0, -.19, -1], [.31, .18, -.91]],
  ['neptune', [.23, -.18, -.45], [0, -.08, -.8], [0, .2, -1.38], [0, -.2, -.48]]
]) {
  assert.deepEqual(outerPart(necks[species], ...antenna), {share: 1, part: 'feeler'})
  assert.equal(neckWeights(necks[species], ...antenna)[3], 1)
  for (const point of onHead) assert.deepEqual(neckWeights(necks[species], ...point), [0, 0, 1, 0])
}
assert.deepEqual(outerPart(necks.cyclommatus, .24, .15, -.87), {share: 1, part: 'jaw'})
assert.deepEqual(outerPart(necks.chilean, .2, .32, -.86), {share: 1, part: 'jaw'})
assert.deepEqual(outerPart(necks.titan, .08, -.14, -.86), {share: 1, part: 'jaw'})
// The front of the Goliath beetle's pronotum hangs over its head.
assert.deepEqual(neckWeights(necks.goliath, 0, .2, -.7), [0, 1, 0, 0])
// The horn of the pronotum hangs over the head without following it.
assert.deepEqual(neckWeights(necks.hercules, 0, .8, -1.2), [0, 1, 0, 0])
assert.deepEqual(neckWeights(necks.neptune, 0, .6, -1.2), [0, 1, 0, 0])
assert.deepEqual(neckWeights(necks.neptune, .15, .18, -.62), [0, 1, 0, 0])
// So do the Atlas beetle's pair of horns, the three of the Heliocopris beetle, and the front corners of the chafer's pronotum beside its head.
assert.deepEqual(neckWeights(necks.atlas, .35, .46, -1.2), [0, 1, 0, 0])
assert.deepEqual(neckWeights(necks.heliocopris, .46, .03, -.6), [0, 1, 0, 0])
assert.deepEqual(neckWeights(necks.heliocopris, 0, .6, -.53), [0, 1, 0, 0])
assert.deepEqual(neckWeights(necks.chafer, .25, .03, -.84), [0, 1, 0, 0])
