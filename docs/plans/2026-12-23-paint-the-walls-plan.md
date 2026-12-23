# Paint the Walls Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let each person paint their own two walls freehand with a 3D roller, and let friends see the result.

**Architecture:** Strokes are drawn into one see-through canvas per wall, which the wall shader lays over the ready-made colour before the stored light is applied. On Done, each changed wall is uploaded as a WebP to R2 and its id is saved in the existing decor JSON, so no migration is needed. Painting is a mode inside the existing decorate panel, so its X and Done keep their meaning.

**Tech Stack:** SvelteKit, Svelte 5 runes, Threlte / three.js, Cloudflare D1 + R2, Vitest, Playwright.

**Spec:** `docs/plans/2026-12-23-paint-the-walls-design.md`

## Global Constraints

- No emoji or Unicode symbols as icons. New icons are drawn in `src/lib/ui/Icon.svelte` (24px viewBox, `currentColor` stroke, round caps).
- World units are centimetres. Back wall: plane z = -100, x -150 to 118, y -70 to 170. Left (window) wall: plane x = -150, z -100 to 136, y -70 to 170.
- An unpainted room renders exactly as it does now: the paint code is behind a shader define that is off without paint.
- No limit on the amount of paint. Memory and frame cost must not grow with the number of strokes.
- With `prefers-reduced-motion`, the camera cuts instead of gliding and paint appears already dry.
- Friends' paint is never cached; strangers get 404.
- Strokes are never snapped, straightened or filled in.
- Existing tests that compare a whole `Decor` gain `paint: { back: null, side: null }`; no other expectation in them changes.

## Review Focus

1. **Existing paint fails to load, then the person paints and saves:** the old wall must not be replaced by a near-empty one. Painting stays off for that wall until it loads. (Task 2, Task 5)
2. **X or Escape pressed after a lot of painting:** ask before discarding. (Task 5)
3. **Save fails halfway (upload worked, decor didn't):** the panel stays open, the paint is still there, and Done works on a second try. (Task 5)
4. **A second finger touches the screen mid-stroke:** it is ignored; no line jumps across the wall. (Task 4)
5. **A ready-made wall is picked while paint covers it:** say why nothing seems to change and offer "Start fresh". (Task 5)

## Files

| File | Responsibility |
| --- | --- |
| `src/lib/shared/decor.ts` | `WallSide`, `Decor.paint`, id checking |
| `src/lib/server/paint.ts` (new) | Store, check and delete wall pictures in R2 |
| `src/routes/api/me/paint/+server.ts` (new) | Upload one wall picture |
| `src/routes/api/images/[...key]/+server.ts` | Serve wall pictures to owner and friends |
| `src/lib/paint/wall.ts` (new) | Wall sizes, world-to-canvas mapping, colours, widths. No DOM, no three.js |
| `src/lib/paint/WallPaint.svelte.ts` (new) | One wall's canvases: strokes, undo, drying, load, export. No three.js |
| `src/lib/paint/PaintSession.svelte.ts` (new) | Both walls plus the chosen tool; upload |
| `src/lib/paint/Painter.svelte` (new) | Pointer to wall, and the 3D roller |
| `src/lib/paint/PaintTools.svelte` (new) | Colour tray, widths, undo, start fresh, switch wall |
| `src/lib/scene/room/studio.ts`, `Room.svelte` | Paint in the wall shader |
| `src/lib/scene/view.ts`, `CameraRig.svelte` | Facing a wall, held still |
| `src/lib/scene/DecorPanel.svelte`, `Scene.svelte`, `SceneContent.svelte`, both `+page.svelte` | Wiring |

---

### Task 1: Store and serve wall paint

**Files:** Modify `src/lib/shared/decor.ts`, `src/lib/server/decor.ts`, `src/routes/api/images/[...key]/+server.ts`, `src/routes/api/items/+server.ts`, `src/routes/+page.server.ts`. Create `src/lib/server/paint.ts`, `src/routes/api/me/paint/+server.ts`. Test: `src/lib/shared/decor.test.ts`, `tests/server/paint.test.ts` (new), `tests/server/decor.test.ts`.

**Interfaces - Produces:**
- `type WallSide = 'back' | 'side'`; `Decor.paint: Record<WallSide, string | null>`
- `paintUrl(ownerId: string, id: string): string` in `shared/decor.ts`, giving `/api/images/u/{ownerId}/paint/{id}.webp`
- `POST /api/me/paint` with a raw WebP body, answering `{ id: string }`
- `putPaint(env, userId, bytes: ArrayBuffer): Promise<string>`, `deletePaint(env, userId, ids: string[]): Promise<void>`, `paintExists(env, userId, id): Promise<boolean>`
- The owner's page data gains `userId: string`

- [ ] **Step 1: Write failing tests.** In `decor.test.ts`:
  - `paint ids must be UUIDs`: `normalizeDecor({ paint: { back: uuid, side: '../x' } }).paint` equals `{ back: uuid, side: null }`; for `paint` of `null`, `'x'`, `[]` or missing, both are `null`.

  In `paint.test.ts`:
  - `upload round trips for the owner`: POST gives 200 and a UUID; GET of `paintUrl` gives the same bytes, `content-type: image/webp`, `x-cb-cacheable: 1`.
  - `friends can see paint, uncached; strangers get 404`: friend 200 with `cache-control: private, no-store` and no `x-cb-cacheable`; stranger 404; after unfriending 404; signed out 401.
  - `bad uploads are 400 and store nothing`: empty body, PNG bytes, more than 2 MB of WebP. Signed out is 401.
  - `saving decor deletes only the paint it replaced`: save A, then save B; A's object is gone, B's remains. A wall set to `null` deletes its object. An unchanged id is kept.
  - `paint that isn't yours or doesn't exist is refused`: PUT decor with an unknown id, or another user's id, is 400 and leaves the stored decor unchanged.
- [ ] **Step 2:** `npx vitest run decor paint`. Expected: FAIL on the missing field and modules.
- [ ] **Step 3: Implement.** Move the WebP signature check out of `api/items/+server.ts` into `server/images.ts` as `isWebp(bytes: Uint8Array): boolean` and reuse it. `saveDecor` checks only ids that differ from the stored ones (throwing `ValidationError`), writes the row, then deletes replaced objects; a failed delete never fails the save.
- [ ] **Step 4:** `npm test` and `npm run check`. Expected: PASS, 0 errors.
- [ ] **Step 5: Commit** `feat: store wall paint and show it to friends only`

### Task 2: A wall you can paint on

**Files:** Create `src/lib/paint/wall.ts`, `src/lib/paint/WallPaint.svelte.ts`, `src/lib/paint/PaintSession.svelte.ts`. Test: `src/lib/paint/wall.test.ts`, `src/lib/paint/WallPaint.test.ts`.

**Interfaces - Consumes:** `WallSide`, `paintUrl`, `encodeWebp` from `capture/encode`. **Produces:**

```ts
// wall.ts
export interface WallArea { axis: 'x' | 'z'; from: number; to: number; bottom: number; top: number; at: number; px: { w: number; h: number } }
export const WALL_AREAS: Record<WallSide, WallArea>;      // long edge 1024 px, same scale both ways
export function toCanvas(wall: WallSide, along: number, y: number): { x: number; y: number }; // top of the wall is y = 0
export const ROLLERS: { id: 'small' | 'medium' | 'large'; label: string; cm: number }[];      // 8, 18, 32 cm
export const TRAY: { label: string; color: string }[];     // 12 colours, #rrggbb

// WallPaint.svelte.ts
export interface Stroke { color: string; width: number; points: { x: number; y: number }[] } // canvas pixels
export class WallPaint {
	constructor(wall: WallSide, makeCanvas?: (w: number, h: number) => HTMLCanvasElement);
	readonly canvas: HTMLCanvasElement;   // paint, see-through where bare
	readonly wet: HTMLCanvasElement;      // a quarter of the size; alpha is wetness
	status: 'empty' | 'loading' | 'ready' | 'failed';   // $state
	version: number; wetVersion: number;  // $state; raised when that canvas changes
	hasPaint: boolean; dirty: boolean; canUndo: boolean; // $state
	load(url: string): Promise<void>;
	begin(color: string, cm: number, x: number, y: number): void;
	move(x: number, y: number): void;
	end(): void;
	undo(): void;
	clear(): void;                        // undoable
	dry(seconds: number): void;           // fades wetness to nothing over 1.6 s
	toBlob(): Promise<Blob>;
}

// PaintSession.svelte.ts
export class PaintSession {
	constructor(ownerId: string, saved: Decor['paint']);
	walls: Record<WallSide, WallPaint>;
	facing: WallSide | null; color: string; roller: 'small' | 'medium' | 'large'; // $state
	dirty: boolean;                       // getter
	save(): Promise<Decor['paint']>;      // uploads dirty walls only
	saved(paint: Decor['paint']): void;   // marks this as the saved state
	discard(): Promise<void>;             // back to the last saved state
}
```

- [ ] **Step 1: Write failing tests** (a recording fake canvas context stands in for jsdom's missing one):
  - `corners of each wall land on corners of its canvas`, and the middle on the middle.
  - `a tap leaves a dab as wide as the roller`.
  - `a drag draws through the exact points given`: no snapping, no smoothing.
  - `undo removes the last stroke only`, and undoing a clear brings the paint back.
  - `memory stays bounded`: after 500 strokes, at most 30 undo steps are kept and `canUndo` is true.
  - `painting is refused until saved paint has loaded`: while `loading` or `failed`, `begin` changes nothing and `dirty` stays false; calling `load` again after a failure works.
  - `save uploads only dirty walls`: with only `back` painted there is one POST and `side` keeps its id. A cleared wall gives `null` with no upload.
  - `a retried save does not upload the same picture twice`.
- [ ] **Step 2:** `npx vitest run src/lib/paint`. Expected: FAIL, modules missing.
- [ ] **Step 3: Implement.** Each stroke is flat colour, `lineCap: 'butt'`, `lineJoin: 'round'`; a tap is a rectangle of roller width by 6 cm. The roller's grain comes from the shader (Task 3), so pictures stay small. Undo keeps a base canvas plus the last 30 actions; an older action is drawn into the base and dropped. Never store one full canvas per step.
- [ ] **Step 4:** Run again. Expected: PASS.
- [ ] **Step 5: Commit** `feat: paintable walls with undo`

### Task 3: Show paint in the room

**Files:** Modify `src/lib/scene/room/studio.ts`, `Room.svelte`, `Scene.svelte`, `SceneContent.svelte`, `src/routes/+page.svelte`, `src/routes/u/[userId]/+page.svelte`. Test: `e2e/paint.spec.ts` (new).

**Interfaces - Consumes:** `PaintSession`, `WALL_AREAS`. **Produces:** optional prop `paint?: PaintSession` on `Scene`, `SceneContent` and `Room`. Both pages create a session in the browser from `data.userId` or `data.owner.id`.

- [ ] **Step 1: Write failing e2e test** `saved paint shows up for its owner and a visiting friend`: upload a solid `#2f6fb0` picture, save it as the back wall, reload; a screenshot patch of bare back wall has blue as its strongest channel. The same holds on a friend's visit.
- [ ] **Step 2:** `npx playwright test paint --trace off`. Expected: FAIL, the wall is still cream.
- [ ] **Step 3: Implement** a `PAINT` define on `wall` and `side` parts, switched on only while that wall has paint. Colour rule, before light is applied:

```glsl
// p: premultiplied paint sample at this point; baked: the wall's BAKED colour, linear
// grain: fine streaks from vWorld, 0.97 to 1.03; w: wetness 0 to 1
color = color * (1.0 - p.a) + p.rgb / baked * grain * (1.0 - 0.14 * w);
```

  Only the inner face takes paint (within 1 cm of the wall plane). Textures update when `version` or `wetVersion` changes, and are disposed with the room.
- [ ] **Step 4:** Run the e2e test, `npm run check`, and compare an unpainted room screenshot with one from `main` at `?clock=12:00`. Expected: PASS and no visible difference.
- [ ] **Step 5: Commit** `feat: paint shows on the walls under the room's own light`

### Task 4: The roller

**Files:** Create `src/lib/paint/Painter.svelte`. Modify `view.ts`, `CameraRig.svelte`, `Scene.svelte`, `SceneContent.svelte`. Test: `src/lib/scene/view.test.ts`, `e2e/paint.spec.ts`.

**Interfaces - Produces:** `wallShot(wall: WallSide, aspect: number, tall?: number): Shot`. While `paint.facing` is set, `Scene` lays a full-size `data-testid="paint-surface"` element over the canvas, so boxes and keepsakes can't be tapped by accident.

- [ ] **Step 1: Write failing tests.**
  - `wallShot fits the whole wall` for both walls at aspects 0.46, 1 and 2: all four corners project inside the free part of the frame. Azimuth is 0 for `back` and 90 degrees for `side`.
  - e2e `dragging paints where the pointer went`: with the session facing the back wall, drag across bare wall; a patch on the path changes and one well off it does not.
  - e2e `a second finger is ignored`: a second pointer mid-stroke adds no paint at its position.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3: Implement.** Pointer to camera ray to wall plane to `toCanvas`; use `getCoalescedEvents()` so fast strokes stay smooth. Track one `pointerId`; `pointercancel` ends the stroke. In `CameraRig`, `facing` glides to `wallShot` and ignores drag and tilt. The roller (sleeve in the paint colour, wire frame, wooden handle) is built in code, turns to follow the stroke, spins as it rolls, and is drawn over furniture so it never disappears.
- [ ] **Step 4:** Run again. Expected: PASS.
- [ ] **Step 5: Commit** `feat: a roller that paints where you drag`

### Task 5: Paint tools in the decorate panel

**Files:** Create `src/lib/paint/PaintTools.svelte`. Modify `DecorPanel.svelte`, `Icon.svelte` (add `roller`, `turn`), `src/routes/+page.svelte`. Test: `e2e/paint.spec.ts`.

**Interfaces - Consumes:** `PaintSession` as a new required `paint` prop on `DecorPanel`.

Copy: button `Paint`; tools `Other wall`, `Undo`, `Start fresh`, `Any colour`, `Back to choices`; widths `Small`, `Medium`, `Large`.

- [ ] **Step 1: Write failing e2e tests.**
  - `paint survives Done and a reload`; `closing discards it`.
  - `closing with new paint asks first`: X and Escape both show `Throw away your new paint?` with `Keep painting` and `Throw away`. With nothing painted there is no question.
  - `a failed save keeps the paint, and Done works the second time`: once with the upload failing, once with the decor save failing.
  - `paint that can't load can't be painted over`: with the picture returning 500, the tools show `Couldn't load your paint.` and `Try again`, and the saved id is unchanged after Done.
  - `picking a ready-made wall under paint explains itself`: shows `Your paint is on top of this.` with a `Start fresh` button, which clears both walls.
  - At 390 x 844 the tools take at most 40% of the height and nothing overflows sideways.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3: Implement.** Paint mode replaces the panel's tabs and options; the header stays. Done runs `paint.save()`, then PUTs the decor with those ids, then `paint.saved()`. Colours are a radio group and widths another, both keyboard reachable with visible labels or `aria-label`s.
- [ ] **Step 4:** Run again. Expected: PASS.
- [ ] **Step 5: Commit** `feat: paint your walls from the decorate panel`

### Task 6: Whole-app check

**Files:** Modify `README.md` (one paragraph on painting), `e2e/pwa.spec.ts`.

- [ ] **Step 1:** Extend the PWA test: own painted wall still shows offline after a reload, and a friend's paint is not in any cache.
- [ ] **Step 2:** `npm run check`, `npm test`, `npm run test:e2e -- --trace off`, `npm run test:pwa -- --trace off`. Expected: all pass.
- [ ] **Step 3:** Look at painted walls at 390 x 844 at `?clock=08:00`, `13:00`, `18:00` and `23:00`. Paint must take the sun patches and night light like the wall round it. Search `src/` for non-ASCII icon stand-ins.
- [ ] **Step 4: Commit** `docs: cover painting the walls`. Pushing and deploying stay with the creator.
