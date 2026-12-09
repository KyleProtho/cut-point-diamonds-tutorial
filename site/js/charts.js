// Small SVG chart toolkit in the Minimal Serif style: thin marks, hairline axes,
// text in ink tokens, hover tooltips from data-tip attributes, and a table view.
const NS = "http://www.w3.org/2000/svg";

export const COLORS = {
  ink: "#1a1a18", inkMid: "#4a4845", rule: "#d8d3cc", bg: "#faf8f4",
  plum: ["#f1dcea", "#dcb0cf", "#c27fb0", "#a24f8f", "#771b61"], // 1 to 5 stars, light to dark
  stars: "#8e2e78", diamonds: "#1c7fa6", flag: "#c0801e",
};

export function el(tag, attrs = {}, parent = null, text = null) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) node.setAttribute(k, v);
  if (text !== null) node.textContent = text;
  if (parent) parent.appendChild(node);
  return node;
}

export function scale(d0, d1, r0, r1) {
  const f = (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
  f.invert = (p) => d0 + ((p - r0) / (r1 - r0)) * (d1 - d0);
  f.domain = [d0, d1];
  f.ticks = (n = 6) => {
    const span = d1 - d0, raw = span / n, mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= n) || 10 * mag;
    const out = [];
    for (let v = Math.ceil(d0 / step) * step; v <= d1 + 1e-9; v += step) out.push(Math.round(v * 1e6) / 1e6);
    return out;
  };
  return f;
}

// Create an SVG chart in `host` with a viewBox; returns plot area helpers.
export function makeChart(host, { width = 760, height = 360, margin = { t: 28, r: 16, b: 48, l: 48 }, label = "" } = {}) {
  host.innerHTML = "";
  host.classList.add("chart");
  const svg = el("svg", { viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": label }, host);
  const g = el("g", { transform: `translate(${margin.l},${margin.t})` }, svg);
  return { svg, g, w: width - margin.l - margin.r, h: height - margin.t - margin.b, margin };
}

export function axisX(c, x, { label = "", ticks = 6, format = (v) => v } = {}) {
  const a = el("g", { class: "axis", transform: `translate(0,${c.h})` }, c.g);
  el("line", { x1: 0, x2: c.w, y1: 0, y2: 0 }, a);
  for (const t of x.ticks(ticks)) {
    el("line", { x1: x(t), x2: x(t), y1: 0, y2: 4 }, a);
    el("text", { x: x(t), y: 18, "text-anchor": "middle" }, a, format(t));
  }
  if (label) el("text", { x: c.w / 2, y: 40, "text-anchor": "middle" }, a, label);
}

export function axisY(c, y, { label = "", ticks = 5, format = (v) => v, grid = true } = {}) {
  const a = el("g", { class: "axis" }, c.g);
  for (const t of y.ticks(ticks)) {
    if (grid) el("line", { x1: 0, x2: c.w, y1: y(t), y2: y(t), class: "gridline", stroke: COLORS.rule, "stroke-dasharray": "2 3" }, a);
    el("text", { x: -8, y: y(t) + 4, "text-anchor": "end" }, a, format(t));
  }
  if (label) el("text", { x: -c.margin.l + 4, y: -12, "text-anchor": "start" }, a, label);
}

export function bins(values, lo, hi, width) {
  const out = [];
  for (let x0 = lo; x0 < hi - 1e-9; x0 += width) out.push({ x0, x1: x0 + width, n: 0 });
  for (const v of values) {
    const i = Math.min(out.length - 1, Math.max(0, Math.floor((v - lo) / width)));
    if (v >= lo && v <= hi) out[i].n++;
  }
  return out;
}

// Histogram bars with a 1px surface gap; `fill` may be a function of the bin.
export function histBars(c, x, y, b, { fill = COLORS.stars, opacity = 1, tip = null, stroke = null } = {}) {
  const grp = el("g", {}, c.g);
  for (const d of b) {
    if (!d.n) continue;
    const w = Math.max(0.5, x(d.x1) - x(d.x0) - 1);
    el("rect", {
      x: x(d.x0) + 0.5, y: y(d.n), width: w, height: Math.max(0, y(0) - y(d.n)),
      fill: stroke ? "none" : (typeof fill === "function" ? fill(d) : fill), stroke: stroke || null,
      "fill-opacity": opacity, "data-tip": tip ? tip(d) : null,
    }, grp);
  }
  return grp;
}

export function vline(c, x, v, { color = COLORS.ink, dash = null, label = null, labelY = -8, width = 1.5, tip = null, anchor = "middle" } = {}) {
  const grp = el("g", { class: "cut" }, c.g);
  el("line", { x1: x(v), x2: x(v), y1: 0, y2: c.h, stroke: color, "stroke-width": width, "stroke-dasharray": dash }, grp);
  if (tip) el("rect", { x: x(v) - 6, y: 0, width: 12, height: c.h, fill: "transparent", "data-tip": tip }, grp);
  if (label) el("text", { x: x(v), y: labelY, "text-anchor": anchor, class: "value" }, grp, label);
  return grp;
}

export function legend(host, items) {
  const div = document.createElement("div");
  div.className = "legend";
  for (const it of items) {
    const s = document.createElement("span");
    const sw = document.createElement("i");
    sw.className = "swatch" + (it.line ? " line" : "");
    sw.style.background = it.color;
    if (it.outline) { sw.style.background = "transparent"; sw.style.border = `1.5px solid ${it.color}`; }
    s.append(sw, document.createTextNode(it.label));
    div.appendChild(s);
  }
  host.prepend(div);
  return div;
}

// Accessible table view of a chart's numbers.
export function tableView(host, caption, headers, rows) {
  const d = document.createElement("details");
  d.className = "table-view";
  d.innerHTML = `<summary>Show the numbers as a table</summary>`;
  const t = document.createElement("table");
  t.className = "readout";
  t.innerHTML = `<caption class="sr-only">${caption}</caption><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>` +
    `<tbody>${rows.map((r) => `<tr>${r.map((v) => `<td>${v}</td>`).join("")}</tr>`).join("")}</tbody>`;
  d.appendChild(t);
  host.appendChild(d);
  return d;
}

let tipEl = null;
export function initTooltip() {
  if (tipEl) return;
  tipEl = document.createElement("div");
  tipEl.className = "tip";
  tipEl.setAttribute("role", "tooltip");
  document.body.appendChild(tipEl);
  const show = (e) => {
    const t = e.target.closest && e.target.closest("[data-tip]");
    if (!t) { tipEl.classList.remove("on"); return; }
    tipEl.textContent = t.getAttribute("data-tip");
    const x = Math.min(window.innerWidth - 270, e.clientX + 14);
    tipEl.style.left = `${x}px`;
    tipEl.style.top = `${e.clientY + 14}px`;
    tipEl.classList.add("on");
  };
  document.addEventListener("pointermove", show);
  document.addEventListener("pointerleave", () => tipEl.classList.remove("on"));
}

export const fmt = (v, d = 1) => (v === null || v === undefined || Number.isNaN(v) ? "–" : Number(v).toFixed(d));
