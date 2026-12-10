"""Create a Decky install ZIP from an allowlist; never scan HOME or game directories."""

import json
import os
import re
import tempfile
from pathlib import Path
import zipfile

root = Path(__file__).resolve().parent
files = [
    "package.json",
    "plugin.json",
    "main.py",
    "README.md",
    "README.ru.md",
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
for dirname in ["py_modules", "src", "licenses"]:
    for p in (root / dirname).rglob("*"):
        if p.is_symlink() or not p.is_file():
            continue
        rel = p.relative_to(root)
        if (
            "__pycache__" in rel.parts
            or any(part.startswith(".") for part in rel.parts)
            or p.suffix in (".pyc", ".pyo")
            or not p.resolve().is_relative_to(root)
        ):
            continue
        files.append(rel.as_posix())
version = json.loads((root / "package.json").read_text(encoding="utf-8"))["version"]
if not re.fullmatch(r"\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?", version):
    raise ValueError(f"Invalid plugin version: {version}")
target = root / f"PortWorkshop-{version}.zip"
tmp_fd, tmp_name = tempfile.mkstemp(prefix=".PortWorkshop-", suffix=".zip", dir=root)
os.close(tmp_fd)
try:
    with zipfile.ZipFile(tmp_name, "w", zipfile.ZIP_DEFLATED) as out:
        for name in sorted(set(files)):
            src = root / name
            if src.is_symlink() or not src.resolve().is_relative_to(root):
                raise ValueError(f"Refusing to package symlink outside repo: {name}")
            out.write(src, "PortWorkshop/" + name)
    os.replace(tmp_name, target)
except BaseException:
    try:
        os.unlink(tmp_name)
    except OSError:
        pass
    raise
