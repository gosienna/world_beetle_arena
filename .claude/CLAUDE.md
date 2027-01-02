# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

World Beetle Arena is a browser game in plain JavaScript: two beetles of different species (unicorn, stag, golden, Hercules, Christmas, Cyclommatus, antler horn, Chilean stag, long-armed weevil, Goliath, titan, long-armed chafer, Atlas, Heliocopris or Neptune) try to push each other out of a ring on tree bark. Three.js r188 (its WebGPU build, packed as a classic script; `README.md` has the command) and PeerJS are bundled in `vendor/`. There is no package.json, build step or linter.

## Commands

Serve the game at http://127.0.0.1:8000 (opening `index.html` directly also works for solo play):

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Tests are plain Node scripts that use `node:assert`:

```bash
node test.cjs        # walking, legs and neck
node test-sync.cjs   # online messages
node test-tuning.cjs # the tuning panel lists every number
node test-duel.cjs   # contacts, moves and whole simulated fights, over 10 minutes in one process
```

The tests cover all 210 ordered pairs of species. `test-duel.cjs` takes two optional arguments. The first is `moves` for only the move checks, or a player style for only its whole fights: `idle`, `push`, `charge`, `dash`, `lift`, `sidestep` or `mixed`. The second is the player's species, for example `node test-duel.cjs mixed stag`. The fights are seeded and independent, so run the full suite in parallel, about 100 s on 10 cores:

```bash
for part in moves idle push charge dash lift sidestep mixed; do for own in unicorn stag golden christmas hercules cyclommatus antler chilean weevil goliath titan chafer atlas heliocopris neptune; do echo $part $own; done; done | xargs -P 8 -L 1 node test-duel.cjs
```

`test-sync.cjs` takes a part of the pairs, such as `1/3`.

`fight.js`, `online.js` and the drawing code have no tests; check changes to them in the browser.

## Architecture

**Classic scripts that also load in Node.** `index.html` loads the files in dependency order, and they share globals. There are no ES modules. The files the tests need choose between globals and `require` with `typeof module === 'undefined'`, and end with a guarded `module.exports`. A new function used across files must be added to both sides. Tests set `global.THREE` before requiring anything.

**Simulation is separate from drawing.** `bark.js` (ground height) and `neck.js` (head, thorax and jaw joints) feed `gait.js` (`Walker`: body pose and leg solving) and `contact.js` (capsules on the shell's joints; legs do not collide). `duel.js` builds on those: `Duel.step(dt, playerControls, rivalControls)` runs all rules, and without `rivalControls` the computer `Opponent` plays. Keep DOM and rendering code out of these files, because the tests run whole fights without a browser.

**`fight.js` is the browser side.** It handles input, camera, on-screen status and models. It steps the duel at a fixed 1/120 s, then copies each walker's pose to the meshes. The two fighters are always of different species because there is one model of each; the two menus swap when they would match. `WebGPURenderer` falls back to WebGL 2 by itself, so write custom shading with `THREE.TSL` nodes, as in `stag.js`; GLSL, `ShaderMaterial` and `onBeforeCompile` do not work.

**Online play is host-run.** The room creator's browser runs the duel, and the guest sends controls and draws snapshots about 50 ms late. `sync.js` packs and unpacks the messages and `online.js` manages the PeerJS connection. In `fight.js`, `mode` is `solo`, `host` or `guest`, and `me` is the local player's fighter index. New fighter state that the guest must see has to be added to the packed fields in `sync.js`.

**Adding a species.** It needs a legless shell in `assets/<name>-model.js` (right, height, backward; about 2 units long), and an entry in each of `necks` (neck.js: seams, hinges, antennae), `stances` (gait.js), `contactShapes` (contact.js), `duelRules.lift.pose` plus `scoops` or `grabs` (duel.js), the model list in `fight.js`, and both menus and the scripts in `index.html`. The tests pick it up from `necks`. The antennae are only drawn: `poseFeelers` in neck.js moves them, and they are neither simulated nor sent online.

**Source models.** When a `.glb` file is used to build a 3D model, move it into the project as `assets/glb/<name>.glb`, with the species' name from `necks`, so it can be used again. The game does not load these files. `.gitignore` leaves the folder out because they are large, so they are only on this computer: do not delete them or force-add them.

## Keep in step

- The tuning numbers are in `duelRules` at the top of `duel.js`. `FIGHTING.md` documents them and every rule, so update it with them. Each number also needs a row in `tuningGroups` in `tuning.js`; `test-tuning.cjs` fails without it. `README.md` also describes the moves and some numbers.
- Raise `syncVersion` in `sync.js` whenever messages or fight rules change, so mismatched pages refuse to connect.
- Scripts in `index.html` have `?v=N` cache markers. Raise a file's number when you change it.
