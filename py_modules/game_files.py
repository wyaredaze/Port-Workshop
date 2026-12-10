"""Manage local port installations and native-format save backups."""
import os
import shutil
import stat
import subprocess
import tempfile
from pathlib import Path

from catalog import GAMES, HOME, PORTS, ROOT
from storage import DATA

_MAX_SAVE_BYTES = 2 * 1024 * 1024 * 1024  # 2 GiB
_MAX_SAVE_FILES = 20_000
_HEADROOM_BYTES = 64 * 1024 * 1024  # 64 MiB
_GIO = "/usr/bin/gio" if Path("/usr/bin/gio").is_file() else "gio"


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
    rel = {"botw": "save", "wind": "save", "sms": "saves/card-a",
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
    normalized = set()
    for p in paths:
        normalized.add(Path(p))
        try:
            normalized.add(Path(p).resolve())
        except OSError:
            pass
    for proc in Path("/proc").glob("[0-9]*"):
        if proc.name == str(os.getpid()):
            continue
        try:
            if proc.stat().st_uid != os.getuid():
                continue
        except OSError:
            continue
        candidates = []
        for name in ("exe", "cwd"):
            try:
                candidates.append((proc / name).resolve(strict=True))
            except OSError:
                pass
        try:
            args = (proc / "cmdline").read_bytes().split(b"\0")
        except OSError:
            args = []
        for raw_arg in args:
            if not raw_arg:
                continue
            token = os.fsdecode(raw_arg)
            if token.startswith("--") and "=" in token:
                token = token.split("=", 1)[1]
            if token.startswith("/"):
                p_arg = Path(token)
                candidates.append(p_arg)
                try:
                    candidates.append(p_arg.resolve())
                except OSError:
                    pass
        if any(c.is_relative_to(p) for c in candidates for p in normalized):
            raise ValueError("Close the game before managing its files")


def regular_tree(path):
    total_bytes = 0
    total_files = 0

    def check(file):
        nonlocal total_bytes, total_files
        st = file.lstat()
        mode = st.st_mode
        if not (stat.S_ISDIR(mode) or stat.S_ISREG(mode)):
            raise ValueError("Save files must be regular files or folders")
        if stat.S_ISREG(mode):
            total_files += 1
            total_bytes += st.st_size
            if total_files > _MAX_SAVE_FILES or total_bytes > _MAX_SAVE_BYTES:
                raise ValueError("Save folder is too large to import")

    check(path)
    if path.is_dir():
        for base, dirs, files in os.walk(path, onerror=raise_error, followlinks=False):
            for name in dirs + files:
                check(Path(base) / name)
    return total_bytes


def raise_error(error):
    raise error


def _copy_regular_file(src, dst):
    flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0)
    src_fd = os.open(src, flags)
    try:
        st = os.fstat(src_fd)
        if not stat.S_ISREG(st.st_mode):
            raise ValueError("Save files must be regular files or folders")
        with os.fdopen(src_fd, "rb") as fin:
            src_fd = -1
            with open(dst, "wb") as fout:
                shutil.copyfileobj(fin, fout)
        os.chmod(dst, (st.st_mode & 0o777) | 0o600)
    finally:
        if src_fd >= 0:
            os.close(src_fd)
    return dst


def _ensure_writable_tree(root):
    root = Path(root)
    if root.is_dir():
        os.chmod(root, (root.lstat().st_mode & 0o777) | 0o700)
        for base, dirs, files in os.walk(root, followlinks=False):
            for d in dirs:
                p = Path(base) / d
                os.chmod(p, (p.lstat().st_mode & 0o777) | 0o700)
            for f in files:
                p = Path(base) / f
                os.chmod(p, (p.lstat().st_mode & 0o777) | 0o600)
    elif root.is_file():
        os.chmod(root, (root.lstat().st_mode & 0o777) | 0o600)


def _check_disk_space(path, needed):
    check_path = Path(path)
    while not check_path.exists() and check_path.parent != check_path:
        check_path = check_path.parent
    free = shutil.disk_usage(check_path).free
    if free < needed + _HEADROOM_BYTES:
        raise ValueError("Not enough free disk space for save backup")


def _no_ancestor_symlinks(path, anchor):
    cur = Path(path)
    anchor_resolved = Path(anchor).resolve()
    while True:
        if cur.is_symlink():
            return False
        if cur == anchor or cur.resolve() == anchor_resolved:
            return True
        if cur.parent == cur:
            return False
        cur = cur.parent


def backup(k, path):
    root = DATA / "save-backups" / k
    root.mkdir(parents=True, exist_ok=True)
    tmp_dir = Path(tempfile.mkdtemp(prefix="backup-", dir=root))
    dest = tmp_dir / path.name
    try:
        shutil.copytree(path, dest, symlinks=False, copy_function=_copy_regular_file)
    except BaseException:
        shutil.rmtree(tmp_dir, ignore_errors=True)
        raise
    return dest


def _valid_save_dest(k, record, dest):
    return (
        ".." not in dest.parts
        and any(
            (dest.is_relative_to(root) or dest.is_relative_to(root.resolve()))
            and dest.resolve().is_relative_to(root.resolve())
            for root in save_roots(k, record)
        )
    )


def import_save(k, record, target, source):
    dest = Path(target)
    if not _valid_save_dest(k, record, dest):
        raise ValueError("Unknown save destination")
    raw_src = Path(source)
    if not raw_src.is_absolute() or not raw_src.exists():
        raise ValueError("Select an existing save file or folder")
    if raw_src.is_symlink():
        raise ValueError("Save files must be regular files or folders")
    src = raw_src.resolve(strict=True)
    if k in ("olympus", "sparta") and dest.name == "SAVEDATA" and (src / "PARAM.SFO").is_file():
        if src.name in ("", ".", ".."):
            raise ValueError("Unknown save destination")
        dest = dest / src.name
        if not _valid_save_dest(k, record, dest):
            raise ValueError("Unknown save destination")
    src_bytes = regular_tree(src)
    if dest.is_symlink() or src.is_relative_to(dest.resolve()) or dest.resolve().is_relative_to(src):
        raise ValueError("Choose a backup outside the destination")
    if src.is_dir() and not any(src.iterdir()):
        raise ValueError("The save folder is empty")
    if dest.exists() and not dest.is_dir():
        raise ValueError("Unknown save destination")
    dest.parent.mkdir(parents=True, exist_ok=True)
    before = ""
    dest_bytes = 0
    if dest.exists():
        dest_bytes = regular_tree(dest)
        _check_disk_space(DATA, dest_bytes)
        _check_disk_space(dest.parent, dest_bytes + src_bytes)
        before = str(backup(k, dest))
    else:
        _check_disk_space(dest.parent, src_bytes)
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        stage, previous = Path(tmp) / "new", Path(tmp) / "previous"
        if dest.exists():
            shutil.copytree(dest, stage, symlinks=False, copy_function=_copy_regular_file)
        else:
            stage.mkdir()
        if src.is_dir():
            shutil.copytree(src, stage, dirs_exist_ok=True, symlinks=False, copy_function=_copy_regular_file)
        else:
            _copy_regular_file(src, stage / src.name)
        _ensure_writable_tree(stage)
        if dest.exists():
            dest.rename(previous)
        try:
            stage.rename(dest)
        except BaseException:
            if previous.exists():
                previous.rename(dest)
            raise
    return before


def uninstall(k, record):
    paths = targets(k, record)
    if not paths:
        raise ValueError("No installation files found")
    games_resolved = GAMES.resolve()
    for path in save_roots(k, record):
        if (
            path.is_dir()
            and not path.is_symlink()
            and any(path.is_relative_to(p) for p in paths)
            and path.resolve().is_relative_to(games_resolved)
            and _no_ancestor_symlinks(path, GAMES)
        ):
            size = regular_tree(path)
            _check_disk_space(DATA, size)
            backup(k, path)
    # Stage on the games volume; a failed move or unavailable Trash restores the layout.
    bundle = Path(tempfile.mkdtemp(prefix=f"PortWorkshop-{k}-", dir=GAMES))
    moved = []
    env = os.environ.copy()
    runtime = env.get("XDG_RUNTIME_DIR") or f"/run/user/{os.getuid()}"
    env["XDG_RUNTIME_DIR"] = runtime
    if not env.get("DBUS_SESSION_BUS_ADDRESS"):
        env["DBUS_SESSION_BUS_ADDRESS"] = f"unix:path={runtime}/bus"
    try:
        for path in paths:
            dest = bundle / path.relative_to(GAMES)
            dest.parent.mkdir(parents=True, exist_ok=True)
            path.rename(dest)
            moved.append((dest, path))
        subprocess.run(
            [_GIO, "trash", "--", str(bundle)],
            check=True,
            stdin=subprocess.DEVNULL,
            timeout=60,
            env=env,
        )
    except BaseException:
        for dest, path in reversed(moved):
            try:
                if dest.exists():
                    dest.rename(path)
            except OSError:
                pass
        shutil.rmtree(bundle, ignore_errors=True)
        raise
    templates = HOME / ".local/share/Steam/controller_base/templates"
    for suffix in ("v1", "v2"):
        profile = templates / f"port_workshop_{k}_neptune_{suffix}.vdf"
        try:
            if profile.is_file() and not profile.is_symlink():
                profile.unlink()
        except OSError:
            pass
