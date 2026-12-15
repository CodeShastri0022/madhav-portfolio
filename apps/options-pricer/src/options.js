// Option pricing: Black-Scholes-Merton, Cox-Ross-Rubinstein trees and Monte Carlo.
// No dependencies; runs in browsers and Node 20+.
//
// Inputs everywhere: S spot, K strike, T years to expiry, r continuously compounded risk-free rate,
// q continuous dividend yield, sigma annual volatility. Rates and volatility are decimals (0.05 = 5%).

const SQRT2PI = Math.sqrt(2 * Math.PI);

/** Standard normal density. */
export const pdf = (x) => Math.exp(-0.5 * x * x) / SQRT2PI;

/**
 * Standard normal CDF, Marsaglia (2004), "Evaluating the Normal Distribution", J. Stat. Software 11(4).
 * A Taylor series around 0; absolute error about 1e-15. Tails beyond ±8 use the asymptotic bound.
 */
export function cdf(x) {
  if (x < -8) return 0;
  if (x > 8) return 1;
  let s = x, t = 0, b = x;
  const q = x * x;
  for (let i = 3; s !== t; i += 2) {
    t = s;
    b *= q / i;
    s = t + b;
  }
  return 0.5 + s * pdf(x);
}

function check({ S, K, T, sigma }) {
  if (!(S > 0)) throw new RangeError("spot must be positive");
  if (!(K > 0)) throw new RangeError("strike must be positive");
  if (!(T >= 0)) throw new RangeError("time to expiry cannot be negative");
  if (!(sigma >= 0)) throw new RangeError("volatility cannot be negative");
}

/**
 * Black-Scholes-Merton price and Greeks for a European option.
 * Theta is per year (divide by 365 for per calendar day); vega and rho are per 1.00 change (divide by 100 for per point).
 */
export function blackScholes({ type = "call", S, K, T, r = 0, q = 0, sigma }) {
  check({ S, K, T, sigma });
  const call = type === "call";
  const dfr = Math.exp(-r * T), dfq = Math.exp(-q * T);
  if (T === 0 || sigma === 0) {
    // No uncertainty left: the option is worth its discounted intrinsic value on the forward.
    const F = S * Math.exp((r - q) * T);
    const itm = call ? F > K : F < K;
    const price = dfr * Math.max(call ? F - K : K - F, 0);
    return { price, delta: itm ? (call ? dfq : -dfq) : 0, gamma: 0, vega: 0, theta: 0, rho: itm ? (call ? K * T * dfr : -K * T * dfr) : 0, d1: NaN, d2: NaN };
  }
  const v = sigma * Math.sqrt(T);
  const d1 = (Math.log(S / K) + (r - q + 0.5 * sigma * sigma) * T) / v;
  const d2 = d1 - v;
  const n1 = pdf(d1);
  let price, delta, theta, rho;
  if (call) {
    price = S * dfq * cdf(d1) - K * dfr * cdf(d2);
    delta = dfq * cdf(d1);
    theta = (-S * dfq * n1 * sigma) / (2 * Math.sqrt(T)) - r * K * dfr * cdf(d2) + q * S * dfq * cdf(d1);
    rho = K * T * dfr * cdf(d2);
  } else {
    price = K * dfr * cdf(-d2) - S * dfq * cdf(-d1);
    delta = -dfq * cdf(-d1);
    theta = (-S * dfq * n1 * sigma) / (2 * Math.sqrt(T)) + r * K * dfr * cdf(-d2) - q * S * dfq * cdf(-d1);
    rho = -K * T * dfr * cdf(-d2);
  }
  const gamma = (dfq * n1) / (S * v);
  const vega = S * dfq * n1 * Math.sqrt(T);
  const vanna = (-dfq * n1 * d2) / sigma;
  const volga = (vega * d1 * d2) / sigma;
  return { price, delta, gamma, vega, theta, rho, vanna, volga, d1, d2 };
}

/** No-arbitrage bounds for a European option price. */
export function bounds({ type = "call", S, K, T, r = 0, q = 0 }) {
  const fwdS = S * Math.exp(-q * T), pvK = K * Math.exp(-r * T);
  return type === "call" ? { lower: Math.max(fwdS - pvK, 0), upper: fwdS } : { lower: Math.max(pvK - fwdS, 0), upper: pvK };
}

/**
 * Implied volatility from a market price: Newton's method on vega, falling back to bisection
 * whenever a Newton step leaves the bracket. Returns {sigma, iterations}.
 */
export function impliedVol({ type = "call", price, S, K, T, r = 0, q = 0, tol = 1e-10, maxIter = 200 }) {
  const b = bounds({ type, S, K, T, r, q });
  if (!(T > 0)) throw new RangeError("implied volatility needs time to expiry");
  if (!(price > b.lower && price < b.upper)) throw new RangeError(`price must be between ${b.lower.toFixed(4)} and ${b.upper.toFixed(4)} (no-arbitrage bounds)`);
  let lo = 1e-9, hi = 10, x = Math.sqrt((2 * Math.abs(Math.log((S * Math.exp((r - q) * T)) / K))) / T) || 0.2;
  x = Math.min(Math.max(x, 0.05), 3);
  for (let i = 1; i <= maxIter; i++) {
    const g = blackScholes({ type, S, K, T, r, q, sigma: x });
    const diff = g.price - price;
    if (Math.abs(diff) < tol) return { sigma: x, iterations: i };
    if (diff > 0) hi = x;
    else lo = x;
    let next = x - diff / g.vega;
    if (!(next > lo && next < hi) || !Number.isFinite(next)) next = 0.5 * (lo + hi);
    if (Math.abs(next - x) < 1e-15) return { sigma: next, iterations: i };
    x = next;
  }
  throw new Error("implied volatility did not converge");
}

/**
 * Cox-Ross-Rubinstein binomial tree. American options check early exercise at every node.
 * Returns {price, delta, gamma, theta, earlyExercise} where earlyExercise lists the boundary:
 * for each time step, the spot level at which exercising first beats holding.
 */
export function binomial({ type = "call", style = "american", S, K, T, r = 0, q = 0, sigma, steps = 500 }) {
  check({ S, K, T, sigma });
  if (!(T > 0 && sigma > 0)) return { price: blackScholes({ type, S, K, T, r, q, sigma }).price, delta: NaN, gamma: NaN, theta: NaN, earlyExercise: [] };
  const n = Math.max(3, Math.floor(steps));
  const dt = T / n;
  const u = Math.exp(sigma * Math.sqrt(dt)), d = 1 / u;
  const disc = Math.exp(-r * dt);
  const p = (Math.exp((r - q) * dt) - d) / (u - d);
  if (!(p > 0 && p < 1)) throw new RangeError("too few steps for these inputs: the risk-neutral probability is outside (0, 1)");
  const pay = type === "call" ? (s) => Math.max(s - K, 0) : (s) => Math.max(K - s, 0);
  const american = style === "american";
  const v = new Float64Array(n + 1);
  for (let j = 0; j <= n; j++) v[j] = pay(S * u ** j * d ** (n - j));
  const boundary = [];
  let level1 = null, level2 = null;
  for (let i = n - 1; i >= 0; i--) {
    let edge = null;
    for (let j = 0; j <= i; j++) {
      const hold = disc * (p * v[j + 1] + (1 - p) * v[j]);
      if (american) {
        const s = S * u ** j * d ** (i - j);
        const ex = pay(s);
        if (ex > hold) {
          v[j] = ex;
          if (type === "put" ? edge === null || s > edge : edge === null || s < edge) edge = s;
          continue;
        }
      }
      v[j] = hold;
    }
    if (edge !== null) boundary.push({ t: i * dt, spot: edge });
    if (i === 2) level2 = [v[0], v[1], v[2]];
    if (i === 1) level1 = [v[0], v[1]];
  }
  const Su = S * u, Sd = S * d;
  const delta = (level1[1] - level1[0]) / (Su - Sd);
  const Suu = S * u * u, Sdd = S * d * d;
  const gamma = ((level2[2] - level2[1]) / (Suu - S) - (level2[1] - level2[0]) / (S - Sdd)) / (0.5 * (Suu - Sdd));
  const theta = (level2[1] - v[0]) / (2 * dt);
  return { price: v[0], delta, gamma, theta, earlyExercise: boundary.reverse() };
}

// ---------- Monte Carlo ----------
/** Seeded generator: xoshiro128** (Blackman and Vigna). Returns a function giving uniforms in (0, 1). */
export function rng(seed = 1) {
  let a = seed >>> 0 || 1, b = 0x9e3779b9, c = 0x243f6a88, d = 0xb7e15162;
  const next = () => {
    const r = Math.imul(rotl(Math.imul(b, 5), 7), 9);
    const t = b << 9;
    c ^= a; d ^= b; b ^= c; a ^= d; c ^= t; d = rotl(d, 11);
    return (r >>> 0) / 4294967296;
  };
  for (let i = 0; i < 16; i++) next();
  return () => {
    let x;
    do x = next(); while (x === 0);
    return x;
  };
}
const rotl = (x, k) => (x << k) | (x >>> (32 - k));

/** Standard normal draws by the Marsaglia polar method. */
export function normals(uniform) {
  let spare = null;
  return () => {
    if (spare !== null) { const s = spare; spare = null; return s; }
    let u, v, s;
    do { u = 2 * uniform() - 1; v = 2 * uniform() - 1; s = u * u + v * v; } while (s >= 1 || s === 0);
    const m = Math.sqrt((-2 * Math.log(s)) / s);
    spare = v * m;
    return u * m;
  };
}

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
function stats(xs) {
  const m = mean(xs);
  let ss = 0;
  for (const x of xs) ss += (x - m) * (x - m);
  const se = Math.sqrt(ss / (xs.length - 1) / xs.length);
  return { price: m, stderr: se, ci95: [m - 1.959964 * se, m + 1.959964 * se] };
}

/** Closed-form price of a geometric-average Asian option with discrete fixings (Kemna and Vorst style). */
export function geometricAsian({ type = "call", S, K, T, r = 0, q = 0, sigma, fixings }) {
  const n = fixings, dt = T / n;
  const tbar = (dt * (n + 1)) / 2; // mean fixing time
  const varG = ((sigma * sigma * dt) * (n + 1) * (2 * n + 1)) / (6 * n); // variance of ln G
  const mu = Math.log(S) + (r - q - 0.5 * sigma * sigma) * tbar;
  const sd = Math.sqrt(varG);
  const d1 = (mu - Math.log(K) + varG) / sd, d2 = d1 - sd;
  const EG = Math.exp(mu + 0.5 * varG);
  const df = Math.exp(-r * T);
  return type === "call" ? df * (EG * cdf(d1) - K * cdf(d2)) : df * (K * cdf(-d2) - EG * cdf(-d1));
}

/**
 * Monte Carlo pricing under geometric Brownian motion.
 *   payoff: "european" (terminal value only) or "asian" (arithmetic average of `fixings` equally spaced prices)
 *   antithetic: pair each path with its mirror image
 *   control: use a control variate with a known price (the discounted terminal spot for European,
 *            the geometric-average Asian for Asian), with the coefficient estimated from the same paths
 * Returns {price, stderr, ci95, paths, plain} where `plain` is the estimate without the control variate.
 */
export function monteCarlo({ type = "call", payoff = "european", S, K, T, r = 0, q = 0, sigma, paths = 100000, fixings = 12, seed = 42, antithetic = true, control = true, samplePaths = 0 }) {
  check({ S, K, T, sigma });
  const z = normals(rng(seed));
  const call = type === "call";
  const df = Math.exp(-r * T);
  const steps = payoff === "asian" ? Math.max(1, Math.floor(fixings)) : 1;
  const dt = T / steps;
  const drift = (r - q - 0.5 * sigma * sigma) * dt, vol = sigma * Math.sqrt(dt);
  const pairs = antithetic ? Math.ceil(paths / 2) : paths;
  const Y = [], X = [];
  const shown = [];
  const draws = new Float64Array(steps);
  for (let i = 0; i < pairs; i++) {
    for (let k = 0; k < steps; k++) draws[k] = z();
    const sides = antithetic ? [1, -1] : [1];
    let y = 0, x = 0;
    for (const sign of sides) {
      let lnS = Math.log(S), sum = 0, sumLn = 0;
      const trail = shown.length < samplePaths ? [S] : null;
      for (let k = 0; k < steps; k++) {
        lnS += drift + vol * sign * draws[k];
        const s = Math.exp(lnS);
        sum += s;
        sumLn += lnS;
        if (trail) trail.push(s);
      }
      if (trail) shown.push(trail);
      const avg = payoff === "asian" ? sum / steps : Math.exp(lnS);
      y += df * Math.max(call ? avg - K : K - avg, 0);
      if (payoff === "asian") { const g = Math.exp(sumLn / steps); x += df * Math.max(call ? g - K : K - g, 0); }
      else x += df * Math.exp(lnS);
    }
    Y.push(y / sides.length);
    X.push(x / sides.length);
  }
  const plain = stats(Y);
  let result = plain, beta = 0;
  if (control) {
    const known = payoff === "asian" ? geometricAsian({ type, S, K, T, r, q, sigma, fixings: steps }) : S * Math.exp(-q * T);
    const my = mean(Y), mx = mean(X);
    let cov = 0, vx = 0;
    for (let i = 0; i < Y.length; i++) { cov += (Y[i] - my) * (X[i] - mx); vx += (X[i] - mx) ** 2; }
    beta = vx > 0 ? cov / vx : 0;
    result = stats(Y.map((y, i) => y - beta * (X[i] - known)));
  }
  return { ...result, paths: pairs * (antithetic ? 2 : 1), beta, plain, samplePaths: shown };
}

// ---------- strategies ----------
/** Value at expiry of a set of legs: {kind: "call"|"put"|"stock", strike, qty (+ long, - short), premium}. */
export function payoffAt(legs, s) {
  let v = 0;
  for (const l of legs) {
    const q = l.qty ?? 1;
    if (l.kind === "stock") v += q * (s - (l.premium ?? 0));
    else v += q * (Math.max(l.kind === "call" ? s - l.strike : l.strike - s, 0) - (l.premium ?? 0));
  }
  return v;
}

/** Break-even spots of a strategy at expiry, found on a grid then refined by bisection. */
export function breakEvens(legs, lo, hi, n = 2000) {
  const out = [];
  let prevS = lo, prevV = payoffAt(legs, lo);
  for (let i = 1; i <= n; i++) {
    const s = lo + ((hi - lo) * i) / n, v = payoffAt(legs, s);
    if (prevV === 0) out.push(prevS);
    else if (Math.sign(v) !== Math.sign(prevV) && v !== 0) {
      let a = prevS, b = s;
      for (let k = 0; k < 60; k++) { const m = (a + b) / 2; if (Math.sign(payoffAt(legs, m)) === Math.sign(prevV)) a = m; else b = m; }
      out.push((a + b) / 2);
    }
    prevS = s; prevV = v;
  }
  return out;
}

/** Combined Greeks of a strategy today, using Black-Scholes for each option leg. */
export function strategyGreeks(legs, market) {
  const tot = { price: 0, delta: 0, gamma: 0, vega: 0, theta: 0, rho: 0 };
  for (const l of legs) {
    const q = l.qty ?? 1;
    if (l.kind === "stock") { tot.price += q * market.S; tot.delta += q; continue; }
    const g = blackScholes({ ...market, type: l.kind, K: l.strike });
    for (const k of Object.keys(tot)) tot[k] += q * g[k];
  }
  return tot;
}
