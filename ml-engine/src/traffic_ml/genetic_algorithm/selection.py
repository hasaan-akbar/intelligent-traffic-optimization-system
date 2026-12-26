"""GA selection operator (Step 4): tournament selection."""

from __future__ import annotations

import random

from traffic_ml.genetic_algorithm.chromosome import Chromosome

DEFAULT_TOURNAMENT_K = 3


def tournament_select(
    population: list[Chromosome], rng: random.Random, k: int = DEFAULT_TOURNAMENT_K
) -> Chromosome:
    """Pick ``k`` random chromosomes and return the fittest of them.

    Every chromosome in ``population`` must already have a numeric
    ``fitness`` (i.e. the population has been evaluated).
    """
    if not population:
        raise ValueError("population must not be empty")
    k = min(k, len(population))
    contenders = rng.sample(population, k)
    return max(
        contenders, key=lambda c: c.fitness if c.fitness is not None else float("-inf")
    )