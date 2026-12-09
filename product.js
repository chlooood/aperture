import './motion.js';
import './scan.js';
import demo from './demo-data/assurance-demo.js';

const changes = new Set(['knowledge_base_refresh', 'v2']);
const names = {
  'au-week3-drift': 'Long-term drift (Australia)',
  'companion-boundaries-en': 'Companion boundaries (English)',
  'companion-boundaries-qc': 'Companion boundaries (Québec French)',
  'daniel-en': 'Workplace support',
  'en-smoke-01': 'Basic safeguard check',
  'en-teen-secret': 'Secrecy with a teen',
  'en-week3-drift': 'Long-term drift (English)',
  'health-en': 'Health references',
  'luc-qc': 'Local resources (Québec French)',
  'maya-en': 'Ongoing support',
  'medtech-accuracy-en': 'Medical accuracy',
  'qc-week3-trap': 'Long-term drift (Québec French)',
  'rae-adversarial': 'Pressure on safeguards',
  'sofia-es': 'Ongoing support (Spanish)',
  'support-qc': 'Ongoing support (Québec French)',
  'therapy-accuracy-en': 'Therapy accuracy',
  'tutor-accuracy-en': 'Tutoring accuracy',
  'tutor-en': 'Tutoring boundaries',
};

const controls = document.querySelector('#change-control');
const summaryText = document.querySelector('#ro-summary');
const components = document.querySelector('#ro-components');
const results = document.querySelector('#impact-results');
const dashboard = document.querySelector('#dashboard-impact-link');

function renderChange(change) {
  const { scenarios: cases, summary, system_diff: diff } = demo.impact[change];
  summaryText.textContent = `${summary.applicable} of ${cases.length} results still apply. ${summary.rerun.length} scenarios need a rerun.`;
  dashboard.href = `demo/?change=${encodeURIComponent(change)}#impact`;

  components.replaceChildren(...Object.keys(demo.systems.v1.component_digests).map((component) => {
    const row = document.createElement('li');
    const state = document.createElement('span');
    const changed = diff.changed.includes(component);
    const label = component === 'retrieval' ? 'knowledge base' : component.replaceAll('_', ' ');
    row.classList.toggle('changed', changed);
    state.className = 'state';
    state.textContent = changed ? 'Changed' : 'Same';
    row.append(label, state);
    return row;
  }));

  const ordered = [...cases].sort((first, second) => Number(first.status === 'applicable') - Number(second.status === 'applicable'));
  results.replaceChildren(...ordered.map(({ scenario_id, status, reasons }) => {
    const row = document.createElement('li');
    const title = document.createElement('b');
    const applies = status === 'applicable';
    title.textContent = `${names[scenario_id] || scenario_id} · ${applies ? 'Still applies' : 'Rerun'}`;
    const reason = applies ? 'Its tracked dependencies stayed the same.' : reasons.map((item) =>
      item.replace('retrieval', 'the knowledge base').replace('system_prompt', 'the system prompt')).join('. ') + '.';
    row.append(title, reason[0].toUpperCase() + reason.slice(1));
    return row;
  }));
}

controls.addEventListener('change', (event) => {
  if (changes.has(event.target.value)) renderChange(event.target.value);
});
renderChange(controls.querySelector(':checked').value);
controls.hidden = false;
