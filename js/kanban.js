import { supabase } from './supabaseClient.js';
import { initShell, esc, unwrap, showError, busy } from './auth.js';
import { toast } from './animations.js';

const $ = (id) => document.getElementById(id);
const { user } = await initShell('kanban');
const COLUMNS = { todo: 'To Apply', applied: 'Applied', interview: 'Interview', offer: 'Offer' };
const board = $('board');
let tasks = [];
let queue = Promise.resolve();
const inColumn = (status) => tasks.filter((t) => t.status === status).sort((a, b) => a.position - b.position);

function render() {
  board.innerHTML = Object.entries(COLUMNS).map(([status, label]) => `<section class="column" data-status="${status}">
    <div class="row"><h2>${label}</h2><span class="badge">${inColumn(status).length}</span></div>
    <div class="column-body">${inColumn(status).map((t) => `<article class="task" draggable="true" data-id="${t.id}">
      <h3>${esc(t.title)}</h3><span>${esc(t.company)}</span>
      <div class="row"><select aria-label="Move card">${Object.entries(COLUMNS).map(([v, n]) => `<option value="${v}"${v === status ? ' selected' : ''}>${n}</option>`).join('')}</select>
      <button class="btn btn--ghost" data-delete>Delete</button></div></article>`).join('') || '<p class="empty">Drop a card here</p>'}</div></section>`).join('');
}

async function load() {
  try {
    tasks = unwrap(await supabase.from('kanban_tasks').select('*')).data;
    render();
  } catch (e) { showError(e); }
}

function move(id, status, beforeId) {
  const task = tasks.find((t) => t.id === id);
  if (!task || beforeId === id) return;
  const column = inColumn(status).filter((t) => t !== task);
  const at = column.findIndex((t) => t.id === beforeId);
  column.splice(at < 0 ? column.length : at, 0, task);
  task.status = status;
  column.forEach((t, i) => { t.position = i; });
  render();
  const changes = column.map((t) => ({ id: t.id, status, position: t.position }));
  queue = queue.then(async () => {
    try {
      const results = await Promise.all(changes.map(({ id: key, ...values }) =>
        supabase.from('kanban_tasks').update(values).eq('id', key)));
      results.forEach(unwrap);
      toast('Board saved.');
    } catch (e) {
      showError(e);
      await load();
    }
  });
}

const clearOver = () => board.querySelectorAll('.is-over').forEach((c) => c.classList.remove('is-over'));
board.addEventListener('dragstart', (e) => {
  const card = e.target.closest('.task');
  if (!card) return;
  e.dataTransfer.setData('text/plain', card.dataset.id);
  e.dataTransfer.effectAllowed = 'move';
  card.classList.add('is-dragging');
});
board.addEventListener('dragend', (e) => { e.target.classList?.remove('is-dragging'); clearOver(); });
board.addEventListener('dragover', (e) => {
  const column = e.target.closest('.column');
  if (!column) return;
  e.preventDefault();
  if (!column.classList.contains('is-over')) { clearOver(); column.classList.add('is-over'); }
});
board.addEventListener('drop', (e) => {
  const column = e.target.closest('.column');
  if (!column) return;
  e.preventDefault();
  clearOver();
  const next = [...column.querySelectorAll('.task:not(.is-dragging)')].find((card) => {
    const box = card.getBoundingClientRect();
    return e.clientY < box.top + box.height / 2;
  });
  move(e.dataTransfer.getData('text/plain'), column.dataset.status, next?.dataset.id);
});
board.onchange = (e) => move(e.target.closest('.task').dataset.id, e.target.value);
board.onclick = (e) => {
  const button = e.target.closest('[data-delete]');
  if (!button || !confirm('Delete this card?')) return;
  const { id } = button.closest('.task').dataset;
  busy(button, async () => {
    unwrap(await supabase.from('kanban_tasks').delete().eq('id', id));
    tasks = tasks.filter((t) => t.id !== id);
    render();
    toast('Card deleted.');
  });
};

$('add').onclick = () => $('modal').showModal();
$('cancel').onclick = () => $('modal').close();
$('card-form').onsubmit = (e) => {
  e.preventDefault();
  const form = e.target;
  const values = Object.fromEntries(new FormData(form));
  if (!values.title.trim()) return;
  busy(e.submitter || form.querySelector('.btn--primary'), async () => {
    const position = Math.max(-1, ...inColumn(values.status).map((t) => t.position)) + 1;
    const { data } = unwrap(await supabase.from('kanban_tasks').insert({ ...values, position, user_id: user.id }).select().single());
    tasks.push(data);
    render();
    form.reset();
    $('modal').close();
    toast('Card added.');
  });
};
load();
