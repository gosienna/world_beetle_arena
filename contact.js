// Contact between two beetles. Capsules ride on the same joints as the shell, so horns and jaws keep their reach
// when the head moves. The legs are left out.
const contactRig = typeof module === 'undefined' ? {neckPoint} : require('./neck.js')

// Each capsule lists [carrier, start, end, radius] in shell coordinates: right, height, backward.
// Capsules off the midline are listed for the right side and mirrored.
const contactShapes = {
  unicorn: [
    ['body', [.2,.08,.1], [.19,.08,.56], .28],
    ['body', [.09,.03,.56], [.05,-.03,.84], .2],
    ['thorax', [.17,.09,-.2], [.13,.09,-.38], .28],
    ['thorax', [0,.38,-.46], [0,.5,-.64], .06],
    ['thorax', [.03,.5,-.62], [.09,.5,-.71], .04],
    ['head', [.1,-.05,-.58], [.08,-.08,-.7], .13],
    ['head', [0,.04,-.76], [0,.12,-.92], .06],
    ['head', [.03,.13,-.94], [.15,.22,-.95], .045],
    ['head', [.15,.22,-.95], [.195,.42,-.95], .035]
  ],
  golden: [
    ['body', [.2,.06,-.02], [.19,.06,.7], .28],
    ['body', [0,.03,.78], [0,.02,.86], .2],
    ['thorax', [.15,.05,-.24], [.08,.04,-.34], .22],
    ['head', [.13,0,-.57], [.11,-.02,-.62], .095],
    ['head', [0,-.05,-.66], [0,-.09,-.745], .04]
  ],
  stag: [
    ['body', [.11,-.03,.08], [.09,-.04,.52], .17],
    ['body', [0,-.05,.5], [0,-.06,.66], .12],
    ['thorax', [.08,0,-.02], [.08,.02,-.2], .18],
    ['head', [.13,.08,-.32], [.17,.1,-.55], .16],
    ['head', [0,-.02,-.6], [0,-.04,-.7], .1],
    ['jaw', [.2,.2,-.68], [.29,.24,-.92], .07],
    ['jaw', [.29,.24,-.92], [.3,.2,-1.14], .06],
    ['jaw', [.28,.22,-1.135], [.17,.2,-1.135], .04],
    ['jaw', [.3,.2,-1.14], [.29,.09,-1.33], .05],
    ['jaw', [.29,.09,-1.33], [.2,.03,-1.47], .045]
  ]
}

function createCapsules(species) {
  return contactShapes[species].flatMap(([carrier, start, end, radius], shape) => {
    const sides = start[0] || end[0] ? [1, -1] : [1]
    return sides.map(side => {
      const point = ([x, y, z]) => new THREE.Vector3(side * x, y, z)
      return {carrier, shape, side, radius, rest: [point(start), point(end)], a: new THREE.Vector3(), b: new THREE.Vector3()}
    })
  })
}

// Carry the capsules to the walker's current position and neck pose.
function placeCapsules(capsules, walker) {
  const {neck, neckAngles: angles} = walker
  for (const capsule of capsules) {
    capsule.rest.forEach((rest, i) => {
      let p = rest.clone()
      if (capsule.carrier === 'jaw') {
        const hinge = new THREE.Vector3(...neck.jawHinge)
        hinge.x *= capsule.side
        p.sub(hinge).applyAxisAngle(new THREE.Vector3(0,1,0), -capsule.side * angles.jaw).add(hinge)
      }
      if (capsule.carrier !== 'body') p = contactRig.neckPoint(neck, angles, p, capsule.carrier !== 'thorax')
      const target = i ? capsule.b : capsule.a
      target.copy(p).applyQuaternion(walker.q).add(walker.p)
    })
  }
}

// Closest points of two segments, from Ericson, Real-Time Collision Detection, 5.1.9.
function closestPoints(a, b, c, d) {
  const clamp = value => Math.min(1, Math.max(0, value))
  const u = b.clone().sub(a), v = d.clone().sub(c), w = a.clone().sub(c)
  const uu = u.dot(u), vv = v.dot(v), uv = u.dot(v), uw = u.dot(w), vw = v.dot(w)
  const denominator = uu * vv - uv * uv
  let s = denominator > 1e-9 ? clamp((uv * vw - uw * vv) / denominator) : 0
  let t = (uv * s + vw) / vv
  if (t < 0) { t = 0; s = clamp(-uw / uu) }
  else if (t > 1) { t = 1; s = clamp((uv - uw) / uu) }
  return [u.multiplyScalar(s).add(a), v.multiplyScalar(t).add(c)]
}

// Beetles slide along the ground, so a contact lists how far apart they must move sideways to stop overlapping.
// `apart` is the horizontal direction from the second beetle to the first, for parts that sit right above each other.
function findContacts(first, second, apart) {
  const contacts = []
  const flat = point => point.clone().setY(0)
  for (const one of first) for (const two of second) {
    const reach = one.radius + two.radius
    // Horns and jaws can pass over or under. The heavy plates cannot climb each other, so compare those in plan view.
    const heavy = one.radius > .1 && two.radius > .1
    const [p, q] = heavy
      ? closestPoints(flat(one.a), flat(one.b), flat(two.a), flat(two.b))
      : closestPoints(one.a, one.b, two.a, two.b)
    const offset = p.clone().sub(q)
    const spread = Math.sqrt(Math.max(0, reach ** 2 - offset.y ** 2))
    const distance = Math.hypot(offset.x, offset.z)
    if (distance >= spread) continue
    // Nearly overhead contacts have no reliable side, so lean on the line between the beetles.
    const lean = Math.max(0, 1 - distance / (.5 * reach))
    const direction = flat(offset).divideScalar(Math.max(distance, 1e-6)).multiplyScalar(1 - lean).addScaledVector(apart, lean)
    if (direction.lengthSq() < 1e-6) direction.copy(apart)
    const point = p.lerp(q, one.radius / reach)
    if (heavy) point.y = (one.a.y + one.b.y + two.a.y + two.b.y) / 4
    contacts.push({direction: direction.normalize(), depth: spread - distance, point, parts: [one, two]})
  }
  // A jaw or horn wedged between the two halves of one plate would be pushed both ways and stay stuck.
  // Back it out along the line between the beetles instead.
  for (const [i, a] of contacts.entries()) for (const b of contacts.slice(i + 1)) {
    const wedged = [0, 1].some(k => a.parts[k] === b.parts[k] && a.parts[1 - k].shape === b.parts[1 - k].shape)
    if (wedged && a.direction.dot(b.direction) < 0) for (const contact of [a, b]) contact.trapped = true
  }
  for (const contact of contacts) if (contact.trapped) contact.direction.copy(apart)
  return contacts
}
if (typeof module !== 'undefined') module.exports = {contactShapes, createCapsules, placeCapsules, closestPoints, findContacts}
