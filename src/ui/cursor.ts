import { h } from './dom';

/** Wijzer voor wie met toetsen of een controller speelt: een geel pijltje dat naast de gekozen knop hupt. Volgt de knop ook als die beweegt. */
export function startCursor() {
  const root = document.documentElement, hand = h('i', { class: 'wijzer', 'aria-hidden': 'true' }, h('i'));
  document.body.append(hand);
  let running = false, target: Element | null = null;
  const follow = () => {
    const el = document.activeElement, on = root.classList.contains('keys') && !!el && el !== document.body && el.matches('button, input, a');
    hand.classList.toggle('aan', on);
    running = on;
    if (!on) { target = null; return; }
    const r = el.getBoundingClientRect(), left = Math.max(46, r.left - 4);
    hand.style.transform = `translate(${left.toFixed(1)}px, ${(r.top + r.height / 2).toFixed(1)}px)`;
    // Bij een andere knop begint het hupje opnieuw: zo zie je meteen waar je bent
    if (el !== target) { target = el; const bob = hand.firstElementChild!.getAnimations()[0]; if (bob) bob.currentTime = 0; }
    requestAnimationFrame(follow);
  };
  const wake = () => { if (!running) { running = true; requestAnimationFrame(follow); } };
  addEventListener('focusin', wake);
  new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ['class'] });
}
