"""GA population management (Step 4): generations, elitism, evolution loop.

``optimizer.py`` (Step 5) will drive the full training run (many
generations, saving the best plan); this module provides the reusable
building block: evaluate a population, then produce the next one.
"""

from __future__ import annotations

import logging
import random
from dataclasses import dataclass, field

from traffic_ml.config import GA_TRAINING_END_TIME_S, TRAIN_SEEDS
from traffic_ml.genetic_algorithm.chromosome import Chromosome, random_chromosome
from traffic_ml.genetic_algorithm.crossover import DEFAULT_CROSSOVER_RATE, crossover
from traffic_ml.genetic_algorithm.evaluation import evaluate_chromosome
from traffic_ml.genetic_algorithm.mutation import (
    DEFAULT_MUTATION_RATE,
    DEFAULT_MUTATION_SIGMA,
    mutate,
)
from traffic_ml.genetic_algorithm.selection import DEFAULT_TOURNAMENT_K, tournament_select

logger = logging.getLogger(__name__)

DEFAULT_ELITISM_COUNT = 2


@dataclass
class Population:
    """A generation of chromosomes plus the GA hyperparameters that evolve it."""

    chromosomes: list[Chromosome]
    scenario_name: str
    rng: random.Random
    elitism_count: int = DEFAULT_ELITISM_COUNT
    tournament_k: int = DEFAULT_TOURNAMENT_K
    crossover_rate: float = DEFAULT_CROSSOVER_RATE
    mutation_rate: float = DEFAULT_MUTATION_RATE
    mutation_sigma: float = DEFAULT_MUTATION_SIGMA
    generation: int = field(default=0)

    def __post_init__(self) -> None:
        if self.elitism_count < 0:
            raise ValueError("elitism_count must be >= 0")
        if self.chromosomes and self.elitism_count > len(self.chromosomes):
            raise ValueError("elitism_count must be <= population size")
        if self.tournament_k < 1:
            raise ValueError("tournament_k must be >= 1")
        if not 0.0 <= self.crossover_rate <= 1.0:
            raise ValueError("crossover_rate must be in [0.0, 1.0]")
        if not 0.0 <= self.mutation_rate <= 1.0:
            raise ValueError("mutation_rate must be in [0.0, 1.0]")
        if self.mutation_sigma < 0.0:
            raise ValueError("mutation_sigma must be >= 0.0")

    @classmethod
    def initialize(
        cls, size: int, scenario_name: str, rng: random.Random, **kwargs
    ) -> Population:
        """Create generation 0 with ``size`` randomly-generated chromosomes."""
        if size < 1:
            raise ValueError("size must be >= 1")
        chromosomes = [random_chromosome(rng) for _ in range(size)]
        return cls(chromosomes=chromosomes, scenario_name=scenario_name, rng=rng, **kwargs)

    def evaluate_all(
        self,
        seeds: tuple[int, ...] = TRAIN_SEEDS,
        end_time: float = GA_TRAINING_END_TIME_S,
    ) -> None:
        """Evaluate every chromosome that doesn't already have a fitness."""
        for chromosome in self.chromosomes:
            if chromosome.fitness is None:
                evaluate_chromosome(
                    chromosome, self.scenario_name, seeds=seeds, end_time=end_time
                )

    def sorted_by_fitness(self) -> list[Chromosome]:
        """Chromosomes sorted best-first; call :meth:`evaluate_all` first."""
        return sorted(
            self.chromosomes,
            key=lambda c: c.fitness if c.fitness is not None else float("-inf"),
            reverse=True,
        )

    def best(self) -> Chromosome:
        """The single fittest chromosome in this generation."""
        return self.sorted_by_fitness()[0]

    def next_generation(
        self,
        seeds: tuple[int, ...] = TRAIN_SEEDS,
        end_time: float = GA_TRAINING_END_TIME_S,
    ) -> Population:
        """Evaluate this generation and produce the next one in its place.

        Elitism: the ``elitism_count`` fittest chromosomes are carried over
        unchanged (with their already-known fitness). The rest of the new
        population is filled by tournament selection + crossover + mutation.
        """
        self.evaluate_all(seeds=seeds, end_time=end_time)
        ranked = self.sorted_by_fitness()
        size = len(self.chromosomes)

        elites = ranked[: self.elitism_count]
        next_chromosomes: list[Chromosome] = []
        for elite in elites:
            carried = elite.copy()
            carried.fitness = elite.fitness
            next_chromosomes.append(carried)

        while len(next_chromosomes) < size:
            parent_a = tournament_select(ranked, self.rng, self.tournament_k)
            parent_b = tournament_select(ranked, self.rng, self.tournament_k)
            child_a, child_b = crossover(parent_a, parent_b, self.rng, self.crossover_rate)
            mutate(child_a, self.rng, self.mutation_rate, self.mutation_sigma)
            next_chromosomes.append(child_a)
            if len(next_chromosomes) < size:
                mutate(child_b, self.rng, self.mutation_rate, self.mutation_sigma)
                next_chromosomes.append(child_b)

        logger.info(
            "Generation %d -> %d: best fitness %.2f (g_ns=%d, g_ew=%d)",
            self.generation,
            self.generation + 1,
            ranked[0].fitness,
            ranked[0].g_ns,
            ranked[0].g_ew,
        )
        return Population(
            chromosomes=next_chromosomes,
            scenario_name=self.scenario_name,
            rng=self.rng,
            elitism_count=self.elitism_count,
            tournament_k=self.tournament_k,
            crossover_rate=self.crossover_rate,
            mutation_rate=self.mutation_rate,
            mutation_sigma=self.mutation_sigma,
            generation=self.generation + 1,
        )