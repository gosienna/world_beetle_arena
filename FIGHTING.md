# Beetle fight: how it works

This describes the fight in index.html as of 2 January 2027. The numbers come from `duelRules` at the top of duel.js. If you change them there, update this file too. To try other numbers without editing the file, use the tuning panel described at the end.

Distances are in scene units. A beetle is about 2 units long. Grip has no unit: only the ratio between the two beetles matters.

## In short

- Push or carry the rival out of the ring to win the round.
- When two beetles touch, the one with more grip moves less. Most moves are ways to gain grip or to catch the rival without any.
- A lifted beetle can break free by pressing lift again and again, which costs it stamina.
- Charge beats a rival that stands or walks, holding ground beats charge and lift, and lift beats a rival that stands or stores strength. Dashing and sidestepping avoid charges and lifts.
- Stamina limits everything except walking and sidestepping. At 0 a beetle can only do those two until it has recovered.

## Goal

- Two beetles of different species (unicorn, stag, golden, Hercules, Christmas, Cyclommatus, antler horn, Chilean stag, Goliath, titan, Atlas, Heliocopris or Neptune beetle, long-armed weevil or Macleay's long-armed chafer) fight on tree bark inside a ring of radius 3.4. They start 3.8 apart.
- A beetle whose body center leaves the ring loses the round, and the other scores a point. Rocking back to store strength does not count as leaving. The next round starts 2.5 seconds later.
- You pick both species, and they always differ: picking the one the other menu has swaps the two. The rival is the computer, a friend online, or a beetle that stands still (practice).

## Controls

There are two sets of controls. The game starts with the keyboard alone, which ignores the mouse outside the menus and buttons. M, or the controls button, switches.

| Keyboard only | Mouse and keyboard | Move |
|---|---|---|
| Arrow keys | W A S D | Walk (depends on the view, see below) |
| Hold A, then release | Hold left mouse, then release | Store strength, then charge |
| Hold D | Hold right mouse | Hold ground |
| W or E | Mouse wheel press, or E | Start a lift, press again to stop or drop. While lifted, tap to break free |
| Space | Space | Dash forward, or in the pressed walking direction |
| I K, J L | Arrow keys | Lift and lower, or turn the head |
| Q and C | Q and C | Open and close the jaws of the stag, Cyclommatus, Chilean stag and titan beetles |
| - and = | Scroll, or - and = | Zoom |
| V, P, T, F, R, G | V, P, T, F, R, G | View, practice, slow motion, contact shapes, restart, tuning panel |

Your beetle always turns to face the rival by itself.

- **Side view:** you are on the left. Right (→ or D) walks toward the rival, left (← or A) backs away, up and down (↑ ↓ or W S) sidestep.
- **Fixed-angle view:** the camera never turns, and the walking keys move the way they point on the screen.

## Moves at a glance

| Move | Stamina | Time | Grip meanwhile | Wait afterwards |
|---|---|---|---|---|
| Walk into the rival | up to 12% a second when blocked | any | 2 | none |
| Store strength | up to 30% at full strength | up to 1.2 s | 0.8 | 1 s if held too long |
| Charge | paid while storing | 0.38 to 0.64 s | 2 to 10 | 0.6 s |
| Hold ground | 15% a second | up to 3 s | 2000 | as long as you held |
| Dash | 20% | 0.28 s | 1 | 0.6 s |
| Lift | nothing until it catches, then 25% once | until you press again, or up to 4 s of carrying | 0.5 during the attempt | 1.5 s |

The wait is the time before the same move can be used again.

## Contact and pushing

1. Each beetle's shell, head, horns and jaws are covered with invisible capsules that move with the body. Legs do not collide. F shows the shapes.
2. The simulation runs 120 times a second. When capsules overlap, both beetles are moved apart. A horn or jaw wedged in a plate, or in the waist between two plates, backs out along the line between the beetles.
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
- During a lift attempt or while carrying, a beetle can only walk, turn and stop the lift. While stuck after a miss it can do nothing, and while lifted it can only try to break free.
- Running out of stamina loses stored strength and ends holding ground. It does not end carrying.
- After stored strength is lost, release the button before storing again.

## Charge

1. **Store:** the body leans back over planted feet. Walking and sidestepping are slowed to 20%. At 1.2 seconds the hold breaks: all strength is lost, and you must wait 1 second.
2. **Swing:** on release, the body swings forward for 0.2 seconds while the feet stay planted.
3. **Leap:** all six legs push off. The leap covers 0.35 to 1.45 units and rises 0.07 to 0.36, depending on strength.

The direction is fixed at take-off, so a dash or sidestep can avoid it. No other move can start in the air.

## Hold ground

The beetle drops low, pulls its legs in, and cannot walk or turn. A full charge barely moves it, and lifts fail against it: one that touches it ends at once. The wait before holding again equals the time held: hold for 1 second, wait 1 second. Release the button before holding again.

## Dash and sidestep

- A dash moves 1 unit in 0.28 seconds. Dashing gives up any stored strength.
- A sidestep moves at 0.75 units a second. Walking is about 0.9. Sidestepping costs no stamina.

## Lift

One press starts a lift and a second press stops it. Touching a rival that holds ground stops it too. An attempt has no time limit and costs no stamina, though none returns during it either. The catch costs 25% once, and carrying is free. A lift cannot start with 25% or less.

1. **Lower:** the head drops for 0.35 seconds while the body lunges. This is the warning for the rival. A second press does nothing yet.
2. **Reach:** from then on the lift can catch at any moment. For the first 0.2 seconds the beetle finishes its lunge and snaps. After that you can walk at 70% speed and turn at 49% speed with the head down.
   - Unicorn beetle: the front of its horn must be under one of the rival's body plates.
   - Golden beetle: it has no horn, so the front edge of its head must be under a plate instead. Its lunge is longer, 0.95 units against 0.8 for the unicorn beetle, to make up for the shorter reach.
   - Hercules beetle: the horn on its head must be under a plate, where it turns up. The long horn above it only pushes. Its lunge is 0.8 units.
   - Christmas beetle: it has no horn either and uses the front edge of its head, with a lunge of 0.85 units.
   - Stag beetle: both jaws must touch the rival's body plates, or the golden beetle's head, at the same moment. The jaws open again after a miss and close by themselves when the rival comes between them.
   - Cyclommatus beetle: it grabs with both jaws like the stag beetle. They are so long that it hardly lunges, 0.05 units.
   - Antler horn beetle: the middle between its two antlers must be under a plate. Its lunge is 0.8 units.
   - Chilean stag beetle: it grabs with both jaws like the stag beetle. They arch over the rival's head, and its lunge is 0.2 units.
   - Long-armed weevil: the tip of its snout must be under a plate. Its lunge is 0.75 units.
   - Goliath beetle: the horn on its head must be under a plate, where it forks. Its lunge is 0.8 units.
   - Titan beetle: its jaws are too short to reach around a rival, so it pushes them under a plate with the jaws open and closes them there. Its lunge is 0.95 units.
   - Macleay's long-armed chafer: it has no horn and uses the front edge of its head, with a lunge of 0.9 units. Its long front legs are only for show.
   - Atlas beetle: the horn on its head must be under a plate, where it turns up. Its lunge is 0.8 units. The two long horns of its pronotum stay above.
   - Heliocopris beetle: it pushes the flat front edge of its head under a plate like a shovel, between the two horns on its head. Its lunge is 0.85 units.
   - Neptune beetle: the horn on its head must be under a plate, where it turns up. The long horn and the two short ones above it only push. Its lunge is 0.8 units.

   During a lift, thin horns, snouts and jaws slide past each other. Only the body plates stop a beetle that scoops, and only the parts that jaws can hold stop one that grabs.
3. **Carry:** a caught rival hangs in the air. You walk and turn at the same reduced speeds, and your grip power drains (see below).
4. **Drop:** when you press again or your grip power reaches 0, the rival falls 0.3 units ahead and lands on its feet.

| How it ends | What follows |
|---|---|
| Second press while carrying | The rival drops. Next lift after 1.5 seconds. |
| Grip power reaches 0 while carrying | The same: the rival has broken free. |
| Second press without a catch | Stuck for 0.8 seconds with a grip of 0.5. Next lift 1.5 seconds after that. |
| The rival holds ground and the beetles touch once the head is down | The same as a second press without a catch. The lift cannot catch the rival when the hold ends. |
| Both beetles catch each other at the same moment | Both miss. |

Carrying the rival over the edge of the ring wins the round.

### Grip power and breaking free

Grip power says how firmly a carrier still holds its rival. It is not the same as the grip that decides who gets pushed. The blue bar over the carrier shows it.

- It is 100% at the catch and drains by 25% a second, so a carry lasts 4 seconds at most.
- Each time the lifted beetle presses its lift button (W, the mouse wheel or E), the carrier loses another 12% and the lifted beetle spends 8% stamina. Holding the button down counts once. Its body wiggles and its legs kick while it tries, which is only for show.
- At 0 the lift breaks and the lifted beetle drops onto its feet.
- A lifted beetle that reaches 0 stamina is tired and cannot try again. It then has to wait until the grip power has drained by itself.

The jaws of the Cyclommatus beetle keep most rivals 2.2 to 2.7 units away, farther than other beetles stand from each other. The Chilean stag beetle's jaws do the same, a little less far. A rival with a shorter reach has to walk in with its head down to lift them, and beetles that grab with jaws may have to walk in to reach a slim rival.

## Stamina

The green bar over each beetle shows stamina, from 0 to 100%. The bar above it shows stored strength.

**What costs stamina**

| Action | Cost | Notes |
|---|---|---|
| Walk or sidestep freely | none | |
| Dash | 20% | |
| Lift attempt | none | needs more than 25% to start |
| Catch the rival with a lift | 25% | |
| Carry | none | drains grip power instead |
| Try to break free while lifted | 8% a press | |
| Store strength | up to 30% | builds with the strength; the charge itself is free |
| Hold ground | 15% a second | |
| Push against the rival | up to 12% a second | full cost when stopped completely, none at half walking speed or more |
| Be pushed back while walking forward | 15% for each unit of distance | free while standing, sidestepping or backing away, and while dashing, storing strength, trying a lift or holding ground |

Other moves can start with less stamina than they cost. They then use everything that is left.

**How it returns**, starting 0.5 seconds after the last cost

| State | Return |
|---|---|
| Standing | 50% a second |
| Walking or sidestepping | 24% a second |
| Any other move, carrying or lifted | none |

**When it runs out**

| Stamina | Effect |
|---|---|
| Reaches 0 | The beetle is **tired**: it can only walk and sidestep, without extra grip. Contact does not drain it. |
| Back at 30% | All moves work again. |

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
- lifts when lined up within 2.15 units (2.65 when either beetle is a Cyclommatus, otherwise 2.4 when either is a Chilean stag beetle) and above 30% stamina, most often above 60% or while you store strength, and never while you hold ground
- follows you with its head down when a lift does not catch at once, and stops when you get away, hold ground, or are still not caught after 3 seconds
- notices within 3 units when you store more than 25% strength, charge or lift, and holds ground against about 40% of these after a delay of 0.12 to 0.5 seconds
- dashes aside from about 40% of charges that have not landed yet
- rests below 10% stamina until it is back at 60%, unless you are pushing it
- carries you toward the nearest edge after a lift, until you break free or its grip power runs out
- tries to break free about 4 times a second when you lift it, and keeps 35% stamina back unless it is within 1 unit of the edge

## Online

The room creator's browser runs the fight. The guest sends controls and draws the results. Both need the same version of the page. The newer moves have passed the message test but have not been tried between two real browsers.

## Tuning panel

G, or the Tune the fight button, opens a panel with every number in `duelRules` except the position of the ring. Changes apply at once, also in the middle of a move, and to both beetles. The starting gap applies from the next round.

- Drag a slider, or type a number and press Enter. Typed numbers can go above the slider's range. Point at a row to see its name in duel.js and its usual value.
- Some numbers limit each other: the forward swing must end before the shortest charge does, and the beetles must start inside the ring.
- Changes are kept in this browser, and the button shows how many there are. Copy changes lists them, so they can be put into duel.js. Reset all goes back to the numbers in duel.js.
- Online fights always use the usual numbers. Your changes return afterwards.
- The walking speed (gait.js) and the computer rival's habits (`Opponent` in duel.js) are not in the panel.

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
| tuning.js | tuning panel |
| sync.js, online.js | online messages and connection |
| test-duel.cjs, test-sync.cjs, test-tuning.cjs | simulated fights, message checks and tuning panel checks |
