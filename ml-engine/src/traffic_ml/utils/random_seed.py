"""Deterministic random-number generator helpers for ``traffic_ml``."""

from __future__ import annotations

import random


def make_rng(seed: int | None = None) -> random.Random:
    """Return an isolated ``random.Random`` instance.

    Using an isolated instance avoids mutating Python's global ``random``
    state and keeps independent experiment runs deterministic when seeded.
    """
    if seed is not None and (isinstance(seed, bool) or not isinstance(seed, int)):
        raise TypeError("seed must be an integer or None")
    return random.Random(seed)


def seed_global_rng(seed: int) -> None:
    """Seed global Python (and NumPy, if installed) RNGs for script-level runs.

    This helper is opt-in and does not affect independently injected
    ``random.Random`` instances.
    """
    if isinstance(seed, bool) or not isinstance(seed, int):
        raise TypeError("seed must be an integer")
    random.seed(seed)
    try:
        import numpy as np

        np.random.seed(seed)
    except ImportError:
        pass
