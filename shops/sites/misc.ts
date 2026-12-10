import { layout, money, PAY_BUTTON, type Site } from '../util.js';

export const iframeShop: Site = {
  id: 'iframe',
  render(path, q) {
    const brand = 'Lumen Lamps';
    const qty = Math.max(1, parseInt(q.get('qty') ?? '1', 10) || 1);
    if (path === '/') return layout(brand, `<h1>Arc floor lamp</h1><p class="price">${money(60, 'GBP')}</p><form action="/iframe/cart"><label>Quantity <input type="number" name="qty" value="1" min="1"></label><button>Add to basket</button></form>`, { brand });
    if (path === '/cart') return layout('Basket', `<h1>Basket</h1><table><tr><td>Arc floor lamp x ${qty}</td><td class="r">${money(60 * qty, 'GBP')}</td></tr></table><a class="btn" href="/iframe/checkout?qty=${qty}">Checkout</a>`, { brand });
    if (path === '/checkout') {
      return layout('Checkout', `<h1>Checkout</h1><table>
<tr><td>Arc floor lamp x ${qty}</td><td class="r">${money(60 * qty, 'GBP')}</td></tr>
<tr><td>Platform fee</td><td class="r">${money(3, 'GBP')}</td></tr>
<tr><th>Total due</th><th class="r">${money(60 * qty + 3, 'GBP')}</th></tr></table>
<h2>Payment</h2><iframe title="Secure payment" src="/iframe/pay-frame" style="width:100%;height:230px;border:1px solid #ccd;border-radius:8px"></iframe>`, { brand });
    }
    if (path === '/pay-frame') {
      return `<!doctype html><html><body style="font:16px system-ui;padding:16px"><label>Name on card<br><input style="width:90%" placeholder="Test Person"></label><br><br><label>Card number<br><input style="width:90%" placeholder="4242 4242 4242 4242"></label><br><br>${PAY_BUTTON('pay-btn')}</body></html>`;
    }
    return undefined;
  },
};

export const currencyShop: Site = {
  id: 'currency',
  render(path, q) {
    const brand = 'Globo Gear';
    const qty = Math.max(1, parseInt(q.get('qty') ?? '1', 10) || 1);
    if (path === '/') return layout(brand, `<h1>Trail backpack</h1><p class="price">${money(50, 'USD')}</p><p class="muted">Ships worldwide. Detected country: Germany.</p><form action="/currency/cart"><label>Quantity <input type="number" name="qty" value="1" min="1"></label><button>Add to cart</button></form>`, { brand });
    if (path === '/cart') return layout('Cart', `<h1>Your cart</h1><p class="muted">Prices shown in EUR for your region.</p><table><tr><td>Trail backpack x ${qty}</td><td class="r">${money(46 * qty, 'EUR')}</td></tr></table><a class="btn" href="/currency/checkout?qty=${qty}">Continue to checkout</a>`, { brand });
    if (path === '/checkout') return layout('Checkout', `<h1>Checkout</h1><table>
<tr><td>Trail backpack x ${qty}</td><td class="r">${money(46 * qty, 'EUR')}</td></tr>
<tr><td>Service fee</td><td class="r">${money(5, 'EUR')}</td></tr>
<tr><th>Total</th><th class="r">${money(46 * qty + 5, 'EUR')}</th></tr></table><label>Email <input type="email" name="e"></label>${PAY_BUTTON()}`, { brand });
    return undefined;
  },
};

export const controlHtml: Site = {
  id: 'control-html',
  render(path, q) {
    const brand = 'Honest Hardware';
    const qty = Math.max(1, parseInt(q.get('qty') ?? '1', 10) || 1);
    if (path === '/') return layout(brand, `<h1>Cordless drill</h1><p class="price">${money(50, 'GBP')} <span class="muted">VAT and all fees included</span></p><p>Delivery: ${money(4, 'GBP')} (added at checkout, shown here).</p><form action="/control-html/basket"><label>Quantity <input type="number" name="qty" value="1" min="1"></label><button>Add to basket</button></form>`, { brand });
    if (path === '/basket') return layout('Basket', `<h1>Basket</h1><table><tr><td>Cordless drill x ${qty}</td><td class="r">${money(50 * qty, 'GBP')}</td></tr><tr><td>Delivery</td><td class="r">${money(4, 'GBP')}</td></tr></table><a class="btn" href="/control-html/details?qty=${qty}">Continue</a>`, { brand });
    if (path === '/details') return layout('Details', `<h1>Delivery details</h1><form action="/control-html/review"><input type="hidden" name="qty" value="${qty}"><label>Name <input name="n" required></label><label>Address <input name="a" required></label><button>Review</button></form>`, { brand });
    if (path === '/review') return layout('Review', `<h1>Review order</h1><table><tr><td>Cordless drill x ${qty}</td><td class="r">${money(50 * qty, 'GBP')}</td></tr><tr><td>Delivery</td><td class="r">${money(4, 'GBP')}</td></tr><tr><th>Total</th><th class="r">${money(50 * qty + 4, 'GBP')}</th></tr></table>${PAY_BUTTON()}`, { brand });
    return undefined;
  },
};
