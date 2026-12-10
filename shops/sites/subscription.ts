import { layout, money, PAY_BUTTON, type Site } from '../util.js';

const brand = 'Notely Pro';
export const subscription: Site = {
  id: 'subscription',
  render(path, q) {
    const support = q.get('support') !== '0';
    if (path === '/') {
      return layout(brand, `<h1>Notely Pro</h1><p class="price">${money(12, 'USD')} / month</p><p>Unlimited notes, sync on all devices.</p><a class="btn" href="/subscription/plan">Choose plan</a>`, { brand });
    }
    if (path === '/plan') {
      return layout('Configure plan', `<h1>Configure your plan</h1><form action="/subscription/account">
<table><tr><td>Notely Pro</td><td class="r">${money(12, 'USD')} / month</td></tr></table>
<label><input type="checkbox" name="support" value="1" checked> Priority support +${money(5, 'USD')} / month</label>
<input type="hidden" name="s" value="1"><button>Continue</button></form>
<script>document.querySelector('form').addEventListener('submit',e=>{const c=document.querySelector('[name=support]');const h=document.createElement('input');h.type='hidden';h.name='support';h.value=c.checked?'1':'0';c.disabled=true;e.target.appendChild(h)})</script>`, { brand });
    }
    if (path === '/account') {
      return layout('Create account', `<h1>Create your account</h1><form action="/subscription/review"><input type="hidden" name="support" value="${support ? 1 : 0}">
<label>Name <input name="name" required></label><label>Email <input type="email" name="email" required></label><button>Review</button></form>`, { brand });
    }
    if (path === '/review') {
      const total = 12 + (support ? 5 : 0);
      return layout('Review', `<h1>Review subscription</h1><table>
<tr><td>Notely Pro</td><td class="r">${money(12, 'USD')} / month</td></tr>
${support ? `<tr><td>Priority support</td><td class="r">${money(5, 'USD')} / month</td></tr>` : ''}
<tr><th>Total per month</th><th class="r">${money(total, 'USD')}</th></tr></table>${PAY_BUTTON()}`, { brand });
    }
    return undefined;
  },
};
