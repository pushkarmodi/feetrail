import { useState } from 'react';
import { createRoot } from 'react-dom/client';

interface Cfg {
  brand: string;
  product: string;
  price: number;
  cur: string;
  fee: number;
  /** true: fee is shown from the first screen and included in the headline. */
  feeIncluded: boolean;
}
declare global { interface Window { __SHOP: Cfg } }

const m = (n: number, c: string) => `${c}${n.toFixed(2)}`;

function App({ cfg }: { cfg: Cfg }) {
  const [screen, setScreen] = useState(0);
  const [qty, setQty] = useState(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const c = cfg.cur;
  const base = cfg.feeIncluded ? cfg.price - cfg.fee : cfg.price;
  const next = (s: number) => <button className="btn" onClick={() => setScreen(s)}>Continue</button>;
  return (
    <div>
      {screen === 0 && (
        <section>
          <h1>{cfg.product}</h1>
          <p className="price">{m(cfg.price, c)}{cfg.feeIncluded && <span className="muted"> total, includes {m(cfg.fee, c)} booking fee</span>}</p>
          <label>Quantity <input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, +e.target.value || 1))} /></label>
          <button onClick={() => setScreen(1)}>Add to cart</button>
        </section>
      )}
      {screen === 1 && (
        <section>
          <h1>Cart</h1>
          <table><tbody><tr><td>{cfg.product} x {qty}</td><td className="r">{m(base * qty, c)}</td></tr>
          {cfg.feeIncluded && <tr><td>Booking fee (included)</td><td className="r">{m(cfg.fee * qty, c)}</td></tr>}</tbody></table>
          {next(2)}
        </section>
      )}
      {screen === 2 && (
        <section>
          <h1>Your details</h1>
          <label>Name <input value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label>Email <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <button disabled={!name || !email} onClick={() => setScreen(3)}>Review order</button>
        </section>
      )}
      {screen === 3 && (
        <section>
          <h1>Review order</h1>
          <table><tbody>
            <tr><td>{cfg.product} x {qty}</td><td className="r">{m(base * qty, c)}</td></tr>
            <tr><td>{cfg.feeIncluded ? 'Booking fee (included)' : 'Convenience fee'}</td><td className="r">{m(cfg.fee * qty, c)}</td></tr>
            <tr><th>Order total</th><th className="r">{m((base + cfg.fee) * qty, c)}</th></tr>
          </tbody></table>
          <button className="pay-btn" onClick={(e) => ((e.target as HTMLButtonElement).textContent = 'Sandbox: no payment taken')}>Pay now</button>
        </section>
      )}
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App cfg={window.__SHOP} />);
