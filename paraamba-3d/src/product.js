// Premium product page: hero with the real pack (pointer tilt, floating real ingredients,
// rotating arch), reveal-on-scroll, drag-to-turn real photos, ritual parallax, sticky buy bar.
// Built to shopify-theme/assets/paraamba-product.{js,css}.

import './product.css';
import gsap from 'gsap';
import Lenis from 'lenis';
import { scramble } from './fx/scramble.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const pad = (n) => String(n).padStart(2, '0');

function mount(root) {
  const $ = (s) => root.querySelector(s);
  const $$ = (s) => [...root.querySelectorAll(s)];
  const inEditor = Boolean(window.Shopify?.designMode);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const lenis = inEditor ? null : new Lenis({ lerp: reduced ? 1 : 0.09, smoothWheel: !reduced, prevent: (n) => n.closest?.('[data-lenis-prevent], .cart-drawer, .menu-overlay') });
  document.addEventListener('paraamba:overlay', (e) => (e.detail?.open ? lenis?.stop() : lenis?.start()));

  // ---------- variant + qty ----------
  const form = $('.pp-form');
  const input = $('[data-variant-input]');
  const priceEl = $('[data-pp-price]');
  const barPrice = $('[data-pp-bar-price]');
  const barVariant = $('[data-pp-bar-variant]');
  $$('.pp-pill').forEach((pill) => pill.addEventListener('click', () => {
    $$('.pp-pill').forEach((p) => { p.classList.remove('is-active'); p.setAttribute('aria-checked', 'false'); });
    pill.classList.add('is-active'); pill.setAttribute('aria-checked', 'true');
    input.value = pill.dataset.variantId;
    priceEl.textContent = pill.dataset.variantPrice;
    gsap.fromTo(priceEl, { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: 'expo.out' });
    if (barVariant) barVariant.firstChild.textContent = `${pill.textContent.trim()} · `;
    if (barPrice) barPrice.textContent = pill.dataset.variantPrice;
    const url = new URL(location.href); url.searchParams.set('variant', pill.dataset.variantId);
    history.replaceState(null, '', url);
  }));
  const qty = $('[data-qty-input]');
  $$('[data-qty-step]').forEach((b) => b.addEventListener('click', () => {
    qty.value = Math.max(1, (parseInt(qty.value, 10) || 1) + Number(b.dataset.qtyStep));
  }));

  // ---------- sticky buy bar ----------
  const bar = $('[data-pp-bar]');
  const info = $('[data-pp-info]');
  if (bar && info) {
    new IntersectionObserver(([e]) => {
      const show = !e.isIntersecting && e.boundingClientRect.top < 0;
      bar.classList.toggle('is-on', show); bar.setAttribute('aria-hidden', String(!show));
    }).observe(form || info);
    $('[data-pp-bar-add]')?.addEventListener('click', () => form?.requestSubmit());
  }

  // ---------- reveal on scroll (+ English ⇄ Hindi scramble) ----------
  const io = new IntersectionObserver((ents) => ents.forEach((en) => {
    if (!en.isIntersecting) return;
    en.target.classList.add('is-in');
    en.target.querySelectorAll('[data-scramble]').forEach((h) => {
      h.textContent = h.dataset.hi;
      setTimeout(() => scramble(h, h.dataset.en, { duration: 1100 }), 250);
    });
    io.unobserve(en.target);
  }), { threshold: 0.25 });
  $$('[data-reveal]').forEach((el) => io.observe(el));

  // ---------- drag-to-turn (real photos) ----------
  const turn = $('[data-turn]');
  const frames = $$('[data-frame]');
  const thumbs = $$('.pp-thumb');
  const num = $('[data-turn-num]');
  let cur = 0, touched = false, autoT = 0, turnVisible = false;
  const show = (i) => {
    cur = ((i % frames.length) + frames.length) % frames.length;
    frames.forEach((f, j) => f.classList.toggle('is-on', j === cur));
    thumbs.forEach((t, j) => t.classList.toggle('is-on', j === cur));
    if (num) num.textContent = pad(cur + 1);
  };
  thumbs.forEach((t) => t.addEventListener('click', () => { touched = true; show(+t.dataset.goto); }));
  if (turn && frames.length > 1) {
    frames.forEach((f, j) => { if (j) f.loading = 'eager'; }); // smooth turning once in view
    new IntersectionObserver(([e]) => (turnVisible = e.isIntersecting), { threshold: 0.4 }).observe(turn);
    let down = false, sx = 0, start = 0;
    turn.addEventListener('pointerdown', (e) => { down = true; touched = true; sx = e.clientX; start = cur; turn.setPointerCapture(e.pointerId); turn.classList.add('is-dragging'); });
    turn.addEventListener('pointermove', (e) => {
      if (!down) return;
      const step = Math.max(28, turn.clientWidth / (frames.length * 1.4));
      show(start - Math.round((e.clientX - sx) / step));
    });
    const up = () => { down = false; turn.classList.remove('is-dragging'); };
    turn.addEventListener('pointerup', up); turn.addEventListener('pointercancel', up);
  }

  // ---------- hero: pointer tilt, floating ingredients, arch ----------
  const pack = $('[data-pp-pack]');
  const floats = $$('[data-pp-float]');
  const ring = $('.pp-ring');
  const word = $('.pp-hero__word span');
  const hero = $('[data-pp-hero]');
  const ritualImg = $('[data-pp-ritual-img]');
  const ritual = $('[data-pp-ritual]');
  const cursor = $('.pp-cursor');
  const ptr = { x: 0, y: 0, cx: innerWidth / 2, cy: innerHeight / 2 }, sm = { x: 0, y: 0 }, cur2 = { x: ptr.cx, y: ptr.cy };
  addEventListener('pointermove', (e) => {
    ptr.x = (e.clientX / innerWidth) * 2 - 1; ptr.y = (e.clientY / innerHeight) * 2 - 1;
    ptr.cx = e.clientX; ptr.cy = e.clientY;
    if (e.pointerType === 'mouse') cursor?.classList.add('is-live');
    const label = e.target.closest?.('[data-cursor]')?.dataset.cursor || '';
    cursor?.classList.toggle('is-big', Boolean(label));
    if (cursor) cursor.firstElementChild.textContent = label;
  });
  // orbit slots for up to 3 ingredients (vw/vh offsets around the pack)
  const SLOTS = [{ x: -15, y: 22, r: -10, z: 2 }, { x: 15, y: -20, r: 12, z: 0 }, { x: 16, y: 24, r: 6, z: 2 }];
  const intro = { v: inEditor ? 1 : 0 };

  gsap.ticker.lagSmoothing(0);
  gsap.ticker.add((time) => {
    lenis?.raf(time * 1000);
    sm.x += (ptr.x - sm.x) * 0.06; sm.y += (ptr.y - sm.y) * 0.06;
    const hr = hero.getBoundingClientRect();
    const out = clamp(-hr.top / hr.height);
    const mobile = innerWidth < 900;
    if (pack) {
      pack.style.transform = `translate3d(0, ${out * -18 + Math.sin(time * 1.1) * 0.8 + (1 - intro.v) * 30}vh, 0)
        perspective(1200px) rotateY(${sm.x * 14}deg) rotateX(${-sm.y * 8}deg) rotate(${-5 + Math.sin(time * 0.6) * 1}deg) scale(${lerp(0.82, 1, intro.v) * (1 - out * 0.12)})`;
      pack.style.opacity = String(intro.v);
    }
    floats.forEach((f, i) => {
      const s = SLOTS[i % SLOTS.length];
      const k = mobile ? 1.7 : 1;
      const spread = 1 + out * 0.9 + (1 - intro.v) * 1.2;
      const x = s.x * k * spread + sm.x * (s.z ? 3 : -2) + Math.sin(time * 0.7 + i) * 0.8;
      const y = s.y * spread + sm.y * (s.z ? 2 : -1.5) + Math.cos(time * 0.9 + i * 2) * 1.2 - out * 20;
      f.style.transform = `translate3d(calc(-50% + ${x}vw), calc(-50% + ${y}vh), 0) rotate(${s.r + Math.sin(time * 0.5 + i) * 5 + out * 40}deg)`;
      f.style.opacity = String(intro.v * (1 - out * 0.6));
      f.style.filter = `blur(${(s.z ? 0 : 1.5) + out * 4}px) drop-shadow(0 18px 22px rgba(40,22,10,.25))`;
      f.style.zIndex = s.z ? '3' : '1';
    });
    if (ring) ring.style.transform = `rotate(${time * 8 + scrollY * 0.12}deg)`;
    if (word) word.style.transform = `translateX(${-scrollY * 0.15 + sm.x * -20}px)`;
    if (ritualImg && ritual) {
      const r = ritual.getBoundingClientRect();
      const p = clamp((innerHeight - r.top) / (innerHeight + r.height));
      ritualImg.style.transform = `scale(${lerp(1.25, 1.02, p)}) translate3d(0, ${lerp(-4, 4, p)}%, 0)`;
    }
    if (turnVisible && !touched && frames.length > 1) {
      autoT += 1;
      if (autoT % 70 === 0) show(cur + 1);
    }
    if (cursor) {
      cur2.x += (ptr.cx - cur2.x) * 0.25; cur2.y += (ptr.cy - cur2.y) * 0.25;
      cursor.style.transform = `translate(${cur2.x}px, ${cur2.y}px)`;
    }
  });

  // ---------- intro ----------
  if (!inEditor && !reduced) {
    gsap.timeline()
      .to(intro, { v: 1, duration: 1.6, ease: 'expo.out' })
      .from(root.querySelectorAll('.pp-hero__info > *'), { y: 36, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.06 }, 0.15)
      .from('.pp-hero__arch', { y: 80, opacity: 0, duration: 1.4, ease: 'expo.out' }, 0);
  } else intro.v = 1;
}

document.querySelectorAll('[data-pdp]').forEach(mount);
