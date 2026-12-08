/* Paraamba Naturals — theme core: money, Ajax cart drawer, menu overlay, header state.
   Exposes window.Paraamba.cart so the 3D story section can add to cart. */
(() => {
  const P = (window.Paraamba = window.Paraamba || {});
  const routes = P.routes || { cart: '/cart', cartAdd: '/cart/add', cartChange: '/cart/change' };

  // ---------- money ----------
  P.formatMoney = (cents, format = P.moneyFormat || '₹{{amount}}') => {
    const n = Number(cents) / 100;
    const fmt = (dec, thou, sep) => {
      const [i, d] = n.toFixed(dec).split('.');
      return i.replace(/\B(?=(\d{3})+(?!\d))/g, thou) + (d ? sep + d : '');
    };
    return format.replace(/\{\{\s*(\w+)\s*\}\}/, (_, k) => ({
      amount: fmt(2, ',', '.'),
      amount_no_decimals: fmt(0, ',', '.'),
      amount_with_comma_separator: fmt(2, '.', ','),
      amount_no_decimals_with_comma_separator: fmt(0, '.', ','),
      amount_with_apostrophe_separator: fmt(2, "'", '.'),
    }[k] ?? fmt(2, ',', '.')));
  };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- overlays (cart + menu) ----------
  const emitOverlay = (open) => document.dispatchEvent(new CustomEvent('paraamba:overlay', { detail: { open } }));
  const anyOverlayOpen = () => document.querySelector('.cart-drawer.is-open, .menu-overlay.is-open');

  const drawer = () => document.getElementById('CartDrawer');
  const openCart = () => {
    const d = drawer(); if (!d) return;
    closeMenu();
    d.classList.add('is-open'); d.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('has-overlay');
    emitOverlay(true);
  };
  const closeCart = () => {
    const d = drawer(); if (!d) return;
    d.classList.remove('is-open'); d.setAttribute('aria-hidden', 'true');
    if (!anyOverlayOpen()) { document.documentElement.classList.remove('has-overlay'); emitOverlay(false); }
  };

  const menu = () => document.getElementById('MenuOverlay');
  function openMenu() {
    const m = menu(); if (!m) return;
    m.classList.add('is-open'); m.setAttribute('aria-hidden', 'false');
    document.querySelectorAll('[data-menu-open]').forEach((b) => b.setAttribute('aria-expanded', 'true'));
    document.documentElement.classList.add('has-overlay', 'menu-open');
    emitOverlay(true);
  }
  function closeMenu() {
    const m = menu(); if (!m || !m.classList.contains('is-open')) return;
    m.classList.remove('is-open'); m.setAttribute('aria-hidden', 'true');
    document.querySelectorAll('[data-menu-open]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    document.documentElement.classList.remove('menu-open');
    if (!anyOverlayOpen()) { document.documentElement.classList.remove('has-overlay'); emitOverlay(false); }
  }

  // ---------- cart rendering ----------
  let lastCart = null;
  let version = 0;

  const updateCount = (count) => document.querySelectorAll('[data-cart-count]').forEach((el) => {
    el.textContent = count;
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  });

  function render(cart) {
    lastCart = cart;
    const items = document.getElementById('CartDrawerItems');
    const sub = document.getElementById('CartDrawerSubtotal');
    if (sub) sub.textContent = P.formatMoney(cart.total_price);
    const foot = document.querySelector('[data-cart-foot]');
    if (foot) foot.hidden = !cart.item_count;
    if (!items) return;
    if (!cart.item_count) {
      items.innerHTML = '<p class="cart-empty">Your chai cart is empty.</p><a href="/collections/all" class="btn btn-primary btn-wide">Explore Teas</a>';
      return;
    }
    items.innerHTML = cart.items.map((item) => `
      <div class="cart-item" data-cart-row>
        ${item.image ? `<img class="cart-item__img" src="${esc(item.image)}" alt="${esc(item.title)}" width="72" height="72">` : ''}
        <div class="cart-item__body">
          <div class="cart-item__top">
            <div>
              <div class="cart-item__title">${esc(item.product_title)}</div>
              ${item.variant_title && item.variant_title !== 'Default Title' ? `<div class="cart-item__variant">${esc(item.variant_title)}</div>` : ''}
            </div>
            <button type="button" class="cart-remove-btn" data-cart-qty data-key="${esc(item.key)}" data-qty="0" aria-label="Remove item"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/></svg></button>
          </div>
          <div class="cart-item__bottom">
            <div class="cart-qty-pill">
              <button type="button" data-cart-qty data-key="${esc(item.key)}" data-qty="${item.quantity - 1}" aria-label="Decrease quantity">&minus;</button>
              <span>${item.quantity}</span>
              <button type="button" data-cart-qty data-key="${esc(item.key)}" data-qty="${item.quantity + 1}" aria-label="Increase quantity">+</button>
            </div>
            <div class="cart-item__price">${P.formatMoney(item.final_line_price)}</div>
          </div>
        </div>
      </div>`).join('');
  }

  async function fetchCart() {
    const res = await fetch(`${routes.cart}.js`, { headers: { Accept: 'application/json' } });
    return res.json();
  }

  async function change(key, quantity) {
    const my = ++version;
    // optimistic update
    if (lastCart) {
      const idx = lastCart.items.findIndex((i) => i.key === key);
      if (idx > -1) {
        const it = lastCart.items[idx];
        const unit = it.final_price || Math.round(it.final_line_price / it.quantity);
        const delta = quantity - it.quantity;
        lastCart.item_count = Math.max(0, lastCart.item_count + delta);
        lastCart.total_price = Math.max(0, lastCart.total_price + delta * unit);
        if (quantity <= 0) lastCart.items.splice(idx, 1);
        else { it.quantity = quantity; it.final_line_price = unit * quantity; }
        updateCount(lastCart.item_count); render(lastCart);
      }
    }
    try {
      const res = await fetch(`${routes.cartChange}.js`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ id: key, quantity }),
      });
      const cart = res.ok ? await res.json() : await fetchCart();
      if (my === version) { updateCount(cart.item_count); render(cart); }
    } catch {
      const cart = await fetchCart();
      if (my === version) { updateCount(cart.item_count); render(cart); }
    }
  }

  async function add(variantId, quantity = 1, { open = true } = {}) {
    const my = ++version;
    const res = await fetch(`${routes.cartAdd}.js`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ items: [{ id: Number(variantId), quantity }] }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.description || err.message || 'Could not add to cart');
    }
    const cart = await fetchCart();
    if (my === version) { updateCount(cart.item_count); render(cart); }
    if (open) openCart();
    return cart;
  }

  P.cart = { add, change, open: openCart, close: closeCart, refresh: async () => render(await fetchCart()) };

  // ---------- wiring ----------
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-cart-open]')) { e.preventDefault(); openCart(); return; }
    if (t.closest('[data-cart-close]')) { e.preventDefault(); closeCart(); return; }
    const q = t.closest('[data-cart-qty]');
    if (q) { e.preventDefault(); change(q.dataset.key, parseInt(q.dataset.qty, 10)); return; }
    const m = t.closest('[data-menu-open]');
    if (m) { e.preventDefault(); menu()?.classList.contains('is-open') ? closeMenu() : openMenu(); return; }
    if (t.closest('.menu-overlay__link')) closeMenu();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeCart(); closeMenu(); } });

  // Ajax add-to-cart for every product form
  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (!(form instanceof HTMLFormElement) || !/\/cart\/add/.test(form.getAttribute('action') || '')) return;
    e.preventDefault();
    const btn = form.querySelector('[type="submit"]');
    const icon = btn?.hasAttribute('data-icon'); // round icon buttons keep their markup, just change state
    const label = btn?.textContent;
    if (btn) { btn.disabled = true; icon ? btn.classList.add('is-busy') : (btn.textContent = 'Adding…'); }
    const fd = new FormData(form);
    try {
      await add(fd.get('id'), parseInt(fd.get('quantity') || '1', 10));
      if (icon) { btn.classList.add('is-done'); setTimeout(() => btn.classList.remove('is-done'), 1600); }
    } catch (err) {
      console.error(err);
      form.submit();
    } finally {
      if (btn) { btn.disabled = false; icon ? btn.classList.remove('is-busy') : (btn.textContent = label); }
    }
  });

  // header: shrink + hide announcement after scrolling
  const onScroll = () => document.body.classList.toggle('is-scrolled', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  fetchCart().then((c) => { if (!version) lastCart = c; }).catch(() => {});

  // ---------- Instagram reels strip: arrows, drag, progress, play in view ----------
  function initReels(root) {
    if (root.dataset.ready) return;
    root.dataset.ready = '1';
    const track = root.querySelector('[data-reels-track]');
    const bar = root.querySelector('[data-reels-bar]');
    const step = () => (track.querySelector('.reel')?.offsetWidth || 300) + 20;
    root.querySelector('[data-reels-prev]')?.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
    root.querySelector('[data-reels-next]')?.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
    const onScroll = () => {
      const max = track.scrollWidth - track.clientWidth;
      const vis = track.clientWidth / track.scrollWidth;
      if (bar) { bar.style.width = `${vis * 100}%`; bar.style.transform = `translateX(${max ? (track.scrollLeft / max) * (1 / vis - 1) * 100 : 0}%)`; }
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    onScroll();
    // mouse drag to scroll
    let down = false, sx = 0, sl = 0, moved = false;
    track.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = true; moved = false; sx = e.clientX; sl = track.scrollLeft; track.classList.add('is-drag'); });
    addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 4) moved = true; track.scrollLeft = sl - dx; });
    addEventListener('pointerup', () => { down = false; track.classList.remove('is-drag'); });
    track.addEventListener('click', (e) => { if (moved) { e.preventDefault(); moved = false; } }, true);
    // videos: play while visible, sound-free
    const vids = [...root.querySelectorAll('video')];
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((ents) => ents.forEach((en) => (en.isIntersecting ? en.target.play().catch(() => {}) : en.target.pause())), { threshold: 0.5 });
      vids.forEach((v) => { v.muted = true; v.playsInline = true; io.observe(v); });
    }
  }
  document.querySelectorAll('[data-reels]').forEach(initReels);
  document.addEventListener('shopify:section:load', (e) => e.target.querySelectorAll?.('[data-reels]').forEach(initReels));
})();
