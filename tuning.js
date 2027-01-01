// A panel that changes the numbers in duelRules while the fight runs, for testing.
// The part before createTuningPanel does not touch the page, so test-tuning.cjs can check it.
const tunedRules = typeof module === 'undefined' ? duelRules : require('./duel.js').duelRules

// Each row: path in duelRules, label, lowest, highest and step of the slider, unit. Typed numbers can go above the slider, but not below it.
// Divisors and durations stay above 0. The position of the ring is left out because the scene is built around it.
const tuningGroups = [
  ['Stamina · 1 is a full bar', [
    ['stamina.stand', 'Recovery while standing', 0, 1, .01, '/s'],
    ['stamina.walk', 'Recovery while walking', 0, 1, .01, '/s'],
    ['stamina.pause', 'Pause before recovery', 0, 3, .05, 's'],
    ['stamina.rested', 'Tired until back at', 0, 1, .01, ''],
    ['stamina.dash', 'Dash cost', 0, 1, .01, ''],
    ['stamina.charge', 'Full charge cost', 0, 1, .01, ''],
    ['stamina.hold', 'Hold ground cost', 0, 1, .01, '/s'],
    ['stamina.push', 'Blocked push cost', 0, 1, .01, '/s'],
    ['stamina.pushed', 'Pushed back cost', 0, 1, .01, '/unit'],
    ['stamina.lift', 'Lift catch cost', 0, .95, .01, ''],
    ['stamina.struggle', 'Cost of a try to break free', 0, 1, .01, '']
  ]],
  ['Grip · more grip moves less', [
    ['grip.stand', 'Standing', .05, 10, .05, ''],
    ['grip.push', 'Extra while pushing', 0, 10, .05, ''],
    ['grip.store', 'Storing strength', .05, 10, .05, ''],
    ['grip.charge.0', 'Extra, weakest charge', 0, 30, .1, ''],
    ['grip.charge.1', 'Extra, full charge', 0, 30, .1, ''],
    ['grip.defend', 'Holding ground', .05, 2000, .05, ''],
    ['grip.lift', 'Lifting, or stuck', .05, 10, .05, '']
  ]],
  ['Lift', [
    ['lift.lower', 'Preparation, head lowers', .05, 2, .01, 's'],
    ['lift.snap', 'Snap', .05, 1, .01, 's'],
    ['lift.stuck', 'Stuck after a miss', 0, 3, .05, 's'],
    ['lift.wait', 'Wait for the next lift', 0, 5, .05, 's'],
    ['lift.pace', 'Walking speed', 0, 2, .01, '×'],
    ['lift.agility', 'Turning speed', .05, 2, .01, '×'],
    ['lift.fall', 'Drop time', .05, 1, .01, 's'],
    ['lift.toss', 'Drop distance', 0, 2, .05, 'units'],
    ['lift.neckPace', 'Head speed', .1, 6, .1, '×'],
    ['lift.stance.low', 'Body height, lowering', -.05, .4, .005, 'units'],
    ['lift.stance.high', 'Body height, carrying', -.05, .4, .005, 'units'],
    ['lift.tilt', 'Tilt of the lifted rival', -1, 1, .01, 'rad']
  ]],
  ['Grip power · 1 when caught, 0 breaks the lift', [
    ['gripPower.drain', 'Drain while carrying', 0, 2, .01, '/s'],
    ['gripPower.struggle', 'Lost per try to break free', 0, 1, .01, '']
  ]],
  ['Lift by species', Object.keys(tunedRules.lift.pose).flatMap(species => {
    const name = species[0].toUpperCase() + species.slice(1)
    return [
      [`lift.pose.${species}.lunge`, name + ' lunge', 0, 2, .05, 'units'],
      [`lift.pose.${species}.low`, name + ' head, lowering', -2, 1, .05, ''],
      [`lift.pose.${species}.high`, name + ' head, carrying', -1, 1, .05, ''],
      [`lift.pose.${species}.open`, name + ' jaws, open', 0, 2, .05, '']
    ]
  })],
  ['Charge', [
    ['windupTime', 'Time to full strength', .1, 5, .05, 's'],
    ['windupPace', 'Walking speed, storing', 0, 1, .01, '×'],
    ['breakRecovery', 'Recovery after a break', 0, 5, .05, 's'],
    ['recovery', 'Wait for the next charge', 0, 5, .05, 's'],
    ['chargeTime.0', 'Duration, weakest', .1, 2, .01, 's'],
    ['chargeTime.1', 'Duration, full', .1, 2, .01, 's'],
    ['leap.distance.0', 'Leap distance, weakest', 0, 4, .05, 'units'],
    ['leap.distance.1', 'Leap distance, full', 0, 4, .05, 'units'],
    ['leap.height.0', 'Leap height, weakest', 0, 1.5, .01, 'units'],
    ['leap.height.1', 'Leap height, full', 0, 1.5, .01, 'units'],
    ['swing.forwardTime', 'Forward swing time', .05, 1, .01, 's'],
    ['swing.back', 'Rock back distance', 0, .6, .01, 'units'],
    ['swing.ahead', 'Swing ahead distance', 0, .6, .01, 'units'],
    ['swing.tilt', 'Body tilt', 0, .8, .01, 'rad'],
    ['swing.returnSpeed', 'Return speed', .1, 4, .1, 'units/s']
  ]],
  ['Hold ground', [
    ['hold.time', 'Longest hold', 0, 10, .1, 's'],
    ['hold.wait', 'Wait per second held', 0, 5, .05, 's'],
    ['defendTuck', 'Feet pulled in to', .3, 1, .01, '×'],
    ['stance.defend', 'Body height', -.05, .4, .005, 'units']
  ]],
  ['Dash and sidestep', [
    ['dash.distance', 'Dash distance', 0, 4, .05, 'units'],
    ['dash.time', 'Dash time', .05, 1, .01, 's'],
    ['dash.wait', 'Wait for the next dash', 0, 5, .05, 's'],
    ['sidestep', 'Sidestep speed', 0, 3, .05, 'units/s']
  ]],
  ['Body and contact', [
    ['stance.fight', 'Body height, fighting', -.05, .4, .005, 'units'],
    ['stance.crouch', 'Body height, crouching', -.05, .4, .005, 'units'],
    ['inertia', 'Resistance to twisting', .05, 5, .05, ''],
    ['maxPush', 'Fastest push apart', .1, 20, .1, 'units/s'],
    ['maxTwist', 'Fastest twist', 0, 20, .1, 'rad/s']
  ]],
  ['Ring and round', [
    ['radius', 'Ring radius', 2, 12, .1, 'units'],
    ['gap', 'Starting gap, next round', 2.5, 10, .1, 'units'],
    ['roundPause', 'Pause after a round', 0, 10, .1, 's']
  ]]
]

class Tuning {
  constructor(rules = tunedRules) {
    this.rules = rules
    this.fields = new Map(tuningGroups.flatMap(([, rows]) => rows).map(([path, , low]) => [path, {low, usual: this.get(path)}]))
  }

  get(path) { return path.split('.').reduce((part, key) => part[key], this.rules) }

  write(path, value) {
    const keys = path.split('.'), last = keys.pop()
    keys.reduce((part, key) => part[key], this.rules)[last] = value
  }

  // Some numbers limit each other: a charge has to outlast its swing, and both beetles have to start inside a ring that lies on the bark.
  limits(path) {
    const {chargeTime, swing, radius, gap} = this.rules
    let {low} = this.fields.get(path), high = Infinity
    if (path.startsWith('chargeTime.')) low = Math.max(low, swing.forwardTime + .05)
    if (path === 'swing.forwardTime') high = Math.min(...chargeTime) - .05
    if (path === 'radius') [low, high] = [Math.max(low, gap / 2 + .2), 12]
    if (path === 'gap') high = 2 * radius - .4
    return [low, high]
  }

  // Set a number as close to the request as its limits allow.
  set(path, value) {
    if (!Number.isFinite(value)) return
    const [low, high] = this.limits(path)
    this.write(path, +Math.min(high, Math.max(low, value)).toFixed(4))
  }

  // Numbers that limit each other have to change together, so check the limits only once all of them are in place.
  load(values) {
    const known = Object.entries(values || {}).filter(([path, value]) => this.fields.has(path) && Number.isFinite(value))
    for (const [path, value] of known) this.write(path, value)
    for (const [path, value] of known) this.set(path, value)
  }

  changed(path) { return this.get(path) !== this.fields.get(path).usual }
  changes() { return Object.fromEntries([...this.fields.keys()].filter(path => this.changed(path)).map(path => [path, this.get(path)])) }
  reset() { for (const [path, {usual}] of this.fields) this.write(path, usual) }
}

// Build the panel inside `root`. `changed` runs after every change, and `opened` after the panel opens or closes. Changes are kept in this browser.
// `lock` puts the usual numbers back while an online fight runs, since the other player's page has those.
function createTuningPanel(root, toggle, {changed, opened}) {
  const tuning = new Tuning(), storageKey = 'beetle-tuning', rows = new Map()
  let locked = false
  const add = (parent, tag, properties = {}) => {
    const node = Object.assign(document.createElement(tag), properties)
    parent.append(node)
    return node
  }
  const stored = () => {
    try { return JSON.parse(localStorage.getItem(storageKey)) } catch { return null }
  }
  const store = () => {
    try { localStorage.setItem(storageKey, JSON.stringify(tuning.changes())) } catch { /* The numbers still apply until the page closes. */ }
  }
  function show() {
    for (const [path, {row, slider, number, undo}] of rows) {
      slider.value = number.value = tuning.get(path)
      row.classList.toggle('changed', tuning.changed(path))
      undo.disabled = !tuning.changed(path)
    }
    const count = Object.keys(tuning.changes()).length
    toggle.textContent = 'Tune the fight' + (count ? ` · ${count} changed` : '')
    copy.disabled = resetAll.disabled = !count
  }
  function update(change) {
    if (locked) return
    change()
    store()
    show()
    changed()
  }

  const bar = add(root, 'div', {className: 'bar'})
  add(bar, 'b', {textContent: 'Fight numbers'})
  const copy = add(bar, 'button', {textContent: 'Copy changes'})
  const resetAll = add(bar, 'button', {textContent: 'Reset all'})
  const close = add(bar, 'button', {textContent: '×', ariaLabel: 'Close'})
  const list = add(root, 'div', {className: 'list'})
  tuningGroups.forEach(([title, fields], i) => {
    const group = add(list, 'details', {open: i < 4})
    add(group, 'summary', {textContent: title})
    for (const [path, label, min, max, step, unit] of fields) {
      const usual = tuning.get(path)
      const row = add(group, 'div', {className: 'row', title: `duelRules.${path} · usually ${usual}`})
      add(row, 'label', {textContent: label + (unit && ` (${unit})`), htmlFor: 'tune-' + path})
      const slider = add(row, 'input', {type: 'range', min, max, step, ariaLabel: label})
      const number = add(row, 'input', {type: 'number', min, step: 'any', id: 'tune-' + path})
      const undo = add(row, 'button', {textContent: '↺', ariaLabel: 'Reset ' + label})
      slider.oninput = () => update(() => tuning.set(path, slider.valueAsNumber))
      // Typing applies on Enter or on leaving the field, so a half-typed number never reaches the fight.
      number.onchange = () => update(() => tuning.set(path, number.valueAsNumber))
      undo.onclick = () => update(() => tuning.set(path, usual))
      rows.set(path, {row, slider, number, undo})
    }
  })
  copy.onclick = async () => {
    const text = Object.entries(tuning.changes()).map(([path, value]) => `${path}: ${tuning.fields.get(path).usual} -> ${value}`).join('\n')
    try {
      await navigator.clipboard.writeText(text)
      copy.textContent = 'Copied'
      setTimeout(() => copy.textContent = 'Copy changes', 1500)
    } catch { prompt('Changed numbers', text.replaceAll('\n', ', ')) }
  }
  resetAll.onclick = () => update(() => tuning.reset())

  const open = (on = root.hidden) => {
    root.hidden = !on || locked
    toggle.setAttribute('aria-expanded', String(!root.hidden))
    if (root.hidden && root.contains(document.activeElement)) document.activeElement.blur()
    opened()
  }
  close.onclick = () => open(false)
  toggle.onclick = () => {
    toggle.blur()
    open()
  }
  // The panel's own keys, clicks and scrolling are not moves. Releases still reach the fight, so no move gets stuck.
  for (const type of ['mousedown', 'wheel', 'keydown']) root.addEventListener(type, e => e.stopPropagation(), {passive: true})
  root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.type === 'number' || e.key === 'Escape') document.activeElement.blur() })
  // Give the keyboard back to the beetle after a click or a drag, except while typing a number.
  root.addEventListener('click', e => { if (e.detail && e.target.type !== 'number' && e.target.tagName !== 'LABEL') document.activeElement.blur() })
  root.addEventListener('pointerup', e => { if (e.target.type === 'range') e.target.blur() })

  tuning.load(stored())
  show()
  return {
    toggle: () => open(),
    lock(on) {
      locked = on
      tuning.reset()
      if (on) open(false)
      else tuning.load(stored())
      toggle.hidden = on
      show()
      changed()
    }
  }
}
if (typeof module !== 'undefined') module.exports = {Tuning, tuningGroups}
