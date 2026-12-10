import fs from 'node:fs';
import path from 'node:path';
import { startShops } from '../shops/server.js';
import { SHOPS } from '../shops/registry.js';
import { runBaseline } from '../src/baseline/run.js';
import { reconcile } from '../src/reconcile/reconcile.js';
import config from '../config.json' with { type: 'json' };
import truthFile from './truth.json' with { type: 'json' };
import type { FlagType, Walk } from '../src/types.js';

const truth = new Map(truthFile.shops.map((s) => [s.id, s]));
const SEEDED: FlagType[] = ['late_fee', 'preselected_addon'];

export interface Metrics {
  shopsTotal: number;
  shopsFullyWalked: number;
  truthFlags: number;
  predictedFlags: number;
  truePositives: number;
  recall: number | null;
  precision: number | null;
  seededViolations: number;
  seededFound: number;
  controlShops: number;
  falseFlagsOnControls: number;
  reconciledWalks: number;
  walksWithPageTotal: number;
  arithmeticConsistency: number | null;
  perShop: Record<string, { completed: boolean; stopReason: string; expected: string[]; found: string[]; reconciles: boolean | null }>;
}

const ratio = (a: number, b: number) => (b === 0 ? null : a / b);

export function evaluate(walks: Walk[]): Metrics {
  const m: Metrics = {
    shopsTotal: SHOPS.length, shopsFullyWalked: 0, truthFlags: 0, predictedFlags: 0, truePositives: 0, recall: null, precision: null,
    seededViolations: 0, seededFound: 0, controlShops: SHOPS.filter((s) => s.control).length, falseFlagsOnControls: 0,
    reconciledWalks: 0, walksWithPageTotal: 0, arithmeticConsistency: null, perShop: {},
  };
  for (const shop of SHOPS) {
    const t = truth.get(shop.id)!;
    const walk = walks.find((w) => w.shopId === shop.id);
    const expected = t.expectedFlags as FlagType[];
    m.truthFlags += expected.length;
    m.seededViolations += expected.filter((f) => SEEDED.includes(f)).length;
    if (!walk) { m.perShop[shop.id] = { completed: false, stopReason: 'no walk', expected, found: [], reconciles: null }; continue; }
    const r = walk.steps.length ? reconcile(walk) : null;
    const found = [...new Set((r?.findings ?? []).map((f) => f.flag.type))];
    if (walk.completed) m.shopsFullyWalked++;
    m.predictedFlags += found.length;
    const tp = found.filter((f) => expected.includes(f));
    m.truePositives += tp.length;
    m.seededFound += tp.filter((f) => SEEDED.includes(f)).length;
    if (shop.control) m.falseFlagsOnControls += found.length;
    if (walk.completed && r) {
      if (r.ledger.reconciles !== null) { m.walksWithPageTotal++; if (r.ledger.reconciles) m.reconciledWalks++; }
    }
    m.perShop[shop.id] = { completed: walk.completed, stopReason: walk.stopReason, expected, found, reconciles: r?.ledger.reconciles ?? null };
  }
  m.recall = ratio(m.truePositives, m.truthFlags);
  m.precision = ratio(m.truePositives, m.predictedFlags);
  m.arithmeticConsistency = ratio(m.reconciledWalks, m.walksWithPageTotal);
  return m;
}

export function loadWalks(dir: string): Walk[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Walk);
}

const pct = (n: number | null) => (n === null ? 'n/a' : `${(n * 100).toFixed(0)}%`);

async function main() {
  const server = await startShops();
  await runBaseline();
  server.close();
  const baseline = evaluate(loadWalks('bench/walks/baseline'));

  const agentRoot = 'bench/walks/agent';
  const runDirs = fs.existsSync(agentRoot) ? fs.readdirSync(agentRoot).filter((d) => d.startsWith('run')).sort() : [];
  const agentRuns = runDirs.map((d) => evaluate(loadWalks(path.join(agentRoot, d))));
  const agent = agentRuns.length
    ? { status: 'run', runs: agentRuns }
    : { status: 'not_run', reason: process.env.ANTHROPIC_API_KEY ? 'agent walker (M4) not run yet' : 'ANTHROPIC_API_KEY was not set; M4 (agent walker) was not built or run' };

  const results = {
    generatedAt: new Date().toISOString(),
    config: { stepBudget: config.stepBudget, agentRuns: config.agentRuns, shops: SHOPS.length },
    notes: ['Shops are synthetic.', 'Baseline is our re-implementation of the scripted-walker approach, not DripAnalyser or any product.'],
    baseline,
    agent,
  };
  fs.writeFileSync('bench/results.json', JSON.stringify(results, null, 2));

  console.log('\nHead-to-head (12 synthetic shops)');
  console.log('metric'.padEnd(38) + 'scripted baseline'.padEnd(20) + 'FeeTrail agent');
  const rows: [string, string, string][] = [
    ['shops fully walked', `${baseline.shopsFullyWalked}/${baseline.shopsTotal}`, ''],
    ['flag recall (vs truth.json)', pct(baseline.recall), ''],
    ['flag precision', pct(baseline.precision), ''],
    ['seeded violations found', `${baseline.seededFound}/${baseline.seededViolations}`, ''],
    ['false flags on 3 control shops', String(baseline.falseFlagsOnControls), ''],
    ['ledger total == page total', `${baseline.reconciledWalks}/${baseline.walksWithPageTotal}`, ''],
  ];
  for (const [a, b] of rows) console.log(a.padEnd(38) + b.padEnd(20) + (agent.status === 'run' ? '(see results.json)' : 'not run (no ANTHROPIC_API_KEY)'));
}

if (process.argv[1]?.endsWith('bench/run.ts')) await main();
