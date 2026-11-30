import os
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py_modules"))
import game_files as files


class GameFilesTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        home = Path(temp.name)
        games = home / "games"
        root = games / "PortWorkshop"
        for key, path in dict(HOME=home, GAMES=games, ROOT=root, DATA=home / "data").items():
            self.enterContext(patch.object(files, key, path))
        self.game = root / "wind/game"
        self.save = self.game / "save"
        self.save.mkdir(parents=True)
        (self.save / "slot").write_text("before")
        self.record = {"folder": str(self.game)}
        self.source = home / "inputs/slot"
        self.source.parent.mkdir()
        self.source.write_text("after")

    def test_import_and_backup(self):
        backup = files.import_save("wind", self.record, self.save, self.source)
        self.assertEqual((self.save / "slot").read_text(), "after")
        self.assertEqual((Path(backup) / "slot").read_text(), "before")

    def test_folder_merge(self):
        (self.save / "other").touch()
        files.import_save("wind", self.record, self.save, self.source.parent)
        self.assertEqual((self.save / "slot").read_text(), "after")
        self.assertTrue((self.save / "other").exists())

    def test_reject_escape(self):
        (self.save / "link").symlink_to(self.source.parent)
        for dest in [self.save / "link", files.HOME]:
            with self.assertRaises(ValueError):
                files.import_save("wind", self.record, dest, self.source)

    def test_uninstall_then_restore_from_trash(self):
        trash = files.HOME / "trash"
        def move(args, check):
            self.assertEqual(args[:3], ["gio", "trash", "--"])
            shutil.move(args[-1], trash)
        with patch.object(files.subprocess, "run", side_effect=move):
            files.uninstall("wind", self.record)
        self.assertFalse(self.game.exists())
        self.assertTrue(self.source.exists())
        self.assertEqual((trash / "PortWorkshop/wind/game/save/slot").read_text(), "before")
        self.assertEqual(next((files.DATA / "save-backups").rglob("slot")).read_text(), "before")

    def test_failed_trash_restores_installation(self):
        with patch.object(files.subprocess, "run", side_effect=OSError), self.assertRaises(OSError):
            files.uninstall("wind", self.record)
        self.assertTrue(self.game.is_dir())
        self.assertEqual((self.save / "slot").read_text(), "before")


if __name__ == "__main__":
    unittest.main()
