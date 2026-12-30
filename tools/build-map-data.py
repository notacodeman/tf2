"""Writes js/map-data.js from a Team Fortress 2 install and data/releases.csv.

The game's files give each map's name, creators, and whether it's a Halloween or Smissmas map. They don't record when
a map came out, so dates live in data/releases.csv: one row per update, copied from the TF2 Wiki's list of maps.

    python tools/build-map-data.py "D:/SteamLibrary/steamapps/common/Team Fortress 2"

Run extract-images.py first: this notes which maps have a photo. It stops and says which maps are missing a date if the game has maps that releases.csv doesn't.
"""
import csv
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Longer prefixes first: "plr" has to be tried before "pl".
MODE_BY_PREFIX = {
    "2koth": "koth", "koth": "koth", "arena": "arena", "cppl": "ad", "plr": "plr", "pl": "pl", "mvm": "mvm",
    "pass": "pass", "pd": "pd", "rd": "rd", "sd": "sd", "tc": "tc", "tr": "tr", "vsh": "vsh", "zi": "zi",
    "tow": "tow", "htf": "htf", "ctf": "ctf", "cp": "cp",
}

# Maps whose file name or stamp doesn't give the right mode.
MODE_FIXES = {"cp_degrootkeep": "medieval", "cp_carrier": "ad"}

# The game runs some names together, or adds the mode or "BETA" to them.
NAME_FIXES = {
    "cp_gravelpit": "Gravel Pit", "ctf_doublecross": "Double Cross", "pl_badwater": "Badwater Basin",
    "pl_goldrush": "Gold Rush", "pl_thundermountain": "Thunder Mountain", "ctf_thundermountain": "Thunder Mountain",
    "pl_cactuscanyon": "Cactus Canyon", "rd_asteroid": "Asteroid", "mvm_bigrock": "Bigrock",
    "tr_dustbowl": "Dustbowl (Training)", "tr_target": "Target",
}

# Endings that mark a version of another map (koth_harvest_event and koth_harvest_final are both Harvest).
VERSION_ENDINGS = re.compile(r"_(final1?|event|snowy|winter|invasion|rats|5cp)$")
SAME_MAP = {"5gorge": "gorge"}


def read_keyvalues(text):
    """Parses Valve's KeyValues format into nested dicts. Repeated keys are merged."""
    tokens = re.finditer(r'"((?:[^"\\]|\\.)*)"|([{}])|//[^\n]*', text)
    root = current = {}
    stack, key = [], None
    for token in tokens:
        if token[2] == "{":
            stack.append(current)
            current = current.setdefault(key.lower(), {})
            key = None
        elif token[2] == "}":
            current = stack.pop()
        elif token[1] is not None:
            if key is None:
                key = token[1]
            else:
                current[key.lower()] = token[1]
                key = None
    return root


def read_english(path):
    text = path.read_text(encoding="utf-16")
    return {m[1].lower(): m[2] for m in re.finditer(r'^\s*"([^"\n]+)"\s+"((?:[^"\\]|\\.)*)"', text, re.M)}


def read_registry(path):
    """The game's own list of maps, which sits in the middle of the very large items_game.txt."""
    text = path.read_text(encoding="utf-8", errors="replace")
    start = text.index('"master_maps_list"')
    depth, pos = 0, start
    for brace in re.finditer(r'"(?:[^"\\]|\\.)*"|[{}]', text[start:]):
        depth += {"{": 1, "}": -1}.get(brace[0], 0)
        if brace[0] == "}" and depth == 0:
            pos = start + brace.end()
            break
    return read_keyvalues(text[start:pos])["master_maps_list"].values()


def map_mode(name, tags, stamp_text):
    if name in MODE_FIXES:
        return MODE_FIXES[name]
    if "mannpower" in tags:
        return "mannpower"
    if stamp_text.startswith("A Medieval"):
        return "medieval"
    if "attack_defend" in tags or stamp_text.startswith("An Attack/Defend"):
        return "ad"
    return MODE_BY_PREFIX[name.split("_")[0]]


def family(name):
    base = name.split("_", 1)[1]
    while VERSION_ENDINGS.search(base):
        base = VERSION_ENDINGS.sub("", base)
    return SAME_MAP.get(base, base)


def youtube_id(link):
    """The 11-character video ID from any kind of YouTube link, or "" for no link."""
    if not link:
        return ""
    found = re.search(r"(?:v=|youtu\.be/|embed/|shorts/)([\w-]{11})", link)
    return found[1] if found else sys.exit(f"Not a YouTube link in data/releases.csv: {link}")


def main():
    game = Path(sys.argv[1]) / "tf"
    english = read_english(game / "resource" / "tf_english.txt")
    words = lambda key: english.get(key.lstrip("#").lower(), "")

    with open(ROOT / "data" / "releases.csv", encoding="utf-8", newline="") as f:
        updates = [{"date": r["date"], "name": r["update"], "maps": r["maps"].split(), "video": youtube_id(r["video"])} for r in csv.DictReader(f)]
    release_date = {name: u["date"] for u in updates for name in u["maps"]}

    maps = []
    for entry in read_registry(game / "scripts" / "items" / "items_game.txt"):
        name = entry["name"]
        if name == "Missing":
            continue
        tags = entry.get("rolling_match_tags", {})
        stamp_text = words(entry["localizedname"].replace("TF_Map_", "TF_").replace("#TF_", "#TF_MapToken_") + "_Desc")
        authors = [a.strip() for a in words(entry.get("authors", "")).split("\\n") if a.strip()]
        season = "halloween" if "halloween" in tags or name == "mvm_ghost_town" else "smissmas" if "christmas" in tags else ""
        maps.append({
            "file": name,
            "name": NAME_FIXES.get(name) or re.sub(r" Arena$", "", words(entry["localizedname"])),
            "mode": map_mode(name, tags, stamp_text),
            "date": release_date.get(name),
            "season": season,
            "community": "maptoken" in entry,
            "authors": authors,
            "family": family(name),
            "photo": (ROOT / "images" / "photos" / f"{name}.webp").exists(),
        })

    undated = [m["file"] for m in maps if not m["date"]]
    unknown = sorted(set(release_date) - {m["file"] for m in maps})
    if undated or unknown:
        sys.exit(f"Add to data/releases.csv: {undated}\nIn releases.csv but not in the game: {unknown}")
    nameless = [m["file"] for m in maps if not m["name"] or (m["community"] and not m["authors"])]
    if nameless:
        print("Check these, name or creators not found:", nameless)

    maps.sort(key=lambda m: (m["name"].lower(), m["file"]))
    one_per_line = lambda rows: ",\n".join("  " + json.dumps(r, ensure_ascii=False) for r in rows)
    (ROOT / "js" / "map-data.js").write_text(
        "// Made by tools/build-map-data.py. Edit that script or data/releases.csv instead of this file.\n\n"
        f"export const UPDATES = [\n{one_per_line([{'date': u['date'], 'name': u['name'], 'video': u['video']} for u in updates])},\n];\n\n"
        f"export const MAPS = [\n{one_per_line(maps)},\n];\n", encoding="utf-8", newline="\n")
    print(f"{len(maps)} maps in {len(updates)} updates")


if __name__ == "__main__":
    main()
