import { chromium } from 'playwright';
import { startShops } from '../shops/server.js';
import { SHOPS } from '../shops/registry.js';
import config from '../config.json' with { type: 'json' };
import truth from '../bench/truth.json' with { type: 'json' };

const server = await startShops();
const browser = await chromium.launch();
let bad = 0;
for (const shop of SHOPS) {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const res = await page.goto(`${config.baseUrl}/${shop.id}/`);
  const t = truth.shops.find((s) => s.id === shop.id);
  const h = t!.headline.amount;
  const body = await page.locator('body').innerText();
  const ok = res?.status() === 200 && body.includes(String(Math.trunc(h))) && errors.length === 0;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${shop.id.padEnd(14)} ${shop.tech}${errors.length ? ' ' + errors.join(';') : ''}`);
  if (!ok) bad++;
  await page.close();
}
await browser.close();
server.close();
console.log(`${SHOPS.length - bad}/${SHOPS.length} shops load`);
process.exit(bad ? 1 : 0);
