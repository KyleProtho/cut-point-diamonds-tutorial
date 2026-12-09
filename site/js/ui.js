// Controls, URL state, and the guided walk-through, shared by the three views.

export function h(html) {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

// ---- URL state: #/view?key=value&... so a coworker can share exactly what they see.
export function readState(defaults) {
  const q = new URLSearchParams((location.hash.split("?")[1]) || "");
  const out = { ...defaults };
  for (const [k, v] of Object.entries(defaults)) {
    if (!q.has(k)) continue;
    const raw = q.get(k);
    if (typeof v === "number") { const n = Number(raw); if (Number.isFinite(n)) out[k] = n; }
    else if (typeof v === "boolean") out[k] = raw === "1";
    else out[k] = raw;
  }
  return out;
}

export function writeState(route, state, defaults) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(state)) {
    if (v === defaults[k]) continue;
    q.set(k, typeof v === "boolean" ? (v ? "1" : "0") : String(v));
  }
  const s = q.toString();
  history.replaceState(null, "", `#/${route}${s ? "?" + s : ""}`);
}

// ---- Controls. Each returns its element and calls onChange(value).
let uid = 0;
export function slider({ label, min, max, step, value, format = (v) => v, help = "", onChange }) {
  const id = `c${++uid}`;
  const node = h(`<div class="control">
    <div class="row"><label class="label" for="${id}">${label}</label><output for="${id}"></output></div>
    <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}">
    ${help ? `<div class="help">${help}</div>` : ""}</div>`);
  const input = node.querySelector("input"), out = node.querySelector("output");
  const sync = () => { out.textContent = format(Number(input.value)); };
  sync();
  input.addEventListener("input", () => { sync(); onChange(Number(input.value)); });
  node.set = (v) => { input.value = v; sync(); };
  return node;
}

export function toggle({ label, help = "", value, onChange }) {
  const node = h(`<label class="check"><input type="checkbox" ${value ? "checked" : ""}><span>${label}${help ? `<small>${help}</small>` : ""}</span></label>`);
  const input = node.querySelector("input");
  input.addEventListener("change", () => onChange(input.checked));
  node.set = (v) => { input.checked = v; };
  return node;
}

export function segmented({ label, options, value, help = "", onChange }) {
  const node = h(`<div class="control"><span class="label">${label}</span><div class="segmented" role="group" aria-label="${label}"></div>${help ? `<div class="help">${help}</div>` : ""}</div>`);
  const group = node.querySelector(".segmented");
  const buttons = options.map((o) => {
    const b = h(`<button type="button" aria-pressed="${o.value === value}">${o.label}</button>`);
    b.addEventListener("click", () => { node.set(o.value); onChange(o.value); });
    group.appendChild(b);
    return [o.value, b];
  });
  node.set = (v) => buttons.forEach(([val, b]) => b.setAttribute("aria-pressed", String(val === v)));
  return node;
}

export function numberRow({ label, values, step = 0.5, onChange }) {
  const node = h(`<div class="control"><span class="label">${label}</span><div style="display:grid;grid-template-columns:repeat(${values.length},1fr);gap:.4rem"></div></div>`);
  const grid = node.querySelector("div");
  const inputs = values.map((v, i) => {
    const inp = h(`<input type="number" step="${step}" value="${v}" aria-label="${label} ${i + 2} stars">`);
    inp.addEventListener("change", () => onChange(inputs.map((x) => Number(x.value))));
    grid.appendChild(inp);
    return inp;
  });
  node.set = (vals) => vals.forEach((v, i) => { inputs[i].value = v; });
  return node;
}

export function button(label, onClick, { ghost = false, arrow = false } = {}) {
  const b = h(`<button type="button" class="btn${ghost ? " ghost" : ""}">${label}${arrow ? ARROW : ""}</button>`);
  b.addEventListener("click", onClick);
  return b;
}

export const ARROW = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>`;

// ---- Guided walk-through: steps of { text, state } applied in order.
export function guide(steps, apply) {
  let i = -1;
  const node = h(`<div class="guide"><span class="label">Walk me through it</span>
    <p class="step" aria-live="polite">Five short steps. Each one sets the controls for you and explains what changed.</p>
    <div class="nav-row"></div></div>`);
  const text = node.querySelector(".step"), row = node.querySelector(".nav-row");
  const count = h(`<span class="count"></span>`);
  const go = (j) => {
    i = Math.max(0, Math.min(steps.length - 1, j));
    text.textContent = steps[i].text;
    count.textContent = `${i + 1} of ${steps.length}`;
    apply(steps[i].state);
  };
  row.append(button("Back", () => go(i - 1), { ghost: true }), button("Next", () => go(i + 1), { arrow: true }), count);
  return node;
}

export function sourcesList(ids, all) {
  return `<ol class="sources">${ids.map((n) => `<li value="${n}">${all[n]}</li>`).join("")}</ol>`;
}

export const SIM_NOTE = `<span class="tag">Simulated</span>Seeded, simulated scores to show the mechanics. Not CMS data and not any plan's results.`;
