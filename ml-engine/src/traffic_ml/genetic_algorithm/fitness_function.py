"""GA fitness formula (Step 4) — pure math, no SUMO required.

SRS Section 6.5.4: ``F = -(alpha * W_bar + beta * Q_bar)``. The weights
use the ``GA_`` prefix so they are never confused with the RL reward
weights (SRS OI-06), which penalise the same two quantities with
different, independently-tuned coefficients.
"""

from __future__ import annotations

from traffic_ml.config import GA_ALPHA_WAIT, GA_BETA_QUEUE


def fitness(avg_wait: float, avg_queue: float) -> float:
    """Compute the GA fitness of one evaluated chromosome.

    Higher (less negative) fitness is better: it corresponds to lower
    average waiting time and lower average queue length.
    """
    return -(GA_ALPHA_WAIT * avg_wait + GA_BETA_QUEUE * avg_queue)