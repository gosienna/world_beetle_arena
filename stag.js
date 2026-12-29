// Model coordinates are right, forward, height. Convert to the game's Y-up frame.
// Every beetle uses these legs. Only the stag beetle needs the shell.
function createStag(THREE, {shelled = true, legColor = 0x241e23, markingColor = 0x833b1b} = {}) {
  const point = (x, y, z) => new THREE.Vector3(x, z, -y)
  function group(name, parent) {
    const object = new THREE.Group()
    object.name = name
    parent?.add(object)
    return object
  }
  const body = group('Stag')
  let shell
  const feelers = []
  const limbs = []
  function lacquer(name, color, roughness, metalness = .18) {
    const material = new THREE.MeshPhysicalMaterial({
      name, color, roughness, metalness, clearcoat: .32, clearcoatRoughness: .24
    })
    if (name !== 'Jet') {
      material.onBeforeCompile = shader => {
        shader.vertexShader = 'varying vec3 shellPosition;\n' + shader.vertexShader
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n shellPosition = position;')
        shader.fragmentShader = 'varying vec3 shellPosition;\n' + shader.fragmentShader
          .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
            vec3 cell = fract(floor(shellPosition * 195.0) * vec3(.1031,.1030,.0973));
            cell += dot(cell,cell.yzx+33.33);
            float grain = fract((cell.x+cell.y)*cell.z);
            roughnessFactor += (grain-.5)*.135;
            diffuseColor.rgb *= .89 + .22*grain;`)
      }
    }
    return material
  }
  const cuticle = lacquer('Obsidian', legColor, .32)
  const amber = lacquer('Amber femur', markingColor, .33)
  function add(parent, name, geometry, material) {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  function oval(parent, name, material, center, x, y, z) {
    const geometry = new THREE.SphereGeometry(1, 20, 12).scale(x, z, y)
    const mesh = add(parent, name, geometry, material)
    mesh.position.copy(point(...center))
    return mesh
  }
  // Closed rings with shared vertices keep the highlights continuous.
  function surface(parent, name, material, rings, reverse = false) {
    const vertices = rings.flatMap(ring => ring.flatMap(p => p.toArray()))
    const stride = rings[0].length
    const indices = []
    for (let row = 1; row < rings.length; row++) {
      for (let j = 0; j < stride; j++) {
        const a = (row - 1) * stride + j
        const b = (row - 1) * stride + (j + 1) % stride
        indices.push(a, b, a + stride, b, b + stride, a + stride)
      }
    }
    const end = (rings.length - 1) * stride
    for (let i = 1; i < stride - 1; i++) {
      indices.push(0, i + 1, i, end, end + i, end + i + 1)
    }
    if (reverse) indices.reverse()
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    return add(parent, name, geometry, material)
  }
  function sweep(parent, name, material, controls, sides = 10, flat = 1) {
    const path = new THREE.CatmullRomCurve3(controls.map(p => point(...p)))
    const steps = (controls.length - 1) * 3
    let axis = point(0, 0, 1)
    const rings = []
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const center = path.getPoint(t)
      const tangent = path.getTangent(t)
      if (Math.abs(tangent.dot(axis)) > .999) axis = point(1, 0, 0)
      const across = axis.clone().cross(tangent).normalize()
      axis = tangent.clone().cross(across).normalize()
      const k = Math.min(Math.floor(i / 3), controls.length - 2)
      const radius = THREE.MathUtils.lerp(controls[k][3], controls[k+1][3], i / 3 - k)
      rings.push(Array.from({length:sides}, (_, j) => {
        const angle = j * Math.PI * 2 / sides
        return center.clone().addScaledVector(across, radius * Math.cos(angle))
          .addScaledVector(axis, radius * flat * Math.sin(angle))
      }))
    }
    return surface(parent, name, material, rings)
  }
  if (shelled && typeof document !== 'undefined') {
    shell = createBeetleShell(THREE, stagModel, 'Stag beetle', necks.stag)
    body.add(shell)
  }
  for (const side of [-1,1]) {
    const suffix = side < 0 ? '.L' : '.R'
    const mirror = points => points.map(([x,...rest]) => [side*x,...rest])
    // Continue the rear femur from its Blender pivot into the curved abdomen.
    const rear = typeof module === 'undefined' ? stagMarkers.Rear.Base : require('./gait.js').stagMarkers.Rear.Base
    sweep(body,'Rear femur attachment'+suffix,cuticle,mirror([
      [.19,rear[1],-.07,.032],[.24,rear[1],-.10,.032],[-rear[0],rear[1],rear[2],.024]
    ]),12)
    const antenna = group('Antenna'+suffix,body)
    antenna.position.copy(point(side*.308,.52,.123))
    if (shell) shell.userData.neck.head.attach(antenna)
    feelers.push(antenna)
    sweep(antenna,'Scape',cuticle,mirror([[0,0,0,.014],[.19,.067,.048,.009],[.283,.117,.089,.013],[.367,.225,.108,.008],[.408,.304,.107,.012]]))
    for(let i=0;i<4;i++){
      const x=.374+.011*i,y=.241+.021*i
      sweep(antenna,'Lamella',cuticle,mirror([[x,y,.108,.01],[x-.029,y+.018,.115,.008],[x-.046,y+.022,.128,.002]]),8)
    }
    for (const row of [-1,0,1]) {
      const name = ['Front','Middle','Rear'][row+1]+suffix
      const thigh = group('Femur '+name)
      const shin = group('Tibia '+name)
      const foot = group('Tarsus '+name)
      const toes = group('Ankle '+name)
      // Limb-local +Y in Three.js follows the line between solver joints.
      sweep(thigh,'Femur',cuticle,[[0,0,0,.037],[0,0,.09,.049],[0,0,.28,.041],[0,0,.438,.025],[0,0,.49,.03]],12)
      sweep(thigh,'Chestnut marking',amber,[[0,0,.104,.049],[0,0,.186,.048],[0,0,.287,.042],[0,0,.36,.034]],12)
      oval(shin,'Knee',cuticle,[0,0,0],.034,.034,.034)
      sweep(shin,'Tibia',cuticle,[[0,0,0,.022],[.012,0,.14,.019],[.013,0,.35,.024],[0,0,.457,.032],[0,0,.48,.019]],12)
      for(const h of [.27,.356,.423,.46]){
        sweep(shin,'Spur',cuticle,[[.014,0,h,.012],[.054,0,h+.036,.001]],7)
      }
      for(let i=0;i<4;i++){
        const start=i*.037
        sweep(toes,'Tarsomere',cuticle,[[0,0,start,.012],[0,0,start+.032,.017],[0,0,start+.04,.009]],8)
      }
      for(const fork of [-1,1]){
        // Keep the root at the tarsus and hook the pointed end down to the bark.
        sweep(foot,'Claw',cuticle,[
          [0,0,.006,.013],
          [side*.032,fork*.009,.043,.011],
          [side*.059,fork*.014,.034,.009],
          [side*.083,fork*.023,.015,.005],
          [side*.076,fork*.029,.001,.001]
        ],8)
      }
      // Both beetles share the oval cross sections from the unicorn rig.
      shin.scale.set(1.18, 1, .65)
      thigh.scale.set(1.18 * .8, 1, .65 * .8)
      toes.scale.set(.8, 1, .8)
      limbs.push({thigh,shin,toes,foot})
    }
  }
  return {body,shell,feelers,limbs}
}

function poseStagLeg(part, leg) {
  function connect(segment, start, end, length) {
    const direction = end.clone().sub(start)
    segment.position.copy(start)
    segment.scale.y = direction.length() / length
    segment.quaternion.setFromUnitVectors(segment.up, direction.normalize())
  }
  connect(part.thigh, leg.hip, leg.joint, .49)
  part.thigh.rotateY(Math.PI / 2)
  connect(part.shin, leg.joint, leg.ankle, .48)
  connect(part.toes, leg.ankle, leg.foot, .151)

  // Rotate around vertical first so the paired hooks keep their downward curl.
  const target = leg.tip.clone().sub(leg.foot)
  const horizontal = Math.sqrt(target.lengthSq() - .001**2)
  const yaw = Math.atan2(-leg.side*target.z, leg.side*target.x)
  part.foot.position.copy(leg.foot)
  part.foot.scale.x = horizontal / .076
  part.foot.quaternion.setFromAxisAngle(part.foot.up, yaw)
  const source = new THREE.Vector3(leg.side*horizontal,.001,0).applyQuaternion(part.foot.quaternion)
  const tilt = new THREE.Quaternion().setFromUnitVectors(source.normalize(),target.normalize())
  part.foot.quaternion.premultiply(tilt)
}
if (typeof module !== 'undefined') module.exports = {createStag,poseStagLeg}
