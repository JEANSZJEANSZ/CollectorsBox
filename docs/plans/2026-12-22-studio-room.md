# The studio: a Hozy-level room

## Decided by the creator (2026-12-22)

- Target: the look of the game Hozy. A cutaway room like a dollhouse, detailed furniture, soft realistic light, sun patches with leaf shadows.
- Style: a **plant-filled studio**. Tall window, many hanging and potted plants, light wood, linen and rattan.
- The app opens on the whole room. Tapping the desk or shelf glides the camera in to today's desk view, where keepsakes are played with.
- Look approved from still pictures. A sleeping cat lies on the rattan chair, the backdrop colour can be changed like the wall and wood, and the broken-brick edges stay.
- Every model is made for this app, in Blender, from scripts in `art/room/`. No downloaded models.

This replaces the earlier decision to leave the room out.

## How it works

- `art/room/build.py` builds the room in the app's own coordinates, so the desk, shelf, boxes and physics stay where they are. App `(x, y, z)` in cm is Blender `(x, -z, y)` / 100.
- The room itself (walls, floor, desk, shelf, lamp) is static. Other pieces can be moved (see `2026-12-23-arrange-the-room.md`); each is lit alone and has its own soft shadow. Its light is calculated once in Blender (Cycles) and saved as light textures for several times of day. The app blends between them by the clock, so the phone does almost no lighting work.
- Light is stored separately from colour, so "Make it your own" can still recolour walls, wood and lamp.
- Boxes, keepsakes, streak calendar, trash can and the save moment stay live objects.

## Rebuilding the room

```
blender -b --factory-startup -P art/room/build.py -- --bake --out DIR --samples 512
blender -b --factory-startup -P art/room/build.py -- --thumbs --out DIR
python art/room/pack.py DIR
```

`pack.py` writes the files in `src/lib/scene/room/`. `--thumbs` draws the small pictures of the pieces for the basket. For a still picture instead: `-- --out look.png --time day`, and `-- --close globe,guitar --out DIR` for close-ups.

## Steps

1. **Look test:** one still picture. The creator approves the room before anything else is built.
2. Export the room and light textures. Budget: about 6 MB to download, 150k triangles, 60 fps on a mid-range phone.
3. Replace the code-built room, add the room view and the glide to the desk.
4. Reconnect decorating, clock light, friends' visits and offline use. Test, then compare against the approved picture.
