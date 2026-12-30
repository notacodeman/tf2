// The panel that opens under a map's row.
import { MAPS, UPDATES } from "./map-data.js";
import { MODES } from "./modes.js";
import { thumbPath } from "./cards.js";
import { longDate } from "./dates.js";

const SEASONS = { halloween: "Halloween", smissmas: "Smissmas" };
const updateName = new Map(UPDATES.map((u) => [u.date, u.name]));

export function createDetails(grid, { onChange, onPickMap, onPickDate }) {
  const panel = document.createElement("section");
  panel.className = "details";
  let openCard = null;

  const columns = () => getComputedStyle(grid).gridTemplateColumns.split(" ").length;

  // Goes after the last card in the row, so opening a map never leaves a gap in the grid.
  function place() {
    if (!openCard) return;
    panel.remove();
    const cards = [...grid.children];
    const rowEnd = Math.ceil((cards.indexOf(openCard) + 1) / columns()) * columns() - 1;
    cards[Math.min(rowEnd, cards.length - 1)].after(panel);
    const arrow = openCard.offsetLeft - grid.offsetLeft + openCard.offsetWidth / 2;
    panel.style.setProperty("--arrow", `${arrow}px`);
  }

  function open(map) {
    close({ silent: true });
    openCard = grid.querySelector(`[data-file="${map.file}"]`);
    openCard.classList.add("open");
    openCard.setAttribute("aria-expanded", "true");
    fill(map);
    place();
    onChange(map.file);
  }

  function close({ silent = false } = {}) {
    if (!openCard) return;
    openCard.classList.remove("open");
    openCard.setAttribute("aria-expanded", "false");
    openCard = null;
    panel.remove();
    if (!silent) onChange("");
  }

  function toggle(map) {
    if (openCard?.dataset.file === map.file) return close();
    open(map);
    panel.scrollIntoView({ block: "nearest" });
  }

  function fill(map) {
    const mode = MODES[map.mode];
    const update = updateName.get(map.date);
    // A few maps have no photo collage in the game, so they get their thumbnail in a frame.
    const photo = map.photo
      ? `<img src="images/photos/${map.file}.webp" alt="Photos of ${map.name}">`
      : `<img class="taped" src="${thumbPath(map)}" width="256" height="192" alt="${map.name}">`;
    const versions = MAPS.filter((m) => m.family === map.family && m !== map);
    panel.setAttribute("aria-label", map.name);
    panel.style.setProperty("--mode", mode.color);
    panel.innerHTML = `
      <button type="button" class="close" aria-label="Close">×</button>
      <div class="photo">${photo}</div>
      <div class="info">
        <h2>${map.name}</h2>
        <p class="mode-line">${mode.name}${map.season ? ` <span class="season ${map.season}">${SEASONS[map.season]}</span>` : ""}</p>
        <p class="about">${mode.about}</p>
        <dl>
          <dt>Released</dt><dd>${longDate(map.date)}<br><button type="button" class="link" data-date="${map.date}">${update || "See this update"}</button></dd>
          <dt>Made by</dt><dd>${map.community ? map.authors.join(", ") : "Valve"}</dd>
          <dt>File name</dt><dd><code>${map.file}</code> <button type="button" class="link copy">Copy</button></dd>
        </dl>
        ${versions.length ? `<h3>Other versions</h3><div class="versions">${versions.map(versionButton).join("")}</div>` : ""}
        <a class="btn" href="https://wiki.teamfortress.com/wiki/Special:Search?go=Go&search=${map.file}" target="_blank" rel="noopener">TF2 Wiki</a>
      </div>`;
  }

  const versionButton = (map) => `
    <button type="button" data-file="${map.file}">
      <img src="${thumbPath(map)}" width="64" height="48" alt=""><span>${map.name}<small>${MODES[map.mode].name}</small></span>
    </button>`;

  panel.addEventListener("click", async (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    if (button.classList.contains("close")) {
      const card = openCard;
      close();
      card.focus();
    } else if (button.dataset.file) {
      onPickMap(button.dataset.file);
    } else if (button.dataset.date) {
      onPickDate(button.dataset.date);
    } else if (button.classList.contains("copy")) {
      await navigator.clipboard.writeText(openCard.dataset.file);
      button.textContent = "Copied";
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !openCard) return;
    const card = openCard;
    close();
    card.focus({ preventScroll: true });
  });

  let lastWidth = 0;
  new ResizeObserver(([entry]) => {
    if (entry.contentRect.width === lastWidth) return;
    lastWidth = entry.contentRect.width;
    place();
  }).observe(grid);

  return { open, close, toggle, scrollIntoView: () => openCard?.scrollIntoView({ block: "start", behavior: "instant" }) };
}
