// Text scramble: letters shuffle through a charset and settle into `text`.
// Used for English → Hindi (and back) ingredient titles.

const LATIN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const DEVANAGARI = 'अआइईउऊएऐओकखगघचछजझटठडढणतथदधनपफबभमयरलवशसहक्षज्ञ';

export function scramble(el, text, { charset, duration = 900 } = {}) {
  if (!el) return;
  const chars = charset || (/[ऀ-ॿ]/.test(text) ? DEVANAGARI : LATIN);
  const from = el.textContent;
  const len = Math.max(from.length, text.length);
  const start = performance.now();
  cancelAnimationFrame(el._scr);
  // per-letter settle time, staggered left → right
  const settle = Array.from({ length: len }, (_, i) => (i / len) * 0.6 + Math.random() * 0.3);
  const tick = (now) => {
    const t = Math.min(1, (now - start) / duration);
    let out = '';
    for (let i = 0; i < len; i++) {
      if (t >= settle[i] + 0.1) out += text[i] ?? '';
      else if (t < settle[i] * 0.5 && from[i]) out += from[i];
      else out += text[i] === ' ' ? ' ' : chars[(Math.random() * chars.length) | 0];
    }
    el.textContent = out;
    if (t < 1) el._scr = requestAnimationFrame(tick);
    else el.textContent = text;
  };
  el._scr = requestAnimationFrame(tick);
}
