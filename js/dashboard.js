import { supabase } from './supabaseClient.js';
import { initShell, esc, unwrap, showError } from './auth.js';
import { animateCount } from './animations.js';

const $ = (id) => document.getElementById(id);
await initShell('dashboard');

try {
  const [resumes, tasks, quizzes] = (await Promise.all([
    supabase.from('resumes').select('id,title,updated_at', { count: 'exact' }).order('updated_at', { ascending: false }).limit(4),
    supabase.from('kanban_tasks').select('title,company,status').in('status', ['applied', 'interview']).order('position'),
    supabase.from('quiz_history').select('score,total_questions').order('created_at', { ascending: false }),
  ])).map(unwrap);

  animateCount($('stat-resumes'), resumes.count ?? 0);
  animateCount($('stat-active'), tasks.data.length);
  if (quizzes.data.length) {
    const total = quizzes.data.reduce((sum, q) => sum + q.score / q.total_questions, 0);
    animateCount($('stat-score'), Math.round((total / quizzes.data.length) * 100), { suffix: '%' });
  }

  $('recent').innerHTML = resumes.data.map((r) =>
    `<div class="row list-row"><a href="resume.html?id=${r.id}">${esc(r.title)}</a><span>${new Date(r.updated_at).toLocaleDateString()}</span></div>`).join('')
    || '<p class="empty">No resumes yet. Create your first one.</p>';

  $('interviews').innerHTML = tasks.data.filter((t) => t.status === 'interview').slice(0, 5).map((t) =>
    `<div class="row list-row"><span>${esc(t.title)}</span><span class="badge badge--urgent">${esc(t.company || 'Interview')}</span></div>`).join('')
    || '<p class="empty">No interviews scheduled. Move a card to Interview on your board.</p>';
} catch (e) {
  showError(e);
}
