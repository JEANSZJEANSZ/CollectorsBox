# Paint the walls

Approved by the creator on 2026-12-23.

## Why

The creator wants to customise the room by painting its walls with a roller, "however we want freely", as in the game Hozy. Our reading, not their words: the point is both the calm feel of rolling paint on and a room that is visibly theirs.

## Goals

- **Paint** button in the Wall tab. The camera moves to face one wall; a button switches to the other. The view holds still while painting.
- Drag to roll. A 3D roller follows the pointer and leaves a wide, slightly textured stripe that goes on wet and dries matte.
- Strokes stay exactly where they are put. Half-painted walls, stripes, blocks and two-tone walls are all fine.
- A tray of colours that suit the room, a pick-any-colour option, and three roller widths. Paint never runs out.
- Paint stays off the window, furniture and pictures, and carries on behind them.
- Undo, and "Start fresh" to go back to the ready-made wall.
- Done saves and closing discards, as decorating does today.
- Each person paints their own room. Friends see it when they visit; strangers never can.

## Non-goals

Painting a friend's room, cleaning, paint on the floor or furniture, moving furniture, painting offline.

## Anti-goals

Snapping, straightening or auto-filling strokes. A paint limit. Losing painted work because a save failed. A room that gets slower the more it is painted.

## Constraints

- `CLAUDE.md`: no emoji or symbols as icons; new icons are drawn in `Icon.svelte`.
- Smooth on a mid-range phone. Honour `prefers-reduced-motion`.
- An unpainted room must look exactly as it does now.
- Paint is lit by the room's stored light, like the wall under it.

## Approaches

The creator left the technical choice to us.

1. **A picture per wall (chosen).** Strokes are drawn into a see-through picture laid over the wall colour, and that picture is saved. Its size stays about the same however much is painted, so paint really never runs out. It needs a small upload and an access check for friends.
2. **Saving every stroke and redrawing them.** No uploads and always sharp, but it grows with each stroke, so it would need a limit and would load more slowly over time.
3. **A grid of paintable tiles.** Smallest and simplest, but strokes would snap to squares, which isn't free painting.

## Left to the builder

Exact tray colours, roller widths, texture strength, drying time and undo depth. The first version is a proposal the creator can adjust.
