/**
 * Pluggable card storage.
 *
 * getCard(id)      -> Promise<card|null>
 * saveCard(id, card) -> Promise<void>
 * cardExists(id)   -> Promise<boolean>
 *
 * With UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN set: cards are
 * stored in Upstash Redis (free tier, no credit card, and — importantly —
 * persists independently of your app's container, so cards survive
 * restarts/redeploys/cold-start cycles on free hosts like Render).
 *
 * Without those set: falls back to the original local JSON file
 * (data/cards.json). This still works with zero setup, but on most free
 * hosts the filesystem is wiped on every restart, so links won't survive
 * long-term. Fine for local development or testing.
 */

const fs = require('fs');
const path = require('path');

const UPSTASH_URL = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
const UPSTASH_TOKEN = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
const USE_UPSTASH = Boolean(UPSTASH_URL && UPSTASH_TOKEN);

const DATA_FILE = path.join(__dirname, '..', 'data', 'cards.json');

function keyFor(id) {
  return `keepsake:card:${id}`;
}

// ---------------- local JSON-file fallback ----------------
function readLocalStore() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8') || '{}');
  } catch {
    return {};
  }
}
function writeLocalStore(store) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2));
}

// ---------------- Upstash Redis (REST API) ----------------
// One request per command, over plain HTTPS — no Redis client/driver needed.
// https://upstash.com/docs/redis/features/restapi
async function upstashCommand(segments, body) {
  const url = `${UPSTASH_URL}/${segments.map(encodeURIComponent).join('/')}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${UPSTASH_TOKEN}`,
      'Content-Type': 'text/plain'
    },
    body: body !== undefined ? body : ''
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Upstash error ${res.status}: ${text.slice(0, 300)}`);
  }
  return res.json(); // { result: ... }
}

// ---------------- public API ----------------
async function getCard(id) {
  if (USE_UPSTASH) {
    const { result } = await upstashCommand(['get', keyFor(id)]);
    return result ? JSON.parse(result) : null;
  }
  const store = readLocalStore();
  return store[id] || null;
}

async function cardExists(id) {
  if (USE_UPSTASH) {
    const { result } = await upstashCommand(['exists', keyFor(id)]);
    return result === 1;
  }
  const store = readLocalStore();
  return Boolean(store[id]);
}

async function saveCard(id, card) {
  const json = JSON.stringify(card);
  if (USE_UPSTASH) {
    await upstashCommand(['set', keyFor(id)], json);
    return;
  }
  const store = readLocalStore();
  store[id] = card;
  writeLocalStore(store);
}

module.exports = { getCard, saveCard, cardExists, USE_UPSTASH };
