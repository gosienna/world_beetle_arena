// Draws the beetle fight and reads the player's keys. The rules live in duel.js.
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(47, innerWidth / innerHeight, .025, 70)
// Draws with WebGPU, or with WebGL 2 where the browser has no WebGPU.
const renderer = new THREE.WebGPURenderer({antialias: true})
document.body.append(renderer.domElement)
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
onresize = () => {
  // In a wide window the scene makes room for the open tuning panel, so it does not cover the beetles.
  const beside = innerWidth > 900 && !document.getElementById('tuning').hidden ? 400 : 0, width = innerWidth - beside
  document.body.style.setProperty('--beside', beside + 'px')
  renderer.setSize(width, innerHeight)
  camera.aspect = width / innerHeight
  camera.updateProjectionMatrix()
}
onresize()
scene.background = new THREE.Color(0xb8c48e)
// Fog and transparency blend in linear light, which favors the lighter color.
scene.fog = new THREE.FogExp2(0xa9ad87, .053)
scene.add(new THREE.HemisphereLight(0xe8f4ff, 0x836551, 1.32))
const sun = new THREE.DirectionalLight(0xffdeb1, 3.3)
sun.castShadow = true
Object.assign(sun.shadow.camera, {left: -6, right: 6, top: 6, bottom: -6, near: .1, far: 30})
sun.shadow.mapSize.set(1536, 1536)
sun.shadow.normalBias = .008
const rim = new THREE.DirectionalLight(0xb3deff, 1.15)
rim.position.set(-3, 2, -4)
scene.add(sun, sun.target, rim, Bark.createMesh(THREE))
const [ringX, ringZ] = duelRules.center
sun.target.position.set(ringX, Bark.ground(ringX, ringZ), ringZ)
sun.position.copy(sun.target.position).add(new THREE.Vector3(9, 5, -3))

// A pale band painted on the bark marks the ring. It is built again when the panel changes the radius.
const ring = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({color: 0xfff1ad, transparent: true, opacity: .62, side: THREE.DoubleSide}))
let ringRadius
function drawRing() {
  if (ringRadius === duelRules.radius) return
  ringRadius = duelRules.radius
  const steps = 720, vertices = [], indices = []
  for (let i = 0; i <= steps; i++) for (const edge of [-.035, .035]) {
    const angle = i / steps * 2 * Math.PI, radius = ringRadius + edge
    const x = ringX + radius * Math.cos(angle), z = ringZ + radius * Math.sin(angle)
    vertices.push(x, Bark.ground(x, z) + .025, z)
    if (i < steps && edge < 0) indices.push(2*i, 2*i+2, 2*i+1, 2*i+1, 2*i+2, 2*i+3)
  }
  ring.geometry.dispose()
  ring.geometry = new THREE.BufferGeometry()
  ring.geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  ring.geometry.setIndex(indices)
}
scene.add(ring)

// Metal and polish show little but reflections, so the golden, Christmas, Chilean stag and Atlas beetles need surroundings: a bright sky, a low sun, dark trees and bark below.
function createSurroundings() {
  const surroundings = new THREE.Scene()
  const {positionGeometry, normalize, atan, sin, mix, smoothstep, dot, vec3} = THREE.TSL
  const way = normalize(positionGeometry), around = atan(way.z, way.x)
  const trees = sin(around.mul(5)).mul(.1).add(sin(around.mul(13).add(1)).mul(.06)).add(.16)
  let color = mix(vec3(1.15, 1.15, .95), vec3(.5, .56, .62), smoothstep(.15, .95, way.y))
  color = mix(vec3(.1, .12, .05), color, smoothstep(trees.sub(.05), trees.add(.05), way.y))
  color = mix(vec3(.16, .1, .06), color, smoothstep(-.08, .02, way.y))
  color = color.add(vec3(14, 10.5, 6.5).mul(smoothstep(.95, .99, dot(way, normalize(vec3(9, 5, -3))))))
  const material = new THREE.MeshBasicNodeMaterial({side: THREE.BackSide})
  material.colorNode = color
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), material)
  surroundings.add(sky)
  const generator = new THREE.PMREMGenerator(renderer)
  const {texture} = generator.fromScene(surroundings, .02)
  generator.dispose()
  sky.geometry.dispose()
  sky.material.dispose()
  return texture
}

// All species share the leg model. The two fighters are always of different species, so one model of each is enough.
const models = {}
for (const [species, limbStyle, createShell] of [
  ['stag', {}],
  ['unicorn', {shelled: false}, () => createBeetleShell(THREE, unicornModel, 'Unicorn beetle', necks.unicorn)],
  ['golden', {shelled: false, legColor: 0x6b3413, markingColor: 0x9a5a1e}, () => createBeetleShell(THREE, goldenModel, 'Golden beetle', necks.golden, {
    metallic: true, metalness: 1, roughness: 1, color: 0xffdca0, clearcoat: .4, clearcoatRoughness: .12
  })],
  ['christmas', {shelled: false, legColor: 0x4a2414, markingColor: 0x8f4a1a}, () => createBeetleShell(THREE, christmasModel, 'Christmas beetle', necks.christmas, {
    roughness: .8, metalness: .2, clearcoat: .4, clearcoatRoughness: .16, envMapIntensity: .55
  })],
  ['hercules', {shelled: false, legColor: 0x17161a, markingColor: 0x17161a}, () => createBeetleShell(THREE, herculesModel, 'Hercules beetle', necks.hercules)],
  ['cyclommatus', {shelled: false, legColor: 0x3d2512, markingColor: 0x94642a}, () => createBeetleShell(THREE, cyclommatusModel, 'Cyclommatus beetle', necks.cyclommatus)],
  ['antler', {shelled: false, legColor: 0x35110f, markingColor: 0x8a3a16}, () => createBeetleShell(THREE, antlerModel, 'Antler horn beetle', necks.antler, {roughness: 1})],
  ['chilean', {shelled: false, legColor: 0x1c3a30, markingColor: 0xa84e18}, () => createBeetleShell(THREE, chileanModel, 'Chilean stag beetle', necks.chilean, {
    metallic: true, metalness: 1, roughness: 1, clearcoat: .3, clearcoatRoughness: .16, envMapIntensity: .8
  })],
  ['weevil', {shelled: false, legColor: 0x17151a, markingColor: 0x2a1512}, () => createBeetleShell(THREE, weevilModel, 'Long-armed weevil', necks.weevil, {roughness: 1})],
  ['goliath', {shelled: false, legColor: 0x131216, markingColor: 0x2c1013}, () => createBeetleShell(THREE, goliathModel, 'Goliath beetle', necks.goliath, {roughness: 1})],
  ['titan', {shelled: false, legColor: 0x14161c, markingColor: 0x1b1a20}, () => createBeetleShell(THREE, titanModel, 'Titan beetle', necks.titan, {roughness: 1})],
  ['chafer', {shelled: false, legColor: 0x1b1313, markingColor: 0x2a1a15}, () => createBeetleShell(THREE, chaferModel, "Macleay's long-armed chafer", necks.chafer, {roughness: 1})],
  ['atlas', {shelled: false, legColor: 0x121317, markingColor: 0x15161b}, () => createBeetleShell(THREE, atlasModel, 'Atlas beetle', necks.atlas, {
    roughness: 1.4, metalness: .3, clearcoat: .3, clearcoatRoughness: .2, envMapIntensity: .6
  })],
  ['heliocopris', {shelled: false, legColor: 0x191a1d, markingColor: 0x2a2119}, () => createBeetleShell(THREE, heliocoprisModel, 'Heliocopris beetle', necks.heliocopris, {roughness: 1})],
  ['neptune', {shelled: false, legColor: 0x141519, markingColor: 0x141519}, () => createBeetleShell(THREE, neptuneModel, 'Neptune beetle', necks.neptune)]
]) {
  const stag = createStag(THREE, limbStyle)
  const shell = createShell ? createShell() : stag.shell
  const body = createShell ? shell : stag.body
  const group = new THREE.Group()
  group.add(body)
  for (const part of stag.limbs) group.add(part.thigh, part.shin, part.toes, part.foot)
  scene.add(group)
  models[species] = {group, body, shell, limbs: stag.limbs, feelers: createShell ? shell.userData.neck.feelers : stag.feelers}
}

// The contact view draws every capsule, and a dot where two of them touch.
const contactView = new THREE.Group()
contactView.visible = false
scene.add(contactView)
const viewColors = [0x46fff6, 0xff9c21]
const dots = Array.from({length: 12}, () => {
  const dot = new THREE.Mesh(new THREE.SphereGeometry(.035, 12, 8), new THREE.MeshBasicMaterial({color: 0xff2f4f, depthTest: false}))
  dot.renderOrder = 2
  return dot
})
let capsuleMeshes = []
function buildContactView() {
  for (const mesh of capsuleMeshes.flat()) mesh.geometry.dispose()
  contactView.clear()
  contactView.add(...dots)
  capsuleMeshes = duel.fighters.map((fighter, i) => {
    const material = new THREE.MeshBasicMaterial({color: viewColors[i], wireframe: true, transparent: true, opacity: .2})
    return fighter.capsules.map(({rest, radius}) => {
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, rest[0].distanceTo(rest[1]), 4, 10), material)
      contactView.add(mesh)
      return mesh
    })
  })
}
function drawContacts() {
  duel.fighters.forEach((fighter, i) => fighter.capsules.forEach(({a, b}, j) => {
    const mesh = capsuleMeshes[i][j]
    mesh.position.copy(a).lerp(b, .5)
    mesh.quaternion.setFromUnitVectors(mesh.up, b.clone().sub(a).normalize())
  }))
  dots.forEach((dot, i) => {
    dot.visible = i < duel.contacts.length
    if (dot.visible) dot.position.copy(duel.contacts[i].point)
  })
}

// A bar over each beetle fills while it stores strength and drains as the charge runs. While it carries its rival, the bar is blue and shows its grip power. A ring marks a defender.
const cues = [0, 1].map(() => {
  const bar = new THREE.Group()
  const strip = (color, opacity, order) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({color, opacity, transparent: true, depthTest: false, fog: false}))
    mesh.renderOrder = order
    bar.add(mesh)
    return mesh
  }
  strip(0x102317, .92, 3).scale.set(.86, .11, 1)
  const fill = strip(0xffb52e, 1, 4)
  // Stamina has its own bar, which always shows.
  const energy = new THREE.Group()
  const back = strip(0x102317, .92, 3), left = strip(0x7be05a, 1, 4)
  back.scale.set(.86, .09, 1)
  energy.add(back, left)
  scene.add(energy)
  const guard = new THREE.Mesh(new THREE.TorusGeometry(1.15, .022, 8, 64), new THREE.MeshBasicMaterial({color: 0x7fe9ff, transparent: true, opacity: .77}))
  scene.add(bar, guard)
  return {bar, fill, guard, energy, left}
})
function drawCues() {
  duel.fighters.forEach((fighter, i) => {
    const {bar, fill, guard, energy, left} = cues[i], {walker, windup, charge, strength, broken, carry, gripPower} = fighter
    const full = THREE.MathUtils.lerp(...duelRules.chargeTime, strength)
    const level = carry > 0 ? gripPower : charge > 0 ? strength * charge / full : broken > 0 ? 1 : windup
    // A broken charge blinks out.
    bar.visible = level > 0 && (!broken || broken > duelRules.breakRecovery - .5 && Math.floor(broken * 12) % 2 === 0)
    bar.position.copy(walker.p).y += .85
    bar.quaternion.copy(camera.quaternion)
    bar.scale.setScalar(.65)
    fill.scale.set(Math.max(.001, .8 * level), .06, 1)
    fill.position.x = -.4 + .4 * level
    fill.material.color.setHex(carry > 0 ? 0x5fb4ff : charge > 0 || broken > 0 || windup > .85 ? 0xff5a2e : 0xffb52e)
    const {stamina, tired} = fighter
    energy.position.copy(walker.p).y += .76
    energy.quaternion.copy(camera.quaternion)
    energy.scale.setScalar(.65)
    left.scale.set(Math.max(.001, .8 * stamina), .045, 1)
    left.position.x = -.4 + .4 * stamina
    left.material.color.setHex(tired ? 0xff5a2e : stamina < .3 ? 0xffb52e : 0x7be05a)
    // The ring blinks during the last second.
    const remaining = duelRules.hold.time - fighter.held
    guard.visible = fighter.defending && (remaining > 1 || Math.floor(remaining * 10) % 2 === 0)
    // Keep the ring near the ground, below the body.
    guard.position.set(0, -.2, 0).applyQuaternion(walker.q).add(walker.p)
    guard.quaternion.copy(walker.q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), Math.PI / 2))
  })
}

const element = id => document.getElementById(id)
const beetleChoice = element('beetle'), rivalChoice = element('rival')
const keys = new Set()
// `mode` is 'solo' against the computer, 'host' for the player who opened the room and 'guest' for the one who joined.
// `me` is the fighter this player controls.
let mode = 'solo', me = 0, remote, playback, sent, lastSent = 0, rounds = 0
const view = {settled: false, fixed: false}
let duel, charging = false, holding = false, dashing = false, lifting = false, slow = false
// The panel that changes duelRules. It loads saved changes before the first round starts.
const tuningPanel = createTuningPanel(element('tuning'), element('tune'), {changed: drawRing, opened: onresize})
drawRing()
// In practice the rival stands still, so moves can be tried in peace.
let practice = false
// Closer or farther than the camera would stand by itself, set with - and =, or the mouse wheel.
let zoom = 1, time = 0, round
function restart(species = [beetleChoice.value, rivalChoice.value]) {
  duel = new Duel(Bark.ground, species)
  for (const [species, {group}] of Object.entries(models)) group.visible = duel.species.includes(species)
  element('jaw-keys').hidden = !necks[duel.species[me]].jaw
  buildContactView()
  noticeRound()
}
// Each round starts with new walkers and the camera already in place.
function noticeRound() {
  if (round === duel.fighters) return
  round = duel.fighters
  rounds++
  view.settled = false
}
// With the keyboard alone, A, W and D take over from the mouse buttons, so walking and the head move to other keys.
const layouts = {
  keyboard: {
    up: 'ArrowUp', left: 'ArrowLeft', down: 'ArrowDown', right: 'ArrowRight',
    headUp: 'KeyI', headLeft: 'KeyJ', headDown: 'KeyK', headRight: 'KeyL',
    charge: 'KeyA', lift: 'KeyW', hold: 'KeyD'
  },
  mouse: {
    up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD',
    headUp: 'ArrowUp', headLeft: 'ArrowLeft', headDown: 'ArrowDown', headRight: 'ArrowRight'
  }
}
let layoutName = 'keyboard', layout = layouts[layoutName]
function showKeys() {
  const keyboard = layoutName === 'keyboard'
  element('layout').textContent = keyboard ? 'Controls: keyboard only' : 'Controls: mouse and keyboard'
  element('keyboard-keys').hidden = !keyboard
  element('mouse-keys').hidden = keyboard
  element('move-keys').textContent = view.fixed ? (keyboard ? '← ↑ ↓ →' : 'W A S D') + '　Move' :
    keyboard ? '→　Toward the rival　 ·　 ←　Back away　 ·　 ↑ ↓　Sidestep' : 'D　Toward the rival　 ·　 A　Back away　 ·　 W S　Sidestep'
}
function switchLayout() {
  letGo()
  layoutName = layoutName === 'keyboard' ? 'mouse' : 'keyboard'
  layout = layouts[layoutName]
  showKeys()
}
element('layout').onclick = e => {
  e.target.blur()
  switchLayout()
}
showKeys()
function setPractice(on) {
  practice = on
  element('practice').textContent = on ? 'Fight the computer' : 'Practice moves'
  restart()
}
// Each player picks their own view, also online.
function switchView() {
  view.fixed = !view.fixed
  element('view').textContent = view.fixed ? 'View: fixed angle' : 'View: from the side'
  showKeys()
}
element('view').onclick = e => {
  e.target.blur()
  switchView()
}
element('practice').onclick = e => {
  e.target.blur()
  setPractice(!practice)
}
// The two beetles must differ. Picking the one the other menu has swaps them.
let chosen = [beetleChoice.value, rivalChoice.value]
for (const [choice, otherChoice, i] of [[beetleChoice, rivalChoice, 0], [rivalChoice, beetleChoice, 1]]) choice.onchange = () => {
  if (choice.value === otherChoice.value) otherChoice.value = chosen[i]
  chosen = [beetleChoice.value, rivalChoice.value]
  choice.blur()
  restart()
}
restart()

function play(newMode) {
  mode = newMode
  me = mode === 'guest' ? 1 : 0
  tuningPanel.lock(mode !== 'solo')
  slow = dashing = lifting = false
  rounds = 0
  remote = new RemoteControls()
  playback = new Playback()
  remote.lastArrival = playback.lastArrival = performance.now()
  sent = {order: 0, dashes: 0, lifts: 0, drops: 0, dash: [0, 1]}
  // The room creator picks the beetles.
  beetleChoice.disabled = rivalChoice.disabled = mode === 'guest'
  element('solo-keys').hidden = element('practice').hidden = mode !== 'solo'
  element('restart-key').hidden = mode === 'guest'
  setPractice(false)
  // The first snapshot sets up the guest's round, beetles included.
  if (mode === 'guest') rounds = 0
}

// The panel under the title opens, joins and leaves rooms.
const showRoom = (text, {open = false, link = false} = {}) => {
  element('room-text').textContent = text
  element('room-choices').hidden = open
  element('leave').hidden = !open
  element('copy').hidden = !link
}
let roomLink = ''
const online = new Online({
  status: text => showRoom(text, {open: true, link: online.role === 'host'}),
  room: code => {
    roomLink = location.href.split('#')[0] + '#room=' + code
    const local = ['localhost', '127.0.0.1'].includes(location.hostname) ? ' This link only works on this computer.' : ''
    showRoom(`Room ${code}. Send the link or the code to the other player.${local}`, {open: true, link: true})
  },
  joined: () => {
    showRoom('Playing online', {open: true})
    play(online.role)
  },
  message: data => {
    const now = performance.now()
    if (mode === 'host' && data.type === 'controls') remote.receive(data, now)
    if (mode === 'guest' && data.type === 'state') playback.add(data, now)
  },
  ended: reason => {
    history.replaceState(null, '', location.pathname + location.search)
    showRoom(reason)
    if (mode !== 'solo') play('solo')
  }
})
element('create').onclick = e => {
  e.target.blur()
  online.host()
  showRoom('Opening a room…', {open: true})
}
element('join').onsubmit = e => {
  e.preventDefault()
  const code = cleanRoomCode(element('code').value)
  if (code.length < 5) return showRoom('A room code has 5 letters or digits.')
  document.activeElement.blur()
  online.join(code)
}
element('copy').onclick = async e => {
  e.target.blur()
  try {
    await navigator.clipboard.writeText(roomLink)
    e.target.textContent = 'Copied'
    setTimeout(() => e.target.textContent = 'Copy link', 1500)
  } catch { showRoom(roomLink, {open: true, link: true}) }
}
element('leave').onclick = e => {
  e.target.blur()
  online.end('')
}
// Tell the other player at once instead of leaving them to wait for the connection to time out.
addEventListener('pagehide', () => { if (online.role) online.end('') })
function joinFromLink() {
  const code = cleanRoomCode(new URLSearchParams(location.hash.slice(1)).get('room') || '')
  if (code.length === 5) online.join(code)
}
addEventListener('hashchange', joinFromLink)

function sendControls(now) {
  lastSent = now
  sent.order++
  online.send({type: 'controls', ...sent, round: playback.snapshots[0]?.round, ...controls(), dash: sent.dash})
}

onkeydown = e => {
  // Browser shortcuts are not moves. On a Mac, a letter pressed with Command never reports its release.
  if (e.target.closest?.('select, input') || e.metaKey || e.ctrlKey) return
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault()
  keys.add(e.code)
  if (e.code === 'Minus') zoomBy(1.06)
  if (e.code === 'Equal') zoomBy(1 / 1.06)
  if (e.repeat) return
  if (e.code === layout.charge) charging = true
  if (e.code === layout.hold) holding = true
  if (e.code === layout.lift) lifting = true
  if (e.code === 'KeyM') switchLayout()
  if (e.code === 'Space') dashing = true
  if (e.code === 'KeyE') lifting = true
  if (e.code === 'KeyF') contactView.visible = !contactView.visible
  // Slow motion would slow the other player too.
  if (e.code === 'KeyT' && mode === 'solo') slow = !slow
  if (e.code === 'KeyV') switchView()
  if (e.code === 'KeyP' && mode === 'solo') setPractice(!practice)
  if (e.code === 'KeyG') tuningPanel.toggle()
  if (e.code === 'KeyR' && mode !== 'guest') restart()
}
onkeyup = e => {
  keys.delete(e.code)
  if (e.code === layout.charge) charging = false
  if (e.code === layout.hold) holding = false
}
// Forget everything that is pressed, when the window loses focus or the controls change.
function letGo() {
  keys.clear()
  charging = holding = false
  // This is not a release, so it must not launch a charge.
  duel.fighters[me].windup = 0
  if (mode === 'guest') {
    sent.drops++
    // A hidden window draws no more frames, so send this now.
    sendControls(performance.now())
  }
}
onblur = letGo
// The left button charges, the right one holds ground and pressing the wheel lifts. E lifts too, for trackpads.
// Mouse events report each button, even while another is down. On a Mac, Control with a click counts as the right button.
let holdButton = 2
onmousedown = e => {
  if (layoutName !== 'mouse' || e.target.closest?.('a, select, input, button')) return
  if (e.button === 1) {
    // Keep the browser from starting its own scrolling.
    e.preventDefault()
    lifting = true
  }
  if (e.button === 2 || e.button === 0 && e.ctrlKey) {
    holding = true
    holdButton = e.button
  } else if (e.button === 0) charging = true
}
onmouseup = e => {
  if (layoutName !== 'mouse') return
  if (holding && e.button === holdButton) holding = false
  else if (e.button === 0) charging = false
}
oncontextmenu = e => e.preventDefault()
const zoomBy = factor => zoom = THREE.MathUtils.clamp(zoom * factor, .5, 1.7)
onwheel = e => { if (layoutName === 'mouse') zoomBy(Math.exp(e.deltaY * .001)) }

const held = (plus, minus) => keys.has(plus) - keys.has(minus)
// Your beetle faces the rival by itself, and the walking keys move it as seen on the screen. In the side view it stands on
// the left, so right walks toward the rival. Returns the pressed direction as a world heading, or null.
function pressedHeading() {
  const right = held(layout.right, layout.left), up = held(layout.up, layout.down)
  if (!right && !up) return null
  const {walker, carry} = duel.fighters[me]
  // A carried rival turns along, so go by the beetle's own heading instead of chasing it.
  const toRival = carry ? walker.yaw : headingTo(walker.p, duel.fighters[1 - me].walker.p)
  const intoPicture = view.fixed ? me * Math.PI : toRival + Math.PI / 2
  return intoPicture - Math.atan2(right, up)
}
function walkControls() {
  const {walker, carry} = duel.fighters[me], pressed = pressedHeading()
  const facing = carry ? walker.yaw : headingTo(walker.p, duel.fighters[1 - me].walker.p)
  const still = {drive: 0, turn: 0, strafe: 0, heading: facing, aim: true}
  if (pressed === null) return still
  const side = turnBetween(facing, pressed), ahead = Math.cos(side)
  // With a rival in the air, turn a little at a time while walking, or back straight up.
  if (carry) return ahead < -.5 ? {...still, drive: -1} : {...still, drive: 1, heading: facing + THREE.MathUtils.clamp(side, -.4, .4)}
  return {...still, drive: Math.abs(ahead) < 1e-6 ? 0 : ahead, strafe: -Math.sin(side)}
}
// The pressed direction as the beetle's own [right, forward].
function dashDirection() {
  const pressed = pressedHeading()
  if (pressed === null) return [0, 1]
  const angle = pressed - duel.fighters[me].walker.yaw
  return [-Math.sin(angle), Math.cos(angle)]
}
const controls = () => ({
  ...walkControls(),
  windup: charging, defend: holding, dash: dashing && dashDirection(), lift: lifting,
  look: {lift: held(layout.headUp, layout.headDown), turn: held(layout.headLeft, layout.headRight), jaw: held('KeyQ', 'KeyC')}
})

// Run the fight in this browser, for a solo player or a room creator.
function runFight(dt) {
  pending += dt
  const step = 1/120
  while (pending >= step) {
    duel.step(step, controls(), mode === 'host' ? remote.next(duel.fighters[1], rounds) : practice ? restControls() : null)
    dashing = lifting = false
    noticeRound()
    pending -= step
  }
}

// Draw the fight that runs in the room creator's browser, and send this player's controls there.
function followFight(now) {
  if (dashing) {
    dashing = false
    sent.dashes++
    sent.dash = dashDirection()
  }
  if (lifting) {
    lifting = false
    sent.lifts++
  }
  const pair = playback.at(now)
  if (!pair) return
  const [from, to, share] = pair
  if (from.round !== rounds) {
    if (from.species.join() !== duel.species.join()) restart(from.species)
    chosen = [duel.species[me], duel.species[1 - me]]
    ;[beetleChoice.value, rivalChoice.value] = chosen
    rounds = from.round
    view.settled = false
  }
  duel.score = from.score
  duel.winner = from.winner
  duel.fighters.forEach((fighter, i) => {
    placeFighter(fighter, from.fighters[i], to.fighters[i], share)
    placeCapsules(fighter.capsules, fighter.walker)
  })
  const [first, second] = duel.fighters
  duel.contacts = contactView.visible ? findContacts(first.capsules, second.capsules, first.walker.p.clone().sub(second.walker.p).setY(0).normalize()) : []
}

// Both views look at the point between the beetles and stand far enough away to show both.
// The side view keeps the player on the left and turns as they circle each other. The fixed view looks down from behind
// the player's starting side and never turns.
function moveCamera(dt) {
  const player = duel.fighters[me].walker.p, rival = duel.fighters[1 - me].walker.p
  const middle = player.clone().lerp(rival, .5), gap = Math.hypot(player.x - rival.x, player.z - rival.z)
  const upright = Math.tan(camera.fov * Math.PI / 360), sideways = upright * camera.aspect
  // The angle around the vertical axis. From the side it is a quarter turn from the line between the beetles.
  const angle = view.fixed ? me * Math.PI : headingTo(player, rival) + Math.PI / 2
  const pitch = view.fixed ? .72 : .3
  let distance = Math.max(4.2, (gap / 2 + 1.7) / sideways)
  if (view.fixed) {
    // Half of the gap across the picture and into it. The nearer beetle needs the most room.
    const across = Math.abs(player.x - rival.x) / 2, deep = Math.abs(player.z - rival.z) / 2
    distance = Math.max(5, (across + 1.6) / sideways + deep * Math.cos(pitch), (deep * Math.sin(pitch) + 1.35) / upright + deep * Math.cos(pitch))
  }
  if (!view.settled) Object.assign(view, {settled: true, middle, distance, angle, pitch})
  else {
    const ease = rate => 1 - Math.exp(-rate * dt)
    view.middle.lerp(middle, ease(7))
    view.distance += (distance - view.distance) * ease(4)
    view.pitch += (pitch - view.pitch) * ease(5)
    // Beetles right on top of each other have no clear line between them. Limit the speed, so a dash past the rival does not whip the view.
    if (view.fixed || gap > .6) view.angle += THREE.MathUtils.clamp(turnBetween(view.angle, angle) * ease(5), -2.2 * dt, 2.2 * dt)
  }
  const level = Math.cos(view.pitch)
  camera.position.set(Math.sin(view.angle) * level, Math.sin(view.pitch), Math.cos(view.angle) * level).multiplyScalar(view.distance * zoom).add(view.middle)
  camera.position.y = Math.max(camera.position.y, Bark.ground(camera.position.x, camera.position.z) + .4)
  camera.lookAt(view.middle.x, view.middle.y + .1, view.middle.z)
}

let previous = performance.now(), pending = 0
function frame(now) {
  // A frame's timestamp can lie just before the last one, and time must never run backward.
  const dt = THREE.MathUtils.clamp((now - previous) / 1000, 0, .06) * (slow ? .22 : 1)
  previous = now
  time += dt
  // Stop the fight while nothing arrives from the other player, for example when their window is hidden.
  const waiting = mode !== 'solo' && now - (mode === 'host' ? remote : playback).lastArrival > 1500
  if (mode === 'guest') followFight(now)
  else if (!waiting) runFight(dt)
  // Fast displays draw more often than the other player needs.
  if (mode !== 'solo' && now - lastSent > 15) {
    if (mode === 'guest') sendControls(now)
    else {
      lastSent = now
      online.send(packDuel(duel, now, rounds))
    }
  }
  duel.fighters.forEach(({walker}, i) => {
    const {body, shell, limbs, feelers} = models[duel.species[i]]
    body.position.copy(walker.p)
    body.quaternion.copy(walker.q)
    poseNeck(shell, walker.neckAngles)
    poseFeelers(feelers, walker.neck, time)
    walker.legs.forEach((leg, j) => poseStagLeg(limbs[j], leg))
  })
  if (contactView.visible) drawContacts()

  moveCamera(dt)
  drawCues()

  const {windup, charge, recovery, broken, defending, held: heldTime, holdWait, dashWait} = duel.fighters[me]
  element('score').textContent = [duel.score[me], duel.score[1 - me]].join(' · ')
  element('charge').textContent = broken > 0 ? 'Charge broke' : charge > 0 ? 'Charging' : windup ? 'Strength ' + Math.round(windup * 100) + '%' : recovery > 0 ? 'Catching breath' : layoutName === 'keyboard' ? 'Hold A to charge' : 'Hold left mouse to charge'
  element('hold').textContent = defending ? 'Holding ground · ' + (duelRules.hold.time - heldTime).toFixed(1) + ' s' : holdWait > 0 ? 'Hold ready in ' + holdWait.toFixed(1) + ' s' : 'Hold ready'
  element('dash').textContent = dashWait > 0 ? 'Dash recovering' : 'Dash ready'
  const {stamina, tired} = duel.fighters[me]
  element('stamina').textContent = tired ? 'Out of stamina · walk only' : 'Stamina ' + Math.round(stamina * 100) + '%'
  element('stamina').classList.toggle('tired', Boolean(tired))
  // Nothing else is ready while the beetle is tired.
  for (const id of ['charge', 'hold', 'dash']) element(id).hidden = Boolean(tired)
  element('lift').hidden = Boolean(tired) && !duel.fighters[me].carry && !duel.fighters[me].lifted
  const {attack, stuck, liftWait, carry, lifted} = duel.fighters[me]
  const gripLeft = 'grip ' + Math.ceil(duel.fighters[lifted ? 1 - me : me].gripPower * 100) + '%'
  element('lift').textContent = lifted ? (tired ? 'Lifted · too tired to break free · ' : `Lifted · tap ${layoutName === 'keyboard' ? 'W' : 'mouse wheel or E'} to break free · rival's `) + gripLeft : carry > 0 ? `Carrying your rival · ${gripLeft} · lift again to drop` : attack > 0 ? 'Lifting · lift again to stop' : stuck > 0 ? 'Missed the lift' : liftWait > 0 ? 'Lift ready in ' + liftWait.toFixed(1) + ' s' : stamina <= duelRules.stamina.lift ? 'Not enough stamina to lift' : 'Lift ready'
  element('banner').textContent = waiting ? 'Waiting for the other player' : duel.winner === null ? '' : duel.winner === me ? 'You win the round' : 'Your rival wins the round'
  element('status').textContent = [practice && 'Practice · the rival stands still', slow && '0.22×', contactView.visible && 'Touching parts · ' + duel.contacts.length].filter(Boolean).join('　')
  renderer.render(scene, camera)
  requestAnimationFrame(frame)
}
// The renderer has to find a graphics device before it can draw.
renderer.init().then(() => {
  const surroundings = createSurroundings()
  for (const species of ['golden', 'christmas', 'chilean', 'atlas']) models[species].shell.material.envMap = surroundings
  requestAnimationFrame(frame)
}).catch(error => {
  console.error(error)
  element('banner').textContent = 'This browser cannot draw the fight'
})
joinFromLink()
