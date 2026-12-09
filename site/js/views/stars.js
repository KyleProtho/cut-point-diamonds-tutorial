// View 1: how Star Ratings cut points are set today (non-CAHPS pipeline + CAHPS panel).
import * as M from "../methods.js";
import { COLORS, makeChart, scale, axisX, axisY, bins, histBars, vline, el, legend, tableView, fmt } from "../charts.js";
import { h, slider, toggle, segmented, numberRow, button, guide, readState, writeState, sourcesList, SIM_NOTE } from "../ui.js";
import { SOURCES } from "../sources.js";

const DEFAULTS = { tukey: true, resample: true, guard: false, sample: "deck", shape: 3, outliers: 8, seed: 1, score: 78, p2: 63, p3: 73, p4: 79, p5: 86 };

export function renderStars(root, deck) {
  let s = readState(DEFAULTS);
  root.innerHTML = `
  <section class="hero container reveal">
    <span class="label">View 1 &middot; In effect today</span>
    <h1>How Star cut points are set</h1>
    <p class="lead prose">CMS sets each measure's four cut points after the measurement year, from the scores themselves. Clustering looks for gaps in the scores, so the bar moves whenever the gaps move.</p>
    <div class="notice prose">${SIM_NOTE} This method applies through at least the 2029 Star Ratings; the CY2027 final rule changed the measure set, not the cut point method [8] [20].</div>
  </section>
  <section class="container">
    <div class="block" style="margin-top:0">
      <h2>One measure, four steps</h2>
      <div class="prose"><p>For non-CAHPS measures CMS takes every contract's score, deletes outliers with Tukey's outer fences (Q1 &minus; 3&times;IQR, Q3 + 3&times;IQR), runs Ward hierarchical clustering into five groups ten times on 90% of contracts each time, averages the ten sets of cut points, then caps each cut point's move at &plusmn;5 points from last year [5] [8] [10]. Turn the steps on and off to see what each one does.</p></div>
      <div class="split">
        <figure><div id="s-main"></div><figcaption id="s-cap"></figcaption></figure>
        <div class="controls" id="s-controls"></div>
      </div>
      <div class="stats" id="s-stats"></div>
      <div id="s-table"></div>
    </div>
    <div class="block">
      <h2>Year over year: the guardrail</h2>
      <div class="prose"><p>A non-CAHPS cut point can move at most 5 percentage points from the prior year's published cut point (or 5% of the restricted score range for measures not on a 0&ndash;100 scale). Measures in the program 3 years or less, respecified measures and the two improvement measures are exempt [5] [6] [8]. Edit last year's cut points to see where the clamp binds.</p></div>
      <div class="split">
        <figure><div id="s-guard"></div><figcaption>Bands show the allowed &plusmn;5 point range around last year's cut point. Hollow dots are this year's clustered cut points; filled dots are what would be published. Last year's values are illustrative, not actual CMS cut points.</figcaption></figure>
        <div class="controls" id="s-guard-controls"></div>
      </div>
    </div>
    <div class="block">
      <h2>CAHPS measures take a different path</h2>
      <div class="prose"><p>Patient-experience (CAHPS) measures are not clustered. CMS sets base groups at the 15th, 30th, 60th and 80th percentiles of case-mix adjusted contract scores, then moves contracts up or down using significance tests against the national mean and score reliability. There is no Tukey deletion and no guardrail [7] [11]. The panel below simplifies the rules to the base group and the tests for 5 and 1 stars.</p></div>
      <div class="split">
        <figure><div id="s-cahps"></div><figcaption id="s-cahps-cap"></figcaption></figure>
        <div class="controls" id="s-cahps-controls"></div>
      </div>
    </div>
    <div class="block">
      <h2>Sources for this view</h2>
      ${sourcesList([5, 6, 7, 8, 10, 11, 12, 13, 20, 23], SOURCES)}
    </div>
  </section>`;

  const $ = (id) => root.querySelector(id);

  // ---- data
  let data = null;
  const loadData = () => {
    if (s.sample === "deck") { data = { scores: deck.scores, folds: deck.folds }; return; }
    const rng = M.makeRng(s.seed);
    const scores = M.simulateScores(rng, { shape: s.shape, nOutliers: s.outliers });
    data = { scores, folds: null, rng };
  };

  // ---- controls
  const ctl = $("#s-controls");
  const cTukey = toggle({ label: "Tukey outlier deletion", help: "Since the 2024 Star Ratings [12].", value: s.tukey, onChange: (v) => set({ tukey: v }) });
  const cRes = toggle({ label: "10-fold mean resampling", help: "Dots above the bars show each run's 4 cut points.", value: s.resample, onChange: (v) => set({ resample: v }) });
  const cGuard = toggle({ label: "Guardrail (±5 vs. last year)", help: "Uses last year's cut points set below.", value: s.guard, onChange: (v) => set({ guard: v }) });
  const cSample = segmented({ label: "Scores", options: [{ label: "Deck sample", value: "deck" }, { label: "Make my own", value: "custom" }], value: s.sample, onChange: (v) => set({ sample: v }, true) });
  const cShape = slider({ label: "Spread of the low tail", min: 1.5, max: 6, step: 0.5, value: s.shape, format: (v) => (v <= 2 ? "Long" : v >= 5 ? "Short" : "Medium") + ` (${v})`, help: "Gamma shape of the score distribution.", onChange: (v) => set({ shape: v, sample: "custom" }, true) });
  const cOut = slider({ label: "Very low outliers", min: 0, max: 30, step: 1, value: s.outliers, onChange: (v) => set({ outliers: v, sample: "custom" }, true) });
  const cNew = button("Draw a new sample", () => set({ seed: s.seed + 1, sample: "custom" }, true), { ghost: true });
  const cScore = slider({ label: "Your contract's score", min: 0, max: 100, step: 0.5, value: s.score, onChange: (v) => set({ score: v }) });
  ctl.append(cTukey, cRes, cGuard, cSample, cShape, cOut, cNew, cScore);

  const gctl = $("#s-guard-controls");
  const cPrior = numberRow({ label: "Last year's cut points (2★ to 5★)", values: [s.p2, s.p3, s.p4, s.p5], onChange: (v) => set({ p2: v[0], p3: v[1], p4: v[2], p5: v[3] }) });
  gctl.append(cPrior, h(`<p class="small">Turn on the guardrail above to apply this clamp to the main chart too.</p>`));

  const steps = [
    { text: "Step 1. Clustering alone. Ward clustering on every score splits contracts into five groups. With nothing removed, the very low outliers form a group of their own and drag the 2-star cut point far down.", state: { tukey: false, resample: false, guard: false, sample: "deck" } },
    { text: "Step 2. Tukey deletion removes scores beyond 3 IQRs from the quartiles. Stars scores skew low, so the deleted scores are poor performers, and the lower cut points rise sharply.", state: { tukey: true, resample: false, guard: false } },
    { text: "Step 3. Mean resampling clusters ten times on 90% of contracts and averages. Each run's cut points are the dots above the bars; the published cut point is their mean, which is steadier than any one run.", state: { resample: true } },
    { text: "Step 4. The guardrail caps each cut point at ±5 points from last year. Here the 2-star cut point wants to jump more than 5 points, so it is clamped.", state: { guard: true }, target: "#s-guard" },
    { text: "Step 5. Change the shape of the scores. With a longer low tail and more outliers, the gaps move and so do the cut points, even though no contract's own performance changed.", state: { sample: "custom", shape: 2, outliers: 20, guard: false } },
  ];
  ctl.closest(".block").before(guide(steps, (st) => set(st, true)));

  function set(patch, reload = false) {
    s = { ...s, ...patch };
    cTukey.set(s.tukey); cRes.set(s.resample); cGuard.set(s.guard); cSample.set(s.sample);
    cShape.set(s.shape); cOut.set(s.outliers); cScore.set(s.score); cPrior.set([s.p2, s.p3, s.p4, s.p5]);
    if (reload) loadData();
    writeState("stars", s, DEFAULTS);
    draw();
  }

  function pipeline(opts) {
    return M.starPipeline(data.scores, { folds: data.folds, rng: M.makeRng(s.seed + 99), ...opts });
  }

  function draw() {
    const prior = [s.p2, s.p3, s.p4, s.p5];
    const cur = pipeline({ tukey: s.tukey, resample: s.resample, prior: s.guard ? prior : null });
    drawMain(cur);
    drawGuard(prior, pipeline({ tukey: s.tukey, resample: s.resample }).cuts);
    // readouts
    const star = M.starFor(s.score, cur.cuts);
    const next = cur.cuts.find((c) => c > s.score);
    $("#s-stats").innerHTML = `
      <div class="stat"><span class="label">Your contract</span><span class="num">${star}&#9733;</span><span class="small">at a score of ${fmt(s.score)}</span></div>
      <div class="stat"><span class="label">Next cut point</span><span class="num">${next === undefined ? "&ndash;" : fmt(next)}</span><span class="small">${next === undefined ? "already at 5 stars" : `${fmt(next - s.score)} points away`}</span></div>
      <div class="stat"><span class="label">Scores deleted by Tukey</span><span class="num">${cur.tukey.removed.length}</span><span class="small">of ${data.scores.length} contracts${s.tukey ? "" : " (step is off)"}</span></div>`;
    // step table, every combination, independent of toggles
    const a = pipeline({ tukey: false, resample: false }).cuts;
    const b = pipeline({ tukey: true, resample: false }).cuts;
    const c = pipeline({ tukey: true, resample: true }).cuts;
    const d = M.applyGuardrail(c, prior);
    const t = $("#s-table");
    t.innerHTML = `<table class="readout"><caption class="sr-only">Cut points after each step</caption>
      <thead><tr><th>Threshold</th><th>Clustering only</th><th>+ Tukey</th><th>+ Resampling</th><th>+ Guardrail</th></tr></thead>
      <tbody>${[0, 1, 2, 3].map((i) => `<tr><td>${i + 2}&#9733;</td><td>${fmt(a[i])}</td><td>${fmt(b[i])}</td><td>${fmt(c[i])}</td><td>${fmt(d[i])}</td></tr>`).join("")}</tbody></table>
      <p class="small" style="margin-top:.6rem">Each column adds one step to the one before. The last column is what CMS would publish for a measure that is not exempt from the guardrail.</p>`;
  }

  function drawMain(cur) {
    const host = $("#s-main");
    const c = makeChart(host, { height: 400, margin: { t: 104, r: 16, b: 48, l: 44 }, label: "Histogram of simulated contract scores with cut points" });
    const x = scale(0, 100, 0, c.w);
    const b = bins(data.scores, 0, 100, 1);
    const ymax = Math.max(...b.map((d) => d.n));
    const y = scale(0, ymax * 1.05, c.h, 0);
    axisY(c, y, { label: "Contracts", ticks: 4 });
    axisX(c, x, { label: "Contract measure score (0–100, higher is better)" });
    const removed = new Set(cur.tukey.removed);
    histBars(c, x, y, b, {
      fill: (d) => {
        const mid = (d.x0 + d.x1) / 2;
        if (s.tukey && (mid < cur.tukey.fences.lo || mid > cur.tukey.fences.hi)) return COLORS.flag;
        return COLORS.plum[M.starFor(d.x0, cur.cuts) - 1];
      },
      tip: (d) => {
        const del = s.tukey && (d.x1 <= cur.tukey.fences.lo);
        return `Scores ${d.x0}–${d.x1}: ${d.n} contract${d.n > 1 ? "s" : ""}${del ? ", deleted as outliers" : `, ${M.starFor(d.x0, cur.cuts)} stars`}`;
      },
    });
    if (s.tukey) vline(c, x, cur.tukey.fences.lo, { color: COLORS.flag, dash: "4 3", width: 1, label: `Lower fence ${fmt(cur.tukey.fences.lo)}`, labelY: c.h * 0.35, anchor: "start", tip: `Tukey lower outer fence: Q1 − 3 × IQR = ${fmt(cur.tukey.fences.lo, 2)}` });
    cur.cuts.forEach((v, i) => vline(c, x, v, { color: COLORS.ink, label: `${i + 2}★ ${fmt(v)}`, labelY: i % 2 ? -6 : -20, tip: `${i + 2}-star cut point: ${fmt(v, 2)}${s.guard && Math.abs(v - cur.clustered[i]) > 1e-9 ? ` (clamped from ${fmt(cur.clustered[i], 2)})` : ""}` }));
    if (cur.runs) {
      cur.runs.forEach((run, r) => run.forEach((v, j) => el("circle", { cx: x(v), cy: -92 + r * 6, r: 2.4, fill: COLORS.plum[j + 1], stroke: COLORS.ink, "stroke-width": 0.4, "data-tip": `Resampling run ${r + 1}: ${j + 2}-star cut point ${fmt(v, 2)}` }, c.g)));
      el("text", { x: 0, y: -66, class: "title" }, c.g, "10 resampling runs");
    }
    // your contract
    const g = el("g", {}, c.g);
    el("line", { x1: x(s.score), x2: x(s.score), y1: c.h * 0.15, y2: c.h, stroke: COLORS.flag, "stroke-width": 2, "stroke-dasharray": "2 3" }, g);
    el("path", { d: `M${x(s.score)},${c.h - 1} l-6,10 h12 z`, fill: COLORS.flag, "data-tip": `Your contract: ${fmt(s.score)} → ${M.starFor(s.score, cur.cuts)} stars` }, g);
    el("text", { x: x(s.score) + (s.score > 80 ? -6 : 6), y: c.h * 0.15 + 10, "text-anchor": s.score > 80 ? "end" : "start", class: "value" }, g, "Your contract");
    host.querySelector(".legend")?.remove();
    legend(host, [
      ...[1, 2, 3, 4, 5].map((k) => ({ color: COLORS.plum[k - 1], label: `${k}★` })),
      { color: COLORS.flag, label: "Deleted as outlier / your contract" },
      { color: COLORS.ink, label: "Cut point", line: true },
    ]);
    $("#s-cap").textContent = `${data.scores.length} simulated contract scores${s.sample === "deck" ? " (the deck's sample, seed 8675309)" : ` (your sample, seed ${s.seed})`}. Bars are coloured by the star each score would earn. Hover any bar, line or dot for values.`;
    tableView(host, "Cut points shown in the chart", ["Threshold", "Cut point"], cur.cuts.map((v, i) => [`${i + 2} stars`, fmt(v, 2)]));
  }

  function drawGuard(prior, clustered) {
    const host = $("#s-guard");
    const c = makeChart(host, { height: 260, margin: { t: 16, r: 16, b: 48, l: 64 }, label: "Guardrail: allowed range around last year's cut points" });
    const lo = Math.min(...prior, ...clustered) - 8, hi = Math.max(...prior, ...clustered) + 8;
    const x = scale(Math.floor(lo), Math.ceil(hi), 0, c.w);
    const band = c.h / 4;
    axisX(c, x, { label: "Cut point (0–100 scale)" });
    const pub = M.applyGuardrail(clustered, prior);
    prior.forEach((p, i) => {
      const yc = band * i + band / 2;
      el("text", { x: -10, y: yc + 4, "text-anchor": "end" }, c.g, `${i + 2}★`);
      el("rect", { x: x(p - 5), y: yc - 10, width: x(p + 5) - x(p - 5), height: 20, fill: COLORS.plum[0], "data-tip": `Allowed range: ${fmt(p - 5)} to ${fmt(p + 5)}` }, c.g);
      el("line", { x1: x(p), x2: x(p), y1: yc - 12, y2: yc + 12, stroke: COLORS.ink, "stroke-width": 2, "data-tip": `Last year: ${fmt(p)}` }, c.g);
      const moved = Math.abs(pub[i] - clustered[i]) > 1e-9;
      if (moved) el("line", { x1: x(clustered[i]), x2: x(pub[i]), y1: yc, y2: yc, stroke: COLORS.flag, "stroke-width": 1.5 }, c.g);
      el("circle", { cx: x(clustered[i]), cy: yc, r: 5, fill: COLORS.bg, stroke: moved ? COLORS.flag : COLORS.stars, "stroke-width": 2, "data-tip": `Clustered this year: ${fmt(clustered[i], 2)}` }, c.g);
      el("circle", { cx: x(pub[i]), cy: yc, r: 4.5, fill: COLORS.stars, "data-tip": `Published: ${fmt(pub[i], 2)}${moved ? " (clamped)" : ""}` }, c.g);
      if (moved) el("text", { x: x(pub[i]) + (pub[i] < clustered[i] ? -8 : 8), y: yc - 12, "text-anchor": pub[i] < clustered[i] ? "end" : "start", class: "value" }, c.g, `clamped ${fmt(clustered[i])} → ${fmt(pub[i])}`);
    });
    host.querySelector(".legend")?.remove();
    legend(host, [
      { color: COLORS.plum[0], label: "Allowed ±5 band" },
      { color: COLORS.ink, label: "Last year", line: true },
      { color: COLORS.stars, label: "This year, clustered", outline: true },
      { color: COLORS.stars, label: "This year, published" },
    ]);
    tableView(host, "Guardrail", ["Threshold", "Last year", "Clustered", "Published"], prior.map((p, i) => [`${i + 2} stars`, fmt(p), fmt(clustered[i], 2), fmt(pub[i], 2)]));
  }

  // ---- CAHPS panel
  const cahpsRng = M.makeRng(520);
  const cahps = Array.from({ length: 520 }, () => cahpsRng.normal(86, 2.6));
  const natMean = M.mean(cahps);
  const bg = M.cahpsBaseGroups(cahps);
  let cs = { mean: 89, se: 0.9, rel: 0.8 };
  const cc = $("#s-cahps-controls");
  cc.append(
    slider({ label: "Contract's adjusted mean", min: 78, max: 94, step: 0.1, value: cs.mean, format: (v) => v.toFixed(1), onChange: (v) => { cs.mean = v; drawCahps(); } }),
    slider({ label: "Standard error", min: 0.2, max: 2.5, step: 0.1, value: cs.se, format: (v) => v.toFixed(1), onChange: (v) => { cs.se = v; drawCahps(); } }),
    slider({ label: "Reliability", min: 0.3, max: 0.99, step: 0.01, value: cs.rel, format: (v) => v.toFixed(2), onChange: (v) => { cs.rel = v; drawCahps(); } }),
    h(`<div id="s-cahps-result"></div>`),
  );
  function drawCahps() {
    const host = $("#s-cahps");
    const c = makeChart(host, { height: 300, margin: { t: 40, r: 16, b: 48, l: 44 }, label: "Simulated CAHPS contract means with base groups" });
    const x = scale(78, 94, 0, c.w);
    const b = bins(cahps, 78, 94, 0.4);
    const y = scale(0, Math.max(...b.map((d) => d.n)) * 1.05, c.h, 0);
    axisY(c, y, { label: "Contracts", ticks: 4 });
    axisX(c, x, { label: "Case-mix adjusted CAHPS score (contract mean)" });
    histBars(c, x, y, b, { fill: (d) => COLORS.plum[bg.filter((v) => d.x0 >= v).length], tip: (d) => `Scores ${fmt(d.x0)}–${fmt(d.x1)}: ${d.n} contracts, base group ${1 + bg.filter((v) => d.x0 >= v).length}` });
    ["15th", "30th", "60th", "80th"].forEach((p, i) => vline(c, x, bg[i], { color: COLORS.ink, dash: "4 3", width: 1, label: `${p}: ${bg[i]}`, labelY: i % 2 ? -4 : -16, tip: `${p} percentile, rounded: ${bg[i]}` }));
    el("line", { x1: x(cs.mean), x2: x(cs.mean), y1: 0, y2: c.h, stroke: COLORS.flag, "stroke-width": 2 }, c.g);
    el("rect", { x: x(cs.mean - 1.96 * cs.se), y: c.h + 2, width: x(cs.mean + 1.96 * cs.se) - x(cs.mean - 1.96 * cs.se), height: 4, fill: COLORS.flag, "data-tip": `95% interval: ${fmt(cs.mean - 1.96 * cs.se)} to ${fmt(cs.mean + 1.96 * cs.se)}` }, c.g);
    const group = 1 + bg.filter((v) => cs.mean >= v).length;
    const z = (cs.mean - natMean) / cs.se;
    const above = z > 1.96, below = z < -1.96, lowRel = cs.rel < 0.6;
    let verdict;
    if (lowRel) verdict = "No star in this simplified panel: reliability below 0.60.";
    else if (group === 5 && above) verdict = "5 stars: base group 5, significantly above the national mean, reliability not low.";
    else if (group === 1 && below) verdict = "1 star: base group 1, significantly below the national mean, reliability not low.";
    else verdict = `Starts in base group ${group}. Whether it lands on ${group} stars or moves one step depends on further significance and reliability rules in the Technical Notes [11].`;
    $("#s-cahps-result").innerHTML = `<table class="readout"><tbody>
      <tr><td>Base group</td><td>${group}</td></tr>
      <tr><td>National mean</td><td>${fmt(natMean, 2)}</td></tr>
      <tr><td>Significantly above or below?</td><td>${above ? "Above" : below ? "Below" : "Neither"} (z = ${fmt(z, 2)})</td></tr>
      <tr><td>Reliability low (&lt; 0.60)?</td><td>${lowRel ? "Yes" : "No"}</td></tr></tbody></table>
      <p class="small" style="margin-top:.6rem;color:var(--ink)">${verdict}</p>`;
    $("#s-cahps-cap").textContent = "520 simulated contract means (normal, mean 86, SD 2.6). Bars are coloured by base group; the orange line and bar are the contract and its 95% interval. Simplified: the full rules include more conditions for 2 to 4 stars.";
  }

  loadData();
  set({}, false);
  drawCahps();
}
