// Checks site/js/methods.js against the Python reference (python/cutpoints) using
// fixtures written by python/make_fixtures.py. Run: node --test tests/js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as M from "../../site/js/methods.js";

const fx = JSON.parse(readFileSync(new URL("../fixtures/fixtures.json", import.meta.url)));
const TOL = 0.01;
const close = (a, b, msg) => {
  assert.equal(a.length, b.length, `${msg}: length`);
  a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= TOL, `${msg}[${i}]: js ${v} vs py ${b[i]}`));
};

for (const c of fx.stars) {
  test(`stars pipeline matches python: ${c.name}`, () => {
    const t = M.tukeyTrim(c.scores);
    close([t.fences.q1, t.fences.q3, t.fences.lo, t.fences.hi], c.expected.fences, "fences");
    assert.equal(t.kept.length, c.expected.kept_n);
    close(M.wardCutpoints(t.kept), c.expected.ward_single, "ward single");
    close(M.wardCutpoints(c.scores), c.expected.ward_no_tukey, "ward without tukey");
    const r = M.meanResampleCutpoints(t.kept, c.folds);
    r.runs.forEach((run, g) => close(run, c.expected.resample_runs[g], `run ${g}`));
    close(r.cuts, c.expected.resample_mean, "resample mean");
    close(M.applyGuardrail(r.cuts, c.prior), c.expected.guardrail, "guardrail");
    for (const [m, exp] of Object.entries(c.expected.diamond_thresholds)) {
      close(M.diamondThresholds(t.kept, r.cuts, m), exp, `diamond ${m}`);
    }
  });
}

test("overall diamond matches python", () => {
  const o = fx.overall;
  const r = M.overallDiamond(o.measures, o.weights, o.lower_is_better);
  close(r.composite, o.expected.composite, "composite");
  close([r.p1, r.p99], o.expected.p1p99, "p1/p99");
  close(r.ratings, o.expected.ratings, "ratings");
});

test("payment add-on matches python", () => {
  close(M.paymentAddon(fx.payment.ratings), fx.payment.expected, "addon");
  assert.equal(M.paymentAddon([3, 4]), null);
});

test("rng is reproducible and simulated scores are in range", () => {
  const a = M.simulateScores(M.makeRng(7)), b = M.simulateScores(M.makeRng(7));
  assert.deepEqual(a, b);
  assert.equal(a.length, 488);
  assert.ok(a.every((v) => v >= 0 && v <= 100));
});

test("star and diamond lookups", () => {
  assert.equal(M.starFor(69.9, [60, 70, 80, 90]), 2);
  const t = Array.from({ length: 40 }, (_, i) => 51 + i);
  assert.equal(M.diamondFor(10, t), 1.0);
  assert.equal(M.diamondFor(51, t), 1.1);
  assert.equal(M.diamondFor(90, t), 5.0);
});

test("model impact regression matches python", () => {
  const r = fx.regression;
  const out = M.estimateModelImpact(r.score, r.in_model, r.contract_base, r.state_base);
  assert.ok(Math.abs(out.beta - r.expected.beta) < 1e-6, `beta ${out.beta} vs ${r.expected.beta}`);
  assert.ok(Math.abs(out.se - r.expected.se) < 1e-6, `se ${out.se} vs ${r.expected.se}`);
});
