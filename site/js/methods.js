// Cut point and Diamond methods, in plain JavaScript so the browser can recompute
// on every slider move. Each function mirrors one in python/cutpoints/ and is checked
// against it by tests/js/methods.test.mjs. All data used with these is SIMULATED.

// ---------------------------------------------------------------- random numbers
// Seeded generator (mulberry32). Not the same stream as numpy: the deck sample is
// loaded from data/deck_sample.json so the default view matches the deck exactly.
export function makeRng(seed) {
  let a = seed >>> 0;
  const uniform = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = (mu = 0, sd = 1) => {
    let u = 0;
    while (u === 0) u = uniform();
    return mu + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * uniform());
  };
  // Marsaglia-Tsang gamma sampler.
  const gamma = (shape, scale = 1) => {
    if (shape < 1) return gamma(shape + 1, scale) * Math.pow(uniform(), 1 / shape);
    const d = shape - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) {
      let x, v;
      do { x = normal(); v = 1 + c * x; } while (v <= 0);
      v = v * v * v;
      const u = uniform();
      if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v * scale;
    }
  };
  const permutation = (arr) => {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(uniform() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  return { uniform, normal, gamma, permutation };
}

export function simulateScores(rng, { n = 480, nOutliers = 8, shape = 3, scale = 4, ceiling = 92 } = {}) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(ceiling - rng.gamma(shape, scale));
  for (let i = 0; i < nOutliers; i++) out.push(5 + 30 * rng.uniform());
  return out.map((v) => Math.min(100, Math.max(0, Math.round(v * 1000) / 1000)));
}

// ---------------------------------------------------------------- basic stats
export const sortNum = (x) => Float64Array.from(x).sort();
export const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length;

// numpy.percentile with the default "linear" method.
export function percentile(x, p) {
  const s = sortNum(x);
  const idx = (p / 100) * (s.length - 1);
  const lo = Math.floor(idx), hi = Math.ceil(idx);
  return s[lo] + (s[hi] - s[lo]) * (idx - lo);
}

// ---------------------------------------------------------------- Star Ratings
// Tukey outer fences: drop scores outside Q1 - k*IQR and Q3 + k*IQR (k = 3.0).
export function tukeyTrim(x, k = 3) {
  const q1 = percentile(x, 25), q3 = percentile(x, 75);
  const iqr = q3 - q1, lo = q1 - k * iqr, hi = q3 + k * iqr;
  const kept = [], removed = [];
  for (const v of x) (v >= lo && v <= hi ? kept : removed).push(v);
  return { kept, removed, fences: { q1, q3, lo, hi } };
}

// Ward hierarchical clustering of 1-D scores into k groups, then the min score of each
// higher group. This follows scipy's nearest-neighbour-chain Ward (slot reuse and
// Lance-Williams updates included) so that tie-breaking on rounded scores matches it.
export function wardCutpoints(x, k = 5) {
  const n = x.length;
  const D = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const d = x[i] - x[j];
    D[i * n + j] = D[j * n + i] = Math.sqrt(d * d);
  }
  const size = new Float64Array(n).fill(1);
  const rep = Int32Array.from({ length: n }, (_, i) => i);
  const chain = new Int32Array(n);
  let len = 0;
  const merges = [];
  for (let step = 0; step < n - 1; step++) {
    if (len === 0) {
      for (let i = 0; i < n; i++) if (size[i] > 0) { chain[0] = i; break; }
      len = 1;
    }
    let a, b, best;
    for (;;) {
      a = chain[len - 1];
      if (len > 1) { b = chain[len - 2]; best = D[a * n + b]; } else { best = Infinity; }
      for (let i = 0; i < n; i++) {
        if (size[i] === 0 || i === a) continue;
        const d = D[a * n + i];
        if (d < best) { best = d; b = i; }
      }
      if (len > 1 && b === chain[len - 2]) break;
      chain[len++] = b;
    }
    len -= 2;
    if (a > b) [a, b] = [b, a];
    const na = size[a], nb = size[b];
    merges.push({ ra: rep[a], rb: rep[b], d: best, order: step });
    size[a] = 0; size[b] = na + nb;
    for (let i = 0; i < n; i++) {
      const ni = size[i];
      if (ni === 0 || i === b) continue;
      const dai = D[i * n + a], dbi = D[i * n + b], t = 1 / (na + nb + ni);
      const v = Math.sqrt((ni + na) * t * dai * dai + (ni + nb) * t * dbi * dbi - ni * t * best * best);
      D[i * n + b] = D[b * n + i] = v;
    }
  }
  // fcluster(maxclust=k): apply the n-k lowest merges (stable sort, as scipy does).
  merges.sort((p, q) => p.d - q.d || p.order - q.order);
  const parent = Int32Array.from({ length: n }, (_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let m = 0; m < n - k; m++) parent[find(merges[m].ra)] = find(merges[m].rb);
  const groups = new Map();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(x[i]);
  }
  const sorted = [...groups.values()].sort((g, h) => mean(g) - mean(h));
  return sorted.slice(1).map((g) => Math.min(...g));
}

export function assignFolds(rng, n, nFolds = 10) {
  return rng.permutation(Array.from({ length: n }, (_, i) => i % nFolds));
}

// 10-fold mean resampling: cluster 10 times, each leaving one fold out; average.
export function meanResampleCutpoints(x, folds, nFolds = 10) {
  const runs = [];
  for (let g = 0; g < nFolds; g++) runs.push(wardCutpoints(x.filter((_, i) => folds[i] !== g)));
  const m = [0, 1, 2, 3].map((j) => mean(runs.map((r) => r[j])));
  return { cuts: m, runs };
}

export const applyGuardrail = (cuts, prior, cap = 5) =>
  cuts.map((c, i) => Math.min(prior[i] + cap, Math.max(prior[i] - cap, c)));

export const starFor = (score, cuts) => 1 + cuts.filter((c) => score >= c).length;

// Full non-CAHPS pipeline with each step switchable. Returns every intermediate.
export function starPipeline(scores, { folds = null, tukey = true, resample = true, prior = null, cap = 5, rng = null } = {}) {
  const t = tukeyTrim(scores);
  const x = tukey ? t.kept : scores.slice();
  let cuts, runs = null;
  if (resample) {
    const f = folds && folds.length === x.length ? folds : assignFolds(rng || makeRng(8675309), x.length);
    ({ cuts, runs } = meanResampleCutpoints(x, f));
  } else {
    cuts = wardCutpoints(x);
  }
  const clustered = cuts.slice();
  if (prior) cuts = applyGuardrail(cuts, prior, cap);
  return { cuts, clustered, runs, tukey: t, used: x };
}

// ---------------------------------------------------------------- CAHPS (simplified)
export function cahpsBaseGroups(means) {
  return [15, 30, 60, 80].map((p) => Math.round(percentile(means, p)));
}

// ---------------------------------------------------------------- Diamonds (proposed)
export const LEVELS = Array.from({ length: 40 }, (_, i) => Math.round((1.1 + 0.1 * i) * 10) / 10);

// 40 ascending thresholds for Diamond levels 1.1 ... 5.0. The rule does not say how the
// 0.1 steps are placed: every method here is an ASSUMPTION.
export function diamondThresholds(scores, cuts, method = "linear") {
  const s = sortNum(scores);
  const lo = s[0], hi = s[s.length - 1];
  const anchors = [lo, ...cuts];
  return LEVELS.map((level) => {
    const k = Math.floor(level - 1e-9);
    const frac = level - k;
    if (method === "linear") return anchors[k - 1] + frac * (anchors[k] - anchors[k - 1]);
    if (method === "equal-width") return lo + ((level - 1) / 4) * (hi - lo);
    if (method === "quantile") {
      const a = anchors[k - 1], b = anchors[k];
      const band = Array.from(s).filter((v) => v >= a && v < b);
      return frac >= 1 - 1e-9 || band.length === 0 ? b : percentile(band, frac * 100);
    }
    throw new Error(`unknown method ${method}`);
  });
}

export const diamondFor = (score, thresholds) =>
  Math.round((1 + 0.1 * thresholds.filter((t) => score >= t).length) * 10) / 10;

// Overall Diamond: min-max rescale each measure, weighted average, map p1 -> 1.0 and
// p99 -> 5.0, clip, round to 0.1.
export function overallDiamond(measures, weights, lowerIsBetter = null) {
  const nm = weights.length;
  const mn = [], mx = [];
  for (let j = 0; j < nm; j++) {
    const col = measures.map((r) => r[j]);
    mn.push(Math.min(...col)); mx.push(Math.max(...col));
  }
  const wsum = weights.reduce((a, b) => a + b, 0);
  const rescaled = measures.map((r) => r.map((v, j) => {
    const z = (100 * (v - mn[j])) / (mx[j] - mn[j]);
    return lowerIsBetter && lowerIsBetter[j] ? 100 - z : z;
  }));
  const composite = rescaled.map((r) => r.reduce((a, v, j) => a + v * weights[j], 0) / wsum);
  const p1 = percentile(composite, 1), p99 = percentile(composite, 99);
  const ratings = composite.map((c) => Math.round(Math.min(5, Math.max(1, 1 + (4 * (c - p1)) / (p99 - p1))) * 10) / 10);
  return { ratings, composite, rescaled, p1, p99 };
}

// In-state add-on (percentage points, 0-5) = 5 * (x - min) / (max - min); 3+ orgs only.
export function paymentAddon(ratings) {
  if (ratings.length < 3) return null;
  const lo = Math.min(...ratings), hi = Math.max(...ratings);
  return ratings.map((x) => (hi === lo ? 0 : (5 * (x - lo)) / (hi - lo)));
}

// ---------------------------------------------------------------- Stars + Diamonds
export function poolScores(nonModel, modelRaw, estImpact, treatment) {
  if (treatment === "drop") return nonModel.slice();
  if (treatment === "unadjusted") return nonModel.concat(modelRaw);
  if (treatment === "adjusted") return nonModel.concat(modelRaw.map((v) => v - estImpact));
  throw new Error(`unknown treatment ${treatment}`);
}

// OLS of score on [1, inModel, contract baseline, state baseline] for one measure-year.
// Returns the inModel coefficient (beta: the estimated average model impact that CMS
// proposes to subtract) and its classical standard error. Mirrors estimate_model_impact().
export function estimateModelImpact(score, inModel, contractBase, stateBase) {
  const n = score.length, k = 4;
  const XtX = Array.from({ length: k }, () => new Float64Array(k)), Xty = new Float64Array(k);
  const row = (i) => [1, inModel[i], contractBase[i], stateBase[i]];
  for (let i = 0; i < n; i++) {
    const x = row(i);
    for (let a = 0; a < k; a++) { Xty[a] += x[a] * score[i]; for (let b = 0; b < k; b++) XtX[a][b] += x[a] * x[b]; }
  }
  // Gauss-Jordan inverse of X'X (4x4) with partial pivoting.
  const A = XtX.map((r, i) => [...r, ...Array.from({ length: k }, (_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < k; c++) {
    let p = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    const d = A[c][c];
    for (let j = 0; j < 2 * k; j++) A[c][j] /= d;
    for (let r = 0; r < k; r++) if (r !== c) { const f = A[r][c]; for (let j = 0; j < 2 * k; j++) A[r][j] -= f * A[c][j]; }
  }
  const inv = A.map((r) => r.slice(k));
  const coef = inv.map((r) => r.reduce((s, v, j) => s + v * Xty[j], 0));
  let rss = 0;
  for (let i = 0; i < n; i++) { const x = row(i); const e = score[i] - x.reduce((s, v, j) => s + v * coef[j], 0); rss += e * e; }
  const sigma2 = rss / (n - k);
  return { beta: coef[1], se: Math.sqrt(sigma2 * inv[1][1]), coef };
}
