# Cut Points & Diamonds

An interactive explainer, hosted on GitHub Pages, of:

1. **Star cut points today**: Tukey outlier deletion, 10-fold mean-resampled Ward clustering, the ±5 point guardrail, and the separate CAHPS path.
2. **Diamond Ratings (proposed)**: the ADVaNCE MA model in the CY2028 proposed rule (CMS-4214-P2): parent org × state × cohort units, 0.1-step measure ratings, the min–max overall rating, and payment by rank in the state.
3. **Stars and Diamonds together**: keeping adjusted model-contract scores in the national cut point pool from the 2031 Star Ratings, and the timeline.

All data is **simulated and seeded**. It is not CMS data. Where the proposed rule is silent (for example, how 0.1-Diamond steps are placed), the app makes a labeled assumption and offers a switch. See the app's Assumptions page.

The content follows the slide deck *How CMS sets the bar* (Dec 8, 2026) and its reference list.

## Layout

| Path | What it is |
| --- | --- |
| `site/` | The static site that GitHub Pages serves. No build step. |
| `site/js/methods.js` | Cut point and Diamond methods in JavaScript (run in the browser). |
| `site/js/views/` | One file per view. |
| `site/css/minimal-serif.css` | Minimal Serif design system (Ivory), plus chart colours in shades of #771b61. |
| `python/cutpoints/` | Reference implementation in Python (numpy, scipy). |
| `python/make_fixtures.py` | Writes `site/data/deck_sample.json` and `tests/fixtures/fixtures.json`. |
| `python/tests/` | pytest tests for the reference methods. |
| `tests/js/` | Checks the JavaScript methods against the Python fixtures (to 0.01 points). |

## Run locally

```bash
python -m http.server 8000 --directory site   # then open http://localhost:8000
```

## Test

```bash
pip install -r python/requirements.txt
pytest -q python/tests
cd python && python make_fixtures.py && cd ..   # only after changing the Python methods
npm test                                        # node 22, no dependencies
```

The JavaScript Ward clustering follows scipy's nearest-neighbour-chain algorithm, including how it reuses slots and updates distances, so tie-breaking on rounded scores matches scipy. CMS runs its own software, so real published cut points can differ slightly, most of all where many contracts share a score.

## Deploy

`.github/workflows/pages.yml` runs both test suites on every pull request and push, and deploys `site/` to GitHub Pages on each push to `main`. In the repository settings, **Pages → Build and deployment → Source** must be set to **GitHub Actions**.
