import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py_modules"))
import controller_profiles as profiles


class ControllerProfileTest(unittest.TestCase):
    def test_only_menu_binding_changes(self):
        template = ('"controller_mappings" { "title" "#Title" '
                    '"button_back_left_upper" { "activators" { "Full_Press" { "bindings" { } } } } '
                    '"button_back_right_upper" { "activators" { "Full_Press" { "bindings" { } } } } }')
        with tempfile.TemporaryDirectory() as folder, patch.object(profiles, "TEMPLATES", Path(folder)):
            stock = "controller_neptune_gamepad_joystick.vdf"
            (Path(folder) / stock).write_text(template)
            self.assertEqual(set(profiles.PORTS) - set(profiles.MENU_BINDINGS), {"olympus", "sparta"})
            for key in profiles.PORTS:
                name = profiles.prepare(key).removeprefix("template://")
                if key not in profiles.MENU_BINDINGS:
                    self.assertEqual(name, stock)
                    continue
                text = (Path(folder) / name).read_text()
                left, right = text.split('"button_back_right_upper"')
                self.assertEqual(text.count('"binding"'), 1)
                self.assertIn('"' + profiles.MENU_BINDINGS[key] + '"', left)
                self.assertNotIn('"binding"', right)
            self.assertEqual(profiles.MENU_BINDINGS["sms"], "xinput_button Y")
