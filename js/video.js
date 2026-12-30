// The update video button and the panel that drops down under the timeline. YouTube is only contacted once someone
// presses Watch.
import { longDate } from "./dates.js";

const $ = (id) => document.getElementById(id);
const button = $("watch");
const area = $("videoArea");
const panel = $("videoPanel");
let current = null;

// Updates without a video of their own get a YouTube search instead.
function searchLink({ name, date }) {
  const update = name ? (/update/i.test(name) ? name : `${name} update`) : `update ${longDate(date)}`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`Team Fortress 2 ${update}`)}`;
}

// Called whenever the marker moves or the page redraws. An open video stays open until the update changes.
export function offerVideo(update) {
  if (update?.date === current?.date) return;
  close();
  current = update;
  button.hidden = !update;
  if (!update) return;
  button.href = update.video ? `https://www.youtube.com/watch?v=${update.video}` : searchLink(update);
  label();
}

function label() {
  const open = !area.hidden;
  button.textContent = !current.video ? "Find videos \u2197" : open ? "Close video" : "\u25B6 Watch";
  if (current.video) button.setAttribute("aria-expanded", open);
  else button.removeAttribute("aria-expanded");
}

function open() {
  const frame = document.createElement("iframe");
  frame.src = `https://www.youtube-nocookie.com/embed/${current.video}?autoplay=1&rel=0`;
  frame.title = `${current.name || "Update"} video`;
  frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
  frame.referrerPolicy = "strict-origin-when-cross-origin"; // YouTube refuses to play without a referrer
  frame.allowFullscreen = true;
  $("videoFrame").replaceChildren(frame);
  $("videoTitle").textContent = current.name || "Update";
  $("videoDate").textContent = longDate(current.date);
  $("videoLink").href = button.href;
  area.hidden = false;
  label();
  pointArrow();
  document.querySelector(".timeline").scrollIntoView({ block: "start" });
}

function close() {
  if (area.hidden) return;
  area.hidden = true;
  $("videoFrame").replaceChildren(); // stops the video
  label();
}

// Points at the marker, or at the button when that's what is right above the panel (phones, or a collapsed timeline).
function pointArrow() {
  if (area.hidden) return;
  const marker = $("handle").getBoundingClientRect();
  const watch = button.getBoundingClientRect();
  const target = !marker.width || watch.top > marker.top ? watch : marker;
  const box = panel.getBoundingClientRect();
  const x = target.left + target.width / 2 - box.left;
  panel.style.setProperty("--arrow", `${Math.max(18, Math.min(box.width - 18, x))}px`);
}
new ResizeObserver(pointArrow).observe(document.querySelector(".timeline"));
$("trackScroll").addEventListener("scroll", pointArrow);

button.addEventListener("click", (e) => {
  if (!current.video || e.ctrlKey || e.metaKey || e.shiftKey) return; // opens YouTube in a new tab
  e.preventDefault();
  if (area.hidden) open();
  else close();
});
$("videoClose").addEventListener("click", () => { close(); button.focus(); });

// Runs before the map panel's own Escape handler, so with both open, Escape closes the map first.
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !area.hidden && !document.querySelector("main .details")) close();
}, { capture: true });
