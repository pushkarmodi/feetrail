import fs from 'node:fs';
import path from 'node:path';
import { startShops } from '../../shops/server.js';
import { SHOPS } from '../../shops/registry.js';
import { scriptedWalk } from './scripted.js';

export async function runBaseline(root = 'bench/walks/baseline'): Promise<void> {
  fs.mkdirSync(root, { recursive: true });
  for (const s of SHOPS) {
    const walk = await scriptedWalk(s.id, s.sector, path.join(root, s.id));
    fs.writeFileSync(path.join(root, `${s.id}.json`), JSON.stringify(walk, null, 2));
    console.log(`${walk.completed ? 'done' : 'FAIL'} ${s.id.padEnd(14)} ${walk.stopReason}`);
  }
}

if (process.argv[1]?.endsWith('baseline/run.ts')) {
  const server = await startShops();
  await runBaseline();
  server.close();
}
