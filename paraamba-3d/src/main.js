// Paraamba Story — real-image scroll experience for the Shopify section `paraamba-story`.
// No 3D: real pack cutouts, a camera tour over a real photo, optional scroll-scrubbed
// footage (frames or video). GSAP (ticker/tweens) + Lenis (smooth scroll).
// Built by Vite into shopify-theme/assets/paraamba-story.{js,css}.

import './style.css';
import gsap from 'gsap';
import Lenis from 'lenis';
import { withPack } from './data/products.js';
import { addToCart, formatMoney } from './shopify.js';
import { scramble } from './fx/scramble.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const win = (p, a, b) => clamp((p - a) / (b - a));
const pad = (n) => String(n).padStart(2, '0');
const smooth = (t) => t * t * (3 - 2 * t);
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (c) => `rgb(${c.map((v) => Math.round(v)).join(',')})`;

function progress(el) {
  if (!el) return { in: 0, pin: 0, out: 0 };
  const r = el.getBoundingClientRect(), vh = innerHeight, len = Math.max(1, r.height - vh);
  return { in: clamp((vh - r.top) / vh), pin: clamp(-r.top / len), out: clamp((-r.top - len) / vh) };
}
function splitWords(el) {
  const walk = (node) => [...node.childNodes].forEach((n) => {
    if (n.nodeType === 3) {
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((part) => {
        if (!part.trim()) return frag.append(part);
        const s = document.createElement('span'); s.className = 'ps-w'; s.textContent = part; frag.append(s);
      });
      n.replaceWith(frag);
    } else if (n.nodeType === 1) walk(n);
  });
  walk(el);
  return [...el.querySelectorAll('.ps-w')];
}

// Hero pack poses keyed by d = activeFloat - index (screen units: vw / vh / deg)
const KEYS = [-2, -1, 0, 1, 2];
function pose(d, mobile) {
  const P = mobile
    ? [{ x: 95, y: 92, s: 0.35, r: -24, b: 10 }, { x: 82, y: 82, s: 0.42, r: -16, b: 5 }, { x: 50, y: 62, s: 1, r: -5, b: 0 },
      { x: 10, y: -10, s: 0.85, r: 22, b: 6 }, { x: -20, y: -60, s: 0.6, r: 40, b: 12 }]
    : [{ x: 118, y: 96, s: 0.38, r: -26, b: 12 }, { x: 92, y: 74, s: 0.5, r: -16, b: 5 }, { x: 58, y: 52, s: 1, r: -6, b: 0 },
      { x: 22, y: -22, s: 0.9, r: 20, b: 7 }, { x: -12, y: -80, s: 0.6, r: 38, b: 14 }];
  const dd = clamp(d, -2, 2);
  let k = 0; while (k < 3 && dd > KEYS[k + 1]) k++;
  const t = (dd - KEYS[k]) / (KEYS[k + 1] - KEYS[k]);
  const a = P[k], b = P[k + 1];
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), s: lerp(a.s, b.s, t), r: lerp(a.r, b.r, t), b: lerp(a.b, b.b, t) };
}

// Real ingredient cutouts that float around each pack (what's inside the blend)
function ingredientsFor(handle = '') {
  const h = handle.toLowerCase();
  if (h.includes('coffee')) return ['gud', 'coffee'];
  if (h.includes('ginger') || h.includes('adrak')) return h.includes('jaggery') ? ['gud', 'adrak'] : ['adrak', 'patti'];
  if (h.includes('masala')) return ['elaichi', 'adrak'];
  if (h.includes('cardamom') || h.includes('elaichi')) return h.includes('jaggery') ? ['gud', 'elaichi'] : ['patti', 'elaichi'];
  return ['patti'];
}
// slot offsets around the pack centre (vw / vh), rotation, scale, front/back
const SLOTS = {
  gud: { x: -19, y: 22, r: -12, s: 1, front: true },
  elaichi: { x: 17, y: -25, r: 14, s: 0.9, front: false },
  adrak: { x: 18, y: 23, r: 8, s: 1, front: true },
  patti: { x: -18, y: -20, r: -6, s: 0.95, front: false },
  coffee: { x: -18, y: -20, r: -6, s: 0.95, front: false },
};

let lenis = null;

async function mount(root) {
  const $ = (s) => root.querySelector(s);
  const $$ = (s) => [...root.querySelectorAll(s)];
  const cleanup = [];
  const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); cleanup.push(() => t.removeEventListener(ev, fn, o)); };
  const inEditor = Boolean(window.Shopify?.designMode);

  let data = { products: [] };
  try { data = JSON.parse($('[data-story-json]').textContent); } catch (e) { console.error('[paraamba] bad story JSON', e); }
  const products = data.products.filter((p) => p.variants?.length).map(withPack);
  const N = products.length;
  const loader = $('.ps-loader');
  if (!N) { loader?.remove(); return () => {}; }

  // ---------- loader: wait for fonts + first pack image ----------
  const counter = { v: 0 };
  const setLoader = () => {
    const n = $('[data-loader-num]'); if (n) n.textContent = Math.round(counter.v);
    const b = $('.ps-loader__bar i'); if (b) b.style.transform = `scaleX(${counter.v / 100})`;
  };
  const loadTween = gsap.to(counter, { v: 90, duration: 1.8, ease: 'power2.out', onUpdate: setLoader });
  if (inEditor) loader?.remove();
  const firstImg = $('[data-pack="0"] img');
  await Promise.race([
    Promise.all([
      document.fonts.ready,
      firstImg && !firstImg.complete ? new Promise((r) => { firstImg.onload = firstImg.onerror = r; }) : null,
    ]),
    new Promise((r) => setTimeout(r, 4000)),
  ]);
  if (!root.isConnected) return () => {};

  // ---------- smooth scroll ----------
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!lenis && !inEditor) {
    lenis = new Lenis({ lerp: reduced ? 1 : 0.085, smoothWheel: !reduced, prevent: (n) => n.closest?.('[data-lenis-prevent], .cart-drawer, .menu-overlay') });
  }
  on(document, 'paraamba:overlay', (e) => (e.detail?.open ? lenis?.stop() : lenis?.start()));

  const steps = {
    hero: $('[data-step="hero"]'), man: $('[data-step="manifesto"]'), tour: $('[data-step="tour"]'),
    film: $('[data-step="film"]'), shop: $('[data-step="shop"]'), jh: $('[data-step="feature"]'), visit: $('[data-step="visit"]'),
  };
  const wordBlocks = $$('[data-words]').map((el) => ({ el, w: splitWords(el) }));
  const bgEl = $('.ps-bg'), decor = $('.ps-decor'), ring = $('.ps-ring'), stage = $('[data-stage]');
  const packs = $$('[data-pack]');
  const floaters = $$('[data-floater]').map((el) => ({ el, k: el.dataset.floater, o: 0 }));
  let mobile = innerWidth < 820;
  on(window, 'resize', () => { mobile = innerWidth < 820; layoutTour(); });

  // ---------- colour story ----------
  const CREAM = hex('#F4ECDD'), GREEN = hex('#16301F'), MAROON = hex('#4A0C17'), ESPRESSO = hex('#1C130D');
  const heroTints = products.map((p) => mixc(hex(p.pack.band), CREAM, 0.86));

  // ---------- hero UI ----------
  let active = -1;
  const heroBars = $$('[data-hero-bars] button');
  function setActive(i) {
    if (i === active) return;
    const dir = i > active ? 1 : -1; active = i;
    const p = products[i];
    const swap = $('[data-hero-swap]');
    swap.style.setProperty('--dir', dir); swap.classList.add('is-out');
    clearTimeout(setActive._t);
    setActive._t = setTimeout(() => {
      $('[data-hero-line]').textContent = p.line;
      $('[data-hero-name]').textContent = p.name;
      $('[data-hero-sub]').textContent = p.sub ? `${p.sub}${p.size ? ' · ' + p.size : ''}` : p.desc;
      swap.classList.remove('is-out');
    }, 260);
    $('[data-hero-price]').textContent = formatMoney(p.variant.price);
    $('[data-hero-link]').href = p.url;
    $('[data-hero-idx]').textContent = pad(i + 1);
    const wordEl = $('[data-hero-word]');
    wordEl.classList.add('is-out');
    setTimeout(() => { wordEl.textContent = p.name; wordEl.classList.remove('is-out'); }, 300);
    root.style.setProperty('--band', p.pack.band);
    root.style.setProperty('--accent', p.pack.accent);
    heroBars.forEach((b, j) => b.classList.toggle('is-on', j === i));
  }
  const scrollToHero = (i) => {
    const el = steps.hero, len = el.offsetHeight - innerHeight;
    const y = el.getBoundingClientRect().top + scrollY + (clamp(i, 0, N - 1) / Math.max(1, N - 1)) * len;
    lenis ? lenis.scrollTo(y, { duration: 1.4 }) : scrollTo({ top: y, behavior: 'smooth' });
  };
  heroBars.forEach((b, i) => on(b, 'click', () => scrollToHero(i)));
  async function handleAdd(btn, variantId) {
    btn.classList.add('is-loading');
    try { await addToCart(Number(variantId), 1); btn.classList.add('is-done'); setTimeout(() => btn.classList.remove('is-done'), 1400); }
    catch (e) { console.error(e); } finally { btn.classList.remove('is-loading'); }
  }
  const addBtn = $('[data-hero-add]');
  on(addBtn, 'click', () => handleAdd(addBtn, products[active].variant.id));
  $$('[data-add]').forEach((b) => on(b, 'click', (e) => { e.preventDefault(); handleAdd(b, b.dataset.add); }));

  // ---------- ingredient tour ----------
  const tourImg = $('[data-tour-img]');
  const tourFrame = $('[data-tour-frame]');
  const stops = $$('[data-stop]');
  const hotspots = $$('[data-hotspot]');
  const tour = { iw: 0, ih: 0, W: 0, H: 0 };
  function layoutTour() {
    if (!tourImg) return;
    const ratio = parseFloat(tourFrame.style.getPropertyValue('--ratio')) || (tourImg.naturalWidth / tourImg.naturalHeight) || 1.79;
    tour.W = innerWidth; tour.H = innerHeight;
    tour.iw = Math.max(tour.W, tour.H * ratio); tour.ih = tour.iw / ratio;
    tourImg.style.width = `${tour.iw}px`; tourImg.style.height = `${tour.ih}px`;
  }
  layoutTour();
  let stopIdx = -2;
  function setStop(i) {
    if (i === stopIdx) return;
    stopIdx = i;
    stops.forEach((el, j) => { el.classList.toggle('is-active', j === i); el.classList.toggle('is-past', j < i); });
    hotspots.forEach((el, j) => el.classList.toggle('is-active', j === i));
    $('[data-tour-intro]')?.classList.toggle('is-hidden', i >= 0);
    const el = stops[i];
    if (el) {
      const h3 = el.querySelector('h3'), hi = el.querySelector('[data-hi-line]');
      h3.textContent = h3.dataset.hi || h3.dataset.en;
      scramble(h3, h3.dataset.en, { duration: 1000 });
      if (hi) { hi.textContent = '·······'; scramble(hi, hi.dataset.hiLine, { duration: 1100 }); }
    }
    const num = $('[data-tour-num]'); if (num) num.textContent = pad(Math.max(1, i + 1));
  }
  function renderTour(p) {
    if (!tourImg || !stops.length) return;
    const states = [{ x: 50, y: 50, z: 100 }].concat(stops.map((s) => ({ x: +s.dataset.x, y: +s.dataset.y, z: +s.dataset.zoom })));
    const f = p * (states.length - 1);
    const k = Math.min(states.length - 2, Math.floor(f));
    const t = smooth(win(f - k, 0.15, 0.85));
    const A = states[k], B = states[k + 1];
    const fx = lerp(A.x, B.x, t) / 100 * tour.iw, fy = lerp(A.y, B.y, t) / 100 * tour.ih;
    const s = lerp(A.z, B.z, t) / 100;
    const zoomed = clamp((s - 1) / 0.6);
    const tx = tour.W * lerp(0.5, mobile ? 0.5 : 0.36, zoomed), ty = tour.H * lerp(0.5, mobile ? 0.34 : 0.5, zoomed);
    let X = tx - s * fx, Y = ty - s * fy;
    X = clamp(X, tour.W - s * tour.iw, 0); Y = clamp(Y, tour.H - s * tour.ih, 0);
    tourImg.style.transform = `translate3d(${X}px, ${Y}px, 0) scale(${s})`;
    hotspots.forEach((h, j) => {
      const st = states[j + 1];
      h.style.transform = `translate3d(${X + s * (st.x / 100) * tour.iw}px, ${Y + s * (st.y / 100) * tour.ih}px, 0)`;
    });
    setStop(Math.round(f) - 1);
    const bar = $('[data-tour-bar]'); if (bar) bar.style.transform = `scaleX(${p})`;
  }

  // ---------- ritual film (frames on canvas, or video) ----------
  const film = { canvas: $('[data-film-frames]'), video: $('.ps-film__video'), frames: [], count: 0, last: -1 };
  if (film.canvas) {
    const pattern = (mobile && film.canvas.dataset.mobileUrl) || film.canvas.dataset.url;
    film.count = +film.canvas.dataset.count;
    const digits = (pattern.match(/\{n+\}/) || ['{nnn}'])[0].length - 2 || 3;
    const url = (i) => pattern.replace(/\{n+\}/, String(i + 1).padStart(Math.max(digits, 3), '0'));
    film.ctx = film.canvas.getContext('2d');
    // load every 8th frame first so scrubbing works immediately, then fill in the rest
    const order = [];
    for (let step = 8; step >= 1; step = step >> 1) for (let i = 0; i < film.count; i += step) if (!order.includes(i)) order.push(i);
    let q = 0;
    const next = () => {
      if (q >= order.length || !root.isConnected) return;
      const i = order[q++]; const img = new Image();
      img.decoding = 'async'; img.src = url(i);
      img.onload = () => { film.frames[i] = img; next(); };
      img.onerror = next;
    };
    for (let c = 0; c < 6; c++) next();
  }
  function drawFilm(p) {
    if (film.canvas) {
      const c = film.canvas, dpr = Math.min(devicePixelRatio, 2);
      if (c.width !== innerWidth * dpr) { c.width = innerWidth * dpr; c.height = innerHeight * dpr; film.last = -1; }
      let i = Math.round(p * (film.count - 1));
      if (i === film.last) return;
      let img = film.frames[i];
      for (let d = 1; !img && d < film.count; d++) img = film.frames[i - d] || film.frames[i + d];
      if (!img) return;
      film.last = i;
      const r = Math.max(c.width / img.width, c.height / img.height);
      const w = img.width * r, h = img.height * r;
      film.ctx.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
    } else if (film.video && film.video.duration) {
      const tt = p * (film.video.duration - 0.05);
      if (Math.abs(film.video.currentTime - tt) > 0.03) film.video.currentTime = tt;
    }
  }
  const ritualSteps = $$('[data-ritual-step]');
  let ritualStep = -1;

  // ---------- shop list ----------
  const float = $('.ps-float');
  const rows = $$('.ps-row');
  $$('[data-tab]').forEach((t) => on(t, 'click', () => {
    $$('[data-tab]').forEach((x) => x.classList.toggle('is-on', x === t));
    rows.forEach((r) => r.classList.toggle('is-hidden', t.dataset.tab !== '*' && r.dataset.type !== t.dataset.tab));
  }));
  const fl = { x: 0, y: 0, show: false, rot: 0 };
  rows.forEach((r) => {
    on(r, 'pointerenter', () => { if (r.dataset.img) float.src = r.dataset.img; fl.show = true; });
    on(r, 'pointerleave', () => { fl.show = false; });
  });

  // ---------- visit: open now (IST) ----------
  const openEl = $('[data-open]');
  if (openEl) {
    const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date()));
    const from = +openEl.dataset.from, to = +openEl.dataset.to, open = h >= from && h < to;
    const fmt = (x) => `${((x + 11) % 12) + 1} ${x < 12 || x === 24 ? 'am' : 'pm'}`;
    openEl.classList.toggle('is-open', open);
    openEl.querySelector('span').textContent = open ? `Open now · until ${fmt(to)} IST` : `Closed now · opens ${fmt(from)} IST`;
  }

  // ---------- pointer / cursor / click on the active pack ----------
  const pointer = { x: innerWidth / 2, y: innerHeight / 2 };
  const cursor = $('.ps-cursor'), cur = { ...pointer };
  let heroVisible = true;
  const overActivePack = () => {
    if (!heroVisible || active < 0) return false;
    const r = packs[active]?.querySelector('img')?.getBoundingClientRect();
    return r && pointer.x > r.left && pointer.x < r.right && pointer.y > r.top && pointer.y < r.bottom;
  };
  on(window, 'pointermove', (e) => {
    pointer.x = e.clientX; pointer.y = e.clientY;
    if (e.pointerType === 'mouse') cursor.classList.add('is-live');
    const label = e.target.closest?.('[data-cursor]')?.dataset.cursor || (overActivePack() && !e.target.closest('a,button') ? 'View' : '');
    cursor.classList.toggle('is-big', Boolean(label));
    cursor.firstElementChild.textContent = label;
  });
  on(window, 'click', (e) => {
    if (e.target.closest('a, button, input, .cart-drawer, .menu-overlay, .site-header')) return;
    if (overActivePack()) location.href = products[active].url;
  });

  // ---------- frame loop ----------
  const S = { intro: inEditor ? 1 : 0 };
  let lastF = 0, blur = 0;
  function frame(time) {
    const rr = root.getBoundingClientRect();
    const onScreen = rr.bottom > 0 && rr.top < innerHeight;
    root.classList.toggle('is-offscreen', !onScreen);
    document.body.classList.toggle('ps-past', rr.bottom <= 80);
    if (!onScreen) { delete document.body.dataset.tone; return; }

    const hero = progress(steps.hero), man = progress(steps.man), tourP = progress(steps.tour);
    const filmP = progress(steps.film), shop = progress(steps.shop), jh = progress(steps.jh), visit = progress(steps.visit);

    // hero slider (holds on each product)
    const f = hero.pin * (N - 1), fi = Math.floor(f);
    const F = Math.min(N - 1, fi + smooth(win(f - fi, 0.22, 0.78)));
    setActive(Math.round(F));
    heroVisible = hero.out < 0.6;
    const v = Math.abs(F - lastF); lastF = F;
    blur += (Math.min(v * 120, 8) - blur) * 0.25;
    const out = smooth(hero.out), intro = S.intro;
    stage.style.opacity = String(1 - win(hero.out, 0.3, 0.9));
    stage.style.visibility = hero.out >= 0.99 ? 'hidden' : '';
    packs.forEach((el, i) => {
      const d = F - i;
      if (Math.abs(d) > 2.2) { el.style.visibility = 'hidden'; return; }
      el.style.visibility = '';
      const p = pose(d, mobile);
      const bob = Math.sin(time * 1.1 + i) * 0.6;
      const sc = p.s * lerp(0.7, 1, intro);
      el.style.transform = `translate3d(${p.x}vw, ${p.y + bob - out * 60 + (1 - intro) * 20}vh, 0) translate(-50%, -50%) rotate(${p.r + Math.sin(time * 0.6 + i) * 0.8}deg) scale(${sc})`;
      el.style.filter = `blur(${(p.b + (Math.abs(d) < 0.5 ? blur : blur * 0.4)).toFixed(2)}px)`;
      el.style.zIndex = String(10 - Math.round(Math.abs(d) * 3));
    });
    // real ingredients orbit the active pack and burst outward on every change
    const frac = F - Math.floor(F);
    const burst = Math.sin(Math.PI * frac);
    const kinds = ingredientsFor(products[Math.round(F)]?.handle);
    const cx = mobile ? 50 : 58, cy = mobile ? 62 : 52, k = mobile ? 1.45 : 1;
    floaters.forEach((f, i) => {
      const sl = SLOTS[f.k] || SLOTS.gud;
      const want = kinds.includes(f.k) && burst < 0.85 ? 1 : 0;
      f.o += (want - f.o) * 0.12;
      const push = 1 + burst * 0.9 + out * 1.6;
      const x = cx + sl.x * k * push + Math.sin(time * 0.7 + i) * 0.8;
      const y = cy + sl.y * (mobile ? 1.2 : 1) * push + Math.cos(time * 0.9 + i * 2) * 1.2 - out * 40;
      const blurPx = burst * 6 + (sl.front ? 0 : 1.5);
      f.el.style.opacity = (f.o * intro).toFixed(3);
      f.el.style.visibility = f.o < 0.01 ? 'hidden' : '';
      f.el.style.zIndex = sl.front ? '20' : '1';
      f.el.style.filter = `blur(${blurPx.toFixed(2)}px) drop-shadow(0 18px 22px rgba(40,22,10,.25))`;
      f.el.style.transform = `translate3d(${x}vw, ${y}vh, 0) translate(-50%, -50%) rotate(${sl.r + burst * 35 * (i % 2 ? 1 : -1) + Math.sin(time * 0.5 + i) * 4}deg) scale(${sl.s * (0.85 + 0.15 * f.o) * lerp(0.6, 1, intro)})`;
    });

    decor.style.opacity = String((1 - win(hero.out, 0, 0.5)) * intro);
    decor.style.transform = `translateY(${-hero.out * 30}vh)`;
    ring.style.transform = `rotate(${hero.pin * -540 + time * 6}deg)`;

    // background colour story
    let bg = CREAM;
    const ai = Math.min(N - 1, Math.floor(F)), bi = Math.min(N - 1, ai + 1);
    bg = mixc(bg, mixc(heroTints[ai], heroTints[bi], F - ai), 1 - win(hero.out, 0, 0.6));
    bg = mixc(bg, GREEN, win(man.in, 0.35, 0.8));
    if (steps.tour) bg = mixc(bg, ESPRESSO, win(tourP.in, 0.3, 0.8));
    if (steps.film) bg = mixc(bg, ESPRESSO, win(filmP.in, 0.3, 0.8));
    bg = mixc(bg, GREEN, win(shop.in, 0.3, 0.8));
    if (steps.jh) bg = mixc(bg, MAROON, win(jh.in, 0.2, 0.7));
    bg = mixc(bg, GREEN, win(visit.in, 0.15, 0.6));
    bgEl.style.background = css(bg);
    const lum = (0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2]) / 255;
    document.body.dataset.tone = lum < 0.45 ? 'dark' : 'light';

    // word reveals
    wordBlocks.forEach(({ el, w }) => {
      const r = el.getBoundingClientRect();
      const p = clamp((innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.25));
      const lit = Math.round(p * w.length);
      w.forEach((x, i) => x.classList.toggle('is-lit', i < lit));
    });

    // tour + film
    if (steps.tour && tourP.in > 0 && tourP.out < 1) renderTour(tourP.pin);
    if (steps.film && filmP.in > 0 && filmP.out < 1) {
      drawFilm(filmP.pin);
      const st = Math.min(ritualSteps.length - 1, Math.floor(filmP.pin * ritualSteps.length));
      if (st !== ritualStep) { ritualSteps.forEach((el, i) => { el.classList.toggle('is-on', i === st); el.classList.toggle('is-done', i < st); }); ritualStep = st; }
      const secs = Math.round(filmP.pin * 300);
      const tEl = $('[data-timer]'); if (tEl) tEl.textContent = `${Math.floor(secs / 60)}:${pad(secs % 60)}`;
      const tb = $('[data-timer-bar]'); if (tb) tb.style.transform = `scaleX(${filmP.pin})`;
    }

    // feature photo: slow turn + rise
    const fm = $('[data-feature-media]');
    if (fm && jh.in > 0 && jh.out < 1) {
      fm.style.transform = `translate3d(0, ${(1 - smooth(jh.in)) * 40 - jh.out * 30}vh, 0) rotate(${lerp(-8, 6, jh.pin)}deg) scale(${lerp(0.9, 1.05, jh.pin)})`;
    }

    // floating menu photo + cursor
    const dx = pointer.x - fl.x;
    fl.x += dx * 0.12; fl.y += (pointer.y - fl.y) * 0.12;
    fl.rot += (clamp(dx * 0.05, -12, 12) - fl.rot) * 0.1;
    float.style.transform = `translate(${fl.x}px, ${fl.y}px) translate(-50%, -50%) rotate(${fl.rot}deg) scale(${fl.show ? 1 : 0.6})`;
    float.style.opacity = fl.show ? 1 : 0;
    cur.x += (pointer.x - cur.x) * 0.25; cur.y += (pointer.y - cur.y) * 0.25;
    cursor.style.transform = `translate(${cur.x}px, ${cur.y}px)`;
  }
  const tick = (time) => { lenis?.raf(time * 1000); frame(time); };
  gsap.ticker.lagSmoothing(0);
  gsap.ticker.add(tick);
  cleanup.push(() => gsap.ticker.remove(tick));

  // ---------- intro ----------
  loadTween.kill();
  if (!inEditor) {
    lenis?.stop();
    gsap.timeline()
      .to(counter, { v: 100, duration: 0.45, ease: 'power2.inOut', onUpdate: setLoader })
      .to(loader, { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, '+=0.1')
      .add(() => { loader?.remove(); lenis?.start(); }, '-=0.4')
      .to(S, { intro: 1, duration: 1.8, ease: 'expo.out' }, '-=0.8')
      .from(root.querySelectorAll('.ps-hero__info > *'), { y: 40, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.07 }, '<0.1');
  }
  root.classList.add('is-ready');
  return () => { cleanup.forEach((fn) => fn()); delete document.body.dataset.tone; };
}

// ---------- boot + theme editor support ----------
const mounted = new Map();
async function boot(el) { if (mounted.has(el)) return; mounted.set(el, null); mounted.set(el, await mount(el)); }
function teardown(el) { const d = mounted.get(el); if (typeof d === 'function') d(); mounted.delete(el); }
document.querySelectorAll('[data-paraamba-story]').forEach(boot);
document.addEventListener('shopify:section:load', (e) => e.target.querySelectorAll?.('[data-paraamba-story]').forEach(boot));
document.addEventListener('shopify:section:unload', (e) => e.target.querySelectorAll?.('[data-paraamba-story]').forEach(teardown));
