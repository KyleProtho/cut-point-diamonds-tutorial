"""Proposed adaptation of national Star Ratings cut points for ADVaNCE MA (from the 2031
Stars): model contracts leave the Star Ratings, but their scores minus an estimated model
impact stay in the cut point pool."""
import numpy as np

from .stars import star_pipeline


def pool_cutpoints(non_model, model_raw, est_impact, treatment, folds=None, rng=None):
    """National cut points under one treatment of model contracts.

    treatment: "drop" (non-model only), "unadjusted" (raw model scores kept), or
    "adjusted" (model scores minus est_impact kept; CMS's proposal).
    """
    nm = np.asarray(non_model, dtype=float)
    mr = np.asarray(model_raw, dtype=float)
    if treatment == "drop":
        pool = nm
    elif treatment == "unadjusted":
        pool = np.concatenate([nm, mr])
    elif treatment == "adjusted":
        pool = np.concatenate([nm, mr - est_impact])
    else:
        raise ValueError(f"unknown treatment {treatment!r}")
    return star_pipeline(pool, folds=folds, rng=rng)
