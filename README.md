# TF2 Map Vault

Every official Team Fortress 2 map in one grid, with its in-game picture, release date, game mode and creators.

- **Timeline**: drag the marker or pick a dot to see every map released up to that update, with its new maps highlighted. Updates are evenly spaced, not to scale.
- **Update videos**: a picked update has a Watch button that opens its video under the timeline, or a YouTube search if it doesn't have one.
- **Collapse**: hides the timeline and mode buttons to leave more room for maps. A date or mode in use stays visible.
- **Filters**: game mode, Valve or community, Halloween or Smissmas, and a search that covers map names, file names and creators.
- **Map details**: click a map for its photos, creators, the update it came in, and other versions of the same map.
- **Shareable**: filters and the open map are kept in the address (`?mode=koth&season=halloween`, `?map=pl_upward`).

Live at [tf2.codeman.club](https://tf2.codeman.club). A fan project, not affiliated with Valve. Team Fortress 2 and its artwork belong to Valve and the maps' creators.

## Where the data comes from

| What | Source |
| --- | --- |
| Map list, names, creators, theme | The game's own files (`items_game.txt`, `tf_english.txt`) |
| Pictures | The game's own files (`tf2_textures_dir.vpk`) |
| Release dates | The [TF2 Wiki's list of maps](https://wiki.teamfortress.com/wiki/List_of_maps), kept in `data/releases.csv` |
| Update names, mode descriptions, video links | Written by hand |

Maps the game gives no creator credit for are listed as made by Valve.

## Adding maps after a TF2 update

1. Let Steam update the game.
2. Add a row to `data/releases.csv` with the date, the update's name, the new maps' file names and, if there is one, a YouTube link.
3. Run both scripts (Python 3 and Pillow: `pip install pillow`):

   ```
   python tools/extract-images.py "D:/SteamLibrary/steamapps/common/Team Fortress 2"
   python tools/build-map-data.py "D:/SteamLibrary/steamapps/common/Team Fortress 2"
   ```

   The second one names any map that's missing from `releases.csv`.

## Files

No build step: it's a static site.

| File | Job |
| --- | --- |
| `index.html` | Page markup |
| `css/style.css` | All styles, colours at the top |
| `js/app.js` | Filters, sorting and the shareable address |
| `js/timeline.js` | The draggable release timeline |
| `js/video.js` | The update video button and player |
| `js/cards.js` | One map in the grid |
| `js/details.js` | The panel that opens under a map |
| `js/modes.js` | Game mode names, colours and descriptions |
| `js/dates.js` | Date formatting |
| `js/map-data.js` | The maps and updates, written by `tools/build-map-data.py` |
| `data/releases.csv` | Release dates and videos, one row per update |
| `images/thumbs`, `images/photos` | Pictures, written by `tools/extract-images.py` |
| `images/preview.jpg` | The picture shown when the site is linked somewhere |
| `_headers` | Cloudflare Pages caching and security headers |

To run it locally, serve the folder (`python -m http.server`) and open the address it prints. Opening `index.html` directly won't work, because browsers block JavaScript modules from `file://`.
