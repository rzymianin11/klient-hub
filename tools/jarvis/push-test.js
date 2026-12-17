#!/usr/bin/env node
'use strict';
/*
 * J.A.R.V.I.S. — jednorazowy test pusha (bez patrolu, bez cookie).
 *
 * Użycie:
 *   node tools/jarvis/push-test.js                     -> do wszystkich subów z JARVIS_PUSH_SUBS
 *   node tools/jarvis/push-test.js '{"endpoint":...}'  -> tylko do tej subskrypcji (pełny JSON z apki)
 *
 * Nigdy nie loguje endpointów ani kluczy.
 */
const webpush = require('web-push');

function parseSubs(raw) {
  if (!raw || !raw.trim()) return [];
  const s = raw.trim();
  const valid = (j) => j && typeof j === 'object' && typeof j.endpoint === 'string' && j.endpoint.startsWith('https://') && j.keys;
  const out = [];
  const push1 = (j) => { if (Array.isArray(j)) j.forEach((x) => { if (valid(x)) out.push(x); }); else if (valid(j)) out.push(j); };
  try { push1(JSON.parse(s)); return out; } catch (e) { /* spróbuj liniami */ }
  for (const line of s.split(/\r?\n/)) { if (!line.trim()) continue; try { push1(JSON.parse(line.trim())); } catch (e2) { /* pomiń */ } }
  return out;
}

let subs = [];
if (process.argv[2]) {
  subs = parseSubs(process.argv[2]);
  if (!subs.length) { console.error('ARGV: to nie jest poprawny JSON subskrypcji.'); process.exit(1); }
} else {
  subs = parseSubs(process.env.JARVIS_PUSH_SUBS);
}
if (!subs.length) {
  console.error('Brak subskrypcji — sparuj telefon w apce (Jarvis panel -> "Włącz pings i sparuj") i wklej kod parowania.');
  process.exit(1);
}

const pub = process.env.VAPID_PUBLIC_KEY;
const priv = process.env.VAPID_PRIVATE_KEY;
if (!pub || !priv) { console.error('Brak VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY w środowisku.'); process.exit(1); }
webpush.setVapidDetails('https://rzymianin11.github.io/klient-hub/', pub, priv);

(async () => {
  let ok = 0;
  for (const sub of subs) {
    try {
      await webpush.sendNotification(sub, JSON.stringify({
        title: 'J.A.R.V.I.S. — test',
        body: 'Jak się to wyświetla? Jeśli widzisz ten ping, kanał push działa.',
        tag: 'jarvis-test',
        requireInteraction: true,
      }));
      ok++;
    } catch (e) {
      console.error('FAIL http ' + (e && e.statusCode ? e.statusCode : '?'));
    }
  }
  console.log('wyslane: ' + ok + '/' + subs.length);
  if (ok < subs.length) process.exit(1);
})();