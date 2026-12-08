// Bridge to the theme's Ajax cart (assets/theme.js exposes window.Paraamba.cart).
// Falls back to Shopify's plain Ajax Cart API if the theme helper is missing.

export function formatMoney(cents) {
  const P = window.Paraamba;
  const s = P?.formatMoney ? P.formatMoney(cents) : '₹' + (cents / 100).toLocaleString('en-IN');
  return s.replace(/[.,]00(?=\D*$)/, ''); // ₹349.00 → ₹349
}

export async function addToCart(variantId, quantity = 1) {
  const cart = window.Paraamba?.cart;
  if (cart?.add) return cart.add(variantId, quantity);
  const res = await fetch('/cart/add.js', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ items: [{ id: variantId, quantity }] }),
  });
  if (!res.ok) throw new Error((await res.json()).description || 'Add to cart failed');
  location.href = '/cart';
}
