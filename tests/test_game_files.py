import shutil
import subprocess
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

    def test_reject_psp_parent_traversal_and_symlinks(self):
        psp_game = files.ROOT / "olympus/game"
        savedata = psp_game / "ms0/PSP/SAVEDATA"
        savedata.mkdir(parents=True)
        psp_record = {"folder": str(psp_game)}

        slot_dir = files.HOME / "psp_slot"
        slot_dir.mkdir()
        (slot_dir / "PARAM.SFO").write_text("sfo")
        (slot_dir / "DATA.BIN").write_text("save")

        # Valid PARAM.SFO subfolder import creates SAVEDATA/psp_slot
        files.import_save("olympus", psp_record, savedata, slot_dir)
        self.assertEqual((savedata / "psp_slot/DATA.BIN").read_text(), "save")

        # Source ending in /.. resolves to psp_slot (not ".."), staying inside SAVEDATA
        sub = slot_dir / "child"
        sub.mkdir()
        files.import_save("olympus", psp_record, savedata, sub / "..")
        self.assertTrue((savedata / "psp_slot").is_dir())
        self.assertFalse((psp_game / "ms0/PSP/DATA.BIN").exists())

        # Symlink inside source folder is rejected
        bad_dir = files.HOME / "bad_save"
        bad_dir.mkdir()
        (bad_dir / "evil").symlink_to(self.source)
        with self.assertRaises(ValueError):
            files.import_save("wind", self.record, self.save, bad_dir)

    def test_uninstall_moves_to_trash_and_backs_up_saves(self):
        trash = files.HOME / "trash"

        def move(args, **kwargs):
            self.assertEqual(args[1:3], ["trash", "--"])
            self.assertTrue(kwargs.get("check"))
            shutil.move(args[-1], trash)

        with patch.object(files.subprocess, "run", side_effect=move):
            files.uninstall("wind", self.record)
        self.assertFalse(self.game.exists())
        self.assertTrue(self.source.exists())
        self.assertEqual((trash / "PortWorkshop/wind/game/save/slot").read_text(), "before")
        self.assertEqual(next((files.DATA / "save-backups").rglob("slot")).read_text(), "before")

    def test_failed_trash_restores_installation(self):
        for exc in (OSError("gio missing"), subprocess.CalledProcessError(1, ["gio"])):
            with patch.object(files.subprocess, "run", side_effect=exc), self.assertRaises(type(exc)):
                files.uninstall("wind", self.record)
            self.assertTrue(self.game.is_dir())
            self.assertEqual((self.save / "slot").read_text(), "before")


if __name__ == "__main__":
    unittest.main()
