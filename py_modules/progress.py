import json
import re
from pathlib import Path

_MAX_READ_BYTES = 2 * 1024 * 1024

_STAGE_LABELS = {
    "read": "Чтение файлов",
    "lift": "Перевод кода",
    "compile": "Компиляция",
    "finish": "Сборка",
    "shaders": "Шейдеры",
    "copy": "Копирование",
    "build": "Сборка",
    "check": "Проверка файлов",
    "prepare": "Подготовка",
    "shapes": "Подготовка",
}

_AT_STAGE_RE = re.compile(r"^@@stage\s+(\S+)(?:\s+(.*))?$")
_AT_PROGRESS_RE = re.compile(r"^@@progress\s+(0(?:\.\d+)?|1(?:\.0+)?)$")
_AT_ETA_RE = re.compile(r"^@@eta\s+(\d+)$")
_PLAIN_PROGRESS_RE = re.compile(r"^progress\s+(0(?:\.\d+)?|1(?:\.0+)?)\s+(.+)$")
_CMAKE_PCT_RE = re.compile(r"^\[\s*(\d{1,3})%\]")
_VK_PREPARED_RE = re.compile(r"vk:\s+prepared\s+\d+\s+shader\s+programs")


def _clamp_pct(value):
    return max(0, min(100, int(value)))


def parse_log_progress(text):
    """Parse the latest structured progress from a build log.

    Returns dict(value=int, label=str, eta=int|None) or None if no progress markers exist.
    """
    if not text:
        return None

    stage = None
    shader_driver_phase = False
    value = None
    label = None
    eta = None

    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            continue

        if line.startswith("@@"):
            m = _AT_STAGE_RE.match(line)
            if m:
                stage = m.group(1)
                shader_driver_phase = False
                label = _STAGE_LABELS.get(stage, "Текущий этап")
                value = 0
                eta = None
                continue
            m = _AT_PROGRESS_RE.match(line)
            if m:
                value = _clamp_pct(round(float(m.group(1)) * 100))
                if stage == "shaders" and shader_driver_phase:
                    label = "Компиляция шейдеров"
                elif stage:
                    label = _STAGE_LABELS.get(stage, "Текущий этап")
                elif not label:
                    label = "Текущий этап"
                continue
            m = _AT_ETA_RE.match(line)
            if m:
                sec = int(m.group(1))
                eta = sec if sec > 0 else None
                continue

        if stage == "shaders" and _VK_PREPARED_RE.search(line):
            shader_driver_phase = True
            label = "Компиляция шейдеров"
            continue

        if line.startswith("{"):
            try:
                e = json.loads(line)
            except json.JSONDecodeError:
                e = None
            if isinstance(e, dict):
                if e.get("event") == "progress" and isinstance(e.get("percent"), (int, float)):
                    value = _clamp_pct(round(e["percent"]))
                    label = _STAGE_LABELS.get(e.get("stage"), "Подготовка")
                    eta = None
                    continue
                if (
                    e.get("type") == "progress"
                    and isinstance(e.get("done"), (int, float))
                    and isinstance(e.get("total"), (int, float))
                    and e["total"] > 0
                ):
                    value = _clamp_pct((100 * e["done"]) // e["total"])
                    step = e.get("step")
                    label = _STAGE_LABELS.get(step) or (step if isinstance(step, str) and step else "Текущий этап")
                    eta = None
                    continue

        m = _PLAIN_PROGRESS_RE.match(line)
        if m:
            value = _clamp_pct(round(float(m.group(1)) * 100))
            label = m.group(2).strip() or "Текущий этап"
            eta = None
            continue

        m = _CMAKE_PCT_RE.match(line)
        if m:
            value = _clamp_pct(int(m.group(1)))
            label = "Компиляция"
            eta = None
            continue

    if value is None:
        return None
    result = {"value": value, "label": label or "Текущий этап"}
    if eta is not None:
        result["eta"] = eta
    return result


def read_job_progress(path):
    p = Path(path)
    try:
        size = p.stat().st_size
    except OSError:
        return None
    if size <= 0:
        return None
    try:
        with p.open("rb") as f:
            if size > _MAX_READ_BYTES:
                f.seek(size - _MAX_READ_BYTES)
                f.readline()  # discard partial first line
            text = f.read().decode("utf-8", errors="replace")
    except OSError:
        return None
    return parse_log_progress(text)
