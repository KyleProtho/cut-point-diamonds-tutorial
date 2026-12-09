"""Star Ratings non-CAHPS cut point pipeline: Tukey outer-fence deletion, 10-fold mean
resampling of Ward hierarchical clustering, and the +/-5 point guardrail."""
import numpy as np
from scipy.cluster.hierarchy import fcluster, linkage


def tukey_trim(x, k=3.0):
    """Drop scores outside Q1 - k*IQR and Q3 + k*IQR (outer fences, k = 3.0).

    Returns (kept, fences) where fences = (q1, q3, lower, upper).
    """
    x = np.asarray(x, dtype=float)
    q1, q3 = np.percentile(x, [25, 75])
    iqr = q3 - q1
    lo, hi = q1 - k * iqr, q3 + k * iqr
    return x[(x >= lo) & (x <= hi)], (q1, q3, lo, hi)


def ward_cutpoints(x, k=5):
    """Ward clustering into k groups; each cut point is the minimum score of a higher group.

    Returns k-1 thresholds (for 2..5 stars when k = 5), ascending.
    """
    x = np.asarray(x, dtype=float)
    z = linkage(x.reshape(-1, 1), method="ward")
    lab = fcluster(z, t=k, criterion="maxclust")
    groups = sorted([x[lab == g] for g in np.unique(lab)], key=np.mean)
    return np.array([g.min() for g in groups[1:]])


def assign_folds(rng, n, n_folds=10):
    """Randomly assign each of n contracts to one of n_folds equal-size groups."""
    return rng.permutation(np.arange(n) % n_folds)


def mean_resample_cutpoints(x, folds, n_folds=10):
    """Cluster n_folds times, each time leaving one fold out, and average the cut points.

    Returns (mean_cutpoints, runs) where runs has shape (n_folds, 4).
    """
    x = np.asarray(x, dtype=float)
    folds = np.asarray(folds)
    runs = np.array([ward_cutpoints(x[folds != g]) for g in range(n_folds)])
    return runs.mean(axis=0), runs


def apply_guardrail(cuts, prior, cap=5.0):
    """Clamp each cut point to within +/-cap of the prior year's published cut point."""
    prior = np.asarray(prior, dtype=float)
    return np.clip(np.asarray(cuts, dtype=float), prior - cap, prior + cap)


def star_for(score, cuts):
    """Whole-star rating for a score given 4 ascending cut points (higher is better)."""
    return 1 + int(np.sum(score >= np.asarray(cuts)))


def star_pipeline(scores, folds=None, tukey=True, resample=True, prior=None, cap=5.0, rng=None):
    """Run the full non-CAHPS pipeline with each step switchable.

    ``folds`` must match the length of the scores that reach clustering (after Tukey if
    on). If None and resampling is on, folds are drawn from ``rng``.
    """
    x = np.asarray(scores, dtype=float)
    if tukey:
        x, _ = tukey_trim(x)
    if resample:
        if folds is None:
            folds = assign_folds(rng, x.size)
        cuts, _ = mean_resample_cutpoints(x, folds)
    else:
        cuts = ward_cutpoints(x)
    if prior is not None:
        cuts = apply_guardrail(cuts, prior, cap)
    return cuts
