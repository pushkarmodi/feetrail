import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reconcile } from '../src/reconcile/reconcile.js';
import { verdictsFor, JURISDICTIONS } from '../src/reconcile/packs.js';
import type { PriceLine, Sector, Walk, LineKind } from '../src/types.js';

const L = (kind: LineKind, label: string, amount: number, extra: Partial<PriceLine> = {}, currency = 'GBP'): PriceLine => ({
  kind, label, amount, currency, text: `${label} ${amount}`, ...extra,
});
const walk = (steps: PriceLine[][], sector: Sector = 'retail', quantity = 1): Walk => ({
  shopId: 't', walker: 'agent', sector, quantity, completed: true, stopReason: 'test',
  steps: steps.map((lines, i) => ({ index: i + 1, url: `u${i}`, title: `s${i}`, lines })),
});
const types = (w: Walk) => reconcile(w).findings.map((f) => f.flag.type).sort();
const status = (w: Walk, type: string, j: string) =>
  reconcile(w).findings.find((f) => f.flag.type === type)!.verdicts.find((v) => v.jurisdiction === j)!.status;

const lateFee = walk([[L('headline', 'Room', 120)], [L('item', 'Room', 120)], [L('item', 'Room', 120), L('fee', 'Resort fee', 18), L('total', 'Total', 138)]], 'lodging');

test('compliant walk has no flags and reconciles', () => {
  const w = walk([[L('headline', 'Mug', 50)], [L('item', 'Mug', 50), L('total', 'Total', 50)]]);
  const r = reconcile(w);
  assert.equal(r.findings.length, 0);
  assert.equal(r.ledger.reconciles, true);
});

test('late fee flagged with first step and evidence', () => {
  const r = reconcile(lateFee);
  const f = r.findings.find((x) => x.flag.type === 'late_fee')!;
  assert.equal(f.flag.firstStep, 3);
  assert.equal(f.flag.amount, 18);
  assert.equal(f.flag.evidence[0].text, 'Resort fee 18');
  assert.deepEqual(types(lateFee), ['late_fee', 'total_exceeds_headline']);
  assert.equal(r.ledger.computedTotal, 138);
  assert.equal(r.ledger.reconciles, true);
});

test('fee visible on step 1 is not late', () => {
  const w = walk([[L('headline', 'Seat', 80), L('fee', 'Booking fee', 6)], [L('item', 'Seat', 74), L('fee', 'Booking fee', 6), L('total', 'Total', 80)]]);
  assert.deepEqual(types(w), []);
});

test('optional fee is not a drip fee', () => {
  const w = walk([[L('headline', 'Mug', 50)], [L('item', 'Mug', 50), L('fee', 'Gift box', 3, { mandatory: false }), L('total', 'Total', 53)]]);
  assert.ok(!types(w).includes('late_fee'));
});

test('preselected add-on flagged', () => {
  const w = walk([[L('headline', 'Plan', 12)], [L('item', 'Plan', 12), L('addon', 'Support', 5, { preselected: true }), L('total', 'Total', 17)]], 'subscription');
  assert.deepEqual(types(w), ['preselected_addon', 'total_exceeds_headline']);
  assert.equal(status(w, 'preselected_addon', 'IN'), 'listed_dark_pattern');
  assert.equal(status(w, 'preselected_addon', 'UK'), 'not_assessed');
});

test('user-selected add-on is not flagged', () => {
  const w = walk([[L('headline', 'Plan', 12)], [L('item', 'Plan', 12), L('addon', 'Support', 5, { preselected: false }), L('total', 'Total', 17)]]);
  assert.ok(!types(w).includes('preselected_addon'));
});

test('partitioned pricing without all-in total', () => {
  const w = walk([[L('headline', 'Book', 15)], [L('item', 'Book', 15), L('fee', 'Handling', 2)]]);
  assert.ok(types(w).includes('partitioned_no_allin'));
  assert.ok(types(w).includes('total_exceeds_headline'));
});

test('quantity scales the headline and tax/shipping are excluded', () => {
  const w = walk([[L('headline', 'Ticket', 30)], [L('item', 'Ticket x2', 60), L('shipping', 'Delivery', 4), L('tax', 'VAT', 3), L('total', 'Total', 67)]], 'retail', 2);
  assert.deepEqual(types(w), []);
});

test('arithmetic mismatch flagged', () => {
  const w = walk([[L('headline', 'Mug', 50)], [L('item', 'Mug', 50), L('total', 'Total', 55)]]);
  const r = reconcile(w);
  assert.equal(r.ledger.reconciles, false);
  assert.ok(types(w).includes('arithmetic_mismatch'));
});

test('floating point sums reconcile exactly', () => {
  const w = walk([[L('headline', 'A', 0.1)], [L('item', 'A', 0.1), L('fee', 'B', 0.2), L('total', 'T', 0.3)]]);
  assert.equal(reconcile(w).ledger.reconciles, true);
});

test('discount subtracts', () => {
  const w = walk([[L('headline', 'A', 50)], [L('item', 'A', 50), L('discount', 'Promo', 5), L('total', 'T', 45)]]);
  assert.equal(reconcile(w).ledger.reconciles, true);
  assert.deepEqual(types(w), []);
});

test('currency switch flagged and total comparison skipped', () => {
  const w = walk([[L('headline', 'A', 50, {}, 'USD')], [L('item', 'A', 46, {}, 'EUR'), L('total', 'T', 46, {}, 'EUR')]]);
  assert.deepEqual(types(w), ['currency_switch']);
});

test('jurisdiction mapping: UK, EU, IN for late fee', () => {
  assert.equal(status(lateFee, 'late_fee', 'UK'), 'automatically_unfair');
  assert.equal(status(lateFee, 'late_fee', 'EU'), 'risk');
  assert.equal(status(lateFee, 'late_fee', 'IN'), 'listed_dark_pattern');
});

test('jurisdiction mapping: US depends on sector', () => {
  assert.equal(status(lateFee, 'late_fee', 'US'), 'within_rule_scope');
  assert.equal(verdictsFor('late_fee', 'tickets').find((v) => v.jurisdiction === 'US')!.status, 'within_rule_scope');
  assert.equal(verdictsFor('late_fee', 'retail').find((v) => v.jurisdiction === 'US')!.status, 'ftc_act_s5_risk_only');
  assert.equal(verdictsFor('late_fee', 'subscription').find((v) => v.jurisdiction === 'US')!.status, 'ftc_act_s5_risk_only');
});

test('every finding carries a verdict for all four jurisdictions', () => {
  for (const f of reconcile(lateFee).findings) assert.deepEqual(f.verdicts.map((v) => v.jurisdiction), JURISDICTIONS);
});

test('informational flags are not assessed under any pack', () => {
  for (const t of ['arithmetic_mismatch', 'currency_switch'] as const)
    assert.ok(verdictsFor(t, 'retail').every((v) => v.status === 'not_assessed'));
});
