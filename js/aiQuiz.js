import { supabase } from './supabaseClient.js';
import { initShell, esc, unwrap, busy } from './auth.js';
import { toast } from './animations.js';

const { user, profile } = await initShell('interview');
const setup = document.getElementById('setup');
const stage = document.getElementById('stage');
setup.elements.role.value = profile?.target_role ?? '';
let quiz, index, score, clock;
const find = (selector) => stage.querySelector(selector);

function startTimer(seconds, onEnd) {
  clearInterval(clock);
  const end = Date.now() + seconds * 1000;
  clock = setInterval(() => {
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    find('.timer>span').style.width = `${(left / seconds) * 100}%`;
    find('.timer').classList.toggle('is-urgent', left <= 10);
    find('#time').textContent = `${left}s`;
    if (!left) { clearInterval(clock); onEnd(); }
  }, 250);
}

const header = () => `<div class="row"><span class="badge">Question ${index + 1} of ${quiz.questions.length}</span><strong id="time"></strong></div>
  <div class="progress"><span style="width:${(index / quiz.questions.length) * 100}%"></span></div><div class="timer"><span></span></div>`;

function nextButton() {
  const button = document.createElement('button');
  button.className = 'btn btn--primary';
  button.textContent = index + 1 < quiz.questions.length ? 'Next question' : 'See results';
  button.onclick = () => { index += 1; if (index < quiz.questions.length) show(); else finish(); };
  return button;
}

function show() {
  const q = quiz.questions[index];
  if (quiz.mode === 'mcq') {
    stage.innerHTML = `${header()}<div class="card"><h2>${esc(q.question)}</h2></div>
      <div class="options">${q.options.map((o) => `<button class="option">${esc(o)}</button>`).join('')}</div>`;
    const options = [...stage.querySelectorAll('.option')];
    const answer = (choice) => {
      clearInterval(clock);
      options.forEach((o) => { o.disabled = true; });
      options[q.correctIndex].classList.add('is-correct');
      if (choice === q.correctIndex) score += 1;
      else options[choice]?.classList.add('is-wrong');
      const verdict = choice === q.correctIndex ? 'Correct.' : choice < 0 ? 'Time’s up.' : 'Not quite.';
      stage.insertAdjacentHTML('beforeend', `<div class="feedback"><strong>${verdict}</strong> ${esc(q.explanation)}</div>`);
      stage.append(nextButton());
    };
    options.forEach((o, i) => { o.onclick = () => answer(i); });
    startTimer(45, () => answer(-1));
    return;
  }
  stage.innerHTML = `${header()}<div class="flip"><div class="flip-inner">
    <div class="face card"><h2>${esc(q.question)}</h2><p></p><textarea class="input" aria-label="Your answer" placeholder="Draft your answer"></textarea><p></p><button class="btn btn--secondary" id="reveal">Show ideal answer</button></div>
    <div class="face face--back card" inert><h2>Ideal answer</h2><p>${esc(q.idealAnswer)}</p><ul>${q.keyPoints.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>
  </div></div>`;
  const flip = () => {
    clearInterval(clock);
    find('.flip').classList.add('is-flipped');
    find('.face').inert = true;
    find('.face--back').inert = false;
    stage.append(nextButton());
  };
  find('#reveal').onclick = flip;
  startTimer(120, flip);
}

async function saveScore() {
  unwrap(await supabase.from('quiz_history').insert({
    user_id: user.id, job_role: quiz.role, score, total_questions: quiz.questions.length,
  }));
  toast('Score saved.');
  find('#retry')?.remove();
}

function finish() {
  const mcq = quiz.mode === 'mcq';
  setup.hidden = false;
  stage.innerHTML = `<div class="card"><h2>${mcq ? 'Your score' : 'Interview practice complete'}</h2>
    <span class="stat-value">${mcq ? `${score}/${quiz.questions.length}` : `${quiz.questions.length} questions`}</span>
    ${mcq ? '<button class="btn" id="retry" hidden>Retry saving score</button>' : ''}</div>`;
  if (!mcq) return;
  const retry = find('#retry');
  retry.onclick = () => busy(retry, saveScore);
  saveScore().catch((e) => { retry.hidden = false; toast(e.message, 'error'); });
}

setup.onsubmit = (e) => {
  e.preventDefault();
  const button = setup.querySelector('button');
  busy(button, async () => {
    button.textContent = 'Writing questions…';
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch('/api/generate-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ ...Object.fromEntries(new FormData(setup)), count: 5 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.questions) throw new Error(data.error || 'Question service unavailable. Check the Cloudflare Function.');
      quiz = data;
      index = score = 0;
      setup.hidden = true;
      show();
    } finally {
      button.textContent = 'Start';
    }
  });
};
