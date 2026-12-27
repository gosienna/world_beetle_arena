# Beetle fight: how it works

This describes the fight in index.html as of 27 December 2026. The numbers come from `duelRules` at the top of duel.js. If you change them there, update this file too.

Distances are in scene units. A beetle is about 2 units long. Grip has no unit: only the ratio between the two beetles matters.

## In short

- Push or carry the rival out of the ring to win the round.
- When two beetles touch, the one with more grip moves less. Most moves are ways to gain grip or to catch the rival without any.
- Charge beats a rival that stands or walks, holding ground beats charge and lift, and lift beats a rival that stands or stores strength. Dashing and sidestepping avoid charges and lifts.
- Stamina limits everything except walking and sidestepping. At 0 a beetle can only do those two until it has recovered.

## Goal

- Two beetles, a unicorn beetle and a stag beetle, fight on tree bark inside a ring of radius 3.4. They start 3.8 apart.
- A beetle whose body center leaves the ring loses the round, and the other scores a point. Rocking back to store strength does not count as leaving. The next round starts 2.5 seconds later.
- You pick your species. The rival gets the other one. The rival is the computer, a friend online, or a beetle that stands still (practice).

## Controls

| Input | Move |
|---|---|
| W A S D | Walk (depends on the view, see below) |
| Hold left mouse, then release | Store strength, then charge |
| Hold right mouse | Hold ground |
| Space | Dash forward, or in the pressed W A S D direction |
| Mouse wheel press, or E | Lift |
| Arrow keys, Q and C | Move the head, open and close the stag beetle's jaws |
| V, P, T, F, R | View, practice, slow motion, contact shapes, restart |

Your beetle always turns to face the rival by itself.

- **Side view:** you are on the left. D walks toward the rival, A backs away, W and S sidestep.
- **Fixed-angle view:** the camera never turns, and W A S D move the way they point on the screen.

## Moves at a glance

| Move | Stamina | Time | Grip meanwhile | Wait afterwards |
|---|---|---|---|---|
| Walk into the rival | up to 12% a second when blocked | any | 2 | none |
| Store strength | up to 30% at full strength | up to 1.2 s | 0.8 | 1 s if held too long |
| Charge | paid while storing | 0.38 to 0.64 s | 2 to 10 | 0.6 s |
| Hold ground | 15% a second | up to 3 s | 2000 | as long as you held |
| Dash | 20% | 0.28 s | 1 | 0.6 s |
| Lift | 50%, hit or miss | 0.55 s, then 1.5 s of carrying | 0.5 during the attempt | 1.5 s |

The wait is the time before the same move can be used again.

## Contact and pushing

1. Each beetle's shell, head, horns and jaws are covered with invisible capsules that move with the body. Legs do not collide. F shows the shapes.
2. The simulation runs 120 times a second. When capsules overlap, both beetles are moved apart.
3. The beetle with less grip moves more. With grips of 1 and 2, the first moves twice as far as the second.
4. An off-center hit also turns the beetles.

| Situation | Grip |
|---|---|
| Standing, sidestepping, backing away or dashing | 1 |
| Walking straight into the rival | 2 |
| Storing strength | 0.8 |
| Charging | 2 (no strength) to 10 (full strength) |
| Holding ground | 2000 |
| Trying a lift, or stuck after a miss | 0.5 |
| Lifted | none, the carrier moves it |
| Tired | 1, even while walking into the rival |

Pushing at an angle gives less extra grip than pushing straight ahead.

## Which move cancels which

- Dashing, lifting and holding ground all give up stored strength.
- Holding ground also stops a charge during its swing, but not once the beetle has left the ground.
- Nothing else can start during a lift attempt, while stuck after a miss, or while lifted. A carrier can only walk and turn.
- Running out of stamina loses stored strength and ends holding ground.
- After stored strength is lost, release the button before storing again.

## Charge

1. **Store:** the body leans back over planted feet. Walking and sidestepping are slowed to 20%. At 1.2 seconds the hold breaks: all strength is lost, and you must wait 1 second.
2. **Swing:** on release, the body swings forward for 0.2 seconds while the feet stay planted.
3. **Leap:** all six legs push off. The leap covers 0.35 to 1.45 units and rises 0.07 to 0.36, depending on strength.

The direction is fixed at take-off, so a dash or sidestep can avoid it. No other move can start in the air.

## Hold ground

The beetle drops low, pulls its legs in, and cannot walk or turn. A full charge barely moves it, and lifts fail against it. The wait before holding again equals the time held: hold for 1 second, wait 1 second. Release the button before holding again.

## Dash and sidestep

- A dash moves 1 unit in 0.28 seconds. Dashing gives up any stored strength.
- A sidestep moves at 0.75 units a second. Walking is about 0.9. Sidestepping costs no stamina.

## Lift

1. **Lower:** the head drops for 0.35 seconds while the body lunges. This is the warning for the rival.
2. **Strike:** for the next 0.2 seconds the lift can catch.
   - Unicorn beetle: the front of its horn must be under one of the rival's body plates.
   - Stag beetle: both jaws must touch the rival's body plates at the same moment.
3. **Carry:** a caught rival hangs in the air for 1.5 seconds and cannot act. The carrier walks at 70% speed and turns at 49% speed.
4. **Drop:** the rival falls 0.3 units ahead and lands on its feet.

A miss leaves the beetle stuck for 0.8 seconds with a grip of 0.5. The wait before the next lift starts after that. If both beetles catch each other at the same moment, both miss.

Carrying the rival over the edge of the ring wins the round.

## Stamina

- The green bar over each beetle shows stamina, from 0 to 100%. The bar above it shows stored strength.
- Pushing costs the full 12% a second when the rival stops you completely, less when you still advance, and nothing at half walking speed or more.
- Being pushed back costs 15% for each unit of distance. It costs nothing extra while you back away, dash, store strength, try a lift or hold ground.
- A move can start with less stamina than it costs. It then uses everything that is left.
- At 0 the beetle is **tired**: it can only walk and sidestep, without extra grip, until it is back at 30%. Contact does not drain a tired beetle.
- Stamina returns 0.5 seconds after the last cost: 25% a second standing, 12% a second walking or sidestepping. It does not return during any other move, while carrying or while lifted.

## What beats what

| Move | Good against | Weak against |
|---|---|---|
| Charge | standing, walking, storing | hold ground, dash or sidestep |
| Hold ground | charge, lift | waiting it out (3 s limit and stamina) |
| Lift | standing, storing | hold ground, moving out of reach |
| Dash, sidestep | charge, lift | running out of stamina (dash only) |

## The computer rival

It follows the same rules and limits as you. It:

- waits 0.8 seconds at the start of a round
- alternates between pushing, backing off and circling to your side
- stores strength when lined up within 3 units and above 40% stamina, and releases it at 35% to 90%. It waits while you hold ground, but releases before the hold breaks
- lifts when lined up within 2.15 units and above 15% stamina, more often while you store strength, and never while you hold ground
- notices within 3 units when you store more than 25% strength, charge or lift, and holds ground against about 40% of these after a delay of 0.12 to 0.5 seconds
- dashes aside from about 40% of charges that have not landed yet
- rests below 10% stamina until it is back at 60%, unless you are pushing it
- carries you toward the nearest edge after a lift

## Online

The room creator's browser runs the fight. The guest sends controls and draws the results. Both need the same version of the page. The newer moves have passed the message test but have not been tried between two real browsers.

## Not in the game yet

- Beetles always land on their feet, so they cannot be flipped onto their backs.
- Legs do not collide.

## Where the code is

| File | Holds |
|---|---|
| duel.js | rules, numbers, moves, stamina, pushing, computer rival |
| contact.js | capsule shapes and overlap detection |
| gait.js, neck.js | walking, body posture, head and jaws |
| fight.js, index.html | drawing, camera, controls, on-screen status |
| sync.js, online.js | online messages and connection |
| test-duel.cjs, test-sync.cjs | simulated fights and message checks |
