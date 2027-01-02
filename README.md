# world_beetle_arena

The WebGPU build of Three.js r188 is bundled under vendor with its MIT license. No build is needed, and only online fights need a network. This started as a copy of the beetle fight in wondering_insect_world.

## Beetle fight

Open index.html in a desktop browser. It draws with WebGPU, or with WebGL 2 where WebGPU is missing. Browsers only offer WebGPU on https, localhost and local files. Pick a unicorn, stag, golden, Hercules, Christmas, Cyclommatus, antler horn, Chilean stag, Goliath or titan beetle, or long-armed weevil, and another one as your computer rival, and fight on tree bark, and whoever is pushed out of the ring loses the round. The camera shows both beetles from the side, with yours on the left, and turns and zooms to keep them in view. The game starts with keyboard-only controls. M, or the controls button, switches to mouse and keyboard, whose inputs are given in brackets here. Your beetle faces the rival by itself. The right arrow (D) walks and pushes toward it, the left arrow (A) backs away, and the up and down arrows (W and S) sidestep around it. V, or the view button, switches to a fixed angle that looks down from behind your starting side. It never turns, keeps both beetles in view, and there the walking keys move the way they point on the screen. Hold A (the left mouse button) to charge up: the body rocks back over its feet while strength builds. Release it to swing forward into the charge. The feet stay planted while the body swings, then the beetle leaps forward. It cannot steer in the air. More strength makes the swing bigger and the leap farther, higher and harder, but the hold breaks after 1.2 seconds and loses it all. Hold D (the right mouse button) to hold ground: the beetle drops low, pulls its legs in and cannot walk or turn, but a full charge barely moves it. Holding lasts up to 3 seconds, and the wait before the next one is as long as you held. Press Space to dash about half a body length: forward, or in the direction of the walking keys as seen on the screen. Storing a charge lowers the grip to 0.8, so a beetle is easiest to push then. Press W (the mouse wheel), or E in either mode, to lift: the head drops for about a third of a second while the body lunges, and from then on it can catch the rival at any moment. Press again to stop. The horn on the head of the unicorn, Hercules or Goliath beetle, the antlers of the antler horn beetle, the weevil's snout, the titan beetle's short jaws, or the front of the golden or Christmas beetle's head, must get under the rival's plates. Both jaws of the stag, Cyclommatus or Chilean stag beetle must touch the rival at once. A caught rival hangs in the air with no grip while you carry it, until you press again or your grip power runs out. Grip power starts full, drains over 4 seconds and shows as a blue bar over the carrier. The lifted beetle can drain it faster by tapping its lift button, at 8% stamina a tap, and breaks free when it is gone. Stopping without a catch leaves you stuck for 0.8 seconds with half your grip. Holding ground blocks a lift and ends it on touch, which also leaves the lifter stuck. The computer uses all these moves, and a bar over each beetle shows its stored strength.

The green bar over each beetle is its stamina. A dash costs 20%. A lift costs nothing until it catches the rival: the catch costs 25%, and carrying is free. Storing a charge costs up to 30% as the strength builds. Holding ground costs 15% a second, pushing against a rival that blocks the way up to 12% a second, and being pushed back while walking forward 15% for each unit of distance. A beetle that does not push loses nothing when it is shoved. At 0 the bar turns red and the beetle can only walk, without the extra grip of pushing, until it is back at 30%. Stamina returns half a second after the last move, at 50% a second while standing and 24% while walking.

T toggles slow motion. Practice moves, or P, makes the rival stand still so you can try each move; it is off online. I and K (the up and down arrows) raise and lower the head, J and L (the left and right arrows) turn it, and Q and C open and close the jaws of the stag and Cyclommatus beetles. F shows the contact shapes. G, or Tune the fight, opens a panel that changes the numbers of the fight while it runs, such as stamina recovery, grip and lift timing. Changes stay in your browser and do not apply online. The antennae of every beetle move by themselves; `sway` in neck.js sets how far.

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

tuning.js holds the tuning panel; run `node test-tuning.cjs` after adding or removing a number in `duelRules`.

FIGHTING.md lists every move, number and rule of the fight.

contact.js attaches capsules to the shell's joints and finds overlaps between the two beetles. duel.js holds the pushing, the ring and the computer opponent, with the numbers to tune at the top. fight.js draws the scene. A lifted beetle is fixed to the horn or jaws rather than simulated. Legs do not collide, and beetles cannot yet flip each other. gait.js, neck.js and bark.js move the beetles over the ground. Run `node test.cjs` to check walking, and `node test-duel.cjs` to check contacts, pushing and whole simulated fights. That takes several minutes for all 110 pairs, so CLAUDE.md in .claude shows how to run the parts side by side.

The page loads the beetle models from the files named after each species, such as assets/stag-model.js. The shells have no legs of their own; stag.js makes the legs of every beetle, and `stances` in gait.js sets where they meet the shell. Their Blender files are in assets/blender, and the stag beetle's textures are in assets/textures.
