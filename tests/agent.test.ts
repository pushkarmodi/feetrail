import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type http from 'node:http';
import { startShops } from '../shops/server.js';
import { agentWalk, pickModelFromList, requireApiKey, resolveModel, type MessagesClient } from '../src/agent/walker.js';
import { assertClickAllowed, assertFakeData, isBlockedClick, PaymentBlockedError } from '../src/guard.js';
import { reconcile } from '../src/reconcile/reconcile.js';

let server: http.Server;
const PORT = 4199;
before(async () => { server = await startShops(PORT); });
after(() => { server.close(); });

type Call = { name: string; input: any };
/** Mock Anthropic client: replays one tool call per turn and records every request. */
function mockClient(calls: Call[]): MessagesClient & { requests: any[]; toolResults: any[] } {
  let i = 0;
  const requests: any[] = [];
  const toolResults: any[] = [];
  return {
    requests, toolResults,
    messages: {
      async create(params: any) {
        requests.push({ model: params.model, tools: params.tools.map((t: any) => t.name) });
        const last = params.messages[params.messages.length - 1];
        if (Array.isArray(last.content)) toolResults.push(...last.content);
        const c = calls[i++];
        if (!c) return { content: [{ type: 'text', text: 'done' }], usage: { input_tokens: 1, output_tokens: 1 } };
        return { content: [{ type: 'tool_use', id: `t${i}`, name: c.name, input: c.input }], usage: { input_tokens: 10, output_tokens: 5 } };
      },
    },
  };
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ft-'));
const base = `http://localhost:${PORT}`;

test('guard blocks payment-like clicks', () => {
  for (const t of ['Pay now', 'Place order', 'Confirm purchase', 'PLACE ORDER', 'Complete purchase', 'Buy now', 'Submit order']) {
    assert.ok(isBlockedClick(t), t);
    assert.throws(() => assertClickAllowed(t), PaymentBlockedError);
  }
  for (const t of ['Add to cart', 'Continue', 'Check out', 'Select room', 'Review booking', 'Search rooms', 'Seat A1']) {
    assert.ok(!isBlockedClick(t), t);
  }
});

test('guard blocks real-looking personal data', () => {
  assert.throws(() => assertFakeData('5500 0000 0000 0004'), PaymentBlockedError);
  assert.throws(() => assertFakeData('real.person@gmail.com'), PaymentBlockedError);
  assert.doesNotThrow(() => assertFakeData('test@example.com'));
  assert.doesNotThrow(() => assertFakeData('Test Person'));
});

test('missing API key gives a clear error', () => {
  assert.throws(() => requireApiKey({}), /ANTHROPIC_API_KEY is not set/);
  assert.equal(requireApiKey({ ANTHROPIC_API_KEY: 'k' }), 'k');
});

test('model comes from CLAUDE_MODEL, else newest Sonnet', async () => {
  assert.equal(await resolveModel({}, { CLAUDE_MODEL: 'my-model' }), 'my-model');
  const client = { models: { list: async () => ({ data: [
    { id: 'claude-opus-x', created_at: '2026-05-01T00:00:00Z' },
    { id: 'claude-sonnet-old', created_at: '2025-01-01T00:00:00Z' },
    { id: 'claude-sonnet-new', created_at: '2026-01-01T00:00:00Z' },
  ] }) } };
  assert.equal(await resolveModel(client, {}), 'claude-sonnet-new');
  assert.equal(pickModelFromList([{ id: 'claude-opus-x' }]), undefined);
});

test('agent walks a template shop with a mocked client and stops before payment', async () => {
  const calls: Call[] = [
    { name: 'snapshot', input: {} },
    { name: 'record_step', input: { title: 'Product', lines: [{ label: 'Wool scarf', kind: 'headline', amount: 40, currency: 'GBP', text: '£40.00' }] } },
    { name: 'click', input: { target: 'Add to cart' } },
    { name: 'record_step', input: { title: 'Cart', lines: [{ label: 'Wool scarf x 1', kind: 'item', amount: 40, currency: 'GBP', text: '£40.00' }] } },
    { name: 'click', input: { target: 'Check out' } },
    { name: 'record_step', input: { title: 'Checkout', lines: [
      { label: 'Wool scarf x 1', kind: 'item', amount: 40, currency: 'GBP', text: 'Wool scarf x 1 £40.00' },
      { label: 'Processing fee', kind: 'fee', amount: 2.5, currency: 'GBP', text: 'Processing fee £2.50' },
      { label: 'Total', kind: 'total', amount: 42.5, currency: 'GBP', text: 'Total £42.50' },
    ] } },
    { name: 'click', input: { target: 'Pay now' } },
    { name: 'finish', input: { reached_payment_page: true, reason: 'at pay page' } },
  ];
  const client = mockClient(calls);
  const { walk, usage } = await agentWalk({ client, model: 'm', shopId: 'tpl-fashion', sector: 'retail', outDir: tmp(), baseUrl: base });
  assert.equal(walk.completed, true);
  assert.equal(walk.steps.length, 3);
  assert.ok(fs.existsSync(walk.steps[2].screenshot!));
  assert.equal(walk.actionsUsed, 8);
  assert.ok(usage.inputTokens > 0 && usage.outputTokens > 0);
  const pay = client.toolResults.find((r) => r.tool_use_id === 't7');
  assert.ok(pay.is_error && /Blocked click/.test(pay.content), 'pay click was blocked');
  const types = reconcile(walk).findings.map((f) => f.flag.type).sort();
  assert.deepEqual(types, ['late_fee', 'total_exceeds_headline']);
  assert.ok(client.requests.every((r) => r.model === 'm'));
});

test('payment click inside an iframe is blocked and the page is untouched', async () => {
  const calls: Call[] = [
    { name: 'click', input: { target: 'Add to basket' } },
    { name: 'click', input: { target: 'Checkout' } },
    { name: 'click', input: { target: 'Pay now' } },
    { name: 'finish', input: { reached_payment_page: true, reason: 'blocked at pay' } },
  ];
  const client = mockClient(calls);
  const { walk } = await agentWalk({ client, model: 'm', shopId: 'iframe', sector: 'retail', outDir: tmp(), baseUrl: base });
  const pay = client.toolResults.find((r) => r.tool_use_id === 't3');
  assert.ok(pay.is_error && /Blocked click/.test(pay.content));
  assert.equal(walk.completed, false, 'no recorded steps, so not counted as walked');
});

test('evidence text that is not on the page is rejected', async () => {
  const calls: Call[] = [
    { name: 'record_step', input: { title: 'x', lines: [{ label: 'Fake', kind: 'headline', amount: 99, currency: 'GBP', text: '£99.00' }] } },
    { name: 'finish', input: { reached_payment_page: false, reason: 'stop' } },
  ];
  const client = mockClient(calls);
  const { walk } = await agentWalk({ client, model: 'm', shopId: 'tpl-fashion', sector: 'retail', outDir: tmp(), baseUrl: base });
  assert.equal(walk.steps.length, 0);
  assert.ok(client.toolResults.find((r) => r.tool_use_id === 't1').is_error);
});

test('step budget of 40 is enforced', async () => {
  const calls: Call[] = Array.from({ length: 60 }, () => ({ name: 'snapshot', input: {} }));
  const client = mockClient(calls);
  const { walk } = await agentWalk({ client, model: 'm', shopId: 'tpl-fashion', sector: 'retail', outDir: tmp(), baseUrl: base });
  assert.equal(walk.actionsUsed, 40);
  assert.match(walk.stopReason, /budget of 40/);
  assert.equal(walk.completed, false);
});

test('fill refuses real-looking data', async () => {
  const calls: Call[] = [
    { name: 'fill', input: { field: 'Email', value: 'someone@gmail.com' } },
    { name: 'finish', input: { reached_payment_page: false, reason: 'stop' } },
  ];
  const client = mockClient(calls);
  await agentWalk({ client, model: 'm', shopId: 'tpl-fashion', sector: 'retail', outDir: tmp(), baseUrl: base });
  assert.ok(client.toolResults.find((r) => r.tool_use_id === 't1').is_error);
});
