// View 3: how national Star cut points and Diamond Ratings would interact (from the 2031 Stars).
import * as M from "../methods.js";
import { COLORS, makeChart, scale, axisX, axisY, bins, histBars, el, legend, tableView, fmt } from "../charts.js";
import { h, slider, toggle, segmented, guide, readState, writeState, sourcesList, SIM_NOTE } from "../ui.js";
import { SOURCES } from "../sources.js";

const DEFAULTS = { share: 20, impact: 2.5, est: 2.5, baseline: 0, score: 76, seed: 1, view: "adjusted", tau: 2.5, het: 0, sel: 0 };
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
      <h2>How CMS would estimate the model's impact</h2>
      <div class="prose">
        <p>The &ldquo;estimated average impact of the model&rdquo; would come from a regression, run separately for each measure and each year across all contracts, model and non-model [1] [21]:</p>
        <p class="equation" aria-label="score equals a plus beta times in model plus c times contract baseline plus d times state baseline plus error">score = <i>a</i> + <b>&beta;</b>&middot;(in model) + <i>c</i>&middot;(contract baseline) + <i>d</i>&middot;(state baseline) + error</p>
        <p><b>&beta;</b> compares model contracts with non-model contracts that started from similar quality. Baselines come from before the model began, and state baselines stay fixed. Each model contract's score minus &beta; then joins the national pool, and Tukey deletion, clustering and the guardrail run as usual [1] [2] [21]. Move the sliders to see what &beta; picks up.</p>
      </div>
      <div class="split">
        <figure><div id="r-scatter"></div><figcaption id="r-cap"></figcaption></figure>
        <div class="controls" id="r-controls"></div>
      </div>
      <div class="stats" id="r-stats"></div>
      <div class="split" style="margin-top:var(--sp-3)">
        <div id="r-tables"></div>
        <div class="prose small" id="r-notes"></div>
      </div>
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
      ${sourcesList([1, 2, 3, 4, 8, 15, 19, 20, 21, 24, 25], SOURCES)}
    </div>
  </section>`;
  const $ = (id) => root.querySelector(id);

  const ctl = $("#t-controls");
  const cShare = slider({ label: "Contracts in model states", min: 5, max: 40, step: 1, value: s.share, format: (v) => `${v}%`, onChange: (v) => set({ share: v }) });
  const cBase = slider({ label: "Model states' baseline vs. others", min: -4, max: 4, step: 0.5, value: s.baseline, format: (v) => `${v > 0 ? "+" : ""}${v} pts`, help: "How much better or worse contracts in the drawn states score before the model starts, by chance.", onChange: (v) => set({ baseline: v }) });
  const cImp = slider({ label: "True model impact", min: -2, max: 8, step: 0.5, value: s.impact, format: (v) => `${v > 0 ? "+" : ""}${v} pts`, help: "Hypothetical. The deck used +2.5.", onChange: (v) => set({ impact: v }) });
  const cEst = slider({ label: "CMS's estimated impact", min: -2, max: 8, step: 0.5, value: s.est, format: (v) => `${v > 0 ? "+" : ""}${v} pts`, help: "What gets subtracted. Set it away from the true impact to see estimation error.", onChange: (v) => set({ est: v }) });
  const cScore = slider({ label: "A non-model contract's score", min: 50, max: 95, step: 0.5, value: s.score, onChange: (v) => set({ score: v }) });
  ctl.append(cShare, cBase, cImp, cEst, cScore);
  const steps = [
    { text: "Step 1. Start with model states no different from the rest and a +2.5 point model impact. Model contracts' raw scores (blue outline) sit a little to the right of everyone else.", state: { share: 20, baseline: 0, impact: 2.5, est: 2.5 } },
    { text: "Step 2. Make the model impact large (+6). Kept unadjusted, the model's gains push the upper cut points (4 and 5 stars) up for everyone else; subtracting the estimate takes that out. The lower cut points shift too, because clustering responds to where the gaps fall.", state: { impact: 6, est: 6 }, target: "#t-cuts" },
    { text: "Step 3. Now suppose the 12 states drawn for the model happen to have scored 3 points better before the model started. The proposal keeps that difference in the pool, while dropping model contracts takes them out entirely. With this simulated data the differences are small and not all in one direction.", state: { impact: 2.5, est: 2.5, baseline: 3 } },
    { text: "Step 4. If CMS's estimate is off (here it subtracts 0 when the true impact is +6), the adjusted row matches the unadjusted row: the model's gains flow into everyone else's cut points.", state: { baseline: 0, impact: 6, est: 0 }, target: "#t-cuts" },
    { text: "Step 5. With 35% of contracts in model states, the three rows spread further apart, because model contracts are a bigger share of the pool.", state: { share: 35, impact: 6, est: 6 }, target: "#t-cuts" },
  ];
  ctl.closest(".block").before(guide(steps, (st) => set(st)));

  const rc = $("#r-controls");
  const rTau = slider({ label: "True average model impact", min: -2, max: 8, step: 0.5, value: s.tau, format: (v) => `${v > 0 ? "+" : ""}${v} pts`, help: "Hypothetical. What the model actually does to model contracts' scores, on average.", onChange: (v) => set({ tau: v }) });
  const rHet = slider({ label: "D-SNP vs. general difference in impact", min: 0, max: 6, step: 0.5, value: s.het, format: (v) => `${v} pts`, help: "0 means every model contract gains the same. Higher means D-SNPs gain more than general-enrollment plans, with the same average.", onChange: (v) => set({ het: v }) });
  const rSel = slider({ label: "Chance imbalance in the 12-state draw", min: -3, max: 3, step: 0.5, value: s.sel, format: (v) => `${v > 0 ? "+" : ""}${v} pts`, help: "States would be drawn at random, but 12 states can still differ by chance from the rest in ways the baselines only partly capture, such as a trend already under way.", onChange: (v) => set({ sel: v }) });
  rc.append(rTau, rHet, rSel);

  const tc = $("#t-two-controls");
  const cTwo = slider({ label: "Measure score", min: 50, max: 95, step: 0.5, value: s.score, onChange: (v) => set({ score: v }) });
  tc.append(cTwo, h(`<p class="small">Uses the proposed (adjusted) national cut points for the Star, and linear 0.1 steps between model-state clustered cut points for the Diamond. The step placement is an <span class="tag assumption">Assumption</span>.</p>`));

  function set(patch) {
    s = { ...s, ...patch };
    cShare.set(s.share); cBase.set(s.baseline); cImp.set(s.impact); cEst.set(s.est); cScore.set(s.score); cTwo.set(s.score);
    rTau.set(s.tau); rHet.set(s.het); rSel.set(s.sel);
    writeState("together", s, DEFAULTS);
    draw();
  }

  // ---- regression demo: 500 simulated contracts in 40 states, 12 of them model states.
  const reg = (() => {
    const rng = M.makeRng(2029);
    const nS = 40, n = 500;
    const sEff = Array.from({ length: nS }, () => rng.normal(0, 2.5));
    const rows = Array.from({ length: n }, () => {
      const st = Math.floor(rng.uniform() * nS);
      return { st, model: st < 12 ? 1 : 0, dsnp: rng.uniform() < 0.3 ? 1 : 0, cb: Math.min(98, 92 + sEff[st] - rng.gamma(3, 4)), eps: rng.normal(0, 2) };
    });
    const sb = Array.from({ length: nS }, (_, j) => { const v = rows.filter((r) => r.st === j).map((r) => r.cb); return v.length ? M.mean(v) : 80; });
    rows.forEach((r) => { r.sb = sb[r.st]; });
    return rows;
  })();

  function drawRegression() {
    const share = M.mean(reg.filter((r) => r.model).map((r) => r.dsnp));
    const eff = (r) => (r.model ? s.tau + s.het * (r.dsnp - share) : 0); // true impact per contract
    const y = reg.map((r) => Math.min(100, 1 + 0.9 * r.cb + 0.1 * r.sb + eff(r) + s.sel * r.model + r.eps));
    const fit = M.estimateModelImpact(y, reg.map((r) => r.model), reg.map((r) => r.cb), reg.map((r) => r.sb));
    const b = fit.beta, lo = b - 1.96 * fit.se, hi = b + 1.96 * fit.se;
    const [a, , c, d] = fit.coef;
    const sbMean = M.mean(reg.map((r) => r.sb));

    // scatter: current score vs contract baseline, with the two fitted lines
    const host = $("#r-scatter");
    const ch = makeChart(host, { height: 380, margin: { t: 20, r: 16, b: 48, l: 44 }, label: "Current score by contract baseline, model and non-model contracts" });
    const x = scale(55, 95, 0, ch.w), yS = scale(50, 100, ch.h, 0);
    axisY(ch, yS, { label: "Score this year", ticks: 5 });
    axisX(ch, x, { label: "Contract baseline (before the model)" });
    reg.forEach((r, i) => { if (r.cb < 55) return; el("circle", { cx: x(r.cb), cy: yS(Math.max(50, y[i])), r: r.model ? 3.2 : 2.6, fill: r.model ? COLORS.diamonds : COLORS.stars, "fill-opacity": r.model ? 0.85 : 0.45, "data-tip": `${r.model ? "Model" : "Non-model"} contract${r.model ? (r.dsnp ? ", D-SNP" : ", general") : ""}: baseline ${fmt(r.cb)}, this year ${fmt(y[i])}${r.model ? `, enters pool at ${fmt(y[i] - b)}` : ""}` }, ch.g); });
    const line = (off, color, dash) => el("line", { x1: x(55), x2: x(95), y1: yS(a + off + c * 55 + d * sbMean), y2: yS(a + off + c * 95 + d * sbMean), stroke: color, "stroke-width": 2, "stroke-dasharray": dash }, ch.g);
    line(0, COLORS.stars); line(b, COLORS.diamonds);
    const xb = 90, y0 = a + c * xb + d * sbMean;
    el("line", { x1: x(xb), x2: x(xb), y1: yS(y0), y2: yS(y0 + b), stroke: COLORS.ink, "stroke-width": 1.5 }, ch.g);
    el("text", { x: x(xb) + 8, y: (yS(y0) + yS(y0 + b)) / 2 + 4, class: "value" }, ch.g, `\u03b2 = ${b >= 0 ? "+" : ""}${fmt(b, 2)}`);
    host.querySelector(".legend")?.remove();
    legend(host, [{ color: COLORS.stars, label: "Non-model contract" }, { color: COLORS.diamonds, label: "Model contract" }, { color: COLORS.ink, label: "Gap between fitted lines = \u03b2", line: true }]);
    $("#r-cap").textContent = `500 simulated contracts in 40 states; 12 states are in the model (${reg.filter((r) => r.model).length} contracts). Lines are the fitted regression at the average state baseline. Hover a dot to see where a model contract would enter the pool.`;

    const bias = b - s.tau;
    $("#r-stats").innerHTML = `
      <div class="stat"><span class="label">Estimated <span style="text-transform:none">&beta;</span></span><span class="num">${b >= 0 ? "+" : ""}${fmt(b, 2)}</span><span class="small">95% interval ${fmt(lo, 2)} to ${fmt(hi, 2)}</span></div>
      <div class="stat"><span class="label">True average impact</span><span class="num">${s.tau >= 0 ? "+" : ""}${fmt(s.tau, 1)}</span><span class="small">set by the slider (hypothetical)</span></div>
      <div class="stat"><span class="label"><span style="text-transform:none">&beta;</span> minus true impact</span><span class="num">${bias >= 0 ? "+" : ""}${fmt(bias, 2)}</span><span class="small">${Math.abs(bias) < 1.96 * fit.se ? "within sampling noise" : "mostly the chance imbalance between model and other states"}</span></div>`;

    // by plan type, and the effect on national cut points
    const groups = [["General enrollment", 0], ["D-SNP", 1]].map(([lab, g]) => {
      const t = s.tau + s.het * (g - share);
      return `<tr><td>${lab}</td><td>${t >= 0 ? "+" : ""}${fmt(t, 2)}</td><td>${b >= 0 ? "+" : ""}${fmt(b, 2)}</td><td>${b - t >= 0 ? "+" : ""}${fmt(b - t, 2)}</td></tr>`;
    }).join("");
    const nm = y.filter((_, i) => !reg[i].model), mdl = reg.map((r, i) => [r, y[i]]).filter(([r]) => r.model);
    const pools = [
      ["Model contracts kept unadjusted", nm.concat(mdl.map(([, v]) => v))],
      ["Minus estimated \u03b2 (proposed)", nm.concat(mdl.map(([, v]) => v - b))],
      ["Minus each contract's true impact (not knowable in practice)", nm.concat(mdl.map(([r, v]) => v - eff(r)))],
    ].map(([lab, pool]) => [lab, M.starPipeline(pool, { rng: M.makeRng(9) }).cuts]);
    $("#r-tables").innerHTML = `
      <table class="readout"><caption class="sr-only">Impact by plan type</caption>
        <thead><tr><th>Model plans</th><th>True impact</th><th>Subtracted</th><th>Over (+) / under (&minus;)</th></tr></thead><tbody>${groups}</tbody></table>
      <table class="readout" style="margin-top:var(--sp-3)"><caption class="sr-only">National cut points under each adjustment</caption>
        <thead><tr><th>National pool</th><th>2&#9733;</th><th>3&#9733;</th><th>4&#9733;</th><th>5&#9733;</th></tr></thead>
        <tbody>${pools.map(([lab, cuts], i) => `<tr class="${i === 1 ? "" : "muted"}"><td>${lab}</td>${cuts.map((v) => `<td>${fmt(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>
      <p class="small" style="margin-top:.6rem">Cut points use the full pipeline (Tukey, resampling, clustering) with the same folds. Shifts of a few tenths can come from clustering alone, which responds to gaps in the scores.</p>`;
    $("#r-notes").innerHTML = `
      <p><b>Worked example.</b> With &beta; at ${fmt(b, 2)}, a model contract that scored 82 enters the national pool at ${fmt(82 - b, 2)}.</p>
      <p><b>&beta; is one average.</b> If the model helps some plan types more than others, one number over-adjusts some contracts and under-adjusts others (first table).</p>
      <p><b>A random draw of 12 states.</b> CMS proposes to pick the model states by stratified random sampling [1] [25]. Random selection removes systematic bias in which states are picked, but with only 12 states the draw can still differ by chance from the rest of the country. Contract and state baselines absorb part of that difference; whatever they miss ends up in &beta; along with the model's own effect.</p>
      <p><b>Reproducing it.</b> Plans would need CMS's specification, coefficients and baselines to recompute the adjustment; the proposed rule does not commit to publishing them [1] [24].</p>
      <p><span class="tag">Simulated</span>Contracts, states and effects are simulated; the regression form follows the proposed rule.</p>`;
  }

  function draw() {
    drawRegression();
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
    const x2 = scale(50, 100, 0, c2.w); // fixed so the axis stays put as parameters change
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
