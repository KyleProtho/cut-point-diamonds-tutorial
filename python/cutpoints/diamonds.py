"""Proposed ADVaNCE MA Diamond Ratings mechanics (CMS-4214-P2, sec. VIII).

The rule says CMS would "expand the resulting cut points ... in one-tenth (0.1) Diamond
increments across the 1.0-to-5.0 Diamond scale" but does not say how the steps are
placed. ``diamond_thresholds`` offers three ASSUMED placements.
"""
import numpy as np

LEVELS = np.round(np.arange(1.1, 5.0001, 0.1), 1)  # 40 levels that each need a threshold


def diamond_thresholds(scores, cuts, method="linear"):
    """Return 40 ascending score thresholds for Diamond levels 1.1, 1.2, ..., 5.0.

    method:
      "linear"      - linear interpolation between clustered cut points, with the lowest
                      score as the 1.0 anchor (the deck's assumption).
      "equal-width" - 40 equal-width steps from the lowest to the highest score,
                      ignoring the clustered cut points.
      "quantile"    - within each whole-Diamond band, steps at equal shares of the
                      contracts in that band (keeps the clustered cut points as anchors).
    """
    s = np.sort(np.asarray(scores, dtype=float))
    lo, hi = s[0], s[-1]
    anchors = np.array([lo, *cuts], dtype=float)  # values at 1.0, 2.0, 3.0, 4.0, 5.0
    out = np.empty(40)
    for i, level in enumerate(LEVELS):
        k = int(np.floor(level - 1e-9))  # band [k, k+1); level 2.0 -> band 1
        frac = level - k
        if method == "linear":
            out[i] = anchors[k - 1] + frac * (anchors[k] - anchors[k - 1])
        elif method == "equal-width":
            out[i] = lo + (level - 1.0) / 4.0 * (hi - lo)
        elif method == "quantile":
            a, b = anchors[k - 1], anchors[k]
            band = s[(s >= a) & (s < b)]
            out[i] = b if (frac >= 1 - 1e-9 or band.size == 0) else np.percentile(band, frac * 100)
        else:
            raise ValueError(f"unknown method {method!r}")
    return out


def diamond_for(score, thresholds):
    """Measure-level Diamond (1.0 to 5.0 in 0.1 steps) for a score."""
    return round(1.0 + 0.1 * int(np.sum(score >= np.asarray(thresholds))), 1)


def overall_diamond(measures, weights, lower_is_better=None):
    """Overall Diamond Rating for each rated unit (parent org x state x cohort).

    measures: array (units, measures). Steps: min-max rescale each measure to 0-100
    across the cohort (flipping lower-is-better), weighted average, then map the 1st
    percentile to 1.0 and the 99th to 5.0, clip, round to 0.1.
    Returns (ratings, composite, (p1, p99)).
    """
    m = np.asarray(measures, dtype=float)
    w = np.asarray(weights, dtype=float)
    mn, mx = m.min(axis=0), m.max(axis=0)
    resc = 100 * (m - mn) / (mx - mn)
    if lower_is_better is not None:
        flip = np.asarray(lower_is_better, dtype=bool)
        resc[:, flip] = 100 - resc[:, flip]
    comp = resc @ w / w.sum()
    p1, p99 = np.percentile(comp, [1, 99])
    ratings = np.round(np.clip(1 + 4 * (comp - p1) / (p99 - p1), 1, 5), 1)
    return ratings, comp, (p1, p99)


def payment_addon(ratings):
    """In-state add-on (percentage points, 0-5) = 5 * (x - min) / (max - min).

    Applies only with 3 or more parent orgs in the state and cohort; returns None otherwise
    (the rule's 1-2 org case is not modeled). All-equal ratings get 0.
    """
    x = np.asarray(ratings, dtype=float)
    if x.size < 3:
        return None
    rng = x.max() - x.min()
    return np.zeros_like(x) if rng == 0 else 5 * (x - x.min()) / rng
