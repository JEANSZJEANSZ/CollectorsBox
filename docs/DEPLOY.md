# Deploying Collector's Box to Cloudflare

Everything runs on Cloudflare's free tier: one Worker (serves the app and its static files), a D1 database and an R2 bucket. You do the Cloudflare and Google steps yourself; nothing here creates accounts or sets secrets for you.

You need Node 22+, this repo installed (`npm install`), and a free Cloudflare account.

## 1. Sign in to Cloudflare

```
npx wrangler login
```

## 2. Create the database and the image bucket

```
npx wrangler d1 create collectors-box
npx wrangler r2 bucket create collectors-box-images
```

The first command prints a `database_id`. Paste it into `wrangler.toml`, replacing the all-zero placeholder:

```toml
[[d1_databases]]
binding = "DB"
database_name = "collectors-box"
database_id = "<paste it here>"
```

Keep the names `collectors-box` and `collectors-box-images` (or change `wrangler.toml` and the `db:migrate:*` scripts in `package.json` to match).

## 3. Deploy once to get your address

```
npm run deploy
```

Wrangler prints the Worker address, something like `https://collectors-box.<your-subdomain>.workers.dev`. You need it for the next step. (The first visit will fail to log in until steps 4 to 6 are done.)

## 4. Create the Google sign-in

1. Open Google Cloud Console, create or pick a project, and go to **APIs & Services, OAuth consent screen**. Set it up as **External** and add yourself and your friends' Google addresses as **test users** (or publish the app).
2. Go to **Credentials, Create credentials, OAuth client ID**, type **Web application**.
3. Add this **Authorized redirect URI** (your real address from step 3):
   `https://collectors-box.<your-subdomain>.workers.dev/login/google/callback`
4. Copy the client ID and client secret.

## 5. Set the secrets

```
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
npx wrangler secret put OWNER_EMAIL
```

`OWNER_EMAIL` is your own Google address. The first account is allowed without an invite only when its email matches it and nobody has signed up yet. Everyone after you needs an invite link.

**Never set `DEV_LOGIN` in production.** It only exists in your local `.dev.vars`, and the dev login route also refuses to run in a production build.

## 6. Create the tables

`npm run deploy` applies any new migrations by itself, so you only need this to run them on their own:

```
npm run db:migrate:remote
```

## 7. Deploy again and sign in

```
npm run deploy
```

Open your address, sign in with Google as the owner, then open **Friends** (top right) and use **Invite a friend** to create a link for each person.

## Everyday commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Local development (uses `.dev.vars` and a local database) |
| `npm run db:migrate:local` | Apply migrations to the local database |
| `npm run db:migrate:remote` | Apply migrations to the live database |
| `npm run deploy` | Build, apply new migrations to the live database, and publish |
| `npm test` | Unit and server tests |
| `npm run test:e2e` | Browser tests against the dev server |
| `npm run test:pwa` | Installability and offline tests against a production build |

## Smoke checklist after a deploy

- [ ] The home page loads and sends you to sign in.
- [ ] Signing in as the owner works and shows the desk.
- [ ] `https://<your-address>/login/dev?as=x` answers **404**.
- [ ] Snap a keepsake, save it, and see it in the right month box. The streak shows 1.
- [ ] Open the box, move an item, reload: it stays where you left it.
- [ ] Tap the brush, change the wall and add an extra, tap Done, reload: it is still there.
- [ ] Drag an item to the trash can, then Undo.
- [ ] Create an invite, open it in a private window with a second Google account, and see each other on the Friends page.
- [ ] On a phone, "Add to Home Screen" offers to install it. After one visit, turn on airplane mode: the desk still opens.
- [ ] Turn off airplane mode: anything captured offline uploads.

## Notes

- Photos are stored in R2 and only served through the app after an access check. The bucket is never public.
- Trash older than 30 days is deleted for good (rows and images) the next time its owner opens the desk.
- Free-tier limits are generous for a small friend group. Keep an eye on R2 storage if everyone snaps daily.
