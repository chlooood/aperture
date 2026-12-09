// Aperture landing page. The hero instrument and the change widget use the signed demo evidence
// written by `npm run assure:demo` (scripted bots, mock judge, one-off key).
import './motion.js';
import demo from './demo-data/assurance-demo.js';

// Set this before publishing so the pilot buttons can reach the team.
const CONTACT_EMAIL = '';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const label = (c) => c.replaceAll('_', ' ');
/* ---------- Hero: what a change does to your evidence ---------- */
function renderReadout(which) {
  const impact = demo.impact[which];
  const changed = new Set(impact.system_diff.changed);
  $('#ro-components').innerHTML = Object.keys(demo.systems.v1.component_digests).map((c) =>
    `<li class="${changed.has(c) ? 'changed' : ''}"><span>${esc(label(c))}</span><span class="state">${changed.has(c) ? 'changed' : 'same'}</span></li>`).join('');
  $('#ro-grid').innerHTML = impact.scenarios.map((s) => {
    const stale = s.status !== 'applicable';
    const why = stale ? s.reasons.join('; ') : 'still applies';
    return `<div class="cell ${stale ? 'stale' : ''}" title="${esc(why)}"><b>${stale ? 'Rerun' : 'Holds'}</b>${esc(s.scenario_id)}</div>`;
  }).join('');
  const n = impact.scenarios.length;
  $('#ro-summary').textContent = impact.summary.applicable === n ? 'Every result still holds.'
    : impact.summary.applicable === 0 ? `All ${n} results expire. Everything reruns.`
      : `${impact.summary.applicable} of ${n} results still hold. ${impact.summary.rerun.length} scenarios rerun.`;
}
for (const b of document.querySelectorAll('.seg button')) {
  b.addEventListener('click', () => {
    for (const o of document.querySelectorAll('.seg button')) o.setAttribute('aria-checked', String(o === b));
    renderReadout(b.dataset.change);
  });
}
renderReadout('knowledge_base_refresh');

/* ---------- Contact ---------- */
$('#contact').innerHTML = CONTACT_EMAIL
  ? `<a class="button primary" href="mailto:${esc(CONTACT_EMAIL)}?subject=Aperture%20pilot">Email the team</a>`
  : 'Contact details will be added before this page is published.';
