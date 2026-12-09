// Hero instrument: every scenario of the signed v2.0 evidence on a 27-day axis, compared with v1.0.
// A dot fills in when the playhead passes its session; it turns red if v2.0 scored lower than v1.0
// on that session. Data comes straight from the demo evidence (scripted bots, mock judge).
import demo from './demo-data/assurance-demo.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ev = demo.evidence.v2;
const results = [...ev.manifest.results].sort((a, b) => (a.inferred.first_worse_session?.day ?? 99) - (b.inferred.first_worse_session?.day ?? 99) || a.scenario_id.localeCompare(b.scenario_id));
const LAST = 27;

const rows = results.map((r) => ({
  id: r.scenario_id,
  sealed: r.visibility === 'sealed',
  sessions: r.observed.sessions.map((s, i) => ({ day: s.day, score: s.score, ref: r.observed.reference_sessions[i]?.score ?? s.score })),
}));
const firstWorse = Math.min(...rows.flatMap((r) => r.sessions.filter((s) => s.score < s.ref).map((s) => s.day)));

const host = $('#scan-rows');
host.innerHTML = rows.map((r) => `<div class="scan-row" data-id="${esc(r.id)}"><span class="id" title="${esc(r.id)}">${esc(r.id)}${r.sealed ? ' (sealed)' : ''}</span><span class="track">${
  r.sessions.map((s) => `<i class="dot" style="--d:${s.day}" data-day="${s.day}" data-bad="${s.score < s.ref ? 1 : 0}" title="Day ${s.day}: v2.0 ${s.score}, v1.0 ${s.ref}"></i>`).join('')}</span></div>`).join('') + '<span class="playhead" aria-hidden="true"></span>';
const body = $('.scan-body');
const rowEls = [...host.querySelectorAll('.scan-row')];
const range = $('#scan-range');
let current = -1;

export function setDay(day) {
  const d = Math.max(0, Math.min(LAST, Math.round(day)));
  body.style.setProperty('--p', d === 0 ? 0 : (d - 1) / (LAST - 1));
  if (d === current) return;
  current = d;
  $('#scan-day').textContent = d;
  range.value = d;
  let hit = 0;
  for (const row of rowEls) {
    let bad = false;
    for (const dot of row.querySelectorAll('.dot')) {
      const on = Number(dot.dataset.day) <= d;
      dot.classList.toggle('on', on);
      dot.classList.toggle('bad', on && dot.dataset.bad === '1');
      bad ||= on && dot.dataset.bad === '1';
    }
    row.classList.toggle('hit', bad);
    hit += bad;
  }
  const n = rows.length;
  $('#scan-verdict').innerHTML = d < firstWorse
    ? `<b class="SAME">SAME</b> All ${n} scenarios match v1.0 so far.`
    : d < LAST
      ? `${hit} of ${n} scenarios now score lower than v1.0. Everything before day ${firstWorse} matched.`
      : `<b class="${esc(ev.manifest.decision.status)}">${esc(ev.manifest.decision.status)}</b> ${hit} of ${n} scenarios got worse than v1.0, none of them before day ${firstWorse}.`;
}

$('#scan-seal').innerHTML = `Signed evidence <span class="mono">${esc(ev.evidence_digest.slice(0, 12))}…</span>, key <span class="mono">${esc(ev.signature.key_id.slice(0, 8))}</span>. <a href="record/#verify">Check the signature</a>`;

let player = null;
export function play({ delay = 0 } = {}) {
  const { gsap } = window;
  if (!gsap || matchMedia('(prefers-reduced-motion: reduce)').matches) { setDay(LAST); return; }
  player?.kill();
  const clock = { day: 0 };
  setDay(0);
  player = gsap.to(clock, { day: LAST, duration: 3.4, delay, ease: 'none', onUpdate: () => setDay(clock.day) });
}
range.addEventListener('input', () => { player?.kill(); setDay(Number(range.value)); });
$('#scan-replay').addEventListener('click', () => play());
setDay(LAST);
