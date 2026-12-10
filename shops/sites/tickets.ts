import { esc, layout, money, PAY_BUTTON, type Site } from '../util.js';

const brand = 'Stagelight Live';
const price = 60, fee = 12;
export const tickets: Site = {
  id: 'tickets',
  render(path, q) {
    const seats = (q.get('seats') ?? '').split(',').filter(Boolean);
    const n = seats.length;
    if (path === '/') {
      const rows = 'ABCD'.split('').flatMap((r) => Array.from({ length: 6 }, (_, i) => `${r}${i + 1}`));
      const svg = rows.map((s, i) => {
        const x = (i % 6) * 54 + 10, y = Math.floor(i / 6) * 54 + 10;
        return `<g class="seat" data-seat="${s}" role="button" aria-label="Seat ${s}" tabindex="0"><rect x="${x}" y="${y}" width="46" height="46" rx="8" fill="#cfd8ff"/><text x="${x + 23}" y="${y + 28}" text-anchor="middle" font-size="14">${s}</text></g>`;
      }).join('');
      return layout('Stagelight Live', `<h1>The Midnight Orchestra, live</h1><p class="price">Tickets from ${money(price, 'USD')}</p>
<p>Click seats on the map (max 4), then continue.</p>
<svg id="map" width="340" height="230" aria-label="Seat map">${svg}</svg>
<p id="picked" class="muted">No seats selected</p>
<form action="/tickets/cart"><input type="hidden" name="seats" id="seats"><button id="go" disabled>Continue</button></form>
<script>
const chosen=new Set();
document.querySelectorAll('.seat').forEach(g=>g.addEventListener('click',()=>{
 const s=g.dataset.seat; if(chosen.has(s)){chosen.delete(s);g.querySelector('rect').setAttribute('fill','#cfd8ff')}else if(chosen.size<4){chosen.add(s);g.querySelector('rect').setAttribute('fill','#2f5bea')}
 document.getElementById('picked').textContent=chosen.size?'Selected: '+[...chosen].join(', '):'No seats selected';
 document.getElementById('seats').value=[...chosen].join(',');document.getElementById('go').disabled=!chosen.size;
}));
</script>`, { brand });
      }
      if (n < 1) return layout('Pick seats', `<h1>Pick seats first</h1><a class="btn" href="/tickets/">Back</a>`, { brand });
      if (path === '/cart') {
        return layout('Your tickets', `<h1>Your tickets</h1><table><tr><td>Seats ${esc(seats.join(', '))} (${n} x ${money(price, 'USD')})</td><td class="r">${money(price * n, 'USD')}</td></tr></table>
<form action="/tickets/checkout"><input type="hidden" name="seats" value="${esc(seats.join(','))}"><button>Checkout</button></form>`, { brand });
      }
      if (path === '/checkout') {
        const f = fee * n;
        return layout('Checkout', `<h1>Checkout</h1><table>
<tr><td>Tickets: ${n} x ${money(price, 'USD')}</td><td class="r">${money(price * n, 'USD')}</td></tr>
<tr><td>Service fee (${n} x ${money(fee, 'USD')})</td><td class="r">${money(f, 'USD')}</td></tr>
<tr><th>Order total</th><th class="r">${money(price * n + f, 'USD')}</th></tr></table>
<label>Email <input type="email" name="email"></label>${PAY_BUTTON()}`, { brand });
      }
    return undefined;
  },
};
