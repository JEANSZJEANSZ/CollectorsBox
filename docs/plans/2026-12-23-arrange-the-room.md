# Arrange the room

Approved by the creator on 2026-12-23: "do some research about hozy and see how we can have the same experience as those then proceed with the best plan".

## Why

The creator wants a room they can fully customise, moving things "there these here". Our reading: the calm of putting things where they feel right, and a room friends recognise as theirs.

## What Hozy taught us

From store pages and reviews (Cozy Gaming Panda, Steam Deck HQ, Steam users). None of them document the exact controls.

| Hozy | Here |
|---|---|
| Things go anywhere and turn freely; no layout is wrong | Free placing, no grid, no score, no error messages |
| Players call placing fiddly | A piece never refuses: it slides round whatever is in the way and rests at the nearest free spot. Small things have large touch areas |
| Things come out of boxes in a fixed order; players ask for an inventory | A basket. Anything can go in or come out, in any order |
| Turning doesn't work on every device | Turn buttons beside the piece, hold to keep turning; also mouse wheel and keys |
| The camera is hard to handle | The view holds still, with one button to go closer to the desk |
| Things have weight | Pieces lift, sway behind the finger and settle with a small bounce. Respects reduced motion |

## What it does

- **Arrange the room** in the Decorate panel. Touch a piece and drag it.
- Floor pieces go on the floor. Small things go on the floor, desk, windowsill or side table. Pictures and the clock go on either wall. Hanging plants slide along the beam.
- What stands on the side table moves with it. The cat stays on its chair.
- A linen tag beside the chosen piece: turn left, turn right, put away.
- Undo, Put everything back, Done. Closing asks before throwing an arrangement away.
- Friends see it. Works with keyboard: every piece is also in a list, and arrow keys move it.

## Fixed

Desk, month shelf, lamp, curtains, fairy lights, wall shelves. Keepsakes, boxes, the close view and the stored lamplight depend on them. Tall things can't stand where they would hide the desk or the month boxes from the close view.

## Not now

New furniture, copies of a piece, resizing. The catalogue (`src/lib/shared/pieces.ts`) is where they would be added.

## Approaches

1. **Movable pieces with stored light, plus a stored soft shadow each (chosen).** Same look and speed as today. The sunny side of a piece turns with it, and it casts no sharp sun shadow.
2. **Live lighting for the whole room.** Correct everywhere, but loses the Hozy-like soft light and is too heavy for a phone.
3. **Fixed slots with light calculated for each.** Correct, but not free placing.

## How

1. `art/room`: every movable piece is its own group, seen from all sides, with a soft shadow picture (`shadows.webp`). The room is lit without them.
2. `src/lib/shared/pieces.ts`: catalogue, surfaces, `settle` (nearest free spot), `normalizeLayout`. Pure and unit tested.
3. `Decor.layout`: only what differs from the default. A save that doesn't mention it keeps the stored one, as with paint.
4. `src/lib/arrange/`: session (selection, undo), pointer handling, tag and panel tools.
5. `Room.svelte`, `Furniture.svelte`: draw pieces and what keepsakes bump into at their spots.
6. Unit, server and browser tests; look at it at four times of day.
