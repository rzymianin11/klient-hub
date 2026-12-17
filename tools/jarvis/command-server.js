#!/usr/bin/env node
'use strict';

/*
 * J.A.R.V.I.S. — command server (głos = pilot).
 *
 * Nasłuchuje na 127.0.0.1:8791 (za nginx: https://jarvis.media-dg.com/api/voice/).
 * Przyjmuje surowy tekst polecenia (PL), parsuje je SERWEROWO (jedno źródło prawdy
 * dla telefonu, strony i przyszłych automatyzacji) i wykonuje jako zadania (jobs):
 *
 *   "odpisz <klient>"  -> scrape Behance (inbox SSR) -> draft AI/szablon -> centralna DB -> push
 *   "co tam"           -> liczniki wątków/neprzeczytanych (BEZ treści) -> wynik zadania
 *   "co się dzieje na świecie" -> RSS Google News PL -> nagłówki (informacja publiczna) -> push + wynik zadania
 *   "wystaw fv"        -> slot: pytamy o system faktur (NIE zgadujemy)
 *   "pomoc"            -> lista komend
 *
 * Twarde zasady (jak patrol.js):
 *  - NIGDY nie loguje cookie, tokena, endpointów push ani treści wiadomości/draftów.
 *  - Push/ntfy: tylko imię + status. Treść draftu zostaje w centralnej DB i w aplikacji.
 *  - Robot NIGDY nie wysyła odpowiedzi do klienta — tylko tworzy draft do akceptacji.
 *  - Auth: ten sam token co hub (Bearer), porównanie timing-safe.
 *  - Fetch Behance przez kolejke: jedna operacja naraz, challenge jak patrol.
 *
 * Konfiguracja (env z defaultami produkcyjnymi):
 *   PORT=8791 HOST=127.0.0.1
 *   HUB_URL=http://127.0.0.1:8790  HUB_TOKEN_FILE=/opt/klient-hub/.token
 *   COOKIE_FILE=/opt/jarvis/.cookie  JOBS_FILE=/opt/jarvis/voice-jobs.json
 *   PUSH_SUBS_FILE=/opt/jarvis/.pushsubs  VAPID_PUB_FILE/​VAPID_PRIV_FILE=/opt/jarvis/.vapidpub|.vapidpriv
 *   JARVIS_NOTIFY=ntfy  NTFY_TOPIC=jarvis-kg-7f3c91x
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const crypto = require('crypto');

/* web-push opcjonalnie — lokalnie bez node_modules serwer i tak działa (bez pusha) */
let webpush = null;
try { webpush = require('web-push'); } catch (e) { webpush = null; }

/* ---------- konfiguracja ---------- */

const CFG = {
  PORT: parseInt(process.env.PORT || '8791', 10),
  HOST: process.env.HOST || '127.0.0.1',
  HUB_URL: (process.env.HUB_URL || 'http://127.0.0.1:8790').replace(/\/+$/, ''),
  HUB_TOKEN_FILE: process.env.HUB_TOKEN_FILE || '/opt/klient-hub/.token',
  COOKIE_FILE: process.env.COOKIE_FILE || '/opt/jarvis/.cookie',
  JOBS_FILE: process.env.JOBS_FILE || path.join(__dirname, 'voice-jobs.json'),
  PUSH_SUBS_FILE: process.env.PUSH_SUBS_FILE || '/opt/jarvis/.pushsubs',
  VAPID_PUB_FILE: process.env.VAPID_PUB_FILE || '/opt/jarvis/.vapidpub',
  VAPID_PRIV_FILE: process.env.VAPID_PRIV_FILE || '/opt/jarvis/.vapidpriv',
  JARVIS_NOTIFY: process.env.JARVIS_NOTIFY || 'ntfy',
  NTFY_TOPIC: process.env.NTFY_TOPIC || 'jarvis-kg-7f3c91x',
  ALLOWED_ORIGIN: 'https://rzymianin11.github.io',
  VAPID_SUBJECT: 'https://rzymianin11.github.io/klient-hub/',
  RATE_MAX: 20,          /* commandów na minutę na IP */
  RATE_WINDOW_MS: 60000,
  MAX_BODY: 64 * 1024,
  MAX_JOBS: 100,
  MAX_PINGS: 5,
};

const INBOX_URL = 'https://www.behance.net/inbox';
const NEWS_URL = 'https://news.google.com/rss?hl=pl&gl=PL&ceid=PL:pl'; /* publiczny RSS Google News PL — bez logowania */
const MAX_ROUNDS = 4;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';

const log = (msg) => console.log('[voice ' + new Date().toISOString() + '] ' + msg);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- bezpieczne porównanie tokena ---------- */

function safeEqual(a, b) {
  const ba = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
}

/* token z pliku, cache 60 s (rotacja pliku bez restartu usługi) */
let tokenCache = { val: '', at: 0 };
function hubToken() {
  const now = Date.now();
  if (tokenCache.val && now - tokenCache.at < 60000) return tokenCache.val;
  try {
    const v = fs.readFileSync(CFG.HUB_TOKEN_FILE, 'utf8').trim();
    tokenCache = { val: v, at: now };
    return v;
  } catch (e) {
    log('HUB_TOKEN_FILE unreadable — auth disabled=fail-closed');
    return '';
  }
}

/* ---------- clientskie HTTP helpers ---------- */

function httpJson(url, opts, timeoutMs) {
  return new Promise((resolve, reject) => {
    let done = false;
    const fin = (fn, arg) => { if (!done) { done = true; fn(arg); } };
    const req = httpsOrHttp(url, opts, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        let body = null;
        const raw = Buffer.concat(chunks).toString('utf8');
        try { body = JSON.parse(raw); } catch (e) { body = null; }
        fin(resolve, { status: res.statusCode, body, raw });
      });
    });
    const timer = setTimeout(() => { req.destroy(new Error('timeout')); }, timeoutMs || 15000);
    req.on('close', () => clearTimeout(timer));
    req.on('error', (e) => { clearTimeout(timer); fin(reject, e); });
    if (opts && opts.body) req.write(opts.body);
    req.end();
  });
}
function httpsOrHttp(url, opts, cb) {
  const mod = url.startsWith('https:') ? https : http;
  return mod.request(url, opts, cb);
}

/* hub centralnej DB (8790) — ten sam token co client */
async function hubGetState() {
  const tok = hubToken();
  if (!tok) throw new Error('hub-token-missing');
  const r = await httpJson(CFG.HUB_URL + '/api/state', {
    method: 'GET',
    headers: { Authorization: 'Bearer ' + tok },
  }, 10000);
  if (r.status !== 200 || !r.body) throw new Error('hub-get-http-' + r.status);
  return r.body; /* {rev, data, updatedAt} */
}

async function hubPutState(data, rev) {
  const tok = hubToken();
  const r = await httpJson(CFG.HUB_URL + '/api/state', {
    method: 'PUT',
    headers: {
      Authorization: 'Bearer ' + tok,
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(JSON.stringify({ rev, data })),
    },
    body: JSON.stringify({ rev, data }),
  }, 15000);
  return r;
}

/* zapis draftu do huba z obsługą 409 (konflikt rev) — max 3 próby, idempotentny po draftId */
async function hubWriteDraft(draft) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const cur = await hubGetState();
    const data = cur.data && typeof cur.data === 'object' ? cur.data : {};
    if (!Array.isArray(data.drafts)) data.drafts = [];
    if (data.drafts.some((d) => d && d.id === draft.id)) return { ok: true, dup: true };
    data.drafts.unshift(draft);
    const r = await hubPutState(data, cur.rev | 0);
    if (r.status === 200) return { ok: true, dup: false, rev: r.body && r.body.rev };
    if (r.status === 409) { await sleep(150 * attempt); continue; }
    throw new Error('hub-put-http-' + r.status);
  }
  throw new Error('hub-put-conflict-loop');
}

/* ---------- Behance: fetch z challenge (wzorzec patrol.js) ---------- */

function stripChallenge(cookie) {
  return cookie.split(/;\s*/).filter((kv) => kv && !kv.startsWith('js_challenge_value=')).join('; ');
}
function withChallenge(cookie, value) {
  return stripChallenge(cookie) + '; js_challenge_value=' + value;
}

function behanceFetchPage(url, cookie) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: {
        'User-Agent': UA,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'pl-PL,pl;q=0.9,en-US;q=0.8,en;q=0.7',
        'Sec-Ch-Ua': '"Chromium";v="159", "Google Chrome";v="159", "Not?A_Brand";v="24"',
        'Sec-Ch-Ua-Mobile': '?0',
        'Sec-Ch-Ua-Platform': '"macOS"',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Upgrade-Insecure-Requests': '1',
        'Cookie': cookie,
      },
      timeout: 45000,
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

function extractStoreState(html) {
  const m = html.match(/<script[^>]*id="beconfig-store_state"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return null;
  try { return JSON.parse(m[1]); } catch (e) { return null; }
}
function extractChallenge(html) {
  const m = html.match(/js_challenge_value=([0-9a-fA-F]{16,})/);
  return m ? m[1] : null;
}

/* domyślna implementacja — testy mogą ją podmienić przez deps.behanceFetch */
async function defaultBehanceFetch() {
  let cookie;
  try { cookie = fs.readFileSync(CFG.COOKIE_FILE, 'utf8').trim(); } catch (e) { throw new Error('no-cookie'); }
  if (!cookie) throw new Error('no-cookie');
  let c = stripChallenge(cookie);
  let last = null;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    last = await behanceFetchPage(INBOX_URL, c);
    if (last.status === 200) {
      const store = extractStoreState(last.body);
      if (store) return { ok: true, store };
      return { ok: false, reason: 'parse', status: 200 };
    }
    if (last.status === 403) {
      const ch = extractChallenge(last.body);
      if (ch) { c = withChallenge(c, ch); await sleep(800 + round * 700); continue; }
      return { ok: false, reason: 'blocked', status: 403 };
    }
    if (last.status >= 300 && last.status < 400) return { ok: false, reason: 'redirect-login', status: last.status };
    if (last.status === 401) return { ok: false, reason: 'unauthorized', status: 401 };
    return { ok: false, reason: 'http-' + last.status, status: last.status };
  }
  return { ok: false, reason: 'challenge-unresolved', status: last ? last.status : 0 };
}

/* jedna operacja na Behance naraz (nie gryzemy się z patrolem ani ze sobą) */
let behanceBusy = Promise.resolve();
function behanceQueue(fn) {
  const run = behanceBusy.then(fn, fn);
  behanceBusy = run.catch(() => {});
  return run;
}

function readCookieForDeps() {
  try { return fs.readFileSync(CFG.COOKIE_FILE, 'utf8').trim(); } catch (e) { return ''; }
}

/* ---------- parsowanie store_state -> wątki z pełnymi wiadomościami ---------- */

function parseInbox(store) {
  const myId = store && store.user && store.user.loggedInUser && store.user.loggedInUser.id;
  const threads = store && store.inbox && store.inbox.threadList && store.inbox.threadList.inboxThreads;
  if (myId == null || !Array.isArray(threads)) return null;
  const out = [];
  for (const t of threads) {
    if (!t || t.id == null) continue;
    const nodes = (t.messages && t.messages.nodes) || [];
    const rec = (t.recipients || [])[0] || {};
    out.push({
      id: String(t.id),
      unread: t.unreadCount || 0,
      recipient: {
        id: rec.id != null ? String(rec.id) : '',
        username: String(rec.username || ''),
        displayName: String(rec.displayName || ''),
        firstName: String(rec.firstName || ''),
        url: String(rec.url || ''),
      },
      messages: nodes.map((n) => ({
        mine: !!(n.sender && n.sender.id === myId),
        text: String(n.message || ''),
        ts: n.createdOn || 0,
      })),
    });
  }
  return out;
}

/* ---------- normalizacja PL + dopasywanie klientów ---------- */

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l') /* NFD nie rozkłada Ł — mapujemy ręcznie */
    .replace(/[^\p{L}\p{N} ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokens(s) { return norm(s).split(' ').filter(Boolean); }

/* wynik: {client, score} | {ambiguous:[{client,score}...]} | null */
function matchClient(clients, hint) {
  const ht = tokens(hint);
  if (!ht.length) return null;
  /* trafienie luźne: exact albo prefix >=3 znaków ("corp" -> "corporation") */
  const hit = (h, list) => list.some((n2) => n2 === h || (h.length >= 3 && n2.length >= 3 && (n2.startsWith(h) || h.startsWith(n2))));
  const scored = [];
  for (const c of clients || []) {
    if (!c || !c.name) continue;
    const ct = tokens(c.name);
    if (!ct.length) continue;
    let score = 0;
    const exactInName = ht.every((h) => ct.includes(h));
    const nameInHint = ct.every((n2) => ht.includes(n2));
    const looseOverlap = ht.filter((h) => hit(h, ct)).length;
    if (exactInName && nameInHint) score = 100;
    else if (exactInName) score = 90 - (ct.length - ht.length) * 5;
    else if (nameInHint) score = 90 - (ht.length - ct.length) * 5;
    else if (looseOverlap === ht.length) score = 85 - Math.max(0, ct.length - ht.length) * 5;
    else if (looseOverlap) score = Math.round((looseOverlap / Math.max(ht.length, ct.length)) * 70);
    if (score >= 50) scored.push({ client: c, score });
  }
  if (!scored.length) return null;
  scored.sort((a, b) => b.score - a.score);
  if (scored.length > 1 && scored[0].score - scored[1].score < 10) {
    return { ambiguous: scored.slice(0, 3) };
  }
  return { client: scored[0].client, score: scored[0].score };
}

/* klient -> wątek Behance: najpierw slug z platformUrl, rozszerzenie na imię/nazwisko */
function matchThread(threads, client) {
  if (!threads || !threads.length) return null;
  const pu = norm(String((client && client.platformUrl) || ''));
  const slug = pu ? (pu.split('/').filter(Boolean).pop() || '') : '';
  if (slug) {
    for (const t of threads) {
      const ru = norm(t.recipient.url);
      if (norm(t.recipient.username) === slug || ru.endsWith('/' + slug) || ru.includes(slug)) return t;
    }
  }
  const m = matchClient(threads.map((t) => ({ id: t.id, name: t.recipient.displayName || t.recipient.firstName, __t: t })), client && client.name);
  if (m && m.client && m.client.__t) return m.client.__t;
  return null;
}

/* ---------- polecenia: parsowanie (serwer = jedyne źródło prawdy) ---------- */

const STOPWORDS = new Set(['do', 'dla', 'odezwij', 'odezwij sie', 'napisz', 'odpisz', 'odpowiedz', 'draft', 'draftuj',
  'klient', 'klienta', 'klientowi', 'klientce', 'prosze', 'prosbe', 'mi', 'mu', 'jej', 'imu', 'ze', 'by',
  'co', 'tam', 'nowego', 'hlasnego', 'hey', 'jarvis', 'robot', 'ahaj']);

function parseCommand(rawText) {
  const t = norm(rawText);
  if (!t) return { cmd: 'unknown', hint: '' };

  const has = (re) => re.test(t);

  /* faktury — sprawdzamy to pierwsze, bo "fv" bywa mylone z imionami */
  if (has(/\b(fv|f\.?\s?v\.?|faktur\w*|vat|vata)\b/) || has(/wystaw.*(?:fakture|facture)/)) {
    return { cmd: 'invoice', hint: extractHint(t, ['wystaw', 'fv', 'faktures', 'fakture']) };
  }
  /* odpowiedź/draft */
  if (has(/\b(odpis\w*|odpowied\w*|draft\w*|napisz)\b/) || has(/odpisz/)) {
    return { cmd: 'reply', hint: extractHint(t, ['odpisz', 'odpiszs', 'odpiszcie', 'odpowiedz', 'napisz', 'draft', 'draftuj', 'wygeneruj']) };
  }
  /* swiat/newsy — PRZED statusem ("co tam na swiecie" to swiat, nie status).
     Wyjatki: "ile / ilosc wiadomosci" zostaja statusem (licznik, nie newsy). */
  const wantsNews = has(/\b(swiat|swiecie|swiata|nowosci|newsy|naglowki)\b/)
    || has(/co sie dzieje/)
    || (has(/wiadomosci/) && !has(/\b(ile|ilosc)\b/));
  if (wantsNews) return { cmd: 'news', hint: '' };
  /* status */
  if (has(/\b(co tam|co now|co slychac|status|podsumuj\w*|nieprzeczytan\w*|ile wiadomosci|ilosc wiadomosci)\b/) || has(/co tam/)) {
    return { cmd: 'status', hint: '' };
  }
  /* pomoc */
  if (has(/\b(pomoc|help|komendy|co potrafisz|jak useg|jak dzialac)\b/)) {
    return { cmd: 'help', hint: '' };
  }
  return { cmd: 'unknown', hint: t };
}

function extractHint(t, cmdWords) {
  let s = ' ' + t + ' ';
  for (const w of cmdWords) s = s.replace(new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g'), ' ');
  const parts = s.split(' ').filter((w) => w && !STOPWORDS.has(w));
  return parts.join(' ').trim();
}

/* ---------- AI: lustrzane odbicie aiDraft z app.js (dokladnie ten sam protokół) ---------- */

const TEMPLATES = {
  new: {
    EN: 'Hi {name}, thanks for reaching out! Could you tell me a bit more about what you need and your timeline? I’d be happy to share work examples that match your style.',
    PL: 'Cześć {name}, dzięki za wiadomość! Napisz proszę trochę więcej, czego potrzebujesz i w jakim terminie — chętnie pokażę przykłady prac w Twoim stylu.',
  },
  replied: {
    EN: 'Thanks {name}! Could you send over your current logo or a few brands you like? That way I can tailor the direction before we talk scope.',
    PL: 'Dzięki {name}! Czy możesz wysłać obecne logo albo marki, które lubisz? Wtedy dobiorę kierunek, zanim przejdziemy do zakresu prac.',
  },
  negotiating: {
    EN: 'Thanks {name} — everything is clear. I’ll put together a short scope and timeline. Do you have a launch date in mind? That decides how we phase the work.',
    PL: 'Dzięki {name} — wszystko jasne. Przygotuję krótki zakres i harmonogram. Masz docelową datę startu? To zdecyduje o podziale prac.',
  },
  won: {
    EN: 'Awesome, {name} — glad we’re working together! First step: a quick call to align on goals, or I can send a short questionnaire. Which do you prefer?',
    PL: 'Super {name} — cieszę się, że pracujemy razem! Pierwszy krok: krótka rozmowa albo ankieta — co wolisz?',
  },
  lost: {
    EN: 'Hi {name}, just checking in one last time — if anything changes on your side, I’m here.',
    PL: 'Cześć {name}, ostatnio checkuję — jeśli po Waszej stronie coś się zmieni, jestem.',
  },
};

const SYSTEM_PROMPT = 'You are a freelance designer and web developer replying to client chats on Behance. Write ONE short, natural, human reply in {LANG}. Casual-professional tone, contractions allowed, no bullet lists, no corporate filler, max ~90 words. End with one question when it moves the deal forward.';

function templateDraft(clientLike, lang) {
  const t = TEMPLATES[clientLike.status] || TEMPLATES.new;
  return (t[lang] || t.EN).replace('{name}', String(clientLike.name || '').split(' ')[0]);
}

function buildDraftContext(clientLike, messages) {
  const name = clientLike.name || 'klient';
  const logLines = messages.slice(-12).map((m) => (m.mine ? 'Ty:' : name + ':') + ' ' + m.text).join('\n');
  return logLines;
}

/* aiFetch domyślny = globalny fetch; testy podmieniają deps.aiFetch */
async function defaultAiFetch(url, opts) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 60000);
  try {
    return await fetch(url, Object.assign({}, opts, { signal: ctrl.signal }));
  } finally {
    clearTimeout(timer);
  }
}

async function aiDraft(settings, clientLike, conversationLog, lang, deps) {
  const aiFetch = (deps && deps.aiFetch) || defaultAiFetch;
  const system = SYSTEM_PROMPT.replace('{LANG}', lang === 'PL' ? 'Polish' : 'English');
  const userContent = 'Client status: ' + (clientLike.status || 'new') + '\nConversation:\n' + conversationLog + '\n\nWrite the reply:';
  let base = String(settings.endpoint || '').trim().replace(/\/+$/, '').replace(/\/(messages|chat\/completions)$/, '');
  const isAnthropic = /anthropic/i.test(base) || /^sk-ant-/.test(settings.apiKey || '');
  let model = String(settings.model || '').trim();
  /* claude-sonnet-4-5 retire 30.11.2026 — podmieniamy na aktywny 4-6 (tylko w pamięci, bez zapisu settings) */
  if (/^claude-sonnet-4-5/.test(model)) model = 'claude-sonnet-4-6';

  const res = isAnthropic
    ? await aiFetch(base + '/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': settings.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({ model, max_tokens: 1000, system, messages: [{ role: 'user', content: userContent }] }),
      })
    : await aiFetch(base + '/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + settings.apiKey },
        body: JSON.stringify({
          model,
          temperature: 0.7,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: userContent },
          ],
        }),
      });
  if (!res.ok) {
    let msg = 'HTTP ' + res.status;
    try {
      const j = typeof res.json === 'function' ? await res.json() : JSON.parse(res.raw || '{}');
      if (j && j.error && j.error.message) msg += ': ' + j.error.message;
    } catch (e) { /* brak JSON-a w błędzie */ }
    throw new Error(msg);
  }
  const data = typeof res.json === 'function' ? await res.json() : JSON.parse(res.raw);
  const text = isAnthropic
    ? (data.content || []).filter((b) => b && b.type === 'text').map((b) => b.text).join('')
    : data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!text) throw new Error('pusta odpowiedź API');
  return text.trim();
}

/* ---------- newsy (publiczny RSS Google News PL — nagłówki = informacja publiczna) ---------- */

/* dekodowanie encji RSS (tytuly czesto zakodowane) — minimalnie i bezpiecznie */
function decodeEntities(s) {
  return String(s)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&'); /* &amp; na koncu — zeby "&amp;lt;" nie stalo sie "<lt;" */
}

/* parsowanie <item><title> z RSS (zero deps, jak reszta serwera) */
function parseRssTitles(xml, max) {
  const titles = [];
  const re = /<item>([\s\S]*?)<\/item>/g;
  let m;
  while ((m = re.exec(xml)) !== null && titles.length < max) {
    const tm = /<title>([\s\S]*?)<\/title>/.exec(m[1]);
    if (!tm) continue;
    const title = decodeEntities(tm[1].trim()).replace(/\s+/g, ' ');
    if (title) titles.push(title);
  }
  return titles;
}

async function defaultNewsFetch() {
  const r = await httpJson(NEWS_URL, {
    headers: { 'User-Agent': UA, Accept: 'application/rss+xml, text/xml, application/xml, */*' },
  }, 12000);
  if (r.status !== 200) throw new Error('HTTP ' + r.status);
  const titles = parseRssTitles(String(r.raw || ''), 8);
  if (!titles.length) throw new Error('RSS: brak naglowkow');
  return titles;
}

/* ---------- powiadomienia (imię + status, NIGDY treść) ---------- */

function parseSubsRaw(raw) {
  if (!raw || !raw.trim()) return [];
  const valid = (s) => s && typeof s === 'object' && typeof s.endpoint === 'string' && s.endpoint.startsWith('https://') && s.keys;
  const flat = [];
  const push1 = (j) => {
    if (Array.isArray(j)) j.forEach((x) => { if (valid(x)) flat.push(x); });
    else if (valid(j)) flat.push(j);
  };
  const s = raw.trim();
  try { push1(JSON.parse(s)); return flat; } catch (e) { /* spróbuj liniami */ }
  for (const line of s.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try { push1(JSON.parse(line.trim())); } catch (e2) { /* pomijaj nieczytelne */ }
  }
  return flat;
}

function loadPushSubs() {
  const fromEnv = process.env.JARVIS_PUSH_SUBS;
  if (fromEnv && fromEnv.trim()) return parseSubsRaw(fromEnv);
  try { return parseSubsRaw(fs.readFileSync(CFG.PUSH_SUBS_FILE, 'utf8')); } catch (e) { return []; }
}

function loadVapid() {
  const pub = (process.env.VAPID_PUBLIC_KEY || (() => { try { return fs.readFileSync(CFG.VAPID_PUB_FILE, 'utf8').trim(); } catch (e) { return ''; } })());
  const priv = (process.env.VAPID_PRIVATE_KEY || (() => { try { return fs.readFileSync(CFG.VAPID_PRIV_FILE, 'utf8').trim(); } catch (e) { return ''; } })());
  return { pub, priv };
}

async function sendPush(payload) {
  if (!webpush) { log('web-push module absent — skipping push'); return false; }
  const subs = loadPushSubs();
  if (!subs.length) { log('no push subs configured — skipping push'); return false; }
  const v = loadVapid();
  if (!v.pub || !v.priv) { log('VAPID keys missing — skipping push'); return false; }
  try { webpush.setVapidDetails(CFG.VAPID_SUBJECT, v.pub, v.priv); } catch (e) { return false; }
  let ok = 0;
  for (const sub of subs) {
    try {
      await webpush.sendNotification(sub, JSON.stringify(payload));
      ok++;
    } catch (e) {
      const code = e && e.statusCode;
      if (code !== 404 && code !== 410) log('push failed (http ' + code + ')');
    }
  }
  return ok > 0;
}

async function ntfy(text) {
  if (CFG.JARVIS_NOTIFY !== 'ntfy' || !CFG.NTFY_TOPIC) return;
  try {
    const r = await httpJson('https://ntfy.sh/' + CFG.NTFY_TOPIC, {
      method: 'POST',
      headers: {
        Title: 'JARVIS voice',
        Tags: 'robot',
        Priority: '3',
        'Content-Length': Buffer.byteLength(text),
      },
      body: text,
    }, 10000);
    log('ntfy notify: ' + r.status);
  } catch (e) { log('ntfy notify failed: ' + (e && e.message)); }
}

/* ---------- zadania (jobs) ---------- */

const jobs = new Map();
let jobsLoaded = false;
let jobsSaveTimer = null;

function loadJobs() {
  if (jobsLoaded) return;
  jobsLoaded = true;
  try {
    const arr = JSON.parse(fs.readFileSync(CFG.JOBS_FILE, 'utf8'));
    if (Array.isArray(arr)) {
      for (const j of arr.slice(-CFG.MAX_JOBS)) if (j && j.id) jobs.set(j.id, j);
    }
  } catch (e) { /* brak lub uszkodzony — startujemy z pustym */ }
}

function saveJobs() {
  if (jobsSaveTimer) return;
  jobsSaveTimer = setTimeout(() => {
    jobsSaveTimer = null;
    try {
      const arr = Array.from(jobs.values()).slice(-CFG.MAX_JOBS);
      fs.writeFileSync(CFG.JOBS_FILE, JSON.stringify(arr, null, 1));
      try { fs.chmodSync(CFG.JOBS_FILE, 0o600); } catch (e) { /* best effort */ }
    } catch (e) { log('jobs save failed: ' + (e && e.message)); }
  }, 400);
}

function uid(prefix) {
  return prefix + '-' + Date.now().toString(36) + '-' + crypto.randomBytes(4).toString('hex');
}

function createJob(cmd, text) {
  loadJobs();
  const job = {
    id: uid('job'),
    cmd,
    /* Zachowujemy oryginalne polecenie użytkownika (jego własne słowa, bez treści wiadomości) */
    text: String(text || '').slice(0, 500),
    status: 'queued',
    createdAt: new Date().toISOString(),
    startedAt: null,
    finishedAt: null,
    result: null,
    error: null,
  };
  jobs.set(job.id, job);
  trimJobs();
  saveJobs();
  return job;
}

function trimJobs() {
  if (jobs.size <= CFG.MAX_JOBS) return;
  const ids = Array.from(jobs.keys());
  for (const id of ids.slice(0, ids.length - CFG.MAX_JOBS)) jobs.delete(id);
}

function finishJob(job, patch) {
  Object.assign(job, patch, { status: patch.status, finishedAt: new Date().toISOString() });
  saveJobs();
  log('job ' + job.id + ' [' + job.cmd + '] -> ' + job.status);
}

function jobPublic(job) {
  return {
    id: job.id, cmd: job.cmd, status: job.status,
    createdAt: job.createdAt, startedAt: job.startedAt, finishedAt: job.finishedAt,
    result: job.result || null, error: job.error || null,
  };
}

/* ---------- egzekutory poleceń ---------- */

const BROKEN_MSG = 'Cookie Behance wygasło lub jest zablokowane. Napisz na czacie: "napraw cookie".';
const TRANSIENT_MSG = 'Behance tymczasowo nie odpowiada. Spróbuj za chwilę.';

function behanceFailMessage(reason) {
  if (['blocked', 'redirect-login', 'unauthorized', 'parse', 'challenge-unresolved', 'no-cookie'].includes(reason)) return BROKEN_MSG;
  return TRANSIENT_MSG;
}

async function runReply(job, deps) {
  const hint = job.__hint || '';
  const hub = await hubGetState();
  const data = hub.data && typeof hub.data === 'object' ? hub.data : {};
  const clients = Array.isArray(data.clients) ? data.clients : [];
  if (!clients.length) {
    finishJob(job, { status: 'error', error: 'Brak klientów w bazie — dodaj klienta w aplikacji (zakładka Rozmowy +), potem powtórz polecenie.' });
    return;
  }
  const m = matchClient(clients, hint);
  if (!m) {
    finishJob(job, { status: 'error', error: 'Nie znalazłem klienta o nazwie "' + String(hint || '').slice(0, 60) + '". Mów: "odpisz <nazwa>".' });
    return;
  }
  if (m.ambiguous) {
    const names = m.ambiguous.map((x) => x.client.name).slice(0, 3).join(', ');
    finishJob(job, { status: 'error', error: 'Kto konkretnie? Mam kilku podobnych: ' + names + '.' });
    return;
  }
  const client = m.client;

  const fetchRes = await behanceQueue(async () => {
    const f = (deps && deps.behanceFetch) || defaultBehanceFetch;
    return f(readCookieForDeps());
  });
  if (!fetchRes.ok) {
    finishJob(job, { status: 'error', error: behanceFailMessage(fetchRes.reason) });
    return;
  }
  const threads = parseInbox(fetchRes.store);
  if (!threads) {
    finishJob(job, { status: 'error', error: 'Nie udało się sparsować skrzynki. ' + BROKEN_MSG });
    return;
  }
  const thread = matchThread(threads, client);
  if (!thread) {
    finishJob(job, {
      status: 'error',
      error: 'Nie widzę wątku od: ' + client.name + ' w ostatnich 20 wątkach skrzynki. Możliwe, że wątek jest starszy — odpisz ręcznie w Behance.',
    });
    return;
  }

  const settings = (data.settings && typeof data.settings === 'object') ? data.settings : {};
  const lang = settings.draftLang === 'PL' ? 'PL' : 'EN';
  const convLog = buildDraftContext(client, thread.messages);
  let text = null;
  let source = 'template';
  let aiFail = null;
  if (settings.apiKey) {
    try {
      text = await aiDraft(settings, client, convLog, lang, deps);
      source = 'ai';
    } catch (e) {
      aiFail = String((e && e.message) || e).slice(0, 120);
    }
  }
  if (!text) text = templateDraft(client, lang);

  const draft = {
    id: uid('vd'),
    clientId: client.id,
    text,
    source,           /* 'ai' | 'template' — jak w aplikacji */
    status: 'pending',
    createdAt: Date.now(),
    voice: true,      /* symlink: draft pochodzi z polecenia głosowego */
  };
  const w = await hubWriteDraft(draft);

  const firstName = String(client.name || '').split(' ')[0] || client.name;
  await sendPush({ title: 'Jarvis', body: 'Draft dla ' + firstName + ' gotowy — otwórz apkę.', tag: 'jarvis-draft-' + draft.id });
  await ntfy('draft gotowy: ' + firstName + ' — otworz.apke');

  finishJob(job, {
    status: 'done',
    result: {
      clientId: client.id,
      clientName: client.name,
      draftId: draft.id,
      source,
      aiFallback: aiFail,
      dup: !!w.dup,
    },
  });
  if (aiFail) log('job ' + job.id + ': AI fail (' + aiFail + ') — draft z szablonu');
}

async function runStatus(job, deps) {
  const fetchRes = await behanceQueue(async () => {
    const f = (deps && deps.behanceFetch) || defaultBehanceFetch;
    return f(readCookieForDeps());
  });
  if (!fetchRes.ok) {
    finishJob(job, { status: 'error', error: behanceFailMessage(fetchRes.reason) });
    return;
  }
  const threads = parseInbox(fetchRes.store);
  if (!threads) {
    finishJob(job, { status: 'error', error: 'Nie udało się sparsować skrzynki. ' + BROKEN_MSG });
    return;
  }
  const unreadTotal = threads.reduce((a, t) => a + (t.unread || 0), 0);
  const top = threads
    .filter((t) => (t.unread || 0) > 0)
    .sort((a, b) => b.unread - a.unread)
    .slice(0, CFG.MAX_PINGS)
    .map((t) => ({ name: t.recipient.displayName || t.recipient.firstName || 'Behance', unread: t.unread }));
  finishJob(job, {
    status: 'done',
    result: { threads: threads.length, unreadTotal, top },
  });
}

function runInvoice(job) {
  finishJob(job, {
    status: 'done',
    result: {
      pendingSlot: 'invoice-ksef',
      message: 'Faktury KSeF: integrate jeszcze nie ma — nie będę zgadywał. Potrzebuję jednej decyzji: prosto przez API KSeF (token z profilu zaufanego) czy przez program, w którym wystawiasz (wFirma, inFakt, Fakturownia...). Napisz na czacie.',
    },
  });
}

/* swiat: RSS -> naglowki -> push (top 5, tresc publiczna) + wynik zadania */
async function runNews(job, deps) {
  try {
    const fetchNews = (deps && deps.newsFetch) || defaultNewsFetch;
    const headlines = await fetchNews();
    if (!Array.isArray(headlines) || !headlines.length) throw new Error('pusto');
    const top = headlines.slice(0, 5);
    const body = top.map((h, i) => (i + 1) + '. ' + h).join('\n');
    const pushed = await sendPush({ title: 'Jarvis — świat', body: body, tag: 'jarvis-news' });
    ntfy('swiat: ' + headlines.length + ' naglowkow, push=' + (pushed ? 'ok' : 'brak'));
    finishJob(job, {
      status: 'done',
      result: { count: headlines.length, headlines: headlines, pushed: pushed > 0 },
    });
  } catch (e) {
    finishJob(job, {
      status: 'error',
      error: 'Nie mogę pobrać newsów: ' + String((e && e.message) || e).slice(0, 120),
    });
  }
}

function runHelp(job) {
  finishJob(job, {
    status: 'done',
    result: {
      commands: [
        'odpisz <nazwa klienta> — wygeneruję draft odpowiedzi (ty akceptujesz w aplikacji)',
        'co tam — liczniki wątków i nieprzeczytanych',
        'co się dzieje na świecie / wiadomości — nagłówki ze świata (RSS Google News)',
        'wystaw fv — faktury (slot: czekam na informację o systemie)',
        'pomoc — ta lista',
      ],
    },
  });
}

async function executeJob(job, deps) {
  job.status = 'running';
  job.startedAt = new Date().toISOString();
  saveJobs();
  try {
    if (job.cmd === 'reply') await runReply(job, deps);
    else if (job.cmd === 'status') await runStatus(job, deps);
    else if (job.cmd === 'news') await runNews(job, deps);
    else if (job.cmd === 'invoice') runInvoice(job);
    else if (job.cmd === 'help') runHelp(job);
    else finishJob(job, { status: 'error', error: 'Nie rozumiem polecenia. Powiedz "pomoc", żeby zobaczyć listę komend.' });
  } catch (e) {
    /* Bezpieczeństwo: tylko message, nigdy cookie/token/treści */
    finishJob(job, { status: 'error', error: 'Wewnętrzny błąd wykonania: ' + String((e && e.message) || e).slice(0, 140) });
  }
}

/* ---------- rate limit ---------- */

const rateMap = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const arr = (rateMap.get(ip) || []).filter((t) => now - t < CFG.RATE_WINDOW_MS);
  if (arr.length >= CFG.RATE_MAX) { rateMap.set(ip, arr); return true; }
  arr.push(now);
  rateMap.set(ip, arr);
  if (rateMap.size > 500) {
    for (const [k, v] of rateMap) {
      if (!v.some((t) => now - t < CFG.RATE_WINDOW_MS)) rateMap.delete(k);
      if (rateMap.size > 500) break;
    }
  }
  return false;
}

/* ---------- HTTP serwer ---------- */

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > CFG.MAX_BODY) { reject(new Error('body-too-large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function clientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  return req.socket.remoteAddress || '?';
}

function createServer(opts) {
  const deps = (opts && opts.deps) || {};
  return http.createServer(async (req, res) => {
    /* CORS: tylko origin aplikacji na GitHub Pages (self-hosted = same-origin) */
    const origin = req.headers.origin;
    if (origin === CFG.ALLOWED_ORIGIN) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    }
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

    let url;
    try { url = new URL(req.url, 'http://127.0.0.1'); } catch (e) { sendJson(res, 400, { error: 'bad-url' }); return; }
    const p = url.pathname.replace(/\/+$/, '') || '/';

    try {
      if (req.method === 'GET' && p === '/ping') {
        sendJson(res, 200, { ok: true, service: 'jarvis-voice', rev: 2 });
        return;
      }

      /* wszystko poniżej wymaga tokenu */
      const auth = String(req.headers.authorization || '');
      const m = auth.match(/^Bearer\s+(.+)$/i);
      const tok = m ? m[1].trim() : '';
      const expected = hubToken();
      if (!expected || !safeEqual(tok, expected)) {
        sendJson(res, 401, { error: 'unauthorized' });
        return;
      }

      if (req.method === 'POST' && p === '/command') {
        if (rateLimited(clientIp(req))) {
          sendJson(res, 429, { error: 'rate-limited', retryAfterS: 60 });
          return;
        }
        let body;
        try { body = JSON.parse(await readBody(req) || '{}'); } catch (e) { sendJson(res, 400, { error: 'bad-json' }); return; }
        const text = typeof body.text === 'string' ? body.text.trim() : '';
        if (!text) { sendJson(res, 400, { error: 'empty-text' }); return; }
        const parsed = parseCommand(text);
        const job = createJob(parsed.cmd, text);
        job.__hint = parsed.hint;
        /* jobPublic nie eksponuje job.text ani __hint — surowe słowa są tylko w jobs file (chmod 600) */
        executeJob(job, deps); /* async, bez czekania — klient polluje /job */
        sendJson(res, 202, { jobId: job.id, cmd: parsed.cmd });
        return;
      }

      if (req.method === 'GET' && p === '/job') {
        loadJobs();
        const id = url.searchParams.get('id') || '';
        const job = jobs.get(id);
        if (!job) { sendJson(res, 404, { error: 'no-such-job' }); return; }
        sendJson(res, 200, jobPublic(job));
        return;
      }

      if (req.method === 'GET' && p === '/jobs') {
        loadJobs();
        const arr = Array.from(jobs.values()).slice(-20).map(jobPublic);
        sendJson(res, 200, { jobs: arr });
        return;
      }

      sendJson(res, 404, { error: 'not-found' });
    } catch (e) {
      log('request error: ' + String((e && e.message) || e));
      try { sendJson(res, 500, { error: 'internal' }); } catch (e2) { /* socket martwy */ }
    }
  });
}

/* ---------- start ---------- */

if (require.main === module) {
  const srv = createServer();
  srv.listen(CFG.PORT, CFG.HOST, () => {
    log('jarvis-voice listening on ' + CFG.HOST + ':' + CFG.PORT);
    log('hub=' + CFG.HUB_URL + ' jobs=' + CFG.JOBS_FILE + ' webpush=' + (webpush ? 'yes' : 'no'));
  });
  srv.on('error', (e) => { log('server error: ' + (e && e.message)); process.exit(1); });
}

module.exports = {
  createServer,
  parseCommand,
  matchClient,
  matchThread,
  norm,
  tokens,
  parseInbox,
  buildDraftContext,
  templateDraft,
  extractHint,
  parseRssTitles,
  decodeEntities,
  defaultNewsFetch,
  CFG,
  hubWriteDraft,
  hubGetState,
};