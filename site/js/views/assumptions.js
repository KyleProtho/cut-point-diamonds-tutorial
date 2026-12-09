import { sourcesList } from "../ui.js";
import { SOURCES } from "../sources.js";

const ROWS = [
  ["How 0.1-Diamond steps are placed between clustered cut points", "Linear interpolation (the deck's default)", "Switch in view 2: linear, equal width, equal count", "#/diamonds"],
  ["Whether Tukey deletion and mean resampling apply to Diamond clustering", "Yes, as in Stars", "Switch in view 2", "#/diamonds"],
  ["Whether Diamond clustering pools all 12 states or runs state by state", "Pooled within a cohort", "Switch in view 2", "#/diamonds"],
  ["Diamond guardrail size and baseline from 2032", "±5 points vs. the prior year, as in Stars", "Noted only", null],
  ["Size of the model impact subtracted from model contracts", "+2.5 points (hypothetical)", "Sliders in view 3: true and estimated impact", "#/together"],
  ["Payment tiers for states with 1–2 parent orgs", "Not modeled", "Message in view 2", "#/diamonds"],
  ["Measure weights in the overall Diamond example", "Illustrative weights 1, 1, 3, 1", "Fixed", "#/diamonds"],
  ["Today's quality bonus in the payment comparison", "5% at 4 or more stars, from a rating rounded down to the half star", "Fixed; double-bonus counties and other rules are not modeled", "#/diamonds"],
];

export function renderAssumptions(root) {
  root.innerHTML = `
  <section class="hero container reveal">
    <span class="label">Reference</span>
    <h1>Assumptions and open points</h1>
    <p class="lead prose">The proposed rule leaves several mechanics open. This page lists each assumption the app makes and where you can change it.</p>
  </section>
  <section class="container">
    <div class="block" style="margin-top:0">
      <h2>Where the app assumes</h2>
      <table class="readout" style="margin-top:var(--sp-3)">
        <thead><tr><th>Open point</th><th>App default</th><th>Where to change it</th></tr></thead>
        <tbody>${ROWS.map(([a, b, c, link]) => `<tr><td>${a}</td><td style="text-align:left">${b}</td><td style="text-align:left">${link ? `<a href="${link}">${c}</a>` : c}</td></tr>`).join("")}</tbody>
      </table>
      <p class="small" style="margin-top:var(--sp-2)">If the final rule settles one of these, its default will change to match and its tag will come off.</p>
    </div>
    <div class="block">
      <h2>What is settled</h2>
      <div class="prose">
        <p>Today's Star Ratings method is in regulation and the Technical Notes: Tukey outer-fence deletion (since the 2024 Star Ratings), 10-fold mean-resampled Ward clustering into five groups, a &plusmn;5 point guardrail with exemptions for new, respecified and improvement measures, and percentile-based CAHPS base groups [5] [6] [7] [8] [12].</p>
        <p>The app's Python reference code uses scipy's Ward clustering, the same family of method CMS describes. CMS runs its own software, so published cut points can differ in small ways, especially where many contracts have the same score.</p>
      </div>
    </div>
    <div class="block">
      <h2>About the simulated data</h2>
      <div class="prose">
        <p>The default scores in view 1 are the same seeded sample as the slide deck this app is based on (488 scores, seed 8675309). Other samples come from a seeded generator in the browser. The method code in the browser is checked against the Python reference with automated tests on every change.</p>
      </div>
    </div>
    <div class="block">
      <h2>All references</h2>
      ${sourcesList(Object.keys(SOURCES).map(Number), SOURCES)}
    </div>
  </section>`;
}
