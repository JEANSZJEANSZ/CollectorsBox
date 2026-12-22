# Finishing Collector's Box

v1 (`docs/superpowers/plans/2026-12-06-collectors-box.md`) is built. This plan covers what is left for the complete app.

## Decided by the creator (2026-12-22)

- **In:** "Make it your own", decorating the desk space. Friends see it when they visit.
- **Out:** the explorable room, search/recaps, and notes or stickers on friends' desks.
- **Look:** keep low-poly; lighting follows the viewer's local clock (morning, afternoon, evening, night).
- **Save moment:** the month's box hops on the shelf, the keepsake drops in, a short sparkle burst follows.
- **Shipping:** push `main` after each tested milestone. The creator runs the deploy.

The exact colours, patterns and props are a first proposal. They live in one catalogue (`src/lib/shared/decor.ts`) so the creator can change them easily.

## Rules for all tracks

- Follow `CLAUDE.md`: no emoji or Unicode symbols as icons; use `src/lib/ui/Icon.svelte`.
- Units are centimetres, the desk top is y = 0. Keep it smooth on a mid-range phone: no new shadow-casting lights, no post-processing, few draw calls, dispose of textures and geometry you create.
- Honour `prefers-reduced-motion`. No guilt messaging, counts or rankings.
- Default decor must look like today's scene.
- Decor props never sit in the item play area on the desk, so saved keepsakes never collide with them.

## Track A: light that follows the clock

Owns `scene/ambience.svelte.ts` (and test), `scene/Lights.svelte`, `scene/Window.svelte`.

- Pure `ambienceAt(minutesOfDay)` interpolating smoothly between keyframes, including across midnight.
- The lamp barely glows by day and carries the scene at night. Night stays readable: keepsakes and box labels must be legible.
- The window shows a matching sky (sun warmth, dusk colours, night with stars).
- Updates about once a minute and when the tab becomes visible. In dev, `?clock=HH:MM` fixes the time.

## Track B: make it your own

Owns `shared/decor.ts` (and test), the `decors` table and migration, `server/decor.ts`, `api/me/decor`, `scene/DecorPanel.svelte`, `scene/Room.svelte`, `scene/Furniture.svelte`, `scene/Shelf.svelte`, `scene/props/*`, `u/[userId]/*`, the `load` in `routes/+page.server.ts`.

- Choose wall, wood, box colours, lamp, plant, and toggle small props. The scene previews changes live.
- `GET`/`PUT /api/me/decor`. Unknown or missing ids fall back to defaults, so removing a catalogue entry never breaks a desk.
- A friend's visit shows the owner's decor; strangers get nothing (404).

## Track C: save moment and v1 gaps

Owns `scene/MonthBox.svelte`, `scene/SaveCelebration.svelte`, `scene/CameraRig.svelte`, `scene/InspectView.svelte`, `offline/queue.ts`, `routes/+page.svelte`, `ui/Icon.svelte`, `capture/ui/*`.

- Box hop, keepsake drop and sparkle burst (at most about 1.2 s in total), driven by `store.celebration`.
- Uploads the server rejected are never shown today. Show them, with retry and discard.
- The note field allows 1000 characters when saving but 500 when editing. Use 1000 in both.
- The bottom bar wraps its labels onto two lines at 390 px when all three buttons show.
- Tilt parallax never works on iPhone, because iOS needs `DeviceOrientationEvent.requestPermission()` from a tap.

## Finish

- Full unit, server, e2e and PWA suites, plus a look at each time of day on a phone-sized screen.
- `npm run deploy` applies the new migration before uploading the Worker.
