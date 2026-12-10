import json
import struct
import sys
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

ROOT_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT_DIR / "py_modules"))

import builders
import controller_profiles
import port_https
import storage
import worker


def _vdf_str(key, val):
    return b"\x01" + key.encode() + b"\x00" + val.encode() + b"\x00"


def _vdf_int(key, val):
    return b"\x02" + key.encode() + b"\x00" + struct.pack("<I", val)


def _vdf_map(key, body):
    return b"\x00" + key.encode() + b"\x00" + body + b"\x08"


class CoreFixesTest(unittest.TestCase):
    def test_open_https_rejects_non_https_and_downgrade_redirect(self):
        with self.assertRaises(ValueError):
            port_https.open_https("http://example.com/file", timeout=5)
        with self.assertRaises(ValueError):
            port_https.open_https("file:///etc/passwd", timeout=5)

        handler = port_https._StrictHTTPSRedirectHandler()
        with self.assertRaises(ValueError):
            handler.redirect_request(None, None, 302, "Found", {}, "http://example.com/downgrade")

    def test_storage_table_allowlist_and_corrupt_json(self):
        with tempfile.TemporaryDirectory() as tmp:
            data_dir = Path(tmp) / "data"
            with patch.object(storage, "DATA", data_dir):
                with self.assertRaises(ValueError):
                    storage.read("records; DROP TABLE jobs--", "wind")
                with self.assertRaises(ValueError):
                    storage.put("jobs", "wind", {})
                storage.put("settings", "test", {"ok": True})
                self.assertEqual(storage.read("settings", "test"), {"ok": True})
                with closing(storage.db()) as conn, conn:
                    conn.execute("INSERT OR REPLACE INTO settings VALUES (?,?)", ("broken", "{not-json"))
                self.assertEqual(storage.read("settings", "broken"), {})

    def test_release_handles_null_body_and_rejects_bad_assets(self):
        payload = {
            "tag_name": "v1.2.3",
            "body": None,
            "html_url": "https://github.com/ayozetr/bloodborne_linux/releases/tag/v1.2.3",
            "assets": [
                {
                    "name": "bbport-v1.2.3-x86_64.AppImage",
                    "browser_download_url": "https://github.com/ayozetr/bloodborne_linux/releases/download/v1.2.3/app.AppImage",
                    "size": 1024,
                    "digest": "sha256:" + "a" * 64,
                }
            ],
        }
        with patch.object(storage, "jsonget", return_value=payload):
            rel = storage.release("bb")
        self.assertEqual(rel["notes"], "")
        self.assertEqual(rel["version"], "v1.2.3")

        bad_payload = dict(
            payload,
            assets=[
                {
                    "name": "../evil-x86_64.AppImage",
                    "browser_download_url": "https://github.com/a/b",
                    "size": 10,
                }
            ],
        )
        with patch.object(storage, "jsonget", return_value=bad_payload):
            with self.assertRaises(ValueError):
                storage.release("bb")

    def test_existing_id_parses_extended_vdf_types(self):
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp)
            games = home / "games"
            root = games / "PortWorkshop"
            launch = root / "wind/launch.sh"
            launch.parent.mkdir(parents=True)
            launch.write_text("#!/bin/sh\n")

            vdf_dir = home / ".local/share/Steam/userdata/12345/config"
            vdf_dir.mkdir(parents=True)
            # Entry 0 has extra VDF types (3 float, 6 color, 7 uint64) + valid exe/appid
            entry0 = (
                b"\x03score\x00" + struct.pack("<f", 1.5)
                + b"\x06color\x00\x01\x02\x03\x04"
                + b"\x07bigid\x00" + struct.pack("<Q", 99)
                + _vdf_str("exe", f'"{launch}"')
                + _vdf_int("appid", 424242)
            )
            # Entry 1 is missing exe/appid and should be skipped without breaking Entry 0
            entry1 = _vdf_str("appname", "Broken")
            blob = _vdf_map("shortcuts", _vdf_map("0", entry0) + _vdf_map("1", entry1)) + b"\x08"
            (vdf_dir / "shortcuts.vdf").write_bytes(blob)

            with (
                patch.object(storage, "HOME", home),
                patch.object(storage, "GAMES", games),
                patch.object(storage, "ROOT", root),
            ):
                self.assertEqual(storage.existing_id("wind"), [424242])

    def test_version_key_ordering(self):
        self.assertEqual(worker._version_key("v1.0.0"), worker._version_key("1.0"))
        self.assertGreater(worker._version_key("1.0.0-beta.1"), worker._version_key("1.0.0-alpha.9"))
        self.assertGreater(worker._version_key("1.0.0"), worker._version_key("1.0.0-rc.1"))

    def test_worker_update_preserves_new_settings_and_old_dump(self):
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp)
            data_dir = home / "data"
            root = home / "games/PortWorkshop"
            folder = root / "wind/game"
            folder.mkdir(parents=True)
            launch = root / "wind/launch.sh"
            launch.write_text("#!/bin/sh\n")
            old_rec = {
                "version": "v1.0.0",
                "launch": str(launch),
                "folder": str(folder),
                "config": {"dir": "/saved/dump", "warm": "Vulkan"},
            }

            def fake_install(k, r, config, old, stage, rebuild):
                return {
                    "version": r["version"],
                    "launch": str(launch),
                    "folder": str(folder),
                    "config": dict(config),
                }

            with (
                patch.object(storage, "DATA", data_dir),
                patch.object(worker, "DATA", data_dir),
                patch.object(worker, "ROOT", root),
                patch.object(worker, "detect", return_value=old_rec),
                patch.object(worker, "existing_id", return_value=[100]),
                patch.object(worker, "release", return_value={"version": "v1.1.0", "notes": "ok"}),
                patch.object(worker, "install", side_effect=fake_install),
                patch.object(worker.game_files, "ensure_closed"),
            ):
                with closing(storage.db()) as conn, conn:
                    conn.execute(
                        "INSERT INTO jobs(num,game,action,status,old,new,note) VALUES (1,'wind','update','queued','','','')"
                    )
                worker.build(
                    {
                        "num": 1,
                        "game": "wind",
                        "action": "update",
                        "config": {"warm": "При игре"},
                        "inherited": [],
                    }
                )
                saved = storage.read("records", "wind")
                self.assertEqual(saved["config"]["warm"], "При игре")
                self.assertEqual(saved["config"]["dir"], "/saved/dump")

    def test_package_rejects_dot_and_missing_digest(self):
        with tempfile.TemporaryDirectory() as tmp:
            stage = Path(tmp)
            with self.assertRaises(ValueError):
                builders.package("wind", {"file": "..", "digest": "sha256:" + "a" * 64}, stage)
            with self.assertRaises(ValueError):
                builders.package("wind", {"file": "pkg.AppImage", "digest": ""}, stage)

    def test_totk_rebuild_rolls_back_marker_on_failure(self):
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp)
            root = home / "games/PortWorkshop"
            folder = root / "totk/game"
            folder.mkdir(parents=True)
            marker = folder / "totk-install.json"
            original = json.dumps({"steps": {"lift": True, "compile": True}, "inputs": {"base": "x"}})
            marker.write_text(original, encoding="utf-8")
            stage = root / "totk/builds/1-test"
            stage.mkdir(parents=True)
            old = {"version": "v1.0", "folder": str(folder), "launch": str(root / "totk/launch.sh"), "config": {}}

            with (
                patch.object(builders, "ROOT", root),
                patch.object(builders, "package", return_value=stage),
                patch.object(builders, "run", side_effect=RuntimeError("boom")),
            ):
                with self.assertRaises(RuntimeError):
                    builders.install("totk", {"version": "v1.0"}, {"lang": "ru"}, old, stage, rebuild=True)

            self.assertEqual(json.loads(marker.read_text(encoding="utf-8")), json.loads(original))

    def test_controller_profile_errors(self):
        with self.assertRaises(ValueError):
            controller_profiles.prepare("nonexistent")
        with tempfile.TemporaryDirectory() as tmp:
            templates = Path(tmp)
            with patch.object(controller_profiles, "TEMPLATES", templates):
                with self.assertRaises(ValueError):
                    controller_profiles.prepare("totk")


if __name__ == "__main__":
    unittest.main()
