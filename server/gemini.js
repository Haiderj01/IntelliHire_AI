// server/gemini.js
// Gemini key pool + request spacing so the FREE tier never gets hammered.
//  - Put 1..N keys in .env:  GEMINI_API_KEYS=key1,key2,key3   (falls back to GEMINI_API_KEY)
//  - Every call is queued (one at a time); each key is used at most once per GEMINI_MIN_INTERVAL_MS
//    (default 6000 ms ~ 10 req/min per key) and any two calls are >= GEMINI_GLOBAL_GAP_MS (default 1500 ms) apart.
//  - 429 -> that key is cooled down and the next key is tried.
//  - 503 -> exponential back-off with jitter.
const { GoogleGenAI } = require('@google/genai');

const keys = (process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || '')
  .split(',').map(k => k.trim()).filter(Boolean);
if (keys.length === 0) console.warn('[gemini] No API key found. Set GEMINI_API_KEYS or GEMINI_API_KEY in server/.env');

const MIN_INTERVAL = Number(process.env.GEMINI_MIN_INTERVAL_MS || 6000);   // per key
const GLOBAL_GAP = Number(process.env.GEMINI_GLOBAL_GAP_MS || 1500);       // between ANY two calls (keys from one project share quota)
let lastCallAt = 0;
const slots = keys.map((k, i) => ({ label: `key#${i + 1}`, client: new GoogleGenAI({ apiKey: k }), nextFree: 0, coolUntil: 0 }));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const statusOf = (e) => e?.status || e?.error?.code || e?.code;

function retryDelayFrom(e) {            // "Please retry in 33.2s" / "retryDelay":"33s"
  const m = String(e?.message || '').match(/retry(?:Delay)?["\s:in]*?(\d+(?:\.\d+)?)s/i);
  return m ? Math.ceil(parseFloat(m[1]) * 1000) + 500 : 30000;
}
function pickSlot() {                   // slot that becomes usable the soonest
  return slots.reduce((best, s) => (Math.max(s.nextFree, s.coolUntil) < Math.max(best.nextFree, best.coolUntil) ? s : best));
}

let chain = Promise.resolve();          // serialises all calls -> natural delay between requests
function generateContent(params, { attempts = 6 } = {}) {
  const run = chain.then(() => callWithPool(params, attempts));
  chain = run.catch(() => {});
  return run;
}

async function callWithPool(params, attempts) {
  if (slots.length === 0) { const e = new Error('No Gemini API key configured'); e.status = 500; throw e; }
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    const slot = pickSlot();
    const wait = Math.max(0, Math.max(slot.nextFree, slot.coolUntil) - Date.now());
    if (wait > 65000) break;            // every key is cooling for too long -> give up
    if (wait) await sleep(wait);
    const gap = lastCallAt + GLOBAL_GAP - Date.now();
    if (gap > 0) await sleep(gap);
    try {
      lastCallAt = Date.now();
      slot.nextFree = Date.now() + MIN_INTERVAL;
      return await slot.client.models.generateContent(params);
    } catch (e) {
      lastErr = e;
      const st = statusOf(e);
      if (st === 429) { slot.coolUntil = Date.now() + retryDelayFrom(e); console.warn(`[gemini] ${slot.label} rate-limited, cooling down`); continue; }
      if (st === 503 || st === 500) { const d = 1200 * 2 ** Math.min(i, 4) + Math.floor(Math.random() * 400); console.warn(`[gemini] ${slot.label} overloaded, retry in ${d}ms`); await sleep(d); continue; }
      throw e;
    }
  }
  throw lastErr || Object.assign(new Error('Gemini unavailable'), { status: 503 });
}

module.exports = { generateContent, statusOf, keyCount: keys.length };