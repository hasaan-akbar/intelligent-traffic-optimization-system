"""Centralized logging configuration for ``traffic_ml`` scripts and modules."""

from __future__ import annotations

import logging

DEFAULT_LOG_FORMAT = "%(asctime)s | %(levelname)-8s | %(name)s | %(message)s"
_HANDLER_MARKER = "_traffic_ml_handler"


def configure_logging(
    level: int | str = logging.INFO,
    fmt: str = DEFAULT_LOG_FORMAT,
    logger_name: str | None = None,
) -> logging.Logger:
    """Configure a logger without attaching duplicate handlers.

    Calling this function multiple times updates the logger level instead of
    appending extra stream handlers.
    """
    target_logger = logging.getLogger(logger_name)
    numeric_level = _resolve_level(level)
    target_logger.setLevel(numeric_level)

    has_existing = any(getattr(h, _HANDLER_MARKER, False) for h in target_logger.handlers)
    if not has_existing and not target_logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter(fmt))
        setattr(handler, _HANDLER_MARKER, True)
        target_logger.addHandler(handler)
    else:
        for handler in target_logger.handlers:
            if getattr(handler, _HANDLER_MARKER, False):
                handler.setFormatter(logging.Formatter(fmt))

    return target_logger


def _resolve_level(level: int | str) -> int:
    if isinstance(level, int):
        return level
    resolved = logging.getLevelName(level.upper())
    if not isinstance(resolved, int):
        raise ValueError(f"Unknown logging level: {level!r}")
    return resolved
