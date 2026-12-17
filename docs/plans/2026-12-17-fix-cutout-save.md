# Fix: saving a cut-out keepsake fails with "Something went wrong saving"

## Bug

On the phone (reported on iPhone Safari, reproduced in desktop Chromium too): Snap something → pick or take a photo → **Cut out shape** → **Use this** → Skip blur → Skip back → **Put it in the box**. The red alert "Something went wrong saving. Please try again." appears and nothing is saved.

The plain corner-crop path ("Looks good") saves fine, which is why the existing e2e tests pass: none of them saves a cut-out.

## Root cause (confirmed)

Reproduced with a Playwright probe. The browser logs:

```
DataCloneError: Failed to execute 'put' on 'IDBObjectStore': [object Object] could not be cloned.
```

Data flow:

1. `src/lib/capture/ui/CaptureFlow.svelte` declares `let front = $state<...>(null)`. Svelte 5 `$state` deep-proxies plain objects and arrays.
2. `cutResult()` assigns `front = { pixels, kind: 'cutout', outline: r.outline }`. Reading `front.outline` now returns a **Proxy** of the outline array (for a card, `outline` is `null`, so no proxy, which is why cards save).
3. `save()` passes `outline: front.outline` into `newItemMeta()`, so `meta.outline` is a Proxy.
4. `enqueueItem()` (`src/lib/offline/queue.ts`) calls idb-keyval `set()`, which runs IndexedDB's structured clone. Structured clone cannot clone a Proxy → `DataCloneError`.
5. It is not a `CaptureError`, so `save()` shows the generic "Something went wrong saving" message.

`CropStep.svelte` already guards against this for corners with `$state.snapshot(corners)`; the cut-out path never got the same treatment.

## Fix

Use `$state.raw` for the photo data in `CaptureFlow.svelte`. Every assignment to `front` and `back` replaces the whole object (`front = {...}`, `back = ...`), never mutates a field, so `$state.raw` keeps reactivity and stops Svelte from proxying the outline and the large pixel buffers.

## Tasks

Work on branch `claude/bold-goldberg-2nc7z3`. Follow TDD: write the failing test first, watch it fail, then fix.

### Task 1: Failing e2e test for saving a cut-out

1. In `e2e/helpers.ts`, add an exported `makeObjectPng(w = 500, h = 500): Buffer` that builds a valid RGB PNG of a solid dark-red disc (radius about 30% of the shorter side, colour `#c82828`) centred on a near-white `#f5f5f5` background. Reuse the existing PNG chunk/CRC code from `makePng` (factor a small shared `encodePng(w, h, pixel(x, y) => [r, g, b])` helper rather than copy-pasting). The plain gradient from `makePng` is not usable here: the cut-out model answers "Couldn't find the item" for it.
2. In `e2e/capture.spec.ts`, add a test `'save a cut-out keepsake'`:
   - `login(page)`, wait for `canvas`, `page.waitForTimeout(1500)` like the other tests.
   - Click **Snap something**, `setInputFiles` on `[data-testid=capture-gallery-input]` with `makeObjectPng()`.
   - Click **Cut out shape**, then **Use this** (allow a long timeout, 120 s: the model loads on first use).
   - Click **Skip** (blur), **Skip** (back), **Put it in the box**.
   - Expect `Saved to <Month> box` visible (same pattern as the first test).
   - Fetch `/api/items` and expect one item with `kind === 'cutout'` and a non-empty `outline` array.
3. Run it and confirm it **fails** with the "Something went wrong saving" alert.

### Task 2: Stop the dev server reloading mid cut-out

In dev, Vite discovers `onnxruntime-web/wasm` lazily the first time the cut-out opens, re-optimizes dependencies and reloads the page, which closes the capture flow. This makes the new test flaky on a cold dev server.

- In `vite.config.ts`, add a top-level `optimizeDeps: { include: ['onnxruntime-web/wasm'] }` next to `plugins`.
- Verify: with the Vite cache cleared (`rm -rf node_modules/.vite`), the Task 1 test reaches the "Use this" button on its first try without the page reloading.
- If including it breaks the dev server or the model load (check the browser console), revert this task and instead make the test retry once: after clicking Cut out shape, if `.cap` is gone after the reload, start the flow again. Say which route you took in the report.

### Task 3: The fix

In `src/lib/capture/ui/CaptureFlow.svelte`:

```ts
let front = $state.raw<{ pixels: Pixels; kind: Kind; outline: [number, number][] | null } | null>(null);
let back = $state.raw<Pixels | null>(null);
```

Nothing else in the file mutates `front` or `back` in place (check: every write is a full reassignment, including `blurred()` which spreads into a new object). Do not change `bitmap`; it holds an `ImageBitmap`, which Svelte doesn't proxy.

Run the Task 1 test again: it must now pass.

### Task 4: Unit guard so this can't silently return

In `src/lib/capture/submit.test.ts` (or a new `src/lib/offline/queue.test.ts` case, whichever fits better; the queue test already uses `fake-indexeddb`), add a test that `enqueueItem` stores a meta whose `outline` is a `[number, number][]` and reads it back intact with `pendingItems()`. This documents that the queue needs plain data. Keep it small.

### Task 5: Verify everything

Run all of these and report the actual output summary for each:

- `npm test` (Vitest): all pass.
- `npm run check` (svelte-check): no new errors.
- The full e2e suite. This machine has no Microsoft Edge; use the scratch config `pw.local.config.ts` in the repo root, which points Playwright at the preinstalled Chromium:
  `npx playwright test -c pw.local.config.ts --trace off --reporter=line`
  It needs `.dev.vars` (already created from `.dev.vars.example`, with `DEV_LOGIN=1`) and local migrations (`npm run db:migrate:local`, already applied).
  All tests, including the new one, must pass.

### Task 6: Clean up and commit

- Delete the probe folder `e2e/_probe/` and `pw.local.config.ts` (scratch files, do not commit them). Do not commit `.dev.vars` (it is gitignored).
- Commit in small logical commits, e.g. `test: cover saving a cut-out keepsake`, `chore: pre-bundle onnxruntime-web in dev`, `fix: keep capture photo data unproxied so cut-outs save`. Commit this plan file too (`docs: plan for the cut-out save fix`).
- End each commit message with the attribution lines the session gives.
- Push: `git push -u origin claude/bold-goldberg-2nc7z3`. Do not open a pull request.

## Out of scope

- Restyling or other capture changes.
- The live deploy (`npm run deploy`). The fix reaches the phone only after the owner deploys.
