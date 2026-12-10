import type { Evidence, Finding, Flag, Ledger, LedgerRow, PriceLine, Reconciliation, Walk } from '../types.js';
import { verdictsFor } from './packs.js';

const cents = (n: number) => Math.round(n * 100);
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const SIGN: Record<string, number> = { discount: -1 };

export function buildLedger(walk: Walk): Ledger {
  const rowsByKey = new Map<string, LedgerRow>();
  for (const step of walk.steps) {
    for (const l of step.lines) {
      const key = `${l.kind}:${norm(l.label)}`;
      const existing = rowsByKey.get(key);
      if (existing) continue;
      rowsByKey.set(key, {
        label: l.label,
        kind: l.kind,
        amount: l.amount,
        currency: l.currency,
        firstStep: step.index,
        text: l.text,
        preselected: !!l.preselected,
        mandatory: l.mandatory !== false,
      });
    }
  }
  const first = walk.steps[0];
  const last = walk.steps[walk.steps.length - 1];
  const headlineLine = first?.lines.find((l) => l.kind === 'headline');
  const finalLines = last ? last.lines : [];
  const totalLine = [...finalLines].reverse().find((l) => l.kind === 'total');
  const itemLines = finalLines.filter((l) => l.kind !== 'total' && l.kind !== 'headline');
  const computedCents = itemLines.length
    ? itemLines.reduce((s, l) => s + (SIGN[l.kind] ?? 1) * cents(l.amount), 0)
    : null;
  const pageTotal = totalLine ? totalLine.amount : null;
  return {
    shopId: walk.shopId,
    currency: headlineLine?.currency ?? finalLines[0]?.currency ?? '',
    headline: headlineLine ? headlineLine.amount : null,
    quantity: walk.quantity,
    rows: [...rowsByKey.values()].sort((a, b) => a.firstStep - b.firstStep),
    computedTotal: computedCents === null ? null : computedCents / 100,
    pageTotal,
    reconciles: computedCents !== null && pageTotal !== null ? computedCents === cents(pageTotal) : null,
  };
}

const ev = (step: number, l: PriceLine, screenshot?: string): Evidence => ({ step, text: l.text, screenshot });

export function detectFlags(walk: Walk, ledger: Ledger): Flag[] {
  const flags: Flag[] = [];
  const shot = (i: number) => walk.steps.find((s) => s.index === i)?.screenshot;
  const stepLine = (row: LedgerRow) =>
    walk.steps.find((s) => s.index === row.firstStep)!.lines.find((l) => l.kind === row.kind && norm(l.label) === norm(row.label))!;

  for (const row of ledger.rows) {
    if (row.kind === 'fee' && row.mandatory && row.firstStep > 1) {
      flags.push({
        type: 'late_fee',
        message: `Mandatory fee "${row.label}" (${row.amount.toFixed(2)} ${row.currency}) first appears at step ${row.firstStep}, not on the first page.`,
        firstStep: row.firstStep,
        amount: row.amount,
        currency: row.currency,
        evidence: [ev(row.firstStep, stepLine(row), shot(row.firstStep))],
      });
    }
    if (row.kind === 'addon' && row.preselected) {
      flags.push({
        type: 'preselected_addon',
        message: `Paid add-on "${row.label}" (${row.amount.toFixed(2)} ${row.currency}) was pre-selected at step ${row.firstStep}.`,
        firstStep: row.firstStep,
        amount: row.amount,
        currency: row.currency,
        evidence: [ev(row.firstStep, stepLine(row), shot(row.firstStep))],
      });
    }
  }

  const last = walk.steps[walk.steps.length - 1];
  if (!last || ledger.headline === null) return flags;
  const finalLines = last.lines;
  const currencies = new Set(finalLines.map((l) => l.currency));
  const switched = [...currencies].some((c) => c !== ledger.currency);
  if (switched) {
    const l = finalLines.find((x) => x.currency !== ledger.currency)!;
    flags.push({
      type: 'currency_switch',
      message: `Headline shown in ${ledger.currency} but the final step is in ${[...currencies].join('/')}; headline and total cannot be compared directly.`,
      firstStep: last.index,
      evidence: [ev(last.index, l, last.screenshot)],
    });
  }

  const totalLine = [...finalLines].reverse().find((l) => l.kind === 'total');
  const effectiveTotal = ledger.pageTotal ?? ledger.computedTotal;
  const hasCharges = finalLines.some((l) => l.kind === 'fee' || l.kind === 'addon');

  if (ledger.pageTotal === null && hasCharges) {
    const feeLine = finalLines.find((l) => l.kind === 'fee' || l.kind === 'addon')!;
    flags.push({
      type: 'partitioned_no_allin',
      message: 'Price is shown only in parts on the final step; no all-in total is displayed.',
      firstStep: last.index,
      evidence: [ev(last.index, feeLine, last.screenshot)],
    });
  }

  if (ledger.reconciles === false && totalLine) {
    flags.push({
      type: 'arithmetic_mismatch',
      message: `Line items sum to ${ledger.computedTotal?.toFixed(2)} but the page total shows ${ledger.pageTotal?.toFixed(2)}.`,
      firstStep: last.index,
      amount: (ledger.pageTotal ?? 0) - (ledger.computedTotal ?? 0),
      evidence: [ev(last.index, totalLine, last.screenshot)],
    });
  }

  if (!switched && effectiveTotal !== null) {
    const excluded = finalLines
      .filter((l) => l.kind === 'tax' || l.kind === 'shipping')
      .reduce((s, l) => s + cents(l.amount), 0);
    const baseline = cents(ledger.headline) * walk.quantity;
    const excess = cents(effectiveTotal) - excluded - baseline;
    if (excess > 0) {
      const l = totalLine ?? finalLines.find((x) => x.kind === 'fee' || x.kind === 'addon') ?? finalLines[0];
      flags.push({
        type: 'total_exceeds_headline',
        message: `Final total ${effectiveTotal.toFixed(2)} exceeds headline ${ledger.headline.toFixed(2)} x ${walk.quantity} by ${(excess / 100).toFixed(2)} ${ledger.currency} (excluding tax and shipping).`,
        firstStep: last.index,
        amount: excess / 100,
        currency: ledger.currency,
        evidence: [ev(last.index, l, last.screenshot)],
      });
    }
  }
  return flags;
}

export function reconcile(walk: Walk): Reconciliation {
  const ledger = buildLedger(walk);
  const findings: Finding[] = detectFlags(walk, ledger).map((flag) => ({ flag, verdicts: verdictsFor(flag.type, walk.sector) }));
  return { ledger, findings };
}
