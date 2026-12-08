import { supabase } from './supabaseClient.js';
import { initShell, esc, unwrap, showError, busy, avatarSrc } from './auth.js';
import { toast, initReveal, initTilt } from './animations.js';

const $ = (id) => document.getElementById(id);
const { user, profile } = await initShell('profile');
const form = $('profile-form');
const photo = $('photo');
let savedPhoto = avatarSrc(profile?.avatar_url, profile?.full_name || user.email);
photo.src = savedPhoto;

for (const name of ['full_name', 'email', 'phone', 'target_role']) {
  form.elements[name].value = profile?.[name] ?? (name === 'email' || name === 'phone' ? user[name] ?? '' : '');
}
const save = form.querySelector('button');
save.disabled = false;

const saveProfile = async (fields) =>
  unwrap(await supabase.from('profiles').upsert({ id: user.id, ...fields }));

form.onsubmit = (e) => {
  e.preventDefault();
  busy(save, async () => {
    await saveProfile(Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()])));
    toast('Profile saved.');
  });
};

$('upload').onchange = (e) => {
  const input = e.target;
  const file = input.files[0];
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
    input.value = '';
    return toast('Choose a JPG, PNG or WebP under 2 MB.', 'error');
  }
  const preview = URL.createObjectURL(file);
  photo.src = preview;
  busy(input, async () => {
    try {
      const bucket = supabase.storage.from('avatars');
      const path = `${user.id}/avatar`;
      unwrap(await bucket.upload(path, file, { upsert: true, contentType: file.type }));
      const url = `${bucket.getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
      await saveProfile({ avatar_url: url });
      savedPhoto = url;
      $('top-avatar').src = url;
      toast('Photo uploaded.');
    } finally {
      photo.src = savedPhoto;
      URL.revokeObjectURL(preview);
      input.value = '';
    }
  });
};

const list = $('resumes');
const showEmpty = () => {
  if (!list.children.length) list.innerHTML = '<p class="empty">No saved resumes. <a href="resume.html">Create one</a>.</p>';
};

try {
  const { data } = unwrap(await supabase.from('resumes').select('id,title,updated_at').order('updated_at', { ascending: false }));
  list.innerHTML = data.map((r) => `<article class="card" data-tilt data-reveal data-id="${r.id}">
    <h3>${esc(r.title)}</h3><p>Updated ${new Date(r.updated_at).toLocaleDateString()}</p>
    <div class="row"><a class="btn btn--secondary" href="resume.html?id=${r.id}">Edit</a>
    <a class="btn" href="resume.html?id=${r.id}&download=1">Download</a>
    <button class="btn btn--ghost" data-delete>Delete</button></div></article>`).join('');
  showEmpty();
  initReveal(list);
  initTilt(list);
} catch (e) {
  showError(e);
}

list.onclick = (e) => {
  const button = e.target.closest('[data-delete]');
  if (!button || !confirm('Delete this resume? This can’t be undone.')) return;
  const card = button.closest('[data-id]');
  busy(button, async () => {
    unwrap(await supabase.from('resumes').delete().eq('id', card.dataset.id));
    card.remove();
    showEmpty();
    toast('Resume deleted.');
  });
};
