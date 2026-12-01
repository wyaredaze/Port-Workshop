"""Create a Decky install ZIP from an allowlist; never scan HOME or game directories."""

import json
from pathlib import Path
import zipfile

root = Path(__file__).resolve().parent
files = [
    "package.json",
    "plugin.json",
    "main.py",
    "README.md",
    "README.ru.md",
    "docs/workshop-coop.webp",
    "docs/request-a-port.md",
    "docs/request-a-port.ru.md",
    "LICENSE",
    "THIRD_PARTY.md",
    "dist/index.js",
    "dist/index.js.map",
    "package-lock.json",
    "tsconfig.json",
    "rollup.config.js",
    ".npmrc",
    "package_plugin.py",
]
for dirname in ["py_modules", "src", "licenses", "docs/screenshots"]:
    files.extend(
        str(p.relative_to(root))
        for p in (root / dirname).rglob("*")
        if p.is_file() and "__pycache__" not in p.parts and not p.name.startswith(".")
    )
version = json.loads((root / "package.json").read_text())["version"]
with zipfile.ZipFile(root / f"PortWorkshop-{version}.zip", "w", zipfile.ZIP_DEFLATED) as out:
    for name in sorted(files):
        out.write(root / name, "PortWorkshop/" + name)
