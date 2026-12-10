import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "py_modules"))

from progress import parse_log_progress, read_job_progress


class ProgressTest(unittest.TestCase):
    def test_triforce_compile_stage_and_eta(self):
        log = """
Загрузка Triforce-v0.9.2-linux.1-x86_64.AppImage
@@stage read Reading your game files
@@stage lift Translating the game to PC code
@@progress 0.960
@@stage compile Compiling
@@plan 316 316
@@eta 840
@@progress 0.421
@@eta 495
"""
        self.assertEqual(
            parse_log_progress(log),
            {"value": 42, "label": "Компиляция", "eta": 495},
        )

    def test_triforce_shaders_two_subphases(self):
        log = """
@@stage compile Compiling
@@eta 12
@@progress 1.000
@@eta 0
@@stage finish Putting the game folder together
@@stage shaders Preparing shaders
@@progress 0.299
@@progress 0.000
[hos host] vk: prepared 38809 shader programs (46592 new, 75 failed) in 608.6 s
@@progress 0.024
"""
        self.assertEqual(
            parse_log_progress(log),
            {"value": 2, "label": "Компиляция шейдеров"},
        )

    def test_json_type_progress_astral_and_totk(self):
        log = """
{"type": "progress", "t": 1.71, "step": "check", "phase": "verify_romfs", "done": 500, "total": 1000, "unit": "bytes"}
{"type": "progress", "t": 1709.3, "step": "prepare", "phase": "translate", "done": 45479, "total": 46671, "unit": "shaders"}
"""
        self.assertEqual(
            parse_log_progress(log),
            {"value": 97, "label": "Подготовка"},
        )

    def test_json_event_progress(self):
        log = '{"event": "progress", "stage": "shaders", "percent": 68.4}\n'
        self.assertEqual(
            parse_log_progress(log),
            {"value": 68, "label": "Шейдеры"},
        )

    def test_cmake_percentage(self):
        log = """
[  0%] Building CXX object foo.cpp.o
[ 63%] Building CXX object bar.cpp.o
"""
        self.assertEqual(
            parse_log_progress(log),
            {"value": 63, "label": "Компиляция"},
        )

    def test_plain_progress_and_file_reading(self):
        self.assertIsNone(
            parse_log_progress("Загрузка Bloodborne-bbport-x86_64.AppImage\n")
        )
        self.assertEqual(
            parse_log_progress("progress 0.75 Подготовка данных\n"),
            {"value": 75, "label": "Подготовка данных"},
        )
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "8.log"
            p.write_text(
                "@@stage lift Translating\n" + ("@@progress 0.123\n" * 400),
                encoding="utf-8",
            )
            self.assertEqual(
                read_job_progress(p),
                {"value": 12, "label": "Перевод кода"},
            )
            self.assertIsNone(read_job_progress(Path(tmp) / "missing.log"))


if __name__ == "__main__":
    unittest.main()
