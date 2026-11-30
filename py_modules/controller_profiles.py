"""Generate Steam Deck templates from the Valve gamepad template installed on this Deck."""
import re

from builders import atomic
from catalog import HOME, PORTS

# L4 and R4 supplement the native controller without taking over either stick or trigger.
GRIPS = {
    "botw": ("key_press M", "key_press TAB"),
    "totk": ("key_press Q", "key_press G"),
    "astral": ("xinput_button shoulder_left", "xinput_button shoulder_right"),
    "wind": ("key_press F1", "xinput_button SELECT"),
    "sky": ("xinput_button shoulder_left", "xinput_button JOYSTICK_RIGHT"),
    "dusk": ("xinput_button X", "xinput_button Y"),
    "luigi": ("key_press F1", "xinput_button shoulder_right"),
    "nebula": ("key_press F1", "xinput_button A"),
    "bb": ("xinput_button B", "xinput_button JOYSTICK_RIGHT"),
    "sms": ("key_press M", "xinput_button A"),
    "olympus": ("key_press U", "key_press O"),
    "sparta": ("key_press U", "key_press O"),
}


def prepare(k):
    if k not in GRIPS:
        raise ValueError("Unknown controller profile")
    templates = HOME / ".local/share/Steam/controller_base/templates"
    base = (templates / "controller_neptune_gamepad_joystick.vdf").read_text(encoding="utf-8-sig")
    title = "Port Workshop - " + PORTS[k]["name"]
    base, count = re.subn(r'("title"\s*)"#Title"', lambda m: m[1] + '"' + title + '"', base, count=1)
    if count != 1:
        raise ValueError("Unrecognized Steam Deck gamepad template")
    for grip, binding in zip(("left", "right"), GRIPS[k]):
        pattern = rf'("button_back_{grip}_upper"\s*\{{\s*"activators"\s*\{{\s*"Full_Press"\s*\{{\s*"bindings"\s*\{{)(\s*\}})'
        base, count = re.subn(pattern, lambda m: m[1] + '\n\t\t\t\t\t\t\t"binding"\t\t"' + binding + '"' + m[2], base)
        if count != 1:
            raise ValueError("Unrecognized Steam Deck grip mapping")
    name = f"port_workshop_{k}_neptune_v1.vdf"
    path = templates / name
    # Steam may have indexed this file. Keep its timestamp when the layout is unchanged.
    if not path.exists() or path.read_text(encoding="utf-8") != base:
        atomic(path, base)
    return "template://" + name
