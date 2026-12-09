"""Unit tests for the reference methods. Run from the repo root: pytest python/tests"""
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from cutpoints import (apply_guardrail, estimate_model_impact, diamond_for, diamond_thresholds,  # noqa: E402
                       mean_resample_cutpoints, overall_diamond, payment_addon,
                       pool_cutpoints, simulate_scores, star_for, star_pipeline,
                       tukey_trim, ward_cutpoints)


@pytest.fixture
def scores():
    return simulate_scores(np.random.default_rng(8675309))


def test_tukey_removes_low_outliers(scores):
    kept, (q1, q3, lo, hi) = tukey_trim(scores)
    assert lo == pytest.approx(q1 - 3 * (q3 - q1))
    assert kept.min() >= lo and kept.max() <= hi
    removed = np.setdiff1d(scores, kept)
    assert removed.size > 0 and np.all(removed < q1)  # Stars data skew low: deletions are low scores


def test_ward_gives_four_ascending_cutpoints(scores):
    cuts = ward_cutpoints(scores)
    assert cuts.shape == (4,)
    assert np.all(np.diff(cuts) > 0)


def test_ward_finds_obvious_gaps():
    x = np.concatenate([np.full(10, v) + np.linspace(0, 1, 10) for v in (10, 30, 50, 70, 90)])
    assert ward_cutpoints(x) == pytest.approx([30, 50, 70, 90])


def test_mean_resampling_is_mean_of_runs(scores):
    kept, _ = tukey_trim(scores)
    folds = np.arange(kept.size) % 10
    mean, runs = mean_resample_cutpoints(kept, folds)
    assert runs.shape == (10, 4)
    assert mean == pytest.approx(runs.mean(axis=0))


def test_guardrail_caps_moves():
    out = apply_guardrail([66, 71, 77.5, 90], [58, 68, 76, 84])
    assert out == pytest.approx([63, 71, 77.5, 89])


def test_star_for():
    cuts = [60, 70, 80, 90]
    assert [star_for(s, cuts) for s in (10, 60, 69.9, 80, 95)] == [1, 2, 2, 4, 5]


def test_pipeline_switches(scores):
    rng = np.random.default_rng(0)
    a = star_pipeline(scores, tukey=False, resample=False)
    assert a == pytest.approx(ward_cutpoints(scores))
    b = star_pipeline(scores, rng=rng, prior=[60, 70, 78, 86])
    assert np.all(np.abs(b - [60, 70, 78, 86]) <= 5 + 1e-9)


@pytest.mark.parametrize("method", ["linear", "equal-width", "quantile"])
def test_diamond_thresholds_shape(scores, method):
    kept, _ = tukey_trim(scores)
    cuts = ward_cutpoints(kept)
    t = diamond_thresholds(kept, cuts, method)
    assert t.shape == (40,)
    assert np.all(np.diff(t) >= 0)
    if method != "equal-width":
        # whole Diamonds 2.0, 3.0, 4.0, 5.0 sit on the clustered cut points
        assert t[[9, 19, 29, 39]] == pytest.approx(cuts)


def test_diamond_for():
    t = np.linspace(51, 90, 40)
    assert diamond_for(10, t) == 1.0
    assert diamond_for(51, t) == 1.1
    assert diamond_for(90, t) == 5.0


def test_overall_diamond_maps_percentiles():
    rng = np.random.default_rng(1)
    m = rng.normal(70, 8, (60, 3))
    ratings, comp, (p1, p99) = overall_diamond(m, [1, 1, 1])
    assert ratings.min() == 1.0 and ratings.max() == 5.0
    assert comp.min() >= 0 and comp.max() <= 100


def test_overall_diamond_flips_lower_is_better():
    m = np.array([[10.0], [20.0], [30.0]])
    _, comp, _ = overall_diamond(m, [1], [True])
    assert comp == pytest.approx([100, 50, 0])


def test_payment_addon():
    assert payment_addon([3.0, 4.0, 5.0]) == pytest.approx([0, 2.5, 5])
    assert payment_addon([3.0, 4.0]) is None
    assert payment_addon([4.0, 4.0, 4.0]) == pytest.approx([0, 0, 0])


def test_pool_treatments():
    rng = np.random.default_rng(5)
    nm = 92 - rng.gamma(3, 4, 400)
    mr = 92 - rng.gamma(3, 4, 120) + 4
    run = lambda t, imp=4: pool_cutpoints(nm, mr, imp, t, rng=np.random.default_rng(0))
    assert run("drop") == pytest.approx(star_pipeline(nm, rng=np.random.default_rng(0)))
    assert run("adjusted", 0) == pytest.approx(run("unadjusted"))
    with pytest.raises(ValueError):
        run("other")


def test_estimate_model_impact_recovers_beta():
    rng = np.random.default_rng(3)
    n = 2000
    cb = 92 - rng.gamma(3, 4, n)
    sb = rng.normal(80, 2, n)
    m = rng.integers(0, 2, n)
    y = 5 + 0.9 * cb + 0.1 * sb + 2.5 * m + rng.normal(0, 1, n)
    beta, se = estimate_model_impact(y, m, cb, sb)
    assert abs(beta - 2.5) < 3 * se
    assert 0 < se < 0.2
