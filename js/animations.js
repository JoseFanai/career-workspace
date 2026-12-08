const calm = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const tilted = new WeakSet();

const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('is-visible');
    observer.unobserve(entry.target);
  }
}, { threshold: 0.08 });

// Call again after rendering new [data-reveal] elements.
export function initReveal(root = document) {
  root.querySelectorAll('[data-reveal]:not(.is-visible)').forEach((el, i) => {
    el.style.setProperty('--delay', `${Math.min(i, 5) * 60}ms`);
    el.classList.add('reveal');
    observer.observe(el);
  });
}

export function initTilt(root = document, max = 4) {
  root.querySelectorAll('[data-tilt]').forEach((el) => {
    if (tilted.has(el)) return;
    tilted.add(el);
    el.addEventListener('pointermove', (e) => {
      if (calm.matches || !finePointer.matches) return;
      const box = el.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width - 0.5;
      const y = (e.clientY - box.top) / box.height - 0.5;
      el.style.setProperty('--rx', `${-y * max}deg`);
      el.style.setProperty('--ry', `${x * max}deg`);
    });
    el.addEventListener('pointerleave', () => {
      el.style.removeProperty('--rx');
      el.style.removeProperty('--ry');
    });
  });
}

export function animateCount(el, target, { suffix = '', duration = 900 } = {}) {
  if (calm.matches) { el.textContent = `${target}${suffix}`; return; }
  const start = performance.now();
  const tick = (now) => {
    const t = Math.min(1, Math.max(0, (now - start) / duration));
    el.textContent = `${Math.round(target * (1 - (1 - t) ** 3))}${suffix}`;
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function toast(message, type = 'info') {
  let region = document.querySelector('.toast-region');
  if (!region) {
    region = document.createElement('div');
    region.className = 'toast-region';
    region.setAttribute('aria-live', 'polite');
    document.body.append(region);
  }
  const note = document.createElement('div');
  note.className = `toast${type === 'error' ? ' toast--error' : ''}`;
  note.textContent = message;
  region.append(note);
  setTimeout(() => note.remove(), 4000);
}
