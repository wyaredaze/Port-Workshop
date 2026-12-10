import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py_modules"))
import builders


class RebuildSourceTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.stage = self.root / "stage"
        self.stage.mkdir()
        self.old = {"folder": str(self.root), "launch": str(self.root / "launch.sh")}
        for name, value in [("ROOT", self.root), ("HOME", self.root)]:
            self.enterContext(patch.object(builders, name, value))
        self.enterContext(patch.object(builders, "package", return_value=self.stage))
        self.run_cmd = self.enterContext(patch.object(builders, "run"))

    def test_update_can_use_installed_data_after_source_is_removed(self):
        for path in ("exefs/main", "extracted/exefs/main", "extracted/skygame.so", "content/game.pak"):
            target = self.root / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.touch()
        (self.root / "romfs").mkdir()
        (self.root / ".triforce_exefs").mkdir()
        for game, key in (("totk", "base"), ("astral", "base"), ("botw", "dir"),
                          ("wind", "archive"), ("luigi", "disc"), ("nebula", "disc"),
                          ("triforce", "nup")):
            with self.subTest(game=game):
                config = {key: str(self.root / "removed")}
                old = dict(self.old, config=config)
                self.assertFalse(builders.inputs(game, config, old, updating=True)[key])
                for installed in ({}, old):
                    # BOTW and Triforce can also rebuild from their existing extracted copies.
                    if game in ("botw", "triforce") and installed:
                        continue
                    with self.assertRaises(ValueError):
                        builders.inputs(game, config, installed)

    def test_wind_source(self):
        (self.root / "bin").mkdir()
        (self.root / "bin/wwhd").touch()
        for config, rebuild, expected in [
            ({"dir": "/my dump"}, True, ["--game-dir", "/my dump"]),
            ({"archive": "/my.wua"}, True, ["--archive", "/my.wua"]),
            *[({"archive": f"/my.{ext}", "disc_key": "/disc", "common_key": "/common"},
               True, ["--image", f"/my.{ext}", "--disc-key", "/disc", "--common-key", "/common"])
              for ext in ("wux", "wud")],
            ({}, True, ["--repair"]),
            ({"dir": "/my dump"}, False, []),
        ]:
            with self.subTest(config=config, rebuild=rebuild):
                builders.install("wind", {"version": "test"}, dict(config, warm="При игре"), self.old, self.stage, rebuild)
                args = self.run_cmd.call_args.args[0]
                self.assertEqual(args[args.index("--no-shortcuts") + 1:], expected + ["--skip-shader-prebuild"])

    def test_encrypted_replacement_requires_keys(self):
        image = self.root / "game.wud"
        image.touch()
        with self.assertRaisesRegex(ValueError, "ключа"):
            builders.inputs("wind", {"archive": str(image)}, self.old)

    def test_botw_saved_folder_is_passed_on_rebuild(self):
        (self.stage / "AppRun").touch()
        main = self.root / "extracted/exefs/main"
        main.parent.mkdir(parents=True)
        main.touch()
        config = {"dir": "/selected"}
        builders.install("botw", {"version": "test"}, config, dict(self.old, config=config), self.stage, True)
        self.assertIn("/selected", self.run_cmd.call_args_list[0].args[0])

    def test_switch_reimport(self):
        for game, exe in [("totk", "totk"), ("astral", "astralchain")]:
            for supplied in (True, False):
                with self.subTest(game=game, supplied=supplied):
                    marker = self.root / builders.PORTS[game]["marker"]
                    marker.write_text(json.dumps({"steps": {"extract": {}, "compile": {}}, "inputs": {"base": {}}}))
                    (self.root / exe).touch()
                    config = {"base": "/base", "update": "/patch", "keys": "/keys"} if supplied else {}
                    builders.install(game, {"version": "test"}, config, self.old, self.stage, True)
                    state = json.loads(marker.read_text())
                    self.assertEqual("extract" in state["steps"], not supplied)
                    self.assertNotIn("compile", state["steps"])
                    args = self.run_cmd.call_args.args[0]
                    for key, path in config.items():
                        self.assertEqual(args[args.index("--" + key) + 1], path)

    def test_triforce_install_update_and_rebuild(self):
        (self.stage / "AppRun").touch()
        fresh_dir = self.root / "triforce/game"
        fresh_dir.mkdir(parents=True)
        (fresh_dir / "triforce").touch()
        nup = self.root / "oot.nup"
        nup.touch()
        # Fresh install with NUP
        builders.install("triforce", {"version": "v0.9.2-linux.1"}, {"nup": str(nup)}, {}, self.stage, False)
        args = self.run_cmd.call_args.args[0]
        self.assertEqual(args[1:], ["--cli", "--game", str(nup), "--out", fresh_dir])
        # Update using kept .triforce_exefs + romfs
        (self.root / "bin").mkdir()
        (self.root / "bin/triforce").touch()
        (self.root / ".triforce_exefs").mkdir()
        (self.root / "romfs").mkdir()
        builders.install("triforce", {"version": "v0.9.2-linux.1"}, {}, self.old, self.stage, False)
        args = self.run_cmd.call_args.args[0]
        self.assertEqual(args[1:], ["--cli", "--update", self.root])
        # Rebuild uses --clean
        builders.install("triforce", {"version": "v0.9.2-linux.1"}, {}, self.old, self.stage, True)
        args = self.run_cmd.call_args.args[0]
        self.assertEqual(args[1:], ["--cli", "--update", self.root, "--clean"])


if __name__ == "__main__":
    unittest.main()
