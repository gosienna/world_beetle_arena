# world_beetle_arena

The WebGPU build of Three.js r188 is bundled under vendor with its MIT license. No build is needed, and only online fights need a network. This started as a copy of the beetle fight in wondering_insect_world.

## Beetle fight

Open index.html in a desktop browser. It draws with WebGPU, or with WebGL 2 where WebGPU is missing. Browsers only offer WebGPU on https, localhost and local files. Pick a unicorn, stag, golden, Hercules, Christmas or Cyclommatus beetle, and another one as your computer rival, and fight on tree bark, and whoever is pushed out of the ring loses the round. The camera looks down at a fixed angle from behind your starting side. It never turns and keeps both beetles in view, and the arrow keys move your beetle the way they point on the screen. Your beetle faces the rival by itself. V, or the view button, switches to a view from the side, with your beetle on the left, that turns and zooms to keep both in view. There the right arrow walks toward the rival, the left one backs away, and up and down sidestep around it. Hold A to charge up: the body rocks back over its feet while strength builds. Release it to swing forward into the charge. The feet stay planted while the body swings, then the beetle leaps forward. It cannot steer in the air. Walking into the rival does not move it: only charges, and dashes toward it, push. More strength makes the swing bigger and the leap farther, higher and harder, but the hold breaks after 1.2 seconds and loses it all. Hold D to hold ground: the beetle drops low, pulls its legs in and cannot walk or turn, but a full charge barely moves it. Holding lasts up to 3 seconds, and the wait before the next one is as long as you held. Press Space to dash about half a body length: forward, or in the direction of the pressed arrow keys as seen on the screen. Storing a charge lowers the grip to 0.8, so a beetle is easiest to push then. M, or the controls button, switches from playing with only the keyboard to using the mouse too: W, A, S and D replace the arrow keys, the left mouse button replaces A and the right one D, and the arrow keys move the head instead of I, J, K and L. The computer uses all these moves, and a bar over each beetle shows its stored strength.

T toggles slow motion. Practice moves, or P, makes the rival stand still so you can try each move; it is off online. I and K raise and lower the head, J and L turn it, and Q and C open and close the jaws of the stag and Cyclommatus beetles. F shows the contact shapes. The antennae of every beetle move by themselves; `sway` in neck.js sets how far.

### Playing a friend online

Choose Play a friend online, then send the link or the room code to the other player. The room creator picks the beetles and can restart. The guest plays the beetle in the creator's Rival menu. Slow motion is off online, and the fight waits when either window is hidden. Both players need the same version of the page, served from an address they can both open.

The two browsers connect directly over WebRTC. PeerJS 1.5.5, bundled under vendor with its MIT license, introduces them through its free public server. The room creator's browser runs the fight; the guest sends its controls and draws the snapshots it gets back about 50 ms late, so it feels a slight delay. There is no relay server, so some strict networks cannot connect. One can be added in peerOptions in online.js.

sync.js holds the messages, online.js the connection. Raise syncVersion in sync.js whenever the messages or fight rules change. Run `node test-sync.cjs` to check the messages, or `node test-sync.cjs 1/3` for the first third of the pairs.

### Updating Three.js

Three.js only ships its WebGPU build as ES modules. vendor/three.webgpu.min.js is that build packed into one classic script, so the page still opens without a server and the tests can load it. To make it again, run this in an empty folder outside the repository, then copy the result and node_modules/three/LICENSE into vendor:

```bash
npm install three@0.188.0 esbuild@0.28.2
npx esbuild node_modules/three/build/three.webgpu.js --bundle --minify --format=iife --global-name=THREE --legal-comments=inline --footer:js="if(typeof module!=='undefined')module.exports=THREE;" --outfile=three.webgpu.min.js
```

### Files and tests

FIGHTING.md lists every move, number and rule of the fight.

contact.js attaches capsules to the shell's joints and finds overlaps between the two beetles. duel.js holds the pushing, the ring and the computer opponent, with the numbers to tune at the top. fight.js draws the scene. Legs do not collide, and beetles cannot yet flip each other. gait.js, neck.js and bark.js move the beetles over the ground. Run `node test.cjs` to check walking, and `node test-duel.cjs` to check contacts, pushing and whole simulated fights. That takes several minutes for all 30 pairs, so CLAUDE.md in .claude shows how to run the parts side by side.

The page loads the beetle models from the files named after each species, such as assets/stag-model.js. The shells have no legs of their own; stag.js makes the legs of every beetle, and `stances` in gait.js sets where they meet the shell. Their Blender files are in assets/blender, and the stag beetle's textures are in assets/textures.
