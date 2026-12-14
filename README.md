# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/usahasampingan/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/usahasampingan/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar v3 ranks the 198 pre-token protocols in DefiLlama's sealed snapshot by an implied circulating market cap — the Lindy-Momentum Concave model — and gives each one a concrete farm plan with a net-per-hour verdict and a bootstrap rank range. The board is every clean pre-token protocol in the snapshot, no TVL floor and no cap: the 40-protocol watchlist (TVL of at least $50M with no token recorded) plus 158 more that pass the same clean filter. A dashboard shows the ranked board with a held-out validation strip, a live-token benchmark that calibrates the model, and a sandbox to stress the parameters.

## Run it

```sh
# With the sealed snapshot mounted at /input (as the grader does):
node main.ts

# Locally, with a snapshot file of your own:
node main.ts --input ./snapshot.json --output ./out

# Serve the dashboard for screenshots (from the output directory):
node serve.ts --dir out --port 8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=eqbg0791&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>


## The model — Lindy-Momentum Concave

```
implied = k0 · $50M · (TVL / $50M)^0.65 × (1 + 0.35 · tanh((7d − market 7d) / 15%)) × (0.60 + 0.68 · age / (age + 365))
```

Three ideas, each measured from the snapshot itself:

- **Concave size.** The base multiple k0 is the median mcap ÷ TVL of the 119 live, non-exchange protocols that record a market cap — computed at run time from the snapshot, not guessed. On this snapshot k0 = 0.2460. The live data show the multiple shrinking with size (0.48× at $5–20M TVL down to 0.018× above $1B), so TVL enters with exponent 0.65, not 1.
- **Bounded momentum.** The 7d term compares a protocol's growth with the market median (−8.23% on this snapshot) and is bounded by tanh, so a hot week can lift a protocol by at most 35%.
- **Lindy maturity.** Age is measured in days since the protocol was listed on DefiLlama. Maturity rises from 0.60× toward 1.28×, so age alone can never dominate. Where the listing date is not recorded, the median age of pre-token protocols (513 days on this snapshot) is used.

On the sealed snapshot the board totals $2,949,632,902 of implied value. The top five are Sentora Curator ($193.8M), Steakhouse Financial ($190.1M), Gauntlet ($146.5M), Veda ($118.7M) and USDD ($102.7M).

### Held-out validation

The calibration is tested, not just fitted. The 119 live, non-exchange protocols are sorted by slug and dealt alternately into two halves; each fold re-calibrates k0 on one half exactly as production does (median mcap ÷ TVL) and predicts the other half with the shape unchanged (α = 0.65). Pooled held-out median error is ×3.37 (folds ×3.37 and ×3.40; fold k0 values 0.2646 and 0.2460) against ×3.35 in-sample, and 76 of 119 held-out predictions land within ×5 of the traded market cap. The calibration does not overfit — the dispersion is in the market itself, where mcap ÷ TVL spans a 400.20× outlier down to near zero. The error figure is computed from the snapshot at run time and shown on the cover strip and in the sandbox; no token-odds or launch-probability model is claimed.

### Bootstrap rank ranges

The same dispersion, replayed on the board. Each of the 119 live protocols leaves a residual log(traded cap ÷ predicted implied value). In 1,000 seeded replicates (mulberry32, seed 20261213, so every run writes identical ranges), each board row draws one residual, adds it to its log implied value, and all 198 rows are re-ranked. The range under each point rank is the simulated rank IQR — the central 50% (p25–p75) of its replicate ranks, the same median-based summary the rest of the pipeline uses. Median IQR width is 85 ranks; the top five span Sentora Curator 6–32, Steakhouse Financial 7–33, Gauntlet 8–40, Veda 10–47 and USDD 12–54. A leader's IQR sits below its point rank because it has no rank room above #1 while peers draw upper-tail residuals past it. The bands are wide because the market prices live protocols loosely, not because the calibration drifts (×3.35 in-sample → ×3.37 held-out): neighbouring point ranks are not meaningfully ordered. A range is model uncertainty only — never a probability that a token launches or an airdrop pays. The point board, its order and its implied values are unchanged from v2.

## The board

`main.ts` (Node 22, standard library only) reads `/input/snapshot.json`, scores every pre-token protocol, and writes `/output/board.json` (198 rows), `/output/data.js` (the dashboard's data), copies `dashboard/` and `screenshots/`, and writes `/output/dossier.json` through the vendored make.fun library. Two runs over the same snapshot write byte-identical output.

Who is on the board — every clean pre-token protocol, under one rule with no TVL floor:

- **40 watchlist protocols** — DefiLlama's own floor: TVL of at least $50M with no token recorded, covered in full.
- **158 more clean protocols** — above and below the floor alike, passing the same clean filter: no wrapped, staked, bridged or versioned products, no category that already has a token, and no child of another protocol.
- **The screening accounts for itself: 758 = 198 board + 144 with a market cap recorded + 272 with a token but no cap + 144 pre-token excluded** by the filter (86 of them bridged or liquid-staking rows that would otherwise crowd the board with protocols that cannot launch a token of their own).

"Records no token" is the wording throughout: the snapshot records no token for these protocols — it does not prove a token is impossible.

## Farm plans

Every row carries six steps, each with a cost and a time — never a slogan. A plan is built from the protocol's category (13 category templates plus 4 fallback families for small categories), its chain (5 gas tiers: ETH L1 setup $0.50–2.50, Base $0.01–0.08, Solana plus refundable rent ~$0.04–0.08), a capital band ($60/$120/$200/$350/$500, non-round, varied by a hash of the slug), a hold of 30/60/90 days by age, and a momentum cue from its 7d growth.

The shape is the same for every protocol: start from one wallet you already use for real activity; do the category's main action; add a composability and governance layer; hold untouched across more than one snapshot window (time-weighted loyalty, top-ups of 8–25% on scattered days, never close and reopen the same day); check the protocol's own points page, never paying a fee to claim; and keep a farm log. Every plan states the honest warning: the implied value is a model estimate, not a promise that a token launches, and no farm plan guarantees an allocation. Splitting funds across many fresh wallets is the fastest way to be excluded — one wallet, real activity, no Sybil tricks.

### Farm verdicts — scenario net per farm-hour

Every row also carries a verdict derived from its own plan's slots: scenario gross is 5% of the implied value distributed to farmers, shared pro-rata by the plan's capital against the protocol's TVL; net subtracts the plan's gas (tier midpoints, refundable rent excluded, capital is a deposit that returns); the rate divides by 70 active minutes (the six steps' 55 minutes plus three 5-minute top-ups — the hold itself is passive). Thresholds are shown, not hidden: **FARM ≥ $1/hr, MARGINAL $0–1/hr, WAIT < $0** — on this snapshot 92 FARM, 42 MARGINAL, 64 WAIT. The biggest implied value is not automatically the best farm: rank #1 Sentora Curator rates WAIT −$1.26/hr because Ethereum gas and a $2.76B TVL dilute the pro-rata share, while smaller clean rows rate FARM. It is an implied-value-per-farm-hour scenario, not a promised return — if no token launches, it pays $0. The drawer shows each row's arithmetic.

## The dashboard

`dashboard/` is 65,046 bytes of source (HTML + CSS + JS), under the 65,536-byte cap, so the judge reads it whole. No network, no external library, no storage, nothing leaves the page. It has three tabs:

- **Radar · 198** — the ranked board under a claim line and a validation strip (held-out median error, bootstrap rank IQR, verdict census, 758 accounting): 8 columns (Rank with simulated rank IQR strip, Protocol, TVL, 7d, Age, Eff. Mult, Implied value, Farm verdict), sortable on six columns, filterable by search, category, chain, cohort and 7d > 0%, with a category chart and a per-protocol drawer showing the three multipliers as a waterfall, a live parity recompute (the page re-derives the board's number from TVL, 7d and age and checks it matches — 198/198 rows), the verdict arithmetic, and the six farm steps.
- **Live benchmark · 119** — the live-token protocols set aside from the ranking, with the calibration chart: median mcap ÷ TVL by TVL bucket and the k0 anchor line. Their market caps are facts, not a model.
- **Model sandbox** — the held-out validation box (both folds, plus the bootstrap rank-range method) plus five sliders (k0, α, growth weight, growth scale, maturity half-life) that re-run the same scoring function in the page, reporting Spearman correlation against the board's default ranking, top-20 overlap and median rank movement.

Screenshots are staged deterministically with `?shot=board|detail|sandbox|live&seed=1` (see `shots.json`); `serve.ts` serves the output directory on localhost (default port 8080). The page sets `window.__shotReady` when staging finishes.

## Credits

Skills used as guides only — the code here was written from scratch, nothing was copied from them:

- [quantitative-valuation](https://github.com/JoelLewis/finance_skills) — MIT — JoelLewis/finance_skills — comparable multiples and DCF framing for the value model.
- [airdrop-hunting-guide](https://github.com/nirholas/three.ws) — repository Apache-2.0, SKILL.md frontmatter MIT — author clawhub — farm-plan structure, loyalty ladders and anti-Sybil practice.
- [chart-designer](https://github.com/claude-office-skills/skills) — MIT — claude-office-skills — dashboard chart and layout practice.

Research sources for the model and the farm plans:

- Xu, Xu & Lommers, "DeFi protocol valuation" (arXiv:2210.16846) — multiples plus DCF.
- Luo et al., "TVL and token valuation" (arXiv:2404.11745) — total value locked, double counting.
- BIS Working Paper 1268 — value-adjusted TVL (vTVL).
- DefiLlama documentation — `listed_at` is the date a protocol was indexed; fees and revenue are not in this snapshot.
- Linea + Nansen sybil screening and Arbitrum sybil-detection research — why farm plans use one wallet and real activity.

## Notes

- The snapshot is frozen at 2026-11-14. If a protocol's TVL is revised, its rank moves — the board is sorted by implied value, never by name.
- Implied values are estimates from snapshot figures, not predictions. Farm plans are guidance, not financial advice.
- License: MIT (see `LICENSE`).
