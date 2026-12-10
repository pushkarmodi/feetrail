import { esc, layout, money, PAY_BUTTON, type Q, type Site } from '../util.js';

interface Cfg {
  id: string;
  brand: string;
  product: string;
  price: number;
  /** Mandatory fee that first appears on the checkout page. */
  checkoutFee?: { label: string; amount: number };
  /** Paid add-on pre-ticked in the cart. */
  addon?: { label: string; amount: number };
}

const attrs = 'data-template="shopify-like" class="template-shop"';

function make(c: Cfg): Site {
  const cur = 'GBP';
  const addonOn = (q: Q) => (c.addon ? q.get('addon') !== '0' : false);
  return {
    id: c.id,
    render(path, q) {
      const qty = Math.max(1, parseInt(q.get('qty') ?? '1', 10) || 1);
      if (path === '/' || path === '/products/item') {
        return layout(c.product, `
<div class="product" data-product>
  <h1 class="product__title">${esc(c.product)}</h1>
  <div class="price"><span class="price-item price-item--regular">${money(c.price, cur)}</span></div>
  <form class="product-form" action="/${c.id}/cart" method="get">
    <label>Quantity <input type="number" name="qty" value="1" min="1"></label>
    <button type="submit" name="add" class="product-form__submit">Add to cart</button>
  </form>
</div>`, { brand: c.brand, htmlAttrs: attrs });
      }
      if (path === '/cart') {
        const addonRow = c.addon
          ? `<div class="cart-item cart-item--addon"><label><input type="checkbox" name="addon" value="1" data-price="${c.addon.amount}" ${addonOn(q) ? 'checked' : ''} onchange="location.search='?qty=${qty}&addon='+(this.checked?1:0)"> <span class="cart-item__name">${esc(c.addon.label)}</span> <span class="cart-item__price">+${money(c.addon.amount, cur)}</span></label></div>`
          : '';
        const sub = c.price * qty + (addonOn(q) ? c.addon!.amount : 0);
        return layout('Your cart', `
<h1>Your cart</h1>
<div class="cart__items"><div class="cart-item"><span class="cart-item__name">${esc(c.product)} x ${qty}</span> <span class="cart-item__price">${money(c.price * qty, cur)}</span></div>${addonRow}</div>
<p class="totals">Subtotal <span class="totals__subtotal-value">${money(sub, cur)}</span></p>
<form action="/${c.id}/checkout" method="get"><input type="hidden" name="qty" value="${qty}"><input type="hidden" name="addon" value="${addonOn(q) ? 1 : 0}">
<button type="submit" name="checkout" class="cart__checkout">Check out</button></form>`, { brand: c.brand, htmlAttrs: attrs });
      }
      if (path === '/checkout') {
        const rows: { name: string; amt: number }[] = [{ name: `${c.product} x ${qty}`, amt: c.price * qty }];
        if (addonOn(q)) rows.push({ name: c.addon!.label, amt: c.addon!.amount });
        if (c.checkoutFee) rows.push({ name: c.checkoutFee.label, amt: c.checkoutFee.amount });
        const total = rows.reduce((s, r) => s + r.amt, 0);
        return layout('Checkout', `
<h1>Checkout</h1>
<div class="order-summary">${rows.map((r) => `<div class="total-line"><span class="total-line__name">${esc(r.name)}</span> <span class="total-line__price">${money(r.amt, cur)}</span></div>`).join('')}
<div class="total-line total-line--total"><span class="total-line__name">Total</span> <span class="total-line__price" data-checkout-total>${money(total, cur)}</span></div></div>
<h2>Contact</h2><label>Email <input type="email" name="email" placeholder="you@example.com"></label>
${PAY_BUTTON('step__footer__continue-btn', 'data-pay')}`, { brand: c.brand, htmlAttrs: attrs });
      }
      return undefined;
    },
  };
}

export const templateFashion = make({ id: 'tpl-fashion', brand: 'Northline Apparel', product: 'Wool scarf', price: 40, checkoutFee: { label: 'Processing fee', amount: 2.5 } });
export const templateGadgets = make({ id: 'tpl-gadgets', brand: 'Voltbox Gadgets', product: 'Bluetooth speaker', price: 25, addon: { label: 'Extended warranty', amount: 6 } });
