"""Generate the app's deck sample data and the JS parity-test fixtures.

Run from the repo root:  python python/make_fixtures.py

Writes:
  site/data/deck_sample.json   - the deck's simulated scores (seed 8675309) and folds
  tests/fixtures/fixtures.json - inputs and expected outputs for tests/js/methods.test.mjs

Everything here is SIMULATED. It is not CMS data.
"""
import json
from pathlib import Path

import numpy as np

from cutpoints import (apply_guardrail, estimate_model_impact, diamond_thresholds, mean_resample_cutpoints,
                       overall_diamond, payment_addon, simulate_scores, tukey_trim,
                       ward_cutpoints)

ROOT = Path(__file__).resolve().parents[1]
DECIMALS = 3


def r(a):
    return np.round(np.asarray(a, dtype=float), DECIMALS)


def lst(a, d=6):
    return [round(float(v), d) for v in np.asarray(a).ravel()]


def deck_sample():
    """Same draw order as make_charts.py: scores, then folds on the Tukey-kept scores."""
    rng = np.random.default_rng(8675309)
    scores = r(simulate_scores(rng))
    kept, _ = tukey_trim(scores)
    folds = rng.permutation(np.arange(kept.size) % 10)
    return scores, folds


def stars_case(name, scores, folds, prior):
    kept, (q1, q3, lo, hi) = tukey_trim(scores)
    assert folds.size == kept.size
    single = ward_cutpoints(kept)
    mean, runs = mean_resample_cutpoints(kept, folds)
    no_tukey_single = ward_cutpoints(scores)
    case = {
        "name": name,
        "scores": lst(scores, DECIMALS),
        "folds": [int(f) for f in folds],
        "prior": lst(prior),
        "expected": {
            "fences": lst([q1, q3, lo, hi]),
            "kept_n": int(kept.size),
            "ward_single": lst(single),
            "ward_no_tukey": lst(no_tukey_single),
            "resample_mean": lst(mean),
            "resample_runs": [lst(run) for run in runs],
            "guardrail": lst(apply_guardrail(mean, prior)),
            "diamond_thresholds": {
                m: lst(diamond_thresholds(kept, mean, m))
                for m in ("linear", "equal-width", "quantile")
            },
        },
    }
    return case


def main():
    scores, folds = deck_sample()
    (ROOT / "site/data").mkdir(parents=True, exist_ok=True)
    (ROOT / "site/data/deck_sample.json").write_text(json.dumps({
        "note": "SIMULATED measure scores (seed 8675309), same draw as the deck's make_charts.py. Not CMS data.",
        "scores": lst(scores, DECIMALS),
        "folds": [int(f) for f in folds],
    }))

    cases = [stars_case("deck", scores, folds, prior=[58, 68, 76, 84])]
    for seed, kw in [(1, {}), (2, {"shape": 2.0, "scale": 6.0}), (3, {"n": 300, "n_outliers": 20})]:
        rng = np.random.default_rng(seed)
        s = r(simulate_scores(rng, **kw))
        kept, _ = tukey_trim(s)
        f = rng.permutation(np.arange(kept.size) % 10)
        cases.append(stars_case(f"seed{seed}", s, f, prior=[60, 70, 78, 86]))
    # Whole-number scores (as many CMS measures report) create many exact ties,
    # which is where clustering is most sensitive to tie-breaking.
    rng = np.random.default_rng(4)
    s = np.round(simulate_scores(rng))
    kept, _ = tukey_trim(s)
    f = rng.permutation(np.arange(kept.size) % 10)
    cases.append(stars_case("seed4-integers", s, f, prior=[60, 70, 78, 86]))

    rng = np.random.default_rng(42)
    measures = r(np.column_stack([rng.normal(70, 8, 60), rng.normal(80, 5, 60),
                                  rng.normal(60, 10, 60), rng.normal(20, 6, 60)]))
    weights = [1, 1, 3, 1]
    lower = [False, False, False, True]
    ratings, comp, (p1, p99) = overall_diamond(measures, weights, lower)
    overall = {"measures": [lst(row, DECIMALS) for row in measures], "weights": weights,
               "lower_is_better": lower,
               "expected": {"ratings": lst(ratings), "composite": lst(comp), "p1p99": lst([p1, p99])}}

    pay_in = [3.2, 4.1, 3.8, 2.9, 4.6]
    payment = {"ratings": pay_in, "expected": lst(payment_addon(pay_in))}

    rng = np.random.default_rng(2029)
    n = 400
    state = rng.integers(0, 40, n)
    s_eff = rng.normal(0, 2.5, 40)
    cb = r(92 + s_eff[state] - rng.gamma(3, 4, n))
    sb = np.array([cb[state == j].mean() if np.any(state == j) else 80.0 for j in range(40)])[state]
    sb = r(sb)
    m = (state < 12).astype(int)
    y = r(5 + 0.9 * cb + 0.1 * sb + 2.5 * m + rng.normal(0, 2, n))
    beta, se = estimate_model_impact(y, m, cb, sb)
    regression = {"score": lst(y, DECIMALS), "in_model": [int(v) for v in m], "contract_base": lst(cb, DECIMALS),
                  "state_base": lst(sb, DECIMALS), "expected": {"beta": round(beta, 6), "se": round(se, 6)}}

    out = ROOT / "tests/fixtures/fixtures.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"stars": cases, "overall": overall, "payment": payment, "regression": regression}))
    print("deck cut points:", np.round(cases[0]["expected"]["resample_mean"], 2))


if __name__ == "__main__":
    main()
