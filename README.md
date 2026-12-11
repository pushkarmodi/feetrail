# FeeTrail

Drip-pricing audits for any checkout, under UK, US, EU and India rules, with arithmetic you can prove. **Not legal advice.**

## Status

Built: M1 (12 sandbox shops + `bench/truth.json`), M2 (ledger, reconciler, 4 rule packs), M3 (scripted baseline), M4 (Claude agent walker), M5 harness, M6 (report). 25 unit tests pass.

**The agent walker is implemented but has not been benchmarked live.** It is covered by unit tests with a mocked Anthropic client (including payment-click blocking and the 40-action budget), but it has never been run against the real API, so the agent column of the benchmark is empty and nothing about its accuracy is claimed. Bring your own key to measure it.

## Headline numbers (from `bench/results.json`, generated 2026-12-10T23:45:02.425Z)

Scripted baseline (our re-implementation of the scripted-walker approach, NOT DripAnalyser or any vendor product), on 12 synthetic shops:

- Shops fully walked: **2 of 12**
- Seeded fee violations found: **2 of 9**
- Flag recall 21%, precision 100% against `truth.json`
- False flags on the 3 compliant control shops: **0** (the baseline walked none of them)
- Ledger total equals page total: 2 of 2 completed walks

FeeTrail agent: not run (M4 pending an API key).

## Quick start (bring your own key)

FeeTrail does not ship an API key. The baseline, reconciler, shops and report need no key. The Claude agent walker (M4) needs your own Anthropic key:

```
git clone <this repo> && cd feetrail
npm install && npx playwright install chromium
cp .env.example .env            # then put your key after ANTHROPIC_API_KEY=
export ANTHROPIC_API_KEY=sk-ant-...   # or export it in your shell; it is read only from this env var
export CLAUDE_MODEL=...         # optional; defaults to the newest Sonnet from the models API
```

**Agent walker status: implemented, unmeasured.** With a key set:

```
npm run walk:agent                 # 12 shops x 3 runs (config.json agentRuns), writes bench/walks/agent/run1..3
npm run walk:agent -- --shop hotel --runs 1
npm run bench                      # evaluates saved agent walks next to the baseline
npm run report
```

Without a key, `walk:agent` exits with a clear message. The model is read from `CLAUDE_MODEL` (else the newest Sonnet from the models API); budget is 40 actions per shop; token usage is logged to `bench/walks/agent/usage.json` (no dollar cost is estimated). Safety is enforced in code (`src/guard.ts`): clicks on pay / place order / confirm purchase-like elements are blocked, and only obviously fake form data can be typed. The numbers below are scripted-baseline only.

## Run it

```
npm install && npx playwright install chromium
npm run shops    # serve the 12 shops on config.json port
npm run smoke    # load each shop
npm test         # reconciler, rule-pack, guard and mocked-agent tests
npm run bench    # baseline walks, writes bench/results.json, prints table
npm run report   # writes report/index.html from saved walks
```

## Limitations

- All shops are synthetic and authored by us, including the "Shopify-like" template markup. The baseline is tuned to that markup and gates on a template marker, so its 2 of 12 mostly reflects that design (it is told to work only on matching markup); it shows the platform lock-in mechanism, not a measurement of any real product.
- Ground truth in `bench/truth.json` was written by hand alongside the shops; shop pages were not independently audited.
- Rule packs use the fixed summaries supplied in the brief, with no further legal research. Flags with no rule in a pack are shown as `not_assessed`.
- Quantity-based fees (e.g. per-ticket) are reconciled from the walk the walker records; the sandbox has no tax-inclusive/exclusive edge cases.
- The agent walker's real-API behaviour is untested: the live model may mis-click, mislabel prices or exhaust the budget on some shops. Evidence text is checked against the page DOM, but labels and kinds come from the model.
- Nothing is ever paid: payment-like clicks are blocked in code (`src/guard.ts`) and the fake pay buttons do nothing.
