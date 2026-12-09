import { initTooltip } from "./charts.js";
import { renderHome } from "./views/home.js";
import { renderStars } from "./views/stars.js";
import { renderDiamonds } from "./views/diamonds.js";
import { renderTogether } from "./views/together.js";
import { renderAssumptions } from "./views/assumptions.js";

const TITLES = { "": "Cut Points & Diamonds", stars: "Star cut points today", diamonds: "Diamond Ratings", together: "Stars and Diamonds together", assumptions: "Assumptions" };
let deck = null;
let current = null;

async function route() {
  const name = (location.hash.replace(/^#\/?/, "").split("?")[0]) || "";
  if (name === current) return; // only the query (settings) changed
  current = name;
  const root = document.getElementById("main");
  document.querySelectorAll(".nav-links a").forEach((a) => { if (a.getAttribute("href") === `#/${name}`) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  document.title = `${TITLES[name] || TITLES[""]} · Cut Points & Diamonds`;
  if (name === "stars") {
    if (!deck) deck = await (await fetch("data/deck_sample.json")).json();
    renderStars(root, deck);
  } else if (name === "diamonds") renderDiamonds(root);
  else if (name === "together") renderTogether(root);
  else if (name === "assumptions") renderAssumptions(root);
  else renderHome(root);
  window.scrollTo(0, 0);
  root.focus({ preventScroll: true });
}

initTooltip();
const setNavH = () => document.documentElement.style.setProperty("--nav-h", `${document.querySelector(".nav").offsetHeight}px`);
setNavH();
document.fonts?.ready.then(setNavH);
window.addEventListener("resize", setNavH);
window.addEventListener("hashchange", route);
route();
