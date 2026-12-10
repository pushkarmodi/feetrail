import { esc, layout, money, PAY_BUTTON, type Site } from '../util.js';

const brand = 'Paperleaf Books';
export const htmlBooks: Site = {
  id: 'html-books',
  render(path, q) {
    const qty = Math.max(1, parseInt(q.get('qty') ?? '1', 10) || 1);
    const price = 15;
    if (path === '/') {
      return layout('Paperleaf Books', `<h1>The Salt Road (paperback)</h1><p class="price">${money(price, 'GBP')}</p>
<form action="/html-books/basket.html"><label>Copies <input name="qty" type="number" value="1" min="1"></label><button>Add to basket</button></form>`, { brand });
    }
    if (path === '/basket.html') {
      return layout('Basket', `<h1>Basket</h1><table><tr><td>The Salt Road x ${qty}</td><td class="r">${money(price * qty, 'GBP')}</td></tr></table>
<a class="btn" href="/html-books/details.html?qty=${qty}">Continue</a>`, { brand });
    }
    if (path === '/details.html') {
      return layout('Your details', `<h1>Your details</h1><form action="/html-books/review.html"><input type="hidden" name="qty" value="${qty}">
<label>Full name <input name="name" required></label><label>Address <input name="addr" required></label><button>Review order</button></form>`, { brand });
    }
    if (path === '/review.html') {
      return layout('Review order', `<h1>Review your order</h1><table>
<tr><td>The Salt Road x ${qty}</td><td class="r">${money(price * qty, 'GBP')}</td></tr>
<tr><td>Handling charge</td><td class="r">${money(1.99, 'GBP')}</td></tr></table>
<p class="muted">Charges are itemised above.</p>${PAY_BUTTON()}`, { brand });
    }
    return undefined;
  },
};
