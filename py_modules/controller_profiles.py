"""Generate Steam Deck templates from the Valve gamepad template installed on this Deck."""
import re

from builders import atomic
from catalog import HOME, PORTS

MENU_BINDINGS = {
    "astral": "key_press F1",
    "bb": "key_press INSERT",
    "botw": "key_press F1",
    "dusk": "key_press F1",
    "luigi": "key_press F1",
    "nebula": "key_press F1",
    "sms": "xinput_button Y",  # GameCube Y opens Settings from the pause screen.
    "totk": "key_press F1",
    "triforce": "key_press F1",
    "wind": "key_press F1",
}
TEMPLATES = HOME / ".local/share/Steam/controller_base/templates"


def _escape_vdf(value):
    return value.replace("\\", "\\\\").replace('"', '\\"').replace("\n", " ").replace("\r", " ")


def prepare(k):
    if k not in PORTS:
        raise ValueError("Unknown controller profile")
    if k not in MENU_BINDINGS:
        return "template://controller_neptune_gamepad_joystick.vdf"
    templates = TEMPLATES
    template_path = templates / "controller_neptune_gamepad_joystick.vdf"
    if not template_path.is_file():
        raise ValueError("Steam Deck gamepad template not found")
    base = template_path.read_text(encoding="utf-8-sig")
    title = _escape_vdf("Port Workshop - " + PORTS[k]["name"])
    base, count = re.subn(r'("title"\s*)"#Title"', lambda m: m[1] + '"' + title + '"', base, count=1)
    if count != 1:
        raise ValueError("Unrecognized Steam Deck gamepad template")
    binding = _escape_vdf(MENU_BINDINGS[k])
    pattern = r'("button_back_left_upper"\s*\{\s*"activators"\s*\{\s*"Full_Press"\s*\{\s*"bindings"\s*\{)(\s*\})'
    base, count = re.subn(pattern, lambda m: m[1] + '\n\t\t\t\t\t\t\t"binding"\t\t"' + binding + '"' + m[2], base)
    if count != 1:
        raise ValueError("Unrecognized Steam Deck grip mapping")
    name = f"port_workshop_{k}_neptune_v2.vdf"
    path = templates / name
    if path.is_symlink():
        raise ValueError("Unexpected symlink in Steam controller templates")
    # Steam may have indexed this file. Keep its timestamp when the layout is unchanged.
    current = None
    if path.exists():
        try:
            current = path.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            current = None
    if current != base:
        atomic(path, base)
    return "template://" + name
