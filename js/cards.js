// One map in the grid.
import { MODES } from "./modes.js";

export const thumbPath = (map) => `images/thumbs/${map.file}.webp`;

export function mapCard(map, onClick) {
  const mode = MODES[map.mode];
  const card = document.createElement("button");
  card.type = "button";
  card.className = "card";
  card.dataset.file = map.file;
  card.setAttribute("aria-expanded", "false");
  card.style.setProperty("--mode", mode.color);
  card.innerHTML = `
    <img src="${thumbPath(map)}" width="256" height="192" alt="" loading="lazy">
    <span class="mode-tag" title="${mode.name}">${mode.short}</span>
    <span class="label"><b>${map.name}</b><small>${map.date.slice(0, 4)}</small></span>`;
  card.addEventListener("click", onClick);
  return card;
}
