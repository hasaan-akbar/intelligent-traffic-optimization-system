"""Timing-bound constraints for GA chromosomes (Step 4).

The real network enforces every safety property *except* the two green
durations through ``base_controller`` (yellow length, legal phase order,
minimum green via ``apply_action``). The GA only needs to keep each green
duration inside ``[MIN_GREEN_S, MAX_GREEN_S]`` (SRS OI-04/OI-08); invalid
candidates are repaired (clamped), never rejected, since the search space
is small enough that clamping preserves useful genetic material instead of
discarding it.
"""

from __future__ import annotations

from traffic_ml.config import MAX_GREEN_S, MIN_GREEN_S
from traffic_ml.genetic_algorithm.chromosome import Chromosome


def clamp_gene(value: int) -> int:
    """Clamp a single gene into ``[MIN_GREEN_S, MAX_GREEN_S]``."""
    return max(MIN_GREEN_S, min(MAX_GREEN_S, value))


def repair(chromosome: Chromosome) -> Chromosome:
    """Return a chromosome with both genes clamped into the legal range.

    Mutates ``chromosome`` in place (and returns it), so callers can use it
    either as a pure function or as a convenience in-place repair step.
    """
    chromosome.g_ns = clamp_gene(chromosome.g_ns)
    chromosome.g_ew = clamp_gene(chromosome.g_ew)
    return chromosome


def is_valid(chromosome: Chromosome) -> bool:
    """True if both genes are already inside the legal range."""
    return (
        MIN_GREEN_S <= chromosome.g_ns <= MAX_GREEN_S
        and MIN_GREEN_S <= chromosome.g_ew <= MAX_GREEN_S
    )