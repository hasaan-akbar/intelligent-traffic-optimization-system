"""GA mutation operator (Step 4): per-gene Gaussian mutation."""

from __future__ import annotations

import random

from traffic_ml.genetic_algorithm.chromosome import Chromosome
from traffic_ml.genetic_algorithm.constraints import repair

DEFAULT_MUTATION_RATE = 0.15
DEFAULT_MUTATION_SIGMA = 5.0


def mutate(
    chromosome: Chromosome,
    rng: random.Random,
    mutation_rate: float = DEFAULT_MUTATION_RATE,
    sigma: float = DEFAULT_MUTATION_SIGMA,
) -> Chromosome:
    """Mutate ``chromosome`` in place and return it, genes kept in bounds.

    Each gene is independently perturbed by ``N(0, sigma)`` (rounded to
    the nearest second) with probability ``mutation_rate``; the result is
    clamped back into ``[MIN_GREEN_S, MAX_GREEN_S]`` via
    :func:`constraints.repair`.
    """
    if rng.random() < mutation_rate:
        chromosome.g_ns = round(chromosome.g_ns + rng.gauss(0, sigma))
    if rng.random() < mutation_rate:
        chromosome.g_ew = round(chromosome.g_ew + rng.gauss(0, sigma))
    repair(chromosome)
    chromosome.fitness = None  # genes changed: any cached fitness is stale
    return chromosome