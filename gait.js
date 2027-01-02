const V = THREE.Vector3, up = new V(0,1,0)
const {ground} = typeof module === 'undefined' ? Bark : require('./bark.js')
const neckRig = typeof module === 'undefined' ? {necks,neckSpeed,neckAngles,neckPoint} : require('./neck.js')
// Mirrored pose from stag-beetle-rigged.blend
const stagMarkers = {
  Front: {
    Base: [-0.23, 0.062, -0.157],
    Knee: [-0.4733535, 0.1842174, 0.0314813],
    Ankle: [-0.5760754, 0.4829412, -0.1178086],
    Rest: [-0.6017655, 0.7764439, -0.1167179],
    Claw: [-0.6188024, 0.8592465, -0.1202017]
  },
  Middle: {
    Base: [-0.23, -0.076, -0.105],
    Knee: [-0.4384408, -0.0988463, 0.0344694],
    Ankle: [-0.7421825, -0.0687053, -0.1298965],
    Rest: [-1.0760424, -0.1509075, -0.1472521],
    Claw: [-1.1520426, -0.1509075, -0.1462522]
  },
  Rear: {
    Base: [-0.2800144, -0.32565, -0.1190086],
    Knee: [-0.4046749, -0.541738, 0.0148105],
    Ankle: [-0.424765, -0.8061039, -0.1329256],
    Rest: [-0.4218828, -1.1644073, -0.1214364],
    Claw: [-0.415596, -1.2103181, -0.1234808]
  },
}

// Mirrored pose from unicorn-beetle-rotated.blend
const unicornMarkers = {
  Front: {
    Base: [-0.1222204, 0.304613, -0.1565925],
    Knee: [-0.5847863, 0.5690553, -0.134398],
    Ankle: [-0.5430978, 0.7783158, -0.2103092],
    Rest: [-0.5687879, 1.0718185, -0.2092185],
    Claw: [-0.5858248, 1.1546211, -0.2127023]
  },
  Middle: {
    Base: [-0.1110357, -0.009059, -0.1598386],
    Knee: [-0.5500447, 0.0, 0.1377734],
    Ankle: [-0.6979612, -0.0576187, -0.2013976],
    Rest: [-1.0036114, 0.0258893, -0.2072813],
    Claw: [-1.0796115, 0.0258893, -0.2062813]
  },
  Rear: {
    Base: [-0.136403, -0.321108, -0.1607271],
    Knee: [-0.6491696, -0.4193722, -0.0344603],
    Ankle: [-0.607722, -0.7183414, -0.2079544],
    Rest: [-0.6748292, -1.0846386, -0.2050983],
    Claw: [-0.6685424, -1.1305494, -0.2071427]
  },
}

// How each species stands. `wide` uses the legs of the unicorn beetle instead of the stag beetle's.
// `long` lists for a pair of legs how many times longer they are and how much higher their knees point. Their feet stay where they are, so the legs arch,
// unless two more numbers place the feet that much farther outward and forward.
// `shift` moves a pair of legs outward, up and back to where they meet the shell. Up moves only the hip and knee, as the feet stay on the ground.
const stances = {
  stag: {wide: false},
  unicorn: {wide: true},
  golden: {wide: true},
  christmas: {wide: true, shift: {Front: [.05,.08,-.2], Middle: [.07,.07,-.25], Rear: [.07,.05,-.12]}},
  hercules: {wide: true, shift: {Front: [0,.08,.09], Middle: [.05,.01,.09], Rear: [.05,.02,.08]}},
  cyclommatus: {wide: false, shift: {Front: [-.1,.04,-.14], Middle: [-.1,.01,-.16], Rear: [-.12,-.01,.02]}},
  antler: {wide: true, shift: {Front: [.08,.04,.05], Middle: [.08,.04,-.03], Rear: [.16,.06,.05]}},
  chilean: {wide: true, shift: {Front: [.05,.08,.14], Middle: [.05,.08,.02], Rear: [.03,.08,-.07]}},
  weevil: {wide: true, shift: {Front: [.08,.03,.08], Middle: [.05,.01,-.03], Rear: [.05,0,-.04]}, long: {Front: [1.45, .45]}},
  goliath: {wide: true, shift: {Front: [.08,.1,-.02], Middle: [.05,.06,-.02], Rear: [.04,.08,.04]}},
  titan: {wide: true, shift: {Front: [.05,0,.06], Middle: [.06,.01,-.13], Rear: [.03,0,-.09]}},
  chafer: {wide: true, shift: {Front: [.1,-.03,-.2], Middle: [.1,.03,-.2], Rear: [.1,.02,-.1]}, long: {Front: [1.6, .25, .3, .35]}},
  atlas: {wide: true, shift: {Front: [.05,.05,0], Middle: [.05,.03,-.1], Rear: [.04,.03,0]}},
  heliocopris: {wide: true, shift: {Front: [.1,.03,0], Middle: [.1,.03,-.12], Rear: [.1,.03,-.08]}},
  neptune: {wide: true, shift: {Front: [.02,.03,.13], Middle: [.04,.01,.08], Rear: [.04,.01,.08]}}
}

// Markers are in Blender space. Mirror X, then convert Z-up to Y-up.
function legReference(side, row, {wide, shift, long}) {
 const name = ['Front','Middle','Rear'][row+1]
 const markers = (wide ? unicornMarkers : stagMarkers)[name]
 const [outward, raised, back] = shift?.[name] || [0,0,0]
 const point = ([x,y,z], lift=0) => new V(side*(outward-x),z+lift,back-y)
 const base = point(markers.Base, raised)
 const bend = point(markers.Knee, raised)
 const ankle = point(markers.Ankle)
 const rest = point(markers.Rest)
 const claw = point(markers.Claw).sub(rest)
 const [length, arch, outside = 0, ahead = 0] = long?.[name] || [1, 0]
 for (const p of [ankle, rest]) p.add(new V(side*outside, 0, -ahead))
 bend.y += arch
 const toe = ankle.clone().sub(rest)
 return {
  hip: base, rest, toe, claw,
  axis: ankle.clone().sub(base).normalize(),
  pole: bend.clone().sub(base),
  upperLength: length * base.distanceTo(bend),
  lowerLength: length * ankle.distanceTo(bend)
 }
}

// Preserve the measured ankle-to-foot length while allowing the heel to rise on uneven terrain.
function ankleAt(foot, reference, yaw, ground) {
 const offset = reference.toe.clone().applyAxisAngle(up, yaw)
 const length = offset.length()
 // Check along the long tarsus so a ridge cannot hide its middle.
 let rise = offset.y
 for (const fraction of [.25, .5, .75, 1]) {
  const floor = ground(foot.x + offset.x*fraction, foot.z + offset.z*fraction)
  rise = Math.max(rise, (floor - foot.y + .006) / fraction)
 }
 rise = Math.min(length*.88, rise)
 offset.y = 0
 offset.setLength(Math.sqrt(length*length-rise*rise))
 offset.y = rise
 return offset.add(foot)
}

function solveLeg(leg, orientation, origin, ground) {
 const ref = leg.reference
 leg.hip = leg.mount.clone().applyQuaternion(orientation).add(origin)
 leg.ankle = ankleAt(leg.foot, ref, leg.heading, ground)
 // When the knee would overextend or fold too far, pivot the ankle around the planted foot.
 const gap = leg.ankle.distanceTo(leg.hip)
 const longest = ref.upperLength + ref.lowerLength - .001
 const shortest = Math.abs(ref.upperLength - ref.lowerLength) + .001
 if (gap > longest || gap < shortest) {
  const reach = gap > longest ? longest : shortest
  const towardHip = leg.hip.clone().sub(leg.foot)
  const span = towardHip.length()
  const length = ref.toe.length()
  towardHip.normalize()
  const along = Math.min(length, (span**2 + length**2 - reach**2) / (2*span))
  const radial = leg.ankle.clone().sub(leg.foot)
  radial.addScaledVector(towardHip, -radial.dot(towardHip))
  radial.setLength(Math.sqrt(Math.max(0,length**2 - along**2)))
  leg.ankle.copy(leg.foot).addScaledVector(towardHip,along).add(radial)
 }
 const axis = leg.ankle.clone().sub(leg.hip)
 const distance = axis.length()
 axis.normalize()
 const rotation = new THREE.Quaternion().setFromUnitVectors(
  ref.axis.clone().applyQuaternion(orientation), axis
 ).multiply(orientation)
 const pole = ref.pole.clone().applyQuaternion(rotation)
 pole.addScaledVector(axis, -pole.dot(axis)).normalize()
 const along = (distance**2 + ref.upperLength**2 - ref.lowerLength**2) / (2*distance)
 const offset = Math.sqrt(Math.max(0, ref.upperLength**2 - along**2))
 leg.joint = leg.hip.clone().addScaledVector(axis, along).addScaledVector(pole, offset)

 const tip = ref.claw.clone().applyAxisAngle(up,leg.heading)
 // Find the pitch at which the measured claw span meets the local surface.
 const length = tip.length()
 const floor = ground(leg.foot.x,leg.foot.z)
 tip.y = 0
 tip.normalize()
 let low = -Math.PI/2, high = Math.PI/2
 for (let i=0; i<11; i++) {
  const angle = (low+high)/2
  const run = length*Math.cos(angle)
  const rise = ground(leg.foot.x+tip.x*run,leg.foot.z+tip.z*run)-floor
  if (length*Math.sin(angle) < rise) low = angle
  else high = angle
 }
 tip.multiplyScalar(length*Math.cos(high))
 tip.y = length*Math.sin(high)
 leg.tip = tip.add(leg.foot)
}
class Walker{
 constructor(yaw=0, surface=ground, species="stag", position=new V()){
  this.ground=surface
  const stance = stances[species]
  this.wide = stance.wide
  // The restored abdomen extends .245 units below the body origin.
  this.height = this.wide ? .265 : .26
  // Strides are 30% longer at half the original step rate, so top speed is .65 of the original.
  this.topSpeed = 1.38 * .65
  this.p=position.clone();this.yaw=yaw;this.speed=this.spin=0
  this.bodyLift = 0
  // Extra body height over the usual stance.
  this.stance = 0
  // How far the feet stand from the hips, as a share of the usual stance.
  this.tuck = 1
  // How far the body has moved forward over its feet. The feet stay around the point it left.
  this.sway = 0
  // Turning speed, as a share of the usual one.
  this.agility = 1
  // Keeps the feet where they are. A step that has already begun still lands.
  this.planted = false
  // World velocity added by outside pushes. The feet plan for it, and whoever pushes moves the body.
  this.drift = new V()
  this.q=new THREE.Quaternion();this.pose(1)
  this.group=0;this.phase=0;this.walking=false
  // Requested and current head movement, each from -1 to 1.
  this.look={lift:0,turn:0,jaw:0};this.lift=this.turn=this.jaw=0
  // How many times faster than usual the head and jaws move.
  this.neckPace=1
  this.neck=neckRig.necks[species];this.neckAngles=neckRig.neckAngles(0,0)
  this.legs=[]
  for(const side of [-1,1])for(const row of [-1,0,1]){
   const leg={side,row,group:(row===0)^(side===1)}
   leg.reference = legReference(side,row,stance)
   leg.heading = yaw
   leg.mount = leg.reference.hip.clone()
   leg.foot=this.goal(leg,0);this.legs.push(leg)
  }
  this.solve()
 }
 pose(t){
  const {x,z}=this.p,c=Math.cos(this.yaw),s=Math.sin(this.yaw)
  const h=(a,b)=>this.ground(x+a*c+b*s,z-a*s+b*c)
  const r=new V(1,(h(.5,0)-h(-.5,0)),0)
  const back=new V(0,(h(0,.6)-h(0,-.6))/1.2,1)
  const normal=back.clone().cross(r).normalize()
  normal.applyAxisAngle(up,this.yaw)
  this.normal??=normal.clone()
  this.normal.lerp(normal,t).normalize()
  r.set(c,0,-s);back.crossVectors(r,this.normal).normalize()
  r.crossVectors(this.normal,back)
  this.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r,this.normal,back))
  // Bridge narrow cracks so the abdomen clears the neighboring ridges.
  const support = Math.max(h(0,0),h(.23,0),h(-.23,0),h(0,.48),h(0,-.48))
  this.p.y += (support + this.height + this.stance - this.p.y) * t
 }
 goal(l,lead){
  const a=this.yaw+lead*this.spin
  const v = l.reference.rest.clone().setY(0)
  if(this.tuck !== 1){
   const hip = l.reference.hip.clone().setY(0)
   v.sub(hip).multiplyScalar(this.tuck).add(hip)
  }
  v.z += this.sway
  v.applyAxisAngle(up,a)
  v.add(this.p).addScaledVector(new V(-Math.sin(a),0,-Math.cos(a)),lead*this.speed).addScaledVector(this.drift,lead)
  v.x=Math.max(-15.9,Math.min(15.9,v.x));v.z=Math.max(-15.9,Math.min(15.9,v.z))
  v.y=this.ground(v.x,v.z)
  // Reserve reach for the body to move over the planted tripod.
  const hip = l.mount.clone().applyQuaternion(this.q).add(this.p)
  const moving = Math.abs(this.speed) + Math.abs(this.spin) > .01
  const reserve = this.wide ? (moving ? .15 : .001) : (moving ? .25 : .09)
  const reach = l.reference.upperLength + l.reference.lowerLength - reserve
  // The long stance also needs reach for where the hip will be when this foot lifts again.
  const later = hip.clone().addScaledVector(new V(-Math.sin(this.yaw),0,-Math.cos(this.yaw)),2*lead*this.speed).addScaledVector(this.drift,2*lead)
  const tooFar = () => {
   const ankle = ankleAt(v,l.reference,a,this.ground)
   return ankle.distanceTo(hip)>reach || lead>0 && ankle.distanceTo(later)>reach+reserve-.03
  }
  for (let i=0; i<10 && tooFar(); i++) {
   v.lerp(hip,.055)
   v.y=this.ground(v.x,v.z)
  }
  return v
 }
 solve(){
  for (const leg of this.legs) solveLeg(leg,this.q,this.p,this.ground)
 }
 // Ease the head and prothorax toward the requested pose and carry the front hips along.
 moveNeck(dt){
  const ease=1-Math.exp(-neckRig.neckSpeed*this.neckPace*dt)
  this.turn+=(this.look.turn-this.turn)*ease
  this.jaw+=((this.look.jaw||0)-this.jaw)*ease
  let target=this.look.lift
  if(target<0){
   // Stop lowering where the mouthparts or jaws would meet the ground, or a front leg would run out of reach.
   const clear=amount=>{
    const angles=neckRig.neckAngles(amount,this.turn)
    const reaches=this.legs.every(l=>{
     if(l.row!==-1)return true
     const r=l.reference
     const hip=neckRig.neckPoint(this.neck,angles,r.hip,false).applyQuaternion(this.q).add(this.p)
     return hip.distanceTo(l.foot)<r.upperLength+r.lowerLength+r.toe.length()-.004
    })
    return reaches&&this.neck.probes.every(probe=>{
     const p=neckRig.neckPoint(this.neck,angles,new V(...probe),true).applyQuaternion(this.q).add(this.p)
     return p.y>this.ground(p.x,p.z)+.012
    })
   }
   if(!clear(target)){
    let low=0,high=target
    for(let i=0;i<8;i++){
     const middle=(low+high)/2
     if(clear(middle))low=middle
     else high=middle
    }
    target=low
   }
  }
  this.lift+=(target-this.lift)*ease
  this.neckAngles=neckRig.neckAngles(this.lift,this.turn,this.jaw)
  for(const l of this.legs)if(l.row===-1)l.mount=neckRig.neckPoint(this.neck,this.neckAngles,l.reference.hip,false)
 }
 static get turnRate(){ return 1.75 }
 walkToward(dt,heading,turn=0,pace=1){
  // Take the shorter arc and pivot before advancing on sharp turns.
  const delta=heading-this.yaw
  const error=Math.atan2(Math.sin(delta),Math.cos(delta))
  const steer=turn+(6*error-.55*(this.spin/this.agility-turn*Walker.turnRate))/Walker.turnRate
  const drive=pace*THREE.MathUtils.smoothstep(Math.cos(error),.87,1)
  this.tick(dt,drive,THREE.MathUtils.clamp(steer,-1,1))
 }
 tick(dt,drive,turn){
  this.p.y -= this.bodyLift
  this.speed+=(drive*this.topSpeed-this.speed)*(1-Math.exp(-12*dt))
  this.spin+=(turn*Walker.turnRate*this.agility-this.spin)*(1-Math.exp(-14*dt))
  this.yaw+=this.spin*dt
  this.p.x=THREE.MathUtils.clamp(this.p.x-Math.sin(this.yaw)*this.speed*dt,-14.5,14.5)
  this.p.z=THREE.MathUtils.clamp(this.p.z-Math.cos(this.yaw)*this.speed*dt,-14.5,14.5)
  this.pose(1-Math.exp(-20*dt))
  this.moveNeck(dt)
  if(!this.walking&&!this.planted){
   const error=g=>Math.max(...this.legs.filter(l=>l.group===g).map(l=>l.foot.distanceTo(this.goal(l,0))))
   if(error(this.group)<.075&&error(1-this.group)>.12)this.group=1-this.group
   if(error(this.group)>.075){
    this.walking=true;this.phase=0
    // Shorten the swing on tight turns to stay within leg reach.
    const turnFraction = Math.abs(this.spin) / Walker.turnRate
    const swingDuration = this.wide ? .288 - .034 * turnFraction : .284 - .076 * turnFraction
    // Quicken the first step while accelerating, or the planted feet trail too far.
    const pushed = this.drift.lengthSq() > 0
    const travel = pushed ? this.drift.clone().add(new V(-Math.sin(this.yaw)*this.speed,0,-Math.cos(this.yaw)*this.speed)).length() : Math.abs(this.speed)
    const current = travel / this.topSpeed
    const pace = current + 3 * Math.max(0, Math.abs(drive) - current)
    this.duration = swingDuration / (1 + .759 * pace + .62 * Math.abs(this.spin))
    for(const l of this.legs)if(l.group===this.group){
     const lead = this.duration*(this.wide ? 1.43 : 1.6)
     l.from = l.foot.clone()
     l.to = this.goal(l,lead)
     l.startHeading = l.heading
     l.endHeading = this.yaw + lead*this.spin
    }
   }
  }
  this.bodyLift = 0
  if(this.walking){
   const t=this.phase=Math.min(1,this.phase+dt/this.duration),u=t*t*(3-2*t)
   // The body settles at the tripod exchange and rises over the supporting legs.
   const rise = Math.sin(Math.PI * t) ** 2
   const movement = THREE.MathUtils.clamp(Math.abs(this.speed) / this.topSpeed + .25 * Math.abs(this.spin) / Walker.turnRate, 0, 1)
   this.bodyLift = .026 * movement * rise
   this.p.y += this.bodyLift
   const sway = (this.group === 0 ? 1 : -1) * .0286 * movement * rise
   this.q.multiply(new THREE.Quaternion().setFromAxisAngle(up, sway))
   for(const l of this.legs)if(l.group===this.group){
    // Turn claws only during the swing so planted feet stay anchored.
    l.heading = THREE.MathUtils.lerp(l.startHeading,l.endHeading,u)
    const bow = l.side * (this.wide ? .16224 : .2028) * 4*u*(1-u)
    const place = share => {
     l.foot.lerpVectors(l.from,l.to,u)
     l.foot.x += share * bow * Math.cos(l.heading)
     l.foot.z -= share * bow * Math.sin(l.heading)
     l.foot.y=Math.max(this.ground(l.foot.x,l.foot.z),l.foot.y)+.135*16*t*t*(1-t)**2
    }
    place(1)
    // Where the full outward bow is beyond reach, use as much of it as the leg allows.
    const ref = l.reference
    const hip = l.mount.clone().applyQuaternion(this.q).add(this.p)
    const stretched = () => ankleAt(l.foot,ref,l.heading,this.ground).distanceTo(hip) > ref.upperLength + ref.lowerLength - .001
    if (stretched()) {
     let low = 0, high = 1
     for (let i=0; i<10; i++) {
      const share = (low+high)/2
      place(share)
      if (stretched()) high = share
      else low = share
     }
     place(low)
    }
   }
   if(t===1){this.walking=false;this.group=1-this.group}
  }
  this.solve()
 }
}
if(typeof module!=='undefined')module.exports={Walker,solveLeg,ground,stagMarkers}
