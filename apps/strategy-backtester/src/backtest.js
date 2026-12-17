// Strategy backtesting engine: synthetic markets, indicators, strategies, a cost-aware simulator,
// performance metrics and an overfitting check. No dependencies; runs in browsers and Node 20+.
//
// Conventions
// - Prices are daily closes. Day t's return is close[t] / close[t-1] - 1.
// - A strategy turns closes into a target position per day, signal[t] in [-2, 2], using only
//   close[0..t]. The simulator then holds signal[t - lag] during day t. With lag = 1 (the default)
//   a decision made at today's close earns tomorrow's return: no look-ahead.
// - Costs are charged on every change of position, in basis points of the traded notional.
// - Annualisation uses 252 trading days. Sharpe and Sortino assume a zero risk-free rate.

export const DAYS = 252;

// ---------- random numbers ----------

/** Seeded uniform generator (mulberry32) with a Box-Muller normal. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  const uniform = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let spare = null;
  uniform.normal = () => {
    if (spare !== null) { const s = spare; spare = null; return s; }
    let u = 0;
    while (u === 0) u = uniform();
    const r = Math.sqrt(-2 * Math.log(u)), th = 2 * Math.PI * uniform();
    spare = r * Math.sin(th);
    return r * Math.cos(th);
  };
  return uniform;
}

// ---------- synthetic market ----------

export const REGIMES = {
  bull: { mu: 0.18, vol: 0.14 },
  bear: { mu: -0.25, vol: 0.32 },
  flat: { mu: 0.0, vol: 0.11 },
};

/**
 * A regime-switching geometric Brownian motion. Each day the market stays in its regime with
 * probability `stay`, otherwise it jumps to another regime picked by `weights`.
 * With regimes = false it is a plain random walk with zero drift: no strategy has a real edge.
 */
export function syntheticPrices({ days = 1260, seed = 1, s0 = 100, stay = 0.985, weights = { bull: 0.5, bear: 0.2, flat: 0.3 }, regimes = true, vol = 0.18 } = {}) {
  const r = rng(seed), dt = 1 / DAYS;
  const names = Object.keys(weights), total = names.reduce((s, k) => s + weights[k], 0);
  const pick = () => { let u = r() * total; for (const k of names) { u -= weights[k]; if (u <= 0) return k; } return names.at(-1); };
  const close = new Float64Array(days), regime = new Array(days);
  let state = regimes ? pick() : "flat";
  close[0] = s0; regime[0] = state;
  for (let t = 1; t < days; t++) {
    if (regimes && r() > stay) { let next = pick(); while (next === state && names.length > 1) next = pick(); state = next; }
    const { mu, vol: v } = regimes ? REGIMES[state] : { mu: 0, vol };
    close[t] = close[t - 1] * Math.exp((mu - 0.5 * v * v) * dt + v * Math.sqrt(dt) * r.normal());
    regime[t] = state;
  }
  return { close: Array.from(close), regime };
}

// ---------- indicators (NaN until enough history) ----------

export function sma(x, n) {
  const out = new Array(x.length).fill(NaN);
  let s = 0;
  for (let i = 0; i < x.length; i++) {
    s += x[i];
    if (i >= n) s -= x[i - n];
    if (i >= n - 1) out[i] = s / n;
  }
  return out;
}

/** Exponential moving average with alpha = 2 / (n + 1), started from the first value (pandas ewm(span=n, adjust=False)). */
export function ema(x, n) {
  const a = 2 / (n + 1), out = new Array(x.length);
  out[0] = x[0];
  for (let i = 1; i < x.length; i++) out[i] = a * x[i] + (1 - a) * out[i - 1];
  return out;
}

/** Rolling population standard deviation (ddof = 0), as Bollinger defined the bands. */
export function rollingStd(x, n) {
  const out = new Array(x.length).fill(NaN);
  for (let i = n - 1; i < x.length; i++) {
    let m = 0; for (let j = i - n + 1; j <= i; j++) m += x[j]; m /= n;
    let v = 0; for (let j = i - n + 1; j <= i; j++) v += (x[j] - m) ** 2;
    out[i] = Math.sqrt(v / n);
  }
  return out;
}

export function bollinger(x, n = 20, k = 2) {
  const mid = sma(x, n), sd = rollingStd(x, n);
  return { mid, upper: mid.map((m, i) => m + k * sd[i]), lower: mid.map((m, i) => m - k * sd[i]) };
}

/** Wilder's RSI: the first average gain and loss are simple means of n changes, then smoothed with alpha = 1/n. */
export function rsi(x, n = 14) {
  const out = new Array(x.length).fill(NaN);
  if (x.length <= n) return out;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) { const d = x[i] - x[i - 1]; if (d > 0) g += d; else l -= d; }
  g /= n; l /= n;
  const val = () => (l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l));
  out[n] = val();
  for (let i = n + 1; i < x.length; i++) {
    const d = x[i] - x[i - 1];
    g = (g * (n - 1) + Math.max(d, 0)) / n;
    l = (l * (n - 1) + Math.max(-d, 0)) / n;
    out[i] = val();
  }
  return out;
}

/** Annualised volatility of daily log returns over the last n days. */
export function realisedVol(x, n = 20) {
  const lr = x.map((v, i) => (i ? Math.log(v / x[i - 1]) : NaN));
  const out = new Array(x.length).fill(NaN);
  for (let i = n; i < x.length; i++) {
    let m = 0; for (let j = i - n + 1; j <= i; j++) m += lr[j]; m /= n;
    let v = 0; for (let j = i - n + 1; j <= i; j++) v += (lr[j] - m) ** 2;
    out[i] = Math.sqrt((v / (n - 1)) * DAYS);
  }
  return out;
}

// ---------- strategies: closes in, target positions out ----------

export const STRATEGIES = {
  buyHold: {
    label: "Buy and hold", params: {},
    signal: (c) => c.map(() => 1),
  },
  smaCross: {
    label: "Moving-average crossover", params: { fast: 20, slow: 100, short: 0 },
    signal: (c, { fast, slow, short }) => {
      const f = sma(c, fast), s = sma(c, slow);
      return c.map((_, i) => (Number.isNaN(s[i]) || Number.isNaN(f[i]) ? 0 : f[i] > s[i] ? 1 : short ? -1 : 0));
    },
  },
  rsiReversion: {
    label: "RSI mean reversion", params: { n: 14, lower: 30, exit: 55 },
    signal: (c, { n, lower, exit }) => {
      const r = rsi(c, n), out = new Array(c.length).fill(0);
      let pos = 0;
      for (let i = 0; i < c.length; i++) {
        if (Number.isNaN(r[i])) continue;
        if (pos === 0 && r[i] < lower) pos = 1;
        else if (pos === 1 && r[i] > exit) pos = 0;
        out[i] = pos;
      }
      return out;
    },
  },
  momentum: {
    label: "Time-series momentum, volatility-targeted", params: { lookback: 120, target: 0.15, short: 1 },
    signal: (c, { lookback, target, short }) => {
      const v = realisedVol(c, 20);
      return c.map((p, i) => {
        if (i < lookback || Number.isNaN(v[i])) return 0;
        const dir = p > c[i - lookback] ? 1 : short ? -1 : 0;
        return dir * Math.min(2, target / Math.max(v[i], 1e-9));
      });
    },
  },
  bollingerRevert: {
    label: "Bollinger band reversion", params: { n: 20, k: 2 },
    signal: (c, { n, k }) => {
      const b = bollinger(c, n, k), out = new Array(c.length).fill(0);
      let pos = 0;
      for (let i = 0; i < c.length; i++) {
        if (Number.isNaN(b.mid[i])) continue;
        if (c[i] < b.lower[i]) pos = 1;
        else if (c[i] > b.upper[i]) pos = -1;
        else if ((pos === 1 && c[i] >= b.mid[i]) || (pos === -1 && c[i] <= b.mid[i])) pos = 0;
        out[i] = pos;
      }
      return out;
    },
  },
};

// ---------- simulator ----------

/**
 * Runs a position series against prices.
 * held[t] = signal[t - lag]; gross[t] = held[t] * ret[t]; cost[t] = |held[t] - held[t-1]| * (fee + slippage) / 1e4.
 * lag = 0 is look-ahead (trading on a close you could not yet know); the page offers it only to show the bias.
 */
export function backtest(close, signal, { feeBps = 1, slippageBps = 2, lag = 1 } = {}) {
  if (close.length !== signal.length) throw new Error("close and signal lengths differ");
  if (!(lag >= 0)) throw new RangeError("lag cannot be negative");
  const n = close.length, held = new Array(n).fill(0), ret = new Array(n).fill(0), net = new Array(n).fill(0), cost = new Array(n).fill(0), equity = new Array(n).fill(1);
  const c = (feeBps + slippageBps) / 1e4;
  for (let t = 1; t < n; t++) {
    held[t] = t - lag >= 0 ? signal[t - lag] : 0;
    ret[t] = close[t] / close[t - 1] - 1;
    cost[t] = Math.abs(held[t] - held[t - 1]) * c;
    net[t] = held[t] * ret[t] - cost[t];
    equity[t] = equity[t - 1] * (1 + net[t]);
  }
  return { held, ret, net, cost, equity, trades: trades(close, held) };
}

/** Round trips: a trade opens when the position's sign changes from flat or flips, and closes at the next sign change. */
export function trades(close, held) {
  const out = [];
  let open = null;
  const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  for (let t = 1; t < held.length; t++) {
    const s = sign(held[t]), prev = sign(held[t - 1]);
    if (s === prev) continue;
    if (open) { out.push({ ...open, exit: t - 1, ret: open.dir * (close[t - 1] / close[open.entry - 1] - 1) }); open = null; }
    if (s !== 0) open = { entry: t, dir: s };
  }
  if (open) out.push({ ...open, exit: held.length - 1, ret: open.dir * (close.at(-1) / close[open.entry - 1] - 1), open: true });
  return out;
}

// ---------- metrics ----------

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const std = (a, m = mean(a)) => Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1));

export function drawdown(equity) {
  let peak = -Infinity, maxDD = 0, maxLen = 0, peakAt = 0;
  const dd = equity.map((e, i) => {
    if (e >= peak) { peak = e; peakAt = i; }
    const d = e / peak - 1;
    if (d < maxDD) maxDD = d;
    if (d < 0) maxLen = Math.max(maxLen, i - peakAt);
    return d;
  });
  return { series: dd, max: maxDD, longest: maxLen };
}

/** Metrics over daily net returns; the first day (no return yet) is excluded. */
export function metrics(res) {
  const r = res.net.slice(1), eq = res.equity, n = r.length, years = n / DAYS;
  const m = mean(r), s = std(r, m);
  const down = Math.sqrt(r.reduce((acc, v) => acc + Math.min(v, 0) ** 2, 0) / n);
  const dd = drawdown(eq);
  const tr = res.trades, closed = tr.filter((t) => !t.open);
  const cagr = eq.at(-1) ** (1 / years) - 1;
  let turnover = 0; for (let t = 1; t < res.held.length; t++) turnover += Math.abs(res.held[t] - res.held[t - 1]);
  return {
    totalReturn: eq.at(-1) - 1,
    cagr,
    vol: s * Math.sqrt(DAYS),
    sharpe: s > 0 ? (m / s) * Math.sqrt(DAYS) : 0,
    sortino: down > 0 ? (m / down) * Math.sqrt(DAYS) : 0,
    maxDrawdown: dd.max,
    longestDrawdown: dd.longest,
    calmar: dd.max < 0 ? cagr / -dd.max : 0,
    exposure: res.held.slice(1).filter((h) => h !== 0).length / n,
    turnover: turnover / years,
    costPaid: res.cost.reduce((a, b) => a + b, 0),
    trades: tr.length,
    winRate: closed.length ? closed.filter((t) => t.ret > 0).length / closed.length : NaN,
    skew: moment(r, 3), kurtosis: moment(r, 4),
    days: n,
  };
}

/** Standardised central moment (population), e.g. 3 = skewness, 4 = kurtosis (3 for a normal). */
export function moment(a, k) {
  const m = mean(a), n = a.length;
  const s2 = a.reduce((s, v) => s + (v - m) ** 2, 0) / n;
  return a.reduce((s, v) => s + (v - m) ** k, 0) / n / s2 ** (k / 2);
}

// ---------- statistics of the Sharpe ratio ----------

/**
 * Standard normal CDF. Marsaglia's (2004) Taylor series near the centre (absolute error about 1e-15);
 * below -3 the continued fraction for the Mills ratio, which keeps full relative accuracy in the tail.
 */
export function normCdf(x) {
  if (x > 3) return 1 - normCdf(-x);
  const pdf = Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
  if (x < -3) {
    const z = -x;
    let f = z;
    for (let k = 60; k >= 1; k--) f = z + k / f;
    return pdf / f;
  }
  let s = x, t = 0, b = x;
  const q = x * x;
  for (let i = 3; s !== t; i += 2) { t = s; b *= q / i; s = t + b; }
  return 0.5 + s * pdf;
}

/** Inverse normal CDF: Acklam's rational approximation, then one Halley step on normCdf (error below 1e-13). */
export function normInv(p) {
  if (!(p > 0 && p < 1)) throw new RangeError("p must be in (0, 1)");
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  let x;
  if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  else if (p > 1 - 0.02425) { const q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  else { const q = p - 0.5, r = q * q; x = ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
  // Halley refinement, done on the smaller tail so the residual keeps its relative accuracy.
  const e = p < 0.5 ? normCdf(x) - p : (1 - p) - normCdf(-x);
  const u = e * Math.sqrt(2 * Math.PI) * Math.exp((x * x) / 2);
  return x - u / (1 + (x * u) / 2);
}

/**
 * Probabilistic Sharpe ratio (Bailey and López de Prado, 2012): the probability that the true
 * per-period Sharpe exceeds `benchmark`, given n observations with this skewness and kurtosis.
 */
export function probabilisticSharpe(sr, n, skew, kurt, benchmark = 0) {
  const denom = Math.sqrt(1 - skew * sr + ((kurt - 1) / 4) * sr * sr);
  return normCdf(((sr - benchmark) * Math.sqrt(n - 1)) / denom);
}

/**
 * Expected maximum Sharpe among `trials` independent strategies with no edge, whose Sharpe ratios
 * vary with variance `variance` (Bailey and López de Prado, 2014, "The Deflated Sharpe Ratio").
 */
export function expectedMaxSharpe(trials, variance) {
  if (trials < 2) return 0;
  const g = 0.5772156649015329;
  return Math.sqrt(variance) * ((1 - g) * normInv(1 - 1 / trials) + g * normInv(1 - 1 / (trials * Math.E)));
}

// ---------- overfitting lab ----------

/**
 * Tries every (fast, slow) crossover on the in-sample part and scores the same rules out of sample.
 * Returns both Sharpe grids, the in-sample winner, and the deflated Sharpe ratio of that winner:
 * the probability its edge is real once the number of rules tried is accounted for.
 */
export function overfitGrid(close, { fasts = [5, 10, 15, 20, 30, 40, 50], slows = [50, 75, 100, 125, 150, 200], split = 0.6, short = 1, feeBps = 1, slippageBps = 2 } = {}) {
  const cut = Math.floor(close.length * split);
  const isGrid = [], oosGrid = [], perDay = [];
  let best = null;
  for (const f of fasts) {
    const rowI = [], rowO = [];
    for (const s of slows) {
      if (f >= s) { rowI.push(NaN); rowO.push(NaN); continue; }
      // Out of sample, the indicators are warmed up on in-sample history so no days are wasted,
      // but only returns after the cut are scored.
      const full = backtest(close, STRATEGIES.smaCross.signal(close, { fast: f, slow: s, short }), { feeBps, slippageBps });
      const isR = full.net.slice(1, cut), oosR = full.net.slice(cut);
      const sI = sharpeOf(isR), sO = sharpeOf(oosR);
      rowI.push(sI); rowO.push(sO); perDay.push(sI / Math.sqrt(DAYS));
      if (!best || sI > best.isSharpe) best = { fast: f, slow: s, isSharpe: sI, oosSharpe: sO, isReturns: isR };
    }
    isGrid.push(rowI); oosGrid.push(rowO);
  }
  const trials = perDay.length;
  const mu = mean(perDay), variance = perDay.reduce((s, v) => s + (v - mu) ** 2, 0) / (trials - 1);
  const srStar = expectedMaxSharpe(trials, variance);
  const r = best.isReturns, srBest = best.isSharpe / Math.sqrt(DAYS);
  const deflated = probabilisticSharpe(srBest, r.length, moment(r, 3), moment(r, 4), srStar);
  const naive = probabilisticSharpe(srBest, r.length, moment(r, 3), moment(r, 4), 0);
  delete best.isReturns;
  return { fasts, slows, cut, isGrid, oosGrid, best, trials, expectedMaxAnnual: srStar * Math.sqrt(DAYS), deflated, naive };
}

export function sharpeOf(r) {
  const m = mean(r), s = std(r, m);
  return s > 0 ? (m / s) * Math.sqrt(DAYS) : 0;
}
