import { ARROW } from "../ui.js";

export function renderHome(root) {
  root.innerHTML = `
  <section class="hero container reveal" style="padding-top:var(--sp-6)">
    <span class="label">CMS Star Ratings &middot; ADVaNCE MA proposal</span>
    <p class="display" style="max-width:14ch;margin-bottom:var(--sp-4)">How the bar is set</p>
    <p class="lead prose">An interactive explainer of how CMS sets Star Ratings cut points today, how the proposed Diamond Ratings would work, and how the two would fit together.</p>
  </section>
  <section class="container section" style="padding-top:var(--sp-4)">
    <div class="cards">
      <article class="card"><span class="num" aria-hidden="true">1</span><h3>Star cut points today</h3><p>Tukey outlier deletion, clustering, mean resampling and the guardrail, one step at a time.</p><a class="more" href="#/stars">Open view 1</a></article>
      <article class="card"><span class="num" aria-hidden="true">2</span><h3>Diamond Ratings, proposed</h3><p>A new rated unit, 0.1-step ratings, a rescaled overall score and payment by rank in the state.</p><a class="more" href="#/diamonds">Open view 2</a></article>
      <article class="card"><span class="num" aria-hidden="true">3</span><h3>The two together</h3><p>Why model contracts would stay in the national cut point pool, adjusted, and when each change would start.</p><a class="more" href="#/together">Open view 3</a></article>
    </div>
    <div class="block split">
      <div class="prose">
        <h2 style="margin-bottom:var(--sp-2)">How to read this app</h2>
        <p><span class="tag">Simulated</span>Every chart uses seeded, simulated scores so the mechanics are visible. Nothing here is CMS data or any plan's rating.</p>
        <p><span class="tag proposed">Proposed</span>Diamond Ratings and the changes to Star cut points come from the CY2028 proposed rule, CMS-4214-P2 (Nov 25, 2026). Comments are due Jan 19, 2027, and the final rule may differ.</p>
        <p><span class="tag assumption">Assumption</span>Where the proposed rule is silent, the app makes a labeled assumption and, where it matters, gives you a switch. All of them are listed on the <a href="#/assumptions">assumptions page</a>.</p>
        <p>Every view lists its sources. The address bar keeps your settings, so you can copy the link to share exactly what you see. Each view also has a five-step walk-through.</p>
      </div>
      <div>
        <a class="btn" href="#/stars" style="background-image:none">Start with view 1 ${ARROW}</a>
      </div>
    </div>
  </section>`;
}
