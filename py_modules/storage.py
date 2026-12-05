import json
import re
import sqlite3
import subprocess
from contextlib import closing
from pathlib import Path
from urllib.request import Request
from port_https import open_https
from catalog import HOME, GAMES, ROOT, PORTS, url

DATA = HOME / ".local/share/port-workshop"


def db():
    DATA.mkdir(mode=0o700, parents=True, exist_ok=True)
    c = sqlite3.connect(DATA / "workshop.db", timeout=20)
    c.row_factory = sqlite3.Row
    c.executescript("""CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, value TEXT);
      CREATE TABLE IF NOT EXISTS settings(id TEXT PRIMARY KEY, value TEXT);
      CREATE TABLE IF NOT EXISTS checks(id TEXT PRIMARY KEY, value TEXT);
      CREATE TABLE IF NOT EXISTS jobs(num INTEGER PRIMARY KEY, game TEXT, action TEXT, status TEXT, old TEXT, new TEXT, note TEXT, stamp TEXT DEFAULT CURRENT_TIMESTAMP);""")
    return c


def read(table, k):
    with closing(db()) as c:
        row = c.execute(f"SELECT value FROM {table} WHERE id=?", (k,)).fetchone()
        return json.loads(row[0]) if row else {}


def put(table, k, obj):
    with closing(db()) as c, c:
        c.execute(f"INSERT OR REPLACE INTO {table} VALUES (?,?)", (k, json.dumps(obj)))


def records():
    with closing(db()) as c:
        return [
            dict(x) for x in c.execute("SELECT * FROM jobs ORDER BY num DESC LIMIT 100")
        ]


def jsonget(endpoint):
    with open_https(
        Request(endpoint, headers={"User-Agent": "PortWorkshop/0.1"}), timeout=25
    ) as res:
        return json.load(res)


def release(k):
    import fnmatch

    p = PORTS[k]
    api = (
        "https://codefloe.com/api/v1/repos/"
        if k == "sky"
        else "https://api.github.com/repos/"
    ) + p["repo"]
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
            comparison = jsonget(f"{api}/compare/{installed}...{commit}?per_page=1")
            if comparison["status"] in ("behind", "diverged"):
                return dict(version=installed, notes="Installed revision is outside the stable update path.",
                            url=url(k) + "/commit/" + installed)
        return dict(version=commit, notes=f"SMS Launcher {tag} · {manifest['version']}",
                    url=url(k) + "/commit/" + commit)
    if k == "botw":
        from urllib.error import HTTPError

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
                    if not item["draft"]
                    and re.fullmatch(r"v\d+\.\d+\.\d+-beta\.\d+", item["tag_name"])
                    and any(
                        fnmatch.fnmatchcase(a["name"], p["asset"])
                        for a in item["assets"]
                    )
                ),
                None,
            )
            if r is None:
                raise ValueError(
                    "Нет номерной бета-версии Savage Wind для Linux x86-64"
                )
    elif k == "sky":
        r = next(
            x
            for x in jsonget(api + "/releases")
            if not x.get("draft") and not x.get("prerelease")
        )
    else:
        r = jsonget(api + "/releases/latest")
    assets = r.get("assets", [])
    result = dict(
        version=r["tag_name"],
        notes=r.get("body", "")[:16000],
        url=r.get("html_url") or url(k) + "/releases/tag/" + r["tag_name"],
    )
    if p["asset"] not in ("windows", "tag"):
        patterns = p["asset"] if isinstance(p["asset"], tuple) else (p["asset"],)
        a = next(
            (a for pattern in patterns for a in assets if fnmatch.fnmatchcase(a["name"], pattern)),
            None,
        )
        if not a:
            raise ValueError("В этом релизе отсутствует пакет Linux x86-64")
        result.update(
            asset=a["browser_download_url"],
            file=a["name"],
            digest=a.get("digest"),
            size=a["size"],
        )
        if k == "sky":
            result["sums"] = next(
                a["browser_download_url"]
                for a in assets
                if a["name"] == "SHA256SUMS.txt"
            )
    return result


def version(v):
    return v.removeprefix("v").split("+")[0]


def detect(k):
    p = PORTS[k]
    known = read("records", k)
    if known and Path(known["launch"]).is_file():
        return known
    if not p["launch"]:
        return {}
    launch = GAMES / p["launch"]
    folder = GAMES / p["folder"]
    if not launch.is_file():
        return {}
    v = ""
    if p["marker"]:
        m = json.loads((folder / p["marker"]).read_text())
        v = m.get("release") or m["version"]
    elif k in ("olympus", "sparta", "sms"):
        src = folder / "port" if k == "sms" else GAMES / "library/gow-psp-native/src"
        cmd = (
            ["rev-parse", "HEAD"] if k == "sms" else ["describe", "--tags", "--always"]
        )
        v = subprocess.check_output(["git", "-C", src, *cmd], text=True).strip()
    else:
        rx = {
            "luigi": r"luigi-recompiled-([\d.]+)",
            "dusk": r"deck-dusklight-v([\d.]+)",
            "bb": r"bbport/([^/]+)/",
            "sky": r"Sky.Recomp-v([^/]+?)-linux",
        }
        m = re.search(rx[k], launch.read_text())
        v = m.group(1) if m else "неизвестна"
    config = {}
    if k == "sms" and "/linux-32/" in launch.read_text():
        config["arch"] = "32"
    if k in ("totk", "astral") and m.get("lang"):
        config["lang"] = m["lang"]
    return dict(
        version=v, launch=str(launch), folder=str(folder), legacy=True, config=config
    )


def existing_id(k):
    # Match exact executable in Steam's binary KeyValues, read-only.
    import struct

    def obj(data, i):
        out = {}
        while data[i] != 8:
            kind = data[i]
            end = data.index(0, i + 1)
            key = data[i + 1 : end].decode(errors="replace").lower()
            i = end + 1
            if kind == 0:
                value, i = obj(data, i)
            elif kind == 1:
                end = data.index(0, i)
                value = data[i:end].decode(errors="replace")
                i = end + 1
            elif kind == 2:
                value = struct.unpack_from("<I", data, i)[0]
                i += 4
            else:
                raise ValueError("unsupported VDF")
            out[key] = value
        return out, i + 1

    want = {str(ROOT / k / "launch.sh")}
    if PORTS[k]["launch"]:
        want.add(str(GAMES / PORTS[k]["launch"]))
    found = set()
    for f in (HOME / ".local/share/Steam/userdata").glob("*/config/shortcuts.vdf"):
        try:
            for s in obj(f.read_bytes(), 0)[0]["shortcuts"].values():
                if s["exe"].strip('"') in want:
                    found.add(s["appid"])
        except (ValueError, KeyError, IndexError, TypeError):
            continue
    return list(found)
