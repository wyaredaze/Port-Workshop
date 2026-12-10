"""Port-specific calls to upstream, unmodified tools. All processes run as the Deck user."""

import configparser
import hashlib
import json
import os
import re
import shlex
import shutil
import subprocess
import tarfile
import tempfile
from pathlib import Path
from urllib.request import Request
from port_https import open_https, user_agent
from catalog import GAMES, HOME, ROOT, PORTS, FIELDS, url


def atomic(path, text, mode=0o600):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_name = None
    try:
        with tempfile.NamedTemporaryFile(
            dir=path.parent, delete=False, mode="w", encoding="utf-8"
        ) as f:
            tmp_name = f.name
            f.write(text)
            f.flush()
            os.fsync(f.fileno())
        os.chmod(tmp_name, mode)
        os.replace(tmp_name, path)
        tmp_name = None
    finally:
        if tmp_name:
            try:
                os.unlink(tmp_name)
            except OSError:
                pass


def run(args, cwd=None, env=None):
    subprocess.run(
        [str(x) for x in args],
        cwd=cwd,
        check=True,
        env=dict(os.environ, **(env or {})),
        stdin=subprocess.DEVNULL,
    )


def checked_file(p):
    p = Path(p)
    if not p.is_file():
        raise ValueError("Нет ожидаемого файла: " + str(p))
    return p


def update_source_fields(k, installed):
    """Inputs consumed only by setup when the installed game data is available."""
    folder = Path(installed["folder"])
    if k in ("astral", "totk") and (folder / "exefs/main").is_file() and (folder / "romfs").is_dir():
        return ("base", "update", "keys")
    if k == "botw" and (folder / "extracted/exefs/main").is_file():
        return ("base", "patch", "keys", "title_keys", "dir")
    if k == "sky" and (folder / "extracted/skygame.so").is_file():
        return ("dir",)
    if k == "triforce" and (
        ((folder / ".triforce_exefs").is_dir() or (folder / ".hookshot_exefs").is_dir())
        and (folder / "romfs").is_dir()
    ):
        return ("nup", "dir")
    if k == "wind":
        return ("dir", "archive", "disc_key", "common_key")
    if k == "luigi" or (k == "nebula" and (folder / "content/game.pak").is_file()):
        return ("disc",)
    return ()


def inputs(k, raw, installed, updating=False):
    c = dict(installed.get("config", {}), **raw)
    if updating:
        c.update(dict.fromkeys(update_source_fields(k, installed), ""))
    for spec in PORTS[k]["inputs"] + ["cover?"]:
        key = spec.rstrip("?")
        label, kind = FIELDS[key]
        val = c.get(key, "")
        if isinstance(kind, list):
            if not val:
                c[key] = kind[0]
            elif val not in kind:
                raise ValueError(label)
        elif (
            k == "botw"
            and key == "dir"
            and installed
            and val == installed.get("config", {}).get("dir")
            and (Path(installed["folder"]) / "extracted/exefs/main").is_file()
            and not Path(val or "/nonexistent").is_dir()
        ):
            c[key] = ""
        elif (
            k == "triforce"
            and key in ("nup", "dir")
            and installed
            and val == installed.get("config", {}).get(key)
            and (
                (Path(installed["folder"]) / ".triforce_exefs").is_dir()
                or (Path(installed["folder"]) / ".hookshot_exefs").is_dir()
            )
            and (Path(installed["folder"]) / "romfs").is_dir()
            and not (
                Path(val or "/nonexistent").is_dir()
                if kind == "folder"
                else Path(val or "/nonexistent").is_file()
            )
        ):
            c[key] = ""
        elif val:
            path = Path(val).expanduser()
            if not path.is_absolute() or not (
                path.is_dir() if kind == "folder" else path.is_file()
            ):
                raise ValueError("Проверь путь: " + label)
            c[key] = str(path.resolve())
        elif not installed and not spec.endswith("?"):
            raise ValueError("Требуется: " + label)
    if k == "botw":
        base = c.get("base")
        if (base and c.get("dir")) or (not installed and not (base or c.get("dir"))):
            raise ValueError("Выбери файл NSP/XCI или папку с дампом игры")
        if base:
            if Path(base).suffix.lower() not in (".nsp", ".xci"):
                raise ValueError("Нужен файл игры NSP или XCI")
            if not c.get("keys"):
                raise ValueError("Требуется: Файл prod.keys")
            if c.get("patch") and Path(c["patch"]).suffix.lower() != ".nsp":
                raise ValueError("Требуется обновление в формате NSP")
    if k == "botw" and c.get("dir"):
        source = Path(c["dir"])
        if not (
            (source / "exefs/main").is_file()
            and (source / "romfs/System/Version.txt").is_file()
        ):
            raise ValueError(
                "Нужна папка Switch-дампа 1.9.0 с exefs/main и romfs/System/Version.txt"
            )
    if k in ("sms", "luigi", "nebula") and c.get("disc") and Path(c["disc"]).suffix.lower() in (".iso", ".gcm"):
        with Path(c["disc"]).open("rb") as stream:
            header = stream.read(8)
        if k == "sms":
            supported = ("GMSE01",)
        elif k == "nebula":
            supported = ("RMGE01", "RMGP01", "RMGJ01")
        else:
            supported = ({"USA": "GLME01", "PAL": "GLMP01", "JPN": "GLMJ01"}[c.get("region", "USA")],)
        if len(header) < 8 or header[:6].decode("ascii", errors="replace") not in supported or header[7] != 0:
            raise ValueError(f"{PORTS[k]['name']}: {', '.join(supported)} (Rev 0)")
    if k in ("astral", "totk") and (c.get("base") or c.get("update")):
        for field in ("base", "update", "keys"):
            if not c.get(field):
                raise ValueError("Требуется: " + FIELDS[field][0])
    if k == "astral" and c.get("update") and Path(c["update"]).suffix.lower() != ".nsp":
        raise ValueError("Требуется обновление в формате NSP")
    if k == "wind" and c.get("archive") and Path(c["archive"]).suffix.lower() not in (".wua", ".wux", ".wud"):
        raise ValueError("Требуется WUA, WUX или WUD")
    if k == "wind" and c.get("dir"):
        source = Path(c["dir"])
        checked_file(source / "code/cking.rpx")
        checked_file(source / "meta/meta.xml")
        if not (source / "content").is_dir():
            raise ValueError("Нужна папка с code, content и meta")
    if k == "sky" and c.get("dir"):
        source = Path(c["dir"])
        for name in ("main", "sdk", "subsdk0", "subsdk1"):
            checked_file(source / "exefs" / name)
        if not ((source / "romfs.bin").is_file() or (source / "romfs").is_dir()):
            raise ValueError("Нужен файл romfs.bin или папка romfs")
    if k == "bb" and c.get("dir"):
        checked_file(Path(c["dir"]) / "eboot.bin")
    if k == "triforce":
        if (c.get("nup") and c.get("dir")) or (not installed and not (c.get("nup") or c.get("dir"))):
            raise ValueError("Выбери файл NUP или папку с дампом игры")
        if c.get("nup") and Path(c["nup"]).suffix.lower() != ".nup":
            raise ValueError("Требуется файл в формате NUP")
        if c.get("dir"):
            source = Path(c["dir"])
            if not ((source / "exefs").is_dir() and (source / "romfs").is_dir()):
                raise ValueError("Нужна папка с exefs и romfs")
    if k == "wind":
        if (c.get("dir") and c.get("archive")) or (not installed and not (c.get("dir") or c.get("archive"))):
            raise ValueError("Выбери папку игры или один WUA/WUX/WUD")
        if (c.get("archive") or "").lower().endswith((".wux", ".wud")) and not (
            c.get("disc_key") and c.get("common_key")
        ):
            raise ValueError("Для WUX/WUD нужны оба ключа")
    return c


def package(k, r, stage):
    if r["file"] in (".", "..") or not re.fullmatch(r"[\w.+-]+", r["file"]):
        raise ValueError("Недопустимое имя пакета")
    archive = stage / r["file"]
    digest = r.get("digest") or ""
    if not digest and r.get("sums"):
        with open_https(r["sums"], timeout=30) as f:
            lines = f.read(1024 * 1024).decode().splitlines()
        digest = next(
            (
                s.split()[0]
                for s in lines
                if len(s.split()) == 2 and s.split()[1].lstrip("*") == archive.name
            ),
            "",
        )
    digest = digest.removeprefix("sha256:")
    if not re.fullmatch("[0-9a-fA-F]{64}", digest):
        raise ValueError("У релиза отсутствует SHA-256")
    print("Загрузка " + archive.name, flush=True)
    with (
        open_https(
            Request(r["asset"], headers={"User-Agent": user_agent()}), timeout=90
        ) as response,
        archive.open("wb") as f,
    ):
        shutil.copyfileobj(response, f)
    with archive.open("rb") as f:
        h = hashlib.sha256()
        for block in iter(lambda: f.read(1024 * 1024), b""):
            h.update(block)
    if h.hexdigest() != digest.lower():
        raise ValueError("SHA-256 пакета не совпадает")
    if archive.suffix == ".AppImage":
        archive.chmod(0o755)
        if k == "bb":
            return archive
        run([archive, "--appimage-extract"], stage)
        return stage / "squashfs-root"
    with tarfile.open(archive) as tar:
        tar.extractall(stage, filter="data")
    found = next(
        stage.rglob("install.sh" if k == "nebula" else "LuigisMansionRecompiled.sh"),
        None,
    )
    if found is None:
        raise ValueError("В архиве отсутствует установщик")
    return found.parent


def source_build(k, r, stage, c, old, folder, updating):
    src = stage / "src"
    ref = r["version"]
    if not re.fullmatch(r"[A-Za-z0-9._-]+", ref) or ref.startswith("-"):
        raise ValueError("Некорректная версия")
    previous = Path(old.get("source_tree", "/nonexistent"))
    if updating and "source_tree" not in old:
        # Managed launchers from earlier plugin versions record the checkout as their cwd.
        for line in Path(old["launch"]).read_text().splitlines():
            if line.startswith("cd "):
                parts = shlex.split(line)
                if len(parts) == 2:
                    previous = Path(parts[1])
                break
    if updating and previous.name == "src" and previous.parent.parent == stage.parent and (previous / ".git").is_dir():
        # Keep the playable build intact. All managed builds use /src inside Podman.
        run(["cp", "-a", "--reflink=auto", previous, src])
    else:
        run(["git", "init", "-q", src])
        run(["git", "remote", "add", "origin", url(k) + ".git"], src)
    run(["git", "fetch", "--depth=1", "origin", ref], src)
    run(["git", "checkout", "--force", "--detach", "FETCH_HEAD"], src)
    if old and k == "sms":
        legacy = GAMES / "sunshine-native/port"
        if legacy.is_dir() and (src / "decomp-patches").is_dir():
            for patch in (legacy / "decomp-patches").glob("*.patch"):
                if not (src / "decomp-patches" / patch.name).exists():
                    shutil.copy2(patch, src / "decomp-patches")
    disc = Path(c.get("disc") or (GAMES / "library" / k / "disc.iso"))
    if k == "sms" and old and not c.get("disc"):
        disc = GAMES / "sunshine-native/russian/files"
    if k in ("olympus", "sparta") and old and not c.get("disc"):
        disc = GAMES / "library" / k / "disc.iso"
    if not disc.exists():
        raise ValueError("Укажи исходный диск в настройках игры")
    buildctx = Path(__file__).parent / "toolchain"
    image = "localhost/port-workshop-build:1"
    run(["podman", "build", "-q", "-t", image, buildctx])

    def _mount(host_path, target_path, readonly=False):
        escaped = str(host_path).replace('"', '""')
        spec = f'type=bind,"src={escaped}",dst={target_path}'
        return spec + (",readonly" if readonly else "")

    container = [
        "podman",
        "run",
        "--rm",
        "--userns=keep-id",
        "--mount",
        _mount(src, "/src"),
        "--mount",
        _mount(disc, "/input/disc", readonly=True),
        "-w",
        "/src",
        image,
    ]
    if k == "sms":
        arch = c.get("arch", "64")
        run(
            container
            + ["env", "SMS_ARCH=" + arch, "SMS_STANDALONE=0", "JOBS=4", "./build.sh"]
            + ([] if disc.is_dir() else ["/input/disc"])
        )
        exe = checked_file(src / f"build/linux-{arch}/sms")
        env = {"SMS_SAVE_DIR": str(folder / "saves/card-a")}
        if old and (folder / "native-settings.txt").is_file():
            env.update(
                SMS_SETTINGS=str(folder / "native-settings.txt"),
                SMS_CLOSE_CAMERA_CSTICK="1",
                SMS_TEXTURE_PACKS=str(folder / "henriko-4k"),
                SMS_HD_CUTSCENES=str(folder / "port/mods/hd-cutscenes"),
            )
        return [exe, disc], env, src
    run(
        container
        + [
            "cmake",
            "-G",
            "Ninja",
            "-B",
            "build/tools",
            "-DGOW_TOOLS_ONLY=ON",
            "-DCMAKE_BUILD_TYPE=Release",
        ]
    )
    run(container + ["cmake", "--build", "build/tools", "--target", "gow_disc", "-j4"])
    out = subprocess.check_output(
        container + ["build/tools/gow_disc", "--disc", "/input/disc", "--id"], text=True
    )
    ids = re.findall(r"U[A-Z]{3}\d{5}", out)
    if not ids:
        raise ValueError("Сборщик не определил ID диска PSP")
    allowed = ("UCUS98653", "UCES00842") if k == "olympus" else ("UCUS98737", "UCES01401", "UCES01473")
    if ids[-1] not in allowed:
        raise ValueError(f"{PORTS[k]['name']}: {ids[-1]} (expected {', '.join(allowed)})")
    game = ids[-1] + "_full"
    base = "UCUS98653" if k == "olympus" else "UCUS98737"
    gen = "build/gen/" + game
    (src / gen).mkdir(parents=True, exist_ok=True)
    run(
        container
        + [
            "build/tools/gow_disc",
            "--disc",
            "/input/disc",
            "--decrypt-eboot",
            gen + "/EBOOT.BIN",
        ]
    )
    run(
        container
        + [
            "python3",
            "-I",
            "recomp/recomp.py",
            "--elf",
            gen + "/EBOOT.BIN",
            "--ghidra",
            f"re/out/recomp/{base}_EBOOT.BIN.recomp.json",
            "--nids",
            "re/out/psp_nids_ppsspp.tsv",
            "--out",
            gen,
            "--difftest",
            "0",
            "--boot",
            "0",
            "--all",
        ]
    )
    run(
        container
        + [
            "cmake",
            "-G",
            "Ninja",
            "-B",
            "build/game",
            "-DCMAKE_BUILD_TYPE=Release",
            "-DGAME=" + game,
            "-DSDL_UNIX_CONSOLE_BUILD=ON",
        ]
    )
    run(container + ["cmake", "--build", "build/game", "--target", "gow_rt", "-j4"])
    (folder / "ms0").mkdir(exist_ok=True)
    args = [
        checked_file(src / "build/game" / ("gow_rt_" + game)),
        "--image",
        checked_file(src / gen / "image.bin"),
        "--boot",
        "--disc",
        disc,
        "--ms0",
        folder / "ms0",
        "--window",
        "--fullscreen",
        "--renderer",
        "gpu",
        "--gpu-driver",
        "vulkan",
        "--res-scale",
        c["scale"],
    ]
    if (folder / "deck-prompts").is_dir():
        args += ["--texture-pack", folder / "deck-prompts"]
    return args + ["--language", "ru" if k == "sparta" else "en"], {}, src


def unpack_botw(config, work):
    name = "nsromexefs-x86_64-unknown-linux-gnu.tar.gz"
    url = "https://github.com/SirEdmundiumRockwell/nsromexefs/releases/download/v0.1.1/" + name
    archive = work / name
    with open_https(url, timeout=90) as response, archive.open("wb") as target:
        shutil.copyfileobj(response, target)
    with archive.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != "916ad18e34bcb3c418a2ce929391d55c03f9a349c65245dbbb79494a0af37fad":
            raise ValueError("SHA-256 пакета не совпадает")
    tool = work / "nsromexefs"
    with tarfile.open(archive) as tar:
        member = tar.getmember("./nsromexefs")
        if not member.isfile():
            raise ValueError("Некорректный архив nsromexefs")
        with tar.extractfile(member) as stream, tool.open("wb") as target:
            shutil.copyfileobj(stream, target)
    tool.chmod(0o700)
    out = work / "dump"
    args = [tool, "dump", config["base"], "--version", "1.9.0"]
    if config.get("patch"):
        args.append(config["patch"])
    args.extend(["-o", out, "-k", config["keys"]])
    if config.get("title_keys"):
        args.extend(["-k", config["title_keys"]])
    result = subprocess.run(args, cwd=work, stdin=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True, errors="replace")
    if result.returncode:
        print(result.stderr, flush=True)
        if "version" in result.stderr.lower() and "1.9.0" in result.stderr:
            raise ValueError("Добавь NSP обновления Breath of the Wild 1.9.0")
        raise ValueError("Не удалось распаковать дамп. Проверь файлы игры и ключи в журнале сборщика.")
    if not (out / "exefs/main").is_file() or not (out / "romfs/System/Version.txt").is_file():
        raise ValueError("Дамп должен содержать Breath of the Wild для Nintendo Switch")
    return out


def install(k, r, c, old, stage, rebuild=False):
    root = ROOT / k
    folder = Path(old.get("folder", root / "game"))
    folder.mkdir(parents=True, exist_ok=True)
    flags = []
    env = {}
    cwd = folder
    updating = bool(old) and not rebuild
    if PORTS[k]["asset"] in ("git", "tag"):
        args, env, cwd = source_build(k, r, stage, c, old, folder, updating)
    else:
        pkg = package(k, r, stage)
        if k == "botw":
            app = checked_file(pkg / "AppRun")
            env = {"SAVAGEWIND_DATA_ROOT": str(folder)}
            # The upstream setup accepts no source to rebuild the installed copy.
            source = c.get("dir")
            use_source = source and (
                not old
                or rebuild
                or source != old.get("config", {}).get("dir")
                or not (folder / "extracted/exefs/main").is_file()
            )
            if c.get("base") and not (updating and (folder / "extracted/exefs/main").is_file()):
                with tempfile.TemporaryDirectory(dir=stage) as tmp:
                    dump = unpack_botw(c, Path(tmp))
                    run([app, "setup", dump, "--json"], folder, env)
                # Savage Wind keeps its own extracted copy for future builds.
                c = {**c, **dict.fromkeys(("base", "patch", "keys", "title_keys"), "")}
            else:
                run(
                    [app, "setup", *([source] if use_source else []), "--json"], folder, env
                )
            run([app, "status", "--json"], folder, env)
            args = [app, "run"]
        elif k in ("totk", "astral"):
            for key in ("base", "update", "keys", "firmware", "lang"):
                if c.get(key):
                    flags += ["--" + key, c[key]]
            command = (
                [pkg / "AppRun"] if k == "astral" else [pkg / "python/bin/python3"]
            )
            previous_marker = None
            marker = folder / PORTS[k]["marker"]
            if rebuild and marker.is_file():
                state = json.loads(marker.read_text(encoding="utf-8"))
                previous_marker = stage / "previous-install.json"
                shutil.copy2(marker, previous_marker)
                steps = ["lift", "compile", "prepare"]
                # The upstream cache can skip a newly selected base when the update is unchanged.
                if c.get("base") and c.get("update") and c.get("keys"):
                    steps.append("extract")
                    state["inputs"] = {}
                if isinstance(state.get("steps"), dict):
                    for step in steps:
                        state["steps"].pop(step, None)
                atomic(marker, json.dumps(state))
            try:
                run(command + ["-m", "installer", "--dest", folder, *flags], pkg)
            except BaseException:
                if previous_marker and previous_marker.is_file():
                    atomic(marker, previous_marker.read_text(encoding="utf-8"))
                raise
            args = [checked_file(folder / ("astralchain" if k == "astral" else "totk"))]
        elif k == "wind":
            if updating:
                flags = []
            elif old and not (c.get("dir") or c.get("archive")):
                flags = ["--repair"]
            elif c.get("dir"):
                flags = ["--game-dir", c["dir"]]
            elif c["archive"].lower().endswith(".wua"):
                flags = ["--archive", c["archive"]]
            else:
                flags = [
                    "--image",
                    c["archive"],
                    "--disc-key",
                    c["disc_key"],
                    "--common-key",
                    c["common_key"],
                ]
            if c["warm"] == "При игре":
                flags += ["--skip-shader-prebuild"]
            elif not updating:
                cache = HOME / ".config/wwhd/shader-prebuild"
                cache.mkdir(parents=True, exist_ok=True)
                (cache / "rebuild.request").touch()
            run(
                [
                    "python3",
                    pkg / "tools/installer/setup.py",
                    "--app-dir",
                    pkg,
                    "--data-dir",
                    folder,
                    "--yes",
                    "--no-launch",
                    "--no-shortcuts",
                    *flags,
                ],
                pkg,
            )
            args = [
                checked_file(folder / "bin/wwhd"),
                "--game",
                folder / "game",
                "--save",
                folder / "save",
            ]
        elif k == "sky":
            target = folder / "extracted"
            target.mkdir(exist_ok=True)
            source = c.get("dir", "")
            if updating and (target / "skygame.so").is_file() or source and Path(source).resolve() == target.resolve():
                source = ""
            env = {"LARECOMP_DATA_ROOT": str(folder)}
            previous = target / "skygame.so.id"
            if rebuild and previous.exists():
                shutil.copy2(previous, stage / "previous-game-id")
                previous.unlink()
            subprocess.run(
                [pkg / "AppRun", target],
                cwd=folder,
                env=dict(
                    os.environ,
                    **env,
                    LARECOMP_LAUNCHER_EXTRACT=source,
                    LARECOMP_NO_UPDATE_CHECK="1",
                ),
                check=True,
            )
            log = folder / "skyrecomp.log"
            if not log.exists() or " -> READY" not in log.read_text(errors="replace"):
                raise ValueError("SkyRecomp: проверь skyrecomp.log")
            checked_file(target / "skygame.so")
            args = [pkg / "AppRun", "--play", target]
        elif k == "nebula":
            if (
                rebuild
                and not c.get("disc")
                and (GAMES / "library/galaxy/disc.wbfs").exists()
            ):
                c["disc"] = str(GAMES / "library/galaxy/disc.wbfs")
            run(
                ["sh", pkg / "install.sh", "--yes", "--portable", folder]
                + (["--disc", c["disc"]] if c.get("disc") and not (updating and (folder / "content/game.pak").is_file()) else []),
                pkg,
            )
            args = [checked_file(folder / "nebula-launch")]
        elif k == "dusk":
            args = [pkg / "AppRun", "--backend", "vulkan"]
            if c.get("disc"):
                args.append(c["disc"])
        elif k == "luigi":
            shell = checked_file(pkg / "LuigisMansionRecompiled.sh")
            if rebuild and not c.get("disc"):
                ini = configparser.ConfigParser()
                ini.read(HOME / ".config/Luigi's Mansion Recompiled/install.ini")
                for region, field in (
                    ("USA", "us_disc"),
                    ("PAL", "pal_disc"),
                    ("JPN", "jpn_disc"),
                ):
                    if ini.get("install", field, fallback=""):
                        c["disc"] = ini["install"][field]
                        c["region"] = region
                        break
            if c.get("disc") and not updating:
                reg = {"USA": "--us-disc", "PAL": "--pal-disc", "JPN": "--jpn-disc"}[
                    c["region"]
                ]
                run(
                    [shell, "--setup", "--setup-auto", reg, c["disc"]],
                    pkg,
                    {"LM_QUIT_AFTER": "2"},
                )
                code = {"USA": "GLME01", "PAL": "GLMP01", "JPN": "GLMJ01"}[c["region"]]
                checked_file(
                    HOME
                    / ".local/share/Luigi's Mansion Recompiled/game"
                    / code
                    / "module.so"
                )
            args = [shell, "--fullscreen"]
            cwd = pkg
        elif k == "bb":
            if c.get("dir"):
                checked_file(Path(c["dir"]) / "eboot.bin")
                path = HOME / ".config/bbport-launcher/settings.json"
                conf = json.loads(path.read_text()) if path.exists() else {}
                conf["game_dir"] = c["dir"]
                atomic(path, json.dumps(conf, ensure_ascii=False, indent=2))
            env = {
                "BB_DECK_DESKTOP_INPUT": "1",
                "BB_POOL_WATCH": "1",
                "BB_WRITE_LOG": "1",
            }
            args = [pkg, "--play"]
        elif k == "triforce":
            app = checked_file(pkg / "AppRun")
            source = c.get("nup") or c.get("dir")
            has_kept = (
                ((folder / ".triforce_exefs").is_dir() or (folder / ".hookshot_exefs").is_dir())
                and (folder / "romfs").is_dir()
            )
            if source and (not updating or not has_kept):
                cmd = [app, "--cli", "--game", source, "--out", folder]
            elif has_kept:
                cmd = [app, "--cli", "--update", folder]
            else:
                raise ValueError("Выбери файл NUP или папку с дампом игры")
            if rebuild:
                cmd.append("--clean")
            run(cmd, folder)
            exe = next(
                (
                    p
                    for p in (
                        folder / "bin/triforce",
                        folder / "triforce",
                        folder / "bin/hookshot",
                        folder / "hookshot",
                    )
                    if p.is_file()
                ),
                None,
            )
            if not exe:
                raise ValueError("Нет ожидаемого файла: " + str(folder / "triforce"))
            env = {
                "HOOKSHOT_NO_UPDATE_CHECK": "1",
                "HOS_LOG_FILE": "1",
            }
            args = [exe]
    # Existing Deck wrappers may configure gyro, translation, and injected input fixes.
    # In-place installers publish to precisely the target used by these wrappers.
    unchanged = old and k in ("totk", "astral", "wind", "nebula")
    launch = Path(old["launch"]) if unchanged else root / "launch.sh"
    if not unchanged:
        lines = [
            "#!/bin/sh",
            "set -eu",
            "unset LD_LIBRARY_PATH LD_PRELOAD",
            "cd " + shlex.quote(str(cwd)),
        ]
        if old and k == "sky":
            lines += [
                line
                for line in Path(old["launch"]).read_text().splitlines()
                if line.startswith("export SDL_")
            ]
        if k == "sms" and old and (folder / "lib").is_dir() and c.get("arch") == "32":
            env["LD_LIBRARY_PATH"] = str(folder / "lib")
        lines += ["export " + key + "=" + shlex.quote(val) for key, val in env.items()]
        lines += ["exec " + shlex.join(list(map(str, args))) + ' "$@"']
        atomic(launch, "\n".join(lines) + "\n", 0o755)
    record = dict(version=r["version"], launch=str(launch), folder=str(folder), config=c)
    if PORTS[k]["asset"] in ("git", "tag"):
        record["source_tree"] = str(stage / "src")
    return record
