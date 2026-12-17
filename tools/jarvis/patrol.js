#!/usr/bin/env node
'use strict';

/*
 * J.A.R.V.I.S. — patrol skrzynki Behance (24/7, GitHub Actions cron co 15 min).
 *
 * Kroki:
 *  1. Pobiera /inbox (HTML SSR) z obsługą challenge js_challenge_value.
 *  2. Parsuje store_state -> wątki + liczbę wiadomości od klienta.
 *  3. Porównuje ze state/jarvis.json -> wysyła web push "Imię +N wiad.".
 *
 * Twarde zasady:
 *  - NIGDY nie loguje ani nie zapisuje wartości cookies ani URL-i subskrypcji push.
 *  - W state/jarvis.json tylko niejawne id wątków + liczniki (repo jest publiczne).
 *  - Nigdy nie wysyła odpowiedzi. Tylko pinguje. user zawsze approve'uje sam.
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const webpush = require('web-push');

const INBOX_URL = 'https://www.behance.net/inbox';
const STATE_PATH = process.env.JARVIS_STATE_PATH || path.join(__dirname, '..', '..', 'state', 'jarvis.json');
const MAX_ROUNDS = 4;
const MAX_PINGS = 5;
const MAX_STATE_THREADS = 400;
const VAPID_SUBJECT = 'https://rzymianin11.github.io/klient-hub/';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';

const log = (msg) => console.log('[jarvis ' + new Date().toISOString() + '] ' + msg);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- cookies / fetch ---------- */

function stripChallenge(cookie) {
  return cookie.split(/;\s*/).filter((kv) => kv && !kv.startsWith('js_challenge_value=')).join('; ');
}

function withChallenge(cookie, value) {
  return stripChallenge(cookie) + '; js_challenge_value=' + value;
}

function fetchInbox(cookie) {
  return new Promise((resolve, reject) => {
    const req = https.get(INBOX_URL, {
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
      res.on('end', () => resolve({
        status: res.statusCode,
        location: res.headers.location || '',
        body: Buffer.concat(chunks).toString('utf8'),
      }));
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

async function fetchInboxWithChallenge(baseCookie) {
  let cookie = stripChallenge(baseCookie);
  let last = null;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    last = await fetchInbox(cookie);
    if (last.status === 200) {
      const store = extractStoreState(last.body);
      if (store) return { ok: true, store };
      return { ok: false, reason: 'parse', status: 200 };
    }
    if (last.status === 403) {
      const ch = extractChallenge(last.body);
      if (ch) {
        log('js challenge — round ' + (round + 1));
        cookie = withChallenge(cookie, ch);
        await sleep(800 + round * 700);
        continue;
      }
      return { ok: false, reason: 'blocked', status: 403 };
    }
    if (last.status >= 300 && last.status < 400) {
      return { ok: false, reason: 'redirect-login', status: last.status };
    }
    if (last.status === 401) return { ok: false, reason: 'unauthorized', status: 401 };
    /* 429 / 5xx i inne — przejściowe; nie psujemy state, spróbujemy następnym cronem */
    return { ok: false, reason: 'http-' + last.status, status: last.status };
  }
  return { ok: false, reason: 'challenge-unresolved', status: last ? last.status : 0 };
}

/* ---------- parsowanie ---------- */

function parseThreads(store) {
  const myId = store && store.user && store.user.loggedInUser && store.user.loggedInUser.id;
  const threads = store && store.inbox && store.inbox.threadList && store.inbox.threadList.inboxThreads;
  if (myId == null || !Array.isArray(threads)) return null;
  const out = [];
  for (const t of threads) {
    if (!t || t.id == null) continue;
    const nodes = (t.messages && t.messages.nodes) || [];
    let i = 0;
    for (const n of nodes) if (n.sender && n.sender.id !== myId) i++;
    const lastNode = nodes.length ? nodes[nodes.length - 1] : null;
    const rec = (t.recipients || [])[0] || {};
    out.push({
      id: String(t.id),
      name: rec.displayName || rec.firstName || 'Behance',
      i: i,
      u: t.unreadCount || 0,
      m: lastNode ? String(lastNode.id) : '',
    });
  }
  return out;
}

/* ---------- stan ---------- */

function loadState() {
  try {
    const s = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
    if (s && typeof s.threads === 'object') return s;
  } catch (e) { /* brak lub uszkodzony — startujemy z pustym */ }
  return { version: 1, broken: false, threads: {} };
}

function saveState(s) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(s) + '\n');
}

function prune(state) {
  const ids = Object.keys(state.threads);
  if (ids.length <= MAX_STATE_THREADS) return;
  ids.sort((a, b) => (Number(state.threads[b].m) || 0) - (Number(state.threads[a].m) || 0));
  for (const id of ids.slice(MAX_STATE_THREADS)) delete state.threads[id];
  log('state pruned to ' + MAX_STATE_THREADS + ' threads');
}

/* Threads spoza obecnego zestawu SSR (20 najnowszych) zostają w state nietknięte. */
function diff(prevState, nextThreads) {
  const pings = [];
  for (const t of nextThreads) {
    const p = prevState.threads[t.id];
    if (!p) {
      if (t.i > 0) pings.push({ id: t.id, name: t.name, n: t.i });
    } else if (t.i > (p.i || 0)) {
      pings.push({ id: t.id, name: t.name, n: t.i - (p.i || 0) });
    }
  }
  return pings;
}

/* ---------- push ---------- */

function validSub(s) {
  return s && typeof s === 'object' && typeof s.endpoint === 'string' && s.endpoint.startsWith('https://') && s.keys;
}

function parseSubs(raw) {
  if (!raw || !raw.trim()) return [];
  const s = raw.trim();
  const flat = [];
  const push1 = (j) => {
    if (Array.isArray(j)) j.forEach((x) => { if (validSub(x)) flat.push(x); });
    else if (validSub(j)) flat.push(j);
  };
  try { push1(JSON.parse(s)); return flat; } catch (e) { /* spróbuj liniami */ }
  for (const line of s.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try { push1(JSON.parse(line.trim())); } catch (e2) { log('unreadable subscription line skipped'); }
  }
  return flat;
}

async function sendPush(payload) {
  const subs = parseSubs(process.env.JARVIS_PUSH_SUBS);
  if (!subs.length) { log('no push subs configured — skipping push'); return false; }
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) { log('VAPID keys missing — skipping push'); return false; }
  webpush.setVapidDetails(VAPID_SUBJECT, pub, priv);
  let ok = 0;
  let gone = 0;
  for (const sub of subs) {
    try {
      await webpush.sendNotification(sub, JSON.stringify(payload));
      ok++;
    } catch (e) {
      const code = e && e.statusCode;
      if (code === 404 || code === 410) gone++;
      else log('push failed (http ' + code + ')');
    }
  }
  if (gone) log(gone + ' subscription(s) expired — re-pair needed in the app (Jarvis panel)');
  return ok > 0;
}

async function sendPings(pings) {
  const list = pings.slice(0, MAX_PINGS);
  const rest = pings.length - list.length;
  for (const p of list) {
    /* Treść pingu: tylko imię + licznik. Treść wiadomości nie opuszcza telefonu. */
    await sendPush({ title: 'Behance', body: p.name + ' +' + p.n + ' wiad.', tag: 'jarvis-t-' + p.id });
  }
  if (rest > 0) {
    await sendPush({ title: 'Behance', body: '…i +' + rest + ' więcej wątków. Otwórz apkę.', tag: 'jarvis-more' });
  }
}

/* Dopięcie kanałem ntfy.sh (telefon z aplikacją ntfy). Wysyła tylko liczniki — nigdy treści. */
async function ntfy(text) {
  if (process.env.JARVIS_NOTIFY !== 'ntfy' || !process.env.NTFY_TOPIC) return;
  try {
    const r = await fetch('https://ntfy.sh/' + process.env.NTFY_TOPIC, {
      method: 'POST',
      headers: { Title: 'JARVIS patrol', Tags: 'robot', Priority: '3' },
      body: text,
    });
    log('ntfy notify: ' + r.status);
  } catch (e) { log('ntfy notify failed: ' + e.message); }
}

/* ---------- main ---------- */

const BROKEN_REASONS = new Set(['blocked', 'redirect-login', 'unauthorized', 'parse', 'challenge-unresolved']);

async function markBroken(state, reason, status) {
  const firstTime = !state.broken;
  state.broken = true;
  state.brokenReason = reason;
  state.brokenAt = new Date().toISOString();
  saveState(state);
  log('BROKEN: ' + reason + (status ? ' (http ' + status + ')' : ''));
  if (firstTime) {
    await sendPush({
      title: 'Jarvis: potrzebny fix',
      body: 'Sesja Behance wygasła. Otwórz czat z Jarvim i napisz: napraw cookie — resztę przejmę.',
      tag: 'jarvis-broken',
      requireInteraction: true,
    });
  }
}

(async function main() {
  const cookieRaw = process.env.BEHANCE_COOKIE;
  if (!cookieRaw) {
    log('FATAL: secret BEHANCE_COOKIE nie ustawiony');
    process.exit(1);
  }

  const state = loadState();
  const res = await fetchInboxWithChallenge(cookieRaw);

  if (!res.ok) {
    if (BROKEN_REASONS.has(res.reason)) {
      await markBroken(state, res.reason, res.status);
      await ntfy('PROBLEM: ' + res.reason + ' — prawdopodobnie wygasly cookie, trzeba odswiezyc');
    } else {
      log('transient: ' + res.reason + ' — state bez zmian, retry za 15 min');
    }
    return;
  }

  const threads = parseThreads(res.store);
  if (!threads) {
    await markBroken(state, 'parse', res.status);
    return;
  }

  const pings = diff(state, threads);
  const recovered = !!state.broken;
  const now = new Date().toISOString();

  state.broken = false;
  delete state.brokenReason;
  delete state.brokenAt;
  state.seededAt = state.seededAt || now;
  state.lastGoodAt = now;
  for (const t of threads) {
    state.threads[t.id] = { i: t.i, u: t.u, m: t.m };
  }
  prune(state);
  saveState(state);
  log('ok: ' + threads.length + ' threads, ' + pings.length + ' ping(s)' + (recovered ? ' [RECOVERED]' : ''));

  if (recovered) {
    await sendPush({ title: 'Jarvis', body: 'Robot z powrotem online. Patrol wznowiony.', tag: 'jarvis-recovered' });
  }
  if (pings.length) await sendPings(pings);
  await ntfy('ok: ' + threads.length + ' watkow, ' + pings.length + ' pingow' + (recovered ? ' [RECOVERED]' : ''));
})().catch((e) => {
  /* Bezpieczeństwo: logujemy tylko message, nigdy cookie/endpointy */
  log('FATAL: ' + (e && e.message ? e.message : String(e)));
  process.exit(1);
});