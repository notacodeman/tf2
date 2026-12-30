// The update video button and its pop-up player. YouTube is only contacted once someone presses Watch.
import { longDate } from "./dates.js";

const $ = (id) => document.getElementById(id);
const button = $("watch");
const dialog = $("player");
let current = null;

// Updates without a video of their own get a YouTube search instead.
function searchLink({ name, date }) {
  const update = name ? (/update/i.test(name) ? name : `${name} update`) : `update ${longDate(date)}`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`Team Fortress 2 ${update}`)}`;
}

export function offerVideo(update) {
  current = update;
  button.hidden = !update;
  if (!update) return;
  button.textContent = update.video ? "\u25B6 Watch" : "Find videos \u2197";
  button.href = update.video ? `https://www.youtube.com/watch?v=${update.video}` : searchLink(update);
}

button.addEventListener("click", (e) => {
  if (!current.video || e.ctrlKey || e.metaKey || e.shiftKey) return; // opens YouTube in a new tab
  e.preventDefault();
  const frame = document.createElement("iframe");
  frame.src = `https://www.youtube-nocookie.com/embed/${current.video}?autoplay=1&rel=0`;
  frame.title = `${current.name || "Update"} video`;
  frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
  frame.referrerPolicy = "strict-origin-when-cross-origin"; // YouTube refuses to play without a referrer
  frame.allowFullscreen = true;
  $("playerFrame").replaceChildren(frame);
  $("playerTitle").textContent = `${current.name || "Update"}, ${longDate(current.date)}`;
  $("playerLink").href = button.href;
  dialog.showModal();
});

$("playerClose").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); }); // a click outside the player
dialog.addEventListener("close", () => $("playerFrame").replaceChildren()); // stops the video
