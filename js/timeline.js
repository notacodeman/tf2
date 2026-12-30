// The draggable release timeline. Updates are evenly spaced rather than to scale, so every date has room for its label.
import { MAPS, UPDATES } from "./map-data.js";
import { longDate, shortDate } from "./dates.js";

// px between updates, wider for fingers. The track scrolls sideways when they don't all fit.
const MIN_SPACING = matchMedia("(pointer: coarse)").matches ? 28 : 20;
const EDGE = 18;           // px of space at each end
const DOT_SIZES = [9, 21]; // px, for one map up to the biggest update

const $ = (id) => document.getElementById(id);

export function createTimeline({ onPick, onDrag }) {
  const track = $("track");
  const scroller = $("trackScroll");
  const handle = $("handle");
  const updates = UPDATES.map((u) => ({ ...u, count: MAPS.filter((m) => m.date === u.date).length, total: MAPS.filter((m) => m.date <= u.date).length }));
  const most = Math.max(...updates.map((u) => u.count));
  let spacing = MIN_SPACING;
  let picked = -1;
  let dragging = false;

  const kind = (name) => (/Halloween|Hallowe'en|Scream/.test(name) ? "halloween" : /Smissmas|Christmas/.test(name) ? "smissmas" : "");
  const position = (i) => EDGE + (i + 0.5) * spacing;
  const maps = (n) => `${n} ${n === 1 ? "map" : "maps"}`;

  const dots = updates.map((update, i) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.tabIndex = -1; // the slider handle covers the keyboard
    dot.className = `stop ${kind(update.name)}`;
    dot.title = `${update.name || "Patch"}, ${longDate(update.date)}: ${maps(update.count)}`;
    const size = DOT_SIZES[0] + (DOT_SIZES[1] - DOT_SIZES[0]) * Math.sqrt((update.count - 1) / (most - 1));
    dot.innerHTML = `<i style="width:${size}px;height:${size}px"></i><span>${shortDate(update.date)}</span>`;
    dot.addEventListener("click", () => pick(i));
    return dot;
  });

  const years = [...new Set(updates.map((u) => u.date.slice(0, 4)))].map((year) => {
    const label = document.createElement("div");
    label.className = "year";
    label.textContent = year;
    const inYear = updates.map((u, i) => (u.date.startsWith(year) ? i : -1)).filter((i) => i >= 0);
    return { label, first: inYear[0], count: inYear.length };
  });
  track.append(...years.map((y) => y.label), ...dots);
  handle.setAttribute("aria-valuemax", updates.length);

  function layout() {
    spacing = Math.max(MIN_SPACING, (scroller.clientWidth - EDGE * 2) / updates.length);
    track.style.width = `${spacing * updates.length + EDGE * 2}px`;
    dots.forEach((dot, i) => { dot.style.left = `${position(i)}px`; dot.style.width = `${spacing}px`; });
    for (const { label, first, count } of years) {
      label.style.left = `${EDGE + first * spacing}px`;
      label.style.width = `${count * spacing}px`;
      label.textContent = count * spacing < 34 ? `’${label.dataset.year.slice(2)}` : label.dataset.year;
    }
    mark(picked);
  }
  for (const y of years) y.label.dataset.year = y.label.textContent;

  // Moves the marker and describes the update. With nothing picked it waits at the end.
  function mark(i) {
    const at = i < 0 ? updates.length - 1 : i;
    handle.style.left = `${position(at)}px`;
    handle.classList.toggle("idle", i < 0);
    handle.setAttribute("aria-valuenow", at + 1);
    dots.forEach((dot, n) => dot.classList.toggle("picked", n === i));
    if (i < 0) {
      handle.setAttribute("aria-valuetext", "All dates");
      $("readout").innerHTML = `<b>Every map, ${updates[0].date.slice(0, 4)} to ${updates.at(-1).date.slice(0, 4)}</b>`;
    } else {
      const { name, date, count, total } = updates[i];
      handle.setAttribute("aria-valuetext", `${longDate(date)}, ${name}`);
      $("readout").innerHTML = `<b>${name || "Patch"}</b> <span>${longDate(date)}: ${count} new, ${total} total</span>`;
    }
  }

  function keepInView(i) {
    const x = position(i);
    const margin = Math.min(80, scroller.clientWidth / 4);
    if (x < scroller.scrollLeft + margin) scroller.scrollLeft = x - margin;
    else if (x > scroller.scrollLeft + scroller.clientWidth - margin) scroller.scrollLeft = x - scroller.clientWidth + margin;
  }

  function pick(i) {
    onPick(updates[i].date);
  }

  const clamp = (i) => Math.max(0, Math.min(updates.length - 1, i));
  const nearest = (clientX) => clamp(Math.floor((clientX - track.getBoundingClientRect().left - EDGE) / spacing));

  handle.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    handle.focus({ preventScroll: true });
    handle.setPointerCapture(e.pointerId);
    dragging = true;
  });
  let hovered = -1;
  handle.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const i = nearest(e.clientX);
    if (i !== hovered) onDrag(updates[hovered = i].date);
    keepInView(i);
  });
  const drop = (e) => {
    if (!dragging) return;
    dragging = false;
    if (e.type === "pointerup") pick(nearest(e.clientX));
    else if (hovered >= 0) pick(hovered);
    hovered = -1;
  };
  handle.addEventListener("pointerup", drop);
  handle.addEventListener("pointercancel", drop);

  handle.addEventListener("keydown", (e) => {
    const from = picked < 0 ? updates.length : picked;
    const to = { ArrowLeft: from - 1, ArrowDown: from - 1, ArrowRight: from + 1, ArrowUp: from + 1, Home: 0, End: updates.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(clamp(to));
  });
  $("showAll").addEventListener("click", () => onPick(""));

  let lastWidth = 0;
  new ResizeObserver(() => {
    if (scroller.clientWidth === lastWidth) return;
    const first = !lastWidth;
    lastWidth = scroller.clientWidth;
    layout();
    if (first) keepInView(picked < 0 ? updates.length - 1 : picked);
  }).observe(scroller);
  layout();

  return {
    show(date) {
      picked = updates.findIndex((u) => u.date === date);
      $("showAll").hidden = picked < 0;
      mark(picked);
      if (picked >= 0) keepInView(picked);
    },
  };
}
