/* Paraamba Naturals — catalogue, collections, contact and the product-page "You may also like" rail.
   Plain JS, no build step. Safe to load more than once and re-runs on theme-editor section reloads. */
(() => {
  if (window.__paraambaPages) { window.__paraambaPages(); return; }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // ---------- reveal on scroll ----------
  const io = new IntersectionObserver((ents) => ents.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

  // ---------- split headline into words that rise in ----------
  const split = (el) => {
    if (el.dataset.splitDone) return;
    el.dataset.splitDone = '1';
    const words = el.textContent.trim().split(/\s+/);
    el.setAttribute('aria-label', el.textContent.trim());
    el.innerHTML = words.map((w, i) => `<span class="pl-w" aria-hidden="true"><span style="--i:${i}">${w.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</span></span>`).join(' ');
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-in')));
  };

  // ---------- parallax + spinning rings (one rAF loop) ----------
  let parEls = [], spinEls = [], ticking = false;
  const frame = () => {
    ticking = false;
    const vh = innerHeight;
    for (const el of parEls) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) continue;
      const k = parseFloat(el.dataset.par) || 0;
      const off = (r.top + r.height / 2 - vh / 2) * -k;
      el.style.setProperty('--par', `${off.toFixed(1)}px`);
    }
    const rot = scrollY * 0.08;
    for (const el of spinEls) el.style.setProperty('--spin', `${rot.toFixed(1)}deg`);
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);

  // ---------- collection: filter + sort ----------
  const initCatalogue = (root) => {
    const grid = root.querySelector('[data-pc-grid]');
    if (!grid || grid.dataset.ready) return;
    grid.dataset.ready = '1';
    const cards = $$('[data-pcard]', grid);
    const none = root.querySelector('[data-pc-none]');
    const bar = root.querySelector('[data-pc-bar]');
    let filter = 'all';

    const apply = () => {
      grid.classList.add('is-switching');
      setTimeout(() => {
        let shown = 0;
        cards.forEach((c) => {
          const on = filter === 'all' || c.dataset.type === filter;
          c.hidden = !on;
          if (on) { c.style.setProperty('--d', `${(shown % 8) * 0.05}s`); shown++; }
        });
        if (none) none.hidden = shown > 0;
        grid.classList.remove('is-switching');
      }, reduce ? 0 : 260);
    };

    $$('[data-filter]', root).forEach((b) => b.addEventListener('click', () => {
      filter = b.dataset.filter;
      $$('[data-filter]', root).forEach((x) => { const on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-selected', on); });
      apply();
    }));

    root.querySelector('[data-sort]')?.addEventListener('change', (e) => {
      const v = e.target.value;
      const sorted = [...cards].sort((a, b) => v === 'price-asc' ? a.dataset.price - b.dataset.price
        : v === 'price-desc' ? b.dataset.price - a.dataset.price : a.dataset.order - b.dataset.order);
      grid.classList.add('is-switching');
      setTimeout(() => { sorted.forEach((c) => grid.appendChild(c)); grid.classList.remove('is-switching'); }, reduce ? 0 : 260);
    });

    // toolbar gets a solid background once it sticks
    if (bar) {
      const stuck = () => bar.classList.toggle('is-stuck', bar.getBoundingClientRect().top <= (parseFloat(getComputedStyle(bar).top) || 0) + 1);
      addEventListener('scroll', stuck, { passive: true }); stuck();
    }
  };

  // ---------- rail: drag / swipe, arrows, progress ----------
  const initRail = (sec) => {
    const rail = sec.querySelector('[data-rail]');
    if (!rail || rail.dataset.ready) return;
    rail.dataset.ready = '1';
    const prog = sec.querySelector('[data-rail-progress]');
    const step = () => (rail.querySelector('.rail__item')?.getBoundingClientRect().width || 320) + 20;
    sec.querySelector('[data-rail-prev]')?.addEventListener('click', () => rail.scrollBy({ left: -step(), behavior: 'smooth' }));
    sec.querySelector('[data-rail-next]')?.addEventListener('click', () => rail.scrollBy({ left: step(), behavior: 'smooth' }));
    const update = () => {
      const max = rail.scrollWidth - rail.clientWidth;
      const p = max > 0 ? rail.scrollLeft / max : 1;
      const vis = rail.scrollWidth ? rail.clientWidth / rail.scrollWidth : 1;
      if (prog) { prog.style.width = `${Math.max(vis, 0.08) * 100}%`; prog.style.left = `${p * (1 - Math.max(vis, 0.08)) * 100}%`; }
    };
    rail.addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    update();

    // mouse drag (touch uses native scroll)
    let down = false, sx = 0, sl = 0, moved = false;
    rail.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.target.closest('button, form')) return;
      down = true; moved = false; sx = e.clientX; sl = rail.scrollLeft;
    });
    addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 4) { moved = true; rail.classList.add('is-dragging'); }
      if (!moved) return;
      rail.scrollLeft = sl - dx;
    });
    addEventListener('pointerup', () => { if (!down) return; down = false; rail.classList.remove('is-dragging'); });
    rail.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    rail.addEventListener('dragstart', (e) => e.preventDefault());

    // cards rise in one after another when the rail enters
    new IntersectionObserver(([e], o) => {
      if (!e.isIntersecting) return;
      $$('.rail__item', rail).forEach((c, i) => setTimeout(() => c.classList.add('is-in'), reduce ? 0 : i * 90));
      o.disconnect();
    }, { threshold: 0.15 }).observe(rail);
  };

  // ---------- contact: live open-now (IST) ----------
  const initOpen = (el) => {
    const open = +el.dataset.open, close = +el.dataset.close;
    const days = (el.dataset.days || '1,2,3,4,5,6').split(',').map(Number);
    const txt = el.querySelector('[data-open-text]');
    const fmt = (h) => `${((h + 11) % 12) + 1} ${h < 12 || h === 24 ? 'am' : 'pm'}`;
    const tick = () => {
      const ist = new Date(Date.now() + (330 + new Date().getTimezoneOffset()) * 60000);
      const h = ist.getHours() + ist.getMinutes() / 60;
      const isOpen = days.includes(ist.getDay()) && h >= open && h < close;
      el.classList.toggle('is-open', isOpen);
      if (txt) txt.textContent = isOpen ? `We're in — replies usually within the hour` : `Closed now · back at ${fmt(open)} IST`;
    };
    tick();
    if (!el.dataset.timer) el.dataset.timer = setInterval(tick, 60000);
  };

  // ---------- boot ----------
  const boot = () => {
    $$('[data-pl] [data-reveal], [data-pcard][data-reveal]').forEach((el) => { if (!el.classList.contains('is-in')) io.observe(el); });
    $$('[data-split]').forEach(split);
    parEls = reduce ? [] : $$('[data-par]');
    spinEls = reduce ? [] : $$('[data-spin]');
    $$('[data-pl]').forEach(initCatalogue);
    $$('[data-rail-section]').forEach(initRail);
    $$('[data-open-now]').forEach(initOpen);
    onScroll();
  };
  window.__paraambaPages = boot;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  document.addEventListener('shopify:section:load', boot);
})();
