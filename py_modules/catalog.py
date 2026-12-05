from pathlib import Path

HOME = Path.home()
GAMES = HOME / "games"
ROOT = GAMES / "PortWorkshop"
# Fields describe input to the upstream installer. Optional inputs end in "?".
FIELDS = {
    "disc": ("Образ диска", "file"),
    "base": ("Базовый дамп NSP/XCI", "file"),
    "update": ("Обновление игры NSP/NSZ", "file"),
    "patch": ("Обновление 1.9.0 (NSP)", "file"),
    "title_keys": ("Файл title.keys", "file"),
    "keys": ("Файл prod.keys", "file"),
    "firmware": ("Каталог прошивки для шрифтов", "folder"),
    "dir": ("Подготовленная папка игры", "folder"),
    "archive": ("Архив WUA или образ WUX/WUD", "file"),
    "disc_key": ("Ключ диска WUX/WUD", "file"),
    "common_key": ("Общий ключ Wii U для WUX/WUD", "file"),
    "cover": ("Своя обложка PNG/JPEG", "file"),
    "lang": ("Язык игры", ["ru", "en-US", "de", "fr", "ja"]),
    "warm": ("Подготовка шейдеров", ["Vulkan", "При игре"]),
    "arch": ("Архитектура", ["64", "32"]),
    "region": ("Регион диска", ["USA", "PAL", "JPN"]),
    "id": ("Версия диска PSP", []),
    "scale": ("Масштаб рендера", ["3", "2", "1"]),
}


def entry(name, repo, asset, inputs, folder, launch, marker=None):
    return dict(
        name=name,
        repo=repo,
        asset=asset,
        inputs=inputs.split(),
        folder=folder,
        launch=launch,
        marker=marker,
    )


PORTS = {
    "botw": entry(
        "Zelda · Breath of the Wild",
        "Revivedx/SavageWindRecomp",
        "Savage_Wind-*-x86_64.AppImage",
        "dir? base? patch? keys? title_keys?",
        "PortWorkshop/botw/game",
        "",
    ),
    "totk": entry(
        "Zelda · Tears of the Kingdom",
        "valentderah/totk-pc-recomp",
        ("TotK-Setup-*-x86_64.AppImage", "TotK-Setup-*-x86_64-pgo.AppImage"),
        "base update keys firmware? lang",
        "totk",
        "totk/totk",
        "totk-install.json",
    ),
    "astral": entry(
        "Astral Chain",
        "captainj-sparrow/astral-chain-pc-recomp",
        "Astral-Chain-Setup-*-x86_64.AppImage",
        "base update keys lang",
        "astral-chain",
        "library/astral/launch.sh",
        "astralchain-install.json",
    ),
    "wind": entry(
        "Zelda · The Wind Waker HD",
        "ZeldaWWHDRecomp/ZeldaWWHDRecomp",
        "WindWakerHD-*-linux-x86_64.AppImage",
        "dir? archive? disc_key? common_key? warm",
        "wwhd-native",
        "library/wind/native.sh",
        "install.json",
    ),
    "sky": entry(
        "Zelda · Skyward Sword HD",
        "Apolinario/SkyRecomp",
        "*linux-x86_64.AppImage",
        "dir",
        "skyward-sword-hd",
        "library/sky/launch.sh",
    ),
    "dusk": entry(
        "Zelda · Twilight Princess",
        "TwilitRealm/dusklight",
        "Dusklight-*-linux-x86_64.AppImage",
        "disc",
        "library/twilight",
        "library/twilight/native.sh",
    ),
    "luigi": entry(
        "Luigi’s Mansion",
        "rob646464/luigis-mansion-recompiled",
        "*linux-x86_64.tar.gz",
        "disc region",
        "library/luigi",
        "library/luigi/native.sh",
    ),
    "nebula": entry(
        "Super Mario Galaxy · Nebula",
        "keepvaibin/nebula",
        "*Linux-x64.tar.gz",
        "disc",
        "nebula",
        "nebula/nebula-launch",
        "current.json",
    ),
    "bb": entry(
        "Bloodborne",
        "ayozetr/bloodborne_linux",
        "*x86_64.AppImage",
        "dir",
        "bloodborne",
        "bloodborne/launch.sh",
    ),
    "sms": entry(
        "Super Mario Sunshine",
        "chasem-dev/sms-pc-port",
        "git",
        "disc arch",
        "sunshine-native",
        "sunshine-native/launch.sh",
    ),
    "olympus": entry(
        "God of War · Chains of Olympus",
        "DrummingBird1/gow-psp-recomp",
        "tag",
        "disc scale",
        "library/olympus-native",
        "library/olympus-native/launch.sh",
    ),
    "sparta": entry(
        "God of War · Ghost of Sparta",
        "DrummingBird1/gow-psp-recomp",
        "tag",
        "disc scale",
        "library/sparta-native",
        "library/sparta-native/launch.sh",
    ),
}


def url(k):
    return ("https://codefloe.com/" if k == "sky" else "https://github.com/") + PORTS[
        k
    ]["repo"]
