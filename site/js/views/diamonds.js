// View 2: how the proposed ADVaNCE MA Diamond Ratings would work (CMS-4214-P2, sec. VIII).
import * as M from "../methods.js";
import { COLORS, makeChart, scale, axisX, axisY, el, legend, tableView, fmt } from "../charts.js";
import { h, slider, toggle, segmented, guide, readState, writeState, sourcesList, SIM_NOTE } from "../ui.js";
import { SOURCES } from "../sources.js";

const DEFAULTS = { method: "linear", carry: true, pool: "pooled", state: 1, score: 80, extreme: false, orgs: 5, orgA: 3.6 };
const ASSUME = `<span class="tag assumption">Assumption</span>`;
const PROPOSED = `<span class="tag proposed">Proposed</span>`;

// Simulated rated units: 12 model states, parent org x state units with a state effect.
function makeUnits() {
  const rng = M.makeRng(2031);
  const units = [];
  for (let st = 1; st <= 12; st++) {
    const shift = rng.normal(0, 2.5), n = 25 + Math.floor(rng.uniform() * 20);
    for (let i = 0; i < n; i++) units.push({ state: st, score: Math.min(100, 92 + shift - rng.gamma(3, 4)) });
    if (rng.uniform() < 0.5) units.push({ state: st, score: 10 + 25 * rng.uniform() });
  }
  return units;
}

function makeOverall() {
  const rng = M.makeRng(42);
  return Array.from({ length: 60 }, () => [rng.normal(70, 8), rng.normal(80, 5), rng.normal(60, 10), rng.normal(20, 6)]);
}

export function renderDiamonds(root) {
  let s = readState(DEFAULTS);
  root.innerHTML = `
  <section class="hero container reveal">
    <span class="label">View 2 &middot; Proposed, not final</span>
    <h1>How Diamond Ratings would work</h1>
    <p class="lead prose">The proposed ADVaNCE MA model would re-rate the same quality measures for a new unit, the parent organization in one state, on a finer 0.1-step scale, and tie payment to a plan's rank within its state.</p>
    <div class="notice prose">${PROPOSED} CMS-4214-P2, published Nov 25, 2026; comments due Jan 19, 2027; final rule expected spring 2027. A mandatory CMS Innovation Center model in 12 states chosen by stratified random sampling and named in the final rule, performance years 2029&ndash;2038, first Diamond Ratings in Oct 2030, payment effects from 2032 [1] [3] [4] [25].<br>${SIM_NOTE}</div>
  </section>
  <section class="container">
    <div class="block" style="margin-top:0">
      <h2>What gets a Diamond</h2>
      <div class="prose"><p>Star Ratings rate contracts, and one contract often spans several states. Diamond Ratings would rate a <em>parent organization &times; state &times; cohort</em>. All of a parent's contracts in one state and cohort share one rating. There are two cohorts: General Enrollment (HMO, local PPO, PFFS and C-SNP plans) and D-SNPs [1] [17] [21].</p></div>
      <figure><div id="d-unit"></div><figcaption>Illustration: Parent A's two contracts become three rated units. Names are made up.</figcaption></figure>
    </div>
    <div class="block">
      <h2>From 4 cut points to 40 thresholds</h2>
      <div class="prose"><p>For non-CAHPS measures, CMS would use &ldquo;modified clustering&rdquo; and &ldquo;expand the resulting cut points&hellip;in one-tenth (0.1) Diamond increments across the 1.0-to-5.0 Diamond scale&rdquo; [1] [21]. That is up to 40 thresholds per measure instead of 4. CAHPS measures would keep the Stars percentile and significance rules in whole Diamonds. ${ASSUME} The rule does not say how the 0.1 steps are placed, whether Tukey deletion and mean resampling carry over, or whether clustering pools all 12 states. The switches let you try each reading.</p></div>
      <div class="split">
        <figure><div id="d-steps"></div><figcaption id="d-steps-cap"></figcaption></figure>
        <div class="controls" id="d-steps-controls"></div>
      </div>
      <div class="stats" id="d-steps-stats"></div>
    </div>
    <div class="block">
      <h2>The overall Diamond is a rescaled score, not a star average</h2>
      <div class="prose"><p>The overall rating would be built in three steps: rescale each measure to 0&ndash;100 using the lowest and highest unit in the cohort across all model states (flipping lower-is-better measures), take a weighted average, then map the 1st percentile to 1.0 and the 99th to 5.0 and round to 0.1 [1] [17] [21] [22]. The text reviewed has no outlier trimming in the rescale, so one extreme unit can squeeze everyone else. Try it.</p></div>
      <div class="split">
        <figure><div id="d-overall"></div><figcaption>60 simulated units in one cohort, 4 measures with illustrative weights 1, 1, 3, 1; the fourth is lower-is-better. Hollow dots show positions before the extreme unit was added.</figcaption></figure>
        <div class="controls" id="d-overall-controls"></div>
      </div>
    </div>
    <div class="block">
      <h2>Payment would follow rank in the state</h2>
      <div class="prose"><p>Today, a plan with 4 or more stars gets the 5% quality bonus and one below 4 gets none. Under the proposal, each parent org's add-on would be <strong>5 &times; (x &minus; min) / (max &minus; min)</strong>, where x is its overall Diamond and min and max are the lowest and highest parent orgs in the same state and cohort. The rebate share (50% to 70%) would scale the same way. This applies with 3 or more parent orgs; the rule's treatment of states with 1&ndash;2 orgs is not modeled here [1] [2] [16] [18].</p></div>
      <div class="split">
        <figure><div id="d-pay"></div><figcaption id="d-pay-cap"></figcaption></figure>
        <div class="controls" id="d-pay-controls"></div>
      </div>
    </div>
    <div class="block">
      <h2>Sources for this view</h2>
      ${sourcesList([1, 2, 3, 4, 15, 16, 17, 18, 21, 22, 25], SOURCES)}
    </div>
  </section>`;
  const $ = (id) => root.querySelector(id);

  drawUnits($("#d-unit"));

  // ---- measure-level steps
  const units = makeUnits();
  const sc = $("#d-steps-controls");
  const cMethod = segmented({ label: "Placing the 0.1 steps", options: [{ label: "Linear", value: "linear" }, { label: "Equal width", value: "equal-width" }, { label: "Equal count", value: "quantile" }], value: s.method,
    help: "Linear: evenly between clustered cut points (deck default). Equal width: 40 even steps across the score range, ignoring clusters. Equal count: within each whole Diamond, steps split the units evenly.", onChange: (v) => set({ method: v }) });
  const cCarry = toggle({ label: "Tukey and resampling carry over", help: "Assumed on. Off clusters the raw scores once.", value: s.carry, onChange: (v) => set({ carry: v }) });
  const cPool = segmented({ label: "Clustering population", options: [{ label: "All 12 states", value: "pooled" }, { label: "One state", value: "state" }], value: s.pool, onChange: (v) => set({ pool: v }) });
  const cState = slider({ label: "State", min: 1, max: 12, step: 1, value: s.state, format: (v) => `State ${v}`, help: "Used when clustering one state at a time.", onChange: (v) => set({ state: v, pool: "state" }) });
  const cScore = slider({ label: "Your unit's score", min: 40, max: 100, step: 0.5, value: s.score, onChange: (v) => set({ score: v }) });
  sc.append(h(`<span>${ASSUME}</span>`), cMethod, cCarry, cPool, cState, cScore);

  // ---- overall
  const overall = makeOverall();
  const oc = $("#d-overall-controls");
  const cExt = toggle({ label: "Add one extreme unit", help: "A unit scoring 20 on measure 1, far below the rest (cohort mean 70).", value: s.extreme, onChange: (v) => set({ extreme: v }) });
  oc.append(cExt, h(`<div id="d-overall-read"></div>`));

  // ---- payment
  const pc = $("#d-pay-controls");
  const cOrgs = slider({ label: "Parent orgs in the state", min: 2, max: 6, step: 1, value: s.orgs, onChange: (v) => set({ orgs: v }) });
  const cA = slider({ label: "Org A's overall Diamond", min: 1, max: 5, step: 0.1, value: s.orgA, format: (v) => v.toFixed(1), onChange: (v) => set({ orgA: v }) });
  pc.append(cOrgs, cA, h(`<div id="d-pay-read"></div>`));

  const steps = [
    { text: "Step 1. Whole stars versus 0.1 Diamonds for one measure. The plum steps are Star-style whole ratings from the four clustered cut points; the blue steps add nine thresholds inside each band.", state: { method: "linear", carry: true, pool: "pooled", score: 80 } },
    { text: "Step 2. The rule doesn't say how the 0.1 steps are placed. Switch to equal-width steps: the whole-Diamond points no longer line up with the clustered cut points, and the same score can land several tenths higher or lower.", state: { method: "equal-width" } },
    { text: "Step 3. Clustering one state at a time uses about 30 units instead of about 400, so the thresholds jump around from state to state. Pooling across the 12 states is steadier.", state: { method: "linear", pool: "state", state: 3 } },
    { text: "Step 4. The overall Diamond rescales each measure on the cohort's min and max. Add one extreme unit and every other unit's measure-1 score is squeezed upward, shifting composites and some ratings.", state: { pool: "pooled", extreme: true }, target: "#d-overall" },
    { text: "Step 5. Payment follows rank in the state. Org A at 3.6 gets a partial add-on that a 3.5-star plan wouldn't get today, but the lowest org in a state gets 0 however good it is.", state: { extreme: false, orgs: 5, orgA: 3.6 }, target: "#d-pay" },
  ];
  sc.closest(".block").before(guide(steps, (st) => set(st)));

  function set(patch) {
    s = { ...s, ...patch };
    cMethod.set(s.method); cCarry.set(s.carry); cPool.set(s.pool); cState.set(s.state); cScore.set(s.score);
    cExt.set(s.extreme); cOrgs.set(s.orgs); cA.set(s.orgA);
    writeState("diamonds", s, DEFAULTS);
    drawSteps(); drawOverall(); drawPay();
  }

  function drawSteps() {
    const pop = (s.pool === "pooled" ? units : units.filter((u) => u.state === s.state)).map((u) => u.score);
    const r = M.starPipeline(pop, { tukey: s.carry, resample: s.carry, rng: M.makeRng(7) });
    const thr = M.diamondThresholds(r.used, r.cuts, s.method);
    const host = $("#d-steps");
    const c = makeChart(host, { height: 380, margin: { t: 24, r: 16, b: 48, l: 44 }, label: "Measure-level rating by score: whole stars and 0.1 Diamonds" });
    const lo = 40;
    const x = scale(lo, 100, 0, c.w), y = scale(0.8, 5.2, c.h, 0);
    axisY(c, y, { label: "Measure-level rating", ticks: 5 });
    axisX(c, x, { label: "Measure score (rated unit)" });
    // rug of units
    for (const v of r.used) if (v >= lo) el("line", { x1: x(v), x2: x(v), y1: c.h - 6, y2: c.h, stroke: COLORS.inkMid, "stroke-opacity": 0.35 }, c.g);
    const stepPath = (cuts, base, inc) => {
      let d = `M${x(lo)},${y(base + inc * cuts.filter((t) => lo >= t).length)}`;
      let level = base + inc * cuts.filter((t) => lo >= t).length;
      for (const t of cuts) { if (t <= lo) continue; d += `H${x(t)}V${y(level + inc)}`; level += inc; }
      return d + `H${x(100)}`;
    };
    el("path", { d: stepPath(r.cuts, 1, 1), fill: "none", stroke: COLORS.stars, "stroke-width": 3 }, c.g);
    el("path", { d: stepPath(thr, 1, 0.1), fill: "none", stroke: COLORS.diamonds, "stroke-width": 1.5 }, c.g);
    thr.forEach((t, i) => { if (t >= lo) el("circle", { cx: x(t), cy: y(M.LEVELS[i]), r: 6, fill: "transparent", "data-tip": `${M.LEVELS[i].toFixed(1)} Diamonds from a score of ${fmt(t, 2)}` }, c.g); });
    r.cuts.forEach((t, i) => el("circle", { cx: x(t), cy: y(i + 2), r: 7, fill: "transparent", "data-tip": `${i + 2} stars from a score of ${fmt(t, 2)}` }, c.g));
    const star = M.starFor(s.score, r.cuts), dia = M.diamondFor(s.score, thr);
    el("line", { x1: x(s.score), x2: x(s.score), y1: 0, y2: c.h, stroke: COLORS.flag, "stroke-width": 2, "stroke-dasharray": "2 3" }, c.g);
    el("text", { x: x(s.score) + 6, y: 12, class: "value" }, c.g, "Your unit");
    host.querySelector(".legend")?.remove();
    legend(host, [{ color: COLORS.stars, label: "Whole stars (4 cut points)", line: true }, { color: COLORS.diamonds, label: "0.1 Diamonds (40 thresholds)", line: true }, { color: COLORS.flag, label: "Your unit", line: true }]);
    tableView(host, "Diamond thresholds", ["Diamond level", "Score needed"], thr.map((t, i) => [M.LEVELS[i].toFixed(1), fmt(t, 2)]));
    $("#d-steps-cap").textContent = `${pop.length} simulated units ${s.pool === "pooled" ? "pooled across 12 states" : `in state ${s.state} only`}. Ticks along the bottom are the units' scores. Hover the steps for the score each level needs.`;
    $("#d-steps-stats").innerHTML = `
      <div class="stat"><span class="label">As a Star</span><span class="num">${star}&#9733;</span><span class="small">score ${fmt(s.score)}</span></div>
      <div class="stat"><span class="label">As a Diamond</span><span class="num">${dia.toFixed(1)}</span><span class="small">${s.method === "linear" ? "linear steps" : s.method === "equal-width" ? "equal-width steps" : "equal-count steps"}</span></div>
      <div class="stat"><span class="label">Units clustered</span><span class="num">${r.used.length}</span><span class="small">${s.carry ? "after Tukey deletion" : "no deletion"}</span></div>`;
  }

  function drawOverall() {
    const base = M.overallDiamond(overall, [1, 1, 3, 1], [false, false, false, true]);
    const rows = s.extreme ? overall.concat([[20, 80, 60, 20]]) : overall;
    const cur = M.overallDiamond(rows, [1, 1, 3, 1], [false, false, false, true]);
    const host = $("#d-overall");
    const c = makeChart(host, { height: 340, margin: { t: 24, r: 16, b: 48, l: 44 }, label: "Composite score to overall Diamond" });
    const x = scale(0, 100, 0, c.w), y = scale(0.8, 5.2, c.h, 0);
    axisY(c, y, { label: "Overall Diamond", ticks: 5 });
    axisX(c, x, { label: "Weighted composite of rescaled measures (0–100)" });
    const map = (v) => Math.min(5, Math.max(1, 1 + (4 * (v - cur.p1)) / (cur.p99 - cur.p1)));
    el("path", { d: Array.from({ length: 201 }, (_, i) => `${i ? "L" : "M"}${x(i / 2)},${y(map(i / 2))}`).join(""), fill: "none", stroke: COLORS.ink, "stroke-width": 1.5 }, c.g);
    [[cur.p1, "1st pctl = 1.0"], [cur.p99, "99th pctl = 5.0"]].forEach(([v, lab], i) => {
      el("line", { x1: x(v), x2: x(v), y1: 0, y2: c.h, stroke: COLORS.inkMid, "stroke-dasharray": "4 3" }, c.g);
      el("text", { x: x(v) + (i ? -6 : 6), y: i ? c.h - 8 : 12, "text-anchor": i ? "end" : "start" }, c.g, lab);
    });
    if (s.extreme) base.composite.forEach((v, i) => el("circle", { cx: x(v), cy: y(base.ratings[i]), r: 4, fill: "none", stroke: COLORS.inkMid, "stroke-opacity": 0.6 }, c.g));
    cur.composite.forEach((v, i) => el("circle", { cx: x(v), cy: y(cur.ratings[i]), r: 4.5, fill: i === 60 ? COLORS.flag : COLORS.diamonds, stroke: COLORS.bg, "stroke-width": 1, "data-tip": `${i === 60 ? "Extreme unit" : `Unit ${i + 1}`}: composite ${fmt(v)}, ${cur.ratings[i].toFixed(1)} Diamonds${s.extreme && i < 60 ? ` (was ${base.ratings[i].toFixed(1)})` : ""}` }, c.g));
    host.querySelector(".legend")?.remove();
    legend(host, [{ color: COLORS.diamonds, label: "Rated unit" }, ...(s.extreme ? [{ color: COLORS.flag, label: "Extreme unit" }, { color: COLORS.inkMid, label: "Before it was added", outline: true }] : [])]);
    tableView(host, "Overall Diamond by unit", ["Unit", "Composite", "Diamond"], cur.composite.map((v, i) => [i === 60 ? "Extreme" : i + 1, fmt(v), cur.ratings[i].toFixed(1)]));
    const changed = s.extreme ? base.ratings.filter((r, i) => r !== cur.ratings[i]).length : 0;
    const shift = s.extreme ? M.mean(base.ratings.map((r, i) => cur.ratings[i] - r)) : 0;
    $("#d-overall-read").innerHTML = s.extreme
      ? `<table class="readout"><tbody><tr><td>Units whose rating changed</td><td>${changed} of 60</td></tr><tr><td>Average change</td><td>${shift >= 0 ? "+" : ""}${fmt(shift, 2)}</td></tr><tr><td>Composite range, other units</td><td>${fmt(Math.min(...cur.composite.slice(0, 60)))}&ndash;${fmt(Math.max(...cur.composite.slice(0, 60)))}</td></tr></tbody></table>`
      : `<p class="small">Composite range: ${fmt(Math.min(...cur.composite))}&ndash;${fmt(Math.max(...cur.composite))}. Turn on the extreme unit to compare.</p>`;
  }

  function drawPay() {
    const others = [3.2, 4.1, 3.8, 2.9, 4.6].slice(0, s.orgs - 1);
    const names = ["A", "B", "C", "D", "E", "F"].slice(0, s.orgs);
    const ratings = [s.orgA, ...others];
    const add = M.paymentAddon(ratings);
    const host = $("#d-pay");
    if (!add) {
      host.innerHTML = `<p class="notice">With ${s.orgs} parent orgs in the state and cohort, the formula does not apply. The proposed rule uses cohort-wide rules for 1&ndash;2 orgs, and the excerpts reviewed conflict, so this app does not model that case [1].</p>`;
      $("#d-pay-read").innerHTML = "";
      $("#d-pay-cap").textContent = "";
      return;
    }
    const lo = Math.min(...ratings), hi = Math.max(...ratings);
    const today = ratings.map((r) => (Math.floor(r * 2) / 2 >= 4 ? 5 : 0));
    const c = makeChart(host, { height: 300, margin: { t: 20, r: 16, b: 48, l: 44 }, label: "Quality add-on by parent org" });
    const band = c.w / names.length;
    const y = scale(0, 5.5, c.h, 0);
    axisY(c, y, { label: "Add-on (% of benchmark)", ticks: 5 });
    names.forEach((n, i) => {
      const x0 = band * i + band * 0.18, bw = band * 0.3;
      el("rect", { x: x0, y: y(today[i]), width: bw - 1, height: c.h - y(today[i]), fill: COLORS.stars, "data-tip": `Org ${n}: today ${today[i]}% (as ${Math.floor(ratings[i] * 2) / 2} stars)` }, c.g);
      el("rect", { x: x0 + bw + 1, y: y(add[i]), width: bw - 1, height: c.h - y(add[i]), fill: COLORS.diamonds, "data-tip": `Org ${n}: Diamond ${ratings[i].toFixed(1)} → ${fmt(add[i], 2)}% add-on` }, c.g);
      el("text", { x: band * i + band / 2, y: c.h + 18, "text-anchor": "middle", class: i === 0 ? "value" : null }, c.g, `Org ${n}`);
      el("text", { x: band * i + band / 2, y: c.h + 34, "text-anchor": "middle" }, c.g, ratings[i].toFixed(1));
    });
    host.querySelector(".legend")?.remove();
    legend(host, [{ color: COLORS.stars, label: "Today: 5% at 4+ stars" }, { color: COLORS.diamonds, label: "Proposed: in-state rank" }]);
    tableView(host, "Add-on by org", ["Org", "Rating", "Today", "Proposed add-on", "Proposed rebate share"], names.map((n, i) => [n, ratings[i].toFixed(1), `${today[i]}%`, `${fmt(add[i], 2)}%`, `${fmt(50 + (20 * (ratings[i] - lo)) / (hi - lo || 1), 1)}%`]));
    $("#d-pay-cap").textContent = "Numbers under each org are its overall rating. For the \"today\" bars, the same number is read as a Star Rating rounded down to the half star; this is an illustration, since Stars and Diamonds are computed differently.";
    $("#d-pay-read").innerHTML = `<table class="readout"><tbody>
      <tr><td>Org A add-on</td><td>${fmt(add[0], 2)}%</td></tr>
      <tr><td>Org A rebate share</td><td>${fmt(50 + (20 * (ratings[0] - lo)) / (hi - lo || 1), 1)}%</td></tr>
      <tr><td>State min / max</td><td>${lo.toFixed(1)} / ${hi.toFixed(1)}</td></tr></tbody></table>`;
  }

  set({});
}

function drawUnits(host) {
  const c = makeChart(host, { height: 250, margin: { t: 10, r: 10, b: 10, l: 10 }, label: "Contracts roll up to parent org by state by cohort" });
  const box = (x, y, w, t1, t2, color) => {
    el("rect", { x, y, width: w, height: 46, fill: COLORS.bg, stroke: color, "stroke-width": 1 }, c.g);
    el("text", { x: x + 12, y: y + 20, class: "value" }, c.g, t1);
    el("text", { x: x + 12, y: y + 37 }, c.g, t2);
  };
  const L = 20, R = c.w - 330;
  el("text", { x: L, y: 14, class: "title" }, c.g, "Star Ratings: contracts");
  el("text", { x: R, y: 14, class: "title" }, c.g, "Diamond Ratings: rated units");
  box(L, 40, 260, "Contract H0001 (HMO)", "Parent A · States X and Y", COLORS.stars);
  box(L, 140, 260, "Contract H0002 (D-SNP)", "Parent A · State X", COLORS.stars);
  box(R, 24, 320, "Parent A · State X · General", "from H0001's State X enrollment", COLORS.diamonds);
  box(R, 98, 320, "Parent A · State Y · General", "from H0001's State Y enrollment", COLORS.diamonds);
  box(R, 172, 320, "Parent A · State X · D-SNP", "from H0002", COLORS.diamonds);
  const link = (y1, y2) => el("path", { d: `M${L + 260},${y1} C${(L + 260 + R) / 2},${y1} ${(L + 260 + R) / 2},${y2} ${R},${y2}`, fill: "none", stroke: COLORS.inkMid, "stroke-width": 1 }, c.g);
  link(63, 47); link(63, 121); link(163, 195);
}
