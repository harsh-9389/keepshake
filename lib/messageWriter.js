/**
 * Pluggable message-drafting module for the "Help me say it" feature.
 *
 * draftMessage({ context, theme, tone, length }) -> Promise<{ text, source }>
 *   source is 'ai' when a real model produced the draft, 'template' when the
 *   local fallback was used (no API key configured, or the call failed).
 *
 * To swap providers later, this is the only file that needs to change —
 * keep the draftMessage(...) signature the same.
 */

const GEMINI_MODEL = (process.env.GEMINI_MODEL || 'gemini-3.5-flash').trim();
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();

const LENGTH_GUIDE = {
  short: '2-3 short sentences',
  medium: '4-6 sentences',
  long: '8-12 sentences, heartfelt and detailed'
};

const TONE_VOICE = {
  romantic: 'tender, intimate, a little poetic, speaking directly to a partner',
  motherly: 'warm, grateful, gentle, the voice of someone thanking or cherishing their mother',
  fatherly: 'steady, grounded, quietly affectionate, the voice of someone honoring their father',
  gratitude: 'sincere, appreciative, specific about what the person did',
  playful: 'light, funny, casual, like texting a close friend',
  nostalgic: 'reflective, fond, remembering shared history',
  celebratory: 'joyful, energetic, marking an occasion',
  comforting: 'soft, reassuring, present, for someone going through something hard'
};

function buildPrompt({ context, theme, tone, length }) {
  const voice = TONE_VOICE[tone] || 'warm and sincere';
  const lengthGuide = LENGTH_GUIDE[length] || LENGTH_GUIDE.medium;
  return [
    `Write a short, heartfelt greeting-card message.`,
    `Relationship/theme: ${theme}. Emotional tone: ${tone} (${voice}).`,
    `Length: ${lengthGuide}.`,
    `Context from the sender about who this is for and what they want to say:`,
    `"""${context}"""`,
    ``,
    `Write only the message itself — no greeting like "Dear X," no signature,`,
    `no quotation marks, no preamble or explanation. Just the body of the message,`,
    `written in first person from the sender to the recipient.`
  ].join('\n');
}

async function draftWithGemini({ context, theme, tone, length }) {
  if (!GEMINI_API_KEY) return null;

  const prompt = buildPrompt({ context, theme, tone, length });
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.9, maxOutputTokens: 400 }
    })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API error ${res.status}: ${errText.slice(0, 300)}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text).join('').trim();
  if (!text) throw new Error('Gemini returned no text');
  return text;
}

// ---------------- template fallback (zero setup) ----------------
// Deliberately does NOT try to mechanically rewrite the sender's raw context
// into second person (that reads awkward and stitched-together). Instead it
// detects the general occasion from a few keywords, then builds the message
// from hand-written, tone-appropriate sentences so it reads like a real
// person wrote it — generic in specifics, but natural in voice.

const OCCASION_PATTERNS = [
  { test: /\bretir(e|ed|ing|ement)\b/i,                phrase: 'as you step into this next chapter' },
  { test: /\bbirthday\b/i,                              phrase: 'on your birthday' },
  { test: /\bwedding\b|\bmarri(ed|age)\b/i,             phrase: 'as you begin this new chapter together' },
  { test: /\bgraduat(e|ed|ing|ion)\b/i,                 phrase: 'on this graduation' },
  { test: /\bnew job\b|\bpromotion\b|\bnew role\b/i,    phrase: 'on this new chapter at work' },
  { test: /\bnew (baby|home|house)\b/i,                 phrase: 'on this exciting new beginning' },
  { test: /\banniversary\b/i,                           phrase: 'on this anniversary' },
  { test: /\bsurgery\b|\bhospital\b|\brecover(y|ing)?\b|\bsick\b|\billness\b|\bdiagnos(is|ed)\b/i, phrase: "while you're going through this" },
  { test: /\bsorry\b|\bapolog(y|ize|ise)\b/i,           phrase: '' },
  { test: /\bloss\b|\bpassed away\b|\bfuneral\b|\bgrief\b/i, phrase: 'during this hard time' }
];

const OPENERS = {
  romantic: ['I keep coming back to this feeling —', "There's something I want you to know:"],
  motherly: ["I don't say this enough, so I'm saying it here:", "I've been thinking about everything you've given me."],
  fatherly: ["I wanted to put this into words instead of just saying it in passing.", 'Some things are easier to write than to say out loud —'],
  gratitude: ['I want you to know how much this meant:', "I've been meaning to say this for a while."],
  playful: ["Okay so I had to tell you this:", 'Quick note because you deserve one:'],
  nostalgic: ["I was thinking back on everything we've been through —", 'Some memories just stick with you.'],
  celebratory: ['This moment deserves its own note:', 'A little celebration, just for you:'],
  comforting: ["I just want you to know I'm here.", "I've been thinking of you."]
};

const CLOSERS = {
  romantic: 'You mean more to me than words really capture.',
  motherly: 'Thank you for absolutely everything, always.',
  fatherly: "I hope you know how much you're appreciated.",
  gratitude: 'Thank you, truly.',
  playful: "Anyway — you're the best. That's it, that's the note.",
  nostalgic: 'Grateful for every bit of it.',
  celebratory: "Here's to this moment, and to you.",
  comforting: "Whatever you need, I'm right here."
};

const BODY_SENTENCES = {
  romantic: [
    'You have this way of making ordinary days feel like something worth remembering.',
    "I don't say it enough, but you're the calm in most of my storms.",
    'Being chosen by you, every day, still feels like something I never want to take for granted.',
    'Whatever this is between us, I want more of it.'
  ],
  motherly: [
    'So much of who I am, I owe to you.',
    "The small things you did — the ones you probably don't even remember — still stay with me.",
    "I don't think I could ever fully repay everything you've given.",
    "You've always made hard things feel a little softer, just by being there."
  ],
  fatherly: [
    "I don't always know how to say this out loud, so I'm glad I get to write it instead.",
    "The steadiness you've given me, quietly, over the years, has shaped more than you probably realize.",
    "I hope you know how much of what I've built stands on what you taught me.",
    'Some of the most important lessons you gave me, you never even said out loud.'
  ],
  gratitude: [
    "The way you show up for people, again and again, doesn't go unnoticed.",
    "It's rare to find someone who gives as freely as you do.",
    "I don't think I say this enough, so I wanted to make sure it's written down somewhere.",
    'Whatever thanks I can put into words still feels like too little.'
  ],
  playful: [
    "Not to get sappy on you, but you're genuinely one of the good ones.",
    'Every plan is better with you in it, even the bad ones.',
    "You've got a real gift for making regular days feel like an event.",
    "Don't let this get to your head, but I kind of appreciate you a lot."
  ],
  nostalgic: [
    "We've come a long way from where this all started.",
    'Some of my favorite memories have you standing right in the middle of them.',
    "Not everyone gets a friendship that lasts this long, and I don't take it for granted.",
    "Here's to everything we've been through, and everything still ahead."
  ],
  celebratory: [
    "This moment deserves to be marked properly, and I'm so glad I get to celebrate it with you.",
    'Watching this come together has honestly been one of the best parts of this year.',
    "You've earned every bit of this.",
    "Here's to celebrating you, the way you deserve."
  ],
  comforting: [
    "You don't have to carry this alone.",
    "I know words don't fix everything, but I wanted you to know I'm thinking of you.",
    'Take whatever time you need — there is no rush, and no pressure.',
    "Whatever you need, even if it's just someone to sit with you, I'm here."
  ]
};

const LENGTH_BODY_COUNT = { short: 1, medium: 2, long: 4 };

function detectOccasionPhrase(context) {
  for (const { test, phrase } of OCCASION_PATTERNS) {
    if (test.test(context)) return phrase;
  }
  return '';
}

function shuffledPick(arr, count) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

function draftWithTemplate({ context, tone, length }) {
  const safeTone = BODY_SENTENCES[tone] ? tone : 'gratitude';
  const opener = pick(OPENERS[safeTone]);
  const closer = CLOSERS[safeTone];
  const occasion = detectOccasionPhrase(context || '');
  const bodyCount = LENGTH_BODY_COUNT[length] || LENGTH_BODY_COUNT.medium;
  const body = shuffledPick(BODY_SENTENCES[safeTone], bodyCount);

  const openerLine = occasion ? `${opener.replace(/[.:\-—]\s*$/, '')}, ${occasion}.` : opener;
  return [openerLine, ...body, closer].join(' ');
}

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

// ---------------- public entry point ----------------
async function draftMessage({ context, theme = 'love', tone = 'gratitude', length = 'medium' }) {
  const safeContext = (context || '').toString().slice(0, 1200);

  if (GEMINI_API_KEY) {
    try {
      const text = await draftWithGemini({ context: safeContext, theme, tone, length });
      if (text) return { text, source: 'ai' };
    } catch (err) {
      console.error('[messageWriter] Gemini call failed, falling back to template:', err.message);
    }
  }

  return { text: draftWithTemplate({ context: safeContext, tone, length }), source: 'template' };
}

module.exports = { draftMessage };
