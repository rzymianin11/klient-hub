'use strict';

/* ---------- stan i persystencja ---------- */

const LS_KEY = 'klientHub.v1';
const TOKEN_KEY = 'klientHub.token';
const API_URL = 'https://jarvis.media-dg.com/api/';
const STATUSES = [
  ['new', 'Nowy'],
  ['replied', 'Odpowiedziany'],
  ['negotiating', 'Negocjacje'],
  ['won', 'Wygrany'],
  ['lost', 'Odrzucony'],
];

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function seed() {
  const now = Date.now();
  const h = 3600e3;
  return {
    settings: { apiKey: '', endpoint: 'https://api.openai.com/v1', model: 'gpt-4o-mini', draftLang: 'EN' },
    drafts: [
      {
        id: uid(),
        clientId: 'demo-noura',
        source: 'template',
        status: 'pending',
        createdAt: now,
        text: 'Thanks Noura, this helps a lot! Both monograms work for me, I’d refine the one you like most rather than start over. I looked at the competitor too, good reference — you can definitely stand apart from them. The dark editorial look from your photos is a clear direction, I can build the whole identity around it. When are you planning to launch? Once I know that I’ll put together a scope and timeline. Or happy to call if that’s easier.',
      },
    ],
    clients: [
      {
        id: 'demo-noura',
        name: 'Noura G',
        platformUrl: '',
        status: 'negotiating',
        createdAt: now - 26 * h,
        notes: [{ ts: now - 20 * h, text: 'Logo AI w fazie wyboru — wysłała 2 propozycje monogramów. Konkurencja: ourmahorse.com. Styl: dark, editorial, ciepłe zdjęcia.' }],
        messages: [
          { id: uid(), from: 'client', ts: now - 26 * h, text: "I'm in need of a website but I have not yet seen your work on this matter it would be great to see more of your work, also I do in fact have a logo I just need the visual art" },
          { id: uid(), from: 'client', ts: now - 26 * h + 6e4, text: 'What does your full branding package include ?' },
          { id: uid(), from: 'me', ts: now - 25 * h, text: 'Since you already have a logo, I can build the entire visual identity around it. Could you send me your current logo and perhaps a few brands you like? Also, when are you planning to launch your brand?' },
          { id: uid(), from: 'client', ts: now - 20 * h, text: 'Hello again, my logo is still under study because I made it with AI just for example although I will send you two of my suggestions logos.' },
          { id: uid(), from: 'client', ts: now - 20 * h + 12e4, text: 'This is a brand that is actually in the same area of mine and a big competitor for me https://ourmahorse.com/' },
          { id: uid(), from: 'client', ts: now - 20 * h + 24e4, text: "Here is the type of style I want to present my brand with, I hope that's clear. I didn't have any to send a lot of photos here." },
        ],
      },
    ],
  };
}

/* localStorage: format v13 (goły stan) lub v14 ( koperta {v:1, state, meta} ) — czytasz oba */
function loadEnvelope() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const s = parsed && parsed.v === 1 && parsed.state ? parsed.state : parsed;
    if (s && Array.isArray(s.clients)) {
      s.settings = Object.assign({ apiKey: '', endpoint: 'https://api.openai.com/v1', model: 'gpt-4o-mini', draftLang: 'EN' }, s.settings);
      s.drafts = s.drafts || [];
      s.clients.forEach((c) => { if (!Array.isArray(c.messages)) c.messages = []; });
      s.aiStatus = s.aiStatus || null;
      s.lastDigestPing = s.lastDigestPing || null;
      s.jarvis = s.jarvis || {};
      s.jarvisHealth = s.jarvisHealth || null;
      const meta = parsed && parsed.v === 1 && parsed.meta ? parsed.meta : null;
      const updatedAt = meta && typeof meta.updatedAt === 'number' ? meta.updatedAt : 0;
      return { state: s, updatedAt };
    }
  } catch (e) { /* uszkodzone dane — startujemy od nowa */ }
  return null;
}

const _envelope = loadEnvelope();
let state = _envelope ? _envelope.state : seed();
const localMeta = { updatedAt: _envelope ? _envelope.updatedAt : 0 };

function persistLocal() {
  localStorage.setItem(LS_KEY, JSON.stringify({ v: 1, state: state, meta: { updatedAt: localMeta.updatedAt } }));
}

function save() {
  localMeta.updatedAt = Date.now();
  persistLocal();
  schedulePush();
}

/* ---------- synchronizacja z serwerem (centralna baza na VPS) ---------- */
/* Serwer = źródło prawdy, localStorage = cache offline.
   Bez tokena albo gdy API niedostępne — apka działa w pełni lokalnie. */

let syncToken = '';
try { syncToken = (localStorage.getItem(TOKEN_KEY) || '').trim(); } catch (e) { /* tryb prywatny */ }
let syncStatus = syncToken ? 'connecting' : 'off'; /* off | connecting | ok | error | unauthorized */
let syncNote = '';
let serverRev = 0;
let pushTimer = null;
let pushing = false;
let pushAgain = false;

function syncStatusHtml() {
  if (syncStatus === 'off') return '<span class="hint">⚪ <b>Synchronizacja wyłączona</b> — dane trzymane są tylko na tym urządzeniu. Eksport/import zostaje jako kopia zapasowa.</span>';
  if (syncStatus === 'connecting') return '<span class="hint">🟡 Łączę z centralną bazą…</span>';
  if (syncStatus === 'ok') return '<span class="hint">🟢 <b>Synchronizacja włączona.</b> Każda zmiana zapisuje się w centralnej bazie i trafia na wszystkie urządzenia (telefon, komputer, robot).</span>';
  if (syncStatus === 'unauthorized') return '<span class="hint">🔴 Serwer odrzucił token. Wklej poprawny token poniżej.</span>';
  return '<span class="hint">🟠 <b>Tryb offline</b> — serwer jest niedostępny' + (syncNote ? ' (' + esc(syncNote) + ')' : '') + '. Dane zapisują się na tym urządzeniu i same polecą na serwer, gdy połączenie wróci.</span>';
}

function refreshSyncUi() {
  const el = $('#sync-status');
  if (el) el.innerHTML = syncStatusHtml();
}

function isPureSeed(s) {
  return Array.isArray(s.clients) && s.clients.length === 1 && s.clients[0] && s.clients[0].id === 'demo-noura';
}

function serverHasData(out) {
  return !!(out && out.data && Array.isArray(out.data.clients) &&
    (out.data.clients.length > 0 || (out.data.drafts || []).length > 0));
}

function normalizeState(s) {
  s.settings = Object.assign({ apiKey: '', endpoint: 'https://api.openai.com/v1', model: 'gpt-4o-mini', draftLang: 'EN' }, s.settings);
  s.drafts = s.drafts || [];
  (s.clients || []).forEach((c) => { if (!Array.isArray(c.messages)) c.messages = []; });
  s.aiStatus = s.aiStatus || null;
  s.lastDigestPing = s.lastDigestPing || null;
  s.jarvis = s.jarvis || {};
  s.jarvisHealth = s.jarvisHealth || null;
  return s;
}

function adoptServer(out) {
  serverRev = out.rev | 0;
  if (out.data && Array.isArray(out.data.clients)) {
    state = normalizeState(out.data);
    localMeta.updatedAt = out.updatedAt ? (Date.parse(out.updatedAt) || 0) : 0;
    persistLocal();
  }
  syncStatus = 'ok';
  syncNote = '';
}

function apiFetch(path, opts) {
  const o = opts || {};
  const headers = Object.assign({ Accept: 'application/json' }, o.headers || {});
  if (syncToken) headers.Authorization = 'Bearer ' + syncToken;
  return fetch(API_URL + path, Object.assign({}, o, { headers: headers }));
}

function schedulePush() {
  if (!syncToken || syncStatus === 'unauthorized') return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { pushToServer(0).catch(() => {}); }, 1500);
}

async function pushToServer(depth) {
  if (!syncToken || syncStatus === 'unauthorized') return;
  if (pushing) { pushAgain = true; return; }
  pushing = true;
  try {
    const res = await apiFetch('state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rev: serverRev, data: state }),
    });
    if (res.status === 401) {
      syncStatus = 'unauthorized';
      toast('Serwer odrzucił token synchronizacji — otwórz Ustawienia i wklej poprawny.');
    } else if (res.status === 409) {
      if ((depth || 0) >= 2) { syncStatus = 'error'; syncNote = 'równoległe zmiany na serwerze'; }
      else await resolveConflict((depth || 0) + 1);
    } else if (!res.ok) {
      throw new Error('HTTP ' + res.status);
    } else {
      const out = await res.json();
      serverRev = out.rev | 0;
      if (out.updatedAt) localMeta.updatedAt = Date.parse(out.updatedAt) || localMeta.updatedAt;
      persistLocal();
      syncStatus = 'ok';
      syncNote = '';
    }
  } catch (e) {
    syncStatus = 'error';
    syncNote = 'brak połączenia z serwerem';
  } finally {
    pushing = false;
    refreshSyncUi();
    if (pushAgain && syncToken && syncStatus !== 'unauthorized') { pushAgain = false; schedulePush(); }
  }
}

async function resolveConflict(depth) {
  /* inna rewizja niż nasza — ktoś zapisał pomiędzy. Bryle nowsze przejmuje serwer,
     nasze nowsze nadpisuje serwer (last-writer-wins). */
  const res = await apiFetch('state');
  if (res.status === 401) { syncStatus = 'unauthorized'; return; }
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const out = await res.json();
  serverRev = out.rev | 0;
  const serverTs = out.updatedAt ? (Date.parse(out.updatedAt) || 0) : 0;
  if (serverHasData(out) && serverTs >= localMeta.updatedAt) {
    adoptServer(out);
    render();
  } else {
    await pushToServer(depth);
  }
}

async function bootSync() {
  if (!syncToken) { syncStatus = 'off'; return; }
  syncStatus = 'connecting';
  refreshSyncUi();
  try {
    const res = await apiFetch('state');
    if (res.status === 401) {
      syncStatus = 'unauthorized';
      toast('Token synchronizacji odrzucony — otwórz Ustawienia i wklej poprawny.');
      return;
    }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const out = await res.json();
    serverRev = out.rev | 0;
    const serverTs = out.updatedAt ? (Date.parse(out.updatedAt) || 0) : 0;
    if (!serverHasData(out)) {
      /* serwer pusty: mamy realne dane → jednorazowa migracja (push);
         mamy tylko demo → czekamy, nic nie walamy na serwerze */
      if (!isPureSeed(state)) await pushToServer(0);
      else { syncStatus = 'ok'; syncNote = ''; }
    } else if (serverTs >= localMeta.updatedAt) {
      adoptServer(out); /* serwer nowszy — bierzemy go */
    } else {
      await pushToServer(0); /* nasze nowsze (np. praca offline) — wysyłamy */
    }
  } catch (e) {
    syncStatus = 'error';
    syncNote = 'brak połączenia z serwerem';
  } finally {
    refreshSyncUi();
    render();
  }
}

async function saveSyncToken(rawToken) {
  const t = String(rawToken || '').trim();
  if (!t) { toast('Wklej najpierw token'); return; }
  syncToken = t;
  try { localStorage.setItem(TOKEN_KEY, t); } catch (e) { /* noop */ }
  syncStatus = 'connecting';
  refreshSyncUi();
  try {
    const res = await apiFetch('state');
    if (res.status === 401) {
      syncToken = '';
      try { localStorage.removeItem(TOKEN_KEY); } catch (e) { /* noop */ }
      syncStatus = 'unauthorized';
      refreshSyncUi();
      toast('Serwer odrzucił ten token — sprawdź, czy skopiowałeś całość');
      return;
    }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    toast('Token zapisany — włączam synchronizację');
    await bootSync();
  } catch (e) {
    syncStatus = 'error';
    syncNote = 'serwer niedostępny';
    refreshSyncUi();
  }
  render();
}

function disableSync() {
  syncToken = '';
  try { localStorage.removeItem(TOKEN_KEY); } catch (e) { /* noop */ }
  clearTimeout(pushTimer);
  syncStatus = 'off';
  syncNote = '';
  toast('Synchronizacja wyłączona — dane zostają na tym urządzeniu');
  render();
}

window.addEventListener('online', () => {
  if (syncToken && syncStatus === 'error') bootSync();
});

/* ---------- pomocnicze ---------- */

const $ = (sel, root) => (root || document).querySelector(sel);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function fmtTime(ts) {
  const d = new Date(ts);
  return d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
}

function fmtSince(ts) {
  const min = Math.floor((Date.now() - ts) / 6e4);
  if (min < 60) return min <= 1 ? '2 min temu' : min + ' min temu';
  const h = Math.floor(min / 60);
  if (h < 24) return h === 1 ? 'godzinę temu' : h + ' godz. temu';
  const d = Math.floor(h / 24);
  if (d === 1) return 'wczoraj';
  return d + ' dni temu';
}

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
}

function statusLabel(key) {
  const f = STATUSES.find((s) => s[0] === key);
  return f ? f[1] : key;
}

function client(id) {
  return state.clients.find((c) => c.id === id);
}

function lastMessage(c) {
  return c.messages[c.messages.length - 1];
}

function pendingCount() {
  return state.drafts.filter((d) => d.status === 'pending').length;
}

let toastTimer = null;
function toast(msg, ms) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms || 3200);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    ta.remove();
    return ok;
  }
}

/* ---------- drafty: szablon + AI ---------- */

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
    PL: 'Super, {name} — cieszę się, że pracujemy razem! Pierwszy krok: krótka rozmowa albo ankieta — co wolisz?',
  },
  lost: {
    EN: 'Hi {name}, just checking in one last time — if anything changes on your side, I’m here.',
    PL: 'Cześć {name}, ostatnio checkuję — jeśli po Waszej stronie coś się zmieni, jestem.',
  },
};

function templateDraft(c, lang) {
  const t = TEMPLATES[c.status] || TEMPLATES.new;
  return (t[lang] || t.EN).replace('{name}', c.name.split(' ')[0]);
}

const SYSTEM_PROMPT = 'You are a freelance designer and web developer replying to client chats on Behance. Write ONE short, natural, human reply in {LANG}. Casual-professional tone, contractions allowed, no bullet lists, no corporate filler, max ~90 words. End with one question when it moves the deal forward.';

async function aiDraft(c, lang) {
  const s = state.settings;
  const log = c.messages.slice(-12).map((m) => (m.from === 'client' ? c.name + ':' : 'Ty:') + ' ' + m.text).join('\n');
  const system = SYSTEM_PROMPT.replace('{LANG}', lang === 'PL' ? 'Polish' : 'English');
  const userContent = 'Client status: ' + c.status + '\nConversation:\n' + log + '\n\nWrite the reply:';
  let base = (s.endpoint || '').trim().replace(/\/+$/, '').replace(/\/(messages|chat\/completions)$/, '');
  const isAnthropic = /anthropic/i.test(base) || /^sk-ant-/.test(s.apiKey || '');
  let model = (s.model || '').trim();
  /* claude-sonnet-4-5 retire 30.11.2026 (Anthropic zwraca 404) — podmieniamy na aktywny 4-6 */
  if (/^claude-sonnet-4-5/.test(model)) { model = 'claude-sonnet-4-6'; s.model = model; save(); }

  const res = isAnthropic
    ? await fetch(base + '/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': s.apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({ model, max_tokens: 1000, system, messages: [{ role: 'user', content: userContent }] }),
      })
    : await fetch(base + '/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.apiKey },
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
      const j = await res.json();
      if (j && j.error && j.error.message) msg += ': ' + j.error.message;
    } catch (_) { /* brak JSON-a w błędzie */ }
    throw new Error(msg);
  }
  const data = await res.json();
  const text = isAnthropic
    ? (data.content || []).filter((b) => b && b.type === 'text').map((b) => b.text).join('')
    : data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!text) throw new Error('pusta odpowiedź API');
  return text.trim();
}

async function generateDraft(c) {
  const lang = state.settings.draftLang || 'EN';
  let text = null;
  let source = 'template';
  let failMsg = null;
  if (state.settings.apiKey) {
    try {
      text = await aiDraft(c, lang);
      source = 'ai';
      state.aiStatus = { ok: true, model: state.settings.model, ts: Date.now() };
    } catch (e) {
      failMsg = e.message;
      state.aiStatus = { ok: false, message: e.message, ts: Date.now() };
    }
  }
  if (!text) text = templateDraft(c, lang);
  state.drafts.unshift({ id: uid(), clientId: c.id, text, source, status: 'pending', createdAt: Date.now() });
  save();
  render();
  if (failMsg) {
    toast('🔴 AI nie odpowiada (' + failMsg + ') — draft z szablonu. Szczegóły w zakładce Drafty.', 8000);
  } else if (source === 'ai') {
    toast('✨ Draft AI gotowy — podejrzyj przed zatwierdzeniem');
  } else {
    toast('Draft gotowy — podejrzyj przed zatwierdzeniem');
  }
  sysNotify(
    'Draft dla: ' + c.name,
    failMsg
      ? 'AI niedostępne (' + failMsg + ') — szablon czeka na zatwierdzenie'
      : source === 'ai'
        ? 'AI napisała odpowiedź — czeka na zatwierdzenie'
        : 'Szablon czeka na zatwierdzenie'
  );
}

/* ---------- status AI (żeby nie zgadywał) ---------- */

function aiStatusBanner() {
  const s = state.settings;
  const testBtn = s.apiKey ? '<button class="btn-sm" data-act="test-ai">🔌 Testuj połączenie</button>' : '';
  if (!s.apiKey) {
    return '<div class="banner warn">⚠️ <span class="grow"><b>AI wyłączone</b> — brak klucza API. Drafty to generyczne szablony, nie odnoszą się do wiadomości klienta.</span><button class="btn-sm" data-act="go" data-view="settings">Dodaj klucz</button></div>';
  }
  const a = state.aiStatus;
  if (a && !a.ok) {
    return '<div class="banner bad">🔴 <span class="grow"><b>AI NIE działa</b> — ' + esc(a.message) + ' (' + fmtTime(a.ts) + '). Drafty są z szablonu. Sprawdź endpoint, model i klucz.</span><button class="btn-sm" data-act="go" data-view="settings">Ustawienia</button>' + testBtn + '</div>';
  }
  if (a && a.ok) {
    return '<div class="banner ok">🟢 <span class="grow"><b>AI działa</b> — model ' + esc(a.model || s.model) + ', sprawdzone ' + fmtTime(a.ts) + '</span>' + testBtn + '</div>';
  }
  return '<div class="banner">🤖 <span class="grow"><b>AI włączone</b> (model ' + esc(s.model) + ') — status nieprzetestowany. Kliknij test, żeby sprawdzić.</span>' + testBtn + '</div>';
}

async function testAI(btn) {
  const s = state.settings;
  if (!s.apiKey) { toast('Brak klucza API — najpierw dodaj go w ustawieniach'); return; }
  if (btn) { btn.disabled = true; btn.textContent = 'Testuję…'; }
  const fake = {
    name: 'Test',
    status: 'new',
    messages: [{ from: 'client', text: 'Hi, are you available for a small branding project?', ts: Date.now() }],
  };
  try {
    await aiDraft(fake, s.draftLang || 'EN');
    state.aiStatus = { ok: true, model: s.model, ts: Date.now() };
    save();
    toast('🟢 AI działa — model poprawnie odpowiedział.', 5000);
  } catch (e) {
    state.aiStatus = { ok: false, message: e.message, ts: Date.now() };
    save();
    toast('🔴 AI nie działa: ' + e.message + '. Sprawdź endpoint / model / klucz.', 8000);
  }
  render();
}

/* ---------- akcje na draftach ---------- */

async function approveDraft(d) {
  const c = client(d.clientId);
  const ok = await copyText(d.text);
  d.status = 'sent';
  d.sentAt = Date.now();
  if (c) c.messages.push({ id: uid(), from: 'me', text: d.text, ts: Date.now() });
  closeModal();
  save();
  render();
  toast(ok ? 'Zatwierdzone i skopiowane — wklej w rozmowie' : 'Zatwierdzone (schowek zablokowany)');
}

function rejectDraft(d) {
  d.status = 'rejected';
  closeModal();
  save();
  render();
  toast('Draft odrzucony');
}

/* ---------- modal ---------- */

function showModal(html) {
  const m = $('#modal');
  m.innerHTML = '<div class="sheet">' + html + '</div>';
  m.hidden = false;
  m.onclick = (e) => { if (e.target === m) closeModal(); };
}
function closeModal() {
  const m = $('#modal');
  m.hidden = true;
  m.innerHTML = '';
}

function previewDraftModal(d) {
  const c = client(d.clientId);
  const name = c ? c.name : '(usunięty klient)';
  const lastClient = c ? c.messages.filter((m) => m.from === 'client').slice(-1)[0] : null;
  showModal(
    '<h2>Draft — podejrzyj przed wysłaniem</h2>' +
    '<div class="row spread" style="margin-bottom:8px"><span class="name">' + esc(name) + '</span>' +
    '<span class="chip ' + d.source + '">' + (d.source === 'ai' ? 'AI' : 'szablon') + '</span></div>' +
    (lastClient ? '<div class="hint">Ostatnia wiadomość od klienta:</div><div class="draft-text">' + esc(lastClient.text) + '</div>' : '') +
    (d.source !== 'ai'
      ? '<div class="banner warn" style="margin-top:10px">📋 <span><b>To szablon</b>' +
        (state.aiStatus && !state.aiStatus.ok ? ' — AI nie odpowiedziało (' + esc(state.aiStatus.message) + ')' : '') +
        ', a nie odpowiedź na wiadomość klienta. Popraw poniżej albo wygeneruj nowy draft w rozmowie.</span></div>'
      : '') +
    '<label class="field" style="margin-top:10px">Treść odpowiedzi (możesz edytować)<textarea id="preview-area" style="width:100%;border:1px solid var(--line);border-radius:10px;padding:9px 11px;font:inherit;min-height:150px">' + esc(d.text) + '</textarea></label>' +
    '<button class="btn-primary btn-block" data-act="approve" style="margin-top:10px">✓ Zatwierdź i kopiuj</button>' +
    '<div class="row" style="gap:6px;margin-top:6px">' +
    '<button class="btn-danger grow" data-act="reject">✕ Odrzuć</button>' +
    '<button class="grow" data-act="close-modal">Anuluj</button>' +
    '</div>'
  );
}

function addClientModal() {
  showModal(
    '<h2>Nowy klient</h2>' +
    '<form id="f-client">' +
    '<label class="field">Imię / nazwa<input name="name" required placeholder="np. Noura G"></label>' +
    '<label class="field">Link do rozmowy (opcjonalnie)<input name="url" type="url" placeholder="https://…"></label>' +
    '<label class="field">Status<select name="status">' + STATUSES.map((s) => '<option value="' + s[0] + '">' + s[1] + '</option>').join('') + '</select></label>' +
    '<label class="field">Pierwsza wiadomość od klienta (opcjonalnie)<textarea name="msg"></textarea></label>' +
    '<div class="row"><button type="button" class="btn-ghost grow" data-act="close-modal">Anuluj</button>' +
    '<button class="btn-primary grow">Dodaj</button></div>' +
    '</form>'
  );
  $('#f-client').onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const c = {
      id: uid(),
      name: f.get('name').trim(),
      platformUrl: (f.get('url') || '').trim(),
      status: f.get('status'),
      createdAt: Date.now(),
      notes: [],
      messages: [],
    };
    const msg = (f.get('msg') || '').trim();
    if (msg) c.messages.push({ id: uid(), from: 'client', text: msg, ts: Date.now() });
    state.clients.unshift(c);
    save();
    closeModal();
    route = { view: 'client', id: c.id };
    render();
    toast('Klient dodany');
  };
}

/* ---------- widoki ---------- */

let route = { view: 'digest' }; /* ADHD: po otwarciu apki od razu briefing — Dzisiaj */
let searchTerm = '';

function renderNav() {
  const n = pendingCount();
  const badge = $('#badge');
  badge.hidden = n === 0;
  badge.textContent = n;
  const att = attention();
  const attTotal = att.waiting.length + att.silence.length;
  const dbadge = $('#digest-badge');
  if (dbadge) {
    dbadge.hidden = attTotal === 0;
    dbadge.textContent = attTotal;
  }
  document.querySelectorAll('#nav button').forEach((b) => {
    const v = b.dataset.view;
    const active = route.view === v || (route.view === 'client' && v === 'list');
    b.classList.toggle('active', active);
  });
}

function renderList() {
  const term = searchTerm.trim().toLowerCase();
  let list = state.clients.slice().sort((a, b) => {
    const la = lastMessage(a), lb = lastMessage(b);
    return ((lb && lb.ts) || b.createdAt) - ((la && la.ts) || a.createdAt);
  });
  if (term) {
    list = list.filter((c) =>
      c.name.toLowerCase().includes(term) ||
      c.messages.some((m) => m.text.toLowerCase().includes(term))
    );
  }
  if (!list.length) {
    return '<div class="empty">Brak rozmów.<br>Dodaj pierwszą przyciskiem + albo wklej istniejącą rozmowę.</div>';
  }
  return list.map((c) => {
    const lm = lastMessage(c);
    const pend = state.drafts.filter((d) => d.clientId === c.id && d.status === 'pending').length;
    return (
      '<div class="card tap" data-act="open-client" data-id="' + c.id + '">' +
      '<div class="row">' +
      '<div class="avatar">' + esc(initials(c.name)) + '</div>' +
      '<div class="grow">' +
      '<div class="row spread"><span class="name">' + esc(c.name) + '</span><span class="time">' + (lm ? fmtTime(lm.ts) : '') + '</span></div>' +
      '<div class="row spread"><span class="preview">' + esc(lm ? (lm.from === 'me' ? 'Ty: ' : '') + lm.text : 'brak wiadomości') + '</span></div>' +
      '<div class="row wrap" style="margin-top:6px;gap:6px">' +
      '<span class="chip ' + c.status + '">' + statusLabel(c.status) + '</span>' +
      (lm && lm.from === 'client' ? '<span class="chip wait">⏳ czeka</span>' : '') +
      (pend ? '<span class="chip ai">' + pend + ' draft do approve</span>' : '') +
      '</div></div></div></div>'
    );
  }).join('');
}

function renderClient(id) {
  const c = client(id);
  if (!c) return renderList();
  const pend = state.drafts.filter((d) => d.clientId === c.id && d.status === 'pending');
  return (
    '<div class="row spread">' +
    '<button class="btn-ghost btn-sm" data-act="go" data-view="list">← Wróć</button>' +
    (c.platformUrl ? '<a href="' + esc(c.platformUrl) + '" target="_blank" rel="noopener" class="btn-sm">Otwórz rozmowę ↗</a>' : '') +
    '</div>' +
    '<div class="card" style="margin-top:10px">' +
    '<div class="row"><div class="avatar">' + esc(initials(c.name)) + '</div>' +
    '<div class="grow"><div class="name">' + esc(c.name) + '</div>' +
    '<span class="hint">od ' + fmtTime(c.createdAt) + '</span></div></div>' +
    '<div class="seg">' + STATUSES.map((s) =>
      '<button data-act="set-status" data-id="' + c.id + '" data-status="' + s[0] + '" class="' + (c.status === s[0] ? 'on ' + s[0] : '') + '">' + s[1] + '</button>'
    ).join('') + '</div>' +
    ((!state.settings.apiKey || (state.aiStatus && !state.aiStatus.ok)) ? aiStatusBanner() : '') +
    '<button class="btn-primary btn-block" data-act="gen-draft" data-id="' + c.id + '">✨ Draft odpowiedzi</button>' +
    (pend.length ? '<div class="hint" style="margin-top:8px">' + pend.length + ' draft(ów) czeka w zakładce Drafty</div>' : '') +
    '</div>' +

    '<div class="section-title">Wiadomości</div>' +
    '<div class="card"><div class="thread">' +
    (c.messages.length
      ? c.messages.map((m) =>
          '<div class="bubble ' + m.from + '">' + esc(m.text) + '<span class="time">' + fmtTime(m.ts) + '</span></div>'
        ).join('')
      : '<div class="hint">Brak wiadomości — dodaj pierwszą poniżej.</div>') +
    '</div></div>' +
    '<form class="card" id="f-msg">' +
    '<div class="row" style="margin-bottom:8px">' +
    '<select name="from" style="border:1px solid var(--line);border-radius:10px;padding:7px 9px;font:inherit">' +
    '<option value="client">Od klienta</option><option value="me">Moja odpowiedź</option></select>' +
    '<span class="grow"></span></div>' +
    '<textarea name="text" required placeholder="Treść wiadomości…" style="width:100%;border:1px solid var(--line);border-radius:10px;padding:9px 11px;font:inherit;min-height:70px"></textarea>' +
    '<button class="btn-primary btn-block" style="margin-top:8px">Dodaj wiadomość</button>' +
    '</form>' +

    '<div class="section-title">Notatki</div>' +
    '<div class="card">' +
    (c.notes.length
      ? c.notes.map((n) => '<div style="margin-bottom:8px"><span class="time">' + fmtTime(n.ts) + '</span><div>' + esc(n.text) + '</div></div>').join('')
      : '<div class="hint">Brak notatek.</div>') +
    '<form id="f-note"><textarea name="text" required placeholder="Notatka (kontekst, ustalenia, cena…)" style="width:100%;border:1px solid var(--line);border-radius:10px;padding:9px 11px;font:inherit;min-height:60px"></textarea>' +
    '<button class="btn-block" style="margin-top:8px">Dodaj notatkę</button></form>' +
    '</div>' +
    '<button class="btn-danger btn-block" data-act="delete-client" data-id="' + c.id + '" style="margin-top:14px">Usuń klienta</button>'
  );
}

function draftCard(d) {
  const c = client(d.clientId);
  const name = c ? c.name : '(usunięty klient)';
  return (
    '<div class="card" data-id="' + d.id + '">' +
    '<div class="row spread"><span class="name">' + esc(name) + '</span>' +
    '<span class="row" style="gap:6px"><span class="chip ' + d.source + '">' + (d.source === 'ai' ? 'AI' : 'szablon') + '</span>' +
    '<span class="time">' + fmtTime(d.createdAt) + '</span></span></div>' +
    '<div class="draft-text tap" data-act="preview-draft" data-id="' + d.id + '">' + esc(d.text) + '</div>' +
    '<div class="row wrap" style="gap:6px">' +
    '<button class="btn-primary grow" data-act="preview-draft" data-id="' + d.id + '">👁 Podejrzyj przed wysłaniem</button>' +
    '<button class="btn-danger" data-act="reject" data-id="' + d.id + '">✕</button>' +
    '</div></div>'
  );
}

function renderDrafts() {
  const pending = state.drafts.filter((d) => d.status === 'pending');
  const history = state.drafts.filter((d) => d.status !== 'pending');
  let html = aiStatusBanner() + '<div class="section-title">Do zatwierdzenia (' + pending.length + ')</div>';
  html += pending.length
    ? pending.map(draftCard).join('')
    : '<div class="card hint">Pusto. Wygeneruj draft w rozmowie klienta (✨ Draft odpowiedzi), a tutaj podejrzyj go przed zatwierdzeniem — treść skopiuje się do schowka, gotowa do wklejenia.</div>';
  if (history.length) {
    html += '<details><summary>Historia (' + history.length + ')</summary>' +
      history.map((d) => {
        const c = client(d.clientId);
        return '<div class="card"><div class="row spread"><span class="name">' + esc(c ? c.name : '?') + '</span>' +
          '<span class="row" style="gap:6px"><span class="chip ' + d.status + '">' + (d.status === 'sent' ? 'wysłany' : 'odrzucony') + '</span>' +
          '<span class="time">' + fmtTime(d.sentAt || d.createdAt) + '</span></span></div>' +
          '<div class="draft-text" style="opacity:.75">' + esc(d.text) + '</div></div>';
      }).join('') + '</details>';
  }
  return html;
}

/* ---------- digest dnia: kto czeka + kto milczy ---------- */

const SILENCE_DAYS = 5; // tyle dni bez odpowiedzi klienta = przypomnienie o podbiciu

function attention() {
  const waiting = [];
  const silence = [];
  state.clients.forEach((c) => {
    const lm = lastMessage(c);
    if (!lm) return;
    const pend = state.drafts.some((d) => d.clientId === c.id && d.status === 'pending');
    if (lm.from === 'client') {
      waiting.push({ c, lm, pend });
    } else if (c.status !== 'lost' && c.status !== 'won') {
      const days = Math.floor((Date.now() - lm.ts) / 864e5);
      if (days >= SILENCE_DAYS) silence.push({ c, lm, days });
    }
  });
  waiting.sort((a, b) => b.lm.ts - a.lm.ts);
  silence.sort((a, b) => a.lm.ts - b.lm.ts);
  return { waiting, silence };
}

function attentionCard(item, kind) {
  const c = item.c;
  return (
    '<div class="card">' +
    '<div class="row"><div class="avatar">' + esc(initials(c.name)) + '</div>' +
    '<div class="grow">' +
    '<div class="row spread"><span class="name">' + esc(c.name) + '</span><span class="time">' + fmtSince(item.lm.ts) + '</span></div>' +
    '<div class="preview">' + esc((item.lm.from === 'me' ? 'Ty: ' : '') + item.lm.text) + '</div>' +
    '<div class="row wrap" style="gap:6px;margin-top:6px">' +
    '<span class="chip ' + c.status + '">' + statusLabel(c.status) + '</span>' +
    (kind === 'waiting' && item.pend ? '<span class="chip ai">draft czeka</span>' : '') +
    (kind === 'silence' ? '<span class="chip wait">🔕 ' + item.days + ' dni ciszy</span>' : '') +
    '</div>' +
    '<div class="row" style="gap:6px;margin-top:8px">' +
    '<button class="btn-sm grow" data-act="open-client" data-id="' + c.id + '">💬 Otwórz</button>' +
    '<button class="btn-primary btn-sm grow" data-act="gen-draft" data-id="' + c.id + '">✨ Draft</button>' +
    '</div></div></div></div>'
  );
}

function renderDigest() {
  const a = attention();
  const total = a.waiting.length + a.silence.length;
  const spray = total === 1 ? '1 sprawa na dziś' : total + ' spraw na dziś';
  let html = '<div class="banner' + (total ? ' warn' : ' ok') + '">' + (total
    ? '📋 <span class="grow"><b>' + spray + '</b> — ' + a.waiting.length + ' czeka na Twoją odpowiedź, ' + a.silence.length + ' milczy od ' + SILENCE_DAYS + '+ dni.</span>'
    : '✅ <span class="grow"><b>Wszystko ogarnięte</b> — nikt nie czeka, nikt nie milczy.</span>') + '</div>';
  if (a.waiting.length) {
    html += '<div class="section-title">⏳ Czekają na Ciebie (' + a.waiting.length + ')</div>';
    html += a.waiting.map((i) => attentionCard(i, 'waiting')).join('');
  }
  if (a.silence.length) {
    html += '<div class="section-title">🔕 Milczą od ' + SILENCE_DAYS + '+ dni (' + a.silence.length + ')</div>';
    html += a.silence.map((i) => attentionCard(i, 'silence')).join('');
  }
  return html;
}

function digestPing() {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  if (state.lastDigestPing && Date.now() - state.lastDigestPing < 20 * 3600e3) return;
  const a = attention();
  if (!a.waiting.length && !a.silence.length) return;
  const names = a.waiting.slice(0, 3).map((i) => i.c.name).join(', ');
  const parts = [];
  if (a.waiting.length) parts.push(a.waiting.length + ' czeka na odpowiedź' + (names ? ' (' + names + ')' : ''));
  if (a.silence.length) parts.push(a.silence.length + ' milczy od ' + SILENCE_DAYS + '+ dni');
  state.lastDigestPing = Date.now();
  save();
  sysNotify('Klient Hub — digest dnia', parts.join(' • ') + '. Otwórz zakładkę Dzisiaj.');
}

function renderSettings() {
  const s = state.settings;
  return (
    '<div class="section-title">Drafty AI (opcjonalnie)</div>' +
    aiStatusBanner() +
    '<form class="card" id="f-settings">' +
    '<p class="hint" style="margin-top:0">Bez klucza apka używa wbudowanych szablonów. Z kluczem drafty pisze model — działa z Anthropic (endpoint <b>https://api.anthropic.com/v1</b>, np. model <b>claude-sonnet-4-6</b>) i z dowolnym innym compatible z OpenAI.</p>' +
    '<label class="field">API key<input name="apiKey" type="password" value="' + esc(s.apiKey) + '" placeholder="sk-…" autocomplete="off"></label>' +
    '<label class="field">Endpoint<input name="endpoint" value="' + esc(s.endpoint) + '"></label>' +
    '<label class="field">Model<input name="model" value="' + esc(s.model) + '"></label>' +
    '<label class="field">Język draftów<select name="draftLang">' +
    '<option value="EN"' + (s.draftLang === 'EN' ? ' selected' : '') + '>Angielski</option>' +
    '<option value="PL"' + (s.draftLang === 'PL' ? ' selected' : '') + '>Polski</option></select></label>' +
    '<button class="btn-primary btn-block">Zapisz ustawienia</button>' +
    '</form>' +

    '<div class="section-title">Synchronizacja</div>' +
    '<div class="card">' +
    '<div id="sync-status" style="margin-bottom:10px">' + syncStatusHtml() + '</div>' +
    ((!syncToken || syncStatus === 'unauthorized')
      ? '<label class="field">Token synchronizacji<input id="sync-token" type="password" value="' + esc(syncToken) + '" placeholder="wklej token" autocomplete="off"></label>' +
        '<button class="btn-primary btn-block" data-act="sync-save" style="margin-top:10px">' + (syncToken ? 'Zapisz nowy token' : 'Włącz synchronizację') + '</button>'
      : '<button class="btn-block" data-act="sync-disable">Wyłącz synchronizację</button>') +
    '<div class="hint" style="margin-top:10px;margin-bottom:0">Jedna baza na wszystkie urządzenia — telefon, komputer i robot widzą te same dane. Token masz prywatnie (żadnego wysyłania czatem — to hasło do bazy). Bez tokena apka działa normalnie, tylko lokalnie; eksport/import zostaje jako kopia zapasowa.</div>' +
    '</div>' +

    '<div class="section-title">Powiadomienia</div>' +
    '<div class="card">' +
    (typeof Notification !== 'undefined' && Notification.permission === 'granted'
      ? '<p class="hint" style="margin-top:0">🟢 <b>Powiadomienia włączone.</b> Dostaniesz ping gdy: coś dopiszesz w rozmowie, wygenerujesz draft albo zaimportujesz skrzynkę z nowymi wiadomościami.</p>'
      : '<p class="hint" style="margin-top:0">Ping z nową wiadomością od klienta (działa, gdy karta z apką jest otwarta na telefonie/kompie).</p>' +
        '<button class="btn-block" data-act="notify">Włącz powiadomienia</button>') +
    '<div class="hint" style="margin-top:8px;margin-bottom:0">Uwaga: apka nie ma serwera, więc nie sprawdzi sama, czy klient napisał na Behance — ale przy każdym imporcie skrzynki pokaże i wysyła ping, co nowego jest.</div>' +
    '</div>' +

    '<div class="section-title">Dane</div>' +
    '<div class="card">' +
    '<button class="btn-primary btn-block" data-act="import-behance">⬇️ Pobierz 20 klientów z Behance (16 gru 2026)</button>' +
    '<div class="hint" style="margin-top:6px">Jednym kliknięciem wgrywa archiwalne wątki z Behance. Zastępuje wszystkie obecne dane.</div>' +
    '<div class="row wrap" style="gap:6px;margin-top:8px">' +
    '<button class="grow" data-act="export">Eksport JSON</button>' +
    '<button class="grow" data-act="import">Import JSON</button>' +
    '</div>' +
    '<button class="btn-danger btn-block" data-act="wipe" style="margin-top:8px">Wyczyść wszystkie dane</button>' +
    '</div>' +

    '<div class="section-title">Instalacja na telefonie</div>' +
    '<div class="card hint">Aapkę hostujesz na dowolnym hostingu statycznym (np. GitHub Pages, Netlify Drop — przeciągnij folder). Otwórz link w Safari/Chrome na telefonie i wybierz „Dodaj do ekranu home”. Działa wtedy offline i bez paska przeglądarki.</div>'
  );
}

function render() {
  renderNav();
  const view = $('#view');
  const title = $('#app-title');
  view.classList.remove('jb-plain', 'jb-show');
  if (route.view === 'list') {
    title.textContent = 'Klient Hub';
    view.innerHTML = renderList();
  } else if (route.view === 'client') {
    const c = client(route.id);
    title.textContent = c ? c.name : 'Klient';
    view.innerHTML = renderClient(route.id);
    const fm = $('#f-msg');
    if (fm) fm.onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const text = (f.get('text') || '').trim();
      if (!text) return;
      c.messages.push({ id: uid(), from: f.get('from'), text, ts: Date.now() });
      if (f.get('from') === 'client') notify(c.name, text);
      save();
      render();
    };
    const fn = $('#f-note');
    if (fn) fn.onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const text = (f.get('text') || '').trim();
      if (!text) return;
      c.notes.unshift({ ts: Date.now(), text });
      save();
      render();
    };
  } else if (route.view === 'drafts') {
    title.textContent = 'Drafty — approve';
    view.innerHTML = renderDrafts();
  } else if (route.view === 'digest') {
    title.textContent = 'Dzisiaj';
    view.innerHTML = renderDigest();
  } else if (route.view === 'jarvis') {
    title.textContent = 'J.A.R.V.I.S.';
    view.classList.add('jb-plain');
    view.innerHTML = renderJarvis();
    runJarvisBoot();
    if (!state.jarvisHealth || Date.now() - (state.jarvisHealth.checkedAt || 0) > 120000) refreshJarvisHealth();
  } else {
    title.textContent = 'Ustawienia';
    view.innerHTML = renderSettings();
    const fs = $('#f-settings');
    if (fs) fs.onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      s_setting(f);
      save();
      toast('Zapisano');
      render();
    };
  }
  window.scrollTo(0, 0);
}

function s_setting(f) {
  const prev = { apiKey: state.settings.apiKey, endpoint: state.settings.endpoint, model: state.settings.model };
  state.settings.apiKey = (f.get('apiKey') || '').trim();
  state.settings.endpoint = (f.get('endpoint') || '').trim() || 'https://api.openai.com/v1';
  state.settings.model = (f.get('model') || '').trim() || 'gpt-4o-mini';
  state.settings.draftLang = f.get('draftLang') || 'EN';
  if (prev.apiKey !== state.settings.apiKey || prev.endpoint !== state.settings.endpoint || prev.model !== state.settings.model) {
    state.aiStatus = null; // nowe dane logowania — status do przetestowania
  }
}

function notify(name, text) {
  sysNotify('Nowa wiadomość: ' + name, text);
}

function sysNotify(title, body) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try { new Notification(title, { body: String(body || '').slice(0, 180), icon: 'icons/icon-192.png' }); } catch (e) { /* np. brak uprawnień w danym przeglądarce */ }
}

/* ---------- J.A.R.V.I.S. ---------- */

const VAPID_PUBLIC_KEY = 'BFd8RVU2V9ePtK3fCEivpvNflTs5yD_GTkMEML_pF2IM94iheHesxoybg_m8uRutgWFLjFwJKV5Zd_VUMlcbUmM';
const JARVIS_NTFY_TOPIC = 'jarvis-kg-7f3c91x';

function urlBase64ToU8Array(str) {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

function jarvisIsStandalone() {
  try { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; }
}

function jarvisHealthHtml() {
  const h = state.jarvisHealth;
  if (!h) return '<div class="banner">⏳ Sprawdzam status robota…</div>';
  if (h.error) return '<div class="banner bad">Nie udało się pobrać statusu robota (nie ma łącza?).<br><button class="btn" data-act="jarvis-recheck">🔄 Spróbuj ponownie</button></div>';
  if (h.broken) {
    return '<div class="banner bad">🔴 <b>Robot potrzebuje naprawy</b> (' + esc(h.brokenReason || 'nieznany powód') + ').<br>Napisz na czacie: <b>napraw cookie</b> — resztę przejmę.</div>';
  }
  if (!h.lastGoodAt) return '<div class="banner warn">⏳ Robot jeszcze nie raportował — patroluje co ~15 min, daj mu chwilę.</div>';
  const ageMs = Date.now() - (Date.parse(h.lastGoodAt) || 0);
  const when = fmtTime(Date.parse(h.lastGoodAt) || Date.now());
  if (ageMs > 30 * 60 * 1000) {
    return '<div class="banner warn">🟡 <b>Robot cichy od: ' + when + '</b><br>Ostatni sprawny patrol był dawno — napisz na czacie: <b>sprawdź robota</b>.</div>';
  }
  return '<div class="banner ok">🟢 <b>Robot patroluje.</b><br>Ostatni sprawny patrol: ' + when + ' · ' + h.threads + ' wątków w bazie.<br><button class="btn" data-act="jarvis-recheck">🔄 Odśwież status</button></div>';
}

function refreshJarvisHealth() {
  const url = 'https://ntfy.sh/' + JARVIS_NTFY_TOPIC + '/json?poll=1&t=' + Date.now();
  fetch(url, { cache: 'no-store' })
    .then((r) => { if (!r.ok) throw new Error('http ' + r.status); return r.text(); })
    .then((txt) => {
      let lastOk = null;
      let lastAny = null;
      for (const line of String(txt).split('\n')) {
        if (!line.trim()) continue;
        let m;
        try { m = JSON.parse(line); } catch (e) { continue; }
        if (!m || typeof m.message !== 'string' || !m.time) continue;
        lastAny = m;
        if (/^ok:/.test(m.message) && (!lastOk || m.time > lastOk.time)) lastOk = m;
      }
      const st = { checkedAt: Date.now() };
      if (lastOk) {
        st.lastGoodAt = new Date(lastOk.time * 1000).toISOString();
        const mm = /^ok:\s*(\d+)\s*watkow/.exec(lastOk.message);
        st.threads = mm ? Number(mm[1]) : 0;
      }
      if (lastAny && /^PROBLEM:/.test(lastAny.message) && (!lastOk || lastAny.time > lastOk.time)) {
        st.broken = true;
        st.brokenReason = String(lastAny.message).replace(/^PROBLEM:\s*/, '').split(' — ')[0].slice(0, 60);
      }
      state.jarvisHealth = st;
    })
    .catch(() => { state.jarvisHealth = { error: true, checkedAt: Date.now() }; })
    .then(() => {
      if (route.view !== 'jarvis') return;
      const box = $('#jb-health');
      if (box) box.innerHTML = jarvisHealthHtml();
    });
}

function renderJarvis() {
  const j = state.jarvis || {};
  let pair;
  if (!j.pushOn) {
    pair =
      '<div class="card jb-card jb-anim"><h3>🔔 Pings na telefon</h3>' +
      '<p class="hint">Robot działa 24/7 na Twoim VPS i co ~15 min sprawdza Twoją skrzynkę Behance. Gdy klient napisze — dostajesz ping: <b>„Imię +2 wiad.”</b> Treść wiadomości nigdy nie opuszcza telefonu — w pingach jest tylko imię i licznik.</p>' +
      (!jarvisIsStandalone() ? '<div class="banner warn">Na iPhonie push działa tylko z apką na ekranie home: <b>Udostępnij → Dodaj do ekranu Home</b>, potem otwórz apkę stamtąd. Wymagany iOS 16.4+.</div>' : '') +
      '<button class="btn btn-primary" data-act="jarvis-enable">Włącz pings i sparuj</button>' +
      '<p class="hint" style="margin-bottom:0">Po włączeniu kod skopiuje się sam — wklej go na czacie, a robot dokończy konfigurację.</p></div>';
  } else {
    pair =
      '<div class="card jb-card jb-anim"><h3>✅ Sparowane</h3>' +
      '<p class="hint">Pings aktywne od ' + fmtTime(j.pairedAt || Date.now()) + '. Jeśli pingi przestają przychodzić — skopiuj kod i wklej na czacie, robot odnowi subskrypcję.</p>' +
      '<button class="btn" data-act="jarvis-copy">📋 Kopiuj kod ponownie</button></div>';
  }
  return (
    '<div id="jb-boot" class="jb-boot" hidden>' +
      '<div class="jb-reactor"><div class="jb-ring"></div><div class="jb-ring2"></div><div class="jb-core"></div></div>' +
      '<div class="jb-lines"></div>' +
    '</div>' +
    '<div class="section-title jb-sec jb-anim">Status robota</div>' +
    '<div id="jb-health" class="jb-anim">' + jarvisHealthHtml() + '</div>' +
    '<div class="section-title jb-sec jb-anim">Połączenie z telefonem</div>' +
    pair +
    '<div class="section-title jb-sec jb-anim">Zasady J.A.R.V.I.S.</div>' +
    '<div class="card jb-card jb-anim"><p class="hint" style="margin:0">🤖 Robot tylko <b>pinguje</b>. Nigdy nie wysyła odpowiedzi — każdy draft zatwierdzasz sam na Drafty.<br>🔒 Nie zna treści wiadomości — widzi tylko liczniki i id wątków.<br>🛠 Jak coś się zepsuje (np. wygasła sesja) — zamiast milczeć, wysyła Ci instrukcję naprawy.</p></div>' +
    '<div class="jb-anim" style="text-align:center;margin:18px 0 6px"><button class="btn" data-act="jarvis-replay">🎬 Odtwórz sekwencję startową</button></div>'
  );
}

let jbBootTimers = [];
function jbClearTimers() { jbBootTimers.forEach(clearTimeout); jbBootTimers = []; }

function runJarvisBoot() {
  jbClearTimers();
  const overlay = $('#jb-boot');
  const linesEl = overlay ? $('.jb-lines', overlay) : null;
  const view = $('#view');
  if (!overlay || !linesEl || !view) return;
  const full = !sessionStorage.getItem('jbBooted');
  const j = state.jarvis || {};
  const lines = [
    'SIEĆ: ONLINE',
    'PATROL: AKTYWNY · co 15 min',
    'POWIADOMIENIA: ' + (j.pushOn ? 'SPAROWANE ✓' : 'OCZEKIWANIE NA PARĘ'),
    'TREŚCI KLIENTÓW: ZASZYFROWANE W TELEFONIE',
    'J.A.R.V.I.S. ONLINE',
  ];
  const step = full ? 430 : 190;
  overlay.hidden = false;
  overlay.classList.remove('jb-done');
  linesEl.innerHTML = '';
  lines.forEach((ln, ix) => {
    jbBootTimers.push(setTimeout(() => {
      const d = document.createElement('div');
      d.className = 'jb-line' + (ix === lines.length - 1 ? ' jb-final' : '');
      d.textContent = '▸ ' + ln;
      linesEl.appendChild(d);
      if (ix === lines.length - 1) {
        jbBootTimers.push(setTimeout(() => {
          overlay.classList.add('jb-done');
          sessionStorage.setItem('jbBooted', '1');
          jbBootTimers.push(setTimeout(() => {
            overlay.hidden = true;
            view.classList.add('jb-show');
          }, full ? 600 : 240));
        }, full ? 750 : 280));
      }
    }, ix * step));
  });
}

async function jarvisEnable() {
  const j = (state.jarvis = state.jarvis || {});
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    toast('Ta przeglądarka nie obsługuje powiadomień push');
    return;
  }
  let perm = Notification.permission;
  if (perm !== 'granted') {
    try { perm = await Notification.requestPermission(); } catch (e) { perm = 'denied'; }
  }
  if (perm !== 'granted') {
    toast('Powiadomienia zablokowane — włącz je w ustawieniach IPA');
    render();
    return;
  }
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToU8Array(VAPID_PUBLIC_KEY),
    });
    j.sub = JSON.stringify(sub.toJSON());
    j.pushOn = true;
    j.pairedAt = Date.now();
    save();
    const okc = await copyText(j.sub);
    toast(okc ? '✅ Kod skopiowany! Wklej go teraz na czacie.' : 'Zapisano — skopiuj kod przyciskiem i wklej na czacie');
    render();
  } catch (e) {
    const msg = String((e && e.message) || e);
    if (/ios|unsupported|registration/i.test(msg)) toast('Push wymaga iOS 16.4+ i apki dodanej na ekran home');
    else toast('Nie udało się włączyć push: ' + msg.slice(0, 80));
  }
}

/* ---------- delegacja zdarzeń ---------- */

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const id = el.dataset.id;
  const draft = state.drafts.find((d) => d.id === id);

  if (act === 'go') { route = { view: el.dataset.view }; render(); }
  else if (act === 'jarvis-enable') { jarvisEnable(); }
  else if (act === 'jarvis-copy') {
    const jj = state.jarvis || {};
    if (jj.sub) copyText(jj.sub).then((ok) => toast(ok ? 'Kod skopiowany — wklej na czacie' : 'Nie udało się skopiować — spróbuj jeszcze raz'));
  }
  else if (act === 'jarvis-replay') { sessionStorage.removeItem('jbBooted'); runJarvisBoot(); }
  else if (act === 'jarvis-recheck') { toast('Sprawdzam status…'); refreshJarvisHealth(); }
  else if (act === 'open-client') { route = { view: 'client', id }; render(); }
  else if (act === 'set-status') { const c = client(id); if (c) { c.status = el.dataset.status; save(); render(); } }
  else if (act === 'gen-draft') { const c = client(id); if (c) generateDraft(c); }
  else if (act === 'delete-client') {
    const c = client(id);
    if (c && confirm('Usunąć „' + c.name + '” razem z wiadomościami i draftami?')) {
      state.clients = state.clients.filter((x) => x.id !== id);
      state.drafts = state.drafts.filter((d) => d.clientId !== id);
      route = { view: 'list' };
      save();
      render();
    }
  }
  else if (act === 'preview-draft') { if (draft) previewDraftModal(draft); }
  else if (act === 'approve') {
    if (draft) {
      const area = $('#preview-area');
      if (area && area.value.trim()) { draft.text = area.value.trim(); save(); }
      approveDraft(draft);
    }
  }
  else if (act === 'reject') { if (draft) rejectDraft(draft); }
  else if (act === 'add-client') { addClientModal(); }
  else if (act === 'close-modal') { closeModal(); }
  else if (act === 'notify') {
    const p = await Notification.requestPermission();
    toast(p === 'granted' ? 'Powiadomienia włączone' : 'Przeglądarka odmówiła uprawnień');
    render();
  }
  else if (act === 'test-ai') { testAI(el); }
  else if (act === 'sync-save') { const inp = $('#sync-token'); await saveSyncToken(inp ? inp.value : ''); }
  else if (act === 'sync-disable') { disableSync(); }
  else if (act === 'export') {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'klient-hub-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
  }
  else if (act === 'import') { $('#import-file').click(); }
  else if (act === 'import-behance') {
    try {
      const res = await fetch('import-behance-20.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = JSON.parse(await res.text());
      if (!Array.isArray(data.clients) || !data.clients.length) throw new Error('niepoprawny plik');
      const prev = state;
      state = data;
      save();
      route = { view: 'list' };
      render();
      reportImport(data, prev);
    } catch (err) {
      toast('Import nieudany: ' + err.message);
    }
  }
  else if (act === 'wipe') {
    if (confirm('Wyczyścić WSZYSTKIE dane? Tej operacji nie cofniesz.')) {
      state = { settings: state.settings, drafts: [], clients: [] };
      save();
      route = { view: 'list' };
      render();
      toast('Dane wyczyszczone');
    }
  }
});

/* porównanie importu ze stanem obecnym — co się zmieniło (nowe wiadomości od klientów) */
function diffImport(next, prevState) {
  const cur = prevState && prevState.clients ? prevState : null;
  const seen = {};
  if (cur) cur.clients.forEach((c) => (c.messages || []).forEach((m) => { seen[c.id + '|' + m.ts + '|' + m.text] = 1; }));
  let newMsgs = 0, newClients = 0;
  const who = {};
  (next.clients || []).forEach((c) => {
    const known = cur && cur.clients.some((x) => x.id === c.id);
    if (!known) newClients++;
    (c.messages || []).forEach((m) => {
      if (!seen[c.id + '|' + m.ts + '|' + m.text]) { newMsgs++; who[c.name] = (who[c.name] || 0) + 1; }
    });
  });
  const names = Object.keys(who).slice(0, 3).map((n) => n + (who[n] > 1 ? ' +' + (who[n] - 1) : '')).join(', ');
  return { newMsgs, newClients, names };
}

function reportImport(data, prevState) {
  const d = diffImport(data, prevState);
  let msg = 'Zaimportowano ' + data.clients.length + ' klientów z Behance';
  if (d.newMsgs || d.newClients) {
    msg += ' — NOWE: ' + d.newMsgs + ' wiadomości' + (d.names ? ' (' + d.names + ')' : '') + (d.newClients ? ', ' + d.newClients + ' nowych klientów' : '');
    sysNotify('Behance: nowe wiadomości', msg);
  } else {
    msg += ' — bez zmian od ostatniego importu';
  }
  toast(msg, 6000);
}

$('#import-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.clients)) throw new Error('niepoprawny plik');
    state = data;
    save();
    route = { view: 'list' };
    render();
    toast('Zaimportowano', 6000);
  } catch (err) {
    toast('Import nieudany: ' + err.message);
  } finally {
    e.target.value = '';
  }
});

/* ============================================================
   GŁOS → ROZKAZ (v15): mowa → serwer → zadanie → draft w DB
   ============================================================ */

let voiceJobTimer = null;

function voiceApiUrl() {
  return API_URL + 'voice/';
}

async function submitVoiceCommand(text) {
  text = String(text || '').trim();
  if (!text) { toast('Powiedz coś, na przykład: „odpisz Adamowi”'); return; }
  if (!syncToken) { toast('Najpierw wklej token synchronizacji (Ustawienia → Synchronizacja).'); return; }
  toast('Wysłuchano: „' + text.slice(0, 60) + '”', 2500);
  let res;
  try {
    res = await fetch(voiceApiUrl() + 'command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + syncToken },
      body: JSON.stringify({ text })
    });
  } catch (err) {
    toast('Nie mogę połączyć z robotem. Sprawdź internet.', 6000);
    return;
  }
  if (res.status === 401) { toast('Robot nie zna twojego tokenu. Ustawienia → Synchronizacja.', 6000); return; }
  if (res.status === 429) { toast('Spokojnie, za dużo komend naraz. Spróbuj za chwilę.', 6000); return; }
  if (!res.ok) { toast('Robot odpowiedział błędem (' + res.status + ').', 6000); return; }
  const out = await res.json().catch(() => null);
  if (!out || !out.jobId) { toast('Robot nie potwierdził komendy.', 6000); return; }
  voicePoll(out.jobId);
}

function voicePoll(jobId, delayMs) {
  if (voiceJobTimer) clearTimeout(voiceJobTimer);
  voiceJobTimer = setTimeout(async () => {
    voiceJobTimer = null;
    let out;
    try {
      const res = await fetch(voiceApiUrl() + 'job?id=' + encodeURIComponent(jobId));
      if (res.status === 401) { toast('Robot nie zna twojego tokenu.', 6000); return; }
      out = await res.json();
    } catch (err) {
      toast('Utraciłem kontakt z robotem, sprawdzę później.', 6000);
      return; /* jeśli serwer odrzuci polling, spróbujemy przy najbliższym otworzeniu apki */
    }
    if (!out || out.status === 'queued' || out.status === 'running') { voicePoll(jobId, 2500); return; }
    if (out.status === 'done') {
      toast(voiceResultMessage(out), 8000);
      pullServerState();
    } else {
      toast('Robot: ' + (out.error || 'coś poszło nie tak'), 9000);
    }
  }, delayMs || 1500);
}

/* komunikat "done" = result zadania (serwer nie wysyła treści draftu — ta przychodzi synciem) */
function voiceResultMessage(out) {
  const r = (out && out.result) || {};
  if (r.message) return r.message; /* np. slot faktury */
  if (out.cmd === 'reply' && r.clientName) {
    return 'Draft dla ' + String(r.clientName).split(' ')[0] + ' gotowy — zatwierdź w Draftach.' + (r.aiFallback ? ' (AI nie odpowiedziało — użyłem szablonu)' : '');
  }
  if (out.cmd === 'status') {
    const top = Array.isArray(r.top) && r.top.length ? ' Najświeższe: ' + r.top.slice(0, 3).map((x) => x.name + ' (' + x.unread + ')').join(', ') : '';
    return 'Wątki: ' + (r.threads || 0) + ', nieprzeczytane: ' + (r.unreadTotal || 0) + '.' + top;
  }
  if (out.cmd === 'news' && Array.isArray(r.headlines)) {
    if (!r.headlines.length) return 'Brak nagłówków — spróbuj za chwilę.';
    return 'Świat:\n' + r.headlines.slice(0, 5).map((h, i) => (i + 1) + '. ' + h).join('\n');
  }
  if (out.cmd === 'help' && Array.isArray(r.commands)) return r.commands.join(' • ');
  return 'Gotowe.';
}

async function pullServerState() {
  /* po zadaniu głosowym: pobierz aktualny stan z serwera (drafty mogą już leżeć) */
  try {
    const res = await apiFetch('state');
    if (res.ok) {
      const out = await res.json();
      if (out && out.data) { adoptServer(out); render(); }
    }
  } catch (err) { /* offline — ekran zostaje bez zmian; kolejne save() i tak odświeży stan */ }
}

/* --- mikrofon: webkitSpeechRecognition, jak nie ma — prompt tekstowy --- */

function startVoiceInput() {
  const SR = window.webkitSpeechRecognition || window.SpeechRecognition;
  if (!SR) { voicePromptFallback(); return; }
  try {
    const rec = new SR();
    rec.lang = 'pl-PL';
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.continuous = false;
    let finalText = '';
    const btn = $('#voiceBtn');
    rec.onstart = () => { if (btn) btn.classList.add('listening'); };
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t;
        else interim += t;
      }
      const el = $('#voiceHint');
      if (el) { el.textContent = (finalText + interim).trim(); el.classList.remove('hidden'); }
    };
    rec.onerror = () => { if (btn) btn.classList.remove('listening'); voicePromptFallback(); };
    rec.onend = () => {
      if (btn) btn.classList.remove('listening');
      const el = $('#voiceHint');
      if (el) { el.textContent = ''; el.classList.add('hidden'); }
      const text = finalText.trim();
      if (text) submitVoiceCommand(text);
      else toast('Nic nie usłyszałem. Spróbuj jeszcze raz.', 4000);
    };
    rec.start();
  } catch (err) {
    voicePromptFallback();
  }
}

function voicePromptFallback() {
  const text = window.prompt('Co mam zrobić? (np. „odpisz Adamowi”, „co tam”, „co się dzieje na świecie”, „wystaw fv”)');
  if (text && text.trim()) submitVoiceCommand(text);
}

/* wiring przycisku + hook testowy */
(function voiceWiring() {
  const btn = $('#voiceBtn');
  if (btn) btn.addEventListener('click', (e) => { e.preventDefault(); startVoiceInput(); });
})();

window.__hubTest = {
  get state() { return state; },
  set state(s) { state = s; },
  get syncToken() { return syncToken; },
  set syncToken(t) { syncToken = t; renderSettings && renderSettings(); },
  get syncStatus() { return syncStatus; },
  save,
  render,
  pushToServer,
  resolveConflict,
  adoptServer,
  submitVoiceCommand,
  $,
  toast
};

$('#search').addEventListener('input', (e) => {
  searchTerm = e.target.value;
  if (route.view !== 'list') route = { view: 'list' };
  render();
});

document.addEventListener('submit', (e) => {
  if (e.target.id === 'f-client') return; // obsłużony w modalu
});

/* FAB tylko na liście — doklejany przy renderze listy */
const origRender = render;
render = function () {
  origRender();
  let fab = $('#fab');
  if (route.view === 'list') {
    if (!fab) {
      fab = document.createElement('button');
      fab.id = 'fab';
      fab.className = 'fab';
      fab.textContent = '+';
      fab.dataset.act = 'add-client';
      document.body.appendChild(fab);
    }
    fab.hidden = false;
  } else if (fab) {
    fab.hidden = true;
  }
};

render();
digestPing(); /* raz dziennie ping o tym, kto czeka / milczy — gdy uprawnienia są włączone */
bootSync(); /* centralna baza: migracja jednorazowa / przejęcie nowszego stanu / tryb offline */

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}