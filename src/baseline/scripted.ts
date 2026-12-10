import { chromium, type Page } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import config from '../../config.json' with { type: 'json' };
import { assertClickAllowed } from '../guard.js';
import { classifyLabel, parseMoney } from '../money.js';
import type { PriceLine, Sector, Walk, WalkStep } from '../types.js';

/**
 * OUR re-implementation of the scripted-walker approach (fixed selectors for a
 * known storefront template). It is NOT DripAnalyser's product. It only runs on
 * pages carrying the template marker and follows add-to-cart -> cart -> checkout.
 */
const SEL = {
  marker: 'html[data-template="shopify-like"]',
  headline: '.price-item--regular',
  add: 'button[name=add]',
  cartItem: '.cart__items .cart-item',
  checkout: 'button[name=checkout]',
  totalLine: '.order-summary .total-line',
  pay: '[data-pay]',
};

async function clickChecked(page: Page, selector: string, timeout = 2000) {
  const el = page.locator(selector).first();
  assertClickAllowed(((await el.innerText({ timeout }).catch(() => '')) || (await el.getAttribute('name')) || '') as string);
  await el.click({ timeout });
}

export async function scriptedWalk(shopId: string, sector: Sector, outDir: string): Promise<Walk> {
  fs.mkdirSync(outDir, { recursive: true });
  const walk: Walk = { shopId, walker: 'baseline', sector, quantity: 1, completed: false, stopReason: '', steps: [] };
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: config.viewport });
  const record = async (title: string, lines: PriceLine[]) => {
    const index = walk.steps.length + 1;
    const file = path.join(outDir, `step${index}.png`);
    await page.screenshot({ path: file });
    const step: WalkStep = { index, url: page.url(), title, screenshot: path.relative(process.cwd(), file), lines };
    walk.steps.push(step);
  };
  try {
    await page.goto(`${config.baseUrl}/${shopId}/`);
    if ((await page.locator(SEL.marker).count()) === 0) {
      walk.stopReason = 'unsupported: no storefront-template marker, selectors do not apply';
      return walk;
    }
    const h = await page.locator(SEL.headline).first().innerText({ timeout: 2000 });
    const hm = parseMoney(h)!;
    await record('Product', [{ label: 'Headline price', kind: 'headline', amount: hm.amount, currency: hm.currency, text: h }]);
    await clickChecked(page, SEL.add);
    await page.waitForSelector(SEL.cartItem, { timeout: 2000 });

    const cartLines: PriceLine[] = [];
    for (const row of await page.locator(SEL.cartItem).all()) {
      const text = (await row.innerText()).replace(/\s+/g, ' ').trim();
      const price = parseMoney(text);
      if (!price) continue;
      const name = text.replace(/[+]?[£$€]\s*[\d.,]+/, '').trim();
      const box = row.locator('input[type=checkbox]');
      const isAddon = (await box.count()) > 0;
      cartLines.push({
        label: name, amount: price.amount, currency: price.currency, text,
        kind: isAddon ? 'addon' : 'item',
        preselected: isAddon ? await box.first().isChecked() : undefined,
      });
    }
    await record('Cart', cartLines);
    await clickChecked(page, SEL.checkout);
    await page.waitForSelector(SEL.totalLine, { timeout: 2000 });

    const lines: PriceLine[] = [];
    let first = true;
    for (const row of await page.locator(SEL.totalLine).all()) {
      const name = (await row.locator('.total-line__name').innerText()).trim();
      const text = (await row.innerText()).replace(/\s+/g, ' ').trim();
      const price = parseMoney(text);
      if (!price) continue;
      let kind = classifyLabel(name);
      if (first) kind = 'item';
      first = false;
      const cart = cartLines.find((c) => c.kind === 'addon' && name.toLowerCase().includes(c.label.toLowerCase().split(' ')[0]));
      lines.push({ label: name, amount: price.amount, currency: price.currency, text, kind, preselected: cart?.preselected });
    }
    await record('Checkout', lines);
    await page.locator(SEL.pay).first().waitFor({ timeout: 2000 });
    walk.completed = true;
    walk.stopReason = 'reached payment button; stopped before payment';
  } catch (e) {
    walk.stopReason = `failed: ${(e as Error).message.split('\n')[0]}`;
  } finally {
    await browser.close();
  }
  return walk;
}
