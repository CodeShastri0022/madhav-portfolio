// A small neural-network library with reverse-mode automatic differentiation, written from scratch.
// Tensors are 2-D (rows × cols) Float64Arrays. Each operation records how to send gradients back
// to its inputs; backward() walks the graph in reverse topological order. No dependencies.

export class Tensor {
  constructor(rows, cols, data, parents = [], back = null, op = "leaf") {
    this.rows = rows; this.cols = cols;
    this.data = data || new Float64Array(rows * cols);
    this.grad = null;
    this.parents = parents; this.back = back; this.op = op;
  }
  static from(arr2d) {
    const r = arr2d.length, c = arr2d[0].length, t = new Tensor(r, c);
    for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) t.data[i * c + j] = arr2d[i][j];
    return t;
  }
  get(i, j) { return this.data[i * this.cols + j]; }
  ensureGrad() { if (!this.grad) this.grad = new Float64Array(this.data.length); return this.grad; }

  /** Backpropagation from a scalar (1 × 1) result. */
  backward() {
    if (this.data.length !== 1) throw new Error("backward() starts from a scalar");
    const order = [], seen = new Set();
    const visit = (t) => { if (seen.has(t)) return; seen.add(t); for (const p of t.parents) visit(p); order.push(t); };
    visit(this);
    for (const t of order) t.grad = null;
    this.ensureGrad()[0] = 1;
    for (let k = order.length - 1; k >= 0; k--) if (order[k].back) order[k].back();
  }
}

// ---------- operations ----------
export function matmul(a, b) {
  if (a.cols !== b.rows) throw new Error(`matmul shape mismatch ${a.rows}x${a.cols} · ${b.rows}x${b.cols}`);
  const out = new Tensor(a.rows, b.cols, null, [a, b], null, "matmul");
  const A = a.data, B = b.data, C = out.data, n = a.rows, m = a.cols, p = b.cols;
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const v = A[i * m + k]; if (v) for (let j = 0; j < p; j++) C[i * p + j] += v * B[k * p + j]; }
  out.back = () => {
    const G = out.grad, gA = a.ensureGrad(), gB = b.ensureGrad();
    // dA = G · Bᵀ, dB = Aᵀ · G
    for (let i = 0; i < n; i++) for (let j = 0; j < p; j++) { const g = G[i * p + j]; if (!g) continue; for (let k = 0; k < m; k++) { gA[i * m + k] += g * B[k * p + j]; gB[k * p + j] += A[i * m + k] * g; } }
  };
  return out;
}

/** Adds a 1 × cols bias row to every row. */
export function addBias(x, b) {
  if (b.rows !== 1 || b.cols !== x.cols) throw new Error("bias must be 1 × cols");
  const out = new Tensor(x.rows, x.cols, null, [x, b], null, "addBias");
  for (let i = 0; i < x.data.length; i++) out.data[i] = x.data[i] + b.data[i % x.cols];
  out.back = () => {
    const gx = x.ensureGrad(), gb = b.ensureGrad();
    for (let i = 0; i < out.grad.length; i++) { gx[i] += out.grad[i]; gb[i % x.cols] += out.grad[i]; }
  };
  return out;
}

function unary(x, f, df, op) {
  const out = new Tensor(x.rows, x.cols, null, [x], null, op);
  for (let i = 0; i < x.data.length; i++) out.data[i] = f(x.data[i]);
  out.back = () => { const g = x.ensureGrad(); for (let i = 0; i < g.length; i++) g[i] += out.grad[i] * df(x.data[i], out.data[i]); };
  return out;
}
export const tanh = (x) => unary(x, Math.tanh, (_, y) => 1 - y * y, "tanh");
export const relu = (x) => unary(x, (v) => (v > 0 ? v : 0), (v) => (v > 0 ? 1 : 0), "relu");
export const sigmoid = (x) => unary(x, (v) => 1 / (1 + Math.exp(-v)), (_, y) => y * (1 - y), "sigmoid");

/** Mean softmax cross-entropy of logits (n × k) against integer labels. Returns a 1 × 1 tensor. */
export function softmaxCrossEntropy(logits, labels) {
  const n = logits.rows, k = logits.cols;
  const probs = new Float64Array(n * k);
  let loss = 0;
  for (let i = 0; i < n; i++) {
    let mx = -Infinity;
    for (let j = 0; j < k; j++) mx = Math.max(mx, logits.data[i * k + j]);
    let sum = 0;
    for (let j = 0; j < k; j++) { const e = Math.exp(logits.data[i * k + j] - mx); probs[i * k + j] = e; sum += e; }
    for (let j = 0; j < k; j++) probs[i * k + j] /= sum;
    loss -= Math.log(Math.max(probs[i * k + labels[i]], 1e-300));
  }
  const out = new Tensor(1, 1, Float64Array.of(loss / n), [logits], null, "softmaxCE");
  out.probs = probs;
  out.back = () => {
    // d/dlogits = (softmax − onehot) / n
    const g = logits.ensureGrad(), s = out.grad[0] / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) g[i * k + j] += s * (probs[i * k + j] - (j === labels[i] ? 1 : 0));
  };
  return out;
}

/** Sum of squares of the given tensors, times lambda: L2 weight decay. */
export function l2(tensors, lambda) {
  let s = 0;
  for (const t of tensors) for (const v of t.data) s += v * v;
  const out = new Tensor(1, 1, Float64Array.of(lambda * s), tensors, null, "l2");
  out.back = () => { for (const t of tensors) { const g = t.ensureGrad(); for (let i = 0; i < g.length; i++) g[i] += 2 * lambda * t.data[i] * out.grad[0]; } };
  return out;
}
export function add(a, b) {
  const out = new Tensor(1, 1, Float64Array.of(a.data[0] + b.data[0]), [a, b], null, "add");
  out.back = () => { a.ensureGrad()[0] += out.grad[0]; b.ensureGrad()[0] += out.grad[0]; };
  return out;
}

// ---------- random numbers ----------
export function rng(seed = 1) {
  let a = seed >>> 0;
  const u = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  u.normal = () => { let x = 0, y = 0; while (!x) x = u(); while (!y) y = u(); return Math.sqrt(-2 * Math.log(x)) * Math.cos(2 * Math.PI * y); };
  return u;
}

// ---------- model ----------
const ACT = { tanh, relu, sigmoid };
/**
 * A multi-layer perceptron. sizes = [inputs, hidden..., classes]. Weights use He initialisation for ReLU
 * and Xavier (Glorot) initialisation otherwise.
 */
export class MLP {
  constructor(sizes, { activation = "tanh", seed = 1 } = {}) {
    this.sizes = sizes; this.activation = activation;
    const r = rng(seed);
    this.layers = [];
    for (let l = 0; l < sizes.length - 1; l++) {
      const fanIn = sizes[l], fanOut = sizes[l + 1];
      const scale = activation === "relu" ? Math.sqrt(2 / fanIn) : Math.sqrt(2 / (fanIn + fanOut));
      const W = new Tensor(fanIn, fanOut), b = new Tensor(1, fanOut);
      for (let i = 0; i < W.data.length; i++) W.data[i] = r.normal() * scale;
      this.layers.push({ W, b });
    }
  }
  params() { return this.layers.flatMap((l) => [l.W, l.b]); }
  weights() { return this.layers.map((l) => l.W); }
  forward(x) {
    let h = x;
    this.layers.forEach((l, i) => {
      h = addBias(matmul(h, l.W), l.b);
      if (i < this.layers.length - 1) h = ACT[this.activation](h);
    });
    return h;
  }
  predict(points) {
    const logits = this.forward(Tensor.from(points)), k = logits.cols;
    return points.map((_, i) => { let best = 0; for (let j = 1; j < k; j++) if (logits.data[i * k + j] > logits.data[i * k + best]) best = j; return best; });
  }
  /** Softmax probabilities for each point, as an array of arrays. */
  probabilities(points) {
    const logits = this.forward(Tensor.from(points)), k = logits.cols;
    return points.map((_, i) => { const row = Array.from(logits.data.slice(i * k, i * k + k)); const m = Math.max(...row); const e = row.map((v) => Math.exp(v - m)); const s = e.reduce((a, b) => a + b); return e.map((v) => v / s); });
  }
}

// ---------- optimisers ----------
export class SGD {
  constructor(params, { lr = 0.1, momentum = 0.9 } = {}) { this.params = params; this.lr = lr; this.momentum = momentum; this.v = params.map((p) => new Float64Array(p.data.length)); }
  step() { this.params.forEach((p, k) => { const v = this.v[k]; for (let i = 0; i < v.length; i++) { v[i] = this.momentum * v[i] - this.lr * p.grad[i]; p.data[i] += v[i]; } }); }
}
/** Adam (Kingma and Ba, 2015) with bias correction. */
export class Adam {
  constructor(params, { lr = 0.01, beta1 = 0.9, beta2 = 0.999, eps = 1e-8 } = {}) {
    Object.assign(this, { params, lr, beta1, beta2, eps, t: 0 });
    this.m = params.map((p) => new Float64Array(p.data.length)); this.v = params.map((p) => new Float64Array(p.data.length));
  }
  step() {
    this.t++;
    const c1 = 1 - this.beta1 ** this.t, c2 = 1 - this.beta2 ** this.t;
    this.params.forEach((p, k) => {
      const m = this.m[k], v = this.v[k];
      for (let i = 0; i < m.length; i++) {
        const g = p.grad[i];
        m[i] = this.beta1 * m[i] + (1 - this.beta1) * g;
        v[i] = this.beta2 * v[i] + (1 - this.beta2) * g * g;
        p.data[i] -= (this.lr * (m[i] / c1)) / (Math.sqrt(v[i] / c2) + this.eps);
      }
    });
  }
}

/** One full-batch training step. Returns {loss, accuracy}. */
export function trainStep(model, opt, X, y, { l2Lambda = 0 } = {}) {
  const logits = model.forward(X);
  let loss = softmaxCrossEntropy(logits, y);
  const dataLoss = loss.data[0];
  if (l2Lambda > 0) loss = add(loss, l2(model.weights(), l2Lambda));
  loss.backward();
  opt.step();
  let correct = 0;
  const k = logits.cols;
  for (let i = 0; i < y.length; i++) { let best = 0; for (let j = 1; j < k; j++) if (logits.data[i * k + j] > logits.data[i * k + best]) best = j; if (best === y[i]) correct++; }
  return { loss: dataLoss, accuracy: correct / y.length };
}

// ---------- datasets (synthetic, seeded) ----------
export function dataset(name, { n = 200, noise = 0.1, seed = 7 } = {}) {
  const r = rng(seed), pts = [], labels = [];
  const push = (x, y, c) => { pts.push([x + noise * r.normal(), y + noise * r.normal()]); labels.push(c); };
  for (let i = 0; i < n; i++) {
    const c = i % 2, t = r();
    if (name === "moons") {
      const a = Math.PI * t;
      c ? push(1 - Math.cos(a) - 0.5, 0.5 - Math.sin(a) - 0.25, 1) : push(Math.cos(a) - 0.5, Math.sin(a) - 0.25, 0);
    } else if (name === "circles") {
      const a = 2 * Math.PI * t, rad = c ? 0.4 : 1;
      push(rad * Math.cos(a), rad * Math.sin(a), c);
    } else if (name === "xor") {
      const x = r() * 2 - 1, y = r() * 2 - 1;
      push(x, y, (x > 0) !== (y > 0) ? 1 : 0);
    } else if (name === "spiral") {
      const k = i % 3, s = (i / n) * 1, rad = s, a = k * ((2 * Math.PI) / 3) + s * 4;
      pts.push([rad * Math.cos(a) + noise * 0.5 * r.normal(), rad * Math.sin(a) + noise * 0.5 * r.normal()]); labels.push(k);
    } else throw new Error("unknown dataset " + name);
  }
  return { X: pts, y: labels, classes: name === "spiral" ? 3 : 2 };
}

/** Central-difference numerical gradient of f() with respect to every entry of tensor t. */
export function numericalGrad(f, t, h = 1e-5) {
  const g = new Float64Array(t.data.length);
  for (let i = 0; i < g.length; i++) {
    const old = t.data[i];
    t.data[i] = old + h; const a = f();
    t.data[i] = old - h; const b = f();
    t.data[i] = old;
    g[i] = (a - b) / (2 * h);
  }
  return g;
}
