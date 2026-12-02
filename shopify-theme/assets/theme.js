document.addEventListener('DOMContentLoaded', () => {
  const cartDrawer = document.getElementById('CartDrawer');
  const cartTriggers = document.querySelectorAll('[data-cart-open]');
  const cartCloseBtns = document.querySelectorAll('[data-cart-close]');
  let lastCart = null;
  let cartVersion = 0;

  const openCart = () => {
    if (cartDrawer) {
      cartDrawer.classList.add('is-open');
      cartDrawer.setAttribute('aria-hidden', 'false');
    }
  };

  const closeCart = () => {
    if (cartDrawer) {
      cartDrawer.classList.remove('is-open');
      cartDrawer.setAttribute('aria-hidden', 'true');
    }
  };

  cartTriggers.forEach(btn => btn.addEventListener('click', openCart));
  cartCloseBtns.forEach(btn => btn.addEventListener('click', closeCart));

  const formatMoney = (cents) => `Rs. ${(cents / 100).toFixed(2)}`;

  const updateHeaderCount = (count) => {
    document.querySelectorAll('[data-cart-count]').forEach(el => {
      el.textContent = count;
    });
  };

  const applyOptimisticChange = (key, quantity) => {
    if (!lastCart) return;
    const idx = lastCart.items.findIndex(i => i.key === key);
    if (idx === -1) return;
    const item = lastCart.items[idx];
    const delta = quantity - item.quantity;
    if (quantity <= 0) {
      lastCart.total_price = Math.max(0, lastCart.total_price - item.final_line_price);
      lastCart.item_count = Math.max(0, lastCart.item_count - item.quantity);
      lastCart.items.splice(idx, 1);
    } else {
      const unitPrice = item.final_price || Math.round(item.final_line_price / item.quantity);
      item.quantity = quantity;
      item.final_line_price = unitPrice * quantity;
      lastCart.item_count = Math.max(0, lastCart.item_count + delta);
      lastCart.total_price = Math.max(0, lastCart.total_price + delta * unitPrice);
    }
    updateHeaderCount(lastCart.item_count);
    renderCartDrawer(lastCart);
  };

  const changeCartItem = async (key, quantity) => {
    const myVersion = ++cartVersion;
    applyOptimisticChange(key, quantity);

    try {
      const res = await fetch('/cart/change.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: key, quantity })
      });
      if (res.ok && myVersion === cartVersion) {
        const cart = await res.json();
        lastCart = cart;
        updateHeaderCount(cart.item_count);
        renderCartDrawer(cart);
      }
    } catch (err) {
      if (myVersion === cartVersion) {
        const cartRes = await fetch('/cart.js');
        if (cartRes.ok) {
          lastCart = await cartRes.json();
          updateHeaderCount(lastCart.item_count);
          renderCartDrawer(lastCart);
        }
      }
    }
  };

  const renderCartDrawer = (cart) => {
    lastCart = cart;
    const itemsEl = document.getElementById('CartDrawerItems');
    const subtotalEl = document.getElementById('CartDrawerSubtotal');
    if (subtotalEl) subtotalEl.textContent = formatMoney(cart.total_price);
    if (!itemsEl) return;

    if (cart.item_count === 0) {
      itemsEl.innerHTML = '<p style="color:var(--text-muted);">Your chai cart is empty.</p>';
      return;
    }

    itemsEl.innerHTML = cart.items.map(item => `
      <div class="cart-item" data-cart-row>
        ${item.image ? `<img class="cart-item__img" src="${item.image}" alt="${item.title}">` : ''}
        <div class="cart-item__body">
          <div class="cart-item__top">
            <div>
              <div class="cart-item__title">${item.product_title}</div>
              ${item.variant_title && item.variant_title !== 'Default Title' ? `<div class="cart-item__variant">${item.variant_title}</div>` : ''}
            </div>
            <button type="button" class="cart-remove-btn" data-cart-qty data-key="${item.key}" data-qty="0" aria-label="Remove item" title="Remove">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>
            </button>
          </div>
          <div class="cart-item__bottom">
            <div class="cart-qty-pill">
              <button type="button" data-cart-qty data-key="${item.key}" data-qty="${item.quantity - 1}" aria-label="Decrease quantity">&minus;</button>
              <span>${item.quantity}</span>
              <button type="button" data-cart-qty data-key="${item.key}" data-qty="${item.quantity + 1}" aria-label="Increase quantity">+</button>
            </div>
            <div class="cart-item__price">${formatMoney(item.final_line_price)}</div>
          </div>
        </div>
      </div>
    `).join('');

    itemsEl.querySelectorAll('[data-cart-qty]').forEach(btn => {
      btn.addEventListener('click', () => {
        changeCartItem(btn.dataset.key, parseInt(btn.dataset.qty, 10));
      });
    });
  };

  // Preload cart state in background
  fetch('/cart.js').then(r => r.ok ? r.json() : null).then(cart => {
    if (cart && cartVersion === 0) lastCart = cart;
  }).catch(() => {});

  // Bind initial server-rendered cart buttons
  document.querySelectorAll('#CartDrawerItems [data-cart-qty]').forEach(btn => {
    btn.addEventListener('click', () => {
      changeCartItem(btn.dataset.key, parseInt(btn.dataset.qty, 10));
    });
  });

  // AJAX Add to Cart
  document.querySelectorAll('form[action="/cart/add"]').forEach(form => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const myVersion = ++cartVersion;
      const submitBtn = form.querySelector('button[type="submit"]');
      const originalText = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Adding...';
      }

      const formData = new FormData(form);
      try {
        const res = await fetch('/cart/add.js', {
          method: 'POST',
          body: formData
        });
        if (res.ok) {
          const cartRes = await fetch('/cart.js');
          const cart = await cartRes.json();
          if (myVersion === cartVersion) {
            updateHeaderCount(cart.item_count);
            renderCartDrawer(cart);
          }
          openCart();
        }
      } catch (err) {
        form.submit();
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalText;
        }
      }
    });
  });
});
