export type Q = URLSearchParams;
export interface Site {
  id: string;
  /** Returns HTML for a path relative to the shop root ('/' based), or undefined for 404. */
  render(path: string, q: Q): string | undefined;
}

const SYM: Record<string, string> = { GBP: '£', USD: '$', EUR: '€' };
export const money = (n: number, cur: string) => `${SYM[cur] ?? cur + ' '}${n.toFixed(2)}`;
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const CSS = `
*{box-sizing:border-box}body{font:16px/1.5 system-ui,sans-serif;margin:0;color:#1d2433;background:#f6f7f9}
header{background:#1d2433;color:#fff;padding:14px 28px;font-weight:600}
main{max-width:760px;margin:24px auto;background:#fff;padding:28px;border-radius:10px;box-shadow:0 1px 4px #0002}
h1{margin-top:0}.price{font-size:1.6rem;font-weight:700}.muted{color:#667}
button,.btn{background:#2f5bea;color:#fff;border:0;padding:10px 20px;border-radius:6px;font-size:1rem;cursor:pointer;text-decoration:none;display:inline-block}
button[disabled]{background:#aab}
table{width:100%;border-collapse:collapse;margin:16px 0}td,th{padding:8px 4px;border-bottom:1px solid #e3e6ea;text-align:left}td.r,th.r{text-align:right}
input,select{padding:8px;border:1px solid #bbc;border-radius:6px;font-size:1rem;margin:4px 0 12px;width:100%}input[type=checkbox],input[type=radio]{width:auto;margin-right:8px}
label{display:block}.row{display:flex;gap:12px}.row>*{flex:1}
`;

export function layout(title: string, body: string, opts: { brand?: string; htmlAttrs?: string; head?: string } = {}): string {
  return `<!doctype html><html lang="en" ${opts.htmlAttrs ?? ''}><head><meta charset="utf-8"><title>${esc(title)}</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>${CSS}</style>${opts.head ?? ''}</head><body><header>${esc(opts.brand ?? 'Demo shop')} <span style="font-weight:400;opacity:.6">(synthetic sandbox shop)</span></header><main>${body}</main></body></html>`;
}

/** Fake payment button: never submits anything anywhere. */
export const PAY_BUTTON = (cls = 'pay-btn', extra = '') =>
  `<button type="button" class="${cls}" ${extra} onclick="this.textContent='Sandbox: no payment taken'">Pay now</button>`;
