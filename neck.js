// Movable joints between the head, prothorax and mesothorax, the jaws of the stag, Cyclommatus, Chilean stag and titan beetles, and the antennae.
// Limits are degrees each way from the resting pose. Each joint's total travel is the sum of its pair:
// head pitch 50, head yaw 25, prothorax pitch 25. Change the numbers here to change the movement.
const neckLimits = {
  headPitch: {up: 25, down: 25},
  headYaw: {left: 12.5, right: 12.5},
  thoraxPitch: {up: 12.5, down: 12.5},
  // Each jaw swings this far from its resting pose. The tips meet at 10.
  jaw: {open: 20, close: 10}
}
const neckSpeed = 7

const smoothRamp = (value, from, to) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

// Shell coordinates are right, height, backward. Each seam lists [height, position, half width] from belly to back.
// The shell bends only inside a seam, so the hard plates on either side keep their shape.
// `overhang` tells which points above or beside the head belong to the prothorax.
// `feelerHinge` is the root of the right antenna and `feeler` the share of a point it carries. The left one mirrors it.
// `sway` is how far the antennae swing by themselves, in radians: forward and back, up and down, and tipping.
const necks = {
  unicorn: {
    thoraxPivot: [0, .17, -.08],
    headPivot: [0, -.02, -.555],
    thoraxSeam: () => [[-.22,-.06,.035],[-.05,-.085,.04],[.1,-.105,.03],[.18,-.09,.014],[.25,-.07,.01],[.345,-.045,.01]],
    headSeam: () => [[-.12,-.57,.025],[-.05,-.55,.025],[0,-.54,.022],[.03,-.56,.018],[.065,-.59,.012]],
    // The pronotum and its horn hang over the head.
    overhang: (y, z) => y > .075 + Math.max(0, -z - .6) * .5 && z > -.775,
    // The antennae fold back beside the neck.
    antenna: (x, y, z) => z < -.565 && x > .165 && y < -.07,
    feelerHinge: [.12, -.08, -.645],
    feeler: (x, y, z) => smoothRamp(x, .12, .17) * smoothRamp(-y, .05, .07) * smoothRamp(-z, .555, .575),
    sway: [.24, .16, 0],
    probes: [[0,-.2,-.7],[.1,-.19,-.68],[-.1,-.19,-.68]]
  },
  golden: {
    thoraxPivot: [0, .06, -.19],
    headPivot: [0, 0, -.52],
    thoraxSeam: () => [[-.22,-.24,.03],[-.05,-.235,.025],[.07,-.2,.014],[.2,-.175,.01],[.32,-.15,.01]],
    headSeam: () => [[-.15,-.47,.025],[-.03,-.49,.02],[.06,-.505,.015],[.15,-.52,.01]],
    overhang: () => false,
    antenna: () => false,
    // The antennae sit between the eyes and the mouthparts.
    feelerHinge: [.16, -.025, -.7],
    feeler: (x, y, z) => smoothRamp(x, .15, .2) * smoothRamp(y, -.055, -.04) * smoothRamp(-z, .645, .665),
    sway: [.28, 0, .2],
    probes: [[0,-.16,-.74],[.1,-.18,-.8],[-.1,-.18,-.8]]
  },
  christmas: {
    thoraxPivot: [0, .15, -.42],
    headPivot: [0, .05, -.7],
    // The spike of the breastplate reaches forward under the prothorax.
    thoraxSeam: () => [[-.15,-.52,.02],[-.06,-.505,.02],[0,-.42,.02],[.2,-.415,.012],[.3,-.432,.01],[.4,-.42,.01],[.46,-.408,.01]],
    headSeam: () => [[-.12,-.66,.03],[0,-.69,.02],[.06,-.715,.01],[.15,-.72,.01],[.2,-.735,.01],[.26,-.77,.01]],
    overhang: () => false,
    antenna: () => false,
    feelerHinge: [.18, -.01, -.83],
    feeler: (x, y, z) => smoothRamp(x, .165, .2) * smoothRamp(-z, .815, .84),
    sway: [.26, .12, .16],
    probes: [[0,-.12,-.72],[0,-.08,-.93],[.12,-.07,-.9],[-.12,-.07,-.9]]
  },
  hercules: {
    thoraxPivot: [0, .1, -.02],
    headPivot: [0, .04, -.42],
    thoraxSeam: () => [[-.2,-.02,.03],[-.05,-.03,.03],[.1,-.03,.025],[.2,-.015,.012],[.3,0,.01],[.36,.012,.01]],
    headSeam: () => [[-.15,-.375,.02],[-.05,-.385,.02],[.06,-.41,.012],[.1,-.43,.01],[.19,-.465,.01]],
    // The long horn of the pronotum hangs over the head and its horn.
    overhang: (y, z) => y > (z > -.52 ? .195 : z > -1 ? .3 : .5),
    antenna: () => false,
    feelerHinge: [.06, -.13, -.51],
    feeler: (x, y, z) => smoothRamp(x, .055, .075) * smoothRamp(-y, .05, .065) * smoothRamp(-z, .505, .53),
    sway: [.3, .22, 0],
    probes: [[0,-.15,-.47],[0,-.08,-.8],[0,-.04,-1.02]]
  },
  cyclommatus: {
    thoraxPivot: [0, 0, -.09],
    headPivot: [0, .03, -.32],
    thoraxSeam: () => [[-.16,-.155,.02],[-.05,-.14,.02],[0,-.08,.012],[.05,-.072,.01],[.1,-.08,.01]],
    // The front corners of the pronotum reach forward along the sides of the head.
    headSeam: x => {
      const side = .045 * smoothRamp(x, .13, .2)
      return [[-.16,-.32,.025],[-.06,-.33,.02],[-.02,-.345,.012],[.05,-.298-side,.012],[.115,-.298-side,.012]]
    },
    overhang: () => false,
    antenna: () => false,
    jawHinge: [.15, .05, -.58],
    jaw: (x, y, z) => z < -.69 ? 1 : smoothRamp(-z, .575, .62) * smoothRamp(x, .055, .08),
    // The antennae start beside the jaws and lie outside them.
    feelerHinge: [.215, .085, -.595],
    feeler: (x, y, z) => {
      const edge = .205 + .055 * smoothRamp(-z, .62, .72)
      return z < -.92 ? 0 : smoothRamp(x, edge, edge + .02) * smoothRamp(-z, .585, .605)
    },
    sway: [.2, 0, .16],
    probes: [[.16,.24,-1.86],[-.16,.24,-1.86],[0,-.06,-.62]]
  },
  antler: {
    thoraxPivot: [0, .1, -.06],
    headPivot: [0, 0, -.47],
    // The rear edge of the pronotum rises steeply toward the wing cases.
    thoraxSeam: () => [[-.24,-.13,.025],[-.05,-.12,.025],[.1,-.05,.02],[.2,-.01,.012],[.3,.015,.01],[.37,.105,.01]],
    headSeam: () => [[-.24,-.42,.025],[-.1,-.43,.02],[0,-.465,.015],[.06,-.495,.01],[.12,-.505,.01]],
    overhang: () => false,
    antenna: () => false,
    feelerHinge: [.2, -.01, -.63],
    // The antennae curl up close to the antlers.
    feeler: (x, y, z) => {
      const edge = .19 + .13 * smoothRamp(-z, .66, .82)
      return z < -.87 ? 0 : smoothRamp(x, edge, edge + .02) * smoothRamp(-z, .605, .625)
    },
    sway: [.2, .14, .1],
    probes: [[.25,-.23,-1.15],[-.25,-.23,-1.15],[0,-.23,-.66]]
  },
  chilean: {
    thoraxPivot: [0, .12, .03],
    headPivot: [0, .15, -.33],
    thoraxSeam: () => [[-.12,.06,.02],[0,.045,.015],[.2,.03,.012],[.3,.02,.01],[.35,.015,.01]],
    headSeam: () => [[-.05,-.32,.02],[.1,-.325,.015],[.2,-.325,.012],[.3,-.335,.01]],
    overhang: () => false,
    antenna: () => false,
    jawHinge: [.1, .25, -.6],
    // The jaws touch each other at their base, above the mouthparts.
    jaw: (x, y, z) => z < -.75 ? 1 : Math.max(smoothRamp(-z, .56, .66) * smoothRamp(x, .01, .05), smoothRamp(-z, .64, .7)) * smoothRamp(y, .08, .14),
    feelerHinge: [.16, .17, -.47],
    feeler: (x, y, z) => {
      const edge = .16 + .235 * smoothRamp(-z, .5, .95)
      return z < -1.2 ? 0 : smoothRamp(x, edge, edge + .02) * smoothRamp(-z, .43, .46)
    },
    sway: [.18, .1, .12],
    probes: [[.15,-.15,-1.6],[-.15,-.15,-1.6],[0,-.08,-.58]]
  },
  weevil: {
    thoraxPivot: [0, .05, .04],
    headPivot: [0, .1, -.45],
    thoraxSeam: () => [[-.25,.06,.012],[-.05,.05,.015],[.1,.02,.012],[.15,.005,.01],[.2,.05,.01],[.27,.14,.01]],
    headSeam: () => [[0,-.49,.015],[.08,-.46,.012],[.15,-.43,.01],[.21,-.415,.01]],
    overhang: () => false,
    antenna: () => false,
    // The antennae grow from the middle of the snout.
    feelerHinge: [.04, .05, -.79],
    feeler: (x, y, z) => smoothRamp(x, .042, .058) * smoothRamp(-z, .7, .74),
    sway: [.2, .16, .2],
    probes: [[0,-.11,-1.1],[0,-.1,-.85]]
  },
  goliath: {
    thoraxPivot: [0, .1, -.25],
    headPivot: [0, -.05, -.5],
    thoraxSeam: () => [[-.2,-.3,.015],[.1,-.27,.015],[.2,-.215,.012],[.3,-.19,.01],[.4,-.17,.01],[.45,-.14,.01],[.48,-.085,.01],[.52,-.06,.01]],
    // The pronotum bulges out over the head, so this seam runs forward along its underside.
    headSeam: () => [[-.2,-.45,.03],[-.08,-.48,.025],[-.05,-.52,.02],[-.02,-.6,.02],[0,-.665,.015],[.03,-.71,.01],[.05,-.78,.01]],
    overhang: () => false,
    antenna: () => false,
    feelerHinge: [.15, -.1, -.65],
    feeler: (x, y, z) => smoothRamp(x, .15, .18) * smoothRamp(-z, .58, .6) * smoothRamp(-y, .02, .04),
    sway: [.24, .14, 0],
    probes: [[0,-.22,-.62],[.15,-.19,-1.05],[-.15,-.19,-1.05]]
  },
  titan: {
    thoraxPivot: [0, 0, -.32],
    headPivot: [0, -.03, -.51],
    thoraxSeam: () => [[-.2,-.325,.012],[-.05,-.32,.012],[.05,-.315,.01],[.12,-.31,.01],[.17,-.3,.01]],
    headSeam: x => {
      // The spines at the front corners of the pronotum reach past the back of the head.
      const side = .05 * smoothRamp(x, .18, .21)
      return [[-.17,-.5-side,.015],[0,-.505-side,.012],[.05,-.52-side,.01],[.1,-.54-side,.01]]
    },
    overhang: () => false,
    antenna: () => false,
    jawHinge: [.08, -.1, -.76],
    jaw: (x, y, z) => z < -.82 ? 1 : smoothRamp(-z, .745, .785) * smoothRamp(x, .04, .06),
    feelerHinge: [.13, -.02, -.71],
    feeler: (x, y, z) => smoothRamp(x, .12, .145) * smoothRamp(-z, .655, .675) * (x > .25 ? 1 : smoothRamp(y, -.075, -.055)),
    sway: [.2, .1, .06],
    probes: [[0,-.18,-.85],[.1,-.16,-.85],[-.1,-.16,-.85]]
  },
  chafer: {
    thoraxPivot: [0, .1, -.32],
    headPivot: [0, .02, -.76],
    // The furry flanks of the prothorax reach back below the wing cases.
    thoraxSeam: () => [[-.27,-.265,.012],[-.1,-.28,.012],[.05,-.28,.01],[.15,-.285,.01],[.2,-.3,.01],[.25,-.35,.012],[.3,-.395,.012],[.45,-.405,.01]],
    headSeam: () => [[-.27,-.74,.015],[-.1,-.76,.015],[-.05,-.8,.015],[0,-.85,.012],[.07,-.88,.01],[.12,-.9,.01]],
    // The front corners of the pronotum reach forward beside the head.
    overhang: (y, z, x) => x > .2 && z > -.89,
    antenna: () => false,
    feelerHinge: [.12, .01, -.92],
    feeler: (x, y, z) => smoothRamp(x, .125, .15) * smoothRamp(-z, .915, .935),
    sway: [.26, .14, .16],
    probes: [[0,-.24,-.81],[.1,-.08,-.94],[-.1,-.08,-.94]]
  },
  atlas: {
    thoraxPivot: [0, .08, -.2],
    headPivot: [0, -.05, -.62],
    thoraxSeam: () => [[-.25,-.2,.015],[.05,-.195,.015],[.15,-.195,.012],[.3,-.195,.01]],
    headSeam: x => {
      const side = .05 * smoothRamp(x, .1, .2)
      return [[-.25,-.6-side,.015],[-.12,-.61-side,.015],[-.05,-.66-side/2,.015],[0,-.7,.015],[.05,-.725,.01],[.08,-.735,.01]]
    },
    // The two long horns of the pronotum stand beside the head and its horn.
    overhang: (y, z, x) => x > .28 || x > .2 && y > .02,
    antenna: () => false,
    feelerHinge: [.19, -.12, -.72],
    feeler: (x, y, z) => smoothRamp(x, .205, .225) * smoothRamp(-z, .655, .67) * smoothRamp(-y, -.02, 0),
    sway: [.24, .16, 0],
    probes: [[0,-.22,-.84],[0,-.02,-1.05],[.15,-.2,-.82],[-.15,-.2,-.82]]
  },
  heliocopris: {
    thoraxPivot: [0, .1, -.13],
    headPivot: [0, -.05, -.53],
    thoraxSeam: () => [[-.3,-.13,.012],[-.15,-.15,.012],[0,-.175,.012],[.1,-.145,.01],[.15,-.125,.01],[.3,-.105,.01],[.45,-.083,.01]],
    headSeam: () => [[-.3,-.5,.015],[-.1,-.515,.015],[0,-.53,.015],[.06,-.545,.012]],
    // The pronotum has a horn on each side of the head, and its middle horn rises above the head.
    overhang: (y, z, x) => x > .38 || y > .08 && z > -.7,
    antenna: () => false,
    feelerHinge: [.15, -.24, -.71],
    feeler: (x, y, z) => smoothRamp(x, .155, .18) * smoothRamp(-y, .2, .23) * smoothRamp(z, -.83, -.81),
    sway: [.2, .1, 0],
    probes: [[0,-.2,-1.02],[.15,-.24,-.9],[-.15,-.24,-.9]]
  },
  neptune: {
    thoraxPivot: [0, .08, 0],
    headPivot: [0, -.08, -.41],
    thoraxSeam: () => [[-.2,-.015,.02],[-.05,-.005,.02],[.1,0,.015],[.2,.008,.012],[.28,.015,.01]],
    headSeam: () => [[-.25,-.35,.02],[-.17,-.345,.02],[-.08,-.38,.018],[-.04,-.415,.015],[0,-.45,.012]],
    // The long horn of the pronotum and the two short ones beside it hang over the head and its horn.
    overhang: (y, z) => y > (z > -.72 ? .03 : .35),
    antenna: (x, y, z) => x > .17 && y < -.05 && z < -.355,
    feelerHinge: [.165, -.08, -.395],
    feeler: (x, y, z) => smoothRamp(x, .165, .185) * smoothRamp(-y, .05, .06) * smoothRamp(-z, .355, .37),
    sway: [.26, .16, 0],
    probes: [[0,-.25,-.5],[0,-.13,-.9],[0,-.08,-1.15]]
  },
  stag: {
    thoraxPivot: [0, .06, .02],
    headPivot: [0, .06, -.28],
    thoraxSeam: x => {
      const middle = .035 * Math.max(0, 1 - (x / .2) ** 2)
      return [[-.2,.015,.012],[-.1,.01,.02],[0,.015,.015],[.05,.022,.012],[.1,.025+middle,.015+middle/2],[.16,.03+middle,.015+middle/2]]
    },
    headSeam: x => {
      // The rear lobes of the head reach back on both sides of the pronotum.
      const t = Math.min(1, Math.max(0, (x - .07) / .08)), side = t * t * (3 - 2 * t)
      const mix = (a, b) => a + (b - a) * side
      return [[-.1,-.262,.014],[0,-.272,.016],[.045,-.295,.018],[.09,mix(-.302,-.26),.014],[.16,mix(-.302,-.225),.012],[.215,mix(-.302,-.205),.01]]
    },
    overhang: () => false,
    antenna: () => false,
    // Right jaw hinge. The left jaw mirrors it.
    jawHinge: [.19, .15, -.61],
    // Its antennae are separate parts, made in stag.js.
    sway: [.18, .12, .1],
    // The jaw base runs obliquely from beside the mouth out to the eye. The mouthparts stay on the head.
    jaw: (x, y, z) => {
      if (z < -.78) return 1
      return smoothRamp(-.678 + .357 * x - z, -.03, .03) * smoothRamp(x, .05, .08) * smoothRamp(y, .06, .09)
    },
    probes: [[.237,-.006,-1.5],[-.237,-.006,-1.5],[0,-.1,-.65]]
  }
}

function seamAt(points, y) {
  if (y <= points[0][0]) return points[0]
  for (let i = 1; i < points.length; i++) {
    if (y > points[i][0]) continue
    const [a, b] = [points[i-1], points[i]], t = (y - a[0]) / (b[0] - a[0])
    return a.map((value, k) => value + (b[k] - value) * t)
  }
  return points[points.length-1]
}

// How much of a head point moves with the jaw or antenna on its side, and which of the two it is.
function outerPart(neck, x, y, z) {
  const feeler = neck.feeler ? neck.feeler(Math.abs(x), y, z) : 0
  const jaw = neck.jaw ? neck.jaw(Math.abs(x), y, z) * (1 - feeler) : 0
  return feeler > jaw ? {share: feeler, part: 'feeler'} : {share: jaw, part: 'jaw'}
}

// Share of a shell point carried by the mesothorax, prothorax, head and the jaw or antenna on its side.
function neckWeights(neck, x, y, z) {
  const ahead = points => {
    const [, middle, half] = seamAt(points, y)
    const t = Math.min(1, Math.max(0, (middle + half - z) / (2 * half)))
    return t * t * (3 - 2 * t)
  }
  const front = ahead(neck.thoraxSeam(Math.abs(x)))
  const head = neck.overhang(y, z, Math.abs(x)) ? 0 : neck.antenna(Math.abs(x), y, z) ? 1 : ahead(neck.headSeam(Math.abs(x)))
  const carried = Math.min(front, head)
  const share = carried * outerPart(neck, x, y, z).share
  return [1 - front, front - carried, carried - share, share]
}

// Turn a -1 to 1 request into joint angles. Positive pitch lifts, positive yaw turns left and a positive jaw opens.
function neckAngles(lift, turn, jaw = 0) {
  const angle = (amount, plus, minus) => amount * (amount > 0 ? plus : minus) * Math.PI / 180
  return {
    headPitch: angle(lift, neckLimits.headPitch.up, neckLimits.headPitch.down),
    headYaw: angle(turn, neckLimits.headYaw.left, neckLimits.headYaw.right),
    thoraxPitch: angle(lift, neckLimits.thoraxPitch.up, neckLimits.thoraxPitch.down),
    jaw: angle(jaw, neckLimits.jaw.open, neckLimits.jaw.close)
  }
}

// Carry a resting point in body space along with the prothorax, or with the head as well.
function neckPoint(neck, angles, point, onHead) {
  const result = point.clone()
  if (onHead) {
    const pivot = new THREE.Vector3(...neck.headPivot)
    result.sub(pivot).applyEuler(new THREE.Euler(angles.headPitch, angles.headYaw, 0, 'YXZ')).add(pivot)
  }
  const pivot = new THREE.Vector3(...neck.thoraxPivot)
  return result.sub(pivot).applyAxisAngle(new THREE.Vector3(1,0,0), angles.thoraxPitch).add(pivot)
}

function createNeckShell(THREE, geometry, material, neck) {
  const position = geometry.attributes.position
  const weights = new Float32Array(position.count * 4)
  const indices = new Uint16Array(position.count * 4)
  for (let i = 0; i < position.count; i++) {
    const point = [position.getX(i), position.getY(i), position.getZ(i)]
    weights.set(neckWeights(neck, ...point), i * 4)
    // The bones of the jaws come before those of the antennae.
    const {share, part} = outerPart(neck, ...point), pair = part === 'feeler' && neck.jaw ? 5 : 3
    indices.set([0, 1, 2, share ? pair + (point[0] > 0) : 0], i * 4)
  }
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4))
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4))
  const shell = new THREE.SkinnedMesh(geometry, material)
  const [mesothorax, prothorax, head] = ['Mesothorax', 'Prothorax', 'Head'].map(name => {
    const bone = new THREE.Bone()
    bone.name = name
    return bone
  })
  const thoraxPivot = new THREE.Vector3(...neck.thoraxPivot)
  prothorax.position.copy(thoraxPivot)
  head.position.set(...neck.headPivot).sub(thoraxPivot)
  head.rotation.order = 'YXZ'
  shell.add(mesothorax)
  mesothorax.add(prothorax)
  prothorax.add(head)
  const pair = (name, hinge) => (hinge ? [-1, 1] : []).map(side => {
    const bone = new THREE.Bone()
    bone.name = name + (side < 0 ? '.L' : '.R')
    const [x, y, z] = hinge
    bone.position.set(side * x, y, z).sub(new THREE.Vector3(...neck.headPivot))
    head.add(bone)
    return bone
  })
  const jaws = pair('Jaw', neck.jawHinge), feelers = pair('Antenna', neck.feelerHinge)
  shell.updateMatrixWorld(true)
  shell.bind(new THREE.Skeleton([mesothorax, prothorax, head, ...jaws, ...feelers]))
  // The resting bounds do not cover a lifted head.
  shell.frustumCulled = false
  shell.userData.neck = {prothorax, head, jaws, feelers}
  return shell
}

function poseNeck(shell, angles) {
  const {prothorax, head, jaws} = shell.userData.neck
  prothorax.rotation.x = angles.thoraxPitch
  head.rotation.x = angles.headPitch
  head.rotation.y = angles.headYaw
  jaws.forEach((bone, i) => bone.rotation.y = i === 0 ? angles.jaw : -angles.jaw)
}

// The antennae feel around on their own, each at its own pace. This is only for show, so it is neither simulated nor sent online.
function poseFeelers(feelers, neck, time) {
  const [swing, nod, tip] = neck.sway
  feelers.forEach((feeler, i) => {
    const side = i === 0 ? -1 : 1
    feeler.rotation.set(
      tip * Math.sin(time * 2.7 + i * 1.6),
      swing * Math.sin(time * 4 + i * 2),
      side * nod * Math.sin(time * 3.1 + i * 2.4))
  })
}
if (typeof module !== 'undefined') module.exports = {necks,neckLimits,neckSpeed,neckAngles,neckPoint,neckWeights,outerPart}
