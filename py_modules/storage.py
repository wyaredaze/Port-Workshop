import json
import os
import re
import sqlite3
import subprocess
from contextlib import closing
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlparse
from urllib.request import Request
from port_https import open_https, user_agent
from catalog import HOME, GAMES, ROOT, PORTS, url

DATA = HOME / ".local/share/port-workshop"
_TABLES = frozenset({"records", "settings", "checks"})
_INIT_DB_PATHS = set()
_MAX_JSON_BYTES = 4 * 1024 * 1024
_GIT = "/usr/bin/git" if Path("/usr/bin/git").is_file() else "git"


def db():
    DATA.mkdir(mode=0o700, parents=True, exist_ok=True)
    try:
        os.chmod(DATA, 0o700)
    except OSError:
        pass
    db_path = DATA / "workshop.db"
    c = sqlite3.connect(db_path, timeout=20)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA busy_timeout=20000")
    key = str(db_path)
    if key not in _INIT_DB_PATHS or not db_path.exists():
        try:
            c.execute("PRAGMA journal_mode=WAL")
        except sqlite3.OperationalError:
            pass
        c.executescript("""CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, value TEXT);
          CREATE TABLE IF NOT EXISTS settings(id TEXT PRIMARY KEY, value TEXT);
          CREATE TABLE IF NOT EXISTS checks(id TEXT PRIMARY KEY, value TEXT);
          CREATE TABLE IF NOT EXISTS jobs(num INTEGER PRIMARY KEY, game TEXT, action TEXT, status TEXT, old TEXT, new TEXT, note TEXT, stamp TEXT DEFAULT CURRENT_TIMESTAMP);""")
        try:
            os.chmod(db_path, 0o600)
        except OSError:
            pass
        _INIT_DB_PATHS.add(key)
    return c


def _validate_table(table):
    if table not in _TABLES:
        raise ValueError(f"Invalid table: {table}")


def read(table, k):
    _validate_table(table)
    with closing(db()) as c:
        row = c.execute(f"SELECT value FROM {table} WHERE id=?", (k,)).fetchone()
        if not row:
            return {}
        try:
            return json.loads(row[0])
        except json.JSONDecodeError:
            return {}


def put(table, k, obj):
    _validate_table(table)
    with closing(db()) as c, c:
        c.execute(f"INSERT OR REPLACE INTO {table} VALUES (?,?)", (k, json.dumps(obj)))


def records():
    with closing(db()) as c:
        return [
            dict(x) for x in c.execute("SELECT * FROM jobs ORDER BY num DESC LIMIT 100")
        ]


def jsonget(endpoint):
    with open_https(
        Request(endpoint, headers={"User-Agent": user_agent()}), timeout=25
    ) as res:
        raw = res.read(_MAX_JSON_BYTES + 1)
        if len(raw) > _MAX_JSON_BYTES:
            raise ValueError("Remote JSON response is too large")
        return json.loads(raw.decode("utf-8"))


def _https_url(value):
    return isinstance(value, str) and urlparse(value).scheme.lower() == "https"


def _safe_asset_name(name):
    return (
        isinstance(name, str)
        and bool(name)
        and name not in (".", "..")
        and "/" not in name
        and "\\" not in name
        and "\x00" not in name
        and Path(name).name == name
    )


def release(k):
    import fnmatch

    p = PORTS[k]
    api = "https://api.github.com/repos/" + p["repo"]
    if k == "sms":
        launcher = jsonget("https://api.github.com/repos/chasem-dev/sms-launcher/releases/latest")
        tag = launcher["tag_name"]
        if not re.fullmatch(r"v[0-9]+(?:\.[0-9]+)+", tag):
            raise ValueError("Invalid SMS Launcher release tag")
        manifest = jsonget(f"https://raw.githubusercontent.com/chasem-dev/sms-launcher/{tag}/src/game-release.json")
        commit = manifest["commit"]
        if manifest["repository"] != url(k) + ".git" or not re.fullmatch("[0-9a-f]{40}", commit):
            raise ValueError("Invalid SMS Launcher game release")
        installed = detect(k).get("version", "")
        if re.fullmatch("[0-9a-f]{40}", installed) and installed != commit:
            try:
                comparison = jsonget(f"{api}/compare/{installed}...{commit}?per_page=1")
                status = comparison.get("status")
            except HTTPError as exc:
                if exc.code == 404:
                    status = "diverged"
                else:
                    raise
            if status in ("behind", "diverged"):
                return dict(version=installed, notes="Installed revision is outside the stable update path.",
                            url=url(k) + "/commit/" + installed)
        return dict(version=commit, notes=f"SMS Launcher {tag} · {manifest['version']}",
                    url=url(k) + "/commit/" + commit)
    if k == "botw":
        try:
            r = jsonget(api + "/releases/latest")
        except HTTPError as exc:
            if exc.code != 404:
                raise
            releases = jsonget(api + "/releases?per_page=100")
            r = next(
                (
                    item
                    for item in releases
                    if not item.get("draft")
                    and re.fullmatch(r"v\d+\.\d+\.\d+-beta\.\d+", item.get("tag_name") or "")
                    and any(
                        _safe_asset_name(a.get("name"))
                        and fnmatch.fnmatchcase(a["name"], p["asset"])
                        for a in item.get("assets") or []
                    )
                ),
                None,
            )
            if r is None:
                raise ValueError(
                    "Нет номерной бета-версии Savage Wind для Linux x86-64"
                )
    else:
        r = jsonget(api + "/releases/latest")
    assets = r.get("assets") or []
    html_url = r.get("html_url")
    result = dict(
        version=r["tag_name"],
        notes=(r.get("body") or "")[:16000],
        url=html_url if _https_url(html_url) else url(k) + "/releases/tag/" + r["tag_name"],
    )
    if p["asset"] not in ("windows", "tag"):
        patterns = p["asset"] if isinstance(p["asset"], tuple) else (p["asset"],)
        a = next(
            (
                a
                for pattern in patterns
                for a in assets
                if _safe_asset_name(a.get("name"))
                and fnmatch.fnmatchcase(a["name"], pattern)
            ),
            None,
        )
        if not a:
            raise ValueError("В этом релизе отсутствует пакет Linux x86-64")
        download_url = a.get("browser_download_url")
        if not _https_url(download_url):
            raise ValueError("Invalid release asset URL")
        size = a.get("size", 0)
        if not isinstance(size, int) or size < 0:
            raise ValueError("Invalid release asset size")
        result.update(
            asset=download_url,
            file=a["name"],
            digest=a.get("digest"),
            size=size,
        )
    return result


def version(v):
    return v.removeprefix("v").split("+")[0]


def detect(k):
    p = PORTS[k]
    known = read("records", k)
    known_launch = known.get("launch") if isinstance(known, dict) else None
    if known_launch and Path(known_launch).is_file():
        return known
    if not p["launch"]:
        return {}
    launch = GAMES / p["launch"]
    folder = GAMES / p["folder"]
    if not launch.is_file():
        return {}
    v = ""
    marker_data = {}
    if p["marker"]:
        try:
            marker_data = json.loads((folder / p["marker"]).read_text(encoding="utf-8"))
            v = marker_data.get("release") or marker_data.get("version") or "неизвестна"
        except (OSError, json.JSONDecodeError, AttributeError):
            v = "неизвестна"
    elif k in ("olympus", "sparta", "sms"):
        src = folder / "port" if k == "sms" else GAMES / "library/gow-psp-native/src"
        cmd = (
            ["rev-parse", "HEAD"] if k == "sms" else ["describe", "--tags", "--always"]
        )
        try:
            v = subprocess.check_output(
                [_GIT, "-c", "core.fsmonitor=false", "-C", str(src), *cmd],
                text=True,
                timeout=5,
                stderr=subprocess.DEVNULL,
            ).strip()
        except (OSError, subprocess.SubprocessError):
            v = "неизвестна"
    else:
        rx = {
            "luigi": r"luigi-recompiled-([\d.]+)",
            "dusk": r"deck-dusklight-v([\d.]+)",
            "bb": r"bbport/([^/]+)/",
        }
        try:
            text = launch.read_text(encoding="utf-8", errors="replace")
        except OSError:
            text = ""
        m = re.search(rx[k], text) if k in rx else None
        v = m.group(1) if m else "неизвестна"
    config = {}
    if k == "sms":
        try:
            if "/linux-32/" in launch.read_text(encoding="utf-8", errors="replace"):
                config["arch"] = "32"
        except OSError:
            pass
    if k in ("totk", "astral") and isinstance(marker_data, dict) and marker_data.get("lang"):
        config["lang"] = marker_data["lang"]
    return dict(
        version=v, launch=str(launch), folder=str(folder), legacy=True, config=config
    )


def existing_id(k):
    # Match exact executable in Steam's binary KeyValues, read-only.
    import struct

    def obj(data, i, depth=0):
        if depth > 32:
            raise ValueError("VDF nesting too deep")
        out = {}
        while data[i] != 8:
            kind = data[i]
            end = data.index(0, i + 1)
            key = data[i + 1 : end].decode(errors="replace").lower()
            i = end + 1
            if kind == 0:
                value, i = obj(data, i, depth + 1)
            elif kind == 1:
                end = data.index(0, i)
                value = data[i:end].decode(errors="replace")
                i = end + 1
            elif kind == 2:
                value = struct.unpack_from("<I", data, i)[0]
                i += 4
            elif kind in (3, 4, 6):
                if i + 4 > len(data):
                    raise ValueError("truncated VDF")
                value = None
                i += 4
            elif kind == 5:
                # UTF-16LE NUL-terminated wide string
                j = i
                while j + 1 < len(data) and (data[j] != 0 or data[j + 1] != 0):
                    j += 2
                if j + 1 >= len(data):
                    raise ValueError("truncated VDF wstring")
                value = data[i:j].decode("utf-16-le", errors="replace")
                i = j + 2
            elif kind == 7:
                if i + 8 > len(data):
                    raise ValueError("truncated VDF")
                value = struct.unpack_from("<Q", data, i)[0]
                i += 8
            else:
                raise ValueError("unsupported VDF")
            out[key] = value
        return out, i + 1

    candidates = [ROOT / k / "launch.sh"]
    if PORTS[k]["launch"]:
        candidates.append(GAMES / PORTS[k]["launch"])
    want = set()
    for path in candidates:
        want.add(str(path))
        try:
            want.add(str(path.resolve()))
        except OSError:
            pass
    found = set()
    for f in (HOME / ".local/share/Steam/userdata").glob("*/config/shortcuts.vdf"):
        try:
            parsed = obj(f.read_bytes(), 0)[0]
            shortcuts = parsed.get("shortcuts")
            if not isinstance(shortcuts, dict):
                continue
            for s in shortcuts.values():
                if not isinstance(s, dict):
                    continue
                exe = s.get("exe")
                appid = s.get("appid")
                if not isinstance(exe, str) or appid is None:
                    continue
                raw_exe = exe.strip('"')
                if raw_exe in want:
                    found.add(appid)
                else:
                    try:
                        if str(Path(raw_exe).resolve()) in want:
                            found.add(appid)
                    except OSError:
                        pass
        except (OSError, struct.error, RecursionError, ValueError, KeyError, IndexError, TypeError):
            continue
    return sorted(found)
