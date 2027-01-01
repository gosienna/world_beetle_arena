# Beetle fight: how it works

This describes the fight in index.html as of 1 January 2027. The numbers come from `duelRules` at the top of duel.js. If you change them there, update this file too.

Distances are in scene units. A beetle is about 2 units long. Grip has no unit: only the ratio between the two beetles matters.

## In short

- Push the rival out of the ring to win the round.
- Walking into the rival does not move it. Only charges push, and then the one with more grip moves less.
- Charge beats a rival that stands, walks or stores strength, and holding ground beats charge. Dashing and sidestepping avoid charges.

## Goal

- Two beetles of different species (unicorn, stag, golden, Hercules, Christmas or Cyclommatus) fight on tree bark inside a ring of radius 3.4. They start 3.8 apart.
- A beetle whose body center leaves the ring loses the round, and the other scores a point. Rocking back to store strength does not count as leaving. The next round starts 2.5 seconds later.
- You pick both species, and they always differ: picking the one the other menu has swaps the two. The rival is the computer, a friend online, or a beetle that stands still (practice).

## Controls

M, or the controls button, switches between the two modes. The game starts with only the keyboard.

| Keyboard and mouse | Keyboard only | Move |
|---|---|---|
| W A S D | Arrow keys | Walk (depends on the view, see below) |
| Hold left mouse, then release | Hold A, then release | Store strength, then charge |
| Hold right mouse | Hold D | Hold ground |
| Space | Space | Dash forward, or in the pressed walking direction |
| Arrow keys | I J K L | Move the head |
| Q and C | Q and C | Open and close the jaws of the stag and Cyclommatus beetles |
| V, P, T, F, R, M | V, P, T, F, R, M | View, practice, slow motion, contact shapes, restart, controls |

Your beetle always turns to face the rival by itself.

The game starts in the fixed-angle view. V, or the view button, switches.

- **Side view:** you are on the left. D walks toward the rival, A backs away, W and S sidestep. With only the keyboard, → ← ↑ ↓ do the same.
- **Fixed-angle view:** the camera never turns, and the walking keys move the way they point on the screen.

## Moves at a glance

| Move | Time | Grip meanwhile | Wait afterwards |
|---|---|---|---|
| Walk into the rival | any | 2, but only against a charge | none |
| Store strength | up to 1.2 s | 0.8 | 1 s if held too long |
| Charge | 0.38 to 0.64 s | 2 to 10 | 0.6 s |
| Hold ground | up to 3 s | 2000 | as long as you held |
| Dash | 0.28 s | 1 | 0.6 s |

The wait is the time before the same move can be used again.

## Contact and pushing

1. Each beetle's shell, head, horns and jaws are covered with invisible capsules that move with the body. Legs do not collide. F shows the shapes.
2. The simulation runs 120 times a second. When capsules overlap, both beetles are moved apart.
3. Walking, sidestepping, backing or dashing into the rival does not push it. Whoever moves in is stopped, and two beetles that walk into each other both stop. Turning into the rival only stops the turn.
4. Only a charge can push. Then the beetle with less grip moves more: with grips of 1 and 2, the first moves twice as far as the second.
5. An off-center hit also turns the beetles.

| Situation | Grip |
|---|---|
| Standing, sidestepping, backing away or dashing | 1 |
| Walking straight into the rival | 2 |
| Storing strength | 0.8 |
| Charging | 2 (no strength) to 10 (full strength) |
| Holding ground | 2000 |

Pushing at an angle gives less extra grip than pushing straight ahead.

## Which move cancels which

- Dashing and holding ground both give up stored strength.
- Holding ground also stops a charge during its swing, but not once the beetle has left the ground.
- After stored strength is lost, release the button before storing again.

## Charge

1. **Store:** the body leans back over planted feet. Walking and sidestepping are slowed to 20%. At 1.2 seconds the hold breaks: all strength is lost, and you must wait 1 second.
2. **Swing:** on release, the body swings forward for 0.2 seconds while the feet stay planted.
3. **Leap:** all six legs push off. The leap covers 0.35 to 1.45 units and rises 0.07 to 0.36, depending on strength.

The direction is fixed at take-off, so a dash or sidestep can avoid it. No other move can start in the air.

## Hold ground

The beetle drops low, pulls its legs in, and cannot walk or turn. A full charge barely moves it. The wait before holding again equals the time held: hold for 1 second, wait 1 second. Release the button before holding again.

## Dash and sidestep

- A dash moves 1 unit in 0.28 seconds. Dashing gives up any stored strength, and stops at the rival without pushing it.
- A sidestep moves at 0.75 units a second. Walking is about 0.9.

## What beats what

| Move | Good against | Weak against |
|---|---|---|
| Charge | standing, walking, storing | hold ground, dash or sidestep |
| Hold ground | charge | waiting it out (3 s limit) |
| Dash, sidestep | charge | the 0.6 s wait between dashes |

## The computer rival

It follows the same rules and limits as you. It:

- waits 0.8 seconds at the start of a round
- alternates between pushing, backing off and circling to your side
- stores strength when lined up within 3 units, and releases it at 35% to 90%. It waits while you hold ground, but releases before the hold breaks
- notices within 3 units when you store more than 25% strength or charge, and holds ground against about 40% of these after a delay of 0.2 to 0.5 seconds
- releases a charge early, or does not start one, when a stronger leap could carry it out of the ring
- backs off when its horn or jaws are caught on your side, and steps back inside when it is within 0.25 units of the edge
- dashes aside from about 40% of charges that have not landed yet

## Online

The room creator's browser runs the fight. The guest sends controls and draws the results. Both need the same version of the page. The newer moves have passed the message test but have not been tried between two real browsers.

## Not in the game yet

- Beetles always land on their feet, so they cannot be flipped onto their backs.
- Legs do not collide.

## Where the code is

| File | Holds |
|---|---|
| duel.js | rules, numbers, moves, pushing, computer rival |
| contact.js | capsule shapes and overlap detection |
| gait.js, neck.js | walking, body posture, head and jaws |
| fight.js, index.html | drawing, camera, controls, on-screen status |
| sync.js, online.js | online messages and connection |
| test-duel.cjs, test-sync.cjs | simulated fights and message checks |
