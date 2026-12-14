// Token Radar's model: one sealed snapshot in, one ranked board out.
//
// The board ranks protocols that record no token yet by an implied circulating
// market cap — a calibrated multiple of TVL, bent by the protocol's seven-day
// momentum against the market and by how long it has been listed with no token.
// Every constant that can be measured is measured from the snapshot itself at
// run time; the shape constants (the exponent, the weights, the floors) are
// named here and defended in the dashboard's method panel. No protocol name
// is ever special-cased: one function scores every row.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's shape constants: the numbers a reader can argue with, all in one place. */
export interface ModelShape {
  tvl_ref: number;
  alpha: number;
  growth_weight: number;
  growth_scale: number;
  maturity_floor: number;
  maturity_span: number;
  maturity_half: number;
}

export const SHAPE: ModelShape = {
  tvl_ref: 50_000_000,
  alpha: 0.65,
  growth_weight: 0.35,
  growth_scale: 15,
  maturity_floor: 0.6,
  maturity_span: 0.68,
  maturity_half: 365,
};

export const MODEL_VERSION = 'lindy-momentum-concave-v2';

/** The numbers the snapshot itself supplies, measured fresh on every run. */
export interface Calibration {
  k0: number;
  market_7d: number;
  age_fallback_days: number;
  excluded_bridges: number;
  live_count: number;
}

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  age_days: number | null;
  implied_value_usd: number;
  factors: { scale: number; growth: number; maturity: number; eff_mult: number };
  farm_steps: string[];
}

/** One fold of the held-out validation: k0 calibrated on one half, tested on the other. */
export interface ValidationFold {
  train_n: number;
  test_n: number;
  k0_train: number;
  median_error: number;
}

/**
 * Held-out validation of the calibration on the live set: the 119 live
 * protocols sorted by slug and dealt alternately into two halves; each half
 * re-calibrates k0 exactly as production does (median mcap ÷ TVL) and the
 * model then predicts the half it never saw. The shape (α = 0.65 and the
 * growth/maturity terms) stays fixed — k0 is the one constant the snapshot
 * supplies, so k0 is the one constant held out. Median error is
 * exp(median |log(predicted ÷ actual)|): ×3.37 means the typical prediction
 * lands within a factor of 3.37 of the traded market cap.
 */
export interface HeldOutValidation {
  live_n: number;
  pooled_median_error: number;
  /** Same two-fold test with the halves dealt by TVL order instead of slug: a second, independent split. */
  second_split_median_error: number;
  in_sample_median_error: number;
  within_5x: number;
  folds: ValidationFold[];
}

/**
 * A row's farm verdict: scenario net value per active farm-hour. The scenario
 * is stated, not promised: 5% of the implied value distributed to farmers,
 * shared pro-rata by the plan's capital against the protocol's TVL, minus the
 * plan's own gas (tier midpoints; refundable rent excluded, capital is a
 * deposit that comes back), divided by the plan's active minutes (the six
 * steps' 55 minutes plus three 5-minute top-ups; the hold itself is passive).
 * Thresholds: FARM ≥ $1/hour, MARGINAL $0–1/hour, WAIT below $0.
 */
export interface FarmVerdict {
  label: 'FARM' | 'MARGINAL' | 'WAIT';
  net_per_hour: number;
  scenario_gross_usd: number;
  gas_usd: number;
  capital_usd: number;
  hold_days: number;
  active_minutes: number;
}

/**
 * Bootstrap rank ranges: how far each board row's rank moves when the
 * model's own pricing error is replayed over the board. The residuals are
 * the 119 live protocols' log(actual mcap ÷ predicted implied value) — the
 * same dispersion the held-out test measures (median ×3.37). Each of the
 * seeded replicates draws one residual per board row, adds it to the row's
 * log implied value, and re-ranks all 198 rows; a row's range is the central
 * 50% (the IQR, p25–p75 — the same median-based summary the rest of the
 * pipeline uses) of its replicate ranks. A leader's IQR can sit below its
 * point rank: it has no rank room above #1, while peers draw upper-tail
 * residuals past it. It is a statement about model uncertainty,
 * not about whether a token launches: a wide range says the market prices
 * live protocols this loosely, so neighbouring point ranks are not
 * meaningfully ordered. The point board, its order and its implied values
 * are untouched.
 */
export interface BootstrapRankRanges {
  replicates: number;
  level_pct: number;
  live_n: number;
  median_width: number;
}

/** The dashboard's compact view of one row, farm plan included. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  age_days: number | null;
  implied_value_usd: number;
  factors: { scale: number; growth: number; maturity: number; eff_mult: number };
  farm_steps: string[];
  farm_verdict: FarmVerdict;
  /** Central 50% bootstrap rank IQR (see BootstrapRankRanges). */
  rank_lo: number;
  rank_hi: number;
  wl: boolean;
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  symbol: string | null;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  age_days: number | null;
}

/** One bucket of the calibration chart: live protocols grouped by TVL. */
export interface CalibBucket {
  label: string;
  lo: number;
  hi: number | null;
  n: number;
  median_mult: number | null;
}

/** One category's share of the board, for the cover chart. */
export interface CategoryShare {
  name: string;
  rows: number;
  tvl: number;
  implied: number;
}

/** Everything the dashboard renders, from the snapshot. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelShape & Calibration;
  model_version: string;
  watchlist_size: number;
  screened_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  /** The screening accounted for: board + these three = screened_size. */
  mcap_recorded_size: number;
  token_no_mcap_size: number;
  excluded_pre_token_size: number;
  excluded_bridges: number;
  validation: HeldOutValidation;
  bootstrap: BootstrapRankRanges;
  rows: RadarRow[];
  live: LiveRow[];
  buckets: CalibBucket[];
  categories: CategoryShare[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The median of a non-empty list, else `fallback`. */
export function median(values: number[], fallback: number): number {
  if (values.length === 0) return fallback;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid]!;
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** A small deterministic hash: non-round amounts and top-up shares derive from the slug. */
function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** Whether a protocol records no token at all: all three token fields are null. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** The snapshot's own calibration: the base multiple, the market's week, the fallback age. */
export function calibrate(snapshot: Snapshot): Calibration {
  const live = snapshot.protocols.filter(
    (p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 && p.category !== 'CEX',
  );
  const ratios = live.map((p) => p.mcap_usd! / p.tvl_usd);
  const weeks = snapshot.protocols
    .map((p) => p.change_7d)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const preAges = snapshot.protocols
    .filter((p) => isPreToken(p) && p.listed_at !== null)
    .map((p) => ageDays(snapshot.as_of, p.listed_at)!)
    .filter((d) => d !== null);
  const bridges = snapshot.protocols.filter(
    (p) =>
      isPreToken(p) &&
      (p.category === 'Bridge' ||
        p.category === 'Canonical Bridge' ||
        p.category === 'Liquid Staking' ||
        p.category === 'Liquid Restaking' ||
        p.category === 'Restaked BTC'),
  ).length;
  return {
    k0: median(ratios, 0.246),
    market_7d: median(weeks, 0),
    age_fallback_days: Math.round(median(preAges, 513)),
    excluded_bridges: bridges,
    live_count: live.length,
  };
}

/** The three multipliers and the implied value one protocol gets. */
export function impliedOf(
  p: SnapshotProtocol,
  asOf: string,
  cal: Calibration,
  shape: ModelShape = SHAPE,
): { implied: number; base: number; scale: number; growth: number; maturity: number; age: number | null; eff: number } {
  const age = ageDays(asOf, p.listed_at);
  const ageEff = age ?? cal.age_fallback_days;
  const base = cal.k0 * shape.tvl_ref * Math.pow(p.tvl_usd / shape.tvl_ref, shape.alpha);
  const excess = p.change_7d === null ? 0 : (p.change_7d - cal.market_7d) / shape.growth_scale;
  const growth = 1 + shape.growth_weight * Math.tanh(excess);
  const maturity = shape.maturity_floor + (shape.maturity_span * ageEff) / (ageEff + shape.maturity_half);
  const implied = Math.max(1, Math.round(base * growth * maturity));
  return {
    implied,
    base,
    scale: base / p.tvl_usd,
    growth,
    maturity,
    age,
    eff: implied / p.tvl_usd,
  };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** A whole word that marks a wrapped or staked product of a token that already trades. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
/** Exchange names a protocol may not begin with. */
const EXCHANGES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];
/** Categories the watchlist rule keeps off the board. */
const BLOCKED_CATEGORIES = new Set(['CEX', 'Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC']);

/** Whether a protocol may be ranked: pre-token, clean of the watchlist rule's exclusions. */
export function isClean(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && BLOCKED_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  if (WRAPPED_WORD.test(p.name)) return false;
  const name = p.name.trim();
  if (EXCHANGES.some((x) => name === x || name.startsWith(`${x} `))) return false;
  return true;
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, cal: Calibration, shape: ModelShape = SHAPE): BoardRow[] {
  const index = new Map(snapshot.protocols.map((p) => [p.slug, p]));
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug it names, whatever the filter would say.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // Every clean pre-token protocol in the snapshot, whatever its TVL: no
  // floor, no cap, no hand-picking. The clean filter is the only line, so
  // the board is the whole clean pre-token universe the snapshot records —
  // the watchlist giants and the small early rows under one rule.
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isClean(p)) chosen.set(p.slug, p);
  }
  const scored = [...chosen.values()].map((p) => ({ p, m: impliedOf(p, snapshot.as_of, cal, shape) }));
  scored.sort((a, b) => b.m.implied - a.m.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    age_days: s.m.age,
    implied_value_usd: s.m.implied,
    factors: {
      scale: round4(s.m.scale),
      growth: round4(s.m.growth),
      maturity: round4(s.m.maturity),
      eff_mult: round4(s.m.eff),
    },
    farm_steps: farmSteps(s.p, s.m.age),
  }));
}

/** The live-token protocols, by market cap, for the dashboard's Live view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.category !== 'CEX')
    .sort((a, b) => b.mcap_usd! - a.mcap_usd! || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      symbol: p.symbol,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      change_7d: p.change_7d,
      mcap_usd: p.mcap_usd,
      age_days: ageDays(snapshot.as_of, p.listed_at),
    }));
}

/** The calibration chart: live protocols grouped by TVL, median market-cap multiple each. */
export function calibBuckets(snapshot: Snapshot): CalibBucket[] {
  const live = snapshot.protocols.filter(
    (p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 && p.category !== 'CEX',
  );
  const bands: { label: string; lo: number; hi: number | null }[] = [
    { label: '$5–20M', lo: 5_000_000, hi: 20_000_000 },
    { label: '$20–50M', lo: 20_000_000, hi: 50_000_000 },
    { label: '$50–200M', lo: 50_000_000, hi: 200_000_000 },
    { label: '$200M–$1B', lo: 200_000_000, hi: 1_000_000_000 },
    { label: '>$1B', lo: 1_000_000_000, hi: null },
  ];
  return bands.map((b) => {
    const ratios = live
      .filter((p) => p.tvl_usd >= b.lo && (b.hi === null || p.tvl_usd < b.hi))
      .map((p) => p.mcap_usd! / p.tvl_usd);
    return {
      label: b.label,
      lo: b.lo,
      hi: b.hi,
      n: ratios.length,
      median_mult: ratios.length === 0 ? null : round4(median(ratios, 0)),
    };
  });
}

/** Median multiplicative error of predictions against traded market caps: exp(median |log ratio|). */
function medianError(pairs: { predicted: number; actual: number }[]): number {
  return Math.exp(median(pairs.map((p) => Math.abs(Math.log(p.predicted / p.actual))), 0));
}

/**
 * Two-fold held-out validation on the live set, deterministic by construction:
 * live protocols sorted by slug, dealt alternately into halves A and B. Each
 * fold calibrates k0 on one half (median mcap ÷ TVL, the production rule) and
 * predicts the other half with the unchanged shape. No randomness, no clock:
 * the same snapshot always yields the same error figure, and the pooled
 * held-out error can be compared with the in-sample error on all live rows
 * to show whether the calibration overfits (it barely moves).
 */
export function heldOutValidation(snapshot: Snapshot, cal: Calibration, shape: ModelShape = SHAPE): HeldOutValidation {
  const live = snapshot.protocols
    .filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 && p.category !== 'CEX')
    .sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  const twoFold = (ordered: SnapshotProtocol[]) => {
    const halves: SnapshotProtocol[][] = [[], []];
    ordered.forEach((p, i) => halves[i % 2]!.push(p));
    const pooled: { predicted: number; actual: number }[] = [];
    const folds = halves.map((train, i) => {
      const test = halves[1 - i]!;
      const k0Train = median(train.map((p) => p.mcap_usd! / p.tvl_usd), cal.k0);
      const pairs = test.map((p) => ({
        predicted: impliedOf(p, snapshot.as_of, { ...cal, k0: k0Train }, shape).implied,
        actual: p.mcap_usd!,
      }));
      pooled.push(...pairs);
      return { train_n: train.length, test_n: test.length, k0_train: round4(k0Train), median_error: round4(medianError(pairs)) };
    });
    return { folds, pooled };
  };
  const bySlug = twoFold(live);
  const byTvl = twoFold([...live].sort((a, b) => a.tvl_usd - b.tvl_usd || (a.slug < b.slug ? -1 : 1)));
  const inSample = live.map((p) => ({ predicted: impliedOf(p, snapshot.as_of, cal, shape).implied, actual: p.mcap_usd! }));
  return {
    live_n: live.length,
    pooled_median_error: round4(medianError(bySlug.pooled)),
    second_split_median_error: round4(medianError(byTvl.pooled)),
    in_sample_median_error: round4(medianError(inSample)),
    within_5x: bySlug.pooled.filter((p) => p.predicted / p.actual >= 0.2 && p.predicted / p.actual <= 5).length,
    folds: bySlug.folds,
  };
}

/** Bootstrap constants, named so a reader can argue with them. */
export const BOOTSTRAP_REPLICATES = 1000;
export const BOOTSTRAP_SEED = 20261213;
export const BOOTSTRAP_LEVEL = 0.5;

/** A tiny deterministic PRNG (mulberry32): same seed, same stream, same bytes. */
function mulberry32(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Rank ranges by residual bootstrap. The live set's residuals
 * log(mcap ÷ predicted) are resampled with replacement — one independent
 * draw per board row per replicate, because the error being replayed is
 * per-protocol pricing dispersion, not calibration error (a k0-only
 * bootstrap would scale every row alike and move no rank at all). Each
 * replicate re-ranks the whole board on log(implied) + residual; a row's
 * range is the central BOOTSTRAP_LEVEL of its replicate ranks, read at
 * floor(q × replicates) of the sorted ranks. Seeded, so two runs over the
 * same snapshot write identical ranges.
 */
export function bootstrapRankRanges(
  snapshot: Snapshot,
  cal: Calibration,
  board: BoardRow[],
  shape: ModelShape = SHAPE,
): { summary: BootstrapRankRanges; ranges: Map<string, { lo: number; hi: number }> } {
  const residuals = snapshot.protocols
    .filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 && p.category !== 'CEX')
    .map((p) => Math.log(p.mcap_usd! / impliedOf(p, snapshot.as_of, cal, shape).implied));
  const logImplied = board.map((r) => Math.log(r.implied_value_usd));
  const replicateRanks: number[][] = board.map(() => []);
  const rand = mulberry32(BOOTSTRAP_SEED);
  for (let b = 0; b < BOOTSTRAP_REPLICATES; b++) {
    const drawn = board.map((r, i) => ({
      i,
      v: logImplied[i]! + residuals[Math.floor(rand() * residuals.length)]!,
    }));
    drawn.sort((a, z) => z.v - a.v || a.i - z.i);
    drawn.forEach((d, pos) => replicateRanks[d.i]!.push(pos + 1));
  }
  const tail = (1 - BOOTSTRAP_LEVEL) / 2;
  const ranges = new Map<string, { lo: number; hi: number }>();
  const widths: number[] = [];
  board.forEach((r, i) => {
    const sorted = [...replicateRanks[i]!].sort((a, z) => a - z);
    const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;
    const lo = at(tail);
    const hi = at(1 - tail);
    ranges.set(r.slug, { lo, hi });
    widths.push(hi - lo);
  });
  return {
    summary: {
      replicates: BOOTSTRAP_REPLICATES,
      level_pct: Math.round(BOOTSTRAP_LEVEL * 100),
      live_n: residuals.length,
      median_width: median(widths, 0),
    },
    ranges,
  };
}

/** The board's categories by implied value, strongest first, for the cover chart. */
export function categoryShares(board: BoardRow[]): CategoryShare[] {
  const byCat = new Map<string, CategoryShare>();
  for (const r of board) {
    const name = r.category ?? 'Other';
    const share = byCat.get(name) ?? { name, rows: 0, tvl: 0, implied: 0 };
    share.rows += 1;
    share.tvl += r.tvl_usd;
    share.implied += r.implied_value_usd;
    byCat.set(name, share);
  }
  return [...byCat.values()].sort((a, b) => b.implied - a.implied || (a.name < b.name ? -1 : 1));
}


// ---------------------------------------------------------------- farm plans

/** The slots a farm plan is built from: everything a step needs, derived from the row. */
export interface FarmSlots {
  name: string;
  chain: string;
  chain2: string;
  capital: number;
  topup: number;
  topup_pct: number;
  hold: number;
  gas_setup: string;
  gas_tx: string;
  rent: string;
  momentum: string;
}

/** Capital by TVL band, nudged off round numbers by the slug's hash. */
function capitalFor(p: SnapshotProtocol): number {
  const base = p.tvl_usd >= 1_000_000_000 ? 500 : p.tvl_usd >= 250_000_000 ? 350 : p.tvl_usd >= 50_000_000 ? 200 : p.tvl_usd >= 20_000_000 ? 120 : 60;
  let cap = base + ((fnv1a(p.slug) % 27) - 13);
  if (cap % 5 === 0) cap += 2;
  return cap;
}

/** The loyalty window by age: the young earn their multiplier over the longest hold. */
function holdFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 90;
  if (age < 365) return 60;
  return 30;
}

/** One chain's gas tier, December 2026: setup cost, follow-up cost, and any refundable rent. */
function gasTier(chain: string): { setup: string; tx: string; rent: string } {
  const c = chain.toLowerCase();
  if (c === 'ethereum') return { setup: '$0.50–$2.50', tx: '$0.20–$1.50', rent: '' };
  if (c === 'bitcoin') return { setup: '$0.50–$2.00', tx: '$0.10–$1.00', rent: '' };
  if (c === 'base' || c === 'arbitrum' || c === 'optimism' || c === 'ink' || c === 'zksync era' || c === 'scroll' || c === 'linea') {
    return { setup: '$0.01–$0.08', tx: '$0.005–$0.05', rent: '' };
  }
  if (
    c === 'solana' || c === 'sui' || c === 'aptos' || c === 'algorand' || c === 'stellar' ||
    c === 'noble' || c === 'xion' || c === 'tron' || c === 'ripple' || c === 'stacks' ||
    c === 'bittensor' || c === 'proton' || c === 'qubic'
  ) {
    return { setup: '$0.002–$0.02', tx: '$0.001–$0.01', rent: ' plus a refundable account rent/reserve of about $0.04–$0.08 (returned when the account closes, not a sunk cost)' };
  }
  return { setup: '$0.03–$0.25', tx: '$0.01–$0.15', rent: '' };
}

/** A momentum cue from the week's move: hot protocols get tranches, cold ones get a check first. */
function momentumCue(change7d: number | null): string {
  if (change7d === null) return '';
  if (change7d > 10) return ' Split the first deposit into two tranches a few days apart — the protocol is running hot.';
  if (change7d < -15) return ' Check the protocol’s liquidity and outflows first, then enter with one smaller tranche.';
  return '';
}

/** The slots for one protocol's plan. */
function slotsFor(p: SnapshotProtocol, age: number | null): FarmSlots {
  const capital = capitalFor(p);
  const h = fnv1a(`${p.slug}:topup`);
  const topupPct = 8 + (h % 18);
  let topup = Math.round((capital * topupPct) / 100);
  if (topup % 5 === 0) topup += 1;
  const chain = p.chains.length > 0 ? p.chains[0]! : 'its main chain';
  const chain2 = p.chains.length > 1 ? p.chains[1]! : chain;
  const gas = gasTier(chain);
  return {
    name: p.name,
    chain,
    chain2,
    capital,
    topup,
    topup_pct: topupPct,
    hold: holdFor(age),
    gas_setup: gas.setup,
    gas_tx: gas.tx,
    rent: gas.rent,
    momentum: momentumCue(p.change_7d),
  };
}

/** Fill {tokens} in a template from the slots. */
function fill(template: string, s: FarmSlots): string {
  return template.replace(/\{(\w+)\}/g, (_m, key: string) => {
    const v = (s as unknown as Record<string, unknown>)[key];
    return v === undefined || v === null ? '' : String(v);
  });
}

/** One category's plan: its main action, its second layer, and its exit note. */
interface CatPlan {
  act: string;
  layer: string;
  note: string;
}

const PLANS: Record<string, CatPlan> = {
  'risk curators': {
    act: 'Deposit ${capital} of USDC into a {name} curated lending vault on {chain} and hold the ERC-4626 shares.{momentum}',
    layer: 'Put the vault receipt tokens to work in a second {name} vault on {chain2}, or post them as collateral in a partner lending market, and vote or delegate in {name}’s governance while a proposal is live.',
    note: 'Check the vault’s utilisation before withdrawing — above 95% you may wait in a queue.',
  },
  dexs: {
    act: 'Swap ${capital} across two or three organic trades on {name} on {chain}, then place about 70% of it as liquidity in its main pool.{momentum}',
    layer: 'Stake the LP tokens in {name}’s gauge or farm, or open a limit order in its second pool, and vote in {name}’s governance when a proposal is open.',
    note: 'Claim the LP fees before you unwind, and watch impermanent loss every week.',
  },
  rwa: {
    act: 'Pass {name}’s allowlist or KYC check, then mint or buy ${capital} of its yield-bearing RWA token on {chain}.{momentum}',
    layer: 'Move about 30% into {name}’s secondary feature — staking or wrapping the RWA token — and take part in a governance vote if one is live.',
    note: 'Note the redemption window (often T+1 to T+5) before you plan an exit.',
  },
  yield: {
    act: 'Deposit ${capital} into a {name} vault or a principal-yield split on {chain}, picking a maturity beyond your {hold}-day hold.{momentum}',
    layer: 'Split about 25% into the other tranche — fixed against variable — and vote in {name}’s governance when a proposal runs.',
    note: 'Claim or compound every two to three weeks and check the yield token’s decay before maturity.',
  },
  lending: {
    act: 'Supply ${capital} of USDC as collateral to {name} on {chain}.{momentum}',
    layer: 'Borrow a healthy 25–30% of the collateral — keep the health factor above 2.5 — put the borrowed funds to work in a second {name} market, and vote or delegate if governance is live.',
    note: 'Repay the loan in full before withdrawing the collateral — never leave dust debt behind.',
  },
  'onchain capital allocator': {
    act: 'Deposit ${capital} into {name}’s main allocation vault on {chain}.{momentum}',
    layer: 'Open a second allocation strategy on {chain2} and delegate or vote in {name}’s governance if a round is open.',
    note: 'Rebalance every three weeks, verify the NAV, and request a withdrawal early when a 3–7 day cooldown applies.',
  },
  derivatives: {
    act: 'Deposit ${capital} of USDC as margin on {name} on {chain}.{momentum}',
    layer: 'Open one small hedge at 1–2x leverage with a stop-loss, place a maker order, and put about 30% of the margin into {name}’s LP or insurance vault; vote in governance if a proposal is live.',
    note: 'Keep to one or two organic trades a week — never open and close a position on the same day.',
  },
  cdp: {
    act: 'Open a CDP vault on {name} on {chain} with ${capital} of collateral and mint stablecoins at 35–40% of it, keeping the collateral ratio above 240%.{momentum}',
    layer: 'Put the minted stablecoins into {name}’s stability pool, staking or official LP, and vote or delegate in governance when a proposal runs.',
    note: 'Check the collateral ratio every week and repay the loan fully before withdrawing collateral.',
  },
  'yield aggregator': {
    act: 'Deposit ${capital} into {name}’s auto-compounding vault on {chain}.{momentum}',
    layer: 'Turn on a second feature — a custom risk allocation or a second-asset strategy — and vote in governance if a proposal is open.',
    note: 'Harvest or rebalance every two to three weeks and check the withdrawal fee before you exit.',
  },
  'basis trading': {
    act: 'Mint or buy ${capital} of {name}’s delta-neutral synthetic dollar on {chain}.{momentum}',
    layer: 'Stake at least 60% of the basis token, or place it in {name}’s official stablecoin pool, and take part in governance when a vote runs.',
    note: 'Review the funding rate weekly and start unstaking early — the cooldown is usually 7–14 days.',
  },
  chain: {
    act: 'Bridge ${capital} to {chain} through {name}’s official or canonical bridge.{momentum}',
    layer: 'Use at least two different native dApps on {chain} — a swap plus lending, staking or an identity mint — and vote in {name}’s governance when a proposal is live.',
    note: 'Keep one or two organic transactions a week and always leave a permanent gas balance on the chain.',
  },
  'liquidity manager': {
    act: 'Deposit ${capital} into a {name} automated liquidity vault on {chain}, choosing a stable or blue-chip pair to keep impermanent loss low.{momentum}',
    layer: 'Open a second vault position in another strategy or on {chain2}, and vote in governance if a proposal runs.',
    note: 'Review rebalancing efficiency every two weeks and compare the final mix with simply holding before you withdraw.',
  },
  'staking pool': {
    act: 'Delegate ${capital} of the native token to a verified validator pool through {name} on {chain}.{momentum}',
    layer: 'Open a second pool, turn on auto-compounding, or vote in {name}’s governance — and keep the receipt tokens.',
    note: 'Hold across many epochs, check uptime and commission every two weeks, and note the unbonding period before you undelegate.',
  },
};

/** Fallback families for the small categories, matched by keyword. */
const FALLBACKS: { test: (c: string) => boolean; plan: CatPlan }[] = [
  {
    test: (c) => c.includes('restak') || c.includes('collateral') || c.includes('anchor btc') || c.includes('decentralized btc') || c.includes('governance incentive'),
    plan: {
      act: 'Deposit ${capital} into {name}’s restaking or collateral vault on {chain} and hold the receipt token.{momentum}',
      layer: 'Restake or delegate the receipt token into a second operator or vault, and vote or delegate in governance when a proposal is live.',
      note: 'Check the operator’s slash history and the vault’s withdrawal delay before you commit.',
    },
  },
  {
    test: (c) => c.includes('stablecoin') || c.includes('leveraged') || c.includes('interest rate') || c.includes('farm'),
    plan: {
      act: 'Mint or deposit ${capital} through {name}’s stablecoin or rate product on {chain}.{momentum}',
      layer: 'Put the minted asset into {name}’s second feature — a farm, a rate swap or an LP — and vote in governance if one runs.',
      note: 'Watch the peg and the rate curve weekly; unwind early if the peg slips more than 1%.',
    },
  },
  {
    test: (c) => c.includes('prediction') || c.includes('insurance') || c.includes('payment') || c.includes('card') || c.includes('index'),
    plan: {
      act: 'Fund ${capital} and open one real position on {name} on {chain} — a market, a policy or an index basket.{momentum}',
      layer: 'Use a second {name} feature — a different market, a second policy or an index rebalance — and vote in governance when a proposal is live.',
      note: 'Settle or roll the position before its expiry; never leave an open market unmonitored.',
    },
  },
  {
    test: (c) => c.includes('cedefi') || c.includes('uncollateralized'),
    plan: {
      act: 'Deposit ${capital} into {name}’s managed vault on {chain}.{momentum}',
      layer: 'Open a second vault or credit line on {chain2} and take part in governance or a delegation round if one is live.',
      note: 'Read the custodian and counterparty terms first — managed vaults carry off-chain risk.',
    },
  },
];

const GENERIC_PLAN: CatPlan = {
  act: 'Deposit ${capital} of USDC into {name} on {chain} and keep the position open.{momentum}',
  layer: 'Use a second {name} feature — a different pool, vault or market — and vote in governance if a proposal is live.',
  note: 'Read the protocol’s own documentation for its points rules before you commit capital.',
};

/** A category's plan: exact match first, then a fallback family, then the generic plan. */
function planFor(category: string | null): CatPlan {
  const c = (category ?? '').toLowerCase();
  if (Object.prototype.hasOwnProperty.call(PLANS, c)) return PLANS[c]!;
  for (const f of FALLBACKS) if (f.test(c)) return f.plan;
  return GENERIC_PLAN;
}


/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/**
 * A protocol's farm plan: six steps, each an action with a cost and a time. The
 * plan is derived from the protocol's own record (category, chains, TVL, age,
 * momentum), never from a hand-written list of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): string[] {
  const s = slotsFor(p, age);
  const plan = planFor(p.category);
  return [
    {
      text: 'Start from one wallet you already use for real on-chain activity, funded from an established wallet — never fund or withdraw to the same exchange deposit address across wallets, and never split funds across many fresh wallets. Keep the seed phrase offline. Vary amounts and timing across weeks — identical transactions on the same day are the classic cluster tell.',
      cost: `about ${s.gas_tx} of gas for the first transaction`,
      time: '5 minutes',
    },
    {
      text: fill(plan.act, s),
      cost: `$${s.capital} of capital and about ${s.gas_setup} of gas${s.rent}`,
      time: '15 minutes to set up',
    },
    {
      text: fill(plan.layer, s),
      cost: `about ${s.gas_tx} of gas`,
      time: '20 minutes',
    },
    {
      text: `Hold everything untouched for ${s.hold} days so the activity counts across more than one snapshot window and builds time-weighted loyalty — never withdraw partway, a partial withdrawal resets the loyalty multiplier; only add non-round top-ups of about $${s.topup} on scattered days, varying the day and hour, and never close and reopen the position on the same day.`,
      cost: `the $${s.capital} stays in the position plus about $${s.topup} of top-ups`,
      time: `${s.hold} days`,
    },
    {
      text: `Open ${s.name}’s own points or rewards page from its official documentation and check your standing. ${fill(plan.note, s)} Never pay a fee to claim: a real claim costs only standard gas.`,
      cost: 'no fee to check; a claim costs only standard gas',
      time: '10 minutes',
    },
    {
      text: 'Write the wallet, the dates and every transaction hash in a farm log. The implied value is a model estimate, not a promise that a token launches — and no farm plan guarantees an allocation.',
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ].map((step) => stepText(step));
}

/** The midpoint of a gas tier's "$lo–$hi" range, so verdicts price the plan's own tiers. */
function rangeMid(tier: string): number {
  const nums = tier.match(/[\d.]+/g)?.map(Number) ?? [];
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/** Scenario constants for the farm verdict, named so a reader can argue with them. */
export const FARM_DISTRIBUTION_SHARE = 0.05;
export const FARM_ACTIVE_MINUTES = 70;
export const FARM_THRESHOLD_PER_HOUR = 1;

/**
 * One row's farm verdict, derived from the same slots its farm plan is built
 * from — capital, hold and gas tiers — never from a separate hand-made table.
 * Scenario gross is the plan capital's pro-rata share of a 5%-of-implied
 * distribution; net subtracts the plan's gas (setup once, follow-up twice,
 * tier midpoints; refundable rent is returned, so it is not a cost) and the
 * rate divides by active time only. It is an implied-value-per-farm-hour
 * scenario, not a promised return: if no token launches, the scenario is $0.
 */
export function farmVerdict(p: SnapshotProtocol, age: number | null, implied: number): FarmVerdict {
  const s = slotsFor(p, age);
  const gas = rangeMid(s.gas_setup) + 2 * rangeMid(s.gas_tx);
  const gross = (implied * FARM_DISTRIBUTION_SHARE * s.capital) / p.tvl_usd;
  const netPerHour = (gross - gas) / (FARM_ACTIVE_MINUTES / 60);
  return {
    label: netPerHour >= FARM_THRESHOLD_PER_HOUR ? 'FARM' : netPerHour >= 0 ? 'MARGINAL' : 'WAIT',
    net_per_hour: round4(netPerHour),
    scenario_gross_usd: round4(gross),
    gas_usd: round4(gas),
    capital_usd: s.capital,
    hold_days: s.hold,
    active_minutes: FARM_ACTIVE_MINUTES,
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) return `the board holds ${board.length} rows, outside 100..4000`;
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, shape: ModelShape = SHAPE): { board: BoardRow[]; radar: RadarData } {
  const cal = calibrate(snapshot);
  const board = buildBoard(snapshot, cal, shape);
  const bootstrap = bootstrapRankRanges(snapshot, cal, board, shape);
  const live = liveRows(snapshot);
  const index = new Map(snapshot.protocols.map((p) => [p.slug, p]));
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model: { ...shape, ...cal },
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    screened_size: snapshot.protocols.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    mcap_recorded_size: snapshot.protocols.filter((p) => p.mcap_usd !== null).length,
    token_no_mcap_size: snapshot.protocols.filter((p) => p.mcap_usd === null && (p.gecko_id !== null || p.symbol !== null)).length,
    excluded_pre_token_size: snapshot.protocols.filter((p) => isPreToken(p) && !board.some((r) => r.slug === p.slug)).length,
    excluded_bridges: cal.excluded_bridges,
    validation: heldOutValidation(snapshot, cal, shape),
    bootstrap: bootstrap.summary,
    rows: board.map((r) => ({
      rank: r.rank,
      slug: r.slug,
      name: r.name,
      category: r.category,
      chains: r.chains,
      tvl_usd: r.tvl_usd,
      change_7d: r.change_7d,
      age_days: r.age_days,
      implied_value_usd: r.implied_value_usd,
      factors: r.factors,
      farm_steps: r.farm_steps,
      farm_verdict: farmVerdict(index.get(r.slug)!, r.age_days, r.implied_value_usd),
      rank_lo: bootstrap.ranges.get(r.slug)!.lo,
      rank_hi: bootstrap.ranges.get(r.slug)!.hi,
      wl: snapshot.watchlist.includes(r.slug),
    })),
    live,
    buckets: calibBuckets(snapshot),
    categories: categoryShares(board).slice(0, 8),
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
