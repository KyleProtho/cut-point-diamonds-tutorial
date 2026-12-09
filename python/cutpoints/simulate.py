"""Seeded simulated measure scores, as in the deck's make_charts.py."""
import numpy as np


def simulate_scores(rng, n=480, n_outliers=8, shape=3.0, scale=4.0, ceiling=92.0):
    """Left-skewed 0-100 measure scores with a handful of very low outliers.

    ``ceiling - Gamma(shape, scale)`` gives a long low tail, the usual Stars shape.
    """
    core = ceiling - rng.gamma(shape=shape, scale=scale, size=n)
    outliers = rng.uniform(5, 35, size=n_outliers)
    return np.clip(np.concatenate([core, outliers]), 0, 100)
