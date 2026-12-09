// View 3: how national Star cut points and Diamond Ratings would interact (from the 2031 Stars).
import * as M from "../methods.js";
import { COLORS, makeChart, scale, axisX, axisY, bins, histBars, el, legend, tableView, fmt } from "../charts.js";
import { h, slider, segmented, guide, readState, writeState, sourcesList, SIM_NOTE } from "../ui.js";
import { SOURCES } from "../sources.js";

const DEFAULTS = { share: 20, impact: 2.5, est: 2.5, baseline: 0, score: 76, seed: 1, view: "adjusted" };
const TREAT = [
  { value: "drop", label: "Drop model contracts" },
  { value: "unadjusted", label: "Keep, unadjusted" },
  { value: "adjusted", label: "Keep, minus model impact (proposed)" },
];

const TIMELINE = [
  ["Jan 19, 2027", "Comments due on the proposed rule (CMS-4214-P2)", "both"],
  ["Spring 2027", "Final rule expected; it would name the 12 model states", "diamonds"],
  ["Oct 2027", "2028 Star Ratings: case-mix adjusted adherence measures restart as new (no guardrail)", "stars"],
  ["Oct 2028", "2029 Star Ratings: future model contracts are still rated in Stars", "stars"],
  ["Jan 1, 2029", "Model performance period begins", "diamonds"],
  ["Oct 2029", "2030 Star Ratings (proposed nationally): 15 measures, no reward factor, hold harmless only at 4.5+", "stars"],
  ["Oct 2030", "First Diamond Ratings; 2031 Star Ratings use adjusted model scores in the cut point pool", "both"],
  ["2032", "Diamond guardrail begins; Diamond-based payments start", "diamonds"],
  ["2041 Star Ratings", "Model participants return to the Star Ratings", "stars"],
];

export function renderTogether(root) {
  let s = readState(DEFAULTS);
  root.innerHTML = `
  <section class="hero container reveal">
    <span class="label">View 3 &middot; Proposed, from the 2031 Star Ratings</span>
    <h1>How Stars and Diamonds would interact</h1>
    <p class="lead prose">Contracts in the model would leave the Star Ratings, but CMS proposes to keep their scores in the national cut point calculations after subtracting an estimate of the model's effect.</p>
    <div class="notice prose"><span class="tag proposed">Proposed</span>CMS-4214-P2 [1] [2] [21]. The model impact used here is hypothetical. ${SIM_NOTE}</div>
  </section>
  <section class="container">
    <div class="block" style="margin-top:0">
      <h2>Three ways to treat model contracts in the national pool</h2>
      <div class="prose"><p>If model states differ from the rest of the country, dropping their contracts would shift the national score distribution, and with it the cut points for everyone else. CMS's proposal keeps them in, after subtracting the &ldquo;estimated average impact of the model&rdquo; from each model contract's score. The estimate would come from a regression, per measure and year, of all contracts' scores on model participation, contract baseline quality and state baseline quality [1] [21]. The resulting cut points would rate non-model contracts only.</p></div>
      <div class="split">
        <figure><div id="t-hist"></div><figcaption>Simulated scores for one measure. Plum bars are non-model contracts. The blue outline is model contracts' raw scores; the light blue fill is the same scores after subtracting the estimated impact.</figcaption></figure>
        <div class="controls" id="t-controls"></div>
      </div>
      <figure style="margin-top:var(--sp-4)"><div id="t-cuts"></div><figcaption>National cut points under each treatment, with the same random folds. Clustering follows gaps in the scores, not only their average, so cut points do not always move in step with the pool's average.</figcaption></figure>
      <div id="t-read" style="margin-top:var(--sp-3)"></div>
    </div>
    <div class="block">
      <h2>The same contract in two systems</h2>
      <div class="prose"><p>A contract outside the model keeps whole-star ratings against national cut points and the 5% bonus at 4 or more stars. A plan inside the model would get Diamond Ratings in 0.1 steps against model-state thresholds, and payment by rank in its state. Pick a measure score to compare, at the measure level.</p></div>
      <div class="split">
        <div id="t-two"></div>
        <div class="controls" id="t-two-controls"></div>
      </div>
    </div>
    <div class="block">
      <h2>When it would happen</h2>
      <div class="prose"><p>The changes stack up between the 2028 and 2032 ratings [1] [3] [4] [15] [19] [20] [24]. Items for the 2030 Star Ratings are national proposals in the same rule.</p></div>
      <div id="t-time"></div>
    </div>
    <div class="block">
      <h2>What plans cannot reproduce</h2>
      <div class="prose"><p>The adjustment depends on CMS's regression, contract baselines and state baselines. Unless CMS publishes the specification, coefficients and baselines, plans could not reproduce national cut points from public data, as they partly can today [1] [21].</p></div>
    </div>
    <div class="block">
      <h2>Sources for this view</h2>
      ${sourcesList([1, 2, 3, 4, 8, 15, 19, 20, 21, 24], SOURCES)}
    </div>
  </section>`;
  const $ = (id) => root.querySelector(id);

  const ctl = $("#t-controls");
  const cShare = slider({ label: "Contracts in model states", min: 5, max: 40, step: 1, value: s.share, format: (v) => `${v}%`, onChange: (v) => set({ share: v }) });
  const cBase = slider({ label: "Model states' baseline vs. others", min: -4, max: 4, step: 0.5, value: s.baseline, format: (v) => `${v > 0 ? "+" : ""}${v} pts`, help: "How much better or worse model-state contracts score before the model starts.", onChange: (v) => set({ baseline: v }) });
  const cImp = slider({ label: "True model impact", min: -2, max: 8, step: 0.5, value: s.impact, format: (v) => `${v > 0 ? "+" : ""}${v} pts`, help: "Hypothetical. The deck used +2.5.", onChange: (v) => set({ impact: v }) });
  const cEst = slider({ label: "CMS's estimated impact", min: -2, max: 8, step: 0.5, value: s.est, format: (v) => `${v > 0 ? "+" : ""}${v} pts`, help: "What gets subtracted. Set it away from the true impact to see estimation error.", onChange: (v) => set({ est: v }) });
  const cScore = slider({ label: "A non-model contract's score", min: 50, max: 95, step: 0.5, value: s.score, onChange: (v) => set({ score: v }) });
  ctl.append(cShare, cBase, cImp, cEst, cScore);
  const steps = [
    { text: "Step 1. Start with model states no different from the rest and a +2.5 point model impact. Model contracts' raw scores (blue outline) sit a little to the right of everyone else.", state: { share: 20, baseline: 0, impact: 2.5, est: 2.5 } },
    { text: "Step 2. Make the model impact large (+6). Kept unadjusted, the model's gains push the upper cut points (4 and 5 stars) up for everyone else; subtracting the estimate takes that out. The lower cut points shift too, because clustering responds to where the gaps fall.", state: { impact: 6, est: 6 }, target: "#t-cuts" },
    { text: "Step 3. Now suppose model states already scored 3 points better before the model started. The proposal keeps that difference in the pool, while dropping model contracts takes them out entirely. With this simulated data the differences are small and not all in one direction.", state: { impact: 2.5, est: 2.5, baseline: 3 } },
    { text: "Step 4. If CMS's estimate is off (here it subtracts 0 when the true impact is +6), the adjusted row matches the unadjusted row: the model's gains flow into everyone else's cut points.", state: { baseline: 0, impact: 6, est: 0 }, target: "#t-cuts" },
    { text: "Step 5. With 35% of contracts in model states, the three rows spread further apart, because model contracts are a bigger share of the pool.", state: { share: 35, impact: 6, est: 6 }, target: "#t-cuts" },
  ];
  ctl.closest(".block").before(guide(steps, (st) => set(st)));

  const tc = $("#t-two-controls");
  const cTwo = slider({ label: "Measure score", min: 50, max: 95, step: 0.5, value: s.score, onChange: (v) => set({ score: v }) });
  tc.append(cTwo, h(`<p class="small">Uses the proposed (adjusted) national cut points for the Star, and linear 0.1 steps between model-state clustered cut points for the Diamond. The step placement is an <span class="tag assumption">Assumption</span>.</p>`));

  function set(patch) {
    s = { ...s, ...patch };
    cShare.set(s.share); cBase.set(s.baseline); cImp.set(s.impact); cEst.set(s.est); cScore.set(s.score); cTwo.set(s.score);
    writeState("together", s, DEFAULTS);
    draw();
  }

  function draw() {
    const rng = M.makeRng(100 + s.seed);
    const nTotal = 500, nModel = Math.round((nTotal * s.share) / 100);
    const nonModel = M.simulateScores(rng, { n: nTotal - nModel - 4, nOutliers: 4 });
    const base = M.simulateScores(rng, { n: nModel - 2, nOutliers: 2 });
    const modelRaw = base.map((v) => Math.min(100, v + s.baseline + s.impact));
    const res = {};
    for (const t of TREAT) res[t.value] = M.starPipeline(M.poolScores(nonModel, modelRaw, s.est, t.value), { rng: M.makeRng(9) }).cuts;

    // histogram
    const host = $("#t-hist");
    const c = makeChart(host, { height: 340, margin: { t: 20, r: 16, b: 48, l: 44 }, label: "Score distributions" });
    const x = scale(50, 100, 0, c.w);
    const bNM = bins(nonModel, 50, 100, 1), bRaw = bins(modelRaw, 50, 100, 1), bAdj = bins(modelRaw.map((v) => v - s.est), 50, 100, 1);
    const y = scale(0, Math.max(...bNM.map((d) => d.n)) * 1.1, c.h, 0);
    axisY(c, y, { label: "Contracts", ticks: 4 });
    axisX(c, x, { label: "Measure score" });
    histBars(c, x, y, bNM, { fill: COLORS.stars, opacity: 0.85, tip: (d) => `Non-model, ${d.x0}–${d.x1}: ${d.n}` });
    histBars(c, x, y, bAdj, { fill: COLORS.diamonds, opacity: 0.35, tip: (d) => `Model, adjusted, ${d.x0}–${d.x1}: ${d.n}` });
    histBars(c, x, y, bRaw, { stroke: COLORS.diamonds, tip: (d) => `Model, raw, ${d.x0}–${d.x1}: ${d.n}` });
    host.querySelector(".legend")?.remove();
    legend(host, [{ color: COLORS.stars, label: `Non-model (${nonModel.length})` }, { color: COLORS.diamonds, label: `Model, raw (${modelRaw.length})`, outline: true }, { color: "#a4cbdb", label: "Model, minus estimated impact" }]);

    // cut point comparison (dot plot, one row per treatment)
    const h2 = $("#t-cuts");
    const c2 = makeChart(h2, { width: 1100, height: 230, margin: { t: 28, r: 16, b: 48, l: 260 }, label: "National cut points by treatment" });
    const all = Object.values(res).flat();
    const x2 = scale(Math.floor(Math.min(...all) - 3), Math.ceil(Math.max(...all) + 3), 0, c2.w);
    axisX(c2, x2, { label: "Cut point" });
    const band = c2.h / 3;
    [1, 2, 3, 4].forEach((k, j) => el("text", { x: x2(res.adjusted[j]), y: -12, "text-anchor": "middle", class: "value" }, c2.g, `${k + 1}★`));
    TREAT.forEach((t, i) => {
      const yc = band * i + band / 2;
      el("line", { x1: 0, x2: c2.w, y1: yc, y2: yc, stroke: COLORS.rule }, c2.g);
      el("text", { x: -12, y: yc + 4, "text-anchor": "end", class: t.value === "adjusted" ? "value" : null }, c2.g, t.label);
      res[t.value].forEach((v, j) => el("circle", { cx: x2(v), cy: yc, r: 5.5, fill: t.value === "adjusted" ? COLORS.stars : COLORS.bg, stroke: COLORS.stars, "stroke-width": 1.5, "data-tip": `${t.label}: ${j + 2}-star cut point ${fmt(v, 2)}` }, c2.g));
    });
    el("line", { x1: x2(s.score), x2: x2(s.score), y1: 0, y2: c2.h, stroke: COLORS.flag, "stroke-width": 2, "stroke-dasharray": "2 3" }, c2.g);
    tableView(h2, "Cut points by treatment", ["Treatment", "2★", "3★", "4★", "5★"], TREAT.map((t) => [t.label, ...res[t.value].map((v) => fmt(v, 2))]));

    $("#t-read").innerHTML = `<table class="readout"><caption class="sr-only">A non-model contract's rating under each treatment</caption>
      <thead><tr><th>Treatment</th><th>2&#9733;</th><th>3&#9733;</th><th>4&#9733;</th><th>5&#9733;</th><th>Contract at ${fmt(s.score)}</th></tr></thead>
      <tbody>${TREAT.map((t) => `<tr class="${t.value === "adjusted" ? "" : "muted"}"><td>${t.label}</td>${res[t.value].map((v) => `<td>${fmt(v)}</td>`).join("")}<td>${M.starFor(s.score, res[t.value])}&#9733;</td></tr>`).join("")}</tbody></table>`;

    // same contract, two systems
    const modelPop = modelRaw.length >= 30 ? modelRaw : modelRaw.concat(base);
    const mr = M.starPipeline(modelPop, { rng: M.makeRng(11) });
    const thr = M.diamondThresholds(mr.used, mr.cuts, "linear");
    const star = M.starFor(s.score, res.adjusted), dia = M.diamondFor(s.score, thr);
    $("#t-two").innerHTML = `<div class="stats">
      <div class="stat"><span class="label">Outside the model</span><span class="num">${star}&#9733;</span><span class="small">against national cut points; 4+ stars overall earns the 5% bonus</span></div>
      <div class="stat"><span class="label">Inside the model</span><span class="num">${dia.toFixed(1)}</span><span class="small">Diamonds against model-state thresholds; payment by rank in the state</span></div></div>
      <p class="small">Measure level only. A plan's payment depends on its overall rating, which combines many measures differently in each system (see the Diamond Ratings view).</p>`;
  }

  // timeline
  $("#t-time").innerHTML = TIMELINE.map(([when, what, kind]) => `<div class="timeline-row"><span class="when">${when}</span><span>${kind === "both" ? `<span class="tag">Both</span>` : kind === "stars" ? `<span class="tag">Stars</span>` : `<span class="tag proposed">Diamonds</span>`}${what}</span></div>`).join("");

  set({});
}
