"""Manage local port installations and native-format save backups."""
import os
import shutil
import stat
import subprocess
import tempfile
from pathlib import Path

from catalog import GAMES, HOME, PORTS, ROOT
from storage import DATA


def save_roots(k, record):
    game = Path(record["folder"])
    share = HOME / ".local/share"
    if k in ("dusk", "luigi"):
        app = share / ("TwilitRealm/Dusklight" if k == "dusk" else "Luigi's Mansion Recompiled")
        return [app / region / "Card A" for region in ("USA", "EUR", "JPN")]
    if k == "bb":
        base = share / "bbport/user/savedata/1"
        return sorted(set(base.glob("CUSA[0-9][0-9][0-9][0-9][0-9]")) |
                      {base / title for title in ("CUSA00207", "CUSA00900", "CUSA03173")})
    if k == "triforce":
        return [share / "hookshot/save/5a3c9e1f0b7d24680000000000000001"]
    rel = {"botw": "save", "wind": "save", "sky": "save", "sms": "saves/card-a",
           "astral": "profile/save", "totk": "profile/save", "nebula": "data/saves",
           "olympus": "ms0/PSP/SAVEDATA", "sparta": "ms0/PSP/SAVEDATA"}
    return [game / rel[k]]


def targets(k, record):
    managed = ROOT / k
    port = PORTS[k]
    legacy = GAMES / port["folder"]
    allowed = [managed]
    if Path(record["folder"]) == legacy:
        allowed.append(legacy)
        if port["launch"]:
            allowed.append(GAMES / port["launch"])
    paths = []
    for path in allowed:
        if os.path.lexists(path) and not any(path == p or p in path.parents for p in paths):
            if not path.parent.resolve().is_relative_to(GAMES.resolve()):
                raise ValueError("Unexpected installation path")
            paths.append(path)
    return paths


def ensure_closed(paths):
    for proc in Path("/proc").glob("[0-9]*"):
        if proc.name == str(os.getpid()):
            continue
        try:
            if proc.stat().st_uid != os.getuid():
                continue
            candidates = [(proc / name).resolve(strict=True) for name in ("exe", "cwd")]
            args = (proc / "cmdline").read_bytes().split(b"\0")
            candidates += [Path(os.fsdecode(a)) for a in args if a.startswith(b"/")]
        except OSError:
            continue
        if any(c.is_relative_to(p) for c in candidates for p in paths):
            raise ValueError("Close the game before managing its files")


def regular_tree(path):
    def check(file):
        mode = file.lstat().st_mode
        if not (stat.S_ISDIR(mode) or stat.S_ISREG(mode)):
            raise ValueError("Save files must be regular files or folders")
    check(path)
    if path.is_dir():
        for base, dirs, files in os.walk(path, onerror=raise_error):
            for name in dirs + files:
                check(Path(base) / name)


def raise_error(error):
    raise error


def backup(k, path):
    root = DATA / "save-backups" / k
    root.mkdir(parents=True, exist_ok=True)
    dest = Path(tempfile.mkdtemp(prefix="backup-", dir=root)) / path.name
    shutil.copytree(path, dest)
    return dest


def import_save(k, record, target, source):
    dest = Path(target)
    if not any((dest.is_relative_to(root) or dest.is_relative_to(root.resolve()))
               and dest.resolve().is_relative_to(root.resolve())
               for root in save_roots(k, record)) or ".." in dest.parts:
        raise ValueError("Unknown save destination")
    src = Path(source)
    if not src.is_absolute() or not src.exists():
        raise ValueError("Select an existing save file or folder")
    if k in ("olympus", "sparta") and dest.name == "SAVEDATA" and (src / "PARAM.SFO").is_file():
        dest = dest / src.name
    regular_tree(src)
    if dest.is_symlink() or src.resolve().is_relative_to(dest.resolve()) or dest.resolve().is_relative_to(src.resolve()):
        raise ValueError("Choose a backup outside the destination")
    if src.is_dir() and not any(src.iterdir()):
        raise ValueError("The save folder is empty")
    dest.parent.mkdir(parents=True, exist_ok=True)
    before = ""
    if dest.exists():
        regular_tree(dest)
        before = str(backup(k, dest))
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        stage, previous = Path(tmp) / "new", Path(tmp) / "previous"
        if dest.exists():
            shutil.copytree(dest, stage)
        else:
            stage.mkdir()
        if src.is_dir():
            shutil.copytree(src, stage, dirs_exist_ok=True)
        else:
            shutil.copy2(src, stage / src.name)
        if dest.exists():
            dest.rename(previous)
        try:
            stage.rename(dest)
        except OSError:
            if previous.exists():
                previous.rename(dest)
            raise
    return before


def uninstall(k, record):
    paths = targets(k, record)
    if not paths:
        raise ValueError("No installation files found")
    for path in save_roots(k, record):
        if path.is_dir() and any(path.is_relative_to(p) for p in paths):
            regular_tree(path)
            backup(k, path)
    # Stage on the games volume; a failed move or unavailable Trash restores the layout.
    bundle = Path(tempfile.mkdtemp(prefix=f"PortWorkshop-{k}-", dir=GAMES))
    moved = []
    try:
        for path in paths:
            dest = bundle / path.relative_to(GAMES)
            dest.parent.mkdir(parents=True, exist_ok=True)
            path.rename(dest)
            moved.append((dest, path))
        subprocess.run(["gio", "trash", "--", str(bundle)], check=True)
    except Exception:
        for dest, path in reversed(moved):
            dest.rename(path)
        shutil.rmtree(bundle)
        raise
