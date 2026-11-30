import fcntl
import json
import os
import re
import shutil
import sys
import tempfile
from contextlib import closing
from pathlib import Path
from builders import inputs, install
from catalog import ROOT, PORTS
from storage import DATA, db, detect, put, release, version, existing_id


def finish(num, status, note):
    with closing(db()) as c, c:
        c.execute("UPDATE jobs SET status=?,note=? WHERE num=?", (status, note, num))


def build(item):
    k = item["game"]
    num = item["num"]
    action = item["action"]
    old = detect(k)
    if action == "install" and old:
        raise ValueError("Игра уже установлена")
    if action != "install" and not old:
        raise ValueError("Установка больше не найдена")
    config = inputs(k, item["config"], old)
    r = release(k)
    put("checks", k, r)
    with closing(db()) as c, c:
        c.execute(
            "UPDATE jobs SET status='running',old=?,new=? WHERE num=?",
            (old.get("version", ""), r["version"], num),
        )
    if old and PORTS[k]["asset"] != "git":

        def number(v):
            match = re.fullmatch(r"(\d+(?:\.\d+)*)(.*)", version(v))
            if not match:
                return ()
            parts = tuple(int(s) for s in match[1].split("."))
            return (
                parts,
                not bool(match[2]),
                tuple(int(s) for s in re.findall(r"\d+", match[2])),
            )

        local, remote = number(old["version"]), number(r["version"])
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
    if old:
        folder = Path(old["folder"])
        for proc in Path("/proc").glob("[0-9]*/exe"):
            try:
                executable = proc.resolve(strict=True)
            except (OSError, RuntimeError):
                continue
            if executable.is_relative_to(folder.resolve()) or executable.is_relative_to(
                (ROOT / k).resolve()
            ):
                raise ValueError("Закрой запущенную игру перед пересборкой")
        backup = stage / "before"
        for name in (
            "profile",
            "save",
            "ms0",
            "saves",
            "totk.ini",
            "astralchain.ini",
            "skyrecomp.ini",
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


def main():
    if os.geteuid() == 0:
        raise SystemExit("Запускай сборщик от пользователя Deck")
    lock = (DATA / "worker.lock").open("a")
    fcntl.flock(lock, fcntl.LOCK_EX)
    items = json.loads(Path(sys.argv[1]).read_text())
    for item in items:
        n = item["num"]
        try:
            with (DATA / f"{n}.log").open("w", buffering=1) as log:
                # Capture native installers as well as Python output.
                os.dup2(log.fileno(), 1)
                os.dup2(log.fileno(), 2)
                build(item)
        except Exception as e:
            print(e, flush=True)
            finish(n, "error", str(e))


if __name__ == "__main__":
    main()
