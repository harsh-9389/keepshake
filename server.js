const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { draftMessage } = require('./lib/messageWriter');
const cardStore = require('./lib/cardStore');
const { rateLimit } = require('./lib/rateLimit');

// Minimal .env support so GEMINI_API_KEY=... / UPSTASH_...=... in a local
// .env file work without adding the `dotenv` dependency. Real env vars win.
(function loadDotEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf-8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) process.env[key] = value;
  }
})();

const app = express();
const PORT = process.env.PORT || 3000;

// Render (and most PaaS hosts) sit behind a reverse proxy — without this,
// every request looks like it comes from the same internal IP, which would
// make the rate limiter below useless.
app.set('trust proxy', 1);

// Allow largish payloads since photos are sent as base64 data URLs.
app.use(express.json({ limit: '8mb' }));

// index: false — we render index.html and card/view.html ourselves (to
// inject per-page Open Graph tags), so static serving shouldn't intercept
// those with the raw, unfilled template first.
app.use(express.static(path.join(__dirname, 'public'), { index: false }));

function makeId(len = 8) {
  return crypto.randomBytes(len).toString('base64url').slice(0, len);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const THEME_TONES = {
  love: ['romantic', 'motherly', 'fatherly', 'gratitude'],
  family: ['celebratory', 'comforting'],
  friendship: ['playful', 'nostalgic']
};
const ALLOWED_THEMES = Object.keys(THEME_TONES);
const ALLOWED_BGS = ['bg-1', 'bg-2', 'bg-3', 'bg-4', 'bg-5'];
const ALLOWED_LENGTHS = ['short', 'medium', 'long'];

function validTheme(theme) {
  return ALLOWED_THEMES.includes(theme) ? theme : 'love';
}
function validTone(theme, tone) {
  const tones = THEME_TONES[theme] || THEME_TONES.love;
  return tones.includes(tone) ? tone : tones[0];
}

// Card creation: generous enough for a real person writing a few cards,
// tight enough to stop scripted spam from burning through Upstash quota.
const createCardLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 12,
  message: 'Too many cards created from this connection — please wait a few minutes and try again.'
});

// AI framing hits a metered external API — kept stricter than card creation.
const frameMessageLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 15,
  message: 'Too many AI drafting requests — please wait a few minutes and try again.'
});

// ---------- API: save a card ----------
app.post('/api/cards', createCardLimiter, async (req, res) => {
  const { recipient, sender, message, theme, tone, bg, image } = req.body || {};

  if (!recipient || !message) {
    return res.status(400).json({ error: 'recipient and message are required' });
  }
  if (typeof recipient !== 'string' || recipient.length > 60) {
    return res.status(400).json({ error: 'invalid recipient' });
  }
  if (typeof message !== 'string' || message.length > 1000) {
    return res.status(400).json({ error: 'invalid message' });
  }
  if (image && typeof image === 'string' && image.length > 6_000_000) {
    return res.status(400).json({ error: 'image too large' });
  }

  const safeTheme = validTheme(theme);
  const safeTone = validTone(safeTheme, tone);

  try {
    let id = makeId();
    let tries = 0;
    while (await cardStore.cardExists(id) && tries < 5) { // avoid the astronomically unlikely collision
      id = makeId();
      tries++;
    }

    const card = {
      id,
      recipient: recipient.slice(0, 60),
      sender: (sender || 'a friend').toString().slice(0, 60),
      message: message.slice(0, 1000),
      theme: safeTheme,
      tone: safeTone,
      bg: ALLOWED_BGS.includes(bg) ? bg : 'bg-1',
      image: typeof image === 'string' ? image : null,
      createdAt: new Date().toISOString()
    };
    await cardStore.saveCard(id, card);

    res.status(201).json({ id, url: `/card/${id}` });
  } catch (err) {
    console.error('[cards] failed to save:', err);
    res.status(502).json({ error: 'Could not save the card right now' });
  }
});

// ---------- API: fetch a card ----------
app.get('/api/cards/:id', async (req, res) => {
  try {
    const card = await cardStore.getCard(req.params.id);
    if (!card) return res.status(404).json({ error: 'not found' });
    res.json(card);
  } catch (err) {
    console.error('[cards] failed to fetch:', err);
    res.status(502).json({ error: 'Could not fetch the card right now' });
  }
});

// ---------- API: AI-assisted message framing ----------
// Works with zero setup (template fallback). Upgrades to real Gemini output
// automatically once GEMINI_API_KEY is set in the environment.
app.post('/api/frame-message', frameMessageLimiter, async (req, res) => {
  const { context, theme, tone, length } = req.body || {};

  if (!context || typeof context !== 'string' || !context.trim()) {
    return res.status(400).json({ error: 'context is required' });
  }
  if (context.length > 1200) {
    return res.status(400).json({ error: 'context is too long (max 1200 characters)' });
  }

  const safeTheme = validTheme(theme);
  const safeTone = validTone(safeTheme, tone);
  const safeLength = ALLOWED_LENGTHS.includes(length) ? length : 'medium';

  try {
    const { text, source } = await draftMessage({
      context: context.trim(),
      theme: safeTheme,
      tone: safeTone,
      length: safeLength
    });
    res.json({ message: text, source });
  } catch (err) {
    console.error('[frame-message] failed:', err);
    res.status(502).json({ error: 'Could not draft a message right now' });
  }
});

// ---------- delivery page ----------
// Server-renders view.html per request (rather than serving the static file)
// so link previews in WhatsApp/iMessage/Slack/etc. show the right title,
// description, and themed image — those scrapers don't run JavaScript, so
// this has to happen before the page ever reaches a browser.
app.get('/card/:id', async (req, res) => {
  const origin = `${req.protocol}://${req.get('host')}`;
  const cardUrl = `${origin}/card/${req.params.id}`;

  let card = null;
  try {
    card = await cardStore.getCard(req.params.id);
  } catch (err) {
    console.error('[card page] failed to fetch card for preview tags:', err);
  }

  const ogTitle = card ? `A card for ${card.recipient} · Keepsake` : "You've received a card · Keepsake";
  const ogDescription = card ? `${card.sender} sent you a card. Tap to open it.` : 'Tap to open your card.';
  const ogImage = `${origin}/og/${card ? card.theme : 'default'}.png`;

  try {
    let html = fs.readFileSync(path.join(__dirname, 'public', 'card', 'view.html'), 'utf-8');
    html = html
      .split('{{OG_TITLE}}').join(escapeHtml(ogTitle))
      .split('{{OG_DESCRIPTION}}').join(escapeHtml(ogDescription))
      .split('{{OG_IMAGE}}').join(escapeHtml(ogImage))
      .split('{{OG_URL}}').join(escapeHtml(cardUrl));
    res.set('Content-Type', 'text/html');
    res.send(html);
  } catch (err) {
    console.error('[card page] failed to render:', err);
    res.sendFile(path.join(__dirname, 'public', 'card', 'view.html'));
  }
});

// ---------- homepage / composer ----------
function renderHome(req, res) {
  const origin = `${req.protocol}://${req.get('host')}`;
  try {
    let html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf-8');
    html = html.split('{{ORIGIN}}').join(escapeHtml(origin));
    res.set('Content-Type', 'text/html');
    res.send(html);
  } catch (err) {
    console.error('[home] failed to render:', err);
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
}
app.get('/', renderHome);

// Everything else falls back to the composer shell.
app.get('*', renderHome);

app.listen(PORT, () => {
  console.log(`Keepsake is running -> http://localhost:${PORT}`);

  if (cardStore.USE_UPSTASH) {
    console.log('Card storage: Upstash Redis (detected) — cards persist across restarts/redeploys.');
  } else {
    console.log('Card storage: local JSON file (data/cards.json) — fine for local dev,');
    console.log('  but most free hosts wipe this on restart/redeploy, so shared links won\'t last.');
    console.log('  Set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN to make links persistent.');
  }

  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
    const key = process.env.GEMINI_API_KEY.trim();
    console.log(`Gemini API key: detected (starts with "${key.slice(0, 6)}...", ${key.length} chars) — AI drafting is active.`);
  } else {
    console.log('Gemini API key: NOT detected — using the template-based fallback drafter.');
    console.log('  (If you meant to set one: check .env is in the project root, next to server.js,');
    console.log('   uses GEMINI_API_KEY=... with no quotes, and that you restarted the server after saving it.)');
  }
});
