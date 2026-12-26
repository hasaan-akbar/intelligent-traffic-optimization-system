"""GA training loop (Step 5): evolve a population and return the best plan."""

from __future__ import annotations

import random
import statistics
from collections.abc import Callable
from dataclasses import dataclass

from traffic_ml.config import (
    GA_GENERATIONS,
    GA_POPULATION_SIZE,
    GA_TRAINING_END_TIME_S,
    TRAIN_SEEDS,
)
from traffic_ml.genetic_algorithm.chromosome import Chromosome
from traffic_ml.genetic_algorithm.crossover import DEFAULT_CROSSOVER_RATE
from traffic_ml.genetic_algorithm.mutation import (
    DEFAULT_MUTATION_RATE,
    DEFAULT_MUTATION_SIGMA,
)
from traffic_ml.genetic_algorithm.population import DEFAULT_ELITISM_COUNT, Population
from traffic_ml.genetic_algorithm.selection import DEFAULT_TOURNAMENT_K
from traffic_ml.utils.random_seed import make_rng

ProgressCallback = Callable[[int, float, float], None]  # generation, best_fitness, mean_fitness


@dataclass(frozen=True)
class GAResult:
    best_chromosome: Chromosome
    best_fitness: float
    fitness_history: list[tuple[int, float, float]]  # (generation, best, mean)
    scenario_name: str
    population_size: int
    generations: int
    seeds: tuple[int, ...]
    end_time: float
    seed: int | None = None
    crossover_rate: float = DEFAULT_CROSSOVER_RATE
    mutation_rate: float = DEFAULT_MUTATION_RATE
    mutation_sigma: float = DEFAULT_MUTATION_SIGMA
    elitism_count: int = DEFAULT_ELITISM_COUNT
    tournament_k: int = DEFAULT_TOURNAMENT_K


def run_ga(
    scenario_name: str,
    population_size: int = GA_POPULATION_SIZE,
    generations: int = GA_GENERATIONS,
    seeds: tuple[int, ...] = TRAIN_SEEDS,
    end_time: float = GA_TRAINING_END_TIME_S,
    rng: random.Random | None = None,
    progress: ProgressCallback | None = None,
    *,
    seed: int | None = None,
    crossover_rate: float = DEFAULT_CROSSOVER_RATE,
    mutation_rate: float = DEFAULT_MUTATION_RATE,
    mutation_sigma: float = DEFAULT_MUTATION_SIGMA,
    elitism_count: int = DEFAULT_ELITISM_COUNT,
    tournament_k: int = DEFAULT_TOURNAMENT_K,
) -> GAResult:
    """Evolve ``[g_ns, g_ew]`` chromosomes for ``generations`` rounds and return the best."""
    if rng is not None and seed is not None:
        raise ValueError("Pass either 'rng' or 'seed', not both.")
    if population_size < 1:
        raise ValueError("population_size must be >= 1")
    if generations < 0:
        raise ValueError("generations must be >= 0")
    if not seeds:
        raise ValueError("seeds must not be empty")
    if end_time <= 0:
        raise ValueError("end_time must be > 0")
    if elitism_count < 0 or elitism_count > population_size:
        raise ValueError("elitism_count must be between 0 and population_size")
    if tournament_k < 1:
        raise ValueError("tournament_k must be >= 1")
    if not 0.0 <= crossover_rate <= 1.0:
        raise ValueError("crossover_rate must be in [0.0, 1.0]")
    if not 0.0 <= mutation_rate <= 1.0:
        raise ValueError("mutation_rate must be in [0.0, 1.0]")
    if mutation_sigma < 0.0:
        raise ValueError("mutation_sigma must be >= 0.0")

    effective_rng = rng if rng is not None else make_rng(seed)
    pop = Population.initialize(
        size=population_size,
        scenario_name=scenario_name,
        rng=effective_rng,
        elitism_count=elitism_count,
        tournament_k=tournament_k,
        crossover_rate=crossover_rate,
        mutation_rate=mutation_rate,
        mutation_sigma=mutation_sigma,
    )
    pop.evaluate_all(seeds=seeds, end_time=end_time)

    history: list[tuple[int, float, float]] = []

    def record(p: Population) -> None:
        fits = [c.fitness for c in p.chromosomes if c.fitness is not None]
        best, mean = max(fits), statistics.fmean(fits)
        history.append((p.generation, best, mean))
        if progress is not None:
            progress(p.generation, best, mean)

    record(pop)
    for _ in range(generations):
        pop = pop.next_generation(seeds=seeds, end_time=end_time)
        pop.evaluate_all(seeds=seeds, end_time=end_time)
        record(pop)

    best_chromosome = pop.best()
    return GAResult(
        best_chromosome=best_chromosome,
        best_fitness=best_chromosome.fitness,  # type: ignore[arg-type]
        fitness_history=history,
        scenario_name=scenario_name,
        population_size=population_size,
        generations=generations,
        seeds=tuple(seeds),
        end_time=end_time,
        seed=seed,
        crossover_rate=crossover_rate,
        mutation_rate=mutation_rate,
        mutation_sigma=mutation_sigma,
        elitism_count=elitism_count,
        tournament_k=tournament_k,
    )