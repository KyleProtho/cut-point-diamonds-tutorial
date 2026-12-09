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


def estimate_model_impact(score, in_model, contract_base, state_base):
    """OLS of score on [1, in_model, contract baseline, state baseline] for one measure-year.

    Returns (beta, se) for the in_model coefficient: the "estimated average impact of the
    model" that CMS proposes to subtract from model contracts' scores (CMS-4214-P2).
    Classical (homoskedastic) standard error.
    """
    y = np.asarray(score, dtype=float)
    X = np.column_stack([np.ones_like(y), np.asarray(in_model, dtype=float),
                         np.asarray(contract_base, dtype=float), np.asarray(state_base, dtype=float)])
    coef, *_ = np.linalg.lstsq(X, y, rcond=None)
    resid = y - X @ coef
    sigma2 = resid @ resid / (y.size - X.shape[1])
    cov = sigma2 * np.linalg.inv(X.T @ X)
    return float(coef[1]), float(np.sqrt(cov[1, 1]))
