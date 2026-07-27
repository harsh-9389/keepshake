# Keepsake v2 — a card, not a chat

A composer where you write a themed, tonal card-style message, and a
**delivery page** where the recipient's link opens into a full-screen,
themed arrival sequence — envelope, wax-seal press, unfolding letter —
before settling into the card itself.

```
keepsake/
├── server.js               Express backend: cards API, AI-framing API, delivery route
├── lib/
│   ├── messageWriter.js    Pluggable AI drafting (Gemini + zero-setup template fallback)
│   └── cardStore.js        Pluggable card storage (Upstash Redis + local JSON fallback)
├── package.json
├── data/cards.json         Local fallback storage for saved cards (auto-created)
└── public/
    ├── theme-engine.js     Shared theme+tone data: palettes, motion, seal, pacing
    ├── index.html / styles.css / script.js     Composer + AI panel + live preview
    └── card/
        ├── view.html / view.css / view.js      Delivery page + arrival sequence
```

## How it works

- **Composer (`/`)**: pick a theme (Love / Family / Friendship) and a tone
  within it (e.g. Love → Romantic / Motherly / Fatherly / Gratitude), write
  the message (or use "Help me say it" to have AI draft one from context),
  add a photo, pick a background, hit **Seal** (the letter packs into an
  envelope, a mohar presses onto it, then it returns sealed), then
  **Get shareable link**.
- **Delivery page (`/card/:id`)**: opens full-screen in the theme/tone's own
  palette and motion. The envelope arrives already sealed; tapping the seal
  breaks it, the flap opens, the letter slides out, and the message reveals
  line by line. Fully respects `prefers-reduced-motion` — reduced-motion
  visitors land directly on the resting card, no animation.
- **Download PNG / PDF** works client-side (`html2canvas` + `jsPDF`, CDN-loaded)
  from both the composer preview and the delivery page's resting card.

## Card storage — why it matters if you're deploying this

Isolated in `lib/cardStore.js` — three functions (`getCard`, `saveCard`,
`cardExists`), so swapping backends later means editing one file.

- **With no Upstash variables set**: cards are stored in a local JSON file
  (`data/cards.json`). Works immediately, zero setup — but **most free hosting
  platforms wipe the filesystem on every restart/redeploy**, meaning every
  shareable link you generate will eventually stop working. Fine for local
  development; not fine for a real deployment.
- **With `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` set**: cards
  are stored in [Upstash](https://upstash.com) Redis instead — a free,
  permanent, no-credit-card-required tier (256MB / 500K commands per month),
  accessed over plain HTTPS. This storage is independent of your app's
  container, so cards **survive restarts, redeploys, and cold-start cycles**
  on hosts like Render. **Recommended before deploying anywhere public.**

To set it up: create a free account and database at
[upstash.com](https://upstash.com), then copy the **REST URL** and
**REST TOKEN** from your database's details page into your environment
(see below) — no other code changes needed.

## Run it locally

Requires Node.js 18+.

```bash
cd keepsake
npm install
npm start
```

Open **http://localhost:3000**. On startup, the terminal will tell you
exactly which card storage and AI drafting backends are active.

### Adding your keys (both optional)

Set them as environment variables — never paste them into any file:

```bash
export GEMINI_API_KEY="your-key-here"
export UPSTASH_REDIS_REST_URL="https://your-db.upstash.io"
export UPSTASH_REDIS_REST_TOKEN="your-token-here"
npm start
```

Or create a local `.env` file (already `.gitignore`-able) in the project root:

```
GEMINI_API_KEY=your-key-here
UPSTASH_REDIS_REST_URL=https://your-db.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-token-here
```

Get a Gemini key at [aistudio.google.com](https://aistudio.google.com) — no
credit card required. Get Upstash credentials at
[upstash.com](https://upstash.com) — also no credit card required.

For auto-restart on file changes during development:

```bash
npm run dev
```

## Hosting it online

Needs a small persistent Node server (share links and the AI endpoint are
server-side) — static-only hosting (Netlify, GitHub Pages) won't cover the
full feature set.

**Recommended: Render, with Upstash for card storage.**

1. Create a free database at [upstash.com](https://upstash.com) and copy its
   REST URL + REST TOKEN (see above).
2. Push this folder to a GitHub repo.
3. On [render.com](https://render.com), create a new **Web Service** pointing
   at the repo (free tier, no credit card required).
4. Build command: `npm install` · Start command: `npm start`.
5. Under the service's environment variables, add `UPSTASH_REDIS_REST_URL`,
   `UPSTASH_REDIS_REST_TOKEN`, and optionally `GEMINI_API_KEY`.
6. Done — you get a public URL, and share links look like
   `https://yourdomain.com/card/abc123`.

**Why Upstash matters here:** Render's free tier (like nearly every free
host) has an *ephemeral filesystem* — any local file changes are wiped
whenever the service restarts, redeploys, or wakes from being idle. Without
Upstash configured, that means `data/cards.json` resets and every previously
shared link stops working. With Upstash, cards live independently of the
app's container, so they survive all of that. The one remaining free-tier
quirk to know about: Render's free web services spin down after 15 minutes
of inactivity and take ~30–60 seconds to wake back up on the next visit —
annoying, but harmless.

### Vercel
Vercel's serverless functions don't share a writable filesystem across
requests at all, so `data/cards.json` won't work there even for casual
testing — Upstash (or another hosted store) is effectively required, not
just recommended, if you deploy to Vercel.

## Notes & limits

- Card storage: see the "Card storage" section above — use Upstash before
  deploying anywhere public, or links won't survive restarts.
- Photos are stored as base64 data URLs, capped at ~6MB per card.
- Links currently never expire; `createdAt` is stored if you want to add
  expiry/cleanup later.
- The Gemini free tier is rate-limited per Google Cloud project and may use
  inputs to improve their products — worth knowing since message context can
  be personal.
- The Upstash free tier is 256MB storage / 500,000 commands per month —
  generous for personal use (each card is a handful of commands), but worth
  knowing if you expect real traffic.
"# keepshake" 
