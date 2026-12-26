"""Shared pytest helpers for the ``traffic_ml`` test suite."""

from __future__ import annotations

import pytest

from traffic_ml.config import resolve_sumo_binary


def sumo_available() -> bool:
    """Return True if both ``traci`` and the SUMO binary are available."""
    try:
        import traci  # noqa: F401

        resolve_sumo_binary()
        return True
    except Exception:
        return False


requires_sumo = pytest.mark.skipif(
    not sumo_available(), reason="SUMO/traci not available"
)
