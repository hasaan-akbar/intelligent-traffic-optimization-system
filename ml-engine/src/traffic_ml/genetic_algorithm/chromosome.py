"""Genetic Algorithm chromosome representation (Step 4).

A chromosome encodes the green duration of the two real traffic-light
phases of the network's program: ``[g_ns, g_ew]`` (seconds). Yellow and
all-red clearance intervals are fixed safety constants and are never part
of the chromosome (see ``base_controller.set_green_plan``).
"""

from __future__ import annotations

import random
from dataclasses import dataclass, field

from traffic_ml.config import MAX_GREEN_S, MIN_GREEN_S


@dataclass
class Chromosome:
    """One candidate signal-timing plan.

    ``fitness`` is ``None`` until the chromosome has been evaluated in
    SUMO (see ``genetic_algorithm.evaluation.evaluate_chromosome``).
    """

    g_ns: int
    g_ew: int
    fitness: float | None = field(default=None, compare=False)

    def genes(self) -> tuple[int, int]:
        """Return the genes as a plain tuple, used as a cache key."""
        return (self.g_ns, self.g_ew)

    def copy(self) -> Chromosome:
        """Return an independent copy with the fitness cleared."""
        return Chromosome(g_ns=self.g_ns, g_ew=self.g_ew)


def random_chromosome(rng: random.Random) -> Chromosome:
    """Generate a chromosome with genes drawn uniformly from the legal range."""
    return Chromosome(
        g_ns=rng.randint(MIN_GREEN_S, MAX_GREEN_S),
        g_ew=rng.randint(MIN_GREEN_S, MAX_GREEN_S),
    )