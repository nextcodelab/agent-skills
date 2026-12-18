#!/usr/bin/env python3
"""Import and search the locally supplied Peak Society asset pack."""
import argparse
import hashlib
import json
import re
import shutil
import zipfile
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[3]
PACK = ROOT / "assets" / "packs" / "peak-society"
CATEGORIES = {
    "ANIMATED EMOJIS": ("animated-emojis", "animated-sticker"),
    "ARROW ICON": ("arrow-icons", "image-overlay"),
    "BACKGROUND MUSIC": ("background-music", "music"),
    "CIRCLE": ("circles", "image-overlay"),
    "FONTS": ("fonts", "font"),
    "GLOWING ARROWS": ("glowing-arrows", "video-overlay"),
    "GLOWING ICONS": ("glowing-icons", "overlay"),
    "SFX": ("sound-effects", "sound-effect"),
}

def digest(data):
    return hashlib.sha256(data).hexdigest()

def slug(value):
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-") or "asset"

def save_import(archive):
    if (PACK / "catalog.json").exists():
        raise SystemExit("Pack already exists. Verify or move it before importing.")
    records = []
    pending = []
    with zipfile.ZipFile(archive) as z:
        for info in z.infolist():
            if info.is_dir():
                continue
            parts = PurePosixPath(info.filename).parts
            if len(parts) < 3 or parts[0] != "Peak Society Asset Pack" or parts[1] not in CATEGORIES:
                raise ValueError("Unexpected archive path: " + info.filename)
            if any(p in (".", "..") or "\\" in p or ":" in p for p in parts):
                raise ValueError("Unsafe archive path: " + info.filename)
            ext = Path(parts[-1]).suffix.lower()
            if parts[1] == "FONTS" or ext in (".lnk", ".txt"):
                continue
            if ext not in (".mp3", ".otf", ".ttf", ".mp4", ".mov", ".png"):
                raise ValueError("Unexpected format: " + info.filename)
            folder, kind = CATEGORIES[parts[1]]
            relative = Path(folder, *parts[2:])
            data = z.read(info)
            sha = digest(data)
            if kind == "overlay":
                kind = "image-overlay" if ext == ".png" else "video-overlay"
            rights = "personal-use-only" if kind == "font" else "unverified"
            ident = "peak-" + slug("/".join(parts[1:]))[:85] + "-" + digest(info.filename.encode())[:8]
            records.append(dict(id=ident, name=Path(parts[-1]).stem, kind=kind,
                                file=relative.as_posix(), source=info.filename,
                                sha256=sha, bytes=len(data), rights=rights,
                                tags=[slug(parts[1]), slug(Path(parts[-1]).stem)]))
            pending.append((relative, data))
    if len({str(p).casefold() for p, _ in pending}) != len(pending):
        raise ValueError("Duplicate output paths")
    PACK.mkdir(parents=True, exist_ok=True)
    for relative, data in pending:
        dest = PACK / relative
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
    (PACK / "catalog.json").write_text(json.dumps({"version": 1, "source": "User-supplied Peak Society Asset Pack ZIP",
        "font_notice": "Free for Personal Use; see https://fontlot.com/601789/obviously-font-family/",
        "excluded": [".lnk Windows shortcut", "info.txt notice transcribed in font_notice", "FONTS: personal-use-only according to supplied info.txt"],
        "items": sorted(records, key=lambda r: r["id"])}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Imported", len(records), "assets")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    subs = parser.add_subparsers(dest="command", required=True)
    imp = subs.add_parser("import")
    imp.add_argument("archive", type=Path)
    find = subs.add_parser("find")
    find.add_argument("query", nargs="?", default="")
    find.add_argument("--kind")
    resolve = subs.add_parser("resolve")
    resolve.add_argument("id")
    subs.add_parser("verify")
    args = parser.parse_args()
    if args.command == "import":
        save_import(args.archive)
        return
    items = json.loads((PACK / "catalog.json").read_text(encoding="utf-8"))["items"]
    if args.command == "verify":
        failures = [x["id"] for x in items if not (PACK / x["file"]).is_file()
                    or digest((PACK / x["file"]).read_bytes()) != x["sha256"]]
        if failures:
            raise SystemExit("Failed: " + ", ".join(failures))
        print("Verified", len(items), "assets")
    elif args.command == "resolve":
        matches = [x for x in items if x["id"] == args.id]
        if not matches:
            raise SystemExit("Unknown asset ID")
        print(PACK / matches[0]["file"])
    else:
        for x in items:
            if (not args.kind or x["kind"] == args.kind) and args.query.casefold() in (
                x["name"] + " " + x["id"] + " " + " ".join(x["tags"])).casefold():
                print(json.dumps(x, ensure_ascii=False))

if __name__ == "__main__":
    main()
