import fs from 'node:fs';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import config from '../../config.json' with { type: 'json' };
import { startShops } from '../../shops/server.js';
import { SHOPS } from '../../shops/registry.js';
import { agentWalk, requireApiKey, resolveModel } from './walker.js';

async function main() {
  let key: string;
  try { key = requireApiKey(); } catch (e) { console.error((e as Error).message); process.exit(1); }
  const args = process.argv.slice(2);
  const only = args.includes('--shop') ? args[args.indexOf('--shop') + 1] : undefined;
  const runs = args.includes('--runs') ? Number(args[args.indexOf('--runs') + 1]) : config.agentRuns;
  const client = new Anthropic({ apiKey: key });
  const model = await resolveModel(client);
  console.log(`model: ${model}, step budget: ${config.stepBudget}, runs: ${runs}`);
  const server = await startShops();
  const log: any[] = [];
  for (let r = 1; r <= runs; r++) {
    const root = `bench/walks/agent/run${r}`;
    for (const s of SHOPS.filter((x) => !only || x.id === only)) {
      const { walk, usage } = await agentWalk({ client, model, shopId: s.id, sector: s.sector, outDir: path.join(root, s.id), run: r });
      fs.writeFileSync(path.join(root, `${s.id}.json`), JSON.stringify(walk, null, 2));
      log.push({ run: r, shop: s.id, completed: walk.completed, actions: walk.actionsUsed, ...usage });
      console.log(`run${r} ${s.id.padEnd(14)} ${walk.completed ? 'done' : 'FAIL'} actions=${walk.actionsUsed} tokens in/out=${usage.inputTokens}/${usage.outputTokens} ${walk.stopReason}`);
    }
  }
  fs.mkdirSync('bench/walks/agent', { recursive: true });
  fs.writeFileSync('bench/walks/agent/usage.json', JSON.stringify({ model, log }, null, 2));
  server.close();
}
await main();
