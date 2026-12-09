"""Reference implementations of CMS Star Ratings cut points and proposed ADVaNCE MA
Diamond Ratings mechanics, used to generate the app's sample data and to check the
JavaScript implementation in ``site/js/methods.js``.

All data produced here is SIMULATED (seeded). It is not CMS data.

Method sources (numbers match the References list in the app):
  [1]  CMS-4214-P2 proposed rule, 91 FR 76314 (Nov 25, 2026), sec. VIII (ADVaNCE MA).
  [5]  42 CFR 422.162 (clustering, mean resampling, guardrail definitions).
  [7]  42 CFR 422.166 (calculation of Star Ratings).
  [8]  CMS 2027 Star Ratings Technical Notes (Tukey outer fences, 10-fold resampling).
"""
from .stars import (tukey_trim, ward_cutpoints, mean_resample_cutpoints, assign_folds,
                    apply_guardrail, star_for, star_pipeline)
from .diamonds import (diamond_thresholds, diamond_for, overall_diamond, payment_addon)
from .together import estimate_model_impact, pool_cutpoints
from .simulate import simulate_scores

__all__ = [
    "tukey_trim", "ward_cutpoints", "mean_resample_cutpoints", "assign_folds",
    "apply_guardrail", "star_for", "star_pipeline", "diamond_thresholds", "diamond_for",
    "overall_diamond", "payment_addon", "pool_cutpoints", "simulate_scores",
    "estimate_model_impact",
]
