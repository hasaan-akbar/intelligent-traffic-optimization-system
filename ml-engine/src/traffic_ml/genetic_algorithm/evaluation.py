"""SUMO-based fitness evaluation of GA chromosomes (Step 4).

Evaluates a candidate ``[g_ns, g_ew]`` plan by installing it with the
existing ``FixedTimeController`` (it already does exactly what a GA
candidate needs: apply a fixed plan and never switch phases on its own)
and averaging the resulting metrics over the training seeds only. Results
are cached by ``(g_ns, g_ew, scenario, end_time, seeds)`` so repeated
chromosomes (common after elitism/crossover) are not re-simulated.
"""

from __future__ import annotations

import logging
import statistics
from dataclasses import dataclass

from traffic_ml.config import GA_TRAINING_END_TIME_S, TRAIN_SEEDS, resolve_run_config
from traffic_ml.controllers.fixed_time_controller import FixedTimeController
from traffic_ml.evaluation.benchmark import run_episode
from traffic_ml.genetic_algorithm.chromosome import Chromosome
from traffic_ml.genetic_algorithm.fitness_function import fitness

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class EvaluationResult:
    """Fitness and the averaged metrics behind it, for one chromosome."""

    fitness: float
    avg_waiting_time: float
    avg_queue_length: float
    seeds: tuple[int, ...]


#: Process-local fitness cache: (g_ns, g_ew, scenario, end_time, seeds) -> result.
_CACHE: dict[tuple[int, int, str, float, tuple[int, ...]], EvaluationResult] = {}


def cache_size() -> int:
    """Number of cached (chromosome, scenario) evaluations so far."""
    return len(_CACHE)


def clear_cache() -> None:
    """Clear the fitness cache (mainly useful for tests)."""
    _CACHE.clear()


def evaluate_chromosome(
    chromosome: Chromosome,
    scenario_name: str,
    seeds: tuple[int, ...] = TRAIN_SEEDS,
    end_time: float = GA_TRAINING_END_TIME_S,
) -> EvaluationResult:
    """Evaluate one chromosome in SUMO and return its fitness.

    Averages ``avg_waiting_time`` and ``avg_queue_length`` over ``seeds``
    (training seeds only — never the held-out evaluation seeds) and feeds
    the averages into :func:`fitness_function.fitness`. Also sets
    ``chromosome.fitness`` as a side effect for convenience.
    """
    key = (chromosome.g_ns, chromosome.g_ew, scenario_name, end_time, seeds)
    cached = _CACHE.get(key)
    if cached is not None:
        chromosome.fitness = cached.fitness
        return cached

    waits: list[float] = []
    queues: list[float] = []
    for seed in seeds:
        cfg = resolve_run_config(scenario_name, seed=seed, end_time=end_time)

        def factory(session, g_ns=chromosome.g_ns, g_ew=chromosome.g_ew):
            return FixedTimeController(session, green_ns=g_ns, green_ew=g_ew)

        result = run_episode(cfg, factory, scenario_name=scenario_name)
        waits.append(result.metrics.avg_waiting_time)
        queues.append(result.metrics.avg_queue_length)

    avg_wait = statistics.fmean(waits)
    avg_queue = statistics.fmean(queues)
    f = fitness(avg_wait, avg_queue)
    eval_result = EvaluationResult(
        fitness=f, avg_waiting_time=avg_wait, avg_queue_length=avg_queue, seeds=seeds
    )
    _CACHE[key] = eval_result
    chromosome.fitness = f
    logger.debug(
        "Evaluated chromosome (g_ns=%d, g_ew=%d) on %s: fitness=%.2f (wait=%.2f, queue=%.2f)",
        chromosome.g_ns, chromosome.g_ew, scenario_name, f, avg_wait, avg_queue,
    )
    return eval_result