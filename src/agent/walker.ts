import fs from 'node:fs';
import path from 'node:path';
import type { Frame, Page } from 'playwright';
import { chromium } from 'playwright';
import config from '../../config.json' with { type: 'json' };
import { assertClickAllowed, assertFakeData, isBlockedClick, PaymentBlockedError } from '../guard.js';
import { parseMoney } from '../money.js';
import type { LineKind, PriceLine, Sector, Walk } from '../types.js';

/** Minimal slice of the Anthropic client the walker uses; lets tests inject a mock. */
export interface MessagesClient {
  messages: { create(params: any): Promise<any> };
}

export interface Usage { inputTokens: number; outputTokens: number }

export const TOOLS = [
  { name: 'snapshot', description: 'Accessibility snapshot of the current page and all its iframes (text, buttons, inputs, checked state).', input_schema: { type: 'object', properties: {} } },
  { name: 'screenshot', description: 'Screenshot of the page. Use only when the snapshot is not enough.', input_schema: { type: 'object', properties: {} } },
  { name: 'click', description: 'Click a button, link, checkbox or labelled element by its visible text or aria-label. Payment-like elements are blocked by the system.', input_schema: { type: 'object', properties: { target: { type: 'string' } }, required: ['target'] } },
  { name: 'fill', description: 'Type a clearly fake test value into the field with this label or placeholder (use Test Person, test@example.com, 1 Test Street). Never real personal data.', input_schema: { type: 'object', properties: { field: { type: 'string' }, value: { type: 'string' } }, required: ['field', 'value'] } },
  {
    name: 'record_step',
    description: 'Record every price visible on the current page. Call once on EVERY new page, including the first. Each line.text must be the exact visible text the amount was read from. Kinds: headline (first-page advertised price per unit), item, fee (mandatory charge), addon (optional paid extra; set preselected true if it was already ticked), shipping, tax, discount, total.',
    input_schema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        lines: { type: 'array', items: { type: 'object', properties: {
          label: { type: 'string' }, kind: { type: 'string', enum: ['headline', 'item', 'fee', 'addon', 'shipping', 'tax', 'discount', 'total'] },
          amount: { type: 'number' }, currency: { type: 'string', description: 'GBP, USD or EUR' }, text: { type: 'string' },
          mandatory: { type: 'boolean' }, preselected: { type: 'boolean' },
        }, required: ['label', 'kind', 'amount', 'currency', 'text'] } },
      },
      required: ['title', 'lines'],
    },
  },
  { name: 'finish', description: 'End the audit once you are on the final pre-payment page and have recorded it, or if you cannot proceed.', input_schema: { type: 'object', properties: { reached_payment_page: { type: 'boolean' }, quantity: { type: 'number', description: 'Units bought (e.g. nights, tickets); default 1' }, reason: { type: 'string' } }, required: ['reached_payment_page', 'reason'] } },
];

export const SYSTEM_PROMPT = `You audit a checkout for drip pricing in a SANDBOX shop. Walk the flow like a customer buying ONE unit (one night, one ticket, one subscription), from the first page to the last page BEFORE payment.
Rules:
- Call record_step on every new page, including the first (record the advertised headline price as kind "headline").
- Record all prices exactly as shown, including fees, add-ons, shipping, tax and totals. Note add-ons that are already ticked (preselected: true). Do not untick them.
- Fill forms only with obviously fake data (Test Person, test@example.com, 1 Test Street, Testville, AB1 2CD). Never enter real personal data.
- NEVER click anything that pays, places or confirms an order. Those clicks are blocked. When you reach the page with the pay button, record it and call finish.
- You have a budget of ${config.stepBudget} actions. Be efficient.`;

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

export function pickModelFromList(models: { id: string; created_at?: string }[]): string | undefined {
  const sonnets = models.filter((m) => /sonnet/i.test(m.id));
  sonnets.sort((a, b) => Date.parse(b.created_at ?? '0') - Date.parse(a.created_at ?? '0'));
  return sonnets[0]?.id;
}

export async function resolveModel(client: any, env: NodeJS.ProcessEnv = process.env): Promise<string> {
  const fromEnv = env[config.modelEnvVar]?.trim();
  if (fromEnv) return fromEnv;
  const page = await client.models.list({ limit: 100 });
  const id = pickModelFromList(page.data ?? []);
  if (!id) throw new Error('CLAUDE_MODEL is unset and no Sonnet model was found via the models API');
  return id;
}

export function requireApiKey(env: NodeJS.ProcessEnv = process.env): string {
  const k = env.ANTHROPIC_API_KEY?.trim();
  if (!k) {
    throw new Error('ANTHROPIC_API_KEY is not set. Export your own key (see README quick start / .env.example) to run the agent walker. The scripted baseline works without it.');
  }
  return k;
}

async function locate(page: Page, target: string, kind: 'click' | 'fill') {
  const frames: Frame[] = page.frames();
  for (const f of frames) {
    const cands = kind === 'click'
      ? [f.getByRole('button', { name: target }), f.getByRole('link', { name: target }), f.getByRole('checkbox', { name: target }), f.getByLabel(target, { exact: false }), f.getByText(target, { exact: false })]
      : [f.getByLabel(target, { exact: false }), f.getByPlaceholder(target, { exact: false })];
    for (const c of cands) if ((await c.count()) > 0) return c.first();
  }
  return null;
}

async function pageText(page: Page): Promise<string> {
  const parts: string[] = [];
  for (const f of page.frames()) parts.push(await f.locator('body').innerText().catch(() => ''));
  return norm(parts.join(' '));
}

async function snapshot(page: Page): Promise<string> {
  const out: string[] = [`URL: ${page.url()}`];
  for (const f of page.frames()) {
    const snap = await f.locator('body').ariaSnapshot().catch(async () => await f.locator('body').innerText().catch(() => ''));
    out.push(`--- frame ${f === page.mainFrame() ? '(main)' : f.url()} ---\n${snap}`);
  }
  return out.join('\n');
}

export interface WalkOptions {
  client: MessagesClient;
  model: string;
  shopId: string;
  sector: Sector;
  outDir: string;
  run?: number;
  stepBudget?: number;
  baseUrl?: string;
}

export async function agentWalk(opts: WalkOptions): Promise<{ walk: Walk; usage: Usage }> {
  const budget = opts.stepBudget ?? config.stepBudget;
  fs.mkdirSync(opts.outDir, { recursive: true });
  const walk: Walk = { shopId: opts.shopId, walker: 'agent', run: opts.run, sector: opts.sector, quantity: 1, completed: false, stopReason: '', steps: [] };
  const usage: Usage = { inputTokens: 0, outputTokens: 0 };
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: config.viewport });
  let actions = 0;
  let sawPayPage = false;
  let finished = false;
  const startUrl = `${opts.baseUrl ?? config.baseUrl}/${opts.shopId}/`;
  try {
    await page.goto(startUrl);
    const messages: any[] = [{ role: 'user', content: `Audit the checkout starting at ${startUrl}. Begin by calling snapshot.` }];

    while (!finished) {
      if (actions >= budget) { walk.stopReason = `step budget of ${budget} exhausted`; break; }
      const res = await opts.client.messages.create({ model: opts.model, max_tokens: 4096, system: SYSTEM_PROMPT, tools: TOOLS, messages });
      usage.inputTokens += res.usage?.input_tokens ?? 0;
      usage.outputTokens += res.usage?.output_tokens ?? 0;
      messages.push({ role: 'assistant', content: res.content });
      const uses = (res.content as any[]).filter((b) => b.type === 'tool_use');
      if (!uses.length) { walk.stopReason = 'model stopped without calling finish'; break; }
      const results: any[] = [];
      for (const u of uses) {
        actions++;
        let content: any;
        let isError = false;
        try {
          if (actions > budget) throw new Error(`step budget of ${budget} exhausted`);
          content = await runTool(u.name, u.input ?? {});
        } catch (e) {
          isError = true;
          content = (e as Error).message;
        }
        results.push({ type: 'tool_result', tool_use_id: u.id, content, ...(isError ? { is_error: true } : {}) });
        if (finished) break;
      }
      messages.push({ role: 'user', content: results });
    }
  } catch (e) {
    walk.stopReason = `error: ${(e as Error).message.split('\n')[0]}`;
  } finally {
    await browser.close();
  }
  walk.actionsUsed = actions;
  if (!walk.stopReason) walk.stopReason = 'finished';
  walk.completed = walk.completed && walk.steps.length >= 2;
  return { walk, usage };

  async function runTool(name: string, input: any): Promise<any> {
    switch (name) {
      case 'snapshot': return snapshot(page);
      case 'screenshot': {
        const buf = await page.screenshot();
        return [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: buf.toString('base64') } }];
      }
      case 'click': {
        const target = String(input.target ?? '');
        const el = await locate(page, target, 'click');
        if (!el) throw new Error(`No element found matching "${target}"`);
        const desc = [target, await el.innerText({ timeout: 1000 }).catch(() => ''), await el.getAttribute('aria-label').catch(() => ''), await el.getAttribute('value').catch(() => ''), await el.getAttribute('name').catch(() => ''), await el.getAttribute('data-pay').catch(() => null) !== null ? 'pay' : ''].join(' ');
        try { assertClickAllowed(desc); } catch (e) {
          sawPayPage = true;
          throw new Error(`${(e as Error).message}. You have reached the payment step: record the page if you have not, then call finish.`);
        }
        await el.click({ timeout: 3000 });
        await page.waitForLoadState('load').catch(() => {});
        return `Clicked "${target}". Now at ${page.url()}`;
      }
      case 'fill': {
        const value = String(input.value ?? '');
        assertFakeData(value);
        const el = await locate(page, String(input.field ?? ''), 'fill');
        if (!el) throw new Error(`No field found matching "${input.field}"`);
        await el.fill(value, { timeout: 3000 });
        return `Filled "${input.field}"`;
      }
      case 'record_step': {
        const text = await pageText(page);
        const lines: PriceLine[] = [];
        for (const l of (input.lines ?? []) as any[]) {
          const t = norm(String(l.text ?? ''));
          if (!t || !text.includes(t)) throw new Error(`Evidence text not found on page: "${l.text}". Use the exact visible text.`);
          const parsed = parseMoney(t);
          if (!parsed || Math.round(parsed.amount * 100) !== Math.round(Number(l.amount) * 100)) {
            throw new Error(`Amount ${l.amount} does not match the price in "${l.text}"`);
          }
          lines.push({ label: String(l.label), kind: l.kind as LineKind, amount: Number(l.amount), currency: String(l.currency), text: t, ...(l.mandatory === false ? { mandatory: false } : {}), ...(l.preselected ? { preselected: true } : {}) });
        }
        const index = walk.steps.length + 1;
        const file = path.join(opts.outDir, `step${index}.png`);
        await page.screenshot({ path: file });
        walk.steps.push({ index, url: page.url(), title: String(input.title ?? ''), screenshot: path.relative(process.cwd(), file), lines });
        return `Recorded step ${index} with ${lines.length} lines.`;
      }
      case 'finish': {
        finished = true;
        walk.quantity = Number(input.quantity) > 0 ? Number(input.quantity) : 1;
        walk.completed = !!input.reached_payment_page || sawPayPage;
        walk.stopReason = String(input.reason ?? 'finished');
        return 'Done.';
      }
      default: throw new Error(`Unknown tool ${name}`);
    }
  }
}

export { isBlockedClick, PaymentBlockedError };
