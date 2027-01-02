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
  christmas: [
    ['body', [.19,.14,-.12], [.17,.12,.56], .28],
    ['body', [.03,.05,.74], [0,0,.85], .13],
    ['thorax', [.15,.12,-.48], [.08,.1,-.54], .22],
    ['head', [.12,.02,-.78], [.08,-.01,-.83], .095],
    ['head', [0,-.03,-.82], [0,-.06,-.9], .04]
  ],
  hercules: [
    ['body', [.13,.06,.22], [.12,.05,.6], .27],
    ['body', [.03,.02,.7], [0,0,.78], .13],
    ['thorax', [.1,.12,-.12], [.06,.12,-.26], .22],
    ['thorax', [0,.42,-.36], [0,.65,-.75], .08],
    ['thorax', [0,.7,-.78], [0,.83,-1.2], .05],
    ['thorax', [0,.83,-1.2], [0,.8,-1.55], .04],
    ['head', [.05,.02,-.42], [.04,.02,-.5], .1],
    ['head', [0,.02,-.56], [0,0,-.86], .06],
    ['head', [0,0,-.86], [0,.06,-1.06], .05],
    ['head', [0,.06,-1.06], [0,.26,-1.2], .04]
  ],
  cyclommatus: [
    ['body', [.06,-.07,.08], [.05,-.1,.46], .15],
    ['body', [0,-.13,.48], [0,-.15,.56], .1],
    ['thorax', [.07,-.02,-.13], [.07,-.01,-.25], .13],
    ['head', [.1,0,-.38], [.11,.02,-.49], .12],
    ['jaw', [.14,.04,-.64], [.18,.1,-.88], .05],
    ['jaw', [.18,.1,-.88], [.22,.19,-1.18], .045],
    ['jaw', [.2,.17,-1.15], [.09,.15,-1.17], .025],
    ['jaw', [.22,.19,-1.18], [.25,.27,-1.44], .04],
    ['jaw', [.25,.27,-1.44], [.2,.29,-1.64], .035],
    ['jaw', [.2,.29,-1.64], [.15,.29,-1.86], .03]
  ],
  antler: [
    ['body', [.18,.05,.12], [.14,.04,.5], .28],
    ['body', [.04,-.05,.6], [.03,-.08,.68], .17],
    ['thorax', [.15,.1,-.1], [.1,.08,-.24], .27],
    ['head', [.06,-.07,-.56], [.06,-.1,-.62], .11],
    ['head', [.12,-.13,-.72], [.25,-.15,-.92], .045],
    ['head', [.25,-.15,-.92], [.21,-.18,-1.2], .04],
    ['head', [.26,-.14,-.98], [.34,-.1,-1], .03]
  ],
  chilean: [
    ['body', [.15,.08,.2], [.12,.08,.6], .21],
    ['body', [0,.03,.62], [0,0,.7], .15],
    ['thorax', [.1,.12,-.06], [.08,.12,-.18], .19],
    ['head', [.05,.12,-.4], [.05,.12,-.52], .11],
    ['jaw', [.08,.24,-.62], [.21,.32,-.86], .05],
    ['jaw', [.21,.32,-.86], [.33,.24,-1.09], .045],
    ['jaw', [.33,.24,-1.09], [.38,.1,-1.29], .04],
    ['jaw', [.38,.1,-1.29], [.36,-.03,-1.45], .035],
    ['jaw', [.36,-.03,-1.45], [.19,-.12,-1.59], .03]
  ],
  weevil: [
    ['body', [.12,.03,.12], [.08,.02,.55], .24],
    ['body', [0,0,.7], [0,-.02,.85], .13],
    ['thorax', [.08,.06,-.06], [.05,.05,-.22], .23],
    ['head', [.02,.1,-.46], [.01,.1,-.5], .1],
    ['head', [0,.09,-.58], [0,0,-.85], .04],
    ['head', [0,0,-.85], [0,-.07,-1.1], .04],
    // A small fork around the tip of the snout, so that it does not slip off to one side of a rival.
    ['head', [.02,-.05,-1], [.13,-.05,-1.13], .045]
  ],
  goliath: [
    ['body', [.19,.12,.02], [.15,.12,.5], .28],
    ['body', [.03,.08,.62], [0,.08,.74], .17],
    ['thorax', [.15,.2,-.25], [.1,.18,-.42], .26],
    ['head', [.06,-.1,-.55], [.07,-.11,-.7], .105],
    ['head', [0,-.12,-.8], [0,-.16,-.96], .05],
    ['head', [.02,-.16,-.94], [.15,-.17,-1.05], .04]
  ],
  titan: [
    ['body', [.12,.02,-.06], [.12,.02,.72], .23],
    ['body', [0,.02,.85], [0,.03,.98], .16],
    ['thorax', [.11,-.02,-.38], [.11,-.02,-.46], .145],
    ['head', [.07,-.05,-.58], [.05,-.06,-.66], .11],
    ['jaw', [.08,-.1,-.77], [.08,-.14,-.86], .04]
  ],
  chafer: [
    ['body', [.21,.14,-.05], [.19,.1,.55], .28],
    ['body', [.06,.02,.72], [0,0,.8], .17],
    ['thorax', [.22,.12,-.46], [.16,.12,-.56], .26],
    ['head', [.05,-.02,-.78], [.04,-.03,-.82], .1],
    ['head', [0,-.08,-.86], [0,-.14,-.95], .045]
  ],
  atlas: [
    ['body', [.13,.05,.08], [.12,.03,.6], .26],
    ['body', [.03,0,.68], [0,0,.74], .13],
    ['thorax', [.12,.12,-.3], [.12,.12,-.48], .25],
    ['thorax', [.3,.3,-.68], [.37,.42,-.92], .06],
    ['thorax', [.37,.42,-.92], [.35,.46,-1.2], .045],
    ['thorax', [.35,.46,-1.2], [.31,.45,-1.36], .03],
    ['head', [.08,-.06,-.72], [.05,-.08,-.76], .11],
    ['head', [0,-.04,-.85], [0,.04,-1.1], .055],
    ['head', [0,.04,-1.1], [0,.35,-1.26], .045],
    ['head', [0,.35,-1.26], [0,.6,-1.25], .03]
  ],
  heliocopris: [
    ['body', [.21,.1,.03], [.18,.08,.5], .28],
    ['body', [.06,0,.68], [0,-.05,.76], .17],
    ['thorax', [.22,.1,-.2], [.17,.12,-.3], .27],
    ['thorax', [.46,.03,-.45], [.46,.03,-.61], .04],
    ['thorax', [0,.45,-.38], [0,.63,-.53], .06],
    ['head', [.1,0,-.65], [.1,-.02,-.74], .11],
    ['head', [.2,-.17,-.92], [0,-.19,-.98], .045],
    ['head', [.3,-.08,-.9], [.31,.18,-.91], .04]
  ],
  neptune: [
    ['body', [.14,.01,.25], [.13,0,.6], .25],
    ['body', [.05,-.03,.68], [0,-.05,.76], .15],
    ['thorax', [.093,.066,-.14], [.086,.078,-.3], .209],
    ['thorax', [0,.42,-.34], [0,.55,-.72], .06],
    ['thorax', [0,.56,-.76], [0,.579,-1.2], .045],
    // The tips of both long horns are pairs side by side. Single ones in the middle slip past the horns of the Hercules beetle.
    ['thorax', [0,.579,-1.2], [.019,.537,-1.483], .038],
    ['thorax', [.15,.13,-.45], [.15,.18,-.61], .03],
    ['head', [.04,-.12,-.42], [.03,-.13,-.48], .1],
    ['head', [0,-.09,-.56], [0,-.08,-.9], .06],
    ['head', [0,-.08,-.9], [0,-.011,-1.08], .06],
    ['head', [0,-.011,-1.08], [.032,.184,-1.295], .04]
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
  // A jaw or horn wedged between the two halves of one plate, or in the waist between two plates, would be pushed both ways and stay stuck.
  // Back it out along the line between the beetles instead.
  for (const [i, a] of contacts.entries()) for (const b of contacts.slice(i + 1)) {
    const wedged = [0, 1].some(k => {
      const [one, two] = [a, b].map(contact => contact.parts[1 - k])
      return a.parts[k] === b.parts[k] && (one.shape === two.shape || Math.min(one.radius, two.radius) > .1)
    })
    if (wedged && a.direction.dot(b.direction) < 0) for (const contact of [a, b]) contact.trapped = true
  }
  for (const contact of contacts) if (contact.trapped) contact.direction.copy(apart)
  return contacts
}
if (typeof module !== 'undefined') module.exports = {contactShapes, createCapsules, placeCapsules, closestPoints, findContacts}
