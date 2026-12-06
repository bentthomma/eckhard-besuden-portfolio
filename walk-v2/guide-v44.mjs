// Presentation only. The existing owner handles hidden, navigation and trackpad state.
export const GUIDE_CHAPTERS = Object.freeze(['look','move','find','rest']);
const NAMES = Object.freeze(['Umschauen','Gehen','Entdecken','Verweilen']);
export function guideIndex(index, count = GUIDE_CHAPTERS.length) {
  if (!Number.isInteger(index) || !Number.isInteger(count) || count < 1) return 0;
  return Math.min(count - 1, Math.max(0, index));
}
export function mountGuide(root) {
  const doc = root.ownerDocument;
  const chapters = [...root.querySelectorAll('[data-guide-chapter]')];
  const steps = [...root.querySelectorAll('[data-guide-step]')];
  const prev = root.querySelector('[data-guide-prev]'), next = root.querySelector('[data-guide-next]');
  const status = root.querySelector('[data-guide-status]'), title = root.querySelector('#guide-title');
  const close = root.querySelector('#guide-dismiss'), start = root.querySelector('#start');
  const replay = root.querySelector('[data-guide-replay]');
  root.dataset.pageVisible = String(!doc.hidden);
  doc.addEventListener('visibilitychange', () => { root.dataset.pageVisible = String(!doc.hidden); });
  function restartDemo() {
    if (!open) return;
    root.dataset.demo = 'false';
    for (const animation of root.getAnimations?.({subtree:true}) ?? []) {
      if (animation.effect?.target?.closest?.('.guide-visual')) animation.cancel();
    }
    // Flush only on explicit replay; no animation loop or timer.
    void root.offsetWidth;
    root.dataset.demo = 'true';
  }
  let index = 0, open = false, opener = null, explicitClose = false;
  function select(value, announce = true) {
    index = guideIndex(value, chapters.length);
    chapters.forEach((chapter,i) => { chapter.hidden = i !== index; if (i === index) chapter.scrollTop = 0; });
    steps.forEach((step,i) => { step.tabIndex = i === index ? 0 : -1; if (i === index) step.setAttribute('aria-current','step'); else step.removeAttribute('aria-current'); });
    prev.disabled = index === 0;
    const last = index === chapters.length - 1;
    next.querySelector('span').textContent = last ? 'Fertig' : 'Weiter';
    next.setAttribute('aria-label', last ? 'Einführung beenden' : 'Nächstes Kapitel');
    if (doc.activeElement === prev && prev.disabled) steps[index]?.focus({preventScroll:true});
    status.textContent = announce ? `Kapitel ${index + 1} von ${chapters.length}: ${NAMES[index]}` : '';
    root.dataset.chapter = GUIDE_CHAPTERS[index];
  }
  steps.forEach((step,i) => step.addEventListener('click', () => select(i)));
  prev.addEventListener('click', () => select(index - 1));
  next.addEventListener('click', () => { if (index === chapters.length - 1) start.click(); else select(index + 1); });
  replay.addEventListener('click', restartDemo);
  for (const button of [close,start]) button.addEventListener('click', () => { explicitClose = true; }, {capture:true});
  doc.addEventListener('keydown', e => {
    if (!open || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close.click(); return; }
    if (!root.contains(e.target)) return;
    if (!e.target.closest('[data-guide-nav]') && e.target !== title) return;
    const target = e.key === 'ArrowRight' ? index + 1 : e.key === 'ArrowLeft' ? index - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? chapters.length - 1 : null;
    if (target === null) return;
    e.preventDefault(); e.stopPropagation(); select(target); steps[index]?.focus({preventScroll:true});
  });
  select(0,false);
  root.dataset.open = 'false';
  root.dataset.demo = 'false';
  return {setOpen(value) {
    const requested = Boolean(value);
    if (requested === open) return;
    open = requested; root.dataset.open = String(open); root.dataset.demo = String(open);
    if (open) {
      opener = doc.activeElement; explicitClose = false; select(0,false); root.scrollTop = 0;
      title.focus({preventScroll:true});
    } else {
      status.textContent = '';
      for (const animation of root.getAnimations?.({subtree:true}) ?? []) animation.cancel();
      // The popup is intentionally non-modal; do not steal focus after outside interaction.
      if (explicitClose) {
        const visible = opener && opener !== doc.body && !root.contains(opener) && opener.isConnected && opener.getClientRects().length && !opener.closest('[hidden],[inert]');
        (visible ? opener : doc.getElementById('help'))?.focus({preventScroll:true});
      }
      explicitClose = false; opener = null;
    }
  }};
}
