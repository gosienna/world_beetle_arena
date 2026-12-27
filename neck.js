// Movable joints between the head, prothorax and mesothorax, and the stag beetle's jaws.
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

// Shell coordinates are right, height, backward. Each seam lists [height, position, half width] from belly to back.
// The shell bends only inside a seam, so the hard plates on either side keep their shape.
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
    probes: [[0,-.2,-.7],[.1,-.19,-.68],[-.1,-.19,-.68]]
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
    // The jaw base runs obliquely from beside the mouth out to the eye. The mouthparts stay on the head.
    jaw: (x, y, z) => {
      const ramp = (value, from, to) => {
        const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
        return t * t * (3 - 2 * t)
      }
      if (z < -.78) return 1
      return ramp(-.678 + .357 * x - z, -.03, .03) * ramp(x, .05, .08) * ramp(y, .06, .09)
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

// Share of a shell point carried by the mesothorax, prothorax, head and the jaw on its side.
function neckWeights(neck, x, y, z) {
  const ahead = points => {
    const [, middle, half] = seamAt(points, y)
    const t = Math.min(1, Math.max(0, (middle + half - z) / (2 * half)))
    return t * t * (3 - 2 * t)
  }
  const front = ahead(neck.thoraxSeam(Math.abs(x)))
  const head = neck.overhang(y, z) ? 0 : neck.antenna(Math.abs(x), y, z) ? 1 : ahead(neck.headSeam(Math.abs(x)))
  const carried = Math.min(front, head)
  const jaw = neck.jaw ? carried * neck.jaw(Math.abs(x), y, z) : 0
  return [1 - front, front - carried, carried - jaw, jaw]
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
    weights.set(neckWeights(neck, position.getX(i), position.getY(i), position.getZ(i)), i * 4)
    indices.set([0, 1, 2, neck.jaw ? (position.getX(i) < 0 ? 3 : 4) : 0], i * 4)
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
  const jaws = (neck.jaw ? [-1, 1] : []).map(side => {
    const bone = new THREE.Bone()
    bone.name = side < 0 ? 'Jaw.L' : 'Jaw.R'
    const [x, y, z] = neck.jawHinge
    bone.position.set(side * x, y, z).sub(new THREE.Vector3(...neck.headPivot))
    head.add(bone)
    return bone
  })
  shell.updateMatrixWorld(true)
  shell.bind(new THREE.Skeleton([mesothorax, prothorax, head, ...jaws]))
  // The resting bounds do not cover a lifted head.
  shell.frustumCulled = false
  shell.userData.neck = {prothorax, head, jaws}
  return shell
}

function poseNeck(shell, angles) {
  const {prothorax, head, jaws} = shell.userData.neck
  prothorax.rotation.x = angles.thoraxPitch
  head.rotation.x = angles.headPitch
  head.rotation.y = angles.headYaw
  jaws.forEach((bone, i) => bone.rotation.y = i === 0 ? angles.jaw : -angles.jaw)
}
if (typeof module !== 'undefined') module.exports = {necks,neckLimits,neckSpeed,neckAngles,neckPoint,neckWeights}
