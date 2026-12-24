# Collector's Box

A cozy little desk for the small things you keep: ticket stubs, postcards, pressed flowers, wrappers, notes. Snap a keepsake with your phone and it lands on a 3D desk as a real object you can pick up, toss and stack. Every month gets its own box on the shelf.

Live at **[collectors-box.marqotone.space](https://collectors-box.marqotone.space)** (invite only).

## What it does

- **Snap and keep.** Take a photo or pick one from your gallery. Crop it flat as a card, or cut the object out of its background right in the browser, then blur anything private. You can also add the back side.
- **A desk with physics.** Keepsakes are 3D objects you can drag, drop and inspect up close. Wherever you leave them, the desk remembers.
- **Monthly boxes.** Each month's things go in a labelled box on the shelf. Open a box to spread it out, put it back, tidy up, and switch between years.
- **Make it your own.** Pick the wall, wood, box colours, lamp and plant, and add extras like a rug, fairy lights or a sleeping cat. Friends see it when they visit.
- **Paint your walls.** Pick a colour and drag a roller over either wall, freehand. Paint goes on wet, dries matte, slips behind the plants and pictures, and stays exactly where you put it. Friends see your walls when they visit.
- **Look around.** Pinch or scroll to zoom in, drag to turn the room, and slide with two fingers (or the right mouse button). It never turns far enough to show the missing back. On a keyboard: `+`, `-` and `0`. While arranging, the view stays where you put it, and Shift with the wheel turns the chosen piece.
- **Arrange your room.** Drag the furniture, plants and pictures wherever you like, turn them, or put them away in the basket. Nothing refuses to be placed: a piece slides round what is in the way. The cat stays on its chair. The basket starts with more to take out, such as a bookshelf, a guitar, a telescope and a tea set, and the cat has five coats to choose from. Friends see your arrangement when they visit.
- **Bring in something real.** Scan a plushie with a phone app, open the GLB file, stand it up, cut the table away and say how tall it is. It is made small enough on your own device, then stands in the room like any other piece. Friends see it when they visit.
- **Light that follows your clock.** Bright mornings, golden afternoons, and a lamp-lit desk at night.
- **Weather you choose.** Rain on the glass, snow, fog, blossom, autumn leaves, or fireflies that come out at dusk. It changes the light in the room, and friends see it when they visit.
- **Room sounds.** Rain, wind, birds, crickets and a crackling candle, all made in code. Off until you switch them on; the volume stays on your device.
- **Daily streak.** A little desk calendar counts the days in a row you've added something.
- **Friends.** Invite people with a link and visit their desks read only. Private items stay private.
- **Trash with second chances.** Drop something in the bin to delete it, and restore it any time within 30 days.
- **Works offline.** Installable as an app. If you snap something without a connection, it waits on your phone and uploads later.

## Stack

| Part | Tech |
| --- | --- |
| App | [SvelteKit](https://svelte.dev/docs/kit) with Svelte 5 runes, TypeScript |
| 3D and physics | [Threlte](https://threlte.xyz) (three.js) and Rapier |
| Cut-out | U²-Net (u2netp) running on-device with onnxruntime-web |
| Hosting | Cloudflare Workers with static assets |
| Data | Cloudflare D1 (SQLite) via Drizzle, images in Cloudflare R2 |
| Sign-in | Google OAuth via [arctic](https://arcticjs.dev) |
| Offline | Workbox service worker via `@vite-pwa/sveltekit` |
| Tests | Vitest (unit and server) and Playwright (end to end) |

## Getting started

You need Node 24 (see `.nvmrc`) and npm.

```sh
npm install
cp .dev.vars.example .dev.vars   # fill in your Google OAuth client, or keep DEV_LOGIN=1
npm run db:migrate:local
npm run dev
```

With `DEV_LOGIN=1` in `.dev.vars`, you can sign in locally without Google. This only works in development and is refused in production builds.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run preview` | Serve the production build locally |
| `npm run check` | Type check with svelte-check |
| `npm test` | Unit and server tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright, uses installed Microsoft Edge) |
| `npm run test:pwa` | Offline and service worker test against the production preview |
| `npm run db:migrate:local` | Apply D1 migrations locally |
| `npm run db:migrate:remote` | Apply D1 migrations to the deployed database |
| `npm run deploy` | Build, migrate the live database and deploy to Cloudflare |

## Project layout

```
src/
  lib/
    capture/   photo decode, crop, cut-out, blur, encode and the capture screens
    paint/     painting the walls: strokes, undo, the roller and its tools
    arrange/   moving furniture about: dragging, the tag beside a piece, the basket
    scan/      real things: opening a scan, cutting and shrinking it (in a worker), showing it in the room
    scene/     the 3D desk: shelf, boxes, items, trash can, camera and physics
    sound/     room sounds made with the Web Audio API, and the sound button
    server/    D1 access, auth, items, friends, invites, validation
    offline/   upload queue for snaps taken without a connection
    ui/        shared UI: icons, ticket, buttons
  routes/      pages (desk, login, invite, friends, visit a desk) and API endpoints
migrations/    D1 schema
e2e/           Playwright tests
tests/server/  server tests against a local D1
```

## Deploying

The whole app runs on Cloudflare's free tier. See [docs/DEPLOY.md](docs/DEPLOY.md) for the full walk-through: database, image bucket, Google sign-in, secrets and migrations.

## Credits

- Cut-out model: [U²-Net](https://github.com/xuebinqin/U-2-Net) (u2netp) by Xuebin Qin et al., Apache 2.0. The file is distributed via [rembg](https://github.com/danielgatis/rembg).
