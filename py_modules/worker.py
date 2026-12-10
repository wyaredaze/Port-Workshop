import fcntl
import json
import os
import re
import shutil
import sys
import tempfile
import traceback
from contextlib import ExitStack, closing, contextmanager
from pathlib import Path
from builders import inputs, install
from catalog import ROOT, PORTS
from storage import DATA, db, detect, put, release, version, existing_id
import game_files


def finish(num, status, note):
    with closing(db()) as c, c:
        c.execute("UPDATE jobs SET status=?,note=? WHERE num=?", (status, note, num))


def _version_key(v):
    match = re.fullmatch(r"(\d+(?:\.\d+)*)(.*)", version(v))
    if not match:
        return ()
    parts = [int(s) for s in match[1].split(".")]
    while len(parts) > 1 and parts[-1] == 0:
        parts.pop()
    suffix = match[2]
    pre = tuple(
        (0, int(tok)) if tok.isdigit() else (1, tok.lower())
        for tok in re.findall(r"\d+|[A-Za-z]+", suffix)
    )
    return (tuple(parts), not bool(suffix), pre)


def _path_under(path, parent):
    try:
        return Path(path).resolve().is_relative_to(Path(parent).resolve())
    except OSError:
        return False


def _prune_builds(store, record, current_stage):
    keep_refs = [Path(record["launch"])]
    if record.get("source_tree"):
        keep_refs.append(Path(record["source_tree"]))
    for entry in store.iterdir():
        if not entry.is_dir():
            continue
        if any(_path_under(ref, entry) for ref in keep_refs):
            continue
        if entry == current_stage and any(_path_under(ref, current_stage) for ref in keep_refs):
            continue
        shutil.rmtree(entry, ignore_errors=True)


def build(item):
    k = item["game"]
    num = item["num"]
    action = item["action"]
    old = detect(k)
    if action == "install" and old:
        raise ValueError("Игра уже установлена")
    if action != "install" and not old:
        raise ValueError("Установка больше не найдена")
    config = inputs(k, item["config"], old, updating=action == "update")
    r = release(k)
    put("checks", k, r)
    with closing(db()) as c, c:
        c.execute(
            "UPDATE jobs SET status='running',old=?,new=? WHERE num=?",
            (old.get("version", ""), r["version"], num),
        )
    if action == "update" and old and PORTS[k]["asset"] != "git":
        local, remote = _version_key(old["version"]), _version_key(r["version"])
        if local and remote and local > remote:
            finish(num, "current", "Установлена более новая версия")
            return
    if action == "update" and version(old["version"]) == version(r["version"]):
        finish(num, "current", "Уже актуально")
        return
    ids = old.get("ids") or existing_id(k)
    store = ROOT / k / "builds"
    store.mkdir(exist_ok=True, parents=True)
    stage = Path(tempfile.mkdtemp(prefix=f"{num}-", dir=store))
    try:
        if old:
            folder = Path(old["folder"])
            try:
                game_files.ensure_closed([folder, ROOT / k])
            except ValueError as exc:
                raise ValueError("Закрой запущенную игру перед пересборкой") from exc
            backup = stage / "before"
            for name in (
                "profile",
                "save",
                "ms0",
                "saves",
                "totk.ini",
                "astralchain.ini",
                "triforce_options.ini",
                "language.txt",
                "install.json",
                "totk-install.json",
                "astralchain-install.json",
            ):
                source = folder / name
                if source.exists():
                    backup.mkdir(exist_ok=True)
                    if source.is_dir():
                        shutil.copytree(source, backup / name, symlinks=True)
                    else:
                        shutil.copy2(source, backup / name)
        record = install(k, r, config, old, stage, action == "rebuild")
        record["config"].update(dict.fromkeys(item.get("inherited", []), "@console"))
        if action == "update":
            # Update-time inputs can omit the dump. Keep omitted fields from old config while preserving new settings.
            merged = dict(old.get("config", {}))
            for key, value in record["config"].items():
                if value or key not in merged:
                    merged[key] = value
            record["config"] = merged
        record.update(
            ids=ids,
            controls_pending=old.get("controls_pending", False),
            link_pending=not old
            or old["launch"] != record["launch"]
            or bool(old.get("link_pending")),
            notes=r["notes"],
        )
        with closing(db()) as c, c:
            c.execute(
                "INSERT OR REPLACE INTO records VALUES (?,?)", (k, json.dumps(record))
            )
            c.execute("UPDATE jobs SET status='done',note=? WHERE num=?", (r["notes"], num))
        _prune_builds(store, record, stage)
    except BaseException:
        shutil.rmtree(stage, ignore_errors=True)
        raise


@contextmanager
def inhibit_idle():
    # logind handles system idle. In Gaming Mode Steam also runs its own idle timer.
    with ExitStack() as cleanup:
        try:
            from gi.repository import Gio, GLib
        except ImportError as exc:
            print(f"Idle inhibitor unavailable: {exc}", file=sys.stderr, flush=True)
            yield
            return

        app = "Port Workshop"
        reason = "Processing the game build queue"
        try:
            system = Gio.bus_get_sync(Gio.BusType.SYSTEM, None)
            reply, descriptors = system.call_with_unix_fd_list_sync(
                "org.freedesktop.login1", "/org/freedesktop/login1",
                "org.freedesktop.login1.Manager", "Inhibit",
                GLib.Variant("(ssss)", ("idle", app, reason, "block")),
                GLib.VariantType.new("(h)"), Gio.DBusCallFlags.NONE, 5000, None, None,
            )
            cleanup.callback(os.close, descriptors.get(reply.unpack()[0]))
            del descriptors
        except (GLib.Error, OSError) as exc:
            print(f"System idle inhibitor unavailable: {exc}", file=sys.stderr, flush=True)

        try:
            session = Gio.bus_get_sync(Gio.BusType.SESSION, None)
            target = ("org.freedesktop.ScreenSaver", "/org/freedesktop/ScreenSaver",
                      "org.freedesktop.ScreenSaver")
            cookie = session.call_sync(
                *target, "Inhibit", GLib.Variant("(ss)", (app, reason)),
                GLib.VariantType.new("(u)"), Gio.DBusCallFlags.NONE, 5000, None,
            )
        except (GLib.Error, OSError) as exc:
            print(f"Session idle inhibitor unavailable: {exc}", file=sys.stderr, flush=True)
        else:
            def _uninhibit():
                try:
                    session.call_sync(
                        *target, "UnInhibit", cookie,
                        None, Gio.DBusCallFlags.NONE, 5000, None,
                    )
                except (GLib.Error, OSError):
                    pass

            cleanup.callback(_uninhibit)
        yield


def main():
    if os.geteuid() == 0:
        raise SystemExit("Запускай сборщик от пользователя Deck")
    lock = (DATA / "worker.lock").open("a")
    fcntl.flock(lock, fcntl.LOCK_EX)
    queue_path = Path(sys.argv[1])
    items = json.loads(queue_path.read_text(encoding="utf-8"))
    try:
        queue_path.unlink()
    except OSError:
        pass
    orig_out = os.dup(1)
    orig_err = os.dup(2)
    try:
        with inhibit_idle():
            for item in items:
                n = item["num"]
                try:
                    sys.stdout.flush()
                    sys.stderr.flush()
                    with (DATA / f"{n}.log").open("w", buffering=1, encoding="utf-8") as log:
                        # Capture native installers as well as Python output.
                        os.dup2(log.fileno(), 1)
                        os.dup2(log.fileno(), 2)
                        try:
                            build(item)
                        except Exception as e:
                            if not isinstance(e, ValueError):
                                traceback.print_exc()
                            print(e, flush=True)
                            finish(n, "error", str(e))
                        finally:
                            sys.stdout.flush()
                            sys.stderr.flush()
                            os.dup2(orig_out, 1)
                            os.dup2(orig_err, 2)
                except Exception as e:
                    finish(n, "error", str(e))
    except BaseException as e:
        for item in items:
            finish(item["num"], "error", str(e))
        raise
    finally:
        try:
            os.dup2(orig_out, 1)
            os.dup2(orig_err, 2)
        finally:
            os.close(orig_out)
            os.close(orig_err)


if __name__ == "__main__":
    main()
