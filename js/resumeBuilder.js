import { supabase } from './supabaseClient.js';
import { initShell, esc, unwrap, showError, busy } from './auth.js';
import { toast } from './animations.js';

const $ = (id) => document.getElementById(id);
const { user, profile } = await initShell('resume');
const params = new URLSearchParams(location.search);
let id = params.get('id');
let dirty = false;

const LISTS = {
  experience: ['Experience', { role: 'Role', company: 'Company', dates: 'Dates', details: 'Achievements' }],
  education: ['Education', { degree: 'Degree', school: 'School', dates: 'Dates' }],
  projects: ['Projects', { name: 'Name', link: 'Link', details: 'Details' }],
};
const FIELDS = ['title', 'name', 'headline', 'email', 'phone', 'location', 'links', 'summary'];
let state = {
  title: 'My resume', name: profile?.full_name ?? '', headline: profile?.target_role ?? '',
  email: profile?.email ?? user.email ?? '', phone: profile?.phone ?? '', location: '', links: '', summary: '',
  experience: [], education: [], projects: [], skills: [],
};

function renderForm() {
  FIELDS.forEach((f) => { $('form').elements[f].value = state[f] ?? ''; });
  $('lists').innerHTML = Object.entries(LISTS).map(([key, [label, fields]]) => `<h2>${label}</h2>${
    state[key].map((item, i) => `<div class="repeat-item">${Object.entries(fields).map(([f, name]) => {
      const attrs = `class="input" data-list="${key}" data-i="${i}" data-key="${f}"`;
      return `<label class="field">${name}${f === 'details' ? `<textarea ${attrs}>${esc(item[f])}</textarea>` : `<input ${attrs} value="${esc(item[f])}">`}</label>`;
    }).join('')}<button type="button" class="btn btn--ghost" data-remove="${key}" data-i="${i}">Remove</button></div>`).join('')
  }<button type="button" class="btn" data-add="${key}">Add ${label.toLowerCase()}</button>`).join('');
}

function renderPreview() {
  $('tags').innerHTML = state.skills.map((s, i) => `<button type="button" class="tag" data-skill="${i}" aria-label="Remove ${esc(s)}">${esc(s)} ✕</button>`).join('');
  const section = (title, body) => body ? `<h2>${title}</h2>${body}` : '';
  const entries = (key, head, side, sub) => state[key].map((x) => `<div class="entry"><div class="entry-head"><h3>${esc(x[head])}</h3><span>${esc(x[side])}</span></div><div>${esc(x[sub])}</div>${x.details ? `<p>${esc(x.details)}</p>` : ''}</div>`).join('');
  $('sheet').innerHTML = `<h1>${esc(state.name || 'Your name')}</h1><h3>${esc(state.headline)}</h3>
    <div>${[state.email, state.phone, state.location, state.links].filter(Boolean).map(esc).join(' | ')}</div>
    ${section('Summary', state.summary && `<p>${esc(state.summary)}</p>`)}
    ${section('Experience', entries('experience', 'role', 'dates', 'company'))}
    ${section('Education', entries('education', 'degree', 'dates', 'school'))}
    ${section('Projects', entries('projects', 'name', 'link', 'none'))}
    ${section('Skills', state.skills.map(esc).join(', '))}`;
}
const changed = () => { dirty = true; renderPreview(); };

function addSkill() {
  const value = $('skill').value.trim().replace(/,$/, '');
  $('skill').value = '';
  if (value && !state.skills.includes(value)) { state.skills.push(value); changed(); }
}
$('skill').onkeydown = (e) => {
  if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addSkill(); }
};
$('skill').onblur = addSkill;

$('form').oninput = ({ target: t }) => {
  if (t.dataset.list) state[t.dataset.list][t.dataset.i][t.dataset.key] = t.value;
  else if (FIELDS.includes(t.name)) state[t.name] = t.value;
  else return;
  changed();
};
$('form').onclick = (e) => {
  const b = e.target.closest('[data-add],[data-remove],[data-skill]');
  if (!b) return;
  if (b.dataset.add) state[b.dataset.add].push({});
  else if (b.dataset.remove) state[b.dataset.remove].splice(b.dataset.i, 1);
  else state.skills.splice(b.dataset.skill, 1);
  renderForm();
  changed();
};

$('form').onsubmit = (e) => {
  e.preventDefault();
  busy($('save'), async () => {
    const row = { title: state.title.trim() || 'Untitled resume', resume_data: state };
    const sent = JSON.stringify(state);
    const table = supabase.from('resumes');
    const query = id ? table.update(row).eq('id', id) : table.insert({ ...row, user_id: user.id });
    const { data } = unwrap(await query.select('id').single());
    id = data.id;
    history.replaceState(null, '', `?id=${id}`);
    dirty = JSON.stringify(state) !== sent;
    toast('Resume saved.');
  });
};

const exportPdf = () => busy($('pdf'), async () => {
  if (!window.html2pdf) throw new Error('PDF library didn’t load. Use Print instead.');
  const copy = $('sheet').cloneNode(true);
  copy.removeAttribute('id');
  copy.classList.add('is-exporting');
  await window.html2pdf().set({
    margin: 16,
    filename: `${state.title.replace(/[^\p{L}\p{N} _-]/gu, '') || 'resume'}.pdf`,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2 },
    jsPDF: { unit: 'mm', format: 'a4' },
    pagebreak: { mode: ['css', 'legacy'], avoid: ['.entry', 'h2'] },
  }).from(copy).save();
  toast('PDF downloaded.');
});
$('pdf').onclick = exportPdf;
$('print').onclick = () => window.print();
new ResizeObserver(([entry]) => $('sheet').style.setProperty('--sheet-scale', Math.min(1, entry.contentRect.width / 794))).observe($('pane'));
addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });

try {
  if (id) {
    const { data } = unwrap(await supabase.from('resumes').select('title,resume_data').eq('id', id).single());
    state = { ...state, ...data.resume_data, title: data.title };
  }
  renderForm();
  renderPreview();
  $('save').disabled = $('pdf').disabled = false;
  if (id && params.get('download')) {
    history.replaceState(null, '', `?id=${id}`);
    await exportPdf();
  }
} catch (e) {
  showError(e);
}
