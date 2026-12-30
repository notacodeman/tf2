"""Copies every official map's pictures out of a Team Fortress 2 install.

    images/thumbs/   the small scene shown in the game's map picker (every map has one)
    images/photos/   the taped-up photo collage from the loading screen, with a clear background (most maps)

    python tools/extract-images.py "D:/SteamLibrary/steamapps/common/Team Fortress 2"

TF2 packs its interface art in tf2_textures_dir.vpk as VTF textures. Needs Pillow (pip install pillow).
Only reads from the game folder.
"""
import io
import struct
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PHOTO_SIZE = 640
THUMB_SIZE = (256, 192)  # twice the original 128 x 96, so browsers don't have to enlarge it as much
WEBP_QUALITY = 84

# A few pictures are filed under a different name than the map they show.
PICTURE_NAMES = {"pl_hoodoo_final": "pl_hoodoo", "arena_perks": "arena_parks"}

# Files in the maps folder that aren't playable maps.
NOT_MAPS = {"background01", "itemtest", "cp_cloak"}


def read_vpk_directory(path):
    """Maps each packed file's path to (preload bytes, archive number, offset, length, data start)."""
    data = path.read_bytes()
    _, version, tree_size = struct.unpack_from("<III", data)
    pos = 28 if version == 2 else 12
    data_start = pos + tree_size
    entries = {}

    def next_string():
        nonlocal pos
        end = data.index(b"\0", pos)
        text = data[pos:end].decode("latin1")
        pos = end + 1
        return text

    while extension := next_string():
        while folder := next_string():
            while name := next_string():
                _, preload_size, archive, offset, length, _ = struct.unpack_from("<IHHIIH", data, pos)
                pos += 18
                preload = data[pos:pos + preload_size]
                pos += preload_size
                entries[f"{folder}/{name}.{extension}"] = (preload, archive, offset, length, data_start)
    return entries


def read_vpk_file(vpk_path, entry):
    preload, archive, offset, length, data_start = entry
    if not length:
        return preload
    if archive == 0x7FFF:  # stored in the directory file itself
        source, offset = vpk_path, offset + data_start
    else:
        source = vpk_path.with_name(vpk_path.name.replace("_dir.vpk", f"_{archive:03}.vpk"))
    with open(source, "rb") as f:
        f.seek(offset)
        return preload + f.read(length)


def decode_vtf(data):
    """Returns the full-size picture, which is always the last block of a VTF file."""
    width, height = struct.unpack_from("<HH", data, 16)
    image_format = struct.unpack_from("<I", data, 52)[0]
    raw_modes = {0: ("RGBA", 4), 1: ("ABGR", 4), 2: ("RGB", 3), 3: ("BGR", 3), 12: ("BGRA", 4)}
    if image_format in raw_modes:
        order, channels = raw_modes[image_format]
        pixels = data[-width * height * channels:]
        return Image.frombytes("RGBA" if channels == 4 else "RGB", (width, height), pixels, "raw", order).convert("RGBA")
    fourcc, block_size = {13: (b"DXT1", 8), 14: (b"DXT3", 16), 15: (b"DXT5", 16)}[image_format]
    size = max(1, width // 4) * max(1, height // 4) * block_size
    header = struct.pack("<4s7I44x2I4s5I5I", b"DDS ", 124, 0x81007, height, width, size, 0, 0,
                         32, 4, fourcc, 0, 0, 0, 0, 0, 0x1000, 0, 0, 0, 0)
    return Image.open(io.BytesIO(header + data[-size:])).convert("RGBA")


def find_texture(textures, kind, name):
    for n in (name, PICTURE_NAMES.get(name, name)):
        path = f"materials/vgui/maps/menu_{kind}_{n}.vtf"
        if path in textures:
            return textures[path]
    return None


def make_thumb(image):
    """The scene fills the top three quarters of a square texture; the rest is blank."""
    return image.convert("RGB").crop((0, 0, image.width, image.height * 3 // 4)).resize(THUMB_SIZE, Image.LANCZOS)


def make_photo(image):
    """Trims the empty space around the collage."""
    solid = image.getchannel("A").point(lambda a: 255 if a > 24 else 0)
    image = image.crop(solid.getbbox())
    image.thumbnail((PHOTO_SIZE, PHOTO_SIZE), Image.LANCZOS)
    return image


def main():
    game = Path(sys.argv[1]) / "tf"
    vpk_path = game / "tf2_textures_dir.vpk"
    textures = read_vpk_directory(vpk_path)
    maps = sorted({p.stem for p in (game / "maps").glob("*.bsp")} - NOT_MAPS)
    for kind, folder, convert in (("thumb", "thumbs", make_thumb), ("photos", "photos", make_photo)):
        out = ROOT / "images" / folder
        out.mkdir(parents=True, exist_ok=True)
        missing = []
        for name in maps:
            entry = find_texture(textures, kind, name)
            if entry:
                convert(decode_vtf(read_vpk_file(vpk_path, entry))).save(out / f"{name}.webp", quality=WEBP_QUALITY)
            else:
                missing.append(name)
        print(f"{folder}: {len(maps) - len(missing)} of {len(maps)}. Missing: {', '.join(missing) or 'none'}")


if __name__ == "__main__":
    main()
