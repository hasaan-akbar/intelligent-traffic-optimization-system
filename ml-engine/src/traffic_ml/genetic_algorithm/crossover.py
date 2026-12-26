"""GA crossover operator (Step 4): uniform per-gene crossover."""

from __future__ import annotations

import random

from traffic_ml.genetic_algorithm.chromosome import Chromosome

DEFAULT_CROSSOVER_RATE = 0.8


def crossover(
    parent_a: Chromosome,
    parent_b: Chromosome,
    rng: random.Random,
    crossover_rate: float = DEFAULT_CROSSOVER_RATE,
) -> tuple[Chromosome, Chromosome]:
    """Uniform crossover: each gene independently comes from either parent.

    With probability ``1 - crossover_rate`` the parents are returned
    unchanged (as copies), which keeps good solutions intact some of the
    time without needing a separate "no crossover" branch at the caller.
    """
    child_a = parent_a.copy()
    child_b = parent_b.copy()
    if rng.random() >= crossover_rate:
        return child_a, child_b

    if rng.random() < 0.5:
        child_a.g_ns, child_b.g_ns = parent_b.g_ns, parent_a.g_ns
    if rng.random() < 0.5:
        child_a.g_ew, child_b.g_ew = parent_b.g_ew, parent_a.g_ew
    return child_a, child_b