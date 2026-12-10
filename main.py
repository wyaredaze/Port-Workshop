import asyncio
import base64
import json
import os
import sys
import subprocess
from contextlib import closing
from pathlib import Path

MOD = Path(__file__).resolve().parent / "py_modules"
sys.path.insert(0, str(MOD))
from catalog import HOME, PORTS, FIELDS, url
from storage import DATA, db, read, put, detect, records, release, existing_id
from builders import inputs, atomic
import game_files
import controller_profiles
from progress import read_job_progress


def user_session_env():
    env = os.environ.copy()
    runtime = env.get("XDG_RUNTIME_DIR") or f"/run/user/{os.getuid()}"
    env["XDG_RUNTIME_DIR"] = runtime
    if not env.get("DBUS_SESSION_BUS_ADDRESS"):
        env["DBUS_SESSION_BUS_ADDRESS"] = f"unix:path={runtime}/bus"
    return env


_THUMB_CACHE = {}


def cover_thumbnail(path, mtime):
    key = (str(path), mtime)
    if key in _THUMB_CACHE:
        return _THUMB_CACHE[key]
    try:
        result = subprocess.run(
            [
                "/usr/bin/ffmpeg",
                "-nostdin",
                "-loglevel",
                "error",
                "-protocol_whitelist",
                "file,pipe",
                "-i",
                str(path),
                "-vf",
                "scale=80:112:force_original_aspect_ratio=increase,crop=80:112",
                "-frames:v",
                "1",
                "-threads",
                "1",
                "-c:v",
                "mjpeg",
                "-f",
                "image2pipe",
                "pipe:1",
            ],
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            timeout=5,
            check=True,
        )
        if not result.stdout:
            return ""
        encoded = "data:image/jpeg;base64," + base64.b64encode(result.stdout).decode()
        if len(_THUMB_CACHE) >= 96:
            _THUMB_CACHE.pop(next(iter(_THUMB_CACHE)))
        _THUMB_CACHE[key] = encoded
        return encoded
    except (OSError, subprocess.SubprocessError):
        return ""


def library_covers(ids):
    pictures = {}
    grids = list((HOME / ".local/share/Steam/userdata").glob("*/config/grid"))
    for key in dict.fromkeys(ids):
        if key not in PORTS:
            continue
        record = read("records", key)
        steam_ids = record.get("ids") or existing_id(key)
        for grid in grids:
            for appid in steam_ids:
                for ext in ("png", "jpg", "jpeg", "webp"):
                    path = grid / f"{int(appid)}p.{ext}"
                    if path.is_file():
                        thumb = cover_thumbnail(path, path.stat().st_mtime_ns)
                        if thumb:
                            pictures[key] = thumb
                            break
                if key in pictures:
                    break
            if key in pictures:
                break
    return pictures


CONSOLE_FIELDS = {"keys", "title_keys", "firmware", "common_key"}
INHERIT = "@console"


def console_paths():
    return read("settings", "console_files")


def build_config(k, raw, old, shared, updating=False):
    requested = {**old.get("config", {}), **(raw or {})}
    inherited = []
    for spec in PORTS[k]["inputs"]:
        key = spec.rstrip("?")
        if key not in CONSOLE_FIELDS or requested.get(key, INHERIT) != INHERIT:
            continue
        inherited.append(key)
        applicable = key != "common_key" or (requested.get("archive") or "").lower().endswith((".wud", ".wux"))
        if k == "botw" and not requested.get("base"):
            applicable = False
        requested[key] = shared.get(key, "") if applicable else ""
    return inputs(k, requested, old, updating), inherited


class Plugin:
    async def _main(self):
        self.lock = asyncio.Lock()
        retry = [
            k
            for k in PORTS
            if "CERTIFICATE_VERIFY_FAILED" in read("checks", k).get("error", "")
        ]
        if retry:
            await self.check(retry)

    def state(self):
        rows = []
        for k, p in PORTS.items():
            error = ""
            try:
                old = detect(k)
            except Exception as e:
                old = {}
                error = str(e)
            latest = read("checks", k)
            fields = []
            for spec in p["inputs"] + ["cover?"]:
                key = spec.rstrip("?")
                label, kind = FIELDS[key]
                if k == "totk" and key == "base":
                    label = "Базовая игра NSP/XCI/NSZ/XCZ"
                if k == "astral" and key == "update":
                    label = "Обновление 1.0.1 (NSP)"
                fields.append(
                    dict(key=key, label=label, kind=kind, optional=spec.endswith("?"))
                )
            rows.append(
                dict(
                    id=k,
                    title=p["name"],
                    repo=url(k),
                    installed=old.get("version", ""),
                    latest=latest.get("version", ""),
                    notes=latest.get("notes", ""),
                    error=error or latest.get("error", ""),
                    fields=fields,
                    config=old.get("config", {}),
                    menu_grip=k in controller_profiles.MENU_BINDINGS,
                    pending=old.get("link_pending", False),
                    supported=p["asset"] != "windows",
                )
            )
        history = records()
        for item in history:
            if item.get("status") == "running":
                item["progress"] = read_job_progress(DATA / f"{int(item['num'])}.log")
        return dict(games=rows, history=history, consoleFiles=console_paths(), removedLinks=read("settings", "removed_links"), home=str(HOME))

    async def set_console_file(self, key, value):
        if key not in CONSOLE_FIELDS:
            raise ValueError("Unknown console field")
        if value:
            path = Path(value)
            if not path.is_absolute() or not (path.is_dir() if FIELDS[key][1] == "folder" else path.is_file()):
                raise ValueError("Проверь путь: " + FIELDS[key][0])
        paths = console_paths()
        if value:
            paths[key] = str(path)
        else:
            paths.pop(key, None)
        put("settings", "console_files", paths)
        return True

    async def artwork(self, ids):
        return await asyncio.to_thread(library_covers, ids)

    async def snapshot(self):
        return await asyncio.to_thread(self.state)

    async def check(self, ids):
        async def one(k):
            try:
                put("checks", k, await asyncio.to_thread(release, k))
            except Exception as e:
                put("checks", k, dict(error=str(e)))

        await asyncio.gather(*(one(k) for k in dict.fromkeys(ids) if k in PORTS))
        return True

    async def save_config(self, k, values):
        if k not in PORTS:
            raise ValueError("Неизвестный порт")
        old = detect(k)
        if not old:
            raise ValueError("Порт ещё не установлен")
        resolved, inherited = build_config(k, values, old, console_paths())
        old["config"] = dict(resolved, **dict.fromkeys(inherited, INHERIT))
        put("records", k, old)
        return True

    async def game_management(self, k):
        if k not in PORTS or not (old := detect(k)):
            raise ValueError("Game is not installed")
        roots = game_files.save_roots(k, old)
        roots.sort(key=lambda path: not path.is_dir())
        return dict(saves=[str(path.resolve()) for path in roots], files=list(map(str, game_files.targets(k, old))))

    async def manage_files(self, k, action, target, source):
        if k not in PORTS or action not in ("import", "remove") or os.geteuid() == 0:
            raise ValueError("Invalid game file action")
        async with self.lock:
            def _prepare():
                with closing(db()) as conn:
                    if conn.execute("SELECT 1 FROM jobs WHERE status IN ('queued','running')").fetchone():
                        raise ValueError("Дождись завершения текущей очереди")
                old = detect(k)
                if not old:
                    raise ValueError("Game is not installed")
                paths = game_files.targets(k, old) + [Path(old["folder"]), Path(old["launch"])]
                game_files.ensure_closed([p.resolve() for p in paths])
                return old

            old = await asyncio.to_thread(_prepare)
            if action == "import":
                return await asyncio.to_thread(game_files.import_save, k, old, target, source)
            ids = await asyncio.to_thread(lambda: existing_id(k) or old.get("ids", []))
            await asyncio.to_thread(game_files.uninstall, k, old)
            with closing(db()) as conn, conn:
                conn.execute("BEGIN IMMEDIATE")
                conn.execute("DELETE FROM records WHERE id=?", (k,))
                row = conn.execute("SELECT value FROM settings WHERE id='removed_links'").fetchone()
                pending = json.loads(row[0]) if row else {}
                if ids:
                    pending[k] = ids
                    conn.execute("INSERT OR REPLACE INTO settings VALUES (?,?)", ("removed_links", json.dumps(pending)))
            return ids

    async def finish_removal(self, k):
        async with self.lock:
            pending = read("settings", "removed_links")
            pending.pop(k, None)
            put("settings", "removed_links", pending)
        return True

    async def enqueue(self, ids, action, config):
        if action not in ("install", "update", "rebuild") or not ids:
            raise ValueError("Выбери игру")
        if os.geteuid() == 0:
            raise ValueError("Плагину нужен обычный пользователь Decky")
        async with self.lock:
            with closing(db()) as c, c:
                c.execute("BEGIN IMMEDIATE")
                if c.execute(
                    "SELECT 1 FROM jobs WHERE status IN ('queued','running') LIMIT 1"
                ).fetchone():
                    raise ValueError("Дождись завершения текущей очереди")
                items = []
                for k in dict.fromkeys(ids):
                    if k not in PORTS or PORTS[k]["asset"] == "windows":
                        raise ValueError("Нет сборщика SteamOS")
                    if k in read("settings", "removed_links"):
                        raise ValueError("Finish removing the Steam shortcut in My games")
                    old = detect(k)
                    if bool(old) == (action == "install"):
                        raise ValueError(
                            "Режим установки не подходит: " + PORTS[k]["name"]
                        )
                    values, inherited = build_config(k, (config or {}).get(k) or {}, old, console_paths(), updating=action == "update")
                    cur = c.execute(
                        "INSERT INTO jobs(game,action,status,old,new,note) VALUES (?,?, 'queued',?,'','')",
                        (k, action, old.get("version", "")),
                    )
                    items.append(
                        dict(num=cur.lastrowid, game=k, action=action, config=values, inherited=inherited)
                    )
            path = DATA / f"queue-{items[0]['num']}.json"
            atomic(path, json.dumps(items))
            session_env = user_session_env()
            try:
                proc = await asyncio.create_subprocess_exec(
                    "systemd-run",
                    "--user",
                    "--collect",
                    "--setenv=HOME=" + str(HOME),
                    f"--unit=port-workshop-build-{items[0]['num']}",
                    "--setenv=DISPLAY=" + os.environ.get("DISPLAY", ":0"),
                    "--setenv=XDG_RUNTIME_DIR=" + session_env["XDG_RUNTIME_DIR"],
                    "/usr/bin/python3",
                    "-u",
                    str(MOD / "worker.py"),
                    str(path),
                    env=session_env,
                    stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.STDOUT,
                )
                msg, _ = await asyncio.wait_for(proc.communicate(), timeout=30)
                if proc.returncode:
                    raise RuntimeError(msg.decode(errors="replace"))
            except Exception as e:
                try:
                    path.unlink()
                except OSError:
                    pass
                with closing(db()) as c, c:
                    c.executemany(
                        "UPDATE jobs SET status='error',note=? WHERE num=?",
                        [(str(e), i["num"]) for i in items],
                    )
                raise
            return True

    async def log_tail(self, num):
        p = DATA / f"{int(num)}.log"
        if not p.exists():
            return ""
        with p.open("rb") as f:
            size = p.stat().st_size
            offset = max(0, size - 4000)
            f.seek(offset)
            raw = f.read()
            if offset > 0:
                # Skip leading UTF-8 continuation bytes so multibyte characters are not split.
                i = 0
                while i < len(raw) and (raw[i] & 0xC0) == 0x80:
                    i += 1
                raw = raw[i:]
            return raw.decode("utf-8", errors="replace")

    async def legacy_control_ids(self):
        result = {}
        for k in PORTS:
            if (controller_profiles.TEMPLATES / f"port_workshop_{k}_neptune_v1.vdf").is_file():
                old = detect(k)
                if old:
                    ids = old.get("ids") or existing_id(k)
                    if len(ids) == 1:
                        result[k] = ids[0]
        return result

    async def controller_profile(self, k):
        if k not in PORTS or not (old := detect(k)):
            raise ValueError("Game is not installed")
        return dict(url=controller_profiles.prepare(k), ids=old.get("ids") or existing_id(k))

    @staticmethod
    def _bundled_icon(k, r):
        folder = Path(r.get("folder", ""))
        launch_dir = Path(r.get("launch", "")).parent
        for candidate in (
            folder / f"{k}.png",
            folder / "icon.png",
            folder / "artwork" / "icon.png",
            launch_dir / "icon.png",
        ):
            if candidate.is_file():
                return candidate
        return None

    @staticmethod
    def _bundled_cover(r):
        folder = Path(r.get("folder", ""))
        for candidate in (
            folder / "artwork" / "portrait.jpg",
            folder / "artwork" / "portrait.png",
            folder / "artwork" / "cover.jpg",
            folder / "artwork" / "cover.png",
        ):
            if candidate.is_file():
                return candidate
        return None

    @staticmethod
    def _read_image_b64(path, strict=False):
        if not path or not path.is_file():
            return ""
        if path.stat().st_size > 12 * 1024 * 1024:
            if strict:
                raise ValueError("Обложка больше 12 МБ")
            return ""
        raw = path.read_bytes()
        if not raw.startswith((b"\x89PNG\r\n\x1a\n", b"\xff\xd8\xff")):
            if strict:
                raise ValueError("Нужна обложка PNG или JPEG")
            return ""
        return base64.b64encode(raw).decode()

    async def shortcut(self, k):
        r = read("records", k)
        if not r.get("link_pending"):
            return None
        cover = r["config"].get("cover")
        image = ""
        if cover:
            image = self._read_image_b64(Path(cover), strict=True)
        if not image:
            image = self._read_image_b64(self._bundled_cover(r))
        icon_path = self._bundled_icon(k, r)
        icon_image = self._read_image_b64(icon_path) if not image else ""
        return dict(
            title=PORTS[k]["name"],
            exe=r["launch"],
            ids=r.get("ids") or existing_id(k),
            cover=image,
            icon=str(icon_path) if icon_path else "",
            icon_image=icon_image,
            menu_grip=k in controller_profiles.MENU_BINDINGS,
            controls_pending=r.get("controls_pending", False),
            needs_cover=r.get("needs_cover", not bool(r.get("ids"))),
        )

    async def linked(self, k, appid, done):
        if k not in PORTS:
            return False
        async with self.lock:
            r = read("records", k)
            if not r or not r.get("launch"):
                return False
            r.setdefault("needs_cover", not bool(r.get("ids")))
            r.update(ids=[int(appid)], link_pending=not done, controls_pending=not done)
            put("records", k, r)
        return True

    async def recover(self):
        # Only mark interrupted jobs after checking active transient build units.
        async with self.lock:
            p = await asyncio.create_subprocess_exec(
                "systemctl",
                "--user",
                "list-units",
                "--type=service",
                "--state=activating,active,reloading",
                "--no-legend",
                "--no-pager",
                "port-workshop-build*.service",
                env=user_session_env(),
                stderr=asyncio.subprocess.PIPE,
                stdout=asyncio.subprocess.PIPE,
            )
            out, _ = await asyncio.wait_for(p.communicate(), timeout=15)
            if p.returncode == 0 and not out.strip():
                with closing(db()) as c, c:
                    c.execute(
                        "UPDATE jobs SET status='error',note='Сборка прервана. Доступен повтор.' WHERE status IN ('queued','running')"
                    )
        return True
