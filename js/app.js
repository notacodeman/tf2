// Filters, sorting and the shareable address. The timeline, cards and detail panel are in their own files.
import { MAPS } from "./map-data.js";
import { MODES } from "./modes.js";
import { mapCard } from "./cards.js";
import { createDetails } from "./details.js";
import { createTimeline } from "./timeline.js";

const $ = (id) => document.getElementById(id);
const grid = $("grid");
const modeOrder = Object.keys(MODES);

// Everything here is also in the address, so a filtered view can be shared.
const DEFAULTS = { mode: "", q: "", origin: "", season: "", sort: "newest", date: "", map: "" };
const state = { ...DEFAULTS };

const details = createDetails(grid, {
  onChange: (file) => { state.map = file; saveToAddress(); },
  onPickMap: showMap,
  onPickDate: (date) => { Object.assign(state, DEFAULTS, { date }); showEverything(); scrollToTop(); },
});
const timeline = createTimeline({
  onPick: (date) => { state.date = date; state.map = ""; render(); },
  // Browsers limit how often the address can change, so it's only saved once the marker is dropped.
  onDrag: (date) => { state.date = date; state.map = ""; render({ save: false }); },
});

// Cards are made once and reused, so pictures don't reload while the timeline is dragged.
const cards = new Map(MAPS.map((map) => [map, mapCard(map, () => details.toggle(map))]));

const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const searchText = new Map(MAPS.map((m) => [m, plain([m.name, m.file, MODES[m.mode].name, ...m.authors].join(" "))]));

// A picked date shows everything released up to then. Mode is left out when counting how many maps each mode button would show.
function matches(map, { ignoreMode = false } = {}) {
  if (!ignoreMode && state.mode && map.mode !== state.mode) return false;
  if (state.date && map.date > state.date) return false;
  if (state.origin && map.community !== (state.origin === "community")) return false;
  if (state.season && (map.season || "none") !== state.season) return false;
  return plain(state.q).split(/\s+/).every((word) => searchText.get(map).includes(word));
}

const byName = (a, b) => a.name.localeCompare(b.name) || a.file.localeCompare(b.file);
const SORTS = {
  mode: (a, b) => modeOrder.indexOf(a.mode) - modeOrder.indexOf(b.mode) || byName(a, b),
  newest: (a, b) => b.date.localeCompare(a.date) || byName(a, b),
  oldest: (a, b) => a.date.localeCompare(b.date) || byName(a, b),
  name: byName,
};

function render({ save = true } = {}) {
  const shown = MAPS.filter((m) => matches(m)).sort(SORTS[state.sort]);
  details.close({ silent: true });
  for (const map of shown) cards.get(map).classList.toggle("new", map.date === state.date);
  grid.replaceChildren(...shown.map((map) => cards.get(map)));
  $("empty").hidden = shown.length > 0;
  $("count").textContent = shown.length === MAPS.length ? `${MAPS.length} maps` : `${shown.length} of ${MAPS.length} maps`;
  renderModes();
  timeline.show(state.date);
  if (state.map) {
    const open = shown.find((m) => m.file === state.map);
    if (open) details.open(open);
    else state.map = "";
  }
  if (save) saveToAddress();
}

function renderModes() {
  const counts = {};
  const pool = MAPS.filter((m) => matches(m, { ignoreMode: true }));
  for (const map of pool) counts[map.mode] = (counts[map.mode] || 0) + 1;
  for (const button of $("modes").children) {
    const mode = button.dataset.mode;
    const count = mode ? counts[mode] || 0 : pool.length;
    button.querySelector(".n").textContent = count;
    button.setAttribute("aria-pressed", mode === state.mode);
    button.classList.toggle("none", !count);
  }
}

function buildModes() {
  const button = (mode, label, color, title) => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "mode";
    el.dataset.mode = mode;
    el.title = title;
    if (color) el.style.setProperty("--mode", color);
    el.innerHTML = `${label} <span class="n"></span>`;
    el.addEventListener("click", () => { state.mode = state.mode === mode ? "" : mode; state.map = ""; render(); });
    return el;
  };
  $("modes").append(button("", "All", "", "Every game mode"),
    ...modeOrder.map((key) => button(key, MODES[key].short, MODES[key].color, MODES[key].name)));
}

// Opens a map from a link in another map's panel, clearing the filters if they'd hide it.
function showMap(file) {
  const map = MAPS.find((m) => m.file === file);
  if (!matches(map)) Object.assign(state, DEFAULTS, { sort: state.sort });
  state.map = file;
  showEverything();
  details.scrollIntoView();
}

function showEverything() {
  fillFields();
  render();
}

function scrollToTop() {
  scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

function fillFields() {
  $("search").value = state.q;
  for (const id of ["origin", "season", "sort"]) $(id).value = state[id];
}

function saveToAddress() {
  const params = new URLSearchParams();
  for (const key in DEFAULTS) if (state[key] !== DEFAULTS[key]) params.set(key, state[key]);
  history.replaceState(null, "", params.size ? `?${params}` : location.pathname);
}

// Anything unknown in the address is ignored.
function readAddress() {
  const params = new URLSearchParams(location.search);
  const known = {
    mode: modeOrder, origin: ["valve", "community"], season: ["none", "halloween", "smissmas"], sort: Object.keys(SORTS),
    date: MAPS.map((m) => m.date), map: MAPS.map((m) => m.file),
  };
  for (const [key, values] of Object.entries(known)) if (values.includes(params.get(key))) state[key] = params.get(key);
  state.q = params.get("q") || "";
}

$("search").addEventListener("input", (e) => { state.q = e.target.value; state.map = ""; render(); });
for (const id of ["origin", "season", "sort"]) {
  $(id).addEventListener("change", (e) => { state[id] = e.target.value; state.map = ""; render(); });
}
$("clearFilters").addEventListener("click", () => { Object.assign(state, DEFAULTS, { sort: state.sort }); showEverything(); });

// The collapsed top is remembered in this browser. Storage can be blocked, and then it just starts open.
function setCollapsed(collapsed) {
  document.body.classList.toggle("collapsed", collapsed);
  $("collapse").setAttribute("aria-expanded", !collapsed);
  $("collapse").querySelector(".word").textContent = collapsed ? "Expand" : "Collapse";
}
$("collapse").addEventListener("click", () => {
  const collapsed = !document.body.classList.contains("collapsed");
  setCollapsed(collapsed);
  try { localStorage.setItem("collapsed", collapsed ? "1" : ""); } catch {}
});
try { setCollapsed(Boolean(localStorage.getItem("collapsed"))); } catch {}

// The filters stay on screen while scrolling, and their height varies, so an opened map's row stops just below them.
function measureFilters() {
  document.documentElement.style.setProperty("--filters-height", `${$("controls").offsetHeight}px`);
}
new ResizeObserver(measureFilters).observe($("controls"));

buildModes();
readAddress();
showEverything();
measureFilters();
if (state.map) details.scrollIntoView();
