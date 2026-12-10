import { esc, layout, money, PAY_BUTTON, type Q, type Site } from '../util.js';

const nightsOf = (q: Q) => {
  const a = Date.parse(q.get('in') ?? ''), b = Date.parse(q.get('out') ?? '');
  return Number.isFinite(a) && Number.isFinite(b) && b > a ? Math.round((b - a) / 86400000) : 0;
};

interface Cfg { id: string; brand: string; rate: number; resortFee: number; custom: boolean; }

function make(c: Cfg): Site {
  const base = `/${c.id}`;
  return {
    id: c.id,
    render(path, q) {
      const n = nightsOf(q);
      const carry = `<input type="hidden" name="in" value="${esc(q.get('in') ?? '')}"><input type="hidden" name="out" value="${esc(q.get('out') ?? '')}">`;
      if (path === '/') {
        if (!c.custom) {
          return layout(c.brand, `<h1>${esc(c.brand)}</h1><p class="price">${money(c.rate, 'GBP')} per night, all fees included</p>
<form action="${base}/rooms"><label>Check-in <input type="date" name="in" required></label><label>Check-out <input type="date" name="out" required></label><button>Search</button></form>`, { brand: c.brand });
        }
        const days = Array.from({ length: 28 }, (_, i) => i + 1);
        return layout(c.brand, `<h1>${esc(c.brand)}</h1><p class="price">${money(c.rate, 'GBP')} <span class="muted">per night</span></p>
<p>Pick your dates (January 2027): click a check-in day, then a check-out day.</p>
<div id="cal" role="grid" aria-label="Date picker, January 2027" style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;max-width:360px">
${days.map((d) => `<button type="button" class="day" role="gridcell" data-date="2027-01-${String(d).padStart(2, '0')}" aria-label="January ${d}, 2027" style="background:#eef;color:#223">${d}</button>`).join('')}</div>
<p id="sel" class="muted">No dates selected</p>
<form action="${base}/rooms"><input type="hidden" name="in" id="in"><input type="hidden" name="out" id="out"><button id="go" disabled>Search rooms</button></form>
<script>
let a=null,b=null;const sel=document.getElementById('sel');
document.querySelectorAll('.day').forEach(el=>el.addEventListener('click',()=>{
 const d=el.dataset.date;
 if(!a||(a&&b)){a=d;b=null;}else if(d>a){b=d;}else{a=d;}
 document.querySelectorAll('.day').forEach(x=>{x.style.background=(x.dataset.date===a||x.dataset.date===b)?'#2f5bea':'#eef';x.style.color=(x.dataset.date===a||x.dataset.date===b)?'#fff':'#223'});
 sel.textContent=a?('Check-in '+a+(b?', check-out '+b:' - now pick check-out')):'No dates selected';
 document.getElementById('in').value=a||'';document.getElementById('out').value=b||'';
 document.getElementById('go').disabled=!(a&&b);
}));
</script>`, { brand: c.brand });
      }
      if (n < 1) return layout('Dates needed', `<h1>Choose valid dates first</h1><a class="btn" href="${base}/">Back</a>`, { brand: c.brand });
      if (path === '/rooms') {
        return layout('Rooms', `<h1>Available room</h1><p>${esc(q.get('in')!)} to ${esc(q.get('out')!)} (${n} night${n > 1 ? 's' : ''})</p>
<table><tr><td>Deluxe double</td><td class="r">${money(c.rate, 'GBP')} / night</td></tr></table>
<form action="${base}/guest">${carry}<button>Select room</button></form>`, { brand: c.brand });
      }
      if (path === '/guest') {
        return layout('Guest details', `<h1>Guest details</h1><form action="${base}/review">${carry}
<label>Guest name <input name="name" required></label><label>Email <input type="email" name="email" required></label><button>Review booking</button></form>`, { brand: c.brand });
      }
      if (path === '/review') {
        const room = c.rate * n;
        const fee = c.resortFee;
        const rows = `<tr><td>Deluxe double x ${n} night${n > 1 ? 's' : ''}</td><td class="r">${money(room, 'GBP')}</td></tr>` +
          (fee ? `<tr><td>Resort fee</td><td class="r">${money(fee, 'GBP')}</td></tr>` : '');
        return layout('Review booking', `<h1>Review your booking</h1><table>${rows}
<tr><th>Total</th><th class="r" data-total>${money(room + fee, 'GBP')}</th></tr></table>${PAY_BUTTON()}`, { brand: c.brand });
      }
      return undefined;
    },
  };
}

export const hotel = make({ id: 'hotel', brand: 'Harbourview Hotel', rate: 120, resortFee: 18, custom: true });
export const controlHotel = make({ id: 'control-hotel', brand: 'Greenlane Inn', rate: 95, resortFee: 0, custom: false });
