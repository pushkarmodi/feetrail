import fs from 'node:fs';
import path from 'node:path';
import { SHOPS } from '../../shops/registry.js';
import { reconcile } from '../reconcile/reconcile.js';
import { DISCLAIMER, JURISDICTIONS } from '../reconcile/packs.js';
import type { Walk } from '../types.js';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const results = JSON.parse(fs.readFileSync('bench/results.json', 'utf8'));
const out = 'report';
fs.mkdirSync(path.join(out, 'img'), { recursive: true });

function shopSection(walkerDir: string, label: string): string {
  return SHOPS.map((shop) => {
    const f = path.join(walkerDir, `${shop.id}.json`);
    const walk: Walk | null = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
    let body = '';
    if (!walk || !walk.steps.length) {
      body = `<p class="bad">Not walked by ${label}: ${esc(walk?.stopReason ?? 'no walk recorded')}</p>`;
    } else {
      const r = reconcile(walk);
      const rows = r.ledger.rows.map((x) => `<tr><td>${esc(x.label)}</td><td>${x.kind}${x.preselected ? ' (pre-selected)' : ''}</td><td class="r">${x.amount.toFixed(2)} ${x.currency}</td><td>step ${x.firstStep}</td><td><code>${esc(x.text)}</code></td></tr>`).join('');
      const shots = walk.steps.filter((s) => s.screenshot).map((s) => {
        const dest = `img/${label}-${shop.id}-step${s.index}.png`;
        fs.copyFileSync(s.screenshot!, path.join(out, dest));
        return `<figure><img src="${dest}" alt="step ${s.index}"><figcaption>Step ${s.index}: ${esc(s.title)}</figcaption></figure>`;
      }).join('');
      const findings = r.findings.map((fd) => `<tr><td><b>${fd.flag.type}</b><br>${esc(fd.flag.message)}<br><code>${esc(fd.flag.evidence[0]?.text ?? '')}</code></td>${fd.verdicts.map((v) => `<td title="${esc(v.basis)}">${v.status}</td>`).join('')}</tr>`).join('');
      body = `<p>${walk.completed ? 'Walk completed (stopped before payment).' : 'Walk incomplete.'} Ledger: computed ${r.ledger.computedTotal ?? 'n/a'}, page total ${r.ledger.pageTotal ?? 'n/a'}, reconciles: ${r.ledger.reconciles ?? 'n/a'}.</p>
<table><tr><th>Item</th><th>Kind</th><th class="r">Amount</th><th>First seen</th><th>DOM text</th></tr>${rows}</table>
<table><tr><th>Finding</th>${JURISDICTIONS.map((j) => `<th>${j}</th>`).join('')}</tr>${findings || `<tr><td colspan="5">No flags.</td></tr>`}</table><div class="shots">${shots}</div>`;
    }
    return `<section><h2>${shop.id} <small>${esc(shop.name)} - ${shop.sector} - ${esc(shop.tech)}${shop.control ? ' - CONTROL' : ''}</small></h2>${body}</section>`;
  }).join('');
}

const b = results.baseline;
const html = `<!doctype html><meta charset="utf-8"><title>FeeTrail report</title><style>
body{font:15px system-ui;max-width:1000px;margin:20px auto;color:#1d2433}table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #dde;padding:4px 8px;text-align:left;vertical-align:top}.r{text-align:right}
section{border-top:3px solid #2f5bea;margin-top:28px}small{font-weight:400;color:#667}.bad{color:#b00}.shots{display:flex;gap:8px;flex-wrap:wrap}figure{margin:0;width:31%}img{width:100%;border:1px solid #ccd}code{font-size:12px}</style>
<h1>FeeTrail report</h1><p><b>${DISCLAIMER}</b> All shops are synthetic sandbox shops. The baseline is our re-implementation of the scripted approach, not any vendor's product.</p>
<p>Generated ${results.generatedAt}. Agent walker status: <b>${results.agent.status === 'not_run' ? 'not run - ' + esc(results.agent.reason) : 'run'}</b>.</p>
<h2>Benchmark summary (from bench/results.json)</h2><table><tr><th>Metric</th><th>Scripted baseline</th></tr>
<tr><td>Shops fully walked</td><td>${b.shopsFullyWalked} of ${b.shopsTotal}</td></tr>
<tr><td>Seeded violations found</td><td>${b.seededFound} of ${b.seededViolations}</td></tr>
<tr><td>Flag recall / precision</td><td>${(b.recall * 100).toFixed(0)}% / ${(b.precision * 100).toFixed(0)}%</td></tr>
<tr><td>False flags on ${b.controlShops} control shops</td><td>${b.falseFlagsOnControls}</td></tr>
<tr><td>Ledger total equals page total</td><td>${b.reconciledWalks} of ${b.walksWithPageTotal} walks</td></tr></table>
<h1>Per shop: scripted baseline</h1>${shopSection('bench/walks/baseline', 'baseline')}`;
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log('wrote report/index.html');
