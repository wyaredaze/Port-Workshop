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


def prepare(k):
    if k not in PORTS:
        raise ValueError("Unknown controller profile")
    if k not in MENU_BINDINGS:
        return "template://controller_neptune_gamepad_joystick.vdf"
    templates = TEMPLATES
    base = (templates / "controller_neptune_gamepad_joystick.vdf").read_text(encoding="utf-8-sig")
    title = "Port Workshop - " + PORTS[k]["name"]
    base, count = re.subn(r'("title"\s*)"#Title"', lambda m: m[1] + '"' + title + '"', base, count=1)
    if count != 1:
        raise ValueError("Unrecognized Steam Deck gamepad template")
    pattern = r'("button_back_left_upper"\s*\{\s*"activators"\s*\{\s*"Full_Press"\s*\{\s*"bindings"\s*\{)(\s*\})'
    base, count = re.subn(pattern, lambda m: m[1] + '\n\t\t\t\t\t\t\t"binding"\t\t"' + MENU_BINDINGS[k] + '"' + m[2], base)
    if count != 1:
        raise ValueError("Unrecognized Steam Deck grip mapping")
    name = f"port_workshop_{k}_neptune_v2.vdf"
    path = templates / name
    # Steam may have indexed this file. Keep its timestamp when the layout is unchanged.
    if not path.exists() or path.read_text(encoding="utf-8") != base:
        atomic(path, base)
    return "template://" + name
