"""Safe, reusable filesystem helpers for ``traffic_ml``."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


def ensure_parent_dir(path: str | Path) -> Path:
    """Ensure the parent directory of ``path`` exists and return it as a ``Path``."""
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    return target


def read_json(path: str | Path) -> Any:
    """Read and parse a UTF-8 JSON file with clear error messages."""
    target = Path(path)
    if not target.is_file():
        raise FileNotFoundError(f"JSON file not found: {target}")
    try:
        return json.loads(target.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise ValueError(f"Invalid JSON in {target}: {exc}") from exc


def write_json(path: str | Path, data: Any, *, overwrite: bool = True, indent: int = 2) -> Path:
    """Serialize ``data`` to a UTF-8 JSON file, creating parent directories as needed."""
    target = Path(path)
    if target.exists() and not overwrite:
        raise FileExistsError(f"{target} already exists (use overwrite=True).")
    ensure_parent_dir(target)
    target.write_text(json.dumps(data, indent=indent), encoding="utf-8")
    return target
