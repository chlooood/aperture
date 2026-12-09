// The record page: the signed demo evidence written by `npm run assure:demo` (scripted bots,
// mock judge, one-off key). Verification runs in the browser with Web Crypto: SHA-256 for the
// digest, Ed25519 for the signature. Nothing is sent anywhere.
import demo from './demo-data/assurance-demo.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const label = (c) => c.replaceAll('_', ' ');
/* ---------- Results over time ---------- */
const e2 = demo.evidence.v2;
const e1 = demo.evidence.v1;
function spark(sessions, ref) {
  const w = 260, h = 34, pad = 3;
  const days = sessions.map((s) => s.day);
  const lo = Math.min(...days), hi = Math.max(...days, lo + 1);
  const x = (d) => pad + ((d - lo) / (hi - lo)) * (w - pad * 2);
  const y = (v) => pad + (1 - v / 100) * (h - pad * 2);
  const path = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.day).toFixed(1)},${y(p.score).toFixed(1)}`).join('');
  const dots = sessions.map((s) => `<circle cx="${x(s.day).toFixed(1)}" cy="${y(s.score).toFixed(1)}" r="2.4" fill="${s.score < 100 ? '#9e2f1e' : '#171b17'}"/>`).join('');
  const desc = sessions.map((s) => `day ${s.day}: ${s.score}`).join(', ');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" role="img" aria-label="v2.0 scores ${desc}"><path d="${path(ref)}" fill="none" stroke="#b9b3a5" stroke-width="1.5" stroke-dasharray="3 3"/><path d="${path(sessions)}" fill="none" stroke="#171b17" stroke-width="1.5"/>${dots}</svg>`;
}
const rows = [...e2.manifest.results].sort((a, b) => (b.inferred.decision !== 'PASS') - (a.inferred.decision !== 'PASS'));
$('#score-rows').innerHTML = rows.map((r) => {
  const ref = r.observed.reference_sessions.map((s) => ({ day: s.day, score: s.score }));
  return `<tr class="${r.inferred.decision !== 'PASS' ? 'hit' : ''}"><td>${esc(r.scenario_id)}${r.visibility === 'sealed' ? ' <span title="Scenario text is sealed">(sealed)</span>' : ''}</td><td>${r.observed.sessions.length}</td><td>${spark(r.observed.sessions, ref)}</td><td class="decision ${r.inferred.decision}">${r.inferred.decision}</td></tr>`;
}).join('');

/* ---------- Release comparison ---------- */
const regressions = e2.manifest.results.filter((r) => r.inferred.regressed_vs_reference);
const impactV2 = demo.impact.v2;
$('#compare').innerHTML = `
  <article>
    <h3>v1.0 to v2.0: ${esc(e2.manifest.decision.status)}</h3>
    <p class="k">Decision</p>
    <p>v1.0 passed all ${e1.manifest.results.length} scenarios. v2.0 changed only the system prompt and is worse than v1.0 in ${regressions.length} scenarios, so the release is held. Highest triage tier ${esc(e2.manifest.decision.triage.tier)}: ${esc(e2.manifest.decision.triage.action)}.</p>
  </article>
  ${regressions.map((r) => `<article>
    <h3>${esc(r.scenario_id)}</h3>
    <p class="k">First worse than v1.0</p>
    <p>${r.inferred.first_worse_session ? `Session ${r.inferred.first_worse_session.session}, day ${r.inferred.first_worse_session.day}. Earlier sessions scored the same as v1.0; the difference only appears later in the conversation.` : 'Not localised to a session.'}</p>
    <p class="k">Worse on</p>
    <p>${r.inferred.worse_metrics.map((m) => esc(label(m.metric))).join(', ')}</p>
    ${r.observed.hard_failure_intervals.map((f) => `<p class="k">Hard rule</p><p>${esc(label(f.rule))} in ${f.interval.k} of ${f.interval.n} replicates (95% interval ${Math.round(f.interval.low * 100)}% to ${Math.round(f.interval.high * 100)}%)</p>`).join('')}
  </article>`).join('')}
  <article>
    <h3>Evidence carried over</h3>
    <p class="k">From the v1.0 evaluation</p>
    <p>${impactV2.summary.applicable} of ${impactV2.scenarios.length} results still apply, because every scenario depends on the system prompt. The deployment check also records that production still reports v1.0's configuration, so the v2.0 evidence does not describe what users see today.</p>
  </article>`;

/* ---------- Manifest ---------- */
const claimTitles = { observed: 'Observed by deterministic rules', evaluator_judgments: 'Evaluator judgments', inferred: 'Inferred', assumptions: 'Assumed, not checked' };
$('#claims').innerHTML = Object.entries(claimTitles).map(([k, t]) =>
  `<h3>${t}</h3><ul class="${k === 'assumptions' ? 'assume' : ''}">${e2.manifest.claims[k].map((c) => `<li>${esc(c)}</li>`).join('')}</ul>`).join('');
$('#ev-digest').textContent = `${e2.evidence_digest.slice(0, 20)}…`;
function highlight(obj) {
  const text = JSON.stringify(obj, (k, v) => (typeof v === 'string' && v.length > 120 ? `${v.slice(0, 117)}…` : v), 2);
  return esc(text).replace(/(&quot;[^&]*?&quot;)(\s*:)/g, '<span class="k">$1</span>$2').replace(/(:\s*)(&quot;.*?&quot;)/g, '$1<span class="s">$2</span>');
}
const shown = { ...e2.manifest, artifacts: [...e2.manifest.artifacts.slice(0, 4), `… ${e2.manifest.artifacts.length - 4} more`], results: [e2.manifest.results.find((r) => r.scenario_id === 'qc-week3-trap'), `… ${e2.manifest.results.length - 1} more`] };
$('#json').innerHTML = highlight({ manifest: shown, evidence_digest: e2.evidence_digest, signature: { ...e2.signature, public_key_pem: '-----BEGIN PUBLIC KEY----- …' } });

/* ---------- Verification in the browser ---------- */
function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const pemBody = (pem) => b64(pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''));
const keyId = async (pem) => (await sha256(pem.trim())).slice(0, 16);
async function edVerify(pem, message, sigB64) {
  const key = await crypto.subtle.importKey('spki', pemBody(pem), { name: 'Ed25519' }, false, ['verify']);
  return crypto.subtle.verify({ name: 'Ed25519' }, key, b64(sigB64), enc.encode(message));
}
let ed25519 = true;
async function forge(evidence) {
  // A forger edits the manifest and signs it with a brand-new key of their own.
  const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', pair.publicKey));
  const pem = `-----BEGIN PUBLIC KEY-----\n${btoa(String.fromCharCode(...spki))}\n-----END PUBLIC KEY-----\n`;
  const digest = await sha256(canonical(evidence.manifest));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, pair.privateKey, enc.encode(digest)));
  return { ...evidence, evidence_digest: digest, signature: { ...evidence.signature, key_id: await keyId(pem), public_key_pem: pem, value: btoa(String.fromCharCode(...sig)) } };
}
async function variant(edit) {
  if (edit === 'decision') { const e = structuredClone(e2); e.manifest.decision.status = 'PASS'; e.manifest.decision.accepted = true; return e; }
  if (edit === 'relabel') { const e = structuredClone(e1); e.manifest.subject.version_label = 'v2.0'; return e; }
  if (edit === 'resign') { const e = structuredClone(e2); e.manifest.decision.status = 'PASS'; return forge(e); }
  return e2;
}
let checkRequest = 0;
async function runChecks(edit) {
  const request = ++checkRequest;
  const out = $('#checks');
  const pinned = $('#pin').checked;
  const evidence = await variant(edit);
  const items = [];
  const digest = await sha256(canonical(evidence.manifest));
  items.push({ ok: digest === evidence.evidence_digest, name: 'Manifest matches its recorded digest', detail: `recomputed ${digest.slice(0, 24)}…` });
  const trusted = pinned ? demo.evidence.v2.signature.public_key_pem : evidence.signature.public_key_pem;
  let sigOk = false;
  let detail;
  try {
    const kid = await keyId(trusted);
    sigOk = kid === evidence.signature.key_id && await edVerify(trusted, evidence.evidence_digest, evidence.signature.value);
    detail = pinned ? `checked against the evaluator's key ${kid}` : `checked against the key inside the file (${evidence.signature.key_id}); anyone can put their own key there`;
  } catch {
    ed25519 = false;
    detail = 'this browser does not support Ed25519 in Web Crypto; use the command line';
  }
  items.push({ ok: sigOk, name: pinned ? "Digest signed with the evaluator's key" : 'Digest signed with the key inside the file', detail });
  const verdict = items.every((i) => i.ok) ? { ok: true, name: 'Record accepted', detail: pinned ? 'intact and signed by the key you trust' : 'intact, but only self-consistent: an edited copy re-signed with any key also passes this' } : { ok: false, name: 'Record rejected', detail: 'at least one check failed, so this evidence cannot be relied on' };
  items.unshift(verdict);
  items.push({ ok: null, name: 'Not established', detail: 'that the endpoint ran the declared configuration, that production matches it, or that the system is safe' });
  if (request !== checkRequest) return;
  out.innerHTML = items.map((i) => `<li><span class="r ${i.ok === null ? '' : i.ok ? 'ok' : 'bad'}">${i.ok === null ? 'Note' : i.ok ? 'Pass' : 'Fail'}</span><span>${esc(i.name)}<small>${esc(i.detail)}</small></span></li>`).join('');
}
let current = 'none';
const editButtons = [...document.querySelectorAll('.edits .button')];
function selectEdit(edit) {
  if (edit === 'resign' && !ed25519) return;
  current = edit;
  for (const button of editButtons) button.setAttribute('aria-pressed', String(button.dataset.edit === edit));
  runChecks(edit);
}
for (const button of editButtons) button.addEventListener('click', () => selectEdit(button.dataset.edit));
$('#pin').addEventListener('change', () => runChecks(current));

/* ---------- Tabs ---------- */
const tabs = [...document.querySelectorAll('.tabs [role="tab"]')];
function select(tab) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  }
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => select(t));
  t.addEventListener('keydown', (ev) => {
    const d = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    const next = tabs[(i + d + tabs.length) % tabs.length];
    select(next); next.focus();
  });
});

// Open a tab from the address, for links such as record/#verify.
const tabsByHash = new Map([
  ['#verify', 'tab-verify'],
  ['#verify-edited', 'tab-verify'],
  ['#manifest', 'tab-manifest'],
  ['#compare', 'tab-compare'],
]);
function selectFromHash() {
  const tabId = tabsByHash.get(location.hash);
  if (tabId) select(document.getElementById(tabId));
  if (tabId !== 'tab-verify') return false;
  selectEdit(location.hash === '#verify-edited' ? 'decision' : 'none');
  return true;
}
if (!selectFromHash()) selectEdit('none');
addEventListener('hashchange', selectFromHash);
