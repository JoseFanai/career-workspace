import { supabase, isConfigured } from './supabaseClient.js';
import { toast, initReveal, initTilt } from './animations.js';

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const unwrap = (res) => { if (res.error) throw res.error; return res; };
export const showError = (e) => toast(e.message || 'Something failed. Try again.', 'error');

export async function busy(button, task) {
  button.disabled = true;
  try { await task(); } catch (e) { showError(e); } finally { button.disabled = false; }
}

export const avatarSrc = (url, name) => url || `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><text x="20" y="26" text-anchor="middle" font-family="sans-serif" font-size="17" fill="#0369A1">${esc((name || 'U')[0].toUpperCase())}</text></svg>`)}`;

export async function requireSession() {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session.user;
  location.replace('index.html');
  return new Promise(() => {});
}

export async function logout() {
  const { error } = await supabase.auth.signOut();
  if (error) showError(error);
}

const NAV = [
  ['dashboard', 'layout-dashboard', 'Dashboard'], ['resume', 'file-text', 'Resume'],
  ['kanban', 'square-kanban', 'Board'], ['interview', 'messages-square', 'Interview'],
  ['profile', 'user', 'Profile'],
];

// Guards the page and builds the shared sidebar and top bar.
export async function initShell(active) {
  const user = await requireSession();
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') location.replace('index.html');
  });
  const app = document.querySelector('.app');
  const side = document.querySelector('.sidebar');
  side.innerHTML = `<div class="brand">CareerDeck</div>${NAV.map(([page, icon, label]) =>
    `<a class="nav-link${page === active ? ' is-active' : ''}" href="${page}.html" aria-label="${label}"><i data-lucide="${icon}"></i><span class="nav-label">${label}</span></a>`).join('')}
    <button class="nav-link sidebar-toggle" aria-label="Collapse sidebar"><i data-lucide="panel-left"></i><span class="nav-label">Collapse</span></button>
    <button class="nav-link" id="logout" aria-label="Log out"><i data-lucide="log-out"></i><span class="nav-label">Log out</span></button>`;
  app.classList.toggle('is-collapsed', localStorage.getItem('collapsed') === '1');
  side.querySelector('.sidebar-toggle').onclick = () =>
    localStorage.setItem('collapsed', app.classList.toggle('is-collapsed') ? '1' : '0');
  side.querySelector('#logout').onclick = logout;

  const { data: profile, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (error) showError(error);
  const link = document.createElement('a');
  link.href = 'profile.html';
  link.setAttribute('aria-label', 'Your profile');
  link.innerHTML = `<img class="avatar" id="top-avatar" alt="" src="${esc(avatarSrc(profile?.avatar_url, profile?.full_name || user.email))}">`;
  document.querySelector('.topbar').append(link);
  window.lucide?.createIcons();
  initReveal();
  initTilt();
  return { user, profile };
}

if (document.getElementById('auth')) {
  const enter = () => location.replace('dashboard.html');
  if (!isConfigured) toast('Add your Supabase keys in js/supabaseClient.js', 'error');
  else supabase.auth.getSession().then(({ data }) => data.session && enter());

  document.querySelectorAll('.tab').forEach((tab) => {
    tab.onclick = () => document.querySelectorAll('.tab').forEach((t) => {
      t.setAttribute('aria-selected', String(t === tab));
      document.getElementById(t.dataset.form).hidden = t !== tab;
    });
  });

  document.getElementById('email-form').onsubmit = (e) => {
    e.preventDefault();
    const button = e.submitter || e.target.querySelector('button');
    const { email, password } = Object.fromEntries(new FormData(e.target));
    busy(button, async () => {
      if (button.value === 'signup') {
        const options = { emailRedirectTo: new URL('index.html', location.href).href };
        const { data } = unwrap(await supabase.auth.signUp({ email, password, options }));
        if (!data.session) return toast('Check your email to confirm your account.');
      } else {
        unwrap(await supabase.auth.signInWithPassword({ email, password }));
      }
      enter();
    });
  };

  const phoneForm = document.getElementById('phone-form');
  const { phone: phoneInput, token } = phoneForm.elements;
  const send = phoneForm.querySelector('button');
  let sentTo = '';
  phoneInput.oninput = () => {
    sentTo = '';
    token.value = '';
    token.required = false;
    document.getElementById('otp-field').hidden = true;
    send.textContent = 'Send code';
  };
  phoneForm.onsubmit = (e) => {
    e.preventDefault();
    const phone = phoneInput.value.replace(/[\s()-]/g, '');
    if (!/^\+[1-9]\d{7,14}$/.test(phone)) return toast('Start with + and your country code.', 'error');
    busy(send, async () => {
      if (!sentTo) {
        unwrap(await supabase.auth.signInWithOtp({ phone }));
        sentTo = phone;
        document.getElementById('otp-field').hidden = false;
        token.required = true;
        token.focus();
        send.textContent = 'Verify code';
        toast('Code sent.');
      } else {
        unwrap(await supabase.auth.verifyOtp({ phone: sentTo, token: token.value.trim(), type: 'sms' }));
        enter();
      }
    });
  };
}
