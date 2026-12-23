# A room to relax in

Asked for by the creator on 2026-12-23: weather (chosen, not real-time), much more decor, sounds,
old keepsakes coming back, and real things (plushies) scanned in 3D and placed in the room.
The creator keeps the creative calls: names, colours, which pieces, how loud.

## 1. Weather and sound

- `decor.weather`, picked in a Weather tab. First entry is the default, so existing rooms do not change.
  clear, cloudy, rain, storm, snow, fog, petals (spring blossom), leaves (autumn), fireflies (summer night).
- Weather changes three things: the light (a pure function over `Ambience`), the sky in the window, and what
  falls or drifts outside the glass. Nothing falls inside the room, except fireflies, which may wander in.
- Lightning is a soft, slow glow, never a flash (photosensitivity), and is off with reduced motion.
- Friends see the owner's weather.
- Sound is made in code with Web Audio (no files to download or license): rain, wind, far thunder, crickets,
  a crackle for the candle, soft thuds when a piece or keepsake lands. Off until switched on, because browsers
  need a tap first; the choice and the volume stay on the device, not in the decor. Silent in a hidden tab.

## 2. Real things, scanned

- The scan is made in a phone app that exports GLB. The app does not scan by itself: that needs either a depth
  sensor or a paid reconstruction service, and a web page has neither.
- "Bring in a scan" in Decorate: choose a .glb, see it turn on a plate, stand it upright, crop the table away,
  give it a name and its real height in cm, save.
- Everything heavy happens in the browser before upload: one mesh, at most 15,000 triangles, one 1024 px WebP
  texture, metres or not made irrelevant by the height. At most 3 MB stored. The server checks the GLB header and
  the size, and never trusts the content type.
- Files are private like paint: owner and accepted friends only, a new id for each, deleted with the scan.
- 12 fixed piece ids, `scan-1` to `scan-12`, so placing, basket, undo and friends work as for all pieces.
  Its footprint comes from the saved size. Lit by the room's live lights, tinted to sit with the baked light,
  with a round soft shadow.

## 3. More decor

- Modelled and baked in Blender like the rest, in the basket until taken out, so no room changes by itself.
- First set: bookshelf, floor cushion, floor lamp, record player, guitar, tea set, globe, telescope, terrarium,
  stack of games, a second rug, a bunting. Plus cat coats: ginger, grey, black, white, calico.
- Budget: first visit stays under 6 MB for the room.

## 4. Keepsakes coming back

- "On this day": a keepsake from the same day in an earlier month or year waits on the desk as a small note.
  Nothing is moved out of its box.
- Search by title, note, tag and date.

## Order

Shared catalogue first, then 1, 2 and 3 next to each other, then 4. Each part is merged when its tests pass.
